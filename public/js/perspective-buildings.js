import { AX, AZ, BX, BZ, LIFT } from './perspective.js';
import { PAL, alpha, mixHex, mulberry, shade, tint, TAU, theme } from './util.js';
import { TOWN, LANTERN, HEARTH } from './artdir.js';
import { contourWidth } from './contours.js';

const point = (x, z, y = 0) => [AX * x + AZ * z, BX * x + BZ * z - LIFT * y];

// A painter may ask for its own axes (`view`): an object whose side must be read, like the gate, is drawn with a wider side plane than
// the camera's own, the way an illustrator turns a door toward the viewer. Everything else uses the scene's axes.
export function brush(g, px, view = null) {
  const outline = mixHex(PAL.ink, PAL.woodDark, 0.36);
  const P = view ? (x, z, y = 0) => [view.AX * x + view.AZ * z, view.BX * x + view.BZ * z - view.LIFT * y] : point;
  const M = view ? [view.AX, view.BX, view.AZ, view.BZ] : [AX, BX, AZ, BZ];
  function stroke(points, color, weight) {
    g.beginPath();
    points.forEach(([x, y, z], i) => { const q = P(x, y, z); i ? g.lineTo(...q) : g.moveTo(...q); });
    g.strokeStyle = color; g.lineWidth = weight; g.stroke();
  }
  function plane(points, color, amount = 0.15) {
    const q = points.map(v => P(...v));
    g.beginPath();
    q.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.closePath();
    const upper = Math.min(...q.map(p => p[1])), lower = Math.max(...q.map(p => p[1]));
    const wash = g.createLinearGradient(0, upper, 0, lower);
    wash.addColorStop(0, tint(color, amount)); wash.addColorStop(1, shade(color, amount * 0.77));
    g.fillStyle = wash; g.fill();
    // Townwright Ink: the same slim contour every other model uses, tinted by the plane it edges
    if (TOWN) { g.strokeStyle = alpha(mixHex(PAL.ink, shade(color, 0.38), 0.3), 0.66); g.lineWidth = contourWidth(px, 0.95); }
    else { g.strokeStyle = alpha(outline, 0.76); g.lineWidth = Math.min(0.060, Math.max(px, 0.035)); }
    g.stroke();
  }
  const quad = (x, z, y, w, d) => [[x, z, y], [x + w, z, y], [x + w, z + d, y], [x, z + d, y]];
  function box(x, z, y, w, d, h, col, cap = tint(col, 0.18)) {
    plane([[x, z, y], [x + w, z, y], [x + w, z, y + h], [x, z, y + h]], col);
    plane([[x + w, z, y], [x + w, z + d, y], [x + w, z + d, y + h], [x + w, z, y + h]], shade(col, 0.23));
    plane(quad(x, z, y + h, w, d), cap);
  }
  function front(x, z, y, w, h, col) {
    plane([[x, z, y], [x + w, z, y], [x + w, z, y + h], [x, z, y + h]], col);
  }
  function shadow(x, z, w, d) {
    g.save(); g.transform(M[0], M[1], M[2], M[3], 0, 0);
    const shadeWash = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadeWash.addColorStop(0, alpha(PAL.ink, 0.25)); shadeWash.addColorStop(1, alpha(PAL.ink, 0));
    g.translate(x + 0.36, z - 0.38); g.scale(w, d);
    g.fillStyle = shadeWash; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
  }
  return { stroke, plane, quad, box, front, shadow, P };
}

function roofCap(p, x, z, h, radius, height, color) {
  const rim = Array.from({ length: 9 }, (_, i) => {
    const a = (i + 0.5) * TAU / 9;
    return [x + radius * Math.cos(a), z + radius * Math.sin(a), h];
  });
  const panels = rim.map((a, i) => [a, rim[(i + 1) % rim.length]]);
  panels.sort(([a, b], [c, d]) => BX * (a[0] + b[0] - c[0] - d[0]) + BZ * (a[1] + b[1] - c[1] - d[1]));
  for (const [a, b] of panels) {
    const light = (a[0] + b[0] - 2 * x) / (radius * 2);
    p.plane([a, b, [x, z, h + height]], light > 0 ? shade(color, light * 0.23) : tint(color, -light * 0.24));
  }
}

