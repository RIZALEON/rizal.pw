/* RENJIN 17e Hot-Patch v2 (2027-01-01, zero size cap): hot v2 · 5G ok + borderflow + top-right ghost + 17e RMAIL send/recv */
(function(){
  try {
    var shell = document.getElementById('shell');
    if (!shell) return 'no-shell';
    var S = window.__RTRACER_BORDERFLOW__;
    if (S && S.shell === shell && document.getElementById('rtracer-borderflow')) { return 'already'; }

    // ---- 1) border follows the macOS window, WITHOUT taking away the shell's own drag / resize ----
    // 2027-01-01 b19 (Rizal 10:03 AM MT: "make sure it doesn't affect the maneuverability of any of the corners/angles").
    // Only the window resize event re-fits the shell. No MutationObserver, no pointerup/dblclick hooks,
    // so the shell's own drag, corner/edge resize and double-click maximise behave exactly as before.
    function vpSize(){
      return { w: window.innerWidth || document.documentElement.clientWidth,
               h: window.innerHeight || document.documentElement.clientHeight };
    }
    function rectOf(){
      var b = shell.getBoundingClientRect();
      return { x: b.left, y: b.top, w: b.width, h: b.height };
    }
    function isFull(r, vp){
      // the CSS inset fill leaves a small margin (~8-20px) on every side
      return r.x <= 24 && r.y <= 24 && (vp.w - (r.x + r.w)) <= 24 && (vp.h - (r.y + r.h)) <= 24;
    }
    function outOfBounds(r, vp){
      return (r.x + r.w) < 56 || r.x > vp.w - 56 || r.y > vp.h - 56 || r.y < 0 || r.w > vp.w + 1 || r.h > vp.h + 1;
    }
    function writeRect(r){
      var st = shell.style;
      st.inset = 'auto';
      st.left = Math.round(r.x) + 'px';
      st.top = Math.round(r.y) + 'px';
      st.width = Math.round(r.w) + 'px';
      st.height = Math.round(r.h) + 'px';
    }
    function fillToViewport(){
      var st = shell.style;
      st.inset = ''; st.left = ''; st.top = ''; st.right = ''; st.bottom = ''; st.width = ''; st.height = '';
    }
    var lastVP = vpSize();
    var userPlaced = false;   // true once the user dragged / resized / double-clicked the shell
    function markUser(){ userPlaced = true; if (window.__RTRACER_BORDERFLOW__) window.__RTRACER_BORDERFLOW__.userPlaced = true; }
    function onWindowResize(){
      var vp = vpSize();
      var prev = lastVP;
      lastVP = vp;
      if (vp.w === prev.w && vp.h === prev.h) return;
      var r = rectOf();
      if (!userPlaced || isFull(r, prev)) {
        // shell was filling the window (or never touched): keep filling it
        fillToViewport();
        return;
      }
      // user-placed shell: scale proportionally with the window, then clamp inside the new viewport
      var sx = prev.w > 0 ? vp.w / prev.w : 1;
      var sy = prev.h > 0 ? vp.h / prev.h : 1;
      var n = { x: r.x * sx, y: r.y * sy, w: r.w * sx, h: r.h * sy };
      n.w = Math.min(n.w, vp.w); n.h = Math.min(n.h, vp.h);
      n.x = Math.min(Math.max(n.x, Math.min(0, vp.w - n.w)), Math.max(0, vp.w - Math.min(56, n.w)));
      n.y = Math.min(Math.max(n.y, 0), Math.max(0, vp.h - Math.min(56, n.h)));
      writeRect(n);
    }
    function pin(){
      // called on (re)inject: only fix a shell that is stale/out of bounds; never override a user placement
      var vp = vpSize();
      lastVP = vp;
      var r = rectOf();
      if (!userPlaced && outOfBounds(r, vp)) fillToViewport();
    }
    pin();
    if (!(S && S.shell === shell)) {
      window.addEventListener('resize', onWindowResize);
      // observe user gestures only to remember that the shell was placed by hand (does not change geometry)
      shell.addEventListener('pointerdown', markUser, true);
    } else {
      userPlaced = !!S.userPlaced;
      S.markUser = markUser; S.onWindowResize = onWindowResize;
    }

    // ---- 2) styles ----
    if (!document.getElementById('rtracer-borderflow-css')) {
      var css = document.createElement('style');
      css.id = 'rtracer-borderflow-css';
      css.textContent = [
        '#rtracer-borderflow{position:absolute;left:36px;right:36px;bottom:5px;height:20px;display:flex;align-items:center;gap:8px;',
        'overflow:hidden;z-index:15;cursor:pointer;background:transparent;border:0;padding:0;margin:0;-webkit-user-select:none;user-select:none;',
        'font:500 11px/20px ui-monospace,"Cascadia Mono",SFMono-Regular,Menlo,Consolas,monospace;}',
        '#rtracer-borderflow .rt-dot{flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:#7b6cff;',
        'box-shadow:0 0 8px rgba(123,108,255,.95),0 0 16px rgba(123,108,255,.55);animation:rt-indigo-pulse 1.4s ease-in-out infinite;}',
        '@keyframes rt-indigo-pulse{0%,100%{opacity:.35;transform:scale(.8)}50%{opacity:1;transform:scale(1.2)}}',
        '#rtracer-borderflow .rt-view{position:relative;flex:1 1 auto;min-width:0;height:20px;overflow:hidden;',
        '-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 14px,#000 calc(100% - 14px),transparent 100%);',
        'mask-image:linear-gradient(90deg,transparent 0,#000 14px,#000 calc(100% - 14px),transparent 100%);}',
        '#rtracer-borderflow .rt-track{position:absolute;left:0;top:0;display:inline-flex;white-space:nowrap;will-change:transform;',
        'animation:rt-marquee 16s linear infinite;}',
        '#rtracer-borderflow .rt-seg{display:inline-block;white-space:nowrap;padding-right:64px;color:#3df58f;text-shadow:0 0 6px rgba(43,255,98,.35);}',
        '#rtracer-borderflow .rt-seg.rt-ota{color:#9a8cff;text-shadow:0 0 10px rgba(123,108,255,.9);font-weight:700;}',
        '@keyframes rt-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}',
        '#rtracer-borderflow .rt-track.rt-swap{animation-name:rt-marquee;}',
        /* subtle light flowing around the green border stroke */
        '#rtracer-border-glow{pointer-events:none;position:absolute;inset:-2px;border-radius:inherit;padding:2px;z-index:14;',
        'background:conic-gradient(from var(--rt-ang,0deg),rgba(123,108,255,0) 0deg,rgba(123,108,255,0) 250deg,rgba(123,108,255,.85) 320deg,rgba(170,255,200,.95) 345deg,rgba(123,108,255,0) 360deg);',
        '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;',
        'mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;',
        'animation:rt-border-spin 6s linear infinite;}',
        '@property --rt-ang{syntax:"<angle>";inherits:false;initial-value:0deg;}',
        '@keyframes rt-border-spin{to{--rt-ang:360deg}}',
        '@media (prefers-reduced-motion:reduce){#rtracer-borderflow .rt-track{animation-duration:24s}}'
      ].join('');
      document.head.appendChild(css);
    }

    // ---- 3) mount strip inside the border ----
    var strip = document.getElementById('rtracer-borderflow');
    if (!strip) {
      strip = document.createElement('div');
      strip.id = 'rtracer-borderflow';
      strip.setAttribute('role', 'button');
      strip.setAttribute('title', 'RTRACER · tap to expand');
      strip.innerHTML = '<span class="rt-dot" aria-hidden="true"></span><span class="rt-view"><span class="rt-track"><span class="rt-seg rt-a"></span><span class="rt-seg rt-b" aria-hidden="true"></span></span></span>';
      shell.appendChild(strip);
    } else if (strip.parentNode !== shell) {
      shell.appendChild(strip);
    }
    if (!document.getElementById('rtracer-border-glow')) {
      var glow = document.createElement('div');
      glow.id = 'rtracer-border-glow';
      glow.setAttribute('aria-hidden', 'true');
      shell.appendChild(glow);
    }
    // keep shell content clear of the strip
    var pb = parseFloat(getComputedStyle(shell).paddingBottom) || 0;
    if (pb < 28) shell.style.setProperty('padding-bottom', '28px', 'important');
    pin();

    var track = strip.querySelector('.rt-track');
    var segA = strip.querySelector('.rt-a');
    var segB = strip.querySelector('.rt-b');
    var lines = (S && S.lines && S.lines.length) ? S.lines.slice() : ['NOW working · connecting UNLI TURBO'];
    var idx = 0;

    function fit(){
      // constant ~45 px/s flow regardless of text length or window width
      var w = segA.getBoundingClientRect().width || 400;
      var dur = Math.max(6, w / 45);
      track.style.animationDuration = dur.toFixed(2) + 's';
    }
    function render(){
      var t = lines[idx % lines.length] || '';
      var isOta = t.indexOf('Update b') === 0;
      segA.classList.toggle('rt-ota', isOta); segB.classList.toggle('rt-ota', isOta);
      if (segA.textContent !== t) { segA.textContent = t; segB.textContent = t; }
      fit();
    }
    render();

    function open(ev){
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      try { window.webkit.messageHandlers.rtracer.postMessage({ open: true }); } catch (e) {}
    }
    strip.addEventListener('pointerdown', function(ev){ ev.stopPropagation(); });
    strip.addEventListener('click', open);

    var api = {
      shell: shell,
      lines: lines,
      pin: pin,
      setLines: function(arr){
        if (!arr || !arr.length) return 'empty';
        var clean = [];
        for (var i = 0; i < arr.length; i++) { var s = String(arr[i] || '').trim(); if (s && clean.indexOf(s) < 0) clean.push(s); }
        if (!clean.length) return 'empty';
        var cur = lines[idx % lines.length];
        api.lines = clean; lines = clean;
        var at = clean.indexOf(cur);
        idx = at >= 0 ? at : 0;
        render();
        return 'ok ' + clean.length;
      }
    };
    window.__RTRACER_BORDERFLOW__ = api;

    // rotate through live updates; never pauses
    if (!(S && S.rotateTimer)) {
      api.rotateTimer = setInterval(function(){
        var a = window.__RTRACER_BORDERFLOW__;
        if (!a || a.lines.length < 2) return;
        a.idx = ((a.idx || 0) + 1) % a.lines.length;
        var A = document.querySelector('#rtracer-borderflow .rt-a');
        var B = document.querySelector('#rtracer-borderflow .rt-b');
        var T = document.querySelector('#rtracer-borderflow .rt-track');
        if (!A || !B || !T) return;
        var t = a.lines[a.idx] || '';
        var isOta = t.indexOf('Update b') === 0;
        A.classList.toggle('rt-ota', isOta); B.classList.toggle('rt-ota', isOta);
        A.textContent = t; B.textContent = t;
        var w = A.getBoundingClientRect().width || 400;
        T.style.animationDuration = Math.max(6, w / 45).toFixed(2) + 's';
      }, 4500);
    } else { api.rotateTimer = S.rotateTimer; }
    window.addEventListener('resize', function(){ setTimeout(fit, 30); });
    return 'installed';
  } catch (e) { return 'error ' + (e && e.message || e); }
})();

