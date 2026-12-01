// Genuine watercolor art engine: seamless cold-press cotton paper tooth,
// wet-on-wet pigment blooms, granulation washes, dried wet-edge pigment rings,
// and warm/cool tonal temperature shifts. Keeps all sprites cached once per theme/mode.
import { PAL, alpha, mixHex, shade, tint, mulberry, clamp, TAU, hexToRgb } from './util.js';

const STORAGE_KEY = 'coreDefender.artMode';
let mode = (() => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'classic' ? 'classic' : 'watercolor';
  } catch (_) {
    return 'watercolor';
  }
})();

let changeHook = () => {};
export const isWatercolor = () => mode === 'watercolor';
export const artMode = () => mode;
export const setArtModeHook = (fn) => { changeHook = fn || (() => {}); };
export function setArtMode(next) {
  const m = next === 'classic' ? 'classic' : 'watercolor';
  if (m === mode) return;
  mode = m;
  try { localStorage.setItem(STORAGE_KEY, m); } catch (_) {}
  if (typeof document !== 'undefined') document.body.classList.toggle('wc', isWatercolor());
  changeHook(m);
}
if (typeof document !== 'undefined') document.body.classList.toggle('wc', isWatercolor());

// ------------------------------------------------------------------ cold-press paper tooth (256x256 seamless)
let paperCanvas = null;
let paperTooth = null;   // Int8Array (-127..127) matching 256x256 paperCanvas for fast pixel granulation
let patternCache = new WeakMap();

export function paperTile() {
  if (paperCanvas) return paperCanvas;
  const N = 256;
  const c = document.createElement('canvas');
  c.width = N; c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  const d = img.data;
  const tooth = new Int8Array(N * N);
  const rng = mulberry(4099);

  // Seamless periodic multi-octave tooth + subtle cotton grain
  const ph1 = rng() * TAU, ph2 = rng() * TAU, ph3 = rng() * TAU;
  for (let y = 0; y < N; y++) {
    const wy = (y / N) * TAU;
    for (let x = 0; x < N; x++) {
      const wx = (x / N) * TAU;
      const idx = y * N + x;
      const coarse = Math.sin(wx * 2 + ph1) * Math.cos(wy * 2 + ph2) * 5.5
        + Math.sin((wx + wy) * 3 + ph3) * 3.5;
      const mid = Math.sin(wx * 7 - wy * 5 + ph1) * 3.0
        + Math.cos(wx * 11 + wy * 9 + ph2) * 2.0;
      const fine = (rng() - 0.5) * 9.0;
      const delta = clamp(Math.round(coarse + mid + fine), -18, 18);
      tooth[idx] = delta;
      // Warm cotton base (#fdfaf2-ish around 248, 245, 238) modulated by tooth
      const p = idx * 4;
      d[p] = clamp(248 + delta, 224, 255);
      d[p + 1] = clamp(245 + delta, 220, 255);
      d[p + 2] = clamp(238 + Math.round(delta * 0.9), 214, 253);
      d[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  // Delicate cotton fibers baked subtly into the paper tile
  g.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const x = rng() * N, y = rng() * N;
    const len = 5 + rng() * 14, ang = rng() * TAU;
    const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
    const col = i % 3 === 0 ? 'rgba(255,252,245,0.28)' : 'rgba(138,118,108,0.08)';
    g.strokeStyle = col;
    g.lineWidth = 0.6 + rng() * 0.7;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      if (x + ox < -20 || x + ox > N + 20 || y + oy < -20 || y + oy > N + 20) continue;
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + dx * 0.5 + (rng() - 0.5) * 3, y + oy + dy * 0.5 + (rng() - 0.5) * 3, x + ox + dx, y + oy + dy);
      g.stroke();
    }
  }

  // Soft watercolor foxing blooms (barely perceptible warm tea-wash variation)
  for (let i = 0; i < 14; i++) {
    const x = rng() * N, y = rng() * N, r = 18 + rng() * 34;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, i % 2 ? 'rgba(218,195,168,0.045)' : 'rgba(195,205,216,0.035)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x + ox, y + oy, r, 0, TAU); g.fill();
    }
  }

  paperCanvas = c;
  paperTooth = tooth;
  return c;
}

export function paperPattern(ctx) {
  let p = patternCache.get(ctx);
  if (p) return p;
  p = ctx.createPattern(paperTile(), 'repeat');
  if (p) patternCache.set(ctx, p);
  return p;
}

