// Inkwell landmarks: the keep, the lane towers, the windmill, granary, forge, mine and gate, redrawn by hand.
// Each keeps the classic sprite's size and anchors (meta) so lights, flags, smoke, the core, sails and the gate door
// land where the renderer expects them; what changes is the drawing: chunky crooked silhouettes, hard cel shadows,
// ink-cut stone and planks, and the small clutter of the people who work there.
import { cam } from './cam.js';
import { PAL, mixHex, alpha, shade, tint, mulberry, TAU, theme } from './util.js';
import { sprite } from './art.js';
import { RIG } from './artdir.js';
import { inkCol, LW, stroke, fill, inked, wpoly, wline, wellipse, scallop, hatch, marks, rect } from './inkwell.js';
import { contact, stoneCourse, iwWindow, iwDoor, iwChimney, shingleRoof, thatchRoof } from './iw-build.js';

const D = (c, k = 0.34) => shade(c, k);
const L = (c, k = 0.14) => tint(c, k);

// a cylinder-ish shaft: flat lit body, a hard shadow band on the right, ink-cut courses
export function shaft(g, x0b, x1b, x0t, x1t, yb, yt, col, seed, px, courses = true) {
  const lw = LW(px);
  const p = wpoly([[x0b, yb], [x1b, yb], [x1t, yt], [x0t, yt]], seed, 0.02);
  fill(g, p, col);
  g.save(); g.clip(p);
  const wB = x1b - x0b;
  g.fillStyle = D(col, 0.34); g.beginPath(); g.moveTo(x0b + wB * 0.62, yb + 0.2); g.lineTo(x1b + 0.3, yb + 0.2); g.lineTo(x1t + 0.3, yt - 0.1); g.lineTo(x0t + (x1t - x0t) * 0.62, yt - 0.1); g.closePath(); g.fill();
  g.fillStyle = alpha(L(col, 0.3), 0.6); g.fillRect(x0b + wB * 0.12, yt, wB * 0.08, yb - yt);
  if (courses) {
    const r = mulberry(seed + 3), m = new Path2D();
    for (let y = yb - 0.36; y > yt + 0.1; y -= 0.36) {
      m.moveTo(x0b - 0.5, y); m.lineTo(x1b + 0.5, y);
      const off = r() * 0.4;
      for (let x = x0b + off; x < x1b; x += 0.55) { m.moveTo(x, y); m.lineTo(x, y + 0.36); }
    }
    stroke(g, m, lw * 0.7, inkCol(), 0.35);
  }
  g.restore();
  stroke(g, p, lw * 1.2);
  return p;
}
// a conical "witch-hat" or spire roof with a drooping brim
export function cone(g, cx, yb, hw, h, col, seed, px, tip = 0, rows = 4) {
  const lw = LW(px), p = new Path2D();
  p.moveTo(cx - hw - 0.18, yb + 0.12);
  p.quadraticCurveTo(cx - hw * 0.5, yb - h * 0.25, cx + tip, yb - h);
  p.quadraticCurveTo(cx + hw * 0.5, yb - h * 0.25, cx + hw + 0.18, yb + 0.12);
  p.quadraticCurveTo(cx, yb + 0.32, cx - hw - 0.18, yb + 0.12);
  p.closePath();
  fill(g, p, col);
  g.save(); g.clip(p);
  g.fillStyle = D(col, 0.34); g.beginPath(); g.moveTo(cx + tip, yb - h); g.quadraticCurveTo(cx + hw * 0.8, yb - h * 0.2, cx + hw + 0.3, yb + 0.4); g.lineTo(cx + hw * 0.15, yb + 0.4); g.closePath(); g.fill();
  const m = new Path2D();
  for (let i = 1; i < rows; i++) { const u = i / rows, y = yb - h + h * u, ww = (hw + 0.1) * u; m.moveTo(cx - ww, y); m.quadraticCurveTo(cx, y + 0.18 * u, cx + ww, y); }
  stroke(g, m, lw * 0.75, inkCol(), 0.45);
  g.restore();
  stroke(g, p, lw * 1.25);
  return [cx + tip, yb - h];
}
export function crenels(g, x0, x1, y, col, seed, px, n = 0) {
  const lw = LW(px), cnt = n || Math.max(2, Math.round((x1 - x0) / 0.5));
  const cw = (x1 - x0) / (cnt * 2 - 1);
  for (let i = 0; i < cnt; i++) {
    const x = x0 + i * cw * 2;
    const p = rect(x, y - 0.32, cw, 0.34, seed + i, 0.012);
    inked(g, p, i % 2 ? col : L(col, 0.06), lw);
  }
}
export function pennant(g, x, y, col, px, len = 0.8) {
  const lw = LW(px);
  stroke(g, marks([[x, y, x, y - 1.0]]), lw * 1.4);
  const f = wpoly([[x, y - 1.0], [x + len, y - 0.88], [x, y - 0.68]], (x * 31) | 0, 0.01);
  inked(g, f, col, lw);
}

