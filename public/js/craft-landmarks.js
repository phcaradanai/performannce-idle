// Crafted Ink: landmarks that were still painted in the first soft-gradient style, rebuilt to the shared standard
// (craft.js) so they stand beside the Inkwell houses as equals. Each keeps its old sprite's size and anchors (meta):
// lights, the bell, the clock, lanterns and hit areas land exactly where the renderer expects them.
import { cam } from './cam.js';
import { PAL, mixHex, alpha, shade, tint, mulberry, TAU, theme } from './util.js';
import { sprite } from './art.js';
import { inkCol, LW, stroke, fill, inked, wpoly, wline, wellipse, scallop, hatch, marks, rect } from './inkwell.js';
import { contact as iwContact, stoneCourse, iwWindow, iwDoor } from './iw-build.js';
import { shaft, cone } from './iw-landmarks.js';
import { post, board, box3, wheel, rim, mass, glint, litC, sideC, underC, contact } from './craft.js';

const D = (c, k = 0.34) => shade(c, k);
const L = (c, k = 0.14) => tint(c, k);

// a 3/4 return wall on the right of a front face from x (bottom y0 to top y1), depth rd
function returnWall(g, x, y0, y1, rd, col, seed, px, lean = 0) {
  const ry = rd * (cam.view === 'top' ? 0.55 : 0.36);
  const side = wpoly([[x, y0], [x + rd, y0 - ry], [x + rd + lean, y1 - ry], [x + lean, y1]], seed);
  inked(g, side, D(col, 0.38), LW(px));
  hatch(g, side, x, y1 - ry, x + rd, y0, 0.16, 0.9, LW(px) * 0.6, inkCol(), 0.22);
  return ry;
}
// leaf ticks over a lobe
function ticks(g, rng, cx, cy, rx, ry, n, col, w, a) {
  const m = new Path2D();
  for (let i = 0; i < n; i++) {
    const u = rng() * TAU, d = Math.sqrt(rng()) * 0.8, x = cx + Math.cos(u) * rx * d, y = cy + Math.sin(u) * ry * d, s = 0.1 + rng() * 0.07;
    m.moveTo(x - s, y); m.quadraticCurveTo(x, y + s * 0.9, x + s, y - s * 0.2);
  }
  stroke(g, m, w, col, a);
}