// Gentle cold-press paper texture overlay baked lightly over scenes
export function drawPaperOverlay(ctx, W, H, strength = 0.24) {
  if (!isWatercolor() || W < 4 || H < 4) return;
  const pat = paperPattern(ctx);
  if (!pat) return;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = strength;
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ------------------------------------------------------------------ wet-on-wet & dried-edge sprite wash processor
export function watercolorizeSprite(c, key, seed = 17) {
  if (!isWatercolor()) return;
  if (!c || c.width < 10 || c.height < 10) return;
  if (/^(cloud|whale|plot|glow)/.test(key)) return;
  paperTile();
  const w = c.width, h = c.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const tooth = paperTooth;
  const phase = (seed % 97) * 0.13;
  // Snapshot alpha channel before pass so wet-edge detection is crisp & symmetric
  const alphas = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) alphas[i] = d[i * 4 + 3];

  const invW = 1 / Math.max(1, w), invH = 1 / Math.max(1, h);
  for (let y = 0; y < h; y++) {
    const ty = y & 255;
    const ny = y * invH;
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const a = alphas[idx];
      if (a < 20) continue;
      const p = idx * 4;
      const tVal = tooth[(ty << 8) + (x & 255)]; // -18..18
      // Organic low-frequency wash pooling
      const nx = x * invW;
      const pool = Math.sin(nx * 5.2 + ny * 3.7 + phase) * 5.2
        + Math.cos(nx * 11.4 - ny * 8.1 + phase * 1.7) * 2.8;
      // Wet edge detection: pixels adjacent to transparent air gather extra pigment
      let edge = 0;
      if (x > 0 && alphas[idx - 1] < 90) edge++;
      if (x < w - 1 && alphas[idx + 1] < 90) edge++;
      if (y > 0 && alphas[idx - w] < 90) edge++;
      if (y < h - 1 && alphas[idx + w] < 90) edge++;

      // Warm top-left light wash -> slightly cooler shaded bottom-right wash
      const tempShift = (0.5 - (nx * 0.55 + ny * 0.45)) * 7;
      const gran = tVal * 0.45 + pool;
      const edgeDark = edge > 0 ? -Math.min(12, edge * 4.5) : 0;

      d[p] = clamp(Math.round(d[p] + gran + tempShift * 1.0 + edgeDark * 0.85), 0, 255);
      d[p + 1] = clamp(Math.round(d[p + 1] + gran * 0.95 + tempShift * 0.35 + edgeDark), 0, 255);
      d[p + 2] = clamp(Math.round(d[p + 2] + gran * 0.9 - tempShift * 0.75 + edgeDark * 0.7), 0, 255);
      // Subtle translucent edge feathering (hand-painted brush softness inside sprite interiors)
      if (a > 180 && tVal < -7 && !edge) {
        d[p + 3] = clamp(a + Math.round(tVal * 0.65), 160, 255);
      }
    }
  }
  g.putImageData(img, 0, 0);
}

// ------------------------------------------------------------------ painterly brushwork helpers (unit space)
export function wcInkStroke(g, col, px, w = 1.15) {
  const inkCol = mixHex(shade(col, 0.58), '#4d3b4c', 0.45);
  g.strokeStyle = alpha(inkCol, 0.78);
  g.lineWidth = px * w;
  g.stroke();
}

// Wet-on-wet organic pigment wash clipped inside the current canvas path
export function wcWash(g, rng, x, y, w, h, col, a = 0.24, layers = 4) {
  if (!isWatercolor()) return;
  g.save();
  g.clip();
  const warm = mixHex(col, PAL.cream, 0.34);
  const cool = mixHex(col, shade(col, 0.4), 0.45);
  for (let i = 0; i < layers; i++) {
    const cx = x + (0.15 + rng() * 0.7) * w;
    const cy = y + (0.15 + rng() * 0.7) * h;
    const rx = Math.max(0.15, w * (0.3 + rng() * 0.35));
    const ry = Math.max(0.12, h * (0.25 + rng() * 0.35));
    const c = i % 2 ? warm : cool;
    const gr = g.createRadialGradient(cx, cy, rx * 0.1, cx, cy, Math.max(rx, ry));
    gr.addColorStop(0, alpha(c, a * (0.7 + rng() * 0.4)));
    gr.addColorStop(0.75, alpha(c, a * 0.45));
    gr.addColorStop(1, alpha(c, 0));
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, (rng() - 0.5) * 1.1, 0, TAU);
    g.fill();
  }
  g.restore();
}

