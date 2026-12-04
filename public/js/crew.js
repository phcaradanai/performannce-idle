// The working villagers: each is a storybook citizen for one real app (or, when the PC is not being
// read, for one stand-in). They commute to a workplace, work in a way that fits their trade, rest when
// their app is quiet, hurry when it strains and go home at night unless it is still busy.
// Everything here is cosmetic. It reads the roster; it never changes economy, saves or the machine.
import { roster, ARCH, pickCitizens, intensity, mood, hashOf, rngOf, traitOf, updateSimRoster } from './roster.js';
import { tele } from './telemetry.js';
import { clamp, rand, pick } from './util.js';
import { tl, t as tr, nameOf } from './i18n.js';
import './hr-text.js';

let W = null;   // the world's helpers (kept out of imports to avoid a cycle): see bindCrew in world.js
export function bindCrew(api) { W = api; }

const HARD_MAX = 14;
let syncT = 0, spot = null;
export const crewCap = () => clamp(6 + W.S.houses.filter((h) => h.lvl > 0).length, 6, 12);
export const isCrew = (v) => !!v.job;

// ------------------------------------------------------------------ assignment
function look(v, g) {
  const A = ARCH[g.arch], r = rngOf(g.key);
  const SK = ['#f0c8a8', '#d9a582', '#b98066', '#e8b896', '#9c6b55'], HR = ['#6b4a3a', '#3e3040', '#c9925a', '#e0c08a', '#8a5a44', '#b7b1ad'];
  v.skin = SK[(r() * SK.length) | 0]; v.hair = HR[(r() * HR.length) | 0];
  v.hat = A.hat; v.capc = A.capc || null; v.plume = A.plume || null; v.tool = A.tool; v.cloth = A.cloth; v.cloth2 = A.cloth2 || null;
  v.shield = A.shield || null; v.carry = A.carry || null; v.station = A.station || null;
  v.h = 0.96 + r() * 0.12; v.elder = false; v.child = false;
  // an app keeps its name; if a crewmate already has it, step along to the next free one
  const used = new Set(W.live.villagers.filter((o) => o.job && o !== v).map((o) => o.ni % 20));
  let ni = hashOf(g.key) % 997;
  for (let k = 0; k < 20 && used.has(ni % 20); k++) ni = (ni + 1) % 997;
  v.ni = ni;
  v.trait = traitOf(g.key);
  v.seed = r() * 100;
}
function bind(v, g) {
  v.job = { key: g.key, arch: g.arch, app: g.app, simKey: g.simKey || null, since: W.S.t };
  // a trade that has really worked in the kingdom counts toward the guild cosmetics (never from the stand-in roster)
  if (roster.live && !g.simKey) (W.S.profSeen ||= {})[g.arch] = 1;
  v.slot = hashOf('s' + g.key) % 3;
  look(v, g);
  v.state = 'commute'; v.action = null; v.wait = 0; v.visible = true; v.dead = false;
  v.speed = (v.trait === 'calm' ? 1.35 : v.trait === 'diligent' ? 1.75 : 1.55) + rand(-0.1, 0.1);
  V.go(v);
}
function retire(v) {
  const keep = v.job;
  v.job = null; v.station = null; v.state = 'idle'; v.action = null; v.wait = rand(0.5, 2);
  if (keep) { v.hat = pick(['none', 'straw', 'hood', 'cap', 'kerchief']); v.tool = null; v.carry = null; v.shield = null; v.plume = null; }
  v.mood = null;
}

