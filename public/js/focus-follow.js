// Following a resident: the camera stays gently with one villager, guard, animal or visitor, names them, says what
// they are up to, and hands the view back when they go indoors or leave. Also the ambient tour, an optional slow
// walk through the kingdom that picks something worth seeing (a visitor, a celebration, a souvenir, a resident, a place).
// Nothing here is saved; the tour is off until the player starts it and ends when they leave the focus view.
import { focusWorldTarget, isFocused, setFocusSpot, spotsNow, activeCustomFocus, setSlowCam, setFollowEndHook, focusWorldX } from './focus.js';
import { live } from './world.js';
import { currentGuest, keepsakeSpot, keepShownById, MOVABLE_KEEPS } from './guests.js';
import { ensureFarm, animalName, ANIMAL_SPECIES } from './pasture.js';
import { t as tr, nameOf } from './i18n.js';
import { rand, pick } from './util.js';
import { cam } from './cam.js';
import './focus-follow-text.js';

let W = null;   // { S } bound from main.js
export function bindFollowWorld(ctx) { W = ctx; }

// ------------------------------------------------------------------ who can be followed
export function residents() {
  const out = [];
  const g = currentGuest();
  if (g) out.push({ key: 'guest:' + g.k, kind: 'guest', ref: g, x: g.x, z: g.z });
  for (const c of live.carts) out.push({ key: 'cart:' + c.id, kind: 'cart', ref: c, x: c.x, z: c.z });
  for (const v of live.villagers) if (v.visible !== false && !v.dead && v.state !== 'asleep' && !(v.emerge > 0)) out.push({ key: 'v' + v.id, kind: 'villager', ref: v, x: v.x, z: v.z });
  for (const v of live.guards) if (v.visible !== false && !v.dead) out.push({ key: 'v' + v.id, kind: 'villager', ref: v, x: v.x, z: v.z });
  for (const a of ensureFarm().animals) if (a.state !== 'sleep') out.push({ key: 'a' + a.id, kind: 'animal', ref: a, x: a.x, z: a.z });
  return out;
}

const roleName = (v) => tr('role.' + (v.elder ? 'elder' : v.child ? 'child' : v.role)).split(':')[0];
function villagerLine(v) {
  if (v.job) return tr('arch.' + v.job.arch + '.d');
  const act = v.action ? 'work' : v.carry ? 'carry' : v.state === 'home' || v.state === 'flee' ? 'home' : v.state === 'fight' ? 'fight' : v.moving ? 'walk' : 'idle';
  return roleName(v) + ' · ' + tr('follow.v.' + act);
}
function animalLine(a) {
  const st = a.state === 'hop' ? 'hop' : a.state === 'walk' ? 'walk' : a.state === 'sleep' ? 'sleep' : 'graze';
  return tr('ani.' + a.kind) + ' · ' + tr('follow.a.' + st);
}
function cartLine(c) {
  const st = c.wait > 0 ? 'unload' : c.dir >= 0 ? 'haul' : 'return';
  return tr('lbl.cart') + ' · ' + tr('follow.cart.' + st);
}

