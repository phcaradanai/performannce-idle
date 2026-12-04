// The painted sky: a few slow cumulus that keep their place and quietly change shape, a high veil of
// streaks, and a low bank of haze. Nothing here races across the screen.
//
//  * Every cloud is a handful of soft puffs. Each puff breathes, nudges and fades on its own very slow
//    cycle (periods of one to four minutes), so a cloud thickens, thins and re-forms without ever
//    jumping: shape evolution does the work that drifting used to.
//  * Drift is a few pixels a minute, scaled to the sky's height, in real time: it reads the atmosphere
//    clock, never the game clock, so game speed, frame rate, focus and dock edge cannot change its pace.
//  * Which clouds are present follows the weather, but each one eases in and out over ~15 seconds.
//  * Two cached soft sprites (lit top, lavender belly) do all the painting: ~110 small blits per frame.
import { cam } from './cam.js';
import { S } from './world.js';
import { PAL, theme, themeGen, mixHex, alpha, mulberry, clamp, TAU } from './util.js';
import { isWatercolor } from './watercolor.js';
import { IW, CRAFT } from './artdir.js';
import { atm } from './atmos.js';
import * as A from './art.js';

const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

// ------------------------------------------------------------------ sprites
const cache = new Map();
// `warm` (0..3) is how much of the sun's colour the clouds hold: at sunrise and sunset they catch it
function puffSprite(kind, warm) {
  const key = kind + warm + themeGen + (isWatercolor() ? 'w' : 'c');
  let c = cache.get(key);
  if (c) return c;
  if (cache.size > 24) cache.clear();
  c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const wc = isWatercolor();
  // white-pink tops with cool lavender undersides: a warm yellow cloud over a blue sky reads as green
  const top = mixHex(mixHex('#fffaf3', PAL.rose, 0.1), PAL.peach, warm * 0.2);
  const belly = mixHex(mixHex(PAL.lavender, mixHex(PAL.mist, '#fff4ee', 0.45), 0.5), PAL.coral, warm * 0.14);
  if (kind === 'ctop') {
    // Crafted Ink: one puff as a lit volume. Warm-white cap toward the light (upper left), cool core shadow on the lower
    // right taken from the palette's shadow hue, a crisp edge. Overlaps are shaded per cloud in drawCraftCloud.
    const sh = mixHex(mixHex(belly, theme.shadeCol, 0.22), top, 0.25);
    g.fillStyle = top; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.clip();
    g.fillStyle = mixHex(top, sh, 0.28); g.beginPath(); g.arc(64 + 30, 64 + 40, 70, 0, TAU); g.fill();
    g.fillStyle = mixHex(top, sh, 0.7); g.beginPath(); g.arc(64 + 52, 64 + 64, 66, 0, TAU); g.fill();
    g.fillStyle = mixHex(top, '#ffffff', 0.55); g.beginPath(); g.ellipse(46, 40, 30, 20, -0.5, 0, TAU); g.fill();
    g.restore();
    cache.set(key, c);
    return c;
  }
  if (kind === 'cshadow') {
    const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64);
    gr.addColorStop(0, alpha(mixHex(belly, theme.shadeCol, 0.35), 0.75));
    gr.addColorStop(0.6, alpha(mixHex(belly, theme.shadeCol, 0.35), 0.45));
    gr.addColorStop(1, alpha(mixHex(belly, theme.shadeCol, 0.35), 0));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    cache.set(key, c);
    return c;
  }
  if (kind[0] === 'f') {
    // Inkwell: flat paper-cut puffs, a crisp edge and no soft falloff; overlapping puffs build a cartoon cumulus whose
    // belly is one flat cool plane
    g.fillStyle = kind === 'ftop' ? mixHex(top, '#fffdf8', 0.35) : mixHex(belly, PAL.lavender, 0.2);
    g.beginPath(); g.arc(64, 64, 60, 0, TAU); g.fill();
    if (kind === 'ftop') { g.fillStyle = alpha('#ffffff', 0.55); g.beginPath(); g.ellipse(50, 44, 26, 16, -0.4, 0, TAU); g.fill(); }
    cache.set(key, c);
    return c;
  }
  if (kind === 'top') {
    const gr = g.createRadialGradient(52, 46, 6, 64, 64, 64);
    gr.addColorStop(0, alpha(mixHex(PAL.cream, PAL.peach, warm * 0.12), 0.98));
    gr.addColorStop(0.5, alpha(top, 0.94));
    gr.addColorStop(wc ? 0.82 : 0.78, alpha(top, wc ? 0.62 : 0.5));
    gr.addColorStop(1, alpha(top, 0));
    g.fillStyle = gr;
  } else {
    const gr = g.createRadialGradient(64, 70, 4, 64, 64, 64);
    gr.addColorStop(0, alpha(belly, 0.6));
    gr.addColorStop(0.7, alpha(belly, 0.34));
    gr.addColorStop(1, alpha(belly, 0));
    g.fillStyle = gr;
  }
  g.fillRect(0, 0, 128, 128);
  cache.set(key, c);
  return c;
}

