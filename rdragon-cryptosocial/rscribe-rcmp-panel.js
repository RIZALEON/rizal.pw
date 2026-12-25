/* rscribe-rcmp-panel.js — ONE shared RSCRIBE transcript + RCMP/BUNI bridge panel for rizal.pw (2026-12-25, owner request).
   Transcript feed (pull, live, read-only): /AUTOTRANSCRIPT.md, the published RSCRIBE auto-transcript of all chats.
   Bridge lanes (status read from the published /rtor/tutbox.json, which lists the lanes in order):
     1 static-sites  read-only static files on rizal.pw / rizal.info
     2 rpipe         online relay (RKLOWD Apps Script). Its URL is read from tutbox.json (already public there); it needs the relay
                     token held by each node, which is never published, so this page does not call it. Status: listed, token stays on devices.
     3 wusa-mon5-hub endpoint not recorded (null)
     4 drive-rmcp    Google Drive folder carrier (RMCP read/drop), device-side
   The RCMP/BUNI bridge itself runs on the Neo (Apps Script web app -> Drive outbox). This page does not touch it.
   Send (site -> devices): messages are queued in this browser and exported as an unsigned parcel for device pickup over RTOR / RSYNC / RCMP.
   The public site is static, so nothing is uploaded from here. Receive (devices -> site): reads the published lanes above. */
