// Crafted Ink: the near-bank pieces (trail signpost, lantern post, resting wheelbarrow, ferns) rebuilt with the shared
// standard in craft.js. They frame the town from the foreground, so they are the largest props on screen and show the
// standard most plainly: a turned post with end grain, boards with an edge, a tray with a rim, a wheel with a tread,
// and every foot in a contact shadow. Drawn once into the cached overlook layer (screen pixels).
import { cam, P } from './cam.js';
import { OVERLOOK } from './artdir.js';
import { contourWidth } from './contours.js';
import { PAL, theme, mixHex, alpha, shade, tint, mulberry, TAU, clamp } from './util.js';
import { inkCol } from './inkwell.js';
import { contact, post, board, wheel, mass, glint, snowCap, snowOn, litC, sideC, underC, lw, wpoly, wellipse, marks, stroke, fill } from './craft.js';
import { scallop } from './inkwell.js';
import { sprite } from './art.js';
import { LW, rect, wline, hatch, inked } from './inkwell.js';
import { box3, rim } from './craft.js';


// where the lantern hangs in world coordinates, so the renderer can light it at night across any pan/zoom/resize
export const framingLights = [];
// At night the cached overlook is tinted down with the scene, so the lantern's glass is lit again on top: a warm pane
// with a hot core, drawn after the night tint and before the foreground light pass.
export function framingGlow(ctx, night) {
  if (night <= 0.15) return;
  const k = Math.min(1, (night - 0.15) / 0.5);
  for (const L of framingLights) {
    const [x, y] = P(L.wx, L.wz, L.wy);
    const sz = L.szU * cam.ks;
    const lw2 = sz * 0.22, lh = sz * 0.42;
    const topY = y - lh * 0.28;
    const q = [[x - lw2, topY], [x + lw2, topY], [x + lw2 * 0.82, topY + lh * 0.92], [x - lw2 * 0.82, topY + lh * 0.92]];
    ctx.save();
    ctx.beginPath(); q.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath();
    ctx.globalAlpha = 0.85 * k; ctx.fillStyle = PAL.ember; ctx.fill();
    ctx.clip();
    const gr = ctx.createRadialGradient(x, y, 0, x, y, sz * 0.22);
    gr.addColorStop(0, tint(PAL.emberHot, 0.6)); gr.addColorStop(0.5, PAL.emberHot); gr.addColorStop(1, alpha(PAL.emberHot, 0));
    ctx.globalAlpha = k; ctx.fillStyle = gr; ctx.fillRect(x - sz, y - sz, sz * 2, sz * 2);
    ctx.restore();
  }
}

const iron = () => mixHex(PAL.stoneDark, inkCol(), 0.45);

function fern(g, x, y, sz, flip, px, seed) {
  const leaf = mixHex(PAL.forest, PAL.pineDark, 0.5);
  contact(g, x + flip * sz * 0.1, y - sz * 0.02, sz * 1.1, sz * 0.18, 0.28);
  if (OVERLOOK) {
    const rng = mulberry(seed);
    const edge = mixHex(inkCol(), leaf, 0.47);
    for (let i = 0; i < 6; i++) {
      const reach = (-1 + i * 0.4) * sz * flip;
      const rise = sz * (0.55 + 0.52 * Math.sin(i * Math.PI / 5) + rng() * 0.14);
      const stem = new Path2D();
      stem.moveTo(x, y);
      stem.quadraticCurveTo(x + reach * 0.2, y - rise * 0.9, x + reach, y - rise);
      stroke(g, stem, lw(px, 'fine'), shade(leaf, 0.33));
      for (let j = 1; j <= 6; j++) {
        const t = j / 6, v = 1 - t;
        const tx = x + reach * (2 * v * t * 0.2 + t * t);
        const ty = y - rise * (2 * v * t * 0.9 + t * t);
        const lx = sz * (0.08 + 0.20 * v) * (j % 2 ? -1 : 1);
        const ly = sz * (0.05 + 0.11 * v);
        const pinna = new Path2D();
        pinna.moveTo(tx, ty);
        pinna.quadraticCurveTo(tx + lx * 0.25, ty - ly * 1.6, tx + lx, ty - ly);
        pinna.quadraticCurveTo(tx + lx * 0.74, ty + ly * 0.20, tx, ty);
        pinna.closePath();
        fill(g, pinna, tint(leaf, 0.07 + i * 0.035 + rng() * 0.09));
        stroke(g, pinna, lw(px, 'fine'), edge, 0.75);
      }
    }
    return;
  }
  // two overlapping clumps: the far one in shade, the near one lit, so the bush has a front and a back
  const back = scallop(x - flip * sz * 0.45, y - sz * 0.72, sz * 0.95, sz * 0.62, 7, 0.3, seed + 1);
  mass(g, back, x - flip * sz * 0.45, y - sz * 0.72, sz * 0.95, sz * 0.62, shade(leaf, 0.12), px);
  snowOn(g, back, x - flip * sz * 0.45, y - sz * 0.72, sz * 0.95, sz * 0.62, px);
  const p = scallop(x, y - sz * 0.55, sz * 1.25, sz * 0.7, 8, 0.32, seed);
  mass(g, p, x, y - sz * 0.55, sz * 1.25, sz * 0.7, leaf, px);
  // fronds: lit veins fanning from the root
  g.save(); g.clip(p);
  const m = [];
  for (let i = 0; i < 5; i++) { const a = -2.7 + i * 0.42; m.push([x, y, x + Math.cos(a) * sz * 1.05, y + Math.sin(a) * sz * 0.8]); }
  stroke(g, marks(m), Math.max(px, sz * 0.045), alpha(tint(leaf, 0.35), 0.85));
  g.restore();
  snowOn(g, p, x, y - sz * 0.55, sz * 1.25, sz * 0.7, px);
}

