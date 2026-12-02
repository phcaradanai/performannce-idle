// The lighting pass. Lights used to be added straight onto the finished scene with additive blending,
// so a lamp, a window and a firefly in the same place summed past white and erased the art underneath.
//
// Now every light of the frame is gathered into a small low-resolution light map (cheap, and a free
// blur), and that map is laid over the scene twice:
//   * soft-light: lifts and warms what is already painted but can never overexpose it, so roof tiles,
//     faces and silhouettes stay readable inside the brightest glow;
//   * a gentle screen: a little luminous haze on top, capped by the map's own ceiling.
// Decorative lights obey the Glow Intensity setting. Signal lights (telemetry, combat, events) keep a
// readable floor at every setting, including "off".
import { cam } from './cam.js';
import { alpha } from './util.js';
import { fx, signalGlow } from './art.js';

const DIV = 4;
export const tune = { gain: 1.2, soft: 2, screen: 0.45 };
let map = null, mg = null, mapKey = '';
let softOK = null;
const small = new Map();
function glowSmall(color) {
  let c = small.get(color);
  if (c) return c;
  if (small.size > 96) small.clear();
  c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  gr.addColorStop(0, alpha(color, 0.95)); gr.addColorStop(0.18, alpha(color, 0.6)); gr.addColorStop(0.42, alpha(color, 0.27));
  gr.addColorStop(0.7, alpha(color, 0.075)); gr.addColorStop(1, alpha(color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 48, 48);
  small.set(color, c);
  return c;
}
const supportsSoft = (ctx) => {
  if (softOK == null) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; softOK = ctx.globalCompositeOperation === 'soft-light'; ctx.restore(); }
  return softOK;
};

// lights: [x, y, r, color, a, isSignal]; night 0..1
export function paintLights(ctx, lights, night) {
  const gd = fx.glow, sg = signalGlow();
  if (!lights.length) return;
  // work out each light's strength first: most are asleep by day, and glow can be switched off entirely
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0;
  const live = [];
  for (const L of lights) {
    const sig = L[5];
    const base = sig ? 0.3 + night * 0.7 : 0.1 + night * 0.9;
    const v = Math.min(1, L[4]) * base * (sig ? sg : gd) * tune.gain;
    if (v < 0.03) continue;
    const r = L[2];
    live.push(L, v);
    if (L[0] - r < x0) x0 = L[0] - r; if (L[0] + r > x1) x1 = L[0] + r;
    if (L[1] - r < y0) y0 = L[1] - r; if (L[1] + r > y1) y1 = L[1] + r;
    n++;
  }
  if (!n) return;
  x0 = Math.max(0, Math.floor(x0 / DIV) * DIV); y0 = Math.max(0, Math.floor(y0 / DIV) * DIV);
  x1 = Math.min(cam.W, Math.ceil(x1 / DIV) * DIV); y1 = Math.min(cam.H, Math.ceil(y1 / DIV) * DIV);
  const bw = x1 - x0, bh = y1 - y0;
  if (bw < DIV || bh < DIV) return;
  const mw = bw / DIV, mh = bh / DIV;
  const want = Math.ceil(cam.W / DIV) + ':' + Math.ceil(cam.H / DIV);
  if (!map || mapKey !== want) {
    map = document.createElement('canvas'); map.width = Math.ceil(cam.W / DIV); map.height = Math.ceil(cam.H / DIV);
    mg = map.getContext('2d'); mapKey = want;
    mg.imageSmoothingQuality = 'low';
  }
  mg.setTransform(1, 0, 0, 1, 0, 0);
  mg.clearRect(0, 0, mw + 1, mh + 1);
  mg.globalCompositeOperation = 'lighter';
  for (let i = 0; i < live.length; i += 2) {
    const L = live[i], v = live[i + 1], r = L[2] / DIV;
    mg.globalAlpha = v;
    mg.drawImage(glowSmall(L[3]), (L[0] - x0) / DIV - r, (L[1] - y0) / DIV - r, r * 2, r * 2);
  }
  mg.globalAlpha = 1;

  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
  if (supportsSoft(ctx)) {
    ctx.globalCompositeOperation = 'soft-light';
    for (let i = 0; i < tune.soft; i++) ctx.drawImage(map, 0, 0, mw, mh, x0, y0, bw, bh);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = tune.screen;
  } else {
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.55;
  }
  ctx.drawImage(map, 0, 0, mw, mh, x0, y0, bw, bh);
  ctx.restore();
}
