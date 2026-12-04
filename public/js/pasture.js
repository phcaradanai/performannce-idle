import { worldBox } from './focus-occlusion.js';
// Livestock, custom field crops, farmyard props, and animal care.
import { cam, Pc, onScreenX, topShoreZ, sceneryScale } from './cam.js';
import { PAL, theme, alpha, mixHex, shade, tint, clamp, lerp, rand, pick, TAU, H } from './util.js';
import { t as tr } from './i18n.js';
import { VALLEY, WORKSHOP } from './artdir.js';
import { inkedBody, isInking } from './ink.js';
import { blit, sprite, perspectiveBarnSprite } from './art.js';
import { barnModel, farmModel } from './valley-art.js';
import './pasture-text.js';

let W = null; // bound { S, live, canAfford, pay, toast, note, refreshBonus, sfx, siteAt, burst, isNight }
export function bindPastureWorld(ctx) { W = ctx; }

export const CROPS = [
  { id: 'wheat', cost: null, sw: ['#dfc074', '#e8d08e'] },
  { id: 'lavender', cost: { gold: 600, wood: 50 }, sw: ['#9d82c6', '#c6b0e6'] },
  { id: 'sunflower', cost: { gold: 900, wood: 80 }, sw: ['#ebb444', '#6b8e58'] },
  { id: 'pumpkin', cost: { gold: 1200, wood: 100 }, sw: ['#e08244', '#6f945c'] },
  { id: 'berry', cost: { gold: 1600, wood: 140 }, sw: ['#c65c74', '#5b8a60'] },
  { id: 'tulip', cost: { gold: 2200, wood: 180 }, sw: ['#e67e88', '#f2ca6b'] },
];
export const CROP_KEYS = CROPS.map((c) => c.id);

export const ANIMAL_SPECIES = [
  { id: 'sheep', cost: { gold: 450, wood: 40 }, coats: ['#faf4ea', '#f4d9df', '#d8c2ae'], size: 0.78 },
  { id: 'hen', cost: { gold: 280, wood: 25 }, coats: ['#e6a45c', '#fbf6ec', '#c97e5a'], size: 0.54 },
  { id: 'cow', cost: { gold: 900, wood: 90 }, coats: ['#faf5ec', '#d8b088', '#b88b68'], size: 0.96 },
  { id: 'goat', cost: { gold: 650, wood: 60 }, coats: ['#f2eadc', '#a8a2b2', '#d2a87e'], size: 0.76 },
  { id: 'alpaca', cost: { gold: 1400, wood: 120 }, coats: ['#fff9f0', '#f0bfa4', '#b88e72'], size: 0.92 },
  { id: 'piglet', cost: { gold: 520, wood: 45 }, coats: ['#f2b8bc', '#efc2a4', '#df9ea4'], size: 0.68 },
];
export const ANIMAL_ACCS = ['none', 'ribbon', 'bell', 'flower', 'scarf'];
export const BARN_COSTS = [
  { gold: 800, wood: 180 },
  { gold: 2600, wood: 480, stone: 220 },
  { gold: 6400, wood: 1100, stone: 600 },
];
export const FARM_UPGRADES = [
  { id: 'scarecrow', cost: { gold: 550, wood: 90 } },
  { id: 'hives', cost: { gold: 1100, wood: 160 } },
  { id: 'trough', cost: { gold: 750, wood: 120, stone: 80 } },
];

const PET_NAMES = [
  'Mochi', 'Clover', 'Pippin', 'Buttercup', 'Nutmeg', 'Bramble', 'Daisy', 'Maple',
  'Pebble', 'Biscotti', 'Cinnamon', 'Waffles', 'Sprout', 'Honey', 'Turnip', 'Muffin',
];
const PET_NAMES_TH = [
  'โมจิ', 'ข้าวปั้น', 'ถั่วพู', 'น้ำผึ้ง', 'ใบเตย', 'ปุยฝ้าย', 'ฟักทอง', 'ขนมผิง',
  'มะลิ', 'ส้มจี๊ด', 'ลูกชุบ', 'ข้าวเหนียว', 'ต้นกล้า', 'กาแฟ', 'มันหวาน', 'มัฟฟิน',
];

let nextAnimalId = 1;
const speciesDef = (k) => ANIMAL_SPECIES.find((a) => a.id === k) || ANIMAL_SPECIES[0];

export function animalName(a) {
  const th = document.documentElement.lang === 'th';
  const pool = th ? PET_NAMES_TH : PET_NAMES;
  return pool[(a.nameIdx || 0) % pool.length];
}

export function barnSlots(lvl = ensureFarm().barn) {
  return [2, 4, 6, 8][clamp(lvl || 0, 0, 3)];
}

export function farmHarmony() {
  const f = ensureFarm();
  const animals = Math.min(16, (f.animals?.length || 0) * 2);
  const diverse = f.crops?.[0] && f.crops?.[1] && f.crops[0] !== f.crops[1] ? 6 : 0;
  const hives = f.upgrades?.hives ? 6 : 0;
  return { pct: animals + diverse + hives, animals, diverse, hives };
}

export function ensureFarm() {
  if (!W) return { crops: ['wheat', 'wheat'], cropsOwned: { wheat: 1 }, barn: 0, upgrades: {}, animals: [], pets: 0 };
  const S = W.S;
  if (!S.farm) {
    S.farm = {
      crops: ['wheat', 'wheat'],
      cropsOwned: { wheat: 1 },
      barn: 0,
      upgrades: {},
      animals: [
        { id: nextAnimalId++, kind: 'sheep', nameIdx: 0, coat: 0, acc: 'ribbon', x: 18.2, z: -3.4, tx: 18.2, tz: -3.4, state: 'graze', wait: 3, face: 1, phase: 0.4, happy: 0 },
        { id: nextAnimalId++, kind: 'hen', nameIdx: 4, coat: 0, acc: 'none', x: 23.6, z: -3.9, tx: 23.6, tz: -3.9, state: 'graze', wait: 2, face: -1, phase: 1.7, happy: 0 },
      ],
      pets: 0,
    };
  }
  const f = S.farm;
  f.crops = Array.isArray(f.crops) && f.crops.length === 2 ? f.crops : ['wheat', 'wheat'];
  f.cropsOwned ||= { wheat: 1 };
  f.cropsOwned.wheat = 1;
  f.upgrades ||= {};
  f.animals ||= [];
  f.pets ||= 0;
  for (const a of f.animals) if (!a.id) a.id = nextAnimalId++;
  return f;
}

export function selectCrop(fieldIdx, cropId) {
  const f = ensureFarm();
  const c = CROPS.find((x) => x.id === cropId);
  if (!c || (fieldIdx !== 0 && fieldIdx !== 1)) return false;
  if (!f.cropsOwned[cropId]) {
    if (c.cost && !W.canAfford(c.cost)) return false;
    if (c.cost) W.pay(c.cost);
    f.cropsOwned[cropId] = 1;
    W.sfx('build');
  }
  f.crops[fieldIdx] = cropId;
  W.refreshBonus?.();
  return true;
}