// ------------------------------------------------------------------ the Elder Oak
// An ancient oak with a lived-in trunk (an arched door, a lit window, a doorstep), root flares gripping the ground,
// and a crown of overlapping leaf masses: the far ones in shade, each nearer one casting its shadow on what is behind.
export function cfElderOak() {
  const top = cam.view === 'top';
  const h = top ? 7.2 : 8.6, w = 8.4;
  return sprite('cfelderoak', w + 1, h + 0.6, (g, view, px) => {
    const lw = LW(px), rng = mulberry(1717);
    const base = PAL.treeOak, bark = PAL.wood2, th = top ? 2.6 : 3.4;
    iwContact(g, w * 0.62, 0.42, 0.36);
    // roots flaring into the ground, each with its own lit top
    for (const [x0, x1, s] of [[-0.6, -1.9, 1], [-0.2, -1.1, 2], [0.5, 1.4, 3], [0.7, 2.1, 4]]) {
      const p = wpoly([[x0 - 0.2, -0.55], [x1, 0.02], [x1 + (x1 > 0 ? 0.35 : -0.35), 0.06], [x0 + 0.25, -0.2]], s, 0.02);
      fill(g, p, x1 > 0 ? D(bark, 0.25) : bark); stroke(g, p, lw * 1.1);
    }
    // trunk splitting into two boughs
    const t = new Path2D();
    t.moveTo(-1.35, 0.04); t.quadraticCurveTo(-0.7, -0.3, -0.6, -th * 0.42); t.quadraticCurveTo(-0.8, -th * 0.85, -2.2, -th * 1.06);
    t.lineTo(-1.75, -th * 1.2); t.quadraticCurveTo(-0.4, -th * 0.98, 0, -th * 0.82); t.quadraticCurveTo(0.5, -th * 1.02, 1.95, -th * 1.22);
    t.lineTo(2.3, -th * 1.06); t.quadraticCurveTo(0.85, -th * 0.82, 0.62, -th * 0.42); t.quadraticCurveTo(0.75, -0.25, 1.45, 0.04); t.closePath();
    fill(g, t, bark);
    g.save(); g.clip(t);
    g.fillStyle = D(bark, 0.36); g.beginPath(); g.moveTo(0.12, 0.2); g.quadraticCurveTo(0.2, -th * 0.6, 0.6, -th * 1.3); g.lineTo(3, -th * 1.3); g.lineTo(3, 0.2); g.fill();
    g.fillStyle = L(bark, 0.2); g.fillRect(-0.95, -th * 0.9, 0.16, th * 0.85);
    const m = [];
    for (let i = 0; i < 9; i++) { const x = -0.5 + rng() * 1.0, y0 = -0.2 - rng() * 0.3; m.push([x, y0, x + (rng() - 0.5) * 0.15, y0 - 0.5 - rng() * 0.9]); }
    stroke(g, marks(m), lw * 0.8, D(bark, 0.55), 0.7);
    g.restore();
    stroke(g, t, lw * 1.35);
    if (!top) {
      // the door: an arched opening with a lighter frame, a plank door in shade, a knob; a step stone before it
      const dx = -0.32, dyb = -0.18, dw = 0.42, dh = 0.78;
      const frame = new Path2D(); frame.moveTo(dx - 0.05, dyb); frame.lineTo(dx - 0.05, dyb - dh + dw * 0.5); frame.arc(dx + dw / 2, dyb - dh + dw * 0.5, dw / 2 + 0.05, Math.PI, 0); frame.lineTo(dx + dw + 0.05, dyb); frame.closePath();
      fill(g, frame, L(bark, 0.28)); stroke(g, frame, lw);
      const door = new Path2D(); door.moveTo(dx + 0.02, dyb); door.lineTo(dx + 0.02, dyb - dh + dw * 0.5); door.arc(dx + dw / 2, dyb - dh + dw * 0.5, dw / 2 - 0.02, Math.PI, 0); door.lineTo(dx + dw - 0.02, dyb); door.closePath();
      fill(g, door, mixHex(PAL.teal, PAL.wood, 0.35));
      g.save(); g.clip(door); g.fillStyle = D(mixHex(PAL.teal, PAL.wood, 0.35), 0.3); g.fillRect(dx + dw * 0.55, dyb - dh, dw, dh); stroke(g, marks([[dx + dw * 0.33, dyb, dx + dw * 0.33, dyb - dh], [dx + dw * 0.66, dyb, dx + dw * 0.66, dyb - dh]]), lw * 0.7, inkCol(), 0.5); g.restore();
      stroke(g, door, lw);
      g.fillStyle = PAL.gold; g.beginPath(); g.arc(dx + dw * 0.78, dyb - dh * 0.42, 0.035, 0, TAU); g.fill();
      const step = wellipse(dx + dw / 2 + 0.04, dyb + 0.08, 0.34, 0.09, 31, 0.05, 12);
      fill(g, step, PAL.stone); g.save(); g.clip(step); g.fillStyle = D(PAL.stone, 0.3); g.fillRect(dx + dw / 2, dyb + 0.06, 1, 1); g.restore(); stroke(g, step, lw);
      // a round window above, warm glass with a cross bar
      const wx = 0.28, wy = -1.75;
      const wr = wellipse(wx, wy, 0.17, 0.17, 33, 0.02, 12);
      fill(g, wr, L(bark, 0.25)); stroke(g, wr, lw);
      const gl = wellipse(wx + 0.01, wy + 0.01, 0.11, 0.11, 34, 0.02, 12);
      fill(g, gl, mixHex(PAL.glass || PAL.cream, PAL.mustard, 0.3)); stroke(g, marks([[wx - 0.11, wy, wx + 0.11, wy], [wx, wy - 0.11, wx, wy + 0.11]]), lw * 0.8, PAL.woodDark);
      stroke(g, gl, lw * 0.8);
    }
    // the crown: far lobes in shade, then nearer lobes, each one shadowing the lobes already painted
    const lobes = [
      [-2.5, -h * 0.68, 1.6, 1.15, 0.6], [0.2, -h * 0.86, 1.9, 1.15, 0.6], [2.6, -h * 0.7, 1.55, 1.1, 0.6],
      [-3.1, -th * 1.32, 1.35, 0.95, 0.9], [-1.3, -h * 0.66, 1.8, 1.25, 1], [1.35, -h * 0.68, 1.85, 1.25, 1], [3.15, -th * 1.36, 1.3, 0.92, 0.95],
      [-1.95, -th * 1.25, 1.5, 0.95, 1.05], [0.15, -th * 1.42, 1.9, 1.05, 1.1], [2.05, -th * 1.27, 1.45, 0.92, 1.05],
    ];
    let behind = null;
    lobes.forEach(([x, y, rx, ry, near], i) => {
      const p = scallop(x, y, rx, ry, 9, 0.2, 40 + i);
      if (behind) {   // this lobe's shadow on the crown already drawn
        g.save(); g.clip(behind);
        g.fillStyle = alpha(theme.shadeCol, 0.32);
        g.fill(scallop(x + 0.28, y + 0.32, rx * 1.02, ry, 9, 0.2, 40 + i));
        g.restore();
      }
      const col = near < 0.8 ? D(base, 0.16) : near > 1.02 ? L(base, 0.05) : base;
      fill(g, p, col);
      g.save(); g.clip(p);
      fill(g, scallop(x + rx * 0.34, y + ry * 0.42, rx * 0.95, ry * 0.8, 8, 0.2, 60 + i), D(col, 0.3));
      fill(g, scallop(x - rx * 0.3, y - ry * 0.38, rx * 0.5, ry * 0.36, 7, 0.22, 80 + i), L(col, 0.16));
      ticks(g, rng, x, y + ry * 0.1, rx * 0.8, ry * 0.7, 9, D(col, 0.55), lw * 0.75, 0.7);
      ticks(g, rng, x - rx * 0.25, y - ry * 0.3, rx * 0.4, ry * 0.3, 3, L(col, 0.35), lw * 0.75, 0.8);
      g.restore();
      stroke(g, p, lw * (near < 0.8 ? 1.0 : 1.25));
      if (!behind) behind = new Path2D();
      behind.addPath(p);
    });
    // a few acorns and a turned leaf for the oak's own accent
    for (let i = 0; i < 10; i++) { const a = rng() * TAU, d = Math.sqrt(rng()) * 0.8; g.fillStyle = i % 3 ? PAL.mustard : PAL.coral; g.beginPath(); g.arc(Math.cos(a) * w * 0.33 * d, -h * 0.66 + Math.sin(a) * h * 0.18 * d, 0.07, 0, TAU); g.fill(); }
    // lantern strings looping under the crown: each lantern a little capped box with a warm core
    const lanterns = [];
    for (const [x0, x1, y] of [[-3.1, -0.6, -th * 1.15], [0.7, 3.1, -th * 1.2]]) {
      const str = new Path2D(); str.moveTo(x0, y); str.quadraticCurveTo((x0 + x1) / 2, y + 0.7, x1, y);
      stroke(g, str, lw, inkCol(), 0.6);
      for (let i = 1; i < 4; i++) {
        const u = i / 4, lx = x0 + (x1 - x0) * u, ly = y + 0.7 * 2 * u * (1 - u) * 2 * 0.5 + 0.15;
        const col = [PAL.peach, PAL.rose, PAL.gold][i % 3];
        const body = rect(lx - 0.13, ly, 0.26, 0.3, i * 7 + x0 * 3, 0.01);
        fill(g, body, col); g.save(); g.clip(body); g.fillStyle = D(col, 0.3); g.fillRect(lx + 0.03, ly, 0.2, 0.32); g.fillStyle = L(col, 0.45); g.fillRect(lx - 0.08, ly + 0.08, 0.07, 0.14); g.restore();
        stroke(g, body, lw * 0.9);
        const cap = rect(lx - 0.16, ly - 0.05, 0.32, 0.07, i * 9 + x0 * 5, 0.01); inked(g, cap, PAL.woodDark, lw * 0.8);
        lanterns.push([lx, ly + 0.15]);
      }
    }
    return { lanterns, bough: [2.5, -th * 1.12], trunkTop: th };
  });
}

