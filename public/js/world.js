// The kingdom simulation: one persistent world shared by every layout.
// Telemetry only changes WHAT appears (elites, carts, birds, fog, mill speed);
// income and progression run on fixed clocks so a busy PC never pays better.
import { wavePool, MOB_BASE, packDef, recordKill } from './rifts.js';
import { MOTION } from './mobs.js';
import { tele } from './telemetry.js';
import { WORKSHOP, LANTERN } from './artdir.js';
import { LIFT } from './perspective.js';
import { t as tr, tl } from './i18n.js';
import { scenic } from './scenic.js';
import './evolution-text.js';
import { note, culprit, KIND_RES } from './insight.js';
import { cam, onScreenX, topShoreZ } from './cam.js';
import { bindCrew, syncCrew, crewAI } from './crew.js';
import { PAL, clamp, rand, randi, pick, lerp, mulberry, invLerp, smooth } from './util.js';
import {
  bindAdvWorld, ensureAdv, startJourney, tickAdventure, completeJourney,
  journeyDuration, renownBonusPct, DESTS, DEST_ORDER, routeOpen,
} from './adventure-rpg.js';
import { bindCelebWorld, ensureCeleb, celebEffect, celebFocusX } from './celebrations.js';
import { bindPastureWorld, ensureFarm, feedScatter, farmHarmony, recenterPasture } from './pasture.js';
import { bindLayoutWorld, ensureLayout, roadOffset, layoutPos, yardClash, yardHidden, layoutVersion, evaluatePlacement, isDraggingLayout } from './layout.js';
import { bindSpecWorld } from './spectacles.js';

export const GATE_X = 46.5;
export const CORE_X = 4;
export const RIFT_X = 96;
export const roadZ = (x) => roadOffset(x);

const HOUSE_PLOTS = [
  { x: 12.0, z: 3.4, roof: 'roofRed', wall: 'plaster', style: 'cottage' },
  { x: 21.0, z: 3.0, roof: 'roofBlue', wall: 'wall1', style: 'tall' },
  { x: 30.5, z: 3.3, roof: 'roofSand', wall: 'plaster', style: 'round' },
  { x: 16.5, z: -3.6, roof: 'roofMoss', wall: 'wall2', style: 'thatch' },
  { x: 40.0, z: 3.2, roof: 'roofPlum', wall: 'wall3', style: 'tall' },
  { x: 36.5, z: -3.8, roof: 'roofRed', wall: 'wall4', style: 'thatch' },
];
export const TOWER_PLOTS = [
  { x: 51.5, z: 2.9 }, { x: 56.5, z: -2.9 }, { x: 61.5, z: 3.1 }, { x: 66.5, z: -3.0 }, { x: 71.5, z: 3.2 },
];
export const SITES = {
  granary: { x: 25.5, z: 4.6 },
  mill: { x: 34.8, z: 5.3 },
  forge: { x: 25.0, z: -3.3 },
  mine: { x: 43.5, z: 5.4 },   // half a unit off the gatehouse's shoulder, so the gate's parapet no longer lies across the rail loop; set further back the hill would sit on the back lane and its stairs (Art Bible, Mine–Gate)
  well: { x: 19.2, z: -1.75 },
  logpile: { x: 18.0, z: 2.0 },
  stonepile: { x: 41.0, z: 3.0 },
  barn: { x: 19.4, z: -4.8 },
  field1: { x0: 8.5, x1: 14.5, z0: -2.0, z1: -5.6 },
  field2: { x0: 28.0, x1: 34.0, z0: -2.0, z1: -5.6 },
};
// The stone pile always belongs to the mine: one rule, shared by the world, the rail, the carts and the Arrange check, in both views.
export function stoneSpotFor(mx, mz, { shore = true } = {}) {
  const rz = roadOffset(mx);
  let x = clamp(mx + (mx < 14 ? 3.2 : -3.0), 8.2, GATE_X - 2.0);
  let z = mz >= rz ? Math.max(rz + 1.45, mz - 2.6) : Math.min(rz - 1.45, mz + 1.8);
  // keep the derived pile clear of the duck pond
  if (((x - 5.2) / 3.4) ** 2 + ((z + 4.6) / 1.6) ** 2 < 1) x = clamp(mx + 3.2, 8.2, GATE_X - 2.0);
  if (shore && S.loc !== 'vale') z = Math.min(z, topShoreZ(x) - 0.55);
  return { x: +x.toFixed(2), z: +z.toFixed(2) };
}
// ------------------------------------------------------------------ the mine yard
// The mine, its rail, its carts and its stockpile are one place with one footprint. A short spur leaves the mine mouth
// onto a compact loop laid on the ground in front of the hill; the far end of the loop is the tipple beside the
// stockpile, where loaded carts tip their ore before rolling back round to the mouth. The same yard is drawn
// (vitals.js), travelled by the carts (updateAmbient below), checked by Arrange (layout.js) and shown in the Lab.
// Where the mine stands is the player's choice and is never rewritten: the yard picks the first layout around it that
// keeps clear of the road, the gate, the water and every structure (stockpile toward the village first, then toward
// the gate, then deeper, then tucked closer in). A loop that runs alongside the hill reads best from the side, so the
// shallow layouts come first.
const YARD_B = 0.78;   // half-width of the loop, across its long axis
const YARD_FORMS = [[-1, 3.0, 1.2], [1, 3.0, 1.2], [-1, 3.0, 2.4], [1, 3.0, 2.4], [-1, 2.4, 1.6], [1, 2.4, 1.6], [-1, 1.9, 0.9], [1, 1.9, 0.9],
  // tight corners: a short loop along the flank of the hill, the pile right beside the mouth
  [-1, 1.7, 0.45], [1, 1.7, 0.45], [0, 0, 1.9], [-1, 1.4, 1.3], [1, 1.4, 1.3]];
export function yardForm(mx, mz, side, reach, deep = 1.2, { shore = true } = {}) {
  const rz = roadOffset(mx), behind = mz >= rz;
  const M = [mx, mz - 0.32];   // the mouth: front centre of the hill
  const want = mx + side * reach;
  let px = clamp(want, 8.2, GATE_X - 2.2);
  // the yard spreads toward the viewer from a mine behind the road (but stops short of it), away from the road otherwise
  let pz = behind ? Math.max(rz + 1.7, mz - deep) : Math.max(-5.9, mz - deep);
  if (shore && S.loc !== 'vale') pz = Math.min(pz, topShoreZ(px) - 0.6);
  const pile = { x: +px.toFixed(2), z: +pz.toFixed(2) };
  // the loop runs from the mouth to the tipple, which stands just short of the pile
  const dx = pile.x - M[0], dz = pile.z - M[1], D = Math.max(1.6, Math.hypot(dx, dz)), ex = dx / D, ez = dz / D;
  const L = [pile.x - ex * 0.85, pile.z - ez * 0.85];
  const a = Math.max(0.8, Math.hypot(L[0] - M[0], L[1] - M[1]) / 2), b = Math.min(YARD_B, a * 0.7), C = [(M[0] + L[0]) / 2, (M[1] + L[1]) / 2];
  // the outbound side (loaded carts) is the one nearer the viewer, so the ore is seen going out
  const nx = -ez, nz = ex, nS = nz < 0 ? 1 : -1;
  const at = (u) => { const th = u * Math.PI * 2; return [C[0] - ex * a * Math.cos(th) + nx * nS * b * Math.sin(th), C[1] - ez * a * Math.cos(th) + nz * nS * b * Math.sin(th)]; };
  // an arc-length table, so carts keep an even pace and an even spacing all the way round
  const N = 72, cum = [0];
  for (let i = 1; i <= N; i++) { const p0 = at((i - 1) / N), p1 = at(i / N); cum.push(cum[i - 1] + Math.hypot(p1[0] - p0[0], p1[1] - p0[1])); }
  const perim = cum[N];
  const atS = (s) => {   // the point (and travel heading) at arc distance s from the mouth
    s = ((s % perim) + perim) % perim;
    let lo = 0, hi = N;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
    const f = (s - cum[lo]) / Math.max(1e-6, cum[lo + 1] - cum[lo]), p0 = at(lo / N), p1 = at((lo + 1) / N);
    return [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, p1[0] - p0[0], p1[1] - p0[1]];
  };
  const pts = Array.from({ length: 24 }, (_, i) => at(i / 24));
  const xs = [mx - 3.1, mx + 3.1, pile.x - 0.8, pile.x + 0.8, ...pts.map((q) => q[0])], zs = [mz + 0.6, pile.z - 0.5, ...pts.map((q) => q[1])];
  return { mine: { x: mx, z: mz }, mouth: M, spur: [mx, mz + 0.12], tipple: L, pile, side, reach, deep, squeezed: Math.abs(px - want) > 0.4, a, b, at, atS, perim, pts,
    box: { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) } };
}
// the yard for a mine standing at (mx, mz): of the clear layouts, the one least hidden behind the buildings in front of
// it (so the carts can be seen at work); if none is clear (an old save with the mine squeezed in), the least crowded
export function yardFor(mx, mz, { shore = true, clash = yardClash, hidden = yardHidden } = {}) {
  let best = null, bestN = 1e9;
  for (const [side, reach, deep] of YARD_FORMS) {
    const y = yardForm(mx, mz, side, reach, deep, { shore });
    if (y.squeezed) continue;   // a yard pushed up against the edge of the village is never laid
    const c = clash ? clash(y) : 0;
    const n = c * 100 + (c === 0 && hidden ? hidden(y) : 0);
    if (n < bestN) { best = Object.assign(y, { clear: c === 0 }); bestN = n; }
    if (n === 0) break;
  }
  return best || Object.assign(yardForm(mx, mz, -1, 1.7, 0.45, { shore }), { clear: false });
}
let yardCache = null;
function yardState() {
  const m = layoutPos('site:mine', SITES.mine.x, SITES.mine.z);
  // rebuilt only when something it is judged against changes: the layout, a building going up, the province
  const key = [m.x, m.z, S.loc, layoutVersion(), S.houses.map((h) => h.lvl).join(''), S.towers.map((t) => t.type || '').join(''),
    Object.keys(S.proj || {}).join(''), S.build?.k || '', S.farm?.barn || 0, S.farm?.upgrades?.trough || 0].join('|');
  if (yardCache && yardCache.key === key) return yardCache;
  let spot = S.loc !== 'vale' ? { x: m.x, z: Math.min(m.z, topShoreZ(m.x) - 0.55) } : { x: m.x, z: m.z };
  let y = yardFor(spot.x, spot.z);
  // A mine saved where no yard fits (an older layout, before the yard was judged) stands at the nearest spot where one
  // does. Only where it is drawn changes: the save keeps the player's spot, and a later Arrange move replaces it.
  if (!y.clear && !isDraggingLayout()) {
    let found = false;
    search: for (let r = 0.5; r <= 6; r += 0.5) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, ev = evaluatePlacement('site:mine', spot.x + Math.cos(a) * r, spot.z + Math.sin(a) * r * 0.7, { snap: false });
      if (ev.valid && ev.yard?.clear) { spot = { x: ev.x, z: ev.z }; y = ev.yard; found = true; break search; }
    }
    if (!found) {   // nowhere near: back to its home spot, where the yard always fits
      const home = S.loc !== 'vale' ? { x: SITES.mine.x, z: Math.min(SITES.mine.z, topShoreZ(SITES.mine.x) - 0.55) } : { ...SITES.mine };
      const hy = yardFor(home.x, home.z);
      if (hy.clear) { spot = home; y = hy; }
    }
  }
  yardCache = { key, spot, y };
  return yardCache;
}
export const mineYard = () => yardState().y;
// the ore rail as it was named before the loop (mouth and tipple), for older callers
export function mineRail() {
  const y = mineYard();
  return { dir: y.pile.x >= y.mouth[0] ? 1 : -1, A: y.mouth, B: y.tipple, yard: y };
}
// the mine's home spot (before any shoreline nudge): where it stands until the player moves it
export const mineHome = () => SITES.mine;
export function siteAt(k) {
  if (k === 'stonepile') return mineYard().pile;   // the stockpile belongs to the mine yard
  if (k === 'mine') return { ...yardState().spot };
  const base = k === 'elder' ? ELDER : SITES[k];
  if (!base || k === 'field1' || k === 'field2') return base;
  const p = layoutPos('site:' + k, base.x, base.z);
  if (S.loc !== 'vale') return { x: p.x, z: Math.min(p.z, topShoreZ(p.x) - 0.55) };
  return p;
}
export function projSpot(pj) {
  const p = pj.k === 'keep' || pj.k === 'wards' ? pj : layoutPos('proj:' + pj.k, pj.x, pj.z);
  if (S.loc !== 'vale') return { x: p.x, z: Math.min(p.z, topShoreZ(p.x) - 0.55) };
  return p;
}
export function houseSpot(h) {
  const idx = S.houses.indexOf(h);
  const p = idx >= 0 ? layoutPos('house:' + idx, h.x, h.z) : h;
  if (S.loc !== 'vale') return { x: p.x, z: Math.min(p.z, topShoreZ(p.x) - 0.55) };
  return p;
}
export function towerSpot(tw) {
  const idx = S.towers.indexOf(tw);
  const p = idx >= 0 ? layoutPos('tower:' + idx, tw.x, tw.z) : tw;
  if (S.loc !== 'vale') return { x: p.x, z: Math.min(p.z, topShoreZ(p.x) - 0.55) };
  return p;
}
export function groveSpot(t) {
  return t;
}
export function coreZ() {
  return 0.6;
}
const LAMPS = [9.5, 17.5, 26, 34, 42.5, 49];

