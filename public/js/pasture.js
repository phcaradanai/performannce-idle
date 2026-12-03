// Livestock, custom field crops, farmyard props, and animal care.
import { cam, Pc, onScreenX, topShoreZ } from './cam.js';
import { PAL, alpha, mixHex, shade, tint, clamp, lerp, rand, pick, TAU } from './util.js';
import { t as tr } from './i18n.js';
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
const ellRim = (g, x, y, rx, ry, lw = 1, rot = 0) => {
  g.beginPath(); g.ellipse(x, y, Math.max(0.4, rx), Math.max(0.4, ry), rot, 0, TAU); g.fill();
  g.strokeStyle = alpha(PAL.ink, 0.34); g.lineWidth = lw; g.stroke();
};
const circRim = (g, x, y, r, lw = 1) => {
  g.beginPath(); g.arc(x, y, Math.max(0.4, r), 0, TAU); g.fill();
  g.strokeStyle = alpha(PAL.ink, 0.34); g.lineWidth = lw; g.stroke();
};

function drawAccessory(g, a, u, hx, hy) {
  if (!a.acc || a.acc === 'none') return;
  if (a.acc === 'ribbon') {
    g.fillStyle = '#e87f98';
    ell(g, hx - u * 0.14, hy + u * 0.14, u * 0.09, u * 0.05, 0.4);
    ell(g, hx - u * 0.05, hy + u * 0.15, u * 0.08, u * 0.05, -0.3);
  } else if (a.acc === 'bell') {
    g.strokeStyle = '#c85e5a'; g.lineWidth = Math.max(1, u * 0.04);
    g.beginPath(); g.moveTo(hx - u * 0.18, hy + u * 0.1); g.lineTo(hx - u * 0.04, hy + u * 0.17); g.stroke();
    g.fillStyle = PAL.gold; circ(g, hx - u * 0.1, hy + u * 0.2, u * 0.06);
  } else if (a.acc === 'flower') {
    g.fillStyle = PAL.rose; circ(g, hx - u * 0.05, hy - u * 0.14, u * 0.07);
    g.fillStyle = PAL.gold; circ(g, hx - u * 0.05, hy - u * 0.14, u * 0.03);
  } else if (a.acc === 'scarf') {
    g.fillStyle = '#6da6b0';
    ell(g, hx - u * 0.12, hy + u * 0.12, u * 0.14, u * 0.06, -0.2);
    g.fillRect(hx - u * 0.22, hy + u * 0.12, u * 0.09, u * 0.18);
  }
}

