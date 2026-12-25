/* rfont-auto.js — RFONT feed auto-update for rizal.pw
   Staging only (2026-11-25). Fetches /fonts/rfont-feed.json network-first,
   falls back to the rfont-feed cache offline. If the feed version differs
   from the last seen version, loads the new faces with the FontFace API so
   the page can switch without a full HTML redeploy. Bots never sign the feed.
*/
(function (root) {
  var FEED = "/fonts/rfont-feed.json";
  var KEY = "rfont-feed-version";
  var CACHE = "rfont-feed";

  function loadFeed() {
    return fetch(FEED, { cache: "no-cache", credentials: "same-origin" })
      .then(function (r) {
        if (!r.ok) throw new Error("feed " + r.status);
        if (root.caches) {
          var clone = r.clone();
          caches.open(CACHE).then(function (c) { return c.put(FEED, clone); }).catch(function () {});
        }
        return r.json();
      })
      .catch(function () {
        if (!root.caches) return Promise.reject(new Error("feed unavailable"));
        return caches.open(CACHE).then(function (c) {
          return c.match(FEED, { ignoreSearch: true });
        }).then(function (h) {
          if (!h) throw new Error("feed offline");
          return h.json();
        });
      });
  }

  function decide(prev, feed) {
    if (!feed || feed.schema !== "rfont-feed-v1" || !feed.version) {
      return { action: "ignore", reason: "bad-feed" };
    }
    if (prev == null || prev === "") {
      return { action: "seed", version: feed.version };
    }
    if (prev === feed.version) {
      return { action: "keep", version: feed.version };
    }
    /* RFONT 1.4.1 pin (2026-12-25): /rfont.css serves RFONT 1.4.1. A feed older than 1.4.1
       (the signed feed is 1.300) must not load its older faces over the 1.4.1 faces. */
    if (parseFloat(feed.version) < 1.401) {
      return { action: "keep", version: feed.version, reason: "older-than-rfont-1.4.1" };
    }
    return { action: "update", version: feed.version, previous: prev };
  }

  function primarySrc(feed) {
    var files = (feed.files || []).filter(function (f) { return f.role === "primary"; });
    files.sort(function (a, b) {
      return (a.format === "woff2" ? 0 : 1) - (b.format === "woff2" ? 0 : 1);
    });
    return files.map(function (f) {
      var fmt = f.format === "woff2" ? "woff2" : "truetype";
      return 'url("' + f.url + '") format("' + fmt + '")';
    }).join(", ");
  }

  function remember(version) {
    try { root.localStorage.setItem(KEY, version); } catch (e) {}
  }

  function readPrev() {
    try { return root.localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function cacheUrls(urls) {
    if (!root.caches || !urls || !urls.length) return;
    caches.open(CACHE).then(function (c) {
      urls.forEach(function (u) { c.add(u).catch(function () {}); });
    }).catch(function () {});
  }

  function loadFaces(feed) {
    var src = primarySrc(feed);
    if (!src || typeof root.FontFace !== "function" || !root.document || !root.document.fonts) {
      return Promise.resolve({ loaded: false, reason: "no-fontface" });
    }
    var families = feed.families || ["RIZAL", "RIZAL Mono", "RFONT"];
    var ops = families.map(function (fam) {
      var face = new FontFace(fam, src, { weight: "100 900", style: "normal", display: "swap" });
      return face.load().then(function (f) { root.document.fonts.add(f); return fam; });
    });
    (feed.fallbacks || []).forEach(function (fb) {
      var files = fb.files || [];
      if (!files.length) return;
      files = files.slice().sort(function (a, b) {
        return (a.format === "woff2" ? 0 : 1) - (b.format === "woff2" ? 0 : 1);
      });
      var fsrc = files.map(function (f) {
        var fmt = f.format === "woff2" ? "woff2" : "truetype";
        return 'url("' + f.url + '") format("' + fmt + '")';
      }).join(", ");
      var ur = fb.unicode_range;
      (fb.families || []).forEach(function (fam) {
        var opts = { weight: "400", style: "normal", display: "swap" };
        if (ur) opts.unicodeRange = ur;
        var face = new FontFace(fam, fsrc, opts);
        ops.push(face.load().then(function (f) { root.document.fonts.add(f); return fam; }).catch(function () {}));
      });
    });
    var urls = (feed.files || []).concat([]).map(function (f) { return f.url; }).filter(Boolean);
    (feed.fallbacks || []).forEach(function (fb) {
      (fb.files || []).forEach(function (f) { if (f.url) urls.push(f.url); });
    });
    cacheUrls(urls);
    return Promise.all(ops).then(function () { return { loaded: true, version: feed.version }; });
  }

  function apply(feed) {
    var prev = readPrev();
    var d = decide(prev, feed);
    if (d.action === "ignore") return Promise.resolve(d);
    if (d.action === "keep" || d.action === "seed") {
      remember(feed.version);
      return Promise.resolve(d);
    }
    return loadFaces(feed).then(function (r) {
      remember(feed.version);
      d.loaded = !!(r && r.loaded);
      return d;
    });
  }

  function start() {
    return loadFeed().then(apply).catch(function () { return { action: "error" }; });
  }

  var api = {
    FEED: FEED,
    KEY: KEY,
    CACHE: CACHE,
    loadFeed: loadFeed,
    decide: decide,
    apply: apply,
    start: start,
    primarySrc: primarySrc
  };
  root.RfontAuto = api;
  if (root.document && !root.RFONT_AUTO_NO_START) {
    if (root.document.readyState === "loading") {
      root.document.addEventListener("DOMContentLoaded", function () { start(); });
    } else {
      start();
    }
  }

  /* RFONT 1.4.1 inside shadow DOM, same-origin iframes and dynamically created nodes (2026-12-25).
     Light DOM is covered by /rfont.css. Shadow roots do not see page stylesheets, so each shadow root
     (open or closed, existing or created later) gets one adopted RFONT stylesheet. Same-origin iframes
     get /rfont.css linked in. Cross-origin iframes cannot be styled from here. */
  var RFONT_STACK = 'RFONT, RIZAL, "RIZAL Mono", "Noto Sans Tagalog", "Noto Sans Mayan Numerals", "BabelStone Mayan Numerals", system-ui, -apple-system, "Segoe UI", sans-serif';
  var SHADOW_CSS = '@font-face{font-family:"RFONT";src:url("/rtor/ghost-serve/rboard/fonts/RFONT-1.4.1.woff2") format("woff2");font-weight:100 900;font-style:normal;font-display:swap}' +
    ':host{font-family:' + RFONT_STACK + ' !important}*{font-family:' + RFONT_STACK + ' !important}';
  var roots = [];
  function fontShadow(sr) {
    if (!sr || sr.__rfont) return sr;
    try {
      sr.__rfont = 1;
      roots.push(sr);
      if (root.CSSStyleSheet && sr.adoptedStyleSheets) {
        var sh = new CSSStyleSheet(); sh.replaceSync(SHADOW_CSS);
        sr.adoptedStyleSheets = sr.adoptedStyleSheets.concat([sh]);
      } else if (sr.appendChild) {
        var st = document.createElement('style'); st.textContent = SHADOW_CSS; sr.appendChild(st);
      }
      scanFrames(sr);
    } catch (e) {}
    return sr;
  }
  function fontFrame(f) {
    try {
      var d = f.contentDocument; if (!d || !d.documentElement) return;
      if (!d.querySelector('link[href*="rfont.css"]')) {
        var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = '/rfont.css';
        (d.head || d.documentElement).appendChild(l);
      }
      if (d.fonts && d.fonts.load) d.fonts.load('16px RFONT').catch(function () {});
    } catch (e) {}
  }
  function scanFrames(scope) {
    try {
      var fs = scope.querySelectorAll ? scope.querySelectorAll('iframe,frame') : [];
      for (var i = 0; i < fs.length; i++) { (function (f) { fontFrame(f); f.addEventListener('load', function () { fontFrame(f); }); })(fs[i]); }
      var all = scope.querySelectorAll ? scope.querySelectorAll('*') : [];
      for (var j = 0; j < all.length; j++) if (all[j].shadowRoot) fontShadow(all[j].shadowRoot);
    } catch (e) {}
  }
  /* Light DOM on pages that link a folder-local rfont.css (e.g. rtor/ghost-serve/*, sites/frankensteinrizal/*)
     instead of the shared /rfont.css: link the one shared /rfont.css so RFONT 1.4.1 and --rfont apply there too. */
  function fontDocument() {
    try {
      var ls = document.querySelectorAll('link[rel~="stylesheet"]');
      for (var i = 0; i < ls.length; i++) { try { if (new URL(ls[i].href, location.href).pathname === '/rfont.css') return; } catch (e) {} }
      if (document.getElementById('rfont-shared')) return;
      var l = document.createElement('link'); l.id = 'rfont-shared'; l.rel = 'stylesheet'; l.href = '/rfont.css';
      (document.head || document.documentElement).appendChild(l);
    } catch (e) {}
  }
  function installShadowFont() {
    fontDocument();
    if (!root.document || !root.Element || Element.prototype.__rfontPatched) return;
    var orig = Element.prototype.attachShadow;
    if (orig) {
      Element.prototype.attachShadow = function (init) { return fontShadow(orig.call(this, init)); };
      Element.prototype.__rfontPatched = 1;
    }
    var scanAll = function () { scanFrames(document); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scanAll); else scanAll();
    root.addEventListener('load', scanAll);
    if (root.MutationObserver) {
      new MutationObserver(function (ms) {
        ms.forEach(function (m) {
          for (var i = 0; i < m.addedNodes.length; i++) {
            var n = m.addedNodes[i]; if (n.nodeType !== 1) continue;
            if (n.shadowRoot) fontShadow(n.shadowRoot);
            if (/^(IFRAME|FRAME)$/.test(n.tagName)) { fontFrame(n); n.addEventListener('load', function () { fontFrame(this); }); }
            scanFrames(n);
          }
        });
      }).observe(document.documentElement, { childList: true, subtree: true });
    }
  }
  api.fontShadow = fontShadow;
  api.shadowRoots = function () { return roots.slice(); };
  installShadowFont();
})(typeof window !== "undefined" ? window : globalThis);