// Multi-stage watercolor foliage wash over round canopy blobs
export function wcFoliage(g, rng, blobs, baseCol, accentCol) {
  const lightWash = tint(baseCol, 0.35);
  const shadowWash = mixHex(shade(baseCol, 0.32), PAL.lavender || '#8b7fa6', 0.22);
  // 1) Wet under-wash halo
  for (const [x, y, r] of blobs) {
    const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r * 1.12);
    gr.addColorStop(0, alpha(lightWash, 0.42));
    gr.addColorStop(0.78, alpha(baseCol, 0.28));
    gr.addColorStop(1, alpha(baseCol, 0));
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r * 1.12, 0, TAU); g.fill();
  }
  // 2) Core translucent blobs with dried pigment rim
  for (const [x, y, r] of blobs) {
    const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.38, r * 0.08, x, y, r);
    gr.addColorStop(0, alpha(tint(baseCol, 0.36), 0.92));
    gr.addColorStop(0.65, alpha(baseCol, 0.88));
    gr.addColorStop(0.92, alpha(shade(baseCol, 0.22), 0.86));
    gr.addColorStop(1, alpha(shadowWash, 0.45));
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  // 3) Cool lower shadow wash + warm sunlit bloom
  for (let i = 0; i < blobs.length; i++) {
    const [x, y, r] = blobs[i];
    if (y > blobs[0][1] - 0.1) {
      g.fillStyle = alpha(shadowWash, 0.2);
      g.beginPath(); g.ellipse(x + r * 0.08, y + r * 0.25, r * 0.72, r * 0.42, 0.15, 0, TAU); g.fill();
    }
    if (accentCol && i % 2 === 0) {
      g.fillStyle = alpha(accentCol, 0.22);
      g.beginPath(); g.ellipse(x - r * 0.2, y - r * 0.24, r * 0.5, r * 0.34, rng() * 0.7, 0, TAU); g.fill();
    }
  }
}

// Soft horizontal wet-on-wet sky blooms painted behind clouds & hills
export function wcSkyWashes(ctx, W, H, hy, topCol, midCol, botCol, t) {
  if (!isWatercolor() || hy < 10) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, hy + 6);
  ctx.clip();
  const warm = mixHex(midCol, PAL.cream || '#fff5de', 0.4);
  const blush = mixHex(botCol, PAL.blossom || '#e8b4bc', 0.32);
  const cool = mixHex(topCol, midCol, 0.55);
  const washes = [
    [0.18, 0.34, 0.36, 0.22, warm, 0.22],
    [0.54, 0.22, 0.42, 0.20, cool, 0.18],
    [0.82, 0.46, 0.34, 0.25, blush, 0.22],
    [0.36, 0.74, 0.48, 0.20, blush, 0.20],
    [0.72, 0.78, 0.44, 0.18, warm, 0.16],
  ];
  for (let i = 0; i < washes.length; i++) {
    const [ux, uy, rx, ry, col, a] = washes[i];
    const drift = Math.sin(t * 0.015 + i * 1.9) * W * 0.025;
    const cx = ux * W + drift, cy = uy * hy;
    const rad = Math.max(rx * W, ry * hy);
    const gr = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
    gr.addColorStop(0, alpha(col, a));
    gr.addColorStop(0.7, alpha(col, a * 0.45));
    gr.addColorStop(1, alpha(col, 0));
    ctx.fillStyle = gr;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, (ry * hy) / Math.max(1, rx * W));
    ctx.beginPath(); ctx.arc(0, 0, rx * W, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// Organic watercolor wash pools painted directly into static groundTex
export function wcGroundWashes(g, rng, W, H, y0, colA, colB, count, onLandFn) {
  if (!isWatercolor()) return;
  for (let i = 0; i < count; i++) {
    const x = rng() * W, y = y0 + rng() * Math.max(1, H - y0);
    if (onLandFn && !onLandFn(x, y)) continue;
    const rx = 18 + rng() * 58, ry = 8 + rng() * 24;
    const col = i % 3 === 0 ? mixHex(colA, PAL.cream || '#f7efd8', 0.35)
      : i % 3 === 1 ? colB
        : mixHex(colA, colB, 0.5);
    const gr = g.createRadialGradient(x, y, rx * 0.12, x, y, rx);
    gr.addColorStop(0, alpha(col, 0.13 + rng() * 0.09));
    gr.addColorStop(0.72, alpha(col, 0.08 + rng() * 0.06));
    gr.addColorStop(1, alpha(col, 0));
    g.save();
    g.translate(x, y);
    g.rotate((rng() - 0.5) * 0.45);
    g.scale(1, ry / rx);
    g.fillStyle = gr;
    g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill();
    g.restore();
  }
  const pat = paperPattern(g);
  if (pat) {
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 0.24;
    g.fillStyle = pat;
    g.fillRect(0, y0, W, Math.max(0, H - y0));
    g.restore();
  }
}