function signpost(g, x, y, sz, px) {
  const wood = PAL.wood2, rng = mulberry(31);
  // a tuft and two stones at the foot, so the post is planted, not stuck on
  contact(g, x + sz * 0.15, y, sz * 0.9, sz * 0.2, 0.36);
  post(g, x, y, y - sz * 2.45, sz * 0.13, wood, px, { lean: -sz * 0.05, seed: 7, contactA: 0 });
  for (const [dy, dir, c, s] of [[-2.15, 1, PAL.cream, 11], [-1.62, -1, mixHex(PAL.cream, PAL.wheat, 0.45), 12]]) {
    const y0 = y + dy * sz, w = sz * 1.15, hh = sz * 0.19, x0 = x - sz * 0.03 + (dir > 0 ? sz * 0.08 : -sz * 0.08);
    const pts = [[x0, y0 - hh], [x0 + dir * w, y0 - hh], [x0 + dir * (w + sz * 0.26), y0], [x0 + dir * w, y0 + hh], [x0, y0 + hh]];
    board(g, dir > 0 ? pts : pts.slice().reverse(), sz * 0.09, c, px, { seed: s });
    // painted letters as a worn stripe, and the nail that holds the board on
    stroke(g, marks([[x0 + dir * sz * 0.22, y0 - hh * 0.1, x0 + dir * sz * 0.62, y0 - hh * 0.1], [x0 + dir * sz * 0.7, y0 - hh * 0.1, x0 + dir * sz * 0.85, y0 - hh * 0.1]]), Math.max(px, sz * 0.055), alpha(mixHex(PAL.woodDark, inkCol(), 0.3), 0.7));
    g.fillStyle = iron(); g.beginPath(); g.arc(x0 + dir * sz * 0.06, y0, Math.max(px * 1.2, sz * 0.035), 0, TAU); g.fill();
    snowCap(g, Math.min(x0, x0 + dir * w), Math.max(x0, x0 + dir * w), y0 - hh, sz * 0.07, px, s);
  }
  // grass at the foot
  const m = [];
  for (let i = 0; i < 6; i++) { const gx = x + (rng() - 0.5) * sz * 0.7, h = sz * (0.18 + rng() * 0.16); m.push([gx, y + sz * 0.02, gx + (rng() - 0.5) * sz * 0.2, y - h]); }
  stroke(g, marks(m), Math.max(px, sz * 0.05), mixHex(PAL.grass2, inkCol(), 0.35), 0.85);
  for (const [sx, r] of [[-0.32, 0.12], [0.36, 0.09]]) { const st = wellipse(x + sx * sz, y - r * sz * 0.4, r * sz, r * sz * 0.65, 40 + sx * 10, 0.08, 10); mass(g, st, x + sx * sz, y - r * sz * 0.4, r * sz, r * sz * 0.65, PAL.stone, px, { reflect: false }); }
}

function lanternPost(g, x, y, sz, px) {
  const ir = iron();
  // a stone footing block
  contact(g, x + sz * 0.12, y, sz * 0.75, sz * 0.18, 0.38);
  const foot = wpoly([[x - sz * 0.24, y], [x + sz * 0.24, y], [x + sz * 0.18, y - sz * 0.32], [x - sz * 0.18, y - sz * 0.32]], 3, 0.01);
  fill(g, foot, PAL.stone); g.save(); g.clip(foot); g.fillStyle = sideC(PAL.stone); g.fillRect(x + sz * 0.05, y - sz, sz, sz * 2); g.restore(); stroke(g, foot, lw(px, 'out'));
  const top = y - sz * 2.65;
  post(g, x, y - sz * 0.3, top, sz * 0.075, ir, px, { cap: 'knob', seed: 9, contactA: 0 });
  // the bracket: an arm with a scroll under it
  const ax = x + sz * 0.62, ay = top + sz * 0.18;
  stroke(g, marks([[x, ay, ax, ay]]), Math.max(px * 2, sz * 0.09), ir);
  const scroll = new Path2D(); scroll.moveTo(x + sz * 0.02, ay + sz * 0.38); scroll.quadraticCurveTo(x + sz * 0.35, ay + sz * 0.3, x + sz * 0.42, ay + sz * 0.03);
  scroll.moveTo(x + sz * 0.3, ay + sz * 0.02); scroll.arc(x + sz * 0.3, ay + sz * 0.11, sz * 0.08, -Math.PI / 2, Math.PI * 1.1);
  stroke(g, scroll, Math.max(px * 1.4, sz * 0.05), ir);
  // the lantern: a little roof with thickness, a glass box that glows, and a base plate
  const lx = ax, ly = ay + sz * 0.16, lw2 = sz * 0.22, lh = sz * 0.42;
  stroke(g, marks([[lx, ay, lx, ly]]), Math.max(px, sz * 0.03), ir);
  const glass = wpoly([[lx - lw2, ly + sz * 0.08], [lx + lw2, ly + sz * 0.08], [lx + lw2 * 0.82, ly + lh], [lx - lw2 * 0.82, ly + lh]], 5, 0.008);
  fill(g, glass, PAL.emberHot);
  g.save(); g.clip(glass);
  g.fillStyle = tint(PAL.emberHot, 0.45); g.beginPath(); g.ellipse(lx - lw2 * 0.15, ly + lh * 0.55, lw2 * 0.45, lh * 0.32, 0, 0, TAU); g.fill();
  g.fillStyle = alpha(PAL.ember, 0.5); g.fillRect(lx + lw2 * 0.35, ly, lw2, lh + sz * 0.1);
  g.restore();
  stroke(g, marks([[lx, ly + sz * 0.08, lx, ly + lh]]), Math.max(px, sz * 0.03), ir);
  stroke(g, glass, lw(px, 'in'));
  const roof = wpoly([[lx - lw2 * 1.35, ly + sz * 0.1], [lx, ly - sz * 0.12], [lx + lw2 * 1.35, ly + sz * 0.1], [lx + lw2 * 1.35, ly + sz * 0.16], [lx - lw2 * 1.35, ly + sz * 0.16]], 6, 0.008);
  fill(g, roof, ir); g.save(); g.clip(roof); g.fillStyle = litC(ir, 0.3); g.beginPath(); g.moveTo(lx - lw2 * 1.4, ly + sz * 0.1); g.lineTo(lx, ly - sz * 0.12); g.lineTo(lx, ly + sz * 0.1); g.fill(); g.restore();
  stroke(g, roof, lw(px, 'out'));
  const plate = wpoly([[lx - lw2 * 1.05, ly + lh], [lx + lw2 * 1.05, ly + lh], [lx + lw2 * 0.9, ly + lh + sz * 0.07], [lx - lw2 * 0.9, ly + lh + sz * 0.07]], 7, 0.008);
  fill(g, plate, ir); stroke(g, plate, lw(px, 'in'));
  glint(g, lx - lw2 * 0.55, ly + sz * 0.16, sz * 0.03, px);
  snowCap(g, lx - lw2 * 1.35, lx + lw2 * 1.35, ly + sz * 0.02, sz * 0.06, px, 8);
  return { lx, ly: ly + lh * 0.6 };
}

