/* rtor-stream.js v1 2026-12-12 — RTOR/GHOSTCHAIN stream tracker for rizal.pw + rizal.info.
   Byte-identical both sites. Live-polls same-host (failover to the other host):
     /rtor/feed.json · /rtrackr/data/rghostchain.json · /rtor/rmail/index.json
     /rtrackr/data/rtor-live.json
   KB downloaded = actual fetched bytes measured this session. KB uploaded =
   session seed bytes from window.RTOR transfers when present; static hosts
   report no upload telemetry, so otherwise it honestly reads not reported.
   Sign queue + device ack are labeled static fields (see as-of stamps);
   nothing here signs, seals, mints, or upgrades unsigned entries. */
(function () {
  "use strict";
  if (window.RTOR_STREAM) return;
  var HOSTS = ["https://rizal.pw", "https://rizal.info"];
  var PATHS = {
    feed: "/rtor/feed.json",
    chain: "/rtrackr/data/rghostchain.json",
    rmail: "/rtor/rmail/index.json",
    live: "/rtrackr/data/rtor-live.json"
  };
  var SIGN_QUEUE = { pending: 44, request: "e500f17c", as_of: "2026-12-12 20:15 MST" };
  var DEVICES = [
    { name: "Neo", ack: "sync live (relayed 2026-12-12 19:30 MST)" },
    { name: "Pixel", ack: "sync live (relayed 2026-12-12 19:30 MST)" },
    { name: "17e", ack: "sync live, client-only (relayed 2026-12-12 19:30 MST)" },
    { name: "Moto", ack: "not in loop — listener not started (relayed 2026-12-12 19:30 MST)" }
  ];
  var S = { downBytes: 0, polls: 0, last: null, feed: null, chain: null, rmail: null, live: null, errors: [] };
  window.RTOR_STREAM = S;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function kb(n) { return (n / 1024).toFixed(1) + " KB"; }
  function upBytes() {
    try {
      var t = window.RTOR && window.RTOR._state && window.RTOR._state.transfers;
      if (!t) return null;
      var sum = 0, any = false;
      Object.keys(t).forEach(function (k) {
        var x = t[k];
        var up = x && (x.up != null ? x.up : x.upBytes);
        if (typeof up === "number") { sum += up; any = true; }
      });
      return any ? sum : 0;
    } catch (e) { return null; }
  }
  function fetchMeasured(path) {
    var order = HOSTS.slice();
    if (location.hostname === "rizal.info") order.reverse();
    function attempt(i) {
      if (i >= order.length) return Promise.reject(new Error(path + " unreachable on both hosts"));
      return fetch(order[i] + path, { credentials: "omit", cache: "no-cache" })
        .then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.arrayBuffer();
        })
        .then(function (buf) {
          S.downBytes += buf.byteLength; /* measured, never invented */
          return { host: order[i], bytes: buf.byteLength, text: new TextDecoder().decode(buf) };
        })
        .catch(function () { return attempt(i + 1); });
    }
    return attempt(0);
  }
  function parseChain(text) {
    var out = { height: null, tip: null };
    try {
      var j = JSON.parse(text);
      var blocks = j.blocks || j.chain || (Array.isArray(j) ? j : null);
      if (typeof j.height === "number") out.height = j.height;
      else if (blocks && blocks.length) out.height = blocks.length - 1;
      out.tip = j.tip || j.head || j.tip_hash || null;
      if (!out.tip && blocks && blocks.length) {
        var last = blocks[blocks.length - 1];
        out.tip = last.hash || last.id || last.block_hash || null;
      }
    } catch (e) { /* fall through to regex */ }
    if (out.height == null) {
      var m = text.match(/"height"\s*:\s*(\d+)/);
      if (m) out.height = parseInt(m[1], 10);
    }
    if (!out.tip) {
      var t = text.match(/"(?:tip|head)"\s*:\s*"([0-9a-f]{16,})"/i);
      if (t) out.tip = t[1];
    }
    return out;
  }
  function mount() {
    var el = document.getElementById("rtor-stream-panel");
    if (el) return el;
    el = document.createElement("section");
    el.id = "rtor-stream-panel";
    el.style.cssText = "border:1px solid #7c3aed;border-radius:12px;padding:14px;margin:14px auto;max-width:960px;background:rgba(10,6,24,.92);color:#e9e4ff;font-family:ui-monospace,Menlo,monospace";
    (document.body || document.documentElement).appendChild(el);
    return el;
  }
  function render() {
    var el = mount();
    var f = S.feed, c = S.chain, r = S.rmail, l = S.live;
    var signed = f ? f.entries.filter(function (e) { return e && e.signed === true; }).length : null;
    var up = upBytes();
    var height = c && c.height != null ? c.height : (l && l.ghostchain ? l.ghostchain.height : null);
    var tip = (c && c.tip) || (l && l.ghostchain ? l.ghostchain.tip : null);
    el.innerHTML =
      "<h2 style=\"margin:0 0 8px\">⚡ RTOR / GHOSTCHAIN STREAM</h2>" +
      "<div>GHOSTCHAIN height: <b>" + esc(height == null ? "…" : height) + "</b> · tip: <code>" +
        esc(tip ? String(tip).slice(0, 16) + "…" : "…") + "</code>" +
        (c ? " (live chain file)" : " (rtor-live)") + "</div>" +
      "<div>Feed: <b>" + esc(f ? f.version : "…") + "</b> · signed <b>" +
        esc(signed == null ? "…" : signed + "/" + f.entries.length) + "</b>" +
        (f ? " · feed signed:" + esc(f.signed) : "") + "</div>" +
      "<div>RMAIL index: " + esc(r ? r.entries.length + " entr" + (r.entries.length === 1 ? "y" : "ies") +
        ", " + r.entries.filter(function (e) { return e && e.signed !== true; }).length + " unsigned (held, never upgraded)" : "…") + "</div>" +
      "<div>Sign queue: <b>" + SIGN_QUEUE.pending + " pending</b> · native request <code>" + SIGN_QUEUE.request +
        "</code> · awaiting Rizal sign — not signed here <span style=\"opacity:.75\">(static label as of " +
        SIGN_QUEUE.as_of + "; stale until re-read)</span></div>" +
      "<div>KB downloaded this session (measured fetched bytes): <b>" + kb(S.downBytes) + "</b> · " +
        "KB uploaded: <b>" + (up == null ? "no live upload telemetry — 0 KB this session / not reported"
          : kb(up) + " session seed bytes via rtor-client") + "</b></div>" +
      "<div>Devices: " + DEVICES.map(function (d) {
          return "<b>" + esc(d.name) + "</b> " + esc(d.ack);
        }).join(" · ") + "</div>" +
      (l && l.rtor && l.rtor.ghostchain
        ? "<div style=\"opacity:.85\">Neo local chain h" + esc(l.rtor.ghostchain.chain_height) +
          " — distinct unpublished chain, genesis differs from public chain; never merged/published here.</div>"
        : "") +
      "<div style=\"opacity:.75\">polls: " + S.polls + " · last: " + esc(S.last || "…") +
        (S.errors.length ? " · errors: " + esc(S.errors.join("; ")) : "") + "</div>" +
      "<form id=\"rtor-stream-form\" style=\"margin-top:10px;display:flex;gap:8px\">" +
        "<input id=\"rtor-stream-input\" placeholder=\"rtor help  (one command per message)\" " +
        "style=\"flex:1;background:#120a2a;color:#fff;border:1px solid #7c3aed;border-radius:8px;padding:8px\">" +
        "<button type=\"submit\" style=\"background:#7c3aed;color:#fff;border:0;border-radius:8px;padding:8px 14px\">RTOR.command</button></form>" +
      "<pre id=\"rtor-stream-out\" style=\"white-space:pre-wrap;max-height:260px;overflow:auto;background:#070313;padding:10px;border-radius:8px\"></pre>";
    var form = document.getElementById("rtor-stream-form");
    if (form) form.onsubmit = function (ev) {
      ev.preventDefault();
      var input = document.getElementById("rtor-stream-input");
      var out = document.getElementById("rtor-stream-out");
      var cmd = input.value.trim();
      if (!cmd) return;
      input.value = "";
      if (!window.RTOR || !window.RTOR.command) { out.textContent += "> " + cmd + "\nrtor-client.js not loaded\n"; return; }
      Promise.resolve(window.RTOR.command(cmd)).then(function (res) {
        out.textContent += "> " + cmd + "\n" + (typeof res === "string" ? res : JSON.stringify(res, null, 1)) + "\n";
        render.keepOut = out.textContent;
      }).catch(function (e) { out.textContent += "> " + cmd + "\nerror: " + e + "\n"; });
    };
    if (render.keepOut) {
      var out2 = document.getElementById("rtor-stream-out");
      if (out2) out2.textContent = render.keepOut;
    }
  }
  function poll(chainToo) {
    S.polls += 1; S.errors = [];
    var jobs = [
      fetchMeasured(PATHS.feed).then(function (x) {
        var j = JSON.parse(x.text);
        S.feed = { version: j.version, signed: j.signed, entries: j.entries || [] };
      }).catch(function (e) { S.errors.push("feed: " + e.message); }),
      fetchMeasured(PATHS.rmail).then(function (x) {
        var j = JSON.parse(x.text);
        S.rmail = { entries: j.entries || j.items || [] };
      }).catch(function (e) { S.errors.push("rmail: " + e.message); }),
      fetchMeasured(PATHS.live).then(function (x) { S.live = JSON.parse(x.text); })
        .catch(function (e) { S.errors.push("rtor-live: " + e.message); })
    ];
    if (chainToo) {
      /* chain file is multi-MB: once per session, bytes counted in KB down */
      jobs.push(fetchMeasured(PATHS.chain).then(function (x) { S.chain = parseChain(x.text); })
        .catch(function (e) { S.errors.push("ghostchain: " + e.message); }));
    }
    return Promise.all(jobs).then(function () {
      S.last = new Date().toISOString();
      render();
    });
  }
  function start() {
    render();
    poll(true);
    setInterval(function () { poll(false); }, 60000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
