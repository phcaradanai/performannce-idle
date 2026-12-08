// Lantern Vale's standing things: the cottages, trees, hedges, fences, walls, bridge rails and props of the blueprint
// (town.js), added to the depth-sorted scene next to the player's own buildings. Everything shares the game's outline
// weight (contourWidth), palette tints, one warm light and a contact shadow, so a fence post and a keep read as drawn
// by the same hand. Sprites are cached by the art module; line work is drawn from the plan's data each frame, culled.
import { cam, Pc, inView } from './cam.js';
import { AX, AZ, frameLimits, overviewBounds } from './perspective.js';
import { PAL, alpha, mixHex, shade, tint, mulberry, TAU } from './util.js';
import * as A from './art.js';
import { contourWidth } from './contours.js';
import { equipped } from './cosmetics.js';
import { atm } from './atmos.js';
import * as T from './town.js';
import { collectLife } from './town-life.js';

// ---------------------------------------------------------------------------------------------- shared ink
// the line weight every piece here uses, in screen pixels at the current zoom (same rule the sprites are baked with)
const ink = (w = 1) => contourWidth(1 / Math.max(1, cam.ks), w) * Math.max(1, cam.ks);
const edge = (col) => alpha(mixHex(PAL.ink, shade(col, 0.4), 0.3), 0.66);
function groundShade(ctx, a, b, w, y) {
  const [ax, ay] = Pc(a[0], a[1], y), [bx, by] = Pc(b[0], b[1], y), k = cam.ks;
  ctx.strokeStyle = alpha(PAL.ink, 0.15); ctx.lineWidth = w * k; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax + 0.22 * k, ay + 0.1 * k); ctx.lineTo(bx + 0.22 * k, by + 0.1 * k); ctx.stroke();
}

// ---------------------------------------------------------------------------------------------- tree + sprite items
function treeKind(type) {
  const eq = equipped('tree');
  return eq === 'default' || type === 'pine' ? type : type === 'blossom' ? 'blossom' : eq === 'sakura' ? 'blossom' : eq;
}
function tree(ctx, t) {
  const [sx, sy] = Pc(t.x, t.z, t.y), kind = treeKind(t.type);
  A.blitTree(ctx, A.trunkSprite(kind, t.size, t.seed), A.canopySprite(kind, t.size, t.seed), sx, sy);
}

// ---------------------------------------------------------------------------------------------- lines: hedges, fences, walls, rails
function segmentsOf(line) {
  const out = [];
  for (let i = 0; i < line.pts.length - 1; i++) {
    const [a, b] = [line.pts[i], line.pts[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len / 2.3));
    for (let s = 0; s < n; s++) {
      const p = [a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n], q = [a[0] + (b[0] - a[0]) * (s + 1) / n, a[1] + (b[1] - a[1]) * (s + 1) / n];
      out.push({ a: p, b: q, get y() { return T.heightAt((this.a[0] + this.b[0]) / 2, (this.a[1] + this.b[1]) / 2); }, style: line.style, cap: s === 0 && i === 0 ? 'a' : s === n - 1 && i === line.pts.length - 2 ? 'b' : '', id: line.id + ':' + out.length });
    }
  }
  return out;
}
const plannedSegments = T.LINES.flatMap(segmentsOf);
let bridgePlan;
function bridgeSegments(roadZ) {
  const spans = T.bridgeSpans(roadZ);
  if (bridgePlan?.spans === spans) return bridgePlan.segments;
  const segments = spans.flatMap((b) => {
    const c = Math.cos(b.ang), s = Math.sin(b.ang), hl = b.len / 2, hw = b.wid / 2;
    return [-1, 1].map((e) => ({ a: [b.x - hl * c - e * hw * -s, b.z - hl * s - e * hw * c], b: [b.x + hl * c - e * hw * -s, b.z + hl * s - e * hw * c], y: 0.15 + T.heightAt(b.x, b.z), style: 'parapet', cap: 'ab', id: b.id + e }));
  });
  bridgePlan = { spans, segments };
  return segments;
}

