// Rift Packs and kingdom locations.
//  * a Rift Pack is the world the Rift opens onto: its colours, its weather and three kinds of foe
//  * packs are unlocked with resources; summoning one attunes the Rift to it (a short ritual)
//  * locations are provinces the kingdom can move its seat to: each repaints the land and
//    brings its own home rift (coast: the Tide, desert: the Dune, tundra: the Frost)
// Bounties stay a fixed pool per wave, so no pack or place pays more than another.
import { S, live, toast, canAfford, pay, season, burst, RIFT_X, roadZ, decor } from './world.js';
import { cam, topShoreZ } from './cam.js';
import { PAL, alpha, rand, pick, clamp, applyTheme, themeId, TAU, mixHex, tint, shade, retune } from './util.js';
import { t as tr } from './i18n.js';
import { note } from './insight.js';
import { fx } from './art.js';

export const PACKS = {
  gloom: { mobs: ['slime', 'imp', 'boar'], a: '#ae9ec5', b: '#78628c', core: '#f6e3ff', fx: 'magic', cost: null },
  tide: { mobs: ['crab', 'jelly', 'puffer', 'raider'], a: '#8fd0cc', b: '#4f8f9a', core: '#e8fbff', fx: 'bubble', cost: { gold: 15000, stone: 800 } },
  dune: { mobs: ['scorpion', 'locust', 'mummy', 'beetle'], a: '#e7c27e', b: '#a8763f', core: '#fff2d2', fx: 'sand', cost: { gold: 15000, wood: 800 } },
  frost: { mobs: ['snowling', 'icehare', 'frostmoth', 'yeti'], a: '#c9e3f2', b: '#7f9fbf', core: '#ffffff', fx: 'flake', cost: { gold: 30000, stone: 1500 } },
  bloom: { mobs: ['shroom', 'spore', 'snail'], a: '#e9a7c0', b: '#8a6aa0', core: '#fff0f6', fx: 'petal', cost: { gold: 30000, wood: 1500 } },
  clockwork: { mobs: ['tinsoldier', 'gearling', 'keybug'], a: '#e2c27a', b: '#8a7a6a', core: '#fff6dc', fx: 'cog', cost: { gold: 60000, wood: 1500, stone: 1500 } },
};
// rifts are focal points: each world's two ring colours carry a little more chroma than the land around them
for (const p of Object.values(PACKS)) { p.a = retune(p.a, { c: 1.12 }); p.b = retune(p.b, { c: 1.1, l: -0.02 }); }
export const PACK_KEYS = Object.keys(PACKS);
// mob stats: hit points, pace, bite, size (the pool shares one fixed bounty per wave)
export const MOB_BASE = {
  crab: { hp: 34, speed: 1.3, dmg: 4, size: 0.95 }, jelly: { hp: 22, speed: 1.15, dmg: 3, size: 0.95 }, puffer: { hp: 30, speed: 1.0, dmg: 4, size: 0.95 },
  scorpion: { hp: 30, speed: 1.9, dmg: 5, size: 1.0 }, locust: { hp: 18, speed: 2.3, dmg: 3, size: 0.85 }, beetle: { hp: 44, speed: 0.95, dmg: 5, size: 1.05 },
  snowling: { hp: 24, speed: 1.3, dmg: 3, size: 0.9 }, icehare: { hp: 20, speed: 2.5, dmg: 3, size: 0.85 }, frostmoth: { hp: 18, speed: 1.6, dmg: 3, size: 0.85 },
  shroom: { hp: 30, speed: 1.1, dmg: 4, size: 0.95 }, spore: { hp: 16, speed: 1.4, dmg: 3, size: 0.8 }, snail: { hp: 50, speed: 0.7, dmg: 5, size: 1.0 },
  raider: { hp: 40, speed: 1.35, dmg: 5, size: 1.05 }, mummy: { hp: 42, speed: 0.85, dmg: 5, size: 1.05 }, yeti: { hp: 46, speed: 1.0, dmg: 5, size: 1.1 },
  tinsoldier: { hp: 32, speed: 1.3, dmg: 4, size: 1.0 }, gearling: { hp: 26, speed: 2.0, dmg: 4, size: 0.85 }, keybug: { hp: 22, speed: 1.7, dmg: 3, size: 0.85 },
};
export const LOCATIONS = {
  vale: { pack: 'gloom', cost: null },
  coast: { pack: 'tide', cost: { gold: 40000, wood: 2000 } },
  dune: { pack: 'dune', cost: { gold: 40000, stone: 2000 } },
  tundra: { pack: 'frost', cost: { gold: 80000, wood: 2500, stone: 2500 } },
};
export const LOC_KEYS = Object.keys(LOCATIONS);
export const SUMMON_COST = { gold: 2000 };

const R = () => (S.rifts ||= { pack: 'gloom', open: { gloom: 1 }, drift: false, attune: null, lastSn: -1 });
export const activePack = () => PACKS[R().pack] ? R().pack : 'gloom';
export const packDef = () => PACKS[activePack()];
export const packOpen = (k) => !!R().open[k];
export const location = () => (LOCATIONS[S.loc] ? S.loc : 'vale');
export const locOpen = (k) => k === 'vale' || !!(S.locs || {})[k];
export const attuning = () => R().attune;

// the foes a wave may bring, by wave number (variety grows as the kingdom does)
export function wavePool(w) {
  const m = packDef().mobs;
  const pool = [m[0]];
  if (w >= 3) pool.push(m[1]);
  if (w >= 6) pool.push(m[2]);
  if (w >= 10 && m[3]) pool.push(m[3], m[3]);   // the province's signature foe turns up often
  // after a while the home rift lets a stray from another open world through, now and then
  const others = PACK_KEYS.filter((k) => k !== activePack() && packOpen(k));
  if (w >= 12 && others.length && Math.random() < 0.25) pool.push(pick(PACKS[pick(others)].mobs));
  return pool;
}
export const packOf = (kind) => PACK_KEYS.find((k) => PACKS[k].mobs.includes(kind));

export function unlockPack(k) {
  const p = PACKS[k];
  if (!p || packOpen(k) || !canAfford(p.cost)) return false;
  pay(p.cost);
  R().open[k] = 1;
  note('rift', k);
  toast(tr('rp.opened', { name: tr('rp.' + k) }), 'win', tr('rp.' + k + '.d'));
  return true;
}
// attune the Rift to another open world: a short ritual, then the next waves come from there
export function summonPack(k, free = false) {
  const r = R();
  if (!packOpen(k) || k === activePack() || r.attune) return false;
  if (!free) { if (!canAfford(SUMMON_COST)) return false; pay(SUMMON_COST); }
  r.attune = { to: k, t: 0, dur: 18 };
  toast(tr('rp.attune', { name: tr('rp.' + k) }), 'moment');
  return true;
}
export function setDrift(on) { R().drift = !!on; }
export const driftOn = () => !!R().drift;

