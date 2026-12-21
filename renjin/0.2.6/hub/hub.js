/* RENJIN 0.2.6 subpage: RMAIL + RTOR + RWALLET, behind the ASSM login and the ASSM bot logins.
   Add-only subpage. Signs nothing, mints nothing, never asks for Face ID, never stores a password. */
(function () {
"use strict";
var C = window.RENJIN_HUB_CONFIG;
var $ = function (id) { return document.getElementById(id); };
function E(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
function J(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
function W(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function log(id, t) { var el = $(id); if (el) { el.textContent += new Date().toLocaleTimeString() + "  " + t + "\n"; el.scrollTop = el.scrollHeight; } }
var te = new TextEncoder();
function hex(buf) { return Array.from(new Uint8Array(buf), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }
function sha256(bytes) { return crypto.subtle.digest("SHA-256", bytes).then(hex); }
function b64(u) { u = new Uint8Array(u); var s = ""; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
function fromB64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function uid() { return "rh" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function fetchT(url, opt, ms) {
  opt = Object.assign({ cache: "no-store" }, opt || {});
  var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  if (ctl) opt.signal = ctl.signal;
  var t = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 8000);
  return fetch(url, opt).then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
}
function getJSON(url, ms) { return fetchT(url, {}, ms).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
function isLocalPage() { return location.protocol === "http:" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname); }

var DB = null;
function db() {
  if (DB) return Promise.resolve(DB);
  return new Promise(function (ok, no) {
    var q = indexedDB.open("renjin.hub.v1", 1);
    q.onupgradeneeded = function () { var d = q.result; if (!d.objectStoreNames.contains("chain")) d.createObjectStore("chain", { keyPath: "sha256" }); if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv"); };
    q.onsuccess = function () { DB = q.result; ok(DB); }; q.onerror = function () { no(q.error); };
  });
}
function tx(store, mode, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction(store, mode), s = t.objectStore(store), r = fn(s); t.oncomplete = function () { ok(r && r.result); }; t.onerror = function () { no(t.error); }; }); }); }
function chainAll() { return tx("chain", "readonly", function (s) { return s.getAll(); }).then(function (a) { return a || []; }); }
function chainGet(h) { return tx("chain", "readonly", function (s) { return s.get(h); }); }
function chainPut(o) { return tx("chain", "readwrite", function (s) { return s.put(o); }); }
function kvGet(k) { return tx("kv", "readonly", function (s) { return s.get(k); }); }
function kvPut(k, v) { return tx("kv", "readwrite", function (s) { return s.put(v, k); }); }
function assmDevice() {
  return new Promise(function (ok) {
    try {
      var q = indexedDB.open("rdragon.csp.keys", 1);
      q.onupgradeneeded = function () { try { q.result.createObjectStore("k"); } catch (e) {} };
      q.onsuccess = function () {
        var d = q.result;
        try { var t = d.transaction("k").objectStore("k").get("device"); t.onsuccess = function () { ok(t.result || null); d.close(); }; t.onerror = function () { ok(null); d.close(); }; }
        catch (e) { ok(null); }
      };
      q.onerror = function () { ok(null); };
    } catch (e) { ok(null); }
  });
}
function H(h) { h = String(h || "").trim().replace(/^@+/, ""); return h ? "@" + h.toLowerCase() : ""; }
var SESSION = null;
function botSession() { try { return JSON.parse(sessionStorage.getItem("renjin.hub.bot-session") || "null"); } catch (e) { return null; } }
function detectSession() {
  var s = J("rdragon.csp.rlogin-session.v1", null);
  var b = botSession();
  var botS = b && b.token ? { kind: "bot", handle: H(b.handle), role: "bot" } : null;
  if (s && s.v === 1 && s.handle && !s.out) return Promise.resolve({ kind: "assm", handle: H(s.handle), via: "rlogin-session" });
  if (s && s.out) return Promise.resolve(botS);
  return assmDevice().then(function (d) {
    if (d && d.profile && !d.out && !d.req && !d.test_only && !d.diag) {
      var h = d.handle ? H(d.handle) : null;
      if (!h) {
        var P = {};
        try { var raw = J("rdragon.csp.rsync.v1", null); if (Array.isArray(raw)) raw.forEach(function (e) { if (e && e.t === "profile.create" && (e.profile || e.id)) P[e.profile || e.id] = e.card || e; }); } catch (e) {}
        var pf = P[d.profile]; if (pf && pf.handle) h = H(pf.handle);
      }
      return { kind: "assm", handle: h || "ASSM profile", via: "assm device record" };
    }
    return botS;
  });
}
function showGate(msg) {
  $("hub-gate").hidden = false; $("hub-app").hidden = true;
  $("hub-who").textContent = msg || "locked: sign in with the ASSM @chaserizal login or a bot login";
}
function showApp(sess) {
  SESSION = sess;
  $("hub-gate").hidden = true; $("hub-app").hidden = false;
  $("hub-who").textContent = "signed in as " + sess.handle + (sess.kind === "bot" ? " (bot login, role bot)" : " (ASSM login)");
  if (!showApp.started) { showApp.started = true; startApp(); } else { rmailDraw(); }
}
function refreshGate() { return detectSession().then(function (s) { if (s) showApp(s); else if (!SESSION) showGate(); }); }
function botKey() {
  return kvGet("botkey").then(function (k) {
    if (k) return k;
    return crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]).then(function (kp) {
      return crypto.subtle.exportKey("raw", kp.publicKey).then(function (raw) { var o = { priv: kp.privateKey, pub: b64(raw) }; return kvPut("botkey", o).then(function () { return o; }); });
    });
  });
}
function pbkdf2(pw, salt, iter) {
  return crypto.subtle.importKey("raw", te.encode(pw), "PBKDF2", false, ["deriveBits"]).then(function (k) {
    return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: iter }, k, 256);
  });
}
function botLogin(user, pw) {
  user = H(user);
  var bases = [C.bot.sameOrigin, C.bot.loopback], errs = [];
  function tryBase(i) {
    if (i >= bases.length) return Promise.reject(new Error("bot login service not reachable from this site (" + errs.join("; ") + ")"));
    var base = bases[i];
    return getJSON(base + "/params?user=" + encodeURIComponent(user), 6000).then(function (p) {
      if (!p || !p.ok) throw new Error((p && p.error) || "no bot login");
      var salt = fromB64(p.salt);
      return pbkdf2(pw, salt, p.iter | 0).then(function (dk) {
        return botKey().then(function (key) {
          var o = { t: "bot.login", user: p.handle || user, proof: b64(dk), device: key.pub, device_name: "renjin-hub web", nonce: b64(crypto.getRandomValues(new Uint8Array(16))), ts: Math.floor(Date.now() / 1000) };
          return sha256(dk).then(function (ph) {
            var msg = "assm-bot-login-v1\n" + [o.user, ph, o.device, o.device_name, o.nonce, o.ts].join("\n");
            return crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key.priv, te.encode(msg)).then(function (sig) {
              o.sig = b64(sig);
              return fetchT(base + "/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o) }, 10000).then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); });
            });
          });
        });
      }).then(function (x) {
        if (!x.j || !x.j.ok) throw new Error((x.j && x.j.error) || ("HTTP " + x.r.status));
        return { handle: x.j.handle || user, token: x.j.session, base: base, scopes: x.j.scopes };
      });
    }).catch(function (e) {
      var m = String(e && e.message || e);
      if (/wrong username|no bot login for|too many|replayed/i.test(m)) throw e;
      errs.push(base + ": " + m); return tryBase(i + 1);
    });
  }
  return tryBase(0);
}