export function upgradeBarn() {
  const f = ensureFarm();
  if (f.barn >= 3) return false;
  const cost = BARN_COSTS[f.barn];
  if (!W.canAfford(cost)) return false;
  W.pay(cost);
  f.barn++;
  W.refreshBonus();
  const bp = W.siteAt('barn') || { x: 19.4, z: -4.8 };
  W.burst(bp.x, bp.z, 1.5, 16, 'dust');
  W.note('farm', 'barn');
  W.sfx('build');
  return true;
}

export function buyFarmUpgrade(id) {
  const f = ensureFarm();
  const up = FARM_UPGRADES.find((u) => u.id === id);
  if (!up || f.upgrades[id] || !W.canAfford(up.cost)) return false;
  W.pay(up.cost);
  f.upgrades[id] = 1;
  W.refreshBonus?.();
  const bp = W.siteAt('barn') || { x: 19.4, z: -4.8 };
  const tp = id === 'trough' ? troughSpot(bp) : bp;
  W.burst(tp.x, tp.z, 1, 10, 'dust');
  W.sfx('build');
  return true;
}

export function adoptAnimal(kind) {
  const f = ensureFarm();
  const sp = speciesDef(kind);
  if (f.animals.length >= barnSlots(f.barn) || !W.canAfford(sp.cost)) return false;
  W.pay(sp.cost);
  const bp = W.siteAt('barn') || { x: 19.4, z: -4.8 };
  const rz = W.roadZ ? W.roadZ(bp.x) : 0;
  const ax = clamp(bp.x + rand(-2.4, 2.4), 9.8, 41.5);
  const az = bp.z >= rz
    ? clamp(bp.z + rand(-1.0, 0.9), rz + 1.4, 4.8)
    : clamp(bp.z + rand(-0.6, 1.3), -5.0, Math.min(-2.3, rz - 1.4));
  const a = {
    id: nextAnimalId++,
    kind: sp.id,
    nameIdx: Math.floor(Math.random() * PET_NAMES.length),
    coat: Math.floor(Math.random() * sp.coats.length),
    acc: 'none',
    x: ax, z: az,
    tx: clamp(ax + rand(-1.4, 1.4), 9.8, 41.5), tz: az, state: 'walk', wait: 1, face: Math.random() < 0.5 ? 1 : -1, phase: rand(0, 6), happy: 2.2,
  };
  f.animals.push(a);
  W.refreshBonus?.();
  const nm = animalName(a);
  W.toast(tr('farm.adopted', { name: nm }), 'win');
  W.note('farm', 'adopt', nm);
  W.burst(a.x, a.z, 0.8, 10, 'spark', PAL.rose);
  W.sfx('coin');
  return true;
}

export function customizeAnimal(id, field, val) {
  const f = ensureFarm();
  const a = f.animals.find((x) => x.id === id);
  if (!a) return false;
  if (field === 'coat') a.coat = val % speciesDef(a.kind).coats.length;
  else if (field === 'acc' && ANIMAL_ACCS.includes(val)) a.acc = val;
  else if (field === 'remove') { f.animals = f.animals.filter((x) => x.id !== id); }
  return true;
}

export function petAnimal(a) {
  if (!a || !W) return false;
  const f = ensureFarm();
  a.happy = 2.6;
  a.state = 'hop';
  a.wait = 1.6;
  f.pets = (f.pets || 0) + 1;
  W.burst(a.x, a.z, 0.8, 7, 'spark', PAL.rose);
  W.live.texts.push({ text: '♥', x: a.x, z: a.z, y: 1.2, kind: 'gold', t: 0, life: 1.2 });
  W.toast(tr('farm.petToast', { name: animalName(a) }), 'moment');
  W.sfx('pop');
  return true;
}

export function feedScatter(x, z) {
  if (!W) return;
  const f = ensureFarm();
  for (const a of f.animals) {
    if (Math.random() < 0.7 && a.state !== 'sleep') {
      a.tx = clamp(x + rand(-2.2, 2.2), 9, 34);
      a.tz = clamp(z + rand(-0.8, 0.8), -5.2, -2.1);
      a.state = 'walk';
      a.happy = 1.5;
    }
  }
}

function troughSpot(barnPos = W?.siteAt('barn') || { x: 19.4, z: -4.8 }) {
  const dx = barnPos.x > 39.5 ? -3.4 : 4.2;
  return { x: clamp(barnPos.x + dx, 9.0, 43.0), z: clamp(barnPos.z, -5.2, 5.2) };
}

// ------------------------------------------------------------------ simulation
export function recenterPasture() {
  if (!W) return;
  const f = ensureFarm();
  const bp = W.siteAt('barn') || { x: 19.4, z: -4.8 };
  const rz = W.roadZ ? W.roadZ(bp.x) : 0;
  for (const a of f.animals) {
    if (a.state === 'sleep') continue;
    a.tx = clamp(bp.x + rand(-3.0, 3.0), 9.5, 42.0);
    a.tz = bp.z >= rz
      ? clamp(bp.z + rand(-1.0, 0.9), rz + 1.4, 4.9)
      : clamp(bp.z + rand(-0.8, 1.2), -5.1, Math.min(-2.2, rz - 1.35));
    a.state = 'walk';
  }
}

export function updatePasture(dt) {
  if (!W) return;
  const f = ensureFarm();
  const night = W.isNight();
  const rainy = (W.S.weather?.rain || 0) > 0.35;
  const flowersFest = W.S.celeb?.active && W.S.t < W.S.celeb.active.until && W.S.celeb.active.id === 'flowers';
  const barnPos = W.siteAt('barn') || { x: 19.4, z: -4.8 };
  const movedBarn = Math.hypot(barnPos.x - 19.4, barnPos.z + 4.8) > 1.0;
  const troughPos = troughSpot(barnPos);

  for (const a of f.animals) {
    if (a.happy > 0) a.happy = Math.max(0, a.happy - dt);
    if (flowersFest && a.happy <= 0.1 && Math.random() < dt * 0.25) a.happy = 1.4;
    if (a.state === 'hop') {
      a.wait -= dt;
      a.phase += dt * 11;
      if (a.wait <= 0) { a.state = 'graze'; a.wait = rand(3, 6); }
      continue;
    }
    if (a.state === 'walk') {
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
      const sp = a.kind === 'hen' ? 1.5 : 1.15;
      if (d < 0.12) {
        a.state = (night || rainy) && Math.random() < 0.72 ? 'sleep' : 'graze';
        a.wait = a.state === 'sleep' ? rand(8, 16) : rand(3.5, 8);
      } else {
        const st = Math.min(d, sp * dt);
        a.x += (dx / d) * st; a.z += (dz / d) * st;
        a.phase += dt * 8;
        if (Math.abs(dx) > 0.02) a.face = dx > 0 ? 1 : -1;
      }
    } else {
      a.wait -= dt;
      if (a.wait <= 0) {
        a.state = 'walk';
        if ((night || rainy) && f.barn > 0 && Math.random() < 0.7) {
          const rz = W.roadZ ? W.roadZ(barnPos.x) : 0;
          a.tx = clamp(barnPos.x + rand(-1.8, 1.8), 9.5, 42.0);
          a.tz = barnPos.z >= rz
            ? clamp(barnPos.z + rand(-1.2, 0.6), rz + 1.35, 4.9)
            : clamp(barnPos.z + rand(0.5, 1.4), -5.1, Math.min(-2.3, rz - 1.35));
        } else if (f.upgrades.trough && Math.random() < 0.25) {
          a.tx = troughPos.x + rand(-1.2, 1.2); a.tz = clamp(troughPos.z + rand(-0.4, 0.7), -5.1, 4.9);
        } else if (movedBarn && Math.random() < 0.72) {
          const rz = W.roadZ ? W.roadZ(barnPos.x) : 0;
          a.tx = clamp(barnPos.x + rand(-3.5, 3.5), 9.5, 42.0);
          a.tz = barnPos.z >= rz
            ? clamp(barnPos.z + rand(-1.1, 0.9), rz + 1.35, 4.9)
            : clamp(barnPos.z + rand(-0.9, 1.1), -5.1, rz - 1.35);
        } else if (Math.random() < 0.75) {
          // keep most grazing in the open central paddock so livestock read clearly
          a.tx = rand(15.6, 26.8); a.tz = rand(-4.9, -2.5);
        } else {
          a.tx = rand(10.0, 33.5);
          a.tz = Math.random() < 0.5 ? rand(-5.2, -4.7) : rand(-2.35, -2.0);
        }
      }
    }
  }
}