export function paintPerspectiveKeep(g, px, level) {
  const p = brush(g, px), { front, box, stroke, plane, shadow } = p;
  const stone = mixHex(PAL.stone, PAL.plaster, 0.35);
  const lights = [], flags = [];
  const block = (x, z, w, d, h) => {
    box(x - 0.12, z - 0.10, 0, w + 0.23, d + 0.2, 0.4, PAL.stone2);
    box(x, z, 0.25, w, d, h - 0.29, stone);
    for (let y = 0.52; y < h - 0.16; y += 0.36) {
      stroke([[x, z - 0.015, y], [x + w, z - 0.015, y], [x + w + 0.008, z + d, y]], alpha(PAL.stoneDark, 0.34), 0.024);
      for (let a = 0.21 + (Math.round(y * 3) % 2) * 0.26; a < w; a += 0.66) {
        stroke([[x + a, z - 0.015, y], [x + a, z - 0.015, y + 0.26]], alpha(PAL.stoneDark, 0.29), 0.023);
      }
    }
    box(x - 0.13, z - 0.13, h - 0.16, w + 0.26, d + 0.26, 0.2, PAL.stone2);
  };
  const turret = (x, z, h, w, col) => {
    block(x - w / 2, z - w * 0.44, w, w * 0.88, h);
    front(x - 0.14, z - w * 0.44 - 0.025, h * 0.67, 0.28, 0.58, PAL.stoneDark);
    lights.push(point(x, z - w * 0.44, h * 0.67 + 0.28));
    roofCap(p, x, z, h + 0.06, w * 0.77, 1.36 + w * 0.65, col);
    const top = h + 1.36 + w * 0.65;
    stroke([[x, z, top], [x, z, top + 0.65]], PAL.woodDark, 0.07);
    return point(x, z, top + 0.63);
  };
  shadow(0, 1.8, 6.2, 4.3);
  if (level >= 2) turret(-1.65, 4.25, 9.6, 1.39, PAL.roofPlum);
  if (level >= 3) turret(0.3, 5, 11.4, 1.28, PAL.roofBlue);
  if (level >= 4) turret(2.15, 4.35, 10.45, 1.37, PAL.teal);
  block(-2.26, 2.55, 4.35, 2.43, 7.22);
  for (let x = -2.2; x < 1.85; x += 0.75) box(x, 2.51, 7.24, 0.47, 0.34, 0.45, stone);
  const core = point(-0.75, 3.22, 8.71);
  box(-1.11, 2.86, 7.26, 0.8, 0.75, 0.30, PAL.stone2, PAL.gold);
  flags.push(turret(-3.46, 0.6, 5.68, 1.58, PAL.roofBlue));
  block(-3.1, 0.48, 6.15, 1.76, 3.84);
  for (let x = -2.83; x <= 2.82; x += 0.56) box(x, 0.4, 3.87, 0.3, 0.43, 0.39, stone);
  for (const x of [-1.89, 1.28]) {
    plane([[x, 0.44, 3.72], [x + 0.65, 0.44, 3.72], [x + 0.65, 0.44, 1.41],
      [x + 0.325, 0.44, 1.65], [x, 0.44, 1.41]], PAL.teal);
    const [sx, sy] = point(x + 0.32, 0.43, 2.80);
    g.fillStyle = PAL.gold; g.beginPath(); g.arc(sx, sy, 0.14, 0, TAU); g.fill();
  }
  box(-1.1, -0.6, 0, 2.2, 1.07, 0.13, PAL.stone);
  const arch = (w, height, col, z) => {
    const contour = [[-w, z, 0.12], [w, z, 0.12]];
    for (let n = 0; n <= 12; n++) {
      const a = n / 12 * Math.PI;
      contour.push([Math.cos(a) * w, z, height + Math.sin(a) * w]);
    }
    plane(contour, col);
  };
  arch(1.08, 1.86, PAL.stone2, 0.43); arch(0.87, 1.73, HEARTH ? mixHex(PAL.wood2, PAL.woodDark, 0.7) : PAL.wood2, 0.41);   // Hearth: the keep's door is the darkest note on the pale stone, as the gate's is
  for (const x of [-0.62, -0.29, 0.03, 0.35, 0.64]) stroke([[x, 0.4, 0.15], [x, 0.4, 2.27]], PAL.woodDark, 0.04);
  flags.push(turret(3.33, 0.56, 5.45, 1.62, PAL.roofRed));
  const [u0, v0] = point(-2.8, 0.37, 4.01), [u1, v1] = point(2.73, 0.37, 4.01);
  return { projected: true, lights, extraLights: [], flagTops: flags, coreX: core[0], coreY: core[1],
    battlement: [u0, u1, v0, v1] };
}