// ------------------------------------------------------------------ static decor
export const decor = [];   // {kind, x, z, ...}
export const ELDER = { x: 16.2, z: 6.4 };   // the Elder Oak, behind the first cottages
export const groveTrees = []; // choppable trees inside the walls
function buildDecor() {
  const rng = mulberry(2024);
  const add = (o) => { decor.push(o); return o; };
  const types = ['oak', 'pine', 'blossom', 'birch', 'autumn'];
  // back-row trees through the village and wilds
  for (let x = -1; x < 101; x += 2.2 + rng() * 2.6) {
    const z = 5.6 + rng() * 1.2;
    let type = x > 70 ? (rng() < 0.6 ? 'pine' : 'oak') : pick2(rng, types);
    if (Math.abs(x - SITES.mine.x) < 3.5 || Math.abs(x - SITES.mill.x) < 2 || Math.abs(x - ELDER.x) < 4.2) continue;
    if (x < 44 && rng() < 0.22) type = rng() < 0.5 ? 'cypress' : 'willow';
    add({ kind: 'tree', type, x, z, size: 0.8 + rng() * 0.5, seed: (rng() * 1000) | 0 });
  }
  // front edge trees + bushes, framing the extreme wings while keeping pond, pasture, and plaza sightlines open
  for (let x = 0; x < 101; x += 3 + rng() * 4) {
    const z = -6.3 - rng() * 0.6;
    if (x > 47 && x < 74 && rng() < 0.5) continue;
    const clearVista = x >= 2 && x <= 38;
    if (!clearVista && rng() < 0.18 && (x < 1.5 || (x > 38 && x < 45) || x > 74)) {
      add({ kind: 'tree', type: x > 70 ? 'pine' : pick2(rng, ['oak', 'blossom', 'birch']), x, z, size: 0.7 + rng() * 0.4, seed: (rng() * 1000) | 0 });
    } else if (!clearVista || rng() < 0.35) {
      add({ kind: 'bush', x, z: z + 0.5, seed: (rng() * 100) | 0, col: rng() < 0.3 ? 'sage' : 'moss' });
    }
  }
  // foreground framing: low wildflowers in the central kingdom strip, trees only on outer flanks
  for (let x = -1; x < 102; x += 1.1 + rng() * 1.6) {
    const z = -7.4 - rng() * 1.8;
    const r = rng();
    const wing = x < 1.5 || (x >= 38 && x <= 45) || x > 74;
    if (r < 0.35 && wing) add({ kind: 'bush', x, z, seed: (rng() * 100) | 0, col: rng() < 0.4 ? 'sage' : rng() < 0.5 ? 'moss' : 'grass2' });
    else if (r < 0.75) add({ kind: 'flowers', x, z, seed: (rng() * 100) | 0 });
    else if (r < 0.8 && wing) add({ kind: 'tree', type: x > 70 ? 'pine' : pick2(rng, ['oak', 'blossom', 'birch']), x, z: z - 0.6, size: 0.8 + rng() * 0.4, seed: (rng() * 1000) | 0 });
  }
  // the wilds: thicker forest, rocks, ruins
  for (let i = 0; i < 26; i++) {
    const x = 74 + rng() * 20, side = rng() < 0.8 || x < 88 ? 1 : -1;
    const z = side > 0 ? 2.4 + rng() * 3.8 : -(5.2 + rng() * 1.2);
    add({ kind: 'tree', type: rng() < 0.65 ? 'pine' : 'oak', x, z, size: 0.75 + rng() * 0.55, seed: (rng() * 1000) | 0, wild: true });
  }
  for (let i = 0; i < 9; i++) add({ kind: 'rock', x: 50 + rng() * 44, z: (rng() < 0.5 ? -1 : 1) * (1.6 + rng() * 4), seed: (rng() * 100) | 0, s: 0.6 + rng() * 0.7 });
  add({ kind: 'prop', p: 'ruin', x: 82, z: 3.2 });
  add({ kind: 'prop', p: 'ruin', x: 88.5, z: -3.4 });
  for (let i = 0; i < 22; i++) {
    const x = rng() * 96, z = (rng() < 0.5 ? -1 : 1) * (1.3 + rng() * 4.6);
    if (Math.abs(x - GATE_X) < 2) continue;
    add({ kind: 'flowers', x, z, seed: (rng() * 100) | 0 });
  }
  // village props
  add({ kind: 'prop', p: 'well', x: SITES.well.x, z: SITES.well.z });
  add({ kind: 'prop', p: 'hay', x: 15.2, z: -2.2 });
  add({ kind: 'prop', p: 'hay', x: 33.2, z: -2.1 });
  add({ kind: 'prop', p: 'crates', x: 23.2, z: 2.0 });
  add({ kind: 'prop', p: 'barrel', x: 27.6, z: -1.9 });
  add({ kind: 'prop', p: 'logs', x: SITES.logpile.x, z: SITES.logpile.z });
  add({ kind: 'prop', p: 'stones', x: SITES.stonepile.x, z: SITES.stonepile.z });
  add({ kind: 'prop', p: 'sign', x: 45.0, z: -1.6 });
  for (const x of LAMPS) add({ kind: 'lamp', x, z: -1.45 });
  // choppable grove: just inside the wall
  const grove = [[38.6, -5.6], [42.2, -4.6], [44.2, -5.8], [8.2, 5.3], [15.6, 5.5]];
  for (const [x, z] of grove) {
    const t = add({ kind: 'tree', type: rng() < 0.5 ? 'oak' : 'birch', x, z, size: 0.9, seed: (rng() * 1000) | 0, grove: true, growth: 1, fall: 0, claimed: false });
    groveTrees.push(t);
  }
}
const pick2 = (rng, arr) => arr[Math.floor(rng() * arr.length)];
// project & vista footprints stay clear of random scenery (ellipses: x, z, rx, rz)
const SITE_CLEAR = [
  [23.0, -1.55, 2.2, 1.0], [4.6, -2.4, 4.8, 0.8], [27.4, 1.9, 3.0, 0.8], [48.9, 1.9, 0.9, 0.6], [48.9, -1.9, 0.9, 0.6],
  [38.4, 5.5, 1.9, 1.1], [22.4, 6.1, 2.6, 1.1], [37.8, -4.9, 2.4, 1.2], [58.8, 6.1, 2.7, 1.1], [68.4, 6.3, 1.9, 1.1],
  [21.0, -4.2, 6.2, 1.7], [21.5, -1.6, 4.0, 1.2], [46.5, 0, 3.4, 2.2],
  [49.4, 5.9, 2.9, 3.0],   // the lawn between the mine's hill and the first archer tower: the Mine–Gate district's resting place, kept free of scatter
];
function clearSites() {
  for (let i = decor.length - 1; i >= 0; i--) {
    const o = decor[i];
    if (o.grove || o.kind === 'lamp' || o.kind === 'prop') continue;
    if (SITE_CLEAR.some(([x, z, rx, rz]) => ((o.x - x) / rx) ** 2 + ((o.z - z) / rz) ** 2 < 1)) decor.splice(i, 1);
  }
}
function clearPond() {
  for (let i = decor.length - 1; i >= 0; i--) {
    const o = decor[i];
    if (((o.x - 5.2) / 4.1) ** 2 + ((o.z + 4.8) / 2.3) ** 2 < 1) decor.splice(i, 1);
  }
}

// ------------------------------------------------------------------ state
export const S = {
  t: 0,
  day: 0.27,
  dayLen: 300,
  res: { gold: 40, wood: 25, stone: 0 },
  total: { gold: 0, wood: 0, stone: 0 },
  wave: 0,
  waveT: 5,
  houses: HOUSE_PLOTS.map((p, i) => ({ ...p, seed: i + 1, lvl: i < 2 ? 1 : 0 })),
  towers: TOWER_PLOTS.map((p, i) => ({ ...p, type: i === 0 ? 'archer' : null, lvl: i === 0 ? 1 : 0, cd: 0, flash: 0 })),
  econ: { farm: 1, lumber: 1, quarry: 1 },
  seen: {},
  showpieces: { owned: {}, recent: [], beacon: false, glassAt: 0, grand: {}, build: null },
  guests: {}, keepOff: {}, statues: [], letters: [], glass: {}, banner: {}, realm: '', // visitors, keepsakes, heraldry
  notes: { found: {}, done: {}, seen: {} },       // field notes: small things found while looking closely at a place
  cosmetics: { owned: {}, eq: {} },             // atelier cosmetics & equipped selections
  proj: {}, build: null, pin: null,            // kingdom projects (levels), the one under construction, the player's pick
  exp: null, expN: 0, expDest: null, relics: {}, // expeditions and the relic collection
  adv: null,                                   // living adventure RPG party, discoveries & chronicle
  profSeen: {},                                // trades that have really worked here (unlocks guild cosmetics)
  fest: null, festN: 0, stewardPlus: true,      // festivals; the Steward also funds projects & expeditions
  celeb: null,                                 // repeatable kingdom celebrations
  farm: null,                                  // livestock, custom crops & farmyard upgrades
  layout: null,                                // personal kingdom layout & placed props
  skyCharm: 'none',                            // persistent sky personalization
  gate: { lvl: 1, hp: 140, max: 140 },
  core: { hp: 200, max: 200 },
  guards: 1,
  steward: true,
  smiteCd: 0,
  stats: { kills: 0, elites: 0, waves: 0, smites: 0, dims: 0, built: 0 },
  weather: { kind: 'clear', t: 70, rain: 0, cloud: 0.2, wind: 0.3, storm: 0 },
  lastInput: -999,
};

export const live = {
  atmK: 1,   // 1 / game speed: lets air (smoke, leaves) keep real-time pace
  villagers: [], guards: [], enemies: [], projectiles: [], particles: [], texts: [], birds: [], carts: [], bolts: [],
  toasts: [], bubbles: [],
  spawnQueue: [],
  riftPulse: 0,
  coreZapCd: 0,
  cartAcc: 0, birdAcc: 0,
  fog: 0,
  millAngle: 0,
  lampsLit: 0,
  lastBubble: 0,
  eliteCooldown: 0,
  focusX: 50,
  dimFlash: 0,
  corePulse: 0,
  sparksAcc: 0,
  bellT: 0,
};
let nextId = 1;

// ------------------------------------------------------------------ economy / costs
// ------------------------------------------------------------------ realm: projects, expeditions, relics, festivals, seasons
// Long-term goals that spend the treasury and visibly change the kingdom. Everything runs
// on fixed clocks (never on computer load) and keeps going while the app is closed.
// every project has a second tier that adds to the building and strengthens its gift
const tier2 = (c, f = 3.2) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Math.round(v * f / 100) * 100]));
const tier3 = (c, f = 5.8) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Math.round(v * f / 100) * 100]));
const three = (c, t) => ({ cost: [c, tier2(c), tier3(c)], time: [Math.round(t * 0.75), Math.round(t * 1.1), Math.round(t * 1.5)] });
export const SPIRE_FLOORS = 10;
export const PROJECTS = [
  { k: 'fountain', ...three({ gold: 1500, stone: 300 }, 200), x: 23.0, z: -1.55 },
  { k: 'gardens', ...three({ gold: 2200, wood: 500 }, 240), x: 4.6, z: -2.4 },
  { k: 'market', ...three({ gold: 3200, wood: 900 }, 280), x: 27.4, z: 1.9 },
  { k: 'wards', ...three({ gold: 2800, stone: 800 }, 280), x: 48.9, z: 0 },
  { k: 'bell', ...three({ gold: 4500, stone: 1100, wood: 500 }, 360), x: 38.4, z: 5.5 },
  { k: 'conservatory', ...three({ gold: 5200, wood: 1200, stone: 800 }, 400), x: 13.8, z: 5.7 },
  { k: 'library', ...three({ gold: 6000, wood: 1400, stone: 700 }, 420), x: 22.4, z: 6.1 },
  { k: 'amphitheater', ...three({ gold: 7400, wood: 1600, stone: 1200 }, 450), x: 37.8, z: -4.9 },
  { k: 'observatory', ...three({ gold: 8000, stone: 1800 }, 480), x: 58.8, z: 6.1 },
  { k: 'skyharbor', ...three({ gold: 10500, wood: 2200, stone: 1600 }, 520), x: 51.0, z: 6.2 },
  { k: 'keep', cost: [{ gold: 12000, stone: 2500, wood: 1500 }, { gold: 24000, stone: 5000, wood: 3000 }, { gold: 44000, stone: 8000, wood: 5800 }], time: [540, 680, 840], x: CORE_X, z: 0.6 },
  // the long goal: a tower raised one floor at a time until it touches the sky
  { k: 'spire', cost: Array.from({ length: SPIRE_FLOORS }, (_, i) => ({ gold: Math.round(9000 * 1.30 ** i / 100) * 100, stone: Math.round(1200 * 1.20 ** i / 10) * 10, wood: Math.round(1100 * 1.20 ** i / 10) * 10 })),
    time: Array.from({ length: SPIRE_FLOORS }, (_, i) => 360 + i * 65), x: 68.4, z: 6.3 },
];
export const projDef = (k) => PROJECTS.find((p) => p.k === k);
export const projLvl = (k) => (S.proj && S.proj[k]) || 0;
export const projMax = (p) => p.cost.length;
export function projCost(p) { return p.cost[projLvl(p.k)] || null; }
export const RELIC_SETS = {
  crown: ['crownShard', 'royalSeal', 'fadedStandard'],
  wild: ['elderAcorn', 'foxBell', 'mossyHorn'],
  deep: ['geodeHeart', 'minersLantern', 'dragonScale'],
  star: ['starChart', 'astrolabe', 'moonPearl'],
};
export const setDone = (k) => RELIC_SETS[k].every((r) => (S.relics || {})[r]);
export const relicCount = () => Object.values(RELIC_SETS).flat().filter((r) => (S.relics || {})[r]).length;
export const festActive = () => !!(S.celeb?.active && S.t < S.celeb.active.until) || !!(S.fest && S.t < S.fest.until);
export const festReady = () => !S.fest || S.t >= S.fest.start + S.dayLen * 3;
export const FEST_COST = { gold: 3200 };
// expeditions and festivals spend gold only, so timber and stone go to building
export function expCost() { return { gold: 500 + Math.min(S.expN || 0, 15) * 65 }; }
export const expTime = (dest = S.expDest || 'crown') => journeyDuration(dest, B.expSpeed);
// seasons: six days each (a day is five minutes), so a year lasts two hours
export const SEASON_DAYS = 6;
export const season = () => Math.floor(S.t / (S.dayLen * SEASON_DAYS)) % 4;
export const seasonDay = () => Math.floor(S.t / S.dayLen) % SEASON_DAYS + 1;