// ------------------------------------------------------------------ the keep
export function iwCastle(lvl) {
  const top = cam.view === 'top';
  const w = top ? 9.2 : 8.6, wallH = top ? 2.4 : 4.2, keepH = top ? 3.6 : 6.2;
  return sprite(`iwcastle:${lvl}`, w + 2.1, keepH + (lvl >= 2 ? 6.4 : 3.2), (g, view, px) => {
    const lw = LW(px), stone = PAL.stone, stoneW = mixHex(PAL.stone, PAL.plaster, 0.35);
    contact(g, w * 0.95, 0.42);
    const extraLights = [];
    // the Great Keep and Sky Spire rise behind as slender crooked towers
    const spire = (x, h, wd, roof, fin, lean) => {
      shaft(g, x - wd / 2, x + wd / 2, x - wd / 2 + lean, x + wd / 2 + lean, -wallH + 0.5, -h, stoneW, (x * 97) | 0, px);
      iwWindow(g, x + lean * 0.8, -h * 0.78, 0.28, 0.48, null, (x * 13) | 0, px, { arch: true });
      const [fx, fy] = cone(g, x + lean, -h + 0.05, wd / 2 + 0.12, wd * 2.1, roof, (x * 7) | 0, px, lean * 0.6);
      const b = wellipse(fx, fy - 0.12, 0.13, 0.13, (x * 5) | 0, 0.02, 8); inked(g, b, fin, lw);
      return [x + lean * 0.8, -h * 0.78 - 0.24];
    };
    if (lvl >= 2) extraLights.push(spire(-1.15, keepH + 2.2, 1.0, PAL.roofPlum, PAL.gold, -0.15));
    if (lvl >= 3) extraLights.push(spire(1.35, keepH + 3.1, 0.85, PAL.roofBlue, PAL.coreHot, 0.18));
    if (lvl >= 4) extraLights.push(spire(0, keepH + 4.1, 0.72, PAL.teal, PAL.gold, 0.06));
    // the central keep: a chunky block with a crenellated top where the Core hovers
    const kw = top ? 4.2 : 3.6;
    shaft(g, -kw / 2, kw / 2, -kw / 2 + 0.1, kw / 2 - 0.1, -wallH + 0.3, -keepH, stoneW, 41, px);
    crenels(g, -kw / 2 - 0.05, kw / 2 + 0.05, -keepH, stoneW, 43, px, 5);
    for (const x of [-0.8, 0.8]) iwWindow(g, x, -keepH * 0.72, 0.36, 0.62, null, 45 + x * 10, px, { arch: true });
    iwWindow(g, 0, -keepH * 0.5, 0.42, 0.66, null, 47, px, { arch: true });
    // a balcony with a striped awning over the middle window
    const aw = wpoly([[-0.55, -keepH * 0.5 - 0.72], [0.55, -keepH * 0.5 - 0.72], [0.7, -keepH * 0.5 - 0.42], [-0.7, -keepH * 0.5 - 0.42]], 49);
    fill(g, aw, PAL.cream);
    g.save(); g.clip(aw); g.fillStyle = PAL.coral; for (let i = -3; i < 4; i += 2) g.fillRect(i * 0.2 - 0.1, -keepH, 0.2, keepH); g.restore();
    stroke(g, aw, lw);
    // the two drum towers that hold the flags
    const tw = 1.7, th = top ? 3.4 : 5.6;
    const flagTops = [];
    for (const s of [-1, 1]) {
      const tx = s * (w / 2 - 0.85), lean = s * 0.08;
      shaft(g, tx - tw / 2, tx + tw / 2, tx - tw / 2 + 0.12 + lean, tx + tw / 2 - 0.12 + lean, 0, -th, stone, 50 + s, px);
      iwWindow(g, tx + lean * 0.6, -th * 0.6, 0.3, 0.5, null, 52 + s, px, { arch: true });
      // a little arrow-slit lower down
      stroke(g, marks([[tx + lean * 0.3, -th * 0.3, tx + lean * 0.3, -th * 0.3 - 0.35]]), lw * 2, inkCol(), 0.8);
      const [cx, cy] = cone(g, tx + lean, -th + 0.04, tw / 2 + 0.1, top ? 2.0 : 2.2, s < 0 ? PAL.roofBlue : PAL.roofRed, 54 + s, px, lean * 2);
      flagTops.push([cx, cy - 0.7]);
    }
    // curtain wall with crenels and the great round door
    const cw = shaft(g, -w / 2 + 1.6, w / 2 - 1.6, -w / 2 + 1.6, w / 2 - 1.6, 0, -wallH, stone, 60, px);
    crenels(g, -w / 2 + 1.6, w / 2 - 1.6, -wallH, stone, 62, px);
    void cw;
    const dp = new Path2D(); dp.moveTo(-0.85, 0); dp.lineTo(-0.85, -1.4); dp.arc(0, -1.4, 0.85, Math.PI, 0); dp.lineTo(0.85, 0); dp.closePath();
    fill(g, dp, D(PAL.wood, 0.25));
    g.save(); g.clip(dp); stroke(g, marks([[-0.42, -2.3, -0.42, 0], [0, -2.3, 0, 0], [0.42, -2.3, 0.42, 0], [-1, -1.2, 1, -1.2], [-1, -0.5, 1, -0.5]]), lw * 1.1, inkCol(), 0.6); g.restore();
    stroke(g, dp, lw * 1.4);
    // voussoirs round the arch
    const vs = new Path2D(); vs.arc(0, -1.4, 1.05, Math.PI, 0); stroke(g, vs, 0.22, L(stone, 0.1)); stroke(g, vs, lw * 0.9);
    // hanging banners (the kingdom's colours) and ivy on the wall
    for (const x of [-1.9, 1.9]) {
      const b = wpoly([[x - 0.3, -wallH + 0.08], [x + 0.3, -wallH + 0.08], [x + 0.3, -wallH + 1.55], [x, -wallH + 1.25], [x - 0.3, -wallH + 1.55]], (x * 9) | 0);
      inked(g, b, PAL.sky, lw);
      const m = wpoly([[x, -wallH + 0.42], [x + 0.14, -wallH + 0.64], [x, -wallH + 0.86], [x - 0.14, -wallH + 0.64]], (x * 3) | 0, 0.005);
      inked(g, m, PAL.core, lw * 0.8);
    }
    const ivy = scallop(-w / 2 + 1.9, -0.9, 0.5, 0.9, 7, 0.3, 66);
    inked(g, ivy, PAL.moss, lw);
    // a sentry's spear rack and a cart of supplies at the foot of the wall
    stroke(g, marks([[w / 2 - 2.3, 0, w / 2 - 2.2, -1.4], [w / 2 - 2.05, 0, w / 2 - 2.0, -1.45]]), lw * 1.5, PAL.wood2);
    g.fillStyle = PAL.stone2; for (const x of [w / 2 - 2.2, w / 2 - 2.0]) { g.beginPath(); g.moveTo(x - 0.07, -1.38); g.lineTo(x + 0.01, -1.62); g.lineTo(x + 0.08, -1.38); g.fill(); }
    const crate = rect(-w / 2 + 2.2, -0.42, 0.5, 0.42, 71); inked(g, crate, PAL.wood, lw);
    const sack = wellipse(-w / 2 + 2.85, -0.22, 0.24, 0.22, 72, 0.06, 10); inked(g, sack, PAL.plaster2, lw);
    return {
      coreY: -keepH - 1.4,
      extraLights,
      flagTops,
      battlement: [-w / 2 + 0.9, w / 2 - 0.9, -wallH - 0.36],
      lights: [[-0.8, -keepH * 0.72 - 0.31], [0.8, -keepH * 0.72 - 0.31], [0, -keepH * 0.5 - 0.33], [-(w / 2 - 0.85), -th * 0.6 - 0.25], [w / 2 - 0.85, -th * 0.6 - 0.25]],
    };
  });
}