// animals that have noticed someone (runtime only, never saved): social.js sets the seconds left
export const ALERT = new WeakMap();
// px per unit for the farm animals, relative to cam.ks (the Lab's contact sheet uses the same value)
export const ANIMAL_U = 1.32;
export function drawAnimal(g, a, u, t) {
  const sp = speciesDef(a.kind);
  const coat = sp.coats[(a.coat || 0) % sp.coats.length];
  const dark = shade(coat, 0.3);
  const walk = a.state === 'walk', hop = a.state === 'hop', sleep = a.state === 'sleep';
  const step = walk ? Math.sin(a.phase) : 0;
  const bob = hop ? Math.abs(Math.sin(t * 9)) * u * 0.24 : walk ? Math.abs(Math.cos(a.phase)) * u * 0.04 : 0;
  const graze = (ALERT.get(a) || 0) > 0 && !walk && !hop && !sleep ? -0.05 * u : !walk && !hop && !sleep && Math.sin(t * 1.6 + a.id) > 0.1 ? 0.14 * u : 0;
  const rim = Math.max(0.85, u * 0.045);

  g.save();
  g.fillStyle = 'rgba(59,46,69,0.24)';
  ell(g, 0, 0, u * 0.48, u * 0.12);
  g.translate(0, -bob);
  g.scale(a.face, 1);

  if (a.kind === 'hen') {
    g.strokeStyle = '#e09a46'; g.lineWidth = Math.max(1, u * 0.05);
    for (const k of [-0.08, 0.08]) { g.beginPath(); g.moveTo(u * k, -u * 0.16); g.lineTo(u * k + step * u * 0.06, 0); g.stroke(); }
    g.fillStyle = coat; ellRim(g, 0, -u * 0.26, u * 0.28, u * 0.2, rim);
    g.fillStyle = dark; ell(g, -u * 0.24, -u * 0.34, u * 0.12, u * 0.08, -0.5);
    const hx = u * 0.22, hy = -u * 0.42 + graze * 0.7;
    g.fillStyle = coat; circRim(g, hx, hy, u * 0.13, rim);
    g.fillStyle = '#d95850'; circ(g, hx, hy - u * 0.14, u * 0.06); circ(g, hx + u * 0.06, hy - u * 0.12, u * 0.05);
    g.fillStyle = '#f0ad4e'; g.beginPath(); g.moveTo(hx + u * 0.11, hy - u * 0.02); g.lineTo(hx + u * 0.24, hy + u * 0.02); g.lineTo(hx + u * 0.11, hy + u * 0.06); g.fill();
    g.fillStyle = '#3b2e45'; circ(g, hx + u * 0.05, hy - u * 0.03, Math.max(0.8, u * 0.028));
    drawAccessory(g, a, u, hx, hy);
  } else if (a.kind === 'sheep') {
    if (!sleep) {
      g.strokeStyle = '#5a4a4e'; g.lineWidth = Math.max(1, u * 0.065);
      for (const k of [-0.2, -0.06, 0.12, 0.24]) { g.beginPath(); g.moveTo(u * k, -u * 0.22); g.lineTo(u * k + step * u * (k > 0 ? -0.07 : 0.07), 0); g.stroke(); }
    }
    g.fillStyle = coat;
    for (const [cx, cy, r] of [[-0.2, -0.34, 0.2], [0, -0.4, 0.24], [0.2, -0.34, 0.19], [-0.08, -0.26, 0.2], [0.1, -0.26, 0.19]]) circRim(g, cx * u, cy * u, r * u, rim * 0.8);
    const hx = u * 0.34, hy = -u * 0.4 + graze;
    g.fillStyle = '#5a4a4e'; ell(g, hx, hy, u * 0.16, u * 0.14);
    ell(g, hx - u * 0.12, hy - u * 0.04, u * 0.09, u * 0.05, -0.5);
    g.fillStyle = '#fff'; circ(g, hx + u * 0.06, hy - u * 0.03, Math.max(0.9, u * 0.035));
    g.fillStyle = '#3b2e45'; circ(g, hx + u * 0.07, hy - u * 0.03, Math.max(0.7, u * 0.022));
    drawAccessory(g, a, u, hx, hy);
  } else if (a.kind === 'cow') {
    if (!sleep) {
      g.strokeStyle = dark; g.lineWidth = Math.max(1, u * 0.07);
      for (const k of [-0.26, -0.1, 0.14, 0.28]) { g.beginPath(); g.moveTo(u * k, -u * 0.25); g.lineTo(u * k + step * u * (k > 0 ? -0.07 : 0.07), 0); g.stroke(); }
    }
    g.fillStyle = coat; ellRim(g, 0, -u * 0.36, u * 0.4, u * 0.24, rim);
    g.fillStyle = '#6c534a'; ell(g, -u * 0.1, -u * 0.4, u * 0.13, u * 0.1, 0.3); ell(g, u * 0.12, -u * 0.3, u * 0.1, u * 0.08);
    const hx = u * 0.38, hy = -u * 0.48 + graze;
    g.fillStyle = coat; ellRim(g, hx, hy, u * 0.17, u * 0.15, rim);
    g.fillStyle = '#f2c2c6'; ell(g, hx + u * 0.1, hy + u * 0.06, u * 0.11, u * 0.08);
    g.fillStyle = '#e8dcc6'; circ(g, hx - u * 0.04, hy - u * 0.16, u * 0.05);
    g.fillStyle = '#3b2e45'; circ(g, hx + u * 0.04, hy - u * 0.04, Math.max(0.8, u * 0.03));
    drawAccessory(g, a, u, hx, hy);
  } else if (a.kind === 'goat') {
    if (!sleep) {
      g.strokeStyle = dark; g.lineWidth = Math.max(1, u * 0.06);
      for (const k of [-0.2, -0.06, 0.12, 0.24]) { g.beginPath(); g.moveTo(u * k, -u * 0.22); g.lineTo(u * k + step * u * (k > 0 ? -0.06 : 0.06), 0); g.stroke(); }
    }
    g.fillStyle = coat; ellRim(g, 0, -u * 0.34, u * 0.32, u * 0.19, rim);
    const hx = u * 0.32, hy = -u * 0.48 + graze;
    g.fillStyle = coat; ellRim(g, hx, hy, u * 0.14, u * 0.12, rim);
    g.strokeStyle = '#6d5e58'; g.lineWidth = Math.max(1, u * 0.045);
    g.beginPath(); g.moveTo(hx - u * 0.04, hy - u * 0.1); g.quadraticCurveTo(hx - u * 0.16, hy - u * 0.28, hx - u * 0.22, hy - u * 0.2); g.stroke();
    g.fillStyle = '#3b2e45'; circ(g, hx + u * 0.04, hy - u * 0.03, Math.max(0.8, u * 0.028));
    drawAccessory(g, a, u, hx, hy);
  } else if (a.kind === 'alpaca') {
    if (!sleep) {
      g.strokeStyle = dark; g.lineWidth = Math.max(1, u * 0.065);
      for (const k of [-0.18, -0.04, 0.1, 0.22]) { g.beginPath(); g.moveTo(u * k, -u * 0.25); g.lineTo(u * k + step * u * (k > 0 ? -0.07 : 0.07), 0); g.stroke(); }
    }
    g.fillStyle = coat; ellRim(g, 0, -u * 0.36, u * 0.3, u * 0.22, rim);
    g.fillRect(u * 0.16, -u * 0.72 + graze * 0.5, u * 0.16, u * 0.38);
    const hx = u * 0.26, hy = -u * 0.74 + graze * 0.5;
    circRim(g, hx, hy, u * 0.14, rim);
    ell(g, hx - u * 0.06, hy - u * 0.18, u * 0.04, u * 0.1, -0.15);
    ell(g, hx + u * 0.06, hy - u * 0.18, u * 0.04, u * 0.1, 0.15);
    g.fillStyle = '#3b2e45'; circ(g, hx + u * 0.05, hy - u * 0.02, Math.max(0.8, u * 0.028));
    drawAccessory(g, a, u, hx, hy);
  } else {
    // piglet
    if (!sleep) {
      g.strokeStyle = dark; g.lineWidth = Math.max(1, u * 0.06);
      for (const k of [-0.18, -0.05, 0.1, 0.22]) { g.beginPath(); g.moveTo(u * k, -u * 0.18); g.lineTo(u * k + step * u * (k > 0 ? -0.06 : 0.06), 0); g.stroke(); }
    }
    g.fillStyle = coat; ellRim(g, 0, -u * 0.28, u * 0.32, u * 0.2, rim);
    const hx = u * 0.3, hy = -u * 0.32 + graze * 0.6;
    circRim(g, hx, hy, u * 0.15, rim);
    g.fillStyle = '#f28f98'; ell(g, hx + u * 0.14, hy + u * 0.02, u * 0.06, u * 0.08);
    g.fillStyle = '#3b2e45'; circ(g, hx + u * 0.04, hy - u * 0.04, Math.max(0.8, u * 0.028));
    drawAccessory(g, a, u, hx, hy);
  }

  if (sleep) {
    const zPh = (t * 0.9 + a.id) % 1;
    g.fillStyle = alpha('#7d6f8e', (1 - zPh) * 0.75);
    g.font = `italic ${Math.round(Math.max(8, u * 0.28))}px Georgia, serif`;
    g.fillText('z', u * (0.28 + zPh * 0.12), -u * (0.56 + zPh * 0.35));
  }
  if (a.happy > 0) {
    g.fillStyle = alpha('#f07890', clamp(a.happy));
    const hy = -u * (a.kind === 'alpaca' ? 1.0 : 0.72) - Math.sin(t * 5) * u * 0.06;
    circ(g, 0, hy, u * 0.06); circ(g, u * 0.08, hy, u * 0.06);
    g.beginPath(); g.moveTo(-u * 0.06, hy + u * 0.02); g.lineTo(u * 0.04, hy + u * 0.14); g.lineTo(u * 0.14, hy + u * 0.02); g.fill();
  }
  g.restore();
}