function bonus() {
  const P = S.proj || {}, keep = P.keep || 0, L = (k) => P[k] || 0;
  const barn = S.farm?.barn || 0;
  const cx = celebEffect() || {};
  const seaFest = S.fest && S.t < S.fest.until ? 0.25 : 0;
  const splendor = Math.min(0.22, Object.keys(S.cosmetics?.sets || {}).length * 0.02);
  const harmony = farmHarmony().pct / 100;
  const all = (1 + keep * 0.05 + L('spire') * 0.03 + seaFest + (cx.all || 0) + splendor) * (1 + renownBonusPct() / 100);
  const workers = (keep >= 3 || barn >= 2) ? 8 : (keep >= 2 || L('conservatory') >= 1 || barn >= 1) ? 7 : keep >= 1 ? 6 : 4;
  const guards = S.gate?.lvl >= 4 ? 8 : L('bell') >= 2 ? 7 : L('bell') >= 1 ? 6 : 5;
  return {
    tax: (1 + L('fountain') * 0.15 + (setDone('crown') ? 0.1 : 0) + (cx.tax || 0)) * all,
    farm: (1 + L('gardens') * 0.1 + L('conservatory') * 0.12 + (setDone('star') ? 0.15 : 0) + harmony + (cx.farm || 0)) * all,
    wood: (1 + L('conservatory') * 0.06 + (setDone('wild') ? 0.2 : 0) + (cx.wood || 0)) * all,
    stone: (1 + (setDone('deep') ? 0.2 : 0) + (cx.stone || 0)) * all,
    reload: Math.max(0.55, (1 - L('bell') * 0.09) * (cx.reload || 1)),
    slow: [1, 0.75, 0.6, 0.48][Math.min(3, L('wards'))],
    gate: [0, 100, 250, 450][Math.min(3, L('wards'))],
    core: keep * 100,
    expSpeed: ([1, 1.25, 1.6, 1.95][Math.min(3, L('library'))] + (cx.expSpeed || 0)) * (1 + L('skyharbor') * 0.1),
    rare: [1, 2, 3, 4][Math.min(3, L('observatory'))] * (cx.rare || 1),
    caravan: L('market') + (cx.caravan || 0),
    trade: [1, 1, 1.25, 1.5][Math.min(3, L('market'))] + (cx.trade || 0),
    celebCost: [1, 0.85, 0.75, 0.65][Math.min(3, L('amphitheater'))],
    splendorPct: Math.round(splendor * 100),
    harmonyPct: Math.round(harmony * 100),
    workers,
    guards,
  };
}
export let B = bonus();
export const gateMax = (lvl = S.gate.lvl) => ([0, 140, 300, 520, 820, 1200][lvl] || 1200) + B.gate;
export function refreshBonus() {
  B = bonus();
  S.gate.max = gateMax();
  S.core.max = 200 + B.core;
}

// localized names: tier two & three have their own names; the spire counts floors
export function projTitle(k, lvl = Math.max(1, projLvl(k))) {
  if (k === 'spire') return tr('proj.spire') + ' · ' + tr('pj.floor', { n: Math.max(1, lvl) });
  if (lvl >= 3) {
    const k3 = 'proj.' + k + '.3';
    const v3 = tr(k3);
    if (v3 !== k3) return v3;
  }
  if (lvl >= 2) {
    const k2 = 'proj.' + k + '.2';
    const v2 = tr(k2);
    if (v2 !== k2) return v2;
  }
  return tr('proj.' + k);
}
export function projPerk(k, lvl = Math.max(1, projLvl(k))) {
  if (lvl >= 3 && k !== 'spire' && k !== 'keep') {
    const k3 = 'perk.' + k + '.3';
    const v3 = tr(k3);
    if (v3 !== k3) return v3;
  }
  if (lvl >= 2 && k !== 'spire' && k !== 'keep') {
    const k2 = 'perk.' + k + '.2';
    const v2 = tr(k2);
    if (v2 !== k2) return v2;
  }
  return tr('perk.' + k);
}
export function startProject(k) {
  const p = projDef(k), c = p && projCost(p);
  if (!c || S.build || !canAfford(c)) return false;
  pay(c);
  S.build = { k, t: 0, total: p.time[projLvl(k)] };
  if (S.pin === k) S.pin = null;
  toast(tr('t.projStart', { name: projTitle(k, projLvl(k) + 1) }), 'build');
  sfx('build');
  return true;
}
function finishProject() {
  const k = S.build.k;
  S.proj[k] = projLvl(k) + 1;
  S.build = null;
  S.stats.built++;
  refreshBonus();
  const p = projDef(k);
  burst(p.x, p.z, 2, 24, 'dust'); burst(p.x, p.z, 3, 14, 'spark', PAL.gold);
  toast(tr('t.projDone', { name: projTitle(k, S.proj[k]) }), 'elite', projPerk(k, S.proj[k]));
  note('proj', k, S.proj[k]);
  sfx('build');
}
export function sendExpedition(dest) {
  const c = expCost();
  if (S.exp || !canAfford(c)) return false;
  pay(c);
  dest = DESTS[dest] ? dest : (S.expDest && DESTS[S.expDest] ? S.expDest : suggestDest());
  startJourney(dest);
  S.expN = (S.expN || 0) + 1;
  toast(tr('t.expOut', { place: tr('dest.' + dest) }), 'build');
  return true;
}
export function suggestDest() {
  // first finish any relic set with missing pieces; once all relics are found, explore open routes with remaining discoveries
  const byRelic = Object.keys(RELIC_SETS).sort((a, b) => missing(b) - missing(a));
  if (missing(byRelic[0]) > 0) return byRelic[0];
  const open = DEST_ORDER.filter((k) => routeOpen(k));
  const discs = S.adv?.discoveries || {};
  const needy = open.find((k) => (DESTS[k]?.discoveries || []).some((d) => !discs[d]));
  if (needy) return needy;
  return open.length ? open[(S.expN || 0) % open.length] : 'crown';
}
const missing = (k) => (RELIC_SETS[k] || []).filter((r) => !(S.relics || {})[r]).length;
function finishExpedition() {
  const e = S.exp; S.exp = null;
  S.follow = false;   // watching belongs to one journey: the strip returns to the kingdom when they are home
  completeJourney(e);
  const relicKeys = Object.keys(RELIC_SETS);
  const destKey = RELIC_SETS[e?.dest] ? e.dest : (relicKeys.find((k) => missing(k) > 0) || relicKeys[(S.expN || 0) % relicKeys.length]);
  const set = RELIC_SETS[destKey];
  const miss = set.filter((r) => !S.relics[r]);
  // the Library's archivists know what is still missing; otherwise it is a fair draw
  const r = miss.length && (projLvl('library') || Math.random() < 0.5) ? pick(miss) : pick(set);
  if (S.relics[r]) {
    S.relics[r]++;
    earn('gold', 600, CORE_X + 3, 0, 4);
    toast(tr('t.expDupe', { relic: tr('relic.' + r) }), 'win', tr('t.expDupe.sub'));
  } else {
    S.relics[r] = 1;
    note('relic', r);
    const done = setDone(destKey);
    refreshBonus();
    toast(tr('t.expFound', { relic: tr('relic.' + r) }), 'elite', done ? tr('t.setDone', { set: tr('set.' + destKey), perk: tr('setperk.' + destKey) }) : tr('relicd.' + r));
    burst(CORE_X + 2, 0, 3, 18, 'spark', PAL.gold);
  }
  sfx('coin');
}
// the Market turns a heavy treasury into building materials (and at Lv 2+ turns surplus back into gold)
export const TRADE = {
  wood: { gold: 1000, n: 120 },
  stone: { gold: 1000, n: 85 },
  sellWood: { wood: 180, gold: 1250, req: 2 },
  sellStone: { stone: 130, gold: 1250, req: 2 },
};
// One price table: buying pays the listed rate and selling pays that same rate times the merchant's spread, so a
// buy→sell round trip can only lose. Market levels, festivals and the night market improve the spread (never above
// 95%) and never the listed rate, so no combination of bonuses can turn gold into more gold.
export const SELL_SPREAD_MAX = 0.95;
export const sellSpread = () => Math.min(SELL_SPREAD_MAX, 0.7 + 0.5 * (B.trade - 1));
export function tradeQuote(kind) {
  const c = TRADE[kind];
  if (!c) return null;
  if (kind === 'sellWood' || kind === 'sellStone') {
    const resKey = kind === 'sellWood' ? 'wood' : 'stone', buy = TRADE[resKey];
    return { res: resKey, take: c[resKey], give: Math.floor(c[resKey] * (buy.gold / buy.n) * sellSpread()), sell: true };
  }
  return { res: kind, take: c.gold, give: c.n, sell: false };
}
export function trade(kind) {
  const q = tradeQuote(kind);
  const m = projLvl('market');
  if (!q || !m || (TRADE[kind].req && m < TRADE[kind].req)) return false;
  if (q.sell) {
    if (S.res[q.res] < q.take) return false;
    S.res[q.res] -= q.take;
    earn('gold', q.give);
    return true;
  }
  if (S.res.gold < q.take) return false;
  S.res.gold -= q.take; earn(kind, q.give);
  return true;
}
export function holdFestival() {
  if (festActive() || !festReady() || !canAfford(FEST_COST)) return false;
  pay(FEST_COST);
  S.fest = { start: S.t, until: S.t + S.dayLen, season: season() };
  S.festN = (S.festN || 0) + 1;
  refreshBonus();
  toast(tr('t.fest', { name: tr('fest.' + season()) }), 'elite', tr('t.fest.sub'));
  note('fest', season());
  return true;
}
// realm clocks; also used to catch up after time away
export function advanceRealm(dt) {
  if (S.build) { S.build.t += dt; if (S.build.t >= S.build.total) finishProject(); }
  if (S.exp) { S.exp.t += dt; if (S.exp.t >= S.exp.total) finishExpedition(); else tickAdventure(dt); }
  else tickAdventure(dt);
  if (S.fest && S.t >= S.fest.until && S.fest.until > 0) { S.fest.until = -1; refreshBonus(); }
  const sn = season();
  if (S.seasonSeen !== sn) {
    if (S.seasonSeen != null) toast(tr('t.season', { name: tr('season.' + sn) }), 'moment', tr('season.' + sn + '.d'));
    S.seasonSeen = sn;
    seasonHook(sn);
  }
}
let layoutHook = () => {};
export function setLayoutHook(fn) { layoutHook = fn; }
let seasonHook = () => {};
export function setSeasonHook(fn) { seasonHook = fn; }

export const COSTS = {
  archer: [{ gold: 40, wood: 20 }, { gold: 90, stone: 25 }, { gold: 180, stone: 60 }, { gold: 1600, wood: 350, stone: 480 }, { gold: 5400, wood: 800, stone: 1200 }],
  mage: [{ gold: 110, stone: 20 }, { gold: 170, stone: 45 }, { gold: 280, stone: 80 }, { gold: 2400, wood: 260, stone: 620 }, { gold: 7200, wood: 650, stone: 1500 }],
  house: [{ gold: 35, wood: 30 }, { gold: 70, wood: 40, stone: 15 }, { gold: 140, wood: 60, stone: 40 }, { gold: 1800, wood: 420, stone: 320 }, { gold: 6500, wood: 1100, stone: 950 }],
  farm: (l) => ({ gold: 50 * l * l, wood: 20 * l }),
  lumber: (l) => ({ gold: 45 * l * l, wood: 10 * l }),
  quarry: (l) => ({ gold: 20 + 45 * l * l, wood: 15 * l }),
  gate: [null, { gold: 120, stone: 50 }, { gold: 260, stone: 120 }, { gold: 2600, stone: 900, wood: 350 }, { gold: 8500, stone: 2400, wood: 900 }],
  guard: (n) => ({ gold: 45 + n * 35 }),
};
export function canAfford(c) { return c && (c.gold || 0) <= S.res.gold && (c.wood || 0) <= S.res.wood && (c.stone || 0) <= S.res.stone; }
export function pay(c) { S.res.gold -= c.gold || 0; S.res.wood -= c.wood || 0; S.res.stone -= c.stone || 0; }
export function earn(kind, n, x, z, y = 1.5) {
  S.res[kind] += n; S.total[kind] += n;
  if (x != null) floatText(`+${Math.round(n)}`, x, z, y, kind);
}

// Per-second fixed rates (used for offline progress; deliveries make them visible)
export function rates() {
  const houses = S.houses.filter((h) => h.lvl > 0);
  return {
    gold: S.econ.farm * (12 / 14) * B.farm + houses.reduce((a, h) => a + 0.18 * h.lvl, 0) * B.tax,
    wood: S.econ.lumber * (8 / 16) * B.wood,
    stone: S.econ.quarry * (7.5 / 18) * B.stone,
  };
}

// ------------------------------------------------------------------ actions (player or steward)
export function act(kind, target) {
  let c = null;
  if (kind === 'tower') {
    const tw = target;
    const type = tw.type || target.newType;
    c = COSTS[type][tw.lvl];
    if (!c || !canAfford(c)) return false;
    pay(c);
    tw.type = type; tw.lvl += 1; tw.flash = 1;
    const tp = towerSpot(tw);
    burst(tp.x, tp.z, 2, 18, 'dust');
    toast(tw.lvl === 1 ? tr('t.towerRaised', { type: tr('lbl.' + type) }) : tr('t.towerUp', { type: tr('lbl.' + type), n: tw.lvl }), 'build');
  } else if (kind === 'house') {
    const h = target;
    c = COSTS.house[h.lvl];
    if (!c || !canAfford(c)) return false;
    pay(c); h.lvl += 1; h.flash = 1;
    const hp = houseSpot(h);
    burst(hp.x, hp.z, 2, 18, 'dust');
    if (h.lvl === 1) { spawnTownsfolk(hp); toast(tr('t.family'), 'build'); } else toast(tr('t.cottageUp', { n: h.lvl }), 'build');
  } else if (kind === 'farm' || kind === 'lumber' || kind === 'quarry') {
    if (S.econ[kind] >= B.workers) return false;
    c = COSTS[kind](S.econ[kind] + 1);
    if (!canAfford(c)) return false;
    pay(c); S.econ[kind] += 1;
    syncWorkers();
    toast(tr('t.' + kind), 'build');
  } else if (kind === 'gate') {
    c = COSTS.gate[S.gate.lvl];
    if (!c || !canAfford(c)) return false;
    pay(c); S.gate.lvl += 1; S.gate.max = gateMax(); S.gate.hp = S.gate.max;
    burst(GATE_X, 0, 2.5, 24, 'dust');
    toast(tr(S.gate.lvl === 2 ? 't.gateStone' : 't.gateIron'), 'build');
  } else if (kind === 'guard') {
    if (S.guards >= B.guards) return false;
    c = COSTS.guard(S.guards);
    if (!canAfford(c)) return false;
    pay(c); S.guards += 1; syncGuards(true);
    toast(tr('t.guard'), 'build');
  } else return false;
  S.stats.built++;
  sfx('build');
  return true;
}