/* rmail-ghost-badge.js — RENJIN header RMAIL ghost icon (2027-01-01, Rizal: "add a tiny icon just to the
 * right of signing, if clicked will open rmail, if there is a new mail the letter portion will start
 * blinking orange gold"). Staged by RthundR; NOT built or installed.
 *
 * Add-only: injects itself, never edits R-SHELLwindow.html. Mounts a 19x16 inline SVG (the 14x14 green
 * Pac-Man ghost + 7x5 purple letter, renjin-ghost-mail.svg) as the last child of #gk-panel, i.e. right
 * after "... ACTIVE · signing". The GHOSTKEY panel rewrites #gk-panel via textContent when its text
 * changes, which drops the icon; a MutationObserver puts it back.
 *
 * Mail state comes from native (App/RMailGhostBadge.swift) through window.__RMAIL_GHOST__.setState({new:N}).
 * The page itself does not poll :8752 (the shell is loaded from file://, and native polling avoids any
 * CORS / mixed-origin question). Click posts "open" to the "rmailGhost" native handler, which saves the
 * last-seen time, stops the blink and opens /Applications/RMAIL.app.
 * Only the letter rects (class rmail-letter) blink; the ghost body and eyes never change. */
(function () {
  'use strict';
  if (window.__RMAIL_GHOST__ && window.__RMAIL_GHOST__.version) { window.__RMAIL_GHOST__.mount(); return 'already'; }

  var SVG = "<svg id=\"rmail-ghost-svg\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" width=\"19\" height=\"16\" viewBox=\"-1 -1 19 16\" shape-rendering=\"crispEdges\">\n<rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"0\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"0\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"0\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"0\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"0\" y=\"12\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"0\" y=\"13\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"1\" y=\"3\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"1\" y=\"4\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"1\" y=\"5\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"1\" y=\"6\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"1\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"1\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"1\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"1\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"1\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"1\" y=\"12\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"1\" y=\"13\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"2\" y=\"2\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"2\" y=\"3\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"2\" y=\"4\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"2\" y=\"5\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"2\" y=\"6\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"2\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"2\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"2\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"2\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"2\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"2\" y=\"12\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"3\" y=\"1\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"3\" y=\"2\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"3\" y=\"3\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"3\" y=\"4\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"3\" y=\"5\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"3\" y=\"6\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"3\" y=\"7\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"3\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"3\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"3\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"3\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"3\" y=\"12\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"3\" y=\"13\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"4\" y=\"1\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"4\" y=\"2\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"4\" y=\"3\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#040806\"/>\n<rect x=\"4\" y=\"6\" width=\"1\" height=\"1\" fill=\"#040806\"/>\n<rect x=\"4\" y=\"7\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"4\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"4\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"4\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"4\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"4\" y=\"12\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"4\" y=\"13\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"5\" y=\"0\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"5\" y=\"1\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"5\" y=\"2\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"5\" y=\"3\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"5\" y=\"4\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#040806\"/>\n<rect x=\"5\" y=\"6\" width=\"1\" height=\"1\" fill=\"#040806\"/>\n<rect x=\"5\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"5\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"5\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"5\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"5\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"5\" y=\"12\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"5\" y=\"13\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"0\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"1\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"2\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"3\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"4\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"5\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"6\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"6\" y=\"12\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"0\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"1\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"2\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"3\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"4\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"5\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"6\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"7\" y=\"12\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"8\" y=\"0\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"8\" y=\"1\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"8\" y=\"2\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"8\" y=\"3\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"8\" y=\"4\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"8\" y=\"5\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"8\" y=\"6\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"8\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"8\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"8\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"8\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"8\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"8\" y=\"12\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"8\" y=\"13\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"9\" y=\"1\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"9\" y=\"2\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"9\" y=\"3\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"9\" y=\"6\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"9\" y=\"7\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"9\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"9\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"9\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"9\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"9\" y=\"12\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"9\" y=\"13\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"10\" y=\"1\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"10\" y=\"2\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"10\" y=\"3\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"10\" y=\"5\" width=\"1\" height=\"1\" fill=\"#040806\"/>\n<rect x=\"10\" y=\"6\" width=\"1\" height=\"1\" fill=\"#040806\"/>\n<rect x=\"10\" y=\"7\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"10\" y=\"8\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"10\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"10\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"10\" y=\"11\" width=\"1\" height=\"1\" fill=\"#1FAE4E\"/>\n<rect x=\"10\" y=\"12\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"10\" y=\"13\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"11\" y=\"2\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"11\" y=\"3\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"11\" y=\"4\" width=\"1\" height=\"1\" fill=\"#EFFFF4\"/>\n<rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#040806\"/>\n<rect x=\"11\" y=\"6\" width=\"1\" height=\"1\" fill=\"#040806\"/>\n<rect x=\"11\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"11\" y=\"8\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"11\" y=\"9\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-flap\" fill=\"#D9D0FF\"/>\n<rect x=\"11\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"11\" y=\"11\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-fill\" fill=\"#8B5CF6\"/>\n<rect x=\"11\" y=\"12\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"12\" y=\"3\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"12\" y=\"4\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"12\" y=\"5\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"12\" y=\"6\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"12\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"12\" y=\"8\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"12\" y=\"9\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-fill\" fill=\"#8B5CF6\"/>\n<rect x=\"12\" y=\"10\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-flap\" fill=\"#D9D0FF\"/>\n<rect x=\"12\" y=\"11\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-fill\" fill=\"#8B5CF6\"/>\n<rect x=\"12\" y=\"12\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"12\" y=\"13\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"13\" y=\"6\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"13\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"13\" y=\"8\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"13\" y=\"9\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-fill\" fill=\"#8B5CF6\"/>\n<rect x=\"13\" y=\"10\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-fill\" fill=\"#8B5CF6\"/>\n<rect x=\"13\" y=\"11\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-flap\" fill=\"#D9D0FF\"/>\n<rect x=\"13\" y=\"12\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"13\" y=\"13\" width=\"1\" height=\"1\" fill=\"#3DFF7A\"/>\n<rect x=\"14\" y=\"8\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"14\" y=\"9\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-fill\" fill=\"#8B5CF6\"/>\n<rect x=\"14\" y=\"10\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-flap\" fill=\"#D9D0FF\"/>\n<rect x=\"14\" y=\"11\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-fill\" fill=\"#8B5CF6\"/>\n<rect x=\"14\" y=\"12\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"15\" y=\"8\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"15\" y=\"9\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-flap\" fill=\"#D9D0FF\"/>\n<rect x=\"15\" y=\"10\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-fill\" fill=\"#8B5CF6\"/>\n<rect x=\"15\" y=\"11\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-fill\" fill=\"#8B5CF6\"/>\n<rect x=\"15\" y=\"12\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"16\" y=\"8\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"16\" y=\"9\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"16\" y=\"10\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"16\" y=\"11\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n<rect x=\"16\" y=\"12\" width=\"1\" height=\"1\" class=\"rmail-letter rmail-letter-edge\" fill=\"#4C1D95\"/>\n</svg>";

  var CSS = [
    '#brand.rmail-title-row{display:flex!important;align-items:center;overflow:visible!important;text-overflow:clip!important;}',
    '#brand.rmail-title-row > .rmail-title-text{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '#rmail-ghost-badge{display:inline-block;vertical-align:middle;position:relative;top:-0.06em;margin:0 10px 0 auto;padding:0;border:0;background:transparent;font-size:inherit;flex:0 0 auto;align-self:center;',
    'width:1.54em;height:1.3em;line-height:0;cursor:pointer;-webkit-appearance:none;appearance:none;outline:none;}',
    '#rmail-ghost-badge svg{display:block;width:100%;height:100%;shape-rendering:crispEdges;image-rendering:pixelated;image-rendering:-moz-crisp-edges;}',
    '#rmail-ghost-badge:focus-visible{outline:1px solid #7B6CFF;outline-offset:1px;}',
    '#rmail-ghost-badge.rmail-new .rmail-letter-fill{animation:rmailLetterFill 1s steps(1,end) infinite;}',
    '#rmail-ghost-badge.rmail-new .rmail-letter-flap{animation:rmailLetterFlap 1s steps(1,end) infinite;}',
    '#rmail-ghost-badge.rmail-new .rmail-letter-edge{animation:rmailLetterEdge 1s steps(1,end) infinite;}',
    '@keyframes rmailLetterFill{0%,49.9%{fill:#8B5CF6}50%,100%{fill:#FFB020}}',
    '@keyframes rmailLetterFlap{0%,49.9%{fill:#D9D0FF}50%,100%{fill:#FFD66B}}',
    '@keyframes rmailLetterEdge{0%,49.9%{fill:#4C1D95}50%,100%{fill:#B36B00}}'
  ].join('');

  var state = { n: 0 };

  function ensureStyle() {
    if (document.getElementById('rmail-ghost-style')) return;
    var s = document.createElement('style');
    s.id = 'rmail-ghost-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function makeBadge() {
    var b = document.createElement('button');
    b.id = 'rmail-ghost-badge';
    b.type = 'button';
    b.innerHTML = SVG;
    b.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      try {
        var h = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.rmailGhost;
        if (h) h.postMessage({ action: 'open' });
      } catch (e) {}
    });
    return b;
  }

  function apply() {
    var b = document.getElementById('rmail-ghost-badge');
    if (!b) return;
    var tip = 'RMAIL · ' + state.n + ' new';
    if (b.getAttribute('title') !== tip) { b.setAttribute('title', tip); b.setAttribute('aria-label', tip); }
    if (state.n > 0) b.classList.add('rmail-new'); else b.classList.remove('rmail-new');
  }

  var observer = null;
  function mount() {
    // 2027-01-01 b20 (Rizal 10:06 AM MT): bigger ghost on the title line, right after "MODEL" in #brand.
    var panel = document.getElementById('brand');
    if (!panel) return 'no-brand';
    ensureStyle();
    var b = document.getElementById('rmail-ghost-badge');
    if (!b) b = makeBadge();
    // 2027-01-01 b22 (Rizal 10:14 AM MT): always the top right side bookend.
    // #brand becomes a flex row: title text in .rmail-title-text (truncates with ellipsis), ghost pinned right.
    panel.classList.add('rmail-title-row');
    var t = panel.querySelector(':scope > .rmail-title-text');
    if (!t) {
      t = document.createElement('span');
      t.className = 'rmail-title-text';
      while (panel.firstChild) {
        if (panel.firstChild === b) { panel.removeChild(b); continue; }
        t.appendChild(panel.firstChild);
      }
      panel.appendChild(t);
    } else {
      var n = panel.firstChild;
      while (n) { var nx = n.nextSibling; if (n !== t && n !== b) t.appendChild(n); n = nx; }
    }
    if (b.parentNode !== panel || panel.lastElementChild !== b) panel.appendChild(b);
    if (!observer && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(function () {
        var p = document.getElementById('brand');
        var g = document.getElementById('rmail-ghost-badge');
        if (p && (!g || g.parentNode !== p || p.lastElementChild !== g)) mount();
      });
      observer.observe(panel, { childList: true, characterData: true, subtree: true });
      if (panel.parentNode) observer.observe(panel.parentNode, { childList: true });
    }
    apply();
    return 'mounted';
  }

  function setState(s) {
    if (typeof s === 'string') { try { s = JSON.parse(s); } catch (e) { s = {}; } }
    s = s || {};
    var n = parseInt(s['new'], 10);
    state.n = isNaN(n) || n < 0 ? 0 : n;
    mount();
    return state.n;
  }

  window.__RMAIL_GHOST__ = { version: '1', mount: mount, setState: setState, get newCount() { return state.n; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
  return 'ok';
})();

