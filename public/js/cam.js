// Camera: one persistent world (x = along the kingdom road, z = depth across it,
// y = height) projected from the overlook. Vertical docks turn the view to
// look along the valley, with the castle at the foot of the frame.
import { clamp } from './util.js';
import { IW } from './artdir.js';

export const LANE = { min: -2, max: 101 };
export const ZMAX = 6.5;
export const TOP_Z_MIN = -6.2;
export const TOP_Z_MAX = 7.4;
export const TOP_Z_CENTER = (TOP_Z_MIN + TOP_Z_MAX) / 2;
// Inkwell's camera stands a little lower and nearer: rows recede more steeply in the strip, and from above the near
// town opens up while the far wilds and the Rift fall away toward the horizon.
const PERSP_SIDE = IW ? 0.034 : 0.024;
const PERSP_TOP = IW ? 0.0098 : 0.0052;
// where the side view's rows converge, as a fraction of the width: Inkwell puts it on the golden section (38.2 %),
// where the windmill stands, so the road, the rooflines and the receding rows all lead there
export const VANISH = IW ? 0.382 : 0.5;

function topProjectX(x) {
  return (x * (1 + PERSP_TOP * LANE.max)) / (1 + PERSP_TOP * Math.max(-45, x));
}
function topUnprojectX(d) {
  return d / Math.max(0.15, 1 + PERSP_TOP * (LANE.max - d));
}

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
  camX: 50,
  vx: 0.5,            // side view: screen fraction where the rows converge (the camera's look-at)
  groundY: 160, baseY: 900,
  pitch: 0,          // vertical dock: cross-valley slope in the image
  showcase: false,
  mirror: false,      // right edge mirrors depth so the road hugs the screen edge
  shake: 0,
  sx: 0, sy: 0,       // shake offset
};

export function configure(view, W, H, dpr, showcase = false, mirror = false, edge = 'bottom') {
  cam.view = view; cam.edge = edge; cam.W = W; cam.H = H; cam.dpr = dpr; cam.showcase = showcase; cam.mirror = mirror;
  if (view === 'side') {
    cam.k = W / 108;
    const skylineRoom = 16.7 + 3.3 * clamp((W / H - 8) / 4);
    cam.ks = Math.min(showcase ? clamp(H / 45, cam.k, cam.k * 1.38) : cam.k, H / skylineRoom);
    // The town sits below a wide receding mountain horizon and above the near
    // hillside overlook, with open floor depth between front and back rows.
    cam.depthF = H * (showcase ? 0.0265 : 0.0245) / cam.k * (IW ? 1.1 : 1);
    cam.groundY = H * (showcase ? 0.565 : IW ? 0.57 : 0.555);
    // the same world span stays in frame; only the point the rows converge on moves to the golden section
    cam.vx = showcase ? 0.5 : VANISH;
    cam.camX = 50 - (0.5 - cam.vx) * W / cam.k;
  } else {
    const head = Math.min(H * 0.27, Math.max(132, W * 0.48));
    const foot = Math.min(H * 0.21, Math.max(W * 0.30, H * 0.115));
    cam.k = (H - foot - head) / LANE.max;
    cam.kz = Math.max(1, (W - 14) / (TOP_Z_MAX - TOP_Z_MIN));
    cam.ks = Math.min(cam.kz * 0.84, cam.k * 2.02);
    cam.baseY = H - foot;
    cam.pitch = Math.min(0.065, H / (W * 12));
  }
}

export function horizonY() {
  return cam.groundY - ZMAX * cam.k * cam.depthF - 6;
}

// Cross-sections of the same near slope, viewed from its uphill side. Depth
// foreshortens the trail and the turf as they turn away from the viewer.
export function overlookY(u, cross = 0) {
  const top = cam.view === 'top';
  const q = top && cam.mirror ? 1 - u : u;
  const rise = top ? cam.H - cam.baseY : cam.H * 0.265;
  const vanishingY = cam.H - rise * 2.55;
  const depth = Math.sin(q * 7.5 - 1.05) * 0.44 + Math.sin(q * 12.1 + 1.2) * 0.16 + cross;
  const lift = 0.085 * Math.sin(q * 5.2 + 0.75)
    + cross * (0.2 + 0.11 * Math.cos(q * 8.2 - 0.5));
  return vanishingY + rise * (1.98 - lift) / (1 + depth * 0.13);
}

// The route is continuous outside the frame as well as inside it.
export function foregroundY(u) {
  return overlookY(u);
}

export function sceneryScale(x, z) {
  return cam.view === 'side'
    ? 1 / (1 + clamp(z, -8, 12) * PERSP_SIDE)
    : 1 / (1 + Math.max(-45, x) * PERSP_TOP);
}

export function visibleSpan() {
  return cam.view === 'side' ? cam.W / cam.k : 102;
}

export function updateCam(dt) {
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
  const scale = sceneryScale(x, z);
  if (cam.view === 'side') {
    out[0] = cam.W * cam.vx + ((x - cam.camX) * scale + z * 0.12) * cam.k + cam.sx;
    out[1] = cam.groundY - (z * cam.k * cam.depthF + y * cam.ks) * scale + cam.sy;
  } else {
    const across = (z - TOP_Z_CENTER) * cam.kz * scale;
    out[0] = cam.W / 2 + across * (cam.mirror ? -1 : 1) + cam.sx;
    out[1] = cam.baseY - topProjectX(x) * cam.k + across * cam.pitch - y * cam.ks * 0.8 * scale + cam.sy;
  }
  return out;
}
export function Pc(x, z, y = 0) { const p = P(x, z, y); return [p[0], p[1]]; }

export function screenToWorld(sx, sy) {
  if (cam.view === 'side') {
    const depth = (cam.groundY + cam.sy - sy) / (cam.k * cam.depthF);
    const z = depth / Math.max(0.01, 1 - depth * PERSP_SIDE);
    const x = cam.camX + ((sx - cam.sx - cam.W * cam.vx) / cam.k - z * 0.12) / sceneryScale(0, z);
    return [x, z];
  }
  const across = (sx - cam.sx - cam.W / 2) * (cam.mirror ? -1 : 1);
  const d = (cam.baseY + cam.sy - sy + across * cam.pitch) / cam.k;
  const x = topUnprojectX(d);
  const z = TOP_Z_CENTER + across / (cam.kz * sceneryScale(x, 0));
  return [x, z];
}

// sort key: draw far things first
export function depthKey(x, z) {
  return cam.view === 'side' ? -z * 10 + x * 0.001 : -x * 10 + (cam.mirror ? z : -z) * 0.001;
}

// Is a world x inside the visible span (with margin, in units)?
export function onScreenX(x, m = 6) {
  if (cam.view !== 'side') return true;
  const d = x - cam.camX;
  return d < 0 ? -d < cam.W * cam.vx / cam.k + m : d < cam.W * (1 - cam.vx) / cam.k + m;
}
