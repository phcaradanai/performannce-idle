// Personal kingdom layout: rearrange buildings, towers, landmarks, farmstead & decorations,
// customize road curvature, undo edits, avoid collisions, and preview placement cleanly across all docking views.
import { cam, P, Pc, onScreenX, topShoreZ, screenToWorld } from './cam.js';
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
  mine: { x: 44.0, z: 5.6 },
  barn: { x: 19.8, z: -4.4 },
};
const PROJ_KEYS = ['fountain', 'gardens', 'market', 'bell', 'conservatory', 'library', 'amphitheater', 'observatory', 'skyharbor', 'spire'];

let version = 1;
let arranging = false;
let tool = 'move'; // 'move' | 'erase' | 'place:<propId>'
let dragging = null; // { key, propRef, ox, oz, startX, startZ, moved }
let nextPropId = 1;
const undoStack = [];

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

function obstacleList(excludeKey) {
  const list = [];
  if (!W) return list;
  const isProp = excludeKey.startsWith('prop:');
  W.S.houses.forEach((h, i) => {
    const k = `house:${i}`;
    if (k !== excludeKey && h.lvl > 0) {
      const p = layoutPos(k, h.x, h.z);
      list.push({ x: p.x, z: p.z, r: isProp ? 1.85 : 2.5 });
    }
  });
  W.S.towers.forEach((tw, i) => {
    const k = `tower:${i}`;
    if (k !== excludeKey && tw.type) {
      const p = layoutPos(k, tw.x, tw.z);
      list.push({ x: p.x, z: p.z, r: isProp ? 1.5 : 2.1 });
    }
  });
  for (const sk of Object.keys(SITE_DEFAULTS)) {
    const k = `site:${sk}`;
    if (k === excludeKey) continue;
    const def = SITE_DEFAULTS[sk];
    const p = layoutPos(k, def.x, def.z);
    list.push({ x: p.x, z: p.z, r: isProp ? 1.85 : 2.4 });
  }
  for (const pk of PROJ_KEYS) {
    const k = `proj:${pk}`;
    if (k === excludeKey || !W.S.proj?.[pk]) continue;
    const pj = W.projDef?.(pk);
    if (!pj) continue;
    const p = layoutPos(k, pj.x, pj.z);
    list.push({ x: p.x, z: p.z, r: isProp ? 1.7 : 2.3 });
  }
  if (!isProp) {
    // Keep buildings clear of Core & Gate
    list.push({ x: 4.0, z: 0.6, r: 3.4 });
    list.push({ x: 46.5, z: roadOffset(46.5), r: 2.8 });
  }
  return list;
}

export function clampPlacement(key, rawX, rawZ) {
  let x = rawX, z = rawZ;
  if (key.startsWith('house:')) {
    x = clamp(x, 8.5, 43.5);
    z = clamp(z, -5.6, 5.2);
  } else if (key.startsWith('tower:')) {
    x = clamp(x, 49.0, 76.0);
    z = clamp(z, -4.8, 4.8);
  } else if (key.startsWith('prop:')) {
    x = clamp(x, 6.5, 86.0);
    z = clamp(z, -6.0, 6.0);
  } else {
    x = clamp(x, 7.5, 76.0);
    z = clamp(z, -5.6, 6.2);
  }

  let adjusted = false;
  // Keep clear of the main road strip (unless it's an arch spanning it)
  const rz = roadOffset(x);
  if (!key.startsWith('prop:') || !key.includes('Arch')) {
    const dz = z - rz;
    if (Math.abs(dz) < 1.55) {
      z = rz + (dz >= 0 ? 1.55 : -1.55);
      adjusted = true;
    }
  }
  // Keep clear of the duck pond
  const pdx = (x - 5.2) / 3.5, pdz = (z + 4.6) / 1.65;
  if (pdx * pdx + pdz * pdz < 1) {
    z = z >= -4.6 ? -2.9 : -6.2;
    adjusted = true;
  }

  // Soft collision push-out against existing buildings/structures
  const obs = obstacleList(key);
  for (let pass = 0; pass < 2; pass++) {
    for (const o of obs) {
      const dx = x - o.x, dz = (z - o.z) * 1.15;
      const d = Math.hypot(dx, dz);
      if (d < o.r) {
        adjusted = true;
        const nx = d > 0.01 ? dx / d : 1;
        const nz = d > 0.01 ? dz / d : 0;
        x += nx * (o.r - d + 0.15);
        z += (nz * (o.r - d + 0.15)) / 1.15;
      }
    }
  }

  // Keep inside lane bounds and dry in non-vale biomes / top-view coastal margin
  x = clamp(x, key.startsWith('tower:') ? 49.0 : 6.5, key.startsWith('house:') ? 43.5 : 86.0);
  z = clamp(z, -6.0, 6.2);
  const loc = W?.S?.loc || 'vale';
  if (cam.view === 'top' || loc !== 'vale') {
    const maxShore = topShoreZ(x) - 1.25;
    if (z > maxShore) { z = maxShore; adjusted = true; }
  }
  return { x: +x.toFixed(2), z: +z.toFixed(2), adjusted };
}