function barrow(g, x, y, sz, px) {
  const wood = mixHex(PAL.coral, PAL.wood, 0.3), frame = PAL.wood2, rng = mulberry(77);
  // ground contact under the wheel and the two legs; the tray's own cast shadow between them
  contact(g, x + sz * 0.2, y + sz * 0.02, sz * 1.5, sz * 0.2, 0.26);
  // the far handle and leg first (in shade), then the tray, the near handle, the wheel
  const legX = x - sz * 0.32, wheelX = x + sz * 0.95, wheelY = y - sz * 0.36, wr = sz * 0.36;
  stroke(g, marks([[x - sz * 0.45, y - sz * 0.95, x - sz * 1.38, y - sz * 0.84]]), Math.max(px * 2, sz * 0.1), sideC(frame, 0.45));
  post(g, legX + sz * 0.12, y - sz * 0.04, y - sz * 0.62, sz * 0.05, sideC(frame, 0.3), px, { seed: 21, contactA: 0.34, cap: 'none' });
  // the tray: a tapered tub, seen from slightly above, so its inside shows behind a near lip with thickness
  const lipY = y - sz * 1.02, botY = y - sz * 0.5;
  const outer = [[x - sz * 0.66, lipY], [x + sz * 1.28, lipY - sz * 0.02], [x + sz * 0.98, botY], [x - sz * 0.38, botY]];
  const tray = wpoly(outer, 23, 0.006);
  fill(g, tray, wood);
  g.save(); g.clip(tray);
  g.fillStyle = sideC(wood, 0.22); g.fillRect(x + sz * 0.55, lipY - sz, sz * 2, sz * 2);
  g.fillStyle = litC(wood, 0.16); g.fillRect(x - sz, lipY, sz * 3, sz * 0.12);
  stroke(g, marks([[x - sz * 0.5, lipY + sz * 0.22, x + sz * 1.16, lipY + sz * 0.2], [x - sz * 0.44, lipY + sz * 0.38, x + sz * 1.06, lipY + sz * 0.36]]), lw(px, 'fine'), shade(wood, 0.4), 0.6);
  g.restore();
  stroke(g, tray, lw(px, 'out'));
  // the opening: the far inner wall in shade, then the load heaped above the lip
  const hole = wellipse(x + sz * 0.31, lipY - sz * 0.005, sz * 0.9, sz * 0.13, 25, 0.02, 18);
  fill(g, hole, underC(wood, 0.55)); stroke(g, hole, lw(px, 'in'));
  // the load: pumpkins and apples, each a lit round mass
  for (let i = 0; i < 5; i++) {
    const px0 = x - sz * 0.25 + i * sz * 0.29, r = sz * (i % 2 ? 0.17 : 0.22), py0 = lipY - r * 0.95 - (i % 2 ? sz * 0.06 : 0);
    const col = [PAL.mustard, PAL.coral, PAL.mustard, PAL.coral, PAL.mustard][i];
    const p = wellipse(px0, py0, r * 1.08, r * 0.86, 60 + i, 0.05, 12);
    mass(g, p, px0, py0, r * 1.08, r * 0.86, col, px, { edge: 'in' });
    snowOn(g, p, px0, py0, r * 1.08, r * 0.86, px, 0.3);
    stroke(g, marks([[px0, py0 - r * 0.86, px0 + r * 0.15, py0 - r * 1.15]]), Math.max(px, sz * 0.04), PAL.woodDark);
    void rng;
  }
  // the near lip of the tray, a lit strip with its own edge
  const lip = wpoly([[x - sz * 0.7, lipY - sz * 0.06], [x + sz * 1.32, lipY - sz * 0.08], [x + sz * 1.3, lipY + sz * 0.06], [x - sz * 0.68, lipY + sz * 0.07]], 26, 0.006);
  fill(g, lip, litC(wood, 0.24)); stroke(g, lip, lw(px, 'in'));
  // near handle with a turned grip, the near leg
  stroke(g, marks([[x - sz * 0.5, y - sz * 0.88, x - sz * 1.42, y - sz * 0.72]]), Math.max(px * 2.4, sz * 0.12), inkCol());
  stroke(g, marks([[x - sz * 0.5, y - sz * 0.88, x - sz * 1.42, y - sz * 0.72]]), Math.max(px * 1.2, sz * 0.07), litC(frame, 0.1));
  const grip = wellipse(x - sz * 1.42, y - sz * 0.72, sz * 0.12, sz * 0.07, 28, 0.03, 10);
  fill(g, grip, PAL.woodDark); stroke(g, grip, lw(px, 'in'));
  post(g, legX, y, y - sz * 0.58, sz * 0.055, frame, px, { seed: 29, contactA: 0.36, cap: 'none' });
  // the wheel on its axle bracket
  stroke(g, marks([[x + sz * 0.6, botY, wheelX, wheelY]]), Math.max(px * 1.6, sz * 0.08), frame);
  wheel(g, wheelX, wheelY, wr, PAL.wood2, px, { seed: 30, spokes: 6, contactA: 0.4 });
}

