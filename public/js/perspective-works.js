// Lantern Ink works: the windmill and the clock tower, rebuilt as volumes in the town's three-quarter projection (the same
// kit the towers and the mine use). Both return the meta anchors the renderer already reads (the mill's hub and window
// light, the bell tower's bell and clock), in the sprite's own projected units.
import { PAL, alpha, mixHex, shade, tint, TAU } from './util.js';
import { kit, pt, SCREEN_Y, TOWARD } from './perspective-kit.js';
import { AX, BX, LIFT } from './perspective.js';
import { HEARTH } from './artdir.js';
import { contourWidth } from './contours.js';

const S = SCREEN_Y;
const circle = (cx, cz, r, n = 12) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * TAU) * r, cz + Math.sin((i / n) * TAU) * r]);

function timberDoor(g, k, position) {
  const shape = (r, floor, shoulder) => {
    k.trace([position(-r, floor), ...Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI + i / 12 * Math.PI;
      return position(Math.cos(a) * r, shoulder + Math.sin(a) * r);
    }), position(r, floor)]);
    g.closePath();
  };
  shape(0.56, 0.02, -1.22);
  g.fillStyle = tint(PAL.stone2, 0.28); g.fill();
  g.strokeStyle = k.edge(PAL.stone2, 0.72); g.lineWidth = k.lw(0.9); g.stroke();
  shape(0.44, 0, -1.16);
  g.fillStyle = k.ramp(position(-0.44, 0)[0], position(0.44, 0)[0], PAL.wood, 0.1, 0.37); g.fill();
  g.strokeStyle = k.edge(PAL.woodDark, 0.82); g.lineWidth = k.lw(0.92); g.stroke();
  g.save(); g.clip();
  g.beginPath();
  for (const x of [-0.26, -0.04, 0.19]) { g.moveTo(...position(x, 0)); g.lineTo(...position(x, -1.65)); }
  g.strokeStyle = k.seam(PAL.wood, 0.75); g.lineWidth = k.lw(0.55); g.stroke();
  for (const y of [-0.32, -1.03]) {
    g.beginPath(); g.moveTo(...position(-0.44, y)); g.lineTo(...position(-0.18, y));
    g.strokeStyle = shade(PAL.woodDark, 0.1); g.lineWidth = k.lw(1.6); g.stroke();
  }
  g.restore();
  g.beginPath(); g.arc(...position(0.24, -0.72), 0.056, 0, TAU); g.fillStyle = PAL.goldDark; g.fill();
  g.beginPath(); g.arc(...position(0.228, -0.735), 0.023, 0, TAU); g.fillStyle = PAL.wheat; g.fill();
}

