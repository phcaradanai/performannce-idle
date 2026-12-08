// Pinned apps: the Task Manager's houses.
//  * A house in the kingdom is an app (or app group) the player pinned. Nothing is pinned automatically.
//  * Pins live in the companion server's prefs (prefs-<port>.json), never in the save, the ledger or the album: it is the one place
//    an app name is stored, and only because the player chose it. Each pin remembers its house (`slot`, 0-5) so unpinning one app
//    never makes the others move.
//  * Inside the Visual Lab's sealed sandbox (and without a server) pins stay in memory only.
export const MAX_PINS = 6;
// which of the six house plots (world.js HOUSE_PLOTS, left to right across the street) each slot uses: nearest the keep first,
// alternating sides of the road so a small neighbourhood still looks composed
export const SLOT_PLOT = [0, 3, 1, 2, 5, 4];

const st = { list: [], loaded: false };
const subs = new Set();
const offline = () => typeof location === 'undefined' || location.protocol === 'file:' || (typeof window !== 'undefined' && window.CD_LAB === true);

export const pinList = () => st.list;
export const pinnedKeys = () => st.list.map((p) => p.key);
export const isPinned = (key) => st.list.some((p) => p.key === key);
export const pinsFull = () => st.list.length >= MAX_PINS;
export const pinAtSlot = (slot) => st.list.find((p) => p.slot === slot) || null;
export const pinAtPlot = (plot) => { const s = SLOT_PLOT.indexOf(plot); return s < 0 ? null : pinAtSlot(s); };
export const plotOfPin = (p) => SLOT_PLOT[p.slot];
export const onPins = (fn) => { subs.add(fn); return () => subs.delete(fn); };

function clean(list) {
  const out = [], seen = new Set(), taken = new Set();
  for (const v of Array.isArray(list) ? list : []) {
    if (!v || typeof v.key !== 'string' || seen.has(v.key) || out.length >= MAX_PINS) continue;
    seen.add(v.key);
    const slot = Number.isInteger(v.slot) && v.slot >= 0 && v.slot < MAX_PINS && !taken.has(v.slot) ? v.slot : -1;
    if (slot >= 0) taken.add(slot);
    out.push({ key: v.key, app: String(v.app || v.key), slot, metric: v.metric === 'ram' ? 'ram' : 'cpu' });
  }
  for (const e of out) if (e.slot < 0) { let s = 0; while (taken.has(s)) s++; e.slot = s; taken.add(s); }
  return out;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function set(list, save) {
  const next = clean(list);
  if (same(next, st.list)) return;
  const prev = st.list;
  st.list = next;
  const gone = prev.filter((p) => !next.some((n) => n.key === p.key));
  for (const f of subs) { try { f(st.list, gone); } catch (_) {} }
  if (save && !offline()) fetch('/api/prefs', { method: 'POST', body: JSON.stringify({ pins: next }) }).catch(() => {});
}

export function pin(key, app) {
  if (!key || isPinned(key) || pinsFull()) return false;
  set([...st.list, { key, app: app || key, slot: -1 }], true);
  return true;
}
export function unpin(key) {
  if (!isPinned(key)) return false;
  set(st.list.filter((p) => p.key !== key), true);
  return true;
}
export const togglePin = (key, app) => (isPinned(key) ? unpin(key) : pin(key, app));
export function setMetric(key, metric) {
  if (!isPinned(key) || !['cpu', 'ram'].includes(metric)) return false;
  set(st.list.map((p) => (p.key === key ? { ...p, metric } : p)), true);
  return true;
}

export async function loadPins() {
  if (offline()) { st.loaded = true; return; }
  try {
    const p = await (await fetch('/api/prefs', { cache: 'no-store' })).json();
    st.loaded = true;
    if (p && Array.isArray(p.pins)) set(p.pins, false);
  } catch (_) {}
}
// another page (or the server) changed the prefs: follow along without posting them back
if (typeof addEventListener === 'function') addEventListener('cd-prefs', (ev) => { const p = ev.detail; if (p && Array.isArray(p.pins)) set(p.pins, false); });
// the Lab and tests can seed pins without a server
export const seedPins = (list) => set(list, false);
// the server-held pins load once, as the page starts
if (typeof document !== 'undefined') loadPins();
