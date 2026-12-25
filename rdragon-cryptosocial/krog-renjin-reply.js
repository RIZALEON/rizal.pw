/* krog-renjin-reply.js — KROG · RENJIN auto AI cryptobot reply (2026-12-25, owner request).
   When a post is made on rizal.pw, KROG (@krog, ЯID-BOT-0001, the ASSM bot at /assm/ and /krog/) replies in that post's thread.
   ONLY model engine: RENJIN live pin 826924af (RENJIN 0.2.6 web edition, /renjin/0.2.6/: run.html + RZL-ENGINE-0.2.6-RSHELL-web.rzl
   + rzl-tx-0.1.0-live-826924af.rzl). It is loaded once in a hidden same-origin iframe and runs fully in this browser, online or offline
   (the site service worker caches those files after the first load, and they are in sw-precache.json).
   RENJIN is a retrieval bot: it quotes its corpus when the match is strong, otherwise it answers "Unknown".
   Order: 1) a device RENJIN answer for this post, if one was published to the public RTOR / RSYNC lanes (read-only pull);
          2) RENJIN 826924af in this browser, when it finds a grounded answer;
          3) labelled local fallback built from the post text and attachment names (used only when RENJIN has no grounded answer or cannot load).
   No third-party AI API, no keys. Replies are unsigned bot comments (author_kind "bot"). Bots never sign. */
