// Lantern Ink landmarks: the mine and the two lane towers drawn as single volumes in the town's three-quarter projection.
// Each returns the same meta anchors the renderer already uses (lights, flag, muzzle, orb, lantern), in the sprite's own
// projected units, so smoke, banners, archers and the mage's orb land where they always did.
import { PAL, alpha, mixHex, shade, tint, mulberry, TAU, theme } from './util.js';
import { kit, pt, SCREEN_Y } from './perspective-kit.js';
import { GROUND_RIGHT } from './perspective.js';

const S = SCREEN_Y;
// ground direction that is pure screen-right (a leaning spire sways sideways, not into the screen)
const RIGHT = GROUND_RIGHT;

function glassFill(g, col) { return mixHex(PAL.glass || PAL.teal, PAL.ink, col); }

// a small arched window on a front (x-facing) wall at z, centre cx, bottom y
function archWindow(k, g, cx, z, y, w, h, frame) {
  const r = w / 2, pts = [[cx - r, y], [cx + r, y], [cx + r, y + h - r]];
  for (let i = 1; i < 8; i++) { const a = (i / 8) * Math.PI; pts.push([cx + Math.cos(a) * r, y + h - r + Math.sin(a) * r]); }
  pts.push([cx - r, y + h - r]);
  const q = pts.map(([x, yy]) => pt(x, z, yy));
  const pad = 0.07;
  const out = [[cx - r - pad, y - pad * 0.5], [cx + r + pad, y - pad * 0.5], [cx + r + pad, y + h - r], ...Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [cx + Math.cos(a) * (r + pad), y + h - r + Math.sin(a) * (r + pad)]; }), [cx - r - pad, y + h - r]].map(([x, yy]) => pt(x, z - 0.012, yy));
  k.trace(out); g.closePath(); g.fillStyle = tint(frame, 0.12); g.fill(); g.strokeStyle = k.edge(frame, 0.6); g.lineWidth = k.lw(0.7); g.stroke();
  k.trace(q); g.closePath();
  const ys = q.map((p2) => p2[1]);
  const gr = g.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
  gr.addColorStop(0, mixHex(PAL.ink, PAL.glass || PAL.teal, 0.3)); gr.addColorStop(1, mixHex(PAL.ink, PAL.glass || PAL.teal, 0.08));
  g.fillStyle = gr; g.fill(); g.strokeStyle = k.edge(PAL.ink, 0.5); g.lineWidth = k.lw(0.55); g.stroke();
  return pt(cx, z, y + h * 0.5);
}

