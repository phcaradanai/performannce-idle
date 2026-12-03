// Genuine watercolor art engine: seamless cold-press cotton paper tooth,
// wet-on-wet pigment blooms, granulation washes, dried wet-edge pigment rings,
// and warm/cool tonal temperature shifts. Keeps all sprites cached once per theme/mode.
import { PAL, alpha, mixHex, shade, tint, mulberry, clamp, TAU, hexToRgb, keyHex, shadeHex } from './util.js';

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
  // with the GPU painter on, the frame pass owns grain and edges: sprites only get shape-level wash
  // (pooled light, warm-to-cool temperature) so the texture is never applied twice
  const lite = painterReady();
  const grainK = lite ? 0.1 : 0.45, edgeK = lite ? 0.25 : 1, poolK = lite ? 0.8 : 1;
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
      const gran = tVal * grainK + pool * poolK;
      const edgeDark = edge > 0 ? -Math.min(12, edge * 4.5) * edgeK : 0;

      d[p] = clamp(Math.round(d[p] + gran + tempShift * 1.0 + edgeDark * 0.85), 0, 255);
      d[p + 1] = clamp(Math.round(d[p + 1] + gran * 0.95 + tempShift * 0.35 + edgeDark), 0, 255);
      d[p + 2] = clamp(Math.round(d[p + 2] + gran * 0.9 - tempShift * 0.75 + edgeDark * 0.7), 0, 255);
      // Subtle translucent edge feathering (hand-painted brush softness inside sprite interiors)
      if (!lite && a > 180 && tVal < -7 && !edge) {
        d[p + 3] = clamp(a + Math.round(tVal * 0.65), 160, 255);
      }
    }
  }
  g.putImageData(img, 0, 0);
}

// ------------------------------------------------------------------ painterly brushwork helpers (unit space)
export function wcInkStroke(g, col, px, w = 1.15) {
  const inkCol = mixHex(shade(col, 0.48), PAL.ink, 0.25);
  g.strokeStyle = alpha(inkCol, 0.65);
  g.lineWidth = px * w * 0.9;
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

// An irregular hand-painted blob: the outline wanders the way a loaded brush does. Builds the path only.
export function wcBlobPath(g, cx, cy, rx, ry, rng, n = 13, jit = 0.2, rot = 0) {
  const pts = [];
  const ph = rng() * TAU;
  for (let i = 0; i < n; i++) {
    const a = ph + (i / n) * TAU;
    const k = 1 + (rng() - 0.5) * 2 * jit;
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  g.beginPath();
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  g.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); g.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
  g.closePath();
}
// A wash laid down as a shape: translucent body, then the darker rim pigment leaves as it dries.
export function wcPuddle(g, rng, cx, cy, rx, ry, col, a, rim = 0.5, rot = 0) {
  wcBlobPath(g, cx, cy, rx, ry, rng, 13, 0.22, rot);
  g.fillStyle = alpha(col, a); g.fill();
  g.strokeStyle = alpha(shade(col, 0.34), a * rim); g.lineWidth = Math.max(0.8, Math.min(rx, ry) * 0.05); g.stroke();
}

// Wet-on-wet sky: a deep glaze at the top that dries to a soft edge, blooms of warm and cool pigment
// with dried rims, and a warm blush resting on the horizon.
export function wcSkyWashes(ctx, W, H, hy, topCol, midCol, botCol, t) {
  if (!isWatercolor() || hy < 10) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, hy + 6);
  ctx.clip();
  const deepTop = mixHex(topCol, shade(topCol, 0.3), 0.55);
  const gl = ctx.createLinearGradient(0, 0, 0, hy * 0.78);
  gl.addColorStop(0, alpha(deepTop, 0.34)); gl.addColorStop(0.55, alpha(deepTop, 0.12)); gl.addColorStop(1, alpha(deepTop, 0));
  ctx.fillStyle = gl; ctx.fillRect(0, 0, W, hy * 0.8);
  const warm = mixHex(midCol, PAL.cream || '#fff5de', 0.24);
  const blush = mixHex(botCol, PAL.blossom || '#e8b4bc', 0.34);
  const cool = mixHex(topCol, midCol, 0.5);
  const hz = ctx.createLinearGradient(0, hy * 0.55, 0, hy + 6);
  hz.addColorStop(0, alpha(blush, 0)); hz.addColorStop(1, alpha(blush, 0.3));
  ctx.fillStyle = hz; ctx.fillRect(0, hy * 0.5, W, hy * 0.56);
  const r = mulberry(4417);
  const blooms = [
    [0.12, 0.30, 0.20, 0.30, warm, 0.15], [0.40, 0.18, 0.26, 0.20, cool, 0.17], [0.66, 0.34, 0.22, 0.28, blush, 0.19],
    [0.90, 0.22, 0.18, 0.26, warm, 0.13], [0.30, 0.64, 0.24, 0.22, blush, 0.18], [0.78, 0.68, 0.26, 0.20, warm, 0.11],
    [0.54, 0.50, 0.30, 0.16, cool, 0.12],
  ];
  blooms.forEach(([ux, uy, rx, ry, col, a], i) => {
    const drift = Math.sin(t * 0.012 + i * 1.9) * W * 0.012;
    wcPuddle(ctx, r, ux * W + drift, uy * hy, rx * W, ry * hy, col, a, 0.35, (r() - 0.5) * 0.3);
  });
  ctx.restore();
}

