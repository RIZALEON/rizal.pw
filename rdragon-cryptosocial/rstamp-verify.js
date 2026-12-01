/* rstamp-verify.js — shared RSTAMP/RSYNC verifier for pages. No buttons, never signs.
   Loads /rsync/rstamp-core.js, refuses it if sha256 is not 87e93fe3…a7599c7, then seats window.RSTAMP. */
(function (root) {
  var CORE_SHA = '87e93fe344ef306229e1dd07953901b7387532e855683dee0438f1988a7599c7';
  var REC_EXCLUDE = ['record_sha256', 'rstamp', 'signature', 'signed', 'status', 'lifecycle', 'verify'];
  var POST_EXCLUDE = ['post_sha256', 'rstamp', 'signature', 'signed', 'superseded', 'superseded_by', 'superseded_at', 'supersede_note', 'verify', 'badge', 'seq', 'prev', 'hash'];
  var INDEX_EXCLUDE = ['index_sha256', 'index_stamp', 'signature', 'signed', 'status', 'verify'];
  function cjson(v) {
    if (Array.isArray(v)) return '[' + v.map(cjson).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + cjson(v[k]); }).join(',') + '}';
    return JSON.stringify(v);
  }
  function sha256hex(s, RSTAMP) { return RSTAMP.sha256hex(s); }
  function digest(obj, exclude, RSTAMP) {
    var o = {}, k;
    for (k in obj) if (Object.prototype.hasOwnProperty.call(obj, k) && exclude.indexOf(k) < 0) o[k] = obj[k];
    return sha256hex(cjson(o), RSTAMP);
  }
  function hxBuf(buf) {
    return crypto.subtle.digest('SHA-256', buf).then(function (d) {
      return Array.prototype.map.call(new Uint8Array(d), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function verifyItem(item, kind, chains) {
    var RSTAMP = root.RSTAMP;
    if (!item) return { status: 'unstamped' };
    var isBackfill = kind === 'backfill' || (item && item.schema === 'rzl.post-backfill.v1');
    var isIndex = kind === 'index' || (item && item.schema === 'rzl.rsync.feed-index.v1');
    var isPost = kind === 'post' || isBackfill;
    var ex = isIndex ? INDEX_EXCLUDE : (isPost ? POST_EXCLUDE : REC_EXCLUDE);
    var dkey = isIndex ? 'index_sha256' : (isPost ? 'post_sha256' : 'record_sha256');
    var pfx = isIndex ? 'ri1:' : (isBackfill ? 'rb1:' : (isPost ? 'rp1:' : 'rv1:'));
    var stamp = item.rstamp || item.index_stamp;
    if (!stamp) return { status: 'unstamped' };
    if (!RSTAMP) return { status: 'broken', reason: 'rstamp core not loaded' };
    var d = digest(item, ex, RSTAMP);
    if (item[dkey] && d !== item[dkey]) return { status: 'broken', reason: 'content digest mismatch' };
    if (!RSTAMP.verifyStamp(stamp)) return { status: 'broken', reason: 'stamp hash mismatch' };
    if (stamp.label !== pfx + d) return { status: 'broken', reason: 'stamp label does not bind this content' };
    var ch = chains && chains[item.stamp_chain];
    if (ch && ch.stamps) {
      var v = RSTAMP.verifyChain(ch.stamps);
      if (!v.ok) return { status: 'broken', reason: 'chain ' + item.stamp_chain + ' ' + v.reason + ' at ' + v.bad };
      var at = ch.stamps[stamp.seq];
      if (!at || at.hash !== stamp.hash) return { status: 'broken', reason: 'stamp not at its seq in chain' };
    }
    if (item.signature !== null && item.signature !== undefined) return { status: 'broken', reason: 'unexpected signature (bots never sign)' };
    var out = { status: 'verified', note: ch ? 'chain checked' : 'stamp checked, chain not loaded' };
    if (item.backfilled) { out.backfilled = true; out.note += '; backfilled; original time unverified'; }
    return out;
  }
  function label(v) {
    if (!v || v.status === 'unstamped') return 'unstamped';
    if (v.status === 'broken') return 'broken';
    if (v.backfilled) return 'verified · backfilled';
    return 'verified';
  }
  function loadCore(url) {
    url = url || '/rsync/rstamp-core.js';
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('core http ' + r.status);
      return r.arrayBuffer().then(function (buf) {
        return hxBuf(buf).then(function (h) {
          if (h !== CORE_SHA) throw new Error('REFUSE: rstamp core hash mismatch');
          var src = new TextDecoder().decode(buf);
          var api = new Function(src + '\nreturn RSTAMP_CORE;')();
          if (api && api.seat) api.seat(root);
          else root.RSTAMP = api;
          return api;
        });
      });
    });
  }
  function stampNew(item, writerId, prefix, chain) {
    var RSTAMP = root.RSTAMP;
    if (!RSTAMP) throw new Error('no rstamp');
    prefix = prefix || 'rp1';
    writerId = writerId || 'local';
    chain = chain || [];
    item.stamp_chain = writerId;
    item.signed = false;
    item.signature = null;
    item.post_sha256 = digest(item, POST_EXCLUDE, RSTAMP);
    var r = RSTAMP.appendStamp(chain, { tz: 'America/Denver', online: (typeof navigator !== 'undefined' ? navigator.onLine !== false : false), label: prefix + ':' + item.post_sha256, geo: null });
    item.rstamp = r.stamp;
    return { item: item, chain: r.chain };
  }
  root.RSTAMP_VERIFY = {
    CORE_SHA: CORE_SHA, loadCore: loadCore, verifyItem: verifyItem, label: label,
    digest: digest, cjson: cjson, stampNew: stampNew, POST_EXCLUDE: POST_EXCLUDE
  };
})(typeof self !== 'undefined' ? self : this);
