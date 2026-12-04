import { AX, AZ, BX, BZ } from './perspective.js';
import { reduceFocusMotion } from './focus-occlusion.js';
// Extensible Point-Focus & Local Area Inspection System.
// Provides smooth framed camera focus on notable kingdom areas plus lightweight
// local ecosystems (pond koi & frog, pasture butterflies & name tags, plaza doves, etc.).
// Future updates can register new spots or richer ecosystems via registerFocusSpot / registerEcosystem.
import { cam, Pc, onScreenX, inView, topShoreZ, BASE_UNIT, minZoom, maxZoom, setCameraTarget, setCamInsets } from './cam.js';
import { PAL, alpha, mixHex, shade, tint, clamp, lerp, smooth, TAU } from './util.js';
import { t as tr } from './i18n.js';
import { sfx } from './audio.js';
import './focus-text.js';
import { WORKSHOP } from './artdir.js';
import { CRITTER_ART, drawCritterArt, drawDove, drawFrog, drawDragonfly, drawButterfly, drawKoi, drawLotus } from './workshop-critters.js';

let W = null; // bound { S, live, GATE_X, CORE_X, coreZ, toast, burst, roadZ, earn, winter, ensureFarm, animalName }
export function bindFocusWorld(ctx) { W = ctx; }

const POND_POS = { x: 5.2, z: -4.6, rx: 3.0, rz: 1.25 };

const ECO_REGISTRY = new Map();
export function registerEcosystem(spotId, eco) {
  if (!spotId || !eco) return;
  ECO_REGISTRY.set(spotId, eco);
}

export const FOCUS_SPOTS = [
  {
    id: 'pond',
    labelKey: 'focus.pond',
    descKey: 'focus.pond.d',
    anchor: () => [POND_POS.x, POND_POS.z, 0.25],
    zoom: { side: 2.35, top: 1.95, showcase: 2.2 }, half: [3.9, 1.9], rise: 1.4,
    ecosystem: 'pondLife',
  },
  {
    id: 'pasture',
    labelKey: 'focus.pasture',
    descKey: 'focus.pasture.d',
    anchor: () => {
      const b = W?.siteAt?.('barn');
      return b ? [b.x + 0.6, b.z + 0.7, 0.45] : [20.5, -3.9, 0.45];
    },
    zoom: { side: 2.15, top: 1.85, showcase: 2.05 }, half: [6.2, 2.4], rise: 1.6,
    ecosystem: 'meadowLife',
  },
  {
    id: 'plaza',
    labelKey: 'focus.plaza',
    descKey: 'focus.plaza.d',
    anchor: () => {
      const w = W?.siteAt?.('well');
      return w ? [w.x + 1.2, w.z + 0.45, 0.85] : [22.8, -1.2, 0.85];
    },
    zoom: { side: 2.1, top: 1.85, showcase: 2.0 }, half: [4.6, 2.6], rise: 2.4,
    ecosystem: 'plazaLife',
  },
  {
    id: 'market',
    labelKey: 'focus.market',
    descKey: 'focus.market.d',
    anchor: () => {
      const m = W?.projDef?.('market');
      const s = m && W?.projSpot ? W.projSpot(m) : null;
      return s ? [s.x, s.z + 0.2, 0.8] : [28.5, 1.4, 0.8];
    },
    zoom: { side: 2.1, top: 1.85, showcase: 2.0 }, half: [5.2, 2.6], rise: 2.4,
    ecosystem: 'marketLife',
  },
  {
    id: 'gate',
    labelKey: 'focus.gate',
    descKey: 'focus.gate.d',
    anchor: () => [W?.GATE_X ?? 46.5, 0.0, 1.1],
    zoom: { side: 2.1, top: 1.85, showcase: 2.0 }, half: [4.4, 2.6], rise: 3.4,
    ecosystem: 'gateLife',
  },
  {
    id: 'keep',
    labelKey: 'focus.keep',
    descKey: 'focus.keep.d',
    anchor: () => [(W?.CORE_X ?? 4) + 1.4, W?.coreZ ? W.coreZ() : 0.6, 2.2],
    zoom: { side: 2.05, top: 1.85, showcase: 2.0 }, half: [4.4, 2.8], rise: 3.6,
    ecosystem: 'keepLife',
  },
];

export function registerFocusSpot(def) {
  if (!def || !def.id) return;
  const idx = FOCUS_SPOTS.findIndex((s) => s.id === def.id);
  if (idx >= 0) FOCUS_SPOTS[idx] = def;
  else FOCUS_SPOTS.push(def);
}

export function getFocusSpot(id) {
  return FOCUS_SPOTS.find((s) => s.id === id) || null;
}
const strOf = (v, key) => (typeof v === 'function' ? v() : v != null ? v : key ? tr(key) : '');
export const spotLabel = (s) => strOf(s.label, s.labelKey);
export const spotDesc = (s) => strOf(s.desc, s.descKey);

// ------------------------------------------------------------------ state & smooth camera math
const listeners = new Set();
export function onFocusChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const changed = () => { for (const fn of listeners) fn(); };
const descListeners = new Set();
// a followed resident's one-line description changes often; only that text is refreshed, never the whole bar
export function onFocusDesc(fn) { descListeners.add(fn); return () => descListeners.delete(fn); }

const F = {
  activeId: null,
  lastId: 'pond',
  custom: null,     // optional { id, x, z, y, anchor, label, desc, zoom } for keepsakes / transient jumps
  mix: 0,           // 0 = normal view, 1 = full focus
  zoom: 1,
  lockedZoom: null, // locked world-unit zoom for the current focus/follow target (invariant across dock resizes)
  prevPose: null,   // camera pose before entering focus so Return restores cleanly
  insT: 0, insB: 0, // screen space taken by the focus bar / HUD: the subject is framed in what is left
  slow: false,      // the ambient tour pans lazily; a followed resident is tracked softly
  dT: 0, dS: '',    // refresh clock for a followed subject's live description
  hits: [],         // screen-space ecosystem hit targets
  ripples: [],      // pond ripples: { x, z, t, life, maxR }
  frogHop: 0,
  butterBurst: 0,
};