export function syncCrew(dt) {
  if (!W) return;
  updateSimRoster(dt);
  syncT -= dt;
  if (spot && (spot.t -= dt) <= 0) spot = null;
  if (syncT > 0) return;
  syncT = 3;
  const groups = roster.groups;
  if (!groups.length) return;
  const cap = crewCap(), vs = W.live.villagers;
  const rank = new Map(groups.map((g, i) => [g.key, i]));
  const want = pickCitizens(groups, cap);
  const bound = new Map();
  for (const v of vs) {
    if (!v.job || v.dead) continue;
    const key = v.job.key, g = roster.byKey.get(key);
    // keep a citizen while their app lives and still ranks near the top; two quiet polls before letting go
    if (!g || (rank.get(key) ?? 99) > cap + 5) { v.jobMiss = (v.jobMiss || 0) + 1; if (v.jobMiss >= 2) { retire(v); continue; } }
    else v.jobMiss = 0;
    if (bound.has(key)) { retire(v); continue; }   // never two villagers for one app
    bound.set(key, v);
  }
  // sim <-> live changed everyone's app keys: those citizens were retired above and are re-hired below
  const free = () => vs.filter((v) => v.role === 'townsfolk' && !v.job && !v.child && !v.elder && v.state !== 'leave' && v.state !== 'flee' && !v.dead);
  for (const g of want) {
    if (bound.has(g.key)) continue;
    let v = free().sort((a, b) => Math.abs(a.x - 22) - Math.abs(b.x - 22))[0];
    if (!v && vs.length < HARD_MAX + 8 && bound.size < cap) v = W.spawnFolk();
    if (!v) break;
    bind(v, g); bound.set(g.key, v);
  }
}

// ------------------------------------------------------------------ places
const V = {
  go(v) { const [x, z] = place(v); W.pathTo(v, x, z); },
};
function place(v) {
  const a = ARCH[v.job.arch], s = v.slot || 0, S = W.siteAt, rz = (x) => W.roadZ(x);
  const lane = (x, k) => [x, rz(x) + (k % 2 ? 0.95 : -0.95)];
  switch (a.spot) {
    case 'forge': { const f = S('forge'); return [f.x - 1.1 - s * 0.7, f.z - 0.88]; }
    case 'elder': { const e = S('elder'); return [e.x - 1.5 - s * 0.9, e.z - 1.1]; }
    case 'well': { const w = S('well'); return [w.x + 1.0 + s * 0.8, w.z + 0.5]; }
    case 'mill': { const m = S('mill'); return [m.x - 2.2 - s * 0.9, m.z - 0.9]; }
    case 'granary': { const g = S('granary'); return [g.x - 1.5 - s * 0.8, g.z - 1.1]; }
    case 'stonepile': { const p = S('stonepile'); return [p.x - 1.0 - s * 0.8, p.z - 0.9]; }
    case 'logpile': { const l = S('logpile'); return [l.x + 1.0 + s * 0.8, l.z - 0.7]; }
    case 'gate': return lane(W.GATE_X - 2.4 - s * 0.9, s + (v.job.arch === 'warden' ? 1 : 0));
    case 'castle': return lane(W.CORE_X + 4.4 + s * 1.0, s);
    case 'houses': { const hs = W.S.houses.filter((h) => h.lvl > 0); const h = hs[(hashOf(v.job.key) + s) % Math.max(1, hs.length)]; return h ? [h.x + 0.9, h.z - 0.8] : [14, -1]; }
    default: return lane(W.CORE_X + 14 + s * 9, s);   // the road between the castle and the gate, never beyond it
  }
}
const here = (v) => { const [x, z] = place(v); return Math.hypot(v.x - x, v.z - z) < 0.5; };

