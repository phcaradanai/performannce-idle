// Camera: one persistent world (x = along the kingdom road, z = depth across it,
// y = height) projected either as an upright side view (top/bottom screen edges)
// or as an angled bird's-eye view (left/right screen edges).
import { clamp, lerp } from './util.js';

export const LANE = { min: -1, max: 101 };
export const ZMAX = 6.5;

export const cam = {
  view: 'side',       // 'side' | 'top'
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

export function configure(view, W, H, dpr, showcase = false, mirror = false) {
  cam.view = view; cam.W = W; cam.H = H; cam.dpr = dpr; cam.showcase = showcase; cam.mirror = mirror;
  if (view === 'side') {
    const fit = W / 104;
    cam.k = showcase ? Math.max(fit, H / 25) : fit;
    cam.ks = cam.k;
    // depth band scales with strip height so the diorama fills the strip
    cam.depthF = showcase ? 0.34 : Math.min(0.42, Math.max(0.22, (H * 0.3) / (13 * cam.k)));
    cam.groundY = showcase ? H * 0.70 : H * 0.63;
    cam.camX = cam.targetX = 50;
    clampCam();
  } else {
    cam.k = (H - 22 - 92) / 101;   // leave headroom for the HUD above the Rift
    cam.kz = (W - 24) / (2 * ZMAX);
    cam.ks = Math.min(cam.kz * 0.82, cam.k * 1.9);
    cam.baseY = H - 22;
  }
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
    const zz = cam.mirror ? -z : z;
    out[0] = cam.W / 2 + zz * cam.kz + cam.sx;
    out[1] = cam.baseY - x * cam.k - y * cam.ks * 0.8 + cam.sy;
  }
  return out;
}
export function Pc(x, z, y = 0) { const p = P(x, z, y); return [p[0], p[1]]; }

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
