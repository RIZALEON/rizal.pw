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