// ------------------------------------------------------------------ routine
export function crewAI(v, dt, night) {
  const j = v.job, g = roster.byKey.get(j.key), A = ARCH[j.arch];
  const act = intensity(g);
  const strain = tele.s.cpu > 0.85;
  const m = mood(g);
  v.mood = m === 'resting' ? 'rest' : m === 'straining' || strain ? 'busy' : null;
  v.jobAct = act;
  const pace = 1 + act * 0.5 + (strain ? 0.15 : 0);
  v.lamp = night && v.state === 'work' && act > 0.25;
  v.tool = A.tool;
  if (v.state === 'commute') {
    v.speed = (v.trait === 'calm' ? 1.35 : 1.6) * (night ? 0.9 : 1);
    if (W.followPath(v, dt)) { v.state = 'work'; v.wait = rand(4, 9); v.facing = A.spot === 'gate' ? -1 : A.spot === 'forge' ? 1 : v.facing; v.path = null; }
    return;
  }
  // evenings: go home unless the app is still busy (a night shift keeps its lantern lit)
  if (night && act < 0.25 && v.state !== 'home' && v.state !== 'asleep') {
    const h = W.nearestHouse(v.x); v.state = 'home'; v.action = null; W.pathTo(v, h.x - 0.9, h.z - 0.4); return;
  }
  if (v.state === 'home') { if (W.followPath(v, dt)) { v.visible = false; v.state = 'asleep'; v.wait = rand(5, 12); } return; }
  if (v.state === 'asleep') {
    v.wait -= dt;
    if (v.wait <= 0 && (!night || act > 0.3)) { v.visible = true; v.state = 'commute'; V.go(v); }
    return;
  }
  if (v.state === 'break') {
    // a short rest at the well, then back to the post
    if (W.followPath(v, dt)) { v.wait -= dt; v.action = null; if (v.wait <= 0) { v.state = 'commute'; V.go(v); } }
    return;
  }
  if (v.state === 'errand') {
    if (W.followPath(v, dt)) { v.carry = null; v.state = 'commute'; V.go(v); }
    return;
  }
  if (v.state === 'patrol') {
    v.speed = 1.2 + act * 0.8;
    if (W.followPath(v, dt)) { v.state = 'work'; v.wait = rand(3, 7); v.action = null; }
    return;
  }
  // ---- at the post
  if (!here(v)) { v.state = 'commute'; V.go(v); return; }
  v.wait -= dt;
  const resting = m === 'resting';
  const swing = resting ? 0 : 0.7 + act * 1.6;
  v.action = null;
  v.carry = null;
  const x = v.x, z = v.z;
  const busyJob = (kind) => { v.action = kind; v.actT += dt * (swing * pace - 1); };
  switch (j.arch) {
    case 'smith': {
      const f = W.siteAt('forge'); v.facing = 1;
      if (!resting) { busyJob('hammer'); if (Math.sin(v.actT * 9) > 0.96) W.burst(f.x - 0.2, f.z + 0.55, 0.6, 1 + Math.round(act * 4), 'spark', W.PAL.emberHot); }
      break;
    }
    case 'scribe': if (!resting) { busyJob('write'); if (Math.random() < dt * (0.2 + act)) W.burst(x + v.facing * 0.5, z, 1.0, 1, 'magic', W.PAL.cream); } break;
    case 'bard': if (!resting) { busyJob('play'); if (Math.random() < dt * (0.6 + act * 2)) W.burst(x + v.facing * 0.3, z, 1.2, 1, 'magic', W.PAL.rose); } break;
    case 'herald': if (!resting && Math.sin(v.actT * (0.8 + act)) > 0.82) { v.action = 'blow'; if (Math.random() < dt * 3) W.burst(x + v.facing * 0.5, z, 1.4, 1, 'magic', W.PAL.gold); } break;
    case 'artisan': if (!resting) { busyJob('paint'); if (Math.random() < dt * (0.4 + act * 3)) W.burst(x + v.facing * 0.7, z, 1.1, 1, 'magic', pick([W.PAL.teal, W.PAL.rose, W.PAL.gold, W.PAL.lavender])); } break;
    case 'champion': {
      v.facing = -1;
      if (!resting) { busyJob('chop'); if (Math.sin(v.actT * 9) > 0.95) { v.hit = 0.25; W.burst(x - 0.8, z, 0.9, 1 + Math.round(act * 3), 'chip', W.PAL.road); } }
      break;
    }
    case 'gardener': if (!resting) { busyJob('hoe'); if (Math.random() < dt * 1.2) W.burst(x + v.facing * 0.5, z, 0.1, 1, 'dust', W.PAL.grass3); } break;
    case 'odd': if (!resting) { busyJob('hammer'); if (Math.sin(v.actT * 9) > 0.97) W.burst(x + v.facing * 0.5, z, 0.4, 1, 'chip', W.PAL.road); } break;
    default: break;
  }
  if (v.hit > 0) v.hit -= dt;
  // patrols and errands: trades that walk
  if (v.wait <= 0) {
    const trait = v.trait;
    const walky = ['wayfarer', 'steward', 'warden', 'archivist', 'keeper'].includes(j.arch);
    const breakOdds = trait === 'dreamy' ? 0.55 : trait === 'diligent' ? 0.12 : 0.3;
    if (walky && !resting) {
      v.state = j.arch === 'archivist' || j.arch === 'keeper' || j.arch === 'wayfarer' ? 'errand' : 'patrol';
      if (j.arch === 'wayfarer') { const a = W.GATE_X - 2.5, b = W.CORE_X + 4; const to = Math.abs(v.x - a) < Math.abs(v.x - b) ? b : a; v.carry = 'sack'; W.pathTo(v, to, W.roadZ(to) + (v.slot % 2 ? 0.8 : -0.8)); }
      else if (j.arch === 'archivist') { const m2 = W.siteAt('mine'); v.carry = 'sack'; W.pathTo(v, m2.x - 1.0, m2.z - 0.7); }
      else if (j.arch === 'keeper') { const w = W.siteAt('well'); v.carry = 'sack'; W.pathTo(v, w.x - 1.0, w.z + 0.4); }
      else { const hs = W.S.houses.filter((h) => h.lvl > 0), h = hs.length ? pick(hs) : null; const px = h ? h.x + 0.6 : W.CORE_X + 6; W.pathTo(v, px, W.roadZ(px) + 0.9); }
    } else if (Math.random() < breakOdds) {
      const cel = W.S.celeb?.active && W.S.t < W.S.celeb.active.until ? W.S.celeb.active : null;
      if (cel && ['nightMarket', 'dance', 'concert', 'fair', 'carnival'].includes(cel.id)) {
        v.state = 'break'; v.wait = rand(5, 9);
        const fx = W.celebFocusX ? W.celebFocusX() : 24;
        W.pathTo(v, fx + rand(-3.5, 3.5), W.roadZ(fx) + rand(-0.9, 0.9));
      } else {
        const w = W.siteAt('well'); v.state = 'break'; v.wait = rand(4, 8); W.pathTo(v, w.x + rand(-1.2, 1.2), w.z + rand(0.2, 0.8));
      }
    } else v.wait = rand(5, 10);
  }
  // an occasional word, in character (rare, and only when someone can see it)
  v.talk = (v.talk ?? rand(20, 60)) - dt;
  if (v.talk <= 0) {
    v.talk = rand(45, 110) * (v.trait === 'cheerful' ? 0.6 : v.trait === 'grumpy' ? 1.2 : 1);
    if (v.visible && W.onScreen(v.x)) {
      const pool = resting ? 'crew.rest' : (strain || m === 'straining') ? 'crew.strain' : 'crew.say.' + j.arch;
      const lines = tl(pool);
      if (lines.length && lines[0]) W.say(v, pick(lines));
    }
  }
}

// the HR Center points at a citizen: ring them in the village for a few seconds
export function spotlight(key) {
  const v = W && W.live.villagers.find((q) => q.job && q.job.key === key && !q.dead);
  if (!v) return null;
  spot = { v, t: 7 };
  v.visible = true;
  return v;
}
export const spotlit = () => spot;
export const crewOf = (key) => W && W.live.villagers.find((q) => q.job && q.job.key === key && !q.dead);
export function crewList() { return W ? W.live.villagers.filter((q) => q.job && !q.dead) : []; }

// "Wren · Smith · VS Code": name, profession and the app they stand for
export function appLabel(job) { return job.simKey ? tr(job.simKey) : job.app === 'Windows' ? tr('hr.windows') : job.app === 'Security' ? tr('hr.security') : job.app; }
export const crewLabel = (v) => nameOf(v.ni) + ' · ' + tr('arch.' + v.job.arch) + ' · ' + appLabel(v.job);