// the archers' tower. Level 1 is a timber watchtower on splayed legs; level 2 and up is stone.
export function paintPerspectiveArcher(g, px, lvl) {
  const k = kit(g, px), L = Math.min(lvl, 5);
  const stone = L >= 2, roofCol = L >= 4 ? PAL.teal : L >= 3 ? PAL.roofBlue : PAL.roofRed;
  const Hs = (3.0 + L * 0.75) * S, W = 1.28 + L * 0.09, h2 = W / 2;
  const lights = [];
  k.castFoot([[-h2 - 0.2, -h2 - 0.2], [h2 + 0.3, -h2 - 0.2], [h2 + 0.3, h2 + 0.3], [-h2 - 0.2, h2 + 0.3]], 1.6, 0.3);
  const gal = h2 + 0.3, gy = Hs, gt = Hs + 0.3;   // gallery half-width, floor, top of the floor
  if (stone) {
    const col = mixHex(PAL.stone, PAL.plaster, 0.22);
    // a battered plinth, then the shaft that narrows toward the gallery
    k.stoneBlock({ x0: -h2 - 0.2, x1: h2 + 0.2, z0: -h2 - 0.2, z1: h2 + 0.2, y0: 0, y1: 0.8, inset: 0.06, col: shade(col, 0.06), seed: 11 + L, course: 0.4 });
    k.stoneBlock({ x0: -h2, x1: h2, z0: -h2, z1: h2, y0: 0.75, y1: gy, inset: 0.12, col, seed: 21 + L, course: 0.5, top: false });
    // a carved band under the gallery and a dark shadow line the overhang throws
    const bandY = gy - 0.55;
    k.plane([[-h2 + 0.1, -h2 + 0.115, bandY], [h2 - 0.1, -h2 + 0.115, bandY], [h2 - 0.1, -h2 + 0.12, bandY + 0.26], [-h2 + 0.1, -h2 + 0.12, bandY + 0.26]], shade(col, 0.1), 0.06);
    const sh = [pt(-h2 + 0.12, -h2 + 0.12, gy - 1.0), pt(h2 - 0.12, -h2 + 0.12, gy - 1.0), pt(h2 - 0.12, -h2 + 0.12, gy), pt(-h2 + 0.12, -h2 + 0.12, gy)];
    const gr = g.createLinearGradient(0, sh[0][1], 0, sh[3][1]); gr.addColorStop(0, alpha(theme.shadeCol, 0)); gr.addColorStop(1, alpha(theme.shadeCol, 0.4));
    k.trace(sh); g.closePath(); g.fillStyle = gr; g.fill();
    // the front: an arched slit lit from within, and the painted target that says "archers"
    lights.push(archWindow(k, g, 0, -h2 + 0.1, Hs * 0.36, 0.34, 0.95, PAL.stone2));
    const tx = -h2 * 0.28, ty = Hs * 0.68, tz = -h2 + 0.12, tr = 0.34;
    for (const [r, c] of [[tr, PAL.cream], [tr * 0.68, PAL.coral], [tr * 0.36, PAL.cream]]) {
      k.trace(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU; return pt(tx + Math.cos(a) * r, tz, ty + Math.sin(a) * r * 1.05); })); g.closePath();
      g.fillStyle = c; g.fill(); g.strokeStyle = k.edge(c, 0.45); g.lineWidth = k.lw(0.6); g.stroke();
    }
    // an arrow slit on the shaded side
    const sx = h2 - 0.1, sz = 0;
    k.trace([pt(sx + 0.01, sz - 0.07, Hs * 0.55), pt(sx + 0.01, sz + 0.07, Hs * 0.55), pt(sx + 0.01, sz + 0.07, Hs * 0.55 + 0.9), pt(sx + 0.01, sz - 0.07, Hs * 0.55 + 0.9)]); g.closePath(); g.fillStyle = PAL.ink; g.fill();
  } else {
    // timber watchtower: four splayed legs, cross braces and a rope ladder on the front
    const spread = 0.42, wood = PAL.wood2, dark = PAL.woodDark;
    const leg = (ox, oz, tx0, tz0) => {
      for (const [col, wgt] of [[k.edge(dark, 0.7), 0.27], [wood, 0.19]]) { g.beginPath(); g.moveTo(...pt(ox, oz, 0)); g.lineTo(...pt(tx0, tz0, gy)); g.strokeStyle = col; g.lineWidth = wgt; g.lineCap = 'round'; g.stroke(); }
    };
    leg(h2 + spread, h2 + spread, h2 - 0.1, h2 - 0.1);
    leg(-h2 - spread, h2 + spread, -h2 + 0.1, h2 - 0.1);
    leg(h2 + spread, -h2 - spread, h2 - 0.1, -h2 + 0.1);
    leg(-h2 - spread, -h2 - spread, -h2 + 0.1, -h2 + 0.1);
    for (const [a, c] of [[[-h2 - spread * 0.7, -h2 - spread * 0.7, gy * 0.22], [h2 + spread * 0.1, -h2 - spread * 0.1, gy * 0.78]], [[h2 + spread * 0.7, -h2 - spread * 0.7, gy * 0.22], [-h2 - spread * 0.1, -h2 - spread * 0.1, gy * 0.78]]]) {
      for (const [col, wgt] of [[k.edge(dark, 0.6), 0.16], [PAL.wood, 0.1]]) { g.beginPath(); g.moveTo(...pt(...a)); g.lineTo(...pt(...c)); g.strokeStyle = col; g.lineWidth = wgt; g.stroke(); }
    }
    for (const [a, c] of [[[h2 + spread * 0.7, -h2 - spread * 0.7, gy * 0.22], [h2 + spread * 0.7, h2 + spread * 0.1, gy * 0.78]], [[h2 + spread * 0.7, h2 + spread * 0.7, gy * 0.22], [h2 + spread * 0.7, -h2 - spread * 0.1, gy * 0.78]]]) {
      for (const [col, wgt] of [[k.edge(dark, 0.5), 0.14], [shade(PAL.wood, 0.2), 0.09]]) { g.beginPath(); g.moveTo(...pt(...a)); g.lineTo(...pt(...c)); g.strokeStyle = col; g.lineWidth = wgt; g.stroke(); }
    }
    g.beginPath();   // rope ladder
    for (const x of [-0.18, 0.18]) { g.moveTo(...pt(x, -h2 - spread * 0.55, 0)); g.lineTo(...pt(x, -h2 - 0.05, gy)); }
    for (let i = 1; i < 9; i++) { const f = i / 9, zz = -h2 - spread * 0.55 * (1 - f) - 0.05 * f; g.moveTo(...pt(-0.18, zz, gy * f)); g.lineTo(...pt(0.18, zz, gy * f)); }
    g.strokeStyle = PAL.wheat; g.lineWidth = k.lw(1.3); g.stroke();
  }
  // gallery floor with timber corbels, then a woven parapet low enough for the archer to show above it
  for (const cx of [-gal + 0.18, 0, gal - 0.18]) k.box(cx - 0.1, -gal - 0.0, gy - 0.34, 0.2, 0.16, 0.34, PAL.woodDark);
  k.box(-gal, -gal, gy, gal * 2, gal * 2, 0.3, PAL.wood, tint(PAL.wood, 0.22));
  const postH = 2.35, topY = gt + postH;
  // the lookout's back wall: dark planking behind the archer. Without it the open gallery shows whatever lies behind the tower,
  // so the tower's top reads like the lawn around it; with it the archer and the lit parapet stand against one solid dark mass.
  const backCol = mixHex(PAL.woodDark, PAL.ink, 0.28);
  k.plane([[-gal + 0.05, gal - 0.05, gt], [gal - 0.05, gal - 0.05, gt], [gal - 0.05, gal - 0.05, topY], [-gal + 0.05, gal - 0.05, topY]], backCol, 0.1);
  g.beginPath();
  for (let x = -gal + 0.3; x < gal - 0.1; x += 0.3) { g.moveTo(...pt(x, gal - 0.06, gt + 0.04)); g.lineTo(...pt(x, gal - 0.06, topY - 0.04)); }
  g.strokeStyle = alpha(shade(backCol, 0.4), 0.55); g.lineWidth = k.lw(0.5); g.stroke();
  const ph = 0.8, pwall = (x0, z0, x1, z1, col) => k.plane([[x0, z0, gt], [x1, z1, gt], [x1, z1, gt + ph], [x0, z0, gt + ph]], col, 0.1);
  pwall(gal, gal - 0.06, gal, -gal + 0.06, shade(PAL.wheat, 0.28));
  pwall(-gal + 0.06, -gal, gal - 0.06, -gal, PAL.wheat);
  g.beginPath();
  for (let x = -gal + 0.2; x < gal - 0.1; x += 0.22) { g.moveTo(...pt(x, -gal - 0.004, gt + 0.05)); g.lineTo(...pt(x + 0.1, -gal - 0.004, gt + ph - 0.05)); }
  g.strokeStyle = alpha(shade(PAL.wheat, 0.45), 0.5); g.lineWidth = k.lw(0.5); g.stroke();
  // roof posts at the four corners, then a hipped roof
  const posts = [[-gal + 0.05, -gal + 0.05], [gal - 0.05, -gal + 0.05], [gal - 0.05, gal - 0.05], [-gal + 0.05, gal - 0.05]];
  for (const [x, z] of posts) k.box(x - 0.055, z - 0.055, gt, 0.11, 0.11, postH, PAL.woodDark);
  const roof = k.hipRoof({ x0: -gal, x1: gal, z0: -gal, z1: gal, y: topY, h: 2.1, ov: 0.3, col: roofCol, rows: 4, seed: 31 + L });
  const apex = roof.apex;
  if (L >= 4) { g.beginPath(); g.arc(apex[0], apex[1] - 0.14, 0.11, 0, TAU); g.fillStyle = PAL.gold; g.fill(); g.strokeStyle = k.edge(PAL.gold); g.lineWidth = k.lw(0.7); g.stroke(); }
  const floor = pt(0, -gal * 0.2, gt);
  return { muzzle: [floor[0], floor[1] - 0.82], flag: [apex[0], apex[1] - 0.2], lights };
}