// ------------------------------------------------------------------ the bell (clock) tower
// A plaster tower on a stone footing with stone quoins, a clock with a raised bezel, a cornice slab with thickness,
// an open belfry on four timber posts with the bell hanging in its shade, and a shingled pyramid roof (lit and shaded
// faces). Anchors: bell and clock as before.
export function cfBellTower(lvl) {
  const top = cam.view === 'top', f = top ? 0.65 : 1, t2 = lvl >= 2, t3 = lvl >= 3;
  return sprite('cfbell:' + lvl, 3.6, 11.4, (g, view, px) => {
    const lw = LW(px), h = (t3 ? 8.2 : t2 ? 7.6 : 6.4) * f, w = 1.7, rd = top ? 0.46 : 0.38;
    const wall = PAL.plaster, stoneC = PAL.stone2;
    iwContact(g, w + rd + 0.3, 0.34);
    // the shaded return wall, then the lit front
    const ry = returnWall(g, w / 2, 0, -h, rd, wall, 5, px, -0.1);
    const front = wpoly([[-w / 2, 0], [w / 2, 0], [w / 2 - 0.1, -h], [-w / 2 + 0.1, -h]], 6, 0.01);
    fill(g, front, wall);
    g.save(); g.clip(front);
    g.fillStyle = D(wall, 0.1); g.fillRect(-w, -h * 0.3, 2 * w, h * 0.3);
    // stone quoins up both corners: alternating long and short blocks
    for (let i = 0, y = -0.55; y > -h + 0.3; i++, y -= 0.42) {
      for (const sd of [-1, 1]) {
        const bw = i % 2 ? 0.28 : 0.42, x0 = sd < 0 ? -w / 2 + 0.1 * (-y / h) : w / 2 - 0.1 * (-y / h) - bw;
        const q = rect(x0, y - 0.38, bw, 0.38, i * 3 + sd + 9, 0.012);
        inked(g, q, sd < 0 ? L(stoneC, 0.15) : stoneC, lw * 0.8);
      }
    }
    g.fillStyle = alpha(theme.shadeCol, 0.3); g.fillRect(-w, -h, 2 * w, 0.3);   // the cornice's shadow on the wall
    g.restore();
    stroke(g, front, lw * 1.25);
    stoneCourse(g, -w / 2 - 0.06, w / 2 + 0.06, -0.5, 0, 17, px);
    // a door and a slit window
    iwDoor(g, -0.3, -0.5, 0.6, 0.95, mixHex(PAL.teal, PAL.wood, 0.3), 21, px);
    iwWindow(g, 0, -h * 0.36, 0.3, 0.5, null, 23, px);
    // the clock: raised stone bezel (its thickness shows to the lower right), a gold ring, cream face, ticks and hands
    const cy = -h * 0.62, R = 0.48;
    const bez = wellipse(0.05, cy + 0.06, R + 0.06, R + 0.06, 31, 0.008, 22); fill(g, bez, D(stoneC, 0.35)); stroke(g, bez, lw);
    const ring = wellipse(0, cy, R + 0.06, R + 0.06, 32, 0.008, 22); fill(g, ring, PAL.gold);
    g.save(); g.clip(ring); g.fillStyle = D(PAL.gold, 0.3); g.beginPath(); g.arc(0.25, cy + 0.25, R, 0, TAU); g.fill(); g.restore();
    stroke(g, ring, lw * 1.1);
    const face = wellipse(0, cy, R - 0.06, R - 0.06, 33, 0.008, 22); fill(g, face, PAL.cream);
    g.save(); g.clip(face); g.fillStyle = alpha(theme.shadeCol, 0.18); g.beginPath(); g.arc(0.12, cy + 0.14, R - 0.05, 0, TAU); g.arc(0, cy, R - 0.06, 0, TAU, true); g.fill(); g.restore();
    const tk = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r0 = i % 3 ? R - 0.15 : R - 0.2; tk.push([Math.cos(a) * r0, cy + Math.sin(a) * r0, Math.cos(a) * (R - 0.1), cy + Math.sin(a) * (R - 0.1)]); }
    stroke(g, marks(tk), lw * 0.9, inkCol(), 0.8);
    stroke(g, marks([[0, cy, 0, cy - 0.3], [0, cy, 0.22, cy + 0.06]]), lw * 1.5);
    g.fillStyle = inkCol(); g.beginPath(); g.arc(0, cy, 0.045, 0, TAU); g.fill();
    glint(g, -0.2, cy - 0.22, 0.05, px, 0.7);
    stroke(g, face, lw * 0.9);
    // the cornice: a slab with thickness
    board(g, [[-w / 2 - 0.12, -h - 0.14], [w / 2 + 0.12, -h - 0.14], [w / 2 + 0.12, -h + 0.02], [-w / 2 - 0.12, -h + 0.02]], 0.12, L(stoneC, 0.1), px, { seed: 35, grain: false, dx: rd * 0.8, dy: -0.02 });
    // the belfry: dark interior, the bell, four timber posts, a lintel
    const by = -h - 1.2;
    const inside = rect(-w / 2 + 0.1, by + 0.08, w - 0.2, 1.06, 37, 0.01); fill(g, inside, underC(wall, 0.62));
    const bell = new Path2D(); bell.moveTo(-0.34, by + 0.86); bell.quadraticCurveTo(-0.3, by + 0.3, 0, by + 0.25); bell.quadraticCurveTo(0.3, by + 0.3, 0.34, by + 0.86); bell.quadraticCurveTo(0, by + 0.95, -0.34, by + 0.86); bell.closePath();
    fill(g, bell, PAL.gold); g.save(); g.clip(bell); g.fillStyle = D(PAL.gold, 0.35); g.fillRect(0.06, by, 0.5, 1.2); g.restore(); stroke(g, bell, lw);
    glint(g, -0.15, by + 0.48, 0.04, px, 0.8);
    stroke(g, marks([[0, by + 0.86, 0, by + 1.1]]), lw * 1.4, PAL.woodDark);
    for (const x of [-w / 2 + 0.14, w / 2 - 0.14]) post(g, x, -h - 0.12, by + 0.1, 0.1, PAL.wood2, px, { cap: 'none', seed: (x * 10) | 0, contactA: 0 });
    post(g, w / 2 + rd * 0.7, -h - 0.12 - ry * 0.8, by + 0.1 - ry * 0.8, 0.08, D(PAL.wood2, 0.3), px, { cap: 'none', seed: 41, contactA: 0 });
    board(g, [[-w / 2 - 0.08, by - 0.02], [w / 2 + 0.08, by - 0.02], [w / 2 + 0.08, by + 0.14], [-w / 2 - 0.08, by + 0.14]], 0.1, PAL.wood2, px, { seed: 43, dx: rd * 0.7, dy: -0.02 });
    // the roof: a shingled pyramid, lit face and shaded face
    const roofC = t3 ? PAL.teal : PAL.roofBlue;
    const tip = cone(g, 0, by + 0.02, w / 2 + 0.22, 2.2 * f, roofC, 45, px, 0, 5);
    stroke(g, marks([[tip[0], tip[1], tip[0], tip[1] - 0.5 * f]]), lw * 1.6, PAL.goldDark);
    if (t2) for (const x of [-0.45, 0.45]) { const k = wellipse(x, by + 0.5, 0.15, 0.15, 50 + x * 10, 0.02, 10); inked(g, k, PAL.goldDark, lw * 0.8); }
    if (t3) { const k = wellipse(0, tip[1] - 0.55 * f, 0.14, 0.14, 53, 0.02, 10); inked(g, k, PAL.gold, lw * 0.9); glint(g, -0.04, tip[1] - 0.6 * f, 0.03, px); }
    return { bell: [0, by + 0.25], clock: [0, cy] };
  });
}

