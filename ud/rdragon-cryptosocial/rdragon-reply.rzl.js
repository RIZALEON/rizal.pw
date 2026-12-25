/* rdragon-reply.rzl.js · standalone shared RDRAGON reply chain · rdragon-reply 1.4-t229u-offline-pack-20261130
 * Tiers (first strong hit wins): local-cmd → quick → answers.json pack → ENJIN (Neo granite :8777, then heart :4879) → IBM Granite engine → open-pack / loose pack / local.
 * Offline (no Neo, navigator offline, or models down): pack / open-pack / loose pack still answers from the local answers file. A placeholder-only "queued until Neo syncs" result is a fail.
 * Site (rizal.pw / rizal.info) never probes Neo/ENJIN or 17e — skips straight to pack/granite-engine/local.
 * Questions (what/who/how/tell/is… or ending in "?") ALWAYS skip tier 0 and go to RDRAGON.
 * Model/ENJIN output is TEXT ONLY: r.command is a suggestion; callers may place it in the input as "↳ suggested — press Enter to run" (RDRAGON.SUGGEST_HINT) and must never run it on their own.
 * Shared module for later fusion into a single RFORGE app: no DOM, no app globals besides window.RDRAGON*. Load guard: if window.RDRAGON.reply already exists, this file does nothing. */