// ------------------------------------------------------------------ lane towers
export function iwTower(type, lvl) {
  const top = cam.view === 'top';
  const f = top ? 0.62 : 1;
  if (type === 'archer') {
    const h = (3.0 + Math.min(lvl, 5) * 0.75) * f, w = 1.7 + Math.min(lvl, 5) * 0.12;
    const stoneBase = lvl >= 2, roofCol = lvl >= 4 ? PAL.teal : lvl >= 3 ? PAL.roofBlue : PAL.roofRed;
    return sprite(`iwarcher:${lvl}`, w + 1.6, h + 3.2, (g, view, px) => {
      const lw = LW(px);
      contact(g, w * 1.1);
      if (stoneBase) {
        shaft(g, -w / 2 - 0.1, w / 2 + 0.1, -w / 2 + 0.18, w / 2 - 0.18, 0, -h, PAL.stone, 100 + lvl, px);
        iwWindow(g, 0, -h * 0.42, 0.22, 0.48, null, 101, px, { arch: true });
        // a painted target shield hung on the shaft: this is the archers' tower
        const t1 = wellipse(-w * 0.18, -h * 0.72, 0.28, 0.28, 102, 0.02, 14); inked(g, t1, PAL.cream, lw);
        const t2 = wellipse(-w * 0.18, -h * 0.72, 0.17, 0.17, 103, 0.02, 12); inked(g, t2, PAL.coral, lw * 0.7);
        g.fillStyle = PAL.cream; g.beginPath(); g.arc(-w * 0.18, -h * 0.72, 0.06, 0, TAU); g.fill();
        stroke(g, marks([[-w * 0.18 - 0.05, -h * 0.72, -w * 0.18 + 0.22, -h * 0.72 - 0.22]]), lw * 1.1, PAL.wood2);
      } else {
        // a timber watchtower: splayed legs, cross braces and a rope ladder
        stroke(g, marks([[-w / 2 + 0.1, 0, -w / 2 + 0.32, -h], [w / 2 - 0.1, 0, w / 2 - 0.32, -h]]), 0.2, PAL.wood2);
        stroke(g, marks([[-w / 2 + 0.1, 0, -w / 2 + 0.32, -h], [w / 2 - 0.1, 0, w / 2 - 0.32, -h]]), lw);
        stroke(g, marks([[-w / 2 + 0.2, -h * 0.25, w / 2 - 0.25, -h * 0.7], [w / 2 - 0.2, -h * 0.25, -w / 2 + 0.25, -h * 0.7]]), 0.11, PAL.wood);
        const lad = []; for (let i = 1; i < 7; i++) lad.push([-0.12, -h * i / 7, 0.14, -h * i / 7]);
        stroke(g, marks([[-0.12, 0, -0.12, -h], [0.14, 0, 0.14, -h]]), lw * 0.9, PAL.wheat); stroke(g, marks(lad), lw * 0.9, PAL.wheat);
      }
      // the gallery: a plank platform and a woven parapet, a quiver of arrows leaning on it
      const pl = rect(-w / 2 - 0.22, -h - 0.26, w + 0.44, 0.3, 110); inked(g, pl, PAL.wood, lw);
      stroke(g, marks([[-w / 2 - 0.1, -h - 0.04, -w / 2 - 0.02, -h + 0.18], [w / 2 + 0.1, -h - 0.04, w / 2 + 0.02, -h + 0.18], [0, -h - 0.04, 0, -h + 0.2]]), lw * 1.6, PAL.wood2);
      const par = wpoly([[-w / 2 - 0.1, -h - 0.26], [w / 2 + 0.1, -h - 0.26], [w / 2 + 0.06, -h - 0.88], [-w / 2 - 0.06, -h - 0.88]], 111);
      fill(g, par, PAL.wheat);
      g.save(); g.clip(par); const wv = new Path2D(); for (let x = -w; x < w; x += 0.2) { wv.moveTo(x, -h - 0.3); wv.lineTo(x + 0.1, -h - 0.85); } stroke(g, wv, lw * 0.8, D(PAL.wheat, 0.45), 0.8);
      g.fillStyle = alpha(theme.shadeCol, 0.3); g.fillRect(w * 0.1, -h - 0.9, w, 0.7); g.restore();
      stroke(g, par, lw * 1.1);
      const qv = rect(w / 2 - 0.15, -h - 1.2, 0.2, 0.5, 112); inked(g, qv, PAL.wood2, lw * 0.8);
      stroke(g, marks([[w / 2 - 0.1, -h - 1.2, w / 2 - 0.16, -h - 1.42], [w / 2 - 0.02, -h - 1.2, w / 2 + 0.0, -h - 1.45]]), lw, PAL.cream);
      // roof posts and a steep shingled cone
      stroke(g, marks([[-w / 2 + 0.05, -h - 0.85, -w / 2 + 0.05, -h - 1.55], [w / 2 - 0.05, -h - 0.85, w / 2 - 0.05, -h - 1.55]]), 0.09, PAL.woodDark);
      const rh = top ? 1.6 : 1.25;
      const [rx, ry] = cone(g, 0, -h - 1.55, w / 2 + 0.25, rh, roofCol, 113 + lvl, px, 0.05, 3);
      if (lvl >= 4) { const b = wellipse(rx, ry - 0.12, 0.12, 0.12, 114, 0.02, 8); inked(g, b, PAL.gold, lw); }
      return { muzzle: [0, -h - 1.1], flag: [rx, ry], lights: stoneBase ? [[0, -h * 0.42 - 0.24]] : [] };
    });
  }
  // the mage tower: a leaning, twisty spire with a star window, a telescope and a lantern
  const h = (3.6 + Math.min(lvl, 5) * 0.85) * f, w = 1.35 + Math.min(lvl, 5) * 0.1;
  return sprite(`iwmage:${lvl}`, w + 1.8, h + 3.8, (g, view, px) => {
    const lw = LW(px), sc = mixHex(PAL.stone, PAL.lavender, 0.35);
    contact(g, w * 1.15);
    const lean = 0.18 + lvl * 0.03;
    const base = rect(-w / 2 - 0.25, -0.45 * f, w + 0.5, 0.47 * f, 120); inked(g, base, D(sc, 0.12), lw);
    shaft(g, -w / 2 - 0.12, w / 2 + 0.12, -w / 2 + 0.12 + lean, w / 2 - 0.12 + lean, -0.4 * f, -h, sc, 121 + lvl, px);
    // a star-shaped window and a round one
    const sx = lean * 0.65, sy = -h * 0.66;
    const st = new Path2D(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.11 : 0.24; i ? st.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r) : st.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); } st.closePath();
    inked(g, st, mixHex(PAL.glass, PAL.lavender, 0.3), lw);
    const rw = wellipse(lean * 0.3, -h * 0.32, 0.17, 0.2, 122, 0.03, 12); inked(g, rw, mixHex(PAL.glass, PAL.sky, 0.25), lw);
    // stone balcony ring with a telescope poking out and a stack of books
    const ring = wellipse(lean, -h - 0.02, w / 2 + 0.36, 0.17, 123, 0.02, 16); inked(g, ring, PAL.stone2, lw);
    const tel = wpoly([[lean + w / 2 - 0.1, -h - 0.25], [lean + w / 2 + 0.75, -h - 0.62], [lean + w / 2 + 0.8, -h - 0.5], [lean + w / 2 - 0.05, -h - 0.12]], 124, 0.005);
    inked(g, tel, PAL.goldDark, lw * 0.9);
    for (let i = 0; i < 3; i++) { const bk = rect(lean - w / 2 - 0.05 + i * 0.03, -h - 0.27 - i * 0.12, 0.42, 0.12, 125 + i); inked(g, bk, [PAL.coral, PAL.teal, PAL.mustard][i], lw * 0.7); }
    // the witch-hat roof, bent at the tip
    const [ox, oy] = cone(g, lean, -h - 0.16, w / 2 + 0.32, top ? 2.6 : 2.5, PAL.roofPlum, 126 + lvl, px, 0.42, 5);
    // a lantern hanging from the hat's brim
    stroke(g, marks([[lean - w / 2 - 0.25, -h - 0.1, lean - w / 2 - 0.25, -h + 0.3]]), lw);
    const lan = rect(lean - w / 2 - 0.35, -h + 0.3, 0.2, 0.26, 127); inked(g, lan, PAL.emberHot, lw * 0.8);
    return { orb: [ox, oy - 0.45], lights: [[lean * 0.3, -h * 0.32], [sx, sy]] };
  });
}

