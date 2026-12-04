import { worldBox } from './focus-occlusion.js';
// Personal kingdom layout: rearrange buildings, towers, landmarks, farmstead & decorations,
// customize road curvature, undo edits, avoid collisions, and preview placement cleanly across all docking views.
import { cam, P, Pc, onScreenX, topShoreZ, screenToWorld } from './cam.js';
import { screenToScene } from './focus.js';
import * as A from './art.js';
import { PAL, alpha, mixHex, clamp, TAU } from './util.js';
import { t as tr } from './i18n.js';
import './layout-text.js';

let W = null; // bound { S, canAfford, pay, earn, toast, note, sfx, siteAt, projDef, invalidateStatic, saveNow }
export function bindLayoutWorld(ctx) { W = ctx; }

export const MAX_PROPS = 28;
export const ROAD_STYLES = ['winding', 'straight', 'scenic'];

export const PLACEABLE_PROPS = [
  { id: 'flowerBed', cost: { gold: 80, wood: 15 } },
  { id: 'oakTree', cost: { gold: 120, wood: 20 } },
  { id: 'blossomTree', cost: { gold: 180, wood: 25 } },
  { id: 'picketFence', cost: { gold: 90, wood: 25 } },
  { id: 'gardenBench', cost: { gold: 150, wood: 35 } },
  { id: 'hayBale', cost: { gold: 100, wood: 20 } },
  { id: 'stoneLantern', cost: { gold: 220, stone: 40 } },
  { id: 'lanternPost', cost: { gold: 240, wood: 25, stone: 25 } },
  { id: 'topiary', cost: { gold: 280, wood: 40 } },
  { id: 'vineArch', cost: { gold: 340, wood: 60 } },
  { id: 'foxShrine', cost: { gold: 450, stone: 80 } },
  { id: 'coralArch', cost: { gold: 420, stone: 70 } },
];

const SITE_DEFAULTS = {
  granary: { x: 25.5, z: 4.6 },
  mill: { x: 34.8, z: 5.3 },
  forge: { x: 25.0, z: -3.3 },
  mine: { x: 44.0, z: 5.6 },
  barn: { x: 19.4, z: -4.8 },
  well: { x: 19.2, z: -1.75 },
};
const PROJ_KEYS = ['fountain', 'gardens', 'market', 'bell', 'conservatory', 'library', 'amphitheater', 'observatory', 'skyharbor', 'spire'];
const OUTER_PROJS = new Set(['observatory', 'skyharbor', 'spire']);

let version = 1;
let arranging = false;
let tool = 'move'; // 'move' | 'erase' | 'place:<propId>'
let dragging = null; // { key, propRef, ox, oz, startX, startZ, prevPos, curX, curZ, label, eval, moved }
let nextPropId = 1;
let keepProvider = null; // { ids, spot, shown }
let placeConfirm = null; // { x, z, rx, rz, offX, t, dur, label }
let rejectFlash = null;  // { x, z, rx, rz, offX, t, dur, reason }
let lastOverlayAt = 0;
const undoStack = [];

export function registerKeepProvider(provider) { keepProvider = provider; }
export const isDraggingLayout = () => !!dragging;

export const layoutVersion = () => version;
export const canUndo = () => undoStack.length > 0;
export function bumpLayout() { version++; W?.invalidateStatic?.(); }

export function ensureLayout() {
  if (!W) return { roadStyle: 'winding', pos: {}, props: [] };
  const S = W.S;
  if (!S.layout || typeof S.layout !== 'object') S.layout = { roadStyle: 'winding', pos: {}, props: [] };
  if (!ROAD_STYLES.includes(S.layout.roadStyle)) S.layout.roadStyle = 'winding';
  S.layout.pos ||= {};
  S.layout.props ||= [];
  for (const p of S.layout.props) {
    if (!p.id) p.id = nextPropId++;
    else nextPropId = Math.max(nextPropId, p.id + 1);
  }
  return S.layout;
}

function pushUndo() {
  if (!W) return;
  const lay = ensureLayout();
  undoStack.push(JSON.stringify({ roadStyle: lay.roadStyle, pos: lay.pos, props: lay.props }));
  if (undoStack.length > 25) undoStack.shift();
}

export function undoLayout() {
  if (!W || !undoStack.length) return false;
  const snap = JSON.parse(undoStack.pop());
  W.S.layout = {
    roadStyle: ROAD_STYLES.includes(snap.roadStyle) ? snap.roadStyle : 'winding',
    pos: snap.pos || {},
    props: Array.isArray(snap.props) ? snap.props : [],
  };
  dragging = null;
  bumpLayout();
  W.toast(tr('lay.undone'), 'info');
  W.sfx('pop');
  W.saveNow?.();
  return true;
}

export function roadOffset(x) {
  const st = W?.S?.layout?.roadStyle || 'winding';
  if (st === 'straight') return 0;
  if (st === 'scenic') return 0.85 * Math.sin(x * 0.065) + 0.25 * Math.cos(x * 0.14);
  return 0.55 * Math.sin(x * 0.085);
}

export function setRoadStyle(style) {
  if (!ROAD_STYLES.includes(style) || !W) return false;
  const lay = ensureLayout();
  if (lay.roadStyle === style) return false;
  pushUndo();
  lay.roadStyle = style;
  bumpLayout();
  W.sfx('build');
  W.saveNow?.();
  return true;
}

export function layoutPos(key, defX, defZ) {
  const p = W?.S?.layout?.pos?.[key];
  if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) return { x: p.x, z: p.z };
  return { x: defX, z: defZ };
}

function entityFootprint(key) {
  if (key.startsWith('house:')) return { rx: 1.4, rz: 0.44, colR: 2.35, offX: 0, offZ: 0, zone: 'village', minX: 8.5, maxX: 43.5, minZ: -5.4, maxZ: 5.2 };
  if (key.startsWith('tower:')) return { rx: 1.15, rz: 0.38, colR: 2.05, offX: 0, offZ: 0, zone: 'defense', minX: 49.0, maxX: 76.5, minZ: -4.8, maxZ: 4.8 };
  if (key === 'site:granary') return { rx: 2.25, rz: 0.52, colR: 2.4, offX: 1.15, offZ: 0, zone: 'village', minX: 9.0, maxX: 40.5, minZ: -5.2, maxZ: 5.3 };
  if (key === 'site:mine') return { rx: 1.45, rz: 0.45, colR: 2.3, offX: 0, offZ: 0, zone: 'village', minX: 11.5, maxX: 44.3, minZ: -5.0, maxZ: 5.8 };
  if (key === 'site:well') return { rx: 0.85, rz: 0.30, colR: 1.5, offX: 0, offZ: 0, zone: 'village', minX: 8.0, maxX: 44.0, minZ: -5.4, maxZ: 5.4 };
  if (key.startsWith('site:')) return { rx: 1.35, rz: 0.42, colR: 2.2, offX: 0, offZ: 0, zone: 'village', minX: 8.5, maxX: 43.8, minZ: -5.4, maxZ: 5.5 };
  if (key.startsWith('proj:')) {
    const pk = key.slice(5);
    if (OUTER_PROJS.has(pk)) return { rx: 1.35, rz: 0.42, colR: 2.2, offX: 0, offZ: 0, zone: 'defense', minX: 49.0, maxX: 76.5, minZ: -5.0, maxZ: 6.4 };
    return { rx: 1.35, rz: 0.42, colR: 2.2, offX: 0, offZ: 0, zone: 'village', minX: pk === 'gardens' ? 4.4 : 7.5, maxX: 44.0, minZ: -5.6, maxZ: 6.2 };
  }
  if (key.startsWith('keep:')) return { rx: 0.85, rz: 0.30, colR: 1.3, offX: 0, offZ: 0, zone: 'realm', minX: 6.5, maxX: 86.0, minZ: -5.8, maxZ: 5.8, isKeep: true };
  return { rx: 0.80, rz: 0.28, colR: 1.15, offX: 0, offZ: 0, zone: 'realm', minX: 6.5, maxX: 86.0, minZ: -5.8, maxZ: 5.8, isProp: true, isArch: key.includes('Arch') };
}