var RM = { folder: "inbox", sel: null, compose: false, reply: null, msgs: [], sources: [], hub: null };
function me() { return SESSION ? SESSION.handle : "guest"; }
function norm(m, src) {
  var ts = m.ts; if (typeof ts === "string" && !/^\d+$/.test(ts)) ts = Date.parse(ts) || 0; ts = +ts || 0;
  var text = m.text != null ? m.text : ((m.subject != null ? "Subject: " + m.subject + "\n\n" : "") + (m.body || ""));
  return { id: String(m.id || m.sha || uid()), ts: ts, from: m.from || m.from_addr || "", from_addr: m.from_addr || m.from || "", to: m.to || m.to_addr || "", to_addr: m.to_addr || m.to || "",
    text: text, verified: m.verified === true || m.verified === "True", via: m.via ? (Array.isArray(m.via) ? m.via.join(", ") : m.via) : "", src: src, from_device: m.from_device || m.from_seat || "" };
}
function outbox() { return J("renjin.hub.rmail.outbox", []); }
function saveOutbox(a) { W("renjin.hub.rmail.outbox", a); }
function addSrc(t) { RM.sources.push(t); }
function siteParcels(indexUrl, label) {
  return getJSON(indexUrl, 8000).then(function (ix) {
    var base = indexUrl.replace(/[^/]*$/, ""), paths = [];
    Object.keys(ix.boxes || {}).forEach(function (b) { (ix.boxes[b] || []).forEach(function (p) { paths.push(p); }); });
    return Promise.all(paths.map(function (p) { return getJSON(base + p, 8000).catch(function () { return null; }); })).then(function (ps) {
      var out = ps.filter(Boolean).map(function (m) { return norm(m, label); });
      addSrc(label + ": " + out.length + " parcel(s), updated " + (ix.updated || "?")); return out;
    });
  }).catch(function (e) { addSrc(label + ": not read (" + (e.message || e) + ")"); return []; });
}
function rtorLane() {
  return Promise.all(C.rmail.rtorLane.map(function (u) { return getJSON(u, 8000).catch(function () { return null; }); })).then(function (rs) {
    var out = [];
    rs.forEach(function (j, i) {
      if (!j) { addSrc(C.rmail.rtorLane[i] + ": not read"); return; }
      var arr = Array.isArray(j) ? j : (j.entries || j.messages || j.items || []);
      var m = arr.filter(function (e) { return e && (e.kind === "rmail" || e.lane === "rmail" || e.type === "rmail"); });
      m.forEach(function (e) { out.push(norm(e.parcel || e, "rtor lane " + C.rmail.rtorLane[i])); });
      addSrc(C.rmail.rtorLane[i] + ": " + m.length + " rmail entr(ies)");
    });
    return out;
  });
}
function hubMailbox() {
  var urls = C.rmail.hubMessages.concat(isLocalPage() ? C.rmail.loopbackMessages : []);
  function nxt(i) {
    if (i >= urls.length) { addSrc("Neo mailbox hub: not reachable from this site"); RM.hub = null; return Promise.resolve([]); }
    return getJSON(urls[i] + "?since=0", 8000).then(function (j) {
      if (!j || !j.ok) throw new Error("bad reply");
      RM.hub = urls[i]; addSrc("Neo mailbox hub " + urls[i] + ": " + (j.messages || []).length + " message(s)");
      return (j.messages || []).map(function (m) { return norm(m, "neo mailbox"); });
    }).catch(function () { return nxt(i + 1); });
  }
  return nxt(0);
}
function carriedMail() {
  return chainAll().then(function (items) {
    var pk = items.filter(function (x) { return !x.removed && x.kind === "rpipe-rmail"; });
    var out = [];
    pk.forEach(function (x) { try { var p = JSON.parse(new TextDecoder().decode(x.bytes)); (p.messages || []).forEach(function (m) { out.push(norm(m, "ghostchain via RTOR+RPIPE")); }); } catch (e) {} });
    if (pk.length) addSrc("unified GhostChain carried RMAIL packages: " + pk.length);
    return out;
  });
}
function rmailSync() {
  RM.sources = [];
  $("rm-status").textContent = "syncing...";
  var jobs = [siteParcels("/rmail/inbox.json", "this site /rmail/inbox.json")].concat(C.rmail.peerSiteInboxes.map(function (u) { return siteParcels(u, "peer site " + u); }));
  jobs.push(rtorLane(), hubMailbox(), carriedMail());
  return Promise.all(jobs).then(function (rs) {
    var all = [], seen = {};
    rs.forEach(function (a) { a.forEach(function (m) { if (!seen[m.id]) { seen[m.id] = 1; all.push(m); } }); });
    RM.msgs = all.sort(function (a, b) { return b.ts - a.ts; });
    $("rm-status").textContent = "synced " + new Date().toLocaleTimeString() + " · " + RM.msgs.length + " message(s)";
    $("rm-sources").innerHTML = RM.sources.map(function (s) { return "<li>" + E(s) + "</li>"; }).join("");
    rmailDraw();
    return RM.msgs;
  });
}
function parse(m) { var t = String(m.text || ""), x = /^Subject: (.*)\n\n?([\s\S]*)$/.exec(t); return x ? { s: x[1] || "(no subject)", b: x[2] } : { s: t.split("\n")[0].slice(0, 80) || "(no subject)", b: t }; }
function folders() {
  var L = RM.msgs, ob = outbox(), rd = J("renjin.hub.rmail.read", {});
  var inb = L;
  return {
    inbox: { n: "Inbox", l: inb, u: inb.filter(function (m) { return !rd[m.id]; }).length },
    outbox: { n: "Outbox", l: ob.filter(function (o) { return !o.sent; }).map(function (o) { return norm(o, "sent here"); }) },
    sent: { n: "Sent", l: ob.filter(function (o) { return o.sent; }).map(function (o) { return norm(o, "sent here"); }) },
    verified: { n: "✔ Verified", l: L.filter(function (m) { return m.verified; }) },
    guest: { n: "Guest / unverified", l: L.filter(function (m) { return !m.verified; }) }
  };
}
function tm(t) { var d = new Date(t); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString(); }
function rmailDraw() {
  if (!$("rm-folders")) return;
  var F = folders(), cur = F[RM.folder] || F.inbox, rd = J("renjin.hub.rmail.read", {});
  $("rm-me").textContent = me() + (SESSION && SESSION.kind === "bot" ? " · bot" : "") + (RM.hub ? " · Neo mailbox hub reachable" : " · site lane (no send door on static hosting)");
  function f(k) { var x = F[k], n = k === "inbox" ? x.u : (k === "outbox" ? x.l.length : 0); return '<div class="rmu-f' + (RM.folder === k ? " on" : "") + '" data-rf="' + k + '"><span>' + x.n + "</span>" + (n ? "<i>" + n + "</i>" : "") + "</div>"; }
  $("rm-folders").innerHTML = '<div class="rmu-h">FOLDERS</div>' + ["inbox", "outbox", "sent"].map(f).join("") + '<div class="rmu-h">FILTERS</div>' + ["verified", "guest"].map(f).join("");
  $("rm-list").innerHTML = cur.l.length ? cur.l.map(function (m) { var p = parse(m), u = RM.folder === "inbox" && !rd[m.id]; var out = RM.folder === "sent" || RM.folder === "outbox";
    return '<div class="rmu-it' + (u ? " unread" : "") + (RM.sel === m.id ? " on" : "") + '" data-rm="' + E(m.id) + '"><div class="rmu-a">' + E(out ? "→ " + (m.to || m.to_addr) : (m.from || m.from_addr)) + '</div><div class="rmu-s">' + E(p.s) + '</div><div class="rmu-m"><span>' + E(tm(m.ts)) + "</span><span>" + (m.verified ? "✔ verified" : "unverified") + "</span></div></div>"; }).join("") : '<div class="rmu-empty">no mail in ' + E(cur.n) + "</div>";
  var pane;
  if (RM.compose) {
    var r = RM.reply || {};
    pane = '<div class="rmu-cmp"><h3>Compose</h3><label>From (ASSM login)</label><input readonly value="' + E(me()) + '"><label>To: wallet address, @handle or rmail address</label><input id="rmu-to" value="' + E(r.to || "") + '"><label>Subject</label><input id="rmu-sub" value="' + E(r.sub || "") + '"><label>Body</label><textarea id="rmu-body"></textarea><p><button class="rmu-btn" id="rmu-send">Send ⇡</button> <button class="rmu-btn p" id="rmu-cancel">Cancel</button> <span class="rmu-st" id="rmu-cst"></span></p></div>';
  } else if (RM.sel) {
    var ob = outbox().filter(function (o) { return o.id === RM.sel; })[0];
    var sel = ob ? norm(ob, "sent here") : RM.msgs.filter(function (m) { return m.id === RM.sel; })[0];
    if (sel) {
      var p2 = parse(sel);
      if (!ob && !rd[sel.id]) { rd[sel.id] = 1; W("renjin.hub.rmail.read", rd); }
      var stt = ob ? (ob.sent ? "relayed · " + (ob.route || "hub") : "queued (offline outbox) · " + (ob.why || "no send door reachable")) : "received";
      pane = "<h3>" + E(p2.s) + '</h3><div class="rmu-kv"><b>from</b> ' + E(sel.from || "") + " " + E(sel.from_addr) + '</div><div class="rmu-kv"><b>to</b> ' + E(sel.to || "") + " " + E(sel.to_addr) + '</div><div class="rmu-kv"><b>time</b> ' + E(new Date(sel.ts).toLocaleString()) + '</div><div class="rmu-kv"><b>source</b> ' + E(sel.src) + (sel.via ? " · " + E(sel.via) : "") + '</div><div class="rmu-kv"><b>status</b> <span class="rmu-st' + (ob && !ob.sent ? " q" : "") + '">' + E(stt) + "</span></div><pre>" + E(p2.b) + '</pre><p><button class="rmu-btn" id="rmu-reply">Reply</button> <button class="rmu-btn p" id="rmu-back">Back</button></p>';
    } else pane = '<div class="rmu-empty">select a message</div>';
  } else pane = '<div class="rmu-empty">select a message · RMAIL is keyed to your ASSM login</div>';
  $("rm-read").innerHTML = pane;
}
function dropRoutes() {
  var r = C.rmail.hubDrop.slice();
  if (isLocalPage()) r = r.concat(C.rmail.loopbackDrop);
  return r;
}
function tryDrop(m) {
  var routes = dropRoutes(), why = [];
  function nxt(i) {
    if (i >= routes.length) return Promise.resolve({ sent: false, why: why.join("; ") });
    return fetchT(routes[i], { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(m) }, 8000).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = JSON.parse(t); } catch (e) {}
        if (r.ok && j && (j.ok === true || j.id)) return { sent: true, route: routes[i], id: j.id };
        why.push(routes[i] + " HTTP " + r.status); return nxt(i + 1);
      });
    }).catch(function (e) { why.push(routes[i] + " " + (e.message || "unreachable")); return nxt(i + 1); });
  }
  return nxt(0);
}
function rmailSend(to, sub, body) {
  var m = { v: "2", kind: "rmail", id: uid(), to: to, to_addr: to, from: me(), from_addr: me(), from_device: "renjin-hub@" + location.hostname, text: "Subject: " + (sub || "(no subject)") + "\n\n" + body, ts: Date.now(), verified: false, origin: "renjin-0.2.6-hub", site: location.hostname };
  return tryDrop(m).then(function (res) {
    var ob = outbox(); m.sent = !!res.sent; m.route = res.route || ""; m.why = res.sent ? "" : (res.why || ""); ob.push(m); saveOutbox(ob);
    return { msg: m, delivered: !!res.sent };
  });
}
function rmailFlush() {
  var ob = outbox(), pend = ob.filter(function (o) { return !o.sent; });
  return pend.reduce(function (p, o) {
    return p.then(function () { return tryDrop(o).then(function (res) { if (res.sent) { o.sent = true; o.route = res.route; o.why = ""; } else o.why = res.why; }); });
  }, Promise.resolve()).then(function () { saveOutbox(ob); return pend.length; });
}

