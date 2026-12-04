// Crafted Ink: the one standard every asset is held to (docs/ART_BIBLE.md, "The crafted standard").
// The Inkwell cottage already met it; this kit makes the same choices for everything else, so a wheelbarrow, a signpost
// or a garden bench is built from the same light, faces, edges and contact as a landmark.
//
//   LIGHT   one warm light from the upper left and a little in front. A lit face takes the palette's key light (tint),
//           a turned-away face takes the palette's shadow hue (shade), and cast and contact shadows fall right and down.
//   FACES   anything with depth shows a second face: a return wall, the thickness of a board, the lip of a rim, the
//           tread of a wheel. Front 1.0, top lit +0.14, side/return in shade 0.34-0.4, underside/inside 0.5.
//   EDGES   one warm ink. The silhouette is the heaviest line (OUT), structure inside a form is lighter (IN), material
//           marks are lightest and broken (FINE). Never black, never a hairline below one device pixel.
//   CONTACT everything that touches the ground sits in a palette-tinted contact shadow: a tight dark core where it
//           touches and a soft wider pool offset away from the light. Posts, wheels and trunks always get one.
//   MATTER  material is said with a few marks, not texture: wood grain along the length, end grain on a cut post,
//           iron with a single hard highlight, stone in courses, cloth with a fold shadow, glass with one glint.
//
// Every function takes `px`, the size of one device pixel in the units being drawn, so the same call works inside a
// cached sprite (world units) or on the foreground canvas (screen pixels).
import { CRAFT, VALLEY, OVERLOOK } from './artdir.js';
import { contourWidth } from './contours.js';
import { PAL, theme, mixHex, alpha, shade, tint, mulberry, TAU, clamp } from './util.js';
import { inkCol, stroke, fill, wpoly, wline, wellipse, marks } from './inkwell.js';
export { CRAFT };

// ------------------------------------------------------------------ values
export const LIGHT = [-0.6, -0.8];               // direction the light comes FROM (screen space, y down)
export const FACE = { top: 0.14, side: 0.36, under: 0.5 };
export const litC = (c, k = FACE.top) => tint(c, k);
export const sideC = (c, k = FACE.side) => shade(c, k);
export const underC = (c, k = FACE.under) => shade(c, k);
// ink weights: silhouette, structure, material marks (multiples of one device pixel, never below one)
export const EDGE = { out: 1.5, in: 1.05, fine: 0.8 };
const OVERLOOK_EDGE = { out: 1, in: 0.68, fine: 0.48 };
export const lw = (px, tier = 'out', size = 1) => OVERLOOK
  ? contourWidth(px, OVERLOOK_EDGE[tier] * clamp(size, 0.85, 1.18))
  : Math.max(px, px * EDGE[tier] * clamp(size, 0.8, 2.2));

// ------------------------------------------------------------------ contact
// a contact shadow on the ground at (x, y): a soft pool offset away from the light and a tight dark core
export function contact(g, x, y, rx, ry = rx * 0.28, a = 0.34) {
  const sc = theme.shadeCol;
  g.fillStyle = alpha(sc, a * 0.5);
  g.beginPath(); g.ellipse(x + rx * 0.22, y + ry * 0.1, rx * 1.15, ry * 1.15, 0, 0, TAU); g.fill();
  g.fillStyle = alpha(sc, a);
  g.beginPath(); g.ellipse(x + rx * 0.06, y, rx * 0.62, ry * 0.5, 0, 0, TAU); g.fill();
}