function obstacleList(excludeKey) {
  const list = [];
  if (!W) return list;
  const fpSelf = entityFootprint(excludeKey);
  const smallSelf = fpSelf.isProp || fpSelf.isKeep || excludeKey === 'site:well';
  W.S.houses.forEach((h, i) => {
    const k = `house:${i}`;
    if (k === excludeKey) return;
    const p = W.houseSpot ? W.houseSpot(h) : layoutPos(k, h.x, h.z);
    const rr = smallSelf ? 1.55 : (h.lvl > 0 ? 2.3 : 1.9);
    list.push({ key: k, x: p.x, z: p.z, r: rr, rx: 1.35, rz: 0.42, label: tr(h.lvl ? 'lbl.cottage' : 'lbl.plot') });
  });
  W.S.towers.forEach((tw, i) => {
    const k = `tower:${i}`;
    if (k === excludeKey) return;
    const p = W.towerSpot ? W.towerSpot(tw) : layoutPos(k, tw.x, tw.z);
    const rr = smallSelf ? 1.35 : (tw.type ? 2.0 : 1.75);
    list.push({ key: k, x: p.x, z: p.z, r: rr, rx: 1.1, rz: 0.36, label: tr(tw.type ? 'lbl.' + tw.type : 'lbl.towerPlot') });
  });
  for (const sk of Object.keys(SITE_DEFAULTS)) {
    if (sk === 'barn' && !(W.S.farm?.barn > 0)) continue;
    const k = `site:${sk}`;
    if (k === excludeKey) continue;
    const s = W.siteAt(sk);
    if (!s) continue;
    const rad = smallSelf ? (sk === 'well' ? 1.05 : 1.7) : (sk === 'well' ? 1.5 : 2.25);
    list.push({ key: k, x: s.x, z: s.z, r: rad, rx: sk === 'well' ? 0.85 : 1.3, rz: sk === 'well' ? 0.3 : 0.4, label: tr(sk === 'mill' ? 'lbl.mill' : 'lbl.' + sk) });
    if (sk === 'granary') {
      list.push({ key: `${k}:silos`, x: s.x + 2.75, z: s.z + 0.3, r: smallSelf ? 1.25 : 1.75, rx: 1.1, rz: 0.35, label: tr('lbl.granary') });
    }
    if (sk === 'barn' && W.S.farm?.upgrades?.trough) {
      const tx = clamp(s.x + (s.x > 39.5 ? -3.4 : 4.2), 9.0, 43.0);
      const tz = clamp(s.z, -5.2, 5.2);
      list.push({ key: `${k}:trough`, x: tx, z: tz, r: smallSelf ? 0.9 : 1.25, rx: 0.7, rz: 0.28, label: tr('lbl.barn') });
    }
    if (sk === 'mine' && excludeKey !== 'site:mine' && W.mineYard) {   // the whole yard is the mine's: pile and loop of rail (not while the mine itself is moved)
      const y = W.mineYard();
      list.push({ key: `${k}:stones`, x: y.pile.x, z: y.pile.z, r: smallSelf ? 1.05 : 1.45, rx: 0.9, rz: 0.3, label: tr('lbl.stones') });
      for (let i = 0; i < y.pts.length; i += 4) list.push({ key: `${k}:rail${i}`, x: y.pts[i][0], z: y.pts[i][1], r: smallSelf ? 0.75 : 1.2, rx: 0.5, rz: 0.2, label: tr('lbl.mine') });
    }
  }
  for (const pk of PROJ_KEYS) {
    const k = `proj:${pk}`;
    const building = W.S.build?.k === pk;
    if (k === excludeKey || (!W.S.proj?.[pk] && !building)) continue;
    const pj = W.projDef?.(pk);
    if (!pj) continue;
    const p = W.projSpot ? W.projSpot(pj) : layoutPos(k, pj.x, pj.z);
    list.push({ key: k, x: p.x, z: p.z, r: smallSelf ? 1.5 : 2.15, rx: 1.25, rz: 0.38, label: tr('proj.' + pk) });
  }
  if (keepProvider) {
    for (const id of keepProvider.ids) {
      const k = `keep:${id}`;
      if (k === excludeKey || !keepProvider.shown(id)) continue;
      const sp = keepProvider.spot(id);
      if (sp) list.push({ key: k, x: sp.x, z: sp.z, r: smallSelf ? 0.95 : 1.35, rx: 0.8, rz: 0.28, label: tr('k.' + id) });
    }
  }
  const props = ensureLayout().props || [];
  for (const pr of props) {
    const k = `prop:${pr.id}`;
    if (k === excludeKey) continue;
    list.push({ key: k, x: pr.x, z: pr.z, r: smallSelf ? 0.9 : 1.25, rx: 0.8, rz: 0.28, label: tr('prop.' + pr.kind) });
  }
  const cz = W.coreZ ? W.coreZ() : 0.6;
  const gateX = W.GATE_X ?? 46.5;
  list.push({ key: 'fixed:core', x: W.CORE_X ?? 4.0, z: cz, r: smallSelf ? 2.6 : 3.35, rx: 2.4, rz: 0.85, label: tr('lbl.castle') });
  list.push({ key: 'fixed:gate', x: gateX, z: roadOffset(gateX), r: smallSelf ? 1.9 : 2.65, rx: 1.5, rz: 0.7, label: tr('lbl.gate') });
  return list;
}