// ------------------------------------------------------------------ the sky's inhabitants
const rnd = mulberry(4242);
const CUMULUS = [];
const VEIL = [];
const BANK = [];
(function seed() {
  const N = 8;
  for (let i = 0; i < N; i++) {
    const n = 6 + (i % 2);
    const puffs = [];
    for (let k = 0; k < n; k++) {
      const u = (k - (n - 1) / 2) / ((n - 1) / 2);          // -1 .. 1 across the cloud
      const dome = 1 - u * u;
      puffs.push({
        dx: u * (1.55 + rnd() * 0.2) + (rnd() - 0.5) * 0.22,
        dy: -dome * (0.55 + rnd() * 0.25) - 0.1,
        r: (0.55 + rnd() * 0.3) * (0.72 + dome * 0.42),
        w: [0.02 + rnd() * 0.04, 0.02 + rnd() * 0.04, 0.025 + rnd() * 0.05, 0.015 + rnd() * 0.03],
        ph: [rnd() * TAU, rnd() * TAU, rnd() * TAU, rnd() * TAU],
      });
    }
    // two small crown puffs give the top its lit billows
    for (let k = 0; k < 2; k++) puffs.push({ dx: (k ? 0.5 : -0.35) + (rnd() - 0.5) * 0.3, dy: -1.12 - rnd() * 0.18, r: 0.44 + rnd() * 0.18, w: [0.03 + rnd() * 0.03, 0.025 + rnd() * 0.03, 0.03 + rnd() * 0.04, 0.02 + rnd() * 0.03], ph: [rnd() * TAU, rnd() * TAU, rnd() * TAU, rnd() * TAU] });
    CUMULUS.push({
      x0: (i + 0.5 + (rnd() - 0.5) * 0.7) / N, band: (i * 0.618 + rnd() * 0.2) % 1, size: 0.78 + rnd() * 0.55,
      v: 0.5 + rnd() * 0.8, th: -0.12 + (i / (N - 1)) * 0.86, puffs, off: 0, pres: -1, seed: rnd() * 100,
    });
  }
  for (let i = 0; i < 4; i++) {
    VEIL.push({ x0: (i + 0.3 + rnd() * 0.4) / 4, y: 0.06 + rnd() * 0.16, len: 0.3 + rnd() * 0.25, v: 0.25 + rnd() * 0.3, off: 0, ph: rnd() * TAU, th: i * 0.2, seed: rnd() * 100, bend: (rnd() - 0.5) * 0.1 });
  }
  for (let i = 0; i < 3; i++) {
    BANK.push({ x0: (i + 0.2 + rnd() * 0.6) / 3, y: 0.62 + rnd() * 0.18, len: 0.55 + rnd() * 0.35, v: 0.4 + rnd() * 0.4, off: 0, ph: rnd() * TAU, seed: rnd() * 100 });
  }
})();

let lastT = -1;
let primed = false;
function step() {
  if (lastT < 0) lastT = atm.t;
  const dt = clamp(atm.t - lastT, 0, 0.5);
  lastT = atm.t;
  return dt;
}

// where in the sky span (screen width plus a margin so a cloud leaves and arrives off-screen)
function place(x0, off, span, hw) { return (((x0 * span + off) % span) + span) % span - hw; }
const edgeFade = (x, W, hw) => sm((x + hw) / (hw * 1.4)) * sm((W + hw - x) / (hw * 1.4));

