#!/usr/bin/env node
// make-rsync.cjs — generate the /rsync/ tree (pending, unsigned) from observations + site-posts.
// One run, one set of bytes. --dry writes to a scratch folder only. Never signs.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadCore, digest, verifyItem, REC_EXCLUDE, POST_EXCLUDE, INDEX_EXCLUDE, CORE_SHA, sha, cjson } = require('./rsync-verify.cjs');

const HERE = __dirname;
const APP_IDS = ['rdragon', 'thundr', 'rbemax', 'renjin', 'terraformr', 'rcode', 'rmail', 'rscribe', 'rbowzr', 'rwalet', 'rtor', 'rbot'];
const NAMES = {
  rdragon: 'RDRAGON (DRAGON SKULL)', thundr: 'RTHUNDR', rbemax: 'RBEMAX', renjin: 'RENJIN',
  terraformr: 'TerraformЯ', rcode: 'RCODE', rmail: 'RMAIL', rscribe: 'ЯSCRIBE',
  rbowzr: 'ЯBOWZR', rwalet: 'RWALET', rtor: 'RTOR', rbot: 'ЯBOT'
};

function die(m) { console.error('REFUSE:', m); process.exit(2); }
function pretty(o) { return JSON.stringify(o, null, 2) + '\n'; }
function fileSha(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

function parseArgs(argv) {
  const o = { dry: false, out: null, posts: null, observations: path.join(HERE, 'observations.json'), now: null };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry') o.dry = true;
    else if (a === '--out') o.out = argv[++i];
    else if (a === '--posts') o.posts = argv[++i];
    else if (a === '--observations') o.observations = argv[++i];
    else if (a === '--now') o.now = argv[++i];
    else if (a === '--help') { console.log('make-rsync.cjs [--dry] --out DIR [--posts site-posts.json] [--now ISO]'); process.exit(0); }
    else die('unknown arg ' + a);
  }
  return o;
}

class Writer {
  constructor(RSTAMP, id) { this.RSTAMP = RSTAMP; this.id = id; this.chain = []; }
  stamp(prefix, dig, now) {
    const r = this.RSTAMP.appendStamp(this.chain, { now, tz: 'America/Denver', online: false, label: prefix + ':' + dig, geo: null });
    this.chain = r.chain; return r.stamp;
  }
  export() { return { schema: 'rstamp-chain/1', version: this.RSTAMP.version, writer: this.id, stamps: this.chain }; }
}

