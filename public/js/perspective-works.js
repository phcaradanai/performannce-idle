// Lantern Ink works: the windmill and the clock tower, rebuilt as volumes in the town's three-quarter projection (the same
// kit the towers and the mine use). Both return the meta anchors the renderer already reads (the mill's hub and window
// light, the bell tower's bell and clock), in the sprite's own projected units.
import { PAL, alpha, mixHex, shade, tint, mulberry, TAU, theme } from './util.js';
import { kit, pt, SCREEN_Y, TOWARD } from './perspective-kit.js';
import { AX, BX, LIFT } from './perspective.js';

const S = SCREEN_Y;
const circle = (cx, cz, r, n = 12) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * TAU) * r, cz + Math.sin((i / n) * TAU) * r]);

// ---------------------------------------------------------------- the windmill
export function paintPerspectiveMill(g, px) {
  const k = kit(g, px), cz = 0.45, H = 7.6;
  k.castFoot(circle(0, cz, 1.55), 2.4, 0.3);
  // a stone footing, then the plaster tower, tapering, with a painted band and a conical cap
  k.roundShaft({ x: 0, z: cz, r0: 1.52, r1: 1.44, y0: 0, y1: 0.95, col: PAL.stone2, courses: 0.32, seed: 3 });
  k.roundShaft({ x: 0, z: cz, r0: 1.34, r1: 0.9, y0: 0.9, y1: H, col: PAL.plaster, courses: 0, band: [0.57, 0.63, mixHex(PAL.roofSand, PAL.plaster, 0.35)] });
  // the door and a round window face the viewer: flat panels set against the curved wall, drawn on a screen-aligned plane
  const faceAt = (y, r) => { const q = pt(TOWARD[0] * r, cz + TOWARD[1] * r, y); return (lx, ly) => [q[0] + lx, q[1] + ly * LIFT]; };
  const rAt = (y) => 1.34 + (0.9 - 1.34) * ((y - 0.9) / (H - 0.9));
  {
    const F = faceAt(0.9, rAt(0.9) + 0.015);
    const door = [F(-0.44, 0), F(-0.44, -1.25), ...Array.from({ length: 11 }, (_, i) => { const a = Math.PI + (i / 10) * Math.PI; return F(Math.cos(a) * 0.44, -1.25 + Math.sin(a) * 0.44); }), F(0.44, 0)];
    const step = [F(-0.62, 0.02), F(0.62, 0.02), F(0.62, -0.16), F(-0.62, -0.16)];
    k.trace(step); g.closePath(); g.fillStyle = tint(PAL.stone2, 0.12); g.fill(); g.strokeStyle = k.edge(PAL.stone2, 0.7); g.lineWidth = k.lw(0.8); g.stroke();
    k.trace(door); g.closePath(); g.fillStyle = k.ramp(F(-0.44, 0)[0], F(0.44, 0)[0], PAL.wood2, 0.16, 0.26); g.fill();
    g.beginPath(); for (const x of [-0.22, 0, 0.22]) { g.moveTo(...F(x, -0.08)); g.lineTo(...F(x, -1.55)); }
    g.strokeStyle = k.seam(PAL.wood2, 0.5); g.lineWidth = k.lw(0.45); g.stroke();
    g.beginPath(); g.arc(...F(0.26, -0.78), 0.035, 0, TAU); g.fillStyle = PAL.goldDark; g.fill();
    k.trace(door); g.closePath(); g.strokeStyle = k.edge(PAL.wood2, 0.85); g.lineWidth = k.lw(1); g.stroke();
  }
  const winY = 4.1, Fw = faceAt(winY, rAt(winY) + 0.015), win = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * TAU; return Fw(Math.cos(a) * 0.3, Math.sin(a) * 0.3); });
  k.trace(win); g.closePath(); g.fillStyle = mixHex(PAL.glass || PAL.teal, PAL.ink, 0.55); g.fill(); g.strokeStyle = k.edge(PAL.wood2, 0.85); g.lineWidth = k.lw(1.3); g.stroke();
  g.beginPath(); g.moveTo(...Fw(-0.3, 0)); g.lineTo(...Fw(0.3, 0)); g.moveTo(...Fw(0, -0.3)); g.lineTo(...Fw(0, 0.3)); g.strokeStyle = k.edge(PAL.wood2, 0.7); g.lineWidth = k.lw(0.6); g.stroke();
  const cap = k.coneRoof({ x: 0, z: cz, r: 0.98, y: H, h: 2.6, col: PAL.roofSand, rows: 5, brim: 0.14 });
  // the shaft the sails turn on: a stub out of the cap toward the viewer, ending in the hub (the renderer turns the sails)
  const hub = pt(TOWARD[0] * 0.92, cz + TOWARD[1] * 0.92, H + 1.05);
  const root = pt(TOWARD[0] * 0.3, cz + TOWARD[1] * 0.3, H + 1.0);
  g.beginPath(); g.moveTo(...root); g.lineTo(...hub); g.strokeStyle = k.edge(PAL.woodDark, 0.9); g.lineWidth = k.lw(3.2); g.stroke();
  g.beginPath(); g.moveTo(...root); g.lineTo(...hub); g.strokeStyle = PAL.wood2; g.lineWidth = k.lw(1.7); g.stroke();
  void cap; void alpha; void shade; void mulberry; void theme;
  return { projected: true, hub: [hub[0], hub[1]], lights: [Fw(0, 0)] };
}

