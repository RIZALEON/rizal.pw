/* rtunnel-embed.js — RTUNNEL HTML Component (staged 2026-12-26, UNSIGNED, STAGED ONLY).
   Built only from Rizal's own components and protocols:
     - door order + public-host local guard ......... rweb-sync-client.js / rweb-device-sync.js (RWEB integrated pack, all-device sync)
     - RMAIL routes /rmail/inbox?since=, /rmail/status, /api/rmail/messages ... RINTENDO RMAIL/RMESH schema (:8776 door)
     - port map + probe paths ....................... rcode-ports.js (RTOR :4986, ASSM :8752, RMAIL :8753, RWEB :8776,
                                                      bridge :8797, Moto RVPS :18089, Pixel RVPS :18189)
     - RDRAGON hook pattern (add-only) .............. rweb-device-sync.js hookCSP()
     - look: RFONT + RMAIL QuarantinedPanel green/purple + RWEB bar pills + GHOSTMACHINE badges
   Zero dependencies, zero CDN, offline-first. Works under file://, rlab://, local HTTP, RCODE WebView, RVM,
   and https://rizal.pw / https://rizal.info.
   READ-ONLY BY DEFAULT: only GET/HEAD are sent unless the host passes {write:true} explicitly.
   Never signs, never mints, never reads or holds keys. mail_auto_sign is always false (signing is command-only
   via GHOSTCHAIN / ЯBAT). Opens no tunnel or listener of its own: it only picks among routes that already exist.
   API: window.RTUNNEL = { v, probeAll, probe, getActiveBase, setRoute, routes, lanes, fetch, rmailInbox, assmSync,
                           transcripts, unblockRdragonSync, config, status, on }
   Element: <rtunnel-panel [compact] [no-auto-probe]>  (attributes: route, tunnel) */