// Hearth Ink turns the gatehouse's passage toward the viewer: its Rift-facing plane (portcullis, arch) gets a wide side, so the entrance reads
const GATE_VIEW = HEARTH ? { AX, BX, LIFT, AZ: 0.5, BZ: -0.28 } : null;
export function paintPerspectiveGate(g, px, level, damaged, open) {
  const p = brush(g, px, GATE_VIEW), { box, stroke, plane, shadow, P } = p;
  const wall = level > 1 ? PAL.stone : PAL.wood2, trim = level > 1 ? PAL.stone2 : PAL.woodDark;
  const top = HEARTH ? 3.95 : 4.55, torches = [P(0.98, -1.18, 1.9), P(0.98, 1.18, 1.9)];
  shadow(0, 0, 2.1, 3.05);
  const pillar = (z) => {
    box(-0.94, z, 0, 1.75, 0.84, top, wall);
    box(-1.07, z - 0.11, top - 0.14, 2.0, 1.05, 0.24, trim);
    box(-1.03, z - 0.07, top + 0.1, 0.48, 0.42, 0.5, wall);
    box(0.47, z - 0.07, top + 0.1, 0.48, 0.42, 0.5, wall);
    for (let y = 0.5; y < top - 0.12; y += 0.43) stroke([[-0.94, z - 0.012, y], [0.84, z - 0.012, y], [0.84, z + 0.84, y]], alpha(PAL.ink, 0.29), 0.031);
  };
  pillar(1.10);
  box(-0.82, -1.1, 2.75, 1.46, 2.26, 0.91, wall);
  if (open) {
    stroke([[0.58, -0.88, 2.83], [0.59, 0.87, 2.83]], PAL.woodDark, 0.19);
  } else {
    const face = mixHex(mixHex(PAL.wood, PAL.woodDark, HEARTH ? 0.3 : 0), PAL.ink, damaged * 0.5);   // Hearth: the door is the darkest, warmest note on the gatehouse
    plane([[0.64, -1.17, 0.04], [0.64, 1.17, 0.04], [0.64, 1.17, 2.75], [0.64, -1.17, 2.75]], face);
    for (let z = -0.92; z < 1.11; z += 0.27) stroke([[0.653, z, 0.05], [0.653, z, 2.75]], PAL.woodDark, 0.037);
    for (const y of [0.58, 2.09]) stroke([[0.664, -1.15, y], [0.664, 1.15, y]], PAL.stoneDark, 0.105);
  }
  box(-0.86, -1.15, 3.51, 1.56, 2.35, 0.22, trim);
  pillar(-1.92);
  if (HEARTH) {
    // the gatehouse's front face carries a pennant and an arrow slit, so it reads as a place with people behind it, not a plain block
    const fz = -1.925, slit = [[-0.62, fz, 2.2], [-0.4, fz, 2.2], [-0.4, fz, 2.95], [-0.51, fz, 3.2], [-0.62, fz, 2.95]];
    plane(slit, mixHex(PAL.ink, PAL.lavender, 0.15), 0.04);
    plane([[0.02, fz, 3.45], [0.62, fz, 3.45], [0.62, fz, 1.75], [0.32, fz, 2.1], [0.02, fz, 1.75]], level > 1 ? PAL.teal : PAL.coral, 0.1);
    stroke([[0.0, fz - 0.01, 3.5], [0.64, fz - 0.01, 3.5]], PAL.woodDark, 0.06);
  }
  return { projected: true, torches };
}