// ------------------------------------------------------------------ rendering
const ell = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.4, rx), Math.max(0.4, ry), rot, 0, TAU); g.fill(); };
const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0.4, r), 0, TAU); g.fill(); };
function drawAccessory(g, a, u, hx, hy) {
  if (!a.acc || a.acc === 'none') return;
  if (a.acc === 'ribbon') {
    g.fillStyle = H('#e87f98');
    ell(g, hx - u * 0.14, hy + u * 0.14, u * 0.09, u * 0.05, 0.4);
    ell(g, hx - u * 0.05, hy + u * 0.15, u * 0.08, u * 0.05, -0.3);
  } else if (a.acc === 'bell') {
    g.strokeStyle = H('#c85e5a'); g.lineWidth = Math.max(1, u * 0.04);
    g.beginPath(); g.moveTo(hx - u * 0.18, hy + u * 0.1); g.lineTo(hx - u * 0.04, hy + u * 0.17); g.stroke();
    g.fillStyle = PAL.gold; circ(g, hx - u * 0.1, hy + u * 0.2, u * 0.06);
  } else if (a.acc === 'flower') {
    g.fillStyle = PAL.rose; circ(g, hx - u * 0.05, hy - u * 0.14, u * 0.07);
    g.fillStyle = PAL.gold; circ(g, hx - u * 0.05, hy - u * 0.14, u * 0.03);
  } else if (a.acc === 'scarf') {
    g.fillStyle = H('#6da6b0');
    ell(g, hx - u * 0.12, hy + u * 0.12, u * 0.14, u * 0.06, -0.2);
    g.fillRect(hx - u * 0.22, hy + u * 0.12, u * 0.09, u * 0.18);
  }
}

// animals that have noticed someone (runtime only, never saved): social.js sets the seconds left
export const ALERT = new WeakMap();
// px per unit for the farm animals, relative to cam.ks (the Lab's contact sheet uses the same value)
export const ANIMAL_U = 1.32;
// ---- farm animals (Model Bible: real anatomy first, then the house style) ----
// Drawn in a "body frame": y = 0 is the underside of the body, legs hang down to y = legLen (the ground).
// Seen from above (vertical docks) the legs foreshorten and more of the back shows; the figure is re-posed, never squashed.
// adds an ellipse as its own closed sub-path (no joining line), so several can share one fill
const pe = (g, x, y, rx, ry, rot = 0) => { rx = Math.max(0.001, rx); ry = Math.max(0.001, ry); g.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); g.ellipse(x, y, rx, ry, rot, 0, TAU); };
// one warm key light from above and in front; the belly turns into its own shade
function vol(g, c, x, y, rx, ry) {
  const gr = g.createRadialGradient(x + rx * 0.25, y - ry * 0.6, Math.min(rx, ry) * 0.08, x, y, Math.max(rx, ry) * 1.3);
  gr.addColorStop(0, tint(c, 0.3)); gr.addColorStop(0.55, c); gr.addColorStop(1, shade(c, VALLEY ? 0.32 : 0.22));
  return gr;
}
const softEdge = (g, c, lw) => { g.strokeStyle = alpha(shade(c, 0.5), VALLEY ? 0.58 : 0.45); g.lineWidth = lw; g.stroke(); };
// a tapered leg (thick at the body), with a hoof or foot; hock > 0 bends the joint backwards like a hind leg
function leg(g, x, len, w, col, foot, swing, hock = 0) {
  const x1 = x + swing, xm = x + swing * 0.5 - hock * len;
  g.fillStyle = col; g.beginPath();
  g.moveTo(x - w * 0.62, -w * 0.4); g.lineTo(x + w * 0.62, -w * 0.4);
  g.quadraticCurveTo(xm + w * 0.42, len * 0.5, x1 + w * 0.36, len - w * 0.25);
  g.lineTo(x1 - w * 0.36, len - w * 0.25);
  g.quadraticCurveTo(xm - w * 0.42, len * 0.5, x - w * 0.62, -w * 0.4);
  g.fill();
  if (foot) { g.fillStyle = foot; g.beginPath(); pe(g, x1 + w * 0.06, len - w * 0.24, w * 0.52, w * 0.28); g.fill(); }
}
// the four legs, far pair first (in shade, so the body reads as round), near pair after; walking alternates diagonals
function legs4(g, near, legLen, xs, w, col, foot, step, hockHind = 0.08) {
  const sw = step * legLen * 0.32;
  const far = shade(col, 0.2), farFoot = foot && shade(foot, 0.15);
  if (near === 0) { leg(g, xs[1], legLen, w * 0.92, far, farFoot, sw, hockHind); leg(g, xs[3], legLen, w * 0.92, far, farFoot, -sw); return; }
  leg(g, xs[0], legLen, w, col, foot, -sw, hockHind); leg(g, xs[2], legLen, w, col, foot, sw);
}
function eyeDot(g, x, y, r, u) { g.fillStyle = H('#3b2e45'); g.beginPath(); g.arc(x, y, Math.max(0.7 / u, r), 0, TAU); g.fill(); if (r * u > 1.6) { g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(x + r * 0.3, y - r * 0.35, r * 0.38, 0, TAU); g.fill(); } }