(function (w, d) {
  "use strict";
  if (w.RTUNNEL && w.RTUNNEL.v) return;
  var V = "1.0.0";
  var KEY = "rtunnel.config.v1";
  var RID = "\u042fID-0001-3QQS";
  var HANDLE = "@chaserizal";
  var TIMEOUT = 3000;
  var NEO = "192.168.0.113";
  var NEO = "rizals-MacBook-Neo.local"; // Bonjour name; users can override with neoHost in rtunnel.config.v1

  /* Lane table (from rcode-ports.js + RMAIL/RWEB route contracts). probe = GET paths tried in order. */
  var LANES = [
    { id: "assm",   name: "ASSM",         port: 8752,  probe: ["/health", "/api/rmail/messages"], role: "canonical sync log" },
    { id: "rmail",  name: "RMAIL LAN",    port: 8753,  probe: ["/rmail/status", "/health", "/rmail/inbox"], role: "mail LAN door" },
    { id: "bridge", name: "RMAIL Bridge", port: 8797,  probe: ["/health", "/rmail/inbox", "/"], role: "RMail/ASSM bridge relay" },
    { id: "rweb",   name: "RWEB",         port: 8776,  probe: ["/health", "/rmail/status"], role: "RCODE sovereign door" },
    { id: "rpipe",  name: "RPIPE",        port: 8790,  probe: ["/health", "/"], role: "scribe / transcript pipe" },
    { id: "krog",   name: "KROG",         port: 8788,  probe: ["/health", "/krog", "/"], role: "krog-renjin http" },
    { id: "rcmp",   name: "RCMP",         port: 6340,  probe: ["/health", "/"], role: "rcmp autotranscript" },
    { id: "pixel",  name: "Pixel RVPS",   port: 18189, probe: ["/health", "/ping"], role: "Pixel RVPS plane" },
    { id: "moto",   name: "Moto RVPS",    port: 18089, probe: ["/health", "/ping"], role: "Moto RVPS plane" },
    { id: "rtor",   name: "RTOR",         port: 4986,  probe: ["/health"], role: "RTOR engine loopback" },
    { id: "ud",     name: "UD local",     port: 8796,  probe: ["/health", "/"], role: "local UD site", optional: true }
  ];
  var ROUTES = [
    { id: "auto",   name: "Auto (Local \u2192 LAN \u2192 HTTPS Tunnel)" },
    { id: "local",  name: "Localhost (127.0.0.1)" },
    { id: "neo",    name: "MacBook Neo LAN (" + NEO + ")" },
    { id: "pixel",  name: "Pixel RVPS (:18189)" },
    { id: "moto",   name: "Moto RVPS (:18089)" },
    { id: "rtor",   name: "RTOR (:4986)" },
    { id: "tunnel", name: "Custom HTTPS Tunnel URL" }
  ];

  /* ---------- storage (no secrets are ever stored) ---------- */
  function J(k, dflt) { try { var v = JSON.parse(w.localStorage.getItem(k)); return v == null ? dflt : v; } catch (e) { return dflt; } }
  function W(k, v) { try { w.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  var SECRETISH = /(seed|mnemonic|private|privkey|secret|password|passwd|token|ghostkey|\.dek)/i;
  function cleanConfig(c) {
    c = c && typeof c === "object" ? c : {};
    var out = { route: "auto", tunnel: "", neoHost: NEO, allowLocalOnPublic: false };
    if (ROUTES.some(function (r) { return r.id === c.route; })) out.route = c.route;
    if (typeof c.tunnel === "string") out.tunnel = normalizeTunnel(c.tunnel) || "";
    if (typeof c.neoHost === "string" && /^[a-z0-9.\-\[\]:]+$/i.test(c.neoHost)) out.neoHost = c.neoHost;
    out.allowLocalOnPublic = c.allowLocalOnPublic === true;
    return out;
  }
  var CFG = cleanConfig(J(KEY, {}));
  function saveConfig() { W(KEY, cleanConfig(CFG)); }

  function normalizeTunnel(u) {
    u = String(u || "").trim();
    if (!u) return "";
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    try {
      var p = new URL(u);
      if (p.username || p.password) return "";          /* never accept credentials in a URL */
      if (SECRETISH.test(p.host)) return "";            /* never accept secret-looking values */
      if (p.search || p.hash) { p.search = ""; p.hash = ""; }
      return p.href.replace(/\/$/, "");
    } catch (e) { return ""; }
  }

  /* ---------- environment ---------- */
  function qp(n) { try { return new URLSearchParams(location.search).get(n); } catch (e) { return null; } }
  function isPublic() { return /(^|\.)(rizal\.(pw|info)|github\.io|unstoppabledomains\.com|crypto\.limo)$/i.test(location.hostname); }
  function isLoopbackPage() { return location.protocol === "file:" || /^(127\.0\.0\.1|localhost|\[::1\])$/i.test(location.hostname); }
  function isAppScheme() { return /^(rlab|app|rcode|file)$/i.test(location.protocol.replace(":", "")); }
  function localAllowed() {
    if (!isPublic()) return true;
    if (w.RTUNNEL_ALLOW_LOCAL === true || qp("local") === "1" || CFG.allowLocalOnPublic) return true;
    try { if (w.localStorage.getItem("rweb.sync.allowLocal") === "1") return true; } catch (e) {}
    return false;
  }
  function mixedBlocked(url) { return location.protocol === "https:" && /^http:\/\//i.test(url); }
  function seat() {
    var s = w.RWEB_SEAT || qp("seat"); if (s) return String(s).toLowerCase();
    if (isPublic()) return "online";
    var ua = navigator.userAgent || "";
    if (/iPhone|iPad/i.test(ua)) return "17e";
    if (/Android/i.test(ua)) return /moto/i.test(ua) ? "moto" : "pixel3a";
    if (/Macintosh/i.test(ua)) return "neo";
    return "rvm";
  }
  function laneById(id) { for (var i = 0; i < LANES.length; i++) if (LANES[i].id === id) return LANES[i]; return null; }

  /* ---------- route → candidate bases ---------- */
  function hostBase(h, port) { var hh = /:/.test(h) && h[0] !== "[" ? "[" + h + "]" : h; return "http://" + hh + ":" + port; }
  function pageHost() { var h = location.hostname; return (!h || location.protocol === "file:" || isAppScheme()) ? "127.0.0.1" : h; }

  /* A candidate = { route, name, kind: "ports" | "single" | "static", host?, base? } */
  function candidatesFor(route) {
    var out = [], tun = CFG.tunnel;
    function local() { if (localAllowed()) out.push({ route: "local", name: "Localhost", kind: "ports", host: "127.0.0.1" }); }
    function lan() {
      if (!localAllowed()) return;
      var ph = pageHost();
      if (ph !== "127.0.0.1" && ph !== "localhost" && /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(ph)) out.push({ route: "neo", name: "LAN host " + ph, kind: "ports", host: ph });
      out.push({ route: "neo", name: "MacBook Neo LAN", kind: "ports", host: CFG.neoHost });
    }
    function tunnel() { if (tun) out.push({ route: "tunnel", name: "HTTPS Tunnel", kind: "single", base: tun }); }
    function stat() { if (/^https?:$/.test(location.protocol)) out.push({ route: "static", name: "Same origin (static site)", kind: "static", base: location.origin }); }
    if (route === "local") local();
    else if (route === "neo") lan();
    else if (route === "pixel") { if (localAllowed()) { out.push({ route: "pixel", name: "Pixel RVPS @127.0.0.1", kind: "single", base: hostBase("127.0.0.1", 18189), lane: "pixel" }); out.push({ route: "pixel", name: "Pixel RVPS @Neo", kind: "single", base: hostBase(CFG.neoHost, 18189), lane: "pixel" }); } }
    else if (route === "moto") { if (localAllowed()) { out.push({ route: "moto", name: "Moto RVPS @127.0.0.1", kind: "single", base: hostBase("127.0.0.1", 18089), lane: "moto" }); out.push({ route: "moto", name: "Moto RVPS @Neo", kind: "single", base: hostBase(CFG.neoHost, 18089), lane: "moto" }); } }
    else if (route === "rtor") { if (localAllowed()) { out.push({ route: "rtor", name: "RTOR @127.0.0.1", kind: "single", base: hostBase("127.0.0.1", 4986), lane: "rtor" }); out.push({ route: "rtor", name: "RTOR @Neo", kind: "single", base: hostBase(CFG.neoHost, 4986), lane: "rtor" }); } }
    else if (route === "tunnel") tunnel();
    else { local(); lan(); tunnel(); stat(); }
    var forced = w.RTUNNEL_BASE || qp("rtunnel");
    if (forced && route === "auto") { var f = normalizeTunnel(forced) || String(forced).replace(/\/$/, ""); out.unshift({ route: "forced", name: "Forced base", kind: "single", base: f }); }
    return out;
  }
  function baseFor(c, lane) {
    if (c.kind === "ports") return hostBase(c.host, lane.port);
    return c.base;
  }

  /* ---------- low-level request with classification ---------- */
  function raw(method, url, body, timeout) {
    return new Promise(function (resolve) {
      var t0 = (w.performance && performance.now) ? performance.now() : Date.now();
      function ms() { return Math.round(((w.performance && performance.now) ? performance.now() : Date.now()) - t0); }
      if (mixedBlocked(url)) return resolve({ status: 0, state: "MIXED-CONTENT", ms: 0, err: "https page cannot call http:// (mixed content)" });
      if (typeof w.fetch !== "function") return resolve({ status: 0, state: "OFFLINE", ms: 0, err: "fetch unavailable" });
      var done = false, ctl = null, to;
      function fin(r) { if (done) return; done = true; clearTimeout(to); r.ms = ms(); resolve(r); }
      try { if (w.AbortController) ctl = new AbortController(); } catch (e) {}
      to = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} fin({ status: 0, state: "OFFLINE", err: "timeout" }); }, timeout || TIMEOUT);
      var opt = { method: method, cache: "no-store", mode: "cors", credentials: "omit", redirect: "follow" };
      if (ctl) opt.signal = ctl.signal;
      if (body !== undefined) { opt.headers = { "Content-Type": "application/json" }; opt.body = typeof body === "string" ? body : JSON.stringify(body); }
      try {
        w.fetch(url, opt).then(function (r) {
          return r.text().then(function (t) {
            var j = null; try { j = JSON.parse(t); } catch (e) {}
            fin({ status: r.status, ok: r.ok, json: j, text: t, type: r.headers && r.headers.get ? (r.headers.get("content-type") || "") : "", allow: r.headers && r.headers.get ? (r.headers.get("allow") || "") : "" });
          });
        }, function (e) {
          /* CORS failure, refused connection and blocked local-network access all surface as a TypeError.
             Try an opaque no-cors probe to tell "reachable but CORS-blocked" from "offline". */
          var o2 = { method: "GET", mode: "no-cors", cache: "no-store", credentials: "omit" };
          if (ctl) o2.signal = ctl.signal;
          w.fetch(url, o2).then(function () { fin({ status: 0, state: "CORS-BLOCKED", err: "reachable, but no Access-Control-Allow-Origin" }); },
            function () { fin({ status: 0, state: "OFFLINE", err: String(e && e.message || e) }); });
        });
      } catch (e) { fin({ status: 0, state: "OFFLINE", err: String(e) }); }
    });
  }

  function classify(r, cand) {
    if (r.state) return r.state;
    if (r.status === 405 || r.status === 501) return "READ-ONLY";
    if (r.status >= 200 && r.status < 400) {
      if (cand && cand.kind === "static") return "READ-ONLY";
      return "WRITABLE";
    }
    if (r.status === 401 || r.status === 403) return "AUTH-REQUIRED";
    if (r.status === 404) return "UP-NO-ROUTE";
    if (r.status >= 500) return "UP-ERROR";
    return "OFFLINE";
  }

  /* ---------- probe ---------- */
  var LAST = { probes: [], active: null, at: 0 };
  var listeners = [];
  function emit(ev, data) { listeners.forEach(function (f) { try { f(ev, data); } catch (e) {} }); try { d.dispatchEvent(new CustomEvent("rtunnel:" + ev, { detail: data })); } catch (e) {} }

  function probeLane(c, lane) {
    var base = baseFor(c, lane), paths = lane.probe.slice(), i = 0, best = null;
    function next() {
      if (i >= paths.length) return Promise.resolve(best);
      var p = paths[i++];
      return raw("GET", base + p).then(function (r) {
        var st = classify(r, c);
        var row = { lane: lane.id, name: lane.name, port: lane.port, route: c.route, via: c.name, base: base, path: p, status: r.status, ms: r.ms, state: st, note: r.err || "" };
        if (r.json && typeof r.json === "object") {
          if ("mail_auto_sign" in r.json) row.mail_auto_sign = r.json.mail_auto_sign;
          if (r.json.service) row.service = String(r.json.service).slice(0, 40);
        }
        if (!best || rank(st) > rank(best.state)) best = row;
        if (st === "WRITABLE" || st === "READ-ONLY" || st === "MIXED-CONTENT" || st === "OFFLINE" || st === "CORS-BLOCKED") return best;
        return next();
      });
    }
    return next();
  }
  function rank(s) { return { "WRITABLE": 6, "READ-ONLY": 5, "AUTH-REQUIRED": 4, "UP-NO-ROUTE": 3, "UP-ERROR": 3, "CORS-BLOCKED": 2, "MIXED-CONTENT": 1, "OFFLINE": 0 }[s] || 0; }
  function reachable(s) { return rank(s) >= 3; }

  function probeCandidate(c, lanes) {
    return Promise.all(lanes.map(function (l) {
      if (c.kind === "single" && c.lane && l.id !== c.lane) {
        /* single-port relays: still probe each lane path through the relay base (path-routed), but mark it */
        return probeLane(c, l).then(function (r) { r.relayed = true; return r; });
      }
      if (c.kind === "static") {
        var sp = { assm: "/api/rsync/entries", rmail: "/rmail/inbox.json", rweb: "/rweb/", rpipe: "/AUTOTRANSCRIPT.md", krog: "/krog/", rtor: "/rtor/feed.json" }[l.id];
        if (!sp) return Promise.resolve({ lane: l.id, name: l.name, port: l.port, route: c.route, via: c.name, base: c.base, path: "", status: 0, ms: 0, state: "N/A", note: "no static mirror" });
        return raw("GET", c.base + sp).then(function (r) {
          var st = r.status >= 200 && r.status < 300 ? "READ-ONLY" : classify(r, c);
          return { lane: l.id, name: l.name, port: l.port, route: c.route, via: c.name, base: c.base, path: sp, status: r.status, ms: r.ms, state: st, note: "static GitHub Pages mirror" };
        });
      }
      return probeLane(c, l);
    }));
  }

  function probeAll(opts) {
    opts = opts || {};
    var route = opts.route || CFG.route;
    var lanes = LANES.filter(function (l) { return opts.includeOptional || !l.optional; });
    var cands = candidatesFor(route);
    emit("probe-start", { route: route, candidates: cands.length });
    if (!cands.length) {
      var why = isPublic() && !localAllowed() ? "public site: local/LAN probes are off (mixed content). Set a Custom HTTPS Tunnel URL or add ?local=1." : (route === "tunnel" ? "no Custom HTTPS Tunnel URL saved" : "no route available");
      LAST = { probes: [], active: null, at: Date.now(), route: route, note: why, candidates: [] };
      log("probe", why);
      emit("probe-done", LAST);
      return Promise.resolve(LAST);
    }
    return Promise.all(cands.map(function (c) { return probeCandidate(c, lanes).then(function (rows) { return { cand: c, rows: rows }; }); })).then(function (res) {
      /* Active = first candidate (priority order) with any reachable writable lane; else first read-only. */
      var active = null;
      for (var i = 0; i < res.length && !active; i++) if (res[i].rows.some(function (r) { return r.state === "WRITABLE"; })) active = res[i];
      for (var k = 0; k < res.length && !active; k++) if (res[k].rows.some(function (r) { return reachable(r.state); })) active = res[k];
      var show = active || res[0];
      /* Auto view: per lane, show the best answer across candidates (priority order breaks ties). */
      var rows = show.rows;
      if (route === "auto" && res.length > 1) {
        rows = lanes.map(function (l, li) {
          var best = null;
          res.forEach(function (x) { var r = x.rows[li]; if (r && (!best || rank(r.state) > rank(best.state))) best = r; });
          return best;
        }).filter(Boolean);
      }
      LAST = { probes: rows, active: active ? { route: active.cand.route, name: active.cand.name, kind: active.cand.kind, base: active.cand.base || null, host: active.cand.host || null } : null,
        at: Date.now(), route: route, candidates: res.map(function (x) { return { name: x.cand.name, route: x.cand.route, up: x.rows.filter(function (r) { return reachable(r.state); }).length, writable: x.rows.filter(function (r) { return r.state === "WRITABLE"; }).length }; }) };
      log("probe", "route=" + route + " · active=" + (LAST.active ? LAST.active.name : "none") + " · " + show.rows.filter(function (r) { return reachable(r.state); }).length + "/" + show.rows.length + " lanes up");
      emit("probe-done", LAST);
      return LAST;
    });
  }
  function probe(laneId) { var l = laneById(laneId); if (!l) return Promise.resolve(null); var c = candidatesFor(CFG.route)[0]; return c ? probeLane(c, l) : Promise.resolve(null); }

  function getActiveBase(laneId) {
    var lane = laneById(laneId || "rweb") || LANES[3];
    if (LAST.active) {
      var a = LAST.active;
      if (a.kind === "ports") return hostBase(a.host, lane.port);
      return a.base;
    }
    var c = candidatesFor(CFG.route)[0];
    return c ? baseFor(c, lane) : null;
  }

  /* ---------- lane fetch with fallback ---------- */
  var LANE_PATHS = {
    rmail: function (p, c, base) { return (/:8752$/.test(base) && /^\/rmail\/inbox/.test(p)) ? p.replace(/^\/rmail\/inbox/, "/api/rmail/messages") : p; },
    assm: function (p) { return p; }
  };
  function fetchLane(laneId, path, opts) {
    opts = opts || {};
    var lane = laneById(laneId) || { id: laneId, port: 8776, probe: ["/health"] };
    var method = String(opts.method || "GET").toUpperCase();
    path = path || "/";
    if (path[0] !== "/") path = "/" + path;
    if (method !== "GET" && method !== "HEAD" && opts.write !== true) {
      log("blocked", method + " " + laneId + path + " refused: RTUNNEL is read-only unless {write:true} is passed by the host");
      return Promise.resolve({ ok: false, state: "READ-ONLY-CLIENT", error: "writes disabled by default" });
    }
    var cands = candidatesFor(opts.route || CFG.route), tries = [];
    function attempt(i) {
      if (i >= cands.length) return Promise.resolve({ ok: false, state: tries.length ? tries[tries.length - 1].state : "OFFLINE", tries: tries, error: "no route answered" });
      var c = cands[i], base = baseFor(c, lane);
      var p = LANE_PATHS[lane.id] ? LANE_PATHS[lane.id](path, c, base) : path;
      if (c.kind === "static" && method !== "GET") { tries.push({ base: base, state: "READ-ONLY", status: 405 }); return attempt(i + 1); }
      return raw(method, base + p, opts.body, opts.timeout).then(function (r) {
        var st = classify(r, c);
        if (method !== "GET" && method !== "HEAD" && st === "READ-ONLY") { /* 405 on POST = static host */ }
        tries.push({ base: base, path: p, status: r.status, state: st, ms: r.ms, note: r.err || "" });
        if (r.status >= 200 && r.status < 300 && !(c.kind === "static" && method !== "GET")) {
          log(method, lane.id + " " + p + " via " + c.name + " → " + r.status + " (" + r.ms + " ms)");
          return { ok: true, status: r.status, json: r.json, text: r.text, base: base, via: c.name, state: st, ms: r.ms, tries: tries };
        }
        if (st === "READ-ONLY" || st === "MIXED-CONTENT") log("fallback", c.name + " " + p + " → " + st + ", trying next route");
        return attempt(i + 1);
      });
    }
    return attempt(0);
  }

  function rmailInbox(since) { return fetchLane("rweb", "/rmail/inbox?since=" + encodeURIComponent(since || 0)).then(function (r) {
    if (r.ok) return r;
    return fetchLane("assm", "/api/rmail/messages?since=" + encodeURIComponent(since || 0)).then(function (r2) { return r2.ok ? r2 : fetchLane("rmail", "/rmail/inbox?since=" + encodeURIComponent(since || 0)); });
  }); }
  function assmSync(since) {
    /* Read-only cursor view. ASSM /v1/sync/pull needs a P-256 device signature, so RTUNNEL never calls it;
       it reads the unsigned-readable mirrors instead. */
    return fetchLane("assm", "/api/rmail/messages?since=" + encodeURIComponent(since || 0)).then(function (r) {
      if (r.ok) return r;
      return fetchLane("assm", "/health");
    });
  }
  function transcripts() { return fetchLane("rpipe", "/AUTOTRANSCRIPT.md").then(function (r) { if (r.ok) return r; return fetchLane("rweb", "/AUTOTRANSCRIPT.md"); }); }

  /* ---------- RDRAGON bridge (add-only) ---------- */
  function isStub(f) {
    if (typeof f !== "function") return true;
    if (f.rwebStubWasMissing === true || /stub/i.test(String(f.name || ""))) return true;
    var src = ""; try { src = Function.prototype.toString.call(f).replace(/\s+/g, ""); } catch (e) {}
    if (/\[nativecode\]/.test(src)) return false;
    return /^(async)?function[^(]*\([^)]*\)\{(return(null|undefined|false|Promise\.resolve\((null|undefined)\)?))?;?\}$/.test(src) ||
           /^(\([^)]*\)|[A-Za-z_$][\w$]*)=>(null|undefined|\{(return(null|undefined);?)\})$/.test(src);
  }

  function unblockRdragonSync() {
    var C = w.RDRAGON_CSP;
    var hook = {
      v: V,
      push: function (post) {
        /* Queue locally first (offline-first). Actual relay is left to RWEB_DEVICE_SYNC when present. */
        var q = J("rtunnel.rdragon.queue.v1", []); if (!Array.isArray(q)) q = [];
        post = post || {};
        var item = { id: String(post.id || ("rt-" + Date.now().toString(36))), text: String(post.text || ""), ts: post.ts || new Date().toISOString(), seat: seat(), state: "queued", unsigned: true };
        if (!q.some(function (x) { return x.id === item.id; })) q.push(item);
        W("rtunnel.rdragon.queue.v1", q.slice(-2000));
        log("rdragon", "post " + item.id + " queued locally (unsigned)");
        if (w.RWEB_DEVICE_SYNC && typeof w.RWEB_DEVICE_SYNC.queuePost === "function") { try { w.RWEB_DEVICE_SYNC.queuePost(post); } catch (e) {} }
        return item;
      },
      pull: function (since) { return assmSync(since); },
      queue: function () { return J("rtunnel.rdragon.queue.v1", []); },
      base: function () { return getActiveBase("assm"); }
    };
    if (!C) { w.RTUNNEL_RDRAGON = hook; log("rdragon", "RDRAGON_CSP not on this page; hook exposed as window.RTUNNEL_RDRAGON"); return { ok: true, attached: false, hook: hook }; }
    if (C.rtunnel) return { ok: true, attached: true, already: true, hook: C.rtunnel };
    var orig = C.rsync, stub = isStub(orig);
    C.rtunnel = hook;
    if (stub) {
      var fn = function (post) { return hook.push(post); };
      fn.rtunnel = hook; fn.replacedStub = true; fn.previous = orig;
      if (orig && typeof orig === "object") { try { Object.keys(orig).forEach(function (k) { fn[k] = orig[k]; }); } catch (e) {} }
      if (orig && orig.rwebSync) fn.rwebSync = orig.rwebSync;
      C.rsync = fn;
      log("rdragon", "RDRAGON_CSP.rsync stub replaced by RTUNNEL bridge (previous kept at rsync.previous)");
    } else {
      try { orig.rtunnel = hook; } catch (e) {}
      log("rdragon", "RDRAGON_CSP.rsync is a real function; kept and extended with rsync.rtunnel");
    }
    return { ok: true, attached: true, replacedStub: stub, hook: hook };
  }

  /* ---------- event log ---------- */
  var LOG = [];
  function log(kind, msg) { var e = { t: new Date(), kind: kind, msg: String(msg) }; LOG.push(e); if (LOG.length > 300) LOG.shift(); emit("log", e); }

  function setRoute(route, extra) {
    if (ROUTES.some(function (r) { return r.id === route; })) CFG.route = route;
    if (extra && typeof extra.tunnel === "string") CFG.tunnel = normalizeTunnel(extra.tunnel);
    if (extra && typeof extra.allowLocalOnPublic === "boolean") CFG.allowLocalOnPublic = extra.allowLocalOnPublic;
    saveConfig(); LAST.active = null;
    log("route", "route = " + CFG.route + (CFG.tunnel ? " · tunnel " + CFG.tunnel : ""));
    emit("route", cleanConfig(CFG));
    return cleanConfig(CFG);
  }

  function status() {
    return { v: V, route: CFG.route, tunnel: CFG.tunnel, active: LAST.active, active_base: getActiveBase("rweb"), seat: seat(), rid: RID, handle: HANDLE,
      public_page: isPublic(), local_allowed: localAllowed(), mail_auto_sign: false, auto_signed: false, signing: "command-only (GHOSTCHAIN / \u042fBAT)",
      read_only_default: true, holds_keys: false, opens_tunnel: false };
  }

  var api = { v: V, LANES: LANES, ROUTES: ROUTES, probeAll: probeAll, probe: probe, getActiveBase: getActiveBase, setRoute: setRoute,
    fetch: fetchLane, rmailInbox: rmailInbox, assmSync: assmSync, transcripts: transcripts, unblockRdragonSync: unblockRdragonSync,
    config: function () { return cleanConfig(CFG); }, status: status, log: function () { return LOG.slice(); },
    on: function (f) { if (typeof f === "function") listeners.push(f); }, last: function () { return LAST; } };
  w.RTUNNEL = api;

  /* ---------- <rtunnel-panel> ---------- */
  var CSS = [
    '@font-face{font-family:"RFONT";src:url("RFONT-1.3.ttf") format("truetype"),local("RFONT"),local("RFONT-Regular");font-weight:normal;font-style:normal;font-display:swap}',
    ':host{--g:#39ff14;--p:#8a2be2;--pl:#b388ff;--b:#7fb3ff;--ink:#dfe;--bad:#ff5c7a;--wait:#ffcc66;display:block;color:var(--ink);font:12px/1.45 RFONT,"RIZAL Mono",RIZAL,"Noto Sans Tagalog",ui-monospace,Menlo,monospace}',
    ':host([floating]){position:fixed;right:10px;bottom:calc(30px + 8px);width:min(560px,calc(100vw - 20px));max-height:calc(100vh - 90px);overflow:auto;z-index:2147483001}',
    '*{box-sizing:border-box;font-family:inherit}',
    '.pnl{background:#0a0014;border:1px solid var(--p);border-radius:14px;box-shadow:0 0 24px #8a2be255;overflow:hidden}',
    '.top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid #1a0630;background:#0a1a0a}',
    '.top b.t{color:var(--g);letter-spacing:2px;font-size:14px}',
    '.tile{width:20px;height:20px;border-radius:5px;border:1px solid #39ff1455;display:inline-block;vertical-align:middle}',
    '.badge{border:1px solid var(--g);color:var(--g);border-radius:999px;padding:2px 9px;font-size:10px;letter-spacing:.06em}',
    '.badge.p{border-color:var(--pl);color:var(--pl)}.badge.w{border-color:var(--wait);color:var(--wait)}',
    '.sp{flex:1}',
    '.body{padding:10px 12px;display:grid;gap:10px}',
    '.card{background:rgba(20,14,40,.55);border:1px solid rgba(138,43,226,.42);border-radius:12px;padding:8px 10px}',
    'h3{margin:0 0 6px;color:var(--pl);font-size:10px;letter-spacing:1px;font-weight:normal}',
    '.routes{display:flex;flex-wrap:wrap;gap:6px}',
    'button,select,input{font:inherit}',
    '.pill{display:inline-flex;align-items:center;gap:4px;min-height:24px;padding:2px 10px;border:1px solid var(--g);border-radius:999px;background:transparent;color:var(--g);cursor:pointer;font-size:11px}',
    '.pill.p{border-color:var(--pl);color:var(--pl)}.pill.on{background:#39ff1422;box-shadow:0 0 8px #39ff1466}',
    '.pill:hover{background:#39ff1422}.pill:focus-visible{outline:1px solid var(--pl);outline-offset:1px}',
    '.tun{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}.tun input{flex:1;min-width:180px;background:#05000a;color:var(--g);border:1px solid var(--p);border-radius:8px;padding:5px 7px}',
    '.act{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px;color:var(--b);font-size:11px}',
    'table{width:100%;border-collapse:collapse;font-size:11px}th{color:var(--pl);text-align:left;font-weight:normal;font-size:10px;letter-spacing:1px;padding:3px 4px;border-bottom:1px solid #1a0630}',
    'td{padding:3px 4px;border-bottom:1px solid #1f3f1f33;vertical-align:top}td.n{color:var(--ink)}td.m{color:var(--b)}',
    '.st{font-size:10px;border:1px solid;border-radius:6px;padding:0 5px;white-space:nowrap}',
    '.st.WRITABLE{color:var(--g);border-color:var(--g)}.st.READONLY,.st.AUTHREQUIRED{color:var(--wait);border-color:var(--wait)}',
    '.st.OFFLINE,.st.MIXEDCONTENT{color:var(--bad);border-color:var(--bad)}.st.CORSBLOCKED,.st.UPNOROUTE,.st.UPERROR{color:var(--pl);border-color:var(--p)}.st.NA{color:#666;border-color:#444}',
    '.tabs{display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid #1a0630;margin-bottom:6px}',
    '.tab{border:0;border-bottom:2px solid transparent;background:transparent;color:var(--b);padding:4px 8px;cursor:pointer}',
    '.tab.on{color:var(--g);border-bottom-color:var(--g)}',
    'pre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow:auto;color:var(--ink);font-size:11px;background:#05000a;border-radius:8px;padding:6px}',
    '.log{max-height:150px;overflow:auto;font-size:10px;color:var(--b)}.log div{padding:1px 0;overflow-wrap:anywhere}.log i{font-style:normal;color:var(--pl)}',
    '.empty{color:#1f8f0f}',
    '.foot{padding:6px 12px;border-top:1px solid #1a0630;background:#070012;color:var(--pl);font-size:10px;display:flex;gap:10px;flex-wrap:wrap}',
    '@media(max-width:520px){.hide-s{display:none}table{font-size:10px}}'
  ].join("\n");

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function stClass(s) { return "st " + String(s || "").replace(/[^A-Z]/g, ""); }
  function stLabel(s) { return s === "READ-ONLY" ? "READ-ONLY" : s; }
  function hhmmss(dt) { try { return dt.toLocaleTimeString("en-US", { hour12: false }); } catch (e) { return ""; } }

  function Panel() { return Reflect.construct(HTMLElement, [], Panel); }
  Panel.prototype = Object.create(HTMLElement.prototype);
  Panel.prototype.constructor = Panel;
  Object.setPrototypeOf(Panel, HTMLElement);
  Panel.prototype.connectedCallback = function () {
    if (this._built) return; this._built = true;
    var self = this, root = this.attachShadow ? this.attachShadow({ mode: "open" }) : this;
    var tile = this.getAttribute("tile") || "rmail-tile-64.png";
    var routeAttr = this.getAttribute("route"); if (routeAttr) setRoute(routeAttr);
    var tunAttr = this.getAttribute("tunnel"); if (tunAttr) setRoute(CFG.route, { tunnel: tunAttr });
    root.innerHTML = '<style>' + CSS + '</style><div class="pnl" part="panel">' +
      '<div class="top"><img class="tile" alt="" src="' + esc(tile) + '" onerror="this.style.display=\'none\'"><b class="t">RTUNNEL</b>' +
      '<span class="badge p">' + esc(HANDLE) + ' · \u042fID-0001-3QQS</span><span class="badge w" title="Signing is command-only via GHOSTCHAIN / \u042fBAT">mail_auto_sign: false</span>' +
      '<span class="sp"></span><span class="badge" data-r="mode">READ-ONLY PREVIEW</span></div>' +
      '<div class="body">' +
      '<div class="card"><h3>ROUTE / TUNNEL SELECTOR</h3><div class="routes" data-r="routes"></div>' +
      '<div class="tun"><input data-r="tun" type="url" inputmode="url" placeholder="https:// your own HTTPS relay (off-LAN rizal.pw / rizal.info)" autocomplete="off" spellcheck="false"><button class="pill p" data-r="savetun">SAVE</button></div>' +
      '<div class="act"><button class="pill" data-r="probe">Probe All</button><span data-r="active">active: —</span></div></div>' +
      '<div class="card"><h3>MULTI-LANE HEALTH</h3><table><thead><tr><th>LANE</th><th class="hide-s">PORT</th><th>HTTP</th><th>MS</th><th>STATE</th><th class="hide-s">VIA</th></tr></thead><tbody data-r="lanes"><tr><td colspan="6" class="empty">Not probed yet. Press Probe All.</td></tr></tbody></table></div>' +
      '<div class="card"><h3>SYNC LANES PREVIEW (READ-ONLY)</h3><div class="tabs" data-r="tabs">' +
      '<button class="tab on" data-lane="rmail">RMAIL Inbox</button><button class="tab" data-lane="assm">ASSM Sync Cursor</button><button class="tab" data-lane="bots">Chatbots / RWEB</button><button class="tab" data-lane="tx">Transcripts</button></div>' +
      '<div class="act" style="margin:0 0 6px"><button class="pill p" data-r="load">Load (GET)</button><span data-r="laneinfo">/rmail/inbox?since=</span></div><pre data-r="preview">—</pre></div>' +
      '<div class="card"><h3>EVENT LOG</h3><div class="log" data-r="log"><div class="empty">—</div></div></div>' +
      '</div>' +
      '<div class="foot"><span>seat: ' + esc(seat()) + '</span><span>offline-first · zero CDN</span><span>never signs · holds no keys</span><span>opens no tunnel of its own</span></div></div>';
    function q(n) { return root.querySelector('[data-r="' + n + '"]'); }
    var curLane = "rmail";
    function drawRoutes() {
      q("routes").innerHTML = ROUTES.map(function (r) { return '<button class="pill' + (CFG.route === r.id ? " on" : "") + '" data-route="' + r.id + '">' + esc(r.name) + '</button>'; }).join("");
      q("tun").value = CFG.tunnel || "";
    }
    function drawActive() {
      var a = LAST.active;
      q("active").textContent = "active: " + (a ? a.name + (getActiveBase("rweb") ? " · " + getActiveBase("rweb") : "") : "none") + (LAST.note ? " · " + LAST.note : "");
    }
    function drawLanes() {
      if (!LAST.probes.length) { q("lanes").innerHTML = '<tr><td colspan="6" class="empty">' + esc(LAST.note || "No lanes probed.") + '</td></tr>'; return; }
      q("lanes").innerHTML = LAST.probes.map(function (r) {
        var extra = r.state === "READ-ONLY" && r.via && /static/i.test(r.via) ? " (405 / Static)" : "";
        return '<tr><td class="n">' + esc(r.name) + '</td><td class="m hide-s">:' + r.port + '</td><td class="m">' + (r.status || "—") + '</td><td class="m">' + (r.ms != null ? r.ms : "—") + '</td>' +
          '<td><span class="' + stClass(r.state) + '" title="' + esc(r.note || "") + '">' + esc(stLabel(r.state) + extra) + '</span>' + (r.mail_auto_sign === false ? ' <span class="st AUTHREQUIRED">mail_auto_sign:false</span>' : "") + '</td><td class="m hide-s">' + esc(r.via) + '</td></tr>';
      }).join("");
    }
    function drawLog() {
      var L = LOG.slice(-80).reverse();
      q("log").innerHTML = L.length ? L.map(function (e) { return '<div>' + hhmmss(e.t) + ' <i>' + esc(e.kind) + '</i> ' + esc(e.msg) + '</div>'; }).join("") : '<div class="empty">—</div>';
    }
    root.addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest("button") : null; if (!b) return;
      if (b.dataset.route) { setRoute(b.dataset.route); drawRoutes(); return; }
      if (b.dataset.lane) { curLane = b.dataset.lane; root.querySelectorAll(".tab").forEach(function (t) { t.classList.toggle("on", t === b); });
        q("laneinfo").textContent = { rmail: "/rmail/inbox?since=", assm: "ASSM /api/rmail/messages?since= (records.jsonl mirror)", bots: "RWEB /rweb/status · /rmail/status", tx: "/AUTOTRANSCRIPT.md (ЯSCRIBE)" }[curLane]; return; }
      var r = b.dataset.r;
      if (r === "savetun") { var v = q("tun").value; var n = normalizeTunnel(v); if (v && !n) { log("route", "tunnel URL rejected (invalid or contains credentials)"); drawLog(); return; } setRoute(n ? "tunnel" : CFG.route, { tunnel: n }); drawRoutes(); return; }
      if (r === "probe") { b.disabled = true; probeAll().then(function () { b.disabled = false; drawLanes(); drawActive(); drawLog(); }, function () { b.disabled = false; }); return; }
      if (r === "load") {
        q("preview").textContent = "loading…";
        var p = curLane === "rmail" ? rmailInbox(0) : curLane === "assm" ? assmSync(0) : curLane === "bots" ? fetchLane("rweb", "/rweb/status").then(function (x) { return x.ok ? x : fetchLane("rweb", "/rmail/status"); }) : transcripts();
        p.then(function (x) {
          if (!x || !x.ok) { q("preview").textContent = "No route answered (" + ((x && x.state) || "OFFLINE") + ").\n" + ((x && x.tries) || []).map(function (t) { return t.base + (t.path || "") + " → " + (t.status || t.state); }).join("\n"); }
          else { var s = x.json ? JSON.stringify(x.json, null, 1) : String(x.text || ""); q("preview").textContent = "via " + x.via + " · " + x.base + " · HTTP " + x.status + "\n" + s.slice(0, 6000); }
          drawLog();
        });
      }
    });
    api.on(function (ev) { if (ev === "log") drawLog(); });
    drawRoutes(); drawActive(); drawLog();
    log("init", "RTUNNEL " + V + " ready · route=" + CFG.route + " · seat=" + seat());
    if (!this.hasAttribute("no-auto-probe") && !(isPublic() && !localAllowed() && !CFG.tunnel)) {
      probeAll().then(function () { drawLanes(); drawActive(); drawLog(); });
    } else if (isPublic() && !localAllowed() && !CFG.tunnel) {
      LAST.note = "public site: local/LAN probes off until ?local=1 or a Custom HTTPS Tunnel URL is saved"; drawLanes(); drawActive();
    }
  };
  if (w.customElements && !customElements.get("rtunnel-panel")) customElements.define("rtunnel-panel", Panel);
})(window, document);