export function collectPasture({ add, light, hit, isHover, hoverRing }, t, night) {
  if (!W) return;
  const f = ensureFarm();
  const top = cam.view === 'top';
  const safeZ = (x, z) => (top ? Math.min(z, topShoreZ(x) - 1.2) : z);

  // Cozy Barn
  if (f.barn > 0) {
    const bp = W.siteAt('barn') || { x: 19.4, z: -4.8 };
    const bz = safeZ(bp.x, bp.z);
    if (onScreenX(bp.x, 5)) add(bp.x, bz, (ctx) => {
      const p = Pc(bp.x, bz, 0), s = cam.ks;
      const w = (2.4 + f.barn * 0.25) * s, h = (top ? 1.0 : 1.55 + f.barn * 0.12) * s;
      ctx.fillStyle = 'rgba(70,55,79,0.18)'; ell(ctx, p[0], p[1], w * 0.6, 0.25 * s);
      ctx.fillStyle = mixHex(PAL.coral, PAL.wood, 0.25); ctx.fillRect(p[0] - w / 2, p[1] - h, w, h);
      ctx.strokeStyle = PAL.cream; ctx.lineWidth = Math.max(1.2, s * 0.08);
      ctx.strokeRect(p[0] - w * 0.24, p[1] - h * 0.72, w * 0.48, h * 0.72);
      ctx.beginPath(); ctx.moveTo(p[0] - w * 0.24, p[1] - h * 0.72); ctx.lineTo(p[0] + w * 0.24, p[1]); ctx.moveTo(p[0] + w * 0.24, p[1] - h * 0.72); ctx.lineTo(p[0] - w * 0.24, p[1]); ctx.stroke();
      // gambrel roof
      ctx.fillStyle = f.barn >= 3 ? PAL.roofBlue : PAL.roofSand;
      ctx.beginPath(); ctx.moveTo(p[0] - w * 0.6, p[1] - h); ctx.lineTo(p[0] - w * 0.35, p[1] - h - 0.65 * s); ctx.lineTo(p[0], p[1] - h - 0.95 * s); ctx.lineTo(p[0] + w * 0.35, p[1] - h - 0.65 * s); ctx.lineTo(p[0] + w * 0.6, p[1] - h); ctx.closePath(); ctx.fill();
      if (isHover?.('barn')) hoverRing?.(ctx, p[0], p[1], w * 0.62, PAL.cream, t);
      if (night > 0.2) light(p[0], p[1] - h * 0.75, s * 2.2, PAL.emberHot, night * 0.8);
      hit(p[0] - w * 0.55, p[1] - h - s, p[0] + w * 0.55, p[1] + 2, 'barn', 'barn', tr('lbl.barn'));
    });
  }

  // Scarecrow (sits on field1 edge clear of houses)
  if (f.upgrades.scarecrow) {
    const sx = 11.5, sz = safeZ(sx, -3.9);
    if (onScreenX(sx, 3)) add(sx, sz, (ctx) => {
      const p = Pc(sx, sz, 0), s = cam.ks;
      ctx.strokeStyle = PAL.wood2; ctx.lineWidth = Math.max(1.4, s * 0.1);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 1.35 * s); ctx.moveTo(p[0] - 0.5 * s, p[1] - 0.95 * s); ctx.lineTo(p[0] + 0.5 * s, p[1] - 0.95 * s); ctx.stroke();
      ctx.fillStyle = PAL.teal; ctx.fillRect(p[0] - 0.18 * s, p[1] - 1.05 * s, 0.36 * s, 0.52 * s);
      ctx.fillStyle = PAL.wheat; circ(gOr(ctx), p[0], p[1] - 1.22 * s, 0.17 * s);
      ctx.fillStyle = PAL.coral; ctx.beginPath(); ctx.moveTo(p[0] - 0.3 * s, p[1] - 1.32 * s); ctx.lineTo(p[0] + 0.3 * s, p[1] - 1.32 * s); ctx.lineTo(p[0], p[1] - 1.62 * s); ctx.closePath(); ctx.fill();
    });
  }

  // Beehives
  if (f.upgrades.hives) {
    const hx = 15.5, hz = safeZ(hx, -5.0);
    if (onScreenX(hx, 3)) add(hx, hz, (ctx) => {
      const p = Pc(hx, hz, 0), s = cam.ks;
      for (const ox of [-0.35, 0.35]) {
        ctx.fillStyle = PAL.wheat; ell(ctx, p[0] + ox * s, p[1] - 0.35 * s, 0.25 * s, 0.34 * s);
        ctx.fillStyle = PAL.woodDark; circ(ctx, p[0] + ox * s, p[1] - 0.18 * s, 0.06 * s);
      }
      ctx.fillStyle = PAL.gold;
      for (let i = 0; i < 4; i++) {
        const bx = p[0] + Math.sin(t * 3.1 + i * 2) * 0.55 * s, by = p[1] - 0.7 * s + Math.cos(t * 4.2 + i) * 0.22 * s;
        ctx.fillRect(bx - 1, by - 1, 2.2, 2.2);
      }
    });
  }

  // Water Trough
  if (f.upgrades.trough) {
    const tp = troughSpot();
    const tx = tp.x, tz = safeZ(tx, tp.z);
    if (onScreenX(tx, 3)) add(tx, tz, (ctx) => {
      const p = Pc(tx, tz, 0), s = cam.ks;
      ctx.fillStyle = PAL.wood; ctx.fillRect(p[0] - 0.65 * s, p[1] - 0.36 * s, 1.3 * s, 0.36 * s);
      ctx.fillStyle = PAL.water; ctx.fillRect(p[0] - 0.55 * s, p[1] - 0.33 * s, 1.1 * s, 0.14 * s);
    });
  }

  // Animals (scaled by ANIMAL_U; see the Art Bible scale table)
  for (const a of f.animals) {
    const az = safeZ(a.x, a.z);
    if (!onScreenX(a.x, 3)) continue;
    add(a.x, az, (ctx) => {
      const p = Pc(a.x, az, 0);
      // world scale (Art Bible, 'Scale'): a cow stands about 0.7 of a villager, a sheep half, a hen a third
      const u = cam.ks * speciesDef(a.kind).size * ANIMAL_U * (top ? 0.82 : 1);
      if (isHover?.(a)) hoverRing?.(ctx, p[0], p[1], Math.max(10, u * 0.72), PAL.gold, t);
      ctx.save(); ctx.translate(p[0], p[1]);
      drawAnimal(ctx, a, u, t);
      ctx.restore();
      const lbl = tr('lbl.animal', { name: animalName(a), kind: tr('ani.' + a.kind) });
      hit(p[0] - u * 0.75, p[1] - u * 1.05, p[0] + u * 0.75, p[1] + 4, 'animal', a, lbl);
    }, 0.18);
  }
}
function gOr(c) { return c; }

export const pastureDebug = {
  ensureFarm, farmHarmony, adoptAnimal, petAnimal, selectCrop, upgradeBarn, buyFarmUpgrade,
};