(function(root){ if (root.RDRAGON && root.RDRAGON.reply) return;
(function (root) {
  var ENJIN = root.RDRAGON_ENJIN_URL || 'http://127.0.0.1:8777/v1/chat/completions';
  var ENJIN_FALLBACK = root.RDRAGON_ENJIN_FALLBACK_URL || 'http://127.0.0.1:4879/v1/chat/completions';
  var RDOFF = 'RDRAGON is offline — your question is queued and will be answered when the Neo syncs.';
  var ENJIN_MS = (root.RDRAGON_ENJIN_MS > 0 ? +root.RDRAGON_ENJIN_MS : 8000);
  var ENJIN_CONNECT_MS = (root.RDRAGON_ENJIN_CONNECT_MS > 0 ? +root.RDRAGON_ENJIN_CONNECT_MS : 2000);
  var ENG = null, AP = null, last = { tier: 'local' };
  function host() { try { return location.hostname || ''; } catch (e) { return ''; } }
  function onSite() { var h = host(); return /(^|\.)rizal\.(pw|info)$/i.test(h) || (!!h && !/^(localhost|127\.0\.0\.1)$/.test(h) && !/[?&]local=1(&|$)/.test((root.location && root.location.search) || '') && typeof document !== 'undefined' && /^https?:$/.test((root.location && root.location.protocol) || '')); }
  function online() { return !(typeof navigator !== 'undefined' && navigator.onLine === false); }
  function cmdOf(t) { var m = String(t || '').match(/`([^`]+)`/); return m ? m[1] : null; }
  function timeout(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(Error('timeout')); }, ms); })]); }
  function normQ(q) { return String(q || '').toLowerCase().replace(/[^\w\sа-яёя]/gi, ' ').replace(/\s+/g, ' ').trim(); }
  function uniq(a) { return a.filter(function (u, i) { return u && a.indexOf(u) === i; }); }
  function answersUrls() {
    var cfg = root.RDRAGON_CONFIG || {}, list = [], u = cfg.answersUrl;
    if (u) list.push(u);
    list.push('/rdragon-cryptosocial/engine/answers.json');
    list.push('/ghost-machine/site/rdragon-cryptosocial/engine/answers.json');
    list.push('../web/ghost-machine/site/rdragon-cryptosocial/engine/answers.json');
    list.push('engine/answers.json');
    try {
      var s = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
      if (s) {
        list.push(s.replace(/[^/]*$/, '') + 'engine/answers.json');
        list.push(s.replace(/\/rdragon-reply\.rzl\.js(\?.*)?$/i, '/engine/answers.json'));
      }
    } catch (e) {}
    return uniq(list).map(function (x) { return x + (x.indexOf('?') >= 0 ? '&' : '?') + 'v=4'; });
  }
  function loadAnswers() {
    if (root.RDRAGON_ANSWERS && ((root.RDRAGON_ANSWERS.answers || []).length)) return Promise.resolve(root.RDRAGON_ANSWERS);
    if (AP) return AP;
    if (typeof fetch !== 'function') return Promise.resolve({ answers: [] });
    var urls = answersUrls(), i = 0;
    function next() {
      if (i >= urls.length) return Promise.resolve({ answers: [] });
      var u = urls[i++];
      return fetch(u, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(function (j) {
        if (!j || !((j.answers || []).length)) throw Error('empty');
        root.RDRAGON_ANSWERS = j; return j;
      }, function () { return next(); });
    }
    AP = next().then(function (j) { return j; }, function () { AP = null; return { answers: [] }; });
    return AP;
  }
  function tokens(s) {
    return normQ(s).split(' ').filter(function (w) { return w.length >= 3 && !/^(the|and|for|you|what|who|how|when|where|why|tell|about|does|did|can|could|would|will|are|was|were|its|this|that|from|with|your|our)$/.test(w); });
  }
  function matchAnswer(q, pack, loose) {
    var nq = normQ(q); if (!nq) return null;
    var list = (pack && pack.answers) || [], best = null, bestScore = 0;
    for (var i = 0; i < list.length; i++) {
      var row = list[i], keys = row.nq || row.q || [];
      for (var j = 0; j < keys.length; j++) {
        var nk = normQ(keys[j]);
        if (nk === nq) return row;
        // Strong retrieval hit: the pack key is contained in a marked test post (e.g. "t229u test: What is KROG?").
        if (nk.length >= 8 && nq.indexOf(nk) >= 0) return row;
        if (nq.length >= 8 && nk.indexOf(nq) >= 0) return row;
        if (loose && nk) {
          var score = 0;
          if (nq.length >= 8 && (nk.indexOf(nq) >= 0 || nq.indexOf(nk) >= 0)) score = Math.min(nk.length, nq.length) / Math.max(nk.length, nq.length);
          var tq = tokens(nq), tk = tokens(nk), hit = 0, seen = {};
          for (var a = 0; a < tq.length; a++) for (var b = 0; b < tk.length; b++) if (tq[a] === tk[b] && !seen[tq[a]]) { seen[tq[a]] = 1; hit++; }
          if (tq.length && tk.length) score = Math.max(score, hit / Math.max(tq.length, tk.length));
          if (score > bestScore && ((hit >= 2 && score >= 0.6) || score >= 0.85)) { bestScore = score; best = row; }
        }
      }
    }
    return best;
  }
  function pack(post) {
    return loadAnswers().then(function (p) {
      var q2 = root.RDRAGON_QUICK ? root.RDRAGON_QUICK.stripAsk(post.q) : post.q;
      var hit = matchAnswer(post.q, p, false) || matchAnswer(q2, p, false);
      if (!hit) hit = matchAnswer(post.q, p, true) || matchAnswer(q2, p, true);
      if (!hit || !hit.a) throw Error('none');
      return { text: String(hit.a).slice(0, 600), tier: 'pack', model: 'answers', src: hit.src || 'answers' };
    });
  }
  function enjinOne(url, post) {
    var msgs = [{ role: 'system', content: post.system || 'You are RDRAGON. Answer in one or two short sentences.' }].concat(post.thread || [], [{ role: 'user', content: String(post.q).slice(0, 800) }]);
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var connectTimer = null;
    if (ctrl) connectTimer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ENJIN_CONNECT_MS);
    var fetchOpts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: msgs, max_tokens: 140, temperature: 0.3, chat_template_kwargs: { enable_thinking: false } }) };
    if (ctrl) fetchOpts.signal = ctrl.signal;
    var p = fetch(url, fetchOpts).then(function (r) {
      if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
      if (!r.ok) throw Error('http');
      return r.json();
    }).then(function (j) {
      var t = String((((j.choices || [])[0] || {}).message || {}).content || '').trim();
      if (!t) throw Error('empty');
      return { text: t.slice(0, 600), tier: 'enjin', model: 'enjin', url: url };
    });
    return timeout(p, ENJIN_MS).then(function (r) { return r; }, function (e) {
      if (ctrl) try { ctrl.abort(); } catch (x) {}
      if (connectTimer) clearTimeout(connectTimer);
      throw e || Error('timeout');
    });
  }
  function enjin(post) {
    if (post.preview || post.skipEnjin || onSite() || typeof fetch !== 'function') return Promise.reject(Error('skip'));
    var first = ENJIN, second = ENJIN_FALLBACK;
    return enjinOne(first, post).catch(function () { return (second && second !== first) ? enjinOne(second, post) : Promise.reject(Error('skip')); });
  }
  function engineUrls() {
    var cfg = root.RDRAGON_CONFIG || {}, list = [];
    if (cfg.engineUrl) list.push(cfg.engineUrl);
    list.push('/rdragon-cryptosocial/engine/rdragon-engine.js');
    list.push('/ghost-machine/site/rdragon-cryptosocial/engine/rdragon-engine.js');
    list.push('engine/rdragon-engine.js');
    return uniq(list).map(function (x) { return x + (x.indexOf('?') >= 0 ? '&' : '?') + 'v=7'; });
  }
  function engine() {
    if (root.RDRAGON_ENGINE) return Promise.resolve(root.RDRAGON_ENGINE);
    if (typeof document === 'undefined') return Promise.reject(Error('no engine'));
    if (!ENG) ENG = new Promise(function (ok, no) {
      var urls = engineUrls(), i = 0, sc;
      function fail() { i++; if (i >= urls.length) { ENG = null; no(Error('engine load failed')); } else tryOne(); }
      function tryOne() {
        sc = document.createElement('script'); sc.src = urls[i];
        sc.onload = function () { root.RDRAGON_ENGINE ? ok(root.RDRAGON_ENGINE) : fail(); };
        sc.onerror = fail; document.head.appendChild(sc);
      }
      tryOne();
    });
    return ENG;
  }
  var OPEN_MS = (root.RDRAGON_OPEN_MS > 0 ? +root.RDRAGON_OPEN_MS : 2500);
  function ibm(post) { if (post.preview && !root.RDRAGON_ENGINE) return Promise.reject(Error('skip'));
    var dl = (root.RDRAGON_OPEN && !post.waitModel) ? OPEN_MS : 0;
    var run = timeout(engine(), 20000).then(function (E) { var q = (post.system ? post.system + '\n\n' : '') + String(post.q).slice(0, 800); return timeout(E.answer({ q: q, thread: post.thread || [], lessons: [], onProgress: post.onProgress }), 90000); })
      .then(function (r) { var t = String(r && r.text || '').trim(); if (!t) throw Error('empty'); return { text: t.slice(0, 600), tier: 'ibm', model: r.model || 'granite' }; }); if (post.onUpgrade) run.then(post.onUpgrade, function () {}); return dl ? timeout(run, dl) : run; }
  function local(post) {
    var s = post.suggest && post.suggest.length ? 'did you mean ' + post.suggest.map(function (c) { return '`' + c + '`'; }).join(' · ') + '? ' : '';
    var O = root.RDRAGON_OPEN, c = O && O.compose && O.compose(post.q);
    if (c && c.text) return Promise.resolve({ text: s + c.text, tier: 'open', model: 'open-pack', kind: c.kind });
    return loadAnswers().then(function (p) {
      var hit = matchAnswer(post.q, p, true);
      if (hit && hit.a) return { text: s + String(hit.a).slice(0, 600), tier: 'pack', model: 'answers-loose', src: hit.src || 'answers' };
      var q = String(post.q || '').trim().slice(0, 180);
      return { text: s + 'Local pack answer (offline, this device): I have your question' + (q ? ' (“' + q + '”)' : '') + ' and can reply here without waiting for a Neo sync. There is no retrieved pack entry for it yet, so I cannot invent a fact. Ask again after the pack is updated, or when the local model is available.', tier: 'local', model: 'local-pack' };
    });
  }
  function isQ(q) { q = String(q || "").trim(); return /\?\s*$/.test(q) || /^(what|who|whom|whose|why|how|when|where|which|tell|is|are|am|was|were|do|does|did|can|could|should|would|will|explain|describe)\b/i.test(q); }
  function lcmd(post) { if (isQ(post.q)) return Promise.reject(Error("question")); var f = post.localCmd || root.RDRAGON_LOCAL_CMD; if (typeof f !== "function") return Promise.reject(Error("skip")); return Promise.resolve().then(function () { return f(String(post.q || "")); }).then(function (t) { if (!t) throw Error("none"); return { text: String(t).slice(0, 600), tier: "cmd", model: "local-cmd" }; }); }
  function quick(post) { var Q = root.RDRAGON_QUICK, r = Q && Q.quick(post.q); return r && r.text ? Promise.resolve({ text: r.text, tier: 'quick', model: r.model }) : Promise.reject(Error('none')); }
  function reply(post) { post = typeof post === "string" ? { q: post } : (post || {});
    return lcmd(post).catch(function () { return quick(post); }).catch(function () { return pack(post); }).catch(function () { return enjin(post); }).catch(function () { return ibm(post); }).catch(function () { return local(post); })
      .then(function (r) { last = r; r.by = 'RDRAGON'; r.tag = 'RDRAGON · ' + r.tier; r.command = cmdOf(r.text); if (r.text && r.text.indexOf(RDOFF) >= 0 && r.tier === 'local') r.placeholder = true; return r; }); }
  root.RDRAGON = Object.assign(root.RDRAGON || {}, {
    reply: reply, local: local, last: function () { return last; }, onSite: onSite, isQuestion: isQ,
    SUGGEST_HINT: '↳ suggested — press Enter to run', autoRun: false,
    VERSION: 'rdragon-reply 1.4-t229u-offline-pack-20261130', OPEN_MS: OPEN_MS,
    TIERS: ['cmd', 'quick', 'pack', 'enjin', 'ibm', 'open', 'local'],
    ENJIN_MS: ENJIN_MS, ENJIN_CONNECT_MS: ENJIN_CONNECT_MS,
    normQ: normQ, matchAnswer: matchAnswer, loadAnswers: loadAnswers, RDOFF: RDOFF
  });
})(typeof self !== 'undefined' ? self : globalThis);
})(typeof self !== 'undefined' ? self : globalThis);
