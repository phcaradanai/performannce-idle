// Camera: one persistent world (x = along the kingdom road, z = depth across it,
// y = height) projected either as an upright side view (top/bottom screen edges)
// or as an angled bird's-eye view (left/right screen edges).
import { clamp, lerp } from './util.js';

export const LANE = { min: -2, max: 101 };
export const ZMAX = 6.5;
export const TOP_Z_MIN = -6.2;
export const TOP_Z_MAX = 7.4;
export const TOP_Z_CENTER = (TOP_Z_MIN + TOP_Z_MAX) / 2;

export function topShoreZ(x) {
  return 4.65 + 0.22 * Math.sin(x * 0.085) + 0.12 * Math.cos(x * 0.17);
}

export const cam = {
  view: 'side',       // 'side' | 'top'
  edge: 'bottom',     // 'bottom' | 'top' | 'left' | 'right' | 'showcase'
  W: 1200, H: 240, dpr: 1,
  k: 12,              // px per unit along the lane
  kz: 12,             // px per unit across depth (top view)
  ks: 12,             // sprite px per unit
  depthF: 0.22,       // side view: how much depth lifts things up the screen
  camX: 50, targetX: 50,
  groundY: 160, baseY: 900,
  showcase: false,
  mirror: false,      // right edge mirrors depth so the road hugs the screen edge
  shake: 0,
  sx: 0, sy: 0,       // shake offset
};

export function configure(view, W, H, dpr, showcase = false, mirror = false, edge = 'bottom') {
  cam.view = view; cam.edge = edge; cam.W = W; cam.H = H; cam.dpr = dpr; cam.showcase = showcase; cam.mirror = mirror;
  if (view === 'side') {
    const fit = W / 104;
    cam.k = showcase ? Math.max(fit, H / 25) : fit;
    cam.ks = Math.min(cam.k, H / 16.7);
    // depth band scales with strip height so the diorama fills the strip
    cam.depthF = Math.min(showcase ? 0.34 : 0.42, H * 0.32 / (2 * ZMAX * cam.k));
    cam.groundY = showcase ? H * 0.70 : H * 0.66;
    cam.camX = cam.targetX = 50;
    clampCam();
  } else {
    const head = Math.min(H * 0.28, Math.max(144, W * 0.55));
    const foot = Math.min(H * 0.14, Math.max(35, W * 0.23));
    cam.k = (H - foot - head) / LANE.max;
    cam.kz = Math.max(1, (W - 14) / (TOP_Z_MAX - TOP_Z_MIN));
    cam.ks = Math.min(cam.kz * 0.76, cam.k * 1.85);
    cam.baseY = H - foot;
  }
}

// The event route winds across the grassy crown of a natural foreground cliff overlooking the kingdom.
// Kept continuous (unclamped u) beyond both screen edges so characters and vehicles enter and exit seamlessly.
export function foregroundY(u) {
  if (cam.view === 'top') {
    const verge = Math.max(24, (cam.H - cam.baseY) * 0.50);
    return cam.H - verge * (1.0 + 0.055 * Math.sin(u * 4.2 - 0.35) + 0.025 * Math.cos(u * 7.8));
  }
  const f = cam.edge === 'top' ? 0.145 : cam.showcase ? 0.145 : 0.165;
  const verge = cam.H * f;
  return cam.H - verge * (1.02 + 0.065 * Math.sin(u * 4.8 - 0.55) + 0.03 * Math.cos(u * 9.2 + 0.4));
}

export function visibleSpan() {
  return cam.view === 'side' ? cam.W / cam.k : 102;
}

function clampCam() {
  const half = cam.W / cam.k / 2;
  const lo = LANE.min + half, hi = LANE.max - half;
  cam.camX = lo > hi ? 50 : clamp(cam.camX, lo, hi);
}

export function updateCam(dt) {
  if (cam.view === 'side' && cam.showcase) {
    cam.camX = lerp(cam.camX, cam.targetX, 1 - Math.exp(-dt * 0.9));
    clampCam();
  }
  if (cam.shake > 0) {
    cam.shake = Math.max(0, cam.shake - dt * 2.5);
    const m = cam.shake * cam.shake * 6;
    cam.sx = (Math.random() - 0.5) * m;
    cam.sy = (Math.random() - 0.5) * m;
  } else { cam.sx = cam.sy = 0; }
}

// world -> screen (CSS px). Returns a reused array: copy if you keep it.
const out = [0, 0];
export function P(x, z, y = 0) {
  if (cam.view === 'side') {
    out[0] = cam.W / 2 + (x - cam.camX) * cam.k + cam.sx;
    out[1] = cam.groundY - z * cam.k * cam.depthF - y * cam.ks + cam.sy;
  } else {
    const zz = (z - TOP_Z_CENTER) * (cam.mirror ? -1 : 1);
    out[0] = cam.W / 2 + zz * cam.kz + cam.sx;
    out[1] = cam.baseY - x * cam.k - y * cam.ks * 0.8 + cam.sy;
  }
  return out;
}
export function Pc(x, z, y = 0) { const p = P(x, z, y); return [p[0], p[1]]; }

export function screenToWorld(sx, sy) {
  if (cam.view === 'side') {
    const x = cam.camX + (sx - cam.sx - cam.W / 2) / Math.max(0.01, cam.k);
    const z = (cam.groundY + cam.sy - sy) / Math.max(0.01, cam.k * cam.depthF);
    return [x, z];
  }
  const zz = ((sx - cam.sx - cam.W / 2) / Math.max(0.01, cam.kz)) * (cam.mirror ? -1 : 1);
  const z = TOP_Z_CENTER + zz;
  const x = (cam.baseY + cam.sy - sy) / Math.max(0.01, cam.k);
  return [x, z];
}

// sort key: draw far things first
export function depthKey(x, z) {
  return cam.view === 'side' ? -z * 10 + x * 0.001 : -x * 10 + (cam.mirror ? z : -z) * 0.001;
}

// Is a world x inside the visible span (with margin, in units)?
export function onScreenX(x, m = 6) {
  if (cam.view !== 'side') return true;
  const half = cam.W / cam.k / 2 + m;
  return Math.abs(x - cam.camX) < half;
}