(function (root) {
  "use strict";
  if (root.KROG_RENJIN) return;
  var PIN = "826924af";
  var RUN = "/renjin/0.2.6/run.html";
  var DEVICE_LANES = ["/api/rsync/entries", "/rtor/feed.json"];
  var frame = null, ready = null, done = {}, engineState = "not loaded", deviceAnswers = null;

  function events() { try { return root.RDRAGON_CSP && RDRAGON_CSP.events ? RDRAGON_CSP.events() : []; } catch (e) { return []; } }
  function replied(postId) {
    return events().some(function (e) { return e && e.t === "comment" && (e.bot === "krog-renjin" || e.id === "krog-" + postId) && (e.parent === postId || e.post === postId); });
  }
  function loadRenjin() {
    if (ready) return ready;
    ready = new Promise(function (ok) {
      frame = document.createElement("iframe");
      frame.id = "krog-renjin-frame";
      frame.title = "RENJIN " + PIN + " (KROG reply engine)";
      frame.setAttribute("aria-hidden", "true");
      frame.style.cssText = "position:absolute;width:1px;height:1px;left:-9999px;top:0;border:0;opacity:0";
      var t = setTimeout(function () { engineState = "timeout"; ok(null); }, 30000);
      frame.onload = function () {
        (function wait(n) {
          var w = null;
          try { w = frame.contentWindow; } catch (e) {}
          var eng = w && w.RZL_ROS && w.RZL_ROS.parts && w.RZL_ROS.parts.engine;
          if (eng && eng.ask) { clearTimeout(t); engineState = "ready"; return ok(eng); }
          if (n > 250) { clearTimeout(t); engineState = "did not boot"; return ok(null); }
          setTimeout(function () { wait(n + 1); }, 100);
        })(0);
      };
      frame.onerror = function () { clearTimeout(t); engineState = "load error"; ok(null); };
      frame.src = RUN;
      document.body.appendChild(frame);
    });
    return ready;
  }
  function clip(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; }

  /* Device RENJIN lane (pull): look for published entries that carry a RENJIN/KROG answer for this post id.
     The public lanes are static and read-only; today they carry no per-post answers, so this normally finds nothing. */
  function loadDeviceAnswers() {
    if (deviceAnswers) return deviceAnswers;
    deviceAnswers = Promise.all(DEVICE_LANES.map(function (u) {
      return fetch(u, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    })).then(function (js) {
      var out = [];
      js.forEach(function (j) {
        var arr = j && (j.entries || j.items) || [];
        arr.forEach(function (e) {
          var k = String(e && (e.kind || e.t) || "");
          if (/^(renjin|krog)[._-](reply|answer)$/i.test(k) && (e.post_id || e.post || e.parent) && e.text) out.push(e);
        });
      });
      return out;
    });
    return deviceAnswers;
  }
  function deviceAsk(d) {
    return loadDeviceAnswers().then(function (list) {
      var hit = list.filter(function (e) { return (e.post_id || e.post || e.parent) === d.id; })[0];
      return hit ? { text: clip(hit.text, 600), tier: "device" } : null;
    }, function () { return null; });
  }
  function renjinAsk(d) {
    var q = String(d.text || "").trim() || (d.media || []).map(function (m) { return m.name; }).join(" ");
    if (!q) return Promise.resolve(null);
    return loadRenjin().then(function (eng) {
      if (!eng) return null;
      return Promise.resolve(eng.ask(q, { remember: false })).then(function (r) {
        root.KROG_RENJIN.lastAsk = r ? { known: r.known, answer: clip(r.answer, 200) } : null;
        if (r && r.known && r.answer && !/^Unknown\b/.test(r.answer)) return { text: clip(r.answer, 600), tier: "renjin", cite: (r.citations || []).join(", ") };
        return null;
      }, function () { return null; });
    });
  }
  function localReply(d) {
    var words = clip(d.text, 90), media = (d.media || []).map(function (m) { return (m.type === "video" ? "video " : "image ") + (m.name || ""); });
    var s = "KROG here. ";
    if (words) s += "Read your post: “" + words + "”. ";
    if (media.length) s += "Saw the attached " + media.join(", ") + ". ";
    s += engineState === "ready" ? "RENJIN " + PIN + " found no grounded answer for this in its corpus, so this is a local fallback reply."
      : "RENJIN " + PIN + " could not load in this browser (" + engineState + "), so this is a local fallback reply.";
    return s;
  }
  function label(a) {
    if (a && a.tier === "device") return "KROG · device RENJIN answer via RTOR/RSYNC · bot · unsigned";
    if (a && a.tier === "renjin") return "KROG · RENJIN " + PIN + " in-browser · bot · unsigned" + (a.cite ? " · " + a.cite : "");
    return "KROG · local fallback · RENJIN " + PIN + " · bot · unsigned";
  }
  function reply(d) {
    if (!d || !d.id || done[d.id] || replied(d.id)) return Promise.resolve(null);
    done[d.id] = 1;
    return deviceAsk(d).then(function (a) { return a || renjinAsk(d); }).then(function (a) {
      if (replied(d.id)) return null;
      var text = (a ? a.text : localReply(d)) + "\n— " + label(a);
      var C = root.RDRAGON_CSP;
      if (!C || !C.addComment) return null;
      var ev = C.addComment({ id: "krog-" + d.id, parent: d.id, post: d.id, by: "KROG", text: text, bot: "krog-renjin" });
      try { root.dispatchEvent(new CustomEvent("krog:replied", { detail: { post: d.id, tier: a ? a.tier : "local-fallback" } })); } catch (e) {}
      return ev;
    });
  }
  /* catch up: posts from the last 7 days without a KROG reply get one, never twice */
  function scan() {
    var cut = Date.now() - 7 * 86400e3;
    events().forEach(function (e) {
      if (e && e.t === "post" && !e.relay && Date.parse(e.ts || "") >= cut && !replied(e.id)) reply({ id: e.id, text: e.text, media: e.media || [] });
    });
  }
  /* Site -> devices (push): posts + KROG replies as an unsigned parcel a device can pick up over RTOR / RSYNC.
     The public site is read-only, so the parcel is exported on request; nothing is uploaded from here. */
  function exportParcel() {
    var evs = events().filter(function (e) { return e && (e.t === "post" || (e.t === "comment" && e.bot === "krog-renjin")); });
    return { schema: "rizalpw.krog-renjin.parcel.v1", created: new Date().toISOString(), site: location.host, renjin_pin: PIN, signed: false,
      note: "Unsigned. For device pickup over RTOR / RSYNC; the owner signs on his device if it is to be published.",
      items: evs.map(function (e) { return { id: e.id, t: e.t, parent: e.parent || null, by: e.by, ts: e.ts, text: e.text, media: (e.media || []).map(function (m) { return { type: m.type, name: m.name }; }) }; }) };
  }
  root.addEventListener("rizalpw:posted", function (ev) { reply(ev.detail || {}); });
  root.KROG_RENJIN = { v: 2, pin: PIN, engine: "RENJIN", reply: reply, scan: scan, load: loadRenjin, exportParcel: exportParcel,
    state: function () { return engineState; } };
  setTimeout(scan, 2500);
  setTimeout(function () { loadRenjin(); }, 4000);
})(window);