// ------------------------------------------------------------------ side view: the painted sky
export function drawSkyClouds(ctx, hy) {
  const dt = step();
  const w = S.weather, cloudy = w.cloud;
  const side = cam.view === 'side';
  const scale = clamp(Math.max(40, hy) / 260, 0.55, 1.5) * (0.85 + atm.wind * 0.5);
  const at = atm.t, W = cam.W;
  const par = -(cam.x - 46) * cam.k * 0.045;
  const d = S.day, glow = Math.max(0, 1 - Math.abs(d - 0.79) / 0.09) + Math.max(0, 1 - Math.abs(d - 0.24) / 0.07);
  const warm = Math.round(clamp(glow) * 3);
  const top = puffSprite('top', warm), belly = puffSprite('belly', warm);
  const k = 1 - Math.exp(-dt / 15);

  // presence follows the weather, eased
  for (const c of CUMULUS) {
    const target = sm((cloudy - c.th + 0.1) / 0.22);
    c.pres = c.pres < 0 || !primed ? target : c.pres + (target - c.pres) * k;
    c.off += c.v * scale * dt;
  }
  for (const v of VEIL) v.off += v.v * scale * dt;
  for (const b of BANK) b.off += b.v * scale * dt;
  primed = true;
  if (!side || hy <= 10) return;

  // a high veil of streaks, far and faint
  const veilA = 0.14 + cloudy * 0.14;
  for (const v of VEIL) {
    const len = W * v.len, hw = len * 0.6, span = W + hw * 2;
    const x = place(v.x0, v.off + par * 0.4, span, hw);
    const a = veilA * edgeFade(x, W, hw) * (0.75 + 0.25 * Math.sin(at * 0.03 + v.ph)) * sm((cloudy + 0.35 - v.th) / 0.3);
    if (a < 0.01) continue;
    const y = hy * v.y, h = hy * 0.045;
    ctx.globalAlpha = a;
    for (let s = 0; s < 4; s++) {
      const u = s / 3 - 0.5, sw = len * (0.34 - Math.abs(u) * 0.2) * (1 + 0.1 * Math.sin(at * 0.04 + v.ph + s * 1.7));
      ctx.drawImage(top, x + len * 0.5 + u * len * 0.8 - sw, y + u * len * v.bend * 2 - h, sw * 2, h * 2);
    }
  }

  // the low bank of haze that sits on the horizon and melts the far land into the sky
  const bankA = 0.1 + cloudy * 0.16;
  for (const b of BANK) {
    const len = W * b.len, hw = len * 0.6, span = W + hw * 2;
    const x = place(b.x0, b.off + par * 0.6, span, hw);
    const a = bankA * edgeFade(x, W, hw) * (0.8 + 0.2 * Math.sin(at * 0.025 + b.ph));
    if (a < 0.01) continue;
    const y = hy * b.y, h = hy * (0.07 + 0.012 * Math.sin(at * 0.03 + b.ph));
    ctx.globalAlpha = a;
    ctx.drawImage(top, x + len * 0.5 - len * 0.5, y - h, len, h * 2);
  }

  if (CRAFT) {
    for (const c of CUMULUS) drawCraftCloud(ctx, c, hy, W, at, par, cloudy, warm);
    ctx.globalAlpha = 1;
    return;
  }
  // cumulus: soft puffs on a flat base, each breathing on its own slow cycle (Inkwell: opaque paper-cut puffs, so
  // overlaps never show seams; only presence and the screen edges fade them)
  const ftop = IW ? puffSprite('ftop', warm) : top, fbelly = IW ? puffSprite('fbelly', warm) : belly;
  const baseA = IW ? 1 : 0.58 + cloudy * 0.26;
  for (const c of CUMULUS) {
    if (c.pres < 0.02) continue;
    const R = clamp(hy * 0.1 * c.size, 12, 96);
    const hw = R * 2.9, span = W + hw * 2;
    const x = place(c.x0, c.off + par, span, hw);
    const fade = edgeFade(x, W, hw) * c.pres;
    if (fade < 0.02) continue;
    const y = hy * (0.14 + c.band * 0.34) + Math.sin(at * 0.02 + c.seed) * 1.5;
    const sx = 1 + 0.035 * Math.sin(at * 0.017 + c.seed);
    // underside first: a flat lavender base and the shaded lower half of each puff
    ctx.globalAlpha = baseA * fade * (IW ? 1 : 0.75);
    ctx.drawImage(fbelly, x - R * 2.6 * sx, y - R * 0.5, R * 5.2 * sx, R * 1.05);
    for (const p of c.puffs) {
      const px = x + (p.dx + Math.sin(at * p.w[0] + p.ph[0]) * 0.07) * R * sx;
      const py = y + (p.dy + Math.sin(at * p.w[1] + p.ph[1]) * 0.04) * R;
      const pr = p.r * R * (1 + Math.sin(at * p.w[2] + p.ph[2]) * 0.07);
      ctx.globalAlpha = baseA * fade * (IW ? 1 : 0.45);
      ctx.drawImage(fbelly, px - pr, py - pr * 0.7, pr * 2, pr * 2);
    }
    for (const p of c.puffs) {
      const pa = 0.86 + 0.14 * Math.sin(at * p.w[3] + p.ph[3]);
      const px = x + (p.dx + Math.sin(at * p.w[0] + p.ph[0]) * 0.07) * R * sx;
      const py = y + (p.dy + Math.sin(at * p.w[1] + p.ph[1]) * 0.04) * R;
      const pr = p.r * R * (1 + Math.sin(at * p.w[2] + p.ph[2]) * 0.07);
      ctx.globalAlpha = baseA * fade * (IW ? 1 : pa);
      ctx.drawImage(ftop, px - pr * 1.04 - pr * 0.1, py - pr * 1.04 - pr * 0.16, pr * 2.08, pr * 2.08);
    }
  }
  ctx.globalAlpha = 1;
}

