/* krog-post-adapter.js — wrap KROG / ASSM / panel posts and comments as rzl.post.v1 and stamp them.
   Geo is always null on public stamps. Bots never sign. No new buttons. */
(function (root) {
  function seatOf() {
    try {
      var h = (root.location && root.location.hostname || "").replace(/^www\./, "").toLowerCase();
      if (/(^|\.)rizal\.info$/.test(h)) return "rizal.info";
      if (/(^|\.)rizal\.pw$/.test(h)) return "rizal.pw";
    } catch (e) {}
    return "local";
  }
  function writerOf(ev, seat) {
    var by = String((ev && ev.by) || "guest").replace(/^@/, "").toLowerCase() || "guest";
    if (by === "rdragon" || by === "dragonskull") return "@rdragon@" + seat;
    if (by === "krog") return "@krog@" + seat;
    if (by === "thundr" || by === "rthundr") return "@thundr@" + seat;
    if (by === "assm") return "@assm@" + seat;
    return "@" + by + "@" + seat;
  }
  function toPost(ev, seat) {
    ev = ev || {};
    seat = seat || ev.seat || seatOf();
    return {
      schema: "rzl.post.v1",
      id: ev.id,
      t: ev.t || ev.kind || "comment",
      kind: ev.kind || ev.t || null,
      author_kind: ev.author_kind || null,
      by: ev.by || "guest",
      seat: seat,
      ts: ev.ts || ev.created || new Date().toISOString(),
      text: ev.text || ev.draft || ev.q || "",
      thread: ev.thread || ev.post || ev.post_id || ev.parent || ev.par || ev.id,
      parent: ev.parent || ev.par || ev.post || ev.post_id || ev.in_reply_to || null,
      post: ev.post || ev.post_id || ev.parent || ev.id,
      signed: false,
      signature: null,
      source: ev.source || "krog-post-adapter"
    };
  }
  function loadChain(writer) {
    if (typeof localStorage === "undefined") return [];
    try { return JSON.parse(localStorage.getItem("rstamp.chain." + writer) || "[]"); } catch (e) { return []; }
  }
  function saveChain(writer, chain) {
    if (typeof localStorage === "undefined") return;
    try { localStorage.setItem("rstamp.chain." + writer, JSON.stringify(chain)); } catch (e) {}
  }
  function adaptAndStamp(ev, opts) {
    opts = opts || {};
    var V = root.RSTAMP_VERIFY;
    if (!ev) return ev;
    if (ev.rstamp) return ev;
    var seat = opts.seat || ev.seat || seatOf();
    var canon = toPost(ev, seat);
    ev.schema = ev.schema || canon.schema;
    if (ev.t == null) ev.t = canon.t;
    if (ev.kind == null) ev.kind = canon.kind;
    if (ev.author_kind == null) ev.author_kind = canon.author_kind;
    ev.by = ev.by || canon.by;
    ev.seat = seat;
    ev.ts = ev.ts || canon.ts;
    if (ev.text == null) ev.text = canon.text;
    if (ev.thread == null) ev.thread = canon.thread;
    if (ev.parent == null) ev.parent = canon.parent;
    if (ev.post == null) ev.post = canon.post;
    ev.signed = false;
    ev.signature = null;
    ev.geo = null;
    ev.source = ev.source || canon.source;
    var writer = opts.writer || writerOf(ev, seat);
    if (opts.parent_stamp) ev.parent_stamp = opts.parent_stamp;
    else if (opts.parent && opts.parent.rstamp) ev.parent_stamp = opts.parent.rstamp.hash;
    if (V && V.stampNew && root.RSTAMP) {
      var chain = opts.chain || loadChain(writer);
      var r = V.stampNew(ev, writer, "rp1", chain);
      ev = r.item;
      if (!opts.chain) saveChain(writer, r.chain);
      if (opts.chainOut) opts.chainOut.chain = r.chain;
    }
    return ev;
  }
  root.KROG_POST = { toPost: toPost, adaptAndStamp: adaptAndStamp, writerOf: writerOf, seatOf: seatOf };
  if (typeof module === "object" && module.exports) module.exports = root.KROG_POST;
})(typeof self !== "undefined" ? self : (typeof globalThis !== "undefined" ? globalThis : this));
