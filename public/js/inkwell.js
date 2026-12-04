// Inkwell: the hand-inked storybook art direction (see artdir.js and docs/ART_BIBLE.md).
// A small drawing kit shared by every Inkwell painter:
//   - one warm ink, never black, taken from the palette's own shadow hue;
//   - hand-drawn paths (a seeded wobble, so a line never "boils" between frames or sprite rebuilds);
//   - flat local colour with one hard cel shadow and a lit edge, instead of soft gradients;
//   - ink marks for material (planks, shingles, stones, grass tufts) instead of soft dabs.
// Static art bakes all of this into cached sprites once, so it costs nothing per frame.
import { IW, VALLEY, OVERLOOK } from './artdir.js';
import { PAL, theme, mixHex, shade, tint, alpha, retune, mulberry, TAU, clamp } from './util.js';
import { contourWidth } from './contours.js';
export { IW };

// ------------------------------------------------------------------ palette
// Lost and Found Co.-style clarity: richer local colour and a wider value range than the classic look, so forms
// separate by colour and value at dock size. Applied once per palette change, after the classic harmony pass.
const LAND = ['grass', 'grass2', 'grass3', 'grassLight', 'groundFar', 'groundNear', 'topFar', 'topMid', 'moss', 'forest', 'pine', 'pineDark',
  'treeOak', 'treePine', 'treeBirch', 'treeAutumn', 'treeline'];
const ROOFS = ['roofRed', 'roofBlue', 'roofMoss', 'roofPlum', 'roofSand'];
const ACCENT = ['coral', 'mustard', 'lavender', 'sage', 'rose', 'teal', 'peach', 'gold', 'goldDark', 'ember', 'blossom', 'blossomDark',
  'autumn', 'sky', 'water', 'waterDeep', 'treeBlossom'];
export function inkPalette(P, sn, shadeCol) {
  for (const k of LAND) if (P[k]) P[k] = retune(P[k], { c: 1.55, l: -0.035 });
  if (sn !== 3) {
    P.grass = retune(P.grass, { c: 1.12, l: 0.01, to: '#a7c64a', t: 0.22 });
    P.grassLight = retune(P.grassLight, { c: 1.1, l: 0.0, to: '#d6d65a', t: 0.2 });
    P.groundFar = retune(P.groundFar, { c: 1.1, to: '#b9c95a', t: 0.16 });
    P.treeOak = retune(P.treeOak, { l: -0.02, to: '#5e9a45', t: 0.2 });
  }
  for (const k of ROOFS) if (P[k]) P[k] = retune(P[k], { c: 1.55, l: -0.07 });
  for (const k of ACCENT) if (P[k]) P[k] = retune(P[k], { c: 1.4, l: -0.03 });
  for (const k of ['wood', 'wood2', 'woodDark']) P[k] = retune(P[k], { c: 1.45, l: -0.05, to: '#a0582c', t: 0.12 });
  for (const k of ['stone', 'stone2', 'stoneDark']) P[k] = retune(P[k], { c: 1.05, l: -0.02 });
  for (const k of ['plaster', 'plaster2', 'wall1', 'wall2', 'wall3', 'wall4']) P[k] = retune(P[k], { c: 1.6, l: -0.01, to: '#f4dca8', t: 0.1 });
  for (const k of ['road', 'road2', 'dirt', 'wheat', 'wheat2', 'wheatHead']) P[k] = retune(P[k], { c: 1.5, l: -0.04 });
  for (const k of ['hill1', 'hill2', 'hill3']) P[k] = retune(P[k], { c: 1.35, l: -0.03 });
  P.haze = retune(P.haze, { c: 0.9 });
  P.ink = mixHex('#2f2029', shadeCol || '#46385f', 0.28);
  if (VALLEY) {
    P.ink = mixHex(P.ink, shadeCol, 0.38);
    // Keep the strongest reds and golds on roofs, clothing and action.
    for (const key of ['grass', 'grassLight', 'groundFar', 'treeline']) P[key] = retune(P[key], { c: 0.85 });
  }
  if (OVERLOOK) P.ink = retune(P.ink, { c: 0.56, l: -0.018 });
}
export function inkSky(sky) {
  return sky.map(([u, z, h]) => [u, retune(z, { c: 1.35, l: -0.04 }), retune(h, { c: 1.15, l: -0.01 })]);
}

// ------------------------------------------------------------------ ink
let inkKey = '', inkC = '#2f2029', inkSoft = '#2f2029';
export function inkCol() {
  const k = PAL.ink + theme.shadeCol;
  if (k !== inkKey) { inkKey = k; inkC = PAL.ink; inkSoft = mixHex(PAL.ink, theme.shadeCol, 0.4); }
  return inkC;
}
export function inkSoftCol() { inkCol(); return inkSoft; }
// Line width in painter units. Interior marks can use a fraction of the silhouette weight.
export const LW = (px, k = 1) => OVERLOOK ? contourWidth(px, k) : Math.max(px * 1.05, VALLEY ? 0.048 : 0.062) * k;