var RT = { node: null, showRemoved: false };
function rtorBases() { var b = [C.rtor.sameOrigin]; if (isLocalPage()) b.push(C.rtor.loopback); return b; }
function rtorProbe() {
  var bs = rtorBases();
  function nxt(i) {
    if (i >= bs.length) { RT.node = null; $("rtor-node").textContent = "RTOR node: not reachable from this page (static hosting, or the node sends no CORS). The integrated unified GhostChain in this browser is used, and the public chain is read from " + C.rtor.publicChain + "."; return Promise.resolve(null); }
    return getJSON(bs[i] + "/api/status", 5000).then(function (s) { RT.node = bs[i]; $("rtor-node").textContent = "RTOR node " + bs[i] + ": " + (s.client || "ok") + " · library " + (s.library_items == null ? "?" : s.library_items) + " · chain height " + (s.chain_height == null ? "?" : s.chain_height); return s; }).catch(function () { return nxt(i + 1); });
  }
  return nxt(0);
}
function readFile(f) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(new Uint8Array(r.result)); }; r.onerror = no; r.readAsArrayBuffer(f); }); }
function magnetFor(h, name, size) { return "magnet:?xt=urn:sha256:" + h + "&dn=" + encodeURIComponent(name) + "&tr=https%3A%2F%2Frizal.pw%2Frtrackr&xl=" + size; }
function chainAdd(bytes, name, kind, extra) {
  return sha256(bytes).then(function (h) {
    return chainGet(h).then(function (ex) {
      var o = ex || { sha256: h, added: new Date().toISOString() };
      o.name = name; o.size = bytes.length; o.bytes = bytes; o.kind = kind || o.kind || "file"; o.removed = false; o.magnet = magnetFor(h, name, bytes.length);
      o.state = "added"; o.from = (extra && extra.from) || me(); o.targets = (extra && extra.targets) || o.targets || ["all"];
      return chainPut(o).then(function () {
        if (!RT.node) return o;
        return fetchT(RT.node + "/api/import", { method: "POST", headers: { "Content-Type": "application/octet-stream", "X-Filename": encodeURIComponent(name), "X-Source": "renjin-hub" }, body: bytes }, 20000)
          .then(function (r) { o.node = r.ok ? "imported to RTOR node" : "node HTTP " + r.status; }, function () { o.node = "node import failed"; })
          .then(function () { return chainPut(o); }).then(function () { return o; });
      });
    });
  });
}
function chainRemove(h) {
  /* RTOR remove in this UI: marks the entry removed in this browser's integrated chain view. No file on disk or on the RTOR node is deleted. */
  return chainGet(h).then(function (o) { if (!o) return null; o.removed = true; o.removedAt = new Date().toISOString(); o.state = "removed (UI)"; return chainPut(o).then(function () { return o; }); });
}
function chainRestore(h) { return chainGet(h).then(function (o) { if (!o) return null; o.removed = false; o.state = "added"; return chainPut(o); }); }
function chainSeed(h) {
  return chainGet(h).then(function (o) {
    if (!o) return null;
    o.seeding = true; o.state = "seeding";
    var p = Promise.resolve();
    if (RT.node) p = fetchT(RT.node + "/api/seed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sha256: h }) }, 10000).then(function (r) { o.node = r.ok ? "node seeding" : "node seed HTTP " + r.status; }, function () { o.node = "node seed failed"; });
    return p.then(function () { return chainPut(o); }).then(function () { return o; });
  });
}
function chainStopSeed(h) { return chainGet(h).then(function (o) { if (!o) return null; o.seeding = false; o.state = "added"; return chainPut(o); }); }
function publicChainLookup(h) { return getJSON(C.rtor.publicChain, 30000).then(function (j) { return JSON.stringify(j).indexOf(h) >= 0; }).catch(function () { return false; }); }
function chainLeech(q) {
  q = String(q || "").trim();
  var m = /urn:sha256:([0-9a-f]{64})/i.exec(q) || /^([0-9a-f]{64})$/i.exec(q);
  if (/^https?:\/\//i.test(q)) {
    return fetchT(q, {}, 30000).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); }).then(function (b) { var name = decodeURIComponent(q.split("?")[0].split("/").pop() || "leeched"); return chainAdd(new Uint8Array(b), name, "leeched", { from: q }); });
  }
  if (!m) return Promise.reject(new Error("give a magnet with urn:sha256, a sha256, or an https URL"));
  var h = m[1].toLowerCase();
  return chainGet(h).then(function (o) {
    if (o) { o.removed = false; o.state = "leeched (already in this chain)"; return chainPut(o).then(function () { return o; }); }
    if (RT.node) return fetchT(RT.node + "/api/library/raw?sha=" + h, {}, 30000).then(function (r) {
      if (r.ok) return r.arrayBuffer().then(function (b) { return sha256(new Uint8Array(b)).then(function (hh) { if (hh !== h) throw new Error("hash mismatch - refused"); return chainAdd(new Uint8Array(b), "leeched-" + h.slice(0, 8), "leeched", { from: "RTOR node" }); }); });
      return fetchT(RT.node + "/api/leech", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ magnet: q }) }, 10000).then(function () { return { queued: true, sha256: h }; });
    });
    return publicChainLookup(h).then(function (found) { return { queued: true, sha256: h, onPublicChain: found }; });
  });
}
function rtorDraw() {
  return chainAll().then(function (items) {
    items.sort(function (a, b) { return String(b.added).localeCompare(String(a.added)); });
    var rows = items.filter(function (x) { return RT.showRemoved || !x.removed; });
    $("rtor-table").querySelector("tbody").innerHTML = rows.length ? rows.map(function (x) {
      var acts = x.removed ? '<button class="pill sec" data-act="restore" data-h="' + x.sha256 + '">Restore</button>'
        : '<button class="pill sec" data-act="seed" data-h="' + x.sha256 + '">' + (x.seeding ? "Stop seed" : "Seed") + '</button> <button class="pill sec" data-act="leech" data-h="' + x.sha256 + '">Leech</button> <button class="pill sec" data-act="download" data-h="' + x.sha256 + '">Download</button> <button class="pill sec" data-act="remove" data-h="' + x.sha256 + '">Remove</button>';
      return "<tr" + (x.removed ? ' style="opacity:.5"' : "") + "><td>" + E(x.name) + "</td><td>" + x.size + "</td><td><code>" + x.sha256.slice(0, 16) + "…</code></td><td>" + E(x.kind) + "</td><td>" + E(x.state || "") + (x.node ? " · " + E(x.node) : "") + "</td><td>" + acts + "</td></tr>";
    }).join("") : '<tr><td colspan="6" class="dim">no files in this browser\'s integrated unified GhostChain yet · use Add files</td></tr>';
    devDraw(items);
  });
}
function downloadItem(h) {
  return chainGet(h).then(function (o) {
    if (!o) return;
    var b = new Blob([o.bytes], { type: "application/octet-stream" }), u = URL.createObjectURL(b), a = document.createElement("a");
    a.href = u; a.download = o.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
    log("dev-log", "download " + o.name + " " + h.slice(0, 8));
  });
}
function rpipeBases() { var b = [C.rpipe.sameOrigin]; if (isLocalPage()) b.push(C.rpipe.loopback); return b; }
function rpipeProbe() {
  var bs = rpipeBases();
  function nxt(i) {
    if (i >= bs.length) { $("rpipe-state").textContent = "RPIPE hub (127.0.0.1:8900 contract): not reachable from this page. Packages are still carried as RPIPE envelopes inside this browser's unified GhostChain (kind rpipe-rmail / rpipe-data), and any device that reads the chain can unpack them."; return; }
    return fetchT(bs[i] + "/", {}, 4000).then(function (r) { if (!r.ok) return nxt(i + 1); $("rpipe-state").textContent = "RPIPE hub reachable at " + bs[i]; }, function () { return nxt(i + 1); });
  }
  return nxt(0);
}
function rpipeCarryMail() {
  var msgs = RM.msgs.concat(outbox().map(function (o) { return norm(o, "sent here"); }));
  var env = { schema: "rpipe.package.v1", kind: "rmail", carrier: "unified-ghostchain", via: ["rtor", "rpipe"], from: me(), site: location.hostname, created: new Date().toISOString(), count: msgs.length, messages: msgs };
  return chainAdd(te.encode(JSON.stringify(env)), "rpipe-rmail-" + new Date().toISOString().replace(/[:.]/g, "") + ".json", "rpipe-rmail", { from: me() }).then(function (o) { log("rtor-log", "RPIPE carried " + msgs.length + " RMAIL message(s) as " + o.name + " sha256 " + o.sha256.slice(0, 8)); return o; });
}
function rpipeCarryData(files) {
  return Array.from(files).reduce(function (p, f) {
    return p.then(function () { return readFile(f).then(function (b) {
      var env = { schema: "rpipe.package.v1", kind: "data", carrier: "unified-ghostchain", via: ["rtor", "rpipe"], name: f.name, size: b.length, from: me(), created: new Date().toISOString(), data_b64: b64(b) };
      return chainAdd(te.encode(JSON.stringify(env)), "rpipe-data-" + f.name + ".json", "rpipe-data", { from: me() }).then(function (o) { log("rtor-log", "RPIPE carried data package " + f.name + " as " + o.sha256.slice(0, 8)); });
    }); });
  }, Promise.resolve());
}
function rpipeUnpack() {
  return chainAll().then(function (items) {
    var n = 0;
    return items.filter(function (x) { return !x.removed && x.kind === "rpipe-data"; }).reduce(function (p, x) {
      return p.then(function () {
        try {
          var env = JSON.parse(new TextDecoder().decode(x.bytes)); var b = fromB64(env.data_b64);
          return sha256(b).then(function (h) { return chainGet(h); }).then(function (ex) { if (ex) return; n++; return chainAdd(b, env.name, "unpacked from rpipe", { from: "rpipe " + x.sha256.slice(0, 8) }); });
        } catch (e) { return null; }
      });
    }, Promise.resolve()).then(function () {
      var mails = items.filter(function (x) { return !x.removed && x.kind === "rpipe-rmail"; }).length;
      log("rtor-log", "unpacked " + n + " data package(s); " + mails + " RMAIL package(s) are read by RMAIL Sync");
      return rmailSync();
    });
  });
}
function devDraw(items) {
  var rows = items.filter(function (x) { return !x.removed; });
  $("dev-table").querySelector("tbody").innerHTML = rows.length ? rows.map(function (x) {
    return "<tr><td>" + E(x.name) + "</td><td><code>" + x.sha256.slice(0, 16) + "…</code></td><td>" + E(x.from || "") + "</td><td>" + E((x.targets || ["all"]).join(", ")) + '</td><td><button class="pill sec" data-act="download" data-h="' + x.sha256 + '">Download</button></td></tr>';
  }).join("") : '<tr><td colspan="5" class="dim">nothing uploaded yet</td></tr>';
}
function devSeats() {
  var ul = $("dev-seats");
  ul.innerHTML = C.devices.map(function (d) { return "<li>" + E(d) + " · hub: upload and download through the unified GhostChain</li>"; }).join("");
  getJSON("/rmail/inbox.json", 6000).then(function (ix) { if (ix.seats) ul.innerHTML += "<li>site rmail seats: " + E([].concat(ix.seats).join(", ")) + "</li>"; }).catch(function () {});
}
function rwDraw() {
  var out = ["signed in as " + me()], keys = [];
  try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/rwallet|wallet/i.test(k) && !/key|secret|priv|seed|mnemonic/i.test(k)) keys.push(k); } } catch (e) {}
  var card = J("rassm.card", null);
  if (card) out.push("ASSM profile card: " + (card.handle || "") + " " + (card.rid || ""));
  out.push("RWALLET browser stores present: " + (keys.length ? keys.join(", ") : "none in this browser"));
  $("rw-state").textContent = out.join(" · ");
}