// The UI tells us how much of the pane its bars cover so the place is centred in the free part, never behind a control.
export function setFocusInsets(top, bottom) {
  F.insT = Math.max(0, Math.round(top || 0)); F.insB = Math.max(0, Math.round(bottom || 0));
  if (F.activeId) setCamInsets(F.insT, F.insB);
}
function frame() {   // { cy: where the subject sits on screen, h: usable height }
  let t = F.insT, b = F.insB;
  const cap = cam.H * 0.5;
  if (t + b > cap && t + b > 0) { const k = cap / (t + b); t *= k; b *= k; }
  return { cy: t + (cam.H - t - b) / 2, h: cam.H - t - b };
}

// the tour (focus-tour.js) asks for a slower, more cinematic glide; and may take over when a followed subject leaves
export function setSlowCam(on) { F.slow = !!on; }
let followEndHook = null;
export function setFollowEndHook(fn) { followEndHook = fn; }

export function isFocused() { return !!F.activeId; }
export function activeFocusId() { return F.activeId; }
export function activeCustomFocus() { return F.activeId === '__custom__' ? F.custom : null; }
export function lastFocusId() { return F.lastId; }
function activeTarget() {
  if (F.activeId === '__custom__' && F.custom) {
    return {
      id: '__custom__',
      anchor: F.custom.anchor || (() => [F.custom.x, F.custom.z, F.custom.y || 0.6]),
      zoom: F.custom.zoom, subject: F.custom.subject, frameX: F.custom.frameX,
      half: F.custom.half || [2.6, 1.8],
      rise: F.custom.rise ?? 2.0,
      ecosystem: null,
    };
  }
  return getFocusSpot(F.activeId || F.lastId);
}
// Use the renderer's object identity for all entry points, including accepted suggestions.
export function focusedPaintId() {
  const custom = activeCustomFocus();
  if (!custom) return F.activeId;
  return custom.id?.replace(/^sug:/, '').replace(/^follow:/, '') || null;
}

export function fitFocusBounds(_box) {
  // World-unit camera keeps zoom and look-at stable across resizes and occlusion reveals.
}

export function focusWorldX() {
  if (!F.activeId) return null;
  const sp = activeTarget();
  return sp ? sp.anchor()[0] : null;
}

function capturePrevPose() {
  if (!F.activeId && !F.prevPose) {
    F.prevPose = { x: cam.x, z: cam.z, y: cam.y, zoom: cam.zoom, fx: cam.fx, userMoved: cam.userMoved, overview: cam.overview };
  }
}

export function releaseFocusForManualPan() {
  if (!F.activeId) return false;
  F.activeId = null;
  F.custom = null;
  F.lockedZoom = null;
  F.prevPose = null;
  cam.followActive = false;
  setCamInsets(0, 0);
  changed();
  return true;
}

export function adjustFollowZoom(factor) {
  if (!F.activeId || !Number.isFinite(factor) || factor <= 0) return false;
  const next = clamp((F.lockedZoom ?? cam.tzoom) * factor, minZoom(), maxZoom());
  F.lockedZoom = next;
  cam.tzoom = next;
  return true;
}

export function setFocusSpot(id) {
  if (!id) {
    const was = F.activeId;
    const prev = F.prevPose;
    F.activeId = null;
    F.custom = null;
    F.lockedZoom = null;
    F.prevPose = null;
    cam.followActive = false;
    setCamInsets(0, 0);
    if (was && prev) {
      setCameraTarget(prev.x, prev.z, prev.y, prev.zoom, { fx: prev.fx ?? 0.5, easeRate: 6.5 });
      cam.userMoved = prev.userMoved;
      cam.overview = prev.overview;
    }
    if (was) changed();
    return false;
  }
  const sp = getFocusSpot(id);
  if (!sp || (sp.when && !sp.when())) return false;
  capturePrevPose();
  F.custom = null;
  F.activeId = sp.id;
  F.lastId = sp.id;
  F.lockedZoom = targetZoomFor(sp);
  cam.followActive = true;
  cam.overview = false;
  seeSpot(sp.id);
  changed();
  return true;
}

export function focusWorldTarget(target) {
  if (!target) return setFocusSpot(null);
  capturePrevPose();
  F.custom = target;
  F.activeId = '__custom__';
  F.lockedZoom = target.lockedZoom ?? (typeof target.zoom === 'function' ? null : targetZoomFor(activeTarget()));
  cam.followActive = true;
  cam.overview = false;
  changed();
  return true;
}

export function toggleFocusSpot(id) {
  if (F.activeId && (!id || F.activeId === id)) return setFocusSpot(null), false;
  return setFocusSpot(id || F.lastId || 'pond');
}

// the places that exist in this kingdom right now (a built wonder or a rift appears here once it is real)
export const spotsNow = () => FOCUS_SPOTS.filter((s) => !s.when || s.when());
export function cycleFocusSpot(step = 1) {
  const list = spotsNow();
  if (!list.length) return false;
  if (F.activeId === '__custom__') return setFocusSpot(list[step >= 0 ? 0 : list.length - 1].id);
  const curIdx = list.findIndex((s) => s.id === (F.activeId || F.lastId));
  const nextIdx = ((curIdx < 0 ? 0 : curIdx) + step + list.length) % list.length;
  return setFocusSpot(list[nextIdx].id);
}

