/* RTOR_CMD UI 0.2.1 — torrent-client-style panel (LIII / µTorrent / qBittorrent layout) over RTOR_CMD.
   Live real KB/s (page byte counts + node seed_bps/leech_bps), Surfaces/Landed proof (Signed ≠ landed),
   GHOSTCHAIN + KROG canonical, "Open in RCODE" magnet: links, embed for RCODE/spaces (?embed=rcode&space=&magnet=&hash=&feed=)
   and the postMessage bridge rzl.rtor.cmd.v1 / rtor.cmd.load. */
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;
  var CSS = '#rtor-cmd-ui{font:12px RIZAL,RFONT,Menlo,ui-monospace,monospace;color:#ddd;background:#111;border:1px solid #333;border-radius:6px;overflow:hidden}' +
    '#rtor-cmd-ui .bar{display:flex;gap:6px;padding:6px;background:#1a1a1a;border-bottom:1px solid #333;flex-wrap:wrap}' +
    '#rtor-cmd-ui button{background:#222;color:#eee;border:1px solid #444;border-radius:4px;padding:4px 8px;cursor:pointer}' +
    '#rtor-cmd-ui input{flex:1;min-width:160px;background:#000;color:#eee;border:1px solid #444;border-radius:4px;padding:4px}' +
    '#rtor-cmd-ui .tw{overflow-x:auto}#rtor-cmd-ui table{width:100%;border-collapse:collapse}#rtor-cmd-ui th,#rtor-cmd-ui td{padding:3px 6px;border-bottom:1px solid #222;text-align:left;white-space:nowrap}' +
    '#rtor-cmd-ui tr.sel{background:#2a2a40}#rtor-cmd-ui .pg{background:#333;height:8px;border-radius:4px;overflow:hidden;width:80px}#rtor-cmd-ui .pg i{display:block;height:100%;background:#3c6}' +
    '#rtor-cmd-ui .b{padding:1px 6px;border-radius:8px;font-size:10px}#rtor-cmd-ui .ok{background:#174;color:#bfb}#rtor-cmd-ui .no{background:#741;color:#fdb}#rtor-cmd-ui .mid{background:#552;color:#ffb}' +
    '#rtor-cmd-ui a{color:#8cf}#rtor-cmd-ui .tabs{display:flex;flex-wrap:wrap;border-top:1px solid #333;background:#181818}#rtor-cmd-ui .tabs button{border:0;border-radius:0;background:none}#rtor-cmd-ui .tabs .on{border-bottom:2px solid #c33}' +
    '#rtor-cmd-ui pre{margin:0;padding:6px;max-height:220px;overflow:auto;background:#0a0a0a;white-space:pre-wrap}#rtor-cmd-ui .st{padding:3px 6px;background:#1a1a1a;color:#aaa;border-top:1px solid #333}' +
    '#rtor-cmd-ui.embed{border-radius:0;border:0}';
  function el(t, a, kids) { var e = document.createElement(t); Object.keys(a || {}).forEach(function (k) { if (k === 'text') e.textContent = a[k]; else if (k === 'on') Object.keys(a.on).forEach(function (n) { e.addEventListener(n, a.on[n]); }); else e.setAttribute(k, a[k]); }); (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
  function fmt(n) { n = +n || 0; return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n >= 1024 ? (n / 1024).toFixed(1) + ' KB' : n + ' B'; }
  function etaS(s) { return s == null ? '∞' : s < 60 ? s + 's' : Math.floor(s / 60) + 'm' + (s % 60) + 's'; }
  function badge(state) { return el('span', { class: 'b ' + (state === 'LANDED' ? 'ok' : state === 'SIGNED-NOT-LANDED' ? 'mid' : 'no'), text: state }); }
  function mount(host, cfg) {
    host = typeof host === 'string' ? document.getElementById(host) : host; if (!host) return null;
    if (!document.getElementById('rtor-cmd-css')) document.head.appendChild(el('style', { id: 'rtor-cmd-css', text: CSS }));
    var R = root.RTOR_CMD, qs = new URLSearchParams((root.location && root.location.search) || '');
    var embed = qs.get('embed'), space = qs.get('space');
    if (embed) host.className = (host.className + ' embed').trim();
    var C = R.create(cfg || {}), sel = null, tab = 'console';
    var out = el('pre', { text: 'RTOR_CMD ' + R.VERSION + ' · root pin ' + R.ROOT_PIN + (embed ? ' · embed=' + embed : '') + (space ? ' · space=' + space : '') + ' · type help\n' });
    function print(x) { out.textContent += (typeof x === 'string' ? x : JSON.stringify(x, function (k, v) { return v instanceof Uint8Array ? '[' + v.length + ' bytes]' : v; }, 1)) + '\n'; out.scrollTop = 1e9; }
    function go(line) { print('> ' + line); return C.exec(line).then(function (r) { print(r); render(); return r; }); }
    var link = el('input', { placeholder: 'Paste magnet / sha256 link, or a command (help)' });
    link.addEventListener('keydown', function (e) { if (e.key === 'Enter' && link.value.trim()) { var v = link.value.trim(); link.value = ''; go(/^(magnet:|[0-9a-f]{64}$)/i.test(v) ? 'add ' + v : v); } });
    var file = el('input', { type: 'file', style: 'display:none' });
    file.addEventListener('change', function () { var f = file.files[0]; if (!f) return; f.arrayBuffer().then(function (b) { print('> add ' + f.name); return C.exec({ cmd: 'add', args: [{ name: f.name, bytes: new Uint8Array(b) }], flags: {} }); }).then(function (r) { print(r); render(); }); });
    var bar = el('div', { class: 'bar' }, [
      el('button', { text: '＋ Add file', on: { click: function () { file.click(); } } }), file,
      el('button', { text: '▶ Start', on: { click: function () { if (sel) go('seed ' + sel); } } }),
      el('button', { text: '⏸ Pause', on: { click: function () { if (sel) { C.state.transfers[sel].status = 'Paused'; render(); } } } }),
      el('button', { text: '✕ Remove', on: { click: function () { if (sel) { C.state.transfers[sel].status = 'Removed from view'; render(); } } } }),
      el('button', { text: '✍ Request signature', on: { click: function () { go('sign' + (sel ? ' ' + sel.slice(0, 8) : '')); } } }),
      el('button', { text: '⟳ Update', on: { click: function () { go('update'); } } }),
      el('button', { text: '⛓ Land check', on: { click: function () { if (sel) go('land ' + sel.slice(0, 8)); } } }), link]);
    var COLS = ['Name', 'Status', 'Progress', 'Size', 'Down', 'Up', 'Downloaded', 'Uploaded', 'ETA', 'Seeds', 'Peers', 'Priority', 'Signature', 'Landed', 'RCODE'];
    var tbody = el('tbody');
    var table = el('div', { class: 'tw' }, [el('table', {}, [el('thead', {}, [el('tr', {}, COLS.map(function (h) { return el('th', { text: h }); }))]), tbody])]);
    var pane = el('pre'), tabs = el('div', { class: 'tabs' }), st = el('div', { class: 'st' });
    var TABS = { files: 'Files', mail: 'Mail', sign: 'Sign Queue', peers: 'Peers', ghostchain: 'GHOSTCHAIN', surfaces: 'Surfaces / Landed', console: 'Console' };
    Object.keys(TABS).forEach(function (k) { tabs.appendChild(el('button', { text: TABS[k], 'data-k': k, on: { click: function () { tab = k; render(); if (k === 'peers') go('peers'); if (k === 'ghostchain') { go('status'); if (C.owner) go('krog'); } } } })); });
    function rcodeLink(t) { return t.sha256 ? el('a', { href: t.magnet || R.magnetFor(t), text: 'Open in RCODE', title: 'magnet: — RCODE RTORView.handle(url:) via onOpenURL' }) : el('span', { text: '—' }); }
    function render() {
      tbody.textContent = '';
      Object.keys(C.state.transfers).filter(function (s) { return s; }).forEach(function (s) {
        var t = C.state.transfers[s], tr = el('tr', { class: s === sel ? 'sel' : '', on: { click: function () { sel = s; render(); } } });
        var cells = [t.name, t.status, null, fmt(t.size), R.kbps(t.downRate || 0), R.kbps(t.upRate || 0), fmt(t.downloaded), fmt(t.uploaded), etaS(t.eta), String(t.seeds), String(t.peers), t.priority, null, null, null];
        cells.forEach(function (v, i) {
          var td = el('td');
          if (i === 2) td.appendChild(el('div', { class: 'pg', title: (t.progress | 0) + '%' }, [el('i', { style: 'width:' + (t.progress | 0) + '%' })]));
          else if (i === 12) td.appendChild(el('span', { class: 'b ' + (t.signed ? 'ok' : 'no'), text: t.signed ? 'SIGNED · ' + R.ROOT_PIN : 'UNSIGNED' }));
          else if (i === 13) td.appendChild(badge(t.landed || 'UNSIGNED'));
          else if (i === 14) td.appendChild(rcodeLink(t));
          else td.textContent = v; tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      Array.prototype.forEach.call(tabs.children, function (b) { b.className = b.getAttribute('data-k') === tab ? 'on' : ''; });
      var S = C.state; pane.style.display = tab === 'console' ? 'none' : ''; out.style.display = tab === 'console' ? '' : 'none'; pane.textContent = '';
      function line(txt, href) { pane.appendChild(document.createTextNode(txt)); if (href) { pane.appendChild(document.createTextNode('  ')); pane.appendChild(el('a', { href: href, text: 'Open in RCODE' })); } pane.appendChild(document.createTextNode('\n')); }
      if (tab === 'files') { var ks = Object.keys(S.transfers).filter(Boolean); if (!ks.length) line('(no files)'); ks.forEach(function (s) { var t = S.transfers[s]; line(s.slice(0, 8) + '  ' + t.kind + '  ' + t.name + '  ' + fmt(t.size), t.magnet); }); }
      if (tab === 'mail') { if (!S.mail.length) line('(no mail — mail @to "subject" body)'); S.mail.forEach(function (m) { line(m.dir + '  ' + m.to + '  ' + m.subject + '  [' + m.status + ']  ' + m.sha256.slice(0, 8)); }); }
      if (tab === 'sign') { var q = Object.keys(S.signQueue); if (!q.length) line('(sign queue empty)'); q.forEach(function (s) { var x = S.signQueue[s]; line(s.slice(0, 8) + '  ' + x.status + '  approve: rtor sign item ' + s.slice(0, 8), R.magnetFor({ sha256: s, name: x.item && x.item.name })); }); }
      if (tab === 'peers') { var n = S.node || {}; line('peer_active ' + (n.health ? n.health.peer_active : '— (needs a local RTOR lane)')); }
      if (tab === 'ghostchain') { var n2 = S.node || {}, k = S.krog;
        line('RTOR node: ' + (n2.client || '— (needs a local RTOR lane)') + (n2.chain_height != null ? '  height ' + n2.chain_height + '  head ' + String(n2.chain_head || '').slice(0, 12) : ''));
        line('KROG canonical: ' + (k ? 'count ' + k.count + '  head ' + k.head8 + '  verified ' + k.verified + (k.problems.length ? '  problems ' + k.problems.length : '') : '— (owner devices: krog)')); }
      if (tab === 'surfaces') { var ls = Object.keys(S.landed); if (!ls.length) line('(select a row → ⛓ Land check. Signed ≠ landed: LANDED only when every surface reads back the same hash)');
        ls.forEach(function (s) { var p = S.landed[s]; line(p.hash8 + '  ' + p.state); p.surfaces.forEach(function (x) { line('   ' + (x.ok ? '✔' : '✘') + ' ' + x.surface + '  ' + x.why); }); }); }
      status();
    }
    function status() {
      var r = C.rates(), S = C.state;
      st.textContent = '↓ ' + r.down + '  ↑ ' + r.up + '  · downloaded ' + fmt(r.downloaded) + ' · uploaded ' + fmt(r.uploaded) +
        (r.node_down != null || r.node_up != null ? '  · node seed ' + (r.node_up || '—') + ' leech ' + (r.node_down || '—') : '') +
        '  · transfers ' + Object.keys(S.transfers).filter(Boolean).length + ' · sign queue ' + Object.keys(S.signQueue).length + ' · delivered ' + S.delivered.length +
        ' · landed ' + Object.keys(S.landed).filter(function (k) { return S.landed[k].landed; }).length + ' · lane ' + C.lane().name + ' · root ' + R.ROOT_PIN;
    }
    C.on(function (ev) { if (ev === 'progress') status(); else if (ev !== 'exec') render(); });
    host.appendChild(el('div', { id: 'rtor-cmd-ui-inner' }, [bar, table, tabs, pane, out, st])); render();
    var br = R.bridge(C, root, cfg && cfg.bridge);
    setInterval(function () { status(); br.tick(); }, 1000);
    C.detect().then(function (l) { print('lane: ' + l.name + (l.app ? ' (' + l.app + ')' : '') + (l.why ? ' - ' + l.why : '')); render(); if (C.owner) C.exec('status').then(render); });
    setInterval(function () { if (C.owner) C.exec('status').then(status); else C.detect(); }, 5000);
    if (qs.get('feed')) go('update --feed ' + qs.get('feed'));
    if (qs.get('magnet')) go('add ' + qs.get('magnet'));
    else if (qs.get('hash')) go('add ' + qs.get('hash'));
    if (embed && root.parent && root.parent !== root) { try { root.parent.postMessage({ proto: R.PROTO, type: 'ready', version: R.VERSION, embed: embed, space: space, manifest: '/rtor/cmd/manifest.json' }, '*'); } catch (e) {} }
    return { cmd: C, exec: go, bridge: br };
  }
  root.RTOR_CMD_UI = { VERSION: '0.2.1', mount: mount };
  var auto = function () { var h = document.getElementById('rtor-cmd-ui'); if (h && !h.firstChild && root.RTOR_CMD) mount(h); };
  if (document.readyState !== 'loading') auto(); else document.addEventListener('DOMContentLoaded', auto);
})(typeof window !== 'undefined' ? window : globalThis);