// ---------------------------------------------------------------- the windmill
export function paintPerspectiveMill(g, px) {
  const k = kit(g, px), cz = 0.45, H = 7.6;
  const base = HEARTH ? 0.67 : 0.9;
  k.castFoot(circle(0, cz, 1.55), 2.4, 0.3);
  // a stone footing, then the plaster tower, tapering, with a painted band and a conical cap
  k.roundShaft({ x: 0, z: cz, r0: 1.52, r1: 1.44, y0: 0, y1: base + 0.05, col: PAL.stone2, courses: 0.28, seed: 3 });
  k.roundShaft({ x: 0, z: cz, r0: 1.34, r1: 0.9, y0: base, y1: H, col: PAL.plaster, courses: 0,
    band: HEARTH ? [0.51, 0.56, mixHex(PAL.roofMoss, PAL.plaster, 0.55)] : [0.57, 0.63, mixHex(PAL.roofSand, PAL.plaster, 0.35)] });
  // the door and a round window face the viewer: flat panels set against the curved wall, drawn on a screen-aligned plane
  const faceAt = (y, r) => { const q = pt(TOWARD[0] * r, cz + TOWARD[1] * r, y); return (lx, ly) => [q[0] + lx, q[1] + ly * LIFT]; };
  const rAt = y => 1.34 + (0.9 - 1.34) * ((y - base) / (H - base));
  if (HEARTH) {
    // Align the threshold with the actual front face and the lane below it.
    k.stairs(-0.69, -0.83, 1.38, 3, base + 0.01, 0.23);
    timberDoor(g, k, faceAt(base, rAt(base) + 0.032));
    for (const [y, a, n] of [[1.28, -0.82, 2], [1.42, -0.8, 1], [2.02, 0.61, 2], [3.45, -0.88, 1]]) {
      const f = faceAt(y, rAt(y) - 0.11);
      for (let i = 0; i < n; i++) {
        const x = a + i * (a < 0 ? 0.26 : 0.21);
        k.trace([f(x, 0), f(x + 0.18, -0.025), f(x + 0.18, -0.095), f(x + 0.04, -0.11), f(x, -0.068)]);
        g.closePath(); g.fillStyle = alpha(PAL.stoneDark, 0.27); g.fill();
      }
    }
  } else {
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
  const winY = HEARTH ? 3.8 : 4.1, Fw = faceAt(winY, rAt(winY) + 0.018);
  const porthole = (r, col) => {
    const win = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * TAU; return Fw(Math.cos(a) * r, Math.sin(a) * r); });
    k.trace(win); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = k.edge(PAL.woodDark, 0.72); g.lineWidth = k.lw(0.86); g.stroke();
  };
  if (HEARTH) porthole(0.42, tint(PAL.wood, 0.24));
  porthole(0.3, mixHex(PAL.glass, PAL.ink, HEARTH ? 0.17 : 0.55));
  g.beginPath(); g.moveTo(...Fw(-0.3, 0)); g.lineTo(...Fw(0.3, 0)); g.moveTo(...Fw(0, -0.3)); g.lineTo(...Fw(0, 0.3)); g.strokeStyle = k.edge(PAL.wood2, 0.72); g.lineWidth = k.lw(HEARTH ? 0.86 : 0.6); g.stroke();
  if (HEARTH) {
    k.trace([Fw(-0.49, 0.37), Fw(0.49, 0.37), Fw(0.43, 0.26), Fw(-0.45, 0.26)]); g.closePath();
    g.fillStyle = tint(PAL.stone2, 0.16); g.fill(); g.strokeStyle = k.edge(PAL.stone2, 0.68); g.lineWidth = k.lw(0.72); g.stroke();
  }
  k.coneRoof({ x: 0, z: cz, r: 0.98, y: H, h: 2.6, col: HEARTH ? mixHex(PAL.roofSand, PAL.wood, 0.25) : PAL.roofSand, rows: 5, brim: HEARTH ? 0.22 : 0.14 });
  // the shaft the sails turn on: a stub out of the cap toward the viewer, ending in the hub (the renderer turns the sails)
  const hub = pt(TOWARD[0] * 0.92, cz + TOWARD[1] * 0.92, H + 1.05);
  const root = pt(TOWARD[0] * 0.3, cz + TOWARD[1] * 0.3, H + 1.0);
  g.beginPath(); g.moveTo(...root); g.lineTo(...hub); g.strokeStyle = k.edge(PAL.woodDark, 0.9); g.lineWidth = k.lw(3.2); g.stroke();
  g.beginPath(); g.moveTo(...root); g.lineTo(...hub); g.strokeStyle = PAL.wood2; g.lineWidth = k.lw(1.7); g.stroke();
  return { projected: true, hearthRotor: HEARTH, hub, lights: [Fw(0, 0)] };
}