// Ink strokes can be deferred: in Watercolor the wash is laid first and the line goes down after it, the way
// ink-and-wash is made, so the paint pass never smears the drawing. `sprite()` opens and closes the session.
let pending = null;
export function beginInkSession(defer) { pending = defer ? [] : null; }
export function endInkSession(g) {
  const list = pending; pending = null;
  if (!list || !list.length) return;
  g.save();
  for (const s of list) {
    g.setTransform(s.m); g.strokeStyle = s.col; g.lineWidth = s.w; g.globalAlpha = s.a; g.lineCap = 'round'; g.lineJoin = 'round';
    g.stroke(s.p);
  }
  g.restore();
}
export function stroke(g, p, w, col = inkCol(), a = 1) {
  if (pending) { pending.push({ p, m: g.getTransform(), w, col, a }); return; }
  const ga = g.globalAlpha;
  g.strokeStyle = col; g.lineWidth = w; g.globalAlpha = ga * a; g.stroke(p); g.globalAlpha = ga;
}
export function fill(g, p, col) { g.fillStyle = col; g.fill(p); }
// fill + ink in one call
export function inked(g, p, col, w, a = 1) { g.fillStyle = col; g.fill(p); stroke(g, p, w, inkCol(), a); }

// ------------------------------------------------------------------ hand-drawn paths
// a polygon (or polyline) whose edges are subdivided and nudged sideways by a seeded wobble
export function wpoly(pts, seed = 1, amp = 0.028, closed = true, step = 0.42) {
  const r = mulberry(seed * 7919 + 13), p = new Path2D();
  const n = pts.length, edges = closed ? n : n - 1;
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < edges; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    const m = Math.max(1, Math.round(len / step));
    const nx = -dy / (len || 1), ny = dx / (len || 1);
    for (let j = 1; j <= m; j++) {
      const u = j / m, wob = j === m ? 0 : (r() - 0.5) * 2 * amp;
      p.lineTo(x0 + dx * u + nx * wob, y0 + dy * u + ny * wob);
    }
  }
  if (closed) p.closePath();
  return p;
}
export const wline = (pts, seed, amp = 0.025) => wpoly(pts, seed, amp, false);
// a hand-drawn ellipse
export function wellipse(cx, cy, rx, ry, seed = 1, jit = 0.045, n = 18) {
  const r = mulberry(seed * 104729 + 7), p = new Path2D();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU, k = i === n ? 0 : (r() - 0.5) * 2 * jit;
    const x = cx + Math.cos(a) * rx * (1 + k), y = cy + Math.sin(a) * ry * (1 + k);
    i ? p.lineTo(x, y) : p.moveTo(x, y);
  }
  p.closePath();
  return p;
}
// a scalloped, cloud-like outline (canopies, bushes, smoke, clouds): `n` bumps round an ellipse
export function scallop(cx, cy, rx, ry, n = 9, depth = 0.22, seed = 1, rot = 0) {
  const r = mulberry(seed * 6271 + 3), p = new Path2D();
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU + (r() - 0.5) * 0.25;
    const k = 1 + (r() - 0.5) * 0.18;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const ox = mx - cx, oy = my - cy, ol = Math.hypot(ox / rx, oy / ry) || 1;
    const bulge = 1 + depth * (0.75 + r() * 0.5);
    p.quadraticCurveTo(cx + (ox / ol) * bulge, cy + (oy / ol) * bulge, x1, y1);
  }
  p.closePath();
  return p;
}
// short parallel strokes inside a clip (hatching in shadow, rain on glass, grain)
export function hatch(g, clip, x0, y0, x1, y1, gap, ang, w, col = inkCol(), a = 0.45) {
  g.save(); g.clip(clip);
  const p = new Path2D(), c = Math.cos(ang), s = Math.sin(ang), L = Math.hypot(x1 - x0, y1 - y0);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  for (let d = -L; d <= L; d += gap) { p.moveTo(cx + -s * d - c * L, cy + c * d - s * L); p.lineTo(cx + -s * d + c * L, cy + c * d + s * L); }
  g.strokeStyle = col; g.lineWidth = w; g.globalAlpha *= a; g.stroke(p);   // drawn now even in a deferred session (it needs the clip)
  g.restore();
}
// a quick open mark path from segments [[x0,y0,x1,y1], ...]
export function marks(segs) {
  const p = new Path2D();
  for (const [a, b, c, d] of segs) { p.moveTo(a, b); p.lineTo(c, d); }
  return p;
}
// one cel step: the lit local colour and its hard shadow (toward the palette's shadow hue)
export const lit = (c, k = 0.12) => tint(c, k);
export const dark = (c, k = 0.36) => shade(c, k);
export function rect(x, y, w, h, seed = 1, amp = 0.022) { return wpoly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], seed, amp); }
export { mulberry, TAU, alpha, mixHex, shade, tint, clamp, PAL };
