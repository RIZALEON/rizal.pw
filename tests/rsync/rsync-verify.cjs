// rsync-verify.cjs — shared verifier for RSYNC + RSTAMP (Node).
// Loads RSTAMP 0.1.0 core byte-for-byte (sha256-checked). Never signs.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CORE_SHA = '87e93fe344ef306229e1dd07953901b7387532e855683dee0438f1988a7599c7';
const REC_EXCLUDE = ['record_sha256', 'rstamp', 'signature', 'signed', 'status', 'lifecycle', 'verify'];
const POST_EXCLUDE = ['post_sha256', 'rstamp', 'signature', 'signed', 'superseded', 'superseded_by', 'superseded_at', 'supersede_note', 'verify', 'badge'];
const INDEX_EXCLUDE = ['index_sha256', 'index_stamp', 'signature', 'signed', 'status', 'verify'];
const BACKFILL_EXCLUDE = POST_EXCLUDE;

function loadCore(corePath) {
  const src = fs.readFileSync(corePath);
  const sha = crypto.createHash('sha256').update(src).digest('hex');
  if (sha !== CORE_SHA) throw new Error('REFUSE: rstamp core hash mismatch: ' + sha);
  return new Function(src.toString('utf8') + '\nreturn RSTAMP_CORE;')();
}

function cjson(v) {
  if (Array.isArray(v)) return '[' + v.map(cjson).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + cjson(v[k])).join(',') + '}';
  }
  return JSON.stringify(v);
}
function sha(s) { return crypto.createHash('sha256').update(s, 'utf8').digest('hex'); }
function digest(obj, exclude) {
  const o = {};
  for (const k of Object.keys(obj)) if (!exclude.includes(k)) o[k] = obj[k];
  return sha(cjson(o));
}

function verifyItem(RSTAMP, item, kind, chains) {
  if (!item) return { status: 'unstamped' };
  const isBackfill = kind === 'backfill' || item.schema === 'rzl.post-backfill.v1';
  const isIndex = kind === 'index' || item.schema === 'rzl.rsync.feed-index.v1';
  const isPost = kind === 'post' || isBackfill;
  const ex = isIndex ? INDEX_EXCLUDE : (isPost ? POST_EXCLUDE : REC_EXCLUDE);
  const dkey = isIndex ? 'index_sha256' : (isPost ? 'post_sha256' : 'record_sha256');
  const pfx = isIndex ? 'ri1:' : (isBackfill || kind === 'backfill' ? 'rb1:' : (isPost ? 'rp1:' : 'rv1:'));
  const stamp = item.rstamp || item.index_stamp;
  if (!stamp) return { status: 'unstamped' };
  const d = digest(item, ex);
  if (item[dkey] && d !== item[dkey]) return { status: 'broken', reason: 'content digest mismatch' };
  if (!RSTAMP.verifyStamp(stamp)) return { status: 'broken', reason: 'stamp hash mismatch' };
  if (stamp.label !== pfx + d) return { status: 'broken', reason: 'stamp label does not bind this content' };
  const ch = chains && chains[item.stamp_chain];
  if (ch && ch.stamps) {
    const v = RSTAMP.verifyChain(ch.stamps);
    if (!v.ok) return { status: 'broken', reason: 'chain ' + item.stamp_chain + ' ' + v.reason + ' at ' + v.bad };
    const at = ch.stamps[stamp.seq];
    if (!at || at.hash !== stamp.hash) return { status: 'broken', reason: 'stamp not at its seq in chain' };
  }
  if (item.signature !== null && item.signature !== undefined) {
    return { status: 'broken', reason: 'unexpected signature (bots never sign)' };
  }
  const out = { status: 'verified', note: ch ? 'chain checked' : 'stamp checked, chain not loaded' };
  if (item.backfilled) {
    out.status = 'verified';
    out.note = (out.note || '') + '; backfilled; original time unverified';
    out.backfilled = true;
  }
  return out;
}

function verifyParentLink(child, parent) {
  if (!child || !child.parent) return { ok: true };
  if (!parent || !parent.rstamp) return { ok: false, reason: 'parent unstamped' };
  if (child.parent_stamp && child.parent_stamp !== parent.rstamp.hash) {
    return { ok: false, reason: 'parent link' };
  }
  return { ok: true };
}