// Organic watercolor wash pools painted directly into static groundTex: big pooled shapes of warm and
// cool pigment with dried rims, so the meadow reads as laid-in washes rather than speckle.
export function wcGroundWashes(g, rng, W, H, y0, colA, colB, count, onLandFn) {
  if (!isWatercolor()) return;
  const palette = [
    mixHex(colA, PAL.cream || '#f7efd8', 0.35), colB, mixHex(colA, colB, 0.5),
    mixHex(colA, PAL.wheat || '#e2c482', 0.45), mixHex(colB, PAL.teal || '#79b5a8', 0.35), mixHex(colA, PAL.lavender || '#ae9ec5', 0.22),
  ];
  for (let i = 0; i < count; i++) {
    const x = rng() * W, y = y0 + rng() * Math.max(1, H - y0);
    if (onLandFn && !onLandFn(x, y)) continue;
    const rx = 26 + rng() * 96, ry = (10 + rng() * 30) * (H - y0 > 140 ? 1.3 : 1);
    const col = palette[(i * 7 + (rng() * 3 | 0)) % palette.length];
    const rot = (rng() - 0.5) * 0.5;
    wcPuddle(g, rng, x, y, rx, ry, col, 0.11 + rng() * 0.09, 0.55, rot);
    // a lifted highlight inside the pool where the brush ran dry
    wcBlobPath(g, x - rx * 0.18, y - ry * 0.22, rx * 0.5, ry * 0.4, rng, 9, 0.25, rot);
    g.fillStyle = alpha(mixHex(col, PAL.cream || '#fff5de', 0.6), 0.1); g.fill();
  }
  if (!painterReady()) {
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
}

// split-tone: the palette's key light warms the sunlit upper scene and its shadow hue settles into the
// foreground, so literal colours (cosmetics, clothes, effects) drift into the same atmosphere
export function keyGrade(ctx, x, y, w, h, flat = false) {
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  // seen from above the village sits low in a tall strip: keep the grade an even, gentle key wash with no heavy shade band
  if (flat) { g.addColorStop(0, alpha(keyHex(), 0.16)); g.addColorStop(1, alpha(keyHex(), 0.1)); }
  else { g.addColorStop(0, alpha(keyHex(), 0.24)); g.addColorStop(0.55, alpha(keyHex(), 0.1)); g.addColorStop(1, alpha(shadeHex(), 0.26)); }
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
}
// ------------------------------------------------------------------ the painter: one GPU pass over every scene pixel
// Sprites, creatures, weather, VFX, guests, ships and expedition scenes are all drawn by different code,
// so nothing is painted per asset. The finished scene is handed to a fragment shader that repaints it as
// layered washes: hand-tremor on every edge, wash-flattening, pigment pooling where colours meet, backruns,
// cool shadows, warm lights and cold-press granulation. Overlays (text, bubbles, HUD) are drawn afterwards.
let gl = null, glc = null, glProg = null, glDead = false, glLite = false;
const glTex = {}, glLoc = {};
let glSceneW = 0, glSceneH = 0, snap = null, snapRect = null;
export const paintStats = { ms: 0, calls: 0 };
export const setPaintLite = (v) => { glLite = !!v; };

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;
const FRAG = `
precision highp float;
uniform sampler2D uScene, uBase, uNoise;
uniform vec2 uCanvas;        // scene texture size (device px)
uniform vec4 uRect;          // region x, y, w, h (device px, top-left origin)
uniform float uBufH;         // height of the GL drawing buffer
uniform float uDpr, uAmt, uMask, uLite;
uniform vec3 uPaper, uCool, uWarm;

vec4 nz(vec2 uv) { return texture2D(uNoise, uv); }
vec3 S(vec2 cp) {
  vec2 lo = uRect.xy + 0.5, hi = uRect.xy + uRect.zw - 0.5;
  return texture2D(uScene, clamp(cp, lo, hi) / uCanvas).rgb;
}
float Y(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void main() {
  vec2 q = vec2(gl_FragCoord.x, uBufH - gl_FragCoord.y);
  vec2 cp = uRect.xy + q;
  vec2 pp = cp / uDpr;                        // paper space, css px
  vec3 orig = S(cp);
  float amt = uAmt;

  // --- hand tremor: edges wander like a loaded brush, never pixel-noisy
  vec4 nA = nz(pp / 640.0);
  vec4 nB = nz(pp / 170.0 + 0.31);
  vec2 trem = (vec2(nB.g, nB.b) - 0.5) * 2.6 + (vec2(nA.g, nA.b) - 0.5) * 2.0;
  vec2 p0 = cp + trem * uDpr * 0.62 * amt * (1.0 - uMask);   // overlays keep still edges so letters stay legible

  // --- wash flattening (Kuwahara): fine render detail melts into flat pigment, edges stay
  vec3 K; float e1 = 0.0, side = 0.0;
  if (uLite > 0.5) {
    K = S(p0);
  } else {
    float d = 1.15 * uDpr;
    vec3 m[4]; float v[4];
    for (int i = 0; i < 4; i++) {
      vec2 sg = vec2(i == 0 || i == 2 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0) * d;
      vec3 a0 = S(p0), a1 = S(p0 + vec2(sg.x, 0.0)), a2 = S(p0 + vec2(0.0, sg.y)), a3 = S(p0 + sg);
      vec3 mu = (a0 + a1 + a2 + a3) * 0.25;
      float l0 = Y(a0), l1 = Y(a1), l2 = Y(a2), l3 = Y(a3), lm = Y(mu);
      m[i] = mu;
      v[i] = ((l0 - lm) * (l0 - lm) + (l1 - lm) * (l1 - lm) + (l2 - lm) * (l2 - lm) + (l3 - lm) * (l3 - lm)) * 0.25;
    }
    float w0 = 1.0 / (1.0 + 500.0 * v[0]), w1 = 1.0 / (1.0 + 500.0 * v[1]);
    float w2 = 1.0 / (1.0 + 500.0 * v[2]), w3 = 1.0 / (1.0 + 500.0 * v[3]);
    w0 *= w0; w1 *= w1; w2 *= w2; w3 *= w3;
    K = (m[0] * w0 + m[1] * w1 + m[2] * w2 + m[3] * w3) / (w0 + w1 + w2 + w3);
    K = mix(S(p0), K, 0.9);
    float e = max(max(length(m[0] - m[3]), length(m[1] - m[2])), max(length(m[0] - m[1]), length(m[2] - m[3])));
    e1 = smoothstep(0.05, 0.34, e);
    float ln = (Y(m[0]) + Y(m[1]) + Y(m[2]) + Y(m[3])) * 0.25;
    side = clamp((ln - Y(K)) * 6.0, 0.0, 1.0);
  }
  vec3 C = K;

  // --- clarity: what is lighter or darker than its surroundings steps forward, so focal
  //     buildings, the core and the heroes read against the soft washes (mean-preserving)
  if (uLite < 0.5) {
    float r1 = 6.0 * uDpr, r2 = 15.0 * uDpr;
    float Lb = (Y(S(cp + vec2(r1, 0.0))) + Y(S(cp - vec2(r1, 0.0))) + Y(S(cp + vec2(0.0, r1))) + Y(S(cp - vec2(0.0, r1)))
              + Y(S(cp + vec2(r2, 0.0))) + Y(S(cp - vec2(r2, 0.0))) + Y(S(cp + vec2(0.0, r2))) + Y(S(cp - vec2(0.0, r2)))) * 0.125;
    C *= 1.0 + clamp(Y(K) - Lb, -0.22, 0.22) * 0.6 * amt;
  }

  // --- pigment pools where one wash meets another: deeper, richer, never grey
  vec3 deep = pow(clamp(K, 0.0, 1.0), vec3(1.34)) * vec3(0.97, 0.95, 1.0);
  C = mix(C, deep, e1 * (0.30 + 0.70 * side) * 0.72 * amt);

  float L = Y(C);
  float pig = clamp(1.15 - L * 1.05, 0.14, 1.0);

  // --- wet-in-wet mottling, zero-mean so the palette keeps its balance
  float mot = (nA.r - 0.5) * 0.12 + (nA.g - 0.5) * 0.07 + (nB.r - 0.5) * 0.05;
  C *= 1.0 + mot * (0.2 + pig * 1.1) * amt;
  float wander = (nA.b - 0.5) * 0.07 * amt;
  C.r *= 1.0 + wander; C.b *= 1.0 - wander;

  // --- backruns: a pale bloom with a dried darker rim
  float bb = nz(pp / 250.0 + vec2(0.77, 0.21)).g;
  float ring = smoothstep(0.50, 0.60, bb) * (1.0 - smoothstep(0.60, 0.70, bb));
  float inside = smoothstep(0.60, 0.74, bb);
  float midMask = smoothstep(0.22, 0.48, L) * (1.0 - smoothstep(0.78, 0.94, L));
  C *= 1.0 - ring * 0.035 * midMask * amt;
  C = mix(C, mix(C, uPaper, 0.5), inside * 0.08 * midMask * amt);

  // --- layered glazes: value settles into a few soft, irregular tonal steps
  float jit = (nz(pp / 310.0 + 0.13).g - 0.5) * 1.15 + (nz(pp / 80.0).b - 0.5) * 0.5;
  float X = L * 7.0 + jit;
  float fl = floor(X);
  float st = smoothstep(0.12, 0.88, X - fl);
  float Lq = (fl + st - jit) / 7.0;
  C *= mix(1.0, clamp(Lq / max(L, 0.05), 0.92, 1.08), 0.4 * amt * smoothstep(0.06, 0.28, L));

  // --- colour temperature: cool lavender shadows, sunlit warm lights
  L = Y(C);
  C *= mix(vec3(1.0), uCool, smoothstep(0.58, 0.14, L) * 0.34 * amt);
  C = mix(C, C * uWarm, smoothstep(0.58, 0.92, L) * 0.45 * amt);

  // --- vibrance + glaze contrast so the palette glows instead of fading
  float mx = max(C.r, max(C.g, C.b)), mn = min(C.r, min(C.g, C.b));
  float Lc = Y(C);
  float vib = 1.0 + 0.12 * amt * (1.0 - smoothstep(0.0, 0.42, mx - mn));
  C = mix(vec3(Lc), C, vib);
  float Lt = mix(Lc, Lc * Lc * (3.0 - 2.0 * Lc), 0.30 * amt);
  C *= clamp(Lt / max(Lc, 0.03), 0.72, 1.24);

  // --- cold-press paper: pigment settles into the valleys (dark tones), highlights stay clean
  L = Y(C);
  pig = clamp(1.15 - L * 1.05, 0.14, 1.0);
  float tooth = nz(pp / 256.0).a - 0.5;
  float tooth2 = nz(pp / 97.0 + 0.5).b - 0.5;
  C *= 1.0 + (tooth * 0.2 + tooth2 * 0.10) * amt * (0.30 + pig * 0.7);
  // dry-brush drag: long fibres that follow the stroke
  vec2 sr = vec2(pp.x * 0.93 + pp.y * 0.37, -pp.x * 0.37 + pp.y * 0.93);
  float streak = nz(vec2(sr.x / 420.0, sr.y / 52.0)).g - 0.5;
  C *= 1.0 + streak * 0.085 * amt * (0.35 + pig);
  // paper showing through: sparse bright specks and a faint warm cotton cast in the lights
  float speck = smoothstep(0.80, 0.90, tooth + 0.5) * pig;
  C = mix(C, uPaper, speck * 0.16 * amt);
  C *= mix(vec3(1.0), vec3(1.0, 0.994, 0.975), smoothstep(0.7, 0.95, Y(C)) * 0.6 * amt);

  C = clamp(C * (1.0 + 0.015 * amt), 0.0, 1.0);   // glazes are transparent: the paper keeps the light up
  if (uMask > 0.5) {
    vec3 b = texture2D(uBase, vec2(q.x / uRect.z, q.y / uRect.w)).rgb;
    float diff = max(abs(orig.r - b.r), max(abs(orig.g - b.g), abs(orig.b - b.b)));
    C = mix(orig, C, smoothstep(0.012, 0.07, diff));
  }
  gl_FragColor = vec4(C, 1.0);
}`;

function periodic(N, lat, seed) {
  const r = mulberry(seed), g = new Float32Array(lat * lat), out = new Float32Array(N * N);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const sm = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < N; y++) {
    const fy = (y / N) * lat, y0 = Math.floor(fy), ty = sm(fy - y0), ya = y0 % lat, yb = (y0 + 1) % lat;
    for (let x = 0; x < N; x++) {
      const fx = (x / N) * lat, x0 = Math.floor(fx), tx = sm(fx - x0), xa = x0 % lat, xb = (x0 + 1) % lat;
      const a = g[ya * lat + xa], b = g[ya * lat + xb], c = g[yb * lat + xa], d = g[yb * lat + xb];
      out[y * N + x] = (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
    }
  }
  return out;
}
function noiseBytes() {
  const N = 256, px = new Uint8Array(N * N * 4);
  const chans = [
    [[3, 0.72], [7, 0.28]],       // R: big pigment blooms
    [[10, 0.7], [23, 0.3]],       // G: mid washes
    [[26, 0.65], [53, 0.35]],     // B: small mottling
  ].map((oct, ci) => {
    const a = new Float32Array(N * N);
    oct.forEach(([lat, wgt], k) => { const n = periodic(N, lat, 311 + ci * 17 + k * 5); for (let i = 0; i < a.length; i++) a[i] += n[i] * wgt; });
    return a;
  });
  // A: fine paper tooth, lightly smoothed white noise
  const w = new Float32Array(N * N), rr = mulberry(8123);
  for (let i = 0; i < w.length; i++) w[i] = rr();
  const A = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += w[((y + dy + N) % N) * N + ((x + dx + N) % N)] * (dx && dy ? 1 : dx || dy ? 2 : 4);
    A[y * N + x] = s / 16;
  }
  chans.push(A);
  chans.forEach((a, ci) => {
    let lo = 1, hi = 0;
    for (let i = 0; i < a.length; i++) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); }
    for (let i = 0; i < a.length; i++) px[i * 4 + ci] = Math.round(((a[i] - lo) / (hi - lo)) * 255);
  });
  return px;
}

