// A small, reusable sky texture. Each sheet has a soft luminous hem and longer,
// cooler rays that dissolve upward into the night.
import { H, alpha, clamp, hexToRgb, lerp, mixHex, smooth, theme, themeGen } from './util.js';

const WIDTH = 320, HEIGHT = 112, PROFILE = 128;
const CURTAINS = [
  { center: 0.70, spread: 0.51, hem: 0.43, rise: 0.40, phase: 2.8, opacity: 0.37,
    colors: ['#a07bd0', '#9e7bcd', '#789cda', '#77cede', '#98ddd9', '#64aab6'] },
  { center: 0.36, spread: 0.65, hem: 0.60, rise: 0.56, phase: 0.6, opacity: 0.98,
    colors: ['#ad7bc7', '#a18acf', '#67b1d5', '#68d6bc', '#a7f2bd', '#68b9a3'] },
  { center: 0.79, spread: 0.48, hem: 0.74, rise: 0.46, phase: 4.7, opacity: 0.59,
    colors: ['#c789b7', '#b185c7', '#888fda', '#81cce2', '#a3e5cf', '#6abbbf'] },
];
// Position from the vanishing upper rays to the soft edge below the hem.
const STOPS = [0, 0.22, 0.46, 0.69, 0.84, 1];
const OPACITY = [0, 0.20, 0.44, 0.77, 0.97, 0];
let canvas, painter, pixels, skyWash, washHeight;
let lastFrame = -1, lastPalette = -1, profiles;

function paintProfiles() {
  return CURTAINS.map(({ colors }) => {
    const stops = colors.map((color) => {
      const rgb = hexToRgb(H(color, 0.18));
      // Lift the pigments once against the night grade.
      const lightness = rgb[0] * 0.213 + rgb[1] * 0.715 + rgb[2] * 0.072;
      return rgb.map((channel) => clamp((lightness + (channel - lightness) * 1.15) * 1.17, 0, 255));
    });
    const profile = new Float32Array(PROFILE * 4);
    let segment = 0;
    for (let i = 0; i < PROFILE; i++) {
      const u = i / (PROFILE - 1);
      if (u > STOPS[segment + 1]) segment++;
      const f = smooth((u - STOPS[segment]) / (STOPS[segment + 1] - STOPS[segment]));
      for (let c = 0; c < 3; c++) profile[i * 4 + c] = lerp(stops[segment][c], stops[segment + 1][c], f);
      profile[i * 4 + 3] = lerp(OPACITY[segment], OPACITY[segment + 1], f);
    }
    return profile;
  });
}

function paintCurtain(data, profile, curtain, t) {
  const { center, spread, hem, rise, phase, opacity } = curtain;
  const drift = Math.sin(t * 0.032 + phase) * 0.065;
  for (let x = 0; x < WIDTH; x++) {
    const u = x / (WIDTH - 1);
    const v = u - drift;
    const envelope = smooth(clamp((1 - Math.abs(v - center) / spread) * 1.28));
    if (envelope < 0.005) continue;

    // Broad folds move slowly past one another. Finer rays bunch in the
    // folds and breathe at a separate rate, so the hem never moves in lockstep.
    const sweep = 7.5 * v + phase;
    const bend = Math.sin(sweep + t * 0.058);
    const fold = Math.sin(15 * v + 1.8 * bend - t * 0.071 + phase);
    const rays = 0.5 + 0.5 * Math.sin(126 * v + 2.5 * fold - t * 0.24);
    const seams = 0.5 + 0.5 * Math.sin(57 * v + 1.6 * bend + t * 0.09);
    const shimmer = 0.47 + 0.19 * fold + 0.19 * seams + 0.23 * rays * rays;
    const bottom = HEIGHT * (hem + bend * 0.139 + fold * 0.061 - (u - 0.5) * 0.11);
    const length = HEIGHT * rise * (0.72 + 0.16 * bend + 0.20 * seams + 0.19 * rays);
    const top = bottom - length;
    const strength = opacity * envelope;

    for (let y = Math.max(0, Math.ceil(top)); y < Math.min(HEIGHT, bottom); y++) {
      const depth = (y - top) / length;
      const k = Math.round(depth * (PROFILE - 1)) * 4;
      const a = profile[k + 3] * strength * lerp(shimmer, 0.87 + fold * 0.12, depth);
      if (a < 1 / 255) continue;
      const i = (y * WIDTH + x) * 4;
      const under = data[i + 3] / 255 * (1 - a);
      const combined = a + under;
      const weight = a / combined;
      for (let c = 0; c < 3; c++) data[i + c] = lerp(data[i + c], profile[k + c], weight);
      data[i + 3] = combined * 255;
    }
  }
}

export function drawAurora(ctx, width, skyHeight, time, intensity) {
  if (skyHeight < 18 || intensity < 0.01) return;
  if (!canvas) {
    canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
    painter = canvas.getContext('2d');
    pixels = painter.createImageData(WIDTH, HEIGHT);
  }

  const frame = Math.floor(time * 12);
  if (frame !== lastFrame || themeGen !== lastPalette) {
    if (themeGen !== lastPalette) {
      profiles = paintProfiles();
      lastPalette = themeGen;
      skyWash = null;
    }
    lastFrame = frame;
    pixels.data.fill(0);
    CURTAINS.forEach((curtain, i) => paintCurtain(pixels.data, profiles[i], curtain, time));
    painter.putImageData(pixels, 0, 0);
  }

  // A cool wash keeps the curtains legible against the brightest palette's night
  // sky while fading out well before the horizon.
  if (!skyWash || washHeight !== skyHeight) {
    const ink = mixHex('#243c67', theme.shadeCol, 0.25);
    skyWash = ctx.createLinearGradient(0, 0, 0, skyHeight);
    skyWash.addColorStop(0, alpha(ink, 0.48));
    skyWash.addColorStop(0.54, alpha(ink, 0.32));
    skyWash.addColorStop(0.90, alpha(ink, 0));
    washHeight = skyHeight;
  }
  ctx.save();
  ctx.globalAlpha *= clamp(intensity);
  ctx.fillStyle = skyWash;
  ctx.fillRect(0, 0, width, skyHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(canvas, 0, 0, width, skyHeight);
  ctx.restore();
}