export function unlockLocation(k) {
  const L = LOCATIONS[k];
  if (!L || locOpen(k) || !canAfford(L.cost)) return false;
  pay(L.cost);
  (S.locs ||= {})[k] = 1;
  R().open[L.pack] = 1;   // a province brings its own rift world with it
  note('loc', k);
  travel(k, true);
  return true;
}
let onTravel = () => {};
export function setTravelHook(fn) { onTravel = fn; }
export function travel(k, fresh = false) {
  if (!locOpen(k) || (k === location() && !fresh)) return false;
  S.loc = k;
  applyLook();
  const r = R();
  // moving the seat re-attunes the Rift to the province's home world
  if (activePack() !== LOCATIONS[k].pack) { r.pack = LOCATIONS[k].pack; r.attune = null; }
  live.enemies.forEach((e) => { if (e.hp > 0) { e.hp = 0; e.dieT = 0; } });
  live.spawnQueue.length = 0;
  onTravel(k);
  toast(tr('loc.arrive', { name: tr('loc.' + k) }), 'win', tr('loc.' + k + '.d'));
  return true;
}
export function applyLook() {
  applyTheme(themeId, season(), location(), cam.view === 'top');
  // each province reshapes the woods: the coast opens onto the shore, the desert keeps a few
  // hardy trees, the north keeps its pines; the village's own trees are never touched
  const loc = location(), top = cam.view === 'top';
  for (const o of decor) {
    if (o.grove || o.kind === 'lamp' || o.kind === 'prop') { o.hide = false; continue; }
    // from above, keep all natural decor (trees, bushes, rocks, flowers) strictly on dry land
    if (top && loc !== 'vale' && o.z > topShoreZ(o.x) - (loc === 'coast' ? 0.55 : 0.25)) { o.hide = true; continue; }
    if (o.kind !== 'tree') { o.hide = false; continue; }
    const r = ((o.seed || 0) * 9301 + 49297) % 233280 / 233280;
    o.hide = loc === 'coast' ? (o.x > 70 && o.z > 0) || (o.z > 5 && r < 0.45)
      : loc === 'dune' ? r < 0.72 || (o.x > 70 && o.z > 0)
      : loc === 'tundra' ? o.type !== 'pine' && r < 0.5
      : false;
  }
}

// per frame: the attunement ritual, and the drifting rift once a season
export function updateRifts(dt) {
  const r = R();
  if (r.attune) {
    r.attune.t += dt;
    if (Math.random() < dt * 8) burst(RIFT_X, roadZ(RIFT_X), 2.2, 2, 'magic', PACKS[r.attune.to].a);
    if (r.attune.t >= r.attune.dur) {
      r.pack = r.attune.to; r.attune = null;
      live.riftPulse = 1;
      toast(tr('rp.now', { name: tr('rp.' + r.pack) }), 'win', tr('rp.' + r.pack + '.d'));
    }
  }
  const sn = Math.floor(S.t / (S.dayLen * 6));
  if (r.lastSn !== sn) {
    if (r.lastSn >= 0 && r.drift) {
      const opts = PACK_KEYS.filter((k) => packOpen(k) && k !== activePack());
      if (opts.length) summonPack(pick(opts), true);
    }
    r.lastSn = sn;
  }
}
// first defeats of each kind fill the bestiary
export function recordKill(kind) {
  const b = (S.bestiary ||= {});
  b[kind] = (b[kind] || 0) + 1;
}