// How many parts of a mine yard (world.js yardForm) would sit in water, the pond, the road, the gate or another
// structure. 0 means the yard is clear. The world uses it to lay the yard out; Arrange uses it to judge a mine drop.
export function yardClash(y) {
  if (!W) return 0;
  const loc = W.S?.loc || 'vale', gateX = W.GATE_X ?? 46.5;
  const obs = obstacleList('site:mine');
  const samples = [...y.pts, y.tipple, [y.pile.x, y.pile.z], [y.pile.x + 0.45, y.pile.z], [y.pile.x - 0.45, y.pile.z]];
  let n = 0;
  for (const [px, pz] of samples) {
    if (loc !== 'vale' && pz > topShoreZ(px) - 0.45) n++;
    else if (((px - 5.2) / 3.3) ** 2 + ((pz + 4.6) / 1.5) ** 2 < 1) n++;
    else if (Math.abs(pz - roadOffset(px)) < 0.95 || px > gateX - 1.2 || pz < -6.3) n++;
    else if ([W.SITES?.field1, W.SITES?.field2].some((f) => f && px >= f.x0 - 0.3 && px <= f.x1 + 0.3 && pz >= f.z1 - 0.3 && pz <= f.z0 + 0.3)) n++;
    else if (obs.some((o) => Math.hypot(px - o.x, (pz - o.z) * 1.15) < Math.min(o.r, 1.45))) n++;
  }
  return n;
}

// How much of a mine yard is hidden in the side view by a structure standing in front of it (nearer the viewer and
// across the same stretch of the town). Used to rank clear layouts, never to refuse one.
export function yardHidden(y) {
  if (!W) return 0;
  const obs = obstacleList('site:mine').filter((o) => o.r >= 1.4);
  const samples = [...y.pts.filter((_, i) => i % 3 === 0), [y.pile.x, y.pile.z]];
  let n = 0;
  for (const [px, pz] of samples) if (obs.some((o) => o.z < pz - 0.3 && o.z > pz - 4.5 && Math.abs(px - o.x) < (o.rx || 1.2) + 0.2)) n++;
  return n;
}

function snapCoords(key, rawX, rawZ) {
  let x = clamp(Math.round(rawX * 4) / 4, 4.2, 90.0);
  let z = clamp(Math.round(rawZ * 4) / 4, -6.2, 6.4);
  let snapGuideZ = null;
  if (!key.startsWith('prop:') && !key.startsWith('keep:')) {
    const peers = [];
    if (key.startsWith('house:')) W.S?.houses?.forEach((h, i) => { if (`house:${i}` !== key) peers.push(W.houseSpot ? W.houseSpot(h) : layoutPos(`house:${i}`, h.x, h.z)); });
    else if (key.startsWith('tower:')) W.S?.towers?.forEach((t, i) => { if (`tower:${i}` !== key) peers.push(W.towerSpot ? W.towerSpot(t) : layoutPos(`tower:${i}`, t.x, t.z)); });
    else if (key.startsWith('site:')) Object.keys(SITE_DEFAULTS).forEach((sk) => { if (`site:${sk}` !== key && (sk !== 'barn' || W.S?.farm?.barn > 0)) { const s = W.siteAt?.(sk); if (s) peers.push(s); } });
    let bestDz = 0.28;
    for (const p of peers) {
      if (Math.abs(p.x - x) > 18) continue;
      const dz = Math.abs(p.z - z);
      if (dz < bestDz) { bestDz = dz; z = +p.z.toFixed(2); snapGuideZ = z; }
    }
  }
  return { x: +x.toFixed(2), z: +z.toFixed(2), snapGuideZ };
}

export function evaluatePlacement(key, rawX, rawZ, { snap = true } = {}) {
  const fp = entityFootprint(key);
  const sn = snap ? snapCoords(key, rawX, rawZ) : { x: +clamp(rawX, 4.2, 90.0).toFixed(2), z: +clamp(rawZ, -6.2, 6.4).toFixed(2), snapGuideZ: null };
  const x = sn.x, z = sn.z;
  const reasons = [];
  const gateX = W?.GATE_X ?? 46.5;

  // 1. Zone constraints
  if (fp.zone === 'village' && x > gateX - 2.2) reasons.push('zone_village');
  else if (fp.zone === 'defense' && x < gateX + 2.0) reasons.push('zone_defense');
  else if (x < fp.minX || x > fp.maxX || z < fp.minZ || z > fp.maxZ) reasons.push('zone_bounds');

  // 2. Coastal shore / water
  const loc = W?.S?.loc || 'vale';
  const EDGE = 0.011;
  if (loc !== 'vale' && z > topShoreZ(x) - 0.55 + EDGE) reasons.push('water');

  // 3. Duck pond (5.2, -4.6)
  const pdx = (x - 5.2) / (3.15 + fp.rx * 0.35), pdz = (z + 4.6) / (1.35 + fp.rz * 0.4);
  if (pdx * pdx + pdz * pdz < 1) reasons.push('pond');

  // 4. Main road clearance (arches span the road)
  const rz = roadOffset(x);
  const roadPad = (fp.isProp || fp.isKeep || key === 'site:well') ? 1.15 : 1.55;
  if (!fp.isArch && Math.abs(z - rz) < roadPad) reasons.push('road');

  // 5. Crop fields clearance
  if (!fp.isArch && W?.SITES) {
    for (const f of [W.SITES.field1, W.SITES.field2]) {
      if (!f) continue;
      if (x >= f.x0 - 0.2 && x <= f.x1 + 0.2 && z >= f.z1 - 0.2 && z <= f.z0 + 0.2) {
        reasons.push('field');
        break;
      }
    }
  }

  // 6. Obstacle overlaps
  const obs = obstacleList(key);
  const overlaps = [];
  for (const o of obs) {
    const d = Math.hypot(x - o.x, (z - o.z) * 1.15);
    if (d < o.r) overlaps.push(o);
  }
  if (overlaps.length) reasons.push('overlap');

  // 7. Compound footprints: granary silos, barn trough & the mine's whole yard
  let yard = null;
  if (key === 'site:granary') {
    let siloBad = false;
    for (let i = 0; i < 4 && !siloBad; i++) {
      const sx = x + 1.95 + i * 0.62;
      const sz = z + 0.3;
      if (sx > gateX - 2.0
        || (loc !== 'vale' && sz > topShoreZ(sx) - 0.55)
        || (((sx - 5.2) / 3.2) ** 2 + ((sz + 4.6) / 1.45) ** 2 < 1)
        || Math.abs(sz - roadOffset(sx)) < 1.3
        || obs.some((o) => Math.hypot(sx - o.x, (sz - o.z) * 1.15) < Math.min(o.r, 1.45))) {
        siloBad = true;
      }
    }
    if (siloBad) reasons.push('granary_silos');
  } else if (key === 'site:barn' && W?.S?.farm?.upgrades?.trough) {
    const tx = clamp(x + (x > 39.5 ? -3.4 : 4.2), 9.0, 43.0);
    const tz = clamp(z, -5.2, 5.2);
    const troughBad = (loc !== 'vale' && tz > topShoreZ(tx) - 0.55)
      || (((tx - 5.2) / 3.2) ** 2 + ((tz + 4.6) / 1.45) ** 2 < 1)
      || Math.abs(tz - roadOffset(tx)) < 1.25
      || obs.some((o) => Math.hypot(tx - o.x, (tz - o.z) * 1.15) < Math.min(o.r, 1.25));
    if (troughBad) reasons.push('barn_trough');
  } else if (key === 'site:mine' && W.yardFor) {
    // the very same yard (loop of rail, tipple and stockpile) the world will lay out, draw and run carts on (world.js)
    yard = W.yardFor(x, z);
    if (!yard.clear) reasons.push('mine_rail');
  }

  return { x, z, valid: reasons.length === 0, reason: reasons[0] || null, overlaps, snapGuideZ: sn.snapGuideZ, zone: fp.zone, fp, yard };
}

