#!/usr/bin/env node
// Rtor feed generator (rtor-feed-v1). Builds /rtor/feed.json from the real public files in this repo.
// FAIL-CLOSED BY CONSTRUCTION: no entry carries an `ed25519` field, so RTOR_VERIFY.verifyItem() refuses every
// entry ("UNSIGNED - refused") until Rizal's owner signature is published as <file>.sig.json next to the file.
// This script never signs, never holds keys, never writes GHOSTCHAIN/RTRACKR (it only reads/hashes files).
// The feed's top-level `signed` flag is COMPUTED, never hardcoded: the generator emits the SIGNED state only
// when a published feed self-sidecar (rtor/feed.json.sig.json) verifies against those exact bytes (size +
// sha256 + Ed25519 over the rlab-update-v1 message, owner key e5833fdfbbfe). Any change to the entries drops
// the feed back to PENDING until Rizal signs the new bytes. The flag therefore never lies in either direction.
// The Neo seeder claim is DERIVED from rtor/tracker-status.json (v3, 2026-11-20): the old hardcoded
// 'not running' string survived the seeder coming up on Nov 18, so the generator now reads the tracker's
// stable seeder fields (status/since/files/bytes/ports) and says 'state unknown' when the file is absent.
// Volatile fields (pid, generated, last_run) are never used, so the feed stays byte-stable across tracker
// refreshes and goes stale only when the seeder itself changes.
// Seated entries (tests/rtor/external-entries.json, seated 2026-11-22 on the owner's order): packages whose
// payloads live outside this repo's file walk — the frankensteinrizal IPFS entries and the webseed tree
// packages — ride in a durable INPUT seat, so regeneration emits them instead of silently dropping them
// (five hand-added entries, 29–33, failed CI for exactly that reason). The generator emits the seat's facts
// verbatim and FAILS CLOSED on any seated entry claiming signed:true, a foreign keyId, a sig field, or a
// status that does not say unsigned/record: it cannot verify a seated sidecar, so it will not emit one.
// Run:  node tests/rtor/make-feed.cjs                                    (writes rtor/feed.json; CI test fails if it is stale)
//       node tests/rtor/make-feed.cjs --sign-list                        (prints the rlab-update-v1 sign-request fields as JSON)
//       node tests/rtor/make-feed.cjs --sign-candidate [--assume-signed id,...]
//           (writes rtor/feed.sign-candidate.json — the SIGNED-state bytes for Rizal to sign; never feed.json.
//            --assume-signed marks listed entries as signed because their sidecars are in the same signing
//            packet; the candidate then equals what the generator produces once those sidecars land.)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..', '..');
const HOST = fs.existsSync(path.join(ROOT, 'CNAME')) ? fs.readFileSync(path.join(ROOT, 'CNAME'), 'utf8').trim() : 'rizal.pw';
const PEER = HOST === 'rizal.pw' ? 'rizal.info' : 'rizal.pw';
const FEED_VERSION = '20261201-3'; // bump by hand when the feed content changes (entries, seeder claim, anything); every bump needs a new feed.json.sig.json
const ACTIVE_ROOT_KEY_ID = '7c843e232d28';
const ACTIVE_ROOT_PUB_B64 = 'BNfuWTA+Fjc2YXH6lsaM3iQdEw98KneAy/Km0sjSLLmrSFZNaqY8oQUUz+La6TlOG3O5cUCcw25oPxLCbIPhlgU='; // GHOSTKEY active root, Secure Enclave P-256 (ghostkey.json roots[])
const LEGACY_ROOT_KEY_ID = 'e5833fdfbbfe';
const LEGACY_ROOT_PUB_B64 = 'zs7M4OOB0zQhWOQw3SHpAY+XYxbZJvcPESy1y400Ti0='; // superseded Ed25519 root, verify-only for old sidecars
const KEY_ID = ACTIVE_ROOT_KEY_ID; // feed.verify.keyId names the ACTIVE root; per-entry keyId names the sidecar key that actually signed
const FEED_ID = 'rtor-feed.rizal.pw';
const SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex'); // Ed25519 SPKI prefix for Node crypto.verify
const rd = (p) => fs.readFileSync(path.join(ROOT, p));
const has = (p) => fs.existsSync(path.join(ROOT, p));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
function stamp(s) { const d = new Date(s); return isNaN(d) ? null : d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z'); }
function sidecarMessage(s) { return Buffer.from('rlab-update-v1\n' + s.kind + '\n' + s.id + '\n' + s.version + '\n' + s.name + '\n' + s.size + '\n' + String(s.sha256).toLowerCase(), 'utf8'); }
function rawP256ToDer(raw) { const enc = (x) => { let v = Buffer.from(x); while (v.length > 1 && v[0] === 0 && !(v[1] & 0x80)) v = v.slice(1); if (v[0] & 0x80) v = Buffer.concat([Buffer.from([0]), v]); return Buffer.concat([Buffer.from([2, v.length]), v]); }; const body = Buffer.concat([enc(raw.slice(0, 32)), enc(raw.slice(32, 64))]); return Buffer.concat([Buffer.from([0x30, body.length]), body]); }
/** Cryptographic sidecar check for the GHOSTKEY root set: ACTIVE P-256 root (rootP256) or SUPERSEDED Ed25519 root (ed25519, verify-only). */
function verifySidecar(s) {
  if (!s || !s.kind || !s.id || !s.version || !s.name || !Number.isInteger(s.size) || !/^[0-9a-fA-F]{64}$/.test(String(s.sha256))) return false;
  const msg = sidecarMessage(s);
  try {
    if (s.keyId === ACTIVE_ROOT_KEY_ID && s.rootP256) {
      const raw = Buffer.from(ACTIVE_ROOT_PUB_B64, 'base64');
      if (raw.length !== 65 || raw[0] !== 4 || sha(raw).slice(0, 12) !== ACTIVE_ROOT_KEY_ID) return false;
      const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: raw.slice(1, 33).toString('base64url'), y: raw.slice(33, 65).toString('base64url') }, format: 'jwk' });
      let sig = Buffer.from(s.rootP256, 'base64'); if (sig.length === 64) sig = rawP256ToDer(sig);
      return crypto.verify('sha256', msg, { key, dsaEncoding: 'der' }, sig);
    }
    if (s.keyId === LEGACY_ROOT_KEY_ID && s.ed25519) {
      const key = crypto.createPublicKey({ key: Buffer.concat([SPKI_PREFIX, Buffer.from(LEGACY_ROOT_PUB_B64, 'base64')]), format: 'der', type: 'spki' });
      return crypto.verify(null, msg, key, Buffer.from(s.ed25519, 'base64'));
    }
  } catch (e) { return false; }
  return false;
}
/** True only if the published feed self-sidecar verifies against these exact candidate bytes
 *  (keyId + kind + id + version + name + size + sha256 + Ed25519 over the rlab-update-v1 message). */