// ------------------------------------------------------------------ posts and rods
// A round post from (x, yb) up to (x2, yt), radius r: lit left band, body, shaded right third, ink silhouette.
// `cap` draws the cut end grain at the top (wood) or a domed finial (iron).
export function post(g, x, yb, yt, r, col, px, { lean = 0, cap = 'grain', seed = 1, contactA = 0.34 } = {}) {
  const x2 = x + lean;
  if (contactA) contact(g, x + r * 0.2, yb, r * 2.4, r * 0.75, contactA);
  const body = wpoly([[x - r, yb], [x + r, yb], [x2 + r, yt], [x2 - r, yt]], seed, 0.004);
  fill(g, body, col);
  g.save(); g.clip(body);
  g.fillStyle = sideC(col); g.beginPath(); g.moveTo(x + r * 0.3, yb + 1); g.lineTo(x2 + r * 0.3, yt - 1); g.lineTo(x2 + r * 2, yt - 1); g.lineTo(x + r * 2, yb + 1); g.fill();
  g.fillStyle = litC(col, 0.22); g.beginPath(); g.moveTo(x - r * 0.72, yb); g.lineTo(x2 - r * 0.72, yt); g.lineTo(x2 - r * 0.38, yt); g.lineTo(x - r * 0.38, yb); g.fill();
  if (cap === 'grain') {   // a little grain along the length, in shade
    const rng = mulberry(seed * 13 + 5), m = [];
    for (let i = 0; i < 3; i++) { const u = 0.15 + rng() * 0.7, h = (yb - yt) * (0.12 + rng() * 0.2), yy = yb + (yt - yb) * u; m.push([x + lean * u - r * 0.05 + (rng() - 0.5) * r * 0.4, yy, x + lean * u - r * 0.05 + (rng() - 0.5) * r * 0.4, yy - h]); }
    stroke(g, marks(m), lw(px, 'fine'), mixHex(sideC(col, 0.5), inkCol(), 0.3), 0.5);
  }
  g.restore();
  stroke(g, body, lw(px, 'out', r / (px * 3)));
  if (cap === 'grain') {
    const e = wellipse(x2, yt, r, r * 0.38, seed + 3, 0.02, 12);
    fill(g, e, litC(col, 0.3)); stroke(g, e, lw(px, 'in'));
  } else if (cap === 'knob') {
    const k = wellipse(x2, yt - r * 0.5, r * 1.15, r * 1.0, seed + 3, 0.02, 12);
    fill(g, k, col); g.save(); g.clip(k); g.fillStyle = sideC(col); g.beginPath(); g.arc(x2 + r * 0.6, yt - r * 0.1, r * 1.1, 0, TAU); g.fill(); g.restore();
    stroke(g, k, lw(px, 'in'));
    glint(g, x2 - r * 0.4, yt - r * 0.85, r * 0.3, px);
  }
}
// one hard glint on metal or glass (the only highlight a small metal part needs)
export function glint(g, x, y, r, px, a = 0.85) {
  g.fillStyle = alpha('#fffdf4', a);
  g.beginPath(); g.ellipse(x, y, Math.max(r, px * 0.9), Math.max(r * 0.6, px * 0.7), -0.6, 0, TAU); g.fill();
}

