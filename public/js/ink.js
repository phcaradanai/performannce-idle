// Storybook Ink (art-direction version, see artdir.js): a figure is painted into a scratch canvas, then laid on the
// scene over a thin contour of its own silhouette in the palette's ink. The contour is a tint of the ink, partly
// transparent and never black, so the figure separates from busy ground at dock size the way an illustrated scene
// reads, while it still takes the key light, the grade and the Watercolor pass like everything else.
// Only the `storybook` version calls this; the current art never does.
import { PAL, mixHex, theme } from './util.js';
import { contourWidth } from './contours.js';
import { cam } from './cam.js';

let depth = 0;   // a figure drawn inside another inked figure (a bard is a person) is not inked twice
const pool = { a: null, b: null, c: null };
// While a figure is inked, light it casts (a lantern's glow) goes to its own layer: laid over the figure, never outlined.
let inkG = null, lightG = null, lightUsed = false;
export function lightLayer(g) {
  if (!inkG || g !== inkG) return null;
  lightUsed = true; lightG.setTransform(g.getTransform()); return lightG;
}
function canvas(k, w, h) {
  let c = pool[k];
  if (!c) { c = pool[k] = document.createElement('canvas'); c.width = 64; c.height = 64; }
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, Math.ceil(w / 32) * 32); c.height = Math.max(c.height, Math.ceil(h / 32) * 32); }
  return c;
}
let inkKey = '', inkCol = '', liftCol = '#fff6e4';
export function inkColor() {
  const k = PAL.ink + theme.shadeCol;
  if (k !== inkKey) { inkKey = k; inkCol = mixHex(PAL.ink, theme.shadeCol, 0.45); liftCol = PAL.cream || '#fff6e4'; }
  return inkCol;
}

// Paint `draw(g)` (same coordinates as ctx) inside the box x0..x1, y0..y1 (ctx units) with a contour `w` device px wide.
// Cost: two small scratch canvases and two draws on the scene per figure (no canvas filter: that tripled the paint time).
export function inked(ctx, x0, y0, x1, y1, w, draw, a = 0.72, lift = 0.07, col = null) {
  if (depth > 0 || w <= 0) { draw(ctx); return; }
  const m = ctx.getTransform();
  // the box in device pixels (any rotation or zoom the caller has applied is carried into the scratch)
  const pts = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
  const pad = Math.ceil(w) + 2;
  const bx = Math.floor(Math.min(...pts.map((p) => p[0]))) - pad, by = Math.floor(Math.min(...pts.map((p) => p[1]))) - pad;
  const bw = Math.ceil(Math.max(...pts.map((p) => p[0]))) + pad - bx, bh = Math.ceil(Math.max(...pts.map((p) => p[1]))) + pad - by;
  if (bw <= 0 || bh <= 0 || bw * bh > 4e6) { draw(ctx); return; }
  const A = canvas('a', bw, bh), g = A.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, bw, bh);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.setTransform(m.a, m.b, m.c, m.d, m.e - bx, m.f - by);
  const C = depth === 0 ? canvas('c', bw, bh) : null;
  const prevInk = inkG, prevLight = lightG;
  if (C) { lightG = C.getContext('2d'); lightG.setTransform(1, 0, 0, 1, 0, 0); lightG.clearRect(0, 0, bw, bh); inkG = g; lightUsed = false; }
  depth++;
  try { draw(g); } finally { depth--; inkG = prevInk; if (!C) lightG = prevLight; }
  const lit = C && lightUsed;
  // lift the figure's own value a little, so a light fill sits inside a darker contour (an illustration, not a blob)
  inkColor();
  if (lift > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = lift; g.fillStyle = liftCol; g.fillRect(0, 0, bw, bh); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  // the contour: the silhouette stamped around itself in the scratch, tinted ink, then laid down in one draw
  const B = canvas('b', bw, bh), s = B.getContext('2d');
  s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, bw, bh);
  s.globalCompositeOperation = 'source-over';
  const d = w, e = w * 0.7;
  const dirs = w < 1.3 ? [[d, 0], [-d, 0], [0, d], [0, -d]] : [[d, 0], [-d, 0], [0, d], [0, -d], [e, e], [-e, e], [e, -e], [-e, -e]];
  for (const [dx, dy] of dirs) s.drawImage(A, 0, 0, bw, bh, dx, dy, bw, bh);
  s.globalCompositeOperation = 'source-in'; s.fillStyle = col || inkColor(); s.fillRect(0, 0, bw, bh);
  s.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const ga = ctx.globalAlpha;
  ctx.globalAlpha = ga * a;
  ctx.drawImage(B, 0, 0, bw, bh, bx, by, bw, bh);
  ctx.globalAlpha = ga;
  ctx.drawImage(A, 0, 0, bw, bh, bx, by, bw, bh);
  if (lit) ctx.drawImage(C, 0, 0, bw, bh, bx, by, bw, bh);
  ctx.restore();
}
// contour width in device pixels for a figure `hPx` tall on screen: a hairline at dock size, a little more up close
export function inkWidth(ctx, hPx) {
  const m = ctx.getTransform(), k = Math.hypot(m.a, m.b);
  const h = hPx * k;
  return h < 5 ? 0 : Math.min(2.2, 0.75 + h * 0.018);
}
export const isInking = () => depth > 0;

// Workshop Ink: a creature (farm animal, companion, cat, wild animal) gets the same slim silhouette contour as a foe.
// `paint(g, part)` draws its contact shadow when part is 'shadow', its body when 'body', and everything when null (an
// animal drawn inside another inked figure). The shadow is laid on the scene first and stays outside the contour.
// x0..y1 is the body's box in ctx units; a box that misses part of the body would clip it, so keep it generous.
let bodyKey = '', bodyCol = '';
export function inkedBody(ctx, x0, y0, x1, y1, paint) {
  if (depth > 0) { paint(ctx, null); return; }
  const m = ctx.getTransform(), dpr = cam.dpr || 1;
  const k = Math.hypot(m.a, m.b) / dpr;   // CSS px per ctx unit, zoom included
  // a creature only a few pixels tall stays a dab of colour: a contour would turn it into an ink blot (as Storybook's inkWidth)
  if ((y1 - y0) * k < 15) { paint(ctx, null); return; }
  paint(ctx, 'shadow');
  const w = contourWidth(1.05 * Math.max(0.6, Math.min(2.2, k))) * dpr;
  // the same line as the foes' (art.js inkedFigure): soft charcoal tinted by the scene's shade
  const key = PAL.ink + theme.shadeCol;
  if (key !== bodyKey) { bodyKey = key; bodyCol = mixHex(PAL.ink, theme.shadeCol || PAL.lavender, 0.3); }
  inked(ctx, x0, y0, x1, y1, w, (g) => paint(g, 'body'), 0.78, 0, bodyCol);
}