// ---------------------------------------------------------------- the clock tower
export function paintPerspectiveBell(g, px, lvl = 1) {
  const k = kit(g, px), t2 = lvl >= 2, t3 = lvl >= 3;
  const hw = HEARTH ? 1.04 : 0.95, D = hw * 2, Bh = 2.4;
  const H = (t3 ? 8.2 : t2 ? 7.6 : 6.4) * S - (HEARTH ? 0.5 : 0);
  const roofCol = t3 ? PAL.teal : PAL.roofBlue;
  const base = HEARTH ? 0.58 : 1.15;
  const plaster = mixHex(PAL.plaster, HEARTH ? PAL.stone : PAL.cream, HEARTH ? 0.44 : 0.25);
  k.castFoot([[-hw - 0.2, -0.2], [hw + 0.2, -0.2], [hw + 0.2, D + 0.2], [-hw - 0.2, D + 0.2]], 2.4, 0.3);
  k.stoneBlock({ x0: -hw - 0.16, x1: hw + 0.16, z0: -0.16, z1: D + 0.16, y0: 0, y1: base, col: PAL.stone2, course: 0.38, seed: 5, topCol: tint(PAL.stone2, 0.12) });
  k.stoneBlock({ x0: -hw, x1: hw, z0: 0, z1: D, y0: base, y1: H, inset: 0.07, col: plaster, course: HEARTH ? 0.67 : 1.6, seed: 8, top: false });
  // a slim arrow slit low on the front face, and the clock higher up, set in a bezel
  const F = (y, lx = 0) => { const q = pt(lx, 0.02, y); return (a, b) => [q[0] + AX * a, q[1] + BX * a + b * LIFT]; };
  if (HEARTH) {
    k.stairs(-0.65, -0.13, 1.3, 3, base, 0.32);
    timberDoor(g, k, F(base));
  }
  {
    const f = F(HEARTH ? 3.1 : 2.6), slit = [f(-0.12, 0), f(0.12, 0), f(0.12, -1.0), f(0, -1.25), f(-0.12, -1.0)];
    k.trace(slit); g.closePath(); g.fillStyle = mixHex(PAL.ink, PAL.lavender, 0.12); g.fill(); g.strokeStyle = k.edge(PAL.stone2, 0.8); g.lineWidth = k.lw(0.9); g.stroke();
  }
  const cy = H * 0.64, fc = F(cy), ring = (r, n = 28) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return fc(Math.cos(a) * r, Math.sin(a) * r); });
  if (HEARTH) {
    k.trace(ring(0.78)); g.closePath(); g.fillStyle = shade(plaster, 0.28); g.fill();
  }
  k.trace(ring(0.7)); g.closePath(); g.fillStyle = k.ramp(fc(-0.7, 0)[0], fc(0.7, 0)[0], PAL.goldDark, 0.25, 0.3); g.fill(); g.strokeStyle = k.edge(PAL.goldDark, 0.8); g.lineWidth = k.lw(1); g.stroke();
  k.trace(ring(0.54)); g.closePath(); g.fillStyle = PAL.cream; g.fill(); g.strokeStyle = k.edge(PAL.stone2, 0.5); g.lineWidth = k.lw(0.6); g.stroke();
  g.beginPath();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r0 = i % 3 ? 0.44 : 0.38; g.moveTo(...fc(Math.cos(a) * r0, Math.sin(a) * r0)); g.lineTo(...fc(Math.cos(a) * 0.5, Math.sin(a) * 0.5)); }
  g.strokeStyle = k.edge(PAL.ink, 0.6); g.lineWidth = k.lw(0.55); g.stroke();
  if (!HEARTH) {
    g.beginPath(); g.moveTo(...fc(0, 0)); g.lineTo(...fc(0, -0.4)); g.moveTo(...fc(0, 0)); g.lineTo(...fc(0.26, 0.08));
    g.strokeStyle = PAL.ink; g.lineWidth = k.lw(1.2); g.stroke();
  }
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
  return { projected: true, bell: [bell[0], bell[1] + 0.25], clock: fc(0, 0), lights: [],
    bellPivot: HEARTH ? pt(0, 0.07, by0 + Bh - 0.18) : null };
}

const timberSpar = new Path2D('M-.12 0 L.12 0 L.085 2.32 L-.09 2.32 Z');
const sail = new Path2D('M.11 .52 Q.44 .47 .59 .72 L.49 2.18 Q.29 2.30 .08 2.21 Z');
const sailEdge = new Path2D('M.08 2.21 Q.29 2.30 .49 2.18 L.51 2.24 Q.31 2.37 .08 2.28 Z');
const sailSeams = new Path2D('M.13 .92 Q.36 .87 .563 .96 M.116 1.36 Q.34 1.30 .536 1.40 M.096 1.79 Q.31 1.76 .513 1.83');
const bellBody = new Path2D('M-.29 1.10 Q-.19 .91 -.20 .66 Q-.21 .45 -.11 .39 Q0 .32 .11 .39 Q.21 .45 .20 .66 Q.19 .91 .29 1.10 Q0 1.23 -.29 1.10 Z');