// ------------------------------------------------------------------ hooks set by main
let sfx = () => {};
export function setSfx(fn) { sfx = fn; }

// ------------------------------------------------------------------ feedback helpers
export function floatText(text, x, z, y, kind) {
  live.texts.push({ text, x, z, y, kind, t: 0, life: 1.6 });
}
export function toast(text, kind = 'info', sub = '', action = null) {
  const fn = typeof action === 'function' ? action : action?.onClick || null;
  live.toasts.push({ text, kind, sub, action: fn, t: 0, life: kind === 'elite' ? 6 : fn ? 4.8 : kind === 'info' || kind === 'moment' ? 2.8 : 3.2 });
  if (live.toasts.length > 4) live.toasts.shift();
}
// Speech is rare. Ambient chatter waits for the last bubble to finish and for a pause (longer in the quiet and scenic views);
// a reply to the player, a visitor or a happening passes `force` and is always heard.
let lastSayAt = 0;
export function say(v, text, life = 3.6, force = false) {
  const now = performance.now();
  if (!force && live.labStepping) return;   // the Lab's fixed-step advance stays deterministic: no wall-clock chatter
  if (!force) {
    const gap = scenic.mode === 'full' ? 6000 : scenic.mode === 'scenic' ? 24000 : 14000;
    if (now - lastSayAt < gap || live.bubbles.some((b) => b.t < b.life)) return;
    life = Math.min(life, 3.2);
  }
  lastSayAt = now;
  live.bubbles = force ? live.bubbles.filter((b) => b.who !== v) : [];
  live.bubbles.push({ who: v, text, t: 0, life, pri: force ? 1 : 0 });
  if (live.bubbles.length > 8) live.bubbles.splice(0, live.bubbles.length - 8);   // old murmurs are not worth keeping
}
export function burst(x, z, y, n, type, col) {
  for (let i = 0; i < n; i++) {
    const p = { type, x, z, y, vx: rand(-1, 1), vz: rand(-0.6, 0.6), vy: rand(0.5, 2), t: 0, life: rand(0.6, 1.2), s: rand(0.15, 0.35), col };
    if (type === 'spark') { p.vx = rand(-2, 2); p.vy = rand(1, 4); p.life = rand(0.3, 0.7); p.s = rand(0.05, 0.12); }
    if (type === 'chip') { p.vx = rand(-1.5, 1.5); p.vy = rand(1.5, 3); p.s = rand(0.06, 0.12); }
    if (type === 'dust') { p.vx = rand(-1.6, 1.6); p.vy = rand(0.1, 0.8); p.life = rand(0.7, 1.4); p.s = rand(0.25, 0.55); }
    if (type === 'magic') { p.vx = rand(-1.2, 1.2); p.vy = rand(-0.5, 1.5); p.life = rand(0.4, 0.9); p.s = rand(0.08, 0.18); }
    if (type === 'coin') { p.vx = rand(-1.2, 1.2); p.vy = rand(3, 5); p.life = 0.9; p.s = 0.14; }
    live.particles.push(p);
  }
  if (live.particles.length > 700) live.particles.splice(0, live.particles.length - 700);
}
function smoke(x, z, y, col = '#e9e2da', s = 0.3) {
  if (live.atmK < 1 && Math.random() > live.atmK) return;   // hurried time: fewer puffs per tick, same density per second
  live.particles.push({ type: 'smoke', x, z, y, vx: 0.12 + S.weather.wind * 0.25, vz: 0, vy: rand(0.22, 0.38), t: 0, life: rand(4.5, 6.5), s, col });
}

// ------------------------------------------------------------------ villagers
const CLOTHES = ['coral', 'sky', 'mustard', 'lavender', 'sage', 'rose', 'peach', 'teal'];
const SKINS = [PAL.skin, PAL.skin2, PAL.skin3, '#e8b896', '#9c6b55'];
const HAIRS = ['#6b4a3a', '#3e3040', '#c9925a', '#e0c08a', '#8a5a44', '#b7b1ad'];
let nameIdx = 0;
function newPerson(role, x, z) {
  const v = {
    id: nextId++, role, x, z, tx: x, tz: z, speed: rand(1.4, 1.8),
    phase: rand(0, 6), moving: false, facing: 1, seed: rand(0, 100),
    cloth: pick(CLOTHES), cloth2: rand() < 0.5 ? 'cream' : null, skin: pick(SKINS), hair: pick(HAIRS),
    hat: pick(['none', 'straw', 'hood', 'cap', 'kerchief']), tool: null, carry: null, action: null, actT: 0,
    state: 'idle', wait: rand(0.5, 3), ni: nameIdx++, h: rand(0.95, 1.08), visible: true,
  };
  if (role === 'farmer') { v.hat = 'straw'; v.tool = 'hoe'; v.cloth = pick(['sage', 'mustard', 'wheat']); }
  if (role === 'woodcutter') { v.tool = 'axe'; v.hat = 'cap'; v.capc = 'coral'; v.cloth = pick(['wood', 'coral', 'sage']); }
  if (role === 'miner') { v.tool = 'pick'; v.hat = 'minerHelm'; v.cloth = pick(['stone2', 'sky', 'dirt']); v.cloth2 = 'wood2'; }
  if (role === 'smith') { v.tool = 'hammer'; v.hat = 'none'; v.cloth = 'stoneDark'; v.cloth2 = 'woodDark'; }
  if (role === 'lamplighter') { v.tool = 'lantern'; v.hat = 'hood'; v.cloth = 'lavender'; }
  if (role === 'townsfolk' && rand() < 0.15) { v.h = 0.7; v.speed = 2.2; v.child = true; v.hat = 'none'; }
  else if (role === 'townsfolk' && rand() < 0.14) { v.elder = true; v.h = 0.92; v.speed = 0.95; v.hair = pick(['#d8d2cc', '#c9c3c0', '#e6e0da']); v.hat = pick(['none', 'kerchief']); v.tool = 'cane'; }
  return v;
}
function syncWorkers() {
  const want = { farmer: S.econ.farm, woodcutter: S.econ.lumber, miner: S.econ.quarry, smith: 1, lamplighter: 1 };
  for (const role of Object.keys(want)) {
    const have = live.villagers.filter((v) => v.role === role);
    for (let i = have.length; i < want[role]; i++) {
      const h = S.houses.find((x) => x.lvl > 0);
      const home = h ? houseSpot(h) : { x: 12, z: 3 };
      const v = newPerson(role, home.x + rand(-1, 1), home.z - 0.6);
      live.villagers.push(v);
    }
  }
}
function spawnTownsfolk(house, n = 1) {
  for (let i = 0; i < n; i++) {
    const v = newPerson('townsfolk', house.x - 0.9, house.z - 0.5);
    v.emerge = 0.6;
    live.villagers.push(v);
    burst(v.x, v.z, 0.6, 4, 'dust');
  }
}
function syncGuards(fromCastle = false) {
  while (live.guards.length < S.guards) {
    const i = live.guards.length;
    const post = { x: GATE_X + 2.4 + (i % 2) * 1.2, z: roadZ(GATE_X + 2) + [-0.9, 0.9, -1.8, 1.8, 0][i % 5] };
    const g = newPerson('guard', fromCastle ? CORE_X + 3 : post.x, fromCastle ? 0 : post.z);
    Object.assign(g, { hat: 'helm', tool: 'spear', shield: 'sky', cloth: 'roofBlue', cloth2: 'cream', plume: pick(['coral', 'mustard', 'rose']), post, hp: 70, max: 70, cd: 0, speed: 2.2, h: 1.05 });
    live.guards.push(g);
  }
}

function moveToward(v, tx, tz, dt) {
  const dx = tx - v.x, dz = tz - v.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.08) { v.moving = false; return true; }
  const st = Math.min(d, v.speed * dt);
  v.x += (dx / d) * st; v.z += (dz / d) * st;
  v.moving = true;
  v.phase += dt * v.speed * 5.5;
  if (Math.abs(dx) > 0.02) v.facing = dx > 0 ? 1 : -1;
  return false;
}
// walk via the road: villagers step onto the road, travel, then step off
export function pathTo(v, tx, tz) {
  v.path = [];
  if (Math.abs(tx - v.x) > 2.5) {
    v.path.push([v.x, roadZ(v.x) + (v.z > 0 ? 0.4 : -0.4)]);
    v.path.push([tx, roadZ(tx) + (tz > 0 ? 0.4 : -0.4)]);
  }
  v.path.push([tx, tz]);
}
function followPath(v, dt) {
  if (!v.path || !v.path.length) { v.moving = false; return true; }
  const [tx, tz] = v.path[0];
  if (moveToward(v, tx, tz, dt)) v.path.shift();
  return !v.path.length;
}

const threatInside = () => live.enemies.some((e) => e.x < GATE_X - 4 && e.hp > 0);
const isWorkerRole = (r) => r === 'farmer' || r === 'woodcutter' || r === 'miner';