function initGL() {
  if (gl || glDead) return !!gl;
  try {
    glc = document.createElement('canvas');
    glc.width = glc.height = 16;
    gl = glc.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('no webgl');
    glc.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; glProg = null; glDead = true; changeHook(mode); });
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    glProg = gl.createProgram();
    gl.attachShader(glProg, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(glProg, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(glProg);
    if (!gl.getProgramParameter(glProg, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(glProg));
    gl.useProgram(glProg);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(glProg, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['uScene', 'uBase', 'uNoise', 'uCanvas', 'uRect', 'uBufH', 'uDpr', 'uAmt', 'uMask', 'uLite', 'uPaper', 'uCool', 'uWarm']) glLoc[n] = gl.getUniformLocation(glProg, n);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    const mk = (unit, wrap) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return t;
    };
    glTex.scene = mk(0, gl.CLAMP_TO_EDGE);
    glTex.base = mk(1, gl.CLAMP_TO_EDGE);
    glTex.noise = mk(2, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseBytes());
    gl.uniform1i(glLoc.uScene, 0); gl.uniform1i(glLoc.uBase, 1); gl.uniform1i(glLoc.uNoise, 2);
  } catch (err) {
    console.warn('[watercolor] GPU painter unavailable, using the sprite-level wash', err);
    gl = null; glDead = true;
  }
  return !!gl;
}
// True when the GPU painter will run (so the CPU sprite wash can step back and not double the texture).
export const painterReady = () => isWatercolor() && initGL();

