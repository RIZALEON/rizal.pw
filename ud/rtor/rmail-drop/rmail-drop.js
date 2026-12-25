/* RTOR RMail Drop — PUBLIC retrieval + verify panel (rizal.pw/rtor, rizal.info/rtor, Renjin Torrent).
 * Retrieval only: feed entry → this site's webseed or a source URL you type → SAVE only after size + sha256 match,
 * then the sidecar is checked against the GHOSTKEY root 7c843e232d28 (public key read from /rtor/ghostkey.json and
 * pinned by keyId = sha256(raw pub)[:12]). No send, no upload, no signing, no keys, no private builds, no hosts or ports.
 * Private GhostChain envelopes (lane "private-ghostchain") are refused here: they are retrieved inside the ASSM sign-in. */
(function () {
  'use strict';
  var ROOT = '7c843e232d28', FEED = '/rtor/feed.json', RING = '/rtor/ghostkey.json';
  // ---------- incremental SHA-256 (WebCrypto has no streaming digest; used only for the whole-file hash of chunked entries) ----------
  var K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
  function Sha256() { this.h = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]); this.buf = new Uint8Array(64); this.bl = 0; this.len = 0; this.w = new Uint32Array(64); }
  Sha256.prototype._block = function (b, o) {
    var w = this.w, h = this.h, i, a, bb, c, d, e, f, g, hh, t1, t2;
    for (i = 0; i < 16; i++) w[i] = (b[o + 4 * i] << 24) | (b[o + 4 * i + 1] << 16) | (b[o + 4 * i + 2] << 8) | b[o + 4 * i + 3];
    for (i = 16; i < 64; i++) { var x = w[i - 15], y = w[i - 2];
      w[i] = (((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3)) + w[i - 7] + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10)) + w[i - 16]) | 0; }
    a = h[0]; bb = h[1]; c = h[2]; d = h[3]; e = h[4]; f = h[5]; g = h[6]; hh = h[7];
    for (i = 0; i < 64; i++) {
      t1 = (hh + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0; }
    h[0] += a; h[1] += bb; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  };
  Sha256.prototype.update = function (d) {
    var i = 0, n = d.length; this.len += n;
    if (this.bl) { while (i < n && this.bl < 64) this.buf[this.bl++] = d[i++]; if (this.bl === 64) { this._block(this.buf, 0); this.bl = 0; } }
    for (; i + 64 <= n; i += 64) this._block(d, i);
    while (i < n) this.buf[this.bl++] = d[i++]; return this;
  };
  Sha256.prototype.hex = function () {
    var bits = this.len * 8, pad = new Uint8Array(((this.bl < 56) ? 56 : 120) - this.bl + 8); pad[0] = 0x80;
    var hi = Math.floor(bits / 4294967296), lo = bits >>> 0, L = pad.length;
    pad[L - 8] = hi >>> 24; pad[L - 7] = hi >>> 16; pad[L - 6] = hi >>> 8; pad[L - 5] = hi; pad[L - 4] = lo >>> 24; pad[L - 3] = lo >>> 16; pad[L - 2] = lo >>> 8; pad[L - 1] = lo;
    this.update(pad); var s = ''; for (var j = 0; j < 8; j++) s += ('00000000' + this.h[j].toString(16)).slice(-8); return s;
  };
  // ---------- helpers ----------
  var hex = function (buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); };
  var b64d = function (s) { var r = atob(s), u = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; };
  var sha = function (bytes) { return crypto.subtle.digest('SHA-256', bytes).then(hex); };
  function derToP1363(der) {   // ECDSA DER → r||s (64 bytes) for WebCrypto
    if (der.length === 64) return der; var i = 2; if (der[1] & 0x80) i = 2 + (der[1] & 0x7f);
    function int() { i++; var l = der[i++], v = der.slice(i, i + l); i += l; while (v.length > 32 && v[0] === 0) v = v.slice(1); var o = new Uint8Array(32); o.set(v, 32 - v.length); return o; }
    var r = int(), s = int(), out = new Uint8Array(64); out.set(r, 0); out.set(s, 32); return out;
  }
  function msg(s) { return ['rlab-update-v1', s.kind, s.id, s.version, s.name, String(s.size), s.sha256].join('\n'); }
  function getJSON(u) { return fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + u); return r.json(); }); }
  function getBytes(u) { return fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + u); return r.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); }); }
  var rootKey = null;
  function loadRoot() {
    if (rootKey) return Promise.resolve(rootKey);
    return getJSON(RING).then(function (ring) {
      var r = (ring.roots || []).filter(function (x) { return x.keyId === ROOT && x.status === 'ACTIVE'; })[0]; if (!r) throw new Error('root ' + ROOT + ' not ACTIVE in ' + RING);
      var raw = b64d(r.pub); return sha(raw).then(function (h) { if (h.slice(0, 12) !== ROOT) throw new Error('ring pub does not hash to ' + ROOT);
        return crypto.subtle.importKey('raw', raw, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); });
    }).then(function (k) { rootKey = k; return k; });
  }
  // sidecar: TRUSTED only for rootP256 by 7c843e232d28 over the exact size/sha256 we computed
  function checkSidecar(meta, sideUrl) {
    if (!sideUrl) return Promise.resolve({ level: 'HASH-OK', why: 'no sidecar listed (unsigned)' });
    return fetch(sideUrl, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) return { level: 'HASH-OK', why: 'signature pending (no .sig.json yet)' };
      return r.json().then(function (s) {
        if (String(s.sha256) !== meta.sha256 || Number(s.size) !== Number(meta.size)) return { level: 'REFUSED', why: 'sidecar describes different bytes' };
        if (s.ed25519 && !s.rootP256) return { level: 'LEGACY', why: 'signed by superseded root e5833fdfbbfe (legacy only; not trusted for new releases)' };
        if (!s.rootP256 || s.keyId !== ROOT) return { level: 'REFUSED', why: 'not signed by root ' + ROOT };
        return loadRoot().then(function (k) { return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, derToP1363(b64d(s.rootP256)), new TextEncoder().encode(msg(s))); })
          .then(function (ok) { return ok ? { level: 'TRUSTED', why: 'GHOSTKEY root ' + ROOT } : { level: 'REFUSED', why: 'signature does not verify' }; });
      });
    });
  }
  function join(base, rel) { return new URL(rel.replace(/^\//, ''), base.replace(/\/?$/, '/')).href; }
  // retrieve one feed entry / pasted manifest from a source base (default: this site)
  function retrieve(meta, base, ui) {
    if (meta.lane === 'private-ghostchain' || /private|ASSM/i.test(String(meta.chain || ''))) return Promise.reject(new Error('private GhostChain build: not retrievable on public Pages (use the ASSM sign-in / RCODE / RTOR app)'));
    var chunked = meta.chunks && meta.chunks.length;
    if (!chunked) {
      ui('fetching ' + meta.name + ' …');
      return getBytes(join(base, meta.url)).then(function (b) {
        if (b.length !== Number(meta.size)) throw new Error('size mismatch: ' + b.length + ' vs ' + meta.size);
        return sha(b).then(function (h) { if (h !== meta.sha256) throw new Error('sha256 mismatch: ' + h); return { blob: new Blob([b]), sha256: h }; });
      });
    }
    var parts = [], whole = new Sha256(), i = 0, dir = meta.parts_base || meta.parts_dir || 'parts/';
    function next() {
      if (i >= meta.chunks.length) { var h = whole.hex(); if (h !== meta.sha256) throw new Error('whole-file sha256 mismatch'); return { blob: new Blob(parts), sha256: h }; }
      var c = meta.chunks[i]; ui('part ' + (i + 1) + '/' + meta.chunks.length + ' ' + c.name);
      return getBytes(join(base, dir + c.name)).then(function (b) { return sha(b).then(function (h) {
        if (h !== c.sha256 || b.length !== c.size) throw new Error('part ' + c.name + ' refused (hash)');
        whole.update(b); parts.push(new Blob([b])); i++; return next(); }); });
    }
    return next();
  }
  function save(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  // ---------- UI ----------
  function mount(root) {
    root.innerHTML = '<h2>RMail Drop · retrieve + verify</h2>' +
      '<p>Pick an entry from this site\'s RTOR feed, or paste an RTOR manifest. Files are fetched from this site (webseed) or a source address you type (for example your own RTOR seeder on your network; nothing is stored). <b>SAVE</b> unlocks only when size and sha256 match; then the sidecar is checked against GHOSTKEY root <code>' + ROOT + '</code>.</p>' +
      '<p><label>Feed entry <select data-r="sel"><option value="">loading feed…</option></select></label></p>' +
      '<details><summary>or paste a manifest</summary><textarea data-r="man" rows="6" style="width:100%;background:#020a02;color:#d6ffd0;border:1px solid #39ff14"></textarea></details>' +
      '<p><label>Source <input data-r="src" placeholder="(blank = this site)" style="width:70%;background:#020a02;color:#d6ffd0;border:1px solid #39ff14"></label></p>' +
      '<p><button data-r="go">RETRIEVE + VERIFY</button> <button data-r="save" disabled>SAVE</button></p><p data-r="st" class="warn"></p>' +
      '<details><summary>Drop route (how files get into RTOR)</summary><ol>' +
      '<li>Drops are made on Rizal\'s own devices (RCODE / RTOR app / the Neo seeder), never from this page. This page cannot send or upload.</li>' +
      '<li>The device builds an RMail envelope (<code>rzl.rmail.drop.v1</code>): file, size, sha256, 48 MiB parts + <code>PARTS.sha256</code>, and an <b>unsigned</b> <code>rlab-update-v1</code> request.</li>' +
      '<li>Rizal signs on his GHOSTKEY device (<code>rtor sign &lt;kind&gt; &lt;sha8&gt;</code>). Bots never sign, seal or mint.</li>' +
      '<li>Public files: the seeder publishes the file + <code>.sig.json</code> and Rizal\'s signed feed lists it. Private builds go only to the private GhostChain behind the ASSM sign-in and are never listed here.</li>' +
      '<li>Anyone retrieves here (or with <code>rmail-drop get</code>): feed entry → seeder/leech or the 17e FILES list → SAVE → sha256 + sidecar vs <code>' + ROOT + '</code>.</li></ol></details>';
    var $ = function (k) { return root.querySelector('[data-r="' + k + '"]'); }, st = $('st'), result = null, feed = null;
    function ui(t, cls) { st.textContent = t; st.className = cls || 'warn'; }
    getJSON(FEED).then(function (f) { feed = f; var s = $('sel'); s.innerHTML = '<option value="">— choose —</option>';
      (f.entries || []).forEach(function (e, i) { if (e.lane === 'private-ghostchain' || !e.url || !e.sha256) return; var o = document.createElement('option'); o.value = i; o.textContent = e.kind + ':' + e.id + ' @' + e.version + ' · ' + e.size + ' B'; s.appendChild(o); });
    }).catch(function () { $('sel').innerHTML = '<option value="">feed not available</option>'; });
    $('go').onclick = function () {
      result = null; $('save').disabled = true; var meta;
      try { meta = $('man').value.trim() ? JSON.parse($('man').value) : (feed && feed.entries[$('sel').value]); } catch (e) { return ui('manifest is not JSON', 'bad'); }
      if (!meta) return ui('choose an entry or paste a manifest', 'bad');
      if (!meta.url && !(meta.chunks && meta.chunks.length)) return ui('entry has no url', 'bad');
      var base = $('src').value.trim() || location.origin + '/';
      if (!/^https?:\/\//.test(base)) return ui('source must be an http(s) address', 'bad');
      retrieve(meta, base, ui).then(function (r) {
        var side = meta.sig ? join(base, meta.sig) : (meta.url ? join(base, meta.url) + '.sig.json' : null);
        return checkSidecar({ size: meta.size, sha256: r.sha256 }, side).then(function (t) {
          if (t.level === 'REFUSED') throw new Error('sidecar: ' + t.why);
          result = { blob: r.blob, name: meta.name || 'download' }; $('save').disabled = false;
          ui('size + sha256 ✓ ' + r.sha256.slice(0, 12) + '… · ' + t.level + ' — ' + t.why, t.level === 'TRUSTED' ? 'ok' : 'warn');
        });
      }).catch(function (e) { ui('REFUSED: ' + e.message, 'bad'); });
    };
    $('save').onclick = function () { if (result) save(result.blob, result.name); };
  }
  window.RMAIL_DROP = { Sha256: Sha256, derToP1363: derToP1363, msg: msg, ROOT: ROOT };
  if (typeof document !== 'undefined') { var go = function () { var el = document.getElementById('rmail-drop'); if (el) mount(el); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go(); }
})();