// ------------------------------------------------------------------ boards and slabs
// A flat board (a sign, a shelf, a tabletop seen edge-on...) given as its FRONT outline `pts`, with thickness `th` shown
// as a side face toward the lower right (away from the light). Front lit at its top edge, edge face in shade, grain.
export function board(g, pts, th, col, px, { seed = 1, grain = true, dx = th * 0.55, dy = th } = {}) {
  // the thickness: the outline offset toward the lower right, filled in shade behind the front
  const back = wpoly(pts.map(([a, b]) => [a + dx, b + dy]), seed + 1, 0.004);
  fill(g, back, sideC(col, 0.42));
  // bridge the offset so the edge face is solid along every silhouette edge
  g.fillStyle = sideC(col, 0.42);
  for (let i = 0; i < pts.length; i++) {
    const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length];
    g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(c + dx, d + dy); g.lineTo(a + dx, b + dy); g.closePath(); g.fill();
  }
  const front = wpoly(pts, seed, 0.004);
  fill(g, front, col);
  g.save(); g.clip(front);
  // the top edge catches the light; the lower edge sits in the board's own reflected shade
  let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
  for (const [a, b] of pts) { y0 = Math.min(y0, b); y1 = Math.max(y1, b); x0 = Math.min(x0, a); x1 = Math.max(x1, a); }
  const h = y1 - y0;
  g.fillStyle = litC(col, 0.2); g.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, h * 0.22 + 1);
  g.fillStyle = shade(col, 0.1); g.fillRect(x0 - 1, y1 - h * 0.22, x1 - x0 + 2, h * 0.22 + 1);
  if (grain) {
    const rng = mulberry(seed * 31 + 7), m = [];
    for (let i = 0; i < 3; i++) { const yy = y0 + h * (0.3 + i * 0.2) + (rng() - 0.5) * h * 0.08, a = x0 + (x1 - x0) * (0.08 + rng() * 0.3); m.push([a, yy, a + (x1 - x0) * (0.25 + rng() * 0.35), yy + (rng() - 0.5) * h * 0.06]); }
    stroke(g, marks(m), lw(px, 'fine'), shade(col, 0.42), 0.55);
  }
  g.restore();
  // silhouette: front and edge together; the crease between them is a lighter structure line
  const outline = new Path2D();
  outline.addPath(back); outline.addPath(front);
  stroke(g, back, lw(px, 'out'));
  stroke(g, front, lw(px, 'in'));
  return front;
}

// A 3/4 box (crate, block, plinth): front face, a lit top and a shaded right side. (x, yb) is the front bottom centre.
export function box3(g, x, yb, w, h, d, col, px, { seed = 1, top = true, planks = 0 } = {}) {
  const dx = d * 0.62, dy = d * 0.42;
  const L = x - w / 2, R = x + w / 2, T = yb - h;
  const side = wpoly([[R, yb], [R + dx, yb - dy], [R + dx, T - dy], [R, T]], seed + 1, 0.006);
  fill(g, side, sideC(col));
  const front = wpoly([[L, yb], [R, yb], [R, T], [L, T]], seed, 0.006);
  fill(g, front, col);
  let lid = null;
  if (top) { lid = wpoly([[L, T], [R, T], [R + dx, T - dy], [L + dx, T - dy]], seed + 2, 0.006); fill(g, lid, litC(col)); }
  if (planks) {
    const m = []; for (let i = 1; i < planks; i++) { const yy = yb - (h * i) / planks; m.push([L + px, yy, R - px, yy]); m.push([R, yy, R + dx, yy - dy]); }
    stroke(g, marks(m), lw(px, 'fine'), shade(col, 0.45), 0.6);
  }
  stroke(g, side, lw(px, 'in')); if (lid) stroke(g, lid, lw(px, 'in'));
  stroke(g, front, lw(px, 'in'));
  const sil = wpoly(top ? [[L, yb], [R, yb], [R + dx, yb - dy], [R + dx, T - dy], [L + dx, T - dy], [L, T]] : [[L, yb], [R, yb], [R + dx, yb - dy], [R + dx, T - dy], [R, T], [L, T]], seed + 3, 0.004);
  stroke(g, sil, lw(px, 'out'));
  return { front, side, lid };
}