// ------------------------------------------------------------------ Arrange mode controls
export const isArranging = () => arranging;
export const arrangeTool = () => tool;
export function setArranging(on) {
  arranging = !!on;
  if (!arranging) { dragging = null; tool = 'move'; }
}
export function setArrangeTool(t) { tool = t || 'move'; dragging = null; }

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
  if (h.kind === 'quarry') return 'site:mine';
  if (h.kind === 'farm' && h.ref === 'mill') return 'site:mill';
  if (h.kind === 'farm' && h.ref === 'farm') return 'site:granary';
  if (h.kind === 'layoutProp') return `prop:${h.ref.id}`;
  return null;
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
    const p = layoutPos(key, hObj.x, hObj.z); cx = p.x; cz = p.z;
  } else if (key.startsWith('tower:')) {
    const tw = W.S.towers[+key.split(':')[1]];
    const p = layoutPos(key, tw.x, tw.z); cx = p.x; cz = p.z;
  } else if (key.startsWith('proj:')) {
    const pj = W.projDef(key.split(':')[1]);
    const p = layoutPos(key, pj.x, pj.z); cx = p.x; cz = p.z;
  } else if (key.startsWith('site:')) {
    const site = W.siteAt(key.split(':')[1]);
    if (site) { cx = site.x; cz = site.z; }
  }
  pushUndo();
  dragging = { key, propRef: key.startsWith('prop:') ? h.ref : null, ox: cx - wx, oz: cz - wz, startX: cx, startZ: cz, moved: false };
  return true;
}

export function moveDrag(sx, sy) {
  if (!dragging || !W) return false;
  const [wx, wz] = screenToWorld(sx, sy);
  const clamped = clampPlacement(dragging.key, wx + dragging.ox, wz + dragging.oz);
  if (Math.hypot(clamped.x - dragging.startX, clamped.z - dragging.startZ) > 0.08) dragging.moved = true;
  if (dragging.propRef) {
    dragging.propRef.x = clamped.x;
    dragging.propRef.z = clamped.z;
  } else {
    ensureLayout().pos[dragging.key] = { x: clamped.x, z: clamped.z };
  }
  bumpLayout();
  return true;
}

export function endDrag() {
  if (!dragging) return false;
  const moved = dragging.moved;
  dragging = null;
  if (!moved) {
    undoStack.pop();
    return true;
  }
  W?.note?.('layout', 'rearrange');
  W?.sfx?.('pop');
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
  pushUndo();
  W.pay(def.cost);
  const pos = clampPlacement(`prop:${kind}`, wx, wz);
  lay.props.push({ id: nextPropId++, kind, x: pos.x, z: pos.z, seed: Math.floor(Math.random() * 1000) });
  bumpLayout();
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
    });
  }
}

export function drawArrangeOverlay(ctx, t, hover) {
  if (!arranging || !W) return;
  ctx.save();
  ctx.strokeStyle = alpha(PAL.gold, 0.65);
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, cam.W - 4, cam.H - 4);
  const pulse = 0.5 + 0.5 * Math.sin(t * 4);
  const ring = (x, z, rx, rz, key) => {
    const p = Pc(x, z, 0);
    const active = dragging?.key === key;
    ctx.strokeStyle = active ? PAL.gold : alpha(PAL.core, 0.45 + 0.3 * pulse);
    ctx.lineWidth = active ? 2.2 : 1.4;
    ctx.setLineDash(active ? [] : [4, 3]);
    ctx.beginPath(); ctx.ellipse(p[0], p[1], cam.ks * rx, cam.ks * rz, 0, 0, TAU); ctx.stroke();
  };
  W.S.houses.forEach((h, i) => {
    if (!h.lvl) return;
    const lp = layoutPos(`house:${i}`, h.x, h.z);
    ring(lp.x, lp.z, 1.35, 0.42, `house:${i}`);
  });
  W.S.towers.forEach((tw, i) => {
    if (!tw.type) return;
    const lp = layoutPos(`tower:${i}`, tw.x, tw.z);
    ring(lp.x, lp.z, 1.1, 0.36, `tower:${i}`);
  });
  for (const sk of Object.keys(SITE_DEFAULTS)) {
    if (sk === 'barn' && !(W.S.farm?.barn > 0)) continue;
    const s = W.siteAt(sk);
    if (s) ring(s.x, s.z, 1.3, 0.4, `site:${sk}`);
  }
  for (const pk of PROJ_KEYS) {
    if (!W.S.proj?.[pk]) continue;
    const pj = W.projDef?.(pk);
    if (!pj) continue;
    const lp = layoutPos(`proj:${pk}`, pj.x, pj.z);
    ring(lp.x, lp.z, 1.25, 0.38, `proj:${pk}`);
  }
  if (tool.startsWith('place:') && hover && hover.x >= 0 && hover.y >= 0) {
    const kind = tool.slice(6);
    const [wx, wz] = screenToWorld(hover.x, hover.y);
    const cp = clampPlacement(`prop:${kind}`, wx, wz);
    const p = Pc(cp.x, cp.z, 0);
    ctx.save();
    ctx.globalAlpha = 0.62;
    drawPropVisual(ctx, kind, p[0], p[1], cam.ks, 42, t, 0, null, W.S.loc || 'vale');
    ctx.restore();
    ctx.strokeStyle = cp.adjusted ? PAL.coral : PAL.gold;
    ctx.fillStyle = alpha(cp.adjusted ? PAL.coral : PAL.gold, 0.2);
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.ellipse(p[0], p[1], cam.ks * 0.8, cam.ks * 0.28, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

export const layoutDebug = {
  ensureLayout, setArranging, setRoadStyle, placeProp, removeProp, undoLayout, canUndo, resetLayout, clampPlacement,
};