module.exports = {
  CORE_SHA, REC_EXCLUDE, POST_EXCLUDE, INDEX_EXCLUDE,
  loadCore, cjson, sha, digest, verifyItem, verifyParentLink
};

// KEY-7C843 (Rizal t254u, 2026-12-01): GHOSTKEY root-set check for the feed index's detached sidecar
// (rsync/index.json.sig.json). The inline `signature` slot stays null (bots never sign); a sidecar binds the exact
// index bytes with the rlab-update-v1 message. ACTIVE root 7c843e232d28 (P-256, rootP256) for new signatures;
// SUPERSEDED e5833fdfbbfe (Ed25519) is legacy verify-only. Public keys only. Never signs.
const GHOSTKEY_ROOTS = {
  '7c843e232d28': { alg: 'p256', pub: 'BNfuWTA+Fjc2YXH6lsaM3iQdEw98KneAy/Km0sjSLLmrSFZNaqY8oQUUz+La6TlOG3O5cUCcw25oPxLCbIPhlgU=', status: 'ACTIVE' },
  'e5833fdfbbfe': { alg: 'ed25519', pub: 'zs7M4OOB0zQhWOQw3SHpAY+XYxbZJvcPESy1y400Ti0=', status: 'SUPERSEDED' }
};
function rlabMessage(s) { return Buffer.from('rlab-update-v1\n' + s.kind + '\n' + s.id + '\n' + s.version + '\n' + s.name + '\n' + s.size + '\n' + String(s.sha256).toLowerCase(), 'utf8'); }
function rootSigOk(s) {
  const r = s && GHOSTKEY_ROOTS[s.keyId]; if (!r) return false;
  try {
    if (r.alg === 'p256' && s.rootP256) {
      const raw = Buffer.from(r.pub, 'base64');
      const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: raw.slice(1, 33).toString('base64url'), y: raw.slice(33, 65).toString('base64url') }, format: 'jwk' });
      const sig = Buffer.from(s.rootP256, 'base64');
      return crypto.verify('sha256', rlabMessage(s), { key, dsaEncoding: sig.length === 64 ? 'ieee-p1363' : 'der' }, sig);
    }
    if (r.alg === 'ed25519' && s.ed25519) {
      const key = crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(r.pub, 'base64')]), format: 'der', type: 'spki' });
      return crypto.verify(null, rlabMessage(s), key, Buffer.from(s.ed25519, 'base64'));
    }
  } catch (e) { return false; }
  return false;
}
/** indexBytes: Buffer of rsync/index.json; side: parsed sidecar or null.
 *  -> {status:'signed'|'signed-legacy'|'pending'|'refused', root, why} */
function verifyIndexSidecar(indexBytes, side) {
  if (!side) return { status: 'pending', why: 'no GHOSTKEY sidecar yet' };
  if (!rootSigOk(side)) return { status: 'refused', why: 'sidecar signature invalid or unknown keyId ' + (side && side.keyId) };
  let idx = null; try { idx = JSON.parse(indexBytes.toString('utf8')); } catch (e) { /* bytes still checked below */ }
  const same = indexBytes.length === side.size && crypto.createHash('sha256').update(indexBytes).digest('hex') === String(side.sha256).toLowerCase();
  if (!same) return { status: 'pending', root: side.keyId, why: 'sidecar verifies for v' + side.version + ' but not these index bytes' };
  if (side.kind !== 'feed' || side.id !== 'rsync-index' || side.name !== 'index.json' || (idx && idx.feed_version !== side.version)) return { status: 'refused', why: 'sidecar fields do not name this index' };
  return GHOSTKEY_ROOTS[side.keyId].status === 'ACTIVE' ? { status: 'signed', root: side.keyId } : { status: 'signed-legacy', root: side.keyId, why: 'legacy e5833fdfbbfe (superseded) - verify-only' };
}
module.exports.GHOSTKEY_ROOTS = GHOSTKEY_ROOTS;
module.exports.verifyIndexSidecar = verifyIndexSidecar;