// Crafted Ink cumulus: the puffs are painted into one layer at full strength and the layer fades as a whole, so a
// thinning cloud never shows its overlaps. Back puffs first; every nearer puff casts a soft shadow onto the ones already
// painted (self-shadowing), the base is cut flat and shaded, and the cloud takes the haze of its height in the sky
// (low clouds are bluer and softer, high ones whiter) and darkens with the weather.
let scratch = null;
function drawCraftCloud(ctx, c, hy, W, at, par, cloudy, warm) {
  if (c.pres < 0.02) return;
  const R = clamp(hy * 0.1 * c.size, 12, 96);
  const hw = R * 2.9, span = W + hw * 2;
  const x = place(c.x0, c.off + par, span, hw);
  const fade = edgeFade(x, W, hw) * c.pres;
  if (fade < 0.02) return;
  const y = hy * (0.14 + c.band * 0.34) + Math.sin(at * 0.02 + c.seed) * 1.5;
  const sx = 1 + 0.035 * Math.sin(at * 0.017 + c.seed);
  const dpr = cam.dpr, bx = x - R * 3.2, by = y - R * 2.1, bw = Math.ceil(R * 6.4 * dpr), bh = Math.ceil(R * 2.9 * dpr);
  scratch = scratch || document.createElement('canvas');
  if (scratch.width < bw || scratch.height < bh) { scratch.width = Math.max(scratch.width, bw); scratch.height = Math.max(scratch.height, bh); }
  const g = scratch.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.clearRect(0, 0, bw + 2, bh + 2);
  g.setTransform(dpr, 0, 0, dpr, -bx * dpr, -by * dpr);
  const puff = puffSprite('ctop', warm), shadow = puffSprite('cshadow', warm);
  const ps = c.puffs.map((p) => ({
    x: x + (p.dx + Math.sin(at * p.w[0] + p.ph[0]) * 0.07) * R * sx,
    y: y + (p.dy + Math.sin(at * p.w[1] + p.ph[1]) * 0.04) * R,
    r: p.r * R * (1 + Math.sin(at * p.w[2] + p.ph[2]) * 0.07),
  })).sort((a, b) => a.y - a.r * 0.3 - (b.y - b.r * 0.3));
  // the body the puffs grow from: one wide lit mass along the base
  g.drawImage(puff, x - R * 2.45 * sx, y - R * 0.62, R * 4.9 * sx, R * 1.15);
  for (const p of ps) {
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.42;
    g.drawImage(shadow, p.x - p.r * 1.05 + p.r * 0.28, p.y - p.r * 1.05 + p.r * 0.34, p.r * 2.3, p.r * 2.3);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.drawImage(puff, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  // a flat, slightly curved base, and the underside in the cloud's own shade
  const base = y + R * 0.3;
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.moveTo(bx - 4, base + R * 0.08); g.quadraticCurveTo(x, base - R * 0.1, bx + R * 6.6, base + R * 0.08); g.lineTo(bx + R * 6.6, by + R * 3); g.lineTo(bx - 4, by + R * 3); g.fill();
  g.globalCompositeOperation = 'source-atop';
  const belly = mixHex(mixHex(PAL.lavender, theme.shadeCol, 0.25), PAL.coral, warm * 0.1);
  const ug = g.createLinearGradient(0, base - R * 0.75, 0, base);
  ug.addColorStop(0, alpha(belly, 0)); ug.addColorStop(0.7, alpha(belly, 0.55)); ug.addColorStop(1, alpha(belly, 0.8));
  g.fillStyle = ug; g.fillRect(bx, base - R * 0.8, R * 6.4, R * 0.9);
  // atmosphere: low clouds sit deeper in the haze; weather greys them
  g.globalAlpha = 0.1 + c.band * 0.22; g.fillStyle = PAL.haze || PAL.mist; g.fillRect(bx, by, R * 6.4, R * 2.9);
  const storm = clamp((cloudy - 0.55) / 0.4);
  if (storm > 0) { g.globalAlpha = storm * 0.5; g.fillStyle = mixHex(theme.shadeCol, '#7d8290', 0.4); g.fillRect(bx, by, R * 6.4, R * 2.9); }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  ctx.globalAlpha = fade;
  ctx.drawImage(scratch, 0, 0, bw, bh, bx, by, bw / dpr, bh / dpr);
}

// ------------------------------------------------------------------ expedition panes: the same painted clouds, smaller
// x, y, W, H are the pane's rectangle; R is a cloud's base radius in pixels.
export function drawPaneClouds(ctx, x, y, W, H, R) {
  const at = atm.t, top = puffSprite('top', 0), belly = puffSprite('belly', 0);
  for (let i = 0; i < 3; i++) {
    const c = CUMULUS[i * 2 + 1], hw = R * 3.2, span = W + hw * 2;
    const cx = x + (((i / 3 + 0.17) * span + at * (0.42 + i * 0.16)) % span) - hw;
    const fade = edgeFade(cx - x, W, hw) * 0.62;
    const cy = y + H * (0.2 + i * 0.075);
    const r = R * (0.85 + i * 0.12);
    ctx.globalAlpha = fade * 0.7;
    ctx.drawImage(belly, cx - r * 2.4, cy - r * 0.45, r * 4.8, r * 0.95);
    for (const p of c.puffs) {
      const px = cx + (p.dx + Math.sin(at * p.w[0] + p.ph[0]) * 0.07) * r, py = cy + (p.dy + Math.sin(at * p.w[1] + p.ph[1]) * 0.04) * r;
      const pr = p.r * r * (1 + Math.sin(at * p.w[2] + p.ph[2]) * 0.07);
      ctx.globalAlpha = fade * (0.86 + 0.14 * Math.sin(at * p.w[3] + p.ph[3]));
      ctx.drawImage(top, px - pr * 1.14, py - pr * 1.2, pr * 2.08, pr * 2.08);
    }
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ top view: shadows on the land
export function drawCloudShadows(ctx) {
  if (cam.view !== 'top') return;
  const cloudy = S.weather.cloud;
  const W = cam.W, H = cam.H;
  for (const c of CUMULUS) {
    if (c.pres < 0.02) continue;
    const r = W * 0.34 * c.size;
    const span = H + r * 2;
    const y = place(c.x0, c.off * 1.6, span, r);
    const x = W * (0.15 + ((c.seed * 37) % 70) / 100);
    const fade = c.pres * edgeFade(y, H, r) * (0.6 + 0.4 * cloudy);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.6);
    A.drawPuff(ctx, 0, 0, r, r, '#3b2e45', 0.1 * fade);
    ctx.restore();
  }
}

// development handle: lets a probe confirm that drift is real-time and independent of game speed
export const skyDebug = { clouds: CUMULUS, veil: VEIL, bank: BANK };