function updateVillager(v, dt) {
  v.actT += dt;
  if (v.emerge > 0) v.emerge -= dt;
  // townsfolk shelter indoors on a breach; harvesters only dodge enemies right next to them
  const danger = isWorkerRole(v.role)
    ? live.enemies.some((e) => e.hp > 0 && Math.hypot(e.x - v.x, e.z - v.z) < 6.5)
    : threatInside();
  if (danger && v.role !== 'guard') {
    if (v.state !== 'flee') {
      const h = nearestHouse(v.x);
      if (v.tree) { v.tree.claimed = false; v.tree = null; }
      v.carry = null;
      v.state = 'flee'; v.speed *= 1.6; pathTo(v, h.x - 0.9, h.z - 0.4); v.action = null;
      if (Math.random() < 0.3) say(v, pick(tl('hide')));
    }
    if (followPath(v, dt)) v.visible = false;
    return;
  } else if (v.state === 'flee') {
    v.state = 'idle'; v.visible = true; v.speed /= 1.6; v.wait = rand(0.5, 2);
  }
  const night = isNight();
  if (v.job) { crewAI(v, dt, night); return; }
  switch (v.role) {
    case 'farmer': farmerAI(v, dt); break;
    case 'woodcutter': cutterAI(v, dt); break;
    case 'miner': minerAI(v, dt); break;
    case 'smith': smithAI(v, dt); break;
    case 'lamplighter': lampAI(v, dt, night); break;
    default: folkAI(v, dt, night);
  }
}
function nearestHouse(x) {
  let best = null, bd = 1e9;
  for (const h of S.houses) {
    if (h.lvl <= 0) continue;
    const hs = houseSpot(h);
    if (Math.abs(hs.x - x) < bd) { bd = Math.abs(hs.x - x); best = hs; }
  }
  return best || { x: CORE_X + 2, z: 0 };
}
// the working citizens (crew.js) live on top of the villagers; this is everything they may touch
function spawnFolk() {
  const hs = S.houses.filter((h) => h.lvl > 0);
  const h = hs.length ? houseSpot(pick(hs)) : { x: 12, z: 3.4 };
  const v = newPerson('townsfolk', h.x - 0.9, h.z - 0.5);
  v.emerge = 0.6; live.villagers.push(v);
  return v;
}
bindCrew({ live, S, PAL, pathTo, followPath, burst, say, siteAt, roadZ, GATE_X, CORE_X, nearestHouse, spawnFolk, celebFocusX, onScreen: (x) => onScreenX(x, 2) });
function farmerAI(v, dt) {
  const fi = v.id % 2 ? SITES.field1 : SITES.field2;
  if (v.state === 'idle') { v.state = 'go'; pathTo(v, rand(fi.x0 + 0.5, fi.x1 - 0.5), rand(fi.z1 + 0.6, fi.z0 - 0.4)); v.work = 0; }
  else if (v.state === 'go') { if (followPath(v, dt)) { v.state = 'tend'; v.wait = rand(2.5, 4); v.action = 'hoe'; } }
  else if (v.state === 'tend') {
    v.wait -= dt;
    if (Math.random() < dt * 2) burst(v.x + v.facing * 0.4, v.z, 0.1, 1, 'dust', PAL.dirt);
    if (v.wait <= 0) {
      v.action = null; v.work += 1;
      if (Math.random() < 0.45) feedScatter(v.x, v.z);
      if (v.work >= 3) { const gr = siteAt('granary'); v.state = 'haul'; v.carry = 'sack'; pathTo(v, gr.x - 1.2, gr.z - 1.0); }
      else { v.state = 'go'; pathTo(v, rand(fi.x0 + 0.5, fi.x1 - 0.5), rand(fi.z1 + 0.6, fi.z0 - 0.4)); }
    }
  } else if (v.state === 'haul') {
    if (followPath(v, dt)) { v.carry = null; earn('gold', 12 * B.farm, v.x, v.z, 1.8); burst(v.x, v.z, 1.2, 5, 'coin'); sfx('coin'); v.state = 'idle'; }
  }
}
function cutterAI(v, dt) {
  if (v.state === 'idle') {
    // release claims left behind by woodcutters who ran indoors mid-job
    for (const g of groveTrees) if (g.claimed && !live.villagers.some((o) => o.tree === g && (o.state === 'go' || o.state === 'chop'))) g.claimed = false;
    const t = groveTrees.filter((t) => t.growth >= 1 && !t.claimed).sort((a, b) => Math.abs(a.x - v.x) - Math.abs(b.x - v.x))[0];
    if (!t) { v.wait = (v.wait || 0) - dt; if (v.wait <= 0) { const lp = siteAt('logpile'); pathTo(v, lp.x + rand(-1, 1), lp.z - 0.6); v.state = 'loiter'; v.wait = 3; } return; }
    t.claimed = true; v.tree = t; v.state = 'go';
    const gs = groveSpot(t);
    pathTo(v, gs.x + (gs.x > v.x ? -0.9 : 0.9), gs.z - 0.3);
  } else if (v.state === 'loiter') { if (followPath(v, dt)) { v.wait -= dt; if (v.wait <= 0) v.state = 'idle'; } }
  else if (v.state === 'go') { if (followPath(v, dt)) { v.state = 'chop'; v.wait = 4.2; v.action = 'chop'; v.facing = v.tree.x > v.x ? 1 : -1; } }
  else if (v.state === 'chop') {
    v.wait -= dt;
    const gs = groveSpot(v.tree);
    if (Math.sin(v.actT * 9) > 0.95) { burst(gs.x, gs.z, 0.8, 1, 'chip', PAL.road); if (Math.random() < 0.3) sfx('chop'); }
    if (v.wait <= 0) {
      v.action = null; v.tree.fall = 0.001; v.tree.growth = 0; v.tree.claimed = false; v.tree.fallDir = v.facing;
      const lp = siteAt('logpile');
      v.state = 'haul'; v.carry = 'log'; pathTo(v, lp.x + 0.8, lp.z - 0.7);
    }
  } else if (v.state === 'haul') {
    if (followPath(v, dt)) { v.carry = null; earn('wood', 8 * B.wood, v.x, v.z, 1.8); v.state = 'idle'; v.wait = 1; }
  }
}
function minerAI(v, dt) {
  const m = siteAt('mine'), sp = siteAt('stonepile');
  if (v.state === 'idle') { v.state = 'go'; pathTo(v, m.x - 1.1, m.z - 0.3); }
  else if (v.state === 'go') {
    if (followPath(v, dt)) { v.state = 'mine'; v.action = 'pick'; v.facing = 1; v.wait = rand(2.2, 3.4); }
  } else if (v.state === 'mine') {
    v.wait -= dt;
    if (Math.sin(v.actT * 9) > 0.96) burst(v.x + 0.5, v.z - 0.2, 0.45, 2, 'chip', PAL.stone);
    if (v.wait <= 0) { v.action = null; v.state = 'inside'; v.visible = false; v.wait = rand(4.5, 6.5); }
  } else if (v.state === 'inside') {
    v.wait -= dt;
    if (v.wait <= 0) { v.visible = true; v.carry = 'ore'; v.state = 'haul'; pathTo(v, sp.x - 0.8, sp.z - 0.6); burst(m.x, m.z, 0.5, 3, 'dust'); }
  } else if (v.state === 'haul') {
    if (followPath(v, dt)) { v.carry = null; earn('stone', 7.5 * B.stone, v.x, v.z, 1.8); v.state = 'idle'; }
  }
}
function smithAI(v, dt) {
  const f = siteAt('forge');
  if (v.state === 'idle') { v.state = 'go'; pathTo(v, f.x + 1.8, f.z - 0.75); }
  else if (v.state === 'go') { if (followPath(v, dt)) { v.state = 'work'; v.action = 'hammer'; v.facing = -1; } }
  else if (v.state === 'work') {
    // GPU drives the forge: faster hammering + sparks (cosmetic)
    v.actT += dt * tele.s.gpu * 1.5;
    if (Math.sin(v.actT * 9) > 0.97) { burst(f.x + 1.15, f.z - 0.56, 0.6, 2 + Math.round(tele.s.gpu * 5), 'spark', PAL.emberHot); }
    if (Math.random() < dt * 0.02) { v.state = 'idle'; v.action = null; }
  }
}
function lampAI(v, dt, night) {
  const dusk = S.day > 0.74 && S.day < 0.95;
  if (dusk && live.lampsLit < LAMPS.length) {
    const lampX = LAMPS[live.lampsLit];
    if (v.state !== 'lighting') { v.state = 'lighting'; v.visible = true; pathTo(v, lampX - 0.4, -1.1); }
    if (followPath(v, dt)) { live.lampsLit++; burst(lampX + 0.35, -1.45, 1.9, 5, 'spark', PAL.emberHot); v.state = 'lit'; }
    return;
  }
  if (S.day > 0.24 && S.day < 0.7) live.lampsLit = 0;
  if (v.state === 'lighting' || v.state === 'lit') { v.state = 'idle'; v.wait = 1; }
  folkAI(v, dt, night);
}
const SPOTS = () => {
  const gr = siteAt('granary'), wl = siteAt('well'), market = projSpot(projDef('market'));
  const stalls = projLvl('market') > 0 ? [[market.x - 1.35, market.z - 0.89], [market.x + 1.35, market.z - 0.92]] : [];
  return [ ...stalls,
    [wl.x + 0.9, wl.z + 0.2], [wl.x - 1.0, wl.z - 0.1], [22.5, -0.9], [14, -1.0], [29, 1.2],
    [CORE_X + 6, -1.2], [gr.x - 1.5, gr.z - 1.2], [37, -1.1], [43.5, -1.5],
  ];
};
function folkAI(v, dt, night) {
  if (v.state === 'idle') {
    v.wait -= dt;
    if (v.wait <= 0) {
      const fx = celebEffect();
      if (fx && Math.random() < 0.72) {
        const px = celebFocusX();
        v.state = 'walk'; pathTo(v, px + rand(-3.5, 3.5), roadZ(px) + rand(-1.2, 0.8)); return;
      }
      if (night && Math.random() < 0.5) { const h = nearestHouse(v.x); v.state = 'home'; pathTo(v, h.x - 0.9, h.z - 0.4); return; }
      if (Math.random() < 0.22) {
        const bp = siteAt('barn');
        if (bp) { v.state = 'walk'; pathTo(v, bp.x + rand(-2.2, 2.2), bp.z + rand(0.6, 1.4)); return; }
      }
      const [x, z] = pick(SPOTS());
      v.state = 'walk'; pathTo(v, x + rand(-0.6, 0.6), z + rand(-0.3, 0.3));
    }
  } else if (v.state === 'walk') {
    if (followPath(v, dt)) { v.state = 'idle'; v.wait = rand(2, 6); if (Math.random() < 0.3) v.facing *= -1; }
  } else if (v.state === 'home') {
    if (followPath(v, dt)) { v.visible = false; v.state = 'asleep'; v.wait = rand(6, 18); }
  } else if (v.state === 'asleep') {
    v.wait -= dt;
    if (v.wait <= 0 && (!night || Math.random() < 0.2)) { v.visible = true; v.state = 'idle'; v.wait = rand(0.5, 2); }
  } else if (v.state === 'leave') {
    if (followPath(v, dt)) v.dead = true;
  }
}

// ------------------------------------------------------------------ guards
function updateGuard(g, dt) {
  g.actT += dt;
  if (g.cd > 0) g.cd -= dt;
  if (g.hp <= 0 || g.state === 'ko') {
    // knocked out: walk back to the castle, recover, then return to the post
    if (g.state !== 'ko') { g.state = 'ko'; g.hp = 0; g.speed = 1.4; pathTo(g, CORE_X + 4, 0.4); g.action = null; say(g, pick(tl('ko'))); }
    if (followPath(g, dt)) {
      g.hp = Math.min(g.max, g.hp + dt * 12);
      if (g.hp >= g.max) { g.state = 'return'; g.speed = 2.2; pathTo(g, g.post.x, g.post.z); }
    }
    return;
  }
  if (g.state === 'return') { if (!followPath(g, dt)) return; g.state = 'patrol'; }
  // nearest enemy close to the post
  let tgt = null, bd = 1e9;
  for (const e of live.enemies) {
    if (e.hp <= 0 || e.kind === 'wyrm') continue;
    const d = Math.abs(e.x - g.post.x);
    if (e.x < g.post.x + 4.5 && e.x > GATE_X - 3 && d < bd) { bd = d; tgt = e; }
  }
  if (tgt) {
    g.state = 'fight';
    const reach = 0.9 + tgt.size * 0.35;
    const dx = tgt.x - g.x;
    if (Math.abs(dx) > reach || Math.abs(tgt.z - g.z) > 0.9) { moveToward(g, tgt.x - reach * 0.9, tgt.z, dt); g.action = null; }
    else {
      g.moving = false; g.facing = dx > 0 ? 1 : -1; g.action = 'thrust';
      if (g.cd <= 0) { g.cd = 0.85; damage(tgt, 7 + S.gate.lvl * 2, 'guard'); sfx('hit'); }
    }
    g.hp = Math.min(g.max, g.hp + dt * 1.2);
  } else {
    g.action = null;
    g.hp = Math.min(g.max, g.hp + dt * 5);
    if (g.state !== 'patrol' || moveToward(g, g.patrolX ?? g.post.x, g.post.z, dt)) {
      g.state = 'patrol';
      if (!g.moving) { g.wait = (g.wait || 0) - dt; if (g.wait <= 0) { g.patrolX = g.post.x + rand(-1.2, 1.6); g.wait = rand(2, 5); } }
    }
  }
}

// ------------------------------------------------------------------ enemies
const BASE = {
  slime: { hp: 20, speed: 1.35, dmg: 3, size: 0.8, color: '#9b86b4' },
  imp: { hp: 30, speed: 1.6, dmg: 4, size: 1.05 },
  boar: { hp: 36, speed: 2.5, dmg: 5, size: 1.0 },
  brute: { hp: 0, speed: 0.95, dmg: 9, size: 1.9, aura: PAL.ember, label: 'Ember Brute', src: 'CPU' },
  wyrm: { hp: 0, speed: 1.7, dmg: 7, size: 1.6, aura: '#cdb8f0', label: 'Prism Wyrm', src: 'GPU' },
  golem: { hp: 0, speed: 0.8, dmg: 10, size: 1.9, aura: PAL.core, label: 'Rubble Golem', src: 'Disk' },
  wraith: { hp: 0, speed: 1.25, dmg: 7, size: 1.6, aura: PAL.mist, label: 'Fog Wraith', src: 'RAM' },
  champion: { hp: 0, speed: 1.05, dmg: 12, size: 1.75, aura: PAL.gloom, label: 'Gloom Champion', src: '' },
  ...MOB_BASE,   // the Rift Packs' foes
};
// Difficulty and bounties level off at wave 60: past that, variety comes from elites and
// champions, not from ever-bigger numbers (a kingdom left running for days stays healthy).
export const WAVE_CAP = 60;
export function waveScale(w = S.wave) { w = Math.min(w, WAVE_CAP); return 1 + w * 0.14 + Math.max(0, w - 20) * 0.05; }

// Which machine resource is pushing hardest, and how hard (0..1)?
export function pressure() {
  const sl = tele.slow;
  const sev = {
    brute: invLerp(0.55, 0.97, sl.cpu),
    wyrm: invLerp(0.5, 0.95, sl.gpu),
    golem: invLerp(0.45, 0.92, sl.disk),
    wraith: invLerp(0.78, 0.96, sl.ram),
  };
  let best = null, bv = 0;
  for (const k in sev) if (sev[k] > bv) { bv = sev[k]; best = k; }
  return { kind: best, sev: bv, all: sev };
}

function planWave() {
  S.wave += 1;
  const w = S.wave;
  const sc = waveScale(w);
  const n = Math.min(7, 3 + Math.floor(w / 4));
  const pool = wavePool(w);   // the Rift's current world decides who comes through
  const q = [];
  const pr = pressure();
  let elite = null;
  if (pr.kind && pr.sev > 0.05 && live.eliteCooldown <= 0) {
    // Heavy workload => ONE stronger elite replaces two small foes (never more units)
    const rank = 1 + Math.min(2, Math.floor(pr.sev * 3));
    // name the real process behind the load (information only: the reward never changes)
    elite = { kind: pr.kind, rank, sev: pr.sev, culprit: culprit(KIND_RES[pr.kind])?.name || '' };
    live.eliteCooldown = 1; // at most one elite every other wave
  } else live.eliteCooldown = Math.max(0, live.eliteCooldown - 1);
  const smalls = elite ? Math.max(1, n - 2) : n;
  for (let i = 0; i < smalls; i++) q.push({ kind: pick(pool), hp: 0, delay: 1.3 });
  if (elite) {
    const hp = 26 * sc * (2.4 + elite.rank * 0.6);
    q.splice(Math.floor(q.length / 2), 0, { kind: elite.kind, rank: elite.rank, hp, delay: 2.2, sev: elite.sev, culprit: elite.culprit });
  }
  if (w % 10 === 0) q.push({ kind: 'champion', rank: 3, hp: 26 * sc * 9, delay: 3, boss: true });
  // fixed bounty pool per wave, split by HP share (load never changes earnings)
  let tot = 0;
  for (const s of q) { if (!s.hp) s.hp = BASE[s.kind].hp * sc; tot += s.hp; }
  const pool$ = 12 + Math.min(w, WAVE_CAP) * 1.6 + (w % 10 === 0 ? 45 : 0);
  for (const s of q) s.bounty = (s.hp / tot) * pool$;
  live.spawnQueue.push(...q);
  live.riftPulse = 1;
  S.stats.waves++;
  if (elite) {
    const b = BASE[elite.kind];
    const val = { brute: tele.slow.cpu, wyrm: tele.slow.gpu, golem: tele.slow.disk, wraith: tele.slow.ram }[elite.kind];
    const who = elite.culprit;
    toast(tr('t.elite', { name: tr('foe.' + elite.kind), r: 'I'.repeat(elite.rank) }), 'elite',
      who ? tr('t.elite.who', { name: who, src: b.src, p: Math.round(val * 100) }) : tr('t.elite.sub', { src: b.src, p: Math.round(val * 100) }));
    note('elite', elite.kind, who);
    sfx('horn');
  } else if (w % 10 === 0) {
    toast(tr('t.champion'), 'elite', tr('t.champion.sub', { n: w }));
    sfx('horn');
  }
}
function spawnEnemy(s) {
  const b = BASE[s.kind];
  const e = {
    id: nextId++, kind: s.kind, x: RIFT_X - 1, z: roadZ(RIFT_X) + rand(-0.8, 0.8), lane: rand(-0.9, 0.9),
    hp: s.hp, max: s.hp, speed: b.speed * rand(0.9, 1.1), dmg: b.dmg * (s.rank ? 1 + s.rank * 0.5 : 1) * (1 + Math.min(S.wave, WAVE_CAP) * 0.04),
    size: b.size * (s.rank ? 0.85 + s.rank * 0.18 : 1), rank: s.rank || 0, auraColor: b.aura || PAL.gloom,
    bounty: s.bounty, facing: -1, phase: rand(0, 6), hit: 0, atk: 0, cd: rand(0, 1), seed: rand(0, 10),
    alt: s.kind === 'wyrm' ? 3.2 : 0, spawnT: 0, culprit: s.culprit || '', color: s.kind === 'slime' ? pick(['#9b86b4', '#86a9a2', '#b48aa0']) : null, boss: s.boss,
  };
  live.enemies.push(e);
  burst(e.x, e.z, 1.2, s.rank ? 22 : 8, 'magic', packDef().a);
  if (s.rank) cam_focus(e.x);
}
// Visual Lab: put one foe of a given kind on the road (never used by the game itself)
export function debugSpawn(kind, rank = 0) {
  if (!BASE[kind]) return false;
  spawnEnemy({ kind, hp: Math.max(40, BASE[kind].hp || 0) * 6, bounty: 1, rank, boss: kind === 'champion' });
  return true;
}
export const MOB_KINDS = () => Object.keys(BASE);
export const MOB_SIZE = (k) => BASE[k]?.size;
let cam_focus = () => {};
export function setFocusHook(fn) { cam_focus = fn; }