export function drawAnimal(g, a, u, t, o = {}) {
  // Workshop Ink: the body inside one slim contour, the contact shadow outside it
  if (WORKSHOP && !o.part && !isInking()) return inkedBody(g, -1.5 * u, -2.4 * u, 1.5 * u, 0.35 * u, (c, part) => drawAnimal(c, a, u, t, { ...o, part: part || 'all' }));
  const sp = speciesDef(a.kind);
  const coat = H(sp.coats[(a.coat || 0) % sp.coats.length]);
  const top = !!o.top, LF = top ? 0.55 : 1, BD = top ? 1.24 : 1;
  const walk = a.state === 'walk', hop = a.state === 'hop', sleep = a.state === 'sleep';
  const step = walk ? Math.sin(a.phase) : 0;
  const bob = hop ? Math.abs(Math.sin(t * 9)) * u * 0.24 : walk ? Math.abs(Math.cos(a.phase)) * u * 0.035 : 0;
  const graze = (ALERT.get(a) || 0) > 0 && !walk && !hop && !sleep ? -0.05 : !walk && !hop && !sleep && Math.sin(t * 1.6 + a.id) > 0.1 ? 0.14 : 0;
  const ink = H('#3b2e45');

  g.save();
  // contact shadow: rounder from above
  if (o.part !== 'body') { g.fillStyle = alpha(ink, 0.22); g.beginPath(); pe(g, 0, 0, u * 0.48, u * (top ? 0.19 : 0.12)); g.fill(); }
  if (o.part === 'shadow') { g.restore(); return; }
  g.translate(0, -bob);
  g.scale(a.face, 1);
  g.scale(u, u);                         // from here on, everything is in body units
  const lw = 1.1 / u;
  let legLen = 0, hx = 0, hy = 0, crown = 0;

  if (a.kind === 'hen') {
    // a teardrop: round breast forward, back sloping up into a raised tail; comb, wattle, a folded wing, scaly legs
    legLen = 0.14 * LF;
    const dark = shade(coat, 0.28), legC = H('#e09a46');
    g.translate(0, -(sleep ? 0.02 : legLen));
    if (!sleep) {
      g.strokeStyle = legC; g.lineWidth = 0.045; g.lineCap = 'round';
      for (const [k, s] of [[-0.05, 1], [0.07, -1]]) {
        const fx = k + step * 0.05 * s;
        g.beginPath(); g.moveTo(k, -0.02); g.lineTo(fx, legLen); g.moveTo(fx - 0.05, legLen); g.lineTo(fx + 0.07, legLen); g.stroke();
      }
    }
    const by = -0.17 * BD;
    g.fillStyle = vol(g, coat, 0.02, by, 0.27, 0.19 * BD);
    g.beginPath();
    g.moveTo(0.22, by - 0.06);
    g.bezierCurveTo(0.26, by + 0.12, 0.08, by + 0.2, -0.08, by + 0.17);
    g.bezierCurveTo(-0.2, by + 0.14, -0.27, by + 0.02, -0.3, by - 0.12);
    g.lineTo(-0.36, by - 0.3 * BD);                     // tail tip
    g.quadraticCurveTo(-0.2, by - 0.26 * BD, -0.15, by - 0.13 * BD);
    g.quadraticCurveTo(0.0, by - 0.16 * BD, 0.1, by - 0.2);
    g.closePath(); g.fill(); softEdge(g, coat, lw);
    // tail feathers and the folded wing
    g.fillStyle = dark; g.beginPath(); g.moveTo(-0.3, by - 0.12); g.lineTo(-0.38, by - 0.32 * BD); g.lineTo(-0.27, by - 0.22 * BD); g.closePath(); g.fill();
    g.fillStyle = vol(g, shade(coat, 0.12), -0.04, by - 0.02, 0.15, 0.09);
    g.beginPath(); g.moveTo(0.08, by - 0.06); g.quadraticCurveTo(-0.02, by + 0.1, -0.19, by + 0.02); g.quadraticCurveTo(-0.1, by - 0.08, 0.08, by - 0.06); g.fill();
    g.strokeStyle = alpha(dark, 0.7); g.lineWidth = lw * 0.8; g.beginPath(); g.moveTo(-0.02, by + 0.03); g.lineTo(-0.13, by + 0.02); g.stroke();
    // head on a short neck
    hx = 0.17; hy = by - 0.24 + graze * 0.7;
    g.fillStyle = coat; g.beginPath(); g.moveTo(0.08, by - 0.12); g.quadraticCurveTo(0.12, hy + 0.04, hx - 0.06, hy); g.lineTo(hx + 0.06, hy + 0.02); g.quadraticCurveTo(0.22, by - 0.1, 0.2, by - 0.04); g.fill();
    g.fillStyle = vol(g, coat, hx, hy, 0.09, 0.09); g.beginPath(); pe(g, hx, hy, 0.085, 0.08); g.fill();
    g.fillStyle = H('#d95850');
    g.beginPath(); pe(g, hx - 0.03, hy - 0.085, 0.032, 0.04); pe(g, hx + 0.015, hy - 0.095, 0.035, 0.045); pe(g, hx + 0.055, hy - 0.075, 0.028, 0.035); g.fill();
    g.beginPath(); pe(g, hx + 0.07, hy + 0.06, 0.025, 0.04); g.fill();                         // wattle
    g.fillStyle = H('#f0ad4e'); g.beginPath(); g.moveTo(hx + 0.07, hy - 0.025); g.lineTo(hx + 0.15, hy + 0.005); g.lineTo(hx + 0.07, hy + 0.03); g.closePath(); g.fill();
    eyeDot(g, hx + 0.03, hy - 0.02, 0.02, u);
    crown = hy - 0.14;
  } else if (a.kind === 'sheep') {
    // a fleece barrel on slim dark legs; a long dark face with ears out sideways and a woolly cap
    legLen = 0.2 * LF;
    const face = H('#5a4a4e');
    g.translate(0, -(sleep ? 0.03 : legLen));
    if (!sleep) legs4(g, 0, legLen, [-0.2, -0.13, 0.16, 0.23], 0.06, face, shade(face, 0.3), step, 0.06);
    const cy = -0.16 * BD, ry = 0.19 * BD;
    // the fleece: one gradient across a body of overlapping curls
    g.fillStyle = vol(g, coat, 0, cy, 0.36, ry + 0.06);
    g.beginPath(); pe(g, 0, cy, 0.34, ry);
    for (const [x, y, r] of [[-0.26, -0.55, 0.13], [-0.1, -0.82, 0.14], [0.08, -0.85, 0.14], [0.23, -0.6, 0.12], [-0.31, -0.05, 0.1], [0.3, -0.1, 0.1]]) { g.moveTo(x + r, cy + y * ry); g.arc(x, cy + y * ry, r, 0, TAU); }
    g.fill();
    g.strokeStyle = alpha(shade(coat, 0.22), 0.55); g.lineWidth = lw * 0.9;
    for (const [x, y] of [[-0.16, -0.2], [0.02, -0.35], [0.16, -0.12], [-0.05, 0.25], [-0.24, 0.18], [0.2, 0.3]]) { g.beginPath(); g.arc(x, cy + y * ry, 0.045, 0.4, 2.8); g.stroke(); }
    if (!sleep) legs4(g, 1, legLen, [-0.2, -0.13, 0.16, 0.23], 0.06, face, shade(face, 0.3), step, 0.06);
    hx = 0.34; hy = cy - ry * 0.35 + graze;
    g.save(); g.translate(hx, hy); g.rotate(0.45 + graze * 1.6);
    g.fillStyle = vol(g, face, 0.02, 0, 0.12, 0.08); g.beginPath(); pe(g, 0.03, 0, 0.12, 0.075); g.fill();
    g.fillStyle = face; g.beginPath(); pe(g, -0.07, -0.06, 0.07, 0.03, -0.5); g.fill();    // ear
    g.restore();
    g.fillStyle = vol(g, coat, hx - 0.04, hy - 0.06, 0.08, 0.06); g.beginPath(); pe(g, hx - 0.04, hy - 0.07, 0.08, 0.055); g.fill();  // woolly cap
    eyeDot(g, hx + 0.03, hy - 0.01, 0.02, u);
    crown = Math.min(hy - 0.12, cy - ry * 1.2);
  } else if (a.kind === 'cow') {
    // a deep barrel between the withers and the hip bones, straight legs with a backward hock, a long head with horn nubs
    legLen = 0.27 * LF;
    const hoof = H('#4f4046');
    g.translate(0, -(sleep ? 0.04 : legLen));
    const xs = [-0.3, -0.21, 0.22, 0.3];
    if (!sleep) legs4(g, 0, legLen, xs, 0.085, coat, hoof, step, 0.1);
    const ry = 0.18 * BD, cy = -ry + 0.02;
    // tail with a tuft
    g.strokeStyle = shade(coat, 0.12); g.lineWidth = 0.035; g.lineCap = 'round';
    const sway = Math.sin(t * 1.3 + a.id) * 0.04;
    g.beginPath(); g.moveTo(-0.4, cy - ry * 0.7); g.quadraticCurveTo(-0.5, cy, -0.47 + sway, cy + ry * 0.9); g.stroke();
    g.fillStyle = H('#6c534a'); g.beginPath(); pe(g, -0.47 + sway, cy + ry * 0.95, 0.03, 0.05); g.fill();
    const body = new Path2D();
    pe(body, -0.02, cy, 0.42, ry);
    pe(body, 0.2, cy - ry * 0.45, 0.18, ry * 0.6, -0.15);     // withers
    pe(body, -0.3, cy - ry * 0.5, 0.15, ry * 0.55, 0.2);      // hip bones
    g.fillStyle = vol(g, coat, 0, cy, 0.46, ry + 0.06); g.fill(body);
    g.save(); g.clip(body);
    g.fillStyle = alpha(H('#6c534a'), 0.92);
    g.beginPath(); pe(g, -0.14, cy - ry * 0.3, 0.13, 0.09, 0.3); pe(g, 0.12, cy + ry * 0.25, 0.1, 0.08); pe(g, -0.36, cy + ry * 0.3, 0.08, 0.1); g.fill();
    g.fillStyle = alpha(shade(coat, 0.3), 0.35); g.beginPath(); pe(g, 0, cy + ry * 1.05, 0.42, ry * 0.4); g.fill();    // belly in shade
    g.restore();
    if (!sleep) legs4(g, 1, legLen, xs, 0.085, coat, hoof, step, 0.1);
    // neck and head
    hx = 0.5; hy = cy - ry * 0.55 + graze * 1.2;
    g.fillStyle = coat; g.beginPath(); g.moveTo(0.26, cy - ry * 0.9); g.quadraticCurveTo(0.42, hy - 0.08, hx - 0.02, hy - 0.06); g.lineTo(hx, hy + 0.08); g.quadraticCurveTo(0.38, cy + ry * 0.4, 0.3, cy + ry * 0.5); g.fill();
    g.save(); g.translate(hx, hy); g.rotate(0.35 + graze * 1.5);
    // a long head: broad flat forehead, tapering to a wide, square muzzle
    g.fillStyle = vol(g, coat, 0.02, -0.02, 0.15, 0.1);
    g.beginPath(); g.moveTo(-0.09, -0.06); g.quadraticCurveTo(-0.02, -0.1, 0.07, -0.075); g.lineTo(0.15, -0.05);
    g.quadraticCurveTo(0.19, 0.0, 0.16, 0.06); g.quadraticCurveTo(0.08, 0.1, -0.03, 0.075); g.quadraticCurveTo(-0.11, 0.04, -0.09, -0.06); g.fill(); softEdge(g, coat, lw);
    g.fillStyle = H('#efc1bd'); g.beginPath(); g.moveTo(0.09, -0.055); g.lineTo(0.15, -0.05); g.quadraticCurveTo(0.19, 0.0, 0.16, 0.06); g.quadraticCurveTo(0.12, 0.08, 0.08, 0.075); g.quadraticCurveTo(0.07, 0.0, 0.09, -0.055); g.fill();   // muzzle
    g.fillStyle = alpha(H('#8a5a5a'), 0.7); g.beginPath(); pe(g, 0.135, -0.02, 0.012, 0.018); g.fill();
    g.fillStyle = H('#efe4cf'); g.beginPath(); g.moveTo(-0.05, -0.08); g.quadraticCurveTo(-0.07, -0.15, -0.02, -0.16); g.quadraticCurveTo(-0.02, -0.11, -0.01, -0.08); g.fill();   // horn nub
    g.fillStyle = shade(coat, 0.15); g.beginPath(); pe(g, -0.09, -0.04, 0.07, 0.03, -0.35); g.fill();     // ear
    eyeDot(g, 0.01, -0.03, 0.022, u);
    g.restore();
    crown = Math.min(hy - 0.17, cy - ry * 1.15);
  } else if (a.kind === 'goat') {
    // lean and leggy: a narrow body, an upright tail, a wedge head with a beard and horns swept back
    legLen = 0.22 * LF;
    const hoof = H('#4f4046'), horn = H('#8a7a70');
    g.translate(0, -(sleep ? 0.04 : legLen));
    const xs = [-0.2, -0.13, 0.17, 0.23];
    if (!sleep) legs4(g, 0, legLen, xs, 0.06, coat, hoof, step, 0.1);
    const ry = 0.14 * BD, cy = -ry + 0.02;
    g.fillStyle = shade(coat, 0.1); g.beginPath(); g.moveTo(-0.27, cy - ry * 0.5); g.lineTo(-0.34, cy - ry * 1.5); g.lineTo(-0.22, cy - ry * 0.8); g.closePath(); g.fill();   // tail up
    g.fillStyle = vol(g, coat, 0, cy, 0.32, ry + 0.05);
    g.beginPath(); pe(g, 0, cy, 0.29, ry); pe(g, 0.16, cy - ry * 0.35, 0.13, ry * 0.7, -0.2); g.fill();
    if (!sleep) legs4(g, 1, legLen, xs, 0.06, coat, hoof, step, 0.1);
    hx = 0.33; hy = cy - ry * 1.6 + graze * 1.3;
    g.fillStyle = coat; g.beginPath(); g.moveTo(0.16, cy - ry * 0.9); g.quadraticCurveTo(0.24, hy, hx - 0.04, hy - 0.02); g.lineTo(hx + 0.02, hy + 0.07); g.quadraticCurveTo(0.27, cy - ry * 0.2, 0.22, cy + ry * 0.2); g.fill();
    g.save(); g.translate(hx, hy); g.rotate(0.55 + graze * 1.6);
    g.strokeStyle = horn; g.lineWidth = 0.035; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-0.02, -0.05); g.quadraticCurveTo(-0.1, -0.16, -0.18, -0.11); g.stroke();
    g.fillStyle = vol(g, coat, 0.02, 0, 0.12, 0.07); g.beginPath(); pe(g, 0.03, 0, 0.11, 0.06); g.fill(); softEdge(g, coat, lw);
    g.fillStyle = shade(coat, 0.18); g.beginPath(); pe(g, -0.06, 0.0, 0.06, 0.025, 0.5); g.fill();         // ear
    g.fillStyle = shade(coat, 0.22); g.beginPath(); g.moveTo(0.08, 0.04); g.lineTo(0.06, 0.12); g.lineTo(0.12, 0.05); g.closePath(); g.fill();   // beard
    eyeDot(g, 0.0, -0.02, 0.018, u);
    g.restore();
    crown = Math.min(hy - 0.15, cy - ry * 1.3);
  } else if (a.kind === 'alpaca') {
    // a fleecy body on long legs, an upright neck, a small muzzle, a pom-pom topknot and banana ears
    legLen = 0.3 * LF;
    const pad = H('#6c5a56'), fleece = coat;
    g.translate(0, -(sleep ? 0.04 : legLen));
    const xs = [-0.19, -0.12, 0.15, 0.21];
    if (!sleep) legs4(g, 0, legLen, xs, 0.075, fleece, pad, step, 0.06);
    const ry = 0.17 * BD, cy = -ry + 0.03;
    g.fillStyle = vol(g, fleece, -0.02, cy, 0.31, ry + 0.06);
    g.beginPath(); pe(g, -0.02, cy, 0.29, ry);
    for (const [x, y, r] of [[-0.25, -0.5, 0.08], [-0.1, -0.85, 0.08], [0.06, -0.85, 0.08], [-0.3, 0.1, 0.07]]) { g.moveTo(x + r, cy + y * ry); g.arc(x, cy + y * ry, r, 0, TAU); }
    g.fill();
    g.fillStyle = shade(fleece, 0.08); g.beginPath(); pe(g, -0.3, cy - ry * 0.5, 0.05, 0.06); g.fill();     // tail puff
    if (!sleep) legs4(g, 1, legLen, xs, 0.075, fleece, pad, step, 0.06);
    // the neck: a soft column rising straight up
    const nb = 0.17, nt = cy - ry - 0.24 * (top ? 0.8 : 1) + graze * 1.2;
    g.fillStyle = vol(g, fleece, nb + 0.04, (cy + nt) / 2, 0.1, 0.25);
    g.beginPath(); g.moveTo(nb - 0.07, cy - ry * 0.4); g.quadraticCurveTo(nb - 0.02, nt + 0.1, nb + 0.02, nt); g.lineTo(nb + 0.14, nt + 0.02); g.quadraticCurveTo(nb + 0.12, cy - ry * 0.6, nb + 0.12, cy); g.closePath(); g.fill();
    hx = nb + 0.09; hy = nt - 0.01;
    g.fillStyle = vol(g, fleece, hx, hy, 0.1, 0.08); g.beginPath(); pe(g, hx, hy, 0.085, 0.075); pe(g, hx + 0.08, hy + 0.02, 0.05, 0.04); g.fill(); softEdge(g, fleece, lw);
    g.fillStyle = shade(fleece, 0.06);
    g.beginPath(); pe(g, hx - 0.05, hy - 0.11, 0.022, 0.06, -0.25); pe(g, hx + 0.02, hy - 0.12, 0.022, 0.06, 0.2); g.fill();     // banana ears
    g.fillStyle = vol(g, tint(fleece, 0.1), hx - 0.01, hy - 0.07, 0.06, 0.05); g.beginPath(); pe(g, hx - 0.015, hy - 0.07, 0.06, 0.045); g.fill();  // topknot
    g.fillStyle = alpha(H('#5a4a4e'), 0.75); g.beginPath(); pe(g, hx + 0.12, hy + 0.02, 0.012, 0.016); g.fill();
    eyeDot(g, hx + 0.03, hy - 0.01, 0.02, u);
    crown = hy - 0.18;
  } else {
    // piglet: a round barrel on short trotters, the snout a flat disc, ears flopping forward, a curl of tail
    legLen = 0.1 * LF;
    const trot = shade(coat, 0.32);
    g.translate(0, -(sleep ? 0.02 : legLen));
    const xs = [-0.17, -0.1, 0.13, 0.19];
    if (!sleep) legs4(g, 0, legLen, xs, 0.07, coat, trot, step, 0.04);
    const ry = 0.18 * BD, cy = -ry + 0.03;
    g.strokeStyle = shade(coat, 0.15); g.lineWidth = 0.025; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-0.29, cy - ry * 0.3); g.bezierCurveTo(-0.4, cy - ry * 0.6, -0.36, cy - ry * 1.2, -0.31, cy - ry * 0.8); g.stroke();
    g.fillStyle = vol(g, coat, 0, cy, 0.31, ry + 0.05); g.beginPath(); pe(g, 0, cy, 0.3, ry); g.fill(); softEdge(g, coat, lw);
    if (!sleep) legs4(g, 1, legLen, xs, 0.07, coat, trot, step, 0.04);
    hx = 0.25; hy = cy - ry * 0.15 + graze * 0.6;
    g.fillStyle = vol(g, coat, hx, hy, 0.14, 0.13); g.beginPath(); pe(g, hx, hy, 0.13, 0.12); g.fill(); softEdge(g, coat, lw);
    g.fillStyle = tint(H('#f28f98'), 0.15); g.beginPath(); pe(g, hx + 0.13, hy + 0.02, 0.035, 0.055); g.fill();
    g.fillStyle = alpha(H('#a85a64'), 0.8); g.beginPath(); pe(g, hx + 0.14, hy, 0.008, 0.012); pe(g, hx + 0.14, hy + 0.04, 0.008, 0.012); g.fill();
    g.fillStyle = shade(coat, 0.1); g.beginPath(); g.moveTo(hx - 0.05, hy - 0.1); g.lineTo(hx + 0.06, hy - 0.16); g.lineTo(hx + 0.03, hy - 0.05); g.closePath(); g.fill();   // ear flops forward
    eyeDot(g, hx + 0.05, hy - 0.03, 0.019, u);
    crown = hy - 0.17;
  }

  // the accessory sits on the head in px space
  g.scale(1 / u, 1 / u);
  drawAccessory(g, a, u, hx * u, hy * u);
  if (sleep) {
    const zPh = (t * 0.9 + a.id) % 1;
    g.fillStyle = alpha(H('#7d6f8e'), (1 - zPh) * 0.75);
    g.font = `italic ${Math.round(Math.max(8, u * 0.28))}px Georgia, serif`;
    g.fillText('z', u * (0.28 + zPh * 0.12), u * (crown - zPh * 0.35));
  }
  if (a.happy > 0) {
    g.fillStyle = alpha(H('#f07890'), clamp(a.happy));
    const yy = u * (crown - 0.06) - Math.sin(t * 5) * u * 0.06;
    circ(g, 0, yy, u * 0.06); circ(g, u * 0.08, yy, u * 0.06);
    g.beginPath(); g.moveTo(-u * 0.06, yy + u * 0.02); g.lineTo(u * 0.04, yy + u * 0.14); g.lineTo(u * 0.14, yy + u * 0.02); g.fill();
  }
  g.restore();
}

