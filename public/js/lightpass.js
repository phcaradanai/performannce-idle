// The lighting pass. Lights used to be added straight onto the finished scene with additive blending,
// so a lamp, a window and a firefly in the same place summed past white and erased the art underneath.
//
// Every light of the frame is gathered into a small low-resolution light map using non-clipping 'screen'
// accumulation, and laid over the scene gently:
//   * soft-light: lifts and warms what is already painted without overexposing roofs, snow or figures;
//   * a restrained screen veil: gentle local bloom that respects snow brightness and source shape.
// Decorative lights obey the Glow Intensity setting. Signal lights (telemetry, combat, events) keep a
// readable floor at every setting, including "off".
import { cam } from './cam.js';
import { alpha } from './util.js';
import { fx, signalGlow } from './art.js';

const DIV = 4;
export const tune = { gain: 0.85, soft: 1, screen: 0.21 };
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
  // Crisp, source-attached core with rapid inverse falloff so halos stay local instead of smoky white discs
  gr.addColorStop(0, alpha(color, 0.86));
  gr.addColorStop(0.12, alpha(color, 0.46));
  gr.addColorStop(0.28, alpha(color, 0.17));
  gr.addColorStop(0.54, alpha(color, 0.04));
  gr.addColorStop(1, alpha(color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 48, 48);
  small.set(color, c);
  return c;
}
const supportsSoft = (ctx) => {
  if (softOK == null) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; softOK = ctx.globalCompositeOperation === 'soft-light'; ctx.restore(); }
  return softOK;
};

// lights: [x, y, r, color, a, isSignal, aspect?]; night 0..1
export function paintLights(ctx, lights, night, opts = {}) {
  const gd = fx.glow, sg = signalGlow();
  if (!lights.length) return;
  const snowy = !!opts.snowy;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0;
  const live = [];
  for (const L of lights) {
    const sig = L[5];
    const base = sig ? 0.3 + night * 0.7 : 0.1 + night * 0.9;
    const v = Math.min(1, L[4]) * base * (sig ? sg : gd) * tune.gain;
    if (v < 0.03) continue;
    const r = L[2], asp = L[6] || 1, ry = r * asp;
    live.push(L, v, asp);
    if (L[0] - r < x0) x0 = L[0] - r; if (L[0] + r > x1) x1 = L[0] + r;
    if (L[1] - ry < y0) y0 = L[1] - ry; if (L[1] + ry > y1) y1 = L[1] + ry;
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
  // Screen blending prevents adjacent lanterns/flames from adding past white
  mg.globalCompositeOperation = 'screen';
  for (let i = 0; i < live.length; i += 3) {
    const L = live[i], v = live[i + 1], asp = live[i + 2];
    const rx = L[2] / DIV, ry = rx * asp;
    mg.globalAlpha = v;
    mg.drawImage(glowSmall(L[3]), (L[0] - x0) / DIV - rx, (L[1] - y0) / DIV - ry, rx * 2, ry * 2);
  }
  mg.globalAlpha = 1;

  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
  const screenAmt = tune.screen * (snowy ? 0.58 : 1);
  if (supportsSoft(ctx)) {
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = snowy ? 0.72 : 1;
    for (let i = 0; i < tune.soft; i++) ctx.drawImage(map, 0, 0, mw, mh, x0, y0, bw, bh);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = screenAmt;
  } else {
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = snowy ? 0.24 : 0.36;
  }
  ctx.drawImage(map, 0, 0, mw, mh, x0, y0, bw, bh);
  ctx.restore();
}