const rgb01 = (hex) => hexToRgb(hex).map((v) => v / 255);
function runPainter(src, rx, ry, rw, rh, dpr, amt, masked) {
  const t0 = performance.now();
  const cw = src.width, ch = src.height;
  // one drawing buffer the size of the scene canvas serves every region painted on it
  if (glc.width !== cw || glc.height !== ch) { glc.width = cw; glc.height = ch; }
  const bufH = glc.height;
  gl.viewport(0, bufH - rh, rw, rh);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, glTex.scene);
  if (glSceneW !== cw || glSceneH !== ch) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); glSceneW = cw; glSceneH = ch; }
  else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
  if (masked && snap) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, glTex.base);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, snap);
  }
  gl.uniform2f(glLoc.uCanvas, cw, ch);
  gl.uniform4f(glLoc.uRect, rx, ry, rw, rh);
  gl.uniform1f(glLoc.uBufH, bufH);
  gl.uniform1f(glLoc.uDpr, Math.max(0.5, dpr));
  gl.uniform1f(glLoc.uAmt, amt);
  gl.uniform1f(glLoc.uMask, masked ? 1 : 0);
  gl.uniform1f(glLoc.uLite, glLite || masked ? 1 : 0);
  const paper = rgb01(mixHex(PAL.cream, '#ffffff', 0.35));
  // tints are value-neutral (luma 1) so they shift hue, never the lightness of the palette
  const neutral = (c) => { const y = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114; return c.map((v) => v / y); };
  const cool = neutral(rgb01(mixHex('#ffffff', shadeHex(), 0.36)));
  const warm = neutral(rgb01(mixHex('#ffffff', keyHex(), 0.62)));
  gl.uniform3f(glLoc.uPaper, paper[0], paper[1], paper[2]);
  gl.uniform3f(glLoc.uCool, cool[0], cool[1], cool[2]);
  gl.uniform3f(glLoc.uWarm, warm[0], warm[1], warm[2]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  paintStats.ms = paintStats.ms * 0.9 + (performance.now() - t0) * 0.1; paintStats.calls++;
}
function deviceRect(ctx, x, y, w, h) {
  const m = ctx.getTransform();
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const x0 = Math.max(0, Math.floor(x * m.a + m.e)), y0 = Math.max(0, Math.floor(y * m.d + m.f));
  const x1 = Math.min(cw, Math.ceil((x + w) * m.a + m.e)), y1 = Math.min(ch, Math.ceil((y + h) * m.d + m.f));
  return [x0, y0, x1 - x0, y1 - y0, m.a];
}