// ------------------------------------------------------------------ wheels and rims
// A wheel seen nearly side-on: the far edge of the tyre shows as a crescent of tread (thickness) to the right, then the
// near face with felloe, spokes and a hub with one glint. Sits on a contact shadow.
export function wheel(g, cx, cy, r, col, px, { seed = 1, spokes = 6, tread = 0.22, metal = PAL.stoneDark, contactA = 0.36 } = {}) {
  if (contactA) contact(g, cx + r * 0.1, cy + r, r * 0.95, r * 0.24, contactA);
  const t = r * tread;
  const far = wellipse(cx + t * 0.9, cy, r * 0.96, r, seed + 2, 0.01, 18);
  fill(g, far, sideC(col, 0.48)); stroke(g, far, lw(px, 'out'));
  const rim = wellipse(cx, cy, r * 0.9, r, seed, 0.01, 18);
  fill(g, rim, col);
  g.save(); g.clip(rim);
  g.fillStyle = sideC(col); g.beginPath(); g.ellipse(cx + r * 0.35, cy + r * 0.35, r * 0.95, r, 0, 0, TAU); g.fill();
  g.restore();
  // iron tyre band and the felloe's inner edge
  g.strokeStyle = metal; g.lineWidth = Math.max(px * 1.2, r * 0.12); g.beginPath(); g.ellipse(cx, cy, r * 0.84, r * 0.94, 0, 0, TAU); g.stroke();
  const inner = wellipse(cx, cy, r * 0.62, r * 0.7, seed + 4, 0.01, 16);
  fill(g, inner, underC(col, 0.55));
  const sp = [];
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU + 0.3; sp.push([cx, cy, cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.7]); }
  stroke(g, marks(sp), Math.max(px * 1.4, r * 0.13), col);
  stroke(g, marks(sp), lw(px, 'fine'), inkCol(), 0.45);
  const hub = wellipse(cx, cy, r * 0.2, r * 0.22, seed + 5, 0.02, 10);
  fill(g, hub, metal); stroke(g, hub, lw(px, 'in'));
  glint(g, cx - r * 0.07, cy - r * 0.08, r * 0.06, px);
  stroke(g, rim, lw(px, 'out'));
  stroke(g, inner, lw(px, 'in'), inkCol(), 0.8);
}

// An open container's rim (a tub, a basin, a barrow tray, a well): `outer` is the lip ellipse; the far inner wall shows
// in shade below the lip, the near lip has a lit top and a visible thickness `th`.
export function rim(g, cx, cy, rx, ry, th, col, px, { seed = 1, inside = null } = {}) {
  const lip = wellipse(cx, cy, rx, ry, seed, 0.012, 20);
  fill(g, lip, litC(col, 0.22));
  const hole = wellipse(cx + th * 0.2, cy + th * 0.15, rx - th, ry - th * 0.7, seed + 1, 0.012, 20);
  fill(g, hole, underC(inside || col, 0.5));
  // the far inner wall: lit where it faces the light (the right side of the hole)
  g.save(); g.clip(hole);
  g.fillStyle = sideC(inside || col, 0.25); g.beginPath(); g.ellipse(cx + rx * 0.35, cy - ry * 0.25, rx * 0.8, ry * 0.9, 0, 0, TAU); g.fill();
  g.restore();
  stroke(g, hole, lw(px, 'in'));
  stroke(g, lip, lw(px, 'out'));
  return { lip, hole };
}

// ------------------------------------------------------------------ soft forms (foliage, clouds, snow)
// A rounded mass lit from the upper left: lit cap, body, core shadow on the lower right, a reflected rim of light
// in the shade, ink silhouette. `p` is its outline path; (cx, cy, rx, ry) its bounds.
export function mass(g, p, cx, cy, rx, ry, col, px, { ink = true, inkA = 1, reflect = true, edge = 'out' } = {}) {
  fill(g, p, col);
  g.save(); g.clip(p);
  g.fillStyle = sideC(col, 0.3); g.beginPath(); g.ellipse(cx + rx * 0.38, cy + ry * 0.42, rx * 1.05, ry * 0.95, 0, 0, TAU); g.fill();
  if (reflect) { g.fillStyle = alpha(mixHex(col, theme.key, 0.25), 0.5); g.beginPath(); g.ellipse(cx + rx * 0.62, cy + ry * 0.92, rx * 0.55, ry * 0.18, -0.2, 0, TAU); g.fill(); }
  g.fillStyle = litC(col, 0.2); g.beginPath(); g.ellipse(cx - rx * 0.3, cy - ry * 0.42, rx * 0.58, ry * 0.42, -0.35, 0, TAU); g.fill();
  g.restore();
  if (ink) stroke(g, p, lw(px, edge, rx / (px * 12)), inkCol(), inkA);
}