export function drawMillSails(ctx, x, y, k, angle, top, hearth) {
  ctx.save(); ctx.translate(x, y);
  if (top || hearth) ctx.scale(1, hearth ? LIFT : 0.75);
  ctx.scale(k, k);
  if (hearth) {
    const fabric = mixHex(PAL.cream, PAL.wheat, 0.27);
    const wash = ctx.createLinearGradient(-2, -0.8, 2, 0.8);
    wash.addColorStop(0, tint(fabric, 0.23)); wash.addColorStop(0.65, fabric); wash.addColorStop(1, shade(fabric, 0.21));
    ctx.lineJoin = 'round';
    ctx.save(); ctx.rotate(angle);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = PAL.wood2; ctx.fill(timberSpar);
      ctx.strokeStyle = alpha(PAL.woodDark, 0.78); ctx.lineWidth = contourWidth(1 / k, 0.95); ctx.stroke(timberSpar);
      ctx.fillStyle = tint(PAL.wood, 0.32); ctx.fillRect(-0.082, 0.2, 0.055, 2.07);
      ctx.fillStyle = shade(fabric, 0.23); ctx.fill(sailEdge);
      ctx.fillStyle = wash; ctx.fill(sail);
      ctx.strokeStyle = alpha(PAL.wood2, 0.76); ctx.lineWidth = contourWidth(1 / k, 0.72); ctx.stroke(sail);
      ctx.strokeStyle = alpha(PAL.wood2, 0.46); ctx.lineWidth = contourWidth(1 / k, 0.58); ctx.stroke(sailSeams);
    }
    ctx.restore();
    ctx.fillStyle = PAL.woodDark; ctx.beginPath(); ctx.arc(0, 0, 0.24, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.goldDark; ctx.beginPath(); ctx.arc(0, 0, 0.143, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.wheat; ctx.beginPath(); ctx.arc(-0.036, -0.04, 0.055, 0, TAU); ctx.fill();
  } else {
    ctx.rotate(angle);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = PAL.wood2; ctx.fillRect(-0.05, 0, 0.1, 2.3);
      ctx.fillStyle = alpha(PAL.cream, 0.92); ctx.fillRect(0.07, 0.4, 0.42, 1.8);
      ctx.strokeStyle = alpha(PAL.wood2, 0.55); ctx.lineWidth = 1 / k; ctx.strokeRect(0.07, 0.4, 0.42, 1.8);
      ctx.beginPath();
      for (let r = 1; r <= 3; r++) { const y = 0.4 + r * 0.45; ctx.moveTo(0.07, y); ctx.lineTo(0.49, y); }
      ctx.stroke();
    }
    ctx.fillStyle = PAL.woodDark; ctx.beginPath(); ctx.arc(0, 0, 0.16, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

export function drawBelfryMotion(ctx, x, y, k, meta, day, swing) {
  if (!meta.bellPivot) {
    const [bx, by] = meta.bell;
    ctx.save(); ctx.translate(x + bx * k, y + (by - 0.25) * k); ctx.scale(k, k); ctx.rotate(swing);
    ctx.fillStyle = PAL.goldDark; ctx.beginPath(); ctx.moveTo(-0.28, 0.55);
    ctx.quadraticCurveTo(-0.24, 0, 0, 0); ctx.quadraticCurveTo(0.24, 0, 0.28, 0.55);
    ctx.closePath(); ctx.fill(); ctx.restore();
    return;
  }
  ctx.save(); ctx.translate(x + meta.clock[0] * k, y + meta.clock[1] * k);
  ctx.transform(AX * k, BX * k, 0, LIFT * k, 0, 0);
  ctx.lineCap = 'round';
  ctx.strokeStyle = PAL.ink;
  for (const [fraction, len, weight] of [[day * 2, 0.29, 1.25], [day * 24, 0.43, 0.8]]) {
    const a = fraction * TAU;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * len, -Math.cos(a) * len);
    ctx.lineWidth = contourWidth(1 / k, weight); ctx.stroke();
  }
  ctx.fillStyle = PAL.goldDark; ctx.beginPath(); ctx.arc(0, 0, 0.045, 0, TAU); ctx.fill();
  ctx.restore();

  ctx.save(); ctx.translate(x + meta.bellPivot[0] * k, y + meta.bellPivot[1] * k); ctx.scale(k, k);
  ctx.rotate(swing);
  ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = contourWidth(1 / k, 1.45);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 0.48); ctx.stroke();
  const brass = ctx.createLinearGradient(-0.27, 0, 0.29, 0);
  brass.addColorStop(0, tint(PAL.gold, 0.42)); brass.addColorStop(0.45, PAL.gold); brass.addColorStop(1, shade(PAL.goldDark, 0.2));
  ctx.fillStyle = brass; ctx.fill(bellBody);
  ctx.lineWidth = contourWidth(1 / k, 0.95); ctx.stroke(bellBody);
  ctx.fillStyle = shade(PAL.goldDark, 0.45); ctx.beginPath(); ctx.ellipse(0, 1.10, 0.24, 0.065, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = tint(PAL.goldDark, 0.18); ctx.beginPath(); ctx.arc(swing * 0.16, 1.15, 0.061, 0, TAU); ctx.fill();
  ctx.restore();
}
