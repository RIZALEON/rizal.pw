/* rstamp-display.js — read-only RSTAMP status text next to existing badges. No new buttons. */
(function () {
  var V = window.RSTAMP_VERIFY;
  if (!V) return;
  var sidecars = { byId: {}, loaded: false };
  var chains = {};
  function seat() {
    try {
      var h = (location.hostname || '').toLowerCase();
      if (/(^|\.)rizal\.info$/.test(h)) return 'rizal.info';
      if (/(^|\.)rizal\.pw$/.test(h)) return 'rizal.pw';
    } catch (e) {}
    return 'site';
  }
  function fetchJSON(u) {
    return fetch(u, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function lookup(id) {
    if (!id) return { status: 'unstamped' };
    if (sidecars.byId[id]) return V.verifyItem(sidecars.byId[id], 'backfill', chains);
    return { status: 'unstamped' };
  }
  function lookupEvent(ev) {
    if (!ev) return { status: 'unstamped' };
    if (ev.rstamp) return V.verifyItem(ev, ev.backfilled ? 'backfill' : 'post', chains);
    return lookup(ev.id || ev.post_id);
  }
  function setSlot(el, v) {
    if (!el) return;
    var text = 'RSTAMP ' + V.label(v);
    el.textContent = ' · ' + text;
    el.setAttribute('data-rstamp-status', v.status || 'unstamped');
    el.className = (el.className || '').replace(/\brstamp-\S+/g, '').trim() + ' rstamp-status rstamp-' + (v.status || 'unstamped');
    el.title = (v.reason || v.note || text);
  }
  function ensureSlot(host, id) {
    if (!host) return null;
    var slot = host.querySelector(':scope > .rstamp-status, .rstamp-status[data-rstamp-id="' + id + '"]');
    if (slot) return slot;
    slot = document.createElement('span');
    slot.className = 'rstamp-status';
    slot.setAttribute('data-rstamp-id', id || '');
    host.appendChild(slot);
    return slot;
  }
  function paint() {
    document.querySelectorAll('[data-cid]').forEach(function (row) {
      var id = row.getAttribute('data-cid');
      var host = row.querySelector('.who .csp-dim, .csp-dim, .csp-badge') || row.querySelector('.who') || row;
      setSlot(ensureSlot(host, id), lookup(id));
    });
    document.querySelectorAll('.csp-card[data-pid], article.csp-card[data-pid]').forEach(function (row) {
      var id = row.getAttribute('data-pid');
      var host = row.querySelector('.csp-dim, .csp-badge') || row;
      setSlot(ensureSlot(host, id), lookup(id));
    });
    document.querySelectorAll('.csp-c').forEach(function (row) {
      if (row.getAttribute('data-cid')) return;
      var badge = row.querySelector('.csp-badge');
      var dim = row.querySelector('.csp-dim');
      var host = dim || badge || row;
      var ev = null;
      try {
        var all = JSON.parse(localStorage.getItem('assm.public.comments.v1') || '[]');
        var by = (row.textContent || '').slice(0, 80);
        for (var i = 0; i < all.length; i++) {
          if (all[i] && all[i].rstamp && by.indexOf(all[i].by || '') >= 0 && by.indexOf((all[i].text || '').slice(0, 20)) >= 0) { ev = all[i]; break; }
        }
        if (!ev) {
          for (var j = 0; j < all.length; j++) {
            if (all[j] && by.indexOf(all[j].id || '') >= 0) { ev = all[j]; break; }
          }
        }
      } catch (e) {}
      var id = ev && ev.id;
      if (!id && !row.querySelector('.rstamp-status')) {
        setSlot(ensureSlot(host, ''), ev ? lookupEvent(ev) : { status: 'unstamped' });
      } else if (id) setSlot(ensureSlot(host, id), lookupEvent(ev) || lookup(id));
    });
    document.querySelectorAll('.csp-bot[data-rd]').forEach(function (row) {
      var id = 'rdr-' + (row.getAttribute('data-rd') || '');
      var host = row.querySelector('.csp-dim') || row;
      var v = lookup(id);
      if (v.status === 'unstamped') v = lookup(row.getAttribute('data-rd'));
      setSlot(ensureSlot(host, id), v);
    });
  }
  function stampLocalComments() {
    try {
      var LS = 'assm.public.comments.v1';
      var all = JSON.parse(localStorage.getItem(LS) || '[]');
      if (!Array.isArray(all) || !window.RSTAMP) return;
      var writer = '@local@' + seat();
      var chain = [];
      try { chain = JSON.parse(localStorage.getItem('rstamp.chain.' + writer) || '[]'); } catch (e) { chain = []; }
      var changed = false;
      var byId = {};
      all.forEach(function (e) { if (e && e.id) byId[e.id] = e; });
      all.forEach(function (e) {
        if (!e || e.rstamp || e.backfilled) return;
        if (e.parent && byId[e.parent] && byId[e.parent].rstamp) e.parent_stamp = byId[e.parent].rstamp.hash;
        e.seat = seat();
        var r = V.stampNew(e, writer, 'rp1', chain);
        chain = r.chain; changed = true;
      });
      if (changed) {
        localStorage.setItem(LS, JSON.stringify(all));
        localStorage.setItem('rstamp.chain.' + writer, JSON.stringify(chain));
      }
    } catch (e) {}
  }
  function boot() {
    var s = seat();
    return V.loadCore('/rsync/rstamp-core.js').then(function () {
      stampLocalComments();
      return Promise.all([
        fetchJSON('/rsync/posts/site-posts.stamps.json'),
        fetchJSON('/rsync/posts/' + s + '.stamps.json'),
        fetchJSON('/rsync/chains/backfill.site-posts.json'),
        fetchJSON('/rsync/chains/neo.rsync.json')
      ]).then(function (arr) {
        [arr[0], arr[1]].forEach(function (pack) {
          (pack && pack.entries || []).forEach(function (e) { if (e && e.post_id) sidecars.byId[e.post_id] = e; });
        });
        if (arr[2]) chains['backfill.site-posts'] = arr[2];
        if (arr[3]) chains['neo.rsync'] = arr[3];
        sidecars.loaded = true;
        paint();
      });
    }).catch(function () { paint(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  var t = null;
  var mo = new MutationObserver(function () { if (t) clearTimeout(t); t = setTimeout(paint, 80); });
  if (document.documentElement) mo.observe(document.documentElement, { childList: true, subtree: true });
})();
