// Inkwell buildings: the kingdom's homes and landmarks redrawn by hand (see inkwell.js for the kit).
// Every painter returns the same anchors (`meta`) as the classic sprite it replaces: window lights, chimney, door,
// flag tops, battlement, core... so smoke, lamps, hit areas and the save never notice the change.
// Shapes are deliberately crooked and chunky: leaning walls, oversized roofs that sag at the eaves, tall chimneys with
// caps, shutters, signs, and a household's own clutter outside (laundry, firewood, pumpkins, a ladder, a cat).
import { cam } from './cam.js';
import { PAL, pc, mixHex, alpha, shade, tint, mulberry, TAU, theme } from './util.js';
import { sprite, cosWallColor, cosRoofColor, cosDoor, cosWindow } from './art.js';
import { equipped } from './cosmetics.js';
import { VALLEY, OVERLOOK } from './artdir.js';
import { inkCol, LW, stroke, fill, inked, wpoly, wline, wellipse, scallop, hatch, marks, rect } from './inkwell.js';

const D = (c, k = 0.34) => shade(c, k);
const L = (c, k = 0.14) => tint(c, k);
const showcaseRoof = () => VALLEY && cam.showcase && cam.view === 'side';

// ------------------------------------------------------------------ shared pieces
export function contact(g, w, d = 0.3, a = 0.32) {
  g.fillStyle = alpha(theme.shadeCol, a * 0.6);
  g.beginPath(); g.ellipse(0.15, 0.02, w * 0.62, d, 0, 0, TAU); g.fill();
  g.fillStyle = alpha(theme.shadeCol, a);
  g.beginPath(); g.ellipse(0.08, 0.0, w * 0.48, d * 0.55, 0, 0, TAU); g.fill();
}
// a row of hand-cut stones (foundations, wells, castle walls)
export function stoneCourse(g, x0, x1, y0, y1, seed, px, col = PAL.stone2) {
  const r = mulberry(seed), lw = LW(px);
  const h = y1 - y0;
  let x = x0;
  while (x < x1 - 0.05) {
    const sw = Math.min(x1 - x, 0.32 + r() * 0.34);
    const p = wpoly([[x + 0.02, y0 + 0.02], [x + sw - 0.02, y0 + 0.01], [x + sw - 0.01, y1 - 0.01], [x + 0.01, y1]], seed + x * 31, 0.018);
    fill(g, p, r() < 0.3 ? D(col, 0.12) : col);
    stroke(g, p, lw * (OVERLOOK ? 0.64 : 0.85), OVERLOOK ? mixHex(inkCol(), D(col, 0.23), 0.35) : inkCol(), OVERLOOK ? 0.7 : 0.8);
    x += sw;
  }
  void h;
}
// a window: frame, four panes, coloured shutters, a sill; lit glass is added at night by the renderer
export function iwWindow(g, x, y, w, h, shut, seed, px, opts = {}) {
  const lw = LW(px);
  if (shut) {
    for (const s of [-1, 1]) {
      const sx = x + s * (w / 2 + w * 0.22);
      const p = rect(sx - w * 0.21, y - h, w * 0.42, h, seed + s);
      inked(g, p, shut, lw);
      stroke(g, marks([[sx - w * 0.12, y - h * 0.7, sx + w * 0.12, y - h * 0.7], [sx - w * 0.12, y - h * 0.35, sx + w * 0.12, y - h * 0.35]]), lw * 0.7, inkCol(), 0.5);
    }
  }
  const p = opts.arch
    ? (() => { const q = new Path2D(); q.moveTo(x - w / 2, y); q.lineTo(x - w / 2, y - h + w / 2); q.arc(x, y - h + w / 2, w / 2, Math.PI, 0); q.lineTo(x + w / 2, y); q.closePath(); return q; })()
    : rect(x - w / 2, y - h, w, h, seed);
  fill(g, p, opts.glass || mixHex(PAL.glass, PAL.sky, 0.25));
  g.fillStyle = alpha(PAL.cream, 0.55);
  g.beginPath(); g.moveTo(x - w * 0.38, y - h * 0.15); g.lineTo(x - w * 0.38, y - h * 0.8); g.lineTo(x - w * 0.12, y - h * 0.9); g.closePath(); g.fill();
  stroke(g, p, lw * 1.15);
  stroke(g, marks([[x, y - h, x, y], [x - w / 2, y - h * 0.5, x + w / 2, y - h * 0.5]]), lw * 0.8);
  const sill = rect(x - w / 2 - 0.08, y - 0.02, w + 0.16, 0.1, seed + 9);
  inked(g, sill, PAL.wood, lw * 0.9);
}
// a door: planks, an arched top, a ring handle, a doorstep
export function iwDoor(g, x, yb, w, h, col, seed, px) {
  const lw = LW(px);
  const p = new Path2D();
  p.moveTo(x - w / 2, yb); p.lineTo(x - w / 2, yb - h + w / 2); p.arc(x, yb - h + w / 2, w / 2, Math.PI, 0); p.lineTo(x + w / 2, yb); p.closePath();
  fill(g, p, col);
  g.save(); g.clip(p); g.fillStyle = D(col, 0.3); g.fillRect(x + w * 0.18, yb - h, w * 0.35, h); g.restore();
  stroke(g, marks([[x - w / 6, yb - h + 0.12, x - w / 6, yb], [x + w / 6, yb - h + 0.08, x + w / 6, yb]]), lw * 0.7, inkCol(), 0.55);
  stroke(g, p, lw * 1.15);
  g.fillStyle = PAL.gold; g.beginPath(); g.arc(x + w * 0.27, yb - h * 0.42, Math.max(0.045, w * 0.08), 0, TAU); g.fill();
  const st = rect(x - w / 2 - 0.1, yb - 0.04, w + 0.2, 0.12, seed + 3);
  inked(g, st, PAL.stone, lw * 0.9);
}
// a tall crooked chimney with a cap; returns the smoke anchor
export function iwChimney(g, x, yb, h, seed, px, col = mixHex(PAL.roofRed, PAL.stone2, 0.45)) {
  const lw = LW(px), lean = (mulberry(seed)() - 0.5) * 0.1;
  const p = wpoly([[x - 0.19, yb], [x + 0.19, yb], [x + 0.17 + lean, yb - h], [x - 0.17 + lean, yb - h]], seed, 0.015);
  fill(g, p, col);
  g.save(); g.clip(p); g.fillStyle = D(col, 0.32); g.fillRect(x + 0.04, yb - h - 0.1, 0.3, h + 0.2); g.restore();
  stroke(g, marks([[x - 0.18, yb - h * 0.35, x + 0.18, yb - h * 0.35], [x - 0.17, yb - h * 0.68, x + 0.17, yb - h * 0.68], [x - 0.02, yb - h * 0.35, x - 0.02, yb - h * 0.68]]), lw * 0.7, inkCol(), 0.5);
  stroke(g, p, lw);
  const cap = rect(x - 0.26 + lean, yb - h - 0.12, 0.52, 0.13, seed + 2);
  inked(g, cap, PAL.stoneDark, lw);
  return [x + lean, yb - h - 0.14];
}
// a pitched roof plane drawn as rows of scalloped shingles; `pts` is the plane (eaves first)
export function shingleRoof(g, pts, col, seed, px, rows = 4) {
  const lw = LW(px);
  const p = wpoly(pts, seed, 0.03);
  fill(g, p, col);
  const ys = pts.map((q) => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const xs = pts.map((q) => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
  g.save(); g.clip(p);
  // the lower courses sit a touch darker: one cel step from the eave up
  g.fillStyle = D(col, 0.16); g.fillRect(x0, y1 - (y1 - y0) * 0.3, x1 - x0, (y1 - y0) * 0.3);
  const r = mulberry(seed + 77), m = new Path2D(), step = (y1 - y0) / rows;
  for (let i = 1; i <= rows; i++) {
    const y = y0 + i * step, sw = Math.max(0.28, step * 1.1);
    for (let x = x0 - (i % 2) * sw * 0.5; x < x1; x += sw) { m.moveTo(x, y - 0.02); m.quadraticCurveTo(x + sw / 2, y + step * 0.42 + (r() - 0.5) * 0.04, x + sw, y - 0.02); }
  }
  stroke(g, m, lw * (OVERLOOK ? 0.58 : 0.75), inkCol(), 0.42);
  g.restore();
  stroke(g, p, lw * (OVERLOOK ? 1 : 1.2));
  return p;
}
// thatch: a shaggy roof of combed straw strokes
export function thatchRoof(g, pts, col, seed, px) {
  const lw = LW(px), p = wpoly(pts, seed, 0.05);
  fill(g, p, col);
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  g.save(); g.clip(p);
  g.fillStyle = D(col, 0.2); g.fillRect(x0, y1 - (y1 - y0) * 0.25, x1 - x0, 1);
  const r = mulberry(seed + 5), m = new Path2D();
  for (let i = 0; i < 70; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), l = 0.18 + r() * 0.3; m.moveTo(x, y); m.lineTo(x + 0.05, y + l); }
  stroke(g, m, lw * 0.7, D(col, 0.5), 0.6);
  g.restore();
  stroke(g, p, lw * 1.2);
  return p;
}

// ------------------------------------------------------------------ household stories
// One sign of the household's work beside the house and one at the door, chosen from the home's own seed so it keeps
// its story. Drawn at the house's foot (y = 0) inside the sprite's bounds; placement and hit areas are unchanged.
const STORY = {
  laundry(g, x, px, r) {
    const lw = LW(px);
    stroke(g, marks([[x - 0.55, 0, x - 0.55, -1.15], [x + 0.55, 0, x + 0.55, -1.05]]), lw * 1.4, PAL.wood2);
    stroke(g, marks([[x - 0.55, 0, x - 0.55, -1.15], [x + 0.55, 0, x + 0.55, -1.05]]), lw * 0.6);
    const line = new Path2D(); line.moveTo(x - 0.55, -1.1); line.quadraticCurveTo(x, -0.95, x + 0.55, -1.0); stroke(g, line, lw * 0.7);
    void r;   // the clothes themselves are hung live (iwLaundry), so they flap in the wind
  },
  woodpile(g, x, px, r) {
    const lw = LW(px);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
      const cx = x - 0.36 + i * 0.24 + row * 0.12, cy = -0.12 - row * 0.21;
      const p = wellipse(cx, cy, 0.12, 0.11, row * 7 + i, 0.06, 10);
      inked(g, p, i % 2 ? PAL.wood : L(PAL.wood, 0.1), lw * 0.85);
      g.fillStyle = L(PAL.wheat, 0.25); g.beginPath(); g.arc(cx, cy, 0.045, 0, TAU); g.fill();
    }
    // the chopping block with the axe left in it
    const blk = rect(x + 0.5, -0.32, 0.3, 0.32, 41);
    inked(g, blk, PAL.wood2, lw);
    stroke(g, marks([[x + 0.58, -0.32, x + 0.82, -0.68]]), lw * 1.6, PAL.wood2);
    const head = wpoly([[x + 0.74, -0.74], [x + 0.92, -0.66], [x + 0.84, -0.55]], 43, 0.005);
    inked(g, head, PAL.stoneDark, lw * 0.8);
    void r;
  },
  pumpkins(g, x, px, r) {
    const lw = LW(px);
    for (let i = 0; i < 3; i++) {
      const cx = x - 0.4 + i * 0.36 + r() * 0.06, s = 0.15 + r() * 0.08;
      const p = scallop(cx, -s * 0.85, s * 1.2, s * 0.85, 6, 0.08, i + 11);
      inked(g, p, i === 1 ? PAL.mustard : mixHex(PAL.coral, PAL.mustard, 0.45), lw * 0.85);
      stroke(g, marks([[cx, -s * 1.6, cx + 0.04, -s * 1.85]]), lw * 1.2, PAL.moss);
    }
    // a little fence of stakes for the patch
    stroke(g, marks([[x - 0.65, 0, x - 0.65, -0.38], [x + 0.75, 0, x + 0.75, -0.38], [x - 0.65, -0.28, x + 0.75, -0.28]]), lw * 1.1, PAL.wood2);
  },
  skep(g, x, px) {
    const lw = LW(px);
    const stand = rect(x - 0.32, -0.36, 0.64, 0.08, 61);
    inked(g, stand, PAL.wood2, lw);
    stroke(g, marks([[x - 0.25, -0.3, x - 0.28, 0], [x + 0.25, -0.3, x + 0.28, 0]]), lw * 1.2, PAL.wood2);
    const p = new Path2D(); p.moveTo(x - 0.27, -0.36); p.bezierCurveTo(x - 0.3, -0.95, x + 0.3, -0.95, x + 0.27, -0.36); p.closePath();
    inked(g, p, PAL.wheat, lw);
    stroke(g, marks([[x - 0.27, -0.5, x + 0.27, -0.5], [x - 0.24, -0.63, x + 0.24, -0.63], [x - 0.17, -0.76, x + 0.17, -0.76]]), lw * 0.7, inkCol(), 0.55);
    g.fillStyle = inkCol(); g.beginPath(); g.arc(x, -0.43, 0.05, 0, TAU); g.fill();
    g.fillStyle = PAL.mustard; for (const [bx, by] of [[x + 0.38, -0.85], [x + 0.5, -0.6]]) { g.beginPath(); g.arc(bx, by, 0.04, 0, TAU); g.fill(); }
  },
  barrels(g, x, px, r) {
    const lw = LW(px);
    const crate = rect(x + 0.12, -0.42, 0.46, 0.42, 71);
    inked(g, crate, PAL.wood, lw);
    stroke(g, marks([[x + 0.12, -0.42, x + 0.58, 0], [x + 0.12, 0, x + 0.58, -0.42]]), lw * 0.7, inkCol(), 0.55);
    const b = wpoly([[x - 0.42, 0], [x - 0.46, -0.28], [x - 0.4, -0.56], [x - 0.04, -0.56], [x + 0.02, -0.28], [x - 0.02, 0]], 73, 0.01);
    inked(g, b, mixHex(PAL.wood, PAL.coral, 0.15), lw);
    stroke(g, marks([[x - 0.45, -0.16, x + 0.01, -0.16], [x - 0.44, -0.42, x, -0.42]]), lw, PAL.stoneDark);
    g.fillStyle = r() < 0.5 ? PAL.coral : PAL.sage; g.beginPath(); g.arc(x + 0.35, -0.5, 0.08, 0, TAU); g.fill();
  },
  ladder(g, x, px) {
    const lw = LW(px);
    stroke(g, marks([[x - 0.12, 0, x + 0.16, -1.5], [x + 0.18, 0, x + 0.44, -1.45]]), lw * 1.5, PAL.wood);
    const rungs = [];
    for (let i = 1; i < 6; i++) { const u = i / 6; rungs.push([x - 0.12 + 0.28 * u, -1.5 * u, x + 0.18 + 0.26 * u, -1.45 * u]); }
    stroke(g, marks(rungs), lw * 1.1, PAL.wood2);
    const bucket = wpoly([[x + 0.5, 0], [x + 0.46, -0.26], [x + 0.78, -0.26], [x + 0.74, 0]], 83, 0.01);
    inked(g, bucket, PAL.sky, lw * 0.85);
  },
};
const STOOP = {
  cat(g, x, px) {
    const lw = LW(px), c = mixHex(PAL.mustard, PAL.coral, 0.3);
    const body = wellipse(x, -0.14, 0.2, 0.13, 91, 0.03, 12);
    inked(g, body, c, lw * 0.8);
    const head = wellipse(x + 0.17, -0.3, 0.11, 0.1, 92, 0.03, 10);
    inked(g, head, c, lw * 0.8);
    const ears = wpoly([[x + 0.09, -0.36], [x + 0.11, -0.46], [x + 0.15, -0.38], [x + 0.2, -0.39], [x + 0.25, -0.47], [x + 0.26, -0.35]], 93, 0.003, false);
    stroke(g, ears, lw * 0.8);
    const tail = new Path2D(); tail.moveTo(x - 0.18, -0.12); tail.quadraticCurveTo(x - 0.38, -0.1, x - 0.32, -0.34);
    stroke(g, tail, lw * 2.2, inkCol()); stroke(g, tail, lw * 1.1, c);
  },
  pots(g, x, px) {
    const lw = LW(px);
    for (const [dx, s, c] of [[-0.18, 0.15, PAL.coral], [0.12, 0.12, mixHex(PAL.coral, PAL.wood, 0.4)]]) {
      const p = wpoly([[x + dx - s, -s * 1.5], [x + dx + s, -s * 1.5], [x + dx + s * 0.7, 0], [x + dx - s * 0.7, 0]], dx * 50 + 5, 0.006);
      inked(g, p, c, lw * 0.85);
      const leaf = scallop(x + dx, -s * 2.1, s * 0.9, s * 0.7, 5, 0.25, dx * 9 + 2);
      inked(g, leaf, PAL.moss, lw * 0.8);
    }
  },
  broom(g, x, px) {
    const lw = LW(px);
    stroke(g, marks([[x, -1.0, x + 0.12, -0.25]]), lw * 1.4, PAL.wood2);
    const b = wpoly([[x + 0.02, -0.3], [x + 0.22, -0.3], [x + 0.3, 0], [x - 0.04, 0]], 101, 0.01);
    inked(g, b, PAL.wheat, lw * 0.8);
    g.fillStyle = alpha(PAL.wheat, 0.9); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x - 0.25 + i * 0.09, -0.02, 0.035, 0, TAU); g.fill(); }
  },
  bench(g, x, px) {
    const lw = LW(px);
    const seat = rect(x - 0.38, -0.36, 0.76, 0.09, 111);
    inked(g, seat, PAL.wood, lw);
    stroke(g, marks([[x - 0.3, -0.28, x - 0.32, 0], [x + 0.3, -0.28, x + 0.32, 0]]), lw * 1.3, PAL.wood2);
    const mug = rect(x + 0.08, -0.5, 0.12, 0.14, 113);
    inked(g, mug, PAL.cream, lw * 0.7);
  },
  sign(g, x, px, r) {
    const lw = LW(px);
    stroke(g, marks([[x, 0, x, -0.95]]), lw * 1.6, PAL.wood2);
    const board = wpoly([[x - 0.3, -0.95], [x + 0.32, -0.92], [x + 0.3, -0.62], [x - 0.3, -0.64]], 121, 0.01);
    inked(g, board, PAL.cream, lw);
    const sym = r();
    g.fillStyle = sym < 0.33 ? PAL.coral : sym < 0.66 ? PAL.teal : PAL.mustard;
    g.beginPath(); g.arc(x, -0.78, 0.08, 0, TAU); g.fill();
  },
};
const SKEYS = Object.keys(STORY), DKEYS = Object.keys(STOOP);
export function storyFor(seed) {
  const r = mulberry(seed * 131 + 17);
  return { work: SKEYS[Math.floor(r() * SKEYS.length)], stoop: DKEYS[Math.floor(r() * DKEYS.length)], r };
}
function tellStory(g, o, side, door, px) {
  const st = storyFor(o.seed);
  const shown = o.lvl >= 2 || st.work === 'woodpile';
  if (shown) STORY[st.work](g, side, px, st.r);
  STOOP[st.stoop](g, door, px, st.r);
  return shown && st.work === 'laundry' ? side : null;   // the line's centre, for the live washing
}
// The washing on a house's line, drawn every frame: each piece hangs from two pegs and swings and billows with the
// wind (atm), a beat apart, so a gust runs along the line. x, y = the house's feet; k = px per unit; side = line centre.
const WASH = ['coral', 'cream', 'sky', 'mustard', 'rose'];
export function iwLaundry(ctx, x, y, k, side, seed, t, wind) {
  const ink = inkCol(), lw = Math.max(0.8, k * 0.05), r = mulberry(seed * 7 + 3), gust = 0.35 + wind * 0.9;
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const cx = side - 0.32 + i * 0.32, cy = -1.04 + (i === 1 ? 0.03 : 0), c = pc(WASH[Math.floor(r() * WASH.length)]);
    const sw = Math.sin(t * (2.1 + i * 0.3) - i * 0.9) * 0.09 * gust + gust * 0.08, bil = 1 + Math.sin(t * 3.3 + i) * 0.08 * gust;
    const w = i === 1 ? 0.12 : 0.14, h = (i === 1 ? 0.36 : 0.3) * bil;
    ctx.beginPath();
    ctx.moveTo((cx - w) * k, cy * k); ctx.lineTo((cx + w) * k, cy * k);
    ctx.quadraticCurveTo((cx + w + sw * 0.5) * k, (cy + h * 0.5) * k, (cx + w * 0.8 + sw) * k, (cy + h) * k);
    ctx.lineTo((cx - w * 0.8 + sw) * k, (cy + h) * k);
    ctx.quadraticCurveTo((cx - w + sw * 0.5) * k, (cy + h * 0.5) * k, (cx - w) * k, cy * k);
    ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.stroke();
    ctx.fillStyle = PAL.woodDark; for (const px2 of [cx - w * 0.7, cx + w * 0.7]) ctx.fillRect(px2 * k - lw, cy * k - lw * 1.6, lw * 2, lw * 2.4);   // pegs
  }
  ctx.restore();
}

