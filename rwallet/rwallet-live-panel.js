/* rwallet-live-panel.js — UNIFIED RWALLET live view (2026-12-25, owner request).
   Read-only. Watch-only. Holds no keys, signs nothing, sends nothing, writes no chain, registry or wallet.
   Shows: green ЯWALLET card, balances (live public Solana RPC read, falling back to the published RTRACKR snapshot, labelled as a snapshot),
   Send / Receive (requests only: a send becomes a request that a trusted device must confirm with Face ID / ASSM; nothing is signed or sent here),
   ЯMINT, BOTLATCH, device table (trusted-devices.json + RTOR device snapshots + RTOR live status), RTRACKR, and transport status for
   RTOR (/rtor/feed.json, /rtor/signed/), RSYNC (/api/rsync/entries) and RPIPE (/rtor/rpipe-pins.json), both directions, stated honestly. */
(function (root) {
  "use strict";
  if (root.RWALLET_LIVE_PANEL) return;
  var RPC = ["https://api.mainnet-beta.solana.com", "https://solana-rpc.publicnode.com"];
  function E(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function getJson(u) { return fetch(u, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function rpc(method, params, i) {
    i = i || 0;
    if (i >= RPC.length) return Promise.reject(new Error("RPC unreachable"));
    return fetch(RPC[i], { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: method, params: params }) })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (j) { if (j.error) throw new Error(j.error.message || "rpc error"); return j.result; })
      .catch(function () { return rpc(method, params, i + 1); });
  }
  var CSS = ".rwl{border:1px solid #39ff14;border-radius:14px;background:#020a02;color:#cfc;padding:12px;margin:8px 0;font-size:12.5px;line-height:1.45}" +
    ".rwl h2{margin:0 0 6px;color:#39ff14;font-size:18px;letter-spacing:.06em}.rwl h3{margin:10px 0 4px;color:#9dff8a;font-size:13px}" +
    ".rwl table{width:100%;border-collapse:collapse;font-size:11.5px}.rwl td,.rwl th{border-bottom:1px solid #143314;padding:3px 4px;text-align:left;vertical-align:top;word-break:break-all}" +
    ".rwl .b{display:inline-block;border:1px solid #39ff14;border-radius:999px;padding:5px 14px;margin:3px 4px 3px 0;color:#39ff14;background:#000;cursor:pointer;text-decoration:none}" +
    ".rwl .ok{color:#39ff14}.rwl .bad{color:#ff7b7b}.rwl .dim{color:#8a8;font-size:11px}.rwl .card{border:1px solid #1f5f1f;border-radius:10px;padding:8px;margin:6px 0;background:#000}" +
    ".rwl input{background:#000;color:#39ff14;border:1px solid #39ff14;padding:4px;max-width:100%;box-sizing:border-box}";
  function css() { if (document.getElementById("rwl-css")) return; var s = document.createElement("style"); s.id = "rwl-css"; s.textContent = CSS; document.head.appendChild(s); }
  var S = { balances: null, snap: null, devices: null, td: null, live: null, lanes: {}, chain: null, at: null };

  function balances() {
    return getJson("/rwallet/data/balances.cache.json").then(function (c) { S.snap = c; return c; }, function () { S.snap = null; return { rows: [] }; }).then(function (c) {
      var rows = (c.rows || []).map(function (r) { return Object.assign({}, r); });
      var jobs = rows.map(function (r) {
        if (!r.pubkey) return Promise.resolve();
        if (r.kind === "sol" || r.kind === "pool") return rpc("getBalance", [r.pubkey]).then(function (v) { r.live = (v && v.value || 0) / 1e9; r.liveUnit = "SOL"; }, function () { r.liveErr = 1; });
        if (r.kind === "token_account") return rpc("getTokenAccountBalance", [r.pubkey]).then(function (v) { r.live = v && v.value ? Number(v.value.uiAmountString || v.value.uiAmount) : null; r.liveUnit = "Я"; }, function () { r.liveErr = 1; });
        if (r.kind === "mint") return rpc("getTokenSupply", [r.pubkey]).then(function (v) { r.live = v && v.value ? Number(v.value.uiAmountString || v.value.uiAmount) : null; r.liveUnit = "supply"; }, function () { r.liveErr = 1; });
        return Promise.resolve();
      });
      return Promise.all(jobs).then(function () { S.balances = rows; });
    });
  }
  function lane(name, url, check) {
    return fetch(url, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) {} S.lanes[name] = Object.assign({ url: url, ok: true, status: r.status }, check ? check(j, t) : {}); });
    }, function (e) { S.lanes[name] = { url: url, ok: false, err: String(e && e.message || e) }; });
  }
  function lanes() {
    return Promise.all([
      lane("RTOR feed", "/rtor/feed.json", function (j) { return { detail: j ? "version " + (j.version || "?") + " · " + ((j.entries || []).length) + " entries · signed flag " + String(!!j.signed) : "unreadable" }; }),
      lane("RTOR signed", "/rtor/signed/", function (j) { return { detail: j && j.items ? j.items.length + " signed items" : "index read" }; }),
      lane("RSYNC static mirror", "/api/rsync/entries", function (j) { return { detail: j ? "mode " + j.mode + " · live API " + (j.live ? j.live : "none (live: null)") + " · " + ((j.entries || []).length) + " entries" : "unreadable", live: j && j.live }; }),
      lane("RPIPE pins", "/rtor/rpipe-pins.json", function (j) { return { detail: j && j.pins ? "RENJIN weights pin " + String(j.pins.renjin_weights_sha256 || "").slice(0, 8) + " · keyId " + j.keyId : "read" }; }),
      getJson("/rtrackr/data/rghostchain.json").then(function (g) { var b = g.blocks || g.chain || []; S.chain = { height: g.height != null ? g.height : (b.length ? b.length - 1 : null), blocks: b.length }; }, function () { S.chain = null; }),
      getJson("/rwallet/data/trusted-devices.json").then(function (t) { S.td = t.devices || []; }, function () { S.td = []; }),
      getJson("/rtor/device-snapshots.json").then(function (d) { S.devices = d.devices || []; }, function () { S.devices = []; }),
      getJson("/rtrackr/data/rtor-live.json").then(function (d) { S.live = d.devices || {}; }, function () { S.live = {}; })
    ]);
  }
  function fmt(n) { return n == null ? "—" : Number(n).toLocaleString(undefined, { maximumFractionDigits: 9 }); }
  function draw(el) {
    var rows = S.balances || [];
    var anyLive = rows.some(function (r) { return r.live != null; });
    var h = '<div class="rwl" id="rwallet-live"><h2>ЯWALLET · UNIFIED · live view</h2>' +
      '<div class="dim">watch-only · read-only · this page holds no keys and signs nothing · updated ' + E(S.at ? new Date(S.at).toLocaleString() : "…") + '</div>' +
      '<div class="card"><b class="ok">ЯWALLET</b> · owner @chaserizal · ЯID-0001-3QQS<br><span class="dim">RDRAGON wallet format · green card</span></div>' +
      "<h3>Balances " + (anyLive ? '<span class="ok">· live from public Solana RPC</span>' : '<span class="bad">· live RPC not reachable from this browser; showing the published snapshot</span>') + "</h3>" +
      "<table><tr><th>account</th><th>live</th><th>snapshot</th></tr>" + rows.map(function (r) {
        return "<tr><td>" + E(r.name) + (r.pubkey ? '<br><span class="dim">' + E(r.pubkey) + "</span>" : "") + "</td><td>" + (r.live != null ? '<span class="ok">' + fmt(r.live) + " " + E(r.liveUnit || "") + "</span>" : (r.pubkey ? '<span class="bad">not read</span>' : '<span class="dim">' + E(r.note || "not seated") + "</span>")) +
          "</td><td>" + (r.balance != null ? fmt(r.balance) + " " + E(r.unit || "") : "—") + "</td></tr>";
      }).join("") + "</table>" +
      '<div class="dim">snapshot: /rwallet/data/balances.cache.json · fetched ' + E(S.snap && S.snap.fetched || "?") + "</div>" +
      '<h3>Send / Receive</h3><div class="card"><div><input id="rwl-to" placeholder="to address or ЯID" size="22"> <input id="rwl-amt" placeholder="amount" size="8"> <span class="b" data-rwl="send">Send (request)</span> <span class="b" data-rwl="receive">Receive</span></div>' +
      '<div id="rwl-sr" class="dim">Send only creates a request. It is confirmed on a trusted device (Face ID / ASSM) and signed there. This page never signs or sends.</div><div id="rwl-recv"></div></div>' +
      '<h3>ЯMINT · BOTLATCH · RTRACKR</h3><div><a class="b" href="/rwallet/">ЯMINT (RWALLET)</a> <a class="b" href="https://rizal.info/botlatch/exchange/" target="_blank" rel="noopener">BOTLATCH</a> <a class="b" href="/rtrackr/">RTRACKR</a> <a class="b" href="/rwallet/#rghostchain-view">GHOSTCHAIN view</a></div>' +
      '<div class="dim">ЯMINT and BOTLATCH actions stay request-only and gated; nothing is minted from this page.</div>' +
      "<h3>Devices</h3><table><tr><th>device</th><th>trusted</th><th>RTOR live status</th></tr>" + deviceRows() + "</table>" +
      "<h3>Transports (both directions)</h3><table><tr><th>lane</th><th>pull from live site</th><th>push to devices</th></tr>" + laneRows() + "</table>" +
      '<div class="dim">GHOSTCHAIN ' + (S.chain ? "height " + E(S.chain.height) + " · " + E(S.chain.blocks) + " blocks (read-only)" : "not read") + '</div>' +
      '<div style="margin-top:6px"><span class="b" data-rwl="refresh">refresh</span></div></div>';
    el.innerHTML = h;
  }
  function deviceRows() {
    var live = S.live || {}, td = S.td || [];
    var names = [["neo", /neo/i], ["iPhone 17e", /17e/i], ["Pixel 3a (Ubuntu Touch)", /pixel/i], ["Moto G 5G", /moto/i]];
    return names.map(function (n) {
      var t = td.filter(function (d) { return n[1].test(JSON.stringify([d.name, d.device, d.id, d.rsd_device_id, d.device_id])); });
      var lk = Object.keys(live).filter(function (k) { return n[1].test(k); })[0];
      return "<tr><td>" + E(n[0]) + "</td><td>" + (t.length ? E(t.map(function (d) { return d.status || "?"; }).join(", ")) : '<span class="dim">not listed</span>') + "</td><td>" + (lk ? E(live[lk]) : '<span class="dim">no status</span>') + "</td></tr>";
    }).join("");
  }
  function laneRows() {
    var L = S.lanes, order = ["RTOR feed", "RTOR signed", "RSYNC static mirror", "RPIPE pins"];
    var push = {
      "RTOR feed": "device → site only by the owner's RTOR publish (signed by Rizal); the site cannot write",
      "RTOR signed": "read-only index of owner-signed items",
      "RSYNC static mirror": (L["RSYNC static mirror"] && L["RSYNC static mirror"].live) ? "live ASSM-RSYNC API listed" : "no live RSYNC API (live: null); device sync runs device-to-device over RTOR / RSCALE",
      "RPIPE pins": "RPIPE hub is device-local (owner devices); not reachable from the public site"
    };
    return order.map(function (k) { var x = L[k] || {}; return "<tr><td>" + E(k) + '<br><span class="dim">' + E(x.url || "") + "</span></td><td>" + (x.ok ? '<span class="ok">✓ live</span> · ' + E(x.detail || "") : '<span class="bad">✗ ' + E(x.err || "not read") + "</span>") + "</td><td>" + E(push[k]) + "</td></tr>"; }).join("");
  }
  function mount(el) {
    css();
    el.innerHTML = '<div class="rwl">ЯWALLET · loading live view…</div>';
    return Promise.all([balances(), lanes()]).then(function () { S.at = Date.now(); draw(el); });
  }
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest && e.target.closest("[data-rwl]"); if (!t) return;
    var host = t.closest(".rwl").parentNode;
    if (t.dataset.rwl === "refresh") return mount(host);
    if (t.dataset.rwl === "send") {
      var to = (document.getElementById("rwl-to") || {}).value || "", amt = (document.getElementById("rwl-amt") || {}).value || "";
      var out = document.getElementById("rwl-sr");
      if (!to.trim() || !amt.trim()) { out.textContent = "Enter a recipient and an amount. Nothing was sent."; return; }
      var req = { schema: "rwallet.send-request.v1", to: to.trim(), amount: amt.trim(), created: new Date().toISOString(), status: "awaiting device confirmation", signed: false };
      try { var q = JSON.parse(localStorage.getItem("rwallet.send.requests.v1") || "[]"); q.push(req); localStorage.setItem("rwallet.send.requests.v1", JSON.stringify(q.slice(-50))); } catch (x) {}
      out.innerHTML = '<span class="ok">Send request saved on this browser only:</span> ' + E(req.amount) + " → " + E(req.to) + " · awaiting confirmation on a trusted device (Face ID / ASSM). Nothing was signed or sent.";
    }
    if (t.dataset.rwl === "receive") {
      var crown = (S.balances || []).filter(function (r) { return r.kind === "sol" && r.pubkey; })[0];
      document.getElementById("rwl-recv").innerHTML = crown ? 'Receive (watch-only) · CROWN public address: <b class="ok">' + E(crown.pubkey) + "</b>" : "Receive address not published";
    }
  });
  root.RWALLET_LIVE_PANEL = { v: 1, mount: mount, state: function () { return S; } };
  function auto() { var el = document.getElementById("rwallet-live-mount"); if (el) mount(el); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", auto); else auto();
})(window);