/* RENJIN 17e Hot-Patch v2 (2027-01-01): hot v2 · 5G ok + off-LAN Send & Receive via api.rizal.pw (zero size cap) */
(function () {
  'use strict';
  window.__RENJIN_HOT_VERSION__ = 'hot-v2';
  var SEAT = '17e-renjin';
  var RID = 'Я-DEVICE-K3FMW4H8HT-RV';
  var WATCH = { '17e-renjin': 1, '17e-renjin@rizal.pw': 1, '17e@rizal.pw': 1, '17e': 1, 'iphone-17e': 1 };
  var OWN = { '17e-renjin': 1, '17e-renjin@rizal.pw': 1 };
  var KEY = 'renjin_17e_rmail_last_rx';
  var lastRx = Number(localStorage.getItem(KEY) || 0) || 0;
  var latestMsgs = [];

  function saveLastRx(v) {
    lastRx = Math.max(lastRx, v || Date.now());
    try { localStorage.setItem(KEY, String(lastRx)); } catch (e) {}
  }

  function ensureDrawer() {
    var d = document.getElementById('renjin-17e-rmail-drawer');
    if (d) return d;
    d = document.createElement('div');
    d.id = 'renjin-17e-rmail-drawer';
    d.style.cssText = 'position:fixed;inset:12px;z-index:99999;background:rgba(6,10,18,0.97);border:1.5px solid #7b6cff;border-radius:14px;padding:14px;color:#e6f4ea;font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;display:none;flex-direction:column;gap:10px;box-shadow:0 0 30px rgba(123,108,255,0.4);';
    d.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
        '<div><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#7b6cff;margin-right:6px"></span><strong>RMAIL 17e · hot v2 · 5G ok</strong></div>' +
        '<button id="rmail-17e-close" style="background:#1c2536;color:#e6f4ea;border:1px solid #3df58f;border-radius:6px;padding:4px 10px;font:inherit;cursor:pointer">✕</button>' +
      '</div>' +
      '<div id="rmail-17e-status" style="font-size:11px;color:#9a8cff">seat: 17e-renjin · endpoint: api.rizal.pw</div>' +
      '<div id="rmail-17e-list" style="flex:1 1 auto;overflow:auto;border:1px solid rgba(61,245,143,0.25);border-radius:8px;padding:8px;background:#050810"></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
        '<input id="rmail-17e-to" value="neo-renjin" placeholder="to_addr" style="width:120px;background:#0b1220;color:#3df58f;border:1px solid #3df58f;border-radius:6px;padding:6px;font:inherit">' +
        '<input id="rmail-17e-text" placeholder="Reply or message over 5G..." style="flex:1 1 160px;background:#0b1220;color:#e6f4ea;border:1px solid #7b6cff;border-radius:6px;padding:6px;font:inherit">' +
        '<button id="rmail-17e-send" style="background:#7b6cff;color:#fff;border:0;border-radius:6px;padding:6px 14px;font:inherit;font-weight:700;cursor:pointer">SEND</button>' +
      '</div>';
    document.body.appendChild(d);
    document.getElementById('rmail-17e-close').onclick = function () { d.style.display = 'none'; };
    document.getElementById('rmail-17e-send').onclick = sendNow;
    document.getElementById('rmail-17e-text').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') sendNow(); });
    return d;
  }

  function renderList() {
    var box = document.getElementById('rmail-17e-list');
    if (!box) return;
    if (!latestMsgs.length) {
      box.innerHTML = '<div style="opacity:.6">No messages yet for 17e-renjin. Send a reply below to test 5G outbound.</div>';
      return;
    }
    var html = '';
    for (var i = latestMsgs.length - 1; i >= 0; i--) {
      var m = latestMsgs[i] || {};
      var ts = m.rx ? new Date(m.rx).toLocaleTimeString() : '';
      var fr = String(m.from_addr || m.from || '?').replace(/</g, '&lt;');
      var to = String(m.to_addr || m.to || '?').replace(/</g, '&lt;');
      var tx = String(m.text || '').replace(/</g, '&lt;');
      html += '<div style="padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.08)">' +
        '<div style="font-size:10px;color:#3df58f">' + fr + ' → ' + to + ' · ' + ts + '</div>' +
        '<div style="margin-top:2px">' + tx + '</div></div>';
    }
    box.innerHTML = html;
  }

  function sendNow() {
    var toEl = document.getElementById('rmail-17e-to');
    var txEl = document.getElementById('rmail-17e-text');
    var stEl = document.getElementById('rmail-17e-status');
    var to = (toEl && toEl.value || 'neo-renjin').trim();
    var text = (txEl && txEl.value || '').trim();
    if (!text) return;
    if (stEl) stEl.textContent = 'Sending to ' + to + ' via api.rizal.pw...';
    fetch('https://api.rizal.pw/api/v1/rmail/enqueue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Rizal-Seat-RID': 'DEVICE-K3FMW4H8HT-RV' },
      body: JSON.stringify({ from_addr: SEAT, to_addr: to, text: text, rid: RID, kind: 'rmail' })
    }).then(function (r) { return r.json().then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (res) {
        if (res.status >= 200 && res.status < 300 && res.j && res.j.ok) {
          if (txEl) txEl.value = '';
          if (stEl) stEl.textContent = 'Sent OK (id ' + res.j.id + ') to ' + to + ' over internet';
          pollRmail();
        } else {
          if (stEl) stEl.textContent = 'Send error HTTP ' + res.status + ': ' + JSON.stringify(res.j);
        }
      }).catch(function (e) {
        if (stEl) stEl.textContent = 'Send failed: ' + (e && e.message || e);
      });
  }

  function openDrawer() {
    var d = ensureDrawer();
    d.style.display = 'flex';
    var newest = Date.now();
    for (var i = 0; i < latestMsgs.length; i++) {
      var rx = Number(latestMsgs[i].rx || 0) || 0;
      if (rx > newest) newest = rx;
    }
    saveLastRx(newest);
    if (window.__RMAIL_GHOST__) window.__RMAIL_GHOST__.setState({ 'new': 0 });
    renderList();
    pollRmail();
  }

  function bindGhostClick() {
    var g = document.getElementById('rmail-ghost-badge');
    if (!g || g.__renjinHotV2Bound) return;
    g.__renjinHotV2Bound = true;
    g.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      openDrawer();
    }, true);
  }

  function pollRmail() {
    bindGhostClick();
    fetch('https://api.rizal.pw/api/v1/rmail/messages?addr=17e-renjin&since=0', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        var msgs = d.messages || d.envelopes || d.items || [];
        latestMsgs = msgs;
        var count = 0;
        for (var i = 0; i < msgs.length; i++) {
          var m = msgs[i] || {};
          var to = String(m.to_addr || m.to || '').toLowerCase();
          var fr = String(m.from_addr || m.from || '').toLowerCase();
          var rx = Number(m.rx || m.ts || 0) || 0;
          if (WATCH[to] && !OWN[fr] && rx > lastRx) count++;
        }
        if (window.__RMAIL_GHOST__) window.__RMAIL_GHOST__.setState({ 'new': count });
        renderList();
      }).catch(function () {});
  }

  function pollHealth() {
    bindGhostClick();
    Promise.all([
      fetch('https://relay.rizal.pw/health', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch('https://api.rizal.pw/api/v1/health', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      var rq = (res[0] && typeof res[0].queue_depth === 'number') ? res[0].queue_depth : 0;
      var aq = (res[1] && typeof res[1].queue_depth === 'number') ? res[1].queue_depth : 0;
      var live = !!(res[0] && res[0].ok) || !!(res[1] && res[1].ok);
      var line = live
        ? ('NOW working · hot v2 · 5G ok · relay q' + rq + ' · api q' + aq + ' · seat 17e-renjin')
        : 'NOW working · hot v2 · offline · retrying';
      if (window.__RTRACER_BORDERFLOW__ && window.__RTRACER_BORDERFLOW__.setLines) {
        window.__RTRACER_BORDERFLOW__.setLines([line, 'hot v2 · 5G ok · RMAIL 17e-renjin send+recv live on api.rizal.pw']);
      }
    });
  }

  if (window.__RENJIN_17E_HOT_TIMERS__) {
    try { clearInterval(window.__RENJIN_17E_HOT_TIMERS__[0]); clearInterval(window.__RENJIN_17E_HOT_TIMERS__[1]); } catch (e) {}
  }
  pollRmail();
  pollHealth();
  window.__RENJIN_17E_HOT_TIMERS__ = [setInterval(pollRmail, 10000), setInterval(pollHealth, 5000)];
})();