// ------------------------------------------------------------------ homes
function shutterCol(o) { const r = mulberry(o.seed * 13 + 5)(); return r < 0.33 ? PAL.teal : r < 0.66 ? PAL.coral : PAL.sage; }
function doorCol(o) { const r = mulberry(o.seed * 17 + 1)(); return r < 0.4 ? mixHex(PAL.teal, PAL.wood, 0.3) : r < 0.7 ? mixHex(PAL.coral, PAL.wood, 0.3) : PAL.wood; }

// The cottage: a crooked plastered home under an oversized shingled roof, the right gable end in shade.
function cottage(o) {
  const top = cam.view === 'top';
  const high = showcaseRoof();
  const bs = equipped('buildingStyle'), rf = equipped('roof'), dr = equipped('door'), wn = equipped('window');
  const w = 3.2, wallH = top ? 1.25 : high ? 1.65 : 1.95, roofH = top ? 2.4 : high ? 2.12 : 1.75;
  const rd = high ? 0.62 : top ? 0.55 : 0.5, ry = rd * (high ? 0.8 : top ? 0.55 : 0.36);
  const key = `iwhouse:${o.seed}:${o.lvl}:${o.roof}:${o.wall}:${bs}:${rf}:${dr}:${wn}`;
  return sprite(key, w + rd * 2 + 1.1, wallH + roofH + 1.25, (g, view, px) => {
    const lw = LW(px), rng = mulberry(o.seed * 99 + 7);
    const lean = (rng() - 0.5) * 0.16;
    const wall = cosWallColor(pc(o.wall || 'plaster'), bs), roof = cosRoofColor(pc(o.roof || 'roofRed'), rf);
    contact(g, w + rd);
    // right return wall in shade
    const side = wpoly([[w / 2, 0], [w / 2 + rd, -ry], [w / 2 + rd + lean, -wallH - ry], [w / 2 + lean, -wallH]], o.seed + 1);
    inked(g, side, D(wall, 0.38), lw);
    hatch(g, side, w / 2, -wallH - ry, w / 2 + rd, 0, 0.16, 0.9, lw * 0.6, inkCol(), 0.25);
    // front wall, leaning a little
    const front = wpoly([[-w / 2, 0], [w / 2, 0], [w / 2 + lean, -wallH], [-w / 2 + lean, -wallH]], o.seed + 2);
    fill(g, front, wall);
    g.save(); g.clip(front);
    g.fillStyle = D(wall, 0.12); g.fillRect(-w / 2, -wallH * 0.35, w + 1, wallH * 0.35);   // the lower wall in the eave's reflected shade
    if (bs === 'default') {   // timber frame: dark beams with their own ink
      const beams = [[-w / 2 + 0.1, 0, -w / 2 + 0.1 + lean, -wallH], [w / 2 - 0.1, 0, w / 2 - 0.1 + lean, -wallH], [0.05, 0, 0.05 + lean, -wallH],
        [-w / 2, -wallH * 0.52, w / 2 + 0.2, -wallH * 0.52]];
      stroke(g, marks(beams), 0.13, PAL.wood2);
      stroke(g, marks([[-w / 2 + 0.1, -wallH * 0.52, 0.05 + lean * 0.5, -wallH + 0.05]]), 0.1, PAL.wood2);
    }
    g.restore();
    stroke(g, front, lw * 1.2);
    stoneCourse(g, -w / 2 - 0.02, w / 2 + 0.02, -0.34, 0, o.seed * 3 + 1, px);
    // door and windows
    const dx = -w / 2 + 0.72;
    if (dr === 'default') iwDoor(g, dx, -0.32, 0.62, top ? 0.78 : 1.12, doorCol(o), o.seed + 5, px);
    else cosDoor(g, dx, -0.32, 0.62, top ? 0.78 : 1.12, dr, px);
    const wy = top ? -0.5 : -wallH * 0.6, ww = 0.48, wh = top ? 0.42 : 0.58;
    for (const x of [0.6, 1.2]) {
      if (wn === 'default') iwWindow(g, x + lean * 0.5, wy, ww, wh, x === 0.6 ? null : null, o.seed + x * 10, px);
      else cosWindow(g, x + lean * 0.5, wy, ww, wh, PAL.woodDark, wn, px);
    }
    if (o.lvl >= 2) {   // a flower box under both windows
      const box = rect(0.3 + lean * 0.5, wy + 0.04, 1.2, 0.14, o.seed + 31);
      inked(g, box, PAL.wood, lw);
      g.fillStyle = PAL.rose; for (let i = 0; i < 7; i++) { g.fillStyle = [PAL.rose, PAL.cream, PAL.mustard][i % 3]; g.beginPath(); g.arc(0.36 + i * 0.18 + lean * 0.5, wy + 0.01, 0.07, 0, TAU); g.fill(); }
    }
    // the roof: a big sagging shingled plane with a shaded gable end
    const ov = 0.42, y0 = -wallH + 0.04, y1 = -wallH - roofH;
    const lpk = -w / 2 + 0.45 + lean, rpk = w / 2 - 0.35 + lean;
    const gable = wpoly([[w / 2 + ov * 0.5 + lean, y0 + 0.06], [w / 2 + rd + ov * 0.4 + lean, y0 - ry], [rpk + rd * 0.7, y1 - ry * 0.5], [rpk, y1]], o.seed + 4);
    inked(g, gable, D(roof, 0.4), lw);
    const plane = [[-w / 2 - ov + lean, y0 + 0.12], [w / 2 + ov * 0.6 + lean, y0 + 0.08], [rpk, y1], [lpk, y1]];
    shingleRoof(g, plane, roof, o.seed + 6, px, top ? 6 : 4);
    // eave shadow on the wall
    g.save(); g.clip(front); g.fillStyle = alpha(theme.shadeCol, 0.32); g.fillRect(-w, y0, 2 * w, 0.28); g.restore();
    stroke(g, wline([[lpk - 0.05, y1 + 0.02], [rpk + 0.05, y1 + 0.02]], o.seed + 8), lw * 2.2, D(roof, 0.5));
    const ch = iwChimney(g, w * 0.2 + lean, y1 + 0.45, top ? 0.9 : 0.95, o.seed + 9, px);
    if (o.lvl >= 3) {   // a dormer window punched through the roof
      const ddx = -w * 0.15 + lean, ddy = y1 + roofH * 0.62;
      const dm = wpoly([[ddx - 0.36, ddy + 0.36], [ddx - 0.36, ddy - 0.05], [ddx, ddy - 0.42], [ddx + 0.36, ddy - 0.05], [ddx + 0.36, ddy + 0.36]], o.seed + 12);
      inked(g, dm, wall, lw);
      iwWindow(g, ddx, ddy + 0.28, 0.3, 0.32, null, o.seed + 13, px);
      stroke(g, wline([[ddx - 0.46, ddy + 0.02], [ddx, ddy - 0.5], [ddx + 0.46, ddy + 0.02]], o.seed + 14), lw * 2.4, roof);
    }
    if (o.lvl >= 4) {   // a lantern on a bracket by the door
      stroke(g, marks([[dx - 0.48, -1.32, dx - 0.3, -1.32]]), lw * 1.3, inkCol());
      const ln = rect(dx - 0.55, -1.3, 0.16, 0.22, o.seed + 15);
      inked(g, ln, PAL.emberHot, lw * 0.8);
    }
    if (o.lvl >= 5) { const v = wpoly([[lpk - 0.1, y1], [lpk, y1 - 0.42], [lpk + 0.12, y1]], o.seed + 16); inked(g, v, PAL.gold, lw); }
    const wash = tellStory(g, o, -w / 2 - 0.7, w / 2 + rd + 0.3, px);
    return {
      lights: [[0.6 + lean * 0.5, wy - wh * 0.5], [1.2 + lean * 0.5, wy - wh * 0.5]].concat(o.lvl >= 3 ? [[-w * 0.15 + lean, y1 + roofH * 0.62 + 0.12]] : []),
      chimney: ch, door: [dx, -0.32], wash,
    };
  });
}