export function clampPlacement(key, rawX, rawZ) {
  const ev = evaluatePlacement(key, rawX, rawZ, { snap: true });
  if (ev.valid) return { x: ev.x, z: ev.z, adjusted: false };
  // Search outward spiral for nearest valid fallback spot (used only by legacy callers)
  for (let rad = 0.5; rad <= 8.0; rad += 0.5) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const cand = evaluatePlacement(key, rawX + Math.cos(a) * rad, rawZ + Math.sin(a) * rad * 0.65, { snap: false });
      if (cand.valid) return { x: cand.x, z: cand.z, adjusted: true };
    }
  }
  return { x: ev.x, z: ev.z, adjusted: true };
}

// ------------------------------------------------------------------ Arrange mode controls
export const isArranging = () => arranging;
export const arrangeTool = () => tool;
export function setArranging(on) {
  if (!on && dragging) cancelDrag();
  arranging = !!on;
  if (!arranging) { dragging = null; tool = 'move'; }
}
export function setArrangeTool(t) { if (dragging) cancelDrag(); tool = t || 'move'; dragging = null; }

export function movableKeyForHit(h) {
  if (!h || !W) return null;
  if (h.kind === 'house') {
    const idx = W.S.houses.indexOf(h.ref);
    return idx >= 0 ? `house:${idx}` : null;
  }
  if (h.kind === 'tower') {
    const idx = W.S.towers.indexOf(h.ref);
    return idx >= 0 ? `tower:${idx}` : null;
  }
  if (h.kind === 'project') {
    if (h.ref === 'keep' || h.ref === 'wards') return null;
    return `proj:${h.ref}`;
  }
  if (h.kind === 'barn') return 'site:barn';
  if (h.kind === 'quarry' && (h.ref === 'mine' || h.ref === 'stones')) return 'site:mine';   // the mine and its yard move as one
  if (h.kind === 'farm' && h.ref === 'mill') return 'site:mill';
  if (h.kind === 'farm' && h.ref === 'granary') return 'site:granary';
  if (h.kind === 'info' && (h.ref === 'forge' || h.ref === 'well')) return `site:${h.ref}`;
  if (h.kind === 'keep' && keepProvider?.ids?.includes(h.ref)) return `keep:${h.ref}`;
  if (h.kind === 'layoutProp') return `prop:${h.ref.id}`;
  return null;
}

function restoreDraggedOrigin(d) {
  if (!d || !W) return;
  if (d.propRef) {
    d.propRef.x = d.startX;
    d.propRef.z = d.startZ;
  } else {
    const lay = ensureLayout();
    if (d.prevPos) lay.pos[d.key] = { ...d.prevPos };
    else delete lay.pos[d.key];
  }
}

export function cancelDrag() {
  if (!dragging) return false;
  restoreDraggedOrigin(dragging);
  undoStack.pop();
  dragging = null;
  bumpLayout();
  W?.toast?.(tr('lay.cancelled'), 'info');
  W?.sfx?.('pop');
  return true;
}

export function beginDrag(h, sx, sy) {
  if (!arranging || !W) return false;
  if (tool === 'erase' && h?.kind === 'layoutProp') {
    removeProp(h.ref.id);
    return true;
  }
  if (tool.startsWith('place:')) {
    const propKind = tool.slice(6);
    const [wx, wz] = screenToWorld(sx, sy);
    placeProp(propKind, wx, wz);
    return true;
  }
  const key = movableKeyForHit(h);
  if (!key) return false;
  const [wx, wz] = screenToWorld(sx, sy);
  let cx = wx, cz = wz;
  if (key.startsWith('prop:')) {
    cx = h.ref.x; cz = h.ref.z;
  } else if (key.startsWith('house:')) {
    const hObj = W.S.houses[+key.split(':')[1]];
    const p = W.houseSpot ? W.houseSpot(hObj) : layoutPos(key, hObj.x, hObj.z); cx = p.x; cz = p.z;
  } else if (key.startsWith('tower:')) {
    const tw = W.S.towers[+key.split(':')[1]];
    const p = W.towerSpot ? W.towerSpot(tw) : layoutPos(key, tw.x, tw.z); cx = p.x; cz = p.z;
  } else if (key.startsWith('proj:')) {
    const pj = W.projDef(key.split(':')[1]);
    const p = W.projSpot ? W.projSpot(pj) : layoutPos(key, pj.x, pj.z); cx = p.x; cz = p.z;
  } else if (key.startsWith('site:')) {
    const site = W.siteAt(key.split(':')[1]);
    if (site) { cx = site.x; cz = site.z; }
  } else if (key.startsWith('keep:')) {
    const sp = keepProvider?.spot(key.slice(5));
    if (sp) { cx = sp.x; cz = sp.z; }
  }
  const prevRaw = ensureLayout().pos[key];
  const prevPos = prevRaw ? { ...prevRaw } : null;
  pushUndo();
  dragging = {
    key, propRef: key.startsWith('prop:') ? h.ref : null,
    ox: cx - wx, oz: cz - wz, startX: cx, startZ: cz, prevPos,
    curX: cx, curZ: cz, label: h.label || key,
    eval: evaluatePlacement(key, cx, cz, { snap: false }), moved: false,
  };
  return true;
}

export function moveDrag(sx, sy) {
  if (!dragging || !W) return false;
  const [wx, wz] = screenToWorld(sx, sy);
  const ev = evaluatePlacement(dragging.key, wx + dragging.ox, wz + dragging.oz, { snap: true });
  dragging.curX = ev.x;
  dragging.curZ = ev.z;
  dragging.eval = ev;
  if (Math.hypot(ev.x - dragging.startX, ev.z - dragging.startZ) > 0.08) dragging.moved = true;
  if (dragging.propRef) {
    dragging.propRef.x = ev.x;
    dragging.propRef.z = ev.z;
  } else {
    ensureLayout().pos[dragging.key] = { x: ev.x, z: ev.z };
  }
  bumpLayout();
  return true;
}