const shake = (v) => { cam.shake = Math.max(cam.shake, v); };
const KNOCK = { arrow: 0.1, bolt: 0.35, smite: 1.1, guard: 0.18, core: 0.3 };
export function damage(e, amt, src) {
  if (e.hp <= 0) return;
  e.hp -= amt; e.hit = 1;
  // a comic impact star where it landed; arrows are small, bolts and smites are big, elites get gold
  if (live.bolts.length < 24) live.bolts.push({ x: e.x, z: e.z, y: (e.alt || 0) + e.size * 0.62, t: 0, life: src === 'smite' ? 0.32 : 0.22, r: src === 'arrow' ? 0.22 : src === 'guard' ? 0.3 : 0.45, big: src === 'smite' || src === 'bolt', rot: Math.random() * 6, pop: true, col: src === 'bolt' ? '#efe4ff' : src === 'smite' ? PAL.coreHot : e.rank ? PAL.gold : PAL.cream });
  // a little knockback sells the hit; elites barely budge
  e.x = Math.min(RIFT_X - 1, e.x + (KNOCK[src] || 0) / (e.rank ? 3 : 1));
  if (e.hp <= 0) kill(e, src);
}
function kill(e, src) {
  e.hp = 0; e.dieT = 0;
  S.stats.kills++;
  recordKill(e.kind);
  if (e.rank) S.stats.elites++;
  earn('gold', e.bounty, e.x, e.z, e.alt + e.size * 1.3);
  burst(e.x, e.z, e.alt + 0.6, e.rank ? 26 : 10, 'magic', e.rank ? e.auraColor : PAL.lavender);
  burst(e.x, e.z, e.alt + 0.8, Math.min(8, 2 + Math.round(e.bounty / 4)), 'coin');
  sfx(e.rank ? 'bigdeath' : 'pop');
  if (e.rank) { toast(tr('t.vanquished', { name: tr('foe.' + e.kind) }), 'win'); shake(0.55); }
  // the foe's light drifts home to the Core
  for (let i = 0; i < (e.rank ? 4 : 1); i++) live.particles.push({ type: 'wisp', x: e.x, z: e.z, y: e.alt + e.size * 0.7, vx: 0, vz: 0, vy: 0, t: 0, life: 9, s: e.rank ? 0.2 : 0.13, col: e.rank ? e.auraColor : PAL.core, sp: 6 + i * 1.5 + Math.random() * 3, wob: Math.random() * 6 });
}

function updateEnemy(e, dt) {
  e.spawnT += dt;
  if (e.hit > 0) e.hit = Math.max(0, e.hit - dt * 5);
  if (e.atk > 0) e.atk = Math.max(0, e.atk - dt * 2.2);
  if (e.hp <= 0) { e.dieT += dt; return; }
  if (e.cd > 0) e.cd -= dt;
  // blockers: guards in front of the gate, the gate, then the Core
  let blockX = null, blocker = null;
  const guard = live.guards.find((g) => g.hp > 0 && g.x < e.x + 0.2 && e.x - g.x < 0.9 + e.size * 0.4 && Math.abs(g.z - e.z) < 1.2);
  if (guard && e.kind !== 'wyrm') { blocker = guard; blockX = guard.x + 0.6 + e.size * 0.3; }
  else if (S.gate.hp > 0 && e.x > GATE_X) { blocker = 'gate'; blockX = GATE_X + 1.2 + e.size * 0.35 + (e.id % 3) * 0.35; }
  else if (e.x <= GATE_X + 0.5) { blocker = 'core'; blockX = CORE_X + 5 + (e.id % 3) * 0.6; }
  const zt = roadZ(e.x) + e.lane * 0.9;
  if (blockX != null && e.x <= blockX + 0.05) {
    e.facing = -1;
    if (e.cd <= 0) {
      e.cd = e.rank ? 1.4 : 1.0; e.atk = 1;
      if (blocker === 'gate') { S.gate.hp = Math.max(0, S.gate.hp - e.dmg); burst(GATE_X + 0.8, e.z, 1, 3, 'chip', S.gate.lvl >= 2 ? PAL.stone : PAL.wood); sfx('thud');
        if (S.gate.hp <= 0) { toast(tr('t.gateFell'), 'danger'); burst(GATE_X, 0, 1.5, 30, 'dust'); sfx('crash'); shake(0.7); } }
      else if (blocker === 'core') { S.core.hp = Math.max(0, S.core.hp - e.dmg); }
      else if (blocker && blocker.hp > 0) { blocker.hp -= e.dmg * 0.8; blocker.hit = 1; }
    }
    e.moving = false;
  } else {
    e.x -= e.speed * dt * (e.x > GATE_X && e.x < GATE_X + 9 ? B.slow : 1);
    e.z = lerp(e.z, zt, 1 - Math.exp(-dt * 2));
    e.phase += dt * e.speed * 4.5;
    e.moving = true;
  }
  if (e.kind === 'wyrm') e.alt = 3 + Math.sin(e.phase * 0.6) * 0.4;
  else if (MOTION[e.kind]) MOTION[e.kind](e, dt);
  if (e.rank && Math.random() < dt * 6) live.particles.push({ type: e.kind === 'brute' ? 'ember' : 'magic', x: e.x + rand(-0.4, 0.4), z: e.z, y: e.alt + rand(0.3, e.size), vx: rand(-0.3, 0.3), vz: 0, vy: rand(0.4, 1), t: 0, life: 1, s: rand(0.06, 0.12), col: e.auraColor });
}

// ------------------------------------------------------------------ towers & projectiles
const TOWER_STATS = {
  archer: [null, { dmg: 8, cd: 1.15, range: 15 }, { dmg: 13, cd: 0.95, range: 16.5 }, { dmg: 20, cd: 0.8, range: 18 }, { dmg: 28, cd: 0.72, range: 19.5 }, { dmg: 38, cd: 0.65, range: 21 }],
  mage: [null, { dmg: 18, cd: 2.4, range: 18, splash: 2.2 }, { dmg: 28, cd: 2.1, range: 19.5, splash: 2.6 }, { dmg: 42, cd: 1.8, range: 21, splash: 3 }, { dmg: 58, cd: 1.65, range: 22.5, splash: 3.4 }, { dmg: 78, cd: 1.5, range: 24, splash: 3.8 }],
};
export function towerStats(tw) { return tw.type ? TOWER_STATS[tw.type][tw.lvl] : null; }
export function towerHeight(tw) { return tw.type === 'archer' ? 3.0 + tw.lvl * 0.9 + 1.1 : 3.6 + tw.lvl + 2.8; }
function updateTower(tw, dt) {
  if (tw.flash > 0) tw.flash = Math.max(0, tw.flash - dt);
  if (!tw.type) return;
  const st = TOWER_STATS[tw.type][tw.lvl];
  tw.cd -= dt;
  if (tw.cd > 0) return;
  const tp = towerSpot(tw);
  // target: the alive enemy closest to the castle within range
  let tgt = null, bx = 1e9;
  for (const e of live.enemies) {
    if (e.hp <= 0 || e.spawnT < 0.6) continue;
    const d = Math.hypot(e.x - tp.x, (e.z - tp.z) * 0.5);
    if (d <= st.range && e.x < bx) { bx = e.x; tgt = e; }
  }
  if (!tgt) return;
  tw.cd = st.cd * B.reload;
  // Lantern Ink paints the galleries in the fullscreen projection, where a height of 1 shows as cos(pitch) of a unit on screen
  const y0 = towerHeight(tw) * (tw.type === 'archer' ? 0.82 : 0.9) * (LANTERN && cam.perspective ? 1 / LIFT : 1);
  if (tw.type === 'archer') {
    live.projectiles.push({ kind: 'arrow', x0: tp.x, z0: tp.z, y0, tgt, u: 0, dur: 0.45 + Math.abs(tgt.x - tp.x) * 0.025, dmg: st.dmg, x: tp.x, z: tp.z, y: y0, px: tp.x, py: y0, pz: tp.z });
    sfx('bow');
  } else {
    live.projectiles.push({ kind: 'bolt', x0: tp.x, z0: tp.z, y0, tgt, u: 0, dur: 0.75 + Math.abs(tgt.x - tp.x) * 0.02, dmg: st.dmg, splash: st.splash, x: tp.x, z: tp.z, y: y0, px: tp.x, py: y0, pz: tp.z });
    burst(tp.x, tp.z, y0, 6, 'magic', PAL.lavender);
    sfx('zap');
  }
}
function updateProjectile(p, dt) {
  p.u += dt / p.dur;
  const t = p.tgt;
  const tx = t.x, tz = t.z, ty = (t.alt || 0) + t.size * 0.6;
  const u = Math.min(1, p.u);
  p.px = p.x; p.py = p.y; p.pz = p.z;
  p.x = lerp(p.x0, tx, u);
  p.z = lerp(p.z0, tz, u);
  const arc = p.kind === 'arrow' ? Math.sin(u * Math.PI) * (1.5 + Math.abs(tx - p.x0) * 0.12) : Math.sin(u * Math.PI) * 0.8;
  p.y = lerp(p.y0, ty, u) + arc;
  if (p.kind === 'bolt' && Math.random() < 0.6) live.particles.push({ type: 'magic', x: p.x, z: p.z, y: p.y, vx: 0, vz: 0, vy: 0.2, t: 0, life: 0.5, s: 0.12, col: PAL.lavender });
  if (p.u >= 1) {
    p.done = true;
    if (p.kind === 'arrow') { if (t.hp > 0) damage(t, p.dmg, 'arrow'); burst(tx, tz, ty, 2, 'chip', PAL.cream); }
    else {
      for (const e of live.enemies) if (e.hp > 0 && Math.hypot(e.x - tx, e.z - tz) < p.splash) damage(e, e === t ? p.dmg : p.dmg * 0.5, 'bolt');
      burst(tx, tz, ty, 14, 'magic', '#e6d4ff');
      live.bolts.push({ x: tx, z: tz, y: ty, t: 0, life: 0.35, r: p.splash });
    }
  }
}

// Royal Smite: the player's optional active power
export function smite(e) {
  if (S.smiteCd > 0 || !e || e.hp <= 0) return false;
  S.smiteCd = 9;
  shake(0.5);
  const amt = 70 * waveScale();
  live.bolts.push({ x: e.x, z: e.z, y: 0, t: 0, life: 0.5, r: 2.4, lightning: true, seed: Math.random() * 100 });
  for (const o of live.enemies) if (o.hp > 0 && Math.hypot(o.x - e.x, o.z - e.z) < 2.4) damage(o, o === e ? amt : amt * 0.4, 'smite');
  burst(e.x, e.z, 1, 24, 'spark', PAL.coreHot);
  S.stats.smites++;
  sfx('thunder');
  return true;
}