// How close to look: viewport-independent zoom when following a resident/cart so dock resizes
// keep apparent scale strictly constant; spots fit comfortably into the free pane once chosen.
function targetZoomFor(sp) {
  if (!sp) return 1;
  if (sp.subject) return clamp(Math.max(cam.zoom, 2.0), 1.8, 2.8);
  const key = cam.view === 'top' ? 'top' : cam.showcase ? 'showcase' : 'side';
  const zv = typeof sp.zoom === 'function' ? sp.zoom() : sp.zoom;
  const base = typeof zv === 'number' ? zv : (zv?.[key] || 2.05);
  const [hx, hz] = sp.half || [3.5, 2.2], rise = sp.rise ?? 2.4, top = cam.view === 'top';
  const wNeed = (cam.perspective ? 2 * (AX * hx + AZ * hz) : top ? 2 * hz : 2 * hx) * BASE_UNIT;
  const depth = cam.perspective ? BX * hx - BZ * hz : (top ? hx : hz) * cam.depthF;
  const hNeed = (2 * depth + rise * cam.heightF + (top ? 0 : 0.8)) * BASE_UNIT;
  const fit = Math.min((cam.W * 0.88) / Math.max(8, wNeed), (Math.max(60, frame().h) * 0.9) / Math.max(8, hNeed));
  return clamp(Math.min(fit, base * 1.25), 1.35, 3.0);
}

export function updateFocus(dt) {
  const reduced = reduceFocusMotion();
  const want = F.activeId ? 1 : 0;
  const rate = want ? 5.5 : 6.5;
  F.mix = reduced ? want : lerp(F.mix, want, 1 - Math.exp(-dt * rate));
  if (!want && F.mix < 0.008) F.mix = 0;

  if (F.frogHop > 0) F.frogHop = Math.max(0, F.frogHop - dt);
  if (F.butterBurst > 0) F.butterBurst = Math.max(0, F.butterBurst - dt);
  for (let i = F.ripples.length - 1; i >= 0; i--) {
    F.ripples[i].t += dt;
    if (F.ripples[i].t >= F.ripples[i].life) F.ripples.splice(i, 1);
  }

  if (SUG.cur) {
    SUG.cur.t += dt;
    if (SUG.cur.t > SUG.cur.ttl || (SUG.cur.alive && !SUG.cur.alive())) { SUG.cur = null; changed(); }
  }
  const sp = activeTarget();
  // a followed subject that has left (a visitor walking off) hands the camera back by itself
  if (F.activeId === '__custom__' && F.custom?.alive && !F.custom.alive()) { if (!(followEndHook && followEndHook())) setFocusSpot(null); }
  // what a followed resident is doing is worded live, so the bar keeps up without anyone asking
  if (F.activeId === '__custom__' && typeof F.custom?.desc === 'function') {
    F.dT -= dt;
    if (F.dT <= 0) { F.dT = 1.2; const d = F.custom.desc(); if (d !== F.dS) { F.dS = d; for (const fn of descListeners) fn(d); } }
  }
  F.zoom = cam.zoom;

  if (F.activeId && sp) {
    const a = sp.anchor();
    if (F.custom?.holdFrame) {
      setCameraTarget(cam.tx, cam.tz, cam.ty, F.lockedZoom, { fx: cam.tfx, immediate: reduced });
    } else if (a) {
      const zTarget = F.lockedZoom ?? targetZoomFor(sp);
      const yTarget = cam.view === 'top' ? 0 : clamp((a[2] || 0.7) * 0.55, 0.25, 1.8);
      const fv = sp && cam.view !== 'top' ? (typeof sp.frameX === 'function' ? sp.frameX() : sp.frameX) : null;
      const fxTarget = fv ? clamp(fv, 0.2, 0.8) : 0.5;
      const easeRate = F.slow ? 2.8 : (F.activeId === '__custom__' && F.custom?.ring ? 6.0 : 6.5);
      setCameraTarget(a[0], a[1], yTarget, zTarget, { fx: fxTarget, easeRate, immediate: reduced });
    }
  }
}

export function applyFocusTransform(_ctx) {
  return false;
}

export const zoomK = () => Math.max(1, cam.zoom);
export function screenSpace(_ctx, fn) {
  fn();
}

export function screenToScene(sx, sy) {
  return [sx, sy];
}

export function sceneToScreen(sx, sy) {
  return [sx, sy];
}

// ------------------------------------------------------------------ local ecosystems
const KOI = [
  { ph: 0.2, sp: 0.14, rx: 1.55, rz: 0.55, col: '#e67856', belly: '#fff4e0', len: 0.42 },
  { ph: 2.1, sp: -0.11, rx: 1.15, rz: 0.48, col: '#f2c15a', belly: '#fff7e4', len: 0.36 },
  { ph: 3.9, sp: 0.16, rx: 0.9, rz: 0.34, col: '#fff5e4', spot: '#d85f52', len: 0.38 },
  { ph: 5.0, sp: -0.13, rx: 1.4, rz: 0.4, col: '#df8c7c', belly: '#faecd8', len: 0.34 },
];

const BUTTERFLIES = [
  { bx: 12.2, bz: -3.2, col: '#f6d478', sp: 0.72, ph: 0.3 },
  { bx: 18.6, bz: -3.8, col: '#e8a4b8', sp: 0.65, ph: 1.7 },
  { bx: 24.4, bz: -3.5, col: '#a8d4e8', sp: 0.78, ph: 3.1 },
  { bx: 29.8, bz: -3.4, col: '#d4b8ec', sp: 0.69, ph: 4.5 },
];

function addEcoHit(sx, sy, r, kind, ref, label) {
  F.hits.push({ x0: sx - r, y0: sy - r, x1: sx + r, y1: sy + r, kind, ref, label });
}