// The tall house: a narrow two-storey townhouse with a jettied upper floor, a pointed roof and a tiny balcony.
function tall(o) {
  const top = cam.view === 'top';
  const high = showcaseRoof();
  const bs = equipped('buildingStyle'), rf = equipped('roof'), dr = equipped('door'), wn = equipped('window');
  const w = 2.4, base = top ? 0.75 : high ? 1.1 : 1.25, upper = top ? 0.7 : high ? 1.16 : 1.4;
  const roofH = high ? 2.57 : top ? 2.6 : 2.5, rd = high ? 0.56 : top ? 0.5 : 0.42, ry = rd * (high ? 0.8 : top ? 0.52 : 0.34);
  return sprite(`iwthouse:${o.seed}:${o.lvl}:${o.roof}:${o.wall}:${bs}:${rf}:${dr}:${wn}`, w + rd * 2 + 1.5, base + upper + roofH + 1.6, (g, view, px) => {
    const lw = LW(px), rng = mulberry(o.seed * 51 + 3), lean = (rng() - 0.5) * 0.22;
    const wall = cosWallColor(pc(o.wall || 'plaster'), bs), roof = cosRoofColor(pc(o.roof || 'roofBlue'), rf);
    contact(g, w + rd);
    // ground floor: stone
    const gs = wpoly([[w / 2 - 0.1, 0], [w / 2 + rd - 0.1, -ry], [w / 2 + rd - 0.1, -base - ry], [w / 2 - 0.1, -base]], o.seed);
    inked(g, gs, D(PAL.stone2, 0.36), lw);
    const gf = wpoly([[-w / 2 + 0.1, 0], [w / 2 - 0.1, 0], [w / 2 - 0.1, -base], [-w / 2 + 0.1, -base]], o.seed + 1);
    fill(g, gf, PAL.stone);
    g.save(); g.clip(gf); stoneCourse(g, -w / 2, w / 2, -base, -base * 0.5, o.seed + 2, px, PAL.stone); stoneCourse(g, -w / 2 + 0.15, w / 2, -base * 0.5, 0, o.seed + 3, px, PAL.stone); g.restore();
    stroke(g, gf, lw * 1.2);
    if (dr === 'default') iwDoor(g, 0, 0, 0.58, base * 0.86, doorCol(o), o.seed + 5, px); else cosDoor(g, 0, 0, 0.58, base * 0.86, dr, px);
    // upper floor oversails the ground floor (the jetty) and leans
    const u0 = -base, u1 = -base - upper, jw = w / 2 + 0.12;
    const us = wpoly([[jw, u0], [jw + rd, u0 - ry], [jw + rd + lean, u1 - ry], [jw + lean, u1]], o.seed + 6);
    inked(g, us, D(wall, 0.38), lw);
    const uf = wpoly([[-jw, u0], [jw, u0], [jw + lean, u1], [-jw + lean, u1]], o.seed + 7);
    fill(g, uf, wall);
    g.save(); g.clip(uf); stroke(g, marks([[-jw + 0.08, u0, -jw + 0.08 + lean, u1], [jw - 0.08, u0, jw - 0.08 + lean, u1], [-jw, u0 - 0.06, jw, u0 - 0.06]]), 0.12, PAL.wood2); g.restore();
    stroke(g, uf, lw * 1.2);
    // jetty brackets
    stroke(g, marks([[-jw + 0.15, u0 + 0.28, -jw + 0.05, u0 + 0.02], [jw - 0.15, u0 + 0.28, jw - 0.05, u0 + 0.02]]), lw * 1.6, PAL.wood2);
    const wy = u0 - upper * 0.3, wh = top ? 0.38 : 0.55;
    for (const x of [-0.55, 0.55]) {
      if (wn === 'default') iwWindow(g, x + lean * 0.5, wy, 0.42, wh, shutterCol(o), o.seed + x * 9, px);
      else cosWindow(g, x + lean * 0.5, wy, 0.42, wh, PAL.woodDark, wn, px);
    }
    if (o.lvl >= 2 && !top) {   // a little balcony rail with a pot
      const bal = rect(-0.75 + lean * 0.3, u0 - 0.2, 1.5, 0.1, o.seed + 21);
      inked(g, bal, PAL.wood, lw);
      const pal = []; for (let i = 0; i <= 6; i++) pal.push([-0.72 + i * 0.24 + lean * 0.3, u0 - 0.1, -0.72 + i * 0.24 + lean * 0.3, u0 + 0.12]);
      stroke(g, marks(pal), lw, PAL.wood2);
    }
    // a steep pointed roof with a curled eave
    const ry0 = u1 + 0.05, peak = [lean * 1.6, ry0 - roofH];
    const back = wpoly([[jw + 0.3 + lean, ry0], [jw + rd + 0.25 + lean, ry0 - ry], [peak[0] + rd * 0.5, peak[1] - ry * 0.4], peak], o.seed + 8);
    inked(g, back, D(roof, 0.42), lw);
    const rp = new Path2D();
    rp.moveTo(-jw - 0.42 + lean, ry0 + 0.06);
    rp.quadraticCurveTo(-jw - 0.12 + lean, ry0 - 0.05, -jw + 0.15 + lean, ry0 - 0.35);
    rp.lineTo(peak[0], peak[1]);
    rp.lineTo(jw - 0.12 + lean, ry0 - 0.35);
    rp.quadraticCurveTo(jw + 0.18 + lean, ry0 - 0.05, jw + 0.45 + lean, ry0 + 0.06);
    rp.closePath();
    fill(g, rp, roof);
    g.save(); g.clip(rp);
    g.fillStyle = D(roof, 0.3); g.beginPath(); g.moveTo(peak[0], peak[1]); g.lineTo(jw + 0.5 + lean, ry0 + 0.1); g.lineTo(peak[0] + 0.25, ry0 + 0.1); g.closePath(); g.fill();
    const sh = new Path2D(); for (let i = 1; i < 6; i++) { const y = peak[1] + (ry0 - peak[1]) * (i / 6); const hw = (jw + 0.3) * (i / 6); sh.moveTo(peak[0] - hw, y); sh.lineTo(peak[0] + hw, y); }
    stroke(g, sh, lw * 0.75, inkCol(), 0.45);
    g.restore();
    stroke(g, rp, lw * 1.25);
    // a round attic window and a finial
    if (!top) { const aw = wellipse(peak[0] * 0.6, ry0 - roofH * 0.33, 0.2, 0.2, o.seed + 9, 0.03, 12); inked(g, aw, mixHex(PAL.glass, PAL.sky, 0.25), lw); stroke(g, marks([[peak[0] * 0.6 - 0.2, ry0 - roofH * 0.33, peak[0] * 0.6 + 0.2, ry0 - roofH * 0.33]]), lw * 0.7); }
    const fin = wellipse(peak[0], peak[1] - 0.12, 0.09, 0.09, o.seed + 10, 0.02, 8);
    inked(g, fin, o.lvl >= 5 ? PAL.gold : PAL.stoneDark, lw * 0.8);
    const ch = iwChimney(g, -0.75 + lean, ry0 - roofH * 0.38, 1.0, o.seed + 11, px);
    const wash = tellStory(g, o, -w / 2 - 0.85, w / 2 + rd + 0.35, px);
    return { lights: [[-0.55 + lean * 0.5, wy - wh * 0.5], [0.55 + lean * 0.5, wy - wh * 0.5]].concat(top ? [] : [[peak[0] * 0.6, ry0 - roofH * 0.33]]), chimney: ch, door: [0, 0], wash };
  });
}

