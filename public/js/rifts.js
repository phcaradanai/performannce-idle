import { worldBox } from './focus-occlusion.js';
// Rift Packs and kingdom locations.
//  * a Rift Pack is the world the Rift opens onto: its colours, its weather and three kinds of foe
//  * packs are unlocked with resources; summoning one attunes the Rift to it (a short ritual)
//  * locations are provinces the kingdom can move its seat to: each repaints the land and
//    brings its own home rift (coast: the Tide, desert: the Dune, tundra: the Frost)
// Bounties stay a fixed pool per wave, so no pack or place pays more than another.
import { S, live, toast, canAfford, pay, season, burst, RIFT_X, roadZ, decor } from './world.js';
import { cam, topShoreZ } from './cam.js';
import { blit, sprite } from './art.js';
import { PAL, alpha, rand, pick, clamp, applyTheme, themeId, TAU, mixHex, tint, shade, retune, H, theme } from './util.js';
import { t as tr } from './i18n.js';
import { note } from './insight.js';
import { VALLEY } from './artdir.js';
import { iglooModel, provinceModels } from './valley-art.js';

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
    // keep all natural decor strictly on dry land when outside the Vale
    if (loc !== 'vale' && o.z > topShoreZ(o.x) - (loc === 'coast' ? 0.55 : 0.25)) { o.hide = true; continue; }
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
    prop(ctx, 'lighthouse', [W * 0.90, y0 + 1], 12.3, 0, 1);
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
    // Broken ridgelines and gullies keep the mountains in the same painted
    // distance as the hills. Only the high, windward snow catches the light.
    const scale = clamp(hy / 140, 0.30, 1);
    const frost = mixHex(H('#d6e4f1'), PAL.haze, 0.25);
    for (const [center, height, width, lean] of [[0.10, 46, 65, .10], [0.31, 62, 89, -.08], [0.58, 54, 74, .16], [0.86, 42, 68, -.15]]) {
      const x = W * center, h = height * scale, w = width * Math.min(1.35, 0.6 + W / 1450);
      const peak = x + lean * w, y = hy - h;
      const wash = ctx.createLinearGradient(0, y, 0, hy + 5);
      wash.addColorStop(0, mixHex(PAL.hill1, frost, 0.35));
      wash.addColorStop(0.64, PAL.hill1);
      wash.addColorStop(1, mixHex(PAL.hill2, PAL.haze, 0.37));
      ctx.fillStyle = wash;
      ctx.beginPath(); ctx.moveTo(x - w, hy);
      ctx.quadraticCurveTo(x - w * .61, hy - h * .21, x - w * .44, hy - h * .43);
      ctx.lineTo(peak - w * .22, y + h * .23);
      ctx.quadraticCurveTo(peak - w * .06, y + h * .035, peak, y);
      ctx.quadraticCurveTo(peak + w * .12, y + h * .17, peak + w * .23, y + h * .25);
      ctx.lineTo(x + w * .53, hy - h * .43);
      ctx.quadraticCurveTo(x + w * .69, hy - h * .17, x + w, hy);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = alpha(shade(PAL.hill1, 0.23), 0.34);
      ctx.beginPath(); ctx.moveTo(peak, y + h * .035);
      ctx.quadraticCurveTo(peak + w * .17, y + h * .32, peak + w * .07, y + h * .51);
      ctx.quadraticCurveTo(x + w * .32, hy - h * .16, x + w * .64, hy);
      ctx.lineTo(x + w, hy); ctx.quadraticCurveTo(x + w * .69, hy - h * .17, x + w * .53, hy - h * .43);
      ctx.lineTo(peak + w * .23, y + h * .25); ctx.quadraticCurveTo(peak + w * .13, y + h * .18, peak, y + h * .035); ctx.fill();
      const cap = ctx.createLinearGradient(0, y, 0, y + h * .54);
      cap.addColorStop(0, alpha(frost, 0.88)); cap.addColorStop(1, alpha(frost, 0));
      ctx.fillStyle = cap;
      ctx.beginPath(); ctx.moveTo(peak - w * .27, y + h * .31);
      ctx.quadraticCurveTo(peak - w * .09, y + h * .055, peak, y);
      ctx.quadraticCurveTo(peak + w * .12, y + h * .16, peak + w * .28, y + h * .31);
      ctx.quadraticCurveTo(peak + w * .13, y + h * .25, peak + w * .09, y + h * .47);
      ctx.lineTo(peak - w * .05, y + h * .30); ctx.quadraticCurveTo(peak - w * .17, y + h * .35, peak - w * .28, y + h * .52);
      ctx.closePath(); ctx.fill();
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
const CACTUS_SHAPE = new Path2D('M-.18 0L-.175 -.52Q-.63 -.50 -.64 -.95L-.64 -1.07Q-.63 -1.29 -.50 -1.26Q-.39 -1.24 -.40 -1.07L-.39 -.91Q-.36 -.76 -.173 -.77L-.165 -1.45Q-.15 -1.66 .03 -1.66Q.24 -1.65 .23 -1.42L.226 -1.0Q.43 -1.0 .44 -1.23L.45 -1.38Q.45 -1.52 .56 -1.52Q.67 -1.52 .68 -1.36L.68 -1.24Q.69 -.78 .227 -.74L.194 -.027Q.013 .053 -.18 0Z');
const IGLOO_DOME = new Path2D('M-1.4 -.025 C-1.38 -.65 -.89 -1.24 -.1 -1.26 C.69 -1.32 1.24 -.9 1.36 -.16 Q1.12 .08 -.41 .06 Q-1.13 .05 -1.4 -.025Z');
const IGLOO_TUNNEL = new Path2D('M.27 .015Q.29 -.58 .69 -.62Q1.06 -.67 1.16 -.23L1.19 .001Q.76 .128 .27 .015Z');
const IGLOO_DOOR = new Path2D('M.59 .061Q.60 -.47 .85 -.46Q1.09 -.46 1.09 .028Q.86 .091 .59 .061Z');
const SEAL_TAIL = new Path2D('M-.46 -.13Q-.82 -.04 -.86 -.26Q-.68 -.27 -.63 -.19Q-.75 -.36 -.66 -.39Q-.50 -.37 -.41 -.19Z');
const SEAL_BODY = new Path2D('M-.67 -.22C-.39 -.48 -.07 -.62 .29 -.43Q.54 -.33 .62 -.20Q.61 -.03 .18 -.03Q-.35 .07 -.67 -.22Z');
const SEAL_FLIPPER = new Path2D('M.25 -.16Q.18 .016 -.078 .005Q-.15 -.07 .066 -.184Z');

// ground props: what lives in each province (depth-sorted with the diorama)
// Each entry: [kind, x, z] — anchored to one world coordinate across every dock orientation.
const PROPS = {
  coast: [['dock', 82, 6.9], ['ship', 84.5, 8.1], ['lighthouse', 89.5, 6.45], ['nets', 28.2, 6.6], ['barrels', 31.6, 6.2], ['boatUp', 11.2, -6.4], ['buoy', 92, -6.4], ['shell', 40.5, 6.6], ['gull', 60, 5.9], ['gull', 20, 5.8], ['crabpot', 46.2, -5.6]],
  dune: [['column', 76, 4.6], ['column', 79, 5.2], ['head', 85.5, 4.8], ['obelisk', 90.5, -4.4], ['arch', 72.5, -5.0], ['cactus', 63.5, 5.8], ['cactus', 8.4, -6.4], ['palm', 2.2, -5.2], ['palm', 1.2, -3.0], ['tent', 29.6, 6.6], ['skull', 72.8, 4.0], ['lizard', 58.5, -4.9]],
  tundra: [['igloo', 76.5, 4.8], ['igloo', 81, 5.6], ['fishhole', 85.5, -4.4], ['snowman', 13.4, -6.3], ['ice', 90, 5.4], ['ice', 70.5, 5.2], ['sled', 29.2, 6.6], ['totem', 64.5, 5.6], ['seal', 88.5, -5.6]],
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
// landmarks are drawn a little larger than life so the place reads from across the room
const PROP_BIG = { column: 1.4, head: 1.5, obelisk: 1.4, arch: 1.4, igloo: 1.35, totem: 1.3, ship: 1.15, palm: 1.2, tent: 1.25, lighthouse: 1.1 };
// for the Lab's contact sheet: every province prop ('tundra:igloo' …), drawn at its scene scale with no lights
export const PROP_LIST = () => [...new Set(Object.entries(PROPS).flatMap(([loc, l]) => l.map(([k]) => loc + ':' + k)))];
// where the first prop of a kind stands in this view (the Lab's 'Show in scene' finds it here)
export function propSpot(loc, kind) {
  const s = PROPS[loc]?.find((p) => p[0] === kind); if (!s) return null;
  return { x: s[1], z: s[2], big: PROP_BIG[kind] || 1 };
}
export function drawPropAt(ctx, kind, x, y, s, t, night = 0) { prop(ctx, kind, [x, y], s * (PROP_BIG[kind] || 1), t, night, () => {}, false); }
export function collectProvince({ add, light, hit }, P, t, night) {
  const loc = location();
  dress(loc);
  const list = PROPS[loc];
  if (!list) return;
  // in the bird's-eye view the province's edge shows: sea, dunes or ice along the far side
  if (cam.view === 'top') { add(-100, 9, (ctx) => edgeBand(ctx, loc, t, P), -1e6); add(50, 7.6, (ctx) => edgeTraffic(ctx, loc, t, P), 0); }
  const BIG = PROP_BIG;
  const top = cam.view === 'top';
  for (const propSite of list) {
    const [kind, x, z] = propSite;
    const k = (BIG[kind] || 1) * (top && z > 6.2 ? 0.88 : 1);
    const large = ['ship', 'lighthouse', 'palm', 'column', 'obelisk', 'arch', 'igloo', 'tent', 'head', 'dock'].includes(kind);
    add(x, z, (ctx) => {
      const q = P(x, z, 0), sx = q[0], sy = q[1], s = cam.ks * k;
      prop(ctx, kind, q, s, t, night, light);
      if (kind === 'igloo') hit?.(sx - s * 1.44, sy - s * 1.39, sx + s * 1.45, sy + s * 0.19, 'province', propSite, tr('prop.igloo'));
    }, kind === 'dock' ? -0.5 : 0,
      { id: 'prov:' + kind, key: propSite, cover: large ? 'local' : 'whole', bounds: () => worldBox(x, z, (kind === 'ship' ? 3.35 : 2.8) * k, (kind === 'gull' ? 4.1 : 5.8) * k, 0.8) });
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
const SHIP_HULL = new Path2D('M-3 -1.48 Q-1.45 -1.33 .1 -1.42 Q1.75 -1.48 3.1 -1.67 Q2.67 -.65 2.18 -.19 Q.25 -.02 -2.27 -.16 Q-2.74 -.62 -3 -1.48Z');
const SHIP_RAIL = new Path2D('M-2.94 -1.40 Q.24 -1.40 3.04 -1.57 L2.88 -1.33 Q.1 -1.12 -2.83 -1.18Z');
const SHIP_SAIL = new Path2D('M-1 0 Q-.02 .30 1 0 Q.91 .47 .91 .95 Q.01 1.12 -.89 .92 Q-.88 .46 -1 0Z');
const SHIP_SEAM = new Path2D('M-.92 .53 Q0 .72 .94 .54');
const BARREL_BODY = new Path2D('M-.207 .014 Q0 -.085 .208 .014 Q.284 .287 .211 .528 Q0 .645 -.208 .529 Q-.28 .305 -.207 .014Z');
const DINGHY = new Path2D('M-1.29 -.34 Q-.98 -.67 -.35 -.75 Q.46 -.88 1.3 -.35 Q1.02 -.19 .43 -.09 Q-.57 -.04 -1.29 -.34Z');
const DINGHY_SEAM = new Path2D('M-1.16 -.32 Q-.29 -.48 .57 -.33 Q.98 -.28 1.19 -.34');
const COLUMN_SHAFT = new Path2D('M-.30 -.13 Q-.37 -1.13 -.246 -2.43 L.229 -2.44 Q.344 -1.2 .30 -.14 Q0 -.032 -.30 -.13Z');
const CARVED_HEAD = new Path2D('M-.89 -.16 Q-1 -.8 -.94 -1.62 Q-.78 -2.27 -.04 -2.32 Q.66 -2.31 .92 -1.72 Q1.04 -.86 .88 -.22 Q.18 .07 -.89 -.16Z');
const CARVED_BAND = new Path2D('M-.95 -1.8 Q-.04 -2.01 .93 -1.84 L1 -1.58 Q.04 -1.68 -.99 -1.48Z');
const CARVED_NOSE = new Path2D('M-.15 -1.36 Q0 -1.42 .15 -1.34 L.25 -.90 Q.19 -.81 -.19 -.86Z');
const OBELISK_FRONT = new Path2D('M-.43 -.08 L-.31 -3.19 L.075 -3.28 L.11 -.045Z');
const OBELISK_SIDE = new Path2D('M.075 -3.28 L.277 -3.18 L.411 -.15 L.11 -.045Z');
const OBELISK_TIP = new Path2D('M-.31 -3.19 L-.014 -3.61 L.277 -3.18 L.075 -3.28Z');
const OBELISK_TIP_SIDE = new Path2D('M-.014 -3.61 L.277 -3.18 L.075 -3.28Z');
const RUIN_FAR = new Path2D('M-.88 -2.52 L-.64 -2.39 L-.66 -.19 L-.89 -.02Z M1.14 -2.54 L1.40 -2.40 L1.37 -.17 L1.15 .02Z');
const RUIN_UPRIGHTS = new Path2D('M-1.32 -.05 L-1.24 -1.19 L-1.34 -2.47 L-.86 -2.57 L-.82 -1.39 L-.90 -.03Z M.77 -.06 L.68 -.61 L.78 -1.31 L.70 -2.48 L1.16 -2.50 L1.19 -1.18 L1.11 .03Z');
const RUIN_LINTEL = new Path2D('M-1.44 -2.67 L-.83 -2.80 L.27 -2.73 L1.33 -2.76 L1.42 -2.45 L.55 -2.37 L-.41 -2.47 L-1.37 -2.35Z');
const RUIN_CAP = new Path2D('M-1.44 -2.67 L-.83 -2.80 L.27 -2.73 L1.33 -2.76 L1.20 -2.66 L.27 -2.60 L-.81 -2.68 L-1.38 -2.56Z');
const RUIN_SEAMS = new Path2D('M-.83 -2.65 L-.72 -2.53 L-.77 -2.45 M.34 -2.63 L.44 -2.54 M-1.28 -1.30 L-1.13 -1.35 L-.89 -1.25 M.74 -.64 L.94 -.56');
const PALM_TRUNK = new Path2D('M-.152 0 Q.43 -1.52 .19 -3.36 L.39 -3.37 Q.65 -1.54 .095 .035Z');
const PALM_FROND = new Path2D('M0 -.04 Q.28 -.36 .72 -.28 Q1.17 -.19 1.36 .22 Q.88 .02 .63 .015 Q.36 .09 0 .08Z');
const TENT_CANVAS = new Path2D('M-1.39 -.035 Q-1.10 -.68 -.93 -1.39 Q-.15 -1.49 .91 -1.39 Q1.09 -.61 1.42 -.02 Q.14 .09 -1.39 -.035Z');
const TENT_STRIPES = new Path2D('M-.79 -1.42 L-.56 -1.44 Q-.65 -.66 -.91 -.01 L-1.15 -.03 Q-.92 -.66 -.79 -1.42Z M-.22 -1.45 L.028 -1.45 L.01 .035 L-.26 .03Z M.36 -1.45 L.61 -1.43 Q.67 -.64 .94 .018 L.69 .035 Q.45 -.7 .36 -1.45Z');
const TENT_SIDE = new Path2D('M.91 -1.39 Q1.11 -.6 1.42 -.02 L.89 .025 Q.84 -.69 .61 -1.43Z');
const TENT_DOOR = new Path2D('M-.24 .036 Q-.29 -.73 .02 -.86 Q.33 -.80 .43 .031Z');
const SNOWMAN_NOSE = new Path2D('M.16 -1.14 Q.38 -1.185 .48 -1.078 L.153 -1.052Z');
const SLED_RUNNERS = new Path2D('M-.93 -.075 Q-.14 -.10 .79 -.08 Q1.18 -.08 1.10 -.39 M-.60 -.24 Q.34 -.27 .97 -.24 Q1.17 -.25 1.07 -.52 M-.61 -.12 L-.48 -.44 M.51 -.1 L.59 -.44');
const SLED_DECK = new Path2D('M-.99 -.49 Q-.90 -.58 -.71 -.62 L.82 -.62 Q.99 -.58 1.06 -.47 L.88 -.28 L-.91 -.29Z');

// Quiet props use the normal sprite cache; the ship, palms and fishing line still animate live.
const PROP_BOX = {
  dock: [5.1, 1.6], barrels: [2.1, 1.3], boatUp: [2.8, 1.2], crabpot: [1.2, 0.6],
  column: [1.8, 2.7], head: [3.1, 2.4], obelisk: [1.4, 3.7], arch: [3.1, 2.9],
  tent: [3.1, 1.6], snowman: [1.2, 1.6], sled: [2.4, 1.2],
};
const VALLEY_PROP_BOX = { nets: [2.45, 1.5], shell: [0.85, 0.6], skull: [1.48, 0.82] };
function prop(ctx, kind, q, s, t, night, light, cached = true) {
  if (VALLEY && kind === 'igloo') {
    const [x, y] = q, lit = night > 0.3;
    const high = cam.view === 'top' || (cached && cam.showcase);
    if (cached) {
      // The artist already painted the snow and its clean edge in the model.
      const model = sprite(`province:igloo:valley:${high}:${lit}`, 3.5, 1.95,
        (g, _view, px) => iglooModel(g, px, high, lit));
      blit(ctx, model, x, y, s / cam.ks);
    } else {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      iglooModel(ctx, 1 / s, high, lit);
      ctx.restore();
    }
    if (lit) light(x + 0.99 * s, y + 0.09 * s, s * 1.3, PAL.emberHot, night * 0.56);
    return;
  }
  const painter = VALLEY && provinceModels[kind];
  if (painter) {
    const [x, y] = q;
    const box = PROP_BOX[kind] || VALLEY_PROP_BOX[kind];
    if (cached && box) {
      const model = sprite(`province:${kind}:valley`, box[0], box[1], (g, _view, px) => painter(g, px, t));
      blit(ctx, model, x, y, s / cam.ks);
    } else {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      if (kind === 'gull') ctx.translate(Math.sin(t * 0.25 + x) * 1.6, 0);
      painter(ctx, 1 / s, t);
      ctx.restore();
    }
    return;
  }
  const box = PROP_BOX[kind];
  if (box) {
    const model = sprite('province:' + kind, box[0], box[1], (g) => paintProp(g, kind, [0, 0], 1, 0, 0));
    blit(ctx, model, q[0], q[1], s / cam.ks, kind === 'dock' && cam.view === 'top' && cam.mirror);
  } else {
    paintProp(ctx, kind, q, s, t, night, light);
  }
}
function paintProp(ctx, kind, q, s, t, night, light) {
  const X = q[0], Y = q[1];
  const fill = (c) => (ctx.fillStyle = c);
  const rect = (x, y, w, h, r = 0) => { ctx.beginPath(); ctx.roundRect(X + x * s, Y + y * s, w * s, h * s, r * s); ctx.fill(); };
  const disc = (x, y, r) => { ctx.beginPath(); ctx.arc(X + x * s, Y + y * s, r * s, 0, TAU); ctx.fill(); };
  const sh = (rx, ry = rx * 0.26) => {
    fill(alpha(theme.shadeCol, 0.12)); ctx.beginPath(); ctx.ellipse(X, Y, rx * s, ry * s, 0, 0, TAU); ctx.fill();
    fill(alpha(theme.shadeCol, 0.13)); ctx.beginPath(); ctx.ellipse(X, Y, rx * s * 0.76, ry * s * 0.61, 0, 0, TAU); ctx.fill();
  };
  const material = (col, x, y, w, h) => {
    const wash = ctx.createLinearGradient(X + x * s, Y + y * s, X + (x + w) * s, Y + (y + h) * s);
    wash.addColorStop(0, tint(col, 0.42));
    wash.addColorStop(0.55, col);
    wash.addColorStop(1, shade(col, 0.27));
    return wash;
  };
  const ellipse = (x, y, rx, ry) => {
    ctx.beginPath(); ctx.ellipse(X + x * s, Y + y * s, rx * s, ry * s, 0, 0, TAU); ctx.fill();
  };
  const path = (model, dx = 0, dy = 0) => {
    const placed = new Path2D();
    placed.addPath(model, new DOMMatrix([s, 0, 0, s, X + dx * s, Y + dy * s]));
    ctx.fill(placed);
  };
  const rim = alpha(PAL.ink, 0.34);
  switch (kind) {
    case 'dock': {
      sh(2.36, 0.17);
      const topDepth = cam.view === 'top' ? 0.38 : 0.22;
      fill(material(PAL.woodDark, -2, -0.95, 4.4, 1));
      for (let i = 0; i < 5; i++) rect(-2.02 + i, -0.82, 0.16, 0.88, 0.047);
      fill(material(PAL.wood, -2.2, -1.0, 4.5, 0.4));
      rect(-2.2, -0.93, 4.6, 0.28, 0.05);
      fill(material(PAL.wood2, -2.15, -1.23, 4.5, 0.46));
      ctx.beginPath();
      ctx.moveTo(X - 2.2 * s, Y - 0.91 * s); ctx.lineTo(X - 1.99 * s, Y - (0.91 + topDepth) * s);
      ctx.lineTo(X + 2.58 * s, Y - (0.91 + topDepth) * s); ctx.lineTo(X + 2.4 * s, Y - 0.91 * s); ctx.fill();
      ctx.strokeStyle = alpha(shade(PAL.wood, 0.35), 0.40); ctx.lineWidth = s * 0.045;
      ctx.beginPath();
      for (let i = 1; i < 10; i++) {
        const x = -2.2 + i * 0.46;
        ctx.moveTo(X + (x + 0.2) * s, Y - (0.91 + topDepth) * s); ctx.lineTo(X + x * s, Y - 0.74 * s);
      }
      ctx.stroke();
      for (const [x, y, w, col] of [[-1.7, -1.45, 0.55, PAL.wood2], [-1.06, -1.31, 0.37, PAL.wood], [1.22, -1.29, 0.38, PAL.coral]]) {
        fill(material(col, x, y, w, 0.45)); rect(x, y, w, -0.98 - y, 0.065);
      }
      break;
    }
    case 'lighthouse': {
      sh(1.08, 0.24);
      fill(material(PAL.stone2, -0.84, -0.32, 1.59, 0.52));
      ctx.beginPath(); ctx.ellipse(X, Y + 0.08 * s, 1.04 * s, 0.42 * s, 0, Math.PI, 0); ctx.fill();
      const tower = new Path2D();
      tower.moveTo(X - 0.4 * s, Y - 0.04 * s); tower.lineTo(X - 0.263 * s, Y - 2.25 * s);
      tower.lineTo(X + 0.28 * s, Y - 2.25 * s); tower.lineTo(X + 0.40 * s, Y - 0.04 * s);
      tower.quadraticCurveTo(X, Y + 0.16 * s, X - 0.4 * s, Y - 0.04 * s); tower.closePath();
      fill(material(PAL.cream, -0.46, -1.64, 0.91, 0.3)); ctx.fill(tower);
      ctx.save(); ctx.clip(tower);
      fill(material(PAL.coral, -0.45, -1.54, 0.88, 0.44)); rect(-0.46, -1.65, 0.96, 0.31, 0.05); rect(-0.46, -0.91, 0.96, 0.31, 0.05);
      ctx.restore();
      fill(shade(PAL.wood2, 0.32)); rect(-0.103, -0.45, 0.22, 0.46, 0.086);
      fill(material(PAL.woodDark, -0.36, -2.57, 0.72, 0.65)); rect(-0.35, -2.77, 0.72, 0.49, 0.09);
      fill(material(night > 0.25 ? PAL.glassLit : PAL.sky, -0.23, -2.68, 0.47, 0.31));
      rect(-0.241, -2.67, 0.49, 0.30, 0.045);
      fill(PAL.woodDark); rect(-0.022, -2.67, 0.053, 0.30);
      fill(material(PAL.coral, -0.40, -3.06, 0.85, 0.51));
      ctx.beginPath(); ctx.moveTo(X - 0.43 * s, Y - 2.74 * s);
      ctx.quadraticCurveTo(X - 0.35 * s, Y - 2.94 * s, X, Y - 3.12 * s);
      ctx.quadraticCurveTo(X + 0.35 * s, Y - 2.99 * s, X + 0.43 * s, Y - 2.74 * s);
      ctx.quadraticCurveTo(X, Y - 2.65 * s, X - 0.43 * s, Y - 2.74 * s); ctx.fill();
      if (night > 0.25) light?.(X, Y - 2.52 * s, s * 3.5, PAL.glassLit, night * 0.7);
      break;
    }
    case 'ship': {
      fill(alpha(PAL.waterDeep, 0.29)); ellipse(0, 0.01, 3.02, 0.35);
      const bob = Math.sin(t * 0.65) * 0.07 * s;
      ctx.save(); ctx.translate(0, bob);
      fill(material(PAL.woodDark, -2.7, -1.64, 4.65, 1.55));
      path(SHIP_HULL);
      fill(material(PAL.wood2, -2.69, -1.56, 5.5, 0.59));
      path(SHIP_RAIL);
      fill(shade(PAL.woodDark, 0.32)); for (let i = 0; i < 4; i++) ellipse(-1.65 + i * 1.08, -0.88, 0.12, 0.13);
      fill(alpha(tint(PAL.wood2, 0.43), 0.64));
      for (let i = 0; i < 4; i++) ellipse(-1.67 + i * 1.08, -0.92, 0.049, 0.04);
      fill(PAL.woodDark); rect(-0.92, -5.5, 0.13, 4.1, 0.035); rect(1.0, -4.6, 0.11, 3.2, 0.025);
      for (const [mx, top, h, w] of [[1.05, -4.4, 1.4, 1.05], [1.05, -2.8, 1.15, 1.15], [-0.84, -5.3, 1.8, 1.25], [-0.84, -3.3, 1.6, 1.4]]) {
        ctx.save(); ctx.translate(X + mx * s, Y + top * s); ctx.scale(s * w, s * h);
        const canvas = ctx.createLinearGradient(-0.85, 0.2, 0.92, 0.89);
        canvas.addColorStop(0, tint(PAL.cream, 0.64));
        canvas.addColorStop(0.64, PAL.cream);
        canvas.addColorStop(1, shade(PAL.cream, 0.34));
        fill(canvas); ctx.fill(SHIP_SAIL);
        ctx.strokeStyle = alpha(PAL.coral, 0.49); ctx.lineWidth = 0.075; ctx.stroke(SHIP_SEAM);
        ctx.restore();
      }
      A_banner(ctx, X - 0.84 * s, Y - 5.5 * s, s * 0.55, t, PAL.teal);
      ctx.restore();
      if (night > 0.3) light(X + 2.4 * s, Y - 1.8 * s, s * 1.4, PAL.emberHot, night * 0.8);
      break;
    }
    case 'nets': sh(1.1); fill(PAL.wood2); rect(-1, -1.3, 0.1, 1.3); rect(0.9, -1.3, 0.1, 1.3); ctx.strokeStyle = alpha(PAL.ink, 0.35); ctx.lineWidth = 1; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(X + (-1 + i * 0.3) * s, Y - 1.25 * s); ctx.lineTo(X + (-0.8 + i * 0.27) * s, Y - 0.4 * s); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(X - s, Y - 1.25 * s); ctx.quadraticCurveTo(X, Y - 0.9 * s, X + s, Y - 1.25 * s); ctx.stroke(); fill(PAL.sky); rect(-0.6, -0.35, 0.5, 0.35, 0.1); break;
    case 'barrels': {
      sh(0.82);
      for (const [x, y, wood] of [[-0.28, -0.59, PAL.wood], [0.31, -0.56, PAL.wood2], [0.02, -1.16, PAL.wood2]]) {
        fill(material(wood, x - 0.24, y, 0.47, 0.42));
        path(BARREL_BODY, x, y);
        fill(tint(wood, 0.24)); ellipse(x, y + 0.025, 0.208, 0.075);
        ctx.strokeStyle = alpha(shade(wood, 0.45), 0.76); ctx.lineWidth = 0.062 * s;
        ctx.beginPath();
        for (const dy of [0.16, 0.45]) {
          ctx.moveTo(X + (x - 0.235) * s, Y + (y + dy) * s);
          ctx.quadraticCurveTo(X + x * s, Y + (y + dy + 0.085) * s, X + (x + 0.235) * s, Y + (y + dy) * s);
        }
        ctx.stroke();
      }
      break;
    }
    case 'boatUp': {
      sh(1.31, 0.23);
      fill(material(PAL.teal, -1.03, -0.74, 2.31, 0.59)); path(DINGHY);
      ctx.save(); ctx.translate(X, Y); ctx.scale(s, s);
      ctx.strokeStyle = alpha(PAL.cream, 0.68); ctx.lineWidth = 0.067; ctx.stroke(DINGHY_SEAM); ctx.restore();
      fill(material(PAL.wood2, 0.24, -1.04, 0.28, 0.93));
      ctx.save(); ctx.translate(X + 0.38 * s, Y - 0.15 * s); ctx.rotate(-0.2);
      ctx.beginPath(); ctx.roundRect(-0.073 * s, -0.92 * s, 0.146 * s, 0.96 * s, 0.05 * s); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-0.14 * s, -0.99 * s, 0.28 * s, 0.31 * s, 0.103 * s); ctx.fill(); ctx.restore();
      break;
    }
    case 'buoy': { const b = Math.sin(t * 1.4) * 0.05 * s; fill(PAL.coral); ctx.beginPath(); ctx.arc(X, Y - 0.35 * s + b, 0.3 * s, 0, TAU); ctx.fill(); ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.stroke(); fill(PAL.cream); ctx.fillRect(X - 0.3 * s, Y - 0.4 * s + b, 0.6 * s, 0.1 * s); break; }
    case 'crabpot': {
      sh(0.51);
      fill(material(PAL.wood2, -0.39, -0.54, 0.81, 0.51)); rect(-0.41, -0.49, 0.83, 0.49, 0.13);
      fill(alpha(PAL.woodDark, 0.67)); rect(-0.32, -0.38, 0.65, 0.31, 0.08);
      ctx.strokeStyle = alpha(tint(PAL.wood2, 0.53), 0.84); ctx.lineWidth = 0.057 * s;
      ctx.beginPath();
      for (const x of [-0.25, -0.08, 0.09, 0.26]) {
        ctx.moveTo(X + x * s, Y - 0.42 * s); ctx.lineTo(X + (x + 0.05) * s, Y - 0.05 * s);
      }
      ctx.moveTo(X - 0.36 * s, Y - 0.22 * s); ctx.lineTo(X + 0.36 * s, Y - 0.22 * s); ctx.stroke();
      break;
    }
    case 'shell': fill(PAL.peach); ctx.beginPath(); ctx.arc(X, Y - 0.05 * s, 0.25 * s, Math.PI, 0); ctx.fill(); break;
    case 'gull': { const fy = Math.sin(t * 2.2 + X) * 0.13 * s, gx = X + Math.sin(t * 0.25 + X) * 1.6 * s; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(gx - 0.4 * s, Y - 3.4 * s + fy); ctx.quadraticCurveTo(gx - 0.2 * s, Y - 3.6 * s, gx, Y - 3.4 * s); ctx.quadraticCurveTo(gx + 0.2 * s, Y - 3.6 * s, gx + 0.4 * s, Y - 3.4 * s + fy); ctx.stroke(); break; }
    case 'column': {
      sh(0.72);
      fill(material(PAL.stone, -0.31, -2.36, 0.59, 0.52)); path(COLUMN_SHAFT);
      ctx.save(); ctx.translate(X, Y); ctx.scale(s, s);
      ctx.strokeStyle = alpha(shade(PAL.stone2, 0.24), 0.54); ctx.lineWidth = 0.041; ctx.lineCap = 'round';
      ctx.beginPath();
      for (const x of [-0.16, 0.015, 0.18]) { ctx.moveTo(x * 0.77, -2.28); ctx.quadraticCurveTo(x * 1.27, -1.17, x, -0.27); }
      ctx.stroke(); ctx.restore();
      fill(material(PAL.stone2, -0.43, -2.57, 0.86, 0.7));
      rect(-0.42, -2.60, 0.84, 0.23, 0.055); rect(-0.34, -2.39, 0.68, 0.15, 0.065);
      fill(material(PAL.stone2, -0.44, -0.3, 0.89, 0.33)); rect(-0.41, -0.23, 0.82, 0.22, 0.065);
      break;
    }
    case 'head': {
      sh(1.25);
      const sandstone = mixHex(PAL.stone, PAL.wood2, 0.24);
      fill(material(sandstone, -0.83, -2, 1.7, 1.76)); path(CARVED_HEAD);
      fill(material(PAL.mustard, -0.83, -2.09, 1.68, 0.7)); path(CARVED_BAND);
      fill(shade(sandstone, 0.3));
      rect(-0.62, -1.27, 0.43, 0.14, 0.067); rect(0.22, -1.25, 0.39, 0.13, 0.06);
      fill(material(sandstone, -0.22, -1.32, 0.48, 0.55)); path(CARVED_NOSE);
      fill(shade(sandstone, 0.27)); rect(-0.33, -0.58, 0.63, 0.11, 0.055);
      fill(material(PAL.hill2, -1.2, -0.39, 2.3, 0.52)); ellipse(0.04, -0.02, 1.23, 0.23);
      break;
    }
    case 'obelisk': {
      sh(0.68);
      fill(material(PAL.stone, -0.47, -3.3, 0.70, 3.0)); path(OBELISK_FRONT);
      fill(material(PAL.stone2, 0, -3.3, 0.44, 3.0)); path(OBELISK_SIDE);
      fill(material(PAL.gold, -0.37, -3.63, 0.65, 0.56)); path(OBELISK_TIP);
      fill(alpha(shade(PAL.gold, 0.31), 0.65)); path(OBELISK_TIP_SIDE);
      fill(alpha(shade(PAL.stone2, 0.36), 0.54));
      for (const [x, y, w, h] of [[-0.20, -2.87, 0.15, 0.2], [-0.24, -2.49, 0.23, 0.078], [-0.18, -2.13, 0.11, 0.17]]) rect(x, y, w, h, 0.031);
      fill(material(PAL.stone2, -0.51, -0.24, 1.02, 0.3)); rect(-0.51, -0.17, 1.02, 0.18, 0.04);
      break;
    }
    case 'arch': {
      sh(1.44, 0.26);
      fill(material(PAL.stone2, 0.20, -2.48, 1.12, 2.02)); path(RUIN_FAR);
      fill(material(PAL.stone, -1.37, -2.58, 2.61, 2.2)); path(RUIN_UPRIGHTS);
      fill(material(PAL.stone2, -1.35, -2.78, 2.79, 0.65)); path(RUIN_LINTEL);
      fill(alpha(PAL.cream, 0.34)); path(RUIN_CAP);
      ctx.save(); ctx.translate(X, Y); ctx.scale(s, s);
      ctx.strokeStyle = alpha(shade(PAL.stone2, 0.36), 0.6); ctx.lineWidth = 0.06; ctx.lineCap = 'round'; ctx.stroke(RUIN_SEAMS); ctx.restore();
      fill(alpha(PAL.moss, 0.41)); ellipse(-1.06, -0.12, 0.18, 0.064); ellipse(1.04, -0.1, 0.16, 0.058);
      break;
    }
    case 'palm': {
      sh(0.71);
      fill(material(PAL.wood2, -0.16, -3.23, 0.60, 2.8)); path(PALM_TRUNK);
      ctx.save(); ctx.translate(X + 0.3 * s, Y - 3.35 * s); ctx.scale(s, s);
      const sway = Math.sin(t * 0.7) * 0.065;
      const frond = ctx.createLinearGradient(-0.1, -0.40, 1.26, 0.38);
      frond.addColorStop(0, tint(PAL.moss, 0.37)); frond.addColorStop(1, shade(PAL.moss, 0.27));
      for (const [angle, length] of [[-2.77, 1.12], [-2.31, 1.08], [-1.70, 0.88], [-1.16, 1.08], [-0.6, 1.24], [-0.08, 1.19]]) {
        ctx.save(); ctx.rotate(angle + sway); ctx.scale(length, length); fill(frond); ctx.fill(PALM_FROND); ctx.restore();
      }
      ctx.restore();
      fill(material(PAL.wood, 0.18, -3.46, 0.24, 0.37)); disc(0.30, -3.27, 0.14); disc(0.42, -3.23, 0.095);
      break;
    }
    case 'tent': {
      sh(1.37, 0.25);
      fill(material(PAL.cream, -1.09, -1.43, 2.35, 1.54)); path(TENT_CANVAS);
      fill(material(PAL.coral, -0.78, -1.45, 1.82, 1.48)); path(TENT_STRIPES);
      fill(alpha(shade(PAL.wood, 0.32), 0.2)); path(TENT_SIDE);
      fill(material(PAL.woodDark, -0.25, -0.13, 0.68, -0.87)); path(TENT_DOOR);
      break;
    }
    case 'cactus': {
      sh(0.59);
      const green = H('#8fa478');
      fill(material(green, -0.61, -1.49, 1.20, 1.31));
      path(CACTUS_SHAPE);
      ctx.save(); ctx.translate(X, Y); ctx.scale(s, s);
      ctx.strokeStyle = alpha(tint(green, 0.46), 0.6); ctx.lineWidth = 0.047; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-0.061, -1.48); ctx.quadraticCurveTo(-0.093, -1.03, -0.062, -0.17);
      ctx.moveTo(-0.526, -1.1); ctx.quadraticCurveTo(-0.551, -0.809, -0.31, -0.708); ctx.stroke();
      ctx.fillStyle = PAL.rose; ctx.beginPath(); ctx.ellipse(0.077, -1.626, 0.111, 0.073, -0.26, 0, TAU); ctx.fill();
      ctx.restore();
      break;
    }
    case 'skull': fill(PAL.cream); ctx.beginPath(); ctx.ellipse(X, Y - 0.2 * s, 0.35 * s, 0.2 * s, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = PAL.cream; ctx.lineWidth = 0.08 * s; ctx.beginPath(); ctx.moveTo(X - 0.3 * s, Y - 0.25 * s); ctx.quadraticCurveTo(X - 0.6 * s, Y - 0.6 * s, X - 0.45 * s, Y - 0.75 * s); ctx.moveTo(X + 0.3 * s, Y - 0.25 * s); ctx.quadraticCurveTo(X + 0.6 * s, Y - 0.6 * s, X + 0.45 * s, Y - 0.75 * s); ctx.stroke(); break;
    case 'lizard': { const lx = X + Math.sin(t * 0.5) * 0.5 * s; fill(PAL.sage); ctx.beginPath(); ctx.ellipse(lx, Y - 0.1 * s, 0.35 * s, 0.09 * s, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = PAL.sage; ctx.lineWidth = 0.06 * s; ctx.beginPath(); ctx.moveTo(lx - 0.3 * s, Y - 0.1 * s); ctx.quadraticCurveTo(lx - 0.6 * s, Y - 0.1 * s, lx - 0.7 * s, Y - 0.25 * s); ctx.stroke(); break; }
    case 'igloo': {
      sh(1.49);
      const snow = H('#e8f3fb'), blue = H('#91b5d0');
      ctx.save(); ctx.translate(X, Y); ctx.scale(s, s);
      const snowWash = ctx.createLinearGradient(-0.72, -1.12, 0.8, 0.19);
      snowWash.addColorStop(0, tint(snow, 0.57));
      snowWash.addColorStop(0.55, snow);
      snowWash.addColorStop(1, blue);
      ctx.fillStyle = snowWash; ctx.fill(IGLOO_DOME);
      ctx.save(); ctx.clip(IGLOO_DOME);
      ctx.strokeStyle = alpha(shade(blue, 0.20), 0.54); ctx.lineWidth = 0.047; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-1.4, -0.40); ctx.quadraticCurveTo(0, -0.13, 1.4, -0.42);
      ctx.moveTo(-1.26, -0.83); ctx.quadraticCurveTo(0, -0.57, 1.21, -0.88);
      ctx.moveTo(-0.55, -1.28); ctx.quadraticCurveTo(-0.64, -1.08, -0.68, -0.737);
      ctx.moveTo(0.35, -1.31); ctx.quadraticCurveTo(0.47, -1.07, 0.50, -0.724);
      ctx.moveTo(-0.25, -0.698); ctx.lineTo(-0.29, -0.27);
      ctx.moveTo(0.72, -0.75); ctx.quadraticCurveTo(0.81, -0.58, 0.83, -0.34);
      ctx.moveTo(-0.82, -0.29); ctx.lineTo(-0.84, 0.05);
      ctx.stroke(); ctx.restore();
      const tunnel = ctx.createLinearGradient(0.32, -0.63, 0.90, 0.03);
      tunnel.addColorStop(0, tint(snow, 0.64)); tunnel.addColorStop(1, shade(blue, 0.17));
      ctx.fillStyle = tunnel;
      ctx.fill(IGLOO_TUNNEL);
      const door = ctx.createLinearGradient(0, -0.51, 0, 0.05);
      door.addColorStop(0, shade(blue, 0.58)); door.addColorStop(1, night > 0.3 ? PAL.glassLit : shade(blue, 0.23));
      ctx.fillStyle = door;
      ctx.fill(IGLOO_DOOR);
      ctx.restore();
      if (night > 0.3) light(X + 0.86 * s, Y - 0.08 * s, s * 1.35, PAL.emberHot, night * 0.58);
      break;
    }
    case 'fishhole': { fill(alpha(PAL.waterDeep, 0.9)); ctx.beginPath(); ctx.ellipse(X, Y, 0.45 * s, 0.14 * s, 0, 0, TAU); ctx.fill(); fill(PAL.coral); rect(-1.3, -0.95, 0.45, 0.55, 0.15); fill(PAL.skin); disc(-1.08, -1.1, 0.16); fill(PAL.cream); ctx.beginPath(); ctx.arc(X - 1.08 * s, Y - 1.16 * s, 0.17 * s, Math.PI, 0); ctx.fill(); ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1; const tug = Math.max(0, Math.sin(t * 0.9)) * 0.15 * s; ctx.beginPath(); ctx.moveTo(X - 0.9 * s, Y - 0.8 * s); ctx.lineTo(X - 0.1 * s, Y - 1.4 * s + tug); ctx.lineTo(X, Y); ctx.stroke(); break; }
    case 'snowman': {
      sh(0.53);
      const snow = H('#e7f2f7');
      fill(material(snow, -0.42, -1.46, 0.86, 1.56)); ellipse(0, -0.45, 0.44, 0.46); ellipse(-0.036, -1.105, 0.31, 0.325);
      fill(material(PAL.rose, -0.27, -0.96, 0.57, 0.34));
      rect(-0.32, -0.92, 0.62, 0.155, 0.069); rect(0.08, -0.81, 0.14, 0.25, 0.049);
      fill(shade(PAL.wood2, 0.34)); disc(0.02, -1.17, 0.048); disc(-0.04, -0.48, 0.054);
      fill(PAL.coral); path(SNOWMAN_NOSE);
      break;
    }
    case 'ice': {
      sh(0.79);
      const ice = H('#accede'), pale = H('#e7f5fb');
      for (const [dx, h, slant] of [[0.39, 1.10, 0.16], [-0.34, 0.98, -0.12], [-0.035, 1.75, -0.08]]) {
        const x = X + dx * s, tip = x + slant * s, top = Y - h * s;
        fill(material(ice, dx - 0.22, -h, 0.44, h * 0.8));
        ctx.beginPath(); ctx.moveTo(x - 0.24 * s, Y - 0.025 * s);
        ctx.lineTo(x - 0.165 * s, top + h * 0.43 * s); ctx.lineTo(tip, top);
        ctx.lineTo(x + 0.17 * s, top + h * 0.37 * s); ctx.lineTo(x + 0.21 * s, Y - 0.015 * s);
        ctx.closePath(); ctx.fill();
        fill(alpha(pale, 0.64));
        ctx.beginPath(); ctx.moveTo(tip, top); ctx.lineTo(x + 0.016 * s, top + h * 0.30 * s);
        ctx.lineTo(x - 0.035 * s, Y - 0.11 * s); ctx.lineTo(x - 0.22 * s, Y - 0.05 * s);
        ctx.lineTo(x - 0.145 * s, top + h * 0.46 * s); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'sled': {
      sh(1.02, 0.19);
      ctx.save(); ctx.translate(X, Y); ctx.scale(s, s);
      ctx.lineWidth = 0.085; ctx.lineCap = 'round'; ctx.strokeStyle = shade(PAL.wood2, 0.37); ctx.stroke(SLED_RUNNERS); ctx.restore();
      fill(material(PAL.coral, -0.92, -0.63, 1.93, 0.56)); path(SLED_DECK);
      fill(material(PAL.wood2, -0.59, -1.05, 0.73, 0.59)); rect(-0.53, -0.98, 0.58, 0.44, 0.068);
      fill(alpha(PAL.cream, 0.5)); rect(-0.31, -0.96, 0.075, 0.40, 0.029);
      break;
    }
    case 'totem': {
      sh(0.66);
      const wood = PAL.wood2;
      fill(material(wood, -0.38, -2.52, 0.79, 0.98)); rect(-0.34, -2.57, 0.69, 2.6, 0.14);
      for (const [y, color] of [[-2.26, PAL.teal], [-1.46, PAL.coral], [-0.66, PAL.mustard]]) {
        fill(material(color, -0.35, y - 0.13, 0.67, 0.51)); rect(-0.321, y - 0.18, 0.645, 0.58, 0.095);
        fill(shade(color, 0.44));
        disc(-0.15, y + 0.024, 0.062); disc(0.15, y + 0.024, 0.062);
        fill(tint(color, 0.35)); rect(-0.06, y + 0.092, 0.12, 0.174, 0.045);
      }
      fill(material(wood, -0.93, -2.45, 1.76, 0.45));
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(X + side * s * 0.29, Y - 2.42 * s);
        ctx.quadraticCurveTo(X + side * s * 0.67, Y - 2.52 * s, X + side * s * 0.89, Y - 2.39 * s);
        ctx.quadraticCurveTo(X + side * s * 0.76, Y - 2.13 * s, X + side * s * 0.29, Y - 2.19 * s); ctx.fill();
      }
      fill(alpha(H('#e3eef5'), 0.84)); rect(-0.29, -2.66, 0.62, 0.14, 0.057);
      break;
    }
    case 'seal': {
      const bob = Math.sin(t * 1.1) * 0.035;
      const fur = H('#aeb8d0'), dark = shade(fur, 0.40);
      sh(0.84);
      ctx.save(); ctx.translate(X, Y); ctx.scale(s, s);
      const wash = ctx.createLinearGradient(-0.14, -0.61, 0.22, -0.02);
      wash.addColorStop(0, tint(fur, 0.46)); wash.addColorStop(0.62, fur); wash.addColorStop(1, dark);
      ctx.fillStyle = dark;
      ctx.fill(SEAL_TAIL);
      ctx.fillStyle = wash;
      ctx.fill(SEAL_BODY);
      ctx.fillStyle = alpha(tint(fur, 0.27), 0.61);
      ctx.beginPath(); ctx.ellipse(-0.28, -0.30, 0.18, 0.071, -0.31, 0, TAU); ctx.fill();
      ctx.fillStyle = dark;
      ctx.fill(SEAL_FLIPPER);
      ctx.translate(0, bob);
      ctx.fillStyle = wash;
      ctx.beginPath(); ctx.ellipse(0.43, -0.43, 0.264, 0.227, -0.23, 0, TAU); ctx.fill();
      ctx.fillStyle = tint(fur, 0.49);
      ctx.beginPath(); ctx.ellipse(0.58, -0.372, 0.13, 0.079, -0.11, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(fur, 0.65);
      ctx.beginPath(); ctx.arc(0.50, -0.485, 0.037, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(0.685, -0.408, 0.030, 0, TAU); ctx.fill();
      ctx.restore();
      break;
    }
  }
}
function A_banner(ctx, x, y, s, t, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y);
  for (let i = 0; i <= 5; i++) ctx.lineTo(x + (i / 5) * s * 1.4, y + Math.sin(t * 4 - i) * s * 0.06 * i);
  ctx.lineTo(x, y + s * 0.5); ctx.fill();
}