// ------------------------------------------------------------------ ambient life driven by telemetry
const CART_GAP = 1.6;   // world units between cart centres (a cart is about 1.3 long)
// How many carts a loop can really run. Both stops are half a lap apart, so two carts settle half a lap apart, and a
// third only finds room at the mouth once each half of the loop holds more than two carts' spacing.
export const cartCap = (P) => (P >= CART_GAP * 4.2 ? 3 : P >= CART_GAP * 2 ? 2 : 1);
export function updateCarts(dt, disk) {
  const y = mineYard(), P = y.perim, half = P / 2;
  const want = Math.max(1, Math.min(disk > 0.62 ? 3 : disk > 0.25 ? 2 : 1, cartCap(P)));
  const speed = 0.8 + disk * 2.2, dwell = lerp(1.5, 0.55, disk);
  const carts = live.carts;
  for (const c of carts) {   // carts from an older layout (or an older build) join the loop where they stand
    if (!c.id) c.id = nextId++;
    if (c.yardKey !== y) { c.s = c.s != null && Number.isFinite(c.s) ? Math.min(c.s, P - 0.01) : (c.u != null ? clamp(c.u, 0, 1) * half : 0); c.yardKey = y; }
  }
  const gapAt = (s0) => carts.reduce((g, o) => Math.min(g, Math.abs(o.s - s0), P - Math.abs(o.s - s0)), P);
  live.cartAcc += dt * (0.25 + disk * 0.6);
  if (carts.length === 0) carts.push({ id: nextId++, s: 0, u: 0, x: y.mouth[0], z: y.mouth[1], dir: 1, speed, wait: dwell, load: false, phase: 0, keepAlive: true, atMouth: true, yardKey: y });
  else if (carts.length < want && live.cartAcc > 1.2 && gapAt(0) >= CART_GAP) {
    live.cartAcc = 0;
    carts.push({ id: nextId++, s: 0, u: 0, x: y.mouth[0], z: y.mouth[1], dir: 1, speed, wait: dwell, load: false, phase: 0, keepAlive: false, atMouth: true, yardKey: y });
    burst(y.mouth[0], y.mouth[1] - 0.2, 0.5, 4, 'dust');
  }
  // the cart ahead of each one round the loop: no one runs into it
  const order = carts.slice().sort((p, q) => p.s - q.s);
  const ahead = new Map(order.map((c, i) => [c, order[(i + 1) % order.length]]));
  for (const c of order) {
    c.speed = speed;
    if (c.wait > 0) {
      c.wait -= dt;
      if (c.wait <= 0) {
        if (c.atMouth) {
          // a cart the yard no longer needs stays in the mine; the rest leave loaded
          if (carts.length > want && !c.keepAlive && c !== carts[0]) { c.done = true; continue; }
          c.atMouth = false; c.load = true;
        } else c.load = false;
      }
    } else {
      const nx = ahead.get(c), room = nx === c ? P : ((nx.s - c.s + P) % P) - CART_GAP;
      let step = Math.max(0, Math.min(speed * dt, room));
      const stop = c.s < half ? half : P;   // the tipple, then the mouth
      if (c.s + step >= stop) {
        step = stop - c.s; c.wait = dwell;
        if (stop === P) c.atMouth = true;
        else { const L = y.tipple; burst(L[0], L[1], 0.4, 3, 'dust'); }
      }
      c.s = (c.s + step) % P;
      c.phase += step * 3;
    }
    const q = y.atS(c.s);
    c.x = q[0]; c.z = q[1]; c.u = c.s / P;
    if (Math.abs(q[2]) > 1e-4) c.dir = q[2] > 0 ? 1 : -1;
  }
  live.carts = carts.filter((c) => !c.done);
}
function updateAmbient(dt) {
  const s = tele.s;
  // CPU: windmill turns faster, Rift churns
  live.millAngle += dt * (0.25 + s.cpu * 4.5);
  live.riftPulse = Math.max(0, live.riftPulse - dt * 0.5);
  // Disk: ore carts run round the mine yard's loop (mineYard): loaded out of the mine mouth along the near side, tipped
  // at the stockpile, back round the far side empty. More storage activity: more carts and a quicker pace, never
  // closer together than CART_GAP, and every one on the rail.
  updateCarts(dt, s.disk);
  // Network: messenger birds cross the sky
  live.birdAcc += dt * (s.net * 1.6 + 0.02);
  if (live.birdAcc > 1 && live.birds.length < 14) {
    live.birdAcc = 0;
    const dir = Math.random() < 0.55 ? -1 : 1; // inbound vs outbound traffic
    const flock = 1 + (s.net > 0.6 ? randi(1, 3) : 0);
    const z = rand(-3, 5), y = rand(6, 9);
    for (let i = 0; i < flock; i++) live.birds.push({ x: dir < 0 ? 104 + i * 1.2 : -4 - i * 1.2, z: z + rand(-0.6, 0.6), y: y + rand(-0.6, 0.6), vx: dir * rand(5, 7) * (0.8 + s.net * 0.6), phase: rand(0, 6), letter: i === 0 && Math.random() < 0.5 });
  }
  for (const b of live.birds) { b.x += b.vx * dt; b.phase += dt * 12; b.y += Math.sin(b.phase * 0.2) * dt * 0.3; }
  live.birds = live.birds.filter((b) => b.x > -8 && b.x < 108);
  // RAM: fog creeps in under memory pressure
  live.fog = lerp(live.fog, smooth(invLerp(0.7, 0.95, s.ram)), 1 - Math.exp(-dt * 0.5));
  // GPU: forge chimney sparks (Workshop Ink keeps the forge's fire in its hearth: the chimney only smokes, vitals.js)
  live.sparksAcc += dt * (0.3 + s.gpu * 6);
  if (live.sparksAcc > 1 && WORKSHOP) live.sparksAcc = 0;
  if (live.sparksAcc > 1) {
    live.sparksAcc = 0;
    const fg = siteAt('forge');
    live.particles.push({ type: 'spark', x: fg.x + 0.9, z: fg.z + 0.1, y: 4.3, vx: rand(-0.4, 0.6), vz: 0, vy: rand(1, 2.5), t: 0, life: rand(0.6, 1.2), s: 0.08, col: PAL.emberHot });
  }
  // Processes: townsfolk come and go with process churn
  while (tele.procEvents.length) {
    const d = tele.procEvents.shift();
    const folk = live.villagers.filter((v) => v.role === 'townsfolk' && !v.job && !v.dead && v.state !== 'leave');
    const cap = 4 + S.houses.filter((h) => h.lvl > 0).length * 2;
    if (d > 0 && folk.length < cap) {
      const houses = S.houses.filter((h) => h.lvl > 0);
      if (houses.length) spawnTownsfolk(pick(houses), Math.min(2, d));
    } else if (d < 0 && folk.length > 2) {
      const v = pick(folk);
      const h = nearestHouse(v.x);
      v.state = 'leave'; pathTo(v, h.x - 0.9, h.z - 0.4);
    }
  }
  // grove regrowth (hearth chimney smoke is handled softly by vitals.js)
  for (const t of groveTrees) {
    if (t.fall > 0 && t.fall < 1) t.fall = Math.min(1, t.fall + dt * 1.2);
    if (t.growth < 1) { t.growth = Math.min(1, t.growth + dt / 40); if (t.growth > 0.05 && t.fall >= 1) t.fall = 0; }
  }
}
let cam_view = () => 'side';
export function setViewHook(fn) { cam_view = fn; }

// ------------------------------------------------------------------ weather & day
export const isNight = () => S.day < 0.21 || S.day > 0.83;
export function daylight() {
  // 0 night .. 1 noon (smooth)
  const d = S.day;
  return clamp(Math.sin((d - 0.22) / 0.62 * Math.PI) * 1.7, 0, 1);
}
function updateWeather(dt) {
  const w = S.weather;
  w.t -= dt;
  if (w.t <= 0) {
    const r = Math.random();
    // dramatic weather is rare: roughly one gale and one thunderstorm (a snow squall in winter) in an hour or two
    w.kind = r < 0.42 ? 'clear' : r < 0.66 ? 'clouds' : r < 0.84 ? 'rain' : r < 0.945 ? 'breeze' : r < 0.975 ? 'gale' : 'storm';
    w.t = w.kind === 'gale' || w.kind === 'storm' ? rand(45, 80) : rand(60, 120);
    if (w.kind === 'rain') toast(tr('t.rain'), 'info');
    else if (w.kind === 'gale') toast(tr('t.gale'), 'info');
    else if (w.kind === 'storm') toast(tr(season() === 3 ? 't.blizzard' : 't.storm'), 'moment', season() === 3 ? '' : tr('t.storm.sub'));
  }
  const wet = w.kind === 'rain' || w.kind === 'storm';
  w.rain = lerp(w.rain, wet ? 1 : 0, 1 - Math.exp(-dt * 0.3));
  w.storm = lerp(w.storm || 0, w.kind === 'storm' ? 1 : 0, 1 - Math.exp(-dt * 0.25));
  w.cloud = lerp(w.cloud, w.kind === 'clear' ? 0.2 : w.kind === 'breeze' ? 0.35 : w.kind === 'storm' ? 0.95 : w.kind === 'gale' ? 0.55 : 0.8, 1 - Math.exp(-dt * 0.2));
  w.wind = lerp(w.wind, w.kind === 'gale' ? 1.7 : w.kind === 'storm' ? 1.35 : w.kind === 'breeze' ? 1 : w.kind === 'rain' ? 0.6 : 0.3, 1 - Math.exp(-dt * 0.3));
  if (w.wind > 0.55 && Math.random() < dt * w.wind * 0.65 * live.atmK) {
    live.particles.push({ type: 'leaf', x: rand(-2, 100), z: rand(-5, 5), y: rand(4, 8), vx: rand(0.35, 0.85) * w.wind, vz: 0, vy: -0.2, t: 0, life: 7, s: 0.14, col: pick([PAL.autumn, PAL.blossom, PAL.mustard, PAL.grass]), ph: rand(0, 6) });
  }
}

// ------------------------------------------------------------------ steward (idle auto-builder)
let stewardT = 3;
function stewardThink(dt) {
  if (!S.steward) return;
  if (S.t - S.lastInput < 25) return;   // the player is actively playing: hands off
  stewardT -= dt;
  if (stewardT > 0) return;
  stewardT = 5;
  // score every option, then buy the first affordable among the top three
  // (so it saves up for towers instead of frittering timber on extras)
  const c = [];
  const towers = S.towers;
  const empty = towers.find((t) => !t.type);
  const built = towers.filter((t) => t.type);
  const mages = built.filter((t) => t.type === 'mage').length;
  const weak = S.gate.hp < S.gate.max * 0.55;
  if (S.econ.quarry < 1) c.push([100, 'quarry']);
  if (S.econ.lumber < 2) c.push([95, 'lumber']);
  if (S.econ.farm < 2) c.push([90, 'farm']);
  if (empty) c.push([84 - built.length * 5, 'tower', Object.assign(empty, { newType: mages < Math.floor(built.length / 2) ? 'mage' : 'archer' })]);
  if (S.guards < 2 || (weak && S.guards < B.guards)) c.push([72 - S.guards * 5 + (weak ? 14 : 0), 'guard']);
  if (S.gate.lvl < 5) c.push([38 + (weak ? 30 : 0) - S.gate.lvl * 4, 'gate']);
  const low = built.filter((t) => t.lvl < 5).sort((a, b) => a.lvl - b.lvl)[0];
  if (low) c.push([66 - low.lvl * 8, 'tower', low]);
  if (S.econ.quarry < Math.min(B.workers, 3 + projLvl('keep') * 2)) c.push([60 - S.econ.quarry * 6, 'quarry']);
  if (S.econ.farm < B.workers) c.push([56 - S.econ.farm * 6, 'farm']);
  if (S.econ.lumber < B.workers) c.push([54 - S.econ.lumber * 6, 'lumber']);
  const h = S.houses.find((h) => h.lvl === 0) || S.houses.filter((h) => h.lvl < 5).sort((a, b) => a.lvl - b.lvl)[0];
  if (h) c.push([55 - S.houses.filter((x) => x.lvl > 0).length * 3 - h.lvl * 5, 'house', h]);
  if (S.guards < B.guards) c.push([34 - S.guards * 4, 'guard']);
  if (S.stewardPlus) {
    // long-term goals once the basics are in place: the pinned project first, then the cheapest
    const basics = built.length >= 3 && S.econ.farm >= 3 && S.econ.quarry >= 2;
    const next = S.pin ? projDef(S.pin) : PROJECTS.filter((p) => projCost(p)).sort((a, b) => projCost(a).gold - projCost(b).gold)[0];
    if (basics && !S.build && next && projCost(next)) c.push([50, 'project', next.k]);
    // short of timber or stone for the next project (or general reserves) and rich in gold: trade at the Market
    const nc = next && projCost(next);
    if (basics && projLvl('market') && S.res.gold > ((nc?.gold || 0) + 3500)) {
      if ((nc?.wood || 200) > S.res.wood) c.push([52, 'trade', 'wood']);
      else if ((nc?.stone || 200) > S.res.stone) c.push([52, 'trade', 'stone']);
    }
    if (basics && !S.exp && S.res.gold > expCost().gold * 2) c.push([46, 'expedition']);
    // the Steward hosts at most one festival a season-week, the player may host more often
    if (basics && !festActive() && (!S.fest || S.t >= S.fest.start + S.dayLen * SEASON_DAYS) && S.res.gold > 20000) c.push([24, 'festival']);
  }
  c.sort((a, b) => b[0] - a[0]);
  for (const [, k, tgt] of c.slice(0, 6)) {
    if (k === 'trade') { if (trade(tgt)) { stewardT = 0.6; return; } continue; }
    if (k === 'project' || k === 'expedition' || k === 'festival') {
      const ok = k === 'project' ? startProject(tgt) : k === 'expedition' ? sendExpedition() : holdFestival();
      if (ok) { const last = live.toasts[live.toasts.length - 1]; last.text = tr('t.steward', { text: last.text }); last.kind = 'steward'; return; }
      continue;
    }
    if (act(k, tgt)) { const last = live.toasts[live.toasts.length - 1]; last.text = tr('t.steward', { text: last.text }); last.kind = 'steward'; return; }
  }
}

// ------------------------------------------------------------------ chatter
export function chatterFor(v) {
  const s = tele.s;
  const keys = [];
  if (live.enemies.some((e) => e.hp > 0 && e.x < 60)) keys.push('fight');
  if (s.cpu > 0.6) keys.push('cpu');
  if (s.gpu > 0.55) keys.push('gpu');
  if (s.disk > 0.45) keys.push('disk');
  if (s.net > 0.55) keys.push('net');
  if (s.ram > 0.8) keys.push('ram');
  if (isNight()) keys.push('night');
  if (!keys.length) keys.push('calm');
  if (v?.elder && Math.random() < 0.6) return pick(tl('elder'));
  if (v?.child && Math.random() < 0.6) return pick(tl('child'));
  return pick(tl(pick(keys)));
}