// Repaint a region of the finished scene (CSS px, current transform). Returns false when the caller should
// fall back to the plain paper overlay (classic mode, or no GPU).
export function paintScene(ctx, x, y, w, h, amt = 1) {
  if (!isWatercolor() || !initGL()) return false;
  const [rx, ry, rw, rh, dpr] = deviceRect(ctx, x, y, w, h);
  if (rw < 8 || rh < 8) return true;
  try {
    runPainter(ctx.canvas, rx, ry, rw, rh, dpr, amt, false);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.filter = 'none';
    ctx.drawImage(glc, 0, 0, rw, rh, rx, ry, rw, rh);
    ctx.restore();
  } catch (err) { glDead = true; gl = null; return false; }
  return true;
}

// Things drawn over the finished, already-painted scene (visitors at the glass, cameo moths) are painted too,
// but only where they changed pixels, so the text and HUD already on screen are left crisp.
export function beginOverlayPaint(ctx, x, y, w, h) {
  snapRect = null;
  if (!isWatercolor() || !initGL()) return;
  const [rx, ry, rw, rh, dpr] = deviceRect(ctx, x, y, w, h);
  if (rw < 8 || rh < 8) return;
  if (!snap) snap = document.createElement('canvas');
  if (snap.width !== rw || snap.height !== rh) { snap.width = rw; snap.height = rh; }
  const g = snap.getContext('2d');
  g.globalCompositeOperation = 'copy';
  g.drawImage(ctx.canvas, rx, ry, rw, rh, 0, 0, rw, rh);
  snapRect = [rx, ry, rw, rh, dpr];
}
export function endOverlayPaint(ctx) {
  if (!snapRect || !gl) { snapRect = null; return; }
  const [rx, ry, rw, rh, dpr] = snapRect;
  snapRect = null;
  try {
    runPainter(ctx.canvas, rx, ry, rw, rh, dpr, 0.8, true);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(glc, 0, 0, rw, rh, rx, ry, rw, rh);
    ctx.restore();
  } catch (err) { glDead = true; gl = null; }
}