// ------------------------------------------------------------------ farm painters (the game and the Visual Lab draw with these)
// The Cozy Barn at screen point (x, y), s = px per world unit, lvl 1-3 (wider and taller each level; Lv3 has a blue roof).
export function drawBarn(ctx, x, y, s, lvl, { top = cam.view === 'top', night = 0, light = null, cached = false } = {}) {
  const p = [x, y];
  const w = (2.4 + lvl * 0.25) * s, h = (top ? 1.0 : 1.55 + lvl * 0.12) * s;
  if (VALLEY) {
    const high = top || (cached && cam.showcase), lit = night > 0.24;
    const wallHeight = h / s * (cached && cam.showcase ? 0.93 : 1);
    if (cached) {
      const model = sprite(`barn:${lvl}:${high}:${lit}`, w / s + 1.9, wallHeight + 1.8,
        (g, _view, px) => barnModel(g, w / s, wallHeight, px, { high, lvl, lit, spriteSnow: true }));
      blit(ctx, model, x, y, s / cam.ks);
    } else {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      barnModel(ctx, w / s, wallHeight, 1 / s, { high, lvl, lit });
      ctx.restore();
    }
    if (lit) light?.(x, y - (wallHeight * 0.87 + 0.33) * s, s * 1.45, PAL.emberHot, night * 0.62);
    return { w, h };
  }
  const rd = 0.42 * s, ry = rd * (top ? 0.5 : 0.34);
  const wallCol = mixHex(PAL.coral, PAL.wood, 0.25);
  const roofCol = lvl >= 3 ? PAL.roofBlue : PAL.roofSand;
  // directional cast shadow + contact shadow
  ctx.fillStyle = alpha(theme.shadeCol, 0.20); ell(ctx, p[0] + w * 0.24, p[1] + 0.08 * s, w * 0.72, 0.26 * s);
  ctx.fillStyle = alpha(theme.shadeCol, 0.28); ell(ctx, p[0], p[1], w * 0.58, 0.22 * s);
  // 3/4 shaded right return wall
  ctx.fillStyle = mixHex(shade(wallCol, 0.26), theme.shadeCol, 0.25);
  ctx.beginPath(); ctx.moveTo(p[0] + w / 2, p[1]); ctx.lineTo(p[0] + w / 2 + rd, p[1] - ry); ctx.lineTo(p[0] + w / 2 + rd, p[1] - h - ry); ctx.lineTo(p[0] + w / 2, p[1] - h); ctx.closePath(); ctx.fill();
  // front wall lit from upper-left
  const wg = ctx.createLinearGradient(p[0] - w / 2, 0, p[0] + w / 2, 0);
  wg.addColorStop(0, tint(wallCol, 0.22)); wg.addColorStop(1, shade(wallCol, 0.12));
  ctx.fillStyle = wg; ctx.fillRect(p[0] - w / 2, p[1] - h, w, h);
  // eave cast shadow onto upper wall
  const es = ctx.createLinearGradient(0, p[1] - h, 0, p[1] - h + 0.28 * s);
  es.addColorStop(0, alpha(theme.shadeCol, 0.34)); es.addColorStop(1, alpha(theme.shadeCol, 0));
  ctx.fillStyle = es; ctx.fillRect(p[0] - w / 2, p[1] - h, w, 0.28 * s);
  // barn door with X brace
  ctx.strokeStyle = PAL.cream; ctx.lineWidth = Math.max(1.2, s * 0.08);
  ctx.strokeRect(p[0] - w * 0.24, p[1] - h * 0.72, w * 0.48, h * 0.72);
  ctx.beginPath(); ctx.moveTo(p[0] - w * 0.24, p[1] - h * 0.72); ctx.lineTo(p[0] + w * 0.24, p[1]); ctx.moveTo(p[0] + w * 0.24, p[1] - h * 0.72); ctx.lineTo(p[0] - w * 0.24, p[1]); ctx.stroke();
  // 3D gambrel roof: shaded right roof sweep + lit front gable
  ctx.fillStyle = mixHex(shade(roofCol, 0.30), theme.shadeCol, 0.26);
  ctx.beginPath();
  ctx.moveTo(p[0] + w * 0.58, p[1] - h);
  ctx.lineTo(p[0] + w * 0.58 + rd, p[1] - h - ry);
  ctx.lineTo(p[0] + w * 0.35 + rd, p[1] - h - 0.65 * s - ry);
  ctx.lineTo(p[0] + rd * 0.85, p[1] - h - 0.95 * s - ry * 0.75);
  ctx.lineTo(p[0], p[1] - h - 0.95 * s);
  ctx.lineTo(p[0] + w * 0.35, p[1] - h - 0.65 * s);
  ctx.closePath(); ctx.fill();
  const rg = ctx.createLinearGradient(p[0] - w * 0.6, p[1] - h - 0.95 * s, p[0] + w * 0.6, p[1] - h);
  rg.addColorStop(0, tint(roofCol, 0.26)); rg.addColorStop(1, shade(roofCol, 0.16));
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.moveTo(p[0] - w * 0.6, p[1] - h); ctx.lineTo(p[0] - w * 0.35, p[1] - h - 0.65 * s); ctx.lineTo(p[0], p[1] - h - 0.95 * s); ctx.lineTo(p[0] + w * 0.35, p[1] - h - 0.65 * s); ctx.lineTo(p[0] + w * 0.58, p[1] - h); ctx.closePath(); ctx.fill();
  if (night > 0.2) light?.(p[0], p[1] - h * 0.75, s * 2.2, PAL.emberHot, night * 0.8);
  return { w, h };
}