export function endDrag() {
  if (!dragging) return false;
  const d = dragging;
  dragging = null;
  if (!d.moved) {
    restoreDraggedOrigin(d);
    undoStack.pop();
    bumpLayout();
    return true;
  }
  if (!d.eval?.valid) {
    const fp = d.eval?.fp || entityFootprint(d.key);
    rejectFlash = { x: d.curX, z: d.curZ, rx: fp.rx, rz: fp.rz, offX: fp.offX || 0, t: 0, dur: 0.9, reason: d.eval?.reason || 'overlap' };
    restoreDraggedOrigin(d);
    undoStack.pop();
    bumpLayout();
    W?.toast?.(tr('lay.cantPlace', { reason: tr('lay.err.' + (d.eval?.reason || 'overlap')) }), 'danger');
    W?.sfx?.('pop');
    return false;
  }
  const fp = d.eval.fp || entityFootprint(d.key);
  placeConfirm = { x: d.curX, z: d.curZ, rx: fp.rx, rz: fp.rz, offX: fp.offX || 0, t: 0, dur: 0.95, label: d.label };
  if (d.key === 'site:barn') W?.recenterPasture?.();
  W?.burst?.(d.curX, d.curZ, 0.5, 8, 'spark', PAL.gold);
  W?.note?.('layout', 'rearrange');
  W?.sfx?.('build');
  W?.saveNow?.();
  return true;
}

export function placeProp(kind, wx, wz) {
  const def = PLACEABLE_PROPS.find((p) => p.id === kind);
  if (!def || !W) return false;
  const lay = ensureLayout();
  if (lay.props.length >= MAX_PROPS) {
    W.toast(tr('lay.limit', { n: MAX_PROPS }), 'info');
    return false;
  }
  if (!W.canAfford(def.cost)) return false;
  const ev = evaluatePlacement(`prop:${kind}`, wx, wz, { snap: true });
  if (!ev.valid) {
    const fp = ev.fp;
    rejectFlash = { x: ev.x, z: ev.z, rx: fp.rx, rz: fp.rz, offX: 0, t: 0, dur: 0.9, reason: ev.reason };
    W.toast(tr('lay.cantPlace', { reason: tr('lay.err.' + ev.reason) }), 'danger');
    W.sfx('pop');
    return false;
  }
  pushUndo();
  W.pay(def.cost);
  lay.props.push({ id: nextPropId++, kind, x: ev.x, z: ev.z, seed: Math.floor(Math.random() * 1000) });
  placeConfirm = { x: ev.x, z: ev.z, rx: ev.fp.rx, rz: ev.fp.rz, offX: 0, t: 0, dur: 0.95, label: tr('prop.' + kind) };
  bumpLayout();
  W.burst(ev.x, ev.z, 0.5, 8, 'spark', PAL.gold);
  W.toast(tr('lay.placed', { name: tr('prop.' + kind) }), 'build');
  W.sfx('build');
  W.saveNow?.();
  return true;
}

export function removeProp(id) {
  const lay = ensureLayout();
  const idx = lay.props.findIndex((p) => p.id === id);
  if (idx < 0) return false;
  pushUndo();
  const [removed] = lay.props.splice(idx, 1);
  const def = PLACEABLE_PROPS.find((p) => p.id === removed.kind);
  if (def && W.earn) {
    for (const [k, v] of Object.entries(def.cost)) W.earn(k, Math.round(v * 0.5));
  }
  bumpLayout();
  W.toast(tr('lay.removed', { name: tr('prop.' + removed.kind) }), 'info');
  W.sfx('pop');
  W.saveNow?.();
  return true;
}

export function resetLayout() {
  const lay = ensureLayout();
  pushUndo();
  lay.roadStyle = 'winding';
  lay.pos = {};
  bumpLayout();
  W.toast(tr('lay.resetDone'), 'info');
  W.sfx('build');
  W.saveNow?.();
  return true;
}

// ------------------------------------------------------------------ rendering placed props & arrange guides
const ell = (g, x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, Math.max(0.4, rx), Math.max(0.4, ry), 0, 0, TAU); g.fill(); };