// The round house: a squat stone roundhouse under a pointed hat of a roof, a weathervane on top.
function round(o) {
  const top = cam.view === 'top';
  const bs = equipped('buildingStyle'), rf = equipped('roof'), dr = equipped('door'), wn = equipped('window');
  const w = 2.6, wallH = top ? 1.05 : showcaseRoof() ? 1.46 : 1.7, roofH = top || showcaseRoof() ? 2.4 : 2.25;
  return sprite(`iwrhouse:${o.seed}:${o.lvl}:${o.roof}:${bs}:${rf}:${dr}:${wn}`, w + 1.7, wallH + roofH + 1.5, (g, view, px) => {
    const lw = LW(px), roof = cosRoofColor(pc(o.roof || 'roofMoss'), rf), wall = cosWallColor(PAL.stone, bs);
    contact(g, w);
    const body = new Path2D();
    body.moveTo(-w / 2, -0.15); body.lineTo(-w / 2 + 0.06, -wallH); body.quadraticCurveTo(0, -wallH - 0.22, w / 2 - 0.06, -wallH); body.lineTo(w / 2, -0.15); body.quadraticCurveTo(0, 0.18, -w / 2, -0.15); body.closePath();
    fill(g, body, wall);
    g.save(); g.clip(body);
    for (let row = 0; row < 5; row++) stoneCourse(g, -w / 2 - (row % 2) * 0.18, w / 2 + 0.2, -wallH + row * (wallH / 5) - 0.05, -wallH + (row + 1) * (wallH / 5) - 0.05, o.seed * 7 + row, px, row % 2 ? wall : L(wall, 0.05));
    g.fillStyle = alpha(theme.shadeCol, 0.34); g.beginPath(); g.ellipse(w * 0.55, -wallH * 0.5, w * 0.42, wallH, 0, 0, TAU); g.fill();
    g.restore();
    stroke(g, body, lw * 1.25);
    if (dr === 'default') iwDoor(g, -0.45, 0, 0.6, top ? 0.75 : 1.05, doorCol(o), o.seed + 3, px); else cosDoor(g, -0.45, 0, 0.6, top ? 0.75 : 1.05, dr, px);
    const wy = -wallH * 0.48;
    if (wn === 'default') iwWindow(g, 0.55, wy + 0.25, 0.42, 0.5, null, o.seed + 4, px, { arch: true }); else cosWindow(g, 0.55, wy + 0.25, 0.42, 0.5, PAL.woodDark, wn, px);
    // the roof: a cone with a sagging brim, drawn as bands of shingles
    const y0 = -wallH - 0.02;
    const rp = new Path2D();
    rp.moveTo(-w / 2 - 0.45, y0 + 0.2); rp.quadraticCurveTo(-w / 2 - 0.1, y0 - 0.05, -w / 2 + 0.25, y0 - 0.4);
    rp.quadraticCurveTo(-0.3, y0 - roofH * 0.8, 0.1, y0 - roofH); rp.quadraticCurveTo(0.35, y0 - roofH * 0.7, w / 2 - 0.25, y0 - 0.4);
    rp.quadraticCurveTo(w / 2 + 0.1, y0 - 0.05, w / 2 + 0.45, y0 + 0.2); rp.quadraticCurveTo(0, y0 + 0.4, -w / 2 - 0.45, y0 + 0.2); rp.closePath();
    fill(g, rp, roof);
    g.save(); g.clip(rp);
    g.fillStyle = D(roof, 0.32); g.beginPath(); g.moveTo(0.1, y0 - roofH); g.quadraticCurveTo(0.7, y0 - roofH * 0.3, w / 2 + 0.6, y0 + 0.4); g.lineTo(0.3, y0 + 0.4); g.closePath(); g.fill();
    const bands = new Path2D(); for (let i = 1; i < 5; i++) { const y = y0 - roofH * (i / 5) + 0.1; const hw = (w / 2 + 0.4) * (1 - i / 5.6); bands.moveTo(-hw, y + 0.1); bands.quadraticCurveTo(0, y + 0.28, hw, y + 0.1); }
    stroke(g, bands, lw * 0.8, inkCol(), 0.45);
    g.restore();
    stroke(g, rp, lw * 1.25);
    // a weathervane cockerel
    const vx = 0.1, vy = y0 - roofH;
    stroke(g, marks([[vx, vy, vx, vy - 0.55], [vx - 0.22, vy - 0.32, vx + 0.22, vy - 0.32]]), lw * 1.2);
    const bird = wpoly([[vx - 0.2, vy - 0.55], [vx + 0.14, vy - 0.6], [vx + 0.2, vy - 0.75], [vx + 0.05, vy - 0.68], [vx - 0.12, vy - 0.72]], o.seed + 9, 0.005);
    inked(g, bird, PAL.gold, lw * 0.8);
    const ch = iwChimney(g, -0.62, y0 - roofH * 0.45, 0.75, o.seed + 11, px);
    const wash = tellStory(g, o, -w / 2 - 0.8, w / 2 + 0.45, px);
    return { lights: [[0.55, wy]], chimney: ch, door: [-0.45, 0], wash };
  });
}