function targetFor(r) {
  const ref = r.ref;
  let hiddenSince = 0;
  if (r.kind === 'cart') {
    for (const c of live.carts) c.keepAlive = (c === ref) || c === live.carts[0];
    return {
      id: 'follow:cart:' + ref.id, label: tr('lbl.cart'), desc: () => cartLine(ref), ring: true,
      anchor: () => [ref.x, ref.z, 0.45], zoom: 2.2, subject: 1.3, lockedZoom: Math.min(2.8, Math.max(1.8, cam.zoom || 2.1)),
      half: [2.0, 1.5], rise: 1.4,
      alive: () => live.carts.includes(ref),
    };
  }
  if (r.kind === 'guest') {
    return {
      id: 'follow:' + r.key, label: tr('g.' + ref.k), desc: tr('g.' + ref.k + '.m'), ring: true,
      anchor: () => [ref.x, ref.z, (ref.y || 0) + 0.9], zoom: 2.0, subject: 2.3, half: [2.4, 1.8], rise: 2.2,
      alive: () => currentGuest() === ref,
    };
  }
  if (r.kind === 'animal') {
    return {
      id: 'follow:' + r.key, label: animalName(ref), desc: () => animalLine(ref), ring: true,
      anchor: () => [ref.x, ref.z, 0.4], zoom: 2.0, subject: 1.25 * (ANIMAL_SPECIES.find((x) => x.id === ref.kind)?.size || 0.7), half: [1.8, 1.3], rise: 1.2,
      alive: () => ensureFarm().animals.includes(ref),
    };
  }
  const isGuard = live.guards.includes(ref);
  return {
    id: 'follow:' + r.key, label: nameOf(ref.ni), desc: () => (isGuard ? tr('role.guard').split(':')[0] + ' · ' + tr('follow.v.' + (ref.action ? 'fight' : ref.moving ? 'walk' : 'idle')) : villagerLine(ref)), ring: true,
    anchor: () => [ref.x, ref.z, 0.9 * (ref.h || 1)], zoom: 2.0, subject: 1.6, half: [1.8, 1.4], rise: 1.6,
    // someone who goes indoors for a good while (or leaves) hands the camera back
    alive: () => {
      if (ref.dead || (!live.villagers.includes(ref) && !live.guards.includes(ref))) return false;
      if (ref.visible === false) { hiddenSince ||= performance.now(); return performance.now() - hiddenSince < 4500; }
      hiddenSince = 0; return true;
    },
  };
}

let followedKey = '';
export function followResident(r) {
  if (!r) return false;
  followedKey = r.key;
  recent.push(r.key); if (recent.length > 6) recent.shift();
  return focusWorldTarget(targetFor(r));
}
export const followedNow = () => (activeCustomFocus()?.id || '').startsWith('follow:');

// who is near where the camera is looking: the one after the current resident, nearest first
const recent = [];
function nearMe(maxX = 16) {
  const cx = focusWorldX() ?? (cam.camX ?? 20);
  return residents().filter((r) => Math.abs(r.x - cx) < maxX).sort((a, b) => Math.abs(a.x - cx) - Math.abs(b.x - cx));
}
export function followNext() {
  const list = nearMe(18);
  if (!list.length) return false;
  const pick1 = list.find((r) => r.key !== followedKey && !recent.includes(r.key)) || list.find((r) => r.key !== followedKey) || list[0];
  return followResident(pick1);
}
export const canFollow = () => residents().length > 0;

// the card of a villager/guard/guest offers the same thing
export function followRef(kind, ref) {
  if (kind === 'cart') { const c = ref && live.carts.includes(ref) ? ref : live.carts[0]; return c ? followResident({ key: 'cart:' + c.id, kind: 'cart', ref: c }) : false; }
  if (kind === 'guest') { const g = currentGuest(); return g ? followResident({ key: 'guest:' + g.k, kind: 'guest', ref: g }) : false; }
  if (kind === 'villager' || kind === 'guard') return followResident({ key: 'v' + ref.id, kind: 'villager', ref });
  if (kind === 'animal') return followResident({ key: 'a' + ref.id, kind: 'animal', ref });
  return false;
}
export function followCart() { return followRef('cart', live.carts[0]); }

// ------------------------------------------------------------------ the ambient tour
const TOUR = { on: false, t: 0, dwell: 12, hold: 0, last: [], cur: '' };
export const tourOn = () => TOUR.on;
const hr = () => (W?.S?.day ?? 0.5);
// dawn .22-.32, day .32-.7, dusk .7-.82, night otherwise
const phase = () => { const d = hr(); return d > 0.22 && d < 0.32 ? 'dawn' : d >= 0.32 && d < 0.7 ? 'day' : d >= 0.7 && d < 0.82 ? 'dusk' : 'night'; };
const WEIGHTS = {
  pond: { dawn: 3, day: 1.6, dusk: 2.6, night: 1.6 }, pasture: { dawn: 2.6, day: 2.2, dusk: 1.6, night: 0.4 },
  plaza: { dawn: 1, day: 2.4, dusk: 2, night: 1 }, market: { dawn: 0.6, day: 2.6, dusk: 1.2, night: 0.3 },
  gate: { dawn: 1.2, day: 1.6, dusk: 2.4, night: 1.6 }, keep: { dawn: 1.4, day: 1.4, dusk: 1.8, night: 2.4 },
  mine: { dawn: 0.8, day: 1.6, dusk: 0.8, night: 0.5 }, rift: { dawn: 1, day: 1, dusk: 1.4, night: 2 },
};

