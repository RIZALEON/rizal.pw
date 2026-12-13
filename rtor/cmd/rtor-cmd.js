/* RTOR_CMD 0.2.0 — RTOR / GHOSTCHAIN command set + backend adapter for spaces, sites and RCODE (2026-12-12, BOTLATCH).
   Additive. Routes every verb to ThundR's backend first when a page loads it as window.RTOR_CLIENT (or create({backend})).
   Rules: no tunnels / outside relays; loopback only on owner devices; no fake delivery, no fake speeds
   (rates come from real byte counts or the node's own seed_bps/leech_bps, else 0.0 / null);
   delivery only after RTOR_VERIFY accepts the signed sidecar against pinned root 7c843e232d28;
   bots never sign ('sign' builds an UNSIGNED rzl.rtor.rootsignreq.v1 for Rizal's typed 'rtor sign item <sha8>');
   Signed != landed: LANDED only when every surface reads back the same hash (ghostchain-stage-signature). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.RTOR_CMD = factory(root);
}(typeof self !== 'undefined' ? self : globalThis, function (root) {
  'use strict';
  var VERSION = '0.2.0', PROTO = 'rzl.rtor.cmd.v1';
  var ROOT_PIN = '7c843e232d28';
  var COMMANDS = ['add', 'mail', 'get', 'seed', 'leech', 'peers', 'status', 'priority', 'update', 'sign', 'verify', 'land', 'ack', 'krog', 'help'];
  var PRIORITIES = ['low', 'normal', 'high', 'max'];
  var SITES = ['https://rizal.pw', 'https://rizal.info'];
  var TRACKER = 'https://rizal.pw/rtrackr';
  var LOCAL_RTOR = 'http://127.0.0.1:4986', LOCAL_RMAIL = 'http://127.0.0.1:8797', LOCAL_ASSM = 'http://127.0.0.1:8752';
  var BANNED_HOST = /trycloudflare|ngrok|loca\.lt|serveo|localtunnel|cloudflared/i;
  var EMBED_ORIGINS = [/^https:\/\/(www\.)?rizal\.(pw|info)$/, /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/, /^capacitor:\/\/localhost$/, /^null$/];
  var te = new TextEncoder();
  function now() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }
  function hex(u) { return Array.prototype.map.call(new Uint8Array(u), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function sha256Hex(bytes) { return crypto.subtle.digest('SHA-256', bytes).then(hex); }
  function b64(u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
  function toBytes(x) { return x instanceof Uint8Array ? x : (typeof x === 'string' ? te.encode(x) : new Uint8Array(x)); }
  function rid() { var a = new Uint8Array(16); crypto.getRandomValues(a); return hex(a); }
  function message(i) { return 'rlab-update-v1\n' + i.kind + '\n' + i.id + '\n' + i.version + '\n' + i.name + '\n' + (i.size | 0) + '\n' + String(i.sha256).toLowerCase(); }
  function safeUrl(u) { if (BANNED_HOST.test(String(u))) throw new Error('tunnel/relay host refused: ' + u); return u; }
  function magnetFor(it) { return 'magnet:?xt=urn:sha256:' + it.sha256 + (it.name ? '&dn=' + encodeURIComponent(it.name) : '') + '&tr=' + encodeURIComponent(TRACKER); }
  function parseMagnet(s) {
    s = String(s || '').trim();
    if (/^[0-9a-f]{64}$/i.test(s)) return { sha256: s.toLowerCase(), name: null, trackers: [] };
    if (/^[0-9a-f]{8}$/i.test(s)) return { sha8: s.toLowerCase(), name: null, trackers: [] };
    if (s.indexOf('magnet:?') !== 0) return null;
    var out = { btih: null, sha256: null, name: null, trackers: [] };
    s.slice(8).split('&').forEach(function (kv) {
      var p = kv.split('='), k = p[0], v = decodeURIComponent((p.slice(1).join('=') || '').replace(/\+/g, ' '));
      if (k === 'xt' && /^urn:btih:/i.test(v)) out.btih = v.slice(9).toLowerCase();
      if (k === 'xt' && /^urn:sha256:/i.test(v)) out.sha256 = v.slice(11).toLowerCase();
      if (k === 'dn') out.name = v;
      if (k === 'tr') { safeUrl(v); out.trackers.push(v); }
    });
    return (out.btih || out.sha256) ? out : null;
  }
  function parse(line) {
    var toks = [], re = /"([^"]*)"|'([^']*)'|(\S+)/g;
    String(line || '').replace(/^\s*rtor\s+/i, '').replace(re, function (_, a, b, c) { toks.push(a != null ? a : b != null ? b : c); return ''; });
    var cmd = (toks.shift() || '').toLowerCase(), args = [], flags = {};
    for (var i = 0; i < toks.length; i++) {
      if (/^--/.test(toks[i])) { var k = toks[i].slice(2); flags[k] = (toks[i + 1] && !/^--/.test(toks[i + 1])) ? toks[++i] : true; }
      else args.push(toks[i]);
    }
    return { cmd: cmd, args: args, flags: flags };
  }
  /* ---------- real byte-rate meter (sliding window; idle = 0) ---------- */
  function RateMeter(windowMs, clock) {
    var w = windowMs || 3000, clk = clock || now, samples = [], total = 0;
    return {
      add: function (n) { n = n | 0; if (n <= 0) return; total += n; samples.push([clk(), n]); },
      bps: function () { var t = clk(), s = 0; while (samples.length && t - samples[0][0] > w) samples.shift(); samples.forEach(function (x) { s += x[1]; }); return samples.length ? s / (w / 1000) : 0; },
      total: function () { return total; }
    };
  }
  function kbps(bps) { return (Math.max(0, bps || 0) / 1024).toFixed(1) + ' KB/s'; }
  function eta(remaining, bps) { return (remaining > 0 && bps > 0) ? Math.ceil(remaining / bps) : null; }
  /** Read a fetch Response body counting real bytes into meter; onChunk(bytesSoFar) per chunk. */
  function readCounted(resp, meter, onChunk) {
    if (resp.body && resp.body.getReader) {
      var rd = resp.body.getReader(), parts = [], got = 0;
      return (function pump() { return rd.read().then(function (r) {
        if (r.done) { var out = new Uint8Array(got), o = 0; parts.forEach(function (p) { out.set(p, o); o += p.length; }); return out; }
        parts.push(r.value); got += r.value.length; meter.add(r.value.length); if (onChunk) onChunk(got); return pump(); }); })();
    }
    return resp.arrayBuffer().then(function (b) { var u = new Uint8Array(b); meter.add(u.length); if (onChunk) onChunk(u.length); return u; });
  }
  function buildSignRequest(items, by, opts) {
    opts = opts || {};
    var list = items.map(function (it) {
      if (!/^[0-9a-f]{64}$/.test(String(it.sha256))) throw new Error('item sha256 must be 64 hex');
      var i = { label: it.label || (it.kind + ' ' + it.id), kind: it.kind, id: it.id, version: String(it.version), name: it.name, size: it.size | 0, sha256: String(it.sha256).toLowerCase() };
      i.messageB64 = b64(te.encode(message(i))); i.hash8 = i.sha256.slice(0, 8); i.magnet = magnetFor(i);
      return i;
    });
    return { schema: 'rzl.rtor.rootsignreq.v1', alg: 'p256', keyId: ROOT_PIN, nonce: opts.nonce || rid(),
      expiresAt: opts.expiresAt || new Date(Date.now() + 7 * 864e5).toISOString().replace(/\.\d+Z$/, 'Z'),
      requested_by: by || 'RTOR_CMD ' + VERSION, approval: 'owner command approves; GHOSTKEY device signs; bots never sign',
      approve_with: list.map(function (i) { return 'rtor sign item ' + i.hash8; }),
      place: 'RTOR-AUTOSIGN/signreq; hand-off RCODE Library/RtorSignReq 17e', signed: false, items: list };
  }
  function makeItem(kind, id, version, name, bytes) {
    var u = toBytes(bytes);
    return sha256Hex(u).then(function (h) { return { kind: kind, id: id, version: String(version), name: name, size: u.length, sha256: h, bytes: u }; });
  }
  /* ---------- Signed != landed (ghostchain-stage-signature) ----------
     surfaces: { 'rizal.pw': {sha256}, 'rizal.info': {sha256}, 'ghostchain': {present:true, head}, 'device:<name>': {ack_hash8} } */
  function landedProof(sha256, signed, surfaces, required) {
    sha256 = String(sha256 || '').toLowerCase(); var h8 = sha256.slice(0, 8), rows = [], missing = [];
    var req = required || ['rizal.pw', 'rizal.info', 'ghostchain'];
    Object.keys(surfaces || {}).forEach(function (k) { if (req.indexOf(k) < 0) req = req.concat(k); });
    req.forEach(function (k) {
      var s = (surfaces || {})[k], ok = false, why = 'no readback';
      if (s) {
        if (s.sha256 != null) { ok = String(s.sha256).toLowerCase() === sha256; why = ok ? 'byte-identical' : 'hash differs ' + String(s.sha256).slice(0, 8); }
        else if (s.ack_hash8 != null) { ok = String(s.ack_hash8).toLowerCase() === h8; why = ok ? 'ack names ' + h8 : 'ack names ' + s.ack_hash8; }
        else if (s.present != null) { ok = s.present === true; why = ok ? 'anchored' + (s.head ? ' head ' + String(s.head).slice(0, 12) : '') : 'not anchored'; }
        if (s.error) { ok = false; why = s.error; }
      }
      if (!ok) missing.push(k); rows.push({ surface: k, ok: ok, why: why });
    });
    var state = !signed ? 'UNSIGNED' : (missing.length ? 'SIGNED-NOT-LANDED' : 'LANDED');
    return { hash8: h8, sha256: sha256, signed: !!signed, state: state, landed: state === 'LANDED', surfaces: rows, missing: missing };
  }
  function create(cfg) {
    cfg = cfg || {};
    var V = cfg.verify || root.RTOR_VERIFY;
    var thundr = cfg.backend || root.RTOR_CLIENT || null;
    var bridge = cfg.rmailRtor || root.RMAIL_RTOR || null;
    var fetchFn = cfg.fetch || (typeof fetch === 'function' ? fetch.bind(root) : null);
    var sites = cfg.sites || SITES, assm = cfg.assmHost || LOCAL_ASSM;
    var owner = cfg.ownerDevice != null ? !!cfg.ownerDevice : /^(127\.0\.0\.1|localhost)$/.test((root.location && root.location.hostname) || '');
    var down = RateMeter(cfg.windowMs, cfg.clock), up = RateMeter(cfg.windowMs, cfg.clock);
    var state = { transfers: {}, signQueue: {}, delivered: [], mail: [], log: [], acks: {}, landed: {}, node: null, krog: null };
    var listeners = [];
    function emit(ev, d) { state.log.push({ t: new Date().toISOString(), ev: ev, d: d }); if (state.log.length > 500) state.log.shift(); listeners.forEach(function (f) { try { f(ev, d, state); } catch (e) {} }); }
    function viaThundr(cmd, a) { return thundr && typeof thundr[cmd] === 'function' ? Promise.resolve(thundr[cmd].apply(thundr, a)).then(function (r) { return { via: 'thundr', result: r }; }) : null; }
    function http(url, opt) {
      safeUrl(url); if (!fetchFn) return Promise.reject(new Error('no fetch'));
      if (opt && opt.body) up.add(te.encode(opt.body).length);
      return fetchFn(url, opt).then(function (r) { if (!r.ok) throw new Error('http-' + r.status); return readCounted(r, down); })
        .then(function (u) { return JSON.parse(new TextDecoder().decode(u)); });
    }
    function local(path, body) {
      if (!owner) return Promise.resolve({ via: 'none', ok: false, why: 'public visitor: local RTOR node is owner-device only (127.0.0.1:4986)' });
      return http(LOCAL_RTOR + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined)
        .then(function (r) { return { via: 'neo-rtor-0.2.6.4', ok: true, result: r }; }, function (e) { return { via: 'neo-rtor-0.2.6.4', ok: false, why: String(e.message || e) }; });
    }
    function track(it, status, extra) {
      var t = state.transfers[it.sha256] || { name: it.name, kind: it.kind, id: it.id, version: it.version, size: it.size, sha256: it.sha256, hash8: String(it.sha256 || '').slice(0, 8),
        progress: 0, downloaded: 0, uploaded: 0, seeds: 0, peers: 0, priority: 'normal', signed: false, landed: 'UNSIGNED' };
      Object.assign(t, extra || {}, { status: status }); if (t.sha256) t.magnet = magnetFor(t);
      state.transfers[it.sha256] = t; emit('transfer', t); return t;
    }
    /** Real rates: page-measured bytes + node-reported seed_bps / leech_bps (null when the node does not report them). */
    function rates() {
      var n = state.node || {};
      var nodeUp = typeof n.seed_bps === 'number' ? n.seed_bps : null, nodeDown = typeof n.leech_bps === 'number' ? n.leech_bps : null;
      var d = down.bps(), u = up.bps();
      return { down_bps: d, up_bps: u, down: kbps(d), up: kbps(u), downloaded: down.total(), uploaded: up.total(),
        node_seed_bps: nodeUp, node_leech_bps: nodeDown, node_up: nodeUp == null ? null : kbps(nodeUp), node_down: nodeDown == null ? null : kbps(nodeDown) };
    }
    /** Download a URL with real progress/KB/s on its transfer row; verifies sha256 when known. */
    function fetchTracked(url, it) {
      safeUrl(url); var t0 = now(), m = RateMeter(cfg.windowMs, cfg.clock);
      var t = track(it, 'Downloading', { progress: 0 });
      return fetchFn(url, { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('http-' + r.status);
        var size = it.size || Number(r.headers && r.headers.get && r.headers.get('content-length')) || 0;
        return readCounted(r, { add: function (n) { down.add(n); m.add(n); } }, function (got) {
          t.downloaded = got; t.downRate = m.bps(); t.progress = size ? Math.min(100, Math.floor(got * 100 / size)) : 0;
          t.eta = eta(size - got, t.downRate); emit('progress', { sha256: it.sha256, downloaded: got, size: size, down_bps: t.downRate, eta: t.eta });
        });
      }).then(function (u) {
        return sha256Hex(u).then(function (h) {
          var okHash = !it.sha256 || h === it.sha256;
          t.progress = okHash ? 100 : t.progress; t.ms = Math.round(now() - t0); t.downRate = 0; t.eta = null;
          t.status = okHash ? 'Downloaded (hash ok)' : 'Hash mismatch - refused'; emit('transfer', t);
          return { ok: okHash, bytes: okHash ? u : null, sha256: h, ms: t.ms };
        });
      });
    }
    function acceptSigned(sidecar, bytes) {
      if (!V || !V.verifyItemBytes) return Promise.resolve({ ok: false, why: 'RTOR_VERIFY not loaded - refused' });
      if (!sidecar || sidecar.keyId !== ROOT_PIN) return Promise.resolve({ ok: false, why: 'keyId is not pinned root ' + ROOT_PIN + ' - refused' });
      return V.verifyItemBytes(sidecar, toBytes(bytes)).then(function (r) {
        var sha = String(sidecar.sha256 || '').toLowerCase();
        if (!r.ok) { if (state.signQueue[sha]) state.signQueue[sha].status = 'rejected: ' + r.why; emit('reject', { sha256: sha, why: r.why }); return r; }
        var q = state.signQueue[sha]; if (q) { q.status = 'signed'; q.signedAt = new Date().toISOString(); }
        var t = track({ name: sidecar.name, kind: sidecar.kind, id: sidecar.id, version: sidecar.version, size: sidecar.size, sha256: sha }, 'Seeding (signed, landing…)', { signed: true, progress: 100, landed: 'SIGNED-NOT-LANDED' });
        var rec = { sha256: sha, hash8: sha.slice(0, 8), kind: sidecar.kind, id: sidecar.id, version: sidecar.version, name: sidecar.name, magnet: magnetFor({ sha256: sha, name: sidecar.name }), verifiedAt: new Date().toISOString(), signer: ROOT_PIN, landed: false };
        state.delivered.push(rec); emit('deliver', rec);
        var push = viaThundr('deliver', [rec, sidecar]) || local('/api/import', { sidecar: sidecar, sha256: sha, kind: sidecar.kind });
        return push.then(function (p) { return { ok: true, delivered: rec, transfer: t, push: p }; });
      });
    }
    /** Read back one item on every surface. entry: {sha256, url?} (url relative to site root). */
    function land(entry) {
      var sha = String(entry.sha256).toLowerCase(), surfaces = {};
      var jobs = sites.map(function (s) {
        var key = s.replace(/^https?:\/\//, '');
        if (!entry.url) return Promise.resolve(surfaces[key] = { error: 'no public url for this item' });
        return fetchFn(safeUrl(s + entry.url), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('http-' + r.status); return readCounted(r, down); })
          .then(sha256Hex).then(function (h) { surfaces[key] = { sha256: h }; }, function (e) { surfaces[key] = { error: key + ' ' + (e.message || e) }; });
      });
      jobs.push(fetchFn(safeUrl(sites[0] + '/rtrackr/data/rghostchain.json'), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('http-' + r.status); return readCounted(r, down); })
        .then(function (u) { var txt = new TextDecoder().decode(u), c = JSON.parse(txt); var head = c.tip || c.head || (c.blocks && c.blocks.length && c.blocks[c.blocks.length - 1].hash) || null;
          surfaces.ghostchain = { present: txt.indexOf(sha) >= 0, head: head }; }).catch(function (e) { surfaces.ghostchain = { error: 'ghostchain ' + (e.message || e) }; }));
      return Promise.all(jobs).then(function () {
        Object.keys(state.acks[sha] || {}).forEach(function (d) { surfaces['device:' + d] = { ack_hash8: state.acks[sha][d] }; });
        var signed = !!(state.transfers[sha] && state.transfers[sha].signed) || entry.signed === true;
        var p = landedProof(sha, signed, surfaces, cfg.requiredSurfaces); state.landed[sha] = p;
        if (state.transfers[sha]) { state.transfers[sha].landed = p.state; if (p.landed) state.transfers[sha].status = 'LANDED (all surfaces)'; }
        state.delivered.forEach(function (d) { if (d.sha256 === sha) d.landed = p.landed; });
        emit('landed', p); return p;
      });
    }
    function krog(since) {
      if (!owner) return Promise.resolve({ ok: false, why: 'KROG canonical is on the ASSM trusted-device gate (owner devices only)' });
      var q = since != null && since !== '' ? '?since=' + encodeURIComponent(since) : '';
      return http(assm + '/api/krog/canonical' + q).then(function (r) {
        if (r.schema !== 'krog-feed-v1') return { ok: false, why: 'unexpected schema ' + r.schema };
        var recs = Array.isArray(r.records) ? r.records : [];
        state.krog = { count: r.count, head: r.head, head8: String(r.head || '').slice(0, 12), verified: r.verified === true, problems: r.problems || [], file_sha256: r.file_sha256, pulled: recs.length,
          last: recs.length ? { seq: recs[recs.length - 1].seq, hash: recs[recs.length - 1].hash, author: recs[recs.length - 1].author, ts: recs[recs.length - 1].ts } : null };
        emit('krog', state.krog); return Object.assign({ ok: r.ok === true }, state.krog);
      }, function (e) { return { ok: false, why: 'krog ' + (e.message || e) }; });
    }
    function nodeStatus() {
      var th = viaThundr('status', []);
      return (th || local('/api/status')).then(function (r) { var s = r.result || null; if (s && typeof s === 'object') state.node = s; return r; });
    }
    var run = {
      help: function () { return Promise.resolve({ ok: true, commands: COMMANDS, usage: USAGE }); },
      add: function (a, f) {
        var src = a[0]; if (!src) return Promise.resolve({ ok: false, why: 'add <magnet|sha256|file>' });
        var mg = typeof src === 'string' ? parseMagnet(src) : null;
        var p = mg ? Promise.resolve({ kind: f.kind || 'file', id: mg.name || (mg.sha256 || mg.btih || mg.sha8), version: f.version || '1', name: mg.name || 'unnamed', size: 0, sha256: mg.sha256 || '', magnet: mg })
          : makeItem(f.kind || 'file', f.id || (src.name || 'file'), f.version || '1', src.name || f.name || 'file', src.bytes || src);
        return p.then(function (it) {
          var t = track(it, it.magnet ? 'Queued (leech)' : 'Staged (unsigned)', { priority: PRIORITIES.indexOf(f.priority) >= 0 ? f.priority : 'normal' });
          if (!it.magnet && it.bytes) { t.uploaded = 0; }
          var th = viaThundr('add', [it, f]); return (th || local(it.magnet ? '/api/leech' : '/api/seed', { kind: it.kind, id: it.id, name: it.name, sha256: it.sha256, size: it.size }))
            .then(function (r) { return { ok: true, transfer: t, backend: r }; });
        });
      },
      mail: function (a, f) {
        var to = a[0] || '@chaserizal', subject = a[1] || '', body = a.slice(2).join(' ');
        var th = viaThundr('mail', [to, subject, body, f]); if (th) return th.then(function (r) { r.ok = true; return r; });
        var env = bridge && bridge.drop ? bridge.drop(to, subject, body) : Promise.resolve({ kind: 'rmail', schema: 'rtor-rmail-drop-v1', to: to, subject: subject, body: body, created: new Date().toISOString() });
        return Promise.resolve(env).then(function (e) {
          return makeItem('rmail', 'rmail-' + rid().slice(0, 12), e.created, 'rmail-drop.json', JSON.stringify(e)).then(function (it) {
            state.mail.push({ dir: 'out', to: to, subject: subject, sha256: it.sha256, status: 'awaiting signature' });
            var req = buildSignRequest([it], f.by || 'RTOR_CMD mail'); state.signQueue[it.sha256] = { req: req, status: 'pending', item: it };
            track(it, 'Waiting for signature'); emit('signreq', req);
            return local('/api/import', { signreq: req }).then(function (r) { return { ok: true, envelope: e, signreq: req, delivered: false, note: 'delivered only after Rizal signs and the pinned root verifies', backend: r }; });
          });
        });
      },
      get: function (a, f) {
        var key = a[0]; if (!key) return Promise.resolve({ ok: false, why: 'get <sha256|sha8|magnet|mail|/path>' });
        var th = viaThundr('get', [key]); if (th) return th;
        if (key === 'mail') return Promise.resolve(bridge && bridge.status ? { ok: true, via: 'rmail-rtor.js v2', rmail: bridge.status(), signedOnly: true } : { ok: false, why: 'rmail-rtor.js v2 not loaded' });
        if (key.charAt(0) === '/') return fetchTracked(key, { kind: 'file', id: key, version: '1', name: key.split('/').pop(), size: f.size | 0, sha256: f.sha256 || '' }).then(function (r) { return { ok: r.ok, sha256: r.sha256, ms: r.ms, bytes: r.bytes ? r.bytes.length : 0 }; });
        var mg = parseMagnet(key) || {}, want = (mg.sha256 || mg.sha8 || key).toLowerCase();
        var hit = Object.keys(state.transfers).filter(function (s) { return s.indexOf(want) === 0; })[0];
        return local('/api/library').then(function (r) { return { ok: !!hit || r.ok, transfer: hit ? state.transfers[hit] : null, library: r.ok ? 'neo library queried' : r.why }; });
      },
      seed: function (a) { var th = viaThundr('seed', a); return th || local('/api/seed', { sha256: a[0] }); },
      leech: function (a) { var mg = parseMagnet(a[0]); if (!mg) return Promise.resolve({ ok: false, why: 'leech <magnet|sha256>' }); var th = viaThundr('leech', [mg]); return th || local('/api/leech', mg); },
      peers: function () { var th = viaThundr('peers', []); return th || nodeStatus().then(function (r) { return { ok: r.ok, via: r.via, peer_active: r.ok && r.result.health ? r.result.health.peer_active : null, why: r.why }; }); },
      status: function () {
        var gc = bridge && bridge.ghostchain ? Promise.resolve(bridge.ghostchain()).catch(function (e) { return { error: String(e) }; }) : Promise.resolve(null);
        return Promise.all([nodeStatus(), gc]).then(function (x) {
          return { ok: true, version: VERSION, root_pin: ROOT_PIN, owner_device: owner, backend: thundr ? 'ThundR RTOR_CLIENT' : 'Neo RTOR 0.2.6.4 / public read-only', node: x[0], ghostchain: x[1], rates: rates(), krog: state.krog,
            transfers: Object.keys(state.transfers).length, sign_pending: Object.keys(state.signQueue).filter(function (k) { return state.signQueue[k].status === 'pending'; }).length, delivered: state.delivered.length };
        });
      },
      priority: function (a) {
        var t = Object.keys(state.transfers).filter(function (s) { return s.indexOf(String(a[0] || '').toLowerCase()) === 0; })[0];
        if (!t || PRIORITIES.indexOf(a[1]) < 0) return Promise.resolve({ ok: false, why: 'priority <sha8> <' + PRIORITIES.join('|') + '>' });
        state.transfers[t].priority = a[1]; emit('transfer', state.transfers[t]);
        var th = viaThundr('priority', [t, a[1]]); return (th || Promise.resolve({ via: 'local-ui' })).then(function (r) { return { ok: true, transfer: state.transfers[t], backend: r }; });
      },
      update: function (a, f) {
        var th = viaThundr('update', [a, f]); if (th) return th;
        var feedUrl = f.feed || '/rtor/feed.json';
        if (!fetchFn) return Promise.resolve({ ok: false, why: 'no fetch' });
        safeUrl(feedUrl);
        return Promise.all([fetchTracked(feedUrl, { kind: 'feed', id: 'rtor-feed', version: 'live', name: 'feed.json', size: 0, sha256: '' }), fetchFn(feedUrl + '.sig.json', { cache: 'no-store' })]).then(function (rs) {
          if (!rs[0].ok || !rs[1].ok) return { ok: false, why: 'feed or sidecar HTTP ' + rs[1].status };
          return rs[1].json().then(function (sc) {
            delete state.transfers['']; 
            return acceptSigned(sc, rs[0].bytes).then(function (r) {
              if (!r.ok) return { ok: false, why: 'feed not verified: ' + r.why };
              var feed = JSON.parse(new TextDecoder().decode(rs[0].bytes));
              var signed = (feed.entries || []).filter(function (e) { return e.signed === true; });
              state.feed = { version: feed.version, entries: feed.entries || [] };
              return { ok: true, feed_version: feed.version, entries: (feed.entries || []).length, signed_entries: signed.length, unsigned_entries: (feed.entries || []).length - signed.length, delivered: r.delivered, ms: rs[0].ms };
            });
          });
        });
      },
      sign: function (a, f) {
        var keys = a.length ? a : Object.keys(state.transfers).filter(function (s) { return !state.transfers[s].signed && state.transfers[s].sha256; });
        var items = keys.map(function (k) { var s = Object.keys(state.transfers).filter(function (x) { return x.indexOf(String(k).toLowerCase()) === 0; })[0]; return s && state.transfers[s]; }).filter(function (x) { return x && x.sha256; });
        if (!items.length) return Promise.resolve({ ok: false, why: 'nothing staged to request a signature for' });
        var req = buildSignRequest(items, f.by || 'RTOR_CMD sign');
        items.forEach(function (it) { state.signQueue[it.sha256] = { req: req, status: 'pending', item: it }; track(it, 'Waiting for signature'); });
        emit('signreq', req);
        var th = viaThundr('sign', [req]);
        return (th || local('/api/import', { signreq: req })).then(function (r) { return { ok: true, signreq: req, signed: false, approve_with: req.approve_with, backend: r, note: 'bots never sign: Rizal types the approve_with command on the 17e' }; });
      },
      verify: function (a) { return acceptSigned(a[0], a[1]); },
      land: function (a, f) {
        var key = String(a[0] || '').toLowerCase(); if (!key) return Promise.resolve({ ok: false, why: 'land <sha8|sha256> [--url /path]' });
        var fe = ((state.feed && state.feed.entries) || []).filter(function (e) { return String(e.sha256).indexOf(key) === 0; })[0];
        var t = Object.keys(state.transfers).filter(function (s) { return s.indexOf(key) === 0; })[0];
        var sha = (fe && fe.sha256) || t || (key.length === 64 ? key : null); if (!sha) return Promise.resolve({ ok: false, why: 'unknown item ' + key });
        return land({ sha256: sha, url: f.url || (fe && fe.url), signed: fe ? fe.signed === true : undefined }).then(function (p) { p.ok = true; return p; });
      },
      ack: function (a) {
        var sha = String(a[0] || '').toLowerCase(), dev = a[1], h8 = String(a[2] || '').toLowerCase();
        if (!/^[0-9a-f]{8,64}$/.test(sha) || !dev || !/^[0-9a-f]{8}$/.test(h8)) return Promise.resolve({ ok: false, why: 'ack <sha256> <device> <hash8>' });
        var full = Object.keys(state.transfers).filter(function (s) { return s.indexOf(sha) === 0; })[0] || sha;
        (state.acks[full] = state.acks[full] || {})[dev] = h8; emit('ack', { sha256: full, device: dev, hash8: h8 });
        return Promise.resolve({ ok: true, sha256: full, device: dev, hash8: h8, matches: full.slice(0, 8) === h8 });
      },
      krog: function (a) { return krog(a[0]); }
    };
    var USAGE = {
      add: 'add <magnet:?…|sha256|file> [--priority high] — stage a file into the stream (unsigned until signed)',
      mail: 'mail <@to> "<subject>" <body…> — RMAIL drop → sign request → delivered after signature verifies',
      get: 'get <sha8|sha256|magnet|mail|/path> — retrieve a file or mail (live KB/s, hash-checked)',
      seed: 'seed <sha256>', leech: 'leech <magnet|sha256>', peers: 'peers', status: 'status — node, rates, GHOSTCHAIN, KROG',
      priority: 'priority <sha8> <low|normal|high|max>', update: 'update [--feed /rtor/feed.json] — pull + verify signed feed, auto-deliver',
      sign: 'sign [sha8…] — UNSIGNED sign request into the stream (Rizal signs)', verify: 'verify <sidecar> <bytes>',
      land: 'land <sha8> [--url /path] — Signed ≠ landed: read back rizal.pw + rizal.info + GHOSTCHAIN + device acks',
      ack: 'ack <sha256> <device> <hash8> — record a per-device ack', krog: 'krog [since] — KROG canonical (owner devices)', help: 'help'
    };
    function exec(line, extra) {
      var p = typeof line === 'string' ? parse(line) : line;
      if (COMMANDS.indexOf(p.cmd) < 0) return Promise.resolve({ ok: false, why: 'unknown command ' + p.cmd + ' (help)' });
      if (extra) p.args = p.args.concat(extra);
      emit('exec', { cmd: p.cmd, args: p.args.map(function (x) { return typeof x === 'string' ? x : '[bytes]'; }) });
      return run[p.cmd](p.args, p.flags || {}).catch(function (e) { return { ok: false, why: String(e && e.message || e) }; });
    }
    return { exec: exec, state: state, on: function (f) { listeners.push(f); }, acceptSigned: acceptSigned, land: land, rates: rates, fetchTracked: fetchTracked, krog: krog, usage: USAGE, owner: owner };
  }
  /* ---------- embed bridge for RCODE / spaces (postMessage) ----------
     In:  {proto:'rzl.rtor.cmd.v1', id, type:'exec', line}            → {proto, id, type:'result', result}
          {proto, id, type:'signreq', items:[{kind,id,version,name,size,sha256}]}  (UNSIGNED request only)
          {proto, id, type:'ack', sha256, device, hash8}
          {proto, id, type:'subscribe'}                                  → events stream to that window
          {proto, id, type:'hello'}                                      → {type:'hello', version, commands, root_pin}
          {type:'rtor.cmd.load', feedUrl?, magnet?, sha256?, signReq?}   (BUNI / Gizmo / WebView shorthand)
     Out events: {proto, type:'event', ev:'transfer'|'progress'|'rates'|'signreq'|'deliver'|'reject'|'landed'|'ack'|'krog', data} */
  function originOk(o, extra) { var list = EMBED_ORIGINS.concat(extra || []); return list.some(function (r) { return r instanceof RegExp ? r.test(String(o)) : r === o; }); }
  function bridge(C, win, opts) {
    opts = opts || {}; var subs = [];
    function post(target, origin, msg) { try { target.postMessage(Object.assign({ proto: PROTO }, msg), origin === 'null' ? '*' : origin); } catch (e) {} }
    C.on(function (ev, d) { subs.forEach(function (s) { post(s.src, s.origin, { type: 'event', ev: ev, data: ev === 'transfer' ? Object.assign({}, d, { bytes: undefined }) : d }); }); });
    function handle(e) {
      var m = e.data; if (!m || typeof m !== 'object') return null;
      if (!originOk(e.origin, opts.origins)) return null;
      var src = e.source || (win && win.parent), reply = function (r) { post(src, e.origin, { type: 'result', id: m.id, result: r }); return r; };
      if (m.type === 'rtor.cmd.load') {
        var jobs = [];
        if (m.feedUrl) jobs.push(C.exec({ cmd: 'update', args: [], flags: { feed: m.feedUrl } }));
        if (m.magnet || m.sha256) jobs.push(C.exec('add ' + (m.magnet || m.sha256)));
        if (m.signReq && Array.isArray(m.signReq.items)) jobs.push(Promise.resolve({ ok: true, signreq: buildSignRequest(m.signReq.items, m.signReq.requested_by || 'space') }).then(function (r) { C.state.signQueue[r.signreq.items[0].sha256] = { req: r.signreq, status: 'pending', item: r.signreq.items[0] }; return r; }));
        return Promise.all(jobs).then(function (rs) { return reply({ ok: true, results: rs }); }, function (er) { return reply({ ok: false, why: String(er) }); });
      }
      if (m.proto !== PROTO) return null;
      if (m.type === 'hello') return Promise.resolve(reply({ ok: true, version: VERSION, commands: COMMANDS, root_pin: ROOT_PIN, manifest: '/rtor/cmd/manifest.json' }));
      if (m.type === 'subscribe') { subs.push({ src: src, origin: e.origin }); return Promise.resolve(reply({ ok: true, subscribed: true, rates: C.rates() })); }
      if (m.type === 'exec') return C.exec(String(m.line || '')).then(reply);
      if (m.type === 'ack') return C.exec({ cmd: 'ack', args: [m.sha256, m.device, m.hash8], flags: {} }).then(reply);
      if (m.type === 'signreq') {
        try { var req = buildSignRequest(m.items || [], m.by || 'space'); req.items.forEach(function (i) { C.state.signQueue[i.sha256] = { req: req, status: 'pending', item: i }; });
          return Promise.resolve(reply({ ok: true, signreq: req, signed: false })); } catch (er) { return Promise.resolve(reply({ ok: false, why: String(er.message || er) })); }
      }
      return Promise.resolve(reply({ ok: false, why: 'unknown type ' + m.type }));
    }
    if (win && win.addEventListener) win.addEventListener('message', handle);
    return { handle: handle, subscribers: function () { return subs.length; }, tick: function () { subs.forEach(function (s) { post(s.src, s.origin, { type: 'event', ev: 'rates', data: C.rates() }); }); } };
  }
  return { VERSION: VERSION, PROTO: PROTO, ROOT_PIN: ROOT_PIN, COMMANDS: COMMANDS, SITES: SITES, parse: parse, parseMagnet: parseMagnet, magnetFor: magnetFor, buildSignRequest: buildSignRequest,
    makeItem: makeItem, message: message, RateMeter: RateMeter, kbps: kbps, eta: eta, landedProof: landedProof, originOk: originOk, bridge: bridge, create: create };
}));
