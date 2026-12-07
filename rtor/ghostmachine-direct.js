/* GHOSTMACHINE direct (branch rtor-ghostmachine-direct). Reads only; signs nothing, mints nothing.
 * Resolves what frankensteinrizal.unstoppable points at, checks the Ghostkey sidecar, then opens it through RTOR
 * (local IPFS gateway on the Neo) first and public gateways / the rizal.pw mirror second, labelling the path used.
 * Needs rtor-verify.js (RTOR_VERIFY, pinned active root 7c843e232d28) loaded first. Uses textContent only. */
(function (root, factory) {
  var api = factory(root);
  root.GM_DIRECT = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root.document && !root.GM_NO_AUTORUN) api.run(root.GM_CFG || {});
})(typeof self !== 'undefined' ? self : globalThis, function (W) {
  'use strict';
  var DOMAIN = 'frankensteinrizal.unstoppable';
  var ROOT_KEY_ID = '7c843e232d28';
  // Unstoppable Domains: namehash(frankensteinrizal.unstoppable) and the Polygon UNS ProxyReader (public, read-only eth_call, no API key).
  var TOKEN_ID = '6781941590afef8ba55647f546776d15f093bc7b7beb60648e13bf2ea5a0433e';
  var PROXY_READER = '0x423F2531bd5d3C3D4EF7C318c2D1d9BEDE67c680';
  var RPCS = ['https://polygon-bor-rpc.publicnode.com', 'https://polygon-rpc.com'];
  var CID_RE = /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|bafy[a-z2-7]{50,80})$/;
  var SIG_RE = /^\/rtor\/seated-sigs\/[A-Za-z0-9._-]+\.sig\.json$/;
  var MIRROR_RE = /^https:\/\/rizal\.pw\/sites\/[a-z0-9._-]+\/$/;
  var SIG_FIELDS = ['kind', 'id', 'version', 'name', 'size', 'sha256'];

  function timed(url, opts, ms) {
    var c = typeof AbortController === 'function' ? new AbortController() : null, t;
    var o = Object.assign({ credentials: 'omit', cache: 'no-store' }, opts || {});
    if (c) { o.signal = c.signal; t = setTimeout(function () { c.abort(); }, ms); }
    return W.fetch(url, o).then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }
  function pad32(h) { return ('0'.repeat(64) + h).slice(-64); }
  function hexOf(s) { var o = ''; for (var i = 0; i < s.length; i++) o += ('0' + s.charCodeAt(i).toString(16)).slice(-2); return o; }

  /* ---- UD record: ProxyReader.getMany(["ipfs.html.value"], tokenId) ---- */
  function udCalldata(key) {
    var data = pad32((key.length).toString(16)) + (hexOf(key) + '0'.repeat(64)).slice(0, Math.ceil(key.length / 32) * 64);
    return '0x1bd8cc1a' + pad32('40') + pad32(TOKEN_ID) + pad32('1') + pad32('20') + data;
  }
  function udDecode(hex) {   // string[] with one element -> string ('' when empty)
    var h = String(hex).replace(/^0x/, '');
    function w(o) { return parseInt(h.slice(o * 2, o * 2 + 64), 16); }
    var arr = w(0), n = w(arr); if (n < 1) return '';
    var el = arr + 32 + w(arr + 32), len = w(el);
    var b = h.slice((el + 32) * 2, (el + 32 + len) * 2), s = '';
    for (var i = 0; i < b.length; i += 2) s += String.fromCharCode(parseInt(b.slice(i, i + 2), 16));
    return s;
  }
  function readUD() {   // resolves {ok, cid, why}
    var body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: PROXY_READER, data: udCalldata('ipfs.html.value') }, 'latest'] });
    function one(i) {
      if (i >= RPCS.length) return Promise.resolve({ ok: false, why: 'UD record not readable right now (public RPC unreachable)' });
      return timed(RPCS[i], { method: 'POST', headers: { 'content-type': 'application/json' }, body: body }, 6000)
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.result) throw 0;
          var cid = udDecode(j.result);
          if (!cid) return { ok: false, why: 'UD record ipfs.html.value is empty' };
          if (!CID_RE.test(cid)) return { ok: false, why: 'UD record is not a CID - ignored' };
          return { ok: true, cid: cid, rpc: RPCS[i] };
        }).catch(function () { return one(i + 1); });
    }
    return one(0);
  }

  /* ---- feed resolution ---- */
  function sameCid(e, cid) { return !!cid && (e.ipfs_cid === cid || e.ipfs_cidv1 === cid); }
  /** Pure: choose the entry. ud = result of readUD(). Returns {entry, cid, source, notes[]}. */
  function resolve(feed, ud) {
    var es = (feed && feed.entries) || [], notes = [];
    var udEntries = es.filter(function (x) { return x && x.domain === DOMAIN && CID_RE.test(x.ipfs_cid || ''); });
    var tree = udEntries.filter(function (x) { return x.kind === 'site'; })[0] || udEntries[0] || null;
    if (ud && ud.ok) {
      var m = es.filter(function (x) { return sameCid(x, ud.cid) && CID_RE.test(x.ipfs_cid || ''); })[0];
      udEntries.forEach(function (x) { if (!sameCid(x, ud.cid)) notes.push('MISMATCH: the feed lists ' + x.ipfs_cid + ' (' + x.id + ') for ' + DOMAIN + ', but the UD record points at ' + ud.cid + '.'); });
      if (m) return { entry: m, cid: m.ipfs_cid, source: 'UD record \u2192 feed entry ' + m.id, notes: notes };
      notes.push('The UD record points at ' + ud.cid + ', which is not in the feed; opening it with no feed record (unsigned).');
      return { entry: { id: '(not in feed)', ipfs_cid: ud.cid }, cid: ud.cid, source: 'UD record (no feed entry)', notes: notes };
    }
    notes.push((ud && ud.why) || 'UD record not read') ; notes.push('no mismatch check possible.');
    if (tree) return { entry: tree, cid: tree.ipfs_cid, source: 'feed entry ' + tree.id + ' (UD record unreadable)', notes: notes };
    return { entry: null, cid: null, source: 'nothing', notes: notes.concat(['No ' + DOMAIN + ' entry in the feed.']) };
  }

  /* ---- Ghostkey check (never signs) ---- */
  /** Resolves {state:'ok'|'unsigned'|'bad', why}. fetchJson(path) -> Promise(sidecar). */
  function checkSignature(entry, fetchJson, V) {
    if (!entry || !entry.seat_sig || entry.signed !== true) return Promise.resolve({ state: 'unsigned', why: 'no Ghostkey sidecar for this entry' + (entry && entry.status ? ' (' + entry.status + ')' : '') });
    if (!SIG_RE.test(entry.seat_sig)) return Promise.resolve({ state: 'bad', why: 'sidecar path not allowed' });
    if (!V || !V.verifyItem) return Promise.resolve({ state: 'bad', why: 'verifier (rtor-verify.js) not loaded' });
    return fetchJson(entry.seat_sig).then(function (sc) {
      for (var i = 0; i < SIG_FIELDS.length; i++) if (String(sc[SIG_FIELDS[i]]) !== String(entry[SIG_FIELDS[i]])) return { state: 'bad', why: 'feed entry does not match the signed record (' + SIG_FIELDS[i] + ')' };
      if (sc.keyId !== ROOT_KEY_ID) return { state: 'bad', why: 'sidecar not signed by the pinned active root ' + ROOT_KEY_ID };
      return V.verifyItem(sc).then(function (r) { return r.ok ? { state: 'ok', why: 'signed by the pinned root ' + ROOT_KEY_ID + ' (' + String(sc.signedAt || '') + ')' } : { state: 'bad', why: r.why || 'signature invalid' }; });
    }).catch(function () { return { state: 'bad', why: 'sidecar unreadable' }; });
  }

  /* ---- fetch path: RTOR / local kubo first, public next ---- */
  function probe(url, ms, needRoots) {
    return timed(url, { method: 'HEAD' }, ms).then(function (r) { return r.ok && (!needRoots || !!r.headers.get('x-ipfs-roots')); }, function () { return false; });
  }
  /** Resolves {url,label,tier} or null. opts: local[] (gateway bases, in order), pub[] (bases), mirror (url|null) */
  function choosePath(cid, opts, report) {
    var locals = opts.local || [], i = 0;
    function nextLocal() {
      if (i >= locals.length) return Promise.resolve(null);
      var g = locals[i++], u = g + '/ipfs/' + cid + '/';
      report('trying RTOR / local IPFS ' + (g || 'same-origin') + '\u2026');
      return probe(u, 3500, true).then(function (ok) { return ok ? { url: u, label: 'RTOR (local IPFS gateway ' + (g || 'this engine') + ')', tier: 'rtor' } : nextLocal(); });
    }
    return nextLocal().then(function (hit) {
      if (hit) return hit;
      var cands = (opts.pub || []).map(function (g) { return { url: g.base + '/ipfs/' + cid + '/', label: 'public gateway fallback (' + g.name + ')', tier: 'public' }; });
      if (opts.mirror) cands.push({ url: opts.mirror, label: 'rizal.pw HTTPS mirror fallback (not content-addressed)', tier: 'mirror' });
      report('RTOR path not available; trying public paths\u2026');
      return Promise.all(cands.map(function (c) { return probe(c.url, 7000, false); })).then(function (oks) {
        for (var k = 0; k < cands.length; k++) if (oks[k]) return cands[k];
        return null;
      });
    });
  }

  function run(cfg) {
    var D = W.document, a = D.getElementById('gm-link'), n = D.getElementById('gm-note'), s = D.getElementById('gm-status');
    if (!a || !n || !W.fetch) return Promise.resolve();
    var base = cfg.base || '', feedUrl = cfg.feed || '/rtor/feed.json';
    var lines = [];
    var CLS = { ok: cfg.okClass || 'ok', warn: cfg.warnClass || 'warn' };
    function say(t, cls) { n.textContent = t; n.className = CLS[cls || 'warn']; }
    function status(arr) { if (!s) return; s.textContent = ''; arr.forEach(function (t) { var d = D.createElement('div'); d.textContent = t; s.appendChild(d); }); }
    say('GHOSTMACHINE: reading the UD record and the RTOR feed\u2026');
    a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true');
    return Promise.all([readUD(), timed(base + feedUrl, {}, 8000).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { return null; })]).then(function (x) {
      var ud = x[0], feed = x[1];
      if (!feed) { say('GHOSTMACHINE: RTOR feed not readable - not opening anything.', 'warn'); status(['feed unreadable (' + feedUrl + ')'].concat(ud.ok ? ['UD record: ' + ud.cid] : [ud.why])); return; }
      var pick = resolve(feed, ud);
      lines.push('UD record (ipfs.html.value): ' + (ud.ok ? ud.cid : ud.why));
      lines.push('Resolved from: ' + pick.source);
      pick.notes.forEach(function (t) { lines.push(t); });
      lines.push('Feed index signed flag: ' + (feed.signed === true ? 'true' : 'false (feed index unsigned)') + ' \u00b7 feed ' + String(feed.version || '?'));
      if (!pick.cid) { say('GHOSTMACHINE: no CID to open.', 'warn'); status(lines); return; }
      return checkSignature(pick.entry, function (p) { return timed(base + p, {}, 8000).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }, W.RTOR_VERIFY).then(function (sig) {
        var verified = sig.state === 'ok';
        lines.push('Ghostkey signature: ' + (verified ? 'VERIFIED (record only: the signature covers kind/id/version/name/size/sha256, not the CID) - ' : sig.state === 'unsigned' ? 'UNSIGNED, NOT VERIFIED - ' : 'FAILED - ') + sig.why);
        status(lines);
        var mirror = pick.entry && MIRROR_RE.test(pick.entry.mirror_url || '') ? pick.entry.mirror_url : null;
        return choosePath(pick.cid, { local: cfg.local || ['http://127.0.0.1:4986', 'http://127.0.0.1:64839'], pub: cfg.pub || [{ name: 'Pinata', base: 'https://gateway.pinata.cloud' }, { name: 'ipfs.io', base: 'https://ipfs.io' }], mirror: mirror }, function (t) { say('GHOSTMACHINE: ' + t, 'warn'); }).then(function (path) {
          if (!path) { say('GHOSTMACHINE: ' + pick.cid + ' is not reachable on RTOR, any public gateway or the mirror right now. Nothing opened.', 'warn'); status(lines.concat(['path: none reachable'])); return; }
          lines.push('Fetch path: ' + path.label);
          status(lines);
          a.setAttribute('data-src', path.tier); a.removeAttribute('aria-disabled');
          a.target = '_blank'; a.rel = 'noopener noreferrer';
          if (verified) { a.href = path.url; say('GHOSTMACHINE: ' + path.label + ' \u00b7 Ghostkey record verified', 'ok'); }
          else {
            a.href = path.url;
            a.addEventListener('click', function (ev) { if (!W.confirm('UNVERIFIED: ' + (sig.state === 'unsigned' ? 'this entry is UNSIGNED' : 'the Ghostkey check FAILED') + ' (' + sig.why + '). Open ' + pick.cid + ' anyway?')) ev.preventDefault(); });
            say('GHOSTMACHINE: ' + path.label + ' \u00b7 ' + (sig.state === 'unsigned' ? 'UNSIGNED, NOT VERIFIED' : 'SIGNATURE FAILED') + ' - you will be asked before it opens', 'warn');
          }
        });
      });
    }).catch(function () { say('GHOSTMACHINE: check failed - not opening anything.', 'warn'); });
  }
  return { run: run, resolve: resolve, checkSignature: checkSignature, choosePath: choosePath, readUD: readUD, udCalldata: udCalldata, udDecode: udDecode, DOMAIN: DOMAIN };
});