// The near bank: same placement as Inkwell's iwFraming, rebuilt pieces.
export function craftFraming(ctx, trailY, top) {
  const W = cam.W, H = cam.H, px = 1 / cam.dpr;
  framingLights.length = 0;
  const s = top ? clamp(W * 0.065, 11, 26) : clamp(H * 0.1, 11, 40);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (top) {
    fern(ctx, W * 0.04, H + s * 0.15, s * 1.2, 1, px, 4); fern(ctx, W * 0.96, H + s * 0.2, s * 1.3, -1, px, 5);
    ctx.restore();
    return;
  }
  const yA = (u) => H + s * 0.25 - (H - trailY(W * u)) * 0.15;
  fern(ctx, W * 0.012, yA(0.012), s * 1.5, 1, px, 1);
  fern(ctx, W * 0.05, yA(0.05) + s * 0.3, s * 1.1, 1, px, 2);
  signpost(ctx, W * 0.075, Math.min(H - s * 0.1, trailY(W * 0.075) + s * 0.4), s * 0.9, px);
  lanternPost(ctx, W * 0.382, Math.min(H + s * 0.4, trailY(W * 0.382) + s * 1.6), s * 0.75, px);
  barrow(ctx, W * 0.62, Math.min(H, trailY(W * 0.62) + s * 1.25), s * 0.85, px);
  fern(ctx, W * 0.95, yA(0.95) + s * 0.2, s * 1.2, -1, px, 6);
  fern(ctx, W * 0.99, yA(0.99), s * 1.6, -1, px, 7);
  ctx.restore();
}

// World-space overlook vignettes: anchored at real world coordinates so panning, zooming, and dock resizes keep them steady.
export function craftFramingWorld(ctx, mapX, mapZ, u, trailZAt) {
  framingLights.length = 0;
  const px = 1 / Math.max(1, cam.dpr);
  const scale = OVERLOOK ? 0.75 : 1;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const put = (wx, dz, fn, szU) => {
    const x = mapX(wx), y = mapZ(trailZAt(wx) + dz * (OVERLOOK ? 0.65 : 1));
    if (OVERLOOK) {
      // Uprights stay plumb after the ground raster is sheared into the scene.
      ctx.save();
      ctx.translate(x, y);
      ctx.transform(1, 0, cam.pitch / cam.depthF, 1, 0, 0);
      fn(0, 0, szU * u * scale);
      ctx.restore();
    } else fn(x, y, szU * u);
  };
  put(0.8, -1.0, (x, y, s) => fern(ctx, x, y, s, 1, px, 1), 2.1);
  put(8.5, -0.75, (x, y, s) => signpost(ctx, x, y, s, px), 1.45);
  put(24.0, -1.1, (x, y, s) => fern(ctx, x, y, s, 1, px, 2), 1.4);
  const lx = 38.2, lz = trailZAt(lx) - 0.88 * (OVERLOOK ? 0.65 : 1), lsz = 1.35 * scale;
  put(lx, -0.88, (x, y, s) => lanternPost(ctx, x, y, s, px), 1.35);
  framingLights.push({ wx: lx + lsz * 0.62, wz: lz, wy: lsz * 2.22 / (OVERLOOK ? cam.heightF : 1), szU: lsz });
  put(56.0, -0.82, (x, y, s) => barrow(ctx, x, y, s, px), 1.4);
  put(77.5, -0.85, (x, y, s) => signpost(ctx, x, y, s, px), 1.2);
  put(96.5, -1.0, (x, y, s) => fern(ctx, x, y, s, -1, px, 7), 2.1);
  ctx.restore();
}