(function (root) {
  "use strict";
  if (root.RSCRIBE_RCMP_PANEL) return;
  var QK = "rscribe.rcmp.outbox.v1";
  function E(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function J(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function W(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var ST = { transcript: null, lanes: [], at: null, err: null };

  function loadTranscript() {
    return fetch("/AUTOTRANSCRIPT.md", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); }).then(function (t) {
      var lines = t.split("\n"), head = lines[0] || "", rows = lines.filter(function (l) { return /^- \d{4}-/.test(l); });
      var dev = {};
      rows.forEach(function (l) { var p = l.slice(2).split(" | "); var d = (p[1] || "?").trim(); dev[d] = (dev[d] || 0) + 1; });
      ST.transcript = { head: head.replace(/^#\s*/, ""), entries: rows.length, devices: dev, last: rows.length ? rows[rows.length - 1] : "", recent: rows.slice(-12).reverse() };
    }, function (e) { ST.err = "transcript: " + (e && e.message || e); ST.transcript = null; });
  }
  function loadLanes() {
    return fetch("/rtor/tutbox.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (j) {
      var L = j.carriers || j.lanes || [];
      if (!Array.isArray(L)) L = Object.keys(L).map(function (k) { return Object.assign({ id: k }, L[k]); });
      ST.lanes = L.map(function (x) { return { id: x.id, kind: x.kind, url: x.url === undefined ? null : x.url, writable: x.writable, auth: x.auth || null, note: x.note || null }; });
      ST.tutboxUpdated = j.updated || null;
    }, function (e) { ST.lanes = []; ST.laneErr = String(e && e.message || e); });
  }
  /* Receive (devices -> site) over the published read-only RTOR / RSYNC lanes: list any entry that is a
     transcript / RSCRIBE / RCMP / BUNI item. None are published there today, so the list is usually empty. */
  function scanEntries(label, j) {
    var E = j && (j.entries || j.items) || [];
    if (!Array.isArray(E)) E = Object.keys(E).map(function (k) { return E[k]; });
    var hits = E.filter(function (e) { return /transcript|rscribe|rcmp|rmcp|buni-relay|transcript_tail/i.test(JSON.stringify(e).slice(0, 4000)) && /transcript|tail|relay|bridge/i.test(JSON.stringify(e)); });
    return { label: label, total: E.length, hits: hits.slice(0, 10).map(function (e) { return String(e.id || e.name || e.kind || "entry"); }) };
  }
  function loadReceive() {
    var lanes = [["/api/rsync/entries", "RSYNC entries"], ["/rtor/feed.json", "RTOR feed"]];
    return Promise.all(lanes.map(function (L) {
      return fetch(L[0], { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function (j) { return scanEntries(L[1] + " · " + L[0], j); }, function (e) { return { label: L[1] + " · " + L[0], err: String(e && e.message || e), hits: [] }; });
    })).then(function (rs) { ST.receive = rs; });
  }
  function laneStatus(x) {
    if (x.id === "static-sites") return ST.transcript ? '<span style="color:#39ff14">✓ readable</span> · pull only (static)' : '<span style="color:#f77">✗ transcript not read</span>';
    if (x.url === null) return '<span style="color:#f77">✗ no endpoint recorded</span>';
    if (x.auth && /token/i.test(x.auth)) return '<span style="color:#ffd23f">listed · relay token stays on the devices, so the site does not call it</span>';
    if (/drive/i.test(x.kind || "")) return '<span style="color:#ffd23f">device-side Drive carrier · not reachable from the browser</span>';
    return "listed";
  }
  function css() {
    if (document.getElementById("rsc-css")) return;
    var s = document.createElement("style"); s.id = "rsc-css";
    s.textContent = "#rscribe-rcmp{position:fixed;inset:0;z-index:2147482000;background:rgba(0,0,0,.88);display:none;align-items:center;justify-content:center}" +
      "#rscribe-rcmp.open{display:flex}#rscribe-rcmp .rsc{width:min(980px,100vw);max-height:100vh;overflow:auto;background:#020a02;border:1px solid #39ff14;border-radius:14px;color:#cfc;padding:12px;box-sizing:border-box;font-size:12.5px}" +
      "#rscribe-rcmp h2{margin:0;color:#39ff14;font-size:17px}#rscribe-rcmp h3{color:#9dff8a;font-size:13px;margin:10px 0 4px}" +
      "#rscribe-rcmp table{width:100%;border-collapse:collapse;font-size:11.5px}#rscribe-rcmp td,#rscribe-rcmp th{border-bottom:1px solid #143314;padding:3px 4px;text-align:left;vertical-align:top;word-break:break-word}" +
      "#rscribe-rcmp .b{display:inline-block;border:1px solid #39ff14;border-radius:999px;padding:4px 12px;margin:3px 4px 3px 0;color:#39ff14;background:#000;cursor:pointer}" +
      "#rscribe-rcmp textarea,#rscribe-rcmp input{width:100%;box-sizing:border-box;background:#000;color:#39ff14;border:1px solid #39ff14;padding:4px}" +
      "#rscribe-rcmp .dim{color:#8a8;font-size:11px}#rscribe-rcmp-open{position:fixed;left:10px;bottom:calc(70px + env(safe-area-inset-bottom,0px));z-index:9997;border:1px solid #39ff14;background:#000;color:#39ff14;border-radius:999px;padding:5px 10px;font-size:11px;cursor:pointer}";
    document.head.appendChild(s);
  }
  function draw() {
    var el = document.getElementById("rscribe-rcmp"); if (!el) return;
    var T = ST.transcript, q = J(QK, []);
    el.innerHTML = '<div class="rsc"><div style="display:flex;justify-content:space-between;gap:8px"><h2>RSCRIBE · unified auto transcript + RCMP/BUNI bridge</h2><span class="b" data-rsc="close">✕</span></div>' +
      '<div class="dim">one shared panel · read-only feeds from the live site · updated ' + E(ST.at ? new Date(ST.at).toLocaleTimeString() : "…") + (ST.err ? " · " + E(ST.err) : "") + "</div>" +
      "<h3>Transcript feed · /AUTOTRANSCRIPT.md</h3>" + (T ? '<div>' + E(T.head) + " · " + T.entries + " entries · by device: " + E(Object.keys(T.devices).map(function (k) { return k + " " + T.devices[k]; }).join(", ")) + "</div>" +
        '<table><tr><th>latest entries</th></tr>' + T.recent.map(function (l) { return "<tr><td>" + E(l.slice(2, 260)) + "</td></tr>"; }).join("") + "</table>" : '<div class="dim">transcript not loaded</div>') +
      "<h3>Bridge lanes (from /rtor/tutbox.json)</h3><table><tr><th>lane</th><th>kind</th><th>status</th></tr>" + (ST.lanes.length ? ST.lanes.map(function (x) { return "<tr><td>" + E(x.id) + "</td><td>" + E(x.kind || "") + "</td><td>" + laneStatus(x) + "</td></tr>"; }).join("") : '<tr><td colspan="3" class="dim">' + E(ST.laneErr || "no lanes listed") + "</td></tr>") +
      '<tr><td>RCMP/BUNI bridge</td><td>Neo: Apps Script web app → Drive outbox</td><td><span style="color:#ffd23f">runs on the Neo · site reads only what is published to the static lanes</span></td></tr></table>' +
      "<h3>Receive from devices (RTOR / RSYNC published lanes)</h3><table>" + (ST.receive || []).map(function (r) { return "<tr><td>" + E(r.label) + "</td><td>" + (r.err ? '<span style="color:#f77">✗ ' + E(r.err) + "</span>" : (r.hits.length ? '<span style="color:#39ff14">✓ ' + r.hits.length + " transcript/bridge entries: " + E(r.hits.join(", ")) + "</span>" : '<span style="color:#ffd23f">readable · ' + r.total + " entries · no transcript/bridge entries published on this lane yet</span>")) + "</td></tr>"; }).join("") + "</table>" +
      '<h3>Send to devices (site → RTOR / RSYNC / RCMP pickup)</h3><input id="rsc-to" placeholder="to device or bot (Neo, 17e, Pixel, Moto, RCODE…)"><textarea id="rsc-msg" rows="2" placeholder="message for the bridge"></textarea>' +
      '<div><span class="b" data-rsc="queue">queue message</span> <span class="b" data-rsc="export">export queued parcel</span> <span class="b" data-rsc="refresh">refresh</span></div>' +
      '<div class="dim">' + q.length + ' queued in this browser · exported as an unsigned parcel; a device picks it up and relays it. The static site cannot upload.</div>' +
      (q.length ? "<table>" + q.slice(-8).reverse().map(function (m) { return "<tr><td>" + E(m.ts) + "</td><td>" + E(m.to) + "</td><td>" + E(m.text) + "</td><td>queued</td></tr>"; }).join("") + "</table>" : "") + "</div>";
  }
  function refresh() { return Promise.all([loadTranscript(), loadLanes(), loadReceive()]).then(function () { ST.at = Date.now(); draw(); }); }
  function open() { css(); var el = document.getElementById("rscribe-rcmp"); if (!el) { el = document.createElement("div"); el.id = "rscribe-rcmp"; document.body.appendChild(el); } el.classList.add("open"); draw(); refresh(); }
  function close() { var el = document.getElementById("rscribe-rcmp"); if (el) el.classList.remove("open"); }
  function exportParcel() {
    var q = J(QK, []);
    var blob = new Blob([JSON.stringify({ schema: "rscribe.rcmp.parcel.v1", created: new Date().toISOString(), from: location.host, signed: false, messages: q }, null, 1)], { type: "application/json" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "rscribe-rcmp-parcel-" + Date.now().toString(36) + ".json"; document.body.appendChild(a); a.click(); a.remove();
  }
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest && e.target.closest("[data-rsc]");
    if (e.target && e.target.id === "rscribe-rcmp-open") return open();
    if (!t) { if (e.target && e.target.id === "rscribe-rcmp") close(); return; }
    var a = t.dataset.rsc;
    if (a === "close") return close();
    if (a === "refresh") return refresh();
    if (a === "export") return exportParcel();
    if (a === "queue") {
      var to = (document.getElementById("rsc-to") || {}).value || "", tx = (document.getElementById("rsc-msg") || {}).value || "";
      if (!tx.trim()) return;
      var q = J(QK, []); q.push({ id: Date.now().toString(36), ts: new Date().toISOString(), to: to.trim() || "all devices", text: tx.trim().slice(0, 4000), status: "queued", signed: false }); W(QK, q.slice(-200)); draw();
    }
  });
  function button() {
    css();
    if (document.getElementById("rscribe-rcmp-open") || !document.getElementById("csp-panel")) return;
    var b = document.createElement("button"); b.id = "rscribe-rcmp-open"; b.type = "button"; b.textContent = "RSCRIBE · RCMP"; b.title = "Unified auto transcript and RCMP/BUNI bridge status";
    document.body.appendChild(b);
  }
  root.RSCRIBE_RCMP_PANEL = { v: 1, open: open, close: close, refresh: refresh, status: function () { return ST; } };
  button(); var bt = 0, bi = setInterval(function () { button(); if (document.getElementById("rscribe-rcmp-open") || ++bt > 40) clearInterval(bi); }, 500);
})(window);