// the mage's tower: a round, leaning spire with curved courses, a star window, a telescope and a witch-hat roof
export function paintPerspectiveMage(g, px, lvl) {
  const k = kit(g, px), L = Math.min(lvl, 5);
  const stone = mixHex(PAL.stone, PAL.lavender, 0.38);
  const w = 1.35 + L * 0.1, Hs = (3.6 + L * 0.85) * S * 0.98, lean = 0.34 + L * 0.06;
  const bend = (t) => { const s = lean * Math.pow(t, 1.35) + Math.sin(t * 5.2) * 0.07 * t; return [RIGHT[0] * s, RIGHT[1] * s]; };
  const baseR = w / 2 + 0.16;
  k.castFoot(Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * TAU; return [Math.cos(a) * (baseR + 0.28), Math.sin(a) * (baseR + 0.28)]; }), 1.7, 0.3);
  // a wider drum at the foot, then the shaft
  k.roundShaft({ r0: baseR + 0.26, r1: baseR + 0.2, y0: 0, y1: 0.95, col: shade(stone, 0.05), seed: 51, courses: 0.4 });
  k.disc(0, 0, baseR + 0.2, 0.95, stone, { soft: true });
  const shaft = k.roundShaft({ r0: baseR, r1: w / 2 - 0.06, y0: 0.9, y1: Hs, col: stone, seed: 61 + L, courses: 0.5, bend, steps: 9 });
  void shaft;
  const [tcx, tcz] = bend(1), tr = w / 2 - 0.06;
  // windows sit on the visible middle of the curve
  const win = (t, r, star) => {
    const [cx, cz] = bend(t), R = baseR + (w / 2 - 0.06 - baseR) * t, a = -Math.PI / 3;
    const c = pt(cx + Math.cos(a) * (R + 0.01), cz + Math.sin(a) * (R + 0.01), 0.9 + (Hs - 0.9) * t);
    k.trace(Array.from({ length: star ? 10 : 14 }, (_, i) => {
      if (star) { const aa = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.46 : r; return [c[0] + Math.cos(aa) * rr, c[1] + Math.sin(aa) * rr]; }
      const aa = (i / 14) * TAU; return [c[0] + Math.cos(aa) * r * 0.82, c[1] + Math.sin(aa) * r]; }));
    g.closePath(); g.fillStyle = mixHex(PAL.glass || PAL.teal, PAL.lavender, 0.3); g.fill(); g.strokeStyle = k.edge(stone, 0.7); g.lineWidth = k.lw(0.8); g.stroke();
    return c;
  };
  const lowWin = win(0.3, 0.19, false), starWin = win(0.64, 0.25, true);
  // the balcony: a stone ring with a little parapet, a telescope and a stack of books
  const ty = Hs;
  k.roundShaft({ x: tcx, z: tcz, r0: tr + 0.42, r1: tr + 0.42, y0: ty - 0.22, y1: ty + 0.02, col: PAL.stone2, courses: 0, seed: 71 });
  k.disc(tcx, tcz, tr + 0.42, ty + 0.02, PAL.stone2);
  g.beginPath(); g.moveTo(...pt(tcx + 0.4, tcz - 0.2, ty + 0.4)); g.lineTo(...pt(tcx + 1.45, tcz + 0.35, ty + 1.1));
  for (const [col, wgt] of [[k.edge(PAL.goldDark, 0.8), 0.27], [PAL.goldDark, 0.18]]) { g.beginPath(); g.moveTo(...pt(tcx + 0.4, tcz - 0.2, ty + 0.4)); g.lineTo(...pt(tcx + 1.45, tcz + 0.35, ty + 1.1)); g.strokeStyle = col; g.lineWidth = wgt; g.lineCap = 'round'; g.stroke(); }
  for (let i = 0; i < 3; i++) k.box(tcx - tr - 0.2 + i * 0.03, tcz - 0.5, ty + 0.02 + i * 0.13, 0.5, 0.36, 0.12, [PAL.coral, PAL.teal, PAL.mustard][i]);
  // the witch hat bends at the tip
  const hatH = 2.5 * S * 0.95, bx = RIGHT[0] * 0.5, bz = RIGHT[1] * 0.5;
  const hat = k.coneRoof({ x: tcx, z: tcz, r: tr + 0.3, y: ty + 0.04, h: hatH, col: PAL.roofPlum, tx: bx, tz: bz, rows: 6, seed: 81 + L, brim: 0.14 });
  // the lantern hangs from the brim
  const lp = pt(tcx - tr - 0.3, tcz - 0.45, ty - 0.1);
  g.beginPath(); g.moveTo(lp[0], lp[1] - 0.18); g.lineTo(lp[0], lp[1]); g.strokeStyle = k.edge(PAL.woodDark, 0.8); g.lineWidth = k.lw(0.7); g.stroke();
  k.trace([[lp[0] - 0.09, lp[1]], [lp[0] + 0.09, lp[1]], [lp[0] + 0.07, lp[1] + 0.24], [lp[0] - 0.07, lp[1] + 0.24]]); g.closePath(); g.fillStyle = PAL.emberHot; g.fill(); g.strokeStyle = k.edge(PAL.emberHot); g.lineWidth = k.lw(0.7); g.stroke();
  return { orb: [hat.tip[0], hat.tip[1] - 0.5], lights: [lowWin, starWin] };
}

export { paintPerspectiveMine } from './perspective-mine.js';