// ------------------------------------------------------------------ fences along the lanes (drawn per frame)
// Posts are little turned posts (lit left, shaded right, a cap, a contact shadow), rails are boards with an edge,
// a stone wall is coursed blocks with a lit coping, a hedge is a clipped mass with a lit top. a, b: screen points of
// the run's ends on the ground; s: pixels per unit.
export function craftFence(ctx, a, b, s, fn) {
  const ink = inkCol(), w = OVERLOOK ? s * contourWidth(1 / s, 0.7) : Math.max(1, s * 0.035);
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (s * 1.4)));
  const P = (u, up) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - up * s];
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // the run's shadow on the ground, offset away from the light
  ctx.strokeStyle = alpha(theme.shadeCol, 0.22); ctx.lineWidth = Math.max(2, s * 0.22);
  ctx.beginPath(); ctx.moveTo(a[0] + s * 0.12, a[1] + s * 0.05); ctx.lineTo(b[0] + s * 0.12, b[1] + s * 0.05); ctx.stroke();
  if (fn === 'ivyHedge' || fn === 'stoneWall') {
    const hgt = fn === 'ivyHedge' ? 0.5 : 0.4, col = fn === 'ivyHedge' ? PAL.moss : PAL.stone2;
    const quad = (y0, y1) => { ctx.beginPath(); const p = P(0, y0), q = P(1, y0), r = P(1, y1), t = P(0, y1); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); ctx.lineTo(t[0], t[1]); ctx.closePath(); };
    quad(0, hgt); ctx.fillStyle = col; ctx.fill();
    quad(0, hgt * 0.35); ctx.fillStyle = shade(col, 0.22); ctx.fill();
    quad(hgt * 0.8, hgt); ctx.fillStyle = tint(col, 0.2); ctx.fill();
    if (fn === 'stoneWall') {
      ctx.strokeStyle = alpha(ink, 0.45); ctx.lineWidth = w;
      for (let i = 1; i < n * 2; i++) { const u = i / (n * 2), p = P(u, (i % 2 ? 0 : hgt * 0.45)), q = P(u, (i % 2 ? hgt * 0.45 : hgt * 0.8)); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
      const m0 = P(0, hgt * 0.45), m1 = P(1, hgt * 0.45); ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); ctx.stroke();
    } else {
      for (let i = 0; i < n * 2; i++) { const u = (i + 0.5) / (n * 2), q = P(u, hgt * 0.95); ctx.fillStyle = tint(col, 0.12); ctx.beginPath(); ctx.arc(q[0], q[1], s * 0.13, Math.PI, 0); ctx.fill(); if (i % 3 === 1) { ctx.fillStyle = i % 2 ? PAL.rose : PAL.cream; ctx.beginPath(); ctx.arc(q[0] + s * 0.1, q[1] + s * 0.15, Math.max(1.2, s * 0.07), 0, TAU); ctx.fill(); } }
    }
    quad(0, hgt); ctx.strokeStyle = ink; ctx.lineWidth = w * 1.4; ctx.stroke();
    ctx.restore();
    return;
  }
  const iron = fn === 'gildedIron', pick = fn === 'picket';
  const col = pick ? PAL.cream : fn === 'lacquerRail' ? PAL.coral : iron ? '#4f4858' : PAL.wood;
  const ph = pick ? 0.55 : 0.5, pw = Math.max(1.4, s * (iron ? 0.06 : pick ? 0.11 : 0.1));
  // rails behind the near posts: a lit top edge and a shaded underside, with ink
  for (const up of pick ? [0.16, 0.38] : [0.18, 0.38]) {
    const p = P(0, up), q = P(1, up), th = Math.max(1.5, s * 0.07);
    ctx.fillStyle = iron ? col : shade(col, 0.32); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + th); ctx.lineTo(p[0], p[1] + th); ctx.closePath(); ctx.fill();
    ctx.fillStyle = iron ? col : tint(col, 0.1); ctx.beginPath(); ctx.moveTo(p[0], p[1] - th * 0.6); ctx.lineTo(q[0], q[1] - th * 0.6); ctx.lineTo(q[0], q[1] + th * 0.3); ctx.lineTo(p[0], p[1] + th * 0.3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p[0], p[1] - th * 0.6); ctx.lineTo(q[0], q[1] - th * 0.6); ctx.moveTo(p[0], p[1] + th); ctx.lineTo(q[0], q[1] + th); ctx.stroke();
  }
  const posts = pick ? n * 2 : n;
  for (let i = 0; i <= posts; i++) {
    const u = i / posts, [x, y] = P(u, 0), top = y - ph * s;
    ctx.fillStyle = alpha(theme.shadeCol, 0.32); ctx.beginPath(); ctx.ellipse(x + pw * 0.5, y, pw * 1.3, pw * 0.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = col; ctx.fillRect(x - pw / 2, top, pw, y - top);
    ctx.fillStyle = iron ? tint(col, 0.25) : shade(col, 0.3); ctx.fillRect(x + pw * 0.1, top, pw * 0.4, y - top);
    if (!iron) { ctx.fillStyle = tint(col, 0.25); ctx.fillRect(x - pw * 0.4, top, pw * 0.22, y - top); }
    ctx.strokeStyle = ink; ctx.lineWidth = w;
    if (pick) { ctx.beginPath(); ctx.moveTo(x - pw / 2, y); ctx.lineTo(x - pw / 2, top); ctx.lineTo(x, top - pw * 0.7); ctx.lineTo(x + pw / 2, top); ctx.lineTo(x + pw / 2, y); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - pw / 2 + w / 2, top + w / 2); ctx.lineTo(x, top - pw * 0.7 + w); ctx.lineTo(x + pw / 2 - w / 2, top + w / 2); ctx.fill(); }
    else { ctx.strokeRect(x - pw / 2, top, pw, y - top); ctx.fillStyle = iron ? PAL.gold : tint(col, 0.3); ctx.fillRect(x - pw * 0.65, top - pw * 0.35, pw * 1.3, pw * 0.4); ctx.strokeRect(x - pw * 0.65, top - pw * 0.35, pw * 1.3, pw * 0.4); }
    if (iron && i % 2 === 0) { ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(x, top - pw * 0.8, Math.max(1.4, s * 0.07), 0, TAU); ctx.fill(); ctx.stroke(); }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ village props (cached sprites, world units)
// The well, the street lamps, hay, crates, barrels, logs, stones, the ruin and the trail sign, rebuilt on the kit.
// Same sprite size and anchors as the classic props (the lamp's light still sits at 0.35, -1.7).
export function cfProp(kind, fKey) {
  if (kind === 'lamp' && fKey !== 'default') return null;
  if (kind === 'well' && fKey !== 'default') return null;
  return sprite(`cfprop:${kind}`, 2.5, 2.6, (g, view, px) => {
    const lw0 = LW(px), rng = mulberry(kind.length * 31);
    if (kind === 'lamp') {
      contact(g, 0.05, 0, 0.42, 0.12, 0.36);
      const ir = iron();
      const foot = wpoly([[-0.13, 0], [0.13, 0], [0.1, -0.2], [-0.1, -0.2]], 3, 0.01); fill(g, foot, PAL.stone); g.save(); g.clip(foot); g.fillStyle = sideC(PAL.stone); g.fillRect(0.02, -0.3, 0.3, 0.4); g.restore(); stroke(g, foot, lw0 * 1.2);
      post(g, 0, -0.2, -1.98, 0.045, ir, px, { cap: 'knob', seed: 9, contactA: 0 });
      stroke(g, marks([[0, -1.9, 0.36, -1.9]]), 0.05, ir);
      const sc = new Path2D(); sc.moveTo(0.02, -1.66); sc.quadraticCurveTo(0.2, -1.7, 0.24, -1.88); stroke(g, sc, 0.03, ir);
      const gl = wpoly([[0.22, -1.82], [0.5, -1.82], [0.47, -1.52], [0.25, -1.52]], 5, 0.006);
      fill(g, gl, PAL.emberHot); g.save(); g.clip(gl); g.fillStyle = tint(PAL.emberHot, 0.45); g.beginPath(); g.ellipse(0.33, -1.64, 0.07, 0.09, 0, 0, TAU); g.fill(); g.fillStyle = alpha(PAL.ember, 0.55); g.fillRect(0.4, -1.86, 0.2, 0.4); g.restore();
      stroke(g, marks([[0.36, -1.82, 0.36, -1.52]]), lw0 * 0.8, ir); stroke(g, gl, lw0);
      const roof = wpoly([[0.16, -1.8], [0.36, -1.98], [0.56, -1.8], [0.56, -1.76], [0.16, -1.76]], 6, 0.006); fill(g, roof, ir); stroke(g, roof, lw0 * 1.1);
      const plate = rect(0.21, -1.53, 0.3, 0.05, 7, 0.004); fill(g, plate, ir); stroke(g, plate, lw0 * 0.8);
      glint(g, 0.28, -1.74, 0.025, px);
      return { emitter: [0.36, -1.67] };
    }
    if (kind === 'sign') {
      contact(g, 0.05, 0, 0.42, 0.11, 0.34);
      post(g, 0, 0, -1.38, 0.07, PAL.wood2, px, { seed: 3, contactA: 0 });
      board(g, [[-0.54, -1.36], [0.42, -1.36], [0.6, -1.18], [0.42, -1.0], [-0.54, -1.0]], 0.07, PAL.wood, px, { seed: 5 });
      stroke(g, marks([[-0.4, -1.22, 0.16, -1.22], [-0.4, -1.12, 0.02, -1.12]]), 0.045, alpha(PAL.cream, 0.95));
      g.fillStyle = iron(); for (const x of [-0.45, 0.33]) { g.beginPath(); g.arc(x, -1.18, 0.025, 0, TAU); g.fill(); }
      return {};
    }
    if (kind === 'crates') {
      contact(g, 0, 0, 1.0, 0.22, 0.34);
      for (const [x, y, s, sd] of [[-0.36, 0, 0.62, 1], [0.3, 0, 0.56, 2], [-0.04, -0.58, 0.5, 3]]) {
        const b = box3(g, x, y, s, s, s * 0.42, PAL.wood, px, { seed: sd, planks: 2 });
        g.save(); g.clip(b.front); stroke(g, marks([[x - s * 0.42, y - s * 0.92, x + s * 0.42, y - s * 0.08]]), 0.06, tint(PAL.wood2, 0.12)); g.restore();
        const lbl = rect(x - s * 0.18, y - s * 0.62, s * 0.36, s * 0.2, sd + 7, 0.006); inked(g, lbl, PAL.cream, lw0 * 0.7);
      }
      return {};
    }
    if (kind === 'barrel') {
      contact(g, 0.05, 0, 0.55, 0.14, 0.36);
      const body = new Path2D(); body.moveTo(-0.3, -0.02); body.quadraticCurveTo(-0.38, -0.42, -0.3, -0.8); body.lineTo(0.3, -0.8); body.quadraticCurveTo(0.38, -0.42, 0.3, -0.02); body.quadraticCurveTo(0, 0.05, -0.3, -0.02); body.closePath();
      fill(g, body, PAL.wood);
      g.save(); g.clip(body); g.fillStyle = sideC(PAL.wood); g.fillRect(0.08, -0.9, 0.5, 1); g.fillStyle = litC(PAL.wood, 0.22); g.fillRect(-0.24, -0.9, 0.08, 1);
      stroke(g, marks([[-0.12, -0.8, -0.13, 0], [0.04, -0.8, 0.04, 0], [0.19, -0.8, 0.2, 0]]), lw0 * 0.7, shade(PAL.wood, 0.45), 0.7);
      for (const hy of [-0.2, -0.6]) { stroke(g, marks([[-0.4, hy, 0.4, hy + 0.02]]), 0.06, iron()); stroke(g, marks([[-0.24, hy - 0.015, -0.1, hy - 0.01]]), px * 1.2, alpha('#fffdf4', 0.7)); }
      g.restore();
      stroke(g, body, lw0 * 1.3);
      rim(g, 0, -0.8, 0.3, 0.08, 0.05, PAL.wood, px, { seed: 9 });
      return {};
    }
    if (kind === 'hay') {
      contact(g, 0.05, 0, 0.95, 0.2, 0.34);
      const p = new Path2D(); p.moveTo(-0.82, 0); p.quadraticCurveTo(-0.86, -1.22, -0.02, -1.32); p.quadraticCurveTo(0.86, -1.22, 0.82, 0); p.quadraticCurveTo(0, 0.12, -0.82, 0); p.closePath();
      mass(g, p, 0, -0.62, 0.82, 0.68, PAL.mustard, px);
      g.save(); g.clip(p); const m = []; for (let i = 0; i < 18; i++) { const x = (rng() - 0.5) * 1.4, y = -0.1 - rng() * 1.0; m.push([x, y, x + (x > 0 ? 0.13 : -0.11), y + 0.26]); } stroke(g, marks(m), lw0 * 0.8, shade(PAL.mustard, 0.42), 0.7); g.restore();
      stroke(g, p, lw0 * 1.3);
      // a pitchfork leaning on it
      post(g, 0.36, 0.02, -1.42, 0.03, PAL.wood2, px, { lean: 0.4, cap: 'none', seed: 4, contactA: 0 });
      stroke(g, marks([[0.28, -0.22, 0.44, -0.22], [0.29, -0.22, 0.24, -0.02], [0.36, -0.22, 0.33, -0.02], [0.43, -0.22, 0.39, -0.02]]), lw0 * 1.1, iron());
      return {};
    }
    if (kind === 'logs') {
      contact(g, 0, 0, 1.05, 0.22, 0.34);
      for (const [x, y] of [[-0.42, -0.2], [-0.02, -0.2], [0.38, -0.2], [-0.22, -0.54], [0.18, -0.54]]) {
        const dx = 0.26, dy = -0.15, r = 0.2;
        const side = wpoly([[x, y - r], [x + dx, y - r + dy], [x + dx + r * 0.3, y + dy], [x + dx, y + r + dy], [x, y + r]], (x * 50 + y * 9) | 0, 0.01);
        fill(g, side, PAL.woodDark); g.save(); g.clip(side); g.fillStyle = litC(PAL.woodDark, 0.25); g.fillRect(x, y - r + dy - 0.05, dx + 0.1, 0.1); stroke(g, marks([[x + 0.05, y - 0.05, x + dx, y - 0.05 + dy], [x + 0.05, y + 0.09, x + dx, y + 0.09 + dy]]), lw0 * 0.7, shade(PAL.woodDark, 0.4), 0.7); g.restore();
        stroke(g, side, lw0 * 1.1);
        const end = wellipse(x, y, r * 0.95, r, (x * 70 + y * 11) | 0, 0.02, 14);
        fill(g, end, PAL.wood); g.save(); g.clip(end); g.fillStyle = sideC(PAL.wood, 0.2); g.beginPath(); g.arc(x + r * 0.4, y + r * 0.4, r, 0, TAU); g.fill(); g.restore();
        stroke(g, end, lw0 * 1.1);
        const rings = new Path2D(); rings.ellipse(x, y, r * 0.55, r * 0.58, 0, 0, TAU); rings.moveTo(x + r * 0.25, y); rings.ellipse(x, y, r * 0.25, r * 0.27, 0, 0, TAU);
        stroke(g, rings, lw0 * 0.7, shade(PAL.wood, 0.4), 0.7);
      }
      return {};
    }
    if (kind === 'stones') {
      contact(g, 0, 0, 1.0, 0.22, 0.34);
      for (const [x, y, r, sd] of [[-0.06, -0.46, 0.23, 1], [0.46, -0.36, 0.17, 2], [-0.36, -0.18, 0.26, 3], [0.22, -0.16, 0.23, 4]]) {
        const pts = [[x - r * 1.15, y + r * 0.45], [x - r * 0.95, y - r * 0.65], [x - r * 0.15, y - r * 0.95], [x + r * 1.0, y - r * 0.55], [x + r * 1.15, y + r * 0.55], [x + r * 0.1, y + r * 0.72]];
        const p = wpoly(pts, sd, 0.01);
        fill(g, p, PAL.stone);
        g.save(); g.clip(p);
        fill(g, wpoly([[x - r * 0.95, y - r * 0.65], [x - r * 0.15, y - r * 0.95], [x + r * 0.85, y - r * 0.55], [x - r * 0.05, y - r * 0.2]], sd + 5, 0.01), litC(PAL.stone, 0.25));
        fill(g, wpoly([[x + r * 0.2, y - r * 0.1], [x + r * 1.0, y - r * 0.55], [x + r * 1.15, y + r * 0.55], [x + r * 0.1, y + r * 0.72]], sd + 6, 0.01), sideC(PAL.stone));
        g.restore();
        stroke(g, p, lw0 * 1.2);
      }
      g.fillStyle = alpha(PAL.moss, 0.75); g.beginPath(); g.ellipse(-0.32, -0.38, 0.16, 0.05, -0.2, 0, TAU); g.fill();
      return {};
    }
    if (kind === 'ruin') {
      contact(g, 0.1, 0, 1.2, 0.26, 0.34);
      const col = mixHex(PAL.stone, PAL.lavender, 0.2), rd = 0.3, ry = 0.12;
      const sideP = wpoly([[0.8, 0], [0.8 + rd, -ry], [0.8 + rd, -0.9 - ry], [0.8, -0.9]], 3, 0.01); inked(g, sideP, sideC(col), lw0);
      const pts = [[-0.8, 0], [-0.8, -2.0], [-0.5, -2.2], [-0.3, -1.7], [0.1, -1.9], [0.3, -1.1], [0.8, -0.9], [0.8, 0]];
      const p = wpoly(pts, 4, 0.01); fill(g, p, col);
      g.save(); g.clip(p);
      const m = []; for (let y = -0.3, i = 0; y > -2.2; y -= 0.3, i++) { m.push([-0.9, y, 0.9, y]); for (let x = -0.8 + (i % 2) * 0.25; x < 0.8; x += 0.5) m.push([x, y, x, y + 0.3]); }
      stroke(g, marks(m), lw0 * 0.7, shade(col, 0.4), 0.6);
      g.fillStyle = sideC(col, 0.2); g.fillRect(0.3, -2.3, 1, 2.4);
      g.restore();
      // broken top edges catch the light: a lit lip along the break
      stroke(g, wline([[-0.8, -2.0], [-0.5, -2.2], [-0.3, -1.7], [0.1, -1.9], [0.3, -1.1], [0.8, -0.9]], 5, 0.01), lw0 * 1.6, litC(col, 0.3));
      stroke(g, p, lw0 * 1.25);
      g.fillStyle = alpha(PAL.moss, 0.8); g.beginPath(); g.ellipse(-0.42, -1.82, 0.36, 0.12, 0.3, 0, TAU); g.fill();
      return {};
    }
    if (kind === 'well') {
      contact(g, 0.05, 0, 1.05, 0.24, 0.36);
      // the drum: coursed stones, lit left, shaded right
      const drum = new Path2D(); drum.moveTo(-0.72, -0.62); drum.lineTo(-0.72, -0.06); drum.quadraticCurveTo(0, 0.18, 0.72, -0.06); drum.lineTo(0.72, -0.62); drum.closePath();
      fill(g, drum, PAL.stone);
      g.save(); g.clip(drum);
      const m = []; for (let i = 0, y = -0.08; y > -0.62; y -= 0.18, i++) { m.push([-0.8, y, 0.8, y]); for (let x = -0.7 + (i % 2) * 0.16; x < 0.72; x += 0.32) m.push([x, y, x, y - 0.18]); }
      stroke(g, marks(m), lw0 * 0.75, shade(PAL.stone, 0.4), 0.6);
      g.fillStyle = sideC(PAL.stone, 0.3); g.fillRect(0.25, -0.7, 0.6, 1); g.fillStyle = litC(PAL.stone, 0.2); g.fillRect(-0.62, -0.7, 0.12, 1);
      g.restore();
      stroke(g, drum, lw0 * 1.25);
      rim(g, 0, -0.62, 0.78, 0.2, 0.12, PAL.stone, px, { seed: 7, inside: PAL.waterDeep });
      // posts, windlass, rope and bucket
      for (const x0 of [-0.58, 0.58]) post(g, x0, -0.55, -1.5, 0.06, x0 > 0 ? shade(PAL.wood2, 0.1) : PAL.wood2, px, { cap: 'none', seed: (x0 * 9) | 0, contactA: 0 });
      const roll = rect(-0.58, -1.25, 1.16, 0.11, 11, 0.004); fill(g, roll, PAL.wood); stroke(g, roll, lw0);
      const rope = rect(-0.14, -1.25, 0.28, 0.12, 12, 0.004); fill(g, rope, PAL.wheat); stroke(g, rope, lw0 * 0.7);
      stroke(g, marks([[0.58, -1.18, 0.72, -1.18], [0.72, -1.18, 0.72, -1.04]]), lw0 * 1.4, PAL.goldDark);
      stroke(g, marks([[0, -1.12, 0, -0.8]]), Math.max(px, 0.03), PAL.wheat);
      box3(g, 0, -0.62, 0.24, 0.22, 0.1, PAL.wood, px, { seed: 13 });
      // a shingled gable roof: the lit plane and the shaded gable end with its thickness
      const gab = wpoly([[0, -2.02], [0.82, -1.46], [0.98, -1.56], [0.18, -2.08]], 14, 0.006); inked(g, gab, sideC(PAL.roofRed, 0.4), lw0);
      const plane = wpoly([[-0.86, -1.46], [0.82, -1.46], [0, -2.02]], 15, 0.006); fill(g, plane, PAL.roofRed);
      g.save(); g.clip(plane); const sh = []; for (const y of [-1.62, -1.78]) sh.push([-0.9, y, 0.9, y]); stroke(g, marks(sh), lw0 * 0.8, shade(PAL.roofRed, 0.4), 0.7); g.fillStyle = litC(PAL.roofRed, 0.2); g.fillRect(-0.9, -2.1, 0.5, 0.7); g.restore();
      stroke(g, plane, lw0 * 1.25);
      board(g, [[-0.9, -1.5], [0.86, -1.5], [0.86, -1.43], [-0.9, -1.43]], 0.04, shade(PAL.roofRed, 0.15), px, { seed: 16, grain: false });
      return {};
    }
    return {};
  });
}

// The rift's standing stones: each a cut block with a lit face, a shaded return, a chipped crown, a glowing carved rune
// and its own contact shadow, instead of soft lavender pebbles. Same sprite box as riftFrameSprite().
export function cfRiftFrame(top) {
  return sprite('cfriftframe', 6.4, top ? 2.4 : 4.8, (g, view, px) => {
    const lw0 = LW(px);
    const stones = top ? [[-2.4, 0, 0.9], [2.4, 0, 0.9], [-1.6, -1.2, 0.8], [1.6, -1.2, 0.8], [0, -1.6, 0.75]]
      : [[-2.1, 0, 1.05], [2.1, 0, 1.05], [-2.35, -1.6, 0.95], [2.35, -1.6, 0.95], [-1.65, -3.35, 0.85], [1.65, -3.35, 0.85], [0, -4.05, 0.8]];
    const col = mixHex(PAL.stone, PAL.lavender, 0.15);   // closer to the plain stone: it stays visible against the lawn at night
    stones.forEach(([x, y, k], i) => {
      const w = 0.3 * k, h = 1.12 * k, d = 0.15 * k, lean = (x > 0 ? 0.07 : -0.07) * k, sl = (i % 2 ? 1 : -1);
      if (y === 0) contact(g, x + 0.1, y, 0.5 * k, 0.12 * k, 0.36);
      else { g.fillStyle = alpha(theme.shadeCol || PAL.ink, 0.22); g.beginPath(); g.ellipse(x + 0.12, y + 0.04, 0.38 * k, 0.09 * k, 0, 0, TAU); g.fill(); }
      const yb = y + 0.02;
      // a tapered menhir with a slanted, broken crown (high on one shoulder), never a rounded headstone
      const tl = [x - w * 0.72 + lean, yb - h * (sl > 0 ? 0.8 : 1)], tm = [x + w * 0.05 + lean, yb - h * 0.9], tr = [x + w * 0.7 + lean, yb - h * (sl > 0 ? 1 : 0.74)];
      const front = [[x - w, yb], tl, tm, tr, [x + w, yb]];
      const side = [[x + w, yb], tr, [tr[0] + d, tr[1] + d * 0.4], [x + w + d, yb - d * 0.5]];
      const sp = wpoly(side, 10 + i, 0.006); fill(g, sp, sideC(col, 0.4)); stroke(g, sp, lw0);
      const crown = wpoly([tl, tm, tr, [tr[0] + d, tr[1] + d * 0.4], [tm[0] + d * 0.6, tm[1] - d * 0.3], [tl[0] + d * 0.5, tl[1] - d * 0.45]], 20 + i, 0.004);
      fill(g, crown, litC(col, 0.32)); stroke(g, crown, lw0 * 0.8);
      const fp = wpoly(front, 30 + i, 0.008); fill(g, fp, col);
      g.save(); g.clip(fp);
      g.fillStyle = litC(col, 0.22); g.beginPath(); g.moveTo(x - w * 1.1, yb - h * 1.1); g.lineTo(x - w * 0.1, yb - h * 1.1); g.lineTo(x - w * 0.7, yb); g.lineTo(x - w * 1.1, yb); g.fill();
      g.fillStyle = sideC(col, 0.16); g.fillRect(x + w * 0.45, yb - h * 1.1, w, h * 1.2);
      // weathered seams and a mossy foot
      stroke(g, marks([[x - w * 0.6, yb - h * 0.42, x + w * 0.1, yb - h * 0.46], [x + w * 0.2, yb - h * 0.7, x + w * 0.6, yb - h * 0.66]]), lw0 * 0.6, shade(col, 0.42), 0.5);
      g.fillStyle = alpha(PAL.moss, 0.8); g.beginPath(); g.ellipse(x - w * 0.3, yb - 0.02, w * 0.8, 0.07 * k, 0, 0, TAU); g.fill();
      g.restore();
      stroke(g, fp, lw0 * 1.25);
      // carved rune: a cut groove (dark) with lavender glow inside
      const rx = x + lean * 0.5, ry = yb - h * 0.55, rr = 0.11 * k;
      const rune = new Path2D(); rune.moveTo(rx, ry - rr * 1.3); rune.lineTo(rx, ry + rr * 1.1); rune.moveTo(rx - rr, ry - rr * 0.3); rune.lineTo(rx, ry - rr * 1.3); rune.lineTo(rx + rr, ry - rr * 0.3);
      stroke(g, rune, lw0 * 1.7, shade(col, 0.5), 0.9);
      stroke(g, rune, lw0 * 0.8, PAL.lavender, 0.95);
      g.fillStyle = alpha(PAL.lavender, 0.22); g.beginPath(); g.arc(rx, ry, rr * 2.2, 0, TAU); g.fill();
    });
    return {};
  });
}