function drawPropVisual(ctx, kind, px, py, s, seed, t, night, light, loc = 'vale') {
  const outline = '#4e3e4d';
  const stoneTint = loc === 'dune' ? mixHex(PAL.stone2, '#e3c79e', 0.45) : loc === 'tundra' ? mixHex(PAL.stone2, '#dce6ef', 0.35) : PAL.stone2;
  // Soft ground contact shadow
  ctx.fillStyle = 'rgba(46,35,54,0.18)';
  ell(ctx, px, py + 1, s * 0.65, s * 0.16);

  if (kind === 'oakTree' || kind === 'blossomTree') {
    const tt = kind === 'blossomTree' ? 'blossom' : 'oak';
    const tk = A.trunkSprite(tt, 0.85, seed), cn = A.canopySprite(tt, 0.85, seed);
    A.blit(ctx, tk, px, py);
    A.blit(ctx, cn, px, py - tk.meta.h * s + 2);
  } else if (kind === 'flowerBed') {
    A.blit(ctx, A.flowerSprite(seed), px, py);
    A.blit(ctx, A.flowerSprite(seed + 7), px + s * 0.4, py + 2);
  } else if (kind === 'picketFence') {
    ctx.strokeStyle = outline; ctx.lineWidth = Math.max(1.5, s * 0.1);
    ctx.beginPath(); ctx.moveTo(px - s * 0.9, py - s * 0.35); ctx.lineTo(px + s * 0.9, py - s * 0.35); ctx.stroke();
    ctx.strokeStyle = PAL.cream; ctx.lineWidth = Math.max(1.0, s * 0.065);
    ctx.beginPath(); ctx.moveTo(px - s * 0.9, py - s * 0.35); ctx.lineTo(px + s * 0.9, py - s * 0.35); ctx.stroke();
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = PAL.cream; ctx.fillRect(px + i * s * 0.36 - 1.2, py - s * 0.58, Math.max(1.8, s * 0.11), s * 0.58);
      ctx.strokeStyle = outline; ctx.lineWidth = 0.7; ctx.strokeRect(px + i * s * 0.36 - 1.2, py - s * 0.58, Math.max(1.8, s * 0.11), s * 0.58);
    }
  } else if (kind === 'gardenBench') {
    ctx.fillStyle = PAL.wood2; ctx.fillRect(px - 0.55 * s, py - 0.65 * s, 1.1 * s, 0.42 * s);
    ctx.fillStyle = PAL.wood; ctx.fillRect(px - 0.68 * s, py - 0.38 * s, 1.36 * s, 0.16 * s);
    ctx.fillRect(px - 0.55 * s, py - 0.22 * s, 0.12 * s, 0.22 * s); ctx.fillRect(px + 0.43 * s, py - 0.22 * s, 0.12 * s, 0.22 * s);
    ctx.strokeStyle = outline; ctx.lineWidth = 0.8; ctx.strokeRect(px - 0.68 * s, py - 0.38 * s, 1.36 * s, 0.16 * s);
  } else if (kind === 'hayBale') {
    ctx.fillStyle = PAL.mustard; ell(ctx, px, py - 0.35 * s, 0.48 * s, 0.36 * s);
    ctx.fillStyle = PAL.wheat; ell(ctx, px + 0.16 * s, py - 0.35 * s, 0.24 * s, 0.34 * s);
    ctx.strokeStyle = alpha(PAL.woodDark, 0.45); ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.ellipse(px, py - 0.35 * s, Math.max(0.4, 0.48 * s), Math.max(0.4, 0.36 * s), 0, 0, TAU); ctx.stroke();
  } else if (kind === 'stoneLantern') {
    ctx.fillStyle = stoneTint; ctx.fillRect(px - 0.14 * s, py - 0.8 * s, 0.28 * s, 0.8 * s);
    ctx.fillStyle = PAL.emberHot; ctx.fillRect(px - 0.15 * s, py - 1.12 * s, 0.3 * s, 0.32 * s);
    ctx.fillStyle = loc === 'tundra' ? '#f6f8fc' : PAL.stone;
    ctx.beginPath(); ctx.moveTo(px - 0.38 * s, py - 1.12 * s); ctx.lineTo(px, py - 1.42 * s); ctx.lineTo(px + 0.38 * s, py - 1.12 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = outline; ctx.lineWidth = 0.8; ctx.stroke();
    light?.(px, py - 0.95 * s, s * 2.1, PAL.emberHot, 0.35 + night * 0.6);
  } else if (kind === 'lanternPost') {
    A.blit(ctx, A.propSprite('lamp'), px, py);
    light?.(px + s * 0.35, py - s * 1.7, s * 2.4, PAL.emberHot, 0.3 + night * 0.65);
  } else if (kind === 'topiary') {
    ctx.fillStyle = PAL.coral; ctx.fillRect(px - 0.28 * s, py - 0.32 * s, 0.56 * s, 0.32 * s);
    ctx.fillStyle = PAL.forest; ell(ctx, px, py - 0.8 * s, 0.38 * s, 0.3 * s); ell(ctx, px + 0.24 * s, py - 1.15 * s, 0.18 * s, 0.16 * s);
    ctx.fillStyle = alpha(PAL.moss, 0.75); ell(ctx, px - 0.08 * s, py - 0.88 * s, 0.2 * s, 0.14 * s);
  } else if (kind === 'vineArch') {
    ctx.strokeStyle = PAL.wood2; ctx.lineWidth = Math.max(1.8, s * 0.15);
    ctx.beginPath(); ctx.moveTo(px - 0.9 * s, py); ctx.lineTo(px - 0.9 * s, py - 1.4 * s); ctx.arc(px, py - 1.4 * s, 0.9 * s, Math.PI, 0); ctx.lineTo(px + 0.9 * s, py); ctx.stroke();
    for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI; ctx.fillStyle = i % 2 ? PAL.rose : PAL.moss; ell(ctx, px + Math.cos(a) * 0.9 * s, py - 1.4 * s + Math.sin(a) * 0.9 * s, 0.16 * s, 0.16 * s); }
  } else if (kind === 'foxShrine') {
    ctx.fillStyle = PAL.coral;
    ctx.fillRect(px - 0.5 * s, py - 1.4 * s, 0.16 * s, 1.4 * s); ctx.fillRect(px + 0.34 * s, py - 1.4 * s, 0.16 * s, 1.4 * s);
    ctx.fillRect(px - 0.74 * s, py - 1.54 * s, 1.48 * s, 0.22 * s); ctx.fillRect(px - 0.58 * s, py - 1.15 * s, 1.16 * s, 0.12 * s);
    if (loc === 'tundra') { ctx.fillStyle = '#f8f8fc'; ctx.fillRect(px - 0.74 * s, py - 1.58 * s, 1.48 * s, 0.08 * s); }
  } else if (kind === 'coralArch') {
    ctx.strokeStyle = loc === 'coast' ? '#58a8a8' : PAL.teal; ctx.lineWidth = Math.max(2.2, s * 0.22);
    ctx.beginPath(); ctx.arc(px, py - 0.3 * s, 0.95 * s, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = PAL.core; ell(ctx, px, py - 1.25 * s, 0.18 * s, 0.18 * s);
    light?.(px, py - 1.25 * s, s * 1.8, PAL.core, 0.3 + night * 0.5);
  }
}

export function collectLayoutProps({ add, light, hit }, t, night) {
  const lay = ensureLayout();
  const top = cam.view === 'top';
  const loc = W?.S?.loc || 'vale';
  for (const pr of lay.props) {
    const z = top || loc !== 'vale' ? Math.min(pr.z, topShoreZ(pr.x) - 1.2) : pr.z;
    if (!onScreenX(pr.x, 4)) continue;
    add(pr.x, z, (ctx) => {
      const p = Pc(pr.x, z, 0), s = cam.ks;
      drawPropVisual(ctx, pr.kind, p[0], p[1], s, pr.seed, t, night, light, loc);
      if (arranging) {
        ctx.strokeStyle = alpha(tool === 'erase' ? PAL.coral : PAL.gold, 0.85);
        ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.ellipse(p[0], p[1], s * 0.8, s * 0.28, 0, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
      }
      hit(p[0] - s * 0.8, p[1] - s * 1.5, p[0] + s * 0.8, p[1] + 2, 'layoutProp', pr, tr('prop.' + pr.kind));
    }, 0, { key: pr, cover: ['oak', 'pine', 'blossom', 'ruin'].includes(pr.kind) ? 'local' : 'whole',
      bounds: () => worldBox(pr.x, z, 3.2, 5.7, 1.3) });
  }
}

function drawBandQuad(ctx, x0, x1, z0, z1, fill, stroke) {
  const pts = [Pc(x0, z0, 0), Pc(x1, z0, 0), Pc(x1, z1, 0), Pc(x0, z1, 0)];
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.stroke(); }
}

function drawStatusPill(ctx, sx, sy, text, ok) {
  ctx.save();
  ctx.font = '600 11px "Segoe UI", "Leelawadee UI", sans-serif';
  const tw = ctx.measureText(text).width;
  const pw = Math.min(cam.W - 16, tw + 18), ph = 22;
  const px = clamp(sx - pw / 2, 8, cam.W - pw - 8);
  const py = clamp(sy, 44, cam.H - ph - 8);
  ctx.fillStyle = alpha(ok ? PAL.cream : '#fff3f0', 0.95);
  ctx.strokeStyle = alpha(ok ? (PAL.sage || PAL.gold) : PAL.coral, 0.85);
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ok ? PAL.ink : '#7d2f2b';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, px + pw / 2, py + ph / 2 + 0.5, pw - 10);
  ctx.restore();
}