// ---------------------------------------------------------------- the clock tower
export function paintPerspectiveBell(g, px, lvl = 1) {
  const k = kit(g, px), t2 = lvl >= 2, t3 = lvl >= 3;
  const hw = 0.95, D = hw * 2, H = (t3 ? 8.2 : t2 ? 7.6 : 6.4) * S, Bh = 2.4, roofCol = t3 ? PAL.teal : PAL.roofBlue;
  const plaster = mixHex(PAL.plaster, PAL.cream, 0.25);
  k.castFoot([[-hw - 0.2, -0.2], [hw + 0.2, -0.2], [hw + 0.2, D + 0.2], [-hw - 0.2, D + 0.2]], 2.4, 0.3);
  k.stoneBlock({ x0: -hw - 0.16, x1: hw + 0.16, z0: -0.16, z1: D + 0.16, y0: 0, y1: 1.15, col: PAL.stone2, course: 0.38, seed: 5, topCol: tint(PAL.stone2, 0.12) });
  k.stoneBlock({ x0: -hw, x1: hw, z0: 0, z1: D, y0: 1.15, y1: H, inset: 0.07, col: plaster, course: 1.6, seed: 8, top: false });
  // a slim arrow slit low on the front face, and the clock higher up, set in a bezel
  const F = (y, lx = 0) => { const q = pt(lx, 0.02, y); return (a, b) => [q[0] + AX * a, q[1] + BX * a + b * LIFT]; };
  {
    const f = F(2.6), slit = [f(-0.12, 0), f(0.12, 0), f(0.12, -1.0), f(0, -1.25), f(-0.12, -1.0)];
    k.trace(slit); g.closePath(); g.fillStyle = mixHex(PAL.ink, PAL.lavender, 0.12); g.fill(); g.strokeStyle = k.edge(PAL.stone2, 0.8); g.lineWidth = k.lw(0.9); g.stroke();
  }
  const cy = H * 0.64, fc = F(cy), ring = (r, n = 28) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return fc(Math.cos(a) * r, Math.sin(a) * r); });
  k.trace(ring(0.7)); g.closePath(); g.fillStyle = k.ramp(fc(-0.7, 0)[0], fc(0.7, 0)[0], PAL.goldDark, 0.25, 0.3); g.fill(); g.strokeStyle = k.edge(PAL.goldDark, 0.8); g.lineWidth = k.lw(1); g.stroke();
  k.trace(ring(0.54)); g.closePath(); g.fillStyle = PAL.cream; g.fill(); g.strokeStyle = k.edge(PAL.stone2, 0.5); g.lineWidth = k.lw(0.6); g.stroke();
  g.beginPath();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r0 = i % 3 ? 0.44 : 0.38; g.moveTo(...fc(Math.cos(a) * r0, Math.sin(a) * r0)); g.lineTo(...fc(Math.cos(a) * 0.5, Math.sin(a) * 0.5)); }
  g.strokeStyle = k.edge(PAL.ink, 0.6); g.lineWidth = k.lw(0.55); g.stroke();
  g.beginPath(); g.moveTo(...fc(0, 0)); g.lineTo(...fc(0, -0.4)); g.moveTo(...fc(0, 0)); g.lineTo(...fc(0.26, 0.08));
  g.strokeStyle = PAL.ink; g.lineWidth = k.lw(1.2); g.stroke();
  // the belfry: a cornice, four posts around a dark opening, the bell hung inside (the renderer swings it)
  k.box(-hw - 0.14, -0.14, H, D + 0.28, D + 0.28, 0.3, mixHex(plaster, PAL.stone2, 0.35), mixHex(PAL.wood2, PAL.ink, 0.35));   // the floor of the belfry is timber, dark under the roof
  const by0 = H + 0.3;
  k.plane([[-hw + 0.1, D - 0.12, by0], [hw - 0.1, D - 0.12, by0], [hw - 0.1, D - 0.12, by0 + Bh], [-hw + 0.1, D - 0.12, by0 + Bh]], mixHex(PAL.ink, PAL.lavender, 0.2), 0.04);
  k.plane([[hw - 0.12, 0.1, by0], [hw - 0.12, D - 0.1, by0], [hw - 0.12, D - 0.1, by0 + Bh], [hw - 0.12, 0.1, by0 + Bh]], mixHex(PAL.ink, PAL.lavender, 0.28), 0.04);
  const bell = pt(0, 0.05, by0 + 1.38);   // the bell hangs in the opening between the front posts, clear of the roof's eave
  k.box(hw - 0.2, D - 0.2, by0, 0.2, 0.2, Bh, shade(PAL.wood2, 0.12)); k.box(-hw, D - 0.2, by0, 0.2, 0.2, Bh, shade(PAL.wood2, 0.12));
  k.box(hw - 0.2, 0.0, by0, 0.2, 0.2, Bh, PAL.wood2); k.box(-hw, 0.0, by0, 0.2, 0.2, Bh, PAL.wood2);
  k.box(-hw - 0.06, -0.06, by0 + Bh - 0.14, D + 0.12, 0.3, 0.16, mixHex(PAL.wood2, plaster, 0.2));
  const roof = k.hipRoof({ x0: -hw, x1: hw, z0: 0, z1: D, y: by0 + Bh, h: 3.3 + (t2 ? 0.4 : 0), ov: 0.34, col: roofCol, rows: 5, seed: 11 });
  g.beginPath(); g.moveTo(...roof.apex); g.lineTo(roof.apex[0], roof.apex[1] - 0.55); g.strokeStyle = k.edge(PAL.goldDark, 0.9); g.lineWidth = k.lw(1.3); g.stroke();
  if (t2 || t3) { g.beginPath(); g.arc(roof.apex[0], roof.apex[1] - 0.62, t3 ? 0.14 : 0.1, 0, TAU); g.fillStyle = t3 ? PAL.gold : PAL.goldDark; g.fill(); g.strokeStyle = k.edge(PAL.goldDark, 0.8); g.lineWidth = k.lw(0.7); g.stroke(); }
  return { projected: true, bell: [bell[0], bell[1] + 0.25], clock: fc(0, 0), lights: [] };
}