function feedSelfSigned(candidateText) {
  if (!has('rtor/feed.json.sig.json')) return false;
  let s; try { s = JSON.parse(rd('rtor/feed.json.sig.json')); } catch (e) { return false; }
  const b = Buffer.from(candidateText, 'utf8');
  if (s.keyId !== ACTIVE_ROOT_KEY_ID || s.kind !== 'web' || s.id !== FEED_ID || s.version !== FEED_VERSION || s.name !== 'feed.json') return false;
  if (s.size !== b.length || s.sha256 !== sha(b)) return false;
  return verifySidecar(s);
}
/** Seated entries from tests/rtor/external-entries.json (see the header note). Emitted verbatim after the
 *  file-walk entries, in seat order. Fail-closed: anything the generator cannot stand behind is a build error. */
function seatedEntries() {
  const p = 'tests/rtor/external-entries.json';
  if (!has(p)) return [];
  const seat = JSON.parse(rd(p));
  return (seat.entries || []).map((e) => {
    if (!e || e.signed !== false || e.keyId !== ACTIVE_ROOT_KEY_ID || ('sig' in e) || ('seat_sig' in e) || ('ed25519' in e) || !/unsigned|record/i.test(String(e.status || '')))
      throw new Error('seated entry refused (fail-closed): ' + (e && e.id));
    return e;
  });
}
/** Seat sidecars (KEY-7C843, 2026-12-01): a seated entry is SIGNED only when rtor/seated-sigs/<id>.sig.json carries a
 *  GHOSTKEY root signature (active 7c843e232d28, or legacy e5833fdfbbfe verify-only) over the seat's exact
 *  rlab-update-v1 facts (kind/id/version/name/size/sha256 of the package of record). No sha256 = nothing to sign =
 *  stays unsigned. The input seat file is never edited; the generator only reads the sidecar and verifies it. */