// The long farmhouse: low walls under a deep, shaggy thatch, a cart wheel resting against the wall.
function longhouse(o) {
  const top = cam.view === 'top';
  const high = showcaseRoof();
  const bs = equipped('buildingStyle'), rf = equipped('roof'), dr = equipped('door'), wn = equipped('window');
  const w = 3.9, wallH = top ? 0.85 : high ? 1.08 : 1.25, roofH = top ? 2.3 : high ? 2.12 : 1.8;
  const rd = high ? 0.59 : top ? 0.46 : 0.4, ry = rd * (high ? 0.77 : top ? 0.48 : 0.32);
  return sprite(`iwlhouse:${o.seed}:${o.lvl}:${o.roof}:${o.wall}:${bs}:${rf}:${dr}:${wn}`, w + rd * 2 + 1.5, wallH + roofH + 1.5, (g, view, px) => {
    const lw = LW(px), wall = cosWallColor(pc(o.wall || 'plaster2'), bs);
    const roof = rf === 'default' ? mixHex(PAL.wheat, PAL.mustard, 0.3) : cosRoofColor(pc(o.roof || 'roofSand'), rf);
    contact(g, w + rd);
    const side = wpoly([[w / 2, 0], [w / 2 + rd, -ry], [w / 2 + rd, -wallH - ry], [w / 2, -wallH]], o.seed + 1);
    inked(g, side, D(wall, 0.38), lw);
    const front = wpoly([[-w / 2, 0], [w / 2, 0], [w / 2, -wallH], [-w / 2, -wallH]], o.seed + 2);
    fill(g, front, wall);
    g.save(); g.clip(front); stroke(g, marks([[-w / 2 + 0.12, 0, -w / 2 + 0.12, -wallH], [w / 2 - 0.12, 0, w / 2 - 0.12, -wallH], [-0.6, 0, -0.6, -wallH]]), 0.13, PAL.wood2); g.restore();
    stroke(g, front, lw * 1.2);
    stoneCourse(g, -w / 2, w / 2, -0.28, 0, o.seed * 5, px);
    const wy = -wallH * 0.38;
    for (const x of [-1.15, -0.15]) {
      if (wn === 'default') iwWindow(g, x, wy, 0.44, 0.44, shutterCol(o), o.seed + x * 7, px); else cosWindow(g, x, wy, 0.44, 0.44, PAL.woodDark, wn, px);
    }
    if (dr === 'default') iwDoor(g, w / 2 - 0.8, -0.26, 0.6, top ? 0.6 : 0.88, doorCol(o), o.seed + 3, px); else cosDoor(g, w / 2 - 0.8, -0.26, 0.6, top ? 0.6 : 0.88, dr, px);
    // cart wheel leaning on the wall
    const wl = wellipse(0.7, -0.36, 0.34, 0.34, o.seed + 4, 0.02, 14);
    stroke(g, wl, lw * 2.6, PAL.wood2); stroke(g, wl, lw);
    const sp = []; for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI; sp.push([0.7 + Math.cos(a) * 0.32, -0.36 + Math.sin(a) * 0.32, 0.7 - Math.cos(a) * 0.32, -0.36 - Math.sin(a) * 0.32]); }
    stroke(g, marks(sp), lw * 0.9, PAL.wood2);
    // the thatch, deep and shaggy, hanging low over the walls
    const y0 = -wallH + 0.2, y1 = -wallH - roofH;
    const end = wpoly([[w / 2 + 0.35, y0 + 0.08], [w / 2 + rd + 0.3, y0 - ry], [w / 2 - 0.1 + rd * 0.6, y1 - ry * 0.4], [w / 2 - 0.4, y1]], o.seed + 5, 0.04);
    inked(g, end, D(roof, 0.4), lw);
    const plane = [[-w / 2 - 0.5, y0 + 0.16], [-w / 2 - 0.25, y0 + 0.24], [w / 2 + 0.45, y0 + 0.2], [w / 2 - 0.4, y1], [-w / 2 + 0.45, y1]];
    thatchRoof(g, plane, roof, o.seed + 6, px);
    stroke(g, wline([[-w / 2 + 0.4, y1 + 0.05], [w / 2 - 0.35, y1 + 0.05]], o.seed + 7), lw * 3.2, D(roof, 0.35));
    const cx = -w * 0.18;
    const ch = iwChimney(g, cx, y1 + 0.5, 0.85, o.seed + 8, px);
    if (o.lvl >= 3) {   // a bird box under the eave
      const bx = rect(1.4, y0 - 0.05, 0.26, 0.3, o.seed + 9); inked(g, bx, PAL.coral, lw);
      g.fillStyle = inkCol(); g.beginPath(); g.arc(1.53, y0 + 0.08, 0.05, 0, TAU); g.fill();
    }
    const wash = tellStory(g, o, -w / 2 - 0.75, w / 2 + rd + 0.35, px);
    return { lights: [[-1.15, wy - 0.22], [-0.15, wy - 0.22]], chimney: ch, door: [w / 2 - 0.8, 0], wash };
  });
}

export function iwHouseSprite(o) {
  if (o.style === 'tall') return tall(o);
  if (o.style === 'round') return round(o);
  if (o.style === 'thatch') return longhouse(o);
  return cottage(o);
}
export { D as iwDark, L as iwLit };
void scallop; void inkCol;