registerEcosystem('pondLife', {
  drawWater(ctx, t, night, mix) {
    if (!onScreenX(POND_POS.x, 4)) return;
    const s = cam.ks;
    const top = cam.view === 'top';
    const aScale = clamp(0.35 + mix * 0.65);

    ctx.save();
    ctx.globalAlpha = aScale;
    // Graceful koi swimming inside the pond beneath lily pads & ducks
    for (const k of KOI) {
      const a = k.ph + t * k.sp * TAU;
      const x = POND_POS.x + Math.cos(a) * k.rx;
      const z = POND_POS.z + Math.sin(a * 1.15) * k.rz;
      const q = Pc(x, z, 0);
      const dx = -Math.sin(a) * k.sp;
      const dz = Math.cos(a * 1.15) * 1.15 * k.sp;
      const p2 = Pc(x + dx * 0.2, z + dz * 0.2, 0);
      const ang = Math.atan2(p2[1] - q[1], p2[0] - q[0]);
      const sz = s * k.len * (top ? 0.85 : 1.0);
      const wag = Math.sin(t * 7 + k.ph) * 0.24;

      if (WORKSHOP) { ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(ang); drawKoi(ctx, sz, wag, k); ctx.restore(); continue; }
      ctx.save();
      ctx.translate(q[0], q[1]);
      ctx.rotate(ang);
      ctx.fillStyle = alpha(PAL.waterDeep, 0.35);
      ctx.beginPath(); ctx.ellipse(0, 1, sz * 0.9, sz * 0.34, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = alpha(k.belly || k.col, 0.85);
      ctx.beginPath();
      ctx.moveTo(-sz * 0.6, 0);
      ctx.lineTo(-sz * 1.2, (-0.32 + wag) * sz);
      ctx.lineTo(-sz * 1.05, wag * 0.5 * sz);
      ctx.lineTo(-sz * 1.2, (0.32 + wag) * sz);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = k.col;
      ctx.beginPath(); ctx.ellipse(0, 0, sz * 0.72, sz * 0.28, 0, 0, TAU); ctx.fill();
      if (k.spot) {
        ctx.fillStyle = k.spot;
        ctx.beginPath(); ctx.ellipse(sz * 0.14, -sz * 0.04, sz * 0.22, sz * 0.16, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // Expanding surface ripples (from frog hops)
    for (const rp of F.ripples) {
      const u = rp.t / rp.life;
      const rq = Pc(rp.x, rp.z, 0);
      ctx.strokeStyle = alpha(PAL.cream, 0.65 * (1 - u));
      ctx.lineWidth = Math.max(1, s * 0.05);
      ctx.beginPath();
      ctx.ellipse(rq[0], rq[1], s * rp.maxR * u, s * rp.maxR * u * (top ? 0.65 : 0.34), 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  },
  drawSurface(ctx, t, night, mix) {
    if (!onScreenX(POND_POS.x, 4)) return;
    const s = cam.ks;
    ctx.save();
    ctx.globalAlpha = clamp(0.35 + mix * 0.65);

    // Blooming lotus blossoms on lily pads
    if (mix > 0.15) {
      for (const [dx, dz, col] of [[-1.35, 0.38, '#f7bfd0'], [1.45, -0.35, '#fff6e4']]) {
        const lq = Pc(POND_POS.x + dx, POND_POS.z + dz, 0);
        const r = s * 0.16 * clamp(mix * 1.2);
        if (WORKSHOP) { ctx.save(); ctx.translate(lq[0], lq[1]); drawLotus(ctx, r * 2.2, 0.9, col, PAL.gold, false); ctx.restore(); continue; }
        for (let p = 0; p < 5; p++) {
          const pa = -Math.PI * 0.85 + (p / 4) * Math.PI * 0.7;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(lq[0] + Math.sin(pa) * r * 0.7, lq[1] - r * 0.45 + Math.cos(pa) * r * 0.2, r * 0.55, r * 0.9, pa * 0.5, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = PAL.gold;
        ctx.beginPath(); ctx.arc(lq[0], lq[1] - r * 0.45, r * 0.28, 0, TAU); ctx.fill();
      }
    }

    // Shy Pond Frog perched on left lily pad
    const fx = POND_POS.x - 1.62, fz = POND_POS.z + 0.28;
    const fq = Pc(fx, fz, 0);
    const hopU = F.frogHop > 0 ? Math.sin((1 - F.frogHop / 0.55) * Math.PI) : 0;
    const hopY = hopU * s * 0.38;
    const fsz = s * 0.17;
    ctx.save();
    ctx.translate(fq[0], fq[1] - hopY);
    if (WORKSHOP) drawFrog(ctx, s * 1.3);
    else {
    ctx.fillStyle = '#5f9c63';
    ctx.beginPath(); ctx.ellipse(0, -fsz * 0.35, fsz * 0.95, fsz * 0.65, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d8e8a8';
    ctx.beginPath(); ctx.ellipse(fsz * 0.18, -fsz * 0.18, fsz * 0.45, fsz * 0.3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6eb472';
    ctx.beginPath(); ctx.arc(-fsz * 0.24, -fsz * 0.88, fsz * 0.28, 0, TAU); ctx.arc(fsz * 0.28, -fsz * 0.88, fsz * 0.28, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.ink;
    ctx.beginPath(); ctx.arc(-fsz * 0.2, -fsz * 0.9, fsz * 0.11, 0, TAU); ctx.arc(fsz * 0.32, -fsz * 0.9, fsz * 0.11, 0, TAU); ctx.fill();
    }
    ctx.restore();
    const explore = !F.activeId ? smooth(clamp((cam.zoom - 1.45) / 0.55)) : 0;
    if ((F.activeId === 'pond' && mix > 0.45) || explore > 0.45) {
      addEcoHit(fq[0], fq[1] - fsz * 0.4, Math.max(11, fsz * 2.1), 'focusEco', 'pond:frog', tr('focus.pond.frog'));
    }

    // Two delicate dragonflies skimming above the pond reeds
    if (mix > 0.2) {
      for (let i = 0; i < 2; i++) {
        const da = t * (1.2 + i * 0.35) + i * 2.5;
        const dx = POND_POS.x + Math.sin(da) * 1.9;
        const dz = POND_POS.z + Math.cos(da * 1.4) * 0.75;
        const dq = Pc(dx, dz, 0.75 + Math.sin(t * 3 + i) * 0.18);
        const wing = Math.sin(t * 28 + i) * 0.35;
        if (WORKSHOP) {
          const dq2 = Pc(POND_POS.x + Math.sin(da + 0.05) * 1.9, POND_POS.z + Math.cos((da + 0.05) * 1.4) * 0.75, 0.75);
          ctx.save(); ctx.translate(dq[0], dq[1]); if (dq2[0] < dq[0]) ctx.scale(-1, 1); drawDragonfly(ctx, s * 0.7, t, i); ctx.restore();
          continue;
        }
        ctx.save();
        ctx.translate(dq[0], dq[1]);
        ctx.fillStyle = i ? '#7ac6c0' : '#9ab4e8';
        ctx.fillRect(-s * 0.12, -1, s * 0.24, 1.8);
        ctx.fillStyle = alpha('#ffffff', 0.65);
        ctx.beginPath(); ctx.ellipse(-s * 0.04, -s * (0.09 + wing * 0.04), s * 0.14, s * 0.05, -0.4, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(s * 0.04, -s * (0.09 - wing * 0.04), s * 0.14, s * 0.05, 0.4, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  },
});

const plazaCenter = () => {
  const w = W?.siteAt?.('well');
  return w ? { x: w.x + 1.8, z: w.z + 0.65 } : { x: 21.0, z: -1.1 };
};
const marketCenter = () => {
  const m = W?.projDef?.('market');
  const s = m && W?.projSpot ? W.projSpot(m) : null;
  return s ? { x: s.x, z: s.z } : { x: 28.5, z: 1.3 };
};

registerEcosystem('meadowLife', {
  drawAir(ctx, t, night, mix) {
    const bp = W?.siteAt?.('barn') || { x: 19.4, z: -4.8 };
    const cx = bp.x, cz = bp.z + 1.2;
    if (mix < 0.12 || !onScreenX(cx, 12)) return;
    const s = cam.ks;
    const boost = F.butterBurst > 0 ? 1 + F.butterBurst * 0.9 : 1;
    ctx.save();
    ctx.globalAlpha = clamp(mix);
    for (let i = 0; i < BUTTERFLIES.length; i++) {
      const b = BUTTERFLIES[i];
      const offX = b.bx - 21.2, offZ = b.bz + 3.5;
      const bx = cx + offX + Math.sin(t * b.sp + b.ph) * 1.4;
      const bz = cz + offZ + Math.cos(t * b.sp * 1.3 + b.ph) * 0.6;
      const by = 0.85 + Math.sin(t * 2.2 * boost + b.ph) * 0.25 + (F.butterBurst > 0 ? F.butterBurst * 0.45 : 0);
      const q = Pc(bx, bz, by);
      const flap = Math.abs(Math.sin(t * 10 * boost + b.ph));
      const w = s * 0.16;
      ctx.save();
      ctx.translate(q[0], q[1]);
      if (WORKSHOP) drawButterfly(ctx, s * 1.2, b.col, flap);
      else {
      ctx.fillStyle = b.col;
      ctx.beginPath();
      ctx.ellipse(-w * 0.35 * flap, -w * 0.2, w * 0.52 * flap + 0.5, w * 0.42, -0.3, 0, TAU);
      ctx.ellipse(w * 0.35 * flap, -w * 0.2, w * 0.52 * flap + 0.5, w * 0.42, 0.3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = alpha(PAL.ink, 0.55);
      ctx.fillRect(-0.5, -w * 0.4, 1, w * 0.7);
      }
      ctx.restore();
      const explore = !F.activeId ? smooth(clamp((cam.zoom - 1.45) / 0.55)) : 0;
      if (((F.activeId === 'pasture' && mix > 0.45) || explore > 0.45) && i === 1) {
        addEcoHit(q[0], q[1], Math.max(12, s * 0.55), 'focusEco', 'pasture:butterfly', tr('focus.pasture.butterfly'));
      }
    }
    ctx.restore();
  },
  drawOverlay(ctx, t, mix) {
    if (mix < 0.45 || !W?.ensureFarm || !W?.animalName) return;
    const f = W.ensureFarm();
    const top = cam.view === 'top';
    const fs = Math.round(clamp(10.5 * Math.sqrt(F.zoom / 2), 9.5, 13));
    ctx.save();
    ctx.globalAlpha = smooth(clamp((mix - 0.45) / 0.5));
    ctx.font = `600 ${fs}px "Segoe UI", "Leelawadee UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const placed = [];
    for (const a of f.animals || []) {
      const az = top ? Math.min(a.z, topShoreZ(a.x) - 1.2) : a.z;
      const p = Pc(a.x, az, 0);
      const scP = sceneToScreen(p[0], p[1] - cam.ks * 1.15);
      if (scP[0] < 24 || scP[0] > cam.W - 24 || scP[1] < 44 || scP[1] > cam.H - 18) continue;
      const nm = W.animalName(a);
      const tw = ctx.measureText(nm).width + 12;
      let bx = scP[0], by = scP[1];
      for (let step = 0; step < 3; step++) {
        if (!placed.some((q) => Math.abs(bx - q.x) < (tw + q.w) * 0.52 && Math.abs(by - q.y) < 18)) break;
        by = Math.max(44, by - 19);
      }
      placed.push({ x: bx, y: by, w: tw, nm });
      ctx.fillStyle = alpha(PAL.cream, 0.88);
      ctx.beginPath(); ctx.roundRect(bx - tw / 2, by - 10, tw, 17, 8.5); ctx.fill();
      ctx.strokeStyle = alpha(PAL.ink, 0.16); ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = PAL.ink;
      ctx.fillText(nm, bx, by - 1);
    }
    ctx.restore();
  },
});

registerEcosystem('plazaLife', {
  drawAir(ctx, t, night, mix) {
    const pc = plazaCenter();
    if (mix < 0.15 || !onScreenX(pc.x, 8)) return;
    const s = cam.ks;
    ctx.save();
    ctx.globalAlpha = clamp(mix);
    for (let i = 0; i < 3; i++) {
      const px = pc.x + i * 1.65 + Math.sin(t * 0.45 + i * 2) * 0.5;
      const pz = pc.z + Math.cos(t * 0.35 + i * 1.7) * 0.35;
      const peck = Math.max(0, Math.sin(t * 3.8 + i * 2.1)) * 0.08 * s;
      const q = Pc(px, pz, 0);
      if (WORKSHOP) {
        const f = Math.cos(t * 0.45 + i * 2) >= 0 ? 1 : -1;   // facing the way it is walking
        ctx.save(); ctx.translate(q[0], q[1]); drawDove(ctx, s * 1.5, t, f, peck / s); ctx.restore();
        continue;
      }
      ctx.fillStyle = PAL.cream;
      ctx.beginPath(); ctx.ellipse(q[0], q[1] - s * 0.11, s * 0.13, s * 0.08, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(q[0] + (i % 2 ? 1 : -1) * s * 0.11, q[1] - s * 0.19 + peck, s * 0.06, 0, TAU); ctx.fill();
    }
    ctx.restore();
  },
});

registerEcosystem('marketLife', {
  drawAir(ctx, t, night, mix) {
    const mc = marketCenter();
    if (mix < 0.2 || !onScreenX(mc.x, 8)) return;
    ctx.save();
    ctx.globalAlpha = clamp(mix * 0.7);
    for (let i = 0; i < 8; i++) {
      const u = (t * 0.18 + i * 0.13) % 1;
      const mx = mc.x - 2.3 + (i % 4) * 1.45 + Math.sin(t * 1.3 + i) * 0.3;
      const q = Pc(mx, mc.z, 0.8 + u * 2.0);
      ctx.fillStyle = alpha(i % 2 ? PAL.gold : PAL.peach, 1 - u);
      ctx.beginPath(); ctx.arc(q[0], q[1], 1.6, 0, TAU); ctx.fill();
    }
    ctx.restore();
  },
});

registerEcosystem('gateLife', {
  drawAir(ctx, t, night, mix) {
    if (mix < 0.2) return;
    const gx = W?.GATE_X ?? 46.5;
    if (!onScreenX(gx, 6)) return;
    ctx.save();
    ctx.globalAlpha = clamp(mix * 0.75);
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.35 + i * 0.17) % 1;
      const q = Pc(gx - 0.5 + (i % 2), 0, 1.6 + u * 2.2);
      ctx.fillStyle = alpha(PAL.emberHot, 1 - u);
      ctx.beginPath(); ctx.arc(q[0] + Math.sin(t * 4 + i) * 2, q[1], 1.7 * (1 - u * 0.4), 0, TAU); ctx.fill();
    }
    ctx.restore();
  },
});

registerEcosystem('keepLife', {
  drawAir(ctx, t, night, mix) {
    if (mix < 0.2) return;
    const cx = W?.CORE_X ?? 4;
    const cz = W?.coreZ ? W.coreZ() : 0.6;
    if (!onScreenX(cx, 6)) return;
    ctx.save();
    ctx.globalAlpha = clamp(mix * 0.8);
    for (let i = 0; i < 6; i++) {
      const a = t * 0.9 + (i * TAU) / 6;
      const q = Pc(cx + Math.cos(a) * 1.8, cz + Math.sin(a) * 0.6, 2.6 + Math.sin(t * 1.5 + i) * 0.35);
      ctx.fillStyle = alpha(PAL.coreHot || PAL.core, 0.78);
      ctx.beginPath(); ctx.arc(q[0], q[1], 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
  },
});

export function drawFocusEcosystem(ctx, layer, t, night) {
  // Always draw pond koi subtly on normal view too; panning & zooming closer brings nearby ecosystems to life!
  if (layer === 'water') F.hits.length = 0;
  const explore = !F.activeId ? smooth(clamp((cam.zoom - 1.45) / 0.55)) : 0;
  for (const sp of FOCUS_SPOTS) {
    const eco = ECO_REGISTRY.get(sp.ecosystem);
    if (!eco) continue;
    let mix = sp.id === F.activeId ? F.mix : (sp.id === 'pond' ? 0.18 : 0);
    if (explore > 0 && (!sp.when || sp.when())) {
      const a = sp.anchor();
      if (a && inView(a[0], a[1], 7, 5)) mix = Math.max(mix, explore);
    }
    if (mix <= 0.01) continue;
    if (layer === 'water') eco.drawWater?.(ctx, t, night, mix);
    else if (layer === 'surface') eco.drawSurface?.(ctx, t, night, mix);
    else if (layer === 'air') eco.drawAir?.(ctx, t, night, mix);
  }
  if (layer === 'air') {
    if (F.activeId) { drawCritters(ctx, t, night, F.mix); drawFollowRing(ctx, t); }
    else if (explore > 0.2) {
      for (const sp of FOCUS_SPOTS) {
        if (sp.when && !sp.when()) continue;
        const a = sp.anchor();
        if (a && inView(a[0], a[1], 7, 5)) drawCrittersFor(sp.id, ctx, t, night, explore);
      }
    }
  }
}

// a followed resident wears a soft ring on the ground, so it stays easy to pick out in a crowd
function drawFollowRing(ctx, t) {
  const c = F.activeId === '__custom__' ? F.custom : null;
  if (!c?.ring || F.mix < 0.3) return;
  const a = (c.anchor || (() => [c.x, c.z, 0]))();
  const q = Pc(a[0], a[1], 0), s = cam.ks, top = cam.view === 'top';
  const r = s * 0.5 * (1 + Math.sin(t * 2.2) * 0.05);
  ctx.save();
  ctx.strokeStyle = alpha(PAL.cream, 0.5 * clamp(F.mix)); ctx.lineWidth = Math.max(1, s * 0.05);
  ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * (top ? 0.65 : 0.34), 0, 0, TAU); ctx.stroke();
  ctx.restore();
}

export function drawFocusOverlay(ctx, t) {
  if (F.mix <= 0.03) return;
  const eMix = smooth(clamp(F.mix));
  if (F.custom?.holdFrame) return;
  // Soft storybook vignette border around focused view
  ctx.save();
  const rInner = Math.min(cam.W, cam.H) * 0.34;
  const rOuter = Math.max(cam.W, cam.H) * 0.74;
  const vg = ctx.createRadialGradient(cam.W / 2, cam.H / 2, rInner, cam.W / 2, cam.H / 2, rOuter);
  vg.addColorStop(0, 'rgba(70,55,79,0)');
  vg.addColorStop(1, alpha(PAL.ink, 0.24 * eMix));
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, cam.W, cam.H);
  // Subtle rounded inner frame line
  ctx.strokeStyle = alpha(PAL.cream, 0.28 * eMix);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(4, 4, cam.W - 8, cam.H - 8, 12);
  ctx.stroke();
  ctx.restore();

  const sp = getFocusSpot(F.activeId || F.lastId);
  const eco = sp && ECO_REGISTRY.get(sp.ecosystem);
  eco?.drawOverlay?.(ctx, t, F.mix);
}

export function hitTestFocus(sx, sy) {
  if (!F.hits.length) return null;
  if (!F.activeId && cam.zoom < 1.55) return null;
  if (F.activeId && F.mix < 0.35) return null;
  for (let i = F.hits.length - 1; i >= 0; i--) {
    const h = F.hits[i];
    if (sx >= h.x0 && sx <= h.x1 && sy >= h.y0 && sy <= h.y1) return h;
  }
  return null;
}

export function interactFocus(hit) {
  if (!hit || hit.kind !== 'focusEco') return false;
  if (hit.ref.startsWith('crit:')) {
    const c = critterHit(hit.ref.slice(5));
    if (!c) return false;
    reactCritter(c.id);
    const tt = performance.now() / 1000;
    const pos = c.pos(tt, { t: tt, night: 0, day: W?.S?.day ?? 0.5 }, stOf(c.id)) || [0, 0, 0];
    const first = discover(c.id, pos);
    if (!first) W?.toast?.(tr('note.' + c.id + '.again'), 'moment');
    c.onTap?.(pos, first);
    sfx('pop');
    return true;
  }
  if (hit.ref === 'pond:frog') {
    discover('pond.frog', [POND_POS.x - 1.62, POND_POS.z + 0.28, 0.4]);
    F.frogHop = 0.55;
    F.ripples.push({ x: POND_POS.x - 1.62, z: POND_POS.z + 0.28, t: 0, life: 1.4, maxR: 1.25 });
    W?.burst?.(POND_POS.x - 1.62, POND_POS.z + 0.28, 0.6, 8, 'spark', PAL.sage);
    W?.toast?.(tr('focus.pond.splash'), 'moment');
    sfx('pop');
    return true;
  }
  if (hit.ref === 'pasture:butterfly') {
    discover('meadow.butterfly', [18.6, -3.8, 1.0]);
    const bp = W?.siteAt?.('barn') || { x: 19.4, z: -4.8 };
    F.butterBurst = 1.3;
    W?.burst?.(bp.x - 1.2, bp.z + 1.0, 1.0, 9, 'spark', PAL.gold);
    W?.toast?.(tr('focus.pasture.flutter'), 'moment');
    sfx('coin');
    return true;
  }
  return false;
}


// ------------------------------------------------------------------ field notes (quiet discoveries worth a second look)
// Every place hides a few small things. They are never required and never run out of patience: each is found once,
// pays a tiny gift once, and finishing a place adds a lasting touch to it. Saved as S.notes (derived defaults, old saves fine).
const DISCOVERIES = [];   // { id, spot }
export function registerDiscovery(spot, id) { if (!DISCOVERIES.some((d) => d.id === id)) DISCOVERIES.push({ id, spot }); }
export function notesState() {
  const S = W?.S;
  if (!S) return { found: {}, done: {}, seen: {} };
  const n = (S.notes ||= {});
  n.found ||= {}; n.done ||= {}; n.seen ||= {};
  return n;
}
export const foundIn = (spot) => DISCOVERIES.filter((d) => d.spot === spot && notesState().found[d.id]).length;
export const totalIn = (spot) => DISCOVERIES.filter((d) => d.spot === spot).length;
export const isFound = (id) => !!notesState().found[id];
export const placeComplete = (spot) => !!notesState().done[spot];
function seeSpot(id) { const n = notesState(); n.seen[id] = (n.seen[id] || 0) + 1; }
export function discover(id, at) {
  const d = DISCOVERIES.find((x) => x.id === id);
  const n = notesState();
  if (!d || n.found[id]) return false;
  n.found[id] = Date.now();
  W?.toast?.(tr('focus.found', { name: tr('note.' + id), a: foundIn(d.spot), b: totalIn(d.spot) }), 'moment', tr('note.' + id + '.d'));
  if (at) { W?.burst?.(at[0], at[1], at[2] ?? 0.8, 10, 'spark', PAL.gold); W?.earn?.('gold', 12, at[0], at[1], (at[2] ?? 0.8) + 0.8); }
  if (foundIn(d.spot) >= totalIn(d.spot) && !n.done[d.spot]) {
    n.done[d.spot] = Date.now();
    setTimeout(() => {
      W?.toast?.(tr('focus.complete', { place: tr('focus.' + d.spot) }), 'elite', tr('focus.complete.sub'));
      W?.earn?.('gold', 90, at?.[0] ?? 20, at?.[1] ?? 0, 2);
      sfx('build');
    }, 1800);
  }
  sfx('coin');
  changed();
  return true;
}

// ------------------------------------------------------------------ "look here": gentle suggestions
// Something notable happens (a visitor arrives, an expedition returns, a rift opens): a small chip offers to show it.
// It never moves the camera by itself; it fades after a while; accepting it eases the view over and hands it back when done.
const SUG = { cur: null };
export function suggestFocus(sg) {
  if (!sg?.id || !W) return;
  if (SUG.cur && SUG.cur.id === sg.id) return;
  if (F.activeId === '__custom__' && F.custom?.id === 'sug:' + sg.id) return;
  if (SUG.cur && (SUG.cur.pri || 1) > (sg.pri || 1) && SUG.cur.t < SUG.cur.ttl - 4) return;
  SUG.cur = { pri: 1, ttl: 24, ...sg, t: 0 };
  // text given as a function is read each time it is shown, so a prompt that is still waiting follows a language change
  for (const k of ['label', 'sub']) if (typeof sg[k] === 'function') Object.defineProperty(SUG.cur, k, { get: sg[k], enumerable: true, configurable: true });
  changed();
}
export const currentSuggestion = () => SUG.cur;
export function spotActivity(spotId) {
  if (!W?.S) return false;
  if (SUG.cur?.spot === spotId) return true;
  if (spotId === 'plaza' && W.S.celeb?.active && W.S.t < W.S.celeb.active.until) return true;
  if (spotId === 'market' && W.currentCaravan?.()) return true;
  if (spotId === 'gate' && ((W.live?.enemies?.some((e) => e.hp > 0)) || (W.S.adv?.justReturned > 0))) return true;
  const g = W.currentGuest?.();
  if (g) {
    const sp = getFocusSpot(spotId);
    if (sp && Math.abs(sp.anchor()[0] - g.x) < 7) return true;
  }
  return false;
}
export function dismissSuggestion() { if (SUG.cur) { SUG.cur = null; changed(); } }
export function acceptSuggestion() {
  const sg = SUG.cur;
  if (!sg) return false;
  SUG.cur = null;
  const spot = sg.spot && getFocusSpot(sg.spot);
  if (spot && !(spot.when && !spot.when())) setFocusSpot(sg.spot);
  else if (sg.anchor) focusWorldTarget({ id: 'sug:' + sg.id, anchor: sg.anchor, get label() { return sg.label; }, get desc() { return sg.sub || ''; }, zoom: sg.zoom || 2.1, half: sg.half, rise: sg.rise, alive: sg.alive, ring: sg.ring, subject: sg.subject, frameX: sg.frameX });
  else { changed(); return false; }
  sg.onAccept?.();
  return true;
}

// ------------------------------------------------------------------ critters: small things that live at a place
// Registered per place, drawn only while that place is in focus, each findable once.
const CRITTERS = new Map();
export function registerCritters(spot, defs) { CRITTERS.set(spot, defs); for (const d of defs) registerDiscovery(spot, d.id); }
// every critter of every place, for the Lab's contact sheet
export const allCritters = () => [...CRITTERS.values()].flat();
export const focusMix = () => F.mix;
export const focusZoom = () => F.zoom;
export function critterHit(id) {
  const cur = CRITTERS.get(F.activeId)?.find((c) => c.id === id);
  if (cur) return cur;
  for (const list of CRITTERS.values()) {
    const found = list.find((c) => c.id === id);
    if (found) return found;
  }
  return null;
}
const CST = new Map();   // per-critter animation state
const stOf = (id) => CST.get(id) || (CST.set(id, { react: 0 }), CST.get(id));
function drawCritters(ctx, t, night, mix) {
  drawCrittersFor(F.activeId, ctx, t, night, mix);
}
function drawCrittersFor(spotId, ctx, t, night, mix) {
  const list = CRITTERS.get(spotId);
  if (!list || mix < 0.25) return;
  const s = cam.ks, top = cam.view === 'top';
  const env = { t, night, day: W?.S?.day ?? 0.5, winter: !!W?.winter?.(), top };
  for (const c of list) {
    if (c.when && !c.when(env)) continue;
    const st = stOf(c.id);
    if (st.react > 0) st.react = Math.max(0, st.react - 1 / 60);
    const pos = c.pos(t, env, st);
    if (!pos) continue;
    const q = Pc(pos[0], pos[1], pos[2] || 0);
    // Workshop Ink draws each one as a small model of its own (workshop-critters.js), a little larger so it can be named
    const art = WORKSHOP ? CRITTER_ART[c.id] : null;
    const u = s * (c.size || 1) * (top ? 0.9 : 1) * 1.7 * (art ? art.k : 1);   // small things, but readable at a glance in a thin strip
    ctx.save();
    ctx.globalAlpha = clamp(mix);
    ctx.translate(q[0], q[1]);
    if (art) drawCritterArt(art, ctx, u, t, st, env); else c.draw(ctx, u, t, st, env);
    ctx.restore();
    if (!isFound(c.id) && mix > 0.5) {
      // a faint twinkle where something has not been noticed yet: a nudge to look, never a marker or a tutorial
      const tw = 0.5 + 0.5 * Math.sin(t * 2.6 + c.id.length * 1.7);
      const r = Math.max(1.2, s * 0.06) * (0.7 + tw * 0.6), tx = q[0], ty = q[1] - u * 0.5;
      ctx.save(); ctx.globalAlpha = clamp(mix) * (0.25 + tw * 0.5); ctx.fillStyle = PAL.cream;
      ctx.beginPath(); ctx.moveTo(tx, ty - r * 2); ctx.lineTo(tx + r * 0.5, ty - r * 0.5); ctx.lineTo(tx + r * 2, ty); ctx.lineTo(tx + r * 0.5, ty + r * 0.5);
      ctx.lineTo(tx, ty + r * 2); ctx.lineTo(tx - r * 0.5, ty + r * 0.5); ctx.lineTo(tx - r * 2, ty); ctx.lineTo(tx - r * 0.5, ty - r * 0.5); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    if (mix > 0.45) addEcoHit(q[0], q[1] - u * 0.15, Math.max(11, u * (c.hit || 0.55)), 'focusEco', 'crit:' + c.id, tr('note.' + c.id));
  }
}
export function reactCritter(id) { stOf(id).react = 1.2; }

registerDiscovery('pond', 'pond.frog'); registerDiscovery('pasture', 'meadow.butterfly');

export const focusDebug = {
  FOCUS_SPOTS,
  registerFocusSpot,
  registerEcosystem,
  get active() { return F.activeId; },
  get zoom() { return F.zoom; },
  set: setFocusSpot,
  toggle: toggleFocusSpot,
  cycle: cycleFocusSpot,
  suggest: suggestFocus,
  notes: notesState,
  hits: () => F.hits.map((h) => ({ ref: h.ref, x: Math.round((h.x0 + h.x1) / 2), y: Math.round((h.y0 + h.y1) / 2) })),
};