// ------------------------------------------------------------------ the library, the observatory, the sky harbour
// stone front with coursed blocks, a shaded return wall, an eave shadow, ink
function stoneBlock(g, x0, x1, yb, yt, col, seed, px, rd = 0.42, lean = 0) {
  const ry = returnWall(g, x1, yb, yt, rd, col, seed, px, lean);
  const front = wpoly([[x0, yb], [x1, yb], [x1 + lean, yt], [x0 + lean, yt]], seed + 1, 0.01);
  fill(g, front, col);
  g.save(); g.clip(front);
  const r = mulberry(seed * 3 + 1), m = new Path2D();
  for (let y = yb - 0.34, i = 0; y > yt + 0.05; y -= 0.34, i++) { m.moveTo(x0 - 0.2, y); m.lineTo(x1 + 0.2, y); for (let x = x0 + (i % 2) * 0.28 + r() * 0.1; x < x1; x += 0.56) { m.moveTo(x, y); m.lineTo(x, y + 0.34); } }
  stroke(g, m, LW(px) * 0.7, inkCol(), 0.3);
  g.fillStyle = L(col, 0.18); g.fillRect(x0, yt, 0.12, yb - yt);
  g.fillStyle = D(col, 0.1); g.fillRect(x0 - 0.2, yb - (yb - yt) * 0.25, x1 - x0 + 0.4, (yb - yt) * 0.25);
  g.fillStyle = alpha(theme.shadeCol, 0.3); g.fillRect(x0 - 0.2, yt, x1 - x0 + 0.4, 0.26);
  g.restore();
  stroke(g, front, LW(px) * 1.25);
  return { front, ry };
}
function archWindow(g, x, yb, w, h, px, seed, lit = true) {
  const p = new Path2D(); p.moveTo(x - w / 2, yb); p.lineTo(x - w / 2, yb - h + w / 2); p.arc(x, yb - h + w / 2, w / 2, Math.PI, 0); p.lineTo(x + w / 2, yb); p.closePath();
  // the reveal: the window is set into a thick wall, so its frame shows a shaded inner side to the upper left
  fill(g, p, D(PAL.stone2, 0.3));
  const gl = new Path2D(); gl.moveTo(x - w / 2 + 0.06, yb); gl.lineTo(x - w / 2 + 0.06, yb - h + w / 2); gl.arc(x + 0.03, yb - h + w / 2 + 0.04, w / 2 - 0.05, Math.PI, 0); gl.lineTo(x + w / 2, yb); gl.closePath();
  fill(g, gl, PAL.glass);
  g.save(); g.clip(gl); g.fillStyle = alpha('#ffffff', 0.45); g.beginPath(); g.moveTo(x - w * 0.3, yb - h); g.lineTo(x - w * 0.05, yb - h); g.lineTo(x - w * 0.4, yb); g.lineTo(x - w * 0.65, yb); g.fill(); g.restore();
  stroke(g, marks([[x, yb, x, yb - h + 0.05], [x - w / 2, yb - h * 0.45, x + w / 2, yb - h * 0.45]]), LW(px) * 0.9, PAL.stoneDark);
  stroke(g, p, LW(px));
  const sill = rect(x - w / 2 - 0.08, yb, w + 0.16, 0.08, seed, 0.004); inked(g, sill, L(PAL.stone, 0.2), LW(px) * 0.8);
  void lit;
}
export function cfLibrary(lvl) {
  const top = cam.view === 'top', f = top ? 0.65 : 1, t2 = lvl >= 2, t3 = lvl >= 3;
  return sprite('cfproj:library:' + lvl, 5.4, 7, (g, view, px) => {
    const lw = LW(px), w = 3.8, wallH = 2.2 * f, rd = top ? 0.52 : 0.45;
    iwContact(g, w + rd + 0.4, 0.36);
    stoneBlock(g, -w / 2, w / 2, 0, -wallH, PAL.stone, 61, px, rd);
    stoneCourse(g, -w / 2 - 0.05, w / 2 + 0.05, -0.32, 0, 62, px, PAL.stone2);
    for (const x of [-1.25, 1.25]) archWindow(g, x, -wallH * 0.24, 0.56, wallH * 0.62, px, 63 + x * 4);
    iwDoor(g, -0.42, -0.32, 0.84, 1.15 * f - 0.3, PAL.wood, 65, px);
    // books stacked on the step, the library's own clutter
    for (let i = 0; i < 3; i++) { const b = rect(0.6, -0.14 - i * 0.12, 0.45 - i * 0.05, 0.11, 66 + i, 0.004); inked(g, b, [PAL.coral, PAL.teal, PAL.mustard][i], lw * 0.7); }
    // the hipped roof: shaded return plane, lit front plane with slate courses, a rose window
    const roof = mixHex(PAL.teal, PAL.sage, 0.4), y0 = -wallH, ry = rd * (top ? 0.5 : 0.34);
    const ret = wpoly([[w / 2 + 0.22, y0 + 0.05], [w / 2 + rd + 0.18, y0 - ry + 0.04], [w / 2 - 0.6 + rd * 0.72, y0 - 1.5 * f - ry * 0.62], [w / 2 - 0.6, y0 - 1.5 * f]], 67, 0.008);
    inked(g, ret, D(roof, 0.4), lw);
    const plane = wpoly([[-w / 2 - 0.25, y0 + 0.05], [-w / 2 + 0.6, y0 - 1.5 * f], [w / 2 - 0.6, y0 - 1.5 * f], [w / 2 + 0.22, y0 + 0.05]], 68, 0.008);
    fill(g, plane, roof);
    g.save(); g.clip(plane);
    const m = []; for (let y = y0 - 0.3; y > y0 - 1.5 * f; y -= 0.3) m.push([-w, y, w, y]);
    stroke(g, marks(m), lw * 0.75, D(roof, 0.45), 0.7);
    g.fillStyle = L(roof, 0.18); g.beginPath(); g.moveTo(-w / 2 - 0.3, y0 + 0.1); g.lineTo(-w / 2 + 0.6, y0 - 1.6 * f); g.lineTo(-w / 2 + 1.1, y0 - 1.6 * f); g.lineTo(-w / 2 + 0.3, y0 + 0.1); g.fill();
    g.restore();
    stroke(g, plane, lw * 1.25);
    board(g, [[-w / 2 - 0.3, y0 + 0.02], [w / 2 + 0.26, y0 + 0.02], [w / 2 + 0.26, y0 + 0.1], [-w / 2 - 0.3, y0 + 0.1]], 0.05, D(roof, 0.15), px, { seed: 69, grain: false });
    const rw = wellipse(0, y0 - 0.7 * f, 0.38, 0.38, 70, 0.01, 16); fill(g, rw, PAL.stone); stroke(g, rw, lw);
    const rg = wellipse(0.02, y0 - 0.7 * f + 0.02, 0.28, 0.28, 71, 0.01, 16); fill(g, rg, PAL.glass);
    const sp = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; sp.push([0.02, y0 - 0.7 * f + 0.02, 0.02 + Math.cos(a) * 0.28, y0 - 0.7 * f + 0.02 + Math.sin(a) * 0.28]); }
    stroke(g, marks(sp), lw * 0.8, PAL.stoneDark); stroke(g, rg, lw * 0.9);
    const Lg = [[-1.25, -wallH * 0.55], [1.25, -wallH * 0.55], [0, y0 - 0.7 * f]];
    if (t2) {   // a reading drum with a dome
      const dy = y0 - 1.5 * f;
      const drum = shaft(g, -0.9, 0.9, -0.88, 0.88, dy, dy - 0.7 * f, PAL.stone, 72, px, true);
      void drum;
      const dome = new Path2D(); dome.moveTo(-1.0, dy - 0.7 * f); dome.arc(0, dy - 0.7 * f, 1.0, Math.PI, 0); dome.closePath();
      fill(g, dome, roof); g.save(); g.clip(dome); g.fillStyle = D(roof, 0.34); g.beginPath(); g.arc(0.55, dy - 0.5 * f, 1.0, 0, TAU); g.fill(); g.fillStyle = L(roof, 0.25); g.beginPath(); g.ellipse(-0.45, dy - 1.25 * f, 0.25, 0.14, -0.6, 0, TAU); g.fill();
      const rib = []; for (const a of [-0.55, 0, 0.55]) rib.push([Math.sin(a) * 0.98, dy - 0.7 * f, 0, dy - 1.7 * f]); stroke(g, marks(rib), lw * 0.7, D(roof, 0.5), 0.7); g.restore();
      stroke(g, dome, lw * 1.2);
      const k = wellipse(0, dy - 1.75 * f, 0.1, 0.1, 73, 0.02, 10); inked(g, k, PAL.gold, lw * 0.8);
      for (const x of [-0.45, 0, 0.45]) { const wdw = rect(x - 0.1, dy - 0.6 * f, 0.2, 0.4 * f, 74 + x * 7, 0.006); inked(g, wdw, PAL.glass, lw * 0.8); Lg.push([x, dy - 0.4 * f]); }
      if (t3) stroke(g, wline([[-1.06, dy - 0.7 * f], [-0.75, dy - 1.45 * f], [0, dy - 1.76 * f], [0.75, dy - 1.45 * f], [1.06, dy - 0.7 * f]], 75, 0.004), lw * 1.4, PAL.gold);
    }
    return { lights: Lg };
  });
}
export function cfObservatory(lvl) {
  const top = cam.view === 'top', f = top ? 0.65 : 1, t2 = lvl >= 2, t3 = lvl >= 3;
  return sprite('cfproj:observatory:' + lvl, 5.4, 6.8, (g, view, px) => {
    const lw = LW(px), w = 2.6, h = 2.6 * f;
    // the knoll it stands on: a lit grassy mound with a shaded flank
    const knoll = new Path2D(); knoll.moveTo(-2.3, 0); knoll.quadraticCurveTo(0, -1.2 * f, 2.3, 0); knoll.closePath();
    mass(g, knoll, 0, -0.35 * f, 2.3, 0.6 * f, PAL.grass2, px, { reflect: false });
    const yb = -0.8 * f, yt = yb - h;
    const sh = shaft(g, -w / 2, w / 2, -w / 2 + 0.06, w / 2 - 0.06, yb, yt, PAL.stone, 81, px, true);
    void sh;
    iwDoor(g, -0.32, yb, 0.64, 0.9 * f, PAL.woodDark, 82, px);
    // the dome: lavender plates, lit cap, shaded side, the open slit with the sky in it
    const dy = yt, dr = w / 2 + 0.1;
    const dome = new Path2D(); dome.moveTo(-dr, dy); dome.arc(0, dy, dr, Math.PI, 0); dome.closePath();
    fill(g, dome, PAL.lavender);
    g.save(); g.clip(dome);
    g.fillStyle = D(PAL.lavender, 0.34); g.beginPath(); g.arc(dr * 0.55, dy + dr * 0.25, dr, 0, TAU); g.fill();
    g.fillStyle = L(PAL.lavender, 0.25); g.beginPath(); g.ellipse(-dr * 0.45, dy - dr * 0.62, dr * 0.3, dr * 0.16, -0.6, 0, TAU); g.fill();
    const pl = []; for (const a of [-1.0, -0.45, 0.45, 1.0]) pl.push([Math.sin(a) * dr, dy, 0, dy - dr]); stroke(g, marks(pl), lw * 0.7, D(PAL.lavender, 0.5), 0.6);
    g.restore();
    const slit = rect(-0.16, dy - dr + 0.02, 0.32, dr - 0.02, 83, 0.004); fill(g, slit, mixHex(inkCol(), PAL.lavender, 0.25));
    stroke(g, dome, lw * 1.25);
    board(g, [[-dr - 0.1, dy - 0.02], [dr + 0.1, dy - 0.02], [dr + 0.1, dy + 0.12], [-dr - 0.1, dy + 0.12]], 0.06, PAL.stone2, px, { seed: 84, grain: false });
    // the telescope: a brass tube with a lit side and a lens ring
    g.save(); g.translate(0.05, dy - dr + 0.25); g.rotate(-0.7);
    const tube = rect(-0.1, -0.9, 0.2, 1.0, 85, 0.004); fill(g, tube, PAL.goldDark); g.save(); g.clip(tube); g.fillStyle = L(PAL.gold, 0.2); g.fillRect(-0.1, -1, 0.07, 1.2); g.restore(); stroke(g, tube, lw);
    const lens = rect(-0.13, -0.98, 0.26, 0.16, 86, 0.004); inked(g, lens, PAL.gold, lw);
    g.restore();
    const stars = []; for (let i = 0; i < 5; i++) stars.push([-0.9 + i * 0.45, dy - 0.3]);
    for (const [sx, sy] of stars) glint(g, sx, sy, 0.035, px, 0.9);
    if (t2) {
      g.save(); g.translate(0.2, dy - dr + 0.1); g.rotate(-0.55);
      const big = rect(-0.18, -2.6, 0.36, 2.7, 87, 0.004); fill(g, big, PAL.goldDark); g.save(); g.clip(big); g.fillStyle = L(PAL.gold, 0.25); g.fillRect(-0.18, -2.7, 0.12, 2.9); g.fillStyle = D(PAL.goldDark, 0.25); g.fillRect(0.08, -2.7, 0.12, 2.9); g.restore(); stroke(g, big, lw * 1.1);
      const cap = rect(-0.24, -2.75, 0.48, 0.3, 88, 0.004); inked(g, cap, PAL.goldDark, lw);
      g.restore();
    }
    if (t3) { const ring = new Path2D(); ring.ellipse(0, dy - 0.2, w * 0.65, 0.22, -0.18, 0, TAU); stroke(g, ring, lw * 1.6, inkCol(), 0.6); stroke(g, ring, 0.05, PAL.gold); }
    return { slit: [0, dy - 0.4], lights: [[0, -1.3 * f]] };
  });
}
export function cfSkyHarbor(lvl) {
  const top = cam.view === 'top', f = top ? 0.65 : 1, t2 = lvl >= 2;
  return sprite('cfproj:skyharbor:' + lvl, 4.2, 8.6, (g, view, px) => {
    const lw = LW(px), h = (t2 ? 5.6 : 4.6) * f, w = 1.6;
    iwContact(g, w + 0.8, 0.34);
    shaft(g, -w / 2, w / 2, -w / 2 + 0.08, w / 2 - 0.08, 0, -h, PAL.stone, 91, px, true);
    iwWindow(g, 0, -h * 0.45, 0.32, 0.46, null, 92, px);
    iwDoor(g, -0.28, 0, 0.56, 0.85, PAL.wood, 93, px);
    // the boarding platform: a deck with thickness on brackets
    board(g, [[-w / 2 - 0.2, -h - 0.22], [w / 2 + 1.2, -h - 0.22], [w / 2 + 1.2, -h - 0.06], [-w / 2 - 0.2, -h - 0.06]], 0.1, PAL.wood, px, { seed: 94 });
    stroke(g, marks([[w / 2, -h + 0.5, w / 2 + 0.9, -h - 0.06]]), 0.07, PAL.woodDark);
    post(g, w / 2 + 1.1, -h - 0.22, -h - 0.62, 0.035, PAL.wood2, px, { seed: 95, contactA: 0 });
    // the beacon: a pyramid roof (lit and shaded faces) and a lamp
    const tip = cone(g, 0, -h - 0.22, 0.65, 1.13 * f, PAL.roofBlue, 96, px, 0, 3);
    const beacon = wellipse(tip[0], tip[1] - 0.1, 0.16, 0.16, 97, 0.02, 10); inked(g, beacon, PAL.coreHot, lw);
    glint(g, tip[0] - 0.05, tip[1] - 0.15, 0.04, px);
    if (t2) {   // a little balloon skiff moored to the deck
      const bx = 1.35, by = -h - 1.15 * f;
      stroke(g, marks([[0.85, -h - 0.22, bx, by + 0.55]]), lw, inkCol(), 0.6);
      const env = wellipse(bx, by, 0.52, 0.38, 98, 0.02, 14);
      mass(g, env, bx, by, 0.52, 0.38, PAL.peach, px);
      stroke(g, marks([[bx - 0.3, by + 0.25, bx - 0.15, by + 0.43], [bx + 0.3, by + 0.25, bx + 0.15, by + 0.43]]), lw * 0.8, inkCol(), 0.7);
      box3(g, bx, by + 0.58, 0.36, 0.16, 0.12, PAL.wood2, px, { seed: 99 });
    }
    return { lights: [[0, -h - 1.45 * f]] };
  });
}
// the Starlit Spire: stacked floors, each a lit drum with a shaded side, a window, a balcony slab every third floor
export function cfSpire(floors, fhU) {
  const top = cam.view === 'top', f = top ? 0.65 : 1, fh = fhU * f;
  const n = Math.max(1, floors), h = 1.4 * f + n * fh;
  return sprite('cfspire:' + n, 3.2, h + 3.2, (g, view, px) => {
    const lw = LW(px);
    iwContact(g, 1.6, 0.34);
    box3(g, 0, 0, 2.5, 0.5 * f, 0.5, PAL.stone2, px, { seed: 101 });
    box3(g, 0, -0.5 * f, 1.95, 0.5 * f, 0.4, PAL.stone, px, { seed: 102 });
    const lights = [];
    for (let i = 0; i < n; i++) {
      const y0 = -1.4 * f - i * fh + 0.4 * f, w = 1.3 - i * 0.035, col = i % 2 ? PAL.plaster : PAL.stone;
      shaft(g, -w / 2, w / 2, -w / 2 + 0.02, w / 2 - 0.02, y0, y0 - fh, col, 110 + i, px, false);
      const wd = new Path2D(); wd.moveTo(-0.1, y0 - fh * 0.25); wd.lineTo(-0.1, y0 - fh * 0.7); wd.arc(0, y0 - fh * 0.7, 0.1, Math.PI, 0); wd.lineTo(0.1, y0 - fh * 0.25); wd.closePath();
      fill(g, wd, PAL.glass); stroke(g, wd, lw * 0.8);
      lights.push([0, y0 - fh * 0.5]);
      g.fillStyle = alpha([PAL.lavender, PAL.teal, PAL.rose][i % 3], 0.7); g.fillRect(-w / 2, y0 - 0.06, w, 0.05);
      if (i % 3 === 2) board(g, [[-w / 2 - 0.15, y0 - 0.1], [w / 2 + 0.15, y0 - 0.1], [w / 2 + 0.15, y0 - 0.02], [-w / 2 - 0.15, y0 - 0.02]], 0.04, PAL.wood2, px, { seed: 120 + i, grain: false });
    }
    const ty = -1.4 * f - n * fh + 0.4 * f, tw = 1.3 - n * 0.035;
    const tip = cone(g, 0, ty, tw / 2 + 0.1, 1.9 * f, PAL.lavender, 130, px, 0, 4);
    const crown = floors >= 10;
    if (crown) {
      const cr = wpoly([[0, ty - 2.75 * f], [0.22, ty - 2.25 * f], [0, ty - 1.85 * f], [-0.22, ty - 2.25 * f]], 131, 0.004);
      fill(g, cr, PAL.core); g.save(); g.clip(cr); g.fillStyle = D(PAL.core, 0.3); g.fillRect(0, ty - 3, 0.3, 1.2); g.restore(); stroke(g, cr, lw);
      glint(g, -0.06, ty - 2.35 * f, 0.04, px);
    } else stroke(g, marks([[tip[0], tip[1], tip[0], tip[1] - 0.4 * f]]), lw * 1.5, PAL.goldDark);
    return { lights, crown: crown ? [0, ty - 2.3 * f] : null, top: ty };
  });
}