// the rift's look follows its world: two ring colours and a bright heart
export function riftColors() {
  const r = R(), p = packDef();
  if (!r.attune) return p;
  // mid-ritual the colours shimmer between the old world and the new
  const q = PACKS[r.attune.to], u = r.attune.t / r.attune.dur, f = 0.5 + 0.5 * Math.sin(u * 30) * (1 - u);
  return u + f * 0.3 > 0.6 ? q : p;
}
// each world leaks a little weather around its rift
export function riftWeather(ctx, x, y, s, t, top) {
  const p = riftColors(), n = 10;
  for (let i = 0; i < n; i++) {
    const u = (t * 0.15 + i / n) % 1, a = i * 2.4 + t * 0.18;
    const px = x + Math.cos(a) * s * (1.4 + u * 2.2), py = y - (top ? 0 : s * 1.8) + Math.sin(a) * s * (top ? 0.9 : 1.4) * (1 + u) - u * s * 1.6;
    const al = 0.65 * Math.sin(u * Math.PI);
    ctx.fillStyle = alpha(i % 2 ? p.a : p.core, al);
    if (p.fx === 'bubble') { ctx.strokeStyle = alpha(p.core, al); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py, s * 0.12, 0, TAU); ctx.stroke(); }
    else if (p.fx === 'flake') { ctx.fillRect(px - 1, py - s * 0.1, 2, s * 0.2); ctx.fillRect(px - s * 0.1, py - 1, s * 0.2, 2); }
    else if (p.fx === 'petal') { ctx.beginPath(); ctx.ellipse(px, py, s * 0.11, s * 0.06, a, 0, TAU); ctx.fill(); }
    else if (p.fx === 'sand') { ctx.fillRect(px, py, s * 0.25, 1.5); }
    else if (p.fx === 'cog') { ctx.beginPath(); ctx.arc(px, py, s * 0.08, 0, TAU); ctx.fill(); ctx.fillRect(px - s * 0.13, py - 1, s * 0.26, 2); }
    else { ctx.beginPath(); ctx.arc(px, py, s * 0.07, 0, TAU); ctx.fill(); }
  }
}
// ------------------------------------------------------------------ the provinces' scenery
// Static horizon pieces are baked with the cached ground (free per frame); traffic on the
// horizon (ships, caravans, sleds, the aurora) and the ground props are drawn live.
export function drawProvince(ctx, W, hy, side) {
  const loc = location();
  if (loc === 'vale' || !side) return;
  if (loc === 'coast') {
    const y0 = hy - 6, g = ctx.createLinearGradient(0, y0 - 12, 0, y0 + 18);
    g.addColorStop(0, alpha(PAL.water, 0)); g.addColorStop(0.32, alpha(PAL.water, 0.94)); g.addColorStop(1, alpha(PAL.waterDeep, 0.96));
    ctx.fillStyle = g; ctx.fillRect(0, y0 - 12, W, 30);
    // distant coastal headland behind the lighthouse
    ctx.fillStyle = alpha(PAL.hill2, 0.55);
    ctx.beginPath(); ctx.moveTo(W * 0.74, y0); ctx.quadraticCurveTo(W * 0.85, y0 - 16, W * 0.96, y0 - 4); ctx.lineTo(W, y0); ctx.closePath(); ctx.fill();
    const lx = W * 0.9;   // the lighthouse on its rock
    ctx.fillStyle = PAL.stone2; ctx.beginPath(); ctx.ellipse(lx, y0 + 2, 18, 6.5, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = tint(PAL.stone, 0.15); ctx.beginPath(); ctx.ellipse(lx - 4, y0 + 1, 10, 4, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.moveTo(lx - 5.2, y0); ctx.lineTo(lx - 3.6, y0 - 30); ctx.lineTo(lx + 3.6, y0 - 30); ctx.lineTo(lx + 5.2, y0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.coral; ctx.fillRect(lx - 4.7, y0 - 20, 9.4, 4); ctx.fillRect(lx - 4.3, y0 - 10, 8.6, 4);
    ctx.strokeStyle = alpha(PAL.ink, 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx - 5.2, y0); ctx.lineTo(lx - 3.6, y0 - 30); ctx.lineTo(lx + 3.6, y0 - 30); ctx.lineTo(lx + 5.2, y0); ctx.stroke();
    ctx.fillStyle = PAL.ink; ctx.fillRect(lx - 5.5, y0 - 31.5, 11, 2); ctx.fillRect(lx - 4.2, y0 - 36.5, 8.4, 5);
    ctx.beginPath(); ctx.moveTo(lx - 5, y0 - 36.5); ctx.lineTo(lx, y0 - 41); ctx.lineTo(lx + 5, y0 - 36.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.glassLit; ctx.fillRect(lx - 2.6, y0 - 35.5, 5.2, 3.5);
  } else if (loc === 'dune') {
    for (const [fx, w, h] of [[0.16, 0.09, 26], [0.7, 0.12, 34]]) {
      const x = W * fx;
      ctx.fillStyle = alpha(PAL.hill1, 0.92);
      ctx.beginPath(); ctx.moveTo(x - W * w, hy); ctx.lineTo(x - W * w * 0.6, hy - h); ctx.lineTo(x + W * w * 0.6, hy - h); ctx.lineTo(x + W * w, hy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = alpha(shade(PAL.hill1, 0.14), 0.55);
      ctx.beginPath(); ctx.moveTo(x + W * w * 0.1, hy - h); ctx.lineTo(x + W * w * 0.6, hy - h); ctx.lineTo(x + W * w, hy); ctx.lineTo(x + W * w * 0.2, hy); ctx.closePath(); ctx.fill();
    }
    // a great stepped tomb far off, half lost in the heat haze
    const tx = W * 0.44; ctx.fillStyle = alpha(PAL.hill2, 0.85);
    for (let i = 0; i < 5; i++) ctx.fillRect(tx - 34 + i * 7, hy - 8 - i * 8, 68 - i * 14, 9);
    ctx.fillStyle = alpha(PAL.hill3, 0.9);
    ctx.beginPath(); ctx.moveTo(0, hy); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, hy - 8 - Math.sin(x * 0.012) * 7 - Math.sin(x * 0.031) * 4); ctx.lineTo(W, hy); ctx.fill();
  } else if (loc === 'tundra') {
    for (const [fx, h, w] of [[0.1, 46, 60], [0.31, 62, 84], [0.58, 54, 72], [0.86, 42, 58]]) {
      const x = W * fx;
      ctx.fillStyle = alpha(PAL.hill1, 0.95);
      ctx.beginPath(); ctx.moveTo(x - w, hy); ctx.lineTo(x, hy - h); ctx.lineTo(x + w, hy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = alpha(shade(PAL.hill1, 0.14), 0.45);
      ctx.beginPath(); ctx.moveTo(x, hy - h); ctx.lineTo(x + w, hy); ctx.lineTo(x + w * 0.1, hy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fbfbfd'; ctx.beginPath(); ctx.moveTo(x - w * 0.3, hy - h * 0.7); ctx.lineTo(x, hy - h); ctx.lineTo(x + w * 0.3, hy - h * 0.7); ctx.lineTo(x + w * 0.1, hy - h * 0.76); ctx.lineTo(x - w * 0.08, hy - h * 0.7); ctx.fill();
    }
  }
}
// live horizon traffic (side view): small, slow and cheap
export function drawProvinceLive(ctx, W, hy, t, night) {
  const loc = location();
  if (loc === 'coast') {
    const y0 = hy - 6;
    ctx.strokeStyle = alpha('#ffffff', 0.48); ctx.lineWidth = 1;
    for (let i = 0; i < W; i += 41) { const x = (i + t * 2.2) % (W + 40) - 20; ctx.beginPath(); ctx.moveTo(x, y0 + 4 + (i % 4)); ctx.lineTo(x + 10, y0 + 4 + (i % 4)); ctx.stroke(); }
    // merchant sails crossing, and the raiders' dark sails while raiders are ashore
    const raid = live.enemies.some((e) => e.hp > 0 && e.kind === 'raider');
    const ships = [[0.012, 1, 0, PAL.cream], [0.008, 0.7, 0.45, PAL.cream]];
    if (raid) ships.push([0.02, 1.3, 0.7, PAL.gloom2]);
    for (const [sp, k, off, sail] of ships) {
      const x = ((t * sp + off) % 1.2 - 0.1) * W, y = y0 + 1;
      ctx.fillStyle = PAL.woodDark; ctx.beginPath(); ctx.moveTo(x - 12 * k, y - 3 * k); ctx.lineTo(x + 12 * k, y - 3 * k); ctx.lineTo(x + 8 * k, y + 1); ctx.lineTo(x - 9 * k, y + 1); ctx.fill();
      ctx.fillStyle = sail; ctx.fillRect(x - 6 * k, y - 15 * k, 5 * k, 10 * k); ctx.fillRect(x + 1 * k, y - 18 * k, 6 * k, 13 * k);
      if (sail !== PAL.cream) { ctx.fillStyle = PAL.coral; ctx.fillRect(x + 1 * k, y - 21 * k, 6 * k, 2.5 * k); }
    }
    // now and then a whale's spout
    const wu = (t * 0.03) % 1;
    if (wu < 0.08) { const x = W * 0.62, a = Math.sin((wu / 0.08) * Math.PI); ctx.fillStyle = alpha('#ffffff', 0.8 * a); for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + (i - 2) * 3, y0 - 4 - a * 10 + Math.abs(i - 2) * 3, 2.2, 0, TAU); ctx.fill(); } ctx.fillStyle = alpha(PAL.waterDeep, 0.9); ctx.beginPath(); ctx.ellipse(x, y0 + 2, 9, 2.5, 0, Math.PI, 0); ctx.fill(); }
    const lx = W * 0.9; if (night > 0.3) { ctx.fillStyle = alpha(PAL.glassLit, 0.25 * night); ctx.beginPath(); ctx.moveTo(lx, y0 - 33); const a = Math.sin(t * 0.8); ctx.lineTo(lx - 90 * a, y0 - 40); ctx.lineTo(lx - 90 * a, y0 - 26); ctx.fill(); }
  } else if (loc === 'dune') {
    // a camel caravan plods along the dunes
    const x0 = ((t * 0.006) % 1.3 - 0.15) * W, y = hy - 10;
    for (let i = 0; i < 4; i++) {
      const x = x0 - i * 22, b = Math.sin(t * 3 + i) * 0.8;
      ctx.fillStyle = PAL.wood; ctx.beginPath(); ctx.ellipse(x, y - 7 + b, 8, 4, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x - 2, y - 11 + b, 3.4, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = PAL.wood; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 6, y - 8 + b); ctx.lineTo(x + 10, y - 14 + b); ctx.stroke();
      ctx.lineWidth = 1.4; for (const k of [-5, -2, 3, 6]) { ctx.beginPath(); ctx.moveTo(x + k, y - 4 + b); ctx.lineTo(x + k + Math.sin(t * 3 + i + k) * 1.5, y + 2); ctx.stroke(); }
      if (i % 2 === 0) { ctx.fillStyle = [PAL.coral, PAL.teal][i / 2 % 2]; ctx.fillRect(x - 5, y - 15 + b, 7, 3); }
    }
    // heat shimmer by day
    if (night < 0.3) { ctx.strokeStyle = alpha('#ffffff', 0.15); for (let i = 0; i < 6; i++) { const y1 = hy - 4 - i * 3; ctx.beginPath(); for (let x = 0; x <= W; x += 30) ctx.lineTo(x, y1 + Math.sin(x * 0.05 + t * 2 + i) * 1.2); ctx.stroke(); } }
  } else if (loc === 'tundra') {
    // a reindeer sled glides along the snowfield
    const x = ((t * 0.008) % 1.3 - 0.15) * W, y = hy - 4;
    ctx.fillStyle = PAL.coral; ctx.fillRect(x - 22, y - 7, 12, 5); ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 24, y - 1); ctx.lineTo(x - 8, y - 1); ctx.lineTo(x - 6, y - 3); ctx.stroke();
    for (const dx of [0, 10]) { ctx.fillStyle = PAL.wood; ctx.beginPath(); ctx.ellipse(x + dx, y - 6, 4.5, 2.5, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x + dx + 5, y - 9, 1.8, 0, TAU); ctx.fill(); ctx.strokeStyle = PAL.wood2; ctx.beginPath(); ctx.moveTo(x + dx + 5, y - 10); ctx.lineTo(x + dx + 4, y - 14); ctx.moveTo(x + dx + 6, y - 10); ctx.lineTo(x + dx + 8, y - 14); ctx.stroke(); for (const l of [-2, 2]) { ctx.beginPath(); ctx.moveTo(x + dx + l, y - 4); ctx.lineTo(x + dx + l + Math.sin(t * 8 + dx) * 1.5, y); ctx.stroke(); } }
  }
}
// the aurora breathes over the northern peaks (drawn after the night shading so it glows)
export function drawProvinceNight(ctx, W, hy, t, night) {
  if (location() !== 'tundra') return;
  if (cam.view === 'top') {
    // seen from above: the aurora's light ripples across the snow at night
    if (night < 0.2 || fx.glow <= 0) return;
    night *= Math.min(fx.glow, 1.3);
    ctx.globalCompositeOperation = 'lighter';
    const H = cam.H, side = cam.mirror ? 0 : W;
    for (let k = 0; k < 3; k++) {
      const c = [PAL.core, PAL.lavender, PAL.sage][k], g = ctx.createLinearGradient(side, 0, W - side, 0);
      g.addColorStop(0, alpha(c, 0.22 * night)); g.addColorStop(0.6, alpha(c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(side, 0);
      for (let y = 0; y <= H; y += 30) ctx.lineTo(side + (cam.mirror ? 1 : -1) * W * (0.25 + 0.15 * Math.sin(y * 0.01 + t * 0.4 + k * 2)), y);
      ctx.lineTo(side, H); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    return;
  }
  // a slim strip has little sky: thinner, softer curtains there, and 'screen' so they never burn to white
  const a = (0.06 + night * 0.3) * clamp(hy / 160, 0.45, 1) * Math.min(fx.glow, 1.3);
  if (a < 0.01) return;
  ctx.globalCompositeOperation = 'screen';
  for (let k = 0; k < 3; k++) {
    const g = ctx.createLinearGradient(0, hy * 0.1, 0, hy * 0.6);
    const c = [PAL.core, PAL.lavender, PAL.sage][k];
    g.addColorStop(0, alpha(c, 0)); g.addColorStop(0.55, alpha(c, a * (1 - k * 0.25))); g.addColorStop(1, alpha(c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, hy * 0.6);
    for (let x = 0; x <= W; x += 24) ctx.lineTo(x, hy * (0.12 + k * 0.07) + Math.sin(x * 0.008 + t * 0.3 + k) * hy * 0.08);
    for (let x = W; x >= 0; x -= 24) ctx.lineTo(x, hy * (0.5 + k * 0.04) + Math.sin(x * 0.011 + t * 0.25 + k) * hy * 0.06);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}
// ground props: what lives in each province (depth-sorted with the diorama)
// Each entry: [kind, x, sideZ, topZ?]
const PROPS = {
  coast: [['dock', 82, 5.9, 5.05], ['ship', 84.5, 7.3, 6.45], ['lighthouse', 89.5, null, 4.95], ['nets', 28.2, 6.6, 4.15], ['barrels', 31.6, 6.2, 4.1], ['boatUp', 11.2, -6.4, 4.15], ['buoy', 92, -6.4, 5.95], ['shell', 40.5, 6.6, 4.25], ['gull', 60, 5.9, 5.8], ['gull', 20, 5.8, 5.7], ['crabpot', 46.2, -5.6, 4.15]],
  dune: [['column', 76, 4.6, 3.8], ['column', 79, 5.2, 4.35], ['head', 85.5, 4.8, 4.2], ['obelisk', 90.5, -4.4, -4.4], ['arch', 72.5, -5.0, -4.8], ['cactus', 63.5, 5.8, 3.9], ['cactus', 8.4, -6.4, -5.6], ['palm', 2.2, -5.2, -5.0], ['palm', 1.2, -3.0, -2.9], ['tent', 29.6, 6.6, 4.1], ['skull', 72.8, 4.0, 3.6], ['lizard', 58.5, -4.9, -4.8]],
  tundra: [['igloo', 76.5, 4.8, 3.9], ['igloo', 81, 5.6, 4.35], ['fishhole', 85.5, -4.4, -4.4], ['snowman', 13.4, -6.3, -5.6], ['ice', 90, 4.2, 5.5], ['ice', 70.5, 5.2, 5.4], ['sled', 29.2, 6.6, 4.1], ['totem', 64.5, 5.6, 3.9], ['seal', 88.5, -5.6, 5.6]],
};
const DRESS = {
  coast: { hats: ['kerchief', 'cap', 'kerchief'], cloth: ['sky', 'teal', 'cream'], cloth2: 'sky', capc: 'coral' },
  dune: { hats: ['hood', 'hood', 'straw'], cloth: ['mustard', 'peach', 'cream'], cloth2: 'cream', hood: 'cream' },
  tundra: { hats: ['hood', 'hood', 'cap'], cloth: ['coral', 'rose', 'teal'], cloth2: 'cream', capc: 'cream', hood: 'stone' },
};
// villagers dress for the province (their own clothes come back in the vale)
function dress(loc) {
  const d = DRESS[loc];
  for (const v of live.villagers) {
    if (v._loc === loc || v.role === 'guard') continue;
    if (!v._orig) v._orig = { hat: v.hat, cloth: v.cloth, cloth2: v.cloth2, capc: v.capc, hood: v.hood };
    if (!d) Object.assign(v, v._orig);
    else {
      const i = (v.ni || v.id || 0) % 3;
      if (v.role === 'townsfolk') v.hat = d.hats[i];
      v.cloth = d.cloth[i]; v.cloth2 = d.cloth2; if (d.capc) v.capc = d.capc; if (d.hood) v.hood = d.hood;
    }
    v._loc = loc;
  }
}
export function collectProvince({ add, light }, P, t, night) {
  const loc = location();
  dress(loc);
  const list = PROPS[loc];
  if (!list) return;
  // in the bird's-eye view the province's edge shows: sea, dunes or ice along the far side
  if (cam.view === 'top') { add(-100, 9, (ctx) => edgeBand(ctx, loc, t, P), -1e6); add(50, 6.7, (ctx) => edgeTraffic(ctx, loc, t, P), 0); }
  // landmarks are drawn a little larger than life so the place reads from across the room
  const BIG = { column: 1.4, head: 1.5, obelisk: 1.4, arch: 1.4, igloo: 1.35, totem: 1.3, ship: 1.15, palm: 1.2, tent: 1.25, lighthouse: 1.1 };
  const top = cam.view === 'top';
  for (const [kind, x, zSide, zTop] of list) {
    if (!top && zSide == null) continue;
    const z = top ? (zTop ?? zSide) : zSide;
    const k = (BIG[kind] || 1) * (top && z > 4.8 ? 0.84 : 1);
    add(x, z, (ctx) => prop(ctx, kind, P(x, z, 0), cam.ks * k, t, night, light), kind === 'dock' ? -0.5 : 0);
  }
}
function edgeBand(ctx, loc, t, P) {
  if (loc !== 'coast') return;
  // the waterline: a slow foam edge breathing on the sand along topShoreZ
  const trace = (dz, amp) => {
    ctx.beginPath();
    for (let x = -2; x <= 104; x += 3) {
      const q = P(x, topShoreZ(x) + dz + Math.sin(x * 0.35 + t * 0.26) * amp, 0);
      x === -2 ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]);
    }
  };
  ctx.strokeStyle = alpha('#ffffff', 0.65); ctx.lineWidth = 1.6; trace(0.0, 0.08); ctx.stroke();
  ctx.strokeStyle = alpha('#ffffff', 0.28); ctx.lineWidth = 1; trace(0.55, 0.13); ctx.stroke();
}
// bird's-eye: the province's traffic travels along that far edge (boats, camels, a sled)
function edgeTraffic(ctx, loc, t, P) {
  const s = cam.ks * 0.72;
  if (loc === 'coast') {
    const raid = live.enemies.some((e) => e.hp > 0 && e.kind === 'raider');
    const boats = [[(t * 0.45) % 112 - 6, PAL.cream, 1]];
    if (raid) boats.push([104 - (t * 0.75) % 112, PAL.gloom2, 1.3]);
    for (const [x, sail, k] of boats) {
      const q = P(x, 6.5, 0), X = q[0], Y = q[1] + Math.sin(t * 1.1 + x) * 1.2;
      ctx.fillStyle = PAL.woodDark; ctx.beginPath(); ctx.moveTo(X - s * 0.9 * k, Y - s * 0.35 * k); ctx.lineTo(X + s * 0.9 * k, Y - s * 0.35 * k); ctx.lineTo(X + s * 0.6 * k, Y); ctx.lineTo(X - s * 0.6 * k, Y); ctx.fill();
      ctx.fillStyle = sail; ctx.fillRect(X - s * 0.45 * k, Y - s * 1.4 * k, s * 0.4 * k, s * 1.0 * k); ctx.fillRect(X + s * 0.05 * k, Y - s * 1.7 * k, s * 0.5 * k, s * 1.3 * k);
      if (sail !== PAL.cream) { ctx.fillStyle = PAL.coral; ctx.fillRect(X + s * 0.05 * k, Y - s * 1.95 * k, s * 0.5 * k, s * 0.2 * k); }
    }
  } else if (loc === 'dune') {
    const x0 = (t * 0.35) % 120 - 10;
    for (let i = 0; i < 4; i++) {
      const q = P(x0 - i * 1.8, 6.45, 0), X = q[0], Y = q[1], b = Math.sin(t * 2 + i) * s * 0.04;
      ctx.fillStyle = PAL.wood; ctx.beginPath(); ctx.ellipse(X, Y - s * 0.75 + b, s * 0.55, s * 0.3, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(X - s * 0.1, Y - s * 1.0 + b, s * 0.25, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = PAL.wood; ctx.lineWidth = Math.max(1.5, s * 0.14); ctx.beginPath(); ctx.moveTo(X + s * 0.45, Y - s * 0.8 + b); ctx.lineTo(X + s * 0.7, Y - s * 1.3 + b); ctx.stroke();
      ctx.lineWidth = Math.max(1, s * 0.09); for (const k of [-0.35, -0.15, 0.2, 0.4]) { ctx.beginPath(); ctx.moveTo(X + k * s, Y - s * 0.5 + b); ctx.lineTo(X + k * s + Math.sin(t * 2 + i + k * 9) * s * 0.1, Y); ctx.stroke(); }
      if (i % 2 === 0) { ctx.fillStyle = [PAL.coral, PAL.teal][(i / 2) % 2]; ctx.fillRect(X - s * 0.35, Y - s * 1.3 + b, s * 0.5, s * 0.22); }
    }
  } else if (loc === 'tundra') {
    const x = 104 - (t * 0.45) % 120, q = P(x, 6.45, 0), X = q[0], Y = q[1];
    ctx.fillStyle = PAL.coral; ctx.fillRect(X + s * 0.6, Y - s * 0.55, s * 0.9, s * 0.35);
    ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X + s * 0.5, Y - s * 0.1); ctx.lineTo(X + s * 1.6, Y - s * 0.1); ctx.stroke();
    for (const dx of [0, -0.8]) { ctx.fillStyle = PAL.wood; ctx.beginPath(); ctx.ellipse(X + dx * s, Y - s * 0.45, s * 0.35, s * 0.2, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(X + dx * s - s * 0.35, Y - s * 0.7, s * 0.13, 0, TAU); ctx.fill(); }
  }
}
function prop(ctx, kind, q, s, t, night, light) {
  const X = q[0], Y = q[1];
  const fill = (c) => (ctx.fillStyle = c);
  const rect = (x, y, w, h, r = 0) => { ctx.beginPath(); ctx.roundRect(X + x * s, Y + y * s, w * s, h * s, r * s); ctx.fill(); };
  const disc = (x, y, r) => { ctx.beginPath(); ctx.arc(X + x * s, Y + y * s, r * s, 0, TAU); ctx.fill(); };
  const sh = (rx, ry = rx * 0.26) => { fill('rgba(70,55,79,0.16)'); ctx.beginPath(); ctx.ellipse(X, Y, rx * s, ry * s, 0, 0, TAU); ctx.fill(); };
  const rim = alpha(PAL.ink, 0.34);
  switch (kind) {
    case 'dock': {
      const dir = cam.view === 'top' && cam.mirror ? -1 : 1;
      ctx.save();
      if (dir < 0) { ctx.translate(X, Y); ctx.scale(-1, 1); ctx.translate(-X, -Y); }
      fill('rgba(70,55,79,0.15)'); ctx.fillRect(X - 2.2 * s, Y - 0.12 * s, 4.6 * s, 0.28 * s);
      fill(PAL.woodDark); for (let i = 0; i < 5; i++) rect(-2.0 + i * 1.0, -0.85, 0.14, 0.95);
      fill(PAL.wood); rect(-2.2, -0.95, 4.6, 0.28, 0.05);
      ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.strokeRect(X - 2.2 * s, Y - 0.95 * s, 4.6 * s, 0.28 * s);
      ctx.strokeStyle = alpha(PAL.wood2, 0.7); for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.moveTo(X + (-2.2 + i * 0.46) * s, Y - 0.95 * s); ctx.lineTo(X + (-2.2 + i * 0.46) * s, Y - 0.67 * s); ctx.stroke(); }
      fill(PAL.wood2); rect(-1.7, -1.42, 0.55, 0.46, 0.06); rect(-1.05, -1.32, 0.45, 0.36, 0.06); fill(PAL.coral); rect(1.2, -1.28, 0.4, 0.32, 0.12);
      ctx.restore();
      break;
    }
    case 'lighthouse': {
      fill(PAL.stone2); ctx.beginPath(); ctx.ellipse(X, Y + 0.1 * s, 1.05 * s, 0.42 * s, 0, Math.PI, 0); ctx.fill();
      fill(PAL.cream); ctx.beginPath(); ctx.moveTo(X - 0.38 * s, Y); ctx.lineTo(X - 0.26 * s, Y - 2.3 * s); ctx.lineTo(X + 0.26 * s, Y - 2.3 * s); ctx.lineTo(X + 0.38 * s, Y); ctx.closePath(); ctx.fill();
      fill(PAL.coral); ctx.fillRect(X - 0.34 * s, Y - 1.5 * s, 0.68 * s, 0.3 * s); ctx.fillRect(X - 0.31 * s, Y - 0.75 * s, 0.62 * s, 0.3 * s);
      ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X - 0.38 * s, Y); ctx.lineTo(X - 0.26 * s, Y - 2.3 * s); ctx.lineTo(X + 0.26 * s, Y - 2.3 * s); ctx.lineTo(X + 0.38 * s, Y); ctx.stroke();
      fill(PAL.ink); rect(-0.34, -2.75, 0.68, 0.45, 0.06);
      fill(PAL.glassLit); rect(-0.2, -2.65, 0.4, 0.28, 0.04);
      if (night > 0.25) light(X, Y - 2.5 * s, s * 3.5, PAL.glassLit, night * 0.7);
      break;
    }
    case 'ship': {
      const bob = Math.sin(t * 0.65) * 0.07 * s;
      ctx.save(); ctx.translate(0, bob);
      fill(alpha(PAL.waterDeep, 0.38)); ctx.beginPath(); ctx.ellipse(X, Y, 3.0 * s, 0.38 * s, 0, 0, TAU); ctx.fill();
      fill(PAL.woodDark); ctx.beginPath(); ctx.moveTo(X - 3.0 * s, Y - 1.45 * s); ctx.lineTo(X + 3.1 * s, Y - 1.65 * s); ctx.lineTo(X + 2.2 * s, Y - 0.15 * s); ctx.lineTo(X - 2.4 * s, Y - 0.15 * s); ctx.closePath(); ctx.fill();
      fill(PAL.wood); ctx.fillRect(X - 2.8 * s, Y - 1.32 * s, 5.7 * s, 0.24 * s);
      fill(PAL.cream); for (let i = 0; i < 4; i++) disc(-1.7 + i * 1.1, -0.9, 0.12);
      fill(PAL.woodDark); ctx.fillRect(X - 0.9 * s, Y - 5.5 * s, 0.13 * s, 4.1 * s); ctx.fillRect(X + 1.0 * s, Y - 4.6 * s, 0.11 * s, 3.2 * s);
      for (const [mx, top, h, w] of [[-0.84, -5.3, 1.8, 1.25], [-0.84, -3.3, 1.6, 1.4], [1.05, -4.4, 1.4, 1.05], [1.05, -2.8, 1.15, 1.15]]) {
        fill(PAL.cream); ctx.beginPath(); ctx.moveTo(X + (mx - w) * s, Y + top * s); ctx.quadraticCurveTo(X + mx * s, Y + (top + h * 0.4) * s, X + (mx + w) * s, Y + top * s); ctx.lineTo(X + (mx + w * 0.9) * s, Y + (top + h) * s); ctx.lineTo(X + (mx - w * 0.9) * s, Y + (top + h) * s); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.stroke();
        fill(alpha(PAL.coral, 0.6)); ctx.fillRect(X + (mx - w * 0.9) * s, Y + (top + h * 0.45) * s, w * 1.8 * s, 0.16 * s);
      }
      A_banner(ctx, X - 0.84 * s, Y - 5.5 * s, s * 0.55, t, PAL.teal);
      ctx.restore();
      if (night > 0.3) light(X + 2.4 * s, Y - 1.8 * s, s * 1.4, PAL.emberHot, night * 0.8);
      break;
    }
    case 'nets': sh(1.1); fill(PAL.wood2); rect(-1, -1.3, 0.1, 1.3); rect(0.9, -1.3, 0.1, 1.3); ctx.strokeStyle = alpha(PAL.ink, 0.35); ctx.lineWidth = 1; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(X + (-1 + i * 0.3) * s, Y - 1.25 * s); ctx.lineTo(X + (-0.8 + i * 0.27) * s, Y - 0.4 * s); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(X - s, Y - 1.25 * s); ctx.quadraticCurveTo(X, Y - 0.9 * s, X + s, Y - 1.25 * s); ctx.stroke(); fill(PAL.sky); rect(-0.6, -0.35, 0.5, 0.35, 0.1); break;
    case 'barrels': sh(0.8); for (const [dx, c] of [[-0.45, PAL.wood], [0.1, PAL.wood2], [-0.15, PAL.wood]]) { fill(c); rect(dx, dx === -0.15 ? -1.2 : -0.62, 0.5, 0.6, 0.12); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.stroke(); } fill(PAL.sky); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(X + (0.3 + i * 0.15) * s, Y - 0.1 * s, 0.18 * s, 0.07 * s, 0.3, 0, TAU); ctx.fill(); } break;
    case 'boatUp': sh(1.3); fill(PAL.teal); ctx.beginPath(); ctx.ellipse(X, Y - 0.35 * s, 1.3 * s, 0.4 * s, 0, Math.PI, 0); ctx.fill(); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.stroke(); fill(PAL.cream); ctx.fillRect(X - 1.25 * s, Y - 0.42 * s, 2.5 * s, 0.1 * s); fill(PAL.wood); ctx.fillRect(X + 0.4 * s, Y - 1.1 * s, 0.1 * s, 0.75 * s); break;
    case 'buoy': { const b = Math.sin(t * 1.4) * 0.05 * s; fill(PAL.coral); ctx.beginPath(); ctx.arc(X, Y - 0.35 * s + b, 0.3 * s, 0, TAU); ctx.fill(); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.stroke(); fill(PAL.cream); ctx.fillRect(X - 0.3 * s, Y - 0.4 * s + b, 0.6 * s, 0.1 * s); break; }
    case 'crabpot': sh(0.5); fill(PAL.wood2); rect(-0.4, -0.5, 0.8, 0.5, 0.1); ctx.strokeStyle = alpha(PAL.cream, 0.6); ctx.lineWidth = 1; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(X + (-0.4 + i * 0.2) * s, Y - 0.5 * s); ctx.lineTo(X + (-0.4 + i * 0.2) * s, Y); ctx.stroke(); } break;
    case 'shell': fill(PAL.peach); ctx.beginPath(); ctx.arc(X, Y - 0.05 * s, 0.25 * s, Math.PI, 0); ctx.fill(); break;
    case 'gull': { const fy = Math.sin(t * 2.2 + X) * 0.13 * s, gx = X + Math.sin(t * 0.25 + X) * 1.6 * s; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(gx - 0.4 * s, Y - 3.4 * s + fy); ctx.quadraticCurveTo(gx - 0.2 * s, Y - 3.6 * s, gx, Y - 3.4 * s); ctx.quadraticCurveTo(gx + 0.2 * s, Y - 3.6 * s, gx + 0.4 * s, Y - 3.4 * s + fy); ctx.stroke(); break; }
    case 'column': sh(0.7); fill(PAL.stone); rect(-0.3, -2.4, 0.6, 2.4); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.strokeRect(X - 0.3 * s, Y - 2.4 * s, 0.6 * s, 2.4 * s); ctx.strokeStyle = alpha(PAL.stone2, 0.8); for (const k of [-0.15, 0, 0.15]) { ctx.beginPath(); ctx.moveTo(X + k * s, Y - 2.3 * s); ctx.lineTo(X + k * s, Y); ctx.stroke(); } fill(PAL.stone2); rect(-0.42, -2.55, 0.84, 0.2); fill(PAL.hill2); ctx.beginPath(); ctx.ellipse(X, Y, 0.8 * s, 0.22 * s, 0, Math.PI, 0); ctx.fill(); break;
    case 'head': sh(1.3); fill(PAL.stone); ctx.beginPath(); ctx.ellipse(X, Y - 1.1 * s, 1.0 * s, 1.2 * s, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(X - s, Y - 1.1 * s, 2 * s, 0.9 * s); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.strokeRect(X - s, Y - 1.1 * s, 2 * s, 0.9 * s); fill(PAL.stone2); rect(-0.55, -1.3, 0.35, 0.12); rect(0.2, -1.3, 0.35, 0.12); rect(-0.1, -1.1, 0.2, 0.45, 0.05); rect(-0.3, -0.55, 0.6, 0.08); fill(PAL.mustard); rect(-1.1, -2.0, 2.2, 0.35, 0.1); fill(PAL.hill2); ctx.beginPath(); ctx.ellipse(X, Y - 0.1 * s, 1.5 * s, 0.4 * s, 0, Math.PI, 0); ctx.fill(); break;
    case 'obelisk': sh(0.6); fill(PAL.stone2); ctx.beginPath(); ctx.moveTo(X - 0.4 * s, Y); ctx.lineTo(X - 0.28 * s, Y - 3.2 * s); ctx.lineTo(X, Y - 3.6 * s); ctx.lineTo(X + 0.28 * s, Y - 3.2 * s); ctx.lineTo(X + 0.4 * s, Y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.stroke(); fill(PAL.gold); ctx.beginPath(); ctx.moveTo(X - 0.28 * s, Y - 3.2 * s); ctx.lineTo(X, Y - 3.6 * s); ctx.lineTo(X + 0.28 * s, Y - 3.2 * s); ctx.fill(); fill(alpha(PAL.ink, 0.3)); for (let i = 0; i < 4; i++) rect(-0.1, -2.8 + i * 0.6, 0.2, 0.25); break;
    case 'arch': sh(1.2); fill(PAL.stone); rect(-1.3, -2.4, 0.5, 2.4); rect(0.8, -1.6, 0.5, 1.6); fill(PAL.stone2); rect(-1.4, -2.7, 1.6, 0.35); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.strokeRect(X - 1.4 * s, Y - 2.7 * s, 1.6 * s, 0.35 * s); break;
    case 'palm': { sh(0.7); ctx.strokeStyle = PAL.wood; ctx.lineWidth = 0.22 * s; ctx.beginPath(); ctx.moveTo(X, Y); ctx.quadraticCurveTo(X + 0.6 * s, Y - 1.8 * s, X + 0.3 * s, Y - 3.4 * s); ctx.stroke(); const sw = Math.sin(t * 0.7) * 0.08; fill(PAL.moss); for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.55 + sw; ctx.beginPath(); ctx.ellipse(X + 0.3 * s + Math.cos(a) * 0.8 * s, Y - 3.4 * s + Math.sin(a) * 0.5 * s + 0.3 * s, 0.9 * s, 0.2 * s, a, 0, TAU); ctx.fill(); } fill(PAL.wood2); disc(0.3, -3.2, 0.15); break; }
    case 'tent': sh(1.35); fill(PAL.cream); ctx.beginPath(); ctx.moveTo(X - 1.4 * s, Y); ctx.lineTo(X - 0.9 * s, Y - 1.4 * s); ctx.lineTo(X + 0.9 * s, Y - 1.4 * s); ctx.lineTo(X + 1.4 * s, Y); ctx.closePath(); ctx.fill(); fill(PAL.coral); for (let i = 0; i < 4; i++) ctx.fillRect(X + (-0.9 + i * 0.5) * s, Y - 1.4 * s, 0.22 * s, 1.4 * s); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X - 1.4 * s, Y); ctx.lineTo(X - 0.9 * s, Y - 1.4 * s); ctx.lineTo(X + 0.9 * s, Y - 1.4 * s); ctx.lineTo(X + 1.4 * s, Y); ctx.stroke(); fill(alpha(PAL.ink, 0.3)); rect(-0.25, -0.8, 0.5, 0.8); break;
    case 'cactus': sh(0.5); fill('#8fa478'); rect(-0.18, -1.6, 0.36, 1.6, 0.18); rect(-0.6, -1.2, 0.22, 0.6, 0.11); rect(0.38, -1.4, 0.22, 0.7, 0.11); ctx.fillRect(X - 0.6 * s, Y - 0.75 * s, 0.45 * s, 0.16 * s); ctx.fillRect(X + 0.15 * s, Y - 0.85 * s, 0.45 * s, 0.16 * s); fill(PAL.rose); disc(0, -1.62, 0.1); break;
    case 'skull': fill(PAL.cream); ctx.beginPath(); ctx.ellipse(X, Y - 0.2 * s, 0.35 * s, 0.2 * s, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = PAL.cream; ctx.lineWidth = 0.08 * s; ctx.beginPath(); ctx.moveTo(X - 0.3 * s, Y - 0.25 * s); ctx.quadraticCurveTo(X - 0.6 * s, Y - 0.6 * s, X - 0.45 * s, Y - 0.75 * s); ctx.moveTo(X + 0.3 * s, Y - 0.25 * s); ctx.quadraticCurveTo(X + 0.6 * s, Y - 0.6 * s, X + 0.45 * s, Y - 0.75 * s); ctx.stroke(); break;
    case 'lizard': { const lx = X + Math.sin(t * 0.5) * 0.5 * s; fill(PAL.sage); ctx.beginPath(); ctx.ellipse(lx, Y - 0.1 * s, 0.35 * s, 0.09 * s, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = PAL.sage; ctx.lineWidth = 0.06 * s; ctx.beginPath(); ctx.moveTo(lx - 0.3 * s, Y - 0.1 * s); ctx.quadraticCurveTo(lx - 0.6 * s, Y - 0.1 * s, lx - 0.7 * s, Y - 0.25 * s); ctx.stroke(); break; }
    case 'igloo': sh(1.4); fill('#f4f7fa'); ctx.beginPath(); ctx.ellipse(X, Y, 1.4 * s, 1.2 * s, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.stroke(); ctx.strokeStyle = alpha(PAL.stone2, 0.6); for (const h of [0.4, 0.8]) { ctx.beginPath(); ctx.ellipse(X, Y, 1.4 * s * Math.sqrt(1 - (h / 1.2) ** 2), 0.01, 0, 0, Math.PI); ctx.moveTo(X - 1.4 * s * Math.sqrt(1 - (h / 1.2) ** 2), Y - h * s); ctx.lineTo(X + 1.4 * s * Math.sqrt(1 - (h / 1.2) ** 2), Y - h * s); ctx.stroke(); } fill(night > 0.3 ? PAL.glassLit : alpha(PAL.ink, 0.35)); ctx.beginPath(); ctx.ellipse(X + 0.6 * s, Y, 0.4 * s, 0.5 * s, 0, Math.PI, 0); ctx.fill(); if (night > 0.3) light(X + 0.6 * s, Y - 0.3 * s, s * 1.5, PAL.emberHot, night * 0.7); break;
    case 'fishhole': { fill(alpha(PAL.waterDeep, 0.9)); ctx.beginPath(); ctx.ellipse(X, Y, 0.45 * s, 0.14 * s, 0, 0, TAU); ctx.fill(); fill(PAL.coral); rect(-1.3, -0.95, 0.45, 0.55, 0.15); fill(PAL.skin); disc(-1.08, -1.1, 0.16); fill(PAL.cream); ctx.beginPath(); ctx.arc(X - 1.08 * s, Y - 1.16 * s, 0.17 * s, Math.PI, 0); ctx.fill(); ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1; const tug = Math.max(0, Math.sin(t * 0.9)) * 0.15 * s; ctx.beginPath(); ctx.moveTo(X - 0.9 * s, Y - 0.8 * s); ctx.lineTo(X - 0.1 * s, Y - 1.4 * s + tug); ctx.lineTo(X, Y); ctx.stroke(); break; }
    case 'snowman': sh(0.5); fill('#fbfbfd'); disc(0, -0.45, 0.45); disc(0, -1.15, 0.3); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(X, Y - 0.45 * s, 0.45 * s, 0, TAU); ctx.stroke(); fill(PAL.coral); ctx.beginPath(); ctx.moveTo(X + 0.2 * s, Y - 1.15 * s); ctx.lineTo(X + 0.5 * s, Y - 1.1 * s); ctx.lineTo(X + 0.2 * s, Y - 1.05 * s); ctx.fill(); fill(PAL.rose); ctx.fillRect(X - 0.3 * s, Y - 0.9 * s, 0.6 * s, 0.1 * s); break;
    case 'ice': sh(0.75); fill(alpha('#d8ecf6', 0.92)); for (const [dx, h] of [[-0.3, 1.2], [0, 1.8], [0.35, 1.0]]) { ctx.beginPath(); ctx.moveTo(X + dx * s - 0.18 * s, Y); ctx.lineTo(X + dx * s, Y - h * s); ctx.lineTo(X + dx * s + 0.18 * s, Y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = alpha('#9db6ca', 0.5); ctx.lineWidth = 1; ctx.stroke(); } break;
    case 'sled': sh(1.0); fill(PAL.coral); rect(-0.8, -0.6, 1.6, 0.35, 0.08); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.strokeRect(X - 0.8 * s, Y - 0.6 * s, 1.6 * s, 0.35 * s); ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X - 0.9 * s, Y - 0.1 * s); ctx.lineTo(X + 0.9 * s, Y - 0.1 * s); ctx.quadraticCurveTo(X + 1.2 * s, Y - 0.1 * s, X + 1.1 * s, Y - 0.5 * s); ctx.stroke(); fill(PAL.wood2); rect(-0.5, -1.0, 0.5, 0.4, 0.06); break;
    case 'totem': sh(0.6); fill(PAL.wood); rect(-0.3, -2.6, 0.6, 2.6, 0.05); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.strokeRect(X - 0.3 * s, Y - 2.6 * s, 0.6 * s, 2.6 * s); for (const [y, c] of [[-2.5, PAL.teal], [-1.7, PAL.coral], [-0.9, PAL.mustard]]) { fill(c); rect(-0.35, y, 0.7, 0.18); fill(PAL.ink); disc(-0.12, y + 0.45, 0.06); disc(0.12, y + 0.45, 0.06); } fill(PAL.wood2); rect(-0.8, -2.2, 0.5, 0.2); rect(0.3, -2.2, 0.5, 0.2); break;
    case 'seal': { const b = Math.sin(t * 1.1) * 0.04 * s; sh(0.65); fill(PAL.stone2); ctx.beginPath(); ctx.ellipse(X, Y - 0.25 * s, 0.6 * s, 0.25 * s, -0.15, 0, TAU); ctx.fill(); disc(0.55, -0.55 + b / s, 0.2); fill(PAL.ink); disc(0.62, -0.6 + b / s, 0.035); break; }
  }
}
function A_banner(ctx, x, y, s, t, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y);
  for (let i = 0; i <= 5; i++) ctx.lineTo(x + (i / 5) * s * 1.4, y + Math.sin(t * 4 - i) * s * 0.06 * i);
  ctx.lineTo(x, y + s * 0.5); ctx.fill();
}