const seatSigPath = (e) => 'rtor/seated-sigs/' + e.id + '.sig.json';
function seatSigned(e, assume) {
  if (!/^[0-9a-f]{64}$/.test(String(e.sha256 || '')) || !Number.isInteger(e.size)) return e;
  const sp = seatSigPath(e); let s = null;
  if (has(sp)) { try { s = JSON.parse(rd(sp)); } catch (x) { s = null; } }
  const ok = s && s.kind === e.kind && s.id === e.id && s.version === e.version && s.name === e.name && s.size === e.size && s.sha256 === e.sha256 && verifySidecar(s);
  if (!ok && !assume.has(e.id)) return e;
  const kid = ok ? s.keyId : ACTIVE_ROOT_KEY_ID;
  return Object.assign({}, e, { keyId: kid, signed: true, seat_sig: '/' + sp, authorization: 'ghostkey', status: (kid === ACTIVE_ROOT_KEY_ID ? 'signed-by-ghostkey' : 'signed-by-ghostkey-legacy') + ' (seat facts: package of record, not the seat file)' });
}
function list(assumeSigned) {
  const assume = assumeSigned instanceof Set ? assumeSigned : new Set();
  const out = [];
  const add = (p, kind, id, version, role) => { if (!has(p)) return; const b = rd(p); out.push({ kind, id, version: String(version), name: path.basename(p), size: b.length, sha256: sha(b), url: '/' + p, sig: '/' + p + '.sig.json', role }); };
  if (has('rdragon-version.json')) add('rdragon-version.json', 'web', 'rizal.pw-version', JSON.parse(rd('rdragon-version.json')).v, 'site version manifest (RDIAG in-page updater gate)');
  if (has('rdragon-cryptosocial/rdragon-reply.rzl.js')) add('rdragon-cryptosocial/rdragon-reply.rzl.js', 'web', 'rdragon-reply', '1.4-t229u-offline-pack-20261130', 'RDRAGON reply client 1.4 (offline pack first)');
  if (has('rdragon-cryptosocial/engine/answers.json')) add('rdragon-cryptosocial/engine/answers.json', 'web', 'rdragon.answers-pack', '64-t229u-20261130', 'RDRAGON answers pack (64 entries, including KROG and can-you-reply)');
  if (has('rdragon-cryptosocial/site-posts.json')) { let sv; try { sv = stamp(JSON.parse(rd('rdragon-cryptosocial/site-posts.json')).updated); } catch (e) { sv = null; }
    add('rdragon-cryptosocial/site-posts.json', 'web', 'rdragon.site-posts', sv || ('sha-' + sha(rd('rdragon-cryptosocial/site-posts.json')).slice(0, 12)), 'ASSM public site posts (static, unsigned, add-only)'); }

  if (has('rwallet-v6/RWALLET.sha256')) add('rwallet-v6/RWALLET.sha256', 'web', 'rwallet-v6', has('rwallet-v6/RWALLET.version') ? rd('rwallet-v6/RWALLET.version').toString().trim() : 'unversioned', 'RWALLET v6 signed file list (drift check)');
  if (has('ALL-APPCASTS.json')) add('ALL-APPCASTS.json', 'appcast', 'all-appcasts', 'sha-' + sha(rd('ALL-APPCASTS.json')).slice(0, 12), 'appcast index');
  const casts = [];
  (function walk(d) { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const r = d ? d + '/' + e.name : e.name;
    if (e.isDirectory()) { if (!/^(\.git|node_modules|tests)$/.test(e.name)) walk(r); } else if (e.name === 'appcast.json') casts.push(r); } })('');
  for (const p of casts.sort()) { let v; try { v = stamp(JSON.parse(rd(p)).updated); } catch (e) { v = null; }
    add(p, 'appcast', 'appcast.' + path.dirname(p).replace(/\//g, '.'), v || 'sha-' + sha(rd(p)).slice(0, 12), 'app update feed (catalog)'); }
  if (has('terraformya/updates/manifest.json')) { const m = JSON.parse(rd('terraformya/updates/manifest.json'));
    add('terraformya/updates/manifest.json', 'web', 'terraformya-updates', stamp(m.updated) || 'sha-' + sha(rd('terraformya/updates/manifest.json')).slice(0, 12), 'TerraformЯ / GIZMO update manifest (' + (m.channel || '?') + ' channel)');
    for (const pt of (m.patches || [])) if (pt.url && !/[\/:]/.test(pt.url)) add('terraformya/updates/' + pt.url, 'pck', pt.id, pt.version, 'TerraformЯ GIZMO pack listed in manifest.json'); }
  for (const f of ['rghostchain.json', 'rtoken.json', 'token-pool.json', 'economy-rates.json'])
    add('rtrackr/data/' + f, 'data', 'rtrackr.' + f.replace(/\.json$/, ''), 'sha-' + (has('rtrackr/data/' + f) ? sha(rd('rtrackr/data/' + f)).slice(0, 12) : ''), f === 'rghostchain.json' ? 'GHOSTCHAIN public copy (read-only; RMINT on Neo is the only writer)' : 'RTRACKR public data (read-only)');
  // Labels (owner-command / ghostkey) are not signatures: unsigned entries stay pending until a root sidecar verifies.
  const mapped = out.map((e) => { const sp = e.sig.slice(1); let s = null; if (has(sp)) { try { s = JSON.parse(rd(sp)); } catch (x) { s = null; } }
    if (s && s.sha256 === e.sha256 && s.size === e.size && s.id === e.id && s.kind === e.kind && s.name === e.name && verifySidecar(s))
      return Object.assign(e, { version: String(s.version), keyId: s.keyId, signed: true, authorization: 'ghostkey', status: s.keyId === ACTIVE_ROOT_KEY_ID ? 'signed-by-ghostkey' : 'signed-by-ghostkey-legacy' });
    if (assume.has(e.id)) return Object.assign(e, { keyId: ACTIVE_ROOT_KEY_ID, signed: true, authorization: 'ghostkey', status: 'signed-by-ghostkey' });
    return Object.assign(e, { keyId: ACTIVE_ROOT_KEY_ID, signed: false, status: 'pending-ghostkey-signature' }); });
  return mapped.concat(seatedEntries().map((e) => seatSigned(e, assume)));
}
// The Neo seeder claim, derived from rtor/tracker-status.json (see the header note). Only stable
// seeder fields feed the string; anything missing or not-seeding yields an honest unknown/not-seeding
// claim instead of an asserted state we cannot see.
function seederString() {
  const unknown = 'state unknown — see rtor/tracker-status.json (unsigned telemetry)';
  let s; try { s = JSON.parse(rd('rtor/tracker-status.json')).seeder; } catch (e) { return unknown; }
  if (!s || typeof s !== 'object') return unknown;
  if (s.status !== 'seeding') return 'not seeding — see rtor/tracker-status.json (unsigned telemetry)';
  if (!s.since || typeof s.files !== 'number' || typeof s.bytes !== 'number') return unknown;
  const since = String(s.since).slice(0, 10) + ' ' + String(s.since).slice(11, 16);
  const mb = (s.bytes / 1e6).toFixed(2);
  const ports = (s.http_port && s.torrent_port) ? ', webseed :' + s.http_port + ' + WebTorrent :' + s.torrent_port : '';
  return 'seeding since ' + since + ' (' + s.files + ' files, ' + mb + ' MB' + ports + ')';
}
function feedObject(entries, signed) {
  return {
    schema: 'rtor-feed-v1', host: HOST, version: FEED_VERSION, signed: signed,
    status: signed
      ? 'SIGNED: this feed verifies against GHOSTKEY root ' + ACTIVE_ROOT_KEY_ID + '; every signed entry verifies against its sidecar keyId (active root, or legacy ' + LEGACY_ROOT_KEY_ID + ' verify-only). Unsigned or tampered entries are still REFUSED. Bots never sign.'
      : 'PENDING: no GHOSTKEY root signature for this feed version yet. Every entry is REFUSED until its .sig.json verifies against its keyId (active root ' + ACTIVE_ROOT_KEY_ID + '; legacy ' + LEGACY_ROOT_KEY_ID + ' verify-only). Bots never sign.',
    note: 'Generated by tests/rtor/make-feed.cjs. Entries carry kind/id/version/name/size/sha256 (rlab-update-v1 fields) but no signature inline; the signature lives only in the sidecar (rootP256 for the active root, ed25519 for legacy sidecars).',
    verify: { message: 'rlab-update-v1', keyId: ACTIVE_ROOT_KEY_ID, roots: [{ keyId: ACTIVE_ROOT_KEY_ID, alg: 'p256', status: 'ACTIVE' }, { keyId: LEGACY_ROOT_KEY_ID, alg: 'ed25519', status: 'SUPERSEDED', legacyVerify: true }], verifier: '/rtor/rtor-verify.js', python: 'rtor_verify.py <file> <file>.sig.json', sidecar: '<url>.sig.json', rule: 'unsigned, tampered, wrong key or size/sha256 mismatch = REFUSED (quarantine, keep old version)' },
    feed_sig: '/rtor/feed.json.sig.json',
    peer_feed: 'https://' + PEER + '/rtor/feed.json',
    join: '/rtor/join/',
    ghostchain: { url: '/rtrackr/data/rghostchain.json', mode: 'read-only', writer: 'RMINT hybrid service on Neo only; Rtor never writes the chain' },
    rtrackr: { url: '/rtrackr/', mode: 'read-only', note: 'bots never write rtrackr/registry.json' },
    webseed: { base: 'https://' + HOST + '/', tree: '/rtor/<app>/<version>/', status: 'not published' },
    seeders: { website: 'permanent HTTPS webseed', neo: seederString(), network: 'website is the only public endpoint; no tunnels, no public DHT or trackers' },
    entries: entries,
  };
}
function build(opts) {
  const o = opts || {};
  const entries = list(o.assume);
  if (o.forceSigned) return feedObject(entries, true);
  const signed = feedObject(entries, true);
  if (feedSelfSigned(JSON.stringify(signed, null, 1) + '\n')) return signed;
  return feedObject(entries, false);
}
module.exports = { build, list, feedSelfSigned, feedObject, verifySidecar, FEED_VERSION, KEY_ID, ACTIVE_ROOT_KEY_ID, LEGACY_ROOT_KEY_ID };
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--sign-list')) { console.log(JSON.stringify(list().map(({ kind, id, version, name, size, sha256, url, sig }) => ({ kind, id, version, name, size, sha256, url, sig, keyId: ACTIVE_ROOT_KEY_ID, alg: 'p256', signatureField: 'rootP256' })), null, 1)); }
  else if (args.includes('--sign-candidate')) {
    const ai = args.indexOf('--assume-signed');
    const assume = new Set(ai >= 0 && args[ai + 1] ? args[ai + 1].split(',').map((s) => s.trim()).filter(Boolean) : []);
    const out = JSON.stringify(build({ assume: assume, forceSigned: true }), null, 1) + '\n';
    fs.mkdirSync(path.join(ROOT, 'rtor'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'rtor/feed.sign-candidate.json'), out);
    console.log('wrote rtor/feed.sign-candidate.json', build({ assume: assume, forceSigned: true }).entries.length, 'entries,', Buffer.byteLength(out), 'bytes, sha256', sha(Buffer.from(out, 'utf8')), '(SIGNED-state bytes for Rizal to sign; NOT feed.json)');
  }
  else { const out = JSON.stringify(build(), null, 1) + '\n'; fs.mkdirSync(path.join(ROOT, 'rtor'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'rtor/feed.json'), out); console.log('wrote rtor/feed.json', build().entries.length, 'entries (signed where an owner sidecar matches)'); }
}