export function paintPerspectiveHouse(g, px, o) {
  const p = brush(g, px), { stroke, plane, box, front, shadow } = p;
  const { kind, wall, roof, seed, paintDoor, paintWindow } = o;
  const windows = [];
  const facade = (x, z, y, side, paint) => {
    g.save();
    g.transform(side ? AZ : AX, side ? BZ : BX, 0, LIFT, ...point(x, z, y));
    paint();
    g.restore();
  };
  const pane = (x, z, y, side, w, h, frame) => {
    facade(x, z, y, side, () => paintWindow(w, h, frame));
    windows.push({ origin: point(x, z, y), side, w, h, frame });
  };
  if (kind === 'round') {
    const z = 0.72, r = 1.16, h = 2.8, sides = 12;
    const ring = Array.from({ length: sides }, (_, i) => {
      const a = (i + 0.5) * TAU / sides;
      return [r * Math.cos(a), z + r * Math.sin(a)];
    });
    shadow(0, z, 1.56, 1.48);
    const facing = ring.map((a, i) => [a, ring[(i + 1) % sides]])
      .filter(([a, b]) => BX * (a[0] + b[0]) + BZ * (a[1] + b[1] - z * 2) > 0);
    for (const [[ax, az], [bx, bz]] of facing) {
      const warm = (ax + bx) / (r * 2), col = warm > 0 ? shade(wall, warm * 0.19) : tint(wall, -warm * 0.22);
      plane([[ax, az, 0], [bx, bz, 0], [bx, bz, h], [ax, az, h]], col);
      for (let y = 0.42; y < h; y += 0.39) stroke([[ax, az, y], [bx, bz, y]], alpha(PAL.stoneDark, 0.31), 0.034);
    }
    box(-0.57, -0.85, 0, 1.1, 0.42, 0.13, PAL.stone2);
    facade(0, -0.46, 0.12, false, () => paintDoor(0.86, 1.88));
    pane(0, -0.46, 2.06, false, 0.45, 0.55, PAL.wood2);
    roofCap(p, 0, z, h, r * 1.2, 1.82, roof);
    const chimney = [0.38, z + 0.48, h + 1.64];
    box(chimney[0] - 0.14, chimney[1] - 0.13, h + 0.54, 0.32, 0.31, 1.10, PAL.stone2);
    return { projected: true, lights: [point(0, -0.46, 2.18)], windows, chimney: point(...chimney) };
  }
  const tall = kind === 'tall', thatch = kind === 'thatch', barn = kind === 'barn';
  const forge = kind === 'forge', granary = kind === 'granary';
  const rng = mulberry(seed + 31);
  const w = barn ? 4.04 : granary ? 3.46 : thatch ? 3.40 : forge ? 3.15 : tall ? 2.48 : 2.78;
  const d = barn ? 2.82 : granary || forge ? 2.36 : thatch ? 2.1 : 1.95;
  const h = tall ? 3.76 : barn ? 2.87 : granary ? 2.72 : 2.55;
  const peak = thatch || tall ? 1.7 : barn ? 1.8 : 1.25;
  const a = -w / 2, b = w / 2;
  const timber = PAL.wood2, timberDark = PAL.woodDark;
  const masonry = forge;
  shadow(0, d * 0.45, w * 0.87, d * 1.11);
  box(a - 0.055, -0.055, 0, w + 0.11, d + 0.055, 0.23, PAL.stone2);
  box(a, 0, 0.23, w, d, h - 0.23, wall);
  const hasTimber = !masonry && !barn && !granary;
  if (hasTimber) {
    for (const x of [a + 0.08, b - 0.11]) front(x, -0.009, 0.29, 0.10, h - 0.37, timber);
    if (tall) {
      front(a, -0.018, 2.12, w, 0.16, timberDark);
      stroke([[a + 0.16, -0.022, 2.29], [a + 0.95, -0.022, h - 0.12]], timber, 0.11);
      stroke([[b - 0.15, -0.022, 2.29], [b - 0.95, -0.022, h - 0.12]], timber, 0.11);
    }
  } else {
    const tile = masonry ? 0.62 : 0.28;
    for (let x = a + tile; x < b; x += tile) {
      if (!masonry) stroke([[x, -0.01, 0.3], [x, 0, h - 0.1]], alpha(timber, 0.45), 0.032);
      else for (let y = 0.39; y < h - 0.1; y += 0.42) {
        const start = x + (rng() - 0.5) * 0.35;
        stroke([[start, -0.007, y + 0.2], [start, -0.007, y], [Math.min(b, start + tile * 0.8), -0.007, y]], alpha(PAL.ink, 0.27), 0.023);
      }
    }
  }
  const doorway = forge ? -0.95 : tall ? -0.29 : barn || granary ? -0.68 : -0.46;
  const doorW = forge ? 1.57 : barn || granary ? 1.36 : 0.77;
  const dh = forge ? 1.72 : barn || granary ? 1.94 : 1.97;
  if (LANTERN) {
    // Lantern Ink: the door meets the street. A worn apron of road runs from the stoop toward the lane, with a few flat
    // stones set into it, so a house never floats on the grass.
    const cx = doorway + doorW / 2, rx = 0.62 + doorW * 0.42, rz = 0.5 + doorW * 0.1;
    g.save(); g.transform(AX, BX, AZ, BZ, 0, 0);
    g.beginPath(); g.ellipse(cx, -0.5 - rz * 0.78, rx, rz, 0, 0, TAU);
    g.fillStyle = alpha(PAL.road, 0.96); g.fill();
    g.strokeStyle = alpha(PAL.road2, 0.9); g.lineWidth = 0.05; g.stroke();
    for (const [sx, sz, sr] of [[-0.2, -0.82, 0.17], [0.2, -1.08, 0.19], [-0.12, -1.34, 0.15]]) {
      g.beginPath(); g.ellipse(cx + sx * (doorW > 1 ? 1.4 : 1), sz, sr, sr * 0.8, 0, 0, TAU);
      g.fillStyle = tint(PAL.road, 0.14); g.fill(); g.strokeStyle = alpha(PAL.road2, 0.85); g.lineWidth = 0.03; g.stroke();
    }
    g.restore();
  }
  box(doorway - 0.14, -0.52, 0, doorW + 0.28, 0.41, 0.12, PAL.stone);
  box(doorway - 0.08, -0.27, 0.09, doorW + 0.18, 0.23, 0.13, PAL.stone2);
  const arch = (x, y, width, height, col) => plane([[x, -0.026, y], [x + width, -0.026, y], [x + width, -0.026, y + height * 0.73],
    [x + width * 0.83, -0.026, y + height], [x + width * 0.2, -0.026, y + height], [x, -0.026, y + height * 0.74]], col);
  if (forge || barn || granary) {
    arch(doorway - 0.055, 0.23, doorW + 0.11, dh, masonry ? PAL.stoneDark : timberDark);
    arch(doorway + 0.05, 0.28, doorW - 0.1, dh - 0.16, forge ? PAL.ink : shade(PAL.coral, HEARTH && barn ? 0.6 : 0.18));   // Hearth: the barn's door is the darkest note on its coral wall (the granary, which shares this painter, keeps its door)
  } else facade(doorway + doorW / 2, -0.04, 0.24, false, () => paintDoor(doorW, dh));
  if (barn || granary) {
    stroke([[doorway + 0.07, -0.048, 0.36], [doorway + doorW - 0.07, -0.048, dh]], PAL.cream, 0.077);
    stroke([[doorway + doorW - 0.07, -0.048, 0.36], [doorway + 0.07, -0.048, dh]], PAL.cream, 0.077);
  } else if (forge) {
    box(0.91, -0.80, 0, 0.48, 0.47, 0.21, PAL.woodDark);
    box(1.02, -0.68, 0.21, 0.27, 0.26, 0.30, PAL.stoneDark);
    box(0.85, -0.73, 0.51, 0.62, 0.34, 0.13, PAL.stoneDark, PAL.stone2);
  }
  const lights = [];
  const window = (x, y, side) => {
    const wz = 0.56, wh = tall ? 0.71 : 0.64;
    if (side) {
      const edge = b + 0.026;
      pane(edge, x + wz / 2, y, true, wz, wh, timber);
      lights.push(point(edge, x + wz / 2, y + wh / 2));
    } else {
      pane(x + wz / 2, -0.042, y, false, wz, wh, timber);
      lights.push(point(x + wz / 2, 0, y + wh / 2));
      if (hasTimber) {
        box(x - 0.04, -0.21, y - 0.14, wz + 0.08, 0.17, 0.16, PAL.wood);
        for (let i = 0; i < 4; i++) {
          const [fx, fy] = point(x + 0.09 + i * 0.13, -0.16, y + 0.08 + rng() * 0.12);
          g.fillStyle = [PAL.rose, PAL.cream, PAL.coral][i % 3];
          g.beginPath(); g.arc(fx, fy, 0.053 + rng() * 0.025, 0, TAU); g.fill();
        }
      }
    }
  };
  if (!forge && !barn && !granary) {
    window(a + 0.23, tall ? 2.27 : 0.94, false);
    window(b - 0.74, tall ? 2.27 : 0.99, false);
  }
  window(d * 0.49, tall ? 2.28 : 0.91, true);
  if (barn || granary) window(-0.27, h - 0.75, false);
  if (LANTERN) {
    // the roof's overhang drops a soft band of shade on the wall under it; the side wall, already turned from the light, gets a deeper one
    const band = (pts, a) => { g.beginPath(); pts.forEach((v, i) => { const q = point(...v); i ? g.lineTo(...q) : g.moveTo(...q); }); g.closePath(); g.fillStyle = alpha(theme.shadeCol, a); g.fill(); };
    band([[a, -0.006, h - 0.7], [b, -0.006, h - 0.7], [b, -0.006, h], [a, -0.006, h]], 0.1);
    band([[a, -0.006, h - 0.34], [b, -0.006, h - 0.34], [b, -0.006, h], [a, -0.006, h]], 0.13);
    band([[b + 0.004, 0, h - 0.62], [b + 0.004, d, h - 0.62], [b + 0.004, d, h], [b + 0.004, 0, h]], 0.14);
    // and the ground at the foot of the wall is darker where the house meets it
    band([[a, -0.006, 0.23], [b, -0.006, 0.23], [b, -0.006, 0.46], [a, -0.006, 0.46]], 0.07);
  }
  // Gabled right return, long sunlit roof slope, and a quiet strip of the far slope.
  const ridge = d * (forge ? 0.61 : 0.54), e = 0.24, x0 = a - e, x1 = b + e;
  plane([[b, 0, h], [b, d, h], [b, ridge, h + peak]], shade(wall, 0.16));
  plane([[x0, ridge, h + peak], [x1, ridge, h + peak], [x1, d + e, h - 0.08], [x0, d + e, h - 0.08]], shade(roof, 0.23));
  plane([[x0, -e, h - 0.08], [x1, -e, h - 0.08], [x1, ridge, h + peak], [x0, ridge, h + peak]], roof, 0.21);
  for (let row = 1; row <= (thatch ? 7 : 5); row++) {
    const f = row / (thatch ? 8 : 6), z = -e + (ridge + e) * f, y = h - 0.08 + (peak + 0.08) * f;
    stroke([[x0 + 0.03, z, y], [x1 - 0.03, z, y]], alpha(shade(roof, 0.37), thatch ? 0.33 : 0.57), 0.031);
    for (let x = x0 + 0.17 + rng() * 0.2; x < x1 - 0.12; x += thatch ? 0.15 : 0.52) {
      const span = thatch ? 0.07 + rng() * 0.18 : 0.13 + rng() * 0.11;
      stroke([[x, z, y], [x + (thatch ? 0.045 : 0), z - span, y - span * (peak + 0.08) / (ridge + e)]],
        alpha(rng() > 0.4 ? tint(roof, 0.44) : shade(roof, 0.37), 0.48), thatch ? 0.035 : 0.027);
    }
  }
  stroke([[x0, ridge, h + peak + 0.035], [x1, ridge, h + peak + 0.035]], tint(roof, 0.27), 0.09);
  stroke([[x0, -e, h - 0.08], [x1, -e, h - 0.08], [x1, ridge, h + peak], [x1, d + e, h - 0.08]], shade(roof, 0.32), 0.077);
  const chimney = [a * 0.61, ridge + 0.18, h + peak + (forge ? 1.1 : 0.55)];
  if (!barn && !granary) {
    const [cx, cz, cy] = chimney, q = forge ? 0.56 : 0.32;
    box(cx - q / 2, cz - q / 2, h + peak - 0.42, q, q, cy - h - peak + 0.42, forge ? PAL.stoneDark : PAL.stone2);
    box(cx - q * 0.65, cz - q * 0.64, cy, q * 1.3, q * 1.28, 0.15, PAL.stoneDark);
  }
  const fire = point(doorway + doorW / 2, -0.07, 0.66);
  return { projected: true, lights, windows, chimney: point(chimney[0], chimney[1], chimney[2] + 0.12), fire };
}