export function drawArrangeOverlay(ctx, t, hover) {
  const now = performance.now();
  const dt = lastOverlayAt ? Math.min(0.1, (now - lastOverlayAt) / 1000) : 0.033;
  lastOverlayAt = now;
  if (placeConfirm) { placeConfirm.t += dt; if (placeConfirm.t >= placeConfirm.dur) placeConfirm = null; }
  if (rejectFlash) { rejectFlash.t += dt; if (rejectFlash.t >= rejectFlash.dur) rejectFlash = null; }
  if (!arranging || !W) return;

  ctx.save();
  ctx.strokeStyle = alpha(PAL.gold, 0.6);
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, cam.W - 4, cam.H - 4);
  const pulse = 0.5 + 0.5 * Math.sin(t * 4);
  const hoverKey = hover?.item ? movableKeyForHit(hover.item) : null;

  // Allowed-zone subtle wash + gate border cue while dragging or placing
  const hovSc = hover && hover.x >= 0 ? screenToScene(hover.x, hover.y) : [-1, -1];
  const activeEv = dragging ? dragging.eval : (tool.startsWith('place:') && hover && hover.x >= 0 ? evaluatePlacement('prop:' + tool.slice(6), ...screenToWorld(hovSc[0], hovSc[1]), { snap: true }) : null);
  if (activeEv) {
    const gateX = W.GATE_X ?? 46.5;
    if (activeEv.zone === 'village') {
      drawBandQuad(ctx, 8.0, gateX - 2.0, -5.6, 5.8, alpha(PAL.sage, 0.07), alpha(PAL.sage, 0.28));
    } else if (activeEv.zone === 'defense') {
      drawBandQuad(ctx, gateX + 2.0, 77.0, -5.0, 6.2, alpha(PAL.sage, 0.07), alpha(PAL.sage, 0.28));
    }
    // Local snap grid dots around the cursor
    const gx0 = Math.round(activeEv.x) - 3, gz0 = Math.round(activeEv.z) - 2;
    ctx.fillStyle = alpha(PAL.cream, 0.42);
    for (let gx = gx0; gx <= gx0 + 6; gx++) {
      for (let gz = gz0; gz <= gz0 + 4; gz++) {
        const gp = Pc(gx, gz, 0);
        ctx.fillRect(gp[0] - 1, gp[1] - 1, 2, 2);
      }
    }
    if (activeEv.snapGuideZ != null) {
      const a = Pc(activeEv.x - 10, activeEv.snapGuideZ, 0), b = Pc(activeEv.x + 10, activeEv.snapGuideZ, 0);
      ctx.strokeStyle = alpha(PAL.gold, 0.65); ctx.lineWidth = 1.1; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
  }

  const ring = (x, z, rx, rz, key, offX = 0, offZ = 0) => {
    const p = Pc(x + offX, z + offZ, 0);
    const active = dragging?.key === key;
    const hov = hoverKey === key;
    const erx = Math.max(8, cam.ks * rx), ery = Math.max(4, cam.ks * rz);
    ctx.setLineDash(active ? [] : [5, 3]);
    // a faint warm disc says "this can be picked up"; the ink under-stroke keeps the rim crisp on snow, sand, coast or meadow
    ctx.fillStyle = alpha(active || hov ? PAL.cream : PAL.gold, active || hov ? 0.2 : 0.1 + 0.04 * pulse);
    ctx.beginPath(); ctx.ellipse(p[0], p[1], erx, ery, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = alpha(PAL.ink, active || hov ? 0.42 : 0.32);
    ctx.lineWidth = active || hov ? 3.6 : 3;
    ctx.beginPath(); ctx.ellipse(p[0], p[1], erx, ery, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = active ? PAL.gold : hov ? PAL.cream : alpha(PAL.gold, 0.85 + 0.15 * pulse);
    ctx.lineWidth = active || hov ? 2.3 : 1.8;
    ctx.beginPath(); ctx.ellipse(p[0], p[1], erx, ery, 0, 0, TAU); ctx.stroke();
  };

  W.S.houses.forEach((h, i) => {
    const hs = W.houseSpot ? W.houseSpot(h) : layoutPos(`house:${i}`, h.x, h.z);
    ring(hs.x, hs.z, 1.35, 0.42, `house:${i}`);
  });
  W.S.towers.forEach((tw, i) => {
    const ts = W.towerSpot ? W.towerSpot(tw) : layoutPos(`tower:${i}`, tw.x, tw.z);
    ring(ts.x, ts.z, 1.1, 0.36, `tower:${i}`);
  });
  for (const sk of Object.keys(SITE_DEFAULTS)) {
    if (sk === 'barn' && !(W.S.farm?.barn > 0)) continue;
    const s = W.siteAt(sk);
    if (!s) continue;
    if (sk === 'granary') {
      const fp = entityFootprint('site:granary');
      ring(s.x, s.z, fp.rx, fp.rz, 'site:granary', fp.offX, fp.offZ);
    }
    else if (sk === 'well') ring(s.x, s.z, 0.85, 0.3, 'site:well');
    else ring(s.x, s.z, 1.3, 0.4, `site:${sk}`);
  }
  for (const pk of PROJ_KEYS) {
    if (!W.S.proj?.[pk] && W.S.build?.k !== pk) continue;
    const pj = W.projDef?.(pk);
    if (!pj) continue;
    const lp = W.projSpot ? W.projSpot(pj) : layoutPos(`proj:${pk}`, pj.x, pj.z);
    ring(lp.x, lp.z, 1.25, 0.38, `proj:${pk}`);
  }
  if (keepProvider) {
    for (const id of keepProvider.ids) {
      if (!keepProvider.shown(id)) continue;
      const sp = keepProvider.spot(id);
      if (sp) ring(sp.x, sp.z, 0.85, 0.3, `keep:${id}`);
    }
  }

  // Active drag feedback: footprint, origin tether, overlap rings & status reason pill
  if (dragging && activeEv) {
    const fp = activeEv.fp;
    const p = Pc(activeEv.x + (fp.offX || 0), activeEv.z + (fp.offZ || 0), 0);
    const sp0 = Pc(dragging.startX + (fp.offX || 0), dragging.startZ + (fp.offZ || 0), 0);
    const ok = activeEv.valid;
    // Tether back to start spot
    if (dragging.moved) {
      ctx.strokeStyle = alpha(ok ? PAL.sage : PAL.coral, 0.6);
      ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(sp0[0], sp0[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = alpha(PAL.cream, 0.65);
      ctx.beginPath(); ctx.arc(sp0[0], sp0[1], 3, 0, TAU); ctx.fill();
    }
    // Footprint preview fill + ring
    ctx.setLineDash([]);
    ctx.fillStyle = alpha(ok ? PAL.sage : PAL.coral, 0.24);
    ctx.strokeStyle = ok ? PAL.sage : PAL.coral;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(p[0], p[1], cam.ks * fp.rx, cam.ks * fp.rz, 0, 0, TAU); ctx.fill(); ctx.stroke();
    // Linked compound footprints when dragging structures with dependencies
    if (dragging.key === 'site:mine') {
      const y = activeEv.yard || W.yardFor(activeEv.x, activeEv.z);
      {
        const qp = Pc(y.pile.x, y.pile.z, 0);
        ctx.strokeStyle = alpha(ok ? PAL.gold : PAL.coral, 0.72);
        ctx.lineWidth = 1.4; ctx.setLineDash([3, 3]);
        ctx.beginPath();   // the loop of rail the carts will run on, and the pile they tip into
        y.pts.forEach((q, i) => { const a = Pc(q[0], q[1], 0); if (i) ctx.lineTo(a[0], a[1]); else ctx.moveTo(a[0], a[1]); });
        ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(qp[0], qp[1], cam.ks * 1.0, cam.ks * 0.34, 0, 0, TAU); ctx.stroke();
      }
    } else if (dragging.key === 'site:granary') {
      const top = cam.view === 'top', linkCol = alpha(ok ? PAL.sage : PAL.coral, 0.82);
      ctx.strokeStyle = linkCol; ctx.lineWidth = 1.3; ctx.setLineDash([3, 3]);
      const midP = Pc(activeEv.x + (top ? 2.2 : 2.88), activeEv.z + (top ? 0.2 : 0.3), 0);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(midP[0], midP[1]); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const sx = top ? activeEv.x + 2.2 : activeEv.x + 1.95 + i * 0.62;
        const sz = top ? activeEv.z - 0.65 + i * 0.56 : activeEv.z + 0.3;
        const sq = Pc(sx, sz, 0);
        ctx.beginPath(); ctx.ellipse(sq[0], sq[1], Math.max(4, cam.ks * 0.34), Math.max(2, cam.ks * 0.14), 0, 0, TAU); ctx.stroke();
      }
    } else if (dragging.key === 'site:barn') {
      ctx.strokeStyle = alpha(ok ? PAL.sage : PAL.coral, 0.45);
      ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.ellipse(p[0], p[1], cam.ks * 3.1, cam.ks * 1.15, 0, 0, TAU); ctx.stroke();
      if (W.S.farm?.upgrades?.trough) {
        const tx = clamp(activeEv.x + (activeEv.x > 39.5 ? -3.4 : 4.2), 9.0, 43.0);
        const tz = clamp(activeEv.z, -5.2, 5.2);
        const tp = Pc(tx, tz, 0);
        ctx.strokeStyle = alpha(ok ? PAL.gold : PAL.coral, 0.85);
        ctx.lineWidth = 1.4; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(tp[0], tp[1]); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(tp[0], tp[1], cam.ks * 0.72, cam.ks * 0.28, 0, 0, TAU); ctx.stroke();
      }
    } else if (dragging.key === 'proj:market') {
      const stopX = clamp(activeEv.x + 2.0, 14, 58), mp = Pc(stopX, roadOffset(stopX), 0);
      ctx.strokeStyle = alpha(ok ? PAL.gold : PAL.coral, 0.78);
      ctx.lineWidth = 1.3; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(mp[0], mp[1]); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(mp[0], mp[1], cam.ks * 0.9, cam.ks * 0.3, 0, 0, TAU); ctx.stroke();
    }
    // Highlight overlapping obstacles in coral
    for (const o of activeEv.overlaps) {
      const op = Pc(o.x, o.z, 0);
      ctx.strokeStyle = alpha(PAL.coral, 0.72 + 0.28 * pulse);
      ctx.fillStyle = alpha(PAL.coral, 0.14);
      ctx.lineWidth = 2; ctx.setLineDash([]);
      ctx.beginPath(); ctx.ellipse(op[0], op[1], cam.ks * (o.rx || 1.2), cam.ks * (o.rz || 0.38), 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
    const statusText = ok ? `✓ ${dragging.label}` : `✕ ${tr('lay.err.' + (activeEv.reason || 'overlap'))}`;
    drawStatusPill(ctx, p[0], p[1] - cam.ks * 2.5 - 26, statusText, ok);
  } else if (tool.startsWith('place:') && hover && hover.x >= 0 && hover.y >= 0 && activeEv) {
    const kind = tool.slice(6);
    const p = Pc(activeEv.x, activeEv.z, 0);
    const ok = activeEv.valid;
    ctx.save();
    ctx.globalAlpha = ok ? 0.72 : 0.42;
    drawPropVisual(ctx, kind, p[0], p[1], cam.ks, 42, t, 0, null, W.S.loc || 'vale');
    ctx.restore();
    ctx.strokeStyle = ok ? PAL.sage : PAL.coral;
    ctx.fillStyle = alpha(ok ? PAL.sage : PAL.coral, 0.22);
    ctx.lineWidth = 2; ctx.setLineDash([]);
    ctx.beginPath(); ctx.ellipse(p[0], p[1], cam.ks * 0.8, cam.ks * 0.28, 0, 0, TAU); ctx.fill(); ctx.stroke();
    for (const o of activeEv.overlaps) {
      const op = Pc(o.x, o.z, 0);
      ctx.strokeStyle = alpha(PAL.coral, 0.8); ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(op[0], op[1], cam.ks * (o.rx || 1.1), cam.ks * (o.rz || 0.34), 0, 0, TAU); ctx.stroke();
    }
    const statusText = ok ? `✓ ${tr('prop.' + kind)}` : `✕ ${tr('lay.err.' + (activeEv.reason || 'overlap'))}`;
    drawStatusPill(ctx, p[0], p[1] - cam.ks * 1.9 - 26, statusText, ok);
  }

  // Placement confirmation & invalid reject feedback
  if (placeConfirm) {
    const u = clamp(placeConfirm.t / placeConfirm.dur);
    const p = Pc(placeConfirm.x + (placeConfirm.offX || 0), placeConfirm.z, 0);
    ctx.strokeStyle = alpha(PAL.gold, (1 - u) * 0.9);
    ctx.lineWidth = 2.4; ctx.setLineDash([]);
    ctx.beginPath(); ctx.ellipse(p[0], p[1], cam.ks * placeConfirm.rx * (1 + u * 0.45), cam.ks * placeConfirm.rz * (1 + u * 0.45), 0, 0, TAU); ctx.stroke();
  }
  if (rejectFlash) {
    const u = clamp(rejectFlash.t / rejectFlash.dur);
    const p = Pc(rejectFlash.x + (rejectFlash.offX || 0), rejectFlash.z, 0);
    ctx.strokeStyle = alpha(PAL.coral, (1 - u) * 0.92);
    ctx.lineWidth = 2.2; ctx.setLineDash([]);
    ctx.beginPath(); ctx.ellipse(p[0], p[1], cam.ks * rejectFlash.rx * (1 + u * 0.3), cam.ks * rejectFlash.rz * (1 + u * 0.3), 0, 0, TAU); ctx.stroke();
  }

  ctx.setLineDash([]);
  ctx.restore();
}

export const layoutDebug = {
  ensureLayout, setArranging, setRoadStyle, placeProp, removeProp, undoLayout, canUndo, resetLayout, clampPlacement, evaluatePlacement, cancelDrag,
};
