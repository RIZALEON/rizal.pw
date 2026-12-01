#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadCore, verifyItem, CORE_SHA } = require('./rsync-verify.cjs');

const root = process.argv[2] || path.join(__dirname, '..', 'dry', 'neo-file-only');
const rsync = path.join(root, 'rsync');
const RSTAMP = loadCore(path.join(__dirname, 'rstamp-core.js'));
let fails = 0;
function ok(c, m) { if (!c) { console.error('FAIL', m); fails++; } else console.log('ok', m); }

const core = fs.readFileSync(path.join(rsync, 'rstamp-core.js'));
ok(crypto.createHash('sha256').update(core).digest('hex') === CORE_SHA, 'core sha256');

const index = JSON.parse(fs.readFileSync(path.join(rsync, 'index.json'), 'utf8'));
const neo = JSON.parse(fs.readFileSync(path.join(rsync, 'chains/neo.rsync.json'), 'utf8'));
const bf = JSON.parse(fs.readFileSync(path.join(rsync, 'chains/backfill.site-posts.json'), 'utf8'));
const chains = { 'neo.rsync': neo, 'backfill.site-posts': bf };
ok(index.status === 'pending' && index.signed === false && index.signature === null, 'index pending unsigned');
ok(index.index_stamp && index.index_stamp.geo === null, 'index geo null');
ok(verifyItem(RSTAMP, index, 'index', chains).status === 'verified', 'index verified');
ok(index.feed_version !== '2.2.2' && !JSON.stringify(index).includes('"2.2.2"'), 'no 2.2.2');

let recs = 0;
for (const a of index.apps) {
  const m = JSON.parse(fs.readFileSync(path.join(root, a.path.replace(/^\//, '')), 'utf8'));
  const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, a.path.replace(/^\//, '')))).digest('hex');
  ok(sha === a.manifest_sha256, a.app_id + ' manifest sha');
  for (const r of m.records) {
    recs++;
    const v = verifyItem(RSTAMP, r, 'record', chains);
    ok(v.status === 'verified' && r.status === 'pending' && r.signed === false && r.signature === null && r.rstamp.geo === null, r.record_id);
  }
}
ok(recs === 14, '14 records');

const side = JSON.parse(fs.readFileSync(path.join(rsync, 'posts/site-posts.stamps.json'), 'utf8'));
for (const e of side.entries) {
  const v = verifyItem(RSTAMP, e, 'backfill', chains);
  ok(v.status === 'verified' && e.backfilled === true && e.claimed_ts_verified === false && e.rstamp.geo === null, 'backfill ' + e.post_id);
}
const pw = fs.readFileSync(path.join(rsync, 'posts/rizal.pw.stamps.json'));
const info = fs.readFileSync(path.join(rsync, 'posts/rizal.info.stamps.json'));
const site = fs.readFileSync(path.join(rsync, 'posts/site-posts.stamps.json'));
ok(pw.equals(info) && info.equals(site), 'seat sidecar bytes identical');

const tampered = JSON.parse(JSON.stringify(JSON.parse(fs.readFileSync(path.join(rsync, 'apps/rdragon.json'), 'utf8')).records[0]));
tampered.version = '9.9.9';
ok(verifyItem(RSTAMP, tampered, 'record', chains).status === 'broken', 'tamper -> broken');
ok(verifyItem(RSTAMP, { id: 'legacy' }, 'post', chains).status === 'unstamped', 'legacy -> unstamped');

if (fails) { console.error(fails + ' failed'); process.exit(1); }
console.log('ALL TESTS PASSED');