// A snow cap laid along the top of a form from x0 to x1 at height y: a row of soft pillows, each with a cool shaded
// underside (the same pillows nudged down-right in the palette's shadow) under a top lit by the key light.
export function snowCap(g, x0, x1, y, h, px, seed = 1) {
  if (!PAL.snow) return;
  const rng = mulberry(seed * 977 + 3);
  const n = Math.max(2, Math.round((x1 - x0) / Math.max(h * 1.6, px * 4)));
  const seg = (x1 - x0) / n, bumps = [];
  for (let i = 0; i <= n; i++) bumps.push([x0 + seg * i + (rng() - 0.5) * seg * 0.3, y - h * (0.15 + rng() * 0.25), seg * (0.62 + rng() * 0.2), h * (0.55 + rng() * 0.3)]);
  const put = (col, ox, oy) => { g.fillStyle = col; g.beginPath(); for (const [bx, by, rx, ry] of bumps) { g.moveTo(bx + ox + rx, by + oy); g.ellipse(bx + ox, by + oy, rx, ry, 0, 0, TAU); } g.fill(); };
  put(alpha(theme.shadeCol, 0.25), h * 0.25, h * 0.45);
  put(mixHex(PAL.snow, theme.shadeCol, 0.2), h * 0.08, h * 0.22);
  put(PAL.snow, 0, 0);
  g.fillStyle = alpha('#ffffff', 0.6);
  for (const [bx, by, rx, ry] of bumps) { g.beginPath(); g.ellipse(bx - rx * 0.25, by - ry * 0.35, rx * 0.35, ry * 0.22, 0, 0, TAU); g.fill(); }
}
// Snow resting on a rounded mass (a bush, a canopy, a heap): the mass's own outline, clipped to its upper part and
// nudged down a little, so the cap follows the form instead of sitting on it like a plank.
export function snowOn(g, p, cx, cy, rx, ry, px, k = 0.42) {
  if (!PAL.snow) return;
  g.save(); g.clip(p);
  g.fillStyle = mixHex(PAL.snow, theme.shadeCol, 0.22);
  g.beginPath(); g.ellipse(cx - rx * 0.05, cy - ry * (1 - k) - ry * 0.02, rx * 1.15, ry * k * 1.25, 0, Math.PI, TAU); g.lineTo(cx + rx * 1.1, cy - ry * (1 - k) + ry * 0.12); g.lineTo(cx - rx * 1.2, cy - ry * (1 - k) + ry * 0.12); g.fill();
  g.fillStyle = PAL.snow;
  g.beginPath(); g.ellipse(cx - rx * 0.1, cy - ry * (1 - k) - ry * 0.06, rx * 1.15, ry * k * 1.2, 0, Math.PI, TAU); g.lineTo(cx + rx * 1.1, cy - ry * (1 - k) - ry * 0.02); g.lineTo(cx - rx * 1.2, cy - ry * (1 - k) - ry * 0.02); g.fill();
  g.restore();
  stroke(g, p, Math.max(px, px * 1.5), inkCol(), 0.35);
}
export { wpoly, wline, wellipse, marks, stroke, fill };