// ------------------------------------------------------------------ main update
export function update(dt) {
  S.t += dt;
  S.day = (S.day + dt / S.dayLen) % 1;
  if (S.smiteCd > 0) S.smiteCd = Math.max(0, S.smiteCd - dt);
  updateWeather(dt);
  // waves
  S.waveT -= dt;
  if (S.waveT <= 0) { planWave(); S.waveT = 24; if (projLvl('bell')) live.bellT = 3.5; }
  if (live.bellT > 0) live.bellT -= dt;
  if (live.spawnQueue.length) {
    const s = live.spawnQueue[0];
    s.delay -= dt;
    if (s.delay <= 0) { live.spawnQueue.shift(); if (live.enemies.filter((e) => e.hp > 0).length < 12) spawnEnemy(s); }
  }
  // house taxes (steady, load-independent)
  for (const h of S.houses) {
    if (h.lvl <= 0) continue;
    h.acc = (h.acc || 0) + dt * 0.18 * h.lvl * B.tax;
    if (h.acc >= 4) { h.acc -= 4; const hp = houseSpot(h); earn('gold', 4, hp.x, hp.z, 3.5); }
    if (h.flash > 0) h.flash = Math.max(0, h.flash - dt);
  }
  syncWorkers();
  syncGuards();
  syncCrew(dt);
  for (const v of live.villagers) updateVillager(v, dt);
  live.villagers = live.villagers.filter((v) => !v.dead);
  for (const g of live.guards) updateGuard(g, dt);
  for (const e of live.enemies) updateEnemy(e, dt);
  live.enemies = live.enemies.filter((e) => !(e.hp <= 0 && e.dieT > 0.5));
  for (const t of S.towers) updateTower(t, dt);
  for (const p of live.projectiles) updateProjectile(p, dt);
  live.projectiles = live.projectiles.filter((p) => !p.done);
  for (const b of live.bolts) b.t += dt;
  live.bolts = live.bolts.filter((b) => b.t < b.life);
  // gate repair between assaults (tournament knights speed repairs)
  const atGate = live.enemies.some((e) => e.hp > 0 && e.x > GATE_X - 0.5 && e.x < GATE_X + 3.5);
  const inside = live.enemies.some((e) => e.hp > 0 && e.x <= GATE_X - 0.5);
  const gReg = celebEffect()?.gateRegen || 1;
  if (!atGate && !(S.gate.hp <= 0 && inside)) S.gate.hp = Math.min(S.gate.max, S.gate.hp + dt * (S.gate.hp <= 0 ? 6 : 4) * gReg);
  const healP = celebEffect()?.healParty || 0;
  if (healP > 0 && S.exp && typeof S.exp.hp === 'number') S.exp.hp = Math.min(100, S.exp.hp + dt * healP);
  // the Core defends itself when the walls fall
  live.coreZapCd -= dt;
  // the Core reaches anything inside the walls; quicker when the gate is down
  let near = null;
  for (const e of live.enemies) if (e.hp > 0 && e.x < GATE_X - 0.5 && (!near || e.x < near.x)) near = e;
  if (near && live.coreZapCd <= 0) {
    live.coreZapCd = S.gate.hp <= 0 ? 0.7 : 1.2;
    damage(near, 22 * waveScale(), 'core');
    live.bolts.push({ x: near.x, z: near.z, y: 0, t: 0, life: 0.3, r: 1, beam: true });
    sfx('zap');
  }
  S.core.hp = Math.min(S.core.max, S.core.hp + dt * (near ? 0.5 : 3));
  if (S.core.hp <= 0) coreDims();
  updateAmbient(dt);
  advanceRealm(dt);
  stewardThink(dt);
  // particles
  for (const p of live.particles) {
    // smoke and leaves belong to the air, not the game: they keep real-time pace at any game speed
    const ad = p.type === 'smoke' || p.type === 'leaf' ? dt * live.atmK : dt;
    p.t += ad;
    if (p.type === 'smoke') { const e = 1 - 0.6 * (p.t / p.life); p.x += p.vx * ad; p.y += p.vy * ad * e; p.s += ad * 0.16; }
    else if (p.type === 'leaf') { p.ph += ad * 0.9; p.x += p.vx * ad; p.y += (p.vy + Math.sin(p.ph) * 0.2) * ad; if (p.y < 0.05) { p.y = 0.05; p.vx *= 0.9; } }
    else if (p.type === 'magic' || p.type === 'ember') { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    else if (p.type === 'wisp') {
      // rise, then home in on the Core crystal above the keep
      const tx = CORE_X, tz = 0.6, ty = cam.view === 'top' ? 5 : 8;
      const dx = tx - p.x, dz = tz - p.z, dy = ty - p.y, d = Math.hypot(dx, dz, dy);
      const sp = Math.min(p.sp, 1 + p.t * 4);
      p.x += (dx / d) * sp * dt; p.z += (dz / d) * sp * dt; p.y += ((dy / d) * sp + Math.sin(p.t * 4 + p.wob) * 0.8) * dt;
      if (d < 0.8) { p.t = p.life; live.corePulse = Math.min(1.5, live.corePulse + 0.35); }
    }
    else { p.vy -= 9 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; if (p.y < 0) { p.y = 0; p.vy *= -0.3; p.vx *= 0.6; } }
  }
  live.particles = live.particles.filter((p) => p.t < p.life);
  for (const t of live.texts) { t.t += dt; t.y += dt * 1.1; }
  live.texts = live.texts.filter((t) => t.t < t.life);
  for (const t of live.toasts) t.t += dt;
  live.toasts = live.toasts.filter((t) => t.t < t.life);
  for (const b of live.bubbles) b.t += dt;
  live.bubbles = live.bubbles.filter((b) => b.t < b.life && (b.who.visible !== false));
  // ambient chatter
  live.lastBubble += dt;
  if (live.lastBubble > 9) {
    live.lastBubble = rand(-3, 0);
    const vs = live.villagers.filter((v) => v.visible && v.role !== 'guard');
    if (vs.length) { const who = pick(vs); say(who, chatterFor(who)); }
  }
  if (live.dimFlash > 0) live.dimFlash = Math.max(0, live.dimFlash - dt * 0.5);
  live.corePulse = Math.max(0, live.corePulse - dt * 0.8);
  checkRank();
  // camera interest point (used by showcase camera)
  const front = live.enemies.filter((e) => e.hp > 0).sort((a, b) => a.x - b.x)[0];
  live.focusX = front ? clamp(front.x - 6, 17, 80) : 45 + Math.sin(S.t * 0.045) * 28;
}

export const RANKS = [[0, 'Hamlet'], [12, 'Village'], [20, 'Town'], [29, 'Stronghold'], [38, 'Citadel'], [46, 'Fabled Realm'], [62, 'Storied Kingdom'], [80, 'Evergreen Crown']];
export function prosperity() {
  return S.towers.reduce((a, t) => a + t.lvl * (t.type === 'mage' ? 1.3 : 1), 0) + S.houses.reduce((a, h) => a + h.lvl, 0)
    + S.econ.farm + S.econ.lumber + S.econ.quarry + S.gate.lvl * 2 + S.guards
    + Object.entries(S.proj || {}).reduce((a, [k, l]) => a + l * (k === 'keep' ? 6 : 3), 0) + Object.keys(RELIC_SETS).filter(setDone).length * 2;
}
export function rankOf(p = prosperity()) { let r = 0; for (let i = 0; i < RANKS.length; i++) if (p >= RANKS[i][0]) r = i; return r; }
function checkRank() {
  const r = rankOf();
  if (S.rank == null) { S.rank = r; return; }
  if (r > S.rank) {
    S.rank = r;
    toast(tr('t.rank', { rank: tr('rank.' + r) }), 'elite', tr('t.rank.sub'));
    note('rank', r);
    for (let i = 0; i < 3; i++) burst(CORE_X + (i - 1) * 2, 0.6, 7, 16, 'spark', [PAL.gold, PAL.core, PAL.rose][i]);
    live.corePulse = 1.5;
    shake(0.35);
    sfx('build');
  }
}

function coreDims() {
  S.core.hp = S.core.max * 0.6;
  S.gate.hp = S.gate.max * 0.5;
  for (const e of live.enemies) if (e.hp > 0) { e.hp = 0; e.dieT = 0; burst(e.x, e.z, 1, 10, 'magic', PAL.core); }
  const lost = Math.floor(S.res.gold * 0.1);
  S.res.gold -= lost;
  S.stats.dims++;
  live.dimFlash = 1;
  toast(tr('t.flare'), 'danger', tr('t.flare.sub', { n: lost }));
  shake(1);
  sfx('thunder');
}

// ------------------------------------------------------------------ save / load
const KEY = 'coreDefender.save.v1';
let noSave = false, importEpoch;
export function pauseSaving() { noSave = true; }
export function resumeSaving() { noSave = false; }
export function save() {
  if (noSave) return;
  const data = {
    v: 1, importEpoch, savedAt: Date.now(), t: S.t, day: S.day, res: S.res, total: S.total, wave: S.wave,
    houses: S.houses.map((h) => h.lvl), towers: S.towers.map((t) => [t.type, t.lvl]), econ: S.econ,
    gate: S.gate.lvl, guards: S.guards, steward: S.steward, stats: S.stats, rank: S.rank, seen: S.seen,
    proj: S.proj, build: S.build, pin: S.pin, exp: S.exp, expN: S.expN, expDest: S.expDest, relics: S.relics, adv: S.adv, profSeen: S.profSeen, fest: S.fest, festN: S.festN,
    stewardPlus: S.stewardPlus, seasonSeen: S.seasonSeen,
    celeb: S.celeb, farm: S.farm, layout: S.layout, skyCharm: S.skyCharm,
    rifts: S.rifts, loc: S.loc, locs: S.locs, bestiary: S.bestiary, follow: S.follow,
    guests: S.guests, keepOff: S.keepOff, statues: S.statues, letters: S.letters, glass: S.glass, banner: S.banner, realm: S.realm,
    showpieces: S.showpieces, notes: S.notes,
    cosmetics: S.cosmetics,
  };
  const json = JSON.stringify(data);
  try { localStorage.setItem(KEY, json); } catch (_) {}
  return json;
}
// Pull the server's shared save into localStorage when it is newer (one kingdom across windows)
export async function syncFromServer() {
  if (location.protocol === 'file:') return;
  try {
    const r = await fetch('/api/save', { cache: 'no-store' });
    const d = await r.json();
    let local = null;
    try { local = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) {}
    if (d && d.v === 1 && (!local || (d.savedAt || 0) > (local.savedAt || 0))) localStorage.setItem(KEY, JSON.stringify(d));
  } catch (_) {}
}
export function pushToServer(json, beacon = false) {
  if (!json || location.protocol === 'file:') return;
  try {
    if (beacon && navigator.sendBeacon) navigator.sendBeacon('/api/save', new Blob([json], { type: 'application/json' }));
    else fetch('/api/save', { method: 'PUT', body: json, headers: { 'Content-Type': 'application/json' } }).catch(() => {});
  } catch (_) {}
}
export function load() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) {}
  if (!d || d.v !== 1) return null;
  importEpoch = d.importEpoch;
  S.t = d.t || 0; S.day = d.day ?? 0.3; Object.assign(S.res, d.res); Object.assign(S.total, d.total || {});
  S.wave = d.wave || 0; S.econ = { ...S.econ, ...d.econ };
  d.houses?.forEach((l, i) => S.houses[i] && (S.houses[i].lvl = l));
  d.towers?.forEach(([type, lvl], i) => { if (S.towers[i]) { S.towers[i].type = type; S.towers[i].lvl = lvl; } });
  S.gate.lvl = d.gate || 1;
  S.guards = d.guards || 1; S.steward = d.steward ?? true; Object.assign(S.stats, d.stats || {});
  S.rank = d.rank ?? null;
  S.seen = d.seen || {};
  S.showpieces = { owned: { ...d.showpieces?.owned }, recent: Array.isArray(d.showpieces?.recent) ? d.showpieces.recent.slice(0, 5) : [], beacon: d.showpieces?.beacon === true, glassAt: Number(d.showpieces?.glassAt) || 0,
    grand: d.showpieces?.grand && typeof d.showpieces.grand === 'object' ? d.showpieces.grand : {}, build: typeof d.showpieces?.build === 'string' ? d.showpieces.build : null };
  S.proj = d.proj || {}; S.build = d.build || null; S.pin = d.pin || null;
  S.exp = d.exp || null; S.expN = d.expN || 0; S.expDest = d.expDest || null; S.relics = d.relics || {};
  S.adv = d.adv || null;
  S.profSeen = d.profSeen && typeof d.profSeen === 'object' ? d.profSeen : {};
  S.fest = d.fest || null; S.festN = d.festN || 0; S.stewardPlus = d.stewardPlus ?? true; S.seasonSeen = d.seasonSeen ?? null;
  S.celeb = d.celeb || null; S.farm = d.farm || null; S.layout = d.layout || null; S.skyCharm = d.skyCharm || 'none';
  S.rifts = d.rifts || null; S.loc = d.loc || 'vale'; S.locs = d.locs || {}; S.bestiary = d.bestiary || {}; S.follow = d.follow ?? false;
  S.guests = d.guests || {}; S.keepOff = d.keepOff || {}; S.statues = d.statues || []; S.letters = d.letters || []; S.glass = d.glass || {}; S.banner = d.banner || {}; S.realm = d.realm || '';
  S.cosmetics = { owned: { ...d.cosmetics?.owned }, eq: { ...d.cosmetics?.eq }, sets: { ...d.cosmetics?.sets } };
  S.notes = { found: { ...d.notes?.found }, done: { ...d.notes?.done }, seen: { ...d.notes?.seen } };
  bindSubsystems();
  refreshBonus();
  S.gate.hp = S.gate.max; S.core.hp = S.core.max;
  // gentle offline progress: half rate, capped at 8 hours; construction and expeditions keep going
  const away = Math.min(8 * 3600, Math.max(0, (Date.now() - (d.savedAt || Date.now())) / 1000));
  if (S.build) S.build.t += away;
  if (S.exp) S.exp.t += away;
  if (away > 60) {
    const r = rates();
    const g = Math.floor(r.gold * away * 0.5), w = Math.floor(r.wood * away * 0.5), s = Math.floor(r.stone * away * 0.5);
    S.res.gold += g; S.res.wood += w; S.res.stone += s;
    return { away, g, w, s };
  }
  return { away: 0 };
}
export function resetSave() { noSave = true; try { localStorage.removeItem(KEY); } catch (_) {} try { fetch('/api/save', { method: 'DELETE' }); } catch (_) {} }

function bindSubsystems() {
  bindAdvWorld({ S, toast, earn, note, refreshBonus, sfx, coreX: CORE_X, burst, expSpeed: () => B.expSpeed });
  const shared = {
    S, SITES, GATE_X, CORE_X, coreZ, live, canAfford, pay, earn, toast, note, refreshBonus, sfx, roadZ, burst, B,
    siteAt, stoneSpotFor, mineRail, mineHome, mineYard, yardFor, projDef, houseSpot, towerSpot, projSpot, isNight, feedScatter, recenterPasture,
    saveNow: () => pushToServer(save()),
    seen: (id, kind = 'spec') => {
      const k = `${kind}:${id}`;
      S.seen[k] = (S.seen[k] || 0) + 1;
      note('seen', id, kind);
    },
    invalidateStatic: () => layoutHook(),
  };
  bindCelebWorld(shared);
  bindPastureWorld(shared);
  bindLayoutWorld(shared);
  bindSpecWorld(shared);
  ensureCeleb();
  ensureFarm();
  ensureLayout();
}

export function init() {
  bindSubsystems();
  buildDecor();
  clearPond();
  clearSites();
  syncWorkers();
  syncGuards();
  // a few townsfolk to start
  const hs = S.houses.filter((h) => h.lvl > 0);
  for (let i = 0; i < 3; i++) { const v = newPerson('townsfolk', rand(10, 40), rand(-1.2, 1.2)); live.villagers.push(v); }
  S.lastInput = S.t - 5; // the Royal Steward waits ~20s before helping
}