function startApp() {
  document.querySelectorAll("#hub-tabs [data-tab]").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("#hub-tabs [data-tab]").forEach(function (x) { x.classList.toggle("on", x === b); });
      document.querySelectorAll(".tab").forEach(function (s) { s.hidden = s.id !== "tab-" + b.dataset.tab; });
      if (b.dataset.tab === "rwallet") rwDraw();
    });
  });
  $("rm-new").addEventListener("click", function () { RM.compose = true; RM.reply = null; RM.sel = null; rmailDraw(); });
  $("rm-sync").addEventListener("click", function () { rmailFlush().then(rmailSync); });
  $("tab-rmail").addEventListener("click", function (e) {
    var t = e.target.closest("[data-rf],[data-rm],button"); if (!t) return;
    if (t.dataset.rf) { RM.folder = t.dataset.rf; RM.sel = null; RM.compose = false; }
    else if (t.dataset.rm) { RM.sel = t.dataset.rm; RM.compose = false; }
    else if (t.id === "rmu-cancel" || t.id === "rmu-back") { RM.compose = false; RM.sel = null; }
    else if (t.id === "rmu-reply") {
      var m = RM.msgs.filter(function (x) { return x.id === RM.sel; })[0];
      if (m) { RM.reply = { to: m.from_addr || m.from, sub: "Re: " + parse(m).s }; RM.compose = true; }
    } else if (t.id === "rmu-send") {
      var to = $("rmu-to").value.trim() || "@chaserizal", sub = $("rmu-sub").value.trim(), body = $("rmu-body").value;
      if (!body.trim() && !sub) return;
      $("rmu-cst").textContent = "sending...";
      rmailSend(to, sub, body).then(function (r) { RM.compose = false; RM.folder = r.delivered ? "sent" : "outbox"; RM.sel = r.msg.id; $("rm-status").textContent = r.delivered ? "sent via " + r.msg.route : "queued in this browser's outbox: " + r.msg.why; rmailDraw(); });
      return;
    }
    rmailDraw();
  });
  $("rtor-add").addEventListener("change", function (e) {
    var fs = Array.from(e.target.files || []);
    fs.reduce(function (p, f) { return p.then(function () { return readFile(f).then(function (b) { return chainAdd(b, f.name, "file", { from: me() }); }).then(function (o) { log("rtor-log", "added " + o.name + " " + o.sha256.slice(0, 8) + (o.node ? " · " + o.node : "")); }); }); }, Promise.resolve()).then(rtorDraw);
    e.target.value = "";
  });
  $("rtor-refresh").addEventListener("click", function () { rtorProbe().then(rtorDraw); });
  $("rtor-show-removed").addEventListener("click", function () { RT.showRemoved = !RT.showRemoved; this.textContent = RT.showRemoved ? "Hide removed" : "Show removed"; rtorDraw(); });
  $("tab-rtor").addEventListener("click", function (e) {
    var t = e.target.closest("[data-act]"); if (!t) return;
    var h = t.dataset.h, a = t.dataset.act;
    var p = a === "remove" ? chainRemove(h).then(function (o) { log("rtor-log", "removed from this chain view " + (o && o.name) + " (no file on disk deleted)"); })
      : a === "restore" ? chainRestore(h)
      : a === "seed" ? chainGet(h).then(function (o) { return o && o.seeding ? chainStopSeed(h) : chainSeed(h); }).then(function (o) { log("rtor-log", (o.seeding ? "seeding " : "stopped seeding ") + o.name + " " + o.magnet); })
      : a === "leech" ? chainLeech(h).then(function (o) { log("rtor-log", "leeched " + (o.name || o.sha256)); })
      : a === "download" ? downloadItem(h) : Promise.resolve();
    p.then(rtorDraw, function (err) { log("rtor-log", "error: " + (err.message || err)); });
  });
  $("rtor-leech").addEventListener("click", function () { chainLeech($("rtor-magnet").value).then(function (o) { log("rtor-log", o.queued ? "leech queued " + o.sha256.slice(0, 8) + (o.onPublicChain != null ? " · on public chain: " + o.onPublicChain : "") : "leeched " + o.name + " " + o.sha256.slice(0, 8)); return rtorDraw(); }, function (e) { log("rtor-log", "leech: " + e.message); }); });
  $("rpipe-mail").addEventListener("click", function () { rpipeCarryMail().then(rtorDraw); });
  $("rpipe-data").addEventListener("change", function (e) { rpipeCarryData(e.target.files).then(rtorDraw); e.target.value = ""; });
  $("rpipe-unpack").addEventListener("click", function () { rpipeUnpack().then(rtorDraw); });
  $("dev-upload").addEventListener("change", function (e) {
    var fs = Array.from(e.target.files || []), tgt = $("dev-target").value;
    fs.reduce(function (p, f) { return p.then(function () { return readFile(f).then(function (b) { return chainAdd(b, f.name, "device upload", { from: me() + "@" + location.hostname, targets: [tgt] }); }).then(function (o) { log("dev-log", "uploaded " + o.name + " " + o.sha256.slice(0, 8) + " for " + tgt); }); }); }, Promise.resolve()).then(rtorDraw);
    e.target.value = "";
  });
  $("tab-devices").addEventListener("click", function (e) { var t = e.target.closest('[data-act="download"]'); if (t) downloadItem(t.dataset.h); });
  rmailSync(); rtorProbe().then(rtorDraw); rpipeProbe(); devSeats(); rwDraw();
}
function boot() {
  $("bot-go").addEventListener("click", function () {
    var u = $("bot-user").value, p = $("bot-pass");
    if (!u.trim() || !p.value) { $("bot-msg").textContent = "enter the bot username and password"; return; }
    $("bot-msg").textContent = "checking...";
    botLogin(u, p.value).then(function (s) {
      p.value = "";
      try { sessionStorage.setItem("renjin.hub.bot-session", JSON.stringify({ handle: s.handle, token: s.token, base: s.base, at: new Date().toISOString() })); } catch (e) {}
      $("bot-msg").textContent = "bot signed in as " + s.handle;
      showApp({ kind: "bot", handle: H(s.handle), role: "bot" });
    }, function (e) { p.value = ""; $("bot-msg").textContent = String(e.message || e); });
  });
  $("hub-signout").addEventListener("click", function () {
    try { sessionStorage.removeItem("renjin.hub.bot-session"); } catch (e) {}
    SESSION = null;
    showGate("locked. A bot session was cleared. An ASSM sign-in stays until you sign out on the ASSM pages.");
  });
  new MutationObserver(function () {
    if (document.body.dataset.signedIn && !SESSION) {
      var h = H(document.body.dataset.signedIn);
      try { localStorage.setItem("rdragon.csp.rlogin-session.v1", JSON.stringify({ v: 1, handle: h, at: new Date().toISOString(), out: false })); } catch (e) {}
      showApp({ kind: "assm", handle: h, via: "ASSM login on this page" });
    }
  }).observe(document.body, { attributes: true, attributeFilter: ["data-signed-in"] });
  window.addEventListener("storage", function () { refreshGate(); });
  refreshGate();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
window.RENJIN_HUB = { detectSession: detectSession, rmailSync: rmailSync, rmailSend: rmailSend, chainAll: chainAll, chainAdd: chainAdd, chainRemove: chainRemove, chainSeed: chainSeed, chainLeech: chainLeech, rpipeCarryMail: rpipeCarryMail, session: function () { return SESSION; } };
})();
