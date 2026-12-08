// Painterly procedural art. Static things (buildings, trees, props) are painted
// once into offscreen canvases per view + zoom and then blitted; living things
// (people, creatures, effects) are drawn each frame with cheap vector strokes.
import { paintPerspectiveHouse, paintPerspectiveMarket, paintPerspectiveKeep, paintPerspectiveGate } from './perspective-buildings.js';
import { MOBS } from './mobs.js';
import { TRACE } from './lab-trace.js';
import { cam, sceneryScale } from './cam.js';
import { PAL, pc, themeGen, shade, tint, alpha, mixHex, mulberry, TAU, clamp, lerp, hexToRgb, H as harmonize, theme } from './util.js';
import { isWatercolor, watercolorizeSprite, wcWash, wcFoliage, wcInkStroke } from './watercolor.js';
import { equipped } from './cosmetics.js';
import { SB, CRAFT, VALLEY, OVERLOOK, WORKSHOP, LANTERN, HEARTH } from './artdir.js';
import { AX, AZ, BX, BZ, LIFT } from './perspective.js';
import { paintPerspectiveMine, paintPerspectiveArcher, paintPerspectiveMage } from './perspective-landmarks.js';
import { paintPerspectiveMill, paintPerspectiveBell } from './perspective-works.js';
import { contourWidth } from './contours.js';
import { conform } from './craft.js';
import { cfElderOak, cfBellTower, cfLibrary, cfObservatory, cfSkyHarbor, cfSpire } from './craft-landmarks.js';
import { cfProp, cfRiftFrame } from './craft-props.js';
import { inked, inkWidth, isInking, lightLayer } from './ink.js';
import { IW, beginInkSession, endInkSession } from './inkwell.js';
import { iwHouseSprite } from './iw-build.js';
import { iwTrunk, iwCanopy, iwBush, iwRock } from './iw-nature.js';
import { iwDrawPerson } from './iw-people.js';
import { iwCastle, iwTower, iwWindmill, iwGranary, iwForge, iwMine, iwGate } from './iw-landmarks.js';

// ------------------------------------------------------------------ sprite cache
const spriteCache = new Map();
const glowCache = new Map();
const puffCache = new Map();
export function clearSprites() { spriteCache.clear(); glowCache.clear(); puffCache.clear(); }

const SPRITE_LODS = [12, 18, 28, 44];
const CLOSE_SHOWCASE_LOD = 56; // the 3.6× camera can present sprites at 54 CSS px per unit
// The cache is a least-recently-used list, so a scene that asks for more distinct sprites than it holds misses on every one of
// them, every frame. The vale's overview asks for about 270 (87 tree shapes in two parts, houses, props, bushes): keep room above that.
const MAX_SPRITES = 420;

// classic painters that Crafted Ink keeps but conforms (rebuilt ones use their own keys, starting with cf)
const CONFORM = /^(proj:|spire:|scaffold:|site|isle:|plot|flowers:|prop:|ornament:|riftframe|province:|whale)/;
export function sprite(key, wU, hU, painter, foot = 0) {
  if (TRACE.on) TRACE.sprites.add(key);
  const dpr = cam.dpr;
  const closeArchitecture = cam.perspective && key.startsWith('perspective:');
  const target = cam.ks * (closeArchitecture ? 0.92 : 0.9);
  const bakeKs = SPRITE_LODS.find((b) => b >= target) ?? (closeArchitecture ? CLOSE_SHOWCASE_LOD : SPRITE_LODS.at(-1));
  const view = cam.perspective ? 'perspective' : VALLEY && cam.showcase ? 'showcase' : cam.view;
  const fk = key + '|' + view + '|' + bakeKs + '|' + dpr + (isWatercolor() ? '|wc' : '|cl');
  let s = spriteCache.get(fk);
  if (s) {
    spriteCache.delete(fk);
    spriteCache.set(fk, s);
    return s;
  }
  const pad = 0.7;
  const cw = Math.max(2, Math.ceil((wU + pad * 2) * bakeKs * dpr));
  const ch = Math.max(2, Math.ceil((hU + foot + pad * 2) * bakeKs * dpr));
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const g = c.getContext('2d');
  g.scale(bakeKs * dpr, bakeKs * dpr);
  g.translate(wU / 2 + pad, hU + pad);
  g.lineJoin = 'round'; g.lineCap = 'round';
  // Inkwell in Watercolor: the wash is laid first and the ink goes down after it (ink-and-wash), so lines stay crisp
  if (IW) beginInkSession(isWatercolor());
  const meta = painter(g, cam.view, 1 / bakeKs) || {};
  if (isWatercolor()) {
    let seed = 17;
    for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) | 0;
    watercolorizeSprite(c, key, Math.abs(seed));
  }
  if (IW) endInkSession(g);
  // Crafted Ink: a painter not yet rebuilt still gets the standard's edge and form light (see craft.js)
  if (CRAFT && CONFORM.test(key) && !key.includes(':valley')) conform(c, bakeKs * dpr * 0.06);
  if (PAL.snow && !/^(cloud|whale|plot|flowers|isle|province:igloo:valley)/.test(key)) snowfall(c, Math.max(2.5, bakeKs * dpr * 0.22));
  const axU = wU / 2 + pad, ayU = hU + pad;
  const wU2 = cw / (bakeKs * dpr), hU2 = ch / (bakeKs * dpr);
  s = {
    c, meta, bakeKs,
    get ax() { return axU * cam.ks; },
    get ay() { return ayU * cam.ks; },
    get w() { return wU2 * cam.ks; },
    get h() { return hU2 * cam.ks; },
  };
  if (spriteCache.size >= MAX_SPRITES) {
    const oldest = spriteCache.keys().next().value;
    if (oldest !== undefined) spriteCache.delete(oldest);
  }
  spriteCache.set(fk, s);
  return s;
}
// Lay a soft cap of snow on the first opaque pixel of each column (roofs, canopies,
// wall tops), done once when the sprite is painted.
function snowfall(c, th) {
  const g = c.getContext('2d', { willReadFrequently: true });
  const w = c.width, h = c.height;
  const img = g.getImageData(0, 0, w, h), d = img.data;
  const [r0, g0, b0] = hexToRgb(PAL.snow);
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h && d[(y * w + x) * 4 + 3] < 140) y++;
    if (y >= h - 2) continue;
    const t = th * (0.75 + 0.35 * Math.sin(x * 0.37) * Math.sin(x * 0.11));
    for (let k = 0; k < t && y + k < h; k++) {
      const i = ((y + k) * w + x) * 4;
      if (d[i + 3] < 60) break;
      const a = k > t - 1.5 ? 0.6 : 1;
      d[i] = d[i] + (r0 - d[i]) * a; d[i + 1] = d[i + 1] + (g0 - d[i + 1]) * a; d[i + 2] = d[i + 2] + (b0 - d[i + 2]) * a;
    }
  }
  g.putImageData(img, 0, 0);
}
export function blit(ctx, s, sx, sy, sc = 1, flip = false) {
  if (flip) {
    ctx.save(); ctx.translate(sx, sy); ctx.scale(-1, 1);
    ctx.drawImage(s.c, -s.ax * sc, -s.ay * sc, s.w * sc, s.h * sc);
    ctx.restore();
  } else ctx.drawImage(s.c, sx - s.ax * sc, sy - s.ay * sc, s.w * sc, s.h * sc);
}

// The crown attaches inside the foliage and sways about the join with the trunk.
export function blitTree(ctx, trunk, crown, x, y, scale = 1, sway = 0) {
  const unit = cam.ks * scale;
  const joint = y - trunk.meta.h * unit;
  const offset = -(crown.meta.joinY ?? 0) * unit;
  blit(ctx, trunk, x, y, scale);
  if (!sway) { blit(ctx, crown, x, joint + offset, scale); return; }
  ctx.save();
  ctx.translate(x, joint);
  ctx.transform(1, 0, -sway / unit, 1, 0, 0);
  blit(ctx, crown, 0, offset, scale);
  ctx.restore();
}

// soft glow sprites for the lighting pass (additive) and soft puffs for smoke/mist
export function glow(color) {
  let c = glowCache.get(color);
  if (c) return c;
  if (glowCache.size > 96) glowCache.clear();   // continuously blended colours must not leak a canvas per frame
  c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  // Tightened source-attached falloff so direct halos warm shapes without milky white wash
  gr.addColorStop(0, alpha(color, 0.85));
  gr.addColorStop(0.14, alpha(color, 0.45));
  gr.addColorStop(0.34, alpha(color, 0.15));
  gr.addColorStop(0.62, alpha(color, 0.035));
  gr.addColorStop(1, alpha(color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  glowCache.set(color, c);
  return c;
}
// Glow Intensity (Atelier > Settings): decorative glow follows `fx.glow` (0 = off, 1 = as painted, up to 1.5);
// signals (telemetry, combat, events) use drawGlowSignal, which keeps a readable floor even when glow is off.
export const fx = { glow: 1, lean: 0 };   // lean: how far a gale pushes people over (set once per frame by weathering.js)
const GLOW_KEY = 'coreDefender.glow';
try { const v = parseFloat(localStorage.getItem(GLOW_KEY)); if (Number.isFinite(v)) fx.glow = Math.max(0, Math.min(1.5, v)); } catch (_) {}
let glowT = 0;
export function setGlow(v) {
  fx.glow = Math.max(0, Math.min(1.5, Math.round(v * 100) / 100));
  try { localStorage.setItem(GLOW_KEY, String(fx.glow)); } catch (_) {}
  // glow baked into cached sprites is repainted once the slider settles; live glow follows at once
  clearTimeout(glowT); glowT = setTimeout(clearSprites, 220);
}
export const signalGlow = () => 0.62 + 0.38 * Math.min(fx.glow, 1) + Math.max(0, fx.glow - 1) * 0.5;
export function drawGlow(ctx, sx, sy, r, color, a = 1) {
  a *= fx.glow;
  if (a <= 0.01 || r < 1) return;
  const L = lightLayer(ctx); if (L) ctx = L;   // inside an inked figure: light stays outside the contour
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(glow(color), sx - r, sy - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}
// a soft blob that is not light at all (shadows, mist): never touched by Glow Intensity
export function drawGlowPlain(ctx, sx, sy, r, color, a = 1) {
  if (a <= 0.01 || r < 1) return;
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(glow(color), sx - r, sy - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}
export function drawGlowSignal(ctx, sx, sy, r, color, a = 1) {
  a *= signalGlow();
  if (a <= 0.01 || r < 1) return;
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(glow(color), sx - r, sy - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}
export function softPuff(color) {
  let c = puffCache.get(color);
  if (c) return c;
  if (puffCache.size > 96) puffCache.clear();
  c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(46, 44, 4, 48, 48, 46);
  gr.addColorStop(0, alpha(color, 0.92));
  gr.addColorStop(0.55, alpha(color, 0.5));
  gr.addColorStop(1, alpha(color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
  puffCache.set(color, c);
  return c;
}
export function drawPuff(ctx, sx, sy, rx, ry, color, a = 1) {
  if (a <= 0.01 || rx < 0.8 || ry < 0.8) return;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * a;
  ctx.drawImage(softPuff(color), sx - rx, sy - ry, rx * 2, ry * 2);
  ctx.globalAlpha = prev;
}

// ------------------------------------------------------------------ painterly helpers (unit space)
function vgrad(g, y0, y1, c0, c1) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, c0); gr.addColorStop(1, c1); return gr; }
function hgrad(g, x0, x1, c0, c1) { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, c0); gr.addColorStop(1, c1); return gr; }
function coolShade(col, amt = 0.26, pull = 0.24) {
  return mixHex(shade(col, amt), theme.shadeCol, pull);
}
// cylindrical volume: warm sunlit left band, midtone, cool core shadow, subtle sky bounce at far right
function cylGrad(g, x0, x1, col, hi = 0.30, lo = 0.24) {
  const gr = g.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, tint(col, hi * 0.72));
  gr.addColorStop(0.22, tint(col, hi));
  gr.addColorStop(0.56, col);
  gr.addColorStop(0.84, coolShade(col, lo, 0.22));
  gr.addColorStop(1, coolShade(col, lo * 0.65, 0.18));
  return gr;
}
function eaveShadow(g, x, y, w, h = 0.28, a = 0.30) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, alpha(theme.shadeCol, a));
  gr.addColorStop(0.55, alpha(theme.shadeCol, a * 0.42));
  gr.addColorStop(1, alpha(theme.shadeCol, 0));
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
}
function outline(g, col, px, w = 1.1) {
  if (isWatercolor()) { wcInkStroke(g, col, px, w); return; }
  if (OVERLOOK) {
    g.strokeStyle = mixHex(PAL.ink, shade(col, 0.38), 0.28);
    g.lineWidth = contourWidth(px, clamp(w / 1.1, 0.55, 1.12)); g.stroke(); return;
  }
  g.strokeStyle = alpha(shade(col, 0.48), 0.62); g.lineWidth = px * w * 0.87; g.stroke();
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
// dabs of paint clipped to the current path
function dabs(g, rng, x, y, w, h, n, col, a, size) {
  g.save(); g.clip();
  for (let i = 0; i < n; i++) {
    g.fillStyle = alpha(col, a * (0.5 + rng() * 0.5));
    g.beginPath();
    g.ellipse(x + rng() * w, y + rng() * h, size * (0.6 + rng()), size * (0.35 + rng() * 0.4), rng() * 0.6 - 0.3, 0, TAU);
    g.fill();
  }
  g.restore();
}
function groundShadow(g, w, d = 0.35) {
  // directional lower-right anchor shadow + tight contact ambient occlusion
  const ox = w * 0.22, oy = d * 0.14;
  const gr1 = g.createRadialGradient(ox, oy, 0, ox, oy, w * 1.12);
  gr1.addColorStop(0, alpha(theme.shadeCol, isWatercolor() ? 0.22 : 0.18));
  gr1.addColorStop(0.6, alpha(theme.shadeCol, isWatercolor() ? 0.11 : 0.08));
  gr1.addColorStop(1, alpha(theme.shadeCol, 0));
  g.fillStyle = gr1;
  g.save(); g.translate(ox, oy); g.scale(1.08, d); g.beginPath(); g.arc(0, 0, w, 0, TAU); g.fill(); g.restore();

  const gr = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.92);
  gr.addColorStop(0, alpha(theme.shadeCol, 0.38));
  gr.addColorStop(0.58, alpha(theme.shadeCol, isWatercolor() ? 0.24 : 0.18));
  gr.addColorStop(1, alpha(theme.shadeCol, 0));
  g.fillStyle = gr;
  g.save(); g.scale(1, d * 0.92); g.beginPath(); g.arc(0, 0, w * 0.92, 0, TAU); g.fill(); g.restore();
}
function stonesRow(g, rng, x0, x1, y0, y1, col) {
  const h = y1 - y0;
  let x = x0;
  while (x < x1) {
    const w = 0.35 + rng() * 0.35;
    rr(g, x + 0.03, y0 + 0.03, Math.min(w, x1 - x) - 0.06, h - 0.06, 0.08);
    g.fillStyle = mixHex(col, rng() < 0.5 ? PAL.cream : theme.shadeCol, rng() * 0.15);
    g.fill();
    x += w;
  }
}
function brickWall(g, rng, x0, x1, y0, y1, col, rowH = 0.32) {
  for (let y = y1; y > y0 + 0.01; y -= rowH) {
    stonesRow(g, rng, x0 - (Math.round(y / rowH) % 2) * 0.17, x1, Math.max(y0, y - rowH), y, col);
  }
}
function windowShape(g, x, y, w, h, frame, px, lit = 0) {
  // soft recess shadow under the sill + recessed opening
  g.fillStyle = alpha(theme.shadeCol, 0.26);
  g.fillRect(x - w * 0.56, y + 0.05, w * 1.12, 0.09);
  rr(g, x - w / 2, y - h, w, h, w * 0.45);
  g.fillStyle = vgrad(g, y - h, y, mixHex(shade(PAL.glass, 0.22), PAL.ember, lit), mixHex(PAL.glass, PAL.glassLit, lit)); g.fill();
  // deep top-left reveal inside the window frame
  g.save(); rr(g, x - w / 2, y - h, w, h, w * 0.45); g.clip();
  g.fillStyle = alpha(theme.shadeCol, 0.35);
  g.fillRect(x - w / 2, y - h, w, h * 0.24);
  g.fillRect(x - w / 2, y - h, w * 0.18, h);
  g.restore();
  rr(g, x - w / 2, y - h, w, h, w * 0.45);
  g.strokeStyle = frame; g.lineWidth = px * 1.6; g.stroke();
  g.beginPath(); g.moveTo(x, y - h); g.lineTo(x, y); g.moveTo(x - w / 2, y - h * 0.45); g.lineTo(x + w / 2, y - h * 0.45);
  g.lineWidth = px * 1.1; g.stroke();
  g.fillStyle = 'rgba(255,248,234,0.32)';
  g.fillRect(x - w / 2 + px * 2.2, y - h + px * 3, w * 0.24, h * 0.28);
  // sunlit sill
  g.fillStyle = tint(PAL.stone, 0.22);
  g.fillRect(x - w * 0.58, y - 0.01, w * 1.16, 0.07);
}
function shingles(g, rng, pts, col, rows) {
  // pts: polygon of the roof plane, fill then draw layered overlapping scalloped courses
  g.save();
  g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
  g.clip();
  const ys = pts.map((p) => p[1]), xs = pts.map((p) => p[0]);
  const y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const step = (y1 - y0) / rows;
  const lapCol = alpha(coolShade(col, 0.36, 0.28), 0.36);
  const rimCol = alpha(tint(col, 0.38), 0.28);
  for (let r = 0; r <= rows; r++) {
    const y = y0 + r * step;
    const off = (r % 2) * 0.18;
    for (let x = x0 - 0.4 + off; x < x1 + 0.4; x += 0.36) {
      g.beginPath();
      g.arc(x, y, 0.2, 0, Math.PI);
      g.fillStyle = alpha(rng() < 0.5 ? shade(col, 0.22) : tint(col, 0.14), 0.56);
      g.fill();
      g.strokeStyle = lapCol; g.lineWidth = 0.028; g.stroke();
      g.beginPath(); g.arc(x - 0.02, y - 0.01, 0.17, Math.PI * 1.05, Math.PI * 1.45);
      g.strokeStyle = rimCol; g.lineWidth = 0.022; g.stroke();
    }
  }
  g.restore();
}
function rafterTails(g, x0, x1, y, step = 0.48, col = PAL.woodDark) {
  g.fillStyle = alpha(col, 0.72);
  for (let x = x0; x <= x1 + 0.02; x += step) {
    g.fillRect(x - 0.045, y, 0.09, 0.11);
  }
}
function ridgeCap(g, x0, y0, x1, y1, roof, px) {
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = coolShade(roof, 0.28, 0.22); g.lineWidth = 0.13;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.strokeStyle = alpha(tint(roof, 0.44), 0.85); g.lineWidth = Math.max(px * 1.6, 0.055);
  g.beginPath(); g.moveTo(x0, y0 - 0.02); g.lineTo(x1, y1 - 0.02); g.stroke();
  g.restore();
}

export function cosWallColor(base, bs) {
  if (bs === 'stucco') return mixHex(PAL.peach || '#ecc2a6', PAL.cream, 0.55);
  if (bs === 'coastal') return mixHex(PAL.sky || '#9bc2d4', PAL.cream, 0.58);
  if (bs === 'manor') return mixHex(PAL.stone, PAL.lavender || '#a69ab8', 0.22);
  if (bs === 'pavilion') return mixHex(PAL.cream, PAL.blossom || '#f0c6ce', 0.25);
  if (bs === 'gildedPalace') return mixHex('#faf3e4', PAL.gold || '#efc96a', 0.14);
  return base;
}
export function cosRoofColor(base, rf) {
  if (rf === 'terracotta') return mixHex(PAL.coral, PAL.wood, 0.35);
  if (rf === 'thatch') return mixHex(PAL.wheat, PAL.mustard, 0.48);
  if (rf === 'verdigris') return mixHex(PAL.teal, PAL.sage, 0.45);
  if (rf === 'sakura') return mixHex(PAL.blossom || PAL.rose, PAL.cream, 0.25);
  if (rf === 'slate') return mixHex(PAL.roofBlue, PAL.ink, 0.28);
  if (rf === 'archipelago') return mixHex('#79c2cb', PAL.cream, 0.16);
  if (rf === 'celestialDome') return mixHex('#3c4b7a', PAL.lavender || '#ae9ec5', 0.25);
  return base;
}
function cosWallTexture(g, rng, x, y, w, h, wall, bs, px) {
  if (bs === 'coastal') {
    g.strokeStyle = alpha(shade(wall, 0.28), 0.35); g.lineWidth = px * 0.9;
    for (let yy = y + 0.22; yy < y + h; yy += 0.22) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
  } else if (bs === 'manor') {
    g.save(); rr(g, x, y, w, h, 0.03); g.clip();
    brickWall(g, rng, x, x + w, y, y + h, wall, 0.3);
    g.fillStyle = alpha(PAL.cream, 0.35);
    for (let yy = y; yy < y + h; yy += 0.28) { g.fillRect(x, yy, 0.22, 0.16); g.fillRect(x + w - 0.22, yy + 0.12, 0.22, 0.16); }
    g.restore();
  } else if (bs === 'pavilion') {
    g.strokeStyle = shade(PAL.coral, 0.18); g.lineWidth = 0.11;
    g.beginPath();
    g.moveTo(x + 0.14, y); g.lineTo(x + 0.14, y + h);
    g.moveTo(x + w - 0.14, y); g.lineTo(x + w - 0.14, y + h);
    g.moveTo(x, y + 0.14); g.lineTo(x + w, y + 0.14);
    g.stroke();
  } else if (bs === 'gildedPalace') {
    g.strokeStyle = PAL.goldDark || '#c89b44'; g.lineWidth = 0.08;
    g.beginPath();
    g.moveTo(x + 0.12, y); g.lineTo(x + 0.12, y + h);
    g.moveTo(x + w - 0.12, y); g.lineTo(x + w - 0.12, y + h);
    g.moveTo(x, y + 0.14); g.lineTo(x + w, y + 0.14);
    g.stroke();
    g.fillStyle = PAL.gold;
    g.fillRect(x + 0.06, y + 0.06, 0.12, 0.12);
    g.fillRect(x + w - 0.18, y + 0.06, 0.12, 0.12);
  } else if (bs === 'stucco') {
    wcWash(g, rng, x, y, w, h, mixHex(PAL.peach || '#ebbfa2', PAL.cream, 0.4), 0.22, 4);
  }
}
export function cosDoor(g, x, bottomY, dw, dh, dr, px) {
  if (dr === 'brass') {
    rr(g, x - dw / 2, bottomY - dh, dw, dh, [dw / 2, dw / 2, 0, 0]);
    g.fillStyle = vgrad(g, bottomY - dh, bottomY, shade(PAL.wood, 0.18), PAL.woodDark); g.fill(); outline(g, PAL.woodDark, px);
    g.fillStyle = PAL.gold;
    for (const [dx, dy] of [[-0.14, 0.25], [0.14, 0.25], [-0.14, 0.55], [0.14, 0.55], [0, 0.42]]) {
      g.beginPath(); g.arc(x + dx, bottomY - dh * dy, dx === 0 ? 0.06 : 0.035, 0, TAU); g.fill();
    }
  } else if (dr === 'tealCarved') {
    rr(g, x - dw / 2, bottomY - dh, dw, dh, [dw / 2, dw / 2, 0, 0]);
    g.fillStyle = vgrad(g, bottomY - dh, bottomY, tint(PAL.teal, 0.2), shade(PAL.teal, 0.22)); g.fill(); outline(g, PAL.teal, px);
    g.strokeStyle = PAL.cream; g.lineWidth = px;
    g.strokeRect(x - dw * 0.28, bottomY - dh * 0.72, dw * 0.56, dh * 0.56);
  } else if (dr === 'roseArch') {
    rr(g, x - dw / 2, bottomY - dh, dw, dh, [dw / 2, dw / 2, 0, 0]);
    g.fillStyle = vgrad(g, bottomY - dh, bottomY, PAL.wood, PAL.woodDark); g.fill(); outline(g, PAL.wood, px);
    g.strokeStyle = PAL.moss; g.lineWidth = 0.07;
    g.beginPath(); g.arc(x, bottomY - dh + dw * 0.35, dw * 0.62, Math.PI * 0.9, TAU + 0.2); g.stroke();
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.95 + i * 0.27);
      g.fillStyle = i % 2 ? PAL.rose : PAL.coral;
      g.beginPath(); g.arc(x + Math.cos(a) * dw * 0.62, bottomY - dh + dw * 0.35 + Math.sin(a) * dw * 0.52, 0.075, 0, TAU); g.fill();
    }
  } else if (dr === 'moonLattice') {
    const r = Math.min(dw, dh) * 0.48;
    const cy = bottomY - r;
    g.fillStyle = mixHex(PAL.glassLit || PAL.cream, PAL.lavender, 0.25);
    g.beginPath(); g.arc(x, cy, r, 0, TAU); g.fill();
    g.strokeStyle = PAL.woodDark; g.lineWidth = px * 1.5; g.stroke();
    g.beginPath(); g.moveTo(x - r, cy); g.lineTo(x + r, cy); g.moveTo(x, cy - r); g.lineTo(x, cy + r); g.lineWidth = px; g.stroke();
  } else if (dr === 'sunburstGate') {
    rr(g, x - dw / 2, bottomY - dh, dw, dh, [dw / 2, dw / 2, 0, 0]);
    g.fillStyle = vgrad(g, bottomY - dh, bottomY, mixHex(PAL.wood, PAL.gold, 0.22), PAL.woodDark); g.fill(); outline(g, PAL.goldDark, px * 1.3);
    g.fillStyle = PAL.gold; g.beginPath(); g.arc(x, bottomY - dh * 0.62, dw * 0.16, 0, TAU); g.fill();
    g.strokeStyle = PAL.gold; g.lineWidth = px;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.beginPath(); g.moveTo(x, bottomY - dh * 0.62); g.lineTo(x + Math.cos(a) * dw * 0.34, bottomY - dh * 0.62 + Math.sin(a) * dw * 0.34); g.stroke(); }
  } else {
    rr(g, x - dw / 2, bottomY - dh, dw, dh, [dw / 2, dw / 2, 0, 0]);
    g.fillStyle = vgrad(g, bottomY - dh, bottomY, PAL.wood, PAL.woodDark); g.fill(); outline(g, PAL.wood, px);
    g.fillStyle = PAL.gold; g.beginPath(); g.arc(x + dw * 0.28, bottomY - dh * 0.45, 0.05, 0, TAU); g.fill();
  }
}
export function cosWindow(g, x, y, w, h, frame, wn, px, lit = 0) {
  if (wn === 'porthole') {
    const r = Math.min(w, h) * 0.48;
    g.beginPath(); g.arc(x, y - h * 0.5, r, 0, TAU);
    g.fillStyle = mixHex(PAL.glass, PAL.glassLit, lit); g.fill();
    g.strokeStyle = PAL.goldDark || frame; g.lineWidth = px * 2.1; g.stroke();
    g.fillStyle = 'rgba(255,248,234,0.35)'; g.beginPath(); g.arc(x - r * 0.3, y - h * 0.6, r * 0.24, 0, TAU); g.fill();
  } else if (wn === 'shoji') {
    rr(g, x - w / 2, y - h, w, h, 0.04);
    g.fillStyle = mixHex(mixHex(PAL.cream, PAL.wheat, 0.35), PAL.glassLit, lit); g.fill();
    g.strokeStyle = PAL.wood2; g.lineWidth = px * 1.5; g.stroke();
    g.beginPath(); g.moveTo(x, y - h); g.lineTo(x, y); g.moveTo(x - w / 2, y - h * 0.5); g.lineTo(x + w / 2, y - h * 0.5);
    g.lineWidth = px * 0.9; g.stroke();
  } else if (wn === 'stained') {
    rr(g, x - w / 2, y - h, w, h, w * 0.45);
    g.fillStyle = vgrad(g, y - h, y, mixHex(PAL.rose, PAL.glassLit, lit * 0.48), mixHex(PAL.sky, PAL.ember, lit * 0.55)); g.fill();
    g.strokeStyle = frame; g.lineWidth = px * 1.6; g.stroke();
    g.beginPath(); g.moveTo(x, y - h); g.lineTo(x, y); g.moveTo(x - w / 2, y - h * 0.5); g.lineTo(x + w / 2, y - h * 0.5); g.lineWidth = px; g.stroke();
  } else if (wn === 'roseGlass') {
    const r = Math.min(w, h) * 0.52;
    g.beginPath(); g.arc(x, y - h * 0.5, r, 0, TAU);
    g.fillStyle = vgrad(g, y - h, y, mixHex(PAL.gold, PAL.glassLit, lit * 0.5), mixHex(PAL.rose, PAL.ember, lit * 0.55)); g.fill();
    g.strokeStyle = PAL.goldDark; g.lineWidth = px * 1.8; g.stroke();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - h * 0.5 - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y - h * 0.5 + Math.sin(a) * r); g.lineWidth = px * 0.8; g.stroke(); }
  } else {
    windowShape(g, x, y, w, h, frame, px, lit);
    if (wn === 'flowerbox') {
      g.fillStyle = PAL.teal;
      g.fillRect(x - w / 2 - 0.14, y - h + 0.04, 0.12, h - 0.06);
      g.fillRect(x + w / 2 + 0.02, y - h + 0.04, 0.12, h - 0.06);
      flowerBox(g, x, y, w + 0.14);
    }
  }
}

// Repaint selected panes on their actual facade, before nearer objects and the world grade.
// Keep the frame, mullions and cosmetic window shape from the daytime painter.
export function paintHouseWindows(ctx, sprite, sx, sy, scale, night, seed, light) {
  const windows = sprite.meta.windows;
  if (!HEARTH || !windows?.length) return false;
  const glow = clamp((night - 0.19) / 0.65, 0, 1);
  if (!glow) return true;
  const k = cam.ks * scale, px = 1 / k, style = equipped('window');
  windows.forEach(({ origin: [ox, oy], side, w, h, frame }, i) => {
    // Leave a mix of occupied and dark rooms across the street, stable through motion and reloads.
    const room = ((seed + i * 3) % 5 + 5) % 5;
    if (room === 0) return;
    const x = sx + ox * k, y = sy + oy * k;
    const lit = glow * (room === 1 || side ? 0.44 : 0.94);
    ctx.save();
    ctx.transform((side ? AZ : AX) * k, (side ? BZ : BX) * k, 0, LIFT * k, x, y);
    cosWindow(ctx, 0, 0, w, h, frame, style, px, lit);
    ctx.restore();
    if (i === 0 && lit > 0.2) light(x, y - LIFT * h * k * 0.5, k * 0.76, PAL.emberHot, lit * 0.31, 0.82);
  });
  return true;
}

// ------------------------------------------------------------------ buildings
// Side view sees walls tall and a slice of roof; top (bird's-eye) view sees short
// walls and a big roof plane. Same painter, different proportions.
function cottageSprite(o) {
  const top = cam.view === 'top';
  const bs = equipped('buildingStyle'), rf = equipped('roof'), dr = equipped('door'), wn = equipped('window');
  const w = 3.2, wallH = top ? 1.2 : 2.0, roofH = top ? 2.5 : 1.55;
  const rd = top ? 0.56 : 0.48, ry = rd * (top ? 0.55 : 0.34);
  const key = `house:${o.seed}:${o.lvl}:${o.roof}:${o.wall}:${bs}:${rf}:${dr}:${wn}`;
  return sprite(key, w + rd * 2 + 1.1, wallH + roofH + 1.0, (g, view, px) => {
    const rng = mulberry(o.seed * 99 + 7);
    groundShadow(g, w * 0.78);
    // 3/4 shaded right return wall + foundation (sells building depth away from upper-left key light)
    const wall = cosWallColor(pc(o.wall || 'plaster'), bs);
    const sideWall = coolShade(wall, 0.24, 0.26);
    const sideFound = coolShade(PAL.stone2, 0.22, 0.24);
    poly(g, [[w / 2 - 0.05, 0], [w / 2 + rd, -ry], [w / 2 + rd, -ry - 0.32], [w / 2 - 0.05, -0.32]]);
    g.fillStyle = sideFound; g.fill();
    poly(g, [[w / 2 - 0.05, -0.30], [w / 2 + rd, -ry - 0.30], [w / 2 + rd, -wallH - ry], [w / 2 - 0.05, -wallH]]);
    g.fillStyle = vgrad(g, -wallH - ry, -0.3, coolShade(wall, 0.28, 0.28), sideWall); g.fill(); outline(g, sideWall, px);
    // small shadowed side gable window on return wall
    if (!top) {
      const swx = w / 2 + rd * 0.48, swy = -wallH * 0.56 - ry * 0.48;
      poly(g, [[swx - 0.12, swy], [swx + 0.12, swy - 0.08], [swx + 0.12, swy - 0.44], [swx - 0.12, swy - 0.36]]);
      g.fillStyle = shade(PAL.glass, 0.26); g.fill(); g.strokeStyle = PAL.woodDark; g.lineWidth = px * 1.1; g.stroke();
    }
    // foundation
    rr(g, -w / 2, -0.32, w, 0.32, 0.05); g.fillStyle = PAL.stone2; g.fill();
    brickWall(g, rng, -w / 2, w / 2, -0.32, 0, PAL.stone);
    // front walls (warmly lit from upper-left)
    rr(g, -w / 2 + 0.05, -wallH, w - 0.1, wallH - 0.3, 0.04);
    g.fillStyle = hgrad(g, -w / 2, w / 2, tint(wall, 0.28), shade(wall, 0.08)); g.fill();
    outline(g, wall, px);
    dabs(g, rng, -w / 2, -wallH, w, wallH, 18, shade(wall, 0.3), 0.08, 0.18);
    cosWallTexture(g, rng, -w / 2 + 0.05, -wallH, w - 0.1, wallH - 0.3, wall, bs, px);
    if (bs === 'default') {
      // timber frame
      g.strokeStyle = PAL.wood2; g.lineWidth = 0.11;
      g.beginPath();
      for (const x of [-w / 2 + 0.1, -0.05, w / 2 - 0.1]) { g.moveTo(x, -wallH); g.lineTo(x, -0.32); }
      g.moveTo(-w / 2 + 0.1, -wallH * 0.55); g.lineTo(w / 2 - 0.1, -wallH * 0.55);
      if (!top) { g.moveTo(-w / 2 + 0.1, -0.32); g.lineTo(-0.05, -wallH * 0.55); }
      g.stroke();
    }
    // sunlit corner highlight separating front plane from shaded right return
    g.strokeStyle = alpha(tint(wall, 0.42), 0.55); g.lineWidth = px * 1.2;
    g.beginPath(); g.moveTo(w / 2 - 0.06, -wallH + 0.08); g.lineTo(w / 2 - 0.06, -0.34); g.stroke();
    // deep eave shadow cast onto both front wall and shaded return wall
    eaveShadow(g, -w / 2 + 0.05, -wallH + 0.04, w - 0.1, top ? 0.24 : 0.32, 0.34);
    g.save();
    poly(g, [[w / 2 - 0.05, -wallH + 0.04], [w / 2 + rd, -wallH - ry + 0.04], [w / 2 + rd, -wallH - ry + 0.34], [w / 2 - 0.05, -wallH + 0.34]]);
    g.fillStyle = alpha(theme.shadeCol, 0.34); g.fill();
    g.restore();
    // door + windows
    const dh = top ? 0.75 : 1.05;
    // subtle recessed doorstep + doorway shadow
    g.fillStyle = alpha(theme.shadeCol, 0.28);
    g.fillRect(-w / 2 + 0.42, -0.33, 0.68, 0.09);
    cosDoor(g, -w / 2 + 0.76, -0.32, 0.62, dh, dr, px);
    const wy = top ? -0.45 : -wallH * 0.62;
    const ww = 0.5, wh = top ? 0.42 : 0.62;
    cosWindow(g, 0.55, wy, ww, wh, PAL.woodDark, wn, px);
    cosWindow(g, 1.2, wy, ww, wh, PAL.woodDark, wn, px);
    if (o.lvl >= 2 && wn !== 'flowerbox') {
      // flower boxes
      for (const x of [0.55, 1.2]) {
        rr(g, x - 0.32, wy - 0.02, 0.64, 0.14, 0.04); g.fillStyle = PAL.wood2; g.fill();
        for (let i = 0; i < 5; i++) { g.fillStyle = [PAL.rose, PAL.mustard, PAL.coral][i % 3]; g.beginPath(); g.arc(x - 0.24 + i * 0.12, wy - 0.06, 0.07, 0, TAU); g.fill(); }
      }
    }
    // 3D volumetric roof: sunlit front pitch + cool shaded right hip/gable return + ridge highlight + eave rim
    const ov = bs === 'pavilion' ? 0.5 : 0.35;
    const roof = cosRoofColor(pc(o.roof || 'roofRed'), rf);
    const y0 = -wallH, y1 = -wallH - roofH;
    const rPeakX = top ? w / 2 + ov * 0.35 : w / 2 - 0.45;
    const lPeakX = top ? -w / 2 - ov * 0.45 : -w / 2 + 0.52;
    // shaded right roof return slope
    const sideRoof = top
      ? [[w / 2 + ov * 0.55, y0 + 0.1], [w / 2 + rd + ov * 0.42, y0 - ry + 0.08], [w / 2 + rd + ov * 0.15, y1 - ry * 0.65], [rPeakX, y1]]
      : [[w / 2 + ov * 0.55, y0 + 0.08], [w / 2 + rd + ov * 0.42, y0 - ry + 0.06], [rPeakX + rd * 0.65, y1 - ry * 0.55], [rPeakX, y1]];
    poly(g, sideRoof);
    g.fillStyle = vgrad(g, y1 - ry, y0, coolShade(roof, 0.24, 0.24), coolShade(roof, 0.36, 0.30)); g.fill();
    outline(g, coolShade(roof, 0.3, 0.25), px, 1.15);
    // main sunlit front roof plane
    const rPts = top
      ? [[-w / 2 - ov, y0 + 0.1], [w / 2 + ov * 0.55, y0 + 0.1], [rPeakX, y1], [lPeakX, y1]]
      : [[-w / 2 - ov, y0 + 0.08], [w / 2 + ov * 0.55, y0 + 0.08], [rPeakX, y1], [lPeakX, y1]];
    poly(g, rPts);
    g.fillStyle = vgrad(g, y1, y0, tint(roof, 0.24), shade(roof, 0.14)); g.fill();
    shingles(g, rng, rPts, roof, top ? 7 : 4);
    wcWash(g, rng, -w / 2 - ov, y1, w + ov * 1.6, roofH, roof, 0.18, 3);
    // subtle horizontal left-to-right warmth across the front roof slope
    g.save(); poly(g, rPts); g.clip();
    g.fillStyle = hgrad(g, -w / 2 - ov, w / 2 + ov, alpha(PAL.cream, 0.16), alpha(theme.shadeCol, 0.12));
    g.fillRect(-w / 2 - ov, y1, w + ov * 2, roofH + 0.2);
    g.restore();
    poly(g, rPts); outline(g, roof, px, 1.3);
    // warm sunlit ridge cap + exposed rafter tails tucked under eave
    if (top) {
      const rMidY = y1 + roofH * 0.38;
      // back slope in cool shade seen from above
      poly(g, [[lPeakX, y1], [rPeakX, y1], [w / 2 + ov * 0.5, rMidY], [-w / 2 - ov * 0.72, rMidY]]);
      g.fillStyle = alpha(coolShade(roof, 0.32, 0.28), 0.44); g.fill();
      ridgeCap(g, -w / 2 - ov * 0.72, rMidY, w / 2 + ov * 0.5, rMidY, roof, px);
    } else {
      ridgeCap(g, lPeakX, y1 + 0.02, rPeakX, y1 + 0.02, roof, px);
      rafterTails(g, -w / 2 - ov * 0.65, w / 2 + ov * 0.25, y0 + 0.10, 0.52);
    }
    // dark underside eave fascia line
    g.strokeStyle = alpha(coolShade(roof, 0.42, 0.3), 0.62); g.lineWidth = px * 1.7;
    g.beginPath(); g.moveTo(-w / 2 - ov, y0 + 0.11); g.lineTo(w / 2 + ov * 0.55, y0 + 0.11); g.stroke();
    // 3D chimney with shaded right side
    const cx = w * 0.22, cy = top ? y1 + roofH * 0.3 : y1 + 0.35;
    poly(g, [[cx + 0.2, cy], [cx + 0.34, cy - 0.08], [cx + 0.34, cy - 0.73], [cx + 0.2, cy - 0.65]]);
    g.fillStyle = coolShade(PAL.stone2, 0.28, 0.26); g.fill();
    rr(g, cx - 0.2, cy - 0.65, 0.4, 0.65, 0.04); g.fillStyle = hgrad(g, cx - 0.2, cx + 0.2, tint(PAL.stone2, 0.18), PAL.stone2); g.fill(); outline(g, PAL.stone2, px);
    rr(g, cx - 0.25, cy - 0.72, 0.6, 0.12, 0.03); g.fillStyle = PAL.stoneDark; g.fill();
    if (o.lvl >= 3) {
      // dormer with cast shadow on roof
      const dx = -w * 0.18, dy = y1 + roofH * 0.55;
      g.fillStyle = alpha(theme.shadeCol, 0.22);
      poly(g, [[dx + 0.35, dy - 0.05], [dx + 0.58, dy + 0.04], [dx + 0.58, dy + 0.44], [dx + 0.35, dy + 0.4]]); g.fill();
      g.beginPath(); g.moveTo(dx - 0.38, dy + 0.4); g.lineTo(dx - 0.38, dy - 0.05); g.lineTo(dx, dy - 0.42); g.lineTo(dx + 0.38, dy - 0.05); g.lineTo(dx + 0.38, dy + 0.4); g.closePath();
      g.fillStyle = PAL.plaster; g.fill(); outline(g, PAL.plaster, px);
      windowShape(g, dx, dy + 0.3, 0.34, 0.36, PAL.woodDark, px);
    }
    if (o.lvl >= 4 && !top) {
      g.fillStyle = PAL.woodDark; g.fillRect(-w / 2 + 0.3, -1.25, 0.16, 0.06);
      g.fillStyle = PAL.emberHot; g.beginPath(); g.arc(-w / 2 + 0.38, -1.12, 0.09, 0, TAU); g.fill();
    }
    if (o.lvl >= 5) {
      g.fillStyle = PAL.gold; g.beginPath(); g.arc(lPeakX, y1 - 0.08, 0.1, 0, TAU); g.arc(rPeakX, y1 - 0.08, 0.1, 0, TAU); g.fill();
    }
    return homeStory(g, o, {
      lights: [[0.55, wy - wh * 0.5], [1.2, wy - wh * 0.5]].concat(o.lvl >= 3 ? [[-w * 0.18, y1 + roofH * 0.55 + 0.12]] : []),
      chimney: [cx, cy - 0.75],
      door: [-w / 2 + 0.76, -0.32],
    }, w / 2, px, top);
  });
}

// Storybook Ink: every home says something about who lives there. One sign of the household's work beside the house
// (washing out to dry, split firewood, a letter waiting, a bee skep) and one at the door (the cat, potted herbs, a broom,
// a watering can), chosen from the house's own seed so a home keeps its story. Painted inside the sprite's existing
// bounds, so placement and hit areas are unchanged. The current art never draws these.
function homeStory(g, o, meta, hw, px, top) {
  if (!SB) return meta;
  const rng = mulberry(o.seed * 131 + 17);
  const work = Math.floor(rng() * 4), stoop = Math.floor(rng() * 4), tone = rng();
  const ink = alpha(mixHex(PAL.ink, theme.shadeCol, 0.4), 0.55), lw = Math.max(px * 0.9, 0.028);
  const edge = () => { g.strokeStyle = ink; g.lineWidth = lw; g.stroke(); };
  const sq = top ? 0.7 : 1;   // the top view looks down: things on the ground read shorter
  const lx = -hw - 0.6;
  g.save();
  g.translate(lx, 0); g.scale(1.6, 1.6); g.translate(-lx, 0);   // big enough to read in a close view
  if (work === 0) {   // washing on a line from the eave to a post
    const py = -1.25 * sq, ey = -1.4 * sq;
    g.fillStyle = PAL.woodDark; g.fillRect(lx - 0.32, py, 0.07, -py);
    g.strokeStyle = alpha(PAL.ink, 0.45); g.lineWidth = lw;
    g.beginPath(); g.moveTo(lx - 0.28, py + 0.02); g.quadraticCurveTo((lx - hw) / 2, py + 0.16, -hw + 0.02, ey); g.stroke();
    [[PAL.rose, 0.25], [PAL.teal || PAL.sage, 0.5], [PAL.cream, 0.75]].forEach(([c, u], i) => {
      const x = lerp(lx - 0.28, -hw, u), y = lerp(py, ey, u) + Math.sin(u * Math.PI) * 0.1;
      g.save(); g.translate(x, y); g.rotate((i - 1) * 0.08);
      g.beginPath(); g.roundRect(-0.1, 0, 0.2, (i === 1 ? 0.34 : 0.26) * sq, 0.03); g.fillStyle = c; g.fill(); edge();
      g.restore();
    });
  } else if (work === 1) {   // split firewood, ends out
    for (let r = 0; r < 2; r++) for (let i = 0; i < 3 - r; i++) {
      const x = lx - 0.22 + i * 0.2 + r * 0.1, y = -0.1 - r * 0.17 * sq;
      g.beginPath(); g.ellipse(x, y, 0.1, 0.09 * sq, 0, 0, TAU); g.fillStyle = tint(PAL.wood, 0.12); g.fill(); edge();
      g.beginPath(); g.ellipse(x, y, 0.045, 0.04 * sq, 0, 0, TAU); g.fillStyle = PAL.wheatHead; g.fill();
    }
    g.save(); g.translate(lx + 0.38, -0.02); g.rotate(-0.5);   // the axe left in the block
    g.fillStyle = PAL.woodDark; g.fillRect(-0.02, -0.34 * sq, 0.04, 0.34 * sq);
    g.fillStyle = PAL.stone2; g.beginPath(); g.moveTo(-0.02, -0.34 * sq); g.lineTo(0.12, -0.38 * sq); g.lineTo(0.12, -0.26 * sq); g.lineTo(-0.02, -0.28 * sq); g.fill();
    g.restore();
  } else if (work === 2) {   // a letter waiting in the post box
    g.fillStyle = PAL.woodDark; g.fillRect(lx - 0.03, -0.72 * sq, 0.06, 0.72 * sq);
    g.beginPath(); g.roundRect(lx - 0.2, -0.95 * sq, 0.4, 0.24 * sq, [0.1, 0.1, 0.02, 0.02]); g.fillStyle = tone < 0.5 ? PAL.coral : PAL.teal || PAL.sage; g.fill(); edge();
    g.save(); g.translate(lx + 0.02, -0.97 * sq); g.rotate(-0.25);
    g.fillStyle = PAL.cream; g.fillRect(-0.09, -0.11 * sq, 0.18, 0.12 * sq); g.strokeStyle = ink; g.lineWidth = lw; g.strokeRect(-0.09, -0.11 * sq, 0.18, 0.12 * sq);
    g.fillStyle = PAL.rose; g.beginPath(); g.arc(0, -0.05 * sq, 0.025, 0, TAU); g.fill();   // the wax seal
    g.restore();
    g.fillStyle = PAL.coral; g.fillRect(lx + 0.2, -0.95 * sq, 0.04, 0.14 * sq);   // the flag is up
  } else {   // a straw bee skep on a stand, two bees about it
    g.fillStyle = PAL.woodDark; g.fillRect(lx - 0.22, -0.28 * sq, 0.44, 0.06 * sq);
    for (let i = 0; i < 4; i++) {
      const y = -0.34 * sq - i * 0.11 * sq, r = 0.22 - i * 0.045;
      g.beginPath(); g.ellipse(lx, y, r, 0.075 * sq, 0, Math.PI, TAU); g.lineTo(lx + r, y + 0.04 * sq); g.lineTo(lx - r, y + 0.04 * sq); g.closePath();
      g.fillStyle = i % 2 ? PAL.wheatHead : tint(PAL.wheatHead, 0.18); g.fill(); edge();
    }
    g.fillStyle = PAL.woodDark; g.beginPath(); g.arc(lx, -0.36 * sq, 0.045, 0, TAU); g.fill();
    for (const [bx, by] of [[0.3, -0.7], [-0.26, -0.62]]) { g.fillStyle = PAL.mustard || PAL.gold; g.beginPath(); g.ellipse(lx + bx, by * sq, 0.035, 0.025, 0, 0, TAU); g.fill(); }
  }
  g.restore(); g.save();
  // at the door
  const d = meta.door || [0, 0], dx = d[0] + 0.45, dy = d[1] || 0;
  g.translate(dx, dy); g.scale(1.45, 1.45); g.translate(-dx, -dy);
  if (stoop === 0) {   // the household cat, sitting, tail curled round
    const fur = tone < 0.34 ? PAL.mustard || PAL.coral : tone < 0.67 ? mixHex(PAL.ink, PAL.stone2, 0.55) : PAL.cream;
    g.beginPath(); g.ellipse(dx, dy - 0.13 * sq, 0.1, 0.13 * sq, 0, 0, TAU); g.fillStyle = fur; g.fill(); edge();
    g.beginPath(); g.arc(dx + 0.02, dy - 0.3 * sq, 0.08, 0, TAU);
    g.moveTo(dx - 0.05, dy - 0.35 * sq); g.lineTo(dx - 0.04, dy - 0.44 * sq); g.lineTo(dx + 0.01, dy - 0.37 * sq);
    g.moveTo(dx + 0.04, dy - 0.37 * sq); g.lineTo(dx + 0.09, dy - 0.44 * sq); g.lineTo(dx + 0.1, dy - 0.33 * sq);
    g.fillStyle = fur; g.fill(); edge();
    g.strokeStyle = fur; g.lineWidth = 0.045; g.beginPath(); g.moveTo(dx + 0.08, dy - 0.04); g.quadraticCurveTo(dx + 0.22, dy - 0.02, dx + 0.17, dy - 0.15 * sq); g.stroke();
  } else if (stoop === 1) {   // potted herbs, one in flower
    for (const [ox, c] of [[0, PAL.moss || PAL.sage], [0.22, PAL.sage || PAL.moss]]) {
      g.beginPath(); g.moveTo(dx + ox - 0.09, dy - 0.18 * sq); g.lineTo(dx + ox + 0.09, dy - 0.18 * sq); g.lineTo(dx + ox + 0.065, dy); g.lineTo(dx + ox - 0.065, dy); g.closePath();
      g.fillStyle = shade(PAL.coral, 0.12); g.fill(); edge();
      g.beginPath(); g.ellipse(dx + ox, dy - 0.27 * sq, 0.11, 0.1 * sq, 0, 0, TAU); g.fillStyle = c; g.fill(); edge();
    }
    g.fillStyle = PAL.rose; g.beginPath(); g.arc(dx + 0.03, dy - 0.34 * sq, 0.035, 0, TAU); g.fill();
  } else if (stoop === 2) {   // the broom by the door, swept pile beside it
    g.save(); g.translate(dx + 0.05, dy); g.rotate(-0.18);
    g.fillStyle = PAL.woodDark; g.fillRect(-0.02, -0.75 * sq, 0.04, 0.6 * sq);
    g.beginPath(); g.moveTo(-0.03, -0.17 * sq); g.lineTo(0.03, -0.17 * sq); g.lineTo(0.09, 0); g.lineTo(-0.09, 0); g.closePath(); g.fillStyle = PAL.wheatHead; g.fill(); edge();
    g.restore();
    g.fillStyle = alpha(PAL.autumn || PAL.wood, 0.8); g.beginPath(); g.ellipse(dx + 0.26, dy - 0.02, 0.08, 0.03, 0, 0, TAU); g.fill();
  } else {   // a watering can left on the step
    g.beginPath(); g.roundRect(dx - 0.09, dy - 0.2 * sq, 0.18, 0.2 * sq, 0.03); g.fillStyle = PAL.teal || PAL.sage; g.fill(); edge();
    g.strokeStyle = PAL.teal || PAL.sage; g.lineWidth = 0.04; g.beginPath(); g.moveTo(dx + 0.08, dy - 0.08 * sq); g.lineTo(dx + 0.2, dy - 0.24 * sq); g.stroke();
    g.beginPath(); g.arc(dx, dy - 0.2 * sq, 0.07, Math.PI, TAU); g.strokeStyle = ink; g.lineWidth = lw * 1.2; g.stroke();
  }
  g.restore();
  return meta;
}

// Every plot has its own architecture so the street never repeats itself:
// timber cottage, tall townhouse, round tower-hut, thatched longhouse.
function perspectiveBuilding(kind, o = {}) {
  const bs = equipped('buildingStyle'), rf = equipped('roof'), door = equipped('door'), windows = equipped('window');
  const wall = cosWallColor(PAL[o.wall || 'plaster'], bs);
  const roof = cosRoofColor(PAL[o.roof || 'roofRed'], rf);
  return sprite(`perspective:${kind}:${o.seed}:${o.lvl}:${wall}:${roof}:${door}:${windows}`, 7.2, 5.2,
    (g, _view, px) => paintPerspectiveHouse(g, px, {
      kind, wall, roof, seed: o.seed || 0,
      paintDoor: (w, h) => cosDoor(g, 0, 0, w, h, door, px),
      paintWindow: (w, h, frame) => cosWindow(g, 0, 0, w, h, frame, windows, px),
    }), 0.68);
}

export function perspectiveBarnSprite(lvl) {
  return perspectiveBuilding('barn', { lvl, wall: 'coral', roof: lvl > 1 ? 'roofBlue' : 'roofMoss' });
}

export function houseSprite(o) {
  if (cam.perspective) return perspectiveBuilding(o.style || 'cottage', o);
  if (IW) return iwHouseSprite(o);
  if (o.style === 'tall') return tallHouseSprite(o);
  if (o.style === 'round') return roundHouseSprite(o);
  if (o.style === 'thatch') return thatchHouseSprite(o);
  return cottageSprite(o);
}
function poly(g, pts) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
function flowerBox(g, x, y, w) {
  rr(g, x - w / 2, y - 0.02, w, 0.13, 0.04); g.fillStyle = PAL.wood2; g.fill();
  for (let i = 0; i < 5; i++) { g.fillStyle = [PAL.rose, PAL.cream, PAL.coral][i % 3]; g.beginPath(); g.arc(x - w * 0.38 + i * w * 0.19, y - 0.06, 0.065, 0, TAU); g.fill(); }
}
function tallHouseSprite(o) {
  const top = cam.view === 'top';
  const bs = equipped('buildingStyle'), rf = equipped('roof'), dr = equipped('door'), wn = equipped('window');
  const w = 2.5, base = top ? 0.7 : 1.2, upper = top ? 0.65 : 1.35, roofH = top ? 2.6 : 2.3;
  const rd = top ? 0.52 : 0.44, ry = rd * (top ? 0.52 : 0.34);
  return sprite(`thouse:${o.seed}:${o.lvl}:${o.roof}:${o.wall}:${bs}:${rf}:${dr}:${wn}`, w + rd * 2 + 1.3, base + upper + roofH + 1.4, (g, view, px) => {
    const rng = mulberry(o.seed * 51 + 3);
    const wall = cosWallColor(pc(o.wall || 'plaster'), bs), roof = cosRoofColor(pc(o.roof || 'roofBlue'), rf);
    groundShadow(g, w * 0.78);
    // 3/4 shaded right return for stone ground floor + jettied upper floor
    poly(g, [[w / 2 - 0.04, 0], [w / 2 + rd, -ry], [w / 2 + rd, -base - ry], [w / 2 - 0.04, -base]]);
    g.fillStyle = coolShade(PAL.stone, 0.24, 0.26); g.fill(); outline(g, PAL.stone2, px);
    const uw = w + 0.3, uy = -base - upper;
    poly(g, [[uw / 2 - 0.04, -base], [uw / 2 + rd, -base - ry], [uw / 2 + rd, uy - ry], [uw / 2 - 0.04, uy]]);
    g.fillStyle = vgrad(g, uy - ry, -base, coolShade(wall, 0.30, 0.28), coolShade(wall, 0.22, 0.24)); g.fill(); outline(g, coolShade(wall, 0.28, 0.25), px);
    // stone ground floor
    rr(g, -w / 2, -base, w, base, 0.04); g.fillStyle = hgrad(g, -w / 2, w / 2, tint(PAL.stone, 0.22), shade(PAL.stone, 0.12)); g.fill();
    g.save(); rr(g, -w / 2, -base, w, base, 0.04); g.clip(); brickWall(g, rng, -w / 2, w / 2, -base, 0, PAL.stone, 0.26); g.restore();
    rr(g, -w / 2, -base, w, base, 0.04); outline(g, PAL.stone2, px);
    // deep shadow cast by the jettied upper floor onto the stone base
    eaveShadow(g, -w / 2, -base + 0.01, w, top ? 0.22 : 0.32, 0.38);
    // jettied plaster upper floor with timber posts
    rr(g, -uw / 2, uy, uw, upper, 0.03);
    g.fillStyle = hgrad(g, -uw / 2, uw / 2, tint(wall, 0.28), shade(wall, 0.08)); g.fill(); outline(g, wall, px);
    cosWallTexture(g, rng, -uw / 2, uy, uw, upper, wall, bs, px);
    if (bs === 'default') {
      g.strokeStyle = PAL.wood2; g.lineWidth = 0.1; g.beginPath();
      for (const x of [-uw / 2 + 0.08, 0, uw / 2 - 0.08]) { g.moveTo(x, uy); g.lineTo(x, -base); }
      g.moveTo(-uw / 2, -base); g.lineTo(uw / 2, -base);
      if (!top) { g.moveTo(-uw / 2 + 0.08, -base); g.lineTo(0, uy); g.moveTo(uw / 2 - 0.08, -base); g.lineTo(0, uy); }
      g.stroke();
    }
    // sunlit corner highlight separating front wall from right return
    g.strokeStyle = alpha(tint(wall, 0.42), 0.52); g.lineWidth = px * 1.1;
    g.beginPath(); g.moveTo(uw / 2 - 0.05, uy + 0.05); g.lineTo(uw / 2 - 0.05, -base - 0.02); g.stroke();
    // brackets under the jetty
    g.fillStyle = PAL.wood2; for (const x of [-uw / 2 + 0.05, uw / 2 - 0.2]) { poly(g, [[x, -base], [x + 0.15, -base], [x + 0.15, -base + 0.25]]); g.fill(); }
    // eave shadow under steep gable
    eaveShadow(g, -uw / 2, uy + 0.04, uw, top ? 0.2 : 0.28, 0.34);
    // door + window downstairs, two up
    const dh = top ? 0.55 : 0.85;
    cosDoor(g, 0, 0, 0.64, dh, dr, px);
    const wy = top ? -base - 0.12 : -base - upper * 0.35, ww = 0.42, wh = top ? 0.34 : 0.55;
    cosWindow(g, -0.62, wy, ww, wh, PAL.woodDark, wn, px); cosWindow(g, 0.62, wy, ww, wh, PAL.woodDark, wn, px);
    if (o.lvl >= 2 && wn !== 'flowerbox') { flowerBox(g, -0.62, wy, 0.56); flowerBox(g, 0.62, wy, 0.56); }
    // steep 3D gable roof: shaded right roof sweep + sunlit front gable face
    const ry0 = uy, ry1 = uy - roofH;
    const sidePts = top
      ? [[uw / 2 + 0.26, ry0 + 0.1], [uw / 2 + rd + 0.2, ry0 - ry + 0.08], [uw / 2 * 0.7 + rd * 0.85, ry1 - ry * 0.7], [uw / 2 * 0.7, ry1]]
      : [[uw / 2 + 0.24, ry0 + 0.08], [uw / 2 + rd + 0.2, ry0 - ry + 0.05], [rd * 0.88, ry1 - ry * 0.75], [0, ry1]];
    poly(g, sidePts);
    g.fillStyle = vgrad(g, ry1 - ry, ry0, coolShade(roof, 0.22, 0.24), coolShade(roof, 0.38, 0.30)); g.fill();
    outline(g, coolShade(roof, 0.32, 0.25), px, 1.2);
    const pts = top
      ? [[-uw / 2 - 0.3, ry0 + 0.1], [uw / 2 + 0.26, ry0 + 0.1], [uw / 2 * 0.7, ry1], [-uw / 2 * 0.7, ry1]]
      : [[-uw / 2 - 0.28, ry0 + 0.08], [uw / 2 + 0.24, ry0 + 0.08], [0, ry1]];
    poly(g, pts); g.fillStyle = hgrad(g, -uw / 2 - 0.28, uw / 2 + 0.24, tint(roof, 0.26), shade(roof, 0.16)); g.fill();
    shingles(g, rng, pts, roof, top ? 7 : 6);
    poly(g, pts); outline(g, roof, px, 1.3);
    if (!top) {
      // timber gable bargeboards + sunlit left verge + rafter tails showing roof construction
      g.strokeStyle = PAL.woodDark; g.lineWidth = Math.max(px * 2.2, 0.09); g.lineCap = 'round';
      g.beginPath(); g.moveTo(-uw / 2 - 0.28, ry0 + 0.08); g.lineTo(0, ry1); g.lineTo(uw / 2 + 0.24, ry0 + 0.08); g.stroke();
      g.strokeStyle = alpha(tint(roof, 0.46), 0.75); g.lineWidth = px * 1.5;
      g.beginPath(); g.moveTo(-uw / 2 - 0.26, ry0 + 0.05); g.lineTo(0, ry1 + 0.03); g.stroke();
      rafterTails(g, -uw / 2 - 0.1, uw / 2 + 0.1, ry0 + 0.09, 0.5);
      // round attic window in the gable
      g.beginPath(); g.arc(0, ry0 - roofH * 0.33, 0.2, 0, TAU); g.fillStyle = PAL.glass; g.fill(); g.strokeStyle = PAL.woodDark; g.lineWidth = px * 1.5; g.stroke();
    } else {
      const rMid = ry1 + roofH * 0.42;
      poly(g, [[-uw / 2 * 0.7, ry1], [uw / 2 * 0.7, ry1], [uw / 2 + 0.2, rMid], [-uw / 2 - 0.24, rMid]]);
      g.fillStyle = alpha(coolShade(roof, 0.32, 0.28), 0.42); g.fill();
      ridgeCap(g, -uw / 2 - 0.24, rMid, uw / 2 + 0.2, rMid, roof, px);
    }
    // 3D chimney through the roof slope
    const cx = uw * 0.24, cy = top ? ry1 + roofH * 0.35 : ry0 - roofH * 0.45;
    poly(g, [[cx + 0.17, cy], [cx + 0.28, cy - 0.06], [cx + 0.28, cy - 0.76], [cx + 0.17, cy - 0.7]]);
    g.fillStyle = coolShade(PAL.stone2, 0.28, 0.26); g.fill();
    rr(g, cx - 0.17, cy - 0.7, 0.34, 0.7, 0.03); g.fillStyle = hgrad(g, cx - 0.17, cx + 0.17, tint(PAL.stone2, 0.18), PAL.stone2); g.fill(); outline(g, PAL.stone2, px);
    if (o.lvl >= 3 && !top) {
      g.strokeStyle = PAL.ink; g.lineWidth = px * 1.4; g.beginPath(); g.moveTo(0, ry1); g.lineTo(0, ry1 - 0.55); g.stroke();
      g.fillStyle = PAL.goldDark; poly(g, [[-0.22, ry1 - 0.5], [0.05, ry1 - 0.72], [0.2, ry1 - 0.55], [0.05, ry1 - 0.45]]); g.fill();
    }
    if (o.lvl >= 4) {
      g.fillStyle = PAL.gold; g.fillRect(-uw / 2, -base - 0.04, uw, 0.06);
      if (o.lvl >= 5 && !top) { g.fillStyle = PAL.coral; poly(g, [[0, ry1 - 0.52], [0.42, ry1 - 0.42], [0, ry1 - 0.3]]); g.fill(); }
    }
    return homeStory(g, o, { lights: [[-0.62, wy - wh * 0.5], [0.62, wy - wh * 0.5]].concat(top ? [] : [[0, ry0 - roofH * 0.33 + 0.18]]), chimney: [cx, cy - 0.78], door: [0, 0] }, w / 2, px, top);
  });
}
function roundHouseSprite(o) {
  const top = cam.view === 'top';
  const bs = equipped('buildingStyle'), rf = equipped('roof'), dr = equipped('door'), wn = equipped('window');
  const w = 2.6, wallH = top ? 1.0 : 1.75, roofH = top ? 2.4 : 2.1;
  return sprite(`rhouse:${o.seed}:${o.lvl}:${o.roof}:${bs}:${rf}:${dr}:${wn}`, w + 1.5, wallH + roofH + 1.2, (g, view, px) => {
    const rng = mulberry(o.seed * 77 + 9);
    const roof = cosRoofColor(pc(o.roof || 'roofSand'), rf);
    groundShadow(g, w * 0.76);
    // round fieldstone wall with true cylindrical core shadow + curved stone courses
    const rwCol = bs === 'default' ? PAL.stone : cosWallColor(PAL.stone, bs);
    g.beginPath(); g.moveTo(-w / 2, -wallH); g.lineTo(-w / 2, -0.1); g.quadraticCurveTo(0, 0.22, w / 2, -0.1); g.lineTo(w / 2, -wallH); g.closePath();
    g.fillStyle = cylGrad(g, -w / 2, w / 2, rwCol, 0.32, 0.26); g.fill();
    g.save(); g.clip();
    if (bs === 'default' || bs === 'manor') {
      for (let y = 0; y > -wallH - 0.3; y -= 0.3) {
        for (let x = -w / 2 + ((y * 10) % 2 ? 0.18 : 0); x < w / 2; x += 0.42) {
          const u = x / (w / 2);
          const sq = 1 - Math.abs(u) * 0.55;
          const curve = (1 - u * u) * 0.14;
          g.beginPath(); g.ellipse(x, y - 0.14 + curve, 0.19 * sq, 0.12, 0, 0, TAU);
          g.fillStyle = mixHex(rwCol, rng() < 0.5 ? '#fff8ea' : PAL.stoneDark, rng() * 0.24); g.fill();
        }
      }
    } else cosWallTexture(g, rng, -w / 2, -wallH, w, wallH + 0.1, rwCol, bs, px);
    g.fillStyle = cylGrad(g, -w / 2, w / 2, rwCol, 0.18, 0.28);
    g.globalAlpha = 0.42; g.fillRect(-w / 2, -wallH, w, wallH + 0.25); g.globalAlpha = 1;
    // curved shadow cast by the heavy conical thatch onto the round stone wall
    eaveShadow(g, -w / 2, -wallH + 0.02, w, 0.44, 0.40);
    g.restore();
    g.beginPath(); g.moveTo(-w / 2, -wallH); g.lineTo(-w / 2, -0.1); g.quadraticCurveTo(0, 0.22, w / 2, -0.1); g.lineTo(w / 2, -wallH); outline(g, rwCol, px);
    // arched door and a round window
    const dh = top ? 0.7 : 1.05;
    cosDoor(g, -0.45, 0.06, 0.6, dh, dr === 'default' ? 'tealCarved' : dr, px);
    const wy = top ? -wallH * 0.55 : -wallH * 0.6;
    if (wn === 'shoji' || wn === 'stained' || wn === 'porthole') {
      cosWindow(g, 0.55, wy + 0.22, 0.48, 0.48, PAL.woodDark, wn, px);
    } else {
      g.beginPath(); g.arc(0.55, wy, 0.24, 0, TAU); g.fillStyle = PAL.glass; g.fill(); g.strokeStyle = PAL.woodDark; g.lineWidth = px * 1.6; g.stroke();
      g.beginPath(); g.moveTo(0.31, wy); g.lineTo(0.79, wy); g.moveTo(0.55, wy - 0.24); g.lineTo(0.55, wy + 0.24); g.lineWidth = px; g.stroke();
    }
    if (o.lvl >= 2 || wn === 'flowerbox') flowerBox(g, 0.55, wy + 0.3, 0.6);
    // conical thatch with sculptural sunlit left cone + cool shaded right cone + dark rim underside
    const y0 = -wallH + 0.12, y1 = -wallH - roofH;
    const conePath = () => {
      g.beginPath(); g.moveTo(-w / 2 - 0.45, y0); g.quadraticCurveTo(-w * 0.22, y0 - roofH * 0.45, -0.05, y1); g.quadraticCurveTo(0.25, y1 - 0.25, 0.35, y1 + 0.05);
      g.quadraticCurveTo(w * 0.22, y0 - roofH * 0.5, w / 2 + 0.45, y0); g.quadraticCurveTo(0, y0 + 0.34, -w / 2 - 0.45, y0); g.closePath();
    };
    conePath();
    g.fillStyle = cylGrad(g, -w / 2 - 0.45, w / 2 + 0.45, roof, 0.30, 0.32); g.fill();
    g.save(); conePath(); g.clip();
    g.strokeStyle = alpha(shade(roof, 0.3), 0.45); g.lineWidth = px * 1.1;
    for (let i = 0; i < 26; i++) { const x = -w / 2 - 0.3 + rng() * (w + 0.6), yy = y0 - rng() * roofH * 0.8; g.beginPath(); g.moveTo(x, yy); g.lineTo(x * 0.92, yy - 0.35); g.stroke(); }
    for (let r = 1; r <= 3; r++) { g.beginPath(); g.moveTo(-w / 2 - 0.5, y0 - r * roofH * 0.22 + 0.1); g.quadraticCurveTo(0, y0 - r * roofH * 0.22 + 0.42 - r * 0.05, w / 2 + 0.5, y0 - r * roofH * 0.22 + 0.1); g.strokeStyle = alpha(tint(roof, 0.3), 0.58); g.lineWidth = px * 2; g.stroke(); }
    // shaded underside skirt rim
    g.strokeStyle = alpha(coolShade(roof, 0.42, 0.3), 0.42); g.lineWidth = 0.16;
    g.beginPath(); g.moveTo(-w / 2 - 0.45, y0 + 0.04); g.quadraticCurveTo(0, y0 + 0.36, w / 2 + 0.45, y0 + 0.04); g.stroke();
    g.restore();
    conePath(); outline(g, roof, px, 1.2);
    // crooked stovepipe
    g.strokeStyle = PAL.stoneDark; g.lineWidth = 0.16; g.beginPath(); g.moveTo(-0.6, y0 - roofH * 0.35); g.lineTo(-0.66, y0 - roofH * 0.62); g.lineTo(-0.5, y0 - roofH * 0.75); g.stroke();
    if (o.lvl >= 3) {
      g.fillStyle = PAL.wood; g.fillRect(0.9, y0 - roofH * 0.3, 0.5, 0.08);
      g.fillStyle = PAL.cream; g.beginPath(); g.ellipse(1.15, y0 - roofH * 0.3 - 0.1, 0.14, 0.09, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(1.27, y0 - roofH * 0.3 - 0.18, 0.06, 0, TAU); g.fill();
    }
    return homeStory(g, o, { lights: [[0.55, wy]], chimney: [-0.5, y0 - roofH * 0.78], door: [-0.45, 0] }, w / 2, px, top);
  });
}
function thatchHouseSprite(o) {
  const top = cam.view === 'top';
  const bs = equipped('buildingStyle'), rf = equipped('roof'), dr = equipped('door'), wn = equipped('window');
  const w = 3.9, wallH = top ? 0.8 : 1.25, roofH = top ? 2.3 : 1.7;
  const rd = top ? 0.46 : 0.38, ry = rd * (top ? 0.48 : 0.32);
  return sprite(`lhouse:${o.seed}:${o.lvl}:${o.roof}:${o.wall}:${bs}:${rf}:${dr}:${wn}`, w + rd * 2 + 1.4, wallH + roofH + 1.4, (g, view, px) => {
    const rng = mulberry(o.seed * 91 + 1);
    const wall = cosWallColor(pc(o.wall || 'plaster'), bs);
    const straw = rf === 'default' ? mixHex(pc(o.roof || 'roofMoss'), PAL.wheat, 0.45) : cosRoofColor(pc(o.roof || 'roofMoss'), rf);
    groundShadow(g, w * 0.74);
    // 3/4 shaded right return cob wall
    poly(g, [[w / 2 - 0.12, 0], [w / 2 + rd - 0.08, -ry], [w / 2 + rd - 0.08, -wallH - ry], [w / 2 - 0.12, -wallH]]);
    g.fillStyle = coolShade(wall, 0.24, 0.26); g.fill(); outline(g, coolShade(wall, 0.28, 0.24), px);
    // low cob walls
    rr(g, -w / 2 + 0.1, -wallH, w - 0.2, wallH, 0.12);
    g.fillStyle = hgrad(g, -w / 2, w / 2, tint(wall, 0.24), shade(wall, 0.10)); g.fill(); outline(g, wall, px);
    dabs(g, rng, -w / 2, -wallH, w, wallH, 16, shade(wall, 0.3), 0.08, 0.2);
    cosWallTexture(g, rng, -w / 2 + 0.1, -wallH, w - 0.2, wallH, wall, bs, px);
    // deep shadow cast by overhanging rounded thatch
    eaveShadow(g, -w / 2 + 0.1, -wallH + 0.06, w - 0.2, top ? 0.22 : 0.36, 0.38);
    const dh = top ? 0.6 : 0.95;
    cosDoor(g, w / 2 - 0.81, 0, 0.58, dh, dr, px);
    const wy = top ? -wallH * 0.5 : -wallH * 0.48, wh = top ? 0.32 : 0.48;
    cosWindow(g, -1.15, wy + wh * 0.5, 0.48, wh, PAL.woodDark, wn, px);
    cosWindow(g, -0.2, wy + wh * 0.5, 0.48, wh, PAL.woodDark, wn, px);
    if (o.lvl >= 2 && wn !== 'flowerbox') { flowerBox(g, -1.15, wy + wh * 0.5, 0.6); flowerBox(g, -0.2, wy + wh * 0.5, 0.6); }
    // heavy rounded thatch roof with 3D sunlit upper-left crown & cool shaded right/lower hip
    const y0 = -wallH + 0.15;
    const roofPath = () => { g.beginPath(); g.moveTo(-w / 2 - 0.35, y0); g.bezierCurveTo(-w / 2 - 0.2, y0 - roofH * 1.05, w / 2 + 0.25 + rd * 0.55, y0 - roofH * 1.05, w / 2 + 0.35 + rd * 0.75, y0 - ry * 0.55); g.quadraticCurveTo(0, y0 + 0.26, -w / 2 - 0.35, y0); g.closePath(); };
    roofPath();
    const rg = g.createLinearGradient(-w / 2, y0 - roofH, w / 2 + rd, y0 + 0.15);
    rg.addColorStop(0, tint(straw, 0.28));
    rg.addColorStop(0.55, straw);
    rg.addColorStop(1, coolShade(straw, 0.32, 0.28));
    g.fillStyle = rg; g.fill();
    g.save(); roofPath(); g.clip();
    g.strokeStyle = alpha(shade(straw, 0.35), 0.4); g.lineWidth = px;
    for (let i = 0; i < 40; i++) { const x = (rng() - 0.5) * (w + 0.8), yy = y0 - rng() * roofH * 0.85; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + (x > 0 ? 0.08 : -0.08), yy + 0.3); g.stroke(); }
    g.fillStyle = alpha(PAL.moss, 0.55); for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse((rng() - 0.5) * w * 0.7, y0 - roofH * (0.55 + rng() * 0.3), 0.35, 0.13, 0, 0, TAU); g.fill(); }
    // soft dark thatch lip underside + stepped tier bands
    for (const frac of [0.35, 0.68]) {
      const ty = y0 - roofH * frac, tw = (w * 0.5 + 0.15) * (1 - frac * 0.22);
      g.strokeStyle = alpha(shade(straw, 0.34), 0.36); g.lineWidth = px * 1.5;
      g.beginPath(); g.moveTo(-tw, ty); g.quadraticCurveTo(0, ty + 0.14, tw, ty); g.stroke();
      g.strokeStyle = alpha(tint(straw, 0.35), 0.45); g.lineWidth = px * 1.1;
      g.beginPath(); g.moveTo(-tw * 0.9, ty - 0.03); g.quadraticCurveTo(0, ty + 0.10, tw * 0.7, ty - 0.03); g.stroke();
    }
    g.strokeStyle = alpha(coolShade(straw, 0.42, 0.3), 0.42); g.lineWidth = 0.18;
    g.beginPath(); g.moveTo(-w / 2 - 0.35, y0 + 0.04); g.quadraticCurveTo(0, y0 + 0.28, w / 2 + 0.35 + rd * 0.75, y0 - ry * 0.5); g.stroke();
    if (!top) { g.beginPath(); g.ellipse(-0.7, y0 - 0.05, 0.75, 0.22, 0, Math.PI, 0); g.fillStyle = alpha(shade(straw, 0.35), 0.5); g.fill(); }
    g.restore();
    roofPath(); outline(g, straw, px, 1.2);
    // cross-lashed timber ridge saddle along peak
    g.strokeStyle = PAL.wood2; g.lineWidth = px * 1.5; g.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const rx = i * 0.62, ryP = y0 - roofH * 0.80;
      g.beginPath(); g.moveTo(rx - 0.14, ryP - 0.08); g.lineTo(rx + 0.14, ryP + 0.12); g.moveTo(rx + 0.14, ryP - 0.08); g.lineTo(rx - 0.14, ryP + 0.12); g.stroke();
    }
    // 3D brick chimney at the gable end
    const cx = w / 2 - 0.55;
    poly(g, [[cx + 0.22, y0 - roofH * 0.3], [cx + 0.36, y0 - roofH * 0.3 - 0.07], [cx + 0.36, y0 - roofH * 0.85 - 0.07], [cx + 0.22, y0 - roofH * 0.85]]);
    g.fillStyle = coolShade(mixHex(PAL.roofRed, PAL.stone2, 0.4), 0.28, 0.26); g.fill();
    rr(g, cx - 0.22, y0 - roofH * 0.85, 0.44, roofH * 0.55, 0.04); g.fillStyle = mixHex(PAL.roofRed, PAL.stone2, 0.4); g.fill(); outline(g, PAL.stone2, px);
    if (o.lvl >= 3) {
      g.fillStyle = PAL.wood2; g.fillRect(0.35, -0.38, 0.9, 0.08); g.fillRect(0.4, -0.3, 0.06, 0.3); g.fillRect(1.15, -0.3, 0.06, 0.3);
      g.fillStyle = PAL.rose; g.beginPath(); g.ellipse(0.65, -0.43, 0.2, 0.07, 0, 0, TAU); g.fill();
    }
    return homeStory(g, o, { lights: [[-1.15, wy], [-0.2, wy]], chimney: [cx, y0 - roofH * 0.9], door: [w / 2 - 0.8, 0] }, w / 2, px, top);
  });
}

// ------------------------------------------------------------------ kingdom projects
export function projectSprite(k, lvl = 1) {
  if (cam.perspective && k === 'market') return sprite('perspective:market:' + lvl, 7.2, 3.7,
    (g, _view, px) => paintPerspectiveMarket(g, px, lvl), 0.7);
  if (LANTERN && cam.perspective && k === 'bell') return sprite('perspective:bell:' + lvl, 3.8, 12.0 + (lvl >= 3 ? 1.9 : lvl >= 2 ? 1.0 : 0), (g, _view, px) => paintPerspectiveBell(g, px, lvl), 0.7);
  if (k === 'spire') return spireSprite(lvl);
  if (CRAFT) { const cf = k === 'bell' ? cfBellTower(lvl) : k === 'library' ? cfLibrary(lvl) : k === 'observatory' ? cfObservatory(lvl) : k === 'skyharbor' ? cfSkyHarbor(lvl) : null; if (cf) return cf; }
  const top = cam.view === 'top', f = top ? 0.65 : 1, t2 = lvl >= 2, t3 = lvl >= 3;
  const P = {
    fountain: [3.6, 3.6, (g, px) => {
      groundShadow(g, 1.6, 0.3);
      g.beginPath(); g.ellipse(0, -0.3, 1.5, 0.45, 0, 0, TAU); g.fillStyle = PAL.stone; g.fill(); outline(g, PAL.stone2, px);
      g.beginPath(); g.ellipse(0, -0.38, 1.25, 0.32, 0, 0, TAU); g.fillStyle = vgrad(g, -0.7, 0, PAL.water, PAL.waterDeep); g.fill();
      rr(g, -0.16, -1.6 * f, 0.32, 1.25 * f, 0.08); g.fillStyle = hgrad(g, -0.2, 0.2, tint(PAL.stone, 0.3), PAL.stone2); g.fill();
      g.beginPath(); g.ellipse(0, -1.6 * f, 0.6, 0.17, 0, 0, TAU); g.fillStyle = PAL.stone; g.fill(); outline(g, PAL.stone2, px);
      g.fillStyle = PAL.teal; g.beginPath(); g.ellipse(0, -1.95 * f, 0.18, 0.28, 0, 0, TAU); g.fill();
      if (t2) {
        g.beginPath(); g.ellipse(0, -1.05 * f, 0.85, 0.2, 0, 0, TAU); g.fillStyle = PAL.stone; g.fill(); outline(g, PAL.stone2, px);
        g.fillStyle = PAL.goldDark; rr(g, -0.12, -2.75 * f, 0.24, 0.6 * f, 0.08); g.fill();
        g.beginPath(); g.arc(0, -2.85 * f, 0.12, 0, TAU); g.fill();
        g.strokeStyle = PAL.goldDark; g.lineWidth = 0.07; g.beginPath(); g.moveTo(0.08, -2.6 * f); g.lineTo(0.25, -3.05 * f); g.stroke();
        g.fillStyle = PAL.core; g.beginPath(); g.moveTo(0.25, -3.3 * f); g.lineTo(0.36, -3.12 * f); g.lineTo(0.25, -2.95 * f); g.lineTo(0.14, -3.12 * f); g.closePath(); g.fill();
      }
      if (t3) {
        g.strokeStyle = PAL.gold; g.lineWidth = 0.06;
        g.beginPath(); g.ellipse(0, -0.32, 1.56, 0.48, 0, 0, TAU); g.stroke();
        g.beginPath(); g.ellipse(0.25, -3.12 * f, 0.32, 0.12, -0.25, 0, TAU); g.stroke();
      }
      return { spout: [0, -2.1 * f], basin: [0, -0.38], gem: t2 ? [0.25, -3.12 * f] : null };
    }],
    gardens: [9, 3.6, (g, px) => {
      const rng = mulberry(31);
      for (const x0 of [-3.6, 0.6]) {
        rr(g, x0, -0.55 * f, 3.0, 0.55 * f, 0.25); g.fillStyle = vgrad(g, -0.6, 0, tint(PAL.moss, 0.2), shade(PAL.moss, 0.2)); g.fill(); outline(g, PAL.moss, px);
        for (let i = 0; i < 9; i++) { g.fillStyle = [PAL.rose, PAL.cream, PAL.lavender, PAL.peach][i % 4]; g.beginPath(); g.arc(x0 + 0.2 + i * 0.32, -0.55 * f - 0.05 - rng() * 0.08, 0.09, 0, TAU); g.fill(); }
      }
      for (const [x, d] of [[-4.2, 1], [4.2, -1]]) {
        g.fillStyle = PAL.wood2; g.fillRect(x - 0.05, -0.9 * f, 0.1, 0.9 * f);
        g.beginPath(); g.ellipse(x, -1.3 * f, 0.42, 0.36, 0, 0, TAU); g.fillStyle = PAL.forest; g.fill(); outline(g, PAL.forest, px);
        g.beginPath(); g.ellipse(x + d * 0.3, -1.75 * f, 0.2, 0.18, 0, 0, TAU); g.fill();
        g.beginPath(); g.moveTo(x - d * 0.35, -1.35 * f); g.lineTo(x - d * 0.7, -1.65 * f); g.lineTo(x - d * 0.4, -1.15 * f); g.fill();
        rr(g, x - 0.3, -0.25, 0.6, 0.25, 0.04); g.fillStyle = PAL.coral; g.fill();
      }
      if (t2) {
        g.strokeStyle = PAL.wood; g.lineWidth = 0.12;
        g.beginPath(); g.moveTo(-0.5, 0); g.lineTo(-0.5, -1.7 * f); g.arc(0, -1.7 * f, 0.5, Math.PI, 0); g.lineTo(0.5, 0); g.stroke();
        for (let i = 0; i < 16; i++) { const a = Math.PI + (i / 15) * Math.PI, r = 0.5; g.fillStyle = i % 3 ? PAL.rose : PAL.forest; g.beginPath(); g.arc(Math.cos(a) * r, -1.7 * f + Math.sin(a) * r, 0.13, 0, TAU); g.fill(); }
        for (const x of [-0.5, 0.5]) for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? PAL.rose : PAL.moss; g.beginPath(); g.arc(x, -0.3 - i * 0.38 * f, 0.12, 0, TAU); g.fill(); }
      }
      if (t3) {
        for (const x of [-2.1, 2.1]) {
          g.fillStyle = PAL.gold; g.fillRect(x - 0.05, -0.95 * f, 0.1, 0.4 * f);
          g.fillStyle = PAL.emberHot; g.beginPath(); g.arc(x, -1.02 * f, 0.12, 0, TAU); g.fill();
        }
      }
      return t3 ? { lights: [[-2.1, -1.02 * f], [2.1, -1.02 * f]] } : {};
    }],
    market: [5.6, 3.6, (g, px) => {
      groundShadow(g, 2.6, 0.3);
      for (const [x, c1] of [[-1.35, PAL.coral], [1.35, PAL.teal]]) {
        g.strokeStyle = PAL.wood2; g.lineWidth = 0.12; g.beginPath(); g.moveTo(x - 1.05, 0); g.lineTo(x - 1.05, -2.2 * f); g.moveTo(x + 1.05, 0); g.lineTo(x + 1.05, -2.2 * f); g.stroke();
        rr(g, x - 1.1, -0.85, 2.2, 0.85, 0.05); g.fillStyle = PAL.wood; g.fill(); outline(g, PAL.wood, px);
        for (let i = 0; i < 6; i++) { g.fillStyle = [PAL.peach, PAL.rose, PAL.mustard, PAL.sage, PAL.cream, PAL.lavender][i]; g.beginPath(); g.arc(x - 0.8 + i * 0.32, -0.95, 0.13, 0, TAU); g.fill(); }
        const ay = -2.25 * f;
        g.save(); g.beginPath(); g.moveTo(x - 1.3, ay + 0.55); g.lineTo(x - 1.05, ay - 0.15); g.lineTo(x + 1.05, ay - 0.15); g.lineTo(x + 1.3, ay + 0.55); g.closePath(); g.clip();
        for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? PAL.cream : c1; g.fillRect(x - 1.3 + i * 0.4, ay - 0.2, 0.4, 0.9); }
        g.restore();
        for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? PAL.cream : c1; g.beginPath(); g.arc(x - 1.08 + i * 0.43 + 0.2, ay + 0.55, 0.2, 0, Math.PI); g.fill(); }
      }
      const lamps = [];
      if (t2) {
        g.strokeStyle = alpha(PAL.ink, 0.45); g.lineWidth = px; g.beginPath(); g.moveTo(-2.4, -2.3 * f); g.quadraticCurveTo(0, -1.6 * f, 2.4, -2.3 * f); g.stroke();
        for (let i = 1; i < 6; i++) { const u = i / 6, x = -2.4 + 4.8 * u, y = -2.3 * f + 4 * u * (1 - u) * 0.7 * f; rr(g, x - 0.12, y, 0.24, 0.3, 0.1); g.fillStyle = [PAL.peach, PAL.rose, PAL.gold][i % 3]; g.fill(); lamps.push([x, y + 0.15]); }
      }
      if (t3) {
        rr(g, -0.42, -2.75 * f, 0.84, 0.38, 0.08); g.fillStyle = PAL.gold; g.fill(); outline(g, PAL.woodDark, px);
        g.fillStyle = PAL.coral; g.beginPath(); g.arc(0, -2.56 * f, 0.1, 0, TAU); g.fill();
      }
      return { lights: lamps };
    }],
    wards: [2.0, 3.6, (g, px) => {
      groundShadow(g, 0.8, 0.3);
      g.beginPath(); g.moveTo(-0.5, 0); g.lineTo(-0.42, -2.0 * f); g.quadraticCurveTo(0, -2.6 * f, 0.4, -2.05 * f); g.lineTo(0.5, 0); g.closePath();
      g.fillStyle = hgrad(g, -0.5, 0.5, tint(PAL.stone2, 0.25), shade(PAL.stone2, 0.25)); g.fill(); outline(g, PAL.stone2, px, 1.2);
      g.fillStyle = alpha(PAL.moss, 0.6); g.beginPath(); g.ellipse(-0.15, -0.15, 0.4, 0.14, 0, 0, TAU); g.fill();
      g.strokeStyle = PAL.core; g.lineWidth = 0.08;
      g.beginPath(); g.moveTo(0, -0.6 * f); g.lineTo(0, -1.8 * f); g.moveTo(-0.2, -1.5 * f); g.lineTo(0.2, -1.1 * f); g.moveTo(0.2, -1.5 * f); g.lineTo(-0.2, -1.1 * f); g.stroke();
      if (t2) { g.strokeStyle = alpha(PAL.core, HEARTH ? 0.5 : 0.8); g.lineWidth = 0.06; g.beginPath(); g.ellipse(0, -2.7 * f, 0.45, 0.14, 0, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(0, -2.95 * f, 0.3, 0.09, 0, 0, TAU); g.stroke(); }
      if (t3) { g.fillStyle = PAL.coreHot; g.beginPath(); g.moveTo(0, -3.4 * f); g.lineTo(0.14, -3.15 * f); g.lineTo(0, -2.92 * f); g.lineTo(-0.14, -3.15 * f); g.closePath(); g.fill(); }
      return { glow: [0, -1.3 * f], ring: t2 };
    }],
    bell: [3.6, 11.4, (g, px) => {
      const rng = mulberry(9), h = (t3 ? 8.2 : t2 ? 7.6 : 6.4) * f, w = 1.7;
      const rd = top ? 0.46 : 0.38, ry = rd * (top ? 0.5 : 0.34);
      groundShadow(g, 1.55);
      // 3/4 shaded right return wall
      poly(g, [[w / 2, 0], [w / 2 + rd, -ry], [w / 2 - 0.15 + rd, -h - ry], [w / 2 - 0.15, -h]]);
      g.fillStyle = coolShade(PAL.plaster2, 0.26, 0.26); g.fill(); outline(g, coolShade(PAL.plaster2, 0.3, 0.24), px);
      g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(-w / 2 + 0.15, -h); g.lineTo(w / 2 - 0.15, -h); g.lineTo(w / 2, 0); g.closePath();
      g.fillStyle = hgrad(g, -w / 2, w / 2, tint(PAL.plaster, 0.26), shade(PAL.plaster2, 0.12)); g.fill();
      g.save(); g.clip(); brickWall(g, rng, -w / 2, w / 2, -1.2, 0, PAL.stone, 0.3); eaveShadow(g, -w / 2, -h + 0.02, w, 0.42, 0.38); g.restore();
      g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(-w / 2 + 0.15, -h); g.lineTo(w / 2 - 0.15, -h); g.lineTo(w / 2, 0); g.closePath(); outline(g, PAL.plaster, px, 1.2);
      g.beginPath(); g.arc(0, -h * 0.62, 0.42, 0, TAU); g.fillStyle = PAL.cream; g.fill(); outline(g, PAL.stone2, px);
      g.strokeStyle = PAL.ink; g.lineWidth = px * 1.4; g.beginPath(); g.moveTo(0, -h * 0.62); g.lineTo(0, -h * 0.62 - 0.28); g.moveTo(0, -h * 0.62); g.lineTo(0.2, -h * 0.62 + 0.05); g.stroke();
      const by = -h - 1.2;
      g.fillStyle = PAL.wood2; g.fillRect(-w / 2 + 0.1, by, 0.18, 1.2); g.fillRect(w / 2 - 0.28, by, 0.18, 1.2);
      g.fillStyle = PAL.plaster2; g.fillRect(-w / 2 + 0.05, -h - 0.12, w - 0.1, 0.14);
      const roof = t3 ? PAL.teal : PAL.roofBlue;
      // 3D pyramidal spire with sunlit left & cool shaded right
      g.beginPath(); g.moveTo(-w / 2 - 0.25, by + 0.05); g.lineTo(0, by - 2.2 * f); g.lineTo(w / 2 + 0.25, by + 0.05); g.closePath();
      g.fillStyle = cylGrad(g, -w / 2 - 0.25, w / 2 + 0.25, roof, 0.30, 0.34); g.fill(); shingles(g, rng, [[-w / 2 - 0.25, by], [w / 2 + 0.25, by], [0, by - 2.2 * f]], roof, 5);
      g.beginPath(); g.moveTo(-w / 2 - 0.25, by + 0.05); g.lineTo(0, by - 2.2 * f); g.lineTo(w / 2 + 0.25, by + 0.05); g.closePath(); outline(g, roof, px, 1.2);
      g.strokeStyle = PAL.goldDark; g.lineWidth = px * 1.5; g.beginPath(); g.moveTo(0, by - 2.2 * f); g.lineTo(0, by - 2.7 * f); g.stroke();
      if (t2) for (const x of [-0.45, 0.45]) { g.fillStyle = PAL.goldDark; g.beginPath(); g.arc(x, by + 0.5, 0.17, Math.PI, 0); g.fill(); }
      if (t3) { g.fillStyle = PAL.gold; g.beginPath(); g.arc(0, by - 2.75 * f, 0.14, 0, TAU); g.fill(); }
      return { bell: [0, by + 0.25], clock: [0, -h * 0.62] };
    }],
    conservatory: [4.4, 5.0, (g, px) => {
      const w = 3.4, wh = 1.45 * f;
      groundShadow(g, 2.0, 0.3);
      rr(g, -w / 2, -0.35, w, 0.35, 0.05); g.fillStyle = PAL.stone; g.fill(); outline(g, PAL.stone2, px);
      // glasshouse body + iron ribs
      rr(g, -w / 2 + 0.15, -wh - 0.35, w - 0.3, wh, 0.06);
      g.fillStyle = vgrad(g, -wh - 0.35, -0.35, alpha(PAL.core, 0.34), alpha(PAL.sage, 0.48)); g.fill();
      // visible lush foliage inside
      for (const [bx, by, r, col] of [[-0.8, -0.75 * f, 0.42, PAL.moss], [0.7, -0.8 * f, 0.44, PAL.forest], [0, -0.95 * f, 0.52, PAL.sage]]) {
        g.fillStyle = alpha(col, 0.85); g.beginPath(); g.arc(bx, by, r, 0, TAU); g.fill();
      }
      g.strokeStyle = t3 ? PAL.goldDark : PAL.woodDark; g.lineWidth = px * 1.4;
      for (let x = -w / 2 + 0.25; x <= w / 2 - 0.2; x += 0.6) { g.beginPath(); g.moveTo(x, -0.35); g.lineTo(x, -wh - 0.35); g.stroke(); }
      rr(g, -w / 2 + 0.15, -wh - 0.35, w - 0.3, wh, 0.06); outline(g, PAL.stone2, px, 1.2);
      // vaulted glass dome
      const dy = -wh - 0.35;
      g.beginPath(); g.arc(0, dy, w * 0.45, Math.PI, 0); g.closePath();
      g.fillStyle = vgrad(g, dy - w * 0.45, dy, alpha('#e8fff8', 0.8), alpha(PAL.teal, 0.45)); g.fill();
      outline(g, t3 ? PAL.goldDark : PAL.stone2, px, 1.3);
      if (t2) { g.fillStyle = PAL.gold; g.beginPath(); g.arc(0, dy - w * 0.45 - 0.14, 0.12, 0, TAU); g.fill(); }
      const lights = [[0, dy - 0.45 * f]];
      if (t3) lights.push([-0.9, -0.9 * f], [0.9, -0.9 * f]);
      return { lights };
    }],
    library: [5.4, 7, (g, px) => {
      const rng = mulberry(21), w = 3.8, wallH = 2.2 * f;
      const rd = top ? 0.52 : 0.45, ry = rd * (top ? 0.5 : 0.34);
      groundShadow(g, 2.35);
      // 3/4 shaded right stone return wall
      poly(g, [[w / 2 - 0.04, 0], [w / 2 + rd, -ry], [w / 2 + rd, -wallH - ry], [w / 2 - 0.04, -wallH]]);
      g.fillStyle = coolShade(PAL.stone, 0.26, 0.26); g.fill(); outline(g, PAL.stone2, px);
      rr(g, -w / 2, -wallH, w, wallH, 0.05); g.fillStyle = hgrad(g, -w / 2, w / 2, tint(PAL.stone, 0.28), shade(PAL.stone, 0.12)); g.fill();
      g.save(); rr(g, -w / 2, -wallH, w, wallH, 0.05); g.clip(); brickWall(g, rng, -w / 2, w / 2, -wallH, 0, PAL.stone, 0.32); eaveShadow(g, -w / 2, -wallH + 0.02, w, 0.34, 0.36); g.restore();
      rr(g, -w / 2, -wallH, w, wallH, 0.05); outline(g, PAL.stone2, px, 1.2);
      for (const x of [-1.25, 1.25]) { rr(g, x - 0.28, -wallH * 0.85, 0.56, wallH * 0.62, [0.28, 0.28, 0, 0]); g.fillStyle = PAL.glass; g.fill(); g.strokeStyle = PAL.stoneDark; g.lineWidth = px * 1.4; g.stroke(); }
      rr(g, -0.42, -1.15 * f, 0.84, 1.15 * f, [0.42, 0.42, 0, 0]); g.fillStyle = vgrad(g, -1.1, 0, PAL.wood, PAL.woodDark); g.fill(); outline(g, PAL.wood, px);
      const roof = mixHex(PAL.teal, PAL.sage, 0.4), ry0 = -wallH;
      // 3D hipped roof return
      poly(g, [[w / 2 + 0.22, ry0 + 0.05], [w / 2 + rd + 0.18, ry0 - ry + 0.04], [w / 2 - 0.6 + rd * 0.72, ry0 - 1.5 * f - ry * 0.62], [w / 2 - 0.6, ry0 - 1.5 * f]]);
      g.fillStyle = coolShade(roof, 0.30, 0.28); g.fill(); outline(g, coolShade(roof, 0.32, 0.25), px, 1.15);
      g.beginPath(); g.moveTo(-w / 2 - 0.25, ry0 + 0.05); g.lineTo(-w / 2 + 0.6, ry0 - 1.5 * f); g.lineTo(w / 2 - 0.6, ry0 - 1.5 * f); g.lineTo(w / 2 + 0.22, ry0 + 0.05); g.closePath();
      g.fillStyle = vgrad(g, ry0 - 1.5, ry0, tint(roof, 0.24), shade(roof, 0.18)); g.fill(); outline(g, roof, px, 1.2);
      g.beginPath(); g.arc(0, ry0 - 0.7 * f, 0.36, 0, TAU); g.fillStyle = PAL.glass; g.fill(); g.strokeStyle = PAL.stone; g.lineWidth = px * 2; g.stroke();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(0, ry0 - 0.7 * f); g.lineTo(Math.cos(a) * 0.36, ry0 - 0.7 * f + Math.sin(a) * 0.36); g.lineWidth = px; g.stroke(); }
      for (let i = 0; i < 3; i++) { g.fillStyle = [PAL.coral, PAL.teal, PAL.mustard][i]; g.fillRect(0.6, -0.12 - i * 0.12, 0.45 - i * 0.05, 0.11); }
      const L = [[-1.25, -wallH * 0.55], [1.25, -wallH * 0.55], [0, ry0 - 0.7 * f]];
      if (t2) {
        const dy = ry0 - 1.5 * f;
        rr(g, -0.9, dy - 0.7 * f, 1.8, 0.7 * f, 0.05); g.fillStyle = cylGrad(g, -0.9, 0.9, PAL.stone, 0.24, 0.24); g.fill(); outline(g, PAL.stone2, px);
        g.beginPath(); g.arc(0, dy - 0.7 * f, 1.0, Math.PI, 0); g.closePath(); g.fillStyle = cylGrad(g, -1, 1, roof, 0.28, 0.30); g.fill(); outline(g, roof, px);
        g.fillStyle = PAL.gold; g.beginPath(); g.arc(0, dy - 1.75 * f, 0.1, 0, TAU); g.fill();
        for (const x of [-0.45, 0, 0.45]) { rr(g, x - 0.1, dy - 0.6 * f, 0.2, 0.4 * f, 0.08); g.fillStyle = PAL.glass; g.fill(); L.push([x, dy - 0.4 * f]); }
        if (t3) { g.strokeStyle = PAL.gold; g.lineWidth = 0.05; g.beginPath(); g.arc(0, dy - 0.7 * f, 1.06, Math.PI, 0); g.stroke(); }
      }
      return { lights: L };
    }],
    amphitheater: [4.6, 3.6, (g, px) => {
      const w = 3.8;
      groundShadow(g, 2.2, 0.3);
      // curved stone steps & wooden stage platform
      g.beginPath(); g.ellipse(0, -0.25, w * 0.5, 0.42, 0, 0, TAU); g.fillStyle = PAL.stone; g.fill(); outline(g, PAL.stone2, px);
      rr(g, -1.5, -0.55, 3.0, 0.3, 0.06); g.fillStyle = PAL.wood; g.fill(); outline(g, PAL.woodDark, px);
      // scalloped stage canopy arch
      const ch = (t2 ? 2.1 : 1.7) * f;
      g.strokeStyle = PAL.wood2; g.lineWidth = 0.12;
      g.beginPath(); g.moveTo(-1.35, -0.55); g.lineTo(-1.35, -ch); g.moveTo(1.35, -0.55); g.lineTo(1.35, -ch); g.stroke();
      g.beginPath(); g.moveTo(-1.5, -ch); g.quadraticCurveTo(0, -ch - 0.9 * f, 1.5, -ch); g.lineTo(1.35, -ch + 0.35); g.quadraticCurveTo(0, -ch - 0.4 * f, -1.35, -ch + 0.35); g.closePath();
      g.fillStyle = hgrad(g, -1.5, 1.5, PAL.coral, PAL.rose); g.fill(); outline(g, PAL.coral, px);
      const lights = [[-1.1, -0.65], [1.1, -0.65]];
      if (t2) { g.fillStyle = PAL.gold; g.beginPath(); g.arc(0, -ch - 0.52 * f, 0.13, 0, TAU); g.fill(); lights.push([0, -ch - 0.2 * f]); }
      if (t3) { g.fillStyle = PAL.cream; for (const x of [-0.7, 0, 0.7]) { g.beginPath(); g.arc(x, -ch + 0.15, 0.09, 0, TAU); g.fill(); } }
      return { lights };
    }],
    observatory: [5.4, 6.8, (g, px) => {
      const rng = mulberry(5), w = 2.6, h = 2.6 * f;
      g.beginPath(); g.moveTo(-2.3, 0); g.quadraticCurveTo(0, -1.2 * f, 2.3, 0); g.closePath(); g.fillStyle = PAL.grass2; g.fill();
      rr(g, -w / 2, -h - 0.8 * f, w, h, 0.08); g.fillStyle = hgrad(g, -w / 2, w / 2, tint(PAL.stone, 0.3), shade(PAL.stone2, 0.15)); g.fill();
      g.save(); rr(g, -w / 2, -h - 0.8 * f, w, h, 0.08); g.clip(); brickWall(g, rng, -w / 2, w / 2, -h - 0.8 * f, -0.8 * f, PAL.stone, 0.32); g.restore();
      rr(g, -w / 2, -h - 0.8 * f, w, h, 0.08); outline(g, PAL.stone2, px, 1.2);
      rr(g, -0.32, -1.7 * f, 0.64, 0.9 * f, [0.32, 0.32, 0, 0]); g.fillStyle = PAL.woodDark; g.fill();
      const dy = -h - 0.8 * f;
      g.beginPath(); g.arc(0, dy, w / 2 + 0.1, Math.PI, 0); g.closePath(); g.fillStyle = hgrad(g, -w / 2, w / 2, tint(PAL.lavender, 0.3), shade(PAL.lavender, 0.25)); g.fill(); outline(g, PAL.lavender, px, 1.2);
      g.fillStyle = PAL.ink; g.fillRect(-0.16, dy - w / 2 - 0.05, 0.32, w / 2);
      g.save(); g.translate(0.05, dy - w / 2 + 0.25); g.rotate(-0.7); g.fillStyle = PAL.goldDark; g.fillRect(-0.1, -0.9, 0.2, 1.0); g.fillStyle = PAL.gold; g.fillRect(-0.13, -0.98, 0.26, 0.16); g.restore();
      for (let i = 0; i < 5; i++) { g.fillStyle = PAL.cream; g.beginPath(); g.arc(-0.9 + i * 0.45, dy - 0.3, 0.035, 0, TAU); g.fill(); }
      if (t2) {
        g.save(); g.translate(0.2, dy - w / 2 + 0.1); g.rotate(-0.55);
        rr(g, -0.18, -2.6, 0.36, 2.7, 0.08); g.fillStyle = hgrad(g, -0.2, 0.2, tint(PAL.gold, 0.3), PAL.goldDark); g.fill(); outline(g, PAL.goldDark, px);
        rr(g, -0.24, -2.75, 0.48, 0.3, 0.05); g.fillStyle = PAL.goldDark; g.fill(); g.restore();
      }
      if (t3) {
        g.strokeStyle = PAL.gold; g.lineWidth = 0.06;
        g.beginPath(); g.ellipse(0, dy - 0.2, w * 0.65, 0.22, -0.18, 0, TAU); g.stroke();
      }
      return { slit: [0, dy - 0.4], lights: [[0, -1.3 * f]] };
    }],
    skyharbor: [4.2, 8.6, (g, px) => {
      const rng = mulberry(88), h = (t2 ? 5.6 : 4.6) * f, w = 1.6;
      groundShadow(g, 1.5);
      // stone mooring tower + timber dock platform + moored air-skiff
      rr(g, -w / 2, -h, w, h, 0.06);
      g.fillStyle = hgrad(g, -w / 2, w / 2, tint(PAL.stone, 0.28), shade(PAL.stone2, 0.15)); g.fill();
      g.save(); rr(g, -w / 2, -h, w, h, 0.06); g.clip(); brickWall(g, rng, -w / 2, w / 2, -h, 0, PAL.stone, 0.32); g.restore();
      rr(g, -w / 2, -h, w, h, 0.06); outline(g, PAL.stone2, px, 1.2);
      // timber boarding platform extending right
      rr(g, -w / 2 - 0.2, -h - 0.22, w + 1.4, 0.26, 0.05); g.fillStyle = PAL.wood; g.fill(); outline(g, PAL.woodDark, px);
      // lighthouse beacon spire
      g.fillStyle = PAL.roofBlue; poly(g, [[-0.65, -h - 0.22], [0.65, -h - 0.22], [0, -h - 1.35 * f]]); g.fill(); outline(g, PAL.roofBlue, px);
      g.fillStyle = PAL.coreHot; g.beginPath(); g.arc(0, -h - 1.45 * f, 0.16, 0, TAU); g.fill();
      // moored miniature balloon skiff at Lv 2+
      if (t2) {
        const bx = 1.35, by = -h - 1.15 * f;
        g.strokeStyle = alpha(PAL.ink, 0.45); g.lineWidth = px; g.beginPath(); g.moveTo(0.85, -h - 0.22); g.lineTo(bx, by + 0.55); g.stroke();
        g.fillStyle = PAL.peach; g.beginPath(); g.ellipse(bx, by, 0.52, 0.38, 0, 0, TAU); g.fill(); outline(g, PAL.coral, px);
        rr(g, bx - 0.18, by + 0.42, 0.36, 0.16, 0.03); g.fillStyle = PAL.wood2; g.fill();
      }
      return { lights: [[0, -h - 1.45 * f]] };
    }],
  }[k];
  return sprite('proj:' + k + ':' + lvl, P[0], P[1], (g, view, px) => P[2](g, px));
}
// The Starlit Spire: one slender floor per level, a crystal crown at the top floor
export const SPIRE_FLOOR_H = 0.78;
export function spireSprite(floors) {
  if (CRAFT) return cfSpire(floors, SPIRE_FLOOR_H);
  const top = cam.view === 'top', f = top ? 0.65 : 1, fh = SPIRE_FLOOR_H * f;
  const n = Math.max(1, floors), h = 1.4 * f + n * fh;
  return sprite('spire:' + n, 3.2, h + 3.2, (g, view, px) => {
    const rng = mulberry(77);
    groundShadow(g, 1.4, 0.3);
    // a stone plinth with steps
    rr(g, -1.3, -0.5 * f, 2.6, 0.5 * f, 0.06); g.fillStyle = PAL.stone2; g.fill(); outline(g, PAL.stone2, px);
    rr(g, -1.0, -1.0 * f, 2.0, 0.5 * f, 0.06); g.fillStyle = PAL.stone; g.fill(); outline(g, PAL.stone2, px);
    const lights = [];
    for (let i = 0; i < n; i++) {
      const y0 = -1.4 * f - i * fh, w = 1.3 - i * 0.035;
      rr(g, -w / 2, y0 - fh, w, fh, 0.03);
      g.fillStyle = hgrad(g, -w / 2, w / 2, tint(i % 2 ? PAL.plaster : PAL.stone, 0.3), shade(i % 2 ? PAL.plaster2 : PAL.stone, 0.15)); g.fill();
      outline(g, PAL.stone2, px);
      // windows alternate with little balconies
      if (i % 3 === 2) { g.fillStyle = PAL.wood2; g.fillRect(-w / 2 - 0.15, y0 - 0.08, w + 0.3, 0.08); }
      rr(g, -0.1, y0 - fh * 0.8, 0.2, fh * 0.55, [0.1, 0.1, 0, 0]); g.fillStyle = PAL.glass; g.fill();
      lights.push([0, y0 - fh * 0.5]);
      g.fillStyle = alpha([PAL.lavender, PAL.teal, PAL.rose][i % 3], 0.5); g.fillRect(-w / 2, y0 - 0.06, w, 0.05);
    }
    // roof: a tall lavender cone; at the top floor a crystal crown
    const ty = -1.4 * f - n * fh, tw = 1.3 - n * 0.035;
    g.beginPath(); g.moveTo(-tw / 2 - 0.2, ty + 0.05); g.quadraticCurveTo(-0.1, ty - 0.9, 0, ty - 1.9 * f); g.quadraticCurveTo(0.1, ty - 0.9, tw / 2 + 0.2, ty + 0.05); g.closePath();
    g.fillStyle = hgrad(g, -tw / 2, tw / 2, tint(PAL.lavender, 0.25), shade(PAL.lavender, 0.25)); g.fill(); outline(g, PAL.lavender, px);
    shingles(g, rng, [[-tw / 2 - 0.2, ty], [tw / 2 + 0.2, ty], [0, ty - 1.9 * f]], PAL.lavender, 4);
    const crown = floors >= 10;
    if (crown) { g.fillStyle = PAL.core; g.beginPath(); g.moveTo(0, ty - 2.75 * f); g.lineTo(0.22, ty - 2.25 * f); g.lineTo(0, ty - 1.85 * f); g.lineTo(-0.22, ty - 2.25 * f); g.closePath(); g.fill(); }
    else { g.strokeStyle = PAL.goldDark; g.lineWidth = px * 1.5; g.beginPath(); g.moveTo(0, ty - 1.9 * f); g.lineTo(0, ty - 2.3 * f); g.stroke(); }
    return { lights, crown: crown ? [0, ty - 2.3 * f] : null, top: ty };
  });
}
// timber scaffolding over a project under construction (u = 0..1 progress)
export function scaffoldSprite(w, h, u) {
  const q = Math.round(u * 4);
  return sprite(`scaffold:${w}:${h}:${q}`, w + 0.6, h + 0.8, (g, view, px) => {
    groundShadow(g, w * 0.5, 0.3);
    // rising stone courses
    const bh = h * (0.15 + q * 0.18);
    rr(g, -w / 2 + 0.2, -bh, w - 0.4, bh, 0.04); g.fillStyle = PAL.stone; g.fill();
    g.save(); g.clip(); brickWall(g, mulberry(7), -w / 2, w / 2, -bh, 0, PAL.stone, 0.32); g.restore();
    g.strokeStyle = PAL.wood2; g.lineWidth = 0.1;
    g.beginPath();
    for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 3) { g.moveTo(x, 0); g.lineTo(x, -h); }
    for (let y = -h * 0.33; y > -h - 0.01; y -= h * 0.33) { g.moveTo(-w / 2, y); g.lineTo(w / 2, y); }
    g.moveTo(-w / 2, 0); g.lineTo(-w / 2 + w / 3, -h * 0.33); g.moveTo(w / 2, -h * 0.33); g.lineTo(w / 2 - w / 3, -h * 0.66);
    g.stroke();
    rr(g, -w / 2 - 0.1, -h * 0.66 - 0.06, w + 0.2, 0.12, 0.02); g.fillStyle = PAL.wood; g.fill();
    // a crane arm with a dangling block
    g.strokeStyle = PAL.woodDark; g.lineWidth = 0.08; g.beginPath(); g.moveTo(w / 2, -h); g.lineTo(w / 2 + 0.3, -h - 0.6); g.lineTo(-w / 4, -h - 0.6); g.stroke();
    g.lineWidth = 0.03; g.beginPath(); g.moveTo(-w / 4 + 0.2, -h - 0.6); g.lineTo(-w / 4 + 0.2, -h * 0.5); g.stroke();
    rr(g, -w / 4, -h * 0.5, 0.4, 0.3, 0.03); g.fillStyle = PAL.stone2; g.fill();
    return {};
  });
}
// stakes and a twine line where a project could go
export function siteSprite() {
  return sprite('site', 2.6, 1.4, (g, view, px) => {
    g.strokeStyle = PAL.wood2; g.lineWidth = 0.08;
    for (const x of [-1, 1]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, -0.7); g.stroke(); }
    g.strokeStyle = alpha(PAL.cream, 0.9); g.lineWidth = 0.03; g.beginPath(); g.moveTo(-1, -0.6); g.quadraticCurveTo(0, -0.45, 1, -0.6); g.stroke();
    g.fillStyle = PAL.coral; for (const x of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x - 0.08, -0.53); g.lineTo(x + 0.08, -0.53); g.lineTo(x, -0.38); g.fill(); }
    return {};
  });
}

// ------------------------------------------------------------------ landmarks
// The Elder Oak: a broad, ancient tree with lanterns in its branches and a swing.
export function elderOakSprite() {
  if (CRAFT) return cfElderOak();
  const top = cam.view === 'top';
  const h = top ? 7.2 : 8.6, w = 8.4;
  return sprite('elderoak', w + 1, h + 0.6, (g, view, px) => {
    const rng = mulberry(1717);
    const base = PAL.treeOak, bark = PAL.wood2;
    groundShadow(g, w * 0.5, 0.3);
    const th = top ? 2.6 : 3.4;
    // roots and a thick, leaning trunk splitting into boughs
    g.beginPath(); g.moveTo(-1.5, 0.05); g.quadraticCurveTo(-0.8, -0.25, -0.55, -th * 0.4); g.quadraticCurveTo(-0.75, -th * 0.85, -2.2, -th * 1.05);
    g.lineTo(-1.7, -th * 1.18); g.quadraticCurveTo(-0.4, -th * 0.95, 0, -th * 0.8); g.quadraticCurveTo(0.5, -th * 1.0, 1.9, -th * 1.2);
    g.lineTo(2.25, -th * 1.05); g.quadraticCurveTo(0.8, -th * 0.8, 0.6, -th * 0.4); g.quadraticCurveTo(0.8, -0.2, 1.6, 0.05); g.closePath();
    g.fillStyle = hgrad(g, -1.5, 1.6, tint(bark, 0.2), shade(bark, 0.3)); g.fill(); outline(g, bark, px, 1.3);
    g.strokeStyle = alpha(shade(bark, 0.4), 0.5); g.lineWidth = px * 1.2;
    for (let i = 0; i < 7; i++) { const x = -0.4 + rng() * 0.9; g.beginPath(); g.moveTo(x, -0.2); g.quadraticCurveTo(x + 0.1, -th * 0.4, x - 0.05, -th * 0.75); g.stroke(); }
    // a knot-hole with a door: someone small lives here
    if (!top) { rr(g, -0.05, -1.05, 0.34, 0.5, [0.17, 0.17, 0, 0]); g.fillStyle = PAL.ink; g.fill(); g.fillStyle = PAL.gold; g.beginPath(); g.arc(0.2, -0.78, 0.035, 0, TAU); g.fill(); }
    // canopy: wide layered clouds of leaves, darker underneath
    const blobs = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI + rng() * 0.2;
      blobs.push([Math.cos(a) * w * 0.38 * (0.75 + rng() * 0.3), -th * 1.05 - Math.sin(a) * (h - th) * 0.62 - rng() * 0.3, 0.95 + rng() * 0.6]);
    }
    blobs.push([0, -h * 0.72, 1.6], [-1.6, -h * 0.66, 1.4], [1.7, -h * 0.68, 1.4]);
    for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x + 0.1, y + 0.18, r, 0, TAU); g.fillStyle = shade(base, 0.32); g.fill(); }
    for (const [x, y, r] of blobs) {
      const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
      gr.addColorStop(0, tint(base, 0.3)); gr.addColorStop(0.7, base); gr.addColorStop(1, shade(base, 0.16));
      g.beginPath(); g.arc(x, y, r * 0.95, 0, TAU); g.fillStyle = gr; g.fill();
    }
    for (let i = 0; i < 30; i++) {
      g.fillStyle = alpha(tint(base, 0.45), 0.3);
      g.beginPath(); g.ellipse((rng() - 0.5) * w * 0.75, -th * 1.2 - rng() * (h - th) * 0.75, 0.3, 0.16, -0.5, 0, TAU); g.fill();
    }
    // lantern strings looping under the canopy
    const lanterns = [];
    g.strokeStyle = alpha(PAL.ink, 0.45); g.lineWidth = px;
    for (const [x0, x1, y] of [[-3.1, -0.6, -th * 1.15], [0.7, 3.1, -th * 1.2]]) {
      g.beginPath(); g.moveTo(x0, y); g.quadraticCurveTo((x0 + x1) / 2, y + 0.7, x1, y); g.stroke();
      for (let i = 1; i < 4; i++) {
        const u = i / 4, lx = x0 + (x1 - x0) * u, ly = y + 0.7 * 2 * u * (1 - u) * 2 * 0.5 + 0.15;
        rr(g, lx - 0.12, ly, 0.24, 0.3, 0.1); g.fillStyle = [PAL.peach, PAL.rose, PAL.gold][i % 3]; g.fill(); outline(g, PAL.peach, px);
        lanterns.push([lx, ly + 0.15]);
      }
    }
    return { lanterns, bough: [2.5, -th * 1.12], trunkTop: th };
  });
}

// Sky isle: a drifting island of old stone, with a tree, a ruined arch and a thin waterfall.
export function skyIsleSprite(v) {
  return sprite('isle:' + v, 6, 5.2, (g, view, px) => {
    const rng = mulberry(v * 31 + 5);
    const haze = (c) => mixHex(c, PAL.haze, 0.32);
    const rock = haze(PAL.stone2), rockD = haze(PAL.stoneDark), grass = haze(PAL.grass), y0 = -3.2;
    // underside: a stalactite of strata
    g.beginPath(); g.moveTo(-2.6, y0); g.quadraticCurveTo(-2.2, y0 + 1.1, -0.9, y0 + 1.6); g.lineTo(-0.3, y0 + 3.0); g.lineTo(0.2, y0 + 2.0);
    g.lineTo(0.7, y0 + 2.5); g.quadraticCurveTo(1.6, y0 + 1.3, 2.6, y0); g.closePath();
    g.fillStyle = vgrad(g, y0, y0 + 3, rock, rockD); g.fill();
    g.save(); g.clip();
    for (let i = 1; i < 6; i++) { g.strokeStyle = alpha(tint(rock, 0.3), 0.5); g.lineWidth = px * 1.4; g.beginPath(); g.moveTo(-2.6, y0 + i * 0.45); g.quadraticCurveTo(0, y0 + i * 0.45 + 0.25, 2.6, y0 + i * 0.45 - 0.05); g.stroke(); }
    g.restore();
    // a glowing core-shard at the tip
    g.fillStyle = haze(PAL.core); poly(g, [[-0.42, y0 + 2.75], [-0.3, y0 + 3.25], [-0.18, y0 + 2.75]]); g.fill();
    // grassy cap
    g.beginPath(); g.ellipse(0, y0, 2.7, 0.42, 0, 0, TAU); g.fillStyle = grass; g.fill();
    g.beginPath(); g.ellipse(-0.2, y0 - 0.06, 2.3, 0.26, 0, 0, TAU); g.fillStyle = tint(grass, 0.18); g.fill();
    // hanging roots / vines
    g.strokeStyle = alpha(haze(PAL.moss), 0.8); g.lineWidth = px * 1.2;
    for (let i = 0; i < 7; i++) { const x = -2.2 + rng() * 4.4; g.beginPath(); g.moveTo(x, y0 + 0.25); g.quadraticCurveTo(x + 0.1, y0 + 0.6, x - 0.05, y0 + 0.5 + rng() * 0.8); g.stroke(); }
    if (v % 2) {
      // a small round tree
      g.fillStyle = haze(PAL.wood2); g.fillRect(0.75, y0 - 1.0, 0.16, 1.0);
      for (const [x, y, r] of [[0.83, y0 - 1.35, 0.62], [0.4, y0 - 1.0, 0.45], [1.2, y0 - 1.05, 0.45]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = haze(PAL.treeBlossom); g.fill(); }
      // ruined arch
      g.strokeStyle = haze(PAL.stone); g.lineWidth = 0.22; g.beginPath(); g.moveTo(-1.5, y0); g.lineTo(-1.5, y0 - 0.9); g.arc(-1.0, y0 - 0.9, 0.5, Math.PI, Math.PI * 1.75); g.stroke();
      g.beginPath(); g.moveTo(-0.5, y0); g.lineTo(-0.5, y0 - 0.55); g.stroke();
    } else {
      // a slim pine pair and a tiny shrine
      for (const [x, s] of [[-1.1, 1], [-0.6, 0.7]]) { g.fillStyle = haze(PAL.treePine); poly(g, [[x - 0.4 * s, y0], [x, y0 - 1.6 * s], [x + 0.4 * s, y0]]); g.fill(); }
      rr(g, 0.6, y0 - 0.55, 0.5, 0.55, 0.04); g.fillStyle = haze(PAL.plaster); g.fill();
      poly(g, [[0.5, y0 - 0.5], [0.85, y0 - 0.85], [1.2, y0 - 0.5]]); g.fillStyle = haze(PAL.roofRed); g.fill();
    }
    // a thread of waterfall off the lip
    const wf = g.createLinearGradient(0, y0, 0, y0 + 2.8);
    wf.addColorStop(0, alpha(haze(PAL.water), 0.85)); wf.addColorStop(1, alpha(PAL.cream, 0));
    g.fillStyle = wf; g.fillRect(2.05, y0 + 0.1, 0.13, 2.8);
    return { shard: [-0.3, y0 + 2.95] };
  });
}

export function castleSprite(lvl) {
  if (cam.perspective) return sprite('perspective:keep:' + lvl, 12.5, 13,
    (g, _view, px) => paintPerspectiveKeep(g, px, lvl), 2.0);
  if (IW) return iwCastle(lvl);
  const top = cam.view === 'top';
  const w = top ? 9.2 : 8.6, wallH = top ? 2.4 : 4.2, keepH = top ? 3.6 : 6.2;
  const rd = top ? 0.56 : 0.45, ry = rd * (top ? 0.52 : 0.34);
  return sprite(`castle:${lvl}`, w + rd * 2 + 1.2, keepH + (lvl >= 2 ? 6.4 : 3.2), (g, view, px) => {
    const rng = mulberry(4242);
    groundShadow(g, w * 0.68, 0.32);
    // Great Keep (lvl 2) and Sky Spire (lvl 3): slender cylindrical towers rising behind the keep
    const spire = (x, h, wd, roof, fin) => {
      rr(g, x - wd / 2, -h, wd, h, 0.06);
      g.fillStyle = cylGrad(g, x - wd / 2, x + wd / 2, PAL.stone, 0.34, 0.26); g.fill();
      g.save(); rr(g, x - wd / 2, -h, wd, h, 0.06); g.clip(); brickWall(g, rng, x - wd / 2, x + wd / 2, -h, 0, PAL.stone, 0.34);
      g.fillStyle = cylGrad(g, x - wd / 2, x + wd / 2, PAL.stone, 0.16, 0.28); g.globalAlpha = 0.42; g.fillRect(x - wd / 2, -h, wd, h); g.globalAlpha = 1;
      eaveShadow(g, x - wd / 2, -h, wd, 0.35, 0.38); g.restore();
      rr(g, x - wd / 2, -h, wd, h, 0.06); outline(g, PAL.stone, px, 1.2);
      windowShape(g, x, -h * 0.78, 0.3, 0.5, PAL.stoneDark, px);
      const rh = wd * 1.9;
      g.beginPath(); g.moveTo(x - wd / 2 - 0.22, -h + 0.05); g.quadraticCurveTo(x - 0.1, -h - rh * 0.55, x, -h - rh); g.quadraticCurveTo(x + 0.1, -h - rh * 0.55, x + wd / 2 + 0.22, -h + 0.05); g.closePath();
      g.fillStyle = cylGrad(g, x - wd / 2 - 0.22, x + wd / 2 + 0.22, roof, 0.30, 0.32); g.fill(); outline(g, roof, px, 1.2);
      g.fillStyle = fin; g.beginPath(); g.arc(x, -h - rh - 0.12, 0.13, 0, TAU); g.fill();
      return [x, -h * 0.78 - 0.25];
    };
    const extraLights = [];
    if (lvl >= 2) extraLights.push(spire(-1.15, keepH + 2.2, 1.0, PAL.roofPlum, PAL.gold));
    if (lvl >= 3) extraLights.push(spire(1.35, keepH + 3.1, 0.85, PAL.roofBlue, PAL.coreHot));
    if (lvl >= 4) extraLights.push(spire(0, keepH + 4.1, 0.72, PAL.teal, PAL.gold));
    // keep (with 3/4 shaded right return wall & deep parapet thickness)
    const kw = top ? 4.2 : 3.6;
    poly(g, [[kw / 2 - 0.04, -wallH * 0.4], [kw / 2 + rd, -wallH * 0.4 - ry], [kw / 2 + rd, -keepH - ry], [kw / 2 - 0.04, -keepH]]);
    g.fillStyle = coolShade(PAL.stone, 0.26, 0.28); g.fill(); outline(g, PAL.stone2, px);
    rr(g, -kw / 2, -keepH, kw, keepH - wallH * 0.4, 0.08);
    g.fillStyle = hgrad(g, -kw / 2, kw / 2, tint(PAL.stone, 0.32), shade(PAL.stone, 0.12)); g.fill();
    wcWash(g, rng, -kw / 2, -keepH, kw, keepH - wallH * 0.4, PAL.stone, 0.22, 4);
    g.save(); rr(g, -kw / 2, -keepH, kw, keepH - wallH * 0.4, 0.08); g.clip();
    brickWall(g, rng, -kw / 2, kw / 2, -keepH, -wallH * 0.4, mixHex(PAL.stone, PAL.plaster, 0.3), 0.36);
    eaveShadow(g, -kw / 2, -keepH + 0.02, kw, 0.34, 0.32);
    g.restore();
    rr(g, -kw / 2, -keepH, kw, keepH - wallH * 0.4, 0.08); outline(g, PAL.stone, px, 1.4);
    // keep crenellations with 3D stone depth (lit top + shaded right cheek)
    for (let x = -kw / 2; x < kw / 2 - 0.1; x += 0.5) {
      poly(g, [[x + 0.3, -keepH - 0.34], [x + 0.42, -keepH - 0.40], [x + 0.42, -keepH - 0.04], [x + 0.3, -keepH + 0.02]]);
      g.fillStyle = coolShade(PAL.stone, 0.28, 0.26); g.fill();
      rr(g, x, -keepH - 0.34, 0.3, 0.36, 0.04); g.fillStyle = tint(PAL.stone, 0.24); g.fill(); outline(g, PAL.stone, px);
    }
    // outer curtain wall (recessed behind flanking towers, grounded by battered plinth)
    rr(g, -w / 2 + 0.6, -wallH, w - 1.2, wallH, 0.06);
    g.fillStyle = hgrad(g, -w / 2, w / 2, tint(PAL.stone, 0.22), shade(PAL.stone, 0.14)); g.fill();
    g.save(); rr(g, -w / 2 + 0.6, -wallH, w - 1.2, wallH, 0.06); g.clip();
    brickWall(g, rng, -w / 2 + 0.6, w / 2 - 0.6, -wallH, 0, PAL.stone, 0.38);
    // battered base stone course grounding the wall
    g.fillStyle = alpha(coolShade(PAL.stone2, 0.22, 0.24), 0.36);
    g.fillRect(-w / 2 + 0.6, -0.45, w - 1.2, 0.45);
    // parapet corbel shadow under battlements
    eaveShadow(g, -w / 2 + 0.6, -wallH + 0.02, w - 1.2, 0.36, 0.36);
    // cast shadow from the left flanking round tower falling right across the curtain wall!
    const lx0 = -(w / 2 - 0.85) + 0.85;
    const tsh = g.createLinearGradient(lx0, 0, lx0 + 0.95, 0);
    tsh.addColorStop(0, alpha(theme.shadeCol, 0.36));
    tsh.addColorStop(1, alpha(theme.shadeCol, 0));
    g.fillStyle = tsh; g.fillRect(lx0, -wallH, 0.95, wallH);
    g.restore();
    rr(g, -w / 2 + 0.6, -wallH, w - 1.2, wallH, 0.06); outline(g, PAL.stone, px, 1.4);
    // parapet top coping ledge + 3D crenellations
    g.fillStyle = tint(PAL.stone, 0.28);
    g.fillRect(-w / 2 + 0.6, -wallH - 0.06, w - 1.2, 0.1);
    for (let x = -w / 2 + 0.7; x < w / 2 - 0.8; x += 0.55) {
      poly(g, [[x + 0.32, -wallH - 0.32], [x + 0.44, -wallH - 0.38], [x + 0.44, -wallH - 0.04], [x + 0.32, -wallH + 0.02]]);
      g.fillStyle = coolShade(PAL.stone, 0.26, 0.25); g.fill();
      rr(g, x, -wallH - 0.32, 0.32, 0.34, 0.04); g.fillStyle = tint(PAL.stone, 0.16); g.fill(); outline(g, PAL.stone, px);
    }
    // keep windows
    for (const [x, y] of [[-0.8, -keepH * 0.72], [0.8, -keepH * 0.72], [0, -keepH * 0.5]]) windowShape(g, x, y, 0.42, 0.7, PAL.stoneDark, px);
    // big gatehouse arch: thick stone voussoir surround + deep shadow recess + oak plank door
    const dw = 1.5, dh = top ? 1.3 : 2.1;
    // stone arch surround
    g.beginPath(); g.moveTo(-dw / 2 - 0.22, 0); g.lineTo(-dw / 2 - 0.22, -dh + dw / 2); g.arc(0, -dh + dw / 2, dw / 2 + 0.22, Math.PI, 0); g.lineTo(dw / 2 + 0.22, 0); g.closePath();
    g.fillStyle = hgrad(g, -dw / 2 - 0.22, dw / 2 + 0.22, tint(PAL.stone2, 0.18), coolShade(PAL.stone2, 0.2, 0.22)); g.fill(); outline(g, PAL.stoneDark, px);
    // dark deep archway reveal
    g.beginPath(); g.moveTo(-dw / 2, 0); g.lineTo(-dw / 2, -dh + dw / 2); g.arc(0, -dh + dw / 2, dw / 2, Math.PI, 0); g.lineTo(dw / 2, 0); g.closePath();
    g.fillStyle = vgrad(g, -dh, 0, PAL.wood, PAL.woodDark); g.fill();
    g.save(); g.clip();
    g.fillStyle = alpha(theme.shadeCol, 0.48);
    g.beginPath(); g.arc(0.14, -dh + dw / 2 + 0.14, dw / 2 + 0.08, Math.PI * 0.95, Math.PI * 1.95); g.lineTo(-dw / 2, 0); g.closePath();
    g.fillRect(-dw / 2, -dh, dw, 0.32);
    g.fillRect(-dw / 2, -dh, 0.22, dh);
    g.restore();
    g.beginPath(); g.moveTo(-dw / 2, 0); g.lineTo(-dw / 2, -dh + dw / 2); g.arc(0, -dh + dw / 2, dw / 2, Math.PI, 0); g.lineTo(dw / 2, 0); g.closePath(); outline(g, PAL.wood, px, 1.4);
    g.strokeStyle = alpha(PAL.woodDark, 0.8); g.lineWidth = px * 1.2;
    for (let x = -dw / 2 + 0.3; x < dw / 2; x += 0.3) { g.beginPath(); g.moveTo(x, -dh + 0.35); g.lineTo(x, 0); g.stroke(); }
    // flanking round towers: cylindrical volume + flared base plinth + corbel roof shadow
    const tw = 1.7, th = top ? 3.4 : 5.6;
    for (const sgn of [-1, 1]) {
      const tx = sgn * (w / 2 - 0.85);
      // flared stone plinth at tower foot
      g.beginPath(); g.moveTo(tx - tw / 2 - 0.14, 0.04); g.lineTo(tx - tw / 2, -0.55); g.lineTo(tx + tw / 2, -0.55); g.lineTo(tx + tw / 2 + 0.14, 0.04); g.quadraticCurveTo(tx, 0.2, tx - tw / 2 - 0.14, 0.04); g.closePath();
      g.fillStyle = cylGrad(g, tx - tw / 2 - 0.14, tx + tw / 2 + 0.14, PAL.stone2, 0.22, 0.28); g.fill(); outline(g, PAL.stone2, px);
      // cylindrical tower shaft
      rr(g, tx - tw / 2, -th, tw, th - 0.35, 0.1);
      g.fillStyle = cylGrad(g, tx - tw / 2, tx + tw / 2, PAL.stone, 0.34, 0.26); g.fill();
      g.save(); rr(g, tx - tw / 2, -th, tw, th - 0.35, 0.1); g.clip();
      brickWall(g, rng, tx - tw / 2, tx + tw / 2, -th, 0, PAL.stone, 0.34);
      g.fillStyle = cylGrad(g, tx - tw / 2, tx + tw / 2, PAL.stone, 0.16, 0.30);
      g.globalAlpha = 0.44; g.fillRect(tx - tw / 2, -th, tw, th); g.globalAlpha = 1;
      eaveShadow(g, tx - tw / 2, -th + 0.02, tw, 0.46, 0.42);
      g.restore();
      rr(g, tx - tw / 2, -th, tw, th - 0.35, 0.1); outline(g, PAL.stone, px, 1.3);
      windowShape(g, tx, -th * 0.6, 0.32, 0.55, PAL.stoneDark, px);
      // conical roof with sunlit left slope & cool shaded right slope
      const rh = top ? 2.0 : 2.2;
      const cone = () => {
        g.beginPath(); g.moveTo(tx - tw / 2 - 0.26, -th + 0.06); g.quadraticCurveTo(tx - 0.2, -th - rh * 0.5, tx, -th - rh); g.quadraticCurveTo(tx + 0.2, -th - rh * 0.5, tx + tw / 2 + 0.26, -th + 0.06); g.quadraticCurveTo(tx, -th + 0.22, tx - tw / 2 - 0.26, -th + 0.06); g.closePath();
      };
      cone();
      g.fillStyle = cylGrad(g, tx - tw / 2 - 0.26, tx + tw / 2 + 0.26, PAL.roofBlue, 0.32, 0.32); g.fill();
      shingles(g, rng, [[tx - tw / 2 - 0.26, -th], [tx + tw / 2 + 0.26, -th], [tx, -th - rh]], PAL.roofBlue, 5);
      cone(); outline(g, PAL.roofBlue, px, 1.3);
      g.strokeStyle = PAL.woodDark; g.lineWidth = px * 1.5; g.beginPath(); g.moveTo(tx, -th - rh); g.lineTo(tx, -th - rh - 0.7); g.stroke();
    }
    // core pedestal on the keep
    rr(g, -0.55, -keepH - 0.55, 1.1, 0.25, 0.08); g.fillStyle = PAL.stone2; g.fill(); outline(g, PAL.stone2, px);
    // hanging banners with subtle drop shadow on the curtain wall
    for (const x of [-1.25, 1.25]) {
      g.fillStyle = alpha(theme.shadeCol, 0.24);
      g.beginPath(); g.moveTo(x - 0.22, -wallH + 0.16); g.lineTo(x + 0.34, -wallH + 0.16); g.lineTo(x + 0.34, -wallH + 1.56); g.lineTo(x + 0.06, -wallH + 1.31); g.lineTo(x - 0.22, -wallH + 1.56); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x - 0.28, -wallH + 0.1); g.lineTo(x + 0.28, -wallH + 0.1); g.lineTo(x + 0.28, -wallH + 1.5); g.lineTo(x, -wallH + 1.25); g.lineTo(x - 0.28, -wallH + 1.5); g.closePath();
      g.fillStyle = vgrad(g, -wallH, -wallH + 1.5, tint(PAL.sky, 0.12), shade(PAL.sky, 0.22)); g.fill(); outline(g, PAL.sky, px);
      g.fillStyle = PAL.core; g.beginPath(); g.moveTo(x, -wallH + 0.4); g.lineTo(x + 0.13, -wallH + 0.62); g.lineTo(x, -wallH + 0.84); g.lineTo(x - 0.13, -wallH + 0.62); g.closePath(); g.fill();
    }
    return {
      coreY: -keepH - 1.4,
      extraLights,
      flagTops: [[-(w / 2 - 0.85), -th - (top ? 2.0 : 2.2) - 0.7], [w / 2 - 0.85, -th - (top ? 2.0 : 2.2) - 0.7]],
      battlement: [-w / 2 + 0.9, w / 2 - 0.9, -wallH - 0.36],
      lights: [[-0.8, -keepH * 0.72 - 0.35], [0.8, -keepH * 0.72 - 0.35], [0, -keepH * 0.5 - 0.35], [-(w / 2 - 0.85), -th * 0.6 - 0.27], [w / 2 - 0.85, -th * 0.6 - 0.27]],
    };
  });
}

export function windmillSprite() {
  if (LANTERN && cam.perspective) return sprite('perspective:mill', 3.6, 6.9, (g, _view, px) => paintPerspectiveMill(g, px), 1.1);
  if (IW) return iwWindmill();
  const top = cam.view === 'top';
  const h = top ? 3.2 : 4.6;
  return sprite('mill', 3.6, h + 1.6, (g, view, px) => {
    const rng = mulberry(77);
    groundShadow(g, 1.9);
    // flared stone plinth base
    g.beginPath(); g.moveTo(-1.35, 0.04); g.lineTo(-1.22, -0.55); g.lineTo(1.22, -0.55); g.lineTo(1.35, 0.04); g.quadraticCurveTo(0, 0.22, -1.35, 0.04); g.closePath();
    g.fillStyle = cylGrad(g, -1.35, 1.35, PAL.stone2, 0.22, 0.26); g.fill(); outline(g, PAL.stone2, px);
    // cylindrical tapered tower body
    g.beginPath(); g.moveTo(-1.25, -0.42); g.lineTo(-0.8, -h); g.lineTo(0.8, -h); g.lineTo(1.25, -0.42); g.quadraticCurveTo(0, -0.26, -1.25, -0.42); g.closePath();
    g.fillStyle = cylGrad(g, -1.25, 1.25, PAL.plaster, 0.32, 0.24); g.fill();
    wcWash(g, rng, -1.25, -h, 2.5, h, PAL.plaster, 0.2, 4);
    dabs(g, rng, -1.3, -h, 2.6, h, 26, PAL.plaster2, 0.18, 0.2);
    g.save();
    g.beginPath(); g.moveTo(-1.25, -0.42); g.lineTo(-0.8, -h); g.lineTo(0.8, -h); g.lineTo(1.25, -0.42); g.closePath(); g.clip();
    eaveShadow(g, -1.1, -h + 0.02, 2.2, 0.45, 0.40);
    g.restore();
    g.beginPath(); g.moveTo(-1.25, -0.42); g.lineTo(-0.8, -h); g.lineTo(0.8, -h); g.lineTo(1.25, -0.42); outline(g, PAL.plaster, px, 1.3);
    rr(g, -0.35, -1.0, 0.7, 1.0, [0.35, 0.35, 0, 0]); g.fillStyle = PAL.wood2; g.fill(); outline(g, PAL.wood, px);
    windowShape(g, 0, -h * 0.55, 0.38, 0.5, PAL.wood2, px);
    // sculptural cap with lit left & cool shaded right
    const cap = () => {
      g.beginPath(); g.moveTo(-1.08, -h + 0.06); g.quadraticCurveTo(0, -h - 1.5, 1.08, -h + 0.06); g.quadraticCurveTo(0, -h + 0.22, -1.08, -h + 0.06); g.closePath();
    };
    cap(); g.fillStyle = cylGrad(g, -1.08, 1.08, PAL.roofSand, 0.28, 0.30); g.fill();
    shingles(g, rng, [[-1.08, -h], [1.08, -h], [0, -h - 1.4]], PAL.roofSand, 4);
    cap(); outline(g, PAL.roofSand, px, 1.3);
    return { hub: [0, -h - 0.35], lights: [[0, -h * 0.55 - 0.25]] };
  });
}

export function granarySprite() {
  if (cam.perspective) return perspectiveBuilding('granary', { wall: 'wood', roof: 'roofMoss' });
  if (IW) return iwGranary();
  const top = cam.view === 'top';
  const wallH = top ? 1.3 : 2.2, roofH = top ? 2.2 : 1.5, w = 3.6;
  const rd = top ? 0.55 : 0.48, ry = rd * (top ? 0.52 : 0.34);
  return sprite('granary', w + rd * 2 + 1.2, wallH + roofH + 0.9, (g, view, px) => {
    const rng = mulberry(31);
    groundShadow(g, 2.35);
    // 3/4 shaded right timber return wall
    poly(g, [[w / 2 - 0.04, 0], [w / 2 + rd, -ry], [w / 2 + rd, -wallH - ry], [w / 2 - 0.04, -wallH]]);
    g.fillStyle = coolShade(PAL.wood, 0.26, 0.28); g.fill(); outline(g, coolShade(PAL.wood, 0.3, 0.25), px);
    // front timber wall
    rr(g, -w / 2, -wallH, w, wallH, 0.05);
    g.fillStyle = hgrad(g, -w / 2, w / 2, tint(PAL.wood, 0.28), shade(PAL.wood, 0.12)); g.fill();
    g.strokeStyle = alpha(PAL.woodDark, 0.5); g.lineWidth = px;
    for (let x = -w / 2 + 0.3; x < w / 2; x += 0.3) { g.beginPath(); g.moveTo(x, -wallH); g.lineTo(x, 0); g.stroke(); }
    eaveShadow(g, -w / 2, -wallH + 0.02, w, top ? 0.24 : 0.34, 0.36);
    rr(g, -w / 2, -wallH, w, wallH, 0.05); outline(g, PAL.wood, px, 1.3);
    // big barn door with recessed frame + X brace
    const dw = 1.4, dh = wallH * 0.75;
    g.fillStyle = alpha(theme.shadeCol, 0.28); g.fillRect(-dw / 2 - 0.05, -dh - 0.04, dw + 0.1, dh + 0.06);
    rr(g, -dw / 2, -dh, dw, dh, 0.04); g.fillStyle = hgrad(g, -dw / 2, dw / 2, tint(PAL.coral, 0.12), shade(PAL.coral, 0.12)); g.fill(); outline(g, PAL.coral, px);
    g.strokeStyle = PAL.cream; g.lineWidth = px * 1.6; g.beginPath(); g.moveTo(-dw / 2, -dh); g.lineTo(dw / 2, 0); g.moveTo(dw / 2, -dh); g.lineTo(-dw / 2, 0); g.stroke();
    rr(g, -dw / 2, -dh, dw, dh, 0.04); g.stroke();
    // 3D pitched roof: shaded right return slope + sunlit front gable/slope
    const sideRoof = top
      ? [[w / 2 + 0.26, -wallH + 0.1], [w / 2 + rd + 0.2, -wallH - ry + 0.08], [w / 2 + rd + 0.05, -wallH - roofH - ry * 0.72], [w / 2 + 0.1, -wallH - roofH]]
      : [[w / 2 + 0.3, -wallH + 0.1], [w / 2 + rd + 0.24, -wallH - ry + 0.06], [rd * 0.9, -wallH - roofH - ry * 0.72], [0, -wallH - roofH]];
    poly(g, sideRoof);
    g.fillStyle = vgrad(g, -wallH - roofH - ry, -wallH, coolShade(PAL.roofMoss, 0.22, 0.25), coolShade(PAL.roofMoss, 0.38, 0.30)); g.fill();
    outline(g, coolShade(PAL.roofMoss, 0.32, 0.25), px, 1.2);
    const rPts = top
      ? [[-w / 2 - 0.3, -wallH + 0.1], [w / 2 + 0.26, -wallH + 0.1], [w / 2 + 0.1, -wallH - roofH], [-w / 2 - 0.1, -wallH - roofH]]
      : [[-w / 2 - 0.35, -wallH + 0.1], [w / 2 + 0.3, -wallH + 0.1], [0, -wallH - roofH]];
    poly(g, rPts);
    g.fillStyle = hgrad(g, -w / 2 - 0.35, w / 2 + 0.3, tint(PAL.roofMoss, 0.24), shade(PAL.roofMoss, 0.16)); g.fill();
    shingles(g, rng, rPts, PAL.roofMoss, top ? 6 : 4);
    poly(g, rPts); outline(g, PAL.roofMoss, px, 1.3);
    if (top) {
      const rMid = -wallH - roofH * 0.56;
      poly(g, [[-w / 2 - 0.1, -wallH - roofH], [w / 2 + 0.1, -wallH - roofH], [w / 2 + 0.2, rMid], [-w / 2 - 0.22, rMid]]);
      g.fillStyle = alpha(coolShade(PAL.roofMoss, 0.32, 0.28), 0.42); g.fill();
      ridgeCap(g, -w / 2 - 0.22, rMid, w / 2 + 0.2, rMid, PAL.roofMoss, px);
    } else {
      g.strokeStyle = PAL.woodDark; g.lineWidth = Math.max(px * 2.1, 0.09); g.lineCap = 'round';
      g.beginPath(); g.moveTo(-w / 2 - 0.35, -wallH + 0.1); g.lineTo(0, -wallH - roofH); g.lineTo(w / 2 + 0.3, -wallH + 0.1); g.stroke();
      rafterTails(g, -w / 2 - 0.1, w / 2 + 0.05, -wallH + 0.11, 0.58);
    }
    // hay loft
    rr(g, -0.35, -wallH - (top ? roofH * 0.3 : roofH * 0.45), 0.7, 0.5, 0.06); g.fillStyle = PAL.woodDark; g.fill();
    g.fillStyle = PAL.mustard; g.fillRect(-0.3, -wallH - (top ? roofH * 0.3 : roofH * 0.45) + 0.3, 0.6, 0.18);
    return {};
  });
}

export function forgeSprite() {
  if (cam.perspective) return perspectiveBuilding('forge', { wall: 'stone2', roof: 'roofPlum' });
  if (IW) return iwForge();
  const top = cam.view === 'top';
  const wallH = top ? 1.1 : 1.7, roofH = top ? 1.9 : 1.1, w = 3.0;
  const rd = top ? 0.5 : 0.44, ry = rd * (top ? 0.5 : 0.34);
  return sprite('forge', w + rd * 2 + 1.2, wallH + roofH + 1.6, (g, view, px) => {
    const rng = mulberry(55);
    groundShadow(g, 2.0);
    // 3/4 shaded right stone return wall
    poly(g, [[w / 2 - 0.04, 0], [w / 2 + rd, -ry], [w / 2 + rd, -wallH - ry], [w / 2 - 0.04, -wallH]]);
    g.fillStyle = coolShade(PAL.stone2, 0.28, 0.28); g.fill(); outline(g, PAL.stoneDark, px);
    // front masonry wall
    rr(g, -w / 2, -wallH, w, wallH, 0.05); g.fillStyle = hgrad(g, -w / 2, w / 2, tint(PAL.stone2, 0.22), shade(PAL.stone2, 0.12)); g.fill();
    g.save(); rr(g, -w / 2, -wallH, w, wallH, 0.05); g.clip(); brickWall(g, rng, -w / 2, w / 2, -wallH, 0, PAL.stone2, 0.3);
    eaveShadow(g, -w / 2, -wallH + 0.02, w, top ? 0.22 : 0.32, 0.38); g.restore();
    rr(g, -w / 2, -wallH, w, wallH, 0.05); outline(g, PAL.stone2, px, 1.3);
    // recessed stone-rimmed open hearth
    rr(g, -1.06, -wallH * 0.88, 1.52, wallH * 0.88, [0.58, 0.58, 0, 0]); g.fillStyle = PAL.stoneDark; g.fill();
    rr(g, -0.95, -wallH * 0.82, 1.3, wallH * 0.82, [0.5, 0.5, 0, 0]); g.fillStyle = PAL.ink; g.fill();
    // 3D lean-to slate roof: shaded right return + sunlit main slope
    poly(g, [[w / 2 + 0.3, -wallH + 0.05], [w / 2 + rd + 0.22, -wallH - ry + 0.04], [w / 2 + rd - 0.08, -wallH - roofH - ry * 0.7], [w / 2 - 0.1, -wallH - roofH]]);
    g.fillStyle = coolShade(PAL.roofPlum, 0.32, 0.28); g.fill(); outline(g, coolShade(PAL.roofPlum, 0.35, 0.25), px, 1.2);
    const rPts = [[-w / 2 - 0.35, -wallH + 0.05], [w / 2 + 0.3, -wallH + 0.05], [w / 2 - 0.1, -wallH - roofH], [-w / 2 + 0.1, -wallH - roofH]];
    poly(g, rPts);
    g.fillStyle = vgrad(g, -wallH - roofH, -wallH, tint(PAL.roofPlum, 0.22), shade(PAL.roofPlum, 0.18)); g.fill();
    shingles(g, rng, rPts, PAL.roofPlum, 3);
    poly(g, rPts); outline(g, PAL.roofPlum, px, 1.3);
    ridgeCap(g, -w / 2 + 0.12, -wallH - roofH + 0.03, w / 2 - 0.12, -wallH - roofH + 0.03, PAL.roofPlum, px);
    rafterTails(g, -w / 2 - 0.1, w / 2 + 0.1, -wallH + 0.06, 0.52);
    // 3D chimney stack with shaded right cheek & corbeled cap
    poly(g, [[1.15, -wallH - roofH + 0.4], [1.34, -wallH - roofH + 0.3], [1.34, -wallH - roofH - 1.18], [1.15, -wallH - roofH - 1.1]]);
    g.fillStyle = coolShade(PAL.stoneDark, 0.26, 0.28); g.fill();
    rr(g, 0.6, -wallH - roofH - 1.1, 0.55, 1.5, 0.05); g.fillStyle = hgrad(g, 0.6, 1.15, tint(PAL.stoneDark, 0.14), PAL.stoneDark); g.fill(); outline(g, PAL.stoneDark, px);
    rr(g, 0.52, -wallH - roofH - 1.2, 0.84, 0.14, 0.03); g.fillStyle = PAL.stoneDark; g.fill();
    // anvil
    g.fillStyle = PAL.stoneDark;
    g.beginPath(); g.moveTo(0.75, -0.55); g.lineTo(1.35, -0.55); g.lineTo(1.25, -0.42); g.lineTo(1.12, -0.42); g.lineTo(1.12, -0.15); g.lineTo(1.25, 0); g.lineTo(0.85, 0); g.lineTo(0.98, -0.15); g.lineTo(0.98, -0.42); g.lineTo(0.8, -0.42); g.closePath(); g.fill();
    return { fire: [-0.3, -0.35], chimney: [0.87, -wallH - roofH - 1.15], anvil: [1.05, -0.6] };
  });
}

export function mineSprite() {
  // Lantern Ink: the hill, face and portal drawn as one volume in the town's three-quarter projection
  if (LANTERN && cam.perspective) return sprite('perspective:mine', 9.2, 5.6, (g, _view, px) => paintPerspectiveMine(g, px), 1.2);
  if (IW) return iwMine();
  const top = cam.view === 'top';
  const h = top ? 2.4 : 3.0, w = 6.2;
  return sprite('mine', w + 1, h + 0.8, (g, view, px) => {
    const rng = mulberry(901);
    groundShadow(g, 3.5);
    const mound = () => {
      g.beginPath(); g.moveTo(-w / 2, 0);
      g.bezierCurveTo(-w / 2 + 0.5, -h * 0.9, -0.8, -h * 1.15, 0.4, -h);
      g.bezierCurveTo(1.6, -h * 0.9, w / 2 - 0.3, -h * 0.55, w / 2, 0); g.closePath();
    };
    mound();
    const mg = g.createLinearGradient(-w * 0.4, -h, w * 0.45, 0);
    mg.addColorStop(0, tint(mixHex(PAL.stone2, PAL.moss, 0.22), 0.18));
    mg.addColorStop(0.55, mixHex(PAL.stone2, PAL.moss, 0.22));
    mg.addColorStop(1, coolShade(PAL.stone2, 0.34, 0.28));
    g.fillStyle = mg; g.fill();
    dabs(g, rng, -w / 2, -h, w, h, 30, PAL.stoneDark, 0.22, 0.3);
    mound();
    g.save(); g.clip();
    // sunlit mossy brow cap casting shadow downward
    g.fillStyle = alpha(PAL.moss, 0.75);
    g.beginPath(); g.ellipse(-0.2, -h * 0.92, w * 0.46, h * 0.3, -0.05, 0, TAU); g.fill();
    g.fillStyle = alpha(tint(PAL.moss, 0.26), 0.45);
    g.beginPath(); g.ellipse(-0.9, -h * 0.96, w * 0.28, h * 0.16, -0.1, 0, TAU); g.fill();
    for (let i = 0; i < 9; i++) { g.fillStyle = alpha(i % 2 ? PAL.stone : coolShade(PAL.stone2, 0.2, 0.2), 0.65); g.beginPath(); g.ellipse(-2.4 + rng() * 4.8, -rng() * h * 0.6, 0.35, 0.22, 0, 0, TAU); g.fill(); }
    g.restore();
    // recessed mine entrance with deep shadowed timber portal
    g.beginPath(); g.moveTo(-0.88, 0); g.lineTo(-0.88, -1.28); g.quadraticCurveTo(0, -1.78, 0.88, -1.28); g.lineTo(0.88, 0); g.closePath();
    g.fillStyle = alpha(theme.shadeCol, 0.38); g.fill();
    g.beginPath(); g.moveTo(-0.75, 0); g.lineTo(-0.75, -1.15); g.quadraticCurveTo(0, -1.65, 0.75, -1.15); g.lineTo(0.75, 0); g.closePath();
    g.fillStyle = PAL.ink; g.fill();
    // inner tunnel timber ribs receding inside
    g.strokeStyle = alpha(PAL.woodDark, 0.72); g.lineWidth = 0.08;
    g.beginPath(); g.moveTo(-0.55, 0); g.lineTo(-0.55, -0.95); g.lineTo(0.55, -0.95); g.lineTo(0.55, 0); g.stroke();
    g.strokeStyle = PAL.wood; g.lineWidth = 0.17;
    g.beginPath(); g.moveTo(-0.8, 0); g.lineTo(-0.8, -1.3); g.lineTo(0.8, -1.3); g.lineTo(0.8, 0); g.stroke();
    return { lantern: [0.95, -1.25], door: [0, -0.1] };
  });
}

export function gateSprite(lvl, shore = false, hp = 1) {
  if (cam.perspective) {
    const damage = Math.round((1 - clamp(hp)) * 4) / 4, open = hp <= 0;
    return sprite(`perspective:gate:${lvl}:${damage}:${open}`, 6.4, 5.8,
      (g, _view, px) => paintPerspectiveGate(g, px, lvl, damage, open), 1.35);
  }
  if (IW && cam.view !== 'top') return iwGate(lvl);
  const top = cam.view === 'top';
  const stone = lvl >= 2;
  const col = stone ? PAL.stone : PAL.wood;
  if (!top) {
    const w = 3.2, th = 3.4 + lvl * 0.3, rd = 0.42, ry = 0.16;
    return sprite(`gate:${lvl}`, w + rd * 2 + 1.2, th + 1.3, (g, view, px) => {
      const rng = mulberry(12 + lvl);
      groundShadow(g, 2.35);
      // heavy recessed lintel beam + shadow casting down into gateway
      poly(g, [[w / 2 - 0.6, -th * 0.78], [w / 2 - 0.6 + rd * 0.7, -th * 0.78 - ry * 0.7], [w / 2 - 0.6 + rd * 0.7, -th * 0.78 + 0.45 - ry * 0.7], [w / 2 - 0.6, -th * 0.78 + 0.45]]);
      g.fillStyle = coolShade(stone ? PAL.stone2 : PAL.wood2, 0.28, 0.26); g.fill();
      for (const sgn of [-1, 1]) {
        const x = sgn * (w / 2 - 0.5);
        // 3/4 shaded right return cheek on each gate pier
        poly(g, [[x + 0.54, 0], [x + 0.54 + rd, -ry], [x + 0.54 + rd, -th - ry], [x + 0.54, -th]]);
        g.fillStyle = coolShade(col, 0.26, 0.26); g.fill(); outline(g, coolShade(col, 0.3, 0.24), px);
        // battered stone plinth base
        if (stone) {
          g.beginPath(); g.moveTo(x - 0.64, 0.04); g.lineTo(x - 0.55, -0.45); g.lineTo(x + 0.55, -0.45); g.lineTo(x + 0.64, 0.04); g.closePath();
          g.fillStyle = hgrad(g, x - 0.64, x + 0.64, tint(PAL.stone2, 0.16), coolShade(PAL.stone2, 0.22, 0.22)); g.fill(); outline(g, PAL.stone2, px);
        }
        rr(g, x - 0.55, -th, 1.1, th - (stone ? 0.32 : 0), 0.06);
        g.fillStyle = hgrad(g, x - 0.55, x + 0.55, tint(col, 0.28), shade(col, 0.14)); g.fill();
        g.save(); rr(g, x - 0.55, -th, 1.1, th, 0.06); g.clip();
        if (stone) brickWall(g, rng, x - 0.55, x + 0.55, -th, 0, PAL.stone, 0.32);
        else { g.strokeStyle = alpha(PAL.woodDark, 0.6); g.lineWidth = px; for (let i = -0.4; i < 0.5; i += 0.27) { g.beginPath(); g.moveTo(x + i, -th); g.lineTo(x + i, 0); g.stroke(); } }
        eaveShadow(g, x - 0.55, -th + 0.02, 1.1, 0.32, 0.34);
        g.restore();
        rr(g, x - 0.55, -th, 1.1, th - (stone ? 0.32 : 0), 0.06); outline(g, col, px, 1.3);
        if (stone) for (let i = 0; i < 2; i++) {
          const mx = x - 0.55 + i * 0.6;
          poly(g, [[mx + 0.45, -th - 0.32], [mx + 0.57, -th - 0.38], [mx + 0.57, -th - 0.04], [mx + 0.45, -th + 0.02]]);
          g.fillStyle = coolShade(PAL.stone, 0.28, 0.26); g.fill();
          rr(g, mx, -th - 0.32, 0.45, 0.34, 0.04); g.fillStyle = tint(PAL.stone, 0.18); g.fill(); outline(g, PAL.stone, px);
        }
        else { for (let i = -0.4; i < 0.5; i += 0.27) { g.beginPath(); g.moveTo(x + i - 0.12, -th); g.lineTo(x + i, -th - 0.35); g.lineTo(x + i + 0.12, -th); g.fillStyle = PAL.wood; g.fill(); } }
      }
      // lintel + deep under-lintel arch shadow
      rr(g, -w / 2 + 0.55, -th * 0.78, w - 1.1, 0.48, 0.05); g.fillStyle = vgrad(g, -th * 0.78, -th * 0.78 + 0.48, tint(stone ? PAL.stone2 : PAL.wood2, 0.18), coolShade(stone ? PAL.stone2 : PAL.wood2, 0.24, 0.22)); g.fill(); outline(g, col, px);
      eaveShadow(g, -w / 2 + 0.6, -th * 0.78 + 0.48, w - 1.2, 0.34, 0.42);
      if (lvl >= 3) {
        g.fillStyle = PAL.sky; g.beginPath(); g.moveTo(-0.3, -th * 0.78 + 0.48); g.lineTo(0.3, -th * 0.78 + 0.48); g.lineTo(0.3, -th * 0.78 + 1.22); g.lineTo(0, -th * 0.78 + 1.02); g.lineTo(-0.3, -th * 0.78 + 1.22); g.closePath(); g.fill();
      }
      return { doorTop: -th * 0.78 + 0.48, doorW: w - 2.1, torches: [[-(w / 2 - 0.5), -th * 0.62], [w / 2 - 0.5, -th * 0.62]] };
    });
  }
  // top view: monumental battlemented curtain wall with real thickness, buttresses, walkway parapet & ground shadow
  const wL = -6.2, wR = shore ? 6.0 : 6.4, wh = 1.65 + lvl * 0.16;
  const span = Math.max(Math.abs(wL), Math.abs(wR) + 0.8) * 2 + 0.8;
  return sprite(`gateTop:${lvl}:${shore ? 's' : 'v'}`, span, wh + 2.2, (g, view, px) => {
    const rng = mulberry(33 + lvl);
    // deep grounded cast shadow skirt along the south (village-facing) base of the wall
    for (const [a, b] of [[wL, -1.55], [1.55, wR]]) {
      const sg = g.createLinearGradient(0, -0.05, 0, 0.72);
      sg.addColorStop(0, alpha(theme.shadeCol, 0.40));
      sg.addColorStop(0.5, alpha(theme.shadeCol, 0.18));
      sg.addColorStop(1, alpha(theme.shadeCol, 0));
      g.fillStyle = sg;
      g.fillRect(a, -0.05, b - a, 0.78);
      // battered stone wall body (slightly recessed in shade compared to sunlit parapet walkway)
      rr(g, a, -wh, b - a, wh, 0.05);
      g.fillStyle = vgrad(g, -wh, 0, tint(col, 0.14), coolShade(col, 0.24, 0.24)); g.fill();
      g.save(); rr(g, a, -wh, b - a, wh, 0.05); g.clip();
      if (stone) brickWall(g, rng, a, b, -wh, 0, PAL.stone, 0.3);
      else { g.strokeStyle = alpha(PAL.woodDark, 0.55); g.lineWidth = px; for (let x = a; x < b; x += 0.3) { g.beginPath(); g.moveTo(x, -wh); g.lineTo(x, 0); g.stroke(); } }
      // parapet overhang shadow down the upper wall face
      eaveShadow(g, a, -wh + 0.02, b - a, 0.38, 0.38);
      // battered darker base course
      g.fillStyle = alpha(coolShade(col, 0.28, 0.26), 0.34);
      g.fillRect(a, -0.34, b - a, 0.34);
      g.restore();
      rr(g, a, -wh, b - a, wh, 0.05); outline(g, col, px, 1.25);
      // projecting stone buttress piers along the wall face (gives unmistakable weight & rhythm!)
      if (stone) {
        const dir = a < 0 ? -1 : 1;
        for (let bx = (dir < 0 ? -3.8 : 3.8); dir < 0 ? bx > a + 0.8 : bx < b - 0.8; bx += dir * 2.5) {
          // buttress cast shadow to right
          g.fillStyle = alpha(theme.shadeCol, 0.26);
          g.fillRect(bx + 0.24, -wh + 0.12, 0.28, wh - 0.05);
          // buttress pier with lit left cheek & shaded right cheek
          rr(g, bx - 0.26, -wh + 0.05, 0.52, wh + 0.06, 0.04);
          g.fillStyle = hgrad(g, bx - 0.26, bx + 0.26, tint(PAL.stone, 0.22), coolShade(PAL.stone2, 0.22, 0.22)); g.fill();
          outline(g, PAL.stone2, px, 0.95);
          // sloped cap on buttress
          rr(g, bx - 0.28, -wh - 0.05, 0.56, 0.16, 0.03);
          g.fillStyle = tint(PAL.stone, 0.34); g.fill();
        }
      }
      // thick flagstone parapet walkway on top
      rr(g, a, -wh - 0.62, b - a, 0.62, 0.05);
      g.fillStyle = vgrad(g, -wh - 0.62, -wh, tint(col, 0.42), tint(col, 0.22)); g.fill();
      outline(g, col, px);
      // recessed inner walkway lane + outer crenellated parapet merlons
      g.fillStyle = alpha(coolShade(col, 0.18, 0.2), 0.28);
      g.fillRect(a + 0.08, -wh - 0.34, b - a - 0.16, 0.24);
      if (stone) {
        for (let mx = a + 0.22; mx < b - 0.45; mx += 0.72) {
          rr(g, mx, -wh - 0.68, 0.42, 0.22, 0.03);
          g.fillStyle = tint(col, 0.48); g.fill(); outline(g, col, px * 0.8);
        }
      }
    }
    if (shore) {
      // coastal end bastion at the shore so the wall terminates cleanly before the margin
      rr(g, wR - 0.48, -wh - 0.85, 0.96, wh + 0.85, 0.08);
      g.fillStyle = cylGrad(g, wR - 0.48, wR + 0.48, col, 0.28, 0.26); g.fill(); outline(g, col, px, 1.2);
      rr(g, wR - 0.54, -wh - 1.18, 1.08, 0.4, 0.07); g.fillStyle = tint(col, 0.44); g.fill(); outline(g, col, px);
    }
    // twin flanking gatehouse towers with heavy cast shadows + 3D parapet rooftops
    for (const sgn of [-1, 1]) {
      const x = sgn * 1.55;
      g.fillStyle = alpha(theme.shadeCol, 0.30);
      g.beginPath(); g.ellipse(x + 0.36, 0.18, 0.82, 0.34, 0, 0, TAU); g.fill();
      rr(g, x - 0.62, -wh - 1.25, 1.24, wh + 1.25, 0.08);
      g.fillStyle = cylGrad(g, x - 0.62, x + 0.62, col, 0.32, 0.26); g.fill(); outline(g, col, px, 1.3);
      eaveShadow(g, x - 0.62, -wh - 1.18, 1.24, 0.32, 0.36);
      rr(g, x - 0.68, -wh - 1.62, 1.36, 0.56, 0.08);
      g.fillStyle = vgrad(g, -wh - 1.62, -wh - 1.06, tint(col, 0.46), tint(col, 0.24)); g.fill(); outline(g, col, px);
      // recessed roof deck inside tower parapet
      rr(g, x - 0.46, -wh - 1.48, 0.92, 0.30, 0.05);
      g.fillStyle = coolShade(col, 0.14, 0.22); g.fill();
    }
    return { doorTop: -wh + 0.1, doorW: 1.9, torches: [[-1.55, -wh - 1.05], [1.55, -wh - 1.05]] };
  });
}

export function towerSprite(type, lvl) {
  if (LANTERN && cam.perspective) {
    const L = Math.min(lvl, 5);
    return type === 'archer'
      ? sprite(`perspective:archer:${L}`, 4.6, 8.6 + L * 0.9, (g, _view, px) => paintPerspectiveArcher(g, px, L), 1.4)
      : sprite(`perspective:mage:${L}`, 5.4, 10.6 + L * 0.6, (g, _view, px) => paintPerspectiveMage(g, px, L), 1.6);
  }
  if (IW) return iwTower(type, lvl);
  const top = cam.view === 'top';
  const f = top ? 0.62 : 1;
  if (type === 'archer') {
    const h = (3.0 + Math.min(lvl, 5) * 0.75) * f, w = 1.7 + Math.min(lvl, 5) * 0.12;
    const stoneBase = lvl >= 2, roofCol = lvl >= 4 ? PAL.teal : lvl >= 3 ? PAL.roofBlue : PAL.roofRed;
    return sprite(`archer:${lvl}`, w + 1.4, h + 3.1, (g, view, px) => {
      const rng = mulberry(lvl * 17);
      groundShadow(g, w * 1.06);
      if (stoneBase) {
        // flared battered stone plinth base
        g.beginPath(); g.moveTo(-w / 2 - 0.14, 0.04); g.lineTo(-w / 2, -0.52 * f); g.lineTo(w / 2, -0.52 * f); g.lineTo(w / 2 + 0.14, 0.04); g.quadraticCurveTo(0, 0.2, -w / 2 - 0.14, 0.04); g.closePath();
        g.fillStyle = cylGrad(g, -w / 2 - 0.14, w / 2 + 0.14, PAL.stone2, 0.24, 0.28); g.fill(); outline(g, PAL.stone2, px);
        // cylindrical tapered stone shaft
        g.beginPath(); g.moveTo(-w / 2, -0.35 * f); g.lineTo(-w / 2 + 0.2, -h); g.lineTo(w / 2 - 0.2, -h); g.lineTo(w / 2, -0.35 * f); g.quadraticCurveTo(0, -0.18 * f, -w / 2, -0.35 * f); g.closePath();
        g.fillStyle = cylGrad(g, -w / 2, w / 2, PAL.stone, 0.34, 0.28); g.fill();
        g.save(); g.clip();
        brickWall(g, rng, -w / 2, w / 2, -h, 0, PAL.stone, 0.32);
        g.fillStyle = cylGrad(g, -w / 2, w / 2, PAL.stone, 0.16, 0.30); g.globalAlpha = 0.44; g.fillRect(-w / 2, -h, w, h); g.globalAlpha = 1;
        // deep overhang shadow cast by the wooden archer gallery onto the stone shaft
        eaveShadow(g, -w / 2, -h + 0.02, w, 0.56 * f + 0.12, 0.44);
        g.restore();
        g.beginPath(); g.moveTo(-w / 2, -0.35 * f); g.lineTo(-w / 2 + 0.2, -h); g.lineTo(w / 2 - 0.2, -h); g.lineTo(w / 2, -0.35 * f); outline(g, PAL.stone, px, 1.3);
        windowShape(g, 0, -h * 0.45, 0.22, 0.5, PAL.stoneDark, px);
        // corbel brackets supporting the gallery
        g.fillStyle = PAL.woodDark;
        for (const bx of [-w / 2 + 0.12, 0, w / 2 - 0.12]) { g.fillRect(bx - 0.06, -h - 0.04, 0.12, 0.22); }
      } else {
        g.strokeStyle = PAL.wood2; g.lineWidth = 0.16;
        g.beginPath(); g.moveTo(-w / 2 + 0.15, 0); g.lineTo(-w / 2 + 0.3, -h); g.moveTo(w / 2 - 0.15, 0); g.lineTo(w / 2 - 0.3, -h);
        g.moveTo(-w / 2 + 0.2, -h * 0.25); g.lineTo(w / 2 - 0.25, -h * 0.7); g.moveTo(w / 2 - 0.2, -h * 0.25); g.lineTo(-w / 2 + 0.25, -h * 0.7); g.stroke();
      }
      // overhanging wooden gallery platform + parapet with cylindrical lighting
      rr(g, -w / 2 - 0.16, -h - 0.26, w + 0.32, 0.3, 0.05); g.fillStyle = cylGrad(g, -w / 2 - 0.16, w / 2 + 0.16, PAL.wood, 0.22, 0.28); g.fill(); outline(g, PAL.wood, px);
      rr(g, -w / 2 - 0.06, -h - 0.86, w + 0.12, 0.62, 0.05); g.fillStyle = cylGrad(g, -w / 2, w / 2, PAL.wood, 0.28, 0.24); g.fill(); outline(g, PAL.wood, px);
      // roof posts + volumetric pyramidal/conical roof
      g.strokeStyle = PAL.woodDark; g.lineWidth = 0.08;
      g.beginPath(); g.moveTo(-w / 2 + 0.05, -h - 0.85); g.lineTo(-w / 2 + 0.05, -h - 1.6); g.moveTo(w / 2 - 0.05, -h - 0.85); g.lineTo(w / 2 - 0.05, -h - 1.6); g.stroke();
      const rh = top ? 1.6 : 1.1;
      // dark shadowed roof soffit underside
      g.fillStyle = alpha(theme.shadeCol, 0.42);
      g.beginPath(); g.ellipse(0, -h - 1.54, w / 2 + 0.34, 0.14, 0, 0, TAU); g.fill();
      const rPts = [[-w / 2 - 0.35, -h - 1.55], [w / 2 + 0.35, -h - 1.55], [0, -h - 1.55 - rh]];
      poly(g, rPts);
      g.fillStyle = cylGrad(g, -w / 2 - 0.35, w / 2 + 0.35, roofCol, 0.30, 0.32); g.fill();
      shingles(g, rng, rPts, roofCol, 3);
      // subtle ridge highlight down left-center spine
      g.strokeStyle = alpha(tint(roofCol, 0.38), 0.55); g.lineWidth = px * 1.2;
      g.beginPath(); g.moveTo(0, -h - 1.55 - rh); g.lineTo(-w * 0.18, -h - 1.55); g.stroke();
      poly(g, rPts); outline(g, roofCol, px, 1.3);
      if (lvl >= 4) { g.fillStyle = PAL.gold; g.beginPath(); g.arc(0, -h - 1.55 - rh - 0.12, 0.12, 0, TAU); g.fill(); }
      return { muzzle: [0, -h - 1.1], flag: [0, -h - 1.55 - rh], lights: stoneBase ? [[0, -h * 0.45 - 0.25]] : [] };
    });
  }
  // mage tower
  const h = (3.6 + Math.min(lvl, 5) * 0.85) * f, w = 1.35 + Math.min(lvl, 5) * 0.1;
  return sprite(`mage:${lvl}`, w + 1.5, h + 3.6, (g, view, px) => {
    const rng = mulberry(lvl * 29 + 3);
    groundShadow(g, w * 1.08);
    const sc = mixHex(PAL.stone, PAL.lavender, 0.25);
    // flared stone base plinth
    g.beginPath(); g.moveTo(-w / 2 - 0.24, 0.04); g.lineTo(-w / 2 - 0.12, -0.45 * f); g.lineTo(w / 2 + 0.12, -0.45 * f); g.lineTo(w / 2 + 0.24, 0.04); g.quadraticCurveTo(0, 0.2, -w / 2 - 0.24, 0.04); g.closePath();
    g.fillStyle = cylGrad(g, -w / 2 - 0.24, w / 2 + 0.24, sc, 0.22, 0.28); g.fill(); outline(g, sc, px);
    // curved cylindrical mage shaft
    const shaft = () => {
      g.beginPath(); g.moveTo(-w / 2 - 0.15, -0.3 * f); g.quadraticCurveTo(-w / 2 + 0.1, -h * 0.5, -w / 2 + 0.15, -h); g.lineTo(w / 2 - 0.15, -h); g.quadraticCurveTo(w / 2 - 0.1, -h * 0.5, w / 2 + 0.15, -0.3 * f); g.quadraticCurveTo(0, -0.15 * f, -w / 2 - 0.15, -0.3 * f); g.closePath();
    };
    shaft(); g.fillStyle = cylGrad(g, -w / 2 - 0.15, w / 2 + 0.15, sc, 0.34, 0.28); g.fill();
    g.save(); shaft(); g.clip();
    brickWall(g, rng, -w, w, -h, 0, sc, 0.3);
    g.fillStyle = cylGrad(g, -w / 2 - 0.15, w / 2 + 0.15, sc, 0.16, 0.30); g.globalAlpha = 0.44; g.fillRect(-w, -h, w * 2, h); g.globalAlpha = 1;
    // deep overhang shadow under stone balcony ring
    eaveShadow(g, -w, -h + 0.02, w * 2, 0.52 * f + 0.12, 0.45);
    g.restore();
    shaft(); outline(g, sc, px, 1.3);
    windowShape(g, 0, -h * 0.35, 0.3, 0.55, PAL.stoneDark, px);
    windowShape(g, 0, -h * 0.7, 0.3, 0.5, PAL.stoneDark, px);
    // stone balcony ring with cylindrical volume
    rr(g, -w / 2 - 0.3, -h - 0.16, w + 0.6, 0.28, 0.1); g.fillStyle = cylGrad(g, -w / 2 - 0.3, w / 2 + 0.3, PAL.stone2, 0.28, 0.28); g.fill(); outline(g, PAL.stone2, px);
    // witch-hat roof with curved brim soffit + sunlit left / shaded right
    const rh = top ? 2.6 : 2.4;
    const hat = () => {
      g.beginPath(); g.moveTo(-w / 2 - 0.45, -h - 0.15); g.quadraticCurveTo(-0.1, -h - rh * 0.45, 0.25, -h - rh); g.quadraticCurveTo(0.2, -h - rh * 0.45, w / 2 + 0.45, -h - 0.15); g.quadraticCurveTo(0, -h + 0.06, -w / 2 - 0.45, -h - 0.15); g.closePath();
    };
    hat(); g.fillStyle = cylGrad(g, -w / 2 - 0.45, w / 2 + 0.45, PAL.roofPlum, 0.32, 0.34); g.fill();
    shingles(g, rng, [[-w / 2 - 0.45, -h - 0.15], [w / 2 + 0.45, -h - 0.15], [0.25, -h - rh]], PAL.roofPlum, 5);
    hat(); outline(g, PAL.roofPlum, px, 1.3);
    return { orb: [0.25, -h - rh - 0.45], lights: [[0, -h * 0.35 - 0.27], [0, -h * 0.7 - 0.25]] };
  });
}

export function plotSprite() {
  return sprite('plot', 2.4, 0.6, (g, view, px) => {
    const d = cam.view === 'top' ? 0.6 : 0.3;
    g.save(); g.scale(1, d);
    g.beginPath(); g.arc(0, 0, 1.1, 0, TAU); g.fillStyle = alpha(PAL.dirt, 0.55); g.fill();
    g.setLineDash([0.25, 0.18]); g.lineWidth = 0.07; g.strokeStyle = alpha(PAL.cream, 0.8); g.stroke();
    g.restore();
    for (const [x, y] of [[-0.8, -0.05], [0.75, 0.02], [0.1, 0.12]]) {
      g.fillStyle = PAL.stone2; g.beginPath(); g.ellipse(x, y, 0.18, 0.1, 0, 0, TAU); g.fill();
    }
    return {};
  });
}

// ------------------------------------------------------------------ nature
export const TREE_TYPES = ['oak', 'pine', 'blossom', 'birch', 'autumn', 'cypress', 'willow', 'ginkgo', 'silverBirch'];
export function trunkSprite(type, size, seed) {
  if (IW) return iwTrunk(type, size, seed);
  const top = cam.view === 'top';
  const h = (type === 'pine' || type === 'cypress' ? 1.0 : type === 'willow' || type === 'moonwillow' || type === 'wisteria' ? 1.9 : 1.6) * size * (top ? 0.55 : 1);
  return sprite(`trunk:${type}:${size.toFixed(1)}:${seed % 4}`, 1.4 * size, h + 0.2, (g, view, px) => {
    groundShadow(g, 1.5 * size, 0.33);
    const col = type === 'birch' || type === 'silverBirch' ? PAL.parchment : PAL.wood2;
    g.beginPath(); g.moveTo(-0.22 * size, 0); g.quadraticCurveTo(-0.12 * size, -h * 0.5, -0.1 * size, -h); g.lineTo(0.1 * size, -h); g.quadraticCurveTo(0.12 * size, -h * 0.5, 0.24 * size, 0); g.closePath();
    g.fillStyle = hgrad(g, -0.2 * size, 0.2 * size, tint(col, 0.15), shade(col, 0.25)); g.fill(); outline(g, col, px);
    if (type === 'birch' || type === 'silverBirch') { g.fillStyle = PAL.ink; for (let i = 1; i < 4; i++) g.fillRect(-0.08 * size, -h * i / 4, 0.1 * size, 0.04); }
    return { h };
  });
}
export function canopySprite(type, size, seed) {
  if (IW) return iwCanopy(type, size, seed);
  const top = cam.view === 'top';
  const base = {
    oak: PAL.treeOak, pine: PAL.treePine, blossom: PAL.treeBlossom, birch: PAL.treeBirch, autumn: PAL.treeAutumn,
    cypress: mixHex(PAL.treePine, PAL.forest, 0.5), willow: mixHex(PAL.treeBirch, PAL.sage, 0.5),
    ginkgo: mixHex(PAL.mustard, PAL.gold, 0.45), silverBirch: mixHex(PAL.treeBirch, PAL.cream, 0.28),
    plum: mixHex(PAL.treeBlossom, '#fff4f4', 0.38), wisteria: mixHex('#a98fd8', PAL.treeBlossom, 0.12),
    maple: mixHex('#c4553a', PAL.treeAutumn, 0.35), jacaranda: mixHex('#a98fd8', PAL.treeBlossom, 0.3), moonwillow: mixHex('#9ccbe0', PAL.treeBirch, 0.35),
  }[type] || PAL.treeOak;
  const wil = type === 'willow' || type === 'moonwillow' || type === 'wisteria';
  const w = (type === 'pine' ? 2.0 : type === 'cypress' ? 1.3 : wil ? 3.2 : 2.6) * size;
  const h = (type === 'pine' ? 3.4 : type === 'cypress' ? 4.2 : wil ? 2.8 : 2.5) * size * (top ? 0.85 : 1);
  return sprite(`canopy:${type}:${size.toFixed(1)}:${seed % 4}`, w + 0.4, h + 0.4, (g, view, px) => {
    const rng = mulberry(seed * 13 + type.length);
    if (type === 'pine') {
      for (let i = 0; i < 4; i++) {
        const y = -h * (i / 4.3), tw = w * (1 - i * 0.2) / 2, th = h * 0.42;
        if (i > 0) {
          g.fillStyle = alpha(theme.shadeCol, 0.26);
          g.beginPath(); g.ellipse(tw * 0.1, y + 0.08, tw * 0.92, 0.16, 0, 0, TAU); g.fill();
        }
        g.beginPath(); g.moveTo(-tw, y); g.quadraticCurveTo(-tw * 0.3, y - th * 0.4, 0, y - th); g.quadraticCurveTo(tw * 0.3, y - th * 0.4, tw, y); g.quadraticCurveTo(0, y + 0.2, -tw, y); g.closePath();
        g.fillStyle = cylGrad(g, -tw, tw, base, 0.26, 0.34); g.fill(); outline(g, base, px);
        dabs(g, rng, -tw, y - th, tw * 2, th, 6, tint(base, 0.35), 0.25, 0.14 * size);
      }
      return {};
    }
    if (type === 'cypress') {
      // a tall dark flame: stacked soft ovals narrowing to a point
      for (let i = 0; i < 6; i++) {
        const u = i / 5, y = -h * (0.12 + u * 0.72), r = w * 0.5 * (1 - u * 0.62);
        g.beginPath(); g.ellipse(0, y, r, h * 0.17, 0, 0, TAU);
        g.fillStyle = hgrad(g, -r, r, tint(base, 0.22), shade(base, 0.28)); g.fill();
      }
      g.beginPath(); g.moveTo(-w * 0.12, -h * 0.85); g.quadraticCurveTo(0, -h * 1.02, w * 0.12, -h * 0.85); g.fillStyle = tint(base, 0.1); g.fill();
      dabs(g, rng, -w / 2, -h, w, h, 10, tint(base, 0.4), 0.25, 0.12 * size);
      return {};
    }
    if (type === 'willow' || type === 'moonwillow' || type === 'wisteria') {
      // a soft dome with long curtains of leaves that almost touch the ground
      g.beginPath(); g.ellipse(0, -h * 0.62, w * 0.46, h * 0.34, 0, 0, TAU);
      g.fillStyle = vgrad(g, -h, -h * 0.3, tint(base, 0.25), shade(base, 0.2)); g.fill();
      for (let i = 0; i < 15; i++) {
        const x = -w * 0.46 + (i / 14) * w * 0.92, len = h * (0.45 + 0.25 * Math.sin(i * 1.7) + rng() * 0.1);
        const y0 = -h * 0.62 - Math.sqrt(Math.max(0, 1 - (x / (w * 0.46)) ** 2)) * h * 0.2;
        g.strokeStyle = alpha(i % 2 ? shade(base, 0.12) : tint(base, 0.15), 0.9); g.lineWidth = 0.22 * size;
        g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x * 1.12, y0 + len * 0.5, x * 1.05, y0 + len); g.stroke();
      }
      dabs(g, rng, -w / 2, -h, w, h * 0.5, 10, tint(base, 0.45), 0.3, 0.14 * size);
      if (type === 'moonwillow') for (let i = 0; i < 9; i++) { g.fillStyle = alpha('#f2fbff', 0.8); g.beginPath(); g.arc((rng() - 0.5) * w * 0.8, -h * (0.2 + rng() * 0.5), 0.05 * size, 0, TAU); g.fill(); }
      return {};
    }
    // round canopies: overlapping blobs, lit from upper-left, darker beneath
    const blobs = [];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rng() * 0.4;
      blobs.push([Math.cos(a) * w * 0.27, -h * 0.5 + Math.sin(a) * h * 0.26, (0.36 + rng() * 0.14) * Math.min(w, h)]);
    }
    blobs.push([0, -h * 0.55, 0.45 * Math.min(w, h)]);
    if (isWatercolor()) {
      const accent = type === 'blossom' ? PAL.cream : type === 'autumn' ? PAL.gold : PAL.grassLight;
      wcFoliage(g, rng, blobs, base, accent);
    } else {
      // shadow mass
      for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x + 0.06, y + 0.1, r, 0, TAU); g.fillStyle = shade(base, 0.35); g.fill(); }
      for (const [x, y, r] of blobs) {
        const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
        gr.addColorStop(0, tint(base, 0.32)); gr.addColorStop(0.7, base); gr.addColorStop(1, shade(base, 0.18));
        g.beginPath(); g.arc(x, y, r * 0.96, 0, TAU); g.fillStyle = gr; g.fill();
      }
    }
    // painterly highlight dabs
    for (let i = 0; i < 14; i++) {
      const x = (rng() - 0.6) * w * 0.6, y = -h * 0.45 - rng() * h * 0.42;
      g.fillStyle = alpha(tint(base, 0.45), 0.35);
      g.beginPath(); g.ellipse(x, y, 0.2 * size, 0.12 * size, -0.5, 0, TAU); g.fill();
    }
    if (type === 'maple') for (let i = 0; i < 16; i++) { g.fillStyle = alpha(i % 3 ? '#e8923a' : '#a83a2c', 0.6); g.beginPath(); g.arc((rng() - 0.5) * w * 0.8, -h * 0.2 - rng() * h * 0.65, 0.09 * size, 0, TAU); g.fill(); }
    if (type === 'jacaranda') for (let i = 0; i < 18; i++) { g.fillStyle = alpha(i % 2 ? '#e4d4f8' : '#8a6fc4', 0.65); g.beginPath(); g.arc((rng() - 0.5) * w * 0.85, -h * 0.2 - rng() * h * 0.7, 0.08 * size, 0, TAU); g.fill(); }
    if (type === 'blossom' || type === 'oak' || type === 'ginkgo') {
      for (let i = 0; i < 10; i++) {
        g.fillStyle = type === 'blossom' ? alpha(PAL.cream, 0.8) : type === 'ginkgo' ? alpha(PAL.cream, 0.72) : alpha(PAL.rose, 0.6);
        g.beginPath(); g.arc((rng() - 0.5) * w * 0.75, -h * 0.25 - rng() * h * 0.6, 0.07 * size, 0, TAU); g.fill();
      }
    }
    return {};
  });
}
export function bushSprite(seed, key = 'moss') {
  if (IW) return iwBush(seed, key);
  const col = pc(key);
  return sprite(`bush:${seed % 6}:${col}`, 1.8, 1.1, (g, view, px) => {
    const rng = mulberry(seed + 5);
    groundShadow(g, 1.0, 0.3);
    const blobs = [];
    for (let i = 0; i < 5; i++) {
      blobs.push([(i - 2) * 0.3 + (rng() - 0.5) * 0.1, -0.35 - rng() * 0.25, 0.32 + rng() * 0.15]);
    }
    if (isWatercolor()) {
      wcFoliage(g, rng, blobs, col, PAL.grassLight);
    } else {
      for (const [x, y, r] of blobs) {
        g.beginPath(); g.arc(x, y, r, 0, TAU);
        const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.4, 0.02, x, y, r);
        gr.addColorStop(0, tint(col, 0.3)); gr.addColorStop(1, shade(col, 0.2));
        g.fillStyle = gr; g.fill();
      }
    }
    if (rng() < 0.6) for (let i = 0; i < 5; i++) { g.fillStyle = pickc(rng, [PAL.rose, PAL.cream, PAL.mustard]); g.beginPath(); g.arc((rng() - 0.5) * 1.2, -0.3 - rng() * 0.4, 0.06, 0, TAU); g.fill(); }
    return {};
  });
}
const pickc = (rng, arr) => arr[Math.floor(rng() * arr.length)];
export function rockSprite(seed, s = 1) {
  if (IW) return iwRock(seed, s);
  return sprite(`rock:${seed % 5}:${s}`, 1.6 * s, 1.0 * s, (g, view, px) => {
    const rng = mulberry(seed * 3 + 1);
    groundShadow(g, 0.9 * s, 0.3);
    const pts = [];
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI + (i / n) * Math.PI;
      const r = (0.55 + rng() * 0.2) * s;
      pts.push([Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.85]);
    }
    poly(g, pts);
    g.fillStyle = hgrad(g, -0.75 * s, 0.75 * s, tint(PAL.stone, 0.26), coolShade(PAL.stone2, 0.26, 0.24)); g.fill();
    g.save(); poly(g, pts); g.clip();
    // sculpted upper-left sunlit stone facet + cool lower-right bevel
    poly(g, [[-0.6 * s, -0.15 * s], [-0.4 * s, -0.62 * s], [0.18 * s, -0.68 * s], [-0.08 * s, -0.25 * s]]);
    g.fillStyle = alpha(tint(PAL.stone, 0.42), 0.55); g.fill();
    poly(g, [[0.08 * s, -0.45 * s], [0.8 * s, -0.35 * s], [0.85 * s, 0.05 * s], [0.12 * s, 0.05 * s]]);
    g.fillStyle = alpha(coolShade(PAL.stoneDark, 0.24, 0.26), 0.32); g.fill();
    g.restore();
    poly(g, pts); outline(g, PAL.stone2, px);
    g.fillStyle = alpha(PAL.moss, 0.65); g.beginPath(); g.ellipse(-0.14 * s, -0.52 * s, 0.32 * s, 0.11 * s, -0.15, 0, TAU); g.fill();
    return {};
  });
}
export function flowerSprite(seed, species = equipped('flower')) {
  return sprite(`flowers:${species}:${seed % 6}`, 1.7, 0.75, (g, view, px) => {
    const rng = mulberry(seed + 77);
    if (species === 'lavender') {
      for (let i = 0; i < 8; i++) {
        const x = (rng() - 0.5) * 1.35, h = 0.26 + rng() * 0.28;
        g.strokeStyle = PAL.sage; g.lineWidth = 0.04; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, -h); g.stroke();
        for (let b = 0; b < 3; b++) { g.fillStyle = b % 2 ? PAL.lavender : shade(PAL.lavender, 0.2); g.beginPath(); g.ellipse(x + (b - 1) * 0.02, -h + b * 0.06, 0.045, 0.065, 0, 0, TAU); g.fill(); }
      }
    } else if (species === 'tulip') {
      for (let i = 0; i < 7; i++) {
        const x = (rng() - 0.5) * 1.35, h = 0.24 + rng() * 0.24, c = pickc(rng, [PAL.coral, PAL.mustard, PAL.rose]);
        g.strokeStyle = PAL.grass3; g.lineWidth = 0.045; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + (rng() - 0.5) * 0.1, -h * 0.5, x, -h); g.stroke();
        g.fillStyle = c; g.beginPath(); g.moveTo(x - 0.08, -h); g.quadraticCurveTo(x, -h + 0.09, x + 0.08, -h); g.lineTo(x + 0.09, -h - 0.14); g.lineTo(x + 0.03, -h - 0.09); g.lineTo(x, -h - 0.16); g.lineTo(x - 0.03, -h - 0.09); g.lineTo(x - 0.09, -h - 0.14); g.closePath(); g.fill();
      }
    } else if (species === 'poppy') {
      for (let i = 0; i < 7; i++) {
        const x = (rng() - 0.5) * 1.4, h = 0.22 + rng() * 0.26;
        g.strokeStyle = PAL.grass3; g.lineWidth = 0.04; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (rng() - 0.5) * 0.08, -h); g.stroke();
        g.fillStyle = mixHex(PAL.coral, PAL.rose, 0.35); g.beginPath(); g.ellipse(x, -h, 0.12, 0.085, 0, 0, TAU); g.fill();
        g.fillStyle = PAL.ink; g.beginPath(); g.arc(x, -h, 0.032, 0, TAU); g.fill();
      }
    } else if (species === 'bluebell') {
      for (let i = 0; i < 7; i++) {
        const x = (rng() - 0.5) * 1.35, h = 0.28 + rng() * 0.22;
        g.strokeStyle = PAL.grass3; g.lineWidth = 0.04; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 0.04, -h, x + 0.18, -h + 0.04); g.stroke();
        for (let b = 0; b < 2; b++) {
          const bx = x + 0.08 + b * 0.08, by = -h + 0.04 + b * 0.03;
          g.fillStyle = PAL.sky; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - 0.06, by + 0.1); g.lineTo(bx + 0.06, by + 0.1); g.closePath(); g.fill();
        }
      }
    } else if (species === 'sunflower') {
      for (let i = 0; i < 5; i++) {
        const x = (rng() - 0.5) * 1.3, h = 0.36 + rng() * 0.24;
        g.strokeStyle = PAL.moss; g.lineWidth = 0.055; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, -h); g.stroke();
        g.fillStyle = PAL.gold; g.beginPath(); g.arc(x, -h, 0.13, 0, TAU); g.fill();
        g.fillStyle = PAL.woodDark; g.beginPath(); g.arc(x, -h, 0.065, 0, TAU); g.fill();
      }
    } else if (species === 'rose') {
      for (let i = 0; i < 7; i++) {
        const x = (rng() - 0.5) * 1.35, h = 0.2 + rng() * 0.24;
        g.strokeStyle = PAL.moss; g.lineWidth = 0.045; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, -h); g.stroke();
        g.fillStyle = i % 2 ? PAL.rose : mixHex(PAL.rose, PAL.coral, 0.45); g.beginPath(); g.arc(x, -h, 0.1, 0, TAU); g.fill();
        g.strokeStyle = PAL.cream; g.lineWidth = px * 0.9; g.beginPath(); g.arc(x, -h, 0.05, 0, Math.PI * 1.4); g.stroke();
      }
    } else if (species === 'lotus') {
      for (let i = 0; i < 5; i++) {
        const x = (rng() - 0.5) * 1.35, h = 0.2 + rng() * 0.18;
        g.fillStyle = PAL.moss; g.beginPath(); g.ellipse(x, -0.04, 0.16, 0.05, 0, 0, TAU); g.fill();
        g.strokeStyle = PAL.sage; g.lineWidth = 0.04; g.beginPath(); g.moveTo(x, -0.04); g.lineTo(x, -h); g.stroke();
        g.fillStyle = PAL.blossom; g.beginPath(); g.ellipse(x - 0.05, -h, 0.06, 0.1, -0.35, 0, TAU); g.ellipse(x + 0.05, -h, 0.06, 0.1, 0.35, 0, TAU); g.fill();
        g.fillStyle = PAL.cream; g.beginPath(); g.ellipse(x, -h - 0.02, 0.055, 0.11, 0, 0, TAU); g.fill();
      }
    } else if (species === 'cosmos') {
      for (let i = 0; i < 8; i++) {
        const x = (rng() - 0.5) * 1.4, h = 0.3 + rng() * 0.3, c = pickc(rng, ['#f2a6c4', '#fbd0e0', '#e888ae']);
        g.strokeStyle = PAL.grass3; g.lineWidth = 0.03; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + (rng() - 0.5) * 0.12, -h * 0.5, x, -h); g.stroke();
        g.fillStyle = c; for (let k = 0; k < 8; k++) { const a = k * 0.785; g.beginPath(); g.ellipse(x + Math.cos(a) * 0.07, -h + Math.sin(a) * 0.07, 0.06, 0.028, a, 0, TAU); g.fill(); }
        g.fillStyle = PAL.gold; g.beginPath(); g.arc(x, -h, 0.032, 0, TAU); g.fill();
      }
    } else if (species === 'iris') {
      for (let i = 0; i < 6; i++) {
        const x = (rng() - 0.5) * 1.35, h = 0.34 + rng() * 0.26;
        g.strokeStyle = PAL.grass3; g.lineWidth = 0.05; g.beginPath(); g.moveTo(x - 0.05, 0); g.quadraticCurveTo(x - 0.02, -h * 0.6, x, -h * 0.9); g.moveTo(x + 0.05, 0); g.quadraticCurveTo(x + 0.04, -h * 0.5, x + 0.01, -h * 0.8); g.stroke();
        g.fillStyle = '#8a7cd4'; g.beginPath(); g.moveTo(x, -h); g.quadraticCurveTo(x - 0.14, -h - 0.04, x - 0.12, -h + 0.1); g.quadraticCurveTo(x - 0.04, -h + 0.04, x, -h); g.moveTo(x, -h); g.quadraticCurveTo(x + 0.14, -h - 0.04, x + 0.12, -h + 0.1); g.quadraticCurveTo(x + 0.04, -h + 0.04, x, -h); g.fill();
        g.fillStyle = '#a99cea'; g.beginPath(); g.ellipse(x, -h - 0.07, 0.04, 0.09, 0, 0, TAU); g.fill();
        g.fillStyle = PAL.gold; g.fillRect(x - 0.015, -h + 0.0, 0.03, 0.07);
      }
    } else if (species === 'marigold') {
      for (let i = 0; i < 7; i++) {
        const x = (rng() - 0.5) * 1.35, h = 0.2 + rng() * 0.22;
        g.strokeStyle = PAL.moss; g.lineWidth = 0.04; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, -h); g.stroke();
        g.fillStyle = i % 2 ? '#e8892c' : '#f0a23a'; g.beginPath(); g.arc(x, -h, 0.11, 0, TAU); g.fill();
        g.fillStyle = '#f6c873'; g.beginPath(); g.arc(x - 0.02, -h - 0.02, 0.06, 0, TAU); g.fill();
        g.strokeStyle = alpha('#c4562c', 0.8); g.lineWidth = px * 0.8; g.beginPath(); g.arc(x, -h, 0.075, 0.5, 4.2); g.stroke();
      }
    } else if (species === 'moonbloom') {
      for (let i = 0; i < 6; i++) {
        const x = (rng() - 0.5) * 1.35, h = 0.26 + rng() * 0.24;
        g.strokeStyle = '#6a8e8a'; g.lineWidth = 0.04; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 0.05, -h * 0.5, x, -h); g.stroke();
        g.fillStyle = alpha('#dfe9ff', 0.95); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.55; g.beginPath(); g.ellipse(x + Math.cos(a) * 0.07, -h + Math.sin(a) * 0.07, 0.04, 0.085, a + Math.PI / 2, 0, TAU); g.fill(); }
        g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(x, -h, 0.035, 0, TAU); g.fill();
      }
    } else {
      for (let i = 0; i < 9; i++) {
        const x = (rng() - 0.5) * 1.4, h = 0.2 + rng() * 0.3;
        g.strokeStyle = PAL.grass3; g.lineWidth = 0.04; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, -h); g.stroke();
        g.fillStyle = pickc(rng, [PAL.rose, PAL.cream, PAL.mustard, PAL.lavender, PAL.coral]);
        g.beginPath(); g.arc(x, -h, 0.08, 0, TAU); g.fill();
      }
    }
    return {};
  });
}
export function propSprite(kind) {
  const fKey = kind === 'well' ? equipped('fountain') : kind === 'lamp' ? equipped('lamp') : '';
  if (CRAFT) { const cf = cfProp(kind, fKey); if (cf) return cf; }
  return sprite(`prop:${kind}:${fKey}`, 2.5, 2.6, (g, view, px) => {
    const rng = mulberry(kind.length * 31);
    if (kind === 'well') {
      if (fKey === 'birdbath') {
        groundShadow(g, 0.85);
        rr(g, -0.22, -0.8, 0.44, 0.8, 0.06); g.fillStyle = PAL.stone2; g.fill(); outline(g, PAL.stone2, px);
        g.beginPath(); g.ellipse(0, -0.88, 0.72, 0.22, 0, 0, TAU); g.fillStyle = PAL.stone; g.fill(); outline(g, PAL.stone2, px);
        g.beginPath(); g.ellipse(0, -0.9, 0.56, 0.14, 0, 0, TAU); g.fillStyle = PAL.water; g.fill();
      } else if (fKey === 'lotusFountain' || fKey === 'lionFountain' || fKey === 'starBasin' || fKey === 'aethelBasin' || fKey === 'clockworkFountain') {
        groundShadow(g, 1.15);
        g.beginPath(); g.ellipse(0, -0.18, 1.0, 0.32, 0, 0, TAU);
        const stone = fKey === 'starBasin' ? PAL.lavender : fKey === 'aethelBasin' || fKey === 'clockworkFountain' ? PAL.cream : PAL.stone2;
        g.fillStyle = hgrad(g, -0.96, 0.98, tint(stone, 0.35), shade(stone, 0.25)); g.fill();
        g.beginPath(); g.ellipse(0, -0.24, 0.82, 0.22, 0, 0, TAU);
        const water = fKey === 'starBasin' || fKey === 'aethelBasin' || fKey === 'clockworkFountain' ? mixHex(PAL.core, PAL.water, 0.42) : PAL.water;
        g.fillStyle = vgrad(g, -0.45, -0.03, shade(water, 0.23), tint(water, 0.28)); g.fill();
        const col = fKey === 'lionFountain' || fKey === 'aethelBasin' || fKey === 'clockworkFountain' ? PAL.gold : fKey === 'starBasin' ? PAL.goldDark : PAL.rose;
        rr(g, -0.18, -1.15, 0.36, 0.9, 0.06); g.fillStyle = hgrad(g, -0.18, 0.18, tint(stone, 0.29), shade(stone, 0.24)); g.fill();
        g.beginPath(); g.ellipse(0, -1.18, fKey === 'lotusFountain' ? 0.42 : 0.36, 0.14, 0, 0, TAU); g.fillStyle = col; g.fill(); outline(g, col, px);
        if (fKey === 'starBasin' || fKey === 'aethelBasin' || fKey === 'clockworkFountain') {
          g.strokeStyle = PAL.gold; g.lineWidth = px * 1.4;
          g.beginPath(); g.ellipse(0, -1.55, 0.34, 0.22, fKey === 'aethelBasin' ? -0.25 : 0.25, 0, TAU); g.stroke();
          if (fKey === 'clockworkFountain') { g.beginPath(); g.ellipse(0, -1.55, 0.22, 0.36, -0.35, 0, TAU); g.stroke(); }
          if (fKey === 'aethelBasin' || fKey === 'clockworkFountain') { g.fillStyle = PAL.core; g.beginPath(); g.arc(0, -1.6, 0.13, 0, TAU); g.fill(); }
        }
      } else {
        // Cylindrical stone well with deep water interior, windlass drum & shingled 3/4 gable roof
        groundShadow(g, 1.05);
        g.beginPath(); g.moveTo(-0.72, -0.62); g.lineTo(-0.72, -0.06); g.quadraticCurveTo(0, 0.18, 0.72, -0.06); g.lineTo(0.72, -0.62); g.closePath();
        g.fillStyle = cylGrad(g, -0.72, 0.72, PAL.stone, 0.26, 0.30); g.fill();
        g.save(); g.clip();
        brickWall(g, rng, -0.75, 0.75, -0.64, 0.14, PAL.stone, 0.22);
        g.fillStyle = alpha(theme.shadeCol, 0.26);
        g.fillRect(-0.75, -0.64, 1.5, 0.14);
        g.restore();
        outline(g, PAL.stone2, px);
        // stone coping rim + deep dark water inside
        g.beginPath(); g.ellipse(0, -0.62, 0.76, 0.19, 0, 0, TAU);
        g.fillStyle = hgrad(g, -0.76, 0.76, tint(PAL.stone, 0.32), coolShade(PAL.stone2, 0.22, 0.22)); g.fill(); outline(g, PAL.stone2, px);
        g.beginPath(); g.ellipse(0, -0.61, 0.56, 0.11, 0, 0, TAU); g.fillStyle = shade(PAL.waterDeep, 0.35); g.fill();
        // chamfered timber posts + windlass roller + hanging bucket
        for (const px0 of [-0.56, 0.56]) {
          rr(g, px0 - 0.06, -1.52, 0.12, 0.92, 0.02);
          g.fillStyle = hgrad(g, px0 - 0.06, px0 + 0.06, tint(PAL.wood2, 0.2), shade(PAL.woodDark, 0.18)); g.fill();
        }
        g.fillStyle = PAL.wood; rr(g, -0.58, -1.24, 1.16, 0.11, 0.04); g.fill();
        g.fillStyle = PAL.wheat; g.fillRect(-0.14, -1.24, 0.28, 0.12);   // wound rope
        g.strokeStyle = PAL.goldDark; g.lineWidth = px * 1.4;
        g.beginPath(); g.moveTo(0.58, -1.18); g.lineTo(0.72, -1.18); g.lineTo(0.72, -1.04); g.stroke();
        g.strokeStyle = PAL.wheat; g.lineWidth = Math.max(px, 0.032);
        g.beginPath(); g.moveTo(0, -1.12); g.lineTo(0, -0.76); g.stroke();
        rr(g, -0.13, -0.82, 0.26, 0.22, 0.04); g.fillStyle = cylGrad(g, -0.13, 0.13, PAL.wood, 0.25, 0.25); g.fill();
        g.strokeStyle = PAL.stoneDark; g.lineWidth = px; g.beginPath(); g.moveTo(-0.13, -0.74); g.lineTo(0.13, -0.74); g.stroke();
        // 3/4 shingled gable roof
        poly(g, [[0, -2.02], [0.82, -1.46], [0.98, -1.56], [0.18, -2.08]]);
        g.fillStyle = coolShade(PAL.roofRed, 0.30, 0.28); g.fill(); outline(g, coolShade(PAL.roofRed, 0.34, 0.25), px);
        const wPts = [[-0.86, -1.46], [0.82, -1.46], [0, -2.02]];
        poly(g, wPts); g.fillStyle = vgrad(g, -2.02, -1.46, tint(PAL.roofRed, 0.24), shade(PAL.roofRed, 0.16)); g.fill();
        shingles(g, rng, wPts, PAL.roofRed, 3);
        poly(g, wPts); outline(g, PAL.roofRed, px);
        ridgeCap(g, 0, -2.02, 0.18, -2.08, PAL.roofRed, px);
      }
    } else if (kind === 'hay') {
      groundShadow(g, 0.95);
      const hay = () => {
        g.beginPath(); g.moveTo(-0.82, 0); g.quadraticCurveTo(-0.86, -1.22, -0.02, -1.32); g.quadraticCurveTo(0.86, -1.22, 0.82, 0); g.quadraticCurveTo(0, 0.12, -0.82, 0); g.closePath();
      };
      hay();
      const hg = g.createRadialGradient(-0.28, -0.92, 0.06, 0, -0.58, 1.05);
      hg.addColorStop(0, tint(PAL.mustard, 0.44)); hg.addColorStop(0.55, PAL.mustard); hg.addColorStop(1, coolShade(PAL.mustard, 0.28, 0.22));
      g.fillStyle = hg; g.fill();
      g.save(); hay(); g.clip();
      g.strokeStyle = alpha(shade(PAL.mustard, 0.34), 0.55); g.lineWidth = px * 1.1;
      for (let i = 0; i < 16; i++) { const x = (rng() - 0.5) * 1.35, y = -0.12 - rng() * 0.95; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x > 0 ? 0.12 : -0.1), y + 0.24); g.stroke(); }
      g.fillStyle = alpha(PAL.cream, 0.38); g.beginPath(); g.ellipse(-0.28, -0.94, 0.34, 0.18, -0.3, 0, TAU); g.fill();
      g.restore();
      hay(); outline(g, PAL.mustard, px);
      // leaning wooden pitchfork
      g.strokeStyle = PAL.wood2; g.lineWidth = 0.065; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0.36, 0.02); g.lineTo(0.76, -1.42); g.stroke();
      g.strokeStyle = PAL.stoneDark; g.lineWidth = px * 1.2;
      g.beginPath(); g.moveTo(0.28, -0.22); g.lineTo(0.44, -0.22); g.moveTo(0.29, -0.22); g.lineTo(0.24, -0.02); g.moveTo(0.43, -0.22); g.lineTo(0.39, -0.02); g.stroke();
    } else if (kind === 'crates') {
      groundShadow(g, 0.95);
      for (const [x, y, s] of [[-0.36, 0, 0.62], [0.30, 0, 0.56], [-0.04, -0.58, 0.50]]) {
        const d = s * 0.26, dy = s * 0.14;
        // 3/4 shaded right side + lit top edge + sunlit front planks
        poly(g, [[x + s / 2, y], [x + s / 2 + d, y - dy], [x + s / 2 + d, y - s - dy], [x + s / 2, y - s]]);
        g.fillStyle = coolShade(PAL.wood, 0.30, 0.26); g.fill(); outline(g, PAL.woodDark, px);
        poly(g, [[x - s / 2, y - s], [x + s / 2, y - s], [x + s / 2 + d, y - s - dy], [x - s / 2 + d, y - s - dy]]);
        g.fillStyle = tint(PAL.wood, 0.30); g.fill(); outline(g, PAL.woodDark, px);
        rr(g, x - s / 2, y - s, s, s, 0.03);
        g.fillStyle = vgrad(g, y - s, y, tint(PAL.wood, 0.18), shade(PAL.wood, 0.12)); g.fill(); outline(g, PAL.woodDark, px);
        g.strokeStyle = alpha(PAL.woodDark, 0.55); g.lineWidth = px;
        g.beginPath(); g.moveTo(x - s / 2, y - s * 0.5); g.lineTo(x + s / 2, y - s * 0.5); g.stroke();
        g.strokeStyle = tint(PAL.wood2, 0.12); g.lineWidth = 0.055;
        g.beginPath(); g.moveTo(x - s * 0.42, y - s * 0.92); g.lineTo(x + s * 0.42, y - s * 0.08); g.stroke();
      }
    } else if (kind === 'barrel') {
      groundShadow(g, 0.56);
      rr(g, -0.32, -0.82, 0.64, 0.82, 0.21);
      g.fillStyle = cylGrad(g, -0.32, 0.32, PAL.wood, 0.28, 0.28); g.fill();
      g.save(); rr(g, -0.32, -0.82, 0.64, 0.82, 0.21); g.clip();
      g.strokeStyle = alpha(PAL.woodDark, 0.45); g.lineWidth = px;
      for (const sx of [-0.14, 0.0, 0.14]) { g.beginPath(); g.moveTo(sx, -0.82); g.lineTo(sx, 0); g.stroke(); }
      g.restore();
      rr(g, -0.32, -0.82, 0.64, 0.82, 0.21); outline(g, PAL.woodDark, px);
      // recessed barrel head
      g.beginPath(); g.ellipse(0, -0.76, 0.23, 0.06, 0, 0, TAU); g.fillStyle = shade(PAL.woodDark, 0.25); g.fill();
      // iron hoops with upper-left specular glint
      for (const hy of [-0.20, -0.60]) {
        g.strokeStyle = PAL.stoneDark; g.lineWidth = 0.055;
        g.beginPath(); g.moveTo(-0.31, hy); g.quadraticCurveTo(0, hy + 0.04, 0.31, hy); g.stroke();
        g.strokeStyle = alpha(PAL.cream, 0.55); g.lineWidth = px;
        g.beginPath(); g.moveTo(-0.24, hy - 0.01); g.lineTo(-0.08, hy + 0.01); g.stroke();
      }
    } else if (kind === 'lamp') {
      groundShadow(g, 0.34, 0.39);
      if (fKey === 'paperGlobe') {
        g.strokeStyle = PAL.wood2; g.lineWidth = 0.085; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -1.95); g.quadraticCurveTo(0.18, -2.08, 0.36, -1.92); g.stroke();
        g.beginPath(); g.arc(0.36, -1.7, 0.2, 0, TAU); g.fillStyle = PAL.cream; g.fill(); outline(g, PAL.ember, px);
      } else if (fKey === 'fireflyJar') {
        g.strokeStyle = PAL.woodDark; g.lineWidth = 0.08; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -1.85); g.arc(0.18, -1.85, 0.18, Math.PI, 0); g.stroke();
        rr(g, 0.25, -1.82, 0.22, 0.32, 0.07); g.fillStyle = PAL.moss; g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1; outline(g, PAL.sage, px);
        g.fillStyle = PAL.gold; g.beginPath(); g.arc(0.36, -1.66, 0.06, 0, TAU); g.fill();
      } else if (fKey === 'brassLamp') {
        g.strokeStyle = PAL.goldDark; g.lineWidth = 0.095; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -2.05); g.quadraticCurveTo(0.24, -2.2, 0.42, -1.95); g.stroke();
        g.fillStyle = PAL.gold; g.beginPath(); g.moveTo(0.26, -1.95); g.lineTo(0.58, -1.95); g.lineTo(0.52, -1.58); g.lineTo(0.32, -1.58); g.closePath(); g.fill(); outline(g, PAL.ink, px);
      } else if (fKey === 'crystalLamp') {
        rr(g, -0.1, -1.55, 0.2, 1.55, 0.04); g.fillStyle = PAL.stone2; g.fill(); outline(g, PAL.stone2, px);
        g.beginPath(); g.moveTo(0, -2.18); g.lineTo(0.18, -1.88); g.lineTo(0, -1.6); g.lineTo(-0.18, -1.88); g.closePath();
        g.fillStyle = PAL.core; g.fill(); outline(g, PAL.teal, px);
      } else if (fKey === 'mirageLantern') {
        g.strokeStyle = PAL.goldDark; g.lineWidth = 0.095; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -2.0); g.quadraticCurveTo(0.2, -2.22, 0.42, -1.96); g.stroke();
        g.fillStyle = vgrad(g, -2.04, -1.54, tint(PAL.gold, 0.46), shade(PAL.gold, 0.18)); g.beginPath(); g.moveTo(0.42, -2.04); g.lineTo(0.58, -1.78); g.lineTo(0.42, -1.54); g.lineTo(0.26, -1.78); g.closePath(); g.fill(); outline(g, PAL.woodDark, px);
      } else if (fKey === 'moonChandelier') {
        g.strokeStyle = PAL.goldDark; g.lineWidth = 0.09; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -2.1); g.stroke();
        g.strokeStyle = PAL.gold; g.lineWidth = 0.07; g.beginPath(); g.arc(0.22, -2.02, 0.24, Math.PI * 0.8, Math.PI * 1.9); g.stroke();
        g.fillStyle = hgrad(g, 0.3, 0.58, tint(PAL.glassLit, 0.63), PAL.gold); g.beginPath(); g.arc(0.44, -1.92, 0.14, 0, TAU); g.fill(); outline(g, PAL.goldDark, px);
      } else {
        // wrought-iron streetlamp with plinth base, scrolled bracket, cap finial & glass glint
        rr(g, -0.11, -0.22, 0.22, 0.22, 0.04); g.fillStyle = PAL.stoneDark; g.fill();
        g.strokeStyle = PAL.woodDark; g.lineWidth = 0.085; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, -0.18); g.lineTo(0, -1.96); g.quadraticCurveTo(0.18, -2.14, 0.36, -1.94); g.stroke();
        poly(g, [[0.18, -1.86], [0.54, -1.86], [0.48, -1.52], [0.24, -1.52]]);
        g.fillStyle = vgrad(g, -1.86, -1.52, tint(PAL.emberHot, 0.52), PAL.ember); g.fill(); outline(g, PAL.woodDark, px);
        poly(g, [[0.14, -1.86], [0.36, -2.04], [0.58, -1.86]]); g.fillStyle = PAL.stoneDark; g.fill();
        g.fillStyle = alpha('#fff8ea', 0.72); g.fillRect(0.27, -1.80, 0.06, 0.20);
      }
      const emitter = {
        paperGlobe: [0.36, -1.70], fireflyJar: [0.36, -1.66], brassLamp: [0.42, -1.77],
        crystalLamp: [0, -1.88], mirageLantern: [0.42, -1.78], moonChandelier: [0.44, -1.92],
      }[fKey] || [0.36, -1.69];
      return { emitter };
    } else if (kind === 'logs') {
      groundShadow(g, 1.05);
      for (const [x, y] of [[-0.42, -0.20], [-0.02, -0.20], [0.38, -0.20], [-0.22, -0.54], [0.18, -0.54]]) {
        const dx = 0.24, dy = -0.14;
        // receding barked cylinder body
        g.fillStyle = vgrad(g, y - 0.26, y + 0.14, tint(PAL.wood, 0.14), coolShade(PAL.woodDark, 0.26, 0.24));
        poly(g, [[x, y - 0.20], [x + dx, y - 0.20 + dy], [x + dx, y + 0.20 + dy], [x, y + 0.20]]); g.fill();
        g.beginPath(); g.arc(x + dx, y + dy, 0.20, -Math.PI / 2, Math.PI / 2); g.fill();
        // sawn end-grain face with heartwood ring
        g.beginPath(); g.arc(x, y, 0.20, 0, TAU); g.fillStyle = PAL.wood; g.fill(); outline(g, PAL.woodDark, px);
        g.beginPath(); g.arc(x, y, 0.135, 0, TAU); g.fillStyle = PAL.road; g.fill();
        g.strokeStyle = alpha(PAL.wood2, 0.55); g.lineWidth = px; g.beginPath(); g.arc(x, y, 0.075, 0, TAU); g.stroke();
      }
    } else if (kind === 'stones') {
      groundShadow(g, 1.0);
      for (const [x, y, r] of [[-0.36, -0.18, 0.26], [0.22, -0.16, 0.23], [-0.06, -0.46, 0.23], [0.46, -0.36, 0.17]]) {
        const pts = [[x - r * 1.15, y + r * 0.45], [x - r * 0.95, y - r * 0.65], [x - r * 0.15, y - r * 0.95], [x + r * 1.0, y - r * 0.55], [x + r * 1.15, y + r * 0.55], [x + r * 0.1, y + r * 0.72]];
        poly(g, pts); g.fillStyle = hgrad(g, x - r, x + r, tint(PAL.stone, 0.25), coolShade(PAL.stone2, 0.28, 0.24)); g.fill();
        poly(g, [[x - r * 0.95, y - r * 0.65], [x - r * 0.15, y - r * 0.95], [x + r * 0.85, y - r * 0.55], [x - r * 0.05, y - r * 0.25]]);
        g.fillStyle = alpha(tint(PAL.stone, 0.42), 0.55); g.fill();
        poly(g, pts); outline(g, PAL.stone2, px);
      }
      g.fillStyle = alpha(PAL.moss, 0.65); g.beginPath(); g.ellipse(-0.32, -0.36, 0.16, 0.06, -0.2, 0, TAU); g.fill();
    } else if (kind === 'ruin') {
      groundShadow(g, 1.2);
      g.beginPath(); g.moveTo(-0.8, 0); g.lineTo(-0.8, -2.0); g.lineTo(-0.5, -2.2); g.lineTo(-0.3, -1.7); g.lineTo(0.1, -1.9); g.lineTo(0.3, -1.1); g.lineTo(0.8, -0.9); g.lineTo(0.8, 0); g.closePath();
      g.fillStyle = vgrad(g, -2.2, 0, mixHex(PAL.stone, PAL.lavender, 0.2), shade(PAL.stone2, 0.2)); g.fill();
      g.save(); g.clip(); brickWall(g, rng, -0.8, 0.8, -2.2, 0, mixHex(PAL.stone, PAL.lavender, 0.2), 0.3); g.restore();
      g.fillStyle = alpha(PAL.moss, 0.6); g.beginPath(); g.ellipse(-0.4, -1.8, 0.4, 0.15, 0.3, 0, TAU); g.fill();
    } else if (kind === 'sign') {
      groundShadow(g, 0.45);
      rr(g, -0.07, -1.38, 0.14, 1.38, 0.03); g.fillStyle = hgrad(g, -0.07, 0.07, tint(PAL.wood2, 0.18), shade(PAL.woodDark, 0.15)); g.fill();
      poly(g, [[-0.54, -1.36], [0.42, -1.36], [0.60, -1.18], [0.42, -1.00], [-0.54, -1.00]]);
      g.fillStyle = vgrad(g, -1.36, -1.00, tint(PAL.wood, 0.26), shade(PAL.wood, 0.12)); g.fill(); outline(g, PAL.woodDark, px);
      g.fillStyle = PAL.stoneDark; g.fillRect(-0.08, -1.36, 0.16, 0.36);
      g.fillStyle = PAL.cream; g.fillRect(-0.40, -1.24, 0.56, 0.045); g.fillRect(-0.40, -1.13, 0.42, 0.04);
    }
    return {};
  });
}

const GAZEBO_EAVE = new Path2D('M-1.17 -.015 Q-.79 -.43 -.27 -.60 Q-.055 -.70 0 -.84 Q.28 -.63 .58 -.50 Q.98 -.29 1.19 -.015 Q0 .26 -1.17 -.015Z');
const GAZEBO_FACET = new Path2D('M0 -.84 Q.48 -.64 .83 -.31 L1.19 -.015 Q.87 .08 .50 .093 Q.53 -.31 0 -.84Z');
const GAZEBO_SEAM = new Path2D('M-.84 .028 Q-.61 -.49 -.11 -.68');
const STONE_LAMP_CAP = new Path2D('M-.38 -1.17 Q-.21 -1.28 -.02 -1.47 Q.14 -1.35 .38 -1.17 Q.01 -1.05 -.38 -1.17Z');
const OWL_SCULPTURE = new Path2D('M-.27 -.45 Q-.38 -.76 -.24 -1.02 L-.26 -1.31 L-.09 -1.22 Q0 -1.27 .10 -1.22 L.25 -1.30 L.24 -1.10 Q.39 -.81 .25 -.47 Q0 -.37 -.27 -.45Z');
const OWL_BEAK = new Path2D('M-.053 -.96 Q0 -.993 .060 -.96 L0 -.86Z');
const CAT_SCULPTURE = new Path2D('M-.34 -.49 Q-.43 -.59 -.35 -.81 L-.36 -1.07 L-.22 -.98 L-.11 -1.02 L-.087 -.84 Q.07 -.79 .17 -.84 Q.35 -.85 .36 -.58 Q.34 -.42 .13 -.40 L-.26 -.40Z');
const CAT_SCULPTURE_TAIL = new Path2D('M.23 -.45 Q.50 -.43 .47 -.68 Q.46 -.80 .37 -.80');
const SUNDIAL_FIN = new Path2D('M-.02 -.58 L.16 -.93 L.21 -.61Z');
const HERALD_ROBE = new Path2D('M-.11 -1.27 Q.09 -1.28 .16 -1.13 Q.14 -.79 .26 -.46 Q0 -.37 -.24 -.45 Q-.19 -.77 -.21 -1.08Z');
const PLAZA_OBELISK = new Path2D('M-.25 -.43 L-.12 -1.73 L0 -1.98 L.112 -1.76 L.215 -.46 L.027 -.37Z');
const PLAZA_OBELISK_SIDE = new Path2D('M0 -1.98 L.112 -1.76 L.215 -.46 L.027 -.37 L.025 -1.76Z');
const STAG_SCULPTURE = new Path2D('M-.40 -1.01 Q-.35 -1.17 -.20 -1.12 Q-.11 -1.08 -.09 -.94 L-.03 -.86 Q.29 -.92 .37 -.73 Q.43 -.60 .31 -.54 L.31 -.40 L.19 -.40 L.14 -.57 L-.11 -.57 L-.16 -.40 L-.28 -.40 L-.28 -.65 Q-.37 -.77 -.29 -.89 L-.43 -.91Z');
const STAG_ANTLERS = new Path2D('M-.25 -1.07 Q-.33 -1.28 -.42 -1.52 M-.34 -1.30 L-.50 -1.39 M-.20 -1.10 Q-.15 -1.32 -.08 -1.55 M-.13 -1.39 L.01 -1.45');

export function gardenOrnamentSprite(kind) {
  return sprite('ornament:' + kind, 3, 2.6, (g, view, px) => {
    const high = view === 'top';
    const wash = (col, x0, x1, y0 = 0, y1 = 0) => {
      const coat = g.createLinearGradient(x0, y0, x1, y1);
      coat.addColorStop(0, tint(col, 0.38)); coat.addColorStop(0.52, col); coat.addColorStop(1, shade(col, 0.27));
      return coat;
    };
    const box = (x, y, w, h, r, fill) => { rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill(); };
    const oval = (x, y, rx, ry, fill, angle = 0) => {
      g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, angle, 0, TAU); g.fill();
    };
    const shape = (path, fill) => { g.fillStyle = fill; g.fill(path); };
    if (kind === 'gazebo') {
      const h = high ? 1.34 : 1.62;
      groundShadow(g, 1.36, high ? 0.44 : 0.27);
      oval(0, -0.04, 1.07, high ? 0.33 : 0.20, wash(PAL.stone2, -1.0, 1.0));
      for (const [x, foot] of [[-0.61, -0.16], [0.52, -0.16], [-0.89, 0], [0.86, 0]]) {
        box(x - 0.07, -h, 0.14, h + foot, 0.045, wash(foot ? PAL.woodDark : PAL.wood2, x - 0.08, x + 0.08));
      }
      g.save(); g.translate(0, -h); g.scale(1, high ? 1.28 : 1);
      shape(GAZEBO_EAVE, wash(PAL.teal, -0.91, 0.93, -0.70, 0.3));
      shape(GAZEBO_FACET, alpha(shade(PAL.teal, 0.31), 0.56));
      g.strokeStyle = alpha(tint(PAL.teal, 0.42), 0.64); g.lineWidth = px * 0.8; g.stroke(GAZEBO_SEAM);
      g.restore();
    } else if (kind === 'stoneLanterns') {
      groundShadow(g, 0.55, high ? 0.49 : 0.36);
      box(-0.25, -0.15, 0.50, 0.16, 0.068, wash(PAL.stone2, -0.26, 0.25));
      box(-0.13, -0.83, 0.26, 0.74, 0.06, wash(PAL.stone, -0.15, 0.16));
      box(-0.23, -1.20, 0.46, 0.46, 0.08, wash(PAL.stone2, -0.22, 0.23));
      box(-0.143, -1.105, 0.286, 0.27, 0.065, wash(PAL.emberHot, -0.14, 0.15, -0.82, -1.13));
      shape(STONE_LAMP_CAP, wash(PAL.stone, -0.30, 0.35, -1.43, -1.15));
    } else if (kind === 'teaTables') {
      groundShadow(g, 0.74, high ? 0.49 : 0.31);
      oval(0, -0.015, 0.29, 0.106, shade(PAL.wood2, 0.23));
      box(-0.075, -0.67, 0.15, 0.64, 0.056, wash(PAL.wood, -0.075, 0.075));
      oval(0, -0.54, 0.63, high ? 0.31 : 0.22, wash(PAL.wood2, -0.51, 0.51));
      oval(0, -0.61, 0.62, high ? 0.27 : 0.18, wash(PAL.cream, -0.5, 0.5, -0.8, -0.41));
      oval(0.24, -0.71, 0.074, 0.06, shade(PAL.teal, 0.25));
      box(-0.005, -0.82, 0.23, 0.19, 0.066, wash(PAL.teal, 0, 0.23));
      oval(0.11, -0.81, 0.103, 0.046, PAL.woodDark);
    } else if (kind === 'benches') {
      groundShadow(g, 0.85, high ? 0.38 : 0.26);
      for (const x of [-0.54, 0.47]) box(x - 0.064, -0.77, 0.128, 0.77, 0.03, wash(PAL.woodDark, x - 0.07, x + 0.08));
      box(-0.69, -0.83, 1.30, 0.22, 0.065, wash(PAL.wood, -0.7, 0.56, -0.84, -0.62));
      box(-0.72, -0.43, 1.45, high ? 0.30 : 0.23, 0.072, wash(PAL.wood2, -0.7, 0.66, -0.43, -0.14));
      for (const x of [-0.57, 0.53]) box(x - 0.065, -0.28, 0.13, 0.28, 0.033, wash(PAL.wood, x - 0.07, x + 0.07));
      box(0.86, -0.27, 0.34, 0.27, 0.08, wash(PAL.coral, 0.86, 1.21));
      oval(1.03, -0.27, 0.18, 0.062, PAL.woodDark);
      oval(0.95, -0.40, 0.10, 0.14, PAL.moss, -0.42); oval(1.08, -0.405, 0.10, 0.19, PAL.sage, 0.42);
    } else {
      groundShadow(g, 0.77, high ? 0.39 : 0.29);
      box(-0.49, -0.37, 0.98, 0.37, 0.09, wash(PAL.stone2, -0.48, 0.5, -0.40, 0.04));
      oval(0, -0.35, 0.48, high ? 0.16 : 0.105, tint(PAL.stone, 0.24));
      const stone = wash(PAL.stone, -0.36, 0.33, -1.36, -0.39);
      if (kind === 'owlStatue') {
        shape(OWL_SCULPTURE, stone);
        for (const x of [-0.107, 0.107]) {
          oval(x, -1.023, 0.092, 0.088, tint(PAL.stone2, 0.41));
          oval(x, -1.027, 0.035, 0.039, shade(PAL.stone2, 0.34));
        }
        shape(OWL_BEAK, PAL.goldDark);
      } else if (kind === 'catStatue') {
        shape(CAT_SCULPTURE, wash(mixHex(PAL.stone, PAL.peach, 0.47), -0.34, 0.36, -1.10, -0.40));
        g.strokeStyle = alpha(shade(PAL.stone2, 0.34), 0.64); g.lineWidth = 0.068;
        g.stroke(CAT_SCULPTURE_TAIL);
        oval(-0.20, -0.85, 0.035, 0.039, PAL.stoneDark);
      } else if (kind === 'sundial') {
        oval(0, -0.50, 0.40, high ? 0.19 : 0.12, shade(PAL.goldDark, 0.16));
        oval(0, -0.56, 0.39, high ? 0.175 : 0.12, wash(PAL.gold, -0.39, 0.39));
        shape(SUNDIAL_FIN, wash(PAL.goldDark, 0, 0.21));
      } else if (kind === 'heraldStatue') {
        oval(-0.23, -1.04, 0.29, 0.14, shade(PAL.stone, 0.21), -0.55);
        oval(0.22, -1.04, 0.29, 0.14, stone, 0.54);
        shape(HERALD_ROBE, stone);
        oval(-0.025, -1.35, 0.17, 0.18, stone);
      } else if (kind === 'obelisk') {
        shape(PLAZA_OBELISK, wash(PAL.stone, -0.20, 0.18, -1.56, -0.43));
        shape(PLAZA_OBELISK_SIDE, shade(PAL.stone2, 0.17));
        oval(-0.016, -1.25, 0.085, 0.10, PAL.core);
      } else if (kind === 'guardianStag') {
        shape(STAG_SCULPTURE, wash(PAL.sage, -0.3, 0.35, -1.15, -0.36));
        g.strokeStyle = shade(PAL.sage, 0.37); g.lineWidth = 0.061; g.stroke(STAG_ANTLERS);
        oval(-0.42, -1.52, 0.061, 0.064, PAL.rose); oval(-0.08, -1.55, 0.055, 0.06, PAL.rose);
      }
    }
  });
}
// ------------------------------------------------------------------ people (live, per frame)
// s = px per unit. (sx, sy) = feet on the ground.
// colours resolved once per theme (clothes may be palette keys)
// what each profession wears: body shape, signature gear. Derived at draw time from job / role / seed, never stored.
const GEAR = {
  smith: { shape: 'apron', apron: 'leather', gog: 1 },
  scribe: { shape: 'robe', scroll: 1 },
  bard: { shape: 'coat', cape: 'jaunty', feather: 1 },
  herald: { shape: 'coat', tabard: 'gold', mantle: 1 },
  artisan: { shape: 'apron', apron: 'smock', beret: 1 },
  champion: { shape: 'armor', cape: 'hero', pauldrons: 1, tabard: 'cream' },
  warden: { shape: 'armor', pauldrons: 1, tabard: 'cream', bigShield: 1 },
  guard: { shape: 'armor', pauldrons: 1, tabard: 'cream', bigShield: 1 },
  steward: { shape: 'robe', chain: 1 },
  archivist: { shape: 'coat', satchel: 1 },
  keeper: { shape: 'apron', apron: 'cream' },
  gardener: { shape: 'apron', apron: 'green' },
  wayfarer: { shape: 'coat', scarf: 1, pack: 1 },
  builder: { shape: 'apron', apron: 'leather' },
  explorer: { shape: 'coat', pack: 1, scarf: 1 },
  merchant: { shape: 'coat', apron: 'cream' },
  // the three adventurers and the people they meet on the road
  vanguard: { shape: 'armor', cape: 'hero', pauldrons: 1, tabard: 'cream' },
  arcanist: { shape: 'robe', chain: 1 },
  ranger: { shape: 'coat', pack: 1, scarf: 1 },
  pirate: { shape: 'coat', cape: 'jaunty' },
  miner: { shape: 'apron', apron: 'leather', satchel: 1 },
  farmer: { shape: 'coat', satchel: 1 },
  woodcutter: { shape: 'coat', apron: 'leather' },
  lamplighter: { shape: 'coat', scarf: 1 },
  astronomer: { shape: 'robe', scroll: 1 },
  caravan: { shape: 'coat', scarf: 1 },
  shrinekeeper: { shape: 'robe', tabard: 'gold' },
};
const NO_GEAR = {};
// folk without a trade still dress for their hat: a pointed hat means a robe, a hood a travelling coat, a straw hat a pack
// guests often sit in or on something, so they get a clean coat or robe: no packs or capes to poke through a seat
const VISITOR_GEAR = { wizard: { shape: 'robe' }, helm: { shape: 'armor' }, def: { shape: 'coat' } };
const HAT_GEAR = { wizard: { shape: 'robe' }, helm: { shape: 'armor', pauldrons: 1 }, hood: { shape: 'coat', scarf: 1 }, straw: { shape: 'coat', pack: 1 }, kerchief: { shape: 'apron', apron: 'cream' }, plume: { shape: 'coat' }, tricorn: { shape: 'coat', cape: 'jaunty' }, turban: { shape: 'coat', scarf: 1 } };
export function personCols(p) {
  // recompute when the palette changes, or when a working citizen takes up a new trade (its cloth, hat and job change in place)
  const jk0 = typeof p.job === 'string' ? p.job : (p.job && p.job.arch) || null;
  if (p._g === themeGen && p._sc === p.cloth && p._sh === p.hat && p._sj === jk0 && p._ss === p.seed) return;
  p._g = themeGen; p._sc = p.cloth; p._sh = p.hat; p._sj = jk0; p._ss = p.seed;
  const cl = pc(p.cloth), c2 = p.cloth2 ? pc(p.cloth2) : null;
  const seed = (p.seed || 0) | 0;
  p._cl = cl; p._cb = c2;
  p._ol = alpha(shade(cl, 0.49), 0.63);
  // trousers: always a deep, warm value so legs read against the tunic and the ground
  p._leg = mixHex(shade(cl, 0.5), PAL.woodDark, 0.4);
  p._boot = mixHex(PAL.woodDark, PAL.ink, 0.35);
  p._c1 = tint(cl, 0.1);
  p._c2 = alpha(shade(cl, 0.34), 0.5);
  p._arm = shade(cl, 0.04);
  p._cuff = c2 || tint(cl, 0.45);
  p._trim = c2 || PAL.cream;
  p._sk = alpha(shade(p.skin, 0.53), 0.62);
  p._skShade = alpha(shade(p.skin, 0.25), 0.55);
  p._hood = p.hood ? pc(p.hood) : shade(cl, 0.1);
  p._cheek = alpha(PAL.coral, 0.38);
  p._cape = shade(cl, 0.3);
  p._leather = mixHex(PAL.wood2, PAL.woodDark, 0.25);
  p._jk = typeof p.job === 'string' ? p.job : (p.job && p.job.arch) || null;   // a working citizen's trade lives in job.arch
  p._gear = GEAR[p._jk] || GEAR[p.role] || (p.role === 'visitor' ? (VISITOR_GEAR[p.hat] || VISITOR_GEAR.def) : HAT_GEAR[p.hat]) || NO_GEAR;
  // a quiet individuality from the seed: build, hair, beard
  p._wf = 0.9 + (((seed * 37) % 11) / 10) * 0.22;
  p._hs = (seed * 7 + 3) % 5;
  const elder = p._gear.chain || (p.hat === 'wizard') || p.job === 'keeper' || p._jk === 'smith';
  p._beard = p.role === 'child' || p.role === 'hero' ? 0 : elder ? 2 : (seed % 5 === 2 ? 1 : 0);   // 2 = full beard, 1 = moustache
  p._beardC = p.hat === 'wizard' ? '#e8e2da' : tint(p.hair || PAL.wood2, 0.12);
}
export function star5(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}
export function heart(ctx, x, y, r) {
  ctx.beginPath(); ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.4, y - r * 0.1, x, y + r * 0.9);
  ctx.fill();
}
export function note(ctx, x, y, r) {
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.55, r * 0.42, -0.4, 0, TAU); ctx.fill();
  ctx.fillRect(x + r * 0.4, y - r * 1.6, Math.max(1, r * 0.22), r * 1.6);
  ctx.fillRect(x + r * 0.4, y - r * 1.6, r * 0.7, Math.max(1, r * 0.3));
}
// the torso outline for each body shape (units of H, origin at the feet)
function torsoPath(ctx, H, shape, wf, br) {
  ctx.beginPath();
  if (shape === 'robe') {
    ctx.moveTo(-0.2 * H * wf, -0.86 * H);
    ctx.quadraticCurveTo(-0.26 * H * br, -0.5 * H, -0.31 * H * wf, -0.07 * H);
    ctx.lineTo(0.31 * H * wf, -0.07 * H);
    ctx.quadraticCurveTo(0.26 * H * br, -0.5 * H, 0.2 * H * wf, -0.86 * H);
  } else if (shape === 'armor') {
    ctx.moveTo(-0.27 * H * wf, -0.84 * H);
    ctx.lineTo(-0.2 * H * wf, -0.52 * H);
    ctx.lineTo(-0.25 * H * wf, -0.3 * H);
    ctx.lineTo(0.25 * H * wf, -0.3 * H);
    ctx.lineTo(0.2 * H * wf, -0.52 * H);
    ctx.lineTo(0.27 * H * wf, -0.84 * H);
    ctx.quadraticCurveTo(0, -0.9 * H, -0.27 * H * wf, -0.84 * H);
  } else if (shape === 'coat') {
    ctx.moveTo(-0.2 * H * wf, -0.86 * H);
    ctx.quadraticCurveTo(-0.23 * H * br, -0.62 * H, -0.27 * H * wf, -0.2 * H);
    ctx.lineTo(0.27 * H * wf, -0.2 * H);
    ctx.quadraticCurveTo(0.23 * H * br, -0.62 * H, 0.2 * H * wf, -0.86 * H);
  } else {   // tunic
    ctx.moveTo(-0.19 * H * wf, -0.86 * H);
    ctx.quadraticCurveTo(-0.22 * H * br, -0.62 * H, -0.2 * H * wf, -0.3 * H);
    ctx.lineTo(0.2 * H * wf, -0.3 * H);
    ctx.quadraticCurveTo(0.22 * H * br, -0.62 * H, 0.19 * H * wf, -0.86 * H);
  }
  ctx.closePath();
}
export function personShadow(ctx, H, braced, overhead) {
  ctx.fillStyle = alpha(theme.shadeCol, 0.20);
  ctx.beginPath(); ctx.ellipse(0, 0, (braced ? 0.44 : 0.38) * H, (overhead ? 0.155 : 0.10) * H, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = alpha(theme.shadeCol, 0.16);
  ctx.beginPath(); ctx.ellipse(0, 0, 0.2 * H, (overhead ? 0.09 : 0.055) * H, 0, 0, TAU); ctx.fill();
}
export function drawPerson(ctx, sx, sy, s, p, t) {
  if (IW) return iwDrawPerson(ctx, sx, sy, s, p, t);   // Inkwell: picture-book folk (iw-people.js)
  // Storybook Ink: the figure (tool, hat and station included) is contoured; its ground shadow stays on the ground
  if (SB && !isInking()) {
    const Hs = (p.h || 1) * s, w = inkWidth(ctx, Hs);
    if (w > 0) {
      if (!p.noShadow) {
        const br = p.action === 'pick' || p.action === 'chop' || p.action === 'hammer';
        const ov = (p.top ?? (cam.view === 'top' && p.role !== 'hero')) && !p.sit;
        ctx.save(); ctx.translate(sx, sy); personShadow(ctx, Hs, br, ov); ctx.restore();
      }
      const ns = p.noShadow; p.noShadow = true;
      try { inked(ctx, sx - Hs * 1.1, sy - Hs * 1.8, sx + Hs * 1.1, sy + Hs * 0.25, w, (g) => drawPerson(g, sx, sy, s, p, t)); }
      finally { p.noShadow = ns; }
      return;
    }
  }
  personCols(p);
  const G = p._gear, shape = G.shape || 'tunic';
  const back = p.back, isBack = !!back, isOts = back === 'ots';
  const walk = p.moving ? Math.sin(p.phase) : 0;
  const idle = !p.moving && !p.action && !p.sit;
  const seed = p.seed || 0;
  const bob = p.sit ? 0 : p.moving ? Math.abs(Math.cos(p.phase)) * 0.06 : Math.sin(t * 1.6 + seed) * 0.015;
  const f = p.facing || 1;
  const H = (p.h || 1) * s;
  const wf = p._wf * (p.role === 'child' ? 1.08 : 1);
  const big = H >= 9.5, fine = H > 21;
  const braced = p.action === 'pick' || p.action === 'chop' || p.action === 'hammer';
  ctx.save();
  ctx.translate(sx, sy);
  const overhead = (p.top ?? (cam.view === 'top' && p.role !== 'hero')) && !p.sit;
  if (!p.noShadow) personShadow(ctx, H, braced, overhead);
  if (p.station && !p.moving && H > 9) drawStation(ctx, p, H, f);
  ctx.translate(0, -bob * H);
  // distinctive working posture by trade/action so miner, farmer, woodcutter, and smith read from silhouette
  const act = p.action ? Math.sin(p.actT * 9) : 0;
  let postureTilt = 0;
  if (p.action === 'pick') postureTilt = f * (0.14 + Math.max(0, act) * 0.11);
  else if (p.action === 'hoe') postureTilt = f * 0.16;
  else if (p.action === 'chop') postureTilt = f * (0.04 + act * 0.10);
  else if (p.action === 'hammer') postureTilt = f * (0.08 + Math.max(0, act) * 0.09);
  else if (p.role === 'miner' && (p.carry || p.moving)) postureTilt = f * 0.09;
  if (p.moving) ctx.rotate(isBack ? walk * 0.025 : f * 0.05 + walk * 0.03 + postureTilt);   // lean into the stride
  else if (postureTilt) ctx.rotate(postureTilt);
  if (fx.lean) ctx.rotate(fx.lean * (p.moving ? 1 : 0.7) + Math.sin(t * 5 + seed) * fx.lean * 0.18);   // a gale pushes everyone the same way, with a little stagger
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const lw = Math.max(1.3, 0.14 * H);
  const wave = p.greeting ?? (idle && p.role === 'townsfolk' ? Math.max(0, Math.sin(t * 0.37 + seed * 2.3) - 0.93) * 14 : 0);
  const armA = p.sit ? 0.08 + Math.sin(t * 1.5 + seed) * 0.03
    : p.action === 'pick' ? -1.65 + act * 1.25
    : p.action === 'chop' ? -1.45 + act * 1.15
    : p.action === 'hammer' ? -1.55 + act * 1.2
    : p.action === 'hoe' ? -0.58 + act * 0.55
    : p.action ? -1.2 + act * 1.0
    : p.moving ? walk * 0.5
    : p.role === 'miner' ? -0.32
    : 0.15 - wave * (2.4 + Math.sin(t * 14) * 0.35);
  const drawArm = (ax, ay, aRot, flip = f) => {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.scale(flip, 1);
    ctx.rotate(aRot);
    ctx.strokeStyle = p._arm; ctx.lineWidth = Math.max(1.4, 0.115 * H);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 0.28 * H); ctx.stroke();
    if (big) { ctx.strokeStyle = p._cuff; ctx.lineWidth = Math.max(1.4, 0.12 * H); ctx.beginPath(); ctx.moveTo(0, 0.22 * H); ctx.lineTo(0, 0.27 * H); ctx.stroke(); }
    ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(0, 0.3 * H, Math.max(1.1, 0.065 * H), 0, TAU); ctx.fill();   // the hand
    if (p.tool) { const ts = SB ? (H < 26 ? 1.55 : 1.22) : H < 26 ? 1.3 : 1.12; ctx.translate(0, 0.28 * H); ctx.scale(ts, ts); ctx.translate(0, -0.28 * H); }
    drawTool(ctx, p.tool, H);
    ctx.restore();
  };
  // In rear/OTS view, the arm extends forward on the far side of the torso
  if (isBack) {
    drawArm((isOts ? 0.24 : 0.21) * f * H * wf, -0.78 * H, armA * 0.6 - 0.18, f);
  }
  // legs + boots (a robe hides the legs; seated pose tucks knees forward)
  const bw = Math.max(1.35, 0.10 * H), bh = Math.max(0.85, (overhead ? 0.083 : 0.055) * H);
  if (p.sit) {
    if (shape !== 'robe') {
      ctx.strokeStyle = p._leg; ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-0.08 * H, -0.32 * H); ctx.quadraticCurveTo(f * 0.08 * H, -0.22 * H, f * 0.16 * H, -0.05 * H);
      ctx.moveTo(0.08 * H, -0.32 * H); ctx.quadraticCurveTo(f * 0.16 * H, -0.22 * H, f * 0.24 * H, -0.05 * H);
      ctx.stroke();
    }
    ctx.fillStyle = p._boot;
    ctx.beginPath();
    ctx.ellipse(f * 0.19 * H, -0.03 * H, bw, bh, 0, 0, TAU);
    ctx.ellipse(f * 0.28 * H, -0.03 * H, bw, bh, 0, 0, TAU);
    ctx.fill();
  } else {
    const spread = braced ? 0.15 * H : isBack ? walk * 0.06 * H : walk * 0.12 * H;
    const lx = (isBack ? -0.11 : braced ? -0.13 : -0.08) * H, rx = (isBack ? 0.11 : braced ? 0.13 : 0.08) * H;
    if (shape !== 'robe') {
      ctx.lineWidth = lw;
      for (const [hip, stride, far] of [[lx, braced ? -0.04 * H : spread, true], [rx, braced ? 0.06 * H : -spread, false]]) {
        const lift = (isBack ? Math.max(0, far ? walk : -walk) * 0.05 : 0) + (overhead && far ? 0.055 : 0);
        ctx.strokeStyle = far ? shade(p._leg, 0.16) : p._leg;
        ctx.beginPath();
        ctx.moveTo(hip, -0.36 * H);
        ctx.quadraticCurveTo(hip + stride * 0.32, -0.17 * H, hip + (isBack ? 0 : stride), -(0.05 + lift) * H);
        ctx.stroke();
      }
    }
    ctx.fillStyle = p._boot;
    const bxOff = isBack ? 0 : f * 0.03 * H;
    const sL = isBack ? 0 : (braced ? -0.04 * H : spread);
    const sR = isBack ? 0 : (braced ? 0.06 * H : -spread);
    ctx.beginPath();
    ctx.ellipse(lx + sL + bxOff, -(overhead ? 0.085 : 0.03) * H - (isBack ? Math.max(0, walk) * 0.04 * H : 0), bw, bh, 0, 0, TAU);
    ctx.ellipse(rx + sR + bxOff, -0.03 * H - (isBack ? Math.max(0, -walk) * 0.04 * H : 0), bw, bh, 0, 0, TAU);
    ctx.fill();
  }
  // things carried or worn at the back (drawn behind torso in side view; drawn on top of torso in rear view)
  if (!isBack && G.cape && big) {
    const sw = walk * 0.07 * H;
    ctx.fillStyle = G.cape === 'hero' ? p._cape : mixHex(p._cape, PAL.gold, 0.25);
    ctx.beginPath(); ctx.moveTo(-f * 0.1 * H, -0.84 * H);
    ctx.quadraticCurveTo(-f * (0.34 * H + sw), -0.55 * H, -f * (0.36 * H + sw * 1.5), -0.14 * H);
    ctx.lineTo(-f * 0.08 * H, -0.3 * H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = p._ol; ctx.lineWidth = 1; ctx.stroke();
  }
  if (!isBack && G.pack && big) {
    ctx.fillStyle = p._leather; ctx.beginPath(); ctx.roundRect(-f * 0.34 * H - 0.12 * H, -0.82 * H, 0.26 * H, 0.34 * H, 0.06 * H); ctx.fill();
    ctx.strokeStyle = alpha(PAL.woodDark, 0.8); ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.ellipse(-f * 0.34 * H, -0.86 * H, 0.14 * H, 0.05 * H, 0, 0, TAU); ctx.fill();   // bedroll
  }
  if (p.carry === 'log') {
    ctx.save(); ctx.translate(-f * 0.05 * H, -0.85 * H); ctx.rotate(-0.25 * f);
    ctx.fillStyle = PAL.wood; ctx.beginPath(); ctx.roundRect(-0.45 * H, -0.08 * H, 0.9 * H, 0.17 * H, 0.08 * H); ctx.fill();
    ctx.fillStyle = PAL.road; ctx.beginPath(); ctx.arc(0.45 * H * f, 0, 0.07 * H, 0, TAU); ctx.fill();
    ctx.restore();
  } else if (p.carry === 'sack') {
    ctx.fillStyle = PAL.plaster2; ctx.beginPath(); ctx.ellipse(-f * 0.2 * H, -0.82 * H, 0.2 * H, 0.25 * H, 0.3 * f, 0, TAU); ctx.fill();
    ctx.strokeStyle = alpha(PAL.stone2, 0.8); ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = p._leather; ctx.fillRect(-f * 0.2 * H - 0.07 * H, -1.04 * H, 0.14 * H, 0.05 * H);   // the tied neck
  } else if (p.carry === 'ore') {
    // miner's wooden ore hod overflowing with glinting mineral chunks
    ctx.save(); ctx.translate(-f * 0.24 * H, -0.84 * H); ctx.rotate(0.22 * f);
    ctx.fillStyle = PAL.wood2; ctx.beginPath(); ctx.roundRect(-0.15 * H, -0.18 * H, 0.30 * H, 0.32 * H, 0.05 * H); ctx.fill();
    ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = PAL.stone; ctx.beginPath(); ctx.arc(-0.05 * H, -0.20 * H, 0.085 * H, 0, TAU); ctx.arc(0.06 * H, -0.19 * H, 0.075 * H, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(0.0 * H, -0.26 * H, 0.055 * H, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // body (breathes a little while idle)
  const br = idle ? 1 + Math.sin(t * 2.1 + seed) * 0.025 : 1;
  torsoPath(ctx, H, shape, wf, br);
  ctx.fillStyle = p._c1; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = p._c2;
  if (isBack) ctx.fillRect(0.02 * H, -0.95 * H, 0.38 * H, 0.95 * H);
  else ctx.fillRect(f > 0 ? 0.03 * H : -0.4 * H, -0.95 * H, 0.37 * H, 0.95 * H);   // the side turned from the light
  if (isOts) {
    ctx.fillStyle = alpha('#fff2d4', 0.26);
    ctx.fillRect(f * 0.18 * H * wf, -0.92 * H, f * 0.14 * H, 0.88 * H);
  }
  ctx.restore();
  torsoPath(ctx, H, shape, wf, br);
  ctx.strokeStyle = p._ol; ctx.lineWidth = 1; ctx.stroke();
  // belt / apron / tabard, by profession, plus the cosmetic outfits
  const folkRole = p.role && !['guard', 'builder', 'visitor'].includes(p.role);
  const outfit = folkRole ? equipped('outfit') : 'default';
  const hem = shape === 'robe' ? -0.07 : shape === 'coat' ? -0.2 : -0.3;
  if (!isBack && G.apron && big) {
    const a = G.apron === 'leather' ? p._leather : G.apron === 'smock' ? PAL.cream : G.apron === 'green' ? mixHex(PAL.moss, PAL.cream, 0.35) : PAL.plaster2;
    ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(-0.13 * H, -0.74 * H); ctx.lineTo(0.13 * H, -0.74 * H); ctx.lineTo(0.17 * H, hem * H); ctx.lineTo(-0.17 * H, hem * H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha(shade(a, 0.5), 0.8); ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = shade(a, 0.4); ctx.lineWidth = Math.max(1, 0.025 * H); ctx.beginPath(); ctx.moveTo(-0.13 * H, -0.74 * H); ctx.lineTo(-0.17 * H, -0.86 * H); ctx.moveTo(0.13 * H, -0.74 * H); ctx.lineTo(0.17 * H, -0.86 * H); ctx.stroke();
    if (G.apron === 'smock') { ctx.fillStyle = PAL.coral; ctx.beginPath(); ctx.arc(-0.05 * H, -0.5 * H, 0.04 * H, 0, TAU); ctx.fill(); ctx.fillStyle = PAL.teal; ctx.beginPath(); ctx.arc(0.07 * H, -0.42 * H, 0.035 * H, 0, TAU); ctx.fill(); ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(0.02 * H, -0.62 * H, 0.03 * H, 0, TAU); ctx.fill(); }
    if (G.apron === 'leather') { ctx.fillStyle = alpha(PAL.ink, 0.3); ctx.beginPath(); ctx.arc(-0.04 * H, -0.45 * H, 0.05 * H, 0, TAU); ctx.fill(); }
  }
  if (!isBack && G.tabard && big) {
    const tc = G.tabard === 'gold' ? PAL.gold : PAL.cream;
    ctx.fillStyle = tc; ctx.beginPath(); ctx.moveTo(-0.09 * H, -0.86 * H); ctx.lineTo(0.09 * H, -0.86 * H); ctx.lineTo(0.1 * H, hem * H + 0.02 * H); ctx.lineTo(0, hem * H + 0.08 * H); ctx.lineTo(-0.1 * H, hem * H + 0.02 * H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha(shade(tc, 0.5), 0.8); ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = p._cl; ctx.beginPath(); ctx.moveTo(0, -0.7 * H); ctx.lineTo(0.05 * H, -0.58 * H); ctx.lineTo(0, -0.46 * H); ctx.lineTo(-0.05 * H, -0.58 * H); ctx.closePath(); ctx.fill();   // a little crest
  }
  if (!isBack && G.chain && big) {
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = Math.max(1, 0.035 * H);
    ctx.beginPath(); ctx.moveTo(-0.13 * H, -0.85 * H); ctx.quadraticCurveTo(0, -0.58 * H, 0.13 * H, -0.85 * H); ctx.stroke();
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(0, -0.65 * H, 0.04 * H, 0, TAU); ctx.fill();
  }
  if (!isBack && G.scroll && big && !p.moving) { ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.roundRect(-0.07 * H, -0.5 * H, 0.14 * H, 0.1 * H, 0.04 * H); ctx.fill(); ctx.strokeStyle = alpha(PAL.woodDark, 0.7); ctx.lineWidth = 1; ctx.stroke(); }
  if (!isBack && G.satchel && big) {
    ctx.strokeStyle = p._leather; ctx.lineWidth = Math.max(1, 0.04 * H); ctx.beginPath(); ctx.moveTo(f * 0.15 * H, -0.84 * H); ctx.lineTo(-f * 0.16 * H, -0.36 * H); ctx.stroke();
    ctx.fillStyle = p._leather; ctx.beginPath(); ctx.roundRect(-f * 0.26 * H - 0.07 * H, -0.42 * H, 0.16 * H, 0.14 * H, 0.03 * H); ctx.fill();
  }
  if (!isBack && G.pauldrons && big) {
    ctx.fillStyle = PAL.stone2; ctx.strokeStyle = alpha(PAL.stoneDark, 0.9); ctx.lineWidth = 1;
    for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(k * 0.27 * H * wf, -0.82 * H, 0.1 * H, 0.075 * H, k * 0.4, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = alpha(PAL.cream, 0.5); ctx.beginPath(); ctx.ellipse(-0.29 * H * wf, -0.84 * H, 0.04 * H, 0.025 * H, -0.4, 0, TAU); ctx.fill();
  }
  if (!isBack && G.mantle && big) { ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.ellipse(0, -0.86 * H, 0.26 * H, 0.06 * H, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = alpha(PAL.goldDark, 0.8); ctx.lineWidth = 1; ctx.stroke(); }
  // belt / sash
  if (shape !== 'robe' && big && !G.apron) {
    ctx.fillStyle = shape === 'armor' ? PAL.stoneDark : p._leather;
    ctx.fillRect(-0.2 * H * wf, -0.5 * H, 0.4 * H * wf, 0.05 * H);
    if (!isBack) { ctx.fillStyle = PAL.gold; ctx.fillRect(-0.025 * H, -0.505 * H, 0.05 * H, 0.06 * H); }
  } else if (shape === 'robe' && big) {
    ctx.fillStyle = p._trim; ctx.fillRect(-0.2 * H, -0.52 * H, 0.4 * H, 0.045 * H);
  }
  // a contrasting hem or collar: the colour that makes each person read
  if (p._cb && H > 16 && !G.tabard && !G.apron) { ctx.fillStyle = p._cb; ctx.fillRect(-0.2 * H * wf, hem * H - 0.06 * H, 0.4 * H * wf, 0.06 * H); }
  if (!isBack && outfit === 'artisan' && H > 14) {
    ctx.fillStyle = PAL.cream; ctx.fillRect(-0.14 * H, -0.76 * H, 0.28 * H, 0.42 * H);
    ctx.fillStyle = PAL.coral; ctx.fillRect(-0.16 * H, -0.86 * H, 0.32 * H, 0.07 * H);
  } else if (!isBack && outfit === 'festival' && H > 14) {
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.moveTo(-0.16 * H, -0.85 * H); ctx.lineTo(0.16 * H, -0.85 * H); ctx.lineTo(0, -0.68 * H); ctx.closePath(); ctx.fill();
  } else if (!isBack && outfit === 'sailor' && H > 14) {
    ctx.fillStyle = PAL.roofBlue; ctx.fillRect(-0.18 * H, -0.85 * H, 0.36 * H, 0.14 * H);
    ctx.fillStyle = PAL.cream; ctx.fillRect(-0.18 * H, -0.56 * H, 0.36 * H, 0.06 * H);
  } else if (!isBack && outfit === 'scholar' && H > 14) {
    ctx.fillStyle = PAL.lavender; ctx.fillRect(-0.08 * H, -0.85 * H, 0.16 * H, 0.5 * H);
  } else if (!isBack && outfit === 'royal' && H > 14) {
    ctx.fillStyle = PAL.gold; ctx.fillRect(-0.18 * H, -0.86 * H, 0.36 * H, 0.07 * H);
    ctx.fillRect(-0.2 * H, -0.36 * H, 0.4 * H, 0.05 * H);
  } else if (!isBack && outfit === 'harvest' && H > 14) {
    ctx.fillStyle = PAL.mustard; ctx.fillRect(-0.2 * H, -0.54 * H, 0.4 * H, 0.08 * H);
    ctx.fillStyle = mixHex(PAL.moss, PAL.cream, 0.3); ctx.fillRect(-0.15 * H, -0.86 * H, 0.3 * H, 0.1 * H);
    if (fine) { ctx.strokeStyle = PAL.gold; ctx.lineWidth = Math.max(1, 0.03 * H); ctx.beginPath(); ctx.moveTo(f * 0.2 * H, -0.5 * H); ctx.lineTo(f * 0.28 * H, -0.9 * H); ctx.stroke(); ctx.fillStyle = PAL.gold; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(f * (0.22 + i * 0.018) * H, (-0.62 - i * 0.07) * H, 0.022 * H, 0.04 * H, f * 0.5, 0, TAU); ctx.fill(); } }
  } else if (!isBack && outfit === 'stargazer' && H > 14) {
    ctx.fillStyle = '#3f3a78'; ctx.beginPath(); ctx.moveTo(-0.24 * H, -0.88 * H); ctx.lineTo(0.24 * H, -0.88 * H); ctx.lineTo(0.3 * H, -0.28 * H); ctx.lineTo(-0.3 * H, -0.28 * H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha('#161433', 0.9); ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#f4d878'; for (const [x, y] of [[-0.12, -0.74], [0.08, -0.62], [-0.04, -0.46], [0.16, -0.78], [-0.18, -0.52]]) star5(ctx, x * H, y * H, Math.max(1, 0.035 * H));
  } else if (!isBack && outfit === 'guildLivery' && H > 14) {
    ctx.fillStyle = '#b8604e'; ctx.beginPath(); ctx.moveTo(-0.1 * H, -0.86 * H); ctx.lineTo(0.1 * H, -0.86 * H); ctx.lineTo(0.12 * H, -0.3 * H); ctx.lineTo(0, -0.24 * H); ctx.lineTo(-0.12 * H, -0.3 * H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha('#6a2f26', 0.9); ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = PAL.gold; ctx.fillRect(-0.1 * H, -0.86 * H, 0.2 * H, 0.04 * H); ctx.beginPath(); ctx.arc(0, -0.58 * H, 0.05 * H, 0, TAU); ctx.fill();
  } else if (!isBack && outfit === 'explorer' && H > 14) {
    ctx.fillStyle = PAL.sage; ctx.beginPath(); ctx.moveTo(-0.19 * H, -0.86 * H); ctx.lineTo(0.19 * H, -0.86 * H); ctx.lineTo(0.24 * H, -0.44 * H); ctx.lineTo(-0.24 * H, -0.44 * H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.gold; ctx.fillRect(-0.17 * H, -0.58 * H, 0.34 * H, 0.06 * H);
  }
  // shield for guards: a broad heater with a crest, so a warden reads from across the road
  if (p.shield && !isBack) {
    const sc = pc(p.shield), sw = G.bigShield ? 1.25 : 1;
    ctx.fillStyle = sc; ctx.beginPath();
    ctx.moveTo(-f * 0.34 * H * sw, -0.78 * H); ctx.lineTo(-f * 0.06 * H, -0.78 * H); ctx.lineTo(-f * 0.08 * H, -0.42 * H); ctx.lineTo(-f * 0.2 * H, -0.3 * H); ctx.lineTo(-f * 0.34 * H * sw, -0.42 * H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha(PAL.stoneDark, 0.9); ctx.lineWidth = Math.max(1, 0.03 * H); ctx.stroke();
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.moveTo(-f * 0.2 * H, -0.72 * H); ctx.lineTo(-f * 0.13 * H, -0.58 * H); ctx.lineTo(-f * 0.2 * H, -0.44 * H); ctx.lineTo(-f * 0.27 * H * sw, -0.58 * H); ctx.closePath(); ctx.fill();
  }
  // back-worn gear rendered ON TOP of the back of the torso when seen from behind
  if (isBack && big) {
    if (G.cape) {
      const sw = walk * 0.06 * H + Math.sin(t * 2.2 + seed) * 0.015 * H;
      const capeCol = G.cape === 'hero' ? p._cape : mixHex(p._cape, PAL.gold, 0.25);
      ctx.fillStyle = capeCol;
      ctx.beginPath();
      ctx.moveTo(-0.22 * H * wf, -0.86 * H);
      ctx.lineTo(0.22 * H * wf, -0.86 * H);
      ctx.quadraticCurveTo(0.29 * H * wf + sw, -0.5 * H, 0.26 * H * wf + sw * 1.4, -0.14 * H);
      ctx.quadraticCurveTo(sw * 0.6, -0.1 * H, -0.26 * H * wf + sw * 1.2, -0.16 * H);
      ctx.quadraticCurveTo(-0.29 * H * wf + sw * 0.5, -0.5 * H, -0.22 * H * wf, -0.86 * H);
      ctx.closePath(); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = alpha(shade(capeCol, 0.32), 0.45);
      ctx.fillRect(0.02 * H + sw * 0.6, -0.88 * H, 0.34 * H, 0.8 * H);
      ctx.fillStyle = alpha(tint(capeCol, 0.3), 0.35);
      ctx.fillRect(-0.28 * H, -0.86 * H, 0.14 * H, 0.72 * H);
      ctx.restore();
      ctx.strokeStyle = p._ol; ctx.lineWidth = 1; ctx.stroke();
    }
    if (G.pauldrons) {
      ctx.fillStyle = PAL.stone2; ctx.strokeStyle = alpha(PAL.stoneDark, 0.9); ctx.lineWidth = 1;
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(k * 0.25 * H * wf, -0.82 * H, 0.11 * H, 0.08 * H, k * 0.35, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = alpha(PAL.cream, 0.5); ctx.beginPath(); ctx.ellipse(-0.26 * H * wf, -0.84 * H, 0.04 * H, 0.025 * H, -0.35, 0, TAU); ctx.fill();
    }
    if (G.scarf) {
      const fl = Math.sin(t * 4.5 + seed) * 0.025 * H + (p.moving ? 0.04 * H : 0);
      ctx.fillStyle = PAL.coral;
      ctx.beginPath(); ctx.ellipse(0, -0.86 * H, 0.19 * H * wf, 0.06 * H, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = PAL.coral; ctx.lineWidth = Math.max(1.6, 0.075 * H);
      ctx.beginPath(); ctx.moveTo(-0.04 * H, -0.83 * H); ctx.quadraticCurveTo(-0.12 * H, -0.68 * H, -0.18 * H - fl, -0.54 * H + fl * 0.4); ctx.stroke();
    }
    if (G.pack) {
      ctx.strokeStyle = p._leather; ctx.lineWidth = Math.max(1.2, 0.045 * H);
      ctx.beginPath(); ctx.moveTo(-0.15 * H, -0.84 * H); ctx.lineTo(-0.17 * H, -0.45 * H); ctx.moveTo(0.15 * H, -0.84 * H); ctx.lineTo(0.17 * H, -0.45 * H); ctx.stroke();
      ctx.fillStyle = p._leather; ctx.beginPath(); ctx.roundRect(-0.16 * H, -0.78 * H, 0.32 * H, 0.36 * H, 0.06 * H); ctx.fill();
      ctx.strokeStyle = alpha(PAL.woodDark, 0.8); ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = shade(p._leather, 0.2); ctx.beginPath(); ctx.roundRect(-0.15 * H, -0.78 * H, 0.3 * H, 0.14 * H, 0.05 * H); ctx.fill();
      ctx.fillStyle = PAL.gold; ctx.fillRect(-0.025 * H, -0.67 * H, 0.05 * H, 0.05 * H);
      ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.ellipse(0, -0.82 * H, 0.17 * H, 0.055 * H, 0, 0, TAU); ctx.fill();   // bedroll
      ctx.strokeStyle = alpha(PAL.stone2, 0.7); ctx.lineWidth = 1; ctx.stroke();
    }
  }
  // neck, then the arm and what it holds (idle townsfolk give the odd little wave)
  ctx.fillStyle = p.skin; ctx.fillRect(-0.045 * H, -0.9 * H, 0.09 * H, 0.08 * H);
  if (!isBack) {
    drawArm(f * 0.14 * H * wf, -0.78 * H, armA, f);
    if (G.scarf && big) {   // a long scarf that streams behind
      const fl = Math.sin(t * 5 + seed) * 0.03 * H + (p.moving ? 0.07 * H : 0);
      ctx.strokeStyle = PAL.coral; ctx.lineWidth = Math.max(1.4, 0.07 * H);
      ctx.beginPath(); ctx.moveTo(-f * 0.08 * H, -0.86 * H); ctx.quadraticCurveTo(-f * 0.2 * H, -0.8 * H, -f * (0.28 * H + fl), -0.7 * H - fl); ctx.stroke();
    }
  }
  // head (tilts while idle, as if looking about)
  const tilt = isBack ? (p.moving ? walk * 0.02 : 0) : (p.glance != null ? p.glance * 0.1 : idle ? Math.sin(t * 0.6 + seed * 1.7) * 0.09 : 0);
  const hy = -1.0 * H, r = 0.17 * H;
  ctx.save();
  ctx.translate(0, hy + 0.15 * H); ctx.rotate(tilt);
  if (SB && H < 26) ctx.scale(1.16, 1.16);   // Storybook Ink: a slightly larger head (and hat) so faces carry at dock size
  ctx.translate(0, -hy - 0.15 * H);
  const hs = p._hs, hairC = p.hair || PAL.wood2, hairstyle = p.role === 'child' ? 0 : hs;
  if (big && !isBack) {   // hair behind the head
    ctx.fillStyle = hairC;
    if (hairstyle === 1) { ctx.beginPath(); ctx.roundRect(-r * 1.08, hy - r * 0.6, r * 2.16, r * 2.3, r * 0.7); ctx.fill(); }
    else if (hairstyle === 2) { ctx.beginPath(); ctx.arc(-f * r * 0.3, hy - r * 1.25, r * 0.55, 0, TAU); ctx.fill(); }
    else if (hairstyle === 3) { ctx.beginPath(); ctx.roundRect(-r * 1.05, hy - r * 0.5, r * 2.1, r * 1.5, r * 0.6); ctx.fill(); }
  }
  if (!isBack) {
    ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(0, hy, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = p._sk; ctx.lineWidth = 1; ctx.stroke();
    if (fine) {   // ear + a soft jaw shade
      ctx.fillStyle = p._skShade; ctx.beginPath(); ctx.ellipse(-f * r * 0.1, hy + r * 0.62, r * 0.7, r * 0.34, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = p.skin; ctx.beginPath(); ctx.ellipse(-f * r * 0.98, hy + r * 0.12, r * 0.17, r * 0.24, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
  } else {
    // seen from behind: back of head, matching hairstyle + subtle ear / OTS cheek sliver
    if (isOts) {
      ctx.fillStyle = p.skin;
      ctx.beginPath(); ctx.ellipse(f * r * 0.74, hy + r * 0.18, r * 0.42, r * 0.62, 0.18 * f, 0, TAU); ctx.fill();
      ctx.strokeStyle = p._sk; ctx.lineWidth = 1; ctx.stroke();
    } else if (fine) {
      ctx.fillStyle = p.skin;
      ctx.beginPath(); ctx.ellipse(-r * 0.98, hy + r * 0.14, r * 0.15, r * 0.22, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.98, hy + r * 0.14, r * 0.15, r * 0.22, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = hairC;
    if (hairstyle === 1) {
      ctx.beginPath(); ctx.roundRect(-r * 1.1, hy - r * 0.72, r * 2.2, r * 2.4, r * 0.75); ctx.fill();
    } else if (hairstyle === 3) {
      ctx.beginPath(); ctx.roundRect(-r * 1.06, hy - r * 0.65, r * 2.12, r * 1.65, r * 0.65); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, hy, r * 1.04, 0, TAU); ctx.fill();
    if (hairstyle === 2) {
      ctx.beginPath(); ctx.arc(0, hy - r * 1.18, r * 0.52, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = alpha('#fff8e8', 0.16);
    ctx.beginPath(); ctx.ellipse(-r * 0.34, hy - r * 0.36, r * 0.34, r * 0.18, -0.45, 0, TAU); ctx.fill();
    ctx.fillStyle = alpha(shade(hairC, 0.35), 0.28);
    ctx.beginPath(); ctx.arc(r * 0.22, hy + r * 0.22, r * 0.78, -0.4, Math.PI * 0.7); ctx.fill();
  }
  drawHat(ctx, p, H, hy, f);
  if (H > (SB ? 8.5 : 14) && !isBack) {
    // eyes: blink every few seconds, glance about while idle
    const blink = ((t + seed * 1.37) % 4.3) < 0.13;
    const look = p.glance != null ? p.glance * 0.029 * H : idle ? Math.round(Math.sin(t * 0.45 + seed) * 1.2) * 0.025 * H : 0;
    const ew = Math.max(1, 0.034 * H), eh = blink ? Math.max(0.6, 0.012 * H) : Math.max(1.1, 0.05 * H);
    const ey = hy - 0.01 * H + (blink ? 0.02 * H : 0);
    // acting: an emotion changes the eyes, the brows and the mouth (used by the expedition's close-ups)
    const emo = p.emote, awe = emo === 'awe';
    ctx.fillStyle = PAL.ink;
    if (emo === 'joy') {   // eyes closed in a smile
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = Math.max(1, 0.026 * H); ctx.lineCap = 'round';
      for (const dx of H > 20 ? [0, -f * 0.1 * H] : [0]) { ctx.beginPath(); ctx.arc(f * 0.06 * H + look + dx + ew / 2, ey + eh * 0.9, 0.032 * H, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    } else {
      const eh2 = awe ? eh * 1.7 : eh, ew2 = awe ? ew * 1.3 : ew;
      ctx.fillRect(f * 0.06 * H - 0.6 + look, ey - (eh2 - eh) / 2, ew2, eh2);
      if (H > 20) ctx.fillRect(f * 0.06 * H - 0.6 + look - f * 0.1 * H, ey - (eh2 - eh) / 2, ew2, eh2);
    }
    if (fine) {   // brows, nose, a small mouth
      ctx.strokeStyle = alpha(shade(hairC, 0.2), 0.85); ctx.lineWidth = Math.max(1, 0.022 * H);
      const bIn = emo === 'worry' ? -0.035 * H : emo === 'determined' || emo === 'shout' ? 0.03 * H : awe ? -0.03 * H : 0, bOut = emo === 'worry' ? 0.02 * H : emo === 'determined' || emo === 'shout' ? -0.012 * H : awe ? -0.03 * H : 0;
      ctx.beginPath(); ctx.moveTo(f * 0.03 * H, ey - 0.06 * H + bIn); ctx.lineTo(f * 0.09 * H, ey - 0.07 * H + bOut + (p.mood === 'busy' ? 0.03 * H : 0)); ctx.moveTo(-f * 0.06 * H, ey - 0.07 * H + bOut); ctx.lineTo(-f * 0.13 * H, ey - 0.06 * H + bIn); ctx.stroke();
      ctx.fillStyle = p._skShade; ctx.beginPath(); ctx.ellipse(f * 0.115 * H, hy + 0.045 * H, 0.026 * H, 0.03 * H, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = alpha(PAL.ink, 0.6); ctx.lineWidth = Math.max(1, 0.02 * H);
      const mo = f * 0.065 * H, my = hy + 0.1 * H;
      if (p.speaking || emo === 'shout') { ctx.fillStyle = '#7b3a3a'; ctx.beginPath(); ctx.ellipse(mo, my, 0.032 * H, (emo === 'shout' ? 0.05 : 0.012 + Math.abs(Math.sin(t * 11 + seed)) * 0.034) * H, 0, 0, TAU); ctx.fill(); }
      else if (awe) { ctx.fillStyle = '#7b3a3a'; ctx.beginPath(); ctx.ellipse(mo, my + 0.01 * H, 0.026 * H, 0.034 * H, 0, 0, TAU); ctx.fill(); }
      else if (emo === 'joy') { ctx.fillStyle = '#7b3a3a'; ctx.beginPath(); ctx.arc(mo, my - 0.01 * H, 0.05 * H, 0.15, Math.PI - 0.15); ctx.closePath(); ctx.fill(); }
      else if (emo === 'worry') { ctx.beginPath(); ctx.moveTo(f * 0.03 * H, my + 0.01 * H); ctx.quadraticCurveTo(f * 0.06 * H, my - 0.025 * H, f * 0.095 * H, my + 0.01 * H); ctx.stroke(); }
      else if (emo === 'determined') { ctx.beginPath(); ctx.moveTo(f * 0.035 * H, my); ctx.lineTo(f * 0.095 * H, my); ctx.stroke(); }
      else { ctx.beginPath(); ctx.moveTo(f * 0.03 * H, hy + 0.095 * H); ctx.quadraticCurveTo(f * 0.06 * H, hy + 0.115 * H + (p.mood === 'busy' ? -0.025 * H : 0), f * 0.095 * H, hy + 0.09 * H); ctx.stroke(); }
    }
  }
  if (H > (SB ? 11 : 18) && !isBack) { ctx.fillStyle = p._cheek; ctx.beginPath(); ctx.arc(f * 0.09 * H, hy + 0.06 * H, 0.045 * H, 0, TAU); ctx.fill(); }
  if (p._beard && fine && !isBack) {   // moustache or beard over the lower face
    ctx.fillStyle = p._beardC;
    if (p._beard === 2) { ctx.beginPath(); ctx.moveTo(-r * 0.95, hy + r * 0.1); ctx.quadraticCurveTo(-r * 0.9, hy + r * 1.45, f * r * 0.2, hy + r * 1.45); ctx.quadraticCurveTo(r * 0.95, hy + r * 1.2, r * 0.95, hy + r * 0.1); ctx.quadraticCurveTo(0, hy + r * 0.55, -r * 0.95, hy + r * 0.1); ctx.fill(); }
    else { ctx.beginPath(); ctx.ellipse(f * 0.07 * H, hy + 0.075 * H, 0.085 * H, 0.03 * H, 0, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
  // how the working citizen feels: a bead of sweat when the app strains, a drifting z when it rests
  if (p.mood && H > 12) {
    if (p.mood === 'busy') {
      const ph = (t * 1.3 + seed) % 1;
      ctx.fillStyle = 'rgba(160,200,224,' + (0.9 * (1 - ph)).toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(-f * 0.24 * H, hy - 0.06 * H + ph * 0.3 * H, 0.035 * H, 0.055 * H, 0, 0, TAU); ctx.fill();
    } else if (idle) {
      const ph = (t * 0.4 + seed) % 1;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.7;
      ctx.fillStyle = PAL.ink; ctx.font = `600 ${Math.round(0.3 * H)}px Georgia, serif`;
      ctx.fillText('z', f * 0.18 * H + ph * 0.18 * H, hy - 0.25 * H - ph * 0.3 * H);
      ctx.globalAlpha = 1;
    }
  }
  // a little heart or tune now and then
  if (idle && p.glance == null && H > 11 && p.role === 'townsfolk') {
    const ph = (t * 0.07 + seed * 0.618) % 1;
    if (ph < 0.045) {
      const u = ph / 0.045;
      ctx.globalAlpha = Math.min(1, (1 - u) * 2.5);
      const ey = hy - 0.45 * H - u * 0.35 * H, rr = Math.max(1.6, 0.09 * H);
      if ((seed | 0) % 2) { ctx.fillStyle = PAL.rose; heart(ctx, f * 0.1 * H, ey, rr); }
      else { ctx.fillStyle = PAL.lavender; note(ctx, f * 0.1 * H, ey, rr); }
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}
// a workplace prop that stands beside a working citizen: lectern, easel, training dummy, anvil, crates
export function drawStation(ctx, p, H, f) {
  const k = p.station, hit = p.hit > 0 ? Math.sin(p.hit * 30) * 0.12 : 0;
  ctx.save(); ctx.translate(f * 0.66 * H, 0); ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, 0.05 * H);
  if (k === 'desk') {
    ctx.strokeStyle = PAL.wood2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -0.58 * H); ctx.stroke();
    ctx.fillStyle = PAL.wood; ctx.beginPath(); ctx.moveTo(-0.2 * H, -0.56 * H); ctx.lineTo(0.2 * H, -0.62 * H); ctx.lineTo(0.2 * H, -0.7 * H); ctx.lineTo(-0.2 * H, -0.64 * H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.moveTo(-0.16 * H, -0.65 * H); ctx.lineTo(0.16 * H, -0.7 * H); ctx.lineTo(0.16 * H, -0.8 * H); ctx.lineTo(-0.16 * H, -0.75 * H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.stone2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -0.68 * H); ctx.lineTo(0, -0.78 * H); ctx.stroke();
  } else if (k === 'easel') {
    ctx.strokeStyle = PAL.wood2; ctx.beginPath(); ctx.moveTo(-0.2 * H, 0); ctx.lineTo(-0.02 * H, -0.85 * H); ctx.moveTo(0.2 * H, 0); ctx.lineTo(0.02 * H, -0.85 * H); ctx.moveTo(0, 0); ctx.lineTo(0, -0.5 * H); ctx.stroke();
    ctx.fillStyle = PAL.cream; ctx.fillRect(-0.2 * H, -0.95 * H, 0.4 * H, 0.42 * H);
    ctx.strokeStyle = PAL.wood; ctx.lineWidth = 1; ctx.strokeRect(-0.2 * H, -0.95 * H, 0.4 * H, 0.42 * H);
    const cols = [PAL.teal, PAL.rose, PAL.gold, PAL.lavender, PAL.sage], sd = (p.seed || 0) | 0;
    for (let i = 0; i < 5; i++) { ctx.fillStyle = cols[(i + sd) % 5]; ctx.beginPath(); ctx.ellipse(-0.12 * H + i * 0.06 * H, -0.84 * H + ((i * 7 + sd) % 5) * 0.05 * H, 0.05 * H, 0.035 * H, i, 0, TAU); ctx.fill(); }
  } else if (k === 'dummy') {
    ctx.translate(0, 0); ctx.rotate(hit);
    ctx.strokeStyle = PAL.wood2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -0.9 * H); ctx.moveTo(-0.22 * H, -0.62 * H); ctx.lineTo(0.22 * H, -0.62 * H); ctx.stroke();
    ctx.fillStyle = PAL.plaster2; ctx.beginPath(); ctx.arc(0, -1.0 * H, 0.1 * H, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.wheat; ctx.fillRect(-0.12 * H, -0.7 * H, 0.24 * H, 0.3 * H);
  } else if (k === 'anvil') {
    // oak block stump + horned forged iron anvil + glowing heated bar
    ctx.fillStyle = PAL.wood2; ctx.fillRect(-0.13 * H, -0.24 * H, 0.26 * H, 0.24 * H);
    ctx.fillStyle = shade(PAL.woodDark, 0.2); ctx.fillRect(0.02 * H, -0.24 * H, 0.11 * H, 0.24 * H);
    ctx.fillStyle = PAL.stoneDark;
    ctx.beginPath(); ctx.moveTo(-0.22 * H, -0.34 * H); ctx.lineTo(0.24 * H, -0.34 * H); ctx.lineTo(0.16 * H, -0.22 * H); ctx.lineTo(-0.14 * H, -0.22 * H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = alpha(PAL.cream, 0.4); ctx.fillRect(-0.14 * H, -0.35 * H, 0.28 * H, 0.03 * H);
    ctx.fillStyle = PAL.emberHot; ctx.fillRect(-0.08 * H, -0.38 * H, 0.14 * H, 0.035 * H);
  } else if (k === 'crate') {
    ctx.fillStyle = PAL.wood; ctx.fillRect(-0.14 * H, -0.26 * H, 0.28 * H, 0.26 * H);
    ctx.fillStyle = shade(PAL.wood, 0.25); ctx.fillRect(0.02 * H, -0.26 * H, 0.12 * H, 0.26 * H);
    ctx.fillStyle = PAL.wood2; ctx.fillRect(-0.1 * H, -0.48 * H, 0.2 * H, 0.22 * H);
    ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1; ctx.strokeRect(-0.14 * H, -0.26 * H, 0.28 * H, 0.26 * H);
  }
  ctx.restore();
}
export function drawTool(ctx, tool, H) {
  if (!tool) return;
  ctx.lineWidth = Math.max(1, 0.06 * H);
  if (tool === 'axe' || tool === 'pick' || tool === 'hoe' || tool === 'hammer') {
    ctx.strokeStyle = PAL.wood2; ctx.beginPath(); ctx.moveTo(0, 0.24 * H); ctx.lineTo(0, 0.78 * H); ctx.stroke();
    ctx.fillStyle = PAL.stoneDark;
    ctx.beginPath();
    if (tool === 'axe') {
      ctx.moveTo(0, 0.56 * H); ctx.quadraticCurveTo(0.24 * H, 0.60 * H, 0.22 * H, 0.84 * H); ctx.lineTo(0, 0.74 * H);
    } else if (tool === 'pick') {
      // curved twin-pointed pickaxe silhouette (sharp spike + mattock blade)
      ctx.moveTo(-0.26 * H, 0.62 * H); ctx.quadraticCurveTo(0, 0.85 * H, 0.26 * H, 0.62 * H);
      ctx.lineTo(0.21 * H, 0.72 * H); ctx.quadraticCurveTo(0, 0.79 * H, -0.21 * H, 0.70 * H);
    } else if (tool === 'hammer') {
      ctx.rect(-0.11 * H, 0.64 * H, 0.22 * H, 0.14 * H);
    } else {
      ctx.moveTo(0, 0.73 * H); ctx.lineTo(0.20 * H, 0.73 * H); ctx.lineTo(0.20 * H, 0.83 * H); ctx.lineTo(0, 0.78 * H);
    }
    ctx.closePath(); ctx.fill();
    // crisp pale sunlit metal bevel so tools read at 10-14 px/unit
    ctx.strokeStyle = alpha(PAL.cream, 0.65); ctx.lineWidth = Math.max(0.8, 0.025 * H);
    ctx.beginPath();
    if (tool === 'axe') { ctx.moveTo(0.18 * H, 0.64 * H); ctx.lineTo(0.21 * H, 0.82 * H); }
    else if (tool === 'pick') { ctx.moveTo(-0.22 * H, 0.64 * H); ctx.quadraticCurveTo(0, 0.80 * H, 0.22 * H, 0.64 * H); }
    else if (tool === 'hammer') { ctx.moveTo(-0.10 * H, 0.65 * H); ctx.lineTo(0.10 * H, 0.65 * H); }
    else { ctx.moveTo(0.02 * H, 0.74 * H); ctx.lineTo(0.19 * H, 0.74 * H); }
    ctx.stroke();
  } else if (tool === 'spear') {
    ctx.strokeStyle = PAL.wood2; ctx.beginPath(); ctx.moveTo(0, -0.4 * H); ctx.lineTo(0, 0.6 * H); ctx.stroke();
    ctx.fillStyle = PAL.stone; ctx.beginPath(); ctx.moveTo(-0.055 * H, -0.38 * H); ctx.lineTo(0, -0.64 * H); ctx.lineTo(0.055 * H, -0.38 * H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = alpha(PAL.cream, 0.65); ctx.beginPath(); ctx.moveTo(-0.04 * H, -0.40 * H); ctx.lineTo(0, -0.62 * H); ctx.lineTo(0, -0.40 * H); ctx.closePath(); ctx.fill();
  } else if (tool === 'sword') {
    ctx.strokeStyle = PAL.stone; ctx.lineWidth = Math.max(1.2, 0.07 * H); ctx.beginPath(); ctx.moveTo(0, 0.3 * H); ctx.lineTo(0, 0.8 * H); ctx.stroke();
    ctx.strokeStyle = PAL.gold; ctx.beginPath(); ctx.moveTo(-0.08 * H, 0.32 * H); ctx.lineTo(0.08 * H, 0.32 * H); ctx.stroke();
  } else if (tool === 'lantern') {
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0.28 * H); ctx.lineTo(0, 0.36 * H); ctx.stroke();
    ctx.fillStyle = PAL.emberHot; ctx.beginPath(); ctx.roundRect(-0.065 * H, 0.36 * H, 0.13 * H, 0.16 * H, 0.03 * H); ctx.fill();
    ctx.fillStyle = PAL.stoneDark; ctx.fillRect(-0.075 * H, 0.34 * H, 0.15 * H, 0.035 * H); ctx.fillRect(-0.075 * H, 0.50 * H, 0.15 * H, 0.03 * H);
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.arc(0, 0.43 * H, Math.max(0.8, 0.03 * H), 0, TAU); ctx.fill();
  } else if (tool === 'staff') {
    ctx.strokeStyle = PAL.wood; ctx.beginPath(); ctx.moveTo(0, -0.3 * H); ctx.lineTo(0, 0.7 * H); ctx.stroke();
    ctx.fillStyle = PAL.core; ctx.beginPath(); ctx.arc(0, -0.35 * H, 0.07 * H, 0, TAU); ctx.fill();
  } else if (tool === 'bow') {
    ctx.strokeStyle = PAL.wood2; ctx.beginPath(); ctx.arc(0.1 * H, 0.35 * H, 0.3 * H, -1.2, 1.2); ctx.stroke();
  } else if (tool === 'cane') {
    ctx.strokeStyle = PAL.wood; ctx.beginPath(); ctx.moveTo(0.02 * H, 0.26 * H); ctx.lineTo(0.06 * H, 0.98 * H); ctx.stroke();
    ctx.beginPath(); ctx.arc(-0.02 * H, 0.26 * H, 0.05 * H, Math.PI, 0); ctx.stroke();
  } else if (tool === 'quill') {
    ctx.strokeStyle = PAL.cream; ctx.lineWidth = Math.max(1, 0.05 * H); ctx.beginPath(); ctx.moveTo(0, 0.3 * H); ctx.lineTo(0.14 * H, 0.62 * H); ctx.stroke();
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.ellipse(0.04 * H, 0.38 * H, 0.05 * H, 0.14 * H, -0.4, 0, TAU); ctx.fill();
  } else if (tool === 'lute') {
    ctx.strokeStyle = PAL.wood2; ctx.lineWidth = Math.max(1, 0.05 * H); ctx.beginPath(); ctx.moveTo(-0.02 * H, 0.1 * H); ctx.lineTo(0.2 * H, 0.46 * H); ctx.stroke();
    ctx.fillStyle = PAL.wood; ctx.beginPath(); ctx.ellipse(0.02 * H, 0.5 * H, 0.13 * H, 0.17 * H, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.woodDark; ctx.beginPath(); ctx.arc(0.02 * H, 0.5 * H, 0.04 * H, 0, TAU); ctx.fill();
  } else if (tool === 'horn') {
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.moveTo(0, 0.34 * H); ctx.lineTo(0.3 * H, 0.2 * H); ctx.lineTo(0.3 * H, 0.46 * H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = 1; ctx.stroke();
  } else if (tool === 'brush') {
    ctx.strokeStyle = PAL.wood2; ctx.lineWidth = Math.max(1, 0.045 * H); ctx.beginPath(); ctx.moveTo(0, 0.3 * H); ctx.lineTo(0.06 * H, 0.66 * H); ctx.stroke();
    ctx.fillStyle = PAL.coral; ctx.beginPath(); ctx.ellipse(0.07 * H, 0.7 * H, 0.04 * H, 0.08 * H, 0.15, 0, TAU); ctx.fill();
  } else if (tool === 'keys') {
    ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = Math.max(1, 0.04 * H); ctx.beginPath(); ctx.arc(0, 0.4 * H, 0.07 * H, 0, TAU); ctx.stroke();
    ctx.fillStyle = PAL.gold; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc((i - 1) * 0.07 * H, 0.56 * H, 0.04 * H, 0, TAU); ctx.fill(); }
  } else if (tool === 'ledger') {
    ctx.fillStyle = PAL.cream; ctx.fillRect(-0.02 * H, 0.32 * H, 0.2 * H, 0.26 * H);
    ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1; ctx.strokeRect(-0.02 * H, 0.32 * H, 0.2 * H, 0.26 * H);
    ctx.fillStyle = PAL.coral; ctx.fillRect(-0.02 * H, 0.32 * H, 0.04 * H, 0.26 * H);
  } else if (tool === 'can') {
    ctx.fillStyle = PAL.sky; ctx.beginPath(); ctx.roundRect(-0.07 * H, 0.38 * H, 0.15 * H, 0.14 * H, 0.03 * H); ctx.fill();
    ctx.strokeStyle = PAL.stone2; ctx.lineWidth = Math.max(1, 0.03 * H); ctx.beginPath(); ctx.moveTo(0.08 * H, 0.44 * H); ctx.lineTo(0.2 * H, 0.38 * H); ctx.stroke();
  } else if (tool === 'flag') {
    ctx.strokeStyle = PAL.wood2; ctx.beginPath(); ctx.moveTo(0, -0.5 * H); ctx.lineTo(0, 0.6 * H); ctx.stroke();
    ctx.fillStyle = PAL.sky; ctx.fillRect(0, -0.5 * H, 0.3 * H, 0.2 * H);
  }
}
export function drawHat(ctx, p, H, hy, f) {
  const r = 0.17 * H;
  const folkRole = p.role && !['guard', 'builder', 'visitor'].includes(p.role);
  const hairStyle = folkRole ? equipped('hair') : 'default';
  const isBack = !!p.back, isOts = p.back === 'ots';
  const hb = isBack ? (isOts ? f * 0.25 : 0) : f;
  if (!isBack) {
    ctx.fillStyle = p.hair || PAL.wood2;
    ctx.beginPath(); ctx.arc(0, hy - 0.02 * H, r * 1.02, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  }
  if (hairStyle === 'braids' && H > 14) {
    ctx.fillStyle = p.hair || PAL.wood2;
    ctx.beginPath(); ctx.ellipse(-r * 0.9, hy + r * 0.55, r * 0.25, r * 0.72, 0.15, 0, TAU); ctx.ellipse(r * 0.9, hy + r * 0.55, r * 0.25, r * 0.72, -0.15, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.rose; ctx.beginPath(); ctx.arc(-r * 0.85, hy + r * 0.9, r * 0.2, 0, TAU); ctx.arc(r * 0.85, hy + r * 0.9, r * 0.2, 0, TAU); ctx.fill();
  } else if (hairStyle === 'bobCurls' && H > 14) {
    ctx.fillStyle = p.hair || PAL.wood2;
    ctx.beginPath(); ctx.arc(-r * 0.82, hy + r * 0.1, r * 0.42, 0, TAU); ctx.arc(r * 0.82, hy + r * 0.1, r * 0.42, 0, TAU); ctx.fill();
  } else if (hairStyle === 'topknot' && H > 14) {
    ctx.fillStyle = p.hair || PAL.wood2;
    ctx.beginPath(); ctx.arc(0, hy - r * 1.15, r * 0.46, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.coral; ctx.beginPath(); ctx.arc(r * 0.38, hy - r * 1.15, r * 0.18, 0, TAU); ctx.fill();
  } else if (hairStyle === 'flowerCrown' && H > 14) {
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = [PAL.rose, PAL.cream, PAL.gold, PAL.lavender, PAL.coral][i + 2];
      ctx.beginPath(); ctx.arc(i * r * 0.44, hy - r * 0.75 + Math.abs(i) * r * 0.08, r * 0.22, 0, TAU); ctx.fill();
    }
  } else if (hairStyle === 'laurel' && H > 14) {
    ctx.fillStyle = '#6f9a5c';
    for (let i = -3; i <= 3; i++) { ctx.save(); ctx.translate(i * r * 0.4, hy - r * 0.78 + Math.abs(i) * r * 0.2); ctx.rotate(i * 0.35); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.26, r * 0.12, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = PAL.gold; for (let i = -2; i <= 2; i += 2) { ctx.beginPath(); ctx.arc(i * r * 0.4, hy - r * 0.9 + Math.abs(i) * r * 0.2, r * 0.07, 0, TAU); ctx.fill(); }
  } else if (hairStyle === 'starPins' && H > 14) {
    ctx.fillStyle = PAL.gold; star5(ctx, -f * r * 0.5, hy - r * 0.7, r * 0.3); star5(ctx, f * r * 0.15, hy - r * 0.98, r * 0.22);
  } else if (hairStyle === 'hats' && p.hat === 'none' && H > 14) {
    ctx.fillStyle = (p.seed || 0) % 2 ? PAL.teal : PAL.mustard;
    ctx.beginPath(); ctx.ellipse(hb * r * 0.15, hy - r * 0.8, r * 1.15, r * 0.42, -0.2 * hb, 0, TAU); ctx.fill();
  }
  if (p.hat === 'straw') {
    ctx.fillStyle = shade(PAL.mustard, 0.14); ctx.beginPath(); ctx.ellipse(0, hy - r * 0.56, r * 1.72, r * 0.36, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.mustard; ctx.beginPath(); ctx.ellipse(0, hy - r * 0.60, r * 1.66, r * 0.32, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, hy - r * 0.88, r * 0.82, r * 0.52, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = p.role === 'farmer' ? PAL.coral : shade(PAL.mustard, 0.24);
    ctx.fillRect(-r * 0.78, hy - r * 0.78, r * 1.56, r * 0.16);
  } else if (p.hat === 'hood') {
    ctx.fillStyle = p._hood;
    if (isBack) {
      ctx.beginPath(); ctx.arc(0, hy - r * 0.06, r * 1.24, Math.PI * 0.82, Math.PI * 2.18);
      ctx.quadraticCurveTo(r * 1.1, hy + r * 0.75, 0, hy + r * 0.82);
      ctx.quadraticCurveTo(-r * 1.1, hy + r * 0.75, -r * 1.24, hy + r * 0.25);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = alpha(shade(p._hood, 0.3), 0.35);
      ctx.beginPath(); ctx.ellipse(0, hy + r * 0.35, r * 0.75, r * 0.32, 0, 0, TAU); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, hy, r * 1.22, Math.PI * 0.85, Math.PI * 2.15); ctx.quadraticCurveTo(-f * r * 1.5, hy + r * 0.2, -f * r * 1.4, hy - r * 1.3); ctx.fill();
    }
  } else if (p.hat === 'helm') {
    ctx.fillStyle = PAL.stone2; ctx.beginPath(); ctx.arc(0, hy - r * 0.15, r * 1.12, Math.PI, 0); ctx.fill();
    ctx.fillRect(-r * 1.15, hy - r * 0.2, r * 2.3, r * 0.25);
    ctx.fillStyle = alpha(PAL.cream, 0.45); ctx.beginPath(); ctx.ellipse(-hb * r * 0.45, hy - r * 0.75, r * 0.3, r * 0.14, -0.5 * hb, 0, TAU); ctx.fill();
    if (!isBack) {
      ctx.fillStyle = PAL.stone2; ctx.fillRect(f * r * 0.35, hy - r * 0.1, r * 0.22, r * 0.75);   // the nose guard
      ctx.strokeStyle = alpha(PAL.stoneDark, 0.9); ctx.lineWidth = 1; ctx.strokeRect(f * r * 0.35, hy - r * 0.1, r * 0.22, r * 0.75);
    }
    ctx.fillStyle = pc(p.plume || 'coral'); ctx.beginPath(); ctx.moveTo(-hb * r * 0.1, hy - r * 1.05); ctx.quadraticCurveTo(-hb * r * 0.2, hy - r * 2.1, -hb * r * 1.2, hy - r * 1.75); ctx.quadraticCurveTo(-hb * r * 0.6, hy - r * 1.4, -hb * r * 0.55, hy - r * 1.0); ctx.closePath(); ctx.fill();
  } else if (p.hat === 'cap') {
    const cc = pc(p.capc || 'coral');
    if (p._jk === 'artisan') {   // a painter's beret
      ctx.fillStyle = cc; ctx.beginPath(); ctx.ellipse(-hb * r * 0.15, hy - r * 0.85, r * 1.2, r * 0.5, -0.25 * hb, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(cc, 0.3); ctx.fillRect(-hb * r * 0.15 - 1, hy - r * 1.45, Math.max(1.5, r * 0.18), r * 0.3);
    } else {
      ctx.fillStyle = cc; ctx.beginPath(); ctx.arc(0, hy - r * 0.2, r * 1.05, Math.PI, 0); ctx.fill();
      if (!isBack) ctx.fillRect(0, hy - r * 0.3, f * r * 1.4, r * 0.2);
      else if (isOts) ctx.fillRect(0, hy - r * 0.3, f * r * 0.85, r * 0.18);
      if (p._jk === 'bard') { ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.moveTo(-hb * r * 0.3, hy - r * 1.1); ctx.quadraticCurveTo(-hb * r * 1.4, hy - r * 2.1, -hb * r * 1.5, hy - r * 1.1); ctx.quadraticCurveTo(-hb * r * 0.8, hy - r * 1.4, -hb * r * 0.3, hy - r * 1.1); ctx.fill(); }
      else if (p._jk === 'herald') { ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.moveTo(0, hy - r * 1.15); ctx.lineTo(-hb * r * 0.35, hy - r * 2.3); ctx.lineTo(hb * r * 0.35, hy - r * 1.15); ctx.closePath(); ctx.fill(); ctx.fillStyle = PAL.coral; ctx.beginPath(); ctx.arc(-hb * r * 0.35, hy - r * 2.3, r * 0.22, 0, TAU); ctx.fill(); }
      else if (!isBack && p.job === 'smith' && H > 14) { ctx.fillStyle = PAL.stone2; ctx.fillRect(-r * 0.9, hy - r * 0.5, r * 1.8, r * 0.22); ctx.fillStyle = PAL.sky; ctx.beginPath(); ctx.arc(f * r * 0.35, hy - r * 0.55, r * 0.34, 0, TAU); ctx.arc(-f * r * 0.35, hy - r * 0.55, r * 0.34, 0, TAU); ctx.fill(); ctx.strokeStyle = alpha(PAL.stoneDark, 0.9); ctx.lineWidth = 1; ctx.stroke(); }
    }
  } else if (p.hat === 'wizard') {
    const lean = isBack ? (isOts ? -f * 0.55 : -0.35) : -f;
    ctx.fillStyle = PAL.lavender; ctx.beginPath(); ctx.ellipse(0, hy - r * 0.55, r * 1.6, r * 0.32, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-r * 1.0, hy - r * 0.6); ctx.quadraticCurveTo(lean * r * 0.1, hy - r * 2.0, lean * r * 1.6, hy - r * 2.8); ctx.quadraticCurveTo(r * 0.4, hy - r * 2.2, r * 1.0, hy - r * 0.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.gold; ctx.fillRect(-r * 1.0, hy - r * 0.85, r * 2.0, r * 0.22);
    if (!isBack) { ctx.beginPath(); ctx.arc(f * r * 0.15, hy - r * 1.5, Math.max(1, r * 0.17), 0, TAU); ctx.fill(); }   // a star on the cone
  } else if (p.hat === 'plume') {   // a jaunty feathered cap
    ctx.fillStyle = pc(p.capc || 'coral');
    ctx.beginPath(); ctx.arc(0, hy - r * 0.2, r * 1.05, Math.PI, 0); ctx.fill();
    if (!isBack) ctx.fillRect(0, hy - r * 0.3, f * r * 1.5, r * 0.2);
    else if (isOts) ctx.fillRect(0, hy - r * 0.3, f * r * 0.9, r * 0.18);
    const dir = isBack ? (isOts ? -f : -0.85) : -f;
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.moveTo(dir * r * 0.3, hy - r * 1.0); ctx.quadraticCurveTo(dir * r * 1.5, hy - r * 2.5, dir * r * 1.9, hy - r * 1.3); ctx.quadraticCurveTo(dir * r * 0.9, hy - r * 1.6, dir * r * 0.3, hy - r * 1.0); ctx.fill();
    ctx.strokeStyle = alpha(PAL.stone2, 0.8); ctx.lineWidth = 1; ctx.stroke();
  } else if (p.hat === 'crown') {
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.moveTo(-r * 0.95, hy - r * 0.55); ctx.lineTo(-r * 0.85, hy - r * 1.5); ctx.lineTo(-r * 0.4, hy - r * 1.0); ctx.lineTo(0, hy - r * 1.7); ctx.lineTo(r * 0.4, hy - r * 1.0); ctx.lineTo(r * 0.85, hy - r * 1.5); ctx.lineTo(r * 0.95, hy - r * 0.55); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha(PAL.goldDark, 0.9); ctx.lineWidth = 1; ctx.stroke();
    if (!isBack) { ctx.fillStyle = PAL.rose; ctx.beginPath(); ctx.arc(0, hy - r * 0.85, r * 0.16, 0, TAU); ctx.fill(); }
  } else if (p.hat === 'tricorn') {
    ctx.fillStyle = '#3d3042'; ctx.beginPath(); ctx.moveTo(-r * 1.7, hy - r * 0.35); ctx.lineTo(-r * 0.2, hy - r * 1.6); ctx.lineTo(r * 1.0, hy - r * 1.2); ctx.lineTo(r * 1.8, hy - r * 0.35); ctx.quadraticCurveTo(0, hy - r * 0.8, -r * 1.7, hy - r * 0.35); ctx.fill();
    if (!isBack) { ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.arc(-r * 0.1, hy - r * 0.85, r * 0.2, 0, TAU); ctx.fill(); }   // a skull-ish badge
  } else if (p.hat === 'turban') {
    ctx.fillStyle = pc(p.capc || 'cream'); ctx.beginPath(); ctx.ellipse(0, hy - r * 0.55, r * 1.2, r * 0.8, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = alpha(shade(pc(p.capc || 'cream'), 0.45), 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, hy - r * 0.55, r * 0.8, Math.PI * 1.1, Math.PI * 1.9); ctx.moveTo(-r * 1.0, hy - r * 0.35); ctx.quadraticCurveTo(0, hy - r * 0.7, r * 1.0, hy - r * 0.3); ctx.stroke();
    if (!isBack) { ctx.fillStyle = PAL.rose; ctx.beginPath(); ctx.arc(f * r * 0.35, hy - r * 0.9, r * 0.2, 0, TAU); ctx.fill(); }
  } else if (p.hat === 'minerHelm') {
    // volumetric quarry helmet with brim, brass lamp housing & warm cream lens
    const hc = mixHex(PAL.mustard, PAL.goldDark, 0.28);
    ctx.fillStyle = hgrad(ctx, -r * 1.15, r * 1.15, tint(hc, 0.34), shade(hc, 0.24));
    ctx.beginPath(); ctx.arc(0, hy - r * 0.18, r * 1.16, Math.PI, 0); ctx.fill();
    ctx.fillStyle = shade(hc, 0.18); ctx.fillRect(-r * 1.28, hy - r * 0.28, r * 2.56, r * 0.20);
    if (!isBack) {
      ctx.fillStyle = PAL.goldDark; ctx.beginPath(); ctx.roundRect(f * r * 0.28, hy - r * 0.96, f * r * 0.48, r * 0.44, r * 0.1); ctx.fill();
      ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.arc(f * r * 0.66, hy - r * 0.74, r * 0.24, 0, TAU); ctx.fill();
      drawGlow(ctx, f * r * 0.92, hy - r * 0.74, r * 1.45, PAL.emberHot, 0.45);
    }
  } else if (p.hat === 'mask' && !isBack) {
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.ellipse(0, hy, r * 1.0, r * 1.05, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = alpha(PAL.roofRed, 0.9); ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath(); ctx.moveTo(-r * 0.7, hy - r * 0.15); ctx.lineTo(-r * 0.2, hy - r * 0.35); ctx.moveTo(r * 0.7, hy - r * 0.15); ctx.lineTo(r * 0.2, hy - r * 0.35); ctx.moveTo(-r * 0.4, hy + r * 0.45); ctx.lineTo(r * 0.4, hy + r * 0.45); ctx.stroke();
    ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.ellipse(-r * 0.4, hy, r * 0.13, r * 0.09, 0, 0, TAU); ctx.ellipse(r * 0.4, hy, r * 0.13, r * 0.09, 0, 0, TAU); ctx.fill();
  } else if (p.hat === 'kerchief') {
    ctx.fillStyle = pc(p.capc || 'rose'); ctx.beginPath(); ctx.arc(0, hy - r * 0.1, r * 1.08, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-hb * r * 1.0, hy - r * 0.35); ctx.lineTo(-hb * r * 1.7, hy - r * 0.15); ctx.lineTo(-hb * r * 1.3, hy - r * 0.7); ctx.closePath(); ctx.fill();   // the knot and tails
  }
}

// ------------------------------------------------------------------ creatures
// e: {kind, phase, s(px/unit), hit(0..1 flash), rank, facing, atk, cd}
// Every foe has one signature shape that still reads at ten pixels: crowned gel, horned bat-imp, tusked boar,
// huge-fisted brute, rune-hearted golem, hooded lantern wraith, spined wyrm, plumed champion.
// Workshop Ink: one contour for every foe. The figure is painted into a scratch canvas, and its outer silhouette is laid
// under it a hair wider in soft, palette-tinted charcoal: a clean, slim edge like the strongest assets, while the seams
// and inner details keep their own lighter lines. Shadows and elite auras stay outside it (they are light, not form).
const INK = { a: null, ag: null, b: null, bg: null, w: 0, h: 0, busy: false };
function inkScratch(w, h) {
  if (!INK.a) { INK.a = document.createElement('canvas'); INK.b = document.createElement('canvas'); INK.ag = INK.a.getContext('2d'); INK.bg = INK.b.getContext('2d'); }
  if (w > INK.w || h > INK.h) { INK.w = Math.max(w, INK.w); INK.h = Math.max(h, INK.h); for (const c of [INK.a, INK.b]) { c.width = INK.w; c.height = INK.h; } }
}
function inkedFigure(ctx, sx, sy, sz, lift, paint) {
  const m = ctx.getTransform();
  const pts = [[-2.3, -3.3], [2.3, -3.3], [-2.3, 0.6], [2.3, 0.6]].map(([x, y]) => { const X = sx + x * sz, Y = sy + y * sz - lift; return [m.a * X + m.c * Y + m.e, m.b * X + m.d * Y + m.f]; });
  const x0 = Math.floor(Math.min(...pts.map((p) => p[0]))) - 3, y0 = Math.floor(Math.min(...pts.map((p) => p[1]))) - 3;
  const w = Math.ceil(Math.max(...pts.map((p) => p[0]))) + 3 - x0, h = Math.ceil(Math.max(...pts.map((p) => p[1]))) + 3 - y0;
  if (w < 4 || h < 4 || w > 900 || h > 900) { paint(ctx); return; }   // tiny or huge (a close-up): painted as it is
  inkScratch(w, h);
  const g = INK.ag, sg = INK.bg;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w + 2, h + 2);
  g.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0); g.globalAlpha = 1;
  INK.busy = true;
  try { paint(g); } finally { INK.busy = false; }
  sg.setTransform(1, 0, 0, 1, 0, 0); sg.clearRect(0, 0, w + 2, h + 2);
  sg.globalCompositeOperation = 'source-over'; sg.drawImage(INK.a, 0, 0, w, h, 0, 0, w, h);
  sg.globalCompositeOperation = 'source-in'; sg.fillStyle = mixHex(PAL.ink, theme.shadeCol || PAL.lavender, 0.3); sg.fillRect(0, 0, w, h);
  sg.globalCompositeOperation = 'source-over';
  const r = Math.max(0.9, contourWidth(1.05 * Math.hypot(m.a, m.b) / Math.max(0.01, cam.dpr || 1)) * (cam.dpr || 1));
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * 0.78;
  for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU; ctx.drawImage(INK.b, 0, 0, w, h, x0 + Math.cos(an) * r, y0 + Math.sin(an) * r, w, h); }
  ctx.globalAlpha = a0;
  ctx.drawImage(INK.a, 0, 0, w, h, x0, y0, w, h);
  ctx.restore();
}
export function drawEnemy(ctx, sx, sy, s, e, t, part = null) {
  if (WORKSHOP && !part && !INK.busy && typeof document !== 'undefined') {
    drawEnemy(ctx, sx, sy, s, e, t, 'ground');
    inkedFigure(ctx, sx, sy, e.size * s, e.alt > 0 ? e.alt * s : 0, (g) => drawEnemy(g, sx, sy, s, e, t, 'body'));
    return;
  }
  const sz = e.size * s;
  ctx.save();
  ctx.translate(sx, sy);
  const fly = e.alt > 0;
  // shadow
  if (!e.noShadow && part !== 'body') {
    const depth = cam.view === 'top' ? 0.16 : 0.12;
    const ground = fly ? 1 / (1 + e.alt * 0.38) : 1;
    ctx.fillStyle = alpha(theme.shadeCol, 0.20 * ground);
    ctx.beginPath(); ctx.ellipse(0, 0, 0.47 * sz * ground, depth * sz * ground, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = alpha(theme.shadeCol, 0.10 * ground);
    ctx.beginPath(); ctx.ellipse(0, 0, 0.32 * sz * ground, depth * 0.62 * sz * ground, 0, 0, TAU); ctx.fill();
  }
  if (fly) ctx.translate(0, -e.alt * s);
  if (e.rank > 0 && part !== 'body') {
    // elite aura + a ring on the ground so a leader reads in the crowd
    const pul = 0.75 + 0.25 * Math.sin(t * 4 + e.seed);
    const ac = e.auraColor;
    const gr = ctx.createRadialGradient(0, -0.5 * sz, 0, 0, -0.5 * sz, sz * 1.1);
    gr.addColorStop(0, alpha(ac, 0.35 * pul)); gr.addColorStop(1, alpha(ac, 0));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, -0.5 * sz, sz * 1.1, 0, TAU); ctx.fill();
    if (!fly) { ctx.strokeStyle = alpha(ac, 0.55 * pul + 0.2); ctx.lineWidth = Math.max(1.2, sz * 0.05); ctx.beginPath(); ctx.ellipse(0, 0, 0.62 * sz, 0.17 * sz, 0, 0, TAU); ctx.stroke(); }
  }
  if (part === 'ground') { ctx.restore(); return; }
  ctx.scale(e.facing, 1);
  // anticipation, strike and hurt: the body tells you what is about to happen
  const wind = e.cd > 0 && e.cd < 0.4 && !e.moving ? 1 - e.cd / 0.4 : 0;
  const lunge = e.atk > 0 ? Math.sin(e.atk * Math.PI) : 0;
  const hurt = e.hit > 0 ? e.hit : 0;
  if (wind > 0) { ctx.translate(-wind * 0.07 * sz, 0); ctx.rotate(-wind * 0.1); }
  if (lunge > 0) { ctx.translate(lunge * 0.16 * sz, 0); ctx.rotate(lunge * 0.06); }
  if (hurt > 0) { ctx.translate(-hurt * 0.06 * sz, 0); ctx.scale(1 + hurt * 0.1, 1 - hurt * 0.12); ctx.rotate(-hurt * 0.08); }
  const flash = hurt;
  const flashPaint = (c) => (flash > 0 ? mixHex(c, PAL.cream, Math.min(0.85, flash)) : c);
  const C = (c) => flashPaint(harmonize(c));
  const ph = e.phase;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const hook = (a, w = 0.78) => alpha(shade(harmonize(a), 0.45), w * 0.68);
  const EL = (x, y, rx, ry, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU); };
  const CI = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); };
  const PT = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * sz, y * sz) : ctx.moveTo(x * sz, y * sz))); ctx.closePath(); };
  const glowEye = (x, y, r, col) => { ctx.fillStyle = col; CI(x, y, r); ctx.fill(); ctx.fillStyle = alpha('#ffffff', 0.85); CI(x - r * 0.25, y - r * 0.25, r * 0.38); ctx.fill(); };
  const mass = (col, x, y, r) => {
    const wash = ctx.createRadialGradient((x - r * 0.34) * sz, (y - r * 0.42) * sz, 0, x * sz, y * sz, r * sz);
    wash.addColorStop(0, tint(col, 0.38));
    wash.addColorStop(0.57, col);
    wash.addColorStop(1, shade(col, 0.28));
    return wash;
  };
  if (MOBS[e.kind]) MOBS[e.kind](ctx, sz, e, t, flashPaint, ph);
  else switch (e.kind) {
    case 'slime': {
      // a crowned gel: translucent body, a bright core, a sprout of leaf on top, drips where it sits
      const sq = 1 + Math.sin(ph * 2) * 0.12;
      const hop = Math.max(0, Math.sin(ph * 2)) * 0.25 * sz;
      ctx.translate(0, -hop);
      const c = C(e.color || '#9b86b4');
      ctx.fillStyle = alpha(shade(c, 0.2), 0.5); EL(0, -0.03 * sz, 0.5 * sz * sq, 0.09 * sz); ctx.fill();   // the puddle it leaves
      ctx.beginPath(); ctx.ellipse(0, -0.32 * sz / sq, 0.42 * sz * sq, 0.34 * sz / sq, 0, Math.PI, 0); ctx.quadraticCurveTo(0.45 * sz * sq, 0, 0, 0); ctx.quadraticCurveTo(-0.45 * sz * sq, 0, -0.42 * sz * sq, -0.32 * sz / sq); ctx.closePath();
      const gr = ctx.createRadialGradient(-0.12 * sz, -0.5 * sz, 0.02 * sz, 0, -0.3 * sz, 0.52 * sz);
      gr.addColorStop(0, tint(c, 0.55)); gr.addColorStop(0.6, c); gr.addColorStop(1, shade(c, 0.22));
      ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = hook(c, 0.9); ctx.lineWidth = Math.max(1, 0.022 * sz); ctx.stroke();
      ctx.fillStyle = alpha(shade(c, 0.3), 0.55); EL(-0.1 * sz, -0.15 * sz, 0.12 * sz, 0.09 * sz); ctx.fill(); CI(0.17 * sz, -0.1 * sz, 0.04 * sz); ctx.fill();   // bubbles inside the gel
      ctx.fillStyle = C('#9bbf7f'); ctx.beginPath(); ctx.ellipse(0.02 * sz, -0.7 * sz / sq, 0.09 * sz, 0.04 * sz, -0.7, 0, TAU); ctx.ellipse(-0.08 * sz, -0.69 * sz / sq, 0.08 * sz, 0.035 * sz, 0.5, 0, TAU); ctx.fill();
      eyes(ctx, 0.1 * sz, -0.38 * sz / sq, sz * 0.06, '#3b2e45');
      ctx.strokeStyle = '#3b2e45'; ctx.lineWidth = Math.max(1, 0.02 * sz); ctx.beginPath(); ctx.arc(0.1 * sz, -0.27 * sz / sq, 0.05 * sz, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; EL(-0.17 * sz, -0.52 * sz, 0.09 * sz, 0.05 * sz, -0.5); ctx.fill();
      break;
    }
    case 'imp': {
      // a horned bat-imp with a pitchfork and a spade-tipped tail
      const w = Math.sin(ph) * 0.1 * sz, fl = Math.sin(t * 9 + e.seed) * 0.18;
      const body = C(PAL.gloom), dark = C(PAL.gloom2);
      ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1, 0.035 * sz);
      ctx.beginPath(); ctx.moveTo(-0.15 * sz, -0.38 * sz); ctx.quadraticCurveTo(-0.55 * sz, -0.3 * sz + w, -0.5 * sz, -0.62 * sz); ctx.stroke();
      ctx.fillStyle = dark; PT([[-0.5, -0.62], [-0.58, -0.7], [-0.42, -0.7]]); ctx.fill();   // the tail's spade
      ctx.fillStyle = alpha(dark, 0.92);   // wings
      ctx.beginPath(); ctx.moveTo(-0.05 * sz, -0.62 * sz); ctx.quadraticCurveTo(-0.45 * sz, (-1.0 - fl) * sz, -0.55 * sz, (-0.82 - fl) * sz); ctx.quadraticCurveTo(-0.38 * sz, -0.8 * sz, -0.34 * sz, -0.68 * sz); ctx.quadraticCurveTo(-0.2 * sz, -0.7 * sz, -0.05 * sz, -0.5 * sz); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = body; ctx.lineWidth = Math.max(1, 0.03 * sz); ctx.beginPath(); ctx.moveTo(-0.05 * sz, -0.6 * sz); ctx.lineTo(-0.5 * sz, (-0.85 - fl) * sz); ctx.stroke();
      ctx.strokeStyle = C(PAL.gloom2); ctx.lineWidth = Math.max(1.2, 0.1 * sz);
      ctx.beginPath(); ctx.moveTo(-0.08 * sz, -0.3 * sz); ctx.lineTo(-0.08 * sz + w, 0); ctx.moveTo(0.08 * sz, -0.3 * sz); ctx.lineTo(0.08 * sz - w, 0); ctx.stroke();
      ctx.fillStyle = mass(body, 0, -0.55, 0.32); EL(0, -0.5 * sz, 0.22 * sz, 0.26 * sz); ctx.fill();
      ctx.fillStyle = C(mixHex(PAL.gloom, PAL.rose, 0.45)); EL(0.06 * sz, -0.44 * sz, 0.12 * sz, 0.16 * sz); ctx.fill();   // a pale belly
      ctx.fillStyle = mass(body, 0.04, -0.86, 0.24); CI(0.04 * sz, -0.86 * sz, 0.21 * sz); ctx.fill();
      ctx.fillStyle = dark; PT([[-0.14, -1.0], [-0.26, -1.28], [0.0, -1.06]]); ctx.fill(); PT([[0.16, -1.0], [0.3, -1.28], [0.08, -1.06]]); ctx.fill();   // horns
      ctx.fillStyle = body; PT([[-0.16, -0.9], [-0.3, -0.96], [-0.17, -0.8]]); ctx.fill();   // an ear
      glowEye(0.13 * sz, -0.88 * sz, Math.max(1.1, 0.045 * sz), PAL.emberHot);
      ctx.fillStyle = '#fff6e8'; PT([[0.1, -0.76], [0.14, -0.7], [0.18, -0.77]]); ctx.fill(); PT([[0.2, -0.78], [0.24, -0.72], [0.26, -0.8]]); ctx.fill();   // fangs
      ctx.save(); ctx.translate(0.2 * sz, -0.52 * sz); ctx.rotate(e.atk > 0 ? -1.4 + e.atk * 2 : 0.3 - wind * 0.9);
      ctx.strokeStyle = C(PAL.wood2); ctx.lineWidth = Math.max(1.2, 0.05 * sz); ctx.beginPath(); ctx.moveTo(0, 0.1 * sz); ctx.lineTo(0, -0.55 * sz); ctx.stroke();
      ctx.strokeStyle = C('#d6d3e0'); ctx.beginPath(); ctx.moveTo(-0.08 * sz, -0.46 * sz); ctx.lineTo(-0.08 * sz, -0.66 * sz); ctx.moveTo(0, -0.55 * sz); ctx.lineTo(0, -0.72 * sz); ctx.moveTo(0.08 * sz, -0.46 * sz); ctx.lineTo(0.08 * sz, -0.66 * sz); ctx.moveTo(-0.08 * sz, -0.5 * sz); ctx.lineTo(0.08 * sz, -0.5 * sz); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'boar': {
      // a stout, mossy-maned boar with curved tusks and a snout you can't miss
      const w = Math.sin(ph * 1.6) * 0.1 * sz, fur = '#8a6f6a';
      ctx.strokeStyle = C('#5b4a52'); ctx.lineWidth = Math.max(1.3, 0.095 * sz);
      ctx.beginPath();
      for (const [x, d] of [[-0.3, 1], [-0.15, -1], [0.18, 1], [0.32, -1]]) {
        const kx = x * sz + w * d * 0.4, fx = x * sz + w * d;
        ctx.moveTo(x * sz, -0.27 * sz); ctx.quadraticCurveTo(kx, -0.14 * sz, fx, -0.03 * sz);
      }
      ctx.stroke();
      ctx.fillStyle = C('#3b2e45'); ctx.beginPath(); for (const [x, d] of [[-0.3, 1], [-0.15, -1], [0.18, 1], [0.32, -1]]) EL(x * sz + w * d, -0.02 * sz, 0.06 * sz, 0.035 * sz); ctx.fill();   // hooves
      ctx.strokeStyle = C('#6e555c'); ctx.lineWidth = Math.max(1, 0.04 * sz); ctx.beginPath(); ctx.moveTo(-0.48 * sz, -0.46 * sz); ctx.quadraticCurveTo(-0.62 * sz, -0.5 * sz, -0.58 * sz, -0.34 * sz); ctx.stroke();   // a curly tail
      ctx.fillStyle = mass(C(fur), -0.08, -0.49, 0.60); EL(0, -0.42 * sz, 0.5 * sz, 0.26 * sz); ctx.fill();
      ctx.fillStyle = C(shade(fur, 0.22)); EL(-0.1 * sz, -0.32 * sz, 0.28 * sz, 0.12 * sz); ctx.fill();
      ctx.fillStyle = mass(C(fur), 0.45, -0.4, 0.23); EL(0.45 * sz, -0.4 * sz, 0.24 * sz, 0.18 * sz, 0.3); ctx.fill();
      ctx.fillStyle = C(PAL.moss);
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo((-0.4 + i * 0.17) * sz, -0.6 * sz); ctx.lineTo((-0.33 + i * 0.17) * sz, -0.86 * sz); ctx.lineTo((-0.26 + i * 0.17) * sz, -0.6 * sz); ctx.fill(); }
      ctx.fillStyle = C(shade(fur, 0.12)); PT([[0.4, -0.58], [0.44, -0.74], [0.52, -0.58]]); ctx.fill();   // an ear
      ctx.fillStyle = C('#d9a9a0'); EL(0.63 * sz, -0.36 * sz, 0.07 * sz, 0.085 * sz); ctx.fill();   // snout disc
      ctx.fillStyle = '#3b2e45'; CI(0.65 * sz, -0.38 * sz, Math.max(0.6, 0.014 * sz)); ctx.fill(); CI(0.65 * sz, -0.33 * sz, Math.max(0.6, 0.014 * sz)); ctx.fill();
      ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.moveTo(0.54 * sz, -0.3 * sz); ctx.quadraticCurveTo(0.7 * sz, -0.3 * sz, 0.76 * sz, -0.48 * sz); ctx.quadraticCurveTo(0.66 * sz, -0.34 * sz, 0.54 * sz, -0.26 * sz); ctx.fill();   // a tusk
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = Math.max(1, 0.025 * sz); ctx.beginPath(); ctx.moveTo(0.4 * sz, -0.5 * sz); ctx.lineTo(0.5 * sz, -0.46 * sz); ctx.stroke();   // an angry brow
      ctx.fillStyle = PAL.ink; CI(0.48 * sz, -0.43 * sz, Math.max(1, 0.028 * sz)); ctx.fill();
      break;
    }
    case 'brute': {
      // a hulking ember brute: hunched, huge fists dragging, bone spikes, a glowing furnace of a chest
      const w = Math.sin(ph) * 0.08 * sz;
      const body = C('#7a5d6e'), dark = shade(body, 0.3);
      ctx.strokeStyle = dark; ctx.lineWidth = 0.17 * sz;
      ctx.beginPath(); ctx.moveTo(-0.15 * sz, -0.35 * sz); ctx.lineTo(-0.15 * sz + w, -0.02 * sz); ctx.moveTo(0.15 * sz, -0.35 * sz); ctx.lineTo(0.15 * sz - w, -0.02 * sz); ctx.stroke();
      ctx.fillStyle = dark; EL(-0.15 * sz + w, -0.02 * sz, 0.1 * sz, 0.045 * sz); ctx.fill(); EL(0.15 * sz - w, -0.02 * sz, 0.1 * sz, 0.045 * sz); ctx.fill();
      // the far arm hangs; the fist is bigger than the head (volumetrically shaded)
      ctx.strokeStyle = dark; ctx.lineWidth = 0.15 * sz; ctx.beginPath(); ctx.moveTo(-0.3 * sz, -0.85 * sz); ctx.lineTo(-0.44 * sz, -0.35 * sz + w); ctx.stroke();
      ctx.fillStyle = mass(C('#8a6a7c'), -0.44, -0.30 + w / sz, 0.18); CI(-0.44 * sz, -0.3 * sz + w, 0.16 * sz); ctx.fill(); ctx.strokeStyle = hook(body); ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-0.38 * sz, -0.3 * sz); ctx.quadraticCurveTo(-0.5 * sz, -0.9 * sz, -0.15 * sz, -1.05 * sz); ctx.quadraticCurveTo(0.35 * sz, -1.12 * sz, 0.42 * sz, -0.7 * sz); ctx.quadraticCurveTo(0.45 * sz, -0.4 * sz, 0.35 * sz, -0.3 * sz); ctx.closePath();
      const gr = ctx.createLinearGradient(-0.4 * sz, 0, 0.4 * sz, 0); gr.addColorStop(0, tint(body, 0.2)); gr.addColorStop(1, shade(body, 0.2));
      ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = hook(body, 0.8); ctx.lineWidth = 1; ctx.stroke();
      // bone spikes along the back and a belt with a skull buckle
      ctx.fillStyle = C(PAL.cream); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo((-0.36 + i * 0.06) * sz, (-0.86 + i * 0.12) * sz); ctx.lineTo((-0.54 + i * 0.05) * sz, (-0.98 + i * 0.12) * sz); ctx.lineTo((-0.33 + i * 0.06) * sz, (-0.76 + i * 0.12) * sz); ctx.fill(); }
      ctx.fillStyle = C(PAL.woodDark); ctx.fillRect(-0.36 * sz, -0.5 * sz, 0.74 * sz, 0.07 * sz);
      ctx.fillStyle = C(PAL.cream); CI(0.02 * sz, -0.465 * sz, 0.06 * sz); ctx.fill();
      const glowA = 0.6 + 0.4 * Math.sin(t * 5 + e.seed);
      ctx.strokeStyle = alpha(PAL.emberHot, glowA); ctx.lineWidth = Math.max(1, 0.04 * sz);
      ctx.beginPath(); ctx.moveTo(-0.2 * sz, -0.9 * sz); ctx.lineTo(-0.05 * sz, -0.7 * sz); ctx.lineTo(-0.15 * sz, -0.56 * sz); ctx.moveTo(0.15 * sz, -0.95 * sz); ctx.lineTo(0.25 * sz, -0.72 * sz); ctx.stroke();
      // head set low between the shoulders, a heavy jaw with tusks
      ctx.fillStyle = mass(body, 0.22, -1.04, 0.19); CI(0.22 * sz, -1.04 * sz, 0.17 * sz); ctx.fill(); ctx.strokeStyle = hook(body); ctx.stroke();
      ctx.fillStyle = C(shade(body, 0.1)); EL(0.3 * sz, -0.97 * sz, 0.13 * sz, 0.08 * sz); ctx.fill();
      ctx.fillStyle = C(PAL.cream); PT([[0.26, -0.96], [0.3, -0.84], [0.34, -0.96]]); ctx.fill(); PT([[0.36, -0.97], [0.4, -0.86], [0.43, -0.98]]); ctx.fill();
      glowEye(0.3 * sz, -1.1 * sz, Math.max(1, 0.035 * sz), PAL.emberHot);
      ctx.fillStyle = C(PAL.cream); ctx.beginPath(); ctx.moveTo(0.12 * sz, -1.17 * sz); ctx.quadraticCurveTo(0.0, -1.4 * sz, -0.07 * sz, -1.3 * sz); ctx.lineTo(0.18 * sz, -1.13 * sz); ctx.fill();
      // the near arm and a great studded club
      ctx.strokeStyle = shade(body, 0.1); ctx.lineWidth = 0.15 * sz; ctx.beginPath(); ctx.moveTo(0.33 * sz, -0.85 * sz); ctx.lineTo(0.42 * sz, -0.66 * sz); ctx.stroke();
      ctx.save(); ctx.translate(0.42 * sz, -0.68 * sz); ctx.rotate(e.atk > 0 ? -2.0 + e.atk * 2.6 : 0.5 - wind * 1.3);
      ctx.fillStyle = C(PAL.wood2); ctx.beginPath(); ctx.moveTo(-0.04 * sz, 0.05 * sz); ctx.lineTo(0.04 * sz, 0.05 * sz); ctx.lineTo(0.13 * sz, -0.7 * sz); ctx.lineTo(-0.13 * sz, -0.7 * sz); ctx.closePath(); ctx.fill(); ctx.strokeStyle = hook(PAL.wood2); ctx.stroke();
      ctx.fillStyle = C(PAL.stone2); for (const [x, y] of [[-0.06, -0.58], [0.07, -0.5], [-0.04, -0.4]]) { CI(x * sz, y * sz, 0.035 * sz); ctx.fill(); }
      ctx.fillStyle = C('#8a6a7c'); CI(0, 0.04 * sz, 0.09 * sz); ctx.fill();
      ctx.restore();
      break;
    }
    case 'golem': {
      // stacked rubble with a rune-lit heart, a mossy shoulder and fists that float free
      const w = Math.sin(ph) * 0.06 * sz;
      const c = C('#9d97a3');
      let bn = 0;
      const blk = (x, y, rx, ry, rot = 0) => {
        const g = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry); g.addColorStop(0, tint(c, 0.28)); g.addColorStop(1, shade(c, 0.28));
        if (!WORKSHOP) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = hook(c, 0.85); ctx.lineWidth = Math.max(1, 0.02 * sz); ctx.stroke(); return; }
        // Workshop: a chiselled stone, not a pebble. Seven cut faces, a lit top plane, a shaded underside and one crack.
        const k = ++bn, pts = [];
        for (let i = 0; i < 7; i++) { const an = rot + (i / 7) * TAU - 1.2, j = 0.86 + 0.16 * ((Math.sin(k * 12.9 + i * 78.2) * 43758.5) % 1 + 1) % 1; pts.push([x + Math.cos(an) * rx * j, y + Math.sin(an) * ry * j]); }
        ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath();
        ctx.fillStyle = g; ctx.fill();
        ctx.save(); ctx.clip();
        ctx.fillStyle = alpha(tint(c, 0.45), 0.55); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(x + rx * 0.2, y - ry * 0.1); ctx.lineTo(pts[6][0], pts[6][1]); ctx.closePath(); ctx.fill();   // top plane
        ctx.fillStyle = alpha(shade(c, 0.45), 0.5); ctx.beginPath(); ctx.ellipse(x + rx * 0.1, y + ry * 0.95, rx * 1.05, ry * 0.55, 0, 0, TAU); ctx.fill();   // underside
        ctx.restore();
        ctx.strokeStyle = alpha(shade(c, 0.35), 0.75); ctx.lineWidth = Math.max(0.8, 0.014 * sz); ctx.beginPath();   // a hairline crack, lighter than the contour
        ctx.moveTo(x - rx * 0.1, y - ry * 0.55); ctx.lineTo(x + rx * 0.08, y - ry * 0.1); ctx.lineTo(x - rx * 0.05, y + ry * 0.3); ctx.stroke();
      };
      blk(-0.19 * sz + w, -0.14 * sz, 0.16 * sz, 0.14 * sz); blk(0.19 * sz - w, -0.14 * sz, 0.16 * sz, 0.14 * sz);
      blk(-0.1 * sz, -0.34 * sz, 0.28 * sz, 0.14 * sz, 0.1); blk(0.12 * sz, -0.34 * sz, 0.24 * sz, 0.14 * sz, -0.1);
      blk(0, -0.62 * sz, 0.42 * sz, 0.3 * sz);
      // the heart: a rune crystal that pulses
      const pu = 0.7 + 0.3 * Math.sin(t * 3 + e.seed);
      drawGlowSignal(ctx, 0, -0.6 * sz, 0.3 * sz, PAL.core, 0.5 * pu);
      ctx.fillStyle = C(PAL.core); PT([[0, -0.78], [0.1, -0.6], [0, -0.42], [-0.1, -0.6]]); ctx.fill();
      ctx.fillStyle = alpha('#ffffff', 0.7); PT([[0, -0.74], [0.04, -0.62], [0, -0.56], [-0.04, -0.62]]); ctx.fill();
      ctx.strokeStyle = alpha(PAL.core, 0.85 * pu); ctx.lineWidth = Math.max(1, 0.03 * sz); ctx.beginPath(); ctx.moveTo(-0.3 * sz, -0.7 * sz); ctx.lineTo(-0.18 * sz, -0.62 * sz); ctx.lineTo(-0.26 * sz, -0.5 * sz); ctx.moveTo(0.3 * sz, -0.72 * sz); ctx.lineTo(0.2 * sz, -0.6 * sz); ctx.stroke();
      blk(0.05 * sz, -1.02 * sz, 0.22 * sz, 0.17 * sz);
      ctx.fillStyle = alpha(C(PAL.moss), 0.9); EL(-0.1 * sz, -0.92 * sz, 0.2 * sz, 0.06 * sz); ctx.fill(); EL(-0.28 * sz, -0.86 * sz, 0.1 * sz, 0.05 * sz); ctx.fill();
      ctx.fillStyle = C(PAL.moss); ctx.beginPath(); ctx.moveTo(-0.14 * sz, -0.96 * sz); ctx.lineTo(-0.12 * sz, -1.08 * sz); ctx.lineTo(-0.08 * sz, -0.96 * sz); ctx.lineTo(-0.04 * sz, -1.06 * sz); ctx.lineTo(-0.02 * sz, -0.96 * sz); ctx.fill();
      ctx.fillStyle = C(PAL.core); ctx.fillRect(0.0 * sz, -1.07 * sz, 0.16 * sz, Math.max(1.2, 0.045 * sz));   // one glowing slit of an eye
      // fists that hover apart from the arms
      blk(-0.5 * sz, -0.5 * sz + w * 1.5, 0.13 * sz, 0.2 * sz, 0.2); blk(0.52 * sz, -0.46 * sz - w * 1.5 + lunge * -0.2 * sz, 0.15 * sz, 0.2 * sz, -0.2);
      ctx.fillStyle = alpha(C(PAL.core), 0.8); PT([[-0.34, -0.96], [-0.3, -1.12], [-0.26, -0.96]]); ctx.fill(); PT([[0.3, -0.9], [0.36, -1.08], [0.4, -0.9]]); ctx.fill();   // crystals on the shoulders
      break;
    }
    case 'wraith': {
      // a hooded lantern-bearer: a peaked hood, long empty sleeves, a hem of drifting wisps
      const c = C('#b9c2dc');
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(-0.32 * sz, -0.1 * sz);
      for (let i = 0; i <= 6; i++) ctx.lineTo((-0.32 + i * 0.1) * sz, (-0.05 - (i % 2) * 0.14 + Math.sin(t * 6 + i) * 0.04) * sz);
      ctx.quadraticCurveTo(0.36 * sz, -0.7 * sz, 0.14 * sz, -1.0 * sz); ctx.quadraticCurveTo(0.04 * sz, -1.3 * sz, -0.08 * sz, -1.22 * sz);   // the hood's peak
      ctx.quadraticCurveTo(-0.34 * sz, -0.98 * sz, -0.32 * sz, -0.1 * sz);
      const gr = ctx.createLinearGradient(0, -1.2 * sz, 0, 0); gr.addColorStop(0, tint(c, 0.35)); gr.addColorStop(1, alpha(c, 0.12));
      ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = alpha(shade(c, 0.5), 0.7); ctx.lineWidth = Math.max(1, 0.022 * sz); ctx.stroke();
      ctx.globalAlpha = 1;
      if (WORKSHOP) {
        // Workshop: cloth, not a cut-out. A shaded far side, a hood rim around the dark face and folds falling to the hem.
        ctx.save(); ctx.clip();
        const sd = ctx.createLinearGradient(-0.3 * sz, 0, 0.36 * sz, 0); sd.addColorStop(0, alpha(shade(c, 0.4), 0)); sd.addColorStop(0.55, alpha(shade(c, 0.4), 0)); sd.addColorStop(1, alpha(shade(c, 0.45), 0.55));
        ctx.fillStyle = sd; ctx.fillRect(-0.4 * sz, -1.35 * sz, 0.8 * sz, 1.4 * sz);
        ctx.fillStyle = alpha(shade(c, 0.5), 0.45); EL(0.06 * sz, -0.9 * sz, 0.2 * sz, 0.17 * sz); ctx.fill();   // the hood's deep rim
        ctx.strokeStyle = alpha(shade(c, 0.35), 0.6); ctx.lineWidth = Math.max(0.8, 0.016 * sz); ctx.beginPath();
        for (const [x0, x1] of [[-0.12, -0.2], [0.02, 0.0], [0.17, 0.2]]) { ctx.moveTo(x0 * sz, -0.72 * sz); ctx.quadraticCurveTo((x0 + x1) * 0.5 * sz + Math.sin(t * 2 + x0 * 9) * 0.02 * sz, -0.4 * sz, x1 * sz, -0.12 * sz); }
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = PAL.ink; EL(0.07 * sz, -0.93 * sz, 0.13 * sz, 0.11 * sz); ctx.fill();
      glowEye(0.02 * sz, -0.93 * sz, Math.max(1, 0.033 * sz), PAL.core); glowEye(0.12 * sz, -0.93 * sz, Math.max(1, 0.033 * sz), PAL.core);
      // a long sleeve reaches out with the lantern
      ctx.fillStyle = alpha(c, 0.85); ctx.beginPath(); ctx.moveTo(0.16 * sz, -0.78 * sz); ctx.quadraticCurveTo(0.42 * sz, -0.72 * sz, 0.44 * sz, -0.56 * sz); ctx.lineTo(0.3 * sz, -0.56 * sz); ctx.quadraticCurveTo(0.26 * sz, -0.66 * sz, 0.14 * sz, -0.66 * sz); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = Math.max(1, 0.02 * sz); ctx.beginPath(); ctx.moveTo(0.4 * sz, -0.56 * sz); ctx.lineTo(0.4 * sz, -0.46 * sz); ctx.stroke();
      drawGlowSignal(ctx, 0.4 * sz, -0.38 * sz, 0.28 * sz, PAL.core, 0.6);
      ctx.fillStyle = C(PAL.core); ctx.beginPath(); ctx.roundRect(0.35 * sz, -0.46 * sz, 0.1 * sz, 0.12 * sz, 0.03 * sz); ctx.fill();
      ctx.fillStyle = alpha('#ffffff', 0.4); for (let i = 0; i < 3; i++) { const u = ((t * 0.5 + i / 3) % 1); CI(-0.2 * sz - u * 0.3 * sz, -0.3 * sz - u * 0.3 * sz + Math.sin(t * 3 + i) * 0.04 * sz, Math.max(0.8, 0.04 * sz * (1 - u))); ctx.fill(); }
      break;
    }
    case 'wyrm': {
      // a prism wyrm: scaled coils, a spined back, dragonfly wings, an ember-lit open jaw
      const fl = Math.sin(ph * 2.2);
      const c1 = C('#a7c3e0'), c2 = C('#d8a7d0');
      ctx.fillStyle = alpha(C('#cfd8f2'), 0.88);
      ctx.beginPath(); ctx.moveTo(-0.1 * sz, -0.6 * sz); ctx.quadraticCurveTo(-0.3 * sz, (-1.25 - fl * 0.4) * sz, -0.62 * sz, (-1.1 - fl * 0.5) * sz); ctx.quadraticCurveTo(-0.38 * sz, -0.78 * sz, -0.1 * sz, -0.6 * sz); ctx.fill();
      ctx.strokeStyle = alpha(shade(c1, 0.4), 0.7); ctx.lineWidth = 1; ctx.stroke();
      ctx.lineWidth = 0.22 * sz; ctx.strokeStyle = c1;
      ctx.beginPath(); ctx.moveTo(-0.7 * sz, -0.5 * sz + Math.sin(ph * 2) * 0.1 * sz);
      ctx.bezierCurveTo(-0.3 * sz, -0.3 * sz, -0.1 * sz, -0.75 * sz + fl * 0.05 * sz, 0.35 * sz, -0.6 * sz); ctx.stroke();
      ctx.lineWidth = 0.09 * sz; ctx.strokeStyle = c2;
      ctx.beginPath(); ctx.moveTo(-0.9 * sz, -0.55 * sz + Math.sin(ph * 2 + 1) * 0.15 * sz); ctx.lineTo(-0.7 * sz, -0.5 * sz); ctx.stroke();
      ctx.fillStyle = c2; PT([[-1.0, -0.6], [-0.88, -0.74], [-0.82, -0.5]]); ctx.fill();   // tail fin
      ctx.strokeStyle = alpha(shade(c1, 0.4), 0.7); ctx.lineWidth = Math.max(1, 0.02 * sz);   // belly plates / scale arcs
      for (let i = 0; i < 5; i++) { const x = (-0.5 + i * 0.17) * sz, y = (-0.44 - Math.sin(i * 0.7) * 0.12) * sz; ctx.beginPath(); ctx.arc(x, y, 0.07 * sz, 0.3, Math.PI - 0.3); ctx.stroke(); }
      ctx.fillStyle = c2; for (let i = 0; i < 5; i++) { const x = (-0.45 + i * 0.16) * sz, y = (-0.5 - Math.sin(i * 0.7) * 0.15 - 0.1) * sz; ctx.beginPath(); ctx.moveTo(x - 0.04 * sz, y + 0.02 * sz); ctx.lineTo(x, y - 0.1 * sz); ctx.lineTo(x + 0.05 * sz, y + 0.02 * sz); ctx.fill(); }   // dorsal spines
      ctx.fillStyle = alpha(c2, 0.92);
      ctx.beginPath(); ctx.moveTo(0.05 * sz, -0.62 * sz); ctx.quadraticCurveTo(0.0, (-1.3 - fl * 0.4) * sz, -0.24 * sz, (-1.28 - fl * 0.5) * sz); ctx.quadraticCurveTo(-0.05 * sz, -0.82 * sz, 0.05 * sz, -0.62 * sz); ctx.fill();
      ctx.strokeStyle = alpha(PAL.cream, 0.55); ctx.lineWidth = Math.max(0.8, 0.018 * sz);
      ctx.beginPath(); ctx.moveTo(0.02 * sz, -0.66 * sz); ctx.quadraticCurveTo(-0.04 * sz, (-1.12 - fl * 0.4) * sz, -0.20 * sz, (-1.22 - fl * 0.45) * sz); ctx.stroke();
      ctx.fillStyle = mass(c1, 0.44, -0.64, 0.18); EL(0.44 * sz, -0.64 * sz, 0.17 * sz, 0.1 * sz, -0.2); ctx.fill(); ctx.strokeStyle = alpha(shade(c1, 0.5), 0.7); ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = C(PAL.emberHot); PT([[0.5, -0.6], [0.62, -0.58], [0.52, -0.55]]); ctx.fill();   // the glowing jaw
      ctx.fillStyle = c2; PT([[0.4, -0.7], [0.34, -0.86], [0.46, -0.72]]); ctx.fill();   // a horn
      glowEye(0.48 * sz, -0.68 * sz, Math.max(1, 0.03 * sz), PAL.emberHot);
      break;
    }
    case 'champion': {
      // a plumed champion in full plate: crest, glowing visor slit, spiked pauldrons, tabard, a blade that brightens before it falls
      const w = Math.sin(ph) * 0.08 * sz;
      const armor = C('#6d6a86'), dk = shade(armor, 0.35);
      ctx.strokeStyle = dk; ctx.lineWidth = 0.14 * sz;
      ctx.beginPath(); ctx.moveTo(-0.1 * sz, -0.4 * sz); ctx.lineTo(-0.1 * sz + w, -0.03 * sz); ctx.moveTo(0.1 * sz, -0.4 * sz); ctx.lineTo(0.1 * sz - w, -0.03 * sz); ctx.stroke();
      ctx.fillStyle = dk; EL(-0.1 * sz + w, -0.03 * sz, 0.1 * sz, 0.05 * sz); ctx.fill(); EL(0.1 * sz - w, -0.03 * sz, 0.1 * sz, 0.05 * sz); ctx.fill();
      ctx.fillStyle = C(PAL.gloom); ctx.beginPath(); ctx.moveTo(-0.15 * sz, -1.0 * sz); ctx.quadraticCurveTo(-0.62 * sz, -0.62 * sz + Math.sin(t * 3) * 0.05 * sz, -0.5 * sz, -0.16 * sz); ctx.lineTo(-0.1 * sz, -0.35 * sz); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = alpha(PAL.gold, 0.8); ctx.lineWidth = Math.max(1, 0.025 * sz); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-0.22 * sz, -1.0 * sz, 0.44 * sz, 0.62 * sz, 0.1 * sz);
      const gr = ctx.createLinearGradient(-0.2 * sz, 0, 0.2 * sz, 0); gr.addColorStop(0, tint(armor, 0.35)); gr.addColorStop(1, shade(armor, 0.2));
      ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = hook(armor, 0.8); ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = C(PAL.gloom2); PT([[-0.09, -0.98], [0.09, -0.98], [0.1, -0.46], [0, -0.4], [-0.1, -0.46]]); ctx.fill();   // tabard
      ctx.fillStyle = C(PAL.gold); PT([[0, -0.84], [0.05, -0.72], [0, -0.6], [-0.05, -0.72]]); ctx.fill();
      ctx.fillStyle = C(shade(armor, 0.05)); for (const k of [-1, 1]) { EL(k * 0.26 * sz, -0.96 * sz, 0.12 * sz, 0.09 * sz, k * 0.4); ctx.fill(); ctx.strokeStyle = hook(armor); ctx.stroke(); }
      ctx.fillStyle = C(PAL.cream); PT([[-0.3, -1.0], [-0.34, -1.18], [-0.24, -1.02]]); ctx.fill(); PT([[0.3, -1.0], [0.34, -1.18], [0.24, -1.02]]); ctx.fill();   // pauldron spikes
      ctx.fillStyle = armor; CI(0, -1.18 * sz, 0.17 * sz); ctx.fill(); ctx.strokeStyle = hook(armor); ctx.stroke();
      ctx.fillStyle = C(PAL.emberHot); ctx.fillRect(0.0 * sz, -1.21 * sz, 0.14 * sz, Math.max(1.4, 0.035 * sz));   // the visor slit
      ctx.fillStyle = C(PAL.gloom2); PT([[-0.06, -1.32], [-0.1, -1.56], [0.0, -1.34], [0.06, -1.6], [0.08, -1.32]]); ctx.fill();   // crest
      ctx.fillStyle = C(PAL.coral); PT([[-0.2, -1.3], [-0.5, -1.4 + Math.sin(t * 6) * 0.04], [-0.28, -1.2]]); ctx.fill();   // a plume that streams
      ctx.save(); ctx.translate(0.24 * sz, -0.76 * sz); ctx.rotate(e.atk > 0 ? -2.2 + e.atk * 2.8 : 0.2 - wind * 1.3);
      const hot = wind * 0.9;
      ctx.strokeStyle = hot > 0.05 ? mixHex('#d6d3e0', '#fff4c8', hot) : '#d6d3e0'; ctx.lineWidth = Math.max(1.6, 0.075 * sz); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -0.82 * sz); ctx.stroke();
      ctx.strokeStyle = C(PAL.gold); ctx.lineWidth = Math.max(1.2, 0.04 * sz); ctx.beginPath(); ctx.moveTo(-0.08 * sz, -0.02 * sz); ctx.lineTo(0.08 * sz, -0.02 * sz); ctx.stroke();
      if (hot > 0.05) drawGlowSignal(ctx, 0, -0.5 * sz, 0.4 * sz, '#fff0b0', 0.5 * hot);
      ctx.restore();
      break;
    }
  }
  ctx.restore();
}
function eyes(ctx, x, y, r, c) {
  ctx.fillStyle = '#fff8ea';
  ctx.beginPath(); ctx.arc(x - r * 1.3, y, r * 1.1, 0, TAU); ctx.arc(x + r * 1.3, y, r * 1.1, 0, TAU); ctx.fill();
  ctx.fillStyle = c;
  ctx.beginPath(); ctx.arc(x - r * 1.0, y, r * 0.6, 0, TAU); ctx.arc(x + r * 1.6, y, r * 0.6, 0, TAU); ctx.fill();
}

// ------------------------------------------------------------------ Rift portal (live)
export function drawRift(ctx, sx, sy, s, t, power, top, col = null) {
  const ca = col ? col.a : PAL.lavender, cb = col ? col.b : PAL.gloom, cc = col ? col.core : '#f6e3ff';
  const r = (1.6 + power * 0.9) * s;
  ctx.save();
  ctx.translate(sx, sy);
  if (top) ctx.scale(1, 0.55);
  else ctx.translate(0, -r * 1.05);
  for (let i = 0; i < 6; i++) {
    const a0 = t * (0.4 + i * 0.1) * (i % 2 ? -1 : 1) + i;
    ctx.strokeStyle = alpha(i % 2 ? ca : cb, 0.5 + power * 0.3);   // the rings carry the portal's shape: strong enough to read against grass by day
    ctx.lineWidth = Math.max(1.5, s * (0.4 - i * 0.045));
    ctx.beginPath(); ctx.ellipse(0, 0, r * (1 - i * 0.12), r * (top ? 1 - i * 0.12 : 1.15 - i * 0.12), 0, a0, a0 + Math.PI * 1.3); ctx.stroke();
  }
  const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.88);
  gr.addColorStop(0, alpha(cc, 0.86 + power * 0.1));   // a bright heart, so the portal is a lit opening and not a haze
  gr.addColorStop(0.3, alpha(mixHex(cc, ca, 0.4), 0.66));
  gr.addColorStop(0.52, alpha(ca, 0.46));
  gr.addColorStop(0.78, alpha(cb, 0.12));
  gr.addColorStop(1, alpha(cb, 0));
  ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.88, r * (top ? 0.88 : 1.02), 0, 0, TAU); ctx.fill();
  ctx.restore();
}

// arch-stones around the rift (static)
export function riftFrameSprite() {
  const top = cam.view === 'top';
  if (CRAFT) return cfRiftFrame(top);
  return sprite('riftframe', 6.4, top ? 2.4 : 4.8, (g, view, px) => {
    groundShadow(g, 3.2, 0.32);
    const stones = top ? [[-2.4, 0], [2.4, 0], [-1.6, -1.2], [1.6, -1.2], [0, -1.6]] : [[-2.1, 0], [2.1, 0], [-2.3, -1.6], [2.3, -1.6], [-1.6, -3.4], [1.6, -3.4], [0, -4.1]];
    stones.forEach(([x, y], i) => {
      const col = mixHex(PAL.stone, PAL.lavender, 0.32);
      g.beginPath(); g.ellipse(x, y - 0.45, 0.47, 0.57, i * 0.4, 0, TAU);
      g.fillStyle = cylGrad(g, x - 0.47, x + 0.47, col, 0.28, 0.34); g.fill(); outline(g, PAL.stoneDark, px);
      // sunlit upper-left facet + glowing carved rune
      g.fillStyle = alpha(tint(col, 0.42), 0.38);
      g.beginPath(); g.ellipse(x - 0.14, y - 0.62, 0.18, 0.26, i * 0.4, 0, TAU); g.fill();
      g.fillStyle = alpha(PAL.lavender, 0.85); g.beginPath(); g.arc(x, y - 0.5, 0.085, 0, TAU); g.fill();
    });
    return {};
  });
}

// ------------------------------------------------------------------ misc live bits
export function drawCore(ctx, sx, sy, s, t, hp, pulse) {
  const bob = Math.sin(t * 1.4) * 0.12 * s;
  const sz = 0.75 * s;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.rotate(Math.sin(t * 0.7) * 0.06);
  const c = mixHex(PAL.stoneDark, PAL.core, 0.25 + 0.75 * hp);
  const gr = ctx.createLinearGradient(-sz, -sz, sz, sz);
  gr.addColorStop(0, tint(c, 0.6)); gr.addColorStop(0.5, c); gr.addColorStop(1, shade(c, 0.25));
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.moveTo(0, -sz * 1.5); ctx.lineTo(sz * 0.62, -sz * 0.2); ctx.lineTo(0, sz * 0.9); ctx.lineTo(-sz * 0.62, -sz * 0.2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = alpha(PAL.coreHot, 0.9); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = alpha('#ffffff', 0.55 + pulse * 0.3);
  ctx.beginPath(); ctx.moveTo(0, -sz * 1.5); ctx.lineTo(-sz * 0.22, -sz * 0.2); ctx.lineTo(0, sz * 0.3); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawBanner(ctx, x, y, s, t, col, speed = 1) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(0, 0);
  const L = 0.9 * s, Hh = 0.45 * s;
  for (let i = 0; i <= 6; i++) { const u = i / 6; ctx.lineTo(u * L, Math.sin(t * 5 * speed - u * 4) * 0.08 * s * u); }
  for (let i = 6; i >= 0; i--) { const u = i / 6; ctx.lineTo(u * L, Hh + Math.sin(t * 5 * speed - u * 4) * 0.08 * s * u - u * 0.1 * s); }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function clampSpriteScale(v) { return clamp(v, 0.3, 3); }
