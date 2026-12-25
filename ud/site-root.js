/* site-root.js — add-only helper so this package works on path-style IPFS gateways (/ipfs/<cid>/).
 * Does not change https://rizal.pw Layer 2/3 URLs. */
(function (w) {
  if (w.__siteUrl) return;
  function withSlash(s) { return s && s.charAt(s.length - 1) !== "/" ? s + "/" : s; }
  function detect() {
    try {
      var tags = document.getElementsByTagName("script"), i, src, m;
      for (i = 0; i < tags.length; i++) {
        src = tags[i].src || "";
        if ((m = src.match(/^(.*\/)(?:rdragon-cryptosocial|rtrackr|rtor|rwallet)\//))) return m[1];
        if ((m = src.match(/^(.*\/)(?:sw-register|site-root)\.js(?:\?|#|$)/))) return m[1];
      }
    } catch (e) {}
    try {
      var p = (w.location && w.location.pathname) || "";
      var im = p.match(/^(.*?\/ipfs\/[^/]+\/)/);
      if (im) return (w.location.origin || "") + im[1];
      p = p.replace(/\/(?:rtrackr|rtor|login|ghostmachine|signals|torrent|simple-login|rwallet|renjin|rmail|rdragon-cryptosocial|tests)(?:\/.*)?$/, "/");
      p = p.replace(/[^/]+$/, "");
      if (!p) p = "/";
      return (w.location.origin || "") + p;
    } catch (e2) {}
    return "/";
  }
  var root = withSlash(detect());
  w.__SITE_ROOT__ = root;
  w.__siteUrl = function (p) {
    if (!p) return p;
    if (/^https?:\/\//i.test(p) || p.slice(0, 2) === "//" || p.charAt(0) === "#" || p.slice(0, 7) === "mailto:" || p.slice(0, 7) === "magnet:") return p;
    if (p.charAt(0) === "/") return root + p.replace(/^\/+/, "");
    return p;
  };
  w.__siteurl=w.__siteUrl;
  /* v6 (2026-12-11): root-absolute fetch()/XHR rewrite so in-page JSON loads (/rtor/feed.json,
   * /rtrackr/data/*.json, /data/auth/vault.json ...) resolve under /ipfs/<cid>/ and UD gateways.
   * No-op when the site is served at an origin root. Never touches absolute or cross-origin URLs. */
  try {
    var atOriginRoot = (root === ((w.location && w.location.origin) || "") + "/");
    if (!atOriginRoot && w.fetch && !w.fetch.__siteRoot) {
      var of = w.fetch;
      var nf = function (input, init) {
        try {
          if (typeof input === "string" && input.charAt(0) === "/" && input.charAt(1) !== "/") input = w.__siteUrl(input);
          else if (w.Request && input instanceof w.Request) {
            var u = new URL(input.url);
            if (u.origin === w.location.origin && u.href.indexOf(root) !== 0) input = new w.Request(w.__siteUrl(u.pathname) + u.search, input);
          }
        } catch (eF) {}
        return of.call(this, input, init);
      };
      nf.__siteRoot = true; w.fetch = nf;
    }
    if (!atOriginRoot && w.XMLHttpRequest && w.XMLHttpRequest.prototype.open && !w.XMLHttpRequest.prototype.open.__siteRoot) {
      var oo = w.XMLHttpRequest.prototype.open;
      var no = function (m, url) {
        var a = Array.prototype.slice.call(arguments);
        if (typeof url === "string" && url.charAt(0) === "/" && url.charAt(1) !== "/") a[1] = w.__siteUrl(url);
        return oo.apply(this, a);
      };
      no.__siteRoot = true; w.XMLHttpRequest.prototype.open = no;
    }
  } catch (eW) {}

  function rewriteAbs(p) {
    if (typeof p !== "string" || !p) return p;
    if (p.charAt(0) !== "/" || p.charAt(1) === "/") return p;
    return w.__siteUrl(p);
  }
  try {
    var sa = Element.prototype.setAttribute;
    if (sa) {
      Element.prototype.setAttribute = function (name, val) {
        var n = String(name || "").toLowerCase();
        if (n === "src" || n === "href" || n === "poster" || n === "data-src") val = rewriteAbs(val);
        return sa.call(this, name, val);
      };
    }
    ["HTMLImageElement", "HTMLScriptElement", "HTMLLinkElement", "HTMLAnchorElement",
     "HTMLSourceElement", "HTMLVideoElement", "HTMLIFrameElement", "HTMLAudioElement"].forEach(function (name) {
      try {
        var proto = w[name] && w[name].prototype;
        if (!proto) return;
        ["src", "href", "poster"].forEach(function (prop) {
          var desc = Object.getOwnPropertyDescriptor(proto, prop);
          if (!desc || !desc.set) return;
          Object.defineProperty(proto, prop, {
            configurable: true,
            enumerable: desc.enumerable,
            get: desc.get,
            set: function (v) { desc.set.call(this, rewriteAbs(v)); }
          });
        });
      } catch (e2) {}
    });

  function rewriteHtml(s) {
    if (typeof s !== "string") return s;
    return s.replace(/\s(src|href|poster|data-src)=(["'])(\/[^"']*)\2/gi, function (_, attr, q, u) {
      return " " + attr + "=" + q + rewriteAbs(u) + q;
    });
  }
  function fixTree(node) {
    if (!node) return;
    var list = [];
    if (node.nodeType === 1) {
      list.push(node);
      if (node.querySelectorAll) {
        var more = node.querySelectorAll("[src],[href],[poster],[data-src]");
        for (var i = 0; i < more.length; i++) list.push(more[i]);
      }
    }
    list.forEach(function (el) {
      ["src", "href", "poster", "data-src"].forEach(function (a) {
        if (!el.getAttribute) return;
        var v = el.getAttribute(a);
        if (v && v.charAt(0) === "/" && v.charAt(1) !== "/") {
          try { el.setAttribute(a, v); } catch (e) {}
        }
      });
    });
  }
  try {
    var ih = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
    if (ih && ih.set) {
      Object.defineProperty(Element.prototype, "innerHTML", {
        configurable: true,
        enumerable: ih.enumerable,
        get: ih.get,
        set: function (v) { ih.set.call(this, rewriteHtml(v)); }
      });
    }
    var iah = Element.prototype.insertAdjacentHTML;
    if (iah) {
      Element.prototype.insertAdjacentHTML = function (pos, html) {
        return iah.call(this, pos, rewriteHtml(html));
      };
    }
  } catch (e4) {}
  try {
    var mo = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var ns = muts[i].addedNodes;
        for (var j = 0; j < ns.length; j++) fixTree(ns[j]);
      }
    });
    var target = document.documentElement || document;
    mo.observe(target, { childList: true, subtree: true });
  } catch (e5) {}
  } catch (e3) {}
})(typeof window !== "undefined" ? window : this);
