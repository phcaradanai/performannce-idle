// Visual Lab sandbox (classic script, runs before any module). Only active with ?lab=1.
// It makes the page unable to change anything outside itself: no save, chronicle, album or window-pref writes reach the
// server, every coreDefender.* localStorage key lives in memory for this page only, and the real save is never read.
// The Lab can therefore be opened on any port, even beside the player's running kingdom.
(function () {
  if (new URLSearchParams(location.search).get('lab') !== '1') return;
  window.CD_LAB = true;
  const mem = new Map();
  const ours = (k) => typeof k === 'string' && k.startsWith('coreDefender.');
  const P = Storage.prototype, get = P.getItem, set = P.setItem, del = P.removeItem;
  P.getItem = function (k) { return ours(k) ? (mem.has(k) ? mem.get(k) : null) : get.call(this, k); };
  P.setItem = function (k, v) { if (ours(k)) mem.set(k, String(v)); else set.call(this, k, v); };
  P.removeItem = function (k) { if (ours(k)) mem.delete(k); else del.call(this, k); };
  // read-only answers for the reads the game makes at boot; every write is swallowed
  const READS = { '/api/save': 'null', '/api/save/legacy': '[]', '/api/prefs': '{}', '/api/album': '[]', '/api/ledger': 'null' };
  const realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (url.origin === location.origin && url.pathname.startsWith('/api/')) {
      if (method !== 'GET') return Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
      if (url.pathname in READS) return Promise.resolve(new Response(READS[url.pathname], { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return realFetch(input, init);
  };
  if (navigator.sendBeacon) navigator.sendBeacon = () => true;
  // one seeded random stream: a reload paints the same kingdom, and the Lab reseeds before each trigger so the same
  // event starts the same way (side, seed, cast) in every compared frame
  let s = 20261203 >>> 0;
  Math.random = function () { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.CD_LAB_SEED = (n) => { s = (n >>> 0) || 1; };
  window.confirm = () => false;
  window.alert = () => {};
})();