function post(ctx, p, y, h, w, col) {
  const [x0, y0] = Pc(p[0], p[1], y), [x1, y1] = Pc(p[0], p[1], y + h), k = cam.ks;
  ctx.strokeStyle = edge(col); ctx.lineWidth = w * k + ink(1.1) * 1.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = alpha(tint(col, 0.45), 0.7); ctx.lineWidth = Math.max(0.8, w * k * 0.3); ctx.beginPath(); ctx.moveTo(x0 - w * k * 0.2, y0); ctx.lineTo(x1 - w * k * 0.2, y1); ctx.stroke();
}
function rail(ctx, a, b, y, col, w) {
  const [x0, y0] = Pc(a[0], a[1], y), [x1, y1] = Pc(b[0], b[1], y), k = cam.ks;
  ctx.lineCap = 'round';
  ctx.strokeStyle = edge(col); ctx.lineWidth = w * k + ink(1); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = alpha(tint(col, 0.4), 0.6); ctx.lineWidth = Math.max(0.7, w * k * 0.28); ctx.beginPath(); ctx.moveTo(x0, y0 - w * k * 0.24); ctx.lineTo(x1, y1 - w * k * 0.24); ctx.stroke();
}
function fence(ctx, s) {
  const h = s.style === 'rail' ? 0.62 : 0.82, col = PAL.wood2, y = s.y;
  groundShade(ctx, s.a, s.b, 0.34, y);
  post(ctx, s.a, y, h, 0.15, col);
  rail(ctx, s.a, s.b, y + h * 0.78, s.b ? col : col, 0.09);
  if (s.style !== 'rail') rail(ctx, s.a, s.b, y + h * 0.42, col, 0.09);
  post(ctx, s.b, y, h, 0.15, col);
}
// a wall or parapet: an extruded block drawn with its viewer-facing sides, a lit coping and a contact shadow
function wall(ctx, s) {
  const parapet = s.style === 'parapet', h = parapet ? 0.62 : 0.95, t = parapet ? 0.3 : 0.5, y = s.y;
  const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], len = Math.hypot(dx, dz) || 1, nx = -dz / len, nz = dx / len;
  const base = parapet ? mixHex(PAL.stone, PAL.wood2, 0.3) : PAL.stone;
  const c = (p, o, yy) => Pc(p[0] + nx * t * o, p[1] + nz * t * o, y + yy);
  const quad = (pts, fill, stroke) => {
    ctx.beginPath(); pts.forEach(([x, yv], i) => (i ? ctx.lineTo(x, yv) : ctx.moveTo(x, yv))); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = ink(1); ctx.stroke();
  };
  groundShade(ctx, s.a, s.b, t + 0.2, y);
  // the face toward the viewer (screen-down is −z/+x on the ground): pick the side whose normal points at the camera
  const front = (nx * AZ - nz * AX) > 0 ? 1 : -1;
  const g = ctx.createLinearGradient(0, c(s.a, front, h)[1], 0, c(s.a, front, 0)[1]);
  g.addColorStop(0, tint(base, 0.1)); g.addColorStop(1, shade(base, 0.24));
  quad([c(s.a, front, 0), c(s.b, front, 0), c(s.b, front, h), c(s.a, front, h)], g, edge(base));
  // stone courses
  ctx.strokeStyle = alpha(PAL.stoneDark, 0.3); ctx.lineWidth = Math.max(0.7, ink(0.6));
  for (let i = 1; i < 3; i++) { const yy = h * i / 3, [x0, y0] = c(s.a, front, yy), [x1, y1] = c(s.b, front, yy); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  // end caps where the wall stops
  for (const [p, cap] of [[s.a, 'a'], [s.b, 'b']]) if (s.cap.includes(cap)) quad([c(p, front, 0), c(p, -front, 0), c(p, -front, h), c(p, front, h)], shade(base, 0.14), edge(base));
  quad([c(s.a, 1, h), c(s.b, 1, h), c(s.b, -1, h), c(s.a, -1, h)], tint(base, 0.3), edge(base));
}
// hedges: a row of soft shrubs from the game's own shrub sprite, so a hedge is the same drawing as a bush
function hedge(ctx, s) {
  const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), n = Math.max(2, Math.round(len / 0.75));
  const kind = s.id.length % 2 ? 'moss' : 'grass3';
  for (let i = 0; i <= n; i++) {
    const f = i / n, x = s.a[0] + (s.b[0] - s.a[0]) * f, z = s.a[1] + (s.b[1] - s.a[1]) * f, [sx, sy] = Pc(x, z, s.y);
    A.blit(ctx, A.bushSprite((i * 7 + s.id.length * 3) % 40, kind), sx, sy, 0.78);
  }
}