function secretScan(label, text) {
  const rules = [
    { name: 'ghostkey-material', re: /ghostkey\.(pem|json|key|txt)|ghostkey[_-]?(seed|priv|secret)|-----BEGIN[^-]*GHOSTKEY/i },
    { name: 'casket-secret', re: /яcasket\/|yacasket\.(key|json|pem)/i },
    { name: 'private-key-block', re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
    { name: 'github-token', re: /\b(ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]+/ },
    { name: 'openai-like-sk', re: /\bsk-[A-Za-z0-9]{20,}/ },
    { name: 'lan-ip', re: /\b(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})\b/ },
    { name: 'mdns', re: /\.local\b/ },
    { name: 'path_hint', re: /"path_hint"/ },
    { name: 'drive-url', re: /drive\.google\.com\/(?:file\/d|drive\/folders)\// },
    { name: 'trycloudflare', re: /trycloudflare\.com|cloudflared/i },
    { name: 'password-field', re: /"password"\s*:/ }
  ];
  const hits = rules.filter(r => r.re.test(text)).map(r => r.name);
  if (hits.length) die('secret scan failed in ' + label + ': ' + hits.join(','));
}

function publicFilter(rec) {
  const copy = JSON.parse(JSON.stringify(rec));
  if (copy.location && Object.prototype.hasOwnProperty.call(copy.location, 'path_hint')) delete copy.location.path_hint;
  if (copy.artifact && Array.isArray(copy.artifact.refs)) {
    copy.artifact.refs = copy.artifact.refs.map(r => {
      const x = Object.assign({}, r);
      delete x.folder_id; delete x.file_id; delete x.url;
      return x;
    });
  }
  return copy;
}

function buildSort(rec) {
  if (Array.isArray(rec.build_sort)) return rec.build_sort;
  if (typeof rec.build_num === 'number') return [rec.build_num];
  return [0];
}
function cmpBuild(a, b) {
  const as = buildSort(a), bs = buildSort(b);
  const n = Math.max(as.length, bs.length);
  for (let i = 0; i < n; i++) {
    const x = as[i] || 0, y = bs[i] || 0;
    if (x !== y) return x - y;
  }
  const av = String(a.version || ''), bv = String(b.version || '');
  return av < bv ? -1 : av > bv ? 1 : 0;
}
function derive(records) {
  const current = {}, newest = {}, byLoc = {}, byPlat = {};
  for (const r of records) {
    if (r.lifecycle && r.lifecycle.superseded) continue;
    const locKey = r.platform + '@' + r.location.id;
    (byLoc[locKey] ||= []).push(r);
    (byPlat[r.platform] ||= []).push(r);
  }
  for (const k of Object.keys(byLoc)) {
    byLoc[k].sort((a, b) => (a.rstamp && a.rstamp.seq || 0) - (b.rstamp && b.rstamp.seq || 0));
    current[k] = byLoc[k][byLoc[k].length - 1].record_id;
  }
  for (const k of Object.keys(byPlat)) {
    byPlat[k].sort(cmpBuild);
    newest[k] = byPlat[k][byPlat[k].length - 1].record_id;
  }
  return { note: 'derived view, recomputed by every reader; never trusted over records', current, newest };
}

function main() {
  const args = parseArgs(process.argv);
  if (!args.out) die('--out DIR is required');
  const RSTAMP = loadCore(path.join(HERE, 'rstamp-core.js'));
  const obs = JSON.parse(fs.readFileSync(args.observations, 'utf8'));
  const now0 = args.now ? new Date(args.now) : new Date();
  if (Number.isNaN(+now0)) die('bad --now');
  let tick = 0;
  const nextNow = () => new Date(+now0 + (tick++) * 1000);

  const neo = new Writer(RSTAMP, 'neo.rsync');
  const sealed = [];
  for (const raw of obs.records) {
    if (raw.version === '2.2.2') die('version 2.2.2 is rejected');
    const rec = Object.assign({
      schema: 'rzl.rsync.version-record.v1',
      status: 'pending', signed: false, signature: null,
      signature_slot: 'reserved for GHOSTCHAIN GHOSTKEY (inside the RVM only the GHOSTKEY signs; bots never sign)',
      lifecycle: { superseded: false, superseded_by: null }
    }, publicFilter(raw));
    rec.stamp_chain = neo.id;
    rec.record_sha256 = digest(rec, REC_EXCLUDE);
    rec.rstamp = neo.stamp('rv1', rec.record_sha256, nextNow());
    if (rec.rstamp.geo !== null) die('public stamp must have geo:null');
    secretScan('record ' + rec.record_id, pretty(rec));
    sealed.push(rec);
  }

  const byApp = {};
  for (const id of APP_IDS) byApp[id] = [];
  for (const r of sealed) {
    if (!byApp[r.app_id]) die('unknown app_id ' + r.app_id);
    byApp[r.app_id].push(r);
  }

  const outRoot = path.resolve(args.out);
  const files = {};
  function writeOut(rel, buf) {
    const p = path.join(outRoot, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, buf);
    files[rel] = { sha256: fileSha(buf), size: Buffer.byteLength(buf) };
  }

  const manifestMeta = [];
  for (const id of APP_IDS) {
    const recs = byApp[id];
    const manifest = {
      schema: 'rzl.rsync.app-manifest.v1',
      app_id: id, display_name: NAMES[id], add_only: true,
      records: recs, derived: derive(recs)
    };
    const body = pretty(manifest);
    secretScan('apps/' + id + '.json', body);
    writeOut('rsync/apps/' + id + '.json', Buffer.from(body));
    manifestMeta.push({
      app_id: id,
      path: '/rsync/apps/' + id + '.json',
      records: recs.length,
      manifest_sha256: files['rsync/apps/' + id + '.json'].sha256
    });
  }

  let postCounts = { verified: 0, broken: 0, unstamped: 0, backfilled: 0 };
  const bfw = new Writer(RSTAMP, 'backfill.site-posts');
  if (args.posts) {
    const postsBuf = fs.readFileSync(args.posts);
    const postsJson = JSON.parse(postsBuf.toString('utf8'));
    const events = postsJson.events || [];
    const entries = [];
    for (const ev of events) {
      const row = {
        schema: 'rzl.post-backfill.v1',
        target_file: '/rdragon-cryptosocial/site-posts.json',
        post_id: ev.id, t: ev.t || null, parent: ev.parent || null,
        original_sha256: sha(cjson(ev)),
        original_untouched: true, backfilled: true,
        claimed_ts: ev.ts || null, claimed_ts_verified: false,
        claimed_by: ev.by || null, signed: false, signature: null
      };
      row.stamp_chain = bfw.id;
      row.post_sha256 = digest(row, POST_EXCLUDE);
      row.rstamp = bfw.stamp('rb1', row.post_sha256, nextNow());
      if (row.rstamp.geo !== null) die('public backfill stamp must have geo:null');
      entries.push(row);
    }
    const chainsForV = { 'backfill.site-posts': bfw.export() };
    for (const row of entries) {
      const v = verifyItem(RSTAMP, row, 'backfill', chainsForV);
      if (v.status === 'verified') { postCounts.verified++; postCounts.backfilled++; }
      else if (v.status === 'broken') { postCounts.broken++; die('backfill broken ' + row.post_id + ' ' + JSON.stringify(v)); }
      else postCounts.unstamped++;
    }
    const sidecar = {
      schema: 'rzl.post-backfill-pack.v1',
      target_file: '/rdragon-cryptosocial/site-posts.json',
      target_sha256: fileSha(postsBuf),
      add_only: true, backfilled: true, claimed_ts_verified: false,
      signed: false, signature: null, status: 'pending', entries
    };
    const sideBody = pretty(sidecar);
    secretScan('posts/site-posts.stamps.json', sideBody);
    const sideBuf = Buffer.from(sideBody);
    writeOut('rsync/posts/site-posts.stamps.json', sideBuf);
    writeOut('rsync/posts/rizal.pw.stamps.json', sideBuf);
    writeOut('rsync/posts/rizal.info.stamps.json', sideBuf);
    const bfChain = pretty(bfw.export());
    secretScan('chains/backfill.site-posts.json', bfChain);
    writeOut('rsync/chains/backfill.site-posts.json', Buffer.from(bfChain));
  }

  for (const name of ['rstamp.schema.json', 'version-record.schema.json', 'post.schema.json']) {
    writeOut('rsync/schema/' + name, fs.readFileSync(path.join(HERE, name)));
  }
  const coreBuf = fs.readFileSync(path.join(HERE, 'rstamp-core.js'));
  if (fileSha(coreBuf) !== CORE_SHA) die('core sha drifted before publish');
  writeOut('rsync/rstamp-core.js', coreBuf);

  // Snapshot neo chain tip/count BEFORE the index stamp (those values are covered by the index digest).
  const preTip = neo.chain[neo.chain.length - 1];
  const chainsField = [
    { writer: 'neo.rsync', path: '/rsync/chains/neo.rsync.json', count: neo.chain.length, tip: preTip.hash }
  ];
  if (files['rsync/chains/backfill.site-posts.json']) {
    const bf = bfw.export();
    chainsField.push({
      writer: 'backfill.site-posts', path: '/rsync/chains/backfill.site-posts.json',
      count: bf.stamps.length, tip: bf.stamps[bf.stamps.length - 1].hash
    });
  }
  const index = {
    schema: 'rzl.rsync.feed-index.v1',
    feed_version: '20261201-r1',
    feed_seq: 1,
    prev_index_sha256: null,
    source_of_truth: 'RIZALEON/rizal.pw:rsync/ (generated); rizal.info serves byte-identical copy',
    hosts: ['https://rizal.pw/rsync/index.json', 'https://rizal.info/rsync/index.json'],
    status: 'pending', signed: false, signature: null,
    signature_slot: 'reserved for GHOSTCHAIN GHOSTKEY',
    stamp_chain: 'neo.rsync',
    chains: chainsField,
    apps: manifestMeta,
    posts: {
      sidecar: '/rsync/posts/site-posts.stamps.json',
      verified: postCounts.verified, broken: postCounts.broken,
      unstamped: postCounts.unstamped, backfilled: postCounts.backfilled,
      note: 'sidecars only; site-posts.json originals are untouched'
    },
    free_floating_readers: ['thundr'],
    generated_note: 'GO#1 pending unsigned publish. Bots never sign.'
  };
  index.index_sha256 = digest(index, INDEX_EXCLUDE);
  index.index_stamp = neo.stamp('ri1', index.index_sha256, nextNow());
  if (index.index_stamp.geo !== null) die('index stamp must have geo:null');

  const chainBody = pretty(neo.export());
  secretScan('chains/neo.rsync.json', chainBody);
  writeOut('rsync/chains/neo.rsync.json', Buffer.from(chainBody));

  const idxBody = pretty(index);
  secretScan('index.json', idxBody);
  writeOut('rsync/index.json', Buffer.from(idxBody));

  // Verify every record and the index against the final chain.
  const chains = { 'neo.rsync': neo.export(), 'backfill.site-posts': bfw.export() };
  for (const r of sealed) {
    const v = verifyItem(RSTAMP, r, 'record', chains);
    if (v.status !== 'verified') die('record failed verify ' + r.record_id + ' ' + JSON.stringify(v));
  }
  const iv = verifyItem(RSTAMP, index, 'index', chains);
  if (iv.status !== 'verified') die('index failed verify ' + JSON.stringify(iv));

  const manifest = {
    schema: 'rzl.rsync.publish-manifest.v1',
    dry: !!args.dry,
    generated_at_local: now0.toString(),
    feed_version: index.feed_version,
    feed_seq: index.feed_seq,
    records: sealed.length,
    files,
    core_sha256: CORE_SHA,
    signed: false, status: 'pending',
    note: 'byte-identical /rsync/ tree for rizal.pw and rizal.info'
  };
  writeOut('rsync/SHA256SUMS.json', Buffer.from(pretty(manifest)));
  const sumsTxt = Object.keys(files).sort().map(k => files[k].sha256 + '  ' + k + '  ' + files[k].size + '\n').join('');
  writeOut('rsync/SHA256SUMS.txt', Buffer.from(sumsTxt));

  console.log((args.dry ? 'DRY RUN' : 'WRITE') + ' ' + outRoot);
  console.log('feed_version', index.feed_version, 'feed_seq', index.feed_seq);
  console.log('records', sealed.length, 'verified', sealed.length);
  console.log('posts backfilled', postCounts.backfilled, 'broken', postCounts.broken);
  console.log('index', files['rsync/index.json'].sha256, files['rsync/index.json'].size);
  console.log('index_stamp', index.index_stamp.id, 'verify', iv.status);
}

main();