function candidates() {
  const ph = phase(), out = [];
  const g = currentGuest();
  if (g) out.push({ id: 'guest:' + g.k, w: 9, go: () => followResident({ key: 'guest:' + g.k, kind: 'guest', ref: g }), dwell: 13 });
  const ce = W?.S?.celeb?.active;
  if (ce && W.S.t < ce.until) out.push({ id: 'spot:plaza', w: 7, go: () => setFocusSpot('plaza'), dwell: 13 });
  for (const s of spotsNow()) {
    const w = WEIGHTS[s.id]?.[ph] ?? (s.id.startsWith('w:') ? 1.5 : 1);
    out.push({ id: 'spot:' + s.id, w, go: () => setFocusSpot(s.id), dwell: rand(11, 15) });
  }
  // a souvenir a visitor left behind
  const keeps = (MOVABLE_KEEPS || []).filter((id) => keepShownById(id) && keepsakeSpot(id));
  if (keeps.length) { const id = pick(keeps); out.push({ id: 'keep:' + id, w: 1.8, go: () => focusKeep(id), dwell: 10 }); }
  // someone to walk alongside for a little while
  const rs = residents().filter((r) => r.kind !== 'guest');
  if (rs.length) { const r = pick(rs); out.push({ id: 'res:' + r.key, w: 2.4, go: () => followResident(r), dwell: 11 }); }
  return out;
}
function focusKeep(id) {
  return focusWorldTarget({
    id: 'keep:' + id, label: tr('k.' + id), desc: tr('kd.' + id), zoom: cam.view === 'top' ? 1.9 : 2.15,
    anchor: () => { const sp = keepsakeSpot(id); return sp ? [sp.x, sp.z, sp.y || 0.7] : [20, 0, 0.7]; },
  });
}
function nextStop() {
  const list = candidates().filter((c) => !TOUR.last.includes(c.id));
  const pool = list.length ? list : candidates();
  if (!pool.length) return false;
  let x = Math.random() * pool.reduce((a, c) => a + c.w, 0), c = pool[0];
  for (const k of pool) { x -= k.w; if (x <= 0) { c = k; break; } }
  if (!c.go()) return false;
  TOUR.cur = c.id; TOUR.last.push(c.id); if (TOUR.last.length > 4) TOUR.last.shift();
  TOUR.dwell = c.dwell; TOUR.t = 0;
  return true;
}

export function setTour(on) {
  on = !!on;
  if (on === TOUR.on) return TOUR.on;
  TOUR.on = on; TOUR.hold = 0; TOUR.t = 0; TOUR.last = []; TOUR.cur = '';
  setSlowCam(on);
  if (on) { if (!nextStop()) { TOUR.on = false; setSlowCam(false); } }
  notify();
  return TOUR.on;
}
export const toggleTour = () => setTour(!TOUR.on);
// the player is looking at something themselves (tapped a place, a critter, a card): the tour waits a good while
export function holdTour(sec = 14) { if (TOUR.on) TOUR.hold = Math.max(TOUR.hold, sec); }
const subs = new Set();
export const onTourChange = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const notify = () => { for (const fn of subs) fn(TOUR.on); };

// the tour is the camera's guest: leaving the focus view ends it, and it never runs behind a panel or while arranging
export function updateTour(dt, busy) {
  if (!TOUR.on) return;
  if (!isFocused()) { setTour(false); return; }
  if (busy) { TOUR.hold = Math.max(TOUR.hold, 3); }
  if (TOUR.hold > 0) { TOUR.hold -= dt; return; }
  TOUR.t += dt;
  if (TOUR.t >= TOUR.dwell) nextStop();
}
// a followed resident who leaves is simply the end of that stop: the tour moves on instead of dropping out of focus view
setFollowEndHook(() => { if (!TOUR.on) return false; return nextStop(); });
export const followDebug = { residents, followNext, followResident, followCart, tourOn, toggleTour, setTour, candidates, TOUR, phase };