// ---------------------------------------------------------------------------------------------- the harbour
// Each short section is projected through the pier's ground plan. Piles run from the water to the deck.
function pierSection(ctx, pier, a, b, night, light) {
  const k = cam.ks, w = pier.w / 2, last = b === 1;
  const q = (t, s, lift = 0) => {
    const { x, z, y } = T.pierPoint(pier, t, s * w);
    return Pc(x, z, y + lift);
  };
  const poly = (pts, fill) => {
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = edge(PAL.wood2); ctx.lineWidth = ink(0.85); ctx.stroke();
  };
  const dx = pier.b[0] - pier.a[0], dz = pier.b[1] - pier.a[1];
  const front = (-dz * AZ - dx * AX) > 0 ? 1 : -1;
  const pile = (t, side) => {
    const { x, z, y } = T.pierPoint(pier, t, w * side * 0.86);
    if (T.overWater(x, z)) {
      const [sx, sy] = Pc(x, z, 0);
      ctx.strokeStyle = alpha(PAL.waterLight || PAL.cream, 0.37); ctx.lineWidth = ink(0.62);
      ctx.beginPath(); ctx.ellipse(sx, sy, k * 0.21, k * 0.08, 0, 0, TAU); ctx.stroke();
    }
    post(ctx, [x, z], 0, y + 0.17, 0.14, shade(PAL.wood2, side === front ? 0.25 : 0.36));
  };
  const supports = last ? [a, b] : [a];
  supports.forEach(t => pile(t, -front));
  poly([q(a, front), q(b, front), q(b, front, -0.20), q(a, front, -0.13)], shade(PAL.wood2, 0.27));
  if (last) poly([q(b, -1), q(b, 1), q(b, 1, -0.2), q(b, -1, -0.2)], shade(PAL.wood2, 0.34));
  const [sx, sy] = q(a, -front), [ex, ey] = q(b, front);
  const boards = ctx.createLinearGradient(sx, sy, ex, ey);
  const oak = mixHex(PAL.wood, PAL.wheat, 0.29);
  boards.addColorStop(0, tint(oak, 0.23)); boards.addColorStop(1, shade(oak, 0.1));
  poly([q(a, 1), q(b, 1), q(b, -1), q(a, -1)], boards);
  for (let i = 1; i < 5; i++) {
    const t = a + (b - a) * i / 5, [x0, y0] = q(t, 1), [x1, y1] = q(t, -1);
    ctx.strokeStyle = alpha(PAL.woodDark, i % 2 ? 0.30 : 0.24); ctx.lineWidth = ink(0.57);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  supports.forEach(t => pile(t, front));
  if (pier.lamp && last) {
    const [lx, ly] = q(0.97, -front * 0.72);
    const s = A.propSprite('lamp'), scale = 0.68;
    A.blit(ctx, s, lx, ly, scale);
    if (s.meta.emitter && night > 0.2) {
      const [ox, oy] = s.meta.emitter;
      light(lx + ox * k * scale, ly + oy * k * scale, k * 1.7, PAL.emberHot, (night - 0.2) * 0.77, 0.84);
    }
  }
}
// boats: a hull of the town's own wood and trim colours, bobbing on the real-time clock so it never speeds up with the game
function boat(ctx, b, t) {
  const sway = Math.sin(atm.t * 1.15 + b.x) * 0.05, drift = b.dx ? Math.sin(atm.t * 0.045 + b.x * 0.3) : 0;
  const x = b.x + (b.dx || 0) * drift, z = b.z + (b.dz || 0) * drift, [sx, sy0] = Pc(x, z, 0), k = cam.ks, sy = sy0 + sway * k;
  const dir = b.dx ? Math.sign(b.dx * Math.cos(atm.t * 0.045 + b.x * 0.3)) || 1 : 1, hull = mixHex(PAL.wood, PAL[b.hue] || PAL.roofRed, 0.3), L = b.kind === 'sail' ? 1.5 : 1.0;
  ctx.save(); ctx.translate(sx, sy); ctx.scale(dir, 1);
  ctx.fillStyle = alpha(PAL.waterDeep, 0.25); ctx.beginPath(); ctx.ellipse(0.1 * k, 0.1 * k, L * k * 1.05, 0.3 * k, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = alpha(PAL.cream, 0.55); ctx.beginPath(); ctx.ellipse(-0.1 * k, 0.02 * k, L * k * 1.12, 0.2 * k, 0, 0, TAU); ctx.fill();
  const body = new Path2D(); body.moveTo(-L * k, -0.28 * k); body.quadraticCurveTo(-L * 0.7 * k, 0.16 * k, 0, 0.18 * k); body.quadraticCurveTo(L * 0.8 * k, 0.12 * k, L * 1.1 * k, -0.38 * k); body.quadraticCurveTo(0, -0.2 * k, -L * k, -0.28 * k);
  ctx.fillStyle = hull; ctx.fill(body); ctx.strokeStyle = edge(hull); ctx.lineWidth = ink(1); ctx.stroke(body);
  ctx.strokeStyle = tint(hull, 0.35); ctx.lineWidth = Math.max(1, k * 0.05); ctx.beginPath(); ctx.moveTo(-L * 0.9 * k, -0.25 * k); ctx.quadraticCurveTo(0, -0.17 * k, L * 1.0 * k, -0.35 * k); ctx.stroke();
  if (b.kind === 'sail') {
    ctx.strokeStyle = edge(PAL.woodDark); ctx.lineWidth = ink(1) + k * 0.05; ctx.beginPath(); ctx.moveTo(0.1 * k, -0.2 * k); ctx.lineTo(0.1 * k, -2.4 * k); ctx.stroke();
    const sail = new Path2D(); sail.moveTo(0.18 * k, -2.3 * k); sail.quadraticCurveTo(1.15 * k, -1.4 * k, 0.9 * k, -0.45 * k); sail.lineTo(0.18 * k, -0.5 * k); sail.closePath();
    ctx.fillStyle = PAL.cream; ctx.fill(sail); ctx.strokeStyle = edge(PAL.cream); ctx.lineWidth = ink(1); ctx.stroke(sail);
    ctx.fillStyle = PAL[b.hue] || PAL.roofRed; ctx.beginPath(); ctx.moveTo(0.1 * k, -2.4 * k); ctx.lineTo(-0.55 * k, -2.25 * k); ctx.lineTo(0.1 * k, -2.1 * k); ctx.fill();
  } else {
    ctx.strokeStyle = edge(PAL.woodDark); ctx.lineWidth = ink(1) + k * 0.04; ctx.beginPath(); ctx.moveTo(-0.1 * k, -0.1 * k); ctx.lineTo(-0.6 * k, 0.22 * k); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------- props
// a bench: two planked legs, a seat and a back, built from the same posts and rails as the fences
function bench(ctx, p) {
  const y = p.y || 0, a = [p.x - 0.62, p.z], b = [p.x + 0.62, p.z], col = PAL.wood2, k = cam.ks;
  ctx.fillStyle = alpha(PAL.ink, 0.15); ctx.beginPath(); ctx.ellipse(Pc(p.x, p.z, y)[0] + 0.2 * k, Pc(p.x, p.z, y)[1] + 0.06 * k, 0.8 * k, 0.28 * k, 0.1, 0, TAU); ctx.fill();
  rail(ctx, [a[0], a[1] + 0.2], [b[0], b[1] + 0.2], y + 0.78, col, 0.1);          // the back
  post(ctx, [a[0] + 0.06, a[1] + 0.12], y, 0.44, 0.1, PAL.woodDark); post(ctx, [b[0] - 0.06, b[1] + 0.12], y, 0.44, 0.1, PAL.woodDark);
  rail(ctx, a, b, y + 0.44, mixHex(col, PAL.wheat, 0.2), 0.26);                  // the seat
  post(ctx, [a[0] + 0.06, a[1] - 0.12], y, 0.4, 0.1, PAL.woodDark); post(ctx, [b[0] - 0.06, b[1] - 0.12], y, 0.4, 0.1, PAL.woodDark);
}
// the practice yard: a straw dummy on a post and an archery butt, drawn like the fences (same ink, same shadow)
function dummy(ctx, p) {
  const y = p.y || 0, k = cam.ks, [sx, sy] = Pc(p.x, p.z, y);
  ctx.fillStyle = alpha(PAL.ink, 0.15); ctx.beginPath(); ctx.ellipse(sx + 0.2 * k, sy + 0.05 * k, 0.5 * k, 0.17 * k, 0.1, 0, TAU); ctx.fill();
  post(ctx, [p.x, p.z], y, 1.15, 0.12, PAL.wood2);
  rail(ctx, [p.x - 0.42, p.z], [p.x + 0.42, p.z], y + 0.82, PAL.wood2, 0.09);
  const [bx, by] = Pc(p.x, p.z, y + 0.62), [hx, hy] = Pc(p.x, p.z, y + 1.2);
  ctx.fillStyle = mixHex(PAL.wheat, PAL.gold, 0.6); ctx.strokeStyle = edge(PAL.wood2); ctx.lineWidth = ink(1.4);   // straw a shade deeper than the sandy yard, with the same brown ink as the target, so it reads on the sand at night
  ctx.beginPath(); ctx.ellipse(bx, by, 0.3 * k, 0.4 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = mixHex(tint(PAL.wheat, 0.3), PAL.gold, 0.25); ctx.beginPath(); ctx.ellipse(hx, hy, 0.2 * k, 0.2 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = alpha(PAL.coral, 0.9); ctx.lineWidth = Math.max(1, 0.06 * k); ctx.beginPath(); ctx.moveTo(bx - 0.3 * k, by - 0.06 * k); ctx.lineTo(bx + 0.3 * k, by - 0.1 * k); ctx.stroke();   // a painted belt
}
function target(ctx, p) {
  const y = p.y || 0, k = cam.ks, [sx, sy] = Pc(p.x, p.z, y), [cx, cy] = Pc(p.x, p.z, y + 0.95);
  ctx.fillStyle = alpha(PAL.ink, 0.15); ctx.beginPath(); ctx.ellipse(sx + 0.2 * k, sy + 0.05 * k, 0.55 * k, 0.17 * k, 0.1, 0, TAU); ctx.fill();
  post(ctx, [p.x - 0.34, p.z], y, 0.62, 0.09, PAL.wood2); post(ctx, [p.x + 0.34, p.z], y, 0.62, 0.09, PAL.wood2);
  const rings = [[0.5, PAL.cream], [0.38, PAL.coral], [0.26, PAL.cream], [0.15, PAL.gold]];
  ctx.lineWidth = ink(1); ctx.strokeStyle = edge(PAL.wood2);
  rings.forEach(([r, c], i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(cx, cy, r * k, r * k * 0.92, 0, 0, TAU); ctx.fill(); if (!i) ctx.stroke(); });
}
function prop(ctx, p, night, light) {
  if (p.kind === 'bench') return bench(ctx, p);
  if (p.kind === 'dummy') return dummy(ctx, p);
  if (p.kind === 'target') return target(ctx, p);
  const [sx, sy] = Pc(p.x, p.z, p.y || 0), k = cam.ks;
  const s = A.propSprite(p.kind), scale = p.kind === 'lamp' ? 0.9 : 0.85;
  A.blit(ctx, s, sx, sy, scale);
  if (s.meta.emitter && night > 0.2) {
    const [ox, oy] = s.meta.emitter, u = k * scale;
    light(sx + ox * u, sy + oy * u, k * 1.65, PAL.emberHot, (night - 0.2) * 0.72, 0.84);
  }
}

// ---------------------------------------------------------------------------------------------- the collector
const homeKey = new Map();
export function collectTown({ add, solid, light, mine }, roadZ, night) {
  const vale = T.isVale();
  for (const t of T.planTrees(roadZ)) {
    if (!inView(t.x, t.z, 4, 6)) continue;
    add(t.x, t.z, (ctx) => tree(ctx, t), 0, solid(t, t.x, t.z, 2.3, 5.6));
  }
  for (const h of T.HOMES) {
    if (!T.lowland(h.z) || !inView(h.x, h.z, 5, 6)) continue;
    const y = T.heightAt(h.x, h.z);
    let key = homeKey.get(h.id); if (!key) homeKey.set(h.id, key = { id: h.id });
    add(h.x, h.z, (ctx) => {
      const seed = 300 + h.x * 3 + h.z | 0;
      const [sx, sy] = Pc(h.x, h.z, y), s = A.houseSprite({ style: h.style, roof: h.roof, wall: h.wall, seed, lvl: 1 });
      ctx.fillStyle = alpha(PAL.ink, 0.12); ctx.beginPath(); ctx.ellipse(sx + cam.ks * 0.3, sy + cam.ks * 0.1, cam.ks * 1.9, cam.ks * 0.62, 0.2, 0, TAU); ctx.fill();
      A.blit(ctx, s, sx, sy);
      const paintedWindows = A.paintHouseWindows(ctx, s, sx, sy, 1, night, seed, light);
      if (night > 0.2 && !paintedWindows) for (const [lx, ly] of s.meta.lights || []) light(sx + lx * cam.ks, sy + ly * cam.ks, cam.ks, PAL.emberHot, night * 0.49);
    }, 0, solid(key, h.x, h.z, 4.1, 5.6));
  }
  for (const s of vale ? plannedSegments.concat(bridgeSegments(roadZ)) : plannedSegments) {
    const mx = (s.a[0] + s.b[0]) / 2, mz = (s.a[1] + s.b[1]) / 2;
    if (!T.lowland(mz) || !T.lowland(s.a[1]) || !T.lowland(s.b[1]) || !inView(mx, mz, 4, 5)) continue;
    add(mx, mz, (ctx) => (s.style === 'hedge' ? hedge(ctx, s) : s.style === 'wall' || s.style === 'parapet' ? wall(ctx, s) : fence(ctx, s)), 0);
  }
  if (vale) for (const pier of T.PIERS) {
    const n = Math.max(2, Math.round(Math.hypot(pier.b[0] - pier.a[0], pier.b[1] - pier.a[1]) / 2));
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n, { x, z } = T.pierPoint(pier, (a + b) / 2);
      if (inView(x, z, 4, 5)) add(x, z, (ctx) => pierSection(ctx, pier, a, b, night, light), 0.2);
    }
  }
  if (vale) for (const b of T.BOATS) if (inView(b.x, b.z, 8, 6)) add(b.x, b.z, (ctx) => boat(ctx, b), 0.1);
  for (const p of T.PROPS) {
    if (!T.lowland(p.z) || !inView(p.x, p.z, 3, 5)) continue;
    if (mine && mine.some(([mx, mz]) => Math.hypot(mx - p.x, (mz - p.z) * 1.1) < 1.4)) continue;   // the player's own placement wins the spot
    add(p.x, p.z, (ctx) => prop(ctx, p, night, light), 0);
  }
  collectLife({ add, light }, night);
}

// the doors of the plan's own cottages, for the baked land's connectors
export const townDoors = () => T.HOMES.map((h) => { const [x, z] = T.doorOf(h.x, h.z); return [x, z, T.heightAt(h.x, h.z)]; });

// ---------------------------------------------------------------------------------------------- the Lab's blueprint
// The plan drawn over the scene (Lab only, bp=1): districts by layer, routes by class, yards, terrace heights, doors
// and the camera's pan envelope. It reads the same data the land and the dressing are built from.
export function drawBlueprint(ctx, roadZ) {
  const k = cam.ks, [ox, oy] = Pc(0, 0, 0), vp = (u, v) => [ox + u * k, oy + v * k];
  ctx.save(); ctx.lineJoin = 'round'; ctx.font = `600 ${Math.max(10, Math.min(14, k * 0.34))}px system-ui, sans-serif`; ctx.textAlign = 'center';
  const poly = (pts, y = 0) => { ctx.beginPath(); pts.forEach(([x, z], i) => { const [sx, sy] = Pc(x, z, y); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }); };
  const label = (txt, x, z, y = 0, col = '#fff') => { const [sx, sy] = Pc(x, z, y); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,30,50,.85)'; ctx.strokeText(txt, sx, sy); ctx.fillStyle = col; ctx.fillText(txt, sx, sy); };
  const layerCol = { far: '#b49cdc', middle: '#f0c060', near: '#5cc8c0' };
  for (const d of T.DISTRICTS) {
    poly([[d.x0, d.z0], [d.x1, d.z0], [d.x1, d.z1], [d.x0, d.z1]]); ctx.closePath();
    ctx.fillStyle = layerCol[d.layer] + '33'; ctx.fill(); ctx.strokeStyle = layerCol[d.layer]; ctx.lineWidth = 1.5; ctx.stroke();
    label(d.name, (d.x0 + d.x1) / 2, (d.z0 + d.z1) / 2, 0, layerCol[d.layer]);
  }
  for (const t of T.TERRACES) { poly(t.pts, t.h); ctx.closePath(); ctx.strokeStyle = '#ff9a7a'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]); label(t.id + ' · h ' + t.h, t.pts[0][0] + 6, t.pts[0][1] + 1.5, t.h, '#ffb59c'); }
  const cls = { street: '#ff8a8a', lane: '#ffd37a', path: '#ffffff' };
  for (const r of T.ROUTES) { const pts = T.sampleRoute(r, roadZ, 4); poly(pts, 0); ctx.strokeStyle = cls[r.cls] || '#fff'; ctx.lineWidth = 2; ctx.stroke(); const m = pts[Math.floor(pts.length / 2)]; label(r.id, m[0], m[1], 0, cls[r.cls]); }
  for (const s of T.STREAMS) { poly(T.sampleRoute(s, roadZ, 4)); ctx.strokeStyle = '#6ad0ff'; ctx.lineWidth = 2.5; ctx.stroke(); }
  for (const y of T.YARDS) { ctx.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, [sx, sy] = Pc(y.x + Math.cos(a) * y.rx, y.z + Math.sin(a) * y.rz, 0); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); } ctx.strokeStyle = '#9fe8a0'; ctx.lineWidth = 1.5; ctx.stroke(); label(y.id, y.x, y.z, 0, '#9fe8a0'); }
  ctx.fillStyle = '#fff';
  for (const [, x, z] of T.CANON) { const [dx, dz] = T.doorOf(x, z), [sx, sy] = Pc(dx, dz, 0); ctx.beginPath(); ctx.arc(sx, sy, 3, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#ffd37a';
  for (const h of T.HOMES) { const [dx, dz] = T.doorOf(h.x, h.z), [sx, sy] = Pc(dx, dz, T.heightAt(h.x, h.z)); ctx.beginPath(); ctx.arc(sx, sy, 3, 0, TAU); ctx.fill(); }
  for (const [n, v] of Object.entries(T.VIEWS)) { const [sx, sy] = Pc(v.x, v.z, 0); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx - 8, sy); ctx.lineTo(sx + 8, sy); ctx.moveTo(sx, sy - 8); ctx.lineTo(sx, sy + 8); ctx.stroke(); label(n, v.x, v.z + 0.9, 0, '#fff'); }
  for (const [box, col, name] of [[frameLimits, '#ff6ad0', 'pan envelope'], [overviewBounds, '#6affc8', 'overview']]) {
    const a = vp(box.left, box.top), b = vp(box.right, box.bottom);
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([10, 6]); ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.setLineDash([]);
    ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(name, a[0] + 8, a[1] + 16); ctx.textAlign = 'center';
  }
  ctx.restore();
}