// ------------------------------------------------------------------ the conform pass (sprites not yet redrawn)
// A painter that has not been rebuilt still has to sit in the same world: once, when its sprite is cached, its silhouette
// gets the standard's edge (one warm-ink contour, never black), its upper-left edge catches the key light and its lower-
// right edge turns into the palette's shadow hue. Soft shadows and glows (alpha under ~0.6) are left alone.
export function conform(c, dpr = 1) {
  const g = c.getContext('2d', { willReadFrequently: true });
  const w = c.width, h = c.height;
  if (w < 4 || h < 4) return;
  const img = g.getImageData(0, 0, w, h), d = img.data, a0 = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) a0[i] = d[i * 4 + 3];
  const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const [ir, ig, ib] = hex(inkCol()), [lr, lg, lb] = hex(theme.key || '#fff4e0'), [sr, sg, sb] = hex(theme.shadeCol);
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a0[y * w + x] >= 160;
  const R = Math.max(1, Math.round(dpr * (OVERLOOK ? 0.68 : 0.9))), off = Math.max(1, Math.round(dpr * 1.6));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, p = i * 4;
    if (a0[i] < 160) {
      // contour: a clear pixel touching the solid body
      let hit = false;
      for (let dy = -R; dy <= R && !hit; dy++) for (let dx = -R; dx <= R; dx++) {
        if ((dx || dy) && (!OVERLOOK || dx * dx + dy * dy <= R * R) && solid(x + dx, y + dy)) { hit = true; break; }
      }
      if (hit) {
        const k = 0.9, ia = a0[i] / 255;
        d[p] = d[p] * ia * (1 - k) + ir * k;
        d[p + 1] = d[p + 1] * ia * (1 - k) + ig * k;
        d[p + 2] = d[p + 2] * ia * (1 - k) + ib * k;
        d[p + 3] = Math.max(a0[i], OVERLOOK ? 157 : VALLEY ? 174 : 225);
      }
      continue;
    }
    // form light along the silhouette: lit toward the light, shade away from it
    if (!solid(x - off, y - off) || !solid(x, y - off - 1)) { d[p] += (lr - d[p]) * 0.3; d[p + 1] += (lg - d[p + 1]) * 0.3; d[p + 2] += (lb - d[p + 2]) * 0.3; }
    else if (!solid(x + off, y + off) || !solid(x + off + 1, y)) { d[p] += (sr - d[p]) * 0.28; d[p + 1] += (sg - d[p + 1]) * 0.28; d[p + 2] += (sb - d[p + 2]) * 0.28; }
  }
  g.putImageData(img, 0, 0);
}