// ------------------------------------------------------------------ workplaces
export function iwWindmill() {
  const top = cam.view === 'top';
  const h = top ? 3.2 : 4.6;
  return sprite('iwmill', 3.8, h + 1.8, (g, view, px) => {
    const lw = LW(px);
    contact(g, 2.2);
    stoneCourse(g, -1.4, 1.4, -0.5, 0, 77, px);
    shaft(g, -1.25, 1.25, -0.78, 0.78, -0.45, -h, PAL.plaster, 78, px, false);
    stroke(g, marks([[-1.0, -1.6, 1.0, -1.6], [-0.9, -2.8, 0.9, -2.8]]), lw * 0.8, inkCol(), 0.35);
    iwDoor(g, 0, -0.45, 0.62, 1.0, PAL.wood, 79, px);
    iwWindow(g, 0.05, -h * 0.58, 0.36, 0.48, PAL.teal, 80, px);
    // the cap: a boat-shaped wooden hood
    const cap = new Path2D(); cap.moveTo(-1.08, -h + 0.08); cap.quadraticCurveTo(-0.9, -h - 1.25, 0.1, -h - 1.35); cap.quadraticCurveTo(1.0, -h - 1.1, 1.08, -h + 0.08); cap.quadraticCurveTo(0, -h + 0.28, -1.08, -h + 0.08); cap.closePath();
    fill(g, cap, PAL.roofSand);
    g.save(); g.clip(cap); g.fillStyle = D(PAL.roofSand, 0.32); g.fillRect(0.2, -h - 2, 2, 3); stroke(g, marks([[-0.7, -h - 0.9, -0.75, -h], [-0.3, -h - 1.2, -0.3, -h], [0.15, -h - 1.3, 0.15, -h], [0.6, -h - 1.1, 0.62, -h]]), lw * 0.75, inkCol(), 0.45); g.restore();
    stroke(g, cap, lw * 1.25);
    // flour sacks and a hand cart at the door
    for (const [x, s] of [[-1.25, 0.26], [-0.95, 0.22], [-1.1, 0.2]]) { const sk = wellipse(x, -s - (x === -1.1 ? 0.36 : 0), s * 0.9, s, (x * 77) | 0, 0.08, 10); inked(g, sk, PAL.cream, lw * 0.85); }
    const cart = rect(0.9, -0.55, 0.7, 0.3, 81); inked(g, cart, PAL.wood, lw);
    const wh = wellipse(1.25, -0.2, 0.2, 0.2, 82, 0.02, 12); stroke(g, wh, lw * 2.4, PAL.wood2); stroke(g, wh, lw);
    stroke(g, marks([[0.9, -0.5, 0.55, -0.8]]), lw * 1.4, PAL.wood2);
    return { hub: [0, -h - 0.35], lights: [[0.05, -h * 0.58 - 0.24]] };
  });
}
export function iwGranary() {
  const top = cam.view === 'top';
  const wallH = top ? 1.3 : 2.2, roofH = top ? 2.2 : 1.6, w = 3.6, rd = top ? 0.55 : 0.48, ry = rd * (top ? 0.52 : 0.34);
  return sprite('iwgranary', w + rd * 2 + 1.4, wallH + roofH + 1.0, (g, view, px) => {
    const lw = LW(px), red = mixHex(PAL.roofRed, PAL.wood, 0.25);
    contact(g, w + rd);
    const side = wpoly([[w / 2, 0], [w / 2 + rd, -ry], [w / 2 + rd, -wallH - ry], [w / 2, -wallH]], 31); inked(g, side, D(red, 0.4), lw);
    // a barn front: vertical boards, a big double door with an X brace, a hayloft door above
    const fr = wpoly([[-w / 2, 0], [w / 2, 0], [w / 2, -wallH], [0, -wallH - roofH * 0.95], [-w / 2, -wallH]], 32);
    fill(g, fr, red);
    g.save(); g.clip(fr); const bd = new Path2D(); for (let x = -w / 2 + 0.3; x < w / 2; x += 0.3) { bd.moveTo(x, 0); bd.lineTo(x, -wallH - roofH); } stroke(g, bd, lw * 0.7, inkCol(), 0.4);
    g.fillStyle = alpha(theme.shadeCol, 0.25); g.fillRect(-w / 2, -wallH - 0.05, w, 0.3); g.restore();
    stroke(g, fr, lw * 1.2);
    const dr = rect(-0.9, -1.55, 1.8, 1.55, 33); inked(g, dr, PAL.cream, lw * 1.1);
    const dri = rect(-0.78, -1.43, 1.56, 1.43, 34); inked(g, dri, D(red, 0.08), lw * 0.8);
    stroke(g, marks([[-0.78, -1.43, 0, 0], [0, -1.43, -0.78, 0], [0.78, -1.43, 0, 0], [0, -1.43, 0.78, 0], [0, -1.5, 0, 0]]), lw * 1.3, PAL.cream);
    const loft = rect(-0.3, -wallH - 0.55, 0.6, 0.5, 35); inked(g, loft, D(red, 0.5), lw);
    g.fillStyle = PAL.wheat; g.beginPath(); g.moveTo(-0.25, -wallH - 0.05); g.quadraticCurveTo(0, -wallH - 0.4, 0.25, -wallH - 0.05); g.fill();
    // the roof edges: two dark slopes with a little overhang
    const rL = wline([[-w / 2 - 0.3, -wallH + 0.1], [0, -wallH - roofH * 0.95 - 0.2], [w / 2 + 0.3, -wallH + 0.1]], 36);
    stroke(g, rL, 0.3, PAL.roofBlue); stroke(g, rL, lw * 1.2);
    // hay bales and a pitchfork
    for (const [x, y] of [[-w / 2 - 0.35, -0.3], [-w / 2 + 0.1, -0.3], [-w / 2 - 0.1, -0.72]]) { const b = rect(x - 0.26, y - 0.18, 0.52, 0.42, (x * 50) | 0); inked(g, b, PAL.wheat, lw); stroke(g, marks([[x - 0.26, y, x + 0.26, y]]), lw * 0.7, inkCol(), 0.5); }
    stroke(g, marks([[w / 2 + 0.25, 0, w / 2 + 0.05, -1.3]]), lw * 1.4, PAL.wood2);
    stroke(g, marks([[w / 2 - 0.05, -1.3, w / 2 - 0.02, -1.6], [w / 2 + 0.05, -1.3, w / 2 + 0.08, -1.6], [w / 2 + 0.15, -1.3, w / 2 + 0.18, -1.58]]), lw, PAL.stoneDark);
    return {};
  });
}
export function iwForge() {
  const top = cam.view === 'top';
  const wallH = top ? 1.1 : 1.7, roofH = top ? 1.9 : 1.15, w = 3.0, rd = top ? 0.5 : 0.44, ry = rd * (top ? 0.5 : 0.34);
  return sprite(RIG ? 'lvforge' : 'iwforge', w + rd * 2 + 1.4, wallH + roofH + 1.8, (g, view, px) => {
    const lw = LW(px);
    contact(g, w + rd);
    const side = wpoly([[w / 2, 0], [w / 2 + rd, -ry], [w / 2 + rd, -wallH - ry], [w / 2, -wallH]], 55); inked(g, side, D(PAL.stone2, 0.4), lw);
    const fr = wpoly([[-w / 2, 0], [w / 2, 0], [w / 2, -wallH], [-w / 2, -wallH]], 56);
    fill(g, fr, PAL.stone2);
    g.save(); g.clip(fr); for (let r = 0; r < 4; r++) stoneCourse(g, -w / 2 - (r % 2) * 0.2, w / 2 + 0.2, -wallH + r * wallH / 4, -wallH + (r + 1) * wallH / 4, 57 + r, px, r % 2 ? PAL.stone2 : L(PAL.stone2, 0.06)); g.restore();
    stroke(g, fr, lw * 1.2);
    // the open hearth: a dark arch with a hot heart
    let hearth = null;
    if (RIG) {
      // Living Ink: a big stone-framed arch the live fire layer fills (render.js clips the flame to `hearth`)
      const cx = -0.35, top = wallH * 0.93, r = Math.min(0.88, top * 0.55), sy = -(top - r);
      const hp = new Path2D(); hp.moveTo(cx - r, 0); hp.lineTo(cx - r, sy); hp.arc(cx, sy, r, Math.PI, 0); hp.lineTo(cx + r, 0); hp.closePath();
      // soot licked up the wall above the arch
      g.save(); g.clip(fr); g.fillStyle = alpha(PAL.ink, 0.22);
      g.beginPath(); g.ellipse(cx + 0.05, sy - r * 0.9, r * 0.7, r * 0.75, 0, 0, TAU); g.fill(); g.restore();
      fill(g, hp, mixHex(PAL.ink, '#3a1c22', 0.5));
      // voussoirs: a ring of wedge stones round the arch, with a keystone
      const ring = r + 0.2;
      for (let i = 0; i <= 6; i++) {
        const a0 = Math.PI + (i / 7) * Math.PI, a1 = Math.PI + ((i + 1) / 7) * Math.PI, key = i === 3;
        const st = new Path2D(), ro = ring + (key ? 0.08 : 0);
        st.moveTo(cx + Math.cos(a0) * r, sy + Math.sin(a0) * r); st.lineTo(cx + Math.cos(a0) * ro, sy + Math.sin(a0) * ro);
        st.arc(cx, sy, ro, a0, a1); st.lineTo(cx + Math.cos(a1) * r, sy + Math.sin(a1) * r); st.arc(cx, sy, r, a1, a0, true); st.closePath();
        inked(g, st, key ? tint(PAL.stone2, 0.16) : i % 2 ? PAL.stone2 : tint(PAL.stone2, 0.08), lw * 0.9);
      }
      for (const sd of [-1, 1]) { const jamb = rect(cx + sd * r - (sd < 0 ? 0.2 : 0), sy, 0.2, -sy, 70 + sd); inked(g, jamb, PAL.stone2, lw * 0.9); }
      stroke(g, hp, lw * 1.4);
      hearth = { cx, sy, r };
    } else {
      const hp = new Path2D(); hp.moveTo(-1.05, 0); hp.lineTo(-1.05, -wallH * 0.55); hp.arc(-0.3, -wallH * 0.55, 0.75, Math.PI, 0); hp.lineTo(0.45, 0); hp.closePath();
      fill(g, hp, mixHex(PAL.ink, PAL.ember, 0.18)); stroke(g, hp, lw * 1.4);
    }
    // the lean-to roof
    const plane = [[-w / 2 - 0.35, -wallH + 0.08], [w / 2 + 0.35, -wallH + 0.08], [w / 2 - 0.1, -wallH - roofH], [-w / 2 + 0.1, -wallH - roofH]];
    shingleRoof(g, plane, PAL.roofPlum, 58, px, 3);
    // the big chimney with a soot-dark lip
    const cx = 0.87, cy = -wallH - roofH + 0.4;
    shaft(g, cx - 0.32, cx + 0.32, cx - 0.28, cx + 0.28, cy, cy - 1.5, PAL.stoneDark, 59, px);
    const lip = rect(cx - 0.4, cy - 1.62, 0.8, 0.16, 60); inked(g, lip, D(PAL.stoneDark, 0.3), lw);
    // horseshoe sign, a quench barrel and a rack of tongs
    stroke(g, marks([[-w / 2 - 0.05, -wallH + 0.2, -w / 2 - 0.55, -wallH + 0.2]]), lw * 1.4, PAL.wood2);
    const hs = new Path2D(); hs.arc(-w / 2 - 0.45, -wallH + 0.55, 0.18, 0.3, Math.PI - 0.3, true); stroke(g, hs, lw * 2.6, PAL.stoneDark);
    const bar = wpoly([[w / 2 + 0.05, 0], [w / 2 + 0.02, -0.5], [w / 2 + 0.52, -0.5], [w / 2 + 0.5, 0]], 61); inked(g, bar, PAL.wood, lw);
    g.fillStyle = PAL.water; g.fillRect(w / 2 + 0.06, -0.48, 0.42, 0.07);
    stroke(g, marks([[w / 2 + 0.05, -0.32, w / 2 + 0.51, -0.32]]), lw, PAL.stoneDark);
    return { fire: [-0.3, -0.35], chimney: [cx, cy - 1.6], anvil: [1.05, -0.6], hearth };
  });
}
export function iwMine() {
  const top = cam.view === 'top';
  const h = top ? 2.4 : 3.0, w = 6.2;
  return sprite('iwmine', w + 1.2, h + 1.0, (g, view, px) => {
    const lw = LW(px);
    contact(g, w * 0.95, 0.35);
    // a rocky hill with grass on its shoulders
    const hill = new Path2D(); hill.moveTo(-w / 2, 0); hill.bezierCurveTo(-w / 2 + 0.5, -h * 0.9, -0.8, -h * 1.15, 0.4, -h); hill.bezierCurveTo(1.6, -h * 0.9, w / 2 - 0.3, -h * 0.55, w / 2, 0); hill.closePath();
    fill(g, hill, PAL.stone2);
    g.save(); g.clip(hill);
    g.fillStyle = D(PAL.stone2, 0.3); g.beginPath(); g.ellipse(w * 0.32, -h * 0.2, w * 0.4, h * 0.9, 0.3, 0, TAU); g.fill();
    fill(g, scallop(-0.4, -h * 1.0, 2.6, 0.6, 9, 0.3, 901), PAL.moss);
    const cr = new Path2D(); const r = mulberry(902); for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * w * 0.8, y = -r() * h * 0.7; cr.moveTo(x, y); cr.lineTo(x + 0.3, y - 0.12); cr.lineTo(x + 0.45, y + 0.05); }
    stroke(g, cr, lw * 0.8, inkCol(), 0.45);
    g.restore();
    stroke(g, hill, lw * 1.25);
    // the timbered adit
    const mouth = new Path2D(); mouth.moveTo(-0.75, 0); mouth.lineTo(-0.72, -1.25); mouth.quadraticCurveTo(0, -1.5, 0.72, -1.25); mouth.lineTo(0.75, 0); mouth.closePath();
    fill(g, mouth, mixHex(PAL.ink, PAL.stoneDark, 0.3));
    stroke(g, marks([[-0.85, 0, -0.8, -1.45], [0.85, 0, 0.8, -1.45], [-1.0, -1.45, 1.0, -1.45]]), 0.18, PAL.wood);
    stroke(g, marks([[-0.85, 0, -0.8, -1.45], [0.85, 0, 0.8, -1.45], [-1.0, -1.45, 1.0, -1.45]]), lw);
    // a lantern on a hook, a pick leaning by the entrance, a heap of ore
    stroke(g, marks([[0.95, -1.4, 0.95, -1.25]]), lw);
    const ln = rect(0.86, -1.25, 0.18, 0.24, 903); inked(g, ln, PAL.emberHot, lw * 0.8);
    stroke(g, marks([[-1.25, 0, -0.95, -1.0]]), lw * 1.5, PAL.wood2);
    const pk = new Path2D(); pk.moveTo(-1.25, -0.88); pk.quadraticCurveTo(-0.95, -1.1, -0.66, -0.98); stroke(g, pk, lw * 2, PAL.stoneDark);
    for (let i = 0; i < 6; i++) { const o = wellipse(1.3 + (i % 3) * 0.22, -0.12 - Math.floor(i / 3) * 0.18, 0.13, 0.11, 904 + i, 0.1, 8); inked(g, o, i === 4 ? PAL.gold : PAL.stone, lw * 0.8); }
    return { lantern: [0.95, -1.13], door: [0, -0.1] };
  });
}
export function iwGate(lvl) {
  const stone = lvl >= 2, col = stone ? PAL.stone : PAL.wood;
  const w = 3.2, th = 3.4 + lvl * 0.3;
  return sprite(`iwgate:${lvl}`, w + 2.2, th + 1.8, (g, view, px) => {
    const lw = LW(px);
    contact(g, w + 0.6);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.5);
      shaft(g, x - 0.6, x + 0.6, x - 0.52, x + 0.52, 0, -th, col, 130 + s + lvl, px, stone);
      if (!stone) { const m = []; for (let i = -0.36; i < 0.5; i += 0.24) m.push([x + i, -th, x + i, 0]); stroke(g, marks(m), lw * 0.7, inkCol(), 0.45); }
      if (stone) crenels(g, x - 0.56, x + 0.56, -th, col, 140 + s, px, 2);
      else { const pt = []; for (let i = -0.4; i < 0.5; i += 0.27) { const p = wpoly([[x + i - 0.12, -th], [x + i, -th - 0.38], [x + i + 0.12, -th]], (i * 99) | 0, 0.004); inked(g, p, PAL.wood, lw * 0.8); void pt; } }
      // a warden's notice pinned to the pier
      if (s < 0) { const n = rect(x - 0.22, -th * 0.42, 0.44, 0.34, 150); inked(g, n, PAL.cream, lw * 0.8); stroke(g, marks([[x - 0.14, -th * 0.42 + 0.1, x + 0.14, -th * 0.42 + 0.1], [x - 0.14, -th * 0.42 + 0.2, x + 0.1, -th * 0.42 + 0.2]]), lw * 0.6, inkCol(), 0.5); }
    }
    // the lintel with a carved crest
    const lt = rect(-w / 2 + 0.4, -th * 0.78, w - 0.8, 0.5, 151); inked(g, lt, stone ? PAL.stone2 : PAL.wood2, lw * 1.2);
    const cr = wpoly([[0, -th * 0.78 - 0.45], [0.3, -th * 0.78 - 0.2], [0.22, -th * 0.78 + 0.25], [-0.22, -th * 0.78 + 0.25], [-0.3, -th * 0.78 - 0.2]], 152);
    inked(g, cr, lvl >= 3 ? PAL.gold : PAL.sky, lw);
    if (lvl >= 3) { const b = wpoly([[-0.3, -th * 0.78 + 0.48], [0.3, -th * 0.78 + 0.48], [0.3, -th * 0.78 + 1.2], [0, -th * 0.78 + 1.0], [-0.3, -th * 0.78 + 1.2]], 153); inked(g, b, PAL.sky, lw); }
    return { doorTop: -th * 0.78 + 0.48, doorW: w - 2.1, torches: [[-(w / 2 - 0.5), -th * 0.62], [w / 2 - 0.5, -th * 0.62]] };
  });
}
void hatch; void thatchRoof; void iwChimney;
