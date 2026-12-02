// Extensible Point-Focus & Local Area Inspection System.
// Provides smooth framed camera focus on notable kingdom areas plus lightweight
// local ecosystems (pond koi & frog, pasture butterflies & name tags, plaza doves, etc.).
// Future updates can register new spots or richer ecosystems via registerFocusSpot / registerEcosystem.
import { cam, Pc, onScreenX, topShoreZ } from './cam.js';
import { PAL, alpha, mixHex, shade, tint, clamp, lerp, smooth, TAU } from './util.js';
import { t as tr } from './i18n.js';
import { sfx } from './audio.js';
import './focus-text.js';

let W = null; // bound { S, live, GATE_X, CORE_X, coreZ, toast, burst, roadZ, ensureFarm, animalName }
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
    zoom: { side: 2.35, top: 1.95, showcase: 2.2 },
    ecosystem: 'pondLife',
  },
  {
    id: 'pasture',
    labelKey: 'focus.pasture',
    descKey: 'focus.pasture.d',
    anchor: () => [20.5, -3.9, 0.45],
    zoom: { side: 2.15, top: 1.85, showcase: 2.05 },
    ecosystem: 'meadowLife',
  },
  {
    id: 'plaza',
    labelKey: 'focus.plaza',
    descKey: 'focus.plaza.d',
    anchor: () => [22.8, -1.2, 0.85],
    zoom: { side: 2.1, top: 1.85, showcase: 2.0 },
    ecosystem: 'plazaLife',
  },
  {
    id: 'market',
    labelKey: 'focus.market',
    descKey: 'focus.market.d',
    anchor: () => [28.5, 1.4, 0.8],
    zoom: { side: 2.1, top: 1.85, showcase: 2.0 },
    ecosystem: 'marketLife',
  },
  {
    id: 'gate',
    labelKey: 'focus.gate',
    descKey: 'focus.gate.d',
    anchor: () => [W?.GATE_X ?? 46.5, 0.0, 1.1],
    zoom: { side: 2.1, top: 1.85, showcase: 2.0 },
    ecosystem: 'gateLife',
  },
  {
    id: 'keep',
    labelKey: 'focus.keep',
    descKey: 'focus.keep.d',
    anchor: () => [(W?.CORE_X ?? 4) + 1.4, W?.coreZ ? W.coreZ() : 0.6, 2.2],
    zoom: { side: 2.05, top: 1.85, showcase: 2.0 },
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

// ------------------------------------------------------------------ state & smooth camera math
const F = {
  activeId: null,
  lastId: 'pond',
  custom: null,     // optional { id, x, z, y, anchor, label, desc, zoom } for keepsakes / transient jumps
  mix: 0,           // 0 = normal view, 1 = full focus
  zoom: 1,
  curX: 0,
  curY: 0,
  cx: 0,
  cy: 0,
  inited: false,
  hits: [],         // screen-space ecosystem hit targets
  ripples: [],      // pond ripples: { x, z, t, life, maxR }
  frogHop: 0,
  butterBurst: 0,
};

export function isFocused() { return !!F.activeId; }
export function activeFocusId() { return F.activeId; }
export function activeCustomFocus() { return F.activeId === '__custom__' ? F.custom : null; }
export function lastFocusId() { return F.lastId; }
function activeTarget() {
  if (F.activeId === '__custom__' && F.custom) {
    return {
      id: '__custom__',
      anchor: F.custom.anchor || (() => [F.custom.x, F.custom.z, F.custom.y || 0.6]),
      zoom: F.custom.zoom,
      ecosystem: null,
    };
  }
  return getFocusSpot(F.activeId || F.lastId);
}
export function focusWorldX() {
  if (!F.activeId) return null;
  const sp = activeTarget();
  return sp ? sp.anchor()[0] : null;
}

export function setFocusSpot(id) {
  if (!id) {
    F.activeId = null;
    F.custom = null;
    return false;
  }
  const sp = getFocusSpot(id);
  if (!sp) return false;
  F.custom = null;
  F.activeId = sp.id;
  F.lastId = sp.id;
  if (!F.inited) {
    const [wx, wz, wy] = sp.anchor();
    const p = Pc(wx, wz, wy);
    F.curX = p[0]; F.curY = p[1];
    F.inited = true;
  }
  return true;
}

export function focusWorldTarget(target) {
  if (!target) return setFocusSpot(null);
  F.custom = target;
  F.activeId = '__custom__';
  const anchor = target.anchor || (() => [target.x, target.z, target.y || 0.6]);
  if (!F.inited) {
    const [wx, wz, wy] = anchor();
    const p = Pc(wx, wz, wy);
    F.curX = p[0]; F.curY = p[1];
    F.inited = true;
  }
  return true;
}

export function toggleFocusSpot(id) {
  if (F.activeId && (!id || F.activeId === id)) return setFocusSpot(null), false;
  return setFocusSpot(id || F.lastId || 'pond');
}

export function cycleFocusSpot(step = 1) {
  if (F.activeId === '__custom__') return setFocusSpot(FOCUS_SPOTS[step >= 0 ? 0 : FOCUS_SPOTS.length - 1].id);
  const curIdx = FOCUS_SPOTS.findIndex((s) => s.id === (F.activeId || F.lastId));
  const nextIdx = ((curIdx < 0 ? 0 : curIdx) + step + FOCUS_SPOTS.length) % FOCUS_SPOTS.length;
  return setFocusSpot(FOCUS_SPOTS[nextIdx].id);
}

function targetZoomFor(sp) {
  if (!sp) return 1;
  const key = cam.view === 'top' ? 'top' : cam.showcase ? 'showcase' : 'side';
  const base = typeof sp.zoom === 'number' ? sp.zoom : (sp.zoom?.[key] || 2.05);
  const minDim = Math.min(cam.W, cam.H);
  return clamp(base * (minDim < 170 ? 0.88 : 1), 1.45, 2.5);
}

export function updateFocus(dt) {
  const want = F.activeId ? 1 : 0;
  const rate = want ? 5.5 : 6.5;
  F.mix = lerp(F.mix, want, 1 - Math.exp(-dt * rate));
  if (!want && F.mix < 0.008) F.mix = 0;

  if (F.frogHop > 0) F.frogHop = Math.max(0, F.frogHop - dt);
  if (F.butterBurst > 0) F.butterBurst = Math.max(0, F.butterBurst - dt);
  for (let i = F.ripples.length - 1; i >= 0; i--) {
    F.ripples[i].t += dt;
    if (F.ripples[i].t >= F.ripples[i].life) F.ripples.splice(i, 1);
  }

  const sp = activeTarget();
  const tZoom = F.activeId ? targetZoomFor(sp) : 1;
  const eMix = smooth(clamp(F.mix));
  F.zoom = F.mix <= 0.001 ? 1 : lerp(1, tZoom, eMix);

  if (sp && F.mix > 0.001) {
    const [wx, wz, wy] = sp.anchor();
    const p = Pc(wx, wz, wy);
    if (!F.inited) { F.curX = p[0]; F.curY = p[1]; F.inited = true; }
    else {
      const k = 1 - Math.exp(-dt * 7.5);
      F.curX = lerp(F.curX, p[0], k);
      F.curY = lerp(F.curY, p[1], k);
    }
    const halfW = cam.W / (2 * F.zoom);
    const halfH = cam.H / (2 * F.zoom);
    F.cx = clamp(F.curX, halfW, cam.W - halfW);
    F.cy = clamp(F.curY, halfH, cam.H - halfH);
  } else {
    F.cx = cam.W / 2;
    F.cy = cam.H / 2;
    F.inited = false;
  }
}

export function applyFocusTransform(ctx) {
  if (F.zoom <= 1.001) return false;
  ctx.translate(cam.W / 2, cam.H / 2);
  ctx.scale(F.zoom, F.zoom);
  ctx.translate(-F.cx, -F.cy);
  return true;
}

export function screenToScene(sx, sy) {
  if (F.zoom <= 1.001) return [sx, sy];
  return [F.cx + (sx - cam.W / 2) / F.zoom, F.cy + (sy - cam.H / 2) / F.zoom];
}

export function sceneToScreen(sx, sy) {
  if (F.zoom <= 1.001) return [sx, sy];
  return [cam.W / 2 + (sx - F.cx) * F.zoom, cam.H / 2 + (sy - F.cy) * F.zoom];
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
  const p = sceneToScreen(sx, sy);
  const sr = r * F.zoom;
  F.hits.push({ x0: p[0] - sr, y0: p[1] - sr, x1: p[0] + sr, y1: p[1] + sr, kind, ref, label });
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
    ctx.fillStyle = '#5f9c63';
    ctx.beginPath(); ctx.ellipse(0, -fsz * 0.35, fsz * 0.95, fsz * 0.65, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d8e8a8';
    ctx.beginPath(); ctx.ellipse(fsz * 0.18, -fsz * 0.18, fsz * 0.45, fsz * 0.3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6eb472';
    ctx.beginPath(); ctx.arc(-fsz * 0.24, -fsz * 0.88, fsz * 0.28, 0, TAU); ctx.arc(fsz * 0.28, -fsz * 0.88, fsz * 0.28, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.ink;
    ctx.beginPath(); ctx.arc(-fsz * 0.2, -fsz * 0.9, fsz * 0.11, 0, TAU); ctx.arc(fsz * 0.32, -fsz * 0.9, fsz * 0.11, 0, TAU); ctx.fill();
    ctx.restore();
    if (F.activeId === 'pond' && mix > 0.45) {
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

registerEcosystem('meadowLife', {
  drawAir(ctx, t, night, mix) {
    if (mix < 0.12 || !onScreenX(21, 10)) return;
    const s = cam.ks;
    const boost = F.butterBurst > 0 ? 1 + F.butterBurst * 0.9 : 1;
    ctx.save();
    ctx.globalAlpha = clamp(mix);
    for (let i = 0; i < BUTTERFLIES.length; i++) {
      const b = BUTTERFLIES[i];
      const bx = b.bx + Math.sin(t * b.sp + b.ph) * 1.4;
      const bz = b.bz + Math.cos(t * b.sp * 1.3 + b.ph) * 0.6;
      const by = 0.85 + Math.sin(t * 2.2 * boost + b.ph) * 0.25 + (F.butterBurst > 0 ? F.butterBurst * 0.45 : 0);
      const q = Pc(bx, bz, by);
      const flap = Math.abs(Math.sin(t * 10 * boost + b.ph));
      const w = s * 0.16;
      ctx.save();
      ctx.translate(q[0], q[1]);
      ctx.fillStyle = b.col;
      ctx.beginPath();
      ctx.ellipse(-w * 0.35 * flap, -w * 0.2, w * 0.52 * flap + 0.5, w * 0.42, -0.3, 0, TAU);
      ctx.ellipse(w * 0.35 * flap, -w * 0.2, w * 0.52 * flap + 0.5, w * 0.42, 0.3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = alpha(PAL.ink, 0.55);
      ctx.fillRect(-0.5, -w * 0.4, 1, w * 0.7);
      ctx.restore();
      if (F.activeId === 'pasture' && i === 1 && mix > 0.45) {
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
    if (mix < 0.15 || !onScreenX(22.8, 8)) return;
    const s = cam.ks;
    ctx.save();
    ctx.globalAlpha = clamp(mix);
    for (let i = 0; i < 3; i++) {
      const px = 21.0 + i * 1.65 + Math.sin(t * 0.45 + i * 2) * 0.5;
      const pz = -1.1 + Math.cos(t * 0.35 + i * 1.7) * 0.35;
      const peck = Math.max(0, Math.sin(t * 3.8 + i * 2.1)) * 0.08 * s;
      const q = Pc(px, pz, 0);
      ctx.fillStyle = PAL.cream;
      ctx.beginPath(); ctx.ellipse(q[0], q[1] - s * 0.11, s * 0.13, s * 0.08, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(q[0] + (i % 2 ? 1 : -1) * s * 0.11, q[1] - s * 0.19 + peck, s * 0.06, 0, TAU); ctx.fill();
    }
    ctx.restore();
  },
});

registerEcosystem('marketLife', {
  drawAir(ctx, t, night, mix) {
    if (mix < 0.2 || !onScreenX(28.5, 8)) return;
    ctx.save();
    ctx.globalAlpha = clamp(mix * 0.7);
    for (let i = 0; i < 8; i++) {
      const u = (t * 0.18 + i * 0.13) % 1;
      const mx = 26.2 + (i % 4) * 1.45 + Math.sin(t * 1.3 + i) * 0.3;
      const q = Pc(mx, 1.3, 0.8 + u * 2.0);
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
  // Always draw pond koi subtly on normal view too, enriched cleanly when focused!
  if (layer === 'water') F.hits.length = 0;
  for (const sp of FOCUS_SPOTS) {
    const eco = ECO_REGISTRY.get(sp.ecosystem);
    if (!eco) continue;
    const mix = sp.id === F.activeId ? F.mix : (sp.id === 'pond' ? 0.18 : 0);
    if (mix <= 0.01) continue;
    if (layer === 'water') eco.drawWater?.(ctx, t, night, mix);
    else if (layer === 'surface') eco.drawSurface?.(ctx, t, night, mix);
    else if (layer === 'air') eco.drawAir?.(ctx, t, night, mix);
  }
}

export function drawFocusOverlay(ctx, t) {
  if (F.mix <= 0.03) return;
  const eMix = smooth(clamp(F.mix));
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
  if (F.mix < 0.35 || !F.activeId) return null;
  for (let i = F.hits.length - 1; i >= 0; i--) {
    const h = F.hits[i];
    if (sx >= h.x0 && sx <= h.x1 && sy >= h.y0 && sy <= h.y1) return h;
  }
  return null;
}

export function interactFocus(hit) {
  if (!hit || hit.kind !== 'focusEco') return false;
  if (hit.ref === 'pond:frog') {
    F.frogHop = 0.55;
    F.ripples.push({ x: POND_POS.x - 1.62, z: POND_POS.z + 0.28, t: 0, life: 1.4, maxR: 1.25 });
    W?.burst?.(POND_POS.x - 1.62, POND_POS.z + 0.28, 0.6, 8, 'spark', PAL.sage);
    W?.toast?.(tr('focus.pond.splash'), 'moment');
    sfx('pop');
    return true;
  }
  if (hit.ref === 'pasture:butterfly') {
    F.butterBurst = 1.3;
    W?.burst?.(18.6, -3.8, 1.0, 9, 'spark', PAL.gold);
    W?.toast?.(tr('focus.pasture.flutter'), 'moment');
    sfx('coin');
    return true;
  }
  return false;
}

export const focusDebug = {
  FOCUS_SPOTS,
  registerFocusSpot,
  registerEcosystem,
  get active() { return F.activeId; },
  get zoom() { return F.zoom; },
  set: setFocusSpot,
  toggle: toggleFocusSpot,
  cycle: cycleFocusSpot,
};
