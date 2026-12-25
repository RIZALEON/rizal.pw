/* rmail-site-lane.js — RMAIL site lane for rizal.pw (2026-12-25, owner request: fully integrated RMAIL, linked to and from all devices).
   RECEIVE (live, read-only, public static files on the sites):
     - /rmail/inbox.json on this site and the peer site (rizal.info) -> the device parcels in /rmail/boxes/<box>/*.json
       (Neo RMAIL app, 17e RCODE, Pixel Ubuntu Touch, Moto; shared inbox ghost@rizal.pw = @chaserizal)
     - /rtor/rmail/index.json + /rtor/feed.json (already imported by rmail-rtor.js)
   Parcels are handed to RSOCIAL.receive() (rsocial-rmail.js), which stores them in localStorage "rmail.box" and re-verifies them.
   SEND: RSOCIAL.send() queues in the browser outbox "rmail.outbox". On the public sites there is no writable public RMAIL endpoint
   (GitHub Pages is read-only; the local transponder 127.0.0.1:8797 is owner-device only), so a message stays "queued" until a device
   picks up the exported RTOR RMAIL drop envelope (RMAIL_RTOR.drop) and the owner publishes it. Nothing is reported delivered unless a route acked it.
   Adds a "Threads" folder (messages grouped by normalised subject) and a transport status panel to the existing RMAIL window. No new servers. */