function paintFarmProp(ctx, kind, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  farmModel(ctx, kind, 1 / s);
  ctx.restore();
}

export function drawScarecrow(ctx, x, y, s) {
  if (VALLEY) return paintFarmProp(ctx, 'scarecrow', x, y, s);
  const p = [x, y];
  ctx.strokeStyle = PAL.wood2; ctx.lineWidth = Math.max(1.4, s * 0.1);
  ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 1.35 * s); ctx.moveTo(p[0] - 0.5 * s, p[1] - 0.95 * s); ctx.lineTo(p[0] + 0.5 * s, p[1] - 0.95 * s); ctx.stroke();
  ctx.fillStyle = PAL.teal; ctx.fillRect(p[0] - 0.18 * s, p[1] - 1.05 * s, 0.36 * s, 0.52 * s);
  ctx.fillStyle = PAL.wheat; circ(gOr(ctx), p[0], p[1] - 1.22 * s, 0.17 * s);
  ctx.fillStyle = PAL.coral; ctx.beginPath(); ctx.moveTo(p[0] - 0.3 * s, p[1] - 1.32 * s); ctx.lineTo(p[0] + 0.3 * s, p[1] - 1.32 * s); ctx.lineTo(p[0], p[1] - 1.62 * s); ctx.closePath(); ctx.fill();
}
export function drawHives(ctx, x, y, s, t = 0) {
  const p = [x, y];
  if (VALLEY) paintFarmProp(ctx, 'hives', x, y, s);
  else for (const ox of [-0.35, 0.35]) {
    ctx.fillStyle = PAL.wheat; ell(ctx, p[0] + ox * s, p[1] - 0.35 * s, 0.25 * s, 0.34 * s);
    ctx.fillStyle = PAL.woodDark; circ(ctx, p[0] + ox * s, p[1] - 0.18 * s, 0.06 * s);
  }
  ctx.fillStyle = PAL.gold;
  for (let i = 0; i < 4; i++) {
    const bx = p[0] + Math.sin(t * 3.1 + i * 2) * 0.55 * s, by = p[1] - 0.7 * s + Math.cos(t * 4.2 + i) * 0.22 * s;
    if (VALLEY) ell(ctx, bx, by, Math.max(0.8, s * 0.045), Math.max(0.65, s * 0.03));
    else ctx.fillRect(bx - 1, by - 1, 2.2, 2.2);
  }
}
export function drawTrough(ctx, x, y, s) {
  if (VALLEY) return paintFarmProp(ctx, 'trough', x, y, s);
  const p = [x, y];
  ctx.fillStyle = PAL.wood; ctx.fillRect(p[0] - 0.65 * s, p[1] - 0.36 * s, 1.3 * s, 0.36 * s);
  ctx.fillStyle = PAL.water; ctx.fillRect(p[0] - 0.55 * s, p[1] - 0.33 * s, 1.1 * s, 0.14 * s);
}
export function collectPasture({ add, light, hit, spriteHit, isHover, hoverRing }, t, night) {
  if (!W) return;
  const f = ensureFarm();
  const top = cam.view === 'top';
  const safeZ = (x, z) => (top ? Math.min(z, topShoreZ(x) - 1.2) : z);

  // Cozy Barn (3/4 shaded return wall, gambrel roof volume, and grounded shadow)
  if (f.barn > 0) {
    const bp = W.siteAt('barn') || { x: 19.4, z: -4.8 };
    const bz = safeZ(bp.x, bp.z);
    if (onScreenX(bp.x, 5)) add(bp.x, bz, (ctx) => {
      const p = Pc(bp.x, bz, 0), s = cam.ks * sceneryScale(bp.x, bz);
      if (cam.perspective) {
        const barn = perspectiveBarnSprite(f.barn);
        blit(ctx, barn, p[0], p[1]);
        if (isHover?.('barn')) hoverRing?.(ctx, p[0], p[1], s * 1.75, PAL.cream, t);
        for (const [dx, dy] of barn.meta.lights) light(p[0] + dx * s, p[1] + dy * s, s * 1.1, PAL.emberHot, night * 0.61);
        spriteHit(barn, p[0], p[1], 'barn', 'barn', tr('lbl.barn'));
        return;
      }
      const { w, h } = drawBarn(ctx, p[0], p[1], s, f.barn, { top, night, light, cached: true });
      if (isHover?.('barn')) hoverRing?.(ctx, p[0], p[1], w * 0.62, PAL.cream, t);
      hit(p[0] - w * 0.55, p[1] - h - s, p[0] + w * 0.55, p[1] + 2, 'barn', 'barn', tr('lbl.barn'));
    }, 0, { id: 'pasture', key: 'barn', cover: 'local',
      bounds: () => worldBox(bp.x, bz, cam.perspective ? 3.5 : 2.65, cam.perspective ? 4.6 : 3.5, 1.45) });
  }

  // Scarecrow (sits on field1 edge clear of houses)
  if (f.upgrades.scarecrow) {
    const sx = 11.5, sz = safeZ(sx, -3.9);
    if (onScreenX(sx, 3)) add(sx, sz, (ctx) => {
      const p = Pc(sx, sz, 0), s = cam.ks;
      drawScarecrow(ctx, p[0], p[1], s);
    }, 0, { key: 'scarecrow', cover: 'whole', bounds: () => worldBox(sx, sz, 0.9, 2.1) });
  }

  // Beehives
  if (f.upgrades.hives) {
    const hx = 15.5, hz = safeZ(hx, -5.0);
    if (onScreenX(hx, 3)) add(hx, hz, (ctx) => {
      const p = Pc(hx, hz, 0), s = cam.ks;
      drawHives(ctx, p[0], p[1], s, t);
    }, 0, { key: 'hives', cover: 'whole', bounds: () => worldBox(hx, hz, 1.1, 1.35) });
  }

  // Water Trough
  if (f.upgrades.trough) {
    const tp = troughSpot();
    const tx = tp.x, tz = safeZ(tx, tp.z);
    if (onScreenX(tx, 3)) add(tx, tz, (ctx) => {
      const p = Pc(tx, tz, 0), s = cam.ks;
      drawTrough(ctx, p[0], p[1], s);
    }, 0, { key: 'trough', cover: 'whole', bounds: () => worldBox(tx, tz, 0.9, 0.75) });
  }

  // Animals (scaled by ANIMAL_U; see the Art Bible scale table)
  for (const a of f.animals) {
    const az = safeZ(a.x, a.z);
    if (!onScreenX(a.x, 3)) continue;
    add(a.x, az, (ctx) => {
      const p = Pc(a.x, az, 0);
      // world scale (Art Bible, 'Scale'): a cow stands about 0.7 of a villager, a sheep half, a hen a third
      const u = cam.ks * speciesDef(a.kind).size * ANIMAL_U;
      if (isHover?.(a)) hoverRing?.(ctx, p[0], p[1], Math.max(10, u * 0.72), PAL.gold, t);
      ctx.save(); ctx.translate(p[0], p[1]);
      drawAnimal(ctx, a, u, t, { top });
      ctx.restore();
      const lbl = tr('lbl.animal', { name: animalName(a), kind: tr('ani.' + a.kind) });
      hit(p[0] - u * 0.75, p[1] - u * 1.05, p[0] + u * 0.75, p[1] + 4, 'animal', a, lbl);
    }, 0.18, { id: 'a' + a.id, key: a, figure: true, cover: 'whole',
      bounds: () => worldBox(a.x, az, 1.5, 2.0, 0.85) });
  }
}
function gOr(c) { return c; }

export const pastureDebug = {
  ensureFarm, farmHarmony, adoptAnimal, petAnimal, selectCrop, upgradeBarn, buyFarmUpgrade,
};