// ------------------------------------------------------------------ the live ink wrap (painters drawn every frame)
// The same edge and form light as conform(), for things painted live (keepsakes, statues, spectacle props): the
// painter draws into a small scratch layer with the frame's own transform, then the layer goes down over its ink
// silhouette, with a lit rim on its upper-left edges and the palette's shadow on its lower-right ones.
// (x, y, w, h) is the painter's box in the ctx's current user space.
const WR = { a: null, b: null };
function scratch(k, w, h) {
  let c = WR[k];
  if (!c) c = WR[k] = document.createElement('canvas');
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w + 16); c.height = Math.max(c.height, h + 16); }
  return c;
}
const WRAPS = new Map();
// key: reuse the finished piece (ink, art and rims) for 1/hz s while only its position changes, so a live piece costs
// one drawImage on most frames. Without a key it is rebuilt every call.
export function inkWrap(ctx, x, y, w, h, draw, weight = 1, key = null, hz = 12) {
  if (!CRAFT) { draw(ctx); return true; }
  const M = ctx.getTransform();
  const ox = M.a * x + M.c * y + M.e, oy = M.b * x + M.d * y + M.f;
  const now = performance.now();
  let C = key && WRAPS.get(key);
  if (C && now - C.at < 1000 / hz && C.a === M.a && C.b === M.b && C.c === M.c && C.d === M.d && C.w === w && C.h === h) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(C.cv, 0, 0, C.W, C.H, Math.round(ox + C.rx), Math.round(oy + C.ry), C.W, C.H); ctx.restore();
    return false;
  }
  const xs = [x, x + w], ys = [y, y + h];
  let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
  for (const px of xs) for (const py of ys) { const X = M.a * px + M.c * py + M.e, Y = M.b * px + M.d * py + M.f; X0 = Math.min(X0, X); X1 = Math.max(X1, X); Y0 = Math.min(Y0, Y); Y1 = Math.max(Y1, Y); }
  const pad = 4;
  X0 = Math.floor(X0) - pad; Y0 = Math.floor(Y0) - pad;
  const W = Math.ceil(X1 - X0) + pad, H = Math.ceil(Y1 - Y0) + pad;
  if (W < 4 || H < 4 || W > 2400 || H > 2400) { draw(ctx); return true; }
  const a = scratch('a', W, H), ga = a.getContext('2d');
  ga.setTransform(1, 0, 0, 1, 0, 0); ga.globalCompositeOperation = 'source-over'; ga.globalAlpha = 1; ga.clearRect(0, 0, W + 2, H + 2);
  ga.setTransform(M.a, M.b, M.c, M.d, M.e - X0, M.f - Y0);
  ga.lineJoin = 'round'; ga.lineCap = 'round';
  draw(ga);
  ga.setTransform(1, 0, 0, 1, 0, 0);
  const b = scratch('b', W, H), gb = b.getContext('2d');
  // the finished piece goes into the key's own canvas (or a shared one), then down onto ctx in one draw
  if (key && !C) { C = { cv: document.createElement('canvas') }; WRAPS.set(key, C); if (WRAPS.size > 256) WRAPS.delete(WRAPS.keys().next().value); }
  const out = key ? C.cv : scratch('o', W, H);
  if (out.width < W || out.height < H) { out.width = Math.max(out.width, W + 8); out.height = Math.max(out.height, H + 8); }
  const go = out.getContext('2d');
  go.setTransform(1, 0, 0, 1, 0, 0); go.globalCompositeOperation = 'source-over'; go.globalAlpha = 1; go.clearRect(0, 0, out.width, out.height);
  const scale = Math.hypot(M.a, M.b);
  const r = OVERLOOK ? scale * 0.73 * weight : Math.max(1, Math.round(scale * 0.9 * weight));
  // ink silhouette
  gb.setTransform(1, 0, 0, 1, 0, 0); gb.globalCompositeOperation = 'source-over'; gb.globalAlpha = 1; gb.clearRect(0, 0, W + 2, H + 2);
  gb.drawImage(a, 0, 0);
  gb.globalCompositeOperation = 'source-in'; gb.fillStyle = inkCol(); gb.fillRect(0, 0, W, H);
  go.globalAlpha = OVERLOOK ? 0.72 : 1;
  for (const [dx, dy] of [[-r, 0], [r, 0], [0, -r], [0, r]]) go.drawImage(b, 0, 0, W, H, dx, dy, W, H);
  if (!OVERLOOK) for (const [dx, dy] of [[-r, -r], [r, r], [-r, r], [r, -r]]) go.drawImage(b, 0, 0, W, H, dx, dy, W, H);
  go.globalAlpha = 1;
  go.drawImage(a, 0, 0, W, H, 0, 0, W, H);
  // form light: the upper-left rim (where the shape is not covered by itself shifted down-right) takes the key
  const o = Math.max(1, Math.round(scale * 1.2));
  for (const [sx, col, k] of [[o, theme.key || '#fff4e0', 0.32], [-o, theme.shadeCol, 0.3]]) {
    gb.globalCompositeOperation = 'source-over'; gb.clearRect(0, 0, W + 2, H + 2); gb.drawImage(a, 0, 0);
    gb.globalCompositeOperation = 'destination-out'; gb.drawImage(a, sx, sx);
    gb.globalCompositeOperation = 'source-in'; gb.fillStyle = col; gb.fillRect(0, 0, W, H);
    go.globalAlpha = k; go.drawImage(b, 0, 0, W, H, 0, 0, W, H); go.globalAlpha = 1;
  }
  if (key) Object.assign(C, { at: now, a: M.a, b: M.b, c: M.c, d: M.d, w, h, W, H, rx: X0 - ox, ry: Y0 - oy });
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(out, 0, 0, W, H, X0, Y0, W, H); ctx.restore();
  return true;
}