(function (root) {
  "use strict";
  if (root.RMAIL_SITE_LANE) return;
  var SHARED = ["@chaserizal", "ghost@rizal.pw"];
  var ST = { sources: [], imported: 0, last: null, parcels: 0 };
  function J(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function E(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function getJson(u) { return fetch(u, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function indexes() {
    var h = location.hostname, L = ["/rmail/inbox.json"];
    if (/(^|\.)rizal\.pw$/.test(h)) L.push("https://rizal.info/rmail/inbox.json");
    else if (/(^|\.)rizal\.info$/.test(h)) L.push("https://rizal.pw/rmail/inbox.json");
    else L.push("https://rizal.pw/rmail/inbox.json", "https://rizal.info/rmail/inbox.json");
    return L;
  }
  function known() { var b = J("rmail.box", {}), s = {}; Object.keys(b).forEach(function (k) { (b[k] || []).forEach(function (m) { s[m.id] = 1; }); }); return s; }
  function norm(p, src) {
    var to = String(p.to_addr || p.to || "@chaserizal");
    if (/ghost@rizal\.pw|@chaserizal/i.test(to)) to = "@chaserizal";
    return { v: 2, kind: "rmail", id: p.id, to: p.to || to, to_addr: to, from: p.from || p.from_addr || "device", from_addr: p.from_addr || p.from || "device",
      from_device: p.from_seat || null, text: "Subject: " + (p.subject || "(no subject)") + "\n\n" + (p.body || p.text || ""),
      ts: Date.parse(p.ts || p.created || "") || Date.now(), verified: false, via: src, site_parcel: true, signed: p.signed === true, test: !!p.test };
  }
  function siteParcels(ix) {
    return getJson(ix).then(function (j) {
      var base = ix.replace(/[^/]*$/, ""), paths = [];
      Object.keys(j.boxes || {}).forEach(function (b) { (j.boxes[b] || []).forEach(function (x) { paths.push(x); }); });
      return Promise.all(paths.map(function (x) { return getJson(base + x).catch(function () { return null; }); })).then(function (ps) {
        var out = ps.filter(Boolean).map(function (p) { return norm(p, "site " + ix); });
        ST.sources.push({ src: ix, ok: true, n: out.length, updated: j.updated || null });
        return out;
      });
    }, function (e) { ST.sources.push({ src: ix, ok: false, err: String(e && e.message || e) }); return []; });
  }
  function sync() {
    ST.sources = [];
    return Promise.all(indexes().map(siteParcels)).then(function (lists) {
      var have = known(), seen = {}, jobs = [], all = [];
      lists.forEach(function (l) { l.forEach(function (m) { if (!seen[m.id]) { seen[m.id] = 1; all.push(m); } }); });
      ST.parcels = all.length;
      all.forEach(function (m) { if (!have[m.id] && root.RSOCIAL && RSOCIAL.receive) jobs.push(RSOCIAL.receive(m).then(function () { ST.imported++; })); });
      if (root.RMAIL_RTOR && RMAIL_RTOR.poll) jobs.push(RMAIL_RTOR.poll().catch(function () {}));
      return Promise.all(jobs);
    }).then(function () {
      ST.last = new Date().toISOString();
      patchFolders();
      try { if (root.RMAIL_UI && document.getElementById("rmail-ui") && document.getElementById("rmail-ui").classList.contains("open")) RMAIL_UI.draw(); } catch (e) {}
      panel();
      return ST;
    });
  }
  function subjKey(m) { var t = String(m.text || ""), x = /^Subject: (.*)\n/.exec(t), s = x ? x[1] : t.split("\n")[0]; return s.replace(/^\s*((re|fwd?)\s*:\s*)+/i, "").replace(/\s+/g, " ").trim().toLowerCase() || "(no subject)"; }
  function allMail() {
    var b = J("rmail.box", {}), o = J("rmail.outbox", []), seen = {}, out = [];
    Object.keys(b).forEach(function (k) { (b[k] || []).forEach(function (m) { if (!seen[m.id]) { seen[m.id] = 1; out.push(m); } }); });
    o.forEach(function (m) { if (!seen[m.id]) { seen[m.id] = 1; out.push(m); } });
    return out;
  }
  var patched = false;
  function patchFolders() {
    if (!root.RMAIL_UI || patched) return;
    patched = true;
    var base = RMAIL_UI.folders;
    RMAIL_UI.folders = function () {
      var F = base();
      try {
        var L = allMail(), A = SHARED;
        var inb = L.filter(function (m) { return A.indexOf(m.to_addr) >= 0 && A.indexOf(m.from_addr) < 0; });
        var ids = {}; F.inbox.l.forEach(function (m) { ids[m.id] = 1; });
        inb.forEach(function (m) { if (!ids[m.id]) { ids[m.id] = 1; F.inbox.l.push(m); } });
        F.inbox.l.sort(function (a, b) { return b.ts - a.ts; });
        var rd = J("rmail.read", {});
        F.inbox.u = F.inbox.l.filter(function (m) { return !rd[m.id]; }).length;
        var groups = {};
        L.forEach(function (m) { var k = subjKey(m); (groups[k] = groups[k] || []).push(m); });
        var th = Object.keys(groups).map(function (k) {
          var g = groups[k].sort(function (a, b) { return a.ts - b.ts; }), last = g[g.length - 1];
          return Object.assign({}, last, { _thread: g, _n: g.length, _key: k });
        }).sort(function (a, b) { return b.ts - a.ts; });
        F.threads = { n: "Threads", l: th, u: 0 };
      } catch (e) {}
      return F;
    };
    var draw0 = RMAIL_UI.draw;
    RMAIL_UI.draw = function () { draw0.apply(this, arguments); decorate(); };
  }
  function decorate() {
    var ui = document.getElementById("rmail-ui"); if (!ui) return;
    var nav = ui.querySelector(".rmu-nav");
    if (nav && !nav.querySelector('[data-rf="threads"]')) {
      var d = document.createElement("div"); d.className = "rmu-f"; d.setAttribute("data-rf", "threads"); d.innerHTML = "<span>Threads</span>";
      var h = nav.querySelector(".rmu-h"); if (h && h.nextSibling) nav.insertBefore(d, h.nextSibling); else nav.appendChild(d);
    }
    /* thread view: when a thread row is opened, list every message in that thread under the reader */
    var read = ui.querySelector(".rmu-read");
    if (read && !read.querySelector(".rmu-thread")) {
      var sel = ui.querySelector(".rmu-it.on");
      if (sel) {
        var id = sel.getAttribute("data-rm"), L = allMail(), m = L.filter(function (x) { return x.id === id; })[0];
        if (m) {
          var k = subjKey(m), g = L.filter(function (x) { return subjKey(x) === k; }).sort(function (a, b) { return a.ts - b.ts; });
          if (g.length > 1) {
            var box = document.createElement("div"); box.className = "rmu-thread";
            box.innerHTML = '<div class="rmu-h">THREAD · ' + g.length + ' messages</div>' + g.map(function (x) {
              return '<div class="rmu-kv" data-rm="' + E(x.id) + '" style="cursor:pointer;border-left:2px solid #8a2be2;padding-left:6px;margin:4px 0"><b>' + E(x.from || x.from_addr) + '</b> → ' + E(x.to_addr) + ' · ' + E(new Date(x.ts).toLocaleString()) + '<br>' + E(String(x.text || "").replace(/^Subject: .*\n\n?/, "").slice(0, 240)) + '</div>';
            }).join("");
            read.appendChild(box);
          }
        }
      }
    }
    panel();
  }
  function outboxState() { var o = J("rmail.outbox", []); return { total: o.length, queued: o.filter(function (m) { return !m.sent; }).length }; }
  function panel() {
    var ui = document.getElementById("rmail-ui"); if (!ui || !ui.classList.contains("open")) return;
    var box = ui.querySelector(".rmu"); if (!box) return;
    var s = document.getElementById("rmail-lane-status");
    if (!s) { s = document.createElement("div"); s.id = "rmail-lane-status"; s.style.cssText = "font-size:10px;color:#bbb;padding:4px 8px;border-top:1px solid #2a1a3a;grid-column:1/-1"; box.appendChild(s); }
    var ob = outboxState();
    var src = ST.sources.map(function (x) { return x.src + (x.ok ? " ✓ " + x.n : " ✗ " + x.err); }).join(" · ");
    var rt = ""; try { rt = root.RMAIL_RTOR ? RMAIL_RTOR.summary() : "RTOR lane script not loaded"; } catch (e) {}
    s.innerHTML = "<b>RMAIL lanes</b> · receive: " + E(src || "not synced yet") + " · " + E(rt) +
      "<br>send: browser outbox " + ob.queued + " queued / " + ob.total + " total · public sites are read-only, so queued mail waits for a device pickup (export the RTOR RMAIL drop) · no public write endpoint" +
      ' · <span data-lane="sync" style="cursor:pointer;text-decoration:underline">sync now</span> · <span data-lane="export" style="cursor:pointer;text-decoration:underline">export queued as RTOR drop</span>';
  }
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest && e.target.closest("[data-lane]"); if (!t) return;
    if (t.dataset.lane === "sync") sync();
    if (t.dataset.lane === "export") exportDrops();
  });
  function exportDrops() {
    var o = J("rmail.outbox", []).filter(function (m) { return !m.sent; });
    if (!o.length) { alert("RMAIL: no queued messages to export"); return; }
    if (!root.RMAIL_RTOR || !RMAIL_RTOR.drop) { alert("RMAIL: RTOR drop builder not loaded"); return; }
    Promise.all(o.map(function (m) { var t = String(m.text || ""), x = /^Subject: (.*)\n\n?([\s\S]*)$/.exec(t); return RMAIL_RTOR.drop(m.to_addr || m.to, x ? x[1] : "", x ? x[2] : t); })).then(function (envs) {
      var blob = new Blob([JSON.stringify({ schema: "rtor-rmail-drop-batch-v1", created: new Date().toISOString(), signed: false, envelopes: envs }, null, 1)], { type: "application/json" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "rmail-rtor-drop-" + Date.now().toString(36) + ".json"; document.body.appendChild(a); a.click(); a.remove();
    });
  }
  root.RMAIL_SITE_LANE = { v: 1, sync: sync, status: function () { return ST; }, shared: SHARED };
  function start() { patchFolders(); sync().catch(function () {}); setInterval(function () { sync().catch(function () {}); }, 60000); }
  if (document.readyState === "complete") start(); else root.addEventListener("load", start, { once: true });
  document.addEventListener("click", function (e) { if (e.target && e.target.closest && e.target.closest('[data-a="nav"][data-n="msgs"],[data-rmail]')) setTimeout(function () { patchFolders(); decorate(); }, 50); }, true);
})(window);