export function paintPerspectiveMarket(g, px, level) {
  const { box, plane, front, stroke, shadow } = brush(g, px);
  const lights = [];
  for (const [x, z, color] of [[-1.5, 0.18, PAL.coral], [1.15, 0, PAL.teal]]) {
    shadow(x, z + 0.45, 1.6, 1.19);
    for (const px of [x - 0.95, x + 0.96]) box(px, z, 0, 0.09, 0.10, 2.54, PAL.wood2);
    box(x - 1.02, z + 0.12, 0, 2.07, 0.62, 0.84, PAL.wood);
    for (let i = 0; i < 6; i++) {
      const bx = x - 0.91 + i * 0.32, bz = z + 0.28;
      front(bx, z + 0.11, 0.12, 0.22, 0.53, tint(PAL.wood, 0.15));
      const [sx, sy] = point(bx + 0.14, bz, 1.00);
      g.fillStyle = [PAL.rose, PAL.gold, PAL.ember, PAL.teal, PAL.peach, PAL.lavender][i];
      g.beginPath(); g.ellipse(sx, sy, 0.14, 0.11, 0.35, 0, TAU); g.fill();
    }
    for (let i = 0; i < 8; i++) {
      const a = x - 1.18 + i * 0.295, b = a + 0.295, col = i % 2 ? PAL.cream : HEARTH ? shade(color, 0.34) : color;   // Hearth: the awning's coloured stripes a shade deeper against the cream, so the market holds its own beside the keep
      plane([[a, z - 0.22, 2.24], [b, z - 0.22, 2.24], [b, z + 1.3, 2.87], [a, z + 1.3, 2.87]], col);
      front(a, z - 0.22, 2.02, 0.295, 0.22, shade(col, 0.10));
    }
    if (level > 1) for (let i = 0; i < 3; i++) {
      const lx = x - 0.74 + i * 0.72;
      stroke([[lx, z - 0.14, 2.24], [lx, z - 0.14, 1.93]], PAL.woodDark, 0.038);
      lights.push(point(lx, z - 0.14, 1.96));
      const [sx, sy] = lights.at(-1);
      g.fillStyle = PAL.gold; g.beginPath(); g.ellipse(sx, sy, 0.083, 0.12, 0, 0, TAU); g.fill();
    }
  }
  return { projected: true, lights };
}
