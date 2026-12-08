// Lantern Vale's ground: one cached canvas baked from the blueprint (town.js), painted in the projected view plane so
// raised terraces, cliff walls, bridges and ridges are drawn at their real heights. Everything that stands up (houses,
// trees, fences) is stood in the scene by town-dress.js; this file only lays the ground, water, relief and routes.
import { cam, Pc } from './cam.js';
import { AX, AZ, BX, BZ, LIFT, VIEWER } from './perspective.js';
import { PAL, alpha, mixHex, mulberry, shade, tint, TAU } from './util.js';
import * as T from './town.js';

const { UNIT, VRECT: VR } = T;
let canvas = null, key, last = null;
export const landCanvas = () => canvas;
// the window being baked: the whole land at a coarse unit, or one tile at the unit the camera needs. x/y are its cull
// rectangle in view units, so each painter can skip what the window cannot show without changing the random stream.
const B = { u0: VR.u0, v0: VR.v0, unit: UNIT, x0: VR.u0, y0: VR.v0, x1: VR.u1, y1: VR.v1 };
const tiles = new Map();
// bake cost, for the Lab and the checks (never saved)
export const townStats = { base: 0, baseMs: 0, tiles: 0, tileMs: 0, worstTileMs: 0, parts: {} };
export function invalidateTownLand() { key = undefined; last = null; tiles.clear(); T.invalidateTownCache(); }

// ---------------------------------------------------------------------------------------------- transforms
const ground = (g) => g.setTransform(B.unit * AX, B.unit * BX, B.unit * AZ, B.unit * BZ, -B.u0 * B.unit, -B.v0 * B.unit);
const view = (g) => g.setTransform(B.unit, 0, 0, B.unit, -B.u0 * B.unit, -B.v0 * B.unit);
const seen = (u0, v0, u1, v1) => u1 >= B.x0 && u0 <= B.x1 && v1 >= B.y0 && v0 <= B.y1;
// does a ground-space disc (and its height) touch the window?
const seenG = (x, z, r, h = 0) => { const [u, v] = T.toView(x, z, 0); return seen(u - r, v - r - h * LIFT, u + r, v + r); };
function seenPts(pts, h = 0, pad = 1) {
  let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9;
  for (const [x, z] of pts) { const [u, v] = T.toView(x, z, h); if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
  return seen(u0 - pad, v0 - pad - 3, u1 + pad, v1 + pad);
}
const vp = (x, z, y = 0) => T.toView(x, z, y);
// ground point -> pixel in the baked canvas (used by the game's own road painter)
export const bakePoint = (x, z, y = 0) => [(AX * x + AZ * z - B.u0) * B.unit, (BX * x + BZ * z - LIFT * y - B.v0) * B.unit];

function path(g, pts, close = true) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
}
// smooth closed blob outline in ground space
const blob = T.blobOutline;
function smoothClosed(g, pts) {
  g.beginPath();
  traceCurve(g, pts);
}
function traceCurve(target, pts) {
  const n = pts.length;
  target.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) {
    const [bx, bz] = pts[i], [dx, dz] = pts[(i + 1) % n];
    target.quadraticCurveTo(bx, bz, (bx + dx) / 2, (bz + dz) / 2);
  }
  target.closePath();
}
// the two edges of a ribbon of half-width hw around a polyline (ground space)
function ribbon(pts, hw, taper = 0) {
  const L = [], Rr = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const k = taper && (i === 0 || i === pts.length - 1) ? 1 - taper : 1;
    L.push([pts[i][0] - dz * hw * k, pts[i][1] + dx * hw * k]); Rr.push([pts[i][0] + dz * hw * k, pts[i][1] - dx * hw * k]);
  }
  return L.concat(Rr.reverse());
}
// split a sampled line wherever the terrace under it changes, so each chunk is painted at its own height
function chunks(pts) {
  const out = [];
  let cur = null, tid;
  for (const p of pts) {
    const t = T.terraceAt(p[0], p[1]), id = t ? t.id : null;
    if (!cur || id !== tid) {
      if (cur && cur.pts.length) cur.pts.push(p);   // overlap one point so the ribbon is continuous
      cur = { t, pts: [p] }; out.push(cur); tid = id;
    } else cur.pts.push(p);
  }
  return out.filter((c) => c.pts.length > 1);
}
const lift = (pts, h) => pts.map(([x, z]) => vp(x, z, h));

// ---------------------------------------------------------------------------------------------- palette
function colours() {
  const meadow = mixHex(PAL.grass, PAL.grassLight, 0.3), valley = mixHex(PAL.grass, PAL.grassLight, 0.5);
  const woods = mixHex(PAL.grass3, PAL.sage, 0.35), hills = mixHex(PAL.grass3, PAL.treePine, 0.3);
  const trail = mixHex(PAL.road, PAL.wheat, 0.24), verge = mixHex(PAL.grass3, PAL.dirt, 0.34);
  return {
    meadow, valley, woods, hills, trail, verge,
    paved: mixHex(trail, PAL.stone, 0.4), pavedEdge: mixHex(PAL.stone2, PAL.road2, 0.4),
    water: mixHex(PAL.water, PAL.waterDeep, 0.3), waterLight: mixHex(PAL.water, PAL.cream, 0.28),
    rock: mixHex(PAL.stone, PAL.stoneDark, 0.22), earth: mixHex(PAL.dirt, PAL.grass3, 0.42), slab: mixHex(PAL.stone, PAL.road, 0.5),
  };
}

// ---------------------------------------------------------------------------------------------- far land
// Shared in projected coordinates so a raised lawn and the ground around it receive the same broad light.
function landGradient(g, C) {
  const gradient = g.createLinearGradient(0, -48, 0, 70);
  const stops = [[0, mixHex(C.meadow, PAL.cream, 0.1)], [0.2, C.meadow], [0.42, C.valley], [0.58, mixHex(C.valley, C.meadow, 0.5)], [0.74, mixHex(C.meadow, C.woods, 0.55)], [1, C.hills]];
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  return gradient;
}
function paintBase(g, C, province) {
  view(g);
  g.fillStyle = landGradient(g, C); g.fillRect(VR.u0, VR.v0, VR.u1 - VR.u0, VR.v1 - VR.v0);
  ground(g);
  const r = mulberry(381);
  // broad tonal fields: they break the lawn into meadows and woods without adding detail
  for (let i = 0; i < 220; i++) {
    const x = -70 + r() * 230, z = -52 + r() * 120, a = 0.05 + r() * 0.09, rx = 2.5 + r() * 9, rz = 1.6 + r() * 4.6, rot = r() * 0.8;
    if (!seenG(x, z, rx + rz)) continue;
    g.fillStyle = alpha(i % 3 ? C.woods : PAL.grassLight, a);
    smoothClosed(g, blob(x, z, rx, rz, 100 + i, rot, 12, 0.18)); g.fill();
  }
  // the Rift end of the vale takes a cooler, mossier cast; the castle end stays warm
  const rg = g.createRadialGradient(97, -1, 4, 97, -1, 30);
  rg.addColorStop(0, alpha(mixHex(PAL.lavender, PAL.grass3, 0.55), 0.34)); rg.addColorStop(1, alpha(PAL.lavender, 0));
  g.fillStyle = rg; g.fillRect(60, -40, 80, 80);
  if (province !== 'vale') {
    // the province's own shore, sand or snow replaces the hills behind the road
    const bankColor = province === 'coast' ? C.water : mixHex(PAL.groundFar, PAL.grassLight, 0.48);
    const coast = Array.from({ length: 110 }, (_, i) => { const x = -70 + i * 2; return [x, 8.4 + Math.sin(x * 0.19) * 0.9 + Math.cos(x * 0.1)]; });
    for (const [inset, color] of [[-0.5, PAL.stone], [0.35, bankColor]]) {
      path(g, [...coast.map(([x, z]) => [x, z + inset]), [coast.at(-1)[0], 140], [coast[0][0], 140]]);
      g.fillStyle = color; g.fill();
    }
  }
}

// a soft crown with a trunk stub: the far land's trees (the town's own are real sprites)
function farTree(g, x, z, size, kind, haze) {
  const [u, v] = vp(x, z, 0), s = size;
  const col = kind === 'pine' ? PAL.treePine : kind === 'blossom' ? PAL.treeBlossom : kind === 'birch' ? PAL.treeBirch : PAL.treeOak;
  const body = mixHex(col, PAL.haze, haze);
  view(g);
  g.fillStyle = alpha(PAL.ink, 0.11); g.beginPath(); g.ellipse(u + 0.35 * s, v + 0.12 * s, 1.15 * s, 0.5 * s, 0.2, 0, TAU); g.fill();
  g.fillStyle = mixHex(PAL.woodDark, PAL.haze, haze * 0.8);
  g.fillRect(u - 0.08 * s, v - 0.7 * s, 0.16 * s, 0.7 * s);
  if (kind === 'pine') {
    for (let i = 0; i < 3; i++) {
      const w = (1.0 - i * 0.26) * s, y0 = v - (0.5 + i * 0.85) * s;
      g.beginPath(); g.moveTo(u - w, y0); g.lineTo(u, y0 - 1.25 * s); g.lineTo(u + w, y0); g.closePath();
      g.fillStyle = mixHex(shade(body, 0.14 - i * 0.03), tint(body, 0.06), i / 3); g.fill();
      g.strokeStyle = alpha(mixHex(PAL.ink, shade(body, 0.4), 0.3), 0.42 * (1 - haze * 0.8)); g.lineWidth = 0.045; g.stroke();
    }
    return;
  }
  const cy = v - 1.55 * s, line = alpha(mixHex(PAL.ink, shade(body, 0.4), 0.3), 0.5 * (1 - haze * 0.8));
  g.fillStyle = shade(body, 0.2); g.beginPath(); g.ellipse(u + 0.14 * s, cy + 0.2 * s, 1.18 * s, 1.0 * s, 0, 0, TAU); g.fill();
  g.fillStyle = body; g.beginPath(); g.ellipse(u, cy, 1.15 * s, 0.98 * s, 0, 0, TAU); g.fill();
  g.strokeStyle = line; g.lineWidth = 0.05; g.beginPath(); g.ellipse(u, cy, 1.15 * s, 0.98 * s, 0, 0, TAU); g.stroke();
  g.fillStyle = tint(body, 0.2); g.beginPath(); g.ellipse(u - 0.32 * s, cy - 0.3 * s, 0.62 * s, 0.46 * s, -0.4, 0, TAU); g.fill();
}

function paintMountains(g, C) {
  view(g);
  for (const range of T.RANGES) {
    const r = mulberry(range.seed * 977), pts = [], base = [];
    const xs = [];
    for (let x = -120; x <= 220; x += 2.6) xs.push(x);
    let peak = 0;
    const prof = xs.map((x, i) => {
      peak += (r() - 0.5) * 0.9; peak = Math.max(-0.9, Math.min(0.9, peak));
      const m = 0.55 + 0.45 * Math.sin(x * 0.043 + range.seed) * Math.sin(x * 0.017 + range.seed * 2) + 0.18 * peak + 0.12 * Math.sin(x * 0.19 + i);
      return Math.max(0.12, m) * range.h;
    });
    xs.forEach((x, i) => { pts.push(vp(x, range.z, prof[i])); base.push(vp(x, range.z, -3)); });
    const top = Math.min(...pts.map((p) => p[1])), bottom = Math.max(...base.map((p) => p[1]));
    if (bottom < B.y0 - 2 || top > B.y1 + 2) continue;
    const body = g.createLinearGradient(0, top, 0, bottom);
    const lit = mixHex(C.hills, PAL.haze, range.haze * 0.9), dark = mixHex(shade(C.hills, 0.12), PAL.haze, range.haze * 0.6);
    body.addColorStop(0, tint(lit, 0.1)); body.addColorStop(0.55, lit); body.addColorStop(1, dark);
    path(g, [...pts, ...base.reverse()]);
    g.fillStyle = body; g.fill();
    // facets: a shaded slope under every summit, a lit lip along the crest
    for (let i = 1; i < pts.length - 1; i++) {
      if (!(prof[i] > prof[i - 1] && prof[i] >= prof[i + 1])) continue;
      const [u, v] = pts[i], [ru, rv] = pts[i + 1], w = 2.2 + prof[i] * 0.22;
      g.beginPath(); g.moveTo(u, v); g.lineTo(ru + 0.8, rv + 0.4); g.lineTo(u + w * 0.35, v + prof[i] * 0.78); g.lineTo(u - w * 0.1, v + prof[i] * 0.9); g.closePath();
      g.fillStyle = alpha(mixHex(PAL.lavender, dark, 0.4), 0.2); g.fill();
      if (prof[i] > range.h * 0.8 && range.z > 70) {
        g.beginPath(); g.moveTo(u, v); g.lineTo(u + 1.4, v + 1.7); g.lineTo(u + 0.4, v + 1.45); g.lineTo(u - 0.2, v + 2); g.lineTo(u - 1.5, v + 1.6); g.closePath();
        g.fillStyle = alpha(PAL.cream, 0.55 * (1 - range.haze * 0.4)); g.fill();
      }
    }
    g.strokeStyle = alpha(mixHex(PAL.ink, PAL.haze, 0.55 + range.haze * 0.4), 0.2); g.lineWidth = 0.06; path(g, pts, false); g.stroke();
    // forest on the lower slopes: dabs of pine
    for (let i = 0; i < 260; i++) {
      const x = -100 + r() * 300, k = 0.1 + r() * 0.5, y = Math.max(0, Math.min(xs.length - 1, Math.round((x + 120) / 2.6))), ew = 0.6 + r() * 0.7, eh = 0.4 + r() * 0.5;
      const [u, v] = vp(x, range.z, prof[y] * (1 - k) * 0.3);
      if (!seen(u - 2, v - 2, u + 2, v + range.h)) continue;
      g.fillStyle = alpha(mixHex(PAL.treePine, PAL.haze, range.haze), 0.34);
      g.beginPath(); g.ellipse(u, v + k * range.h * 0.5, ew, eh, 0, 0, TAU); g.fill();
    }
  }
}

let farCache = null;
function farTrees(province) {
  if (farCache && farCache.province === province) return farCache.list;
  const r = mulberry(5522), list = [];
  for (let i = 0; i < 7200; i++) {
    const x = -90 + r() * 280, z = -40 + r() * 100, keep = r(), size = 0.55 + r() * 0.55, mixk = r();
    if (province !== 'vale' && z > 7) continue;
    if (x > -26 && x < 118 && z > -30 && z < 37) continue;
    const m = vp(x, z, 0);
    if (m[0] < VR.u0 - 2 || m[0] > VR.u1 + 2 || m[1] < VR.v0 - 2 || m[1] > VR.v1 + 4) continue;
    if (z < T.SHORE.z + 4 || T.inLake(x, z, 1)) continue;
    if (keep > (z > 36 ? 0.8 : x < -26 || x > 118 ? 0.6 : 0.3)) continue;
    list.push({ x, z, u: m[0], m: m[1], s: size, kind: z > 40 || x > 105 ? (mixk < 0.7 ? 'pine' : 'oak') : ['oak', 'birch', 'blossom', 'oak'][i & 3], haze: Math.min(0.55, Math.max(0, (z - 30) / 80)) });
  }
  list.sort((a, b) => a.m - b.m);
  farCache = { province, list };
  return list;
}
function paintFarTrees(g, C, province) {
  for (const t of farTrees(province)) {
    if (t.u < B.x0 - 3 || t.u > B.x1 + 3 || t.m < B.y0 - 3 || t.m > B.y1 + 6) continue;
    farTree(g, t.x, t.z, t.s, t.kind, t.haze);
  }
}

function paintShoreAndLake(g, C) {
  // the front shore: the meadow gives way to reeds, a sand lip and open water
  const z0 = T.SHORE.z, r = mulberry(777);
  const edge = [];
  for (let x = -100; x <= 210; x += 3) edge.push([x, T.shoreAt(x)]);
  ground(g);
  const far = [[-110, -130], [220, -130]];
  for (const [off, col] of [[1.1, mixHex(PAL.grass3, PAL.dirt, 0.5)], [0.35, mixHex(PAL.cream, PAL.wheat, 0.45)], [-0.25, C.waterLight], [-2.2, C.water]]) {
    path(g, [...edge.map(([x, z]) => [x, z + off]), ...far.slice().reverse()]);
    g.fillStyle = col; g.fill();
  }
  const sheen = g.createLinearGradient(0, z0 - 4, 0, -100);
  sheen.addColorStop(0, alpha(C.waterLight, 0.35)); sheen.addColorStop(0.5, alpha(C.water, 0)); sheen.addColorStop(1, alpha(PAL.waterDeep, 0.3));
  path(g, [...edge.map(([x, z]) => [x, z - 0.6]), [210, -130], [-100, -130]]); g.fillStyle = sheen; g.fill();
  for (let i = 0; i < 900; i++) {
    const x = -80 + r() * 270, z = z0 - 2.4 - r() * 70, a = 0.12 + r() * 0.12, w = 0.5 + r() * 1.3, hh = 0.05 + r() * 0.06;
    if (!seenG(x, z, 2)) continue;
    g.fillStyle = alpha(i % 2 ? PAL.cream : PAL.teal, a);
    g.fillRect(x, z, w, hh);
  }
  // reeds along the lip
  view(g);
  for (let i = 0; i < 260; i++) {
    const x = -70 + r() * 260, dz = 0.4 + r() * 0.8, h = 0.5 + r() * 0.5, mc = r();
    const [u, v] = vp(x, T.shoreAt(x) + dz, 0);
    if (!seen(u - 1, v - 2, u + 1, v + 1)) continue;
    g.strokeStyle = alpha(mixHex(PAL.moss, PAL.wheat, mc * 0.5), 0.8); g.lineWidth = 0.05;
    for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(u + k * 0.1, v); g.quadraticCurveTo(u + k * 0.14, v - h * 0.6, u + k * 0.26, v - h); g.stroke(); }
  }
}

// ---------------------------------------------------------------------------------------------- water
function paintIsles(g, C) {
  for (const isle of T.ISLES) {
    if (!seenG(isle.x, isle.z, Math.max(isle.rx, isle.rz) * 1.5, 1)) continue;
    const r = mulberry(isle.id.length * 77 + 5);
    ground(g);
    const out = blob(isle.x, isle.z, isle.rx, isle.rz, isle.id.length * 31 + 9, 0.1, 20, 0.14);
    const sc = (k) => out.map(([x, z]) => [isle.x + (x - isle.x) * k, isle.z + (z - isle.z) * k]);
    for (const [k, col] of [[1.2, alpha(C.waterLight, 0.8)], [1.1, mixHex(PAL.cream, PAL.wheat, 0.5)], [1.0, mixHex(C.meadow, PAL.grassLight, 0.3)], [0.78, mixHex(C.valley, PAL.grassLight, 0.25)]]) {
      smoothClosed(g, sc(k)); g.fillStyle = col; g.fill();
    }
    g.strokeStyle = alpha(shade(C.meadow, 0.3), 0.5); g.lineWidth = 0.05; smoothClosed(g, sc(1.0)); g.stroke();
    view(g);
    for (let i = 0; i < 16; i++) {   // reeds and tufts at the rim, a few stones
      const a = r() * TAU, rr = 1.02 + r() * 0.16, [u, v] = vp(isle.x + Math.cos(a) * isle.rx * rr, isle.z + Math.sin(a) * isle.rz * rr), h = 0.4 + r() * 0.4;
      g.strokeStyle = alpha(PAL.moss, 0.85); g.lineWidth = 0.05;
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(u + k * 0.09, v); g.quadraticCurveTo(u + k * 0.12, v - h * 0.6, u + k * 0.24, v - h); g.stroke(); }
    }
  }
}
function paintLake(g, C, lake) {
  if (!seenG(lake.x, lake.z, Math.max(lake.rx, lake.rz) * 1.3)) return;
  ground(g);
  const r = mulberry(lake.seed), rx = lake.rx, rz = lake.rz;
  const out = T.lakeOutline(lake);
  const scale = (k) => out.map(([x, z]) => [lake.x + (x - lake.x) * k, lake.z + (z - lake.z) * k]);
  for (const [k, col] of [[1.16, mixHex(C.meadow, PAL.grass3, 0.55)], [1.07, mixHex(PAL.cream, PAL.wheat, 0.5)], [1.02, C.waterLight], [1, C.water]]) {
    smoothClosed(g, scale(k)); g.fillStyle = col; g.fill();
  }
  const deep = g.createRadialGradient(lake.x - rx * 0.2, lake.z + rz * 0.2, 0.5, lake.x, lake.z, rx);
  deep.addColorStop(0, alpha(C.waterLight, 0.4)); deep.addColorStop(0.6, alpha(C.water, 0)); deep.addColorStop(1, alpha(PAL.waterDeep, 0.35));
  smoothClosed(g, scale(0.96)); g.fillStyle = deep; g.fill();
  g.save(); smoothClosed(g, scale(0.98)); g.clip();
  for (let i = 0; i < rx * rz * 2.2; i++) {
    g.fillStyle = alpha(i % 2 ? PAL.cream : PAL.teal, 0.2);
    g.fillRect(lake.x + (r() - 0.5) * 2 * rx, lake.z + (r() - 0.5) * 2 * rz, 0.3 + r() * 0.9, 0.04 + r() * 0.06);
  }
  g.restore();
  view(g);
  for (let i = 0; i < 7; i++) {   // lily pads
    const [u, v] = vp(lake.x + (r() - 0.5) * rx * 1.2, lake.z + (r() - 0.5) * rz * 1.1);
    g.fillStyle = alpha(PAL.moss, 0.8); g.beginPath(); g.ellipse(u, v, 0.34, 0.15, 0, 0.3, TAU - 0.2); g.fill();
    if (i % 3 === 0) { g.fillStyle = PAL.rose; g.beginPath(); g.arc(u + 0.05, v - 0.07, 0.07, 0, TAU); g.fill(); }
  }
  for (let i = 0; i < 18; i++) {   // reeds on the bank
    const j = r() * out.length, [x, z] = out[Math.floor(j)], [nx, nz] = out[(Math.floor(j) + 1) % out.length];
    const t = j % 1, [u, v] = vp(lake.x + (x + (nx - x) * t - lake.x) * 1.08, lake.z + (z + (nz - z) * t - lake.z) * 1.08), h = 0.45 + r() * 0.4;
    g.strokeStyle = alpha(PAL.moss, 0.85); g.lineWidth = 0.05;
    for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(u + k * 0.09, v); g.quadraticCurveTo(u + k * 0.12, v - h * 0.6, u + k * 0.24, v - h); g.stroke(); }
    g.fillStyle = PAL.wood2; g.fillRect(u + 0.2, v - h - 0.08, 0.05, 0.16);
  }
}

function paintStream(g, C, stream, roadZ) {
  const pts = T.sampleRoute(stream, roadZ, 8);
  if (!seenPts(pts, 0, 2)) return;
  view(g);
  // Once the brook enters a lake, the lake owns the water surface. Its rim still opens at the mouth.
  const outsideLakes = new Path2D();
  outsideLakes.rect(B.x0 - 2, B.y0 - 2, B.x1 - B.x0 + 4, B.y1 - B.y0 + 4);
  for (const lake of T.LAKES) {
    if (!seenG(lake.x, lake.z, Math.max(lake.rx, lake.rz) * 1.3)) continue;
    traceCurve(outsideLakes, lift(T.lakeOutline(lake), 0));
  }
  g.save(); g.clip(outsideLakes, 'evenodd');
  for (const c of chunks(pts)) {
    if (c.t) continue;
    const h = 0;
    const poly = ribbon(c.pts, stream.w * 0.5);
    view(g);
    const bank = lift(ribbon(c.pts, stream.w * 0.5 + 0.34), h);
    path(g, bank); g.fillStyle = mixHex(PAL.grass3, PAL.dirt, 0.5); g.fill();
    const wp = lift(poly, h);
    path(g, wp); g.fillStyle = C.water; g.fill();
    g.save(); path(g, wp); g.clip();
    g.strokeStyle = alpha(PAL.cream, 0.31); g.lineWidth = 0.052;
    for (let i = 0; i < c.pts.length - 1; i += 2) {
      const [u, v] = vp(c.pts[i][0], c.pts[i][1], h), [u2, v2] = vp(c.pts[i + 1][0], c.pts[i + 1][1], h);
      g.beginPath(); g.moveTo(u, v);
      g.quadraticCurveTo((u + u2) / 2 + 0.035, (v + v2) / 2 - 0.035, u2, v2); g.stroke();
    }
    g.restore();
  }
  g.restore();
}
function paintFalls(g, C, stream, roadZ) {
  const pts = T.sampleRoute(stream, roadZ, 8);
  if (!seenPts(pts, 0, 3)) return;
  // waterfalls where the brook drops over a terrace
  for (let i = 1; i < pts.length; i++) {
    const h0 = T.heightAt(...pts[i - 1]), h1 = T.heightAt(...pts[i]);
    if (Math.abs(h0 - h1) < 0.2) continue;
    const [x, z] = pts[i], hi = Math.max(h0, h1), lo = Math.min(h0, h1), w = stream.w * 0.5;
    view(g);
    const [ua, va] = vp(x - w * AX * 0.0, z, hi), [ub, vb] = vp(x, z, lo);
    const fall = g.createLinearGradient(0, va, 0, vb);
    fall.addColorStop(0, alpha(C.water, 0.95)); fall.addColorStop(0.5, alpha(PAL.cream, 0.8)); fall.addColorStop(1, alpha(C.waterLight, 0.9));
    g.fillStyle = fall; g.fillRect(ua - w * 0.5, va, w, vb - va + 0.05);
    g.fillStyle = alpha(PAL.cream, 0.7); g.beginPath(); g.ellipse(ub, vb + 0.08, w * 0.8, 0.14, 0, 0, TAU); g.fill();
  }
}

// ---------------------------------------------------------------------------------------------- terraces
function frontEdges(poly) {
  // an edge faces the viewer when its outward normal has a positive dot with the viewer's direction on the ground
  const area = poly.reduce((s, [x, z], i) => { const [x2, z2] = poly[(i + 1) % poly.length]; return s + (x * z2 - x2 * z); }, 0);
  const sgn = area > 0 ? 1 : -1, out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const nx = dz * sgn, nz = -dx * sgn, len = Math.hypot(nx, nz) || 1;
    if ((nx * VIEWER[0] + nz * VIEWER[1]) / len > 0.12) out.push({ a, b, lit: -nx / len });
  }
  return out;
}
function paintTerrace(g, C, ter, rng) {
  const h = ter.h, soft = ter.wall === 'earth';
  if (!seenPts(ter.pts, h, 2)) return;
  const top = ter.pts.map(([x, z]) => vp(x, z, h));
  // wall faces first
  view(g);
  for (const e of frontEdges(ter.pts)) {
    const A = vp(e.a[0], e.a[1], 0), B = vp(e.b[0], e.b[1], 0), A1 = vp(e.a[0], e.a[1], h), B1 = vp(e.b[0], e.b[1], h);
    const base = soft ? C.earth : C.rock;
    const lit = e.lit > 0.2;
    const grad = g.createLinearGradient(0, Math.min(A1[1], B1[1]), 0, Math.max(A[1], B[1]));
    grad.addColorStop(0, tint(base, lit ? 0.16 : 0.06)); grad.addColorStop(1, shade(base, soft ? (lit ? 0.14 : 0.2) : (lit ? 0.18 : 0.3)));
    path(g, [A, B, B1, A1]); g.fillStyle = grad; g.fill();
    g.save(); path(g, [A, B, B1, A1]); g.clip();
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (!soft) {
      g.strokeStyle = alpha(PAL.stoneDark, 0.34); g.lineWidth = 0.035;
      for (let k = 1; k < 4; k++) { const t = k / 4; g.beginPath(); g.moveTo(A[0] + (A1[0] - A[0]) * t, A[1] + (A1[1] - A[1]) * t); g.lineTo(B[0] + (B1[0] - B[0]) * t, B[1] + (B1[1] - B[1]) * t); g.stroke(); }
      for (let d = rng() * 0.6; d < len; d += 0.55 + rng() * 0.3) {
        const t = d / len, row = Math.floor(rng() * 4);
        g.beginPath(); g.moveTo(A[0] + (B[0] - A[0]) * t + (A1[0] - A[0]) * row / 4, A[1] + (B[1] - A[1]) * t + (A1[1] - A[1]) * row / 4);
        g.lineTo(A[0] + (B[0] - A[0]) * t + (A1[0] - A[0]) * (row + 1) / 4, A[1] + (B[1] - A[1]) * t + (A1[1] - A[1]) * (row + 1) / 4); g.stroke();
      }
    } else {
      for (let k = 0; k < len * 5; k++) {   // roots and tufts on an earth bank
        const t = rng(), y = rng();
        const px = A[0] + (B[0] - A[0]) * t + (A1[0] - A[0]) * y, py = A[1] + (B[1] - A[1]) * t + (A1[1] - A[1]) * y;
        g.fillStyle = alpha(rng() < 0.5 ? PAL.grass3 : shade(C.earth, 0.3), 0.4); g.beginPath(); g.ellipse(px, py, 0.14 + rng() * 0.12, 0.06 + rng() * 0.06, 0, 0, TAU); g.fill();
      }
      // strata: two softer seams along the bank, so a bank reads as layered earth and not as a flat dark band
      for (let k = 1; k < 3; k++) { const t = k / 3; g.strokeStyle = alpha(shade(C.earth, 0.34), 0.2); g.lineWidth = 0.05; g.beginPath(); g.moveTo(A[0] + (A1[0] - A[0]) * t, A[1] + (A1[1] - A[1]) * t); g.lineTo(B[0] + (B1[0] - B[0]) * t, B[1] + (B1[1] - B[1]) * t); g.stroke(); }
    }
    g.restore();
    // a turf overhang along the lip of an earth bank: scalloped, lit, hanging a little over the face
    if (soft) for (let d = 0; d < len; d += 0.3) {
      const t = d / len, px = A1[0] + (B1[0] - A1[0]) * t, py = A1[1] + (B1[1] - A1[1]) * t;
      g.fillStyle = alpha(mixHex(PAL.grass, PAL.grass3, 0.3 + rng() * 0.4), 0.96); g.beginPath(); g.ellipse(px, py + 0.07, 0.2, 0.15 + rng() * 0.06, 0, 0, TAU); g.fill();
    }
    // the lip: a lit stone coping or turf edge along the top
    g.strokeStyle = soft ? tint(PAL.grass, 0.25) : tint(PAL.stone, 0.4); g.lineWidth = soft ? 0.16 : 0.12;
    g.beginPath(); g.moveTo(A1[0], A1[1]); g.lineTo(B1[0], B1[1]); g.stroke();
    // contact shadow where the wall meets the lane below
    g.strokeStyle = alpha(mixHex(PAL.ink, PAL.grass3, 0.5), 0.2); g.lineWidth = 0.22;
    g.beginPath(); g.moveTo(A[0], A[1] + 0.12); g.lineTo(B[0], B[1] + 0.12); g.stroke();
  }
  // The bank faces and stairs show height. Keep the turf continuous with the surrounding palette.
  path(g, top); g.fillStyle = landGradient(g, C); g.fill();
  g.fillStyle = alpha(ter.top === 'orchard' ? C.woods : PAL.grassLight, 0.055); g.fill();
  g.save(); path(g, top); g.clip();
  for (let i = 0; i < 80; i++) {
    const c = ter.pts[Math.floor(rng() * ter.pts.length)], d = ter.pts[Math.floor(rng() * ter.pts.length)], t = rng();
    const [u, v] = vp(c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t, h), a = 0.035 + rng() * 0.045, ew = 1 + rng() * 3, eh = 0.5 + rng() * 1.2;
    if (!seen(u - ew, v - eh, u + ew, v + eh)) continue;
    g.fillStyle = alpha(i % 3 ? C.woods : PAL.grassLight, a); g.beginPath(); g.ellipse(u, v, ew, eh, 0, 0, TAU); g.fill();
  }
  g.restore();
}
function paintStairs(g, C, st, h) {
  if (!seenG(st.x, st.z, 3, h)) return;
  view(g);
  const w = st.w / 2, steps = 6, dz = 1.5;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps, t1 = (i + 1) / steps;
    const z0 = st.z - dz * 0.7 + dz * t0, z1 = st.z - dz * 0.7 + dz * t1, y1 = h * t1;
    const tread = [vp(st.x - w, z0, y1), vp(st.x + w, z0, y1), vp(st.x + w, z1, y1), vp(st.x - w, z1, y1)];
    const riser = [vp(st.x - w, z0, h * t0), vp(st.x + w, z0, h * t0), vp(st.x + w, z0, y1), vp(st.x - w, z0, y1)];
    path(g, riser); g.fillStyle = shade(C.paved, 0.28); g.fill();
    path(g, tread); g.fillStyle = tint(C.paved, 0.12 + 0.04 * i); g.fill();
    g.strokeStyle = alpha(PAL.stoneDark, 0.4); g.lineWidth = 0.035; path(g, tread); g.stroke();
  }
  for (const s of [-1, 1]) {   // stone cheeks beside the flight
    const a = vp(st.x + s * (w + 0.18), st.z - dz * 0.7, 0), b = vp(st.x + s * (w + 0.18), st.z + dz * 0.3, h), c = vp(st.x + s * (w + 0.18), st.z + dz * 0.3, h + 0.32), d = vp(st.x + s * (w + 0.18), st.z - dz * 0.7, 0.3);
    path(g, [a, b, c, d]); g.fillStyle = shade(C.rock, 0.12); g.fill(); g.strokeStyle = alpha(PAL.stoneDark, 0.45); g.lineWidth = 0.04; g.stroke();
  }
}

// ---------------------------------------------------------------------------------------------- routes, yards, fields
const SURFACES = (C) => ({ dirt: C.trail, cobble: C.slab, gravel: mixHex(C.trail, PAL.stone, 0.2) });
function cobbleFill(g, a, b, c, d, rng, h = 0) {
  for (let z = c; z < d; z += 0.34) for (let x = a + rng() * 0.5; x < b; x += 0.5 + rng() * 0.14) {
    g.fillStyle = alpha(rng() < 0.43 ? PAL.cream : PAL.stone2, 0.2 + rng() * 0.26);
    g.beginPath(); g.roundRect(x, z, 0.36 + rng() * 0.16, 0.22 + rng() * 0.05, 0.07); g.fill();
  }
}
function paintRoute(g, C, route, roadZ, onlyChunk) {
  const pts = T.sampleRoute(route, roadZ, 6), hw = route.w / 2, rng = mulberry(route.id.length * 131 + 7);
  if (!seenPts(pts, 0, 2)) return;
  const surf = SURFACES(C)[route.surface] || C.trail;
  for (const c of chunks(pts)) {
    if ((c.t?.id || null) !== onlyChunk) continue;
    const h = c.t?.h || 0;
    view(g);
    const mk = (poly) => lift(poly, h);
    // trodden verge, the surface, wheel ruts (dirt) or set stones (cobble) and a lit edge
    path(g, mk(ribbon(c.pts, hw + 0.2))); g.fillStyle = alpha(C.verge, 0.62); g.fill();
    path(g, mk(ribbon(c.pts, hw))); g.fillStyle = surf; g.fill();
    g.save(); path(g, mk(ribbon(c.pts, hw))); g.clip();
    if (route.surface === 'cobble') {
      for (let i = 0; i < c.pts.length - 1; i++) {
        const [x, z] = c.pts[i], [x2, z2] = c.pts[i + 1], n = Math.max(2, Math.round(Math.hypot(x2 - x, z2 - z) / 0.45));
        for (let k = 0; k < n; k++) {
          const t = k / n, px = x + (x2 - x) * t, pz = z + (z2 - z) * t, nx = -(z2 - z), nz = x2 - x, nl = Math.hypot(nx, nz) || 1;
          for (const o of [-0.62, -0.2, 0.2, 0.62]) {
            const [u, v] = vp(px + (nx / nl) * hw * o + (rng() - 0.5) * 0.15, pz + (nz / nl) * hw * o + (rng() - 0.5) * 0.15, h);
            g.fillStyle = alpha(rng() < 0.4 ? PAL.cream : PAL.stone2, 0.26 + rng() * 0.2);
            g.beginPath(); g.ellipse(u, v, 0.2, 0.1, -0.35, 0, TAU); g.fill();
          }
        }
      }
    } else {
      g.strokeStyle = alpha(PAL.road2, 0.28); g.lineWidth = 0.07;
      for (const o of [-0.34, 0.34]) {
        g.beginPath();
        c.pts.forEach(([x, z], i) => {
          const a = c.pts[Math.max(0, i - 1)], b = c.pts[Math.min(c.pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
          const [u, v] = vp(x - (dz / l) * hw * o, z + (dx / l) * hw * o, h); i ? g.lineTo(u, v) : g.moveTo(u, v);
        });
        g.stroke();
      }
    }
    g.restore();
    // pebbles and tufts on the verge keep the edge from reading as a ruled line
    for (let i = 0; i < c.pts.length; i += 2) {
      const [x, z] = c.pts[i], side = rng() < 0.5 ? -1 : 1, off = hw + 0.15 + rng() * 0.3;
      const [u, v] = vp(x + side * 0.2, z + side * off, h);
      g.fillStyle = alpha(rng() < 0.5 ? PAL.stone2 : PAL.grassLight, 0.5); g.fillRect(u, v, 0.06 + rng() * 0.07, 0.05);
    }
  }
}
function paintYard(g, C, yard, onlyChunk) {
  const t = T.terraceAt(yard.x, yard.z);
  if ((t?.id || null) !== onlyChunk) return;
  const h = t?.h || 0, rng = mulberry(yard.id.length * 53 + 3);
  if (!seenG(yard.x, yard.z, Math.max(yard.rx, yard.rz) * 1.2, h)) return;
  const surf = SURFACES(C)[yard.surface] || C.trail;
  const pts = blob(yard.x, yard.z, yard.rx, yard.rz, yard.id.length * 91 + 5, yard.rot, 26, 0.06);
  const mk = (p) => lift(p, h);
  view(g);
  path(g, mk(pts.map(([x, z]) => [yard.x + (x - yard.x) * 1.08, yard.z + (z - yard.z) * 1.12]))); g.fillStyle = alpha(C.verge, 0.62); g.fill();
  path(g, mk(pts)); g.fillStyle = surf; g.fill();
  g.save(); path(g, mk(pts)); g.clip();
  if (yard.surface === 'cobble') {
    // set stones in staggered courses: each a lit top over a darker seam, so a plaza reads as paving, not as bare earth
    const c = Math.cos(yard.rot), sn = Math.sin(yard.rot), at = (lx, lz) => [yard.x + lx * c - lz * sn, yard.z + lx * sn + lz * c];
    let row = 0;
    for (let lz = -yard.rz * 1.1; lz < yard.rz * 1.1; lz += 0.3, row++) {
      for (let lx = -yard.rx * 1.1 + (row % 2) * 0.25; lx < yard.rx * 1.1; lx += 0.5 + rng() * 0.1) {
        const [u, v] = vp(...at(lx, lz), h), sw = 0.4 + rng() * 0.08;
        if (!seen(u - 0.4, v - 0.2, u + 0.4, v + 0.2)) continue;
        g.fillStyle = alpha(shade(C.slab, 0.2), 0.55); g.beginPath(); g.roundRect(u - sw / 2, v - 0.11, sw, 0.2, 0.06); g.fill();
        g.fillStyle = alpha(rng() < 0.4 ? PAL.cream : tint(C.slab, 0.2 + rng() * 0.18), 0.55 + rng() * 0.2); g.beginPath(); g.roundRect(u - sw / 2 + 0.02, v - 0.12, sw - 0.05, 0.15, 0.05); g.fill();
      }
    }
  } else {
    const n = Math.round(yard.rx * yard.rz * 2.2);
    for (let i = 0; i < n; i++) {
      const a = rng() * TAU, rr = Math.sqrt(rng());
      const [u, v] = vp(yard.x + Math.cos(a) * yard.rx * rr, yard.z + Math.sin(a) * yard.rz * rr, h);
      g.fillStyle = alpha(rng() < 0.45 ? PAL.cream : PAL.stone2, 0.16); g.fillRect(u, v, 0.1 + rng() * 0.1, 0.05);
    }
  }
  if (yard.motif) paintMotif(g, C, yard, h);
  g.restore();
  g.strokeStyle = alpha(shade(C.slab, 0.34), yard.surface === 'cobble' ? 0.6 : 0.3); g.lineWidth = 0.06; path(g, mk(pts)); g.stroke();
}
// a plaza's laid pattern: rings of lighter and darker stone and rays between them, so an open court reads as a made place.
// lantern: the village green (gold at its heart); rune: the standing stones (lavender, worn)
function paintMotif(g, C, yard, h) {
  const c = Math.cos(yard.rot), sn = Math.sin(yard.rot), rune = yard.motif === 'rune';
  const at = (a, r) => { const lx = Math.cos(a) * yard.rx * r, lz = Math.sin(a) * yard.rz * r; return vp(yard.x + lx * c - lz * sn, yard.z + lx * sn + lz * c, h); };
  const ring = (r, w, col) => { g.beginPath(); for (let i = 0; i <= 48; i++) { const [u, v] = at(i / 48 * TAU, r); i ? g.lineTo(u, v) : g.moveTo(u, v); } g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  const dark = alpha(shade(rune ? PAL.lavender : C.slab, 0.3), rune ? 0.4 : 0.5), lit = alpha(tint(rune ? PAL.lavender : C.slab, 0.4), rune ? 0.55 : 0.7);
  for (const r of rune ? [0.7] : [0.8, 0.5]) { ring(r, 0.2, dark); ring(r, 0.09, lit); }
  const rays = rune ? 6 : 12;
  for (let i = 0; i < rays; i++) {
    const a = i / rays * TAU + (rune ? 0.3 : 0), [u0, v0] = at(a, rune ? 0.18 : 0.14), [u1, v1] = at(a, rune ? 0.64 : 0.74);
    g.strokeStyle = i % 2 && !rune ? lit : dark; g.lineWidth = i % 2 && !rune ? 0.1 : 0.16; g.beginPath(); g.moveTo(u0, v0); g.lineTo(u1, v1); g.stroke();
  }
  // the heart: a dark ring and a small gold lantern stone (rune: a pale glyph stone)
  const [cu, cv] = at(0, 0);
  g.fillStyle = alpha(shade(rune ? PAL.lavender : C.slab, 0.36), 0.7); g.beginPath(); g.ellipse(cu, cv, 0.56, 0.3, 0, 0, TAU); g.fill();
  g.fillStyle = rune ? alpha(PAL.lavender, 0.85) : alpha(PAL.gold, 0.85); g.beginPath(); g.ellipse(cu, cv - 0.02, 0.36, 0.19, 0, 0, TAU); g.fill();
  g.fillStyle = alpha(PAL.cream, 0.7); g.beginPath(); g.ellipse(cu - 0.08, cv - 0.07, 0.12, 0.06, 0, 0, TAU); g.fill();
}
function paintField(g, C, f) {
  const t = T.terraceAt(f.x, f.z), h = t?.h || 0, rng = mulberry(f.id.length * 71 + f.x | 0);
  if (!seenG(f.x, f.z, Math.max(f.w, f.d) * 0.8, h)) return;
  const c = Math.cos(f.rot), s = Math.sin(f.rot);
  const at = (lx, lz) => [f.x + lx * c - lz * s, f.z + lx * s + lz * c];
  const corners = [at(-f.w / 2, -f.d / 2), at(f.w / 2, -f.d / 2), at(f.w / 2, f.d / 2), at(-f.w / 2, f.d / 2)];
  view(g);
  if (f.kind === 'orchard') {
    path(g, lift(corners, h)); g.fillStyle = alpha(mixHex(C.meadow, PAL.grassLight, 0.4), 0.5); g.fill();
    return;
  }
  const soil = f.kind === 'paddock' ? mixHex(C.meadow, PAL.grassLight, 0.35) : mixHex(PAL.dirt, PAL.grass2, f.kind === 'wheat' ? 0.3 : 0.45);
  path(g, lift(corners.map(([x, z]) => [f.x + (x - f.x) * 1.04, f.z + (z - f.z) * 1.06]), h)); g.fillStyle = alpha(shade(PAL.dirt, 0.1), 0.8); g.fill();
  path(g, lift(corners, h)); g.fillStyle = soil; g.fill();
  g.save(); path(g, lift(corners, h)); g.clip();
  const rows = Math.max(3, Math.round(f.d / 0.62));
  for (let r = 0; r < rows; r++) {
    const lz = -f.d / 2 + (r + 0.5) * f.d / rows;
    if (f.kind !== 'paddock') {
      const [u0, v0] = vp(...at(-f.w / 2, lz), h), [u1, v1] = vp(...at(f.w / 2, lz), h);
      g.strokeStyle = alpha(PAL.woodDark, 0.22); g.lineWidth = 0.1; g.beginPath(); g.moveTo(u0, v0); g.lineTo(u1, v1); g.stroke();
    }
    for (let lx = -f.w / 2 + 0.2; lx < f.w / 2 - 0.1; lx += f.kind === 'pumpkins' ? 0.78 : f.kind === 'wheat' ? 0.2 : 0.36) {
      const [u, v] = vp(...at(lx + (rng() - 0.5) * 0.08, lz + (rng() - 0.5) * 0.12), h);
      if (!seen(u - 0.4, v - 0.6, u + 0.4, v + 0.2)) continue;
      if (f.kind === 'wheat') { g.strokeStyle = alpha(rng() < 0.5 ? PAL.wheat : PAL.wheat2, 0.9); g.lineWidth = 0.06; g.beginPath(); g.moveTo(u, v); g.lineTo(u + 0.02, v - 0.3 - rng() * 0.12); g.stroke(); g.fillStyle = PAL.wheatHead; g.fillRect(u - 0.03, v - 0.38, 0.07, 0.12); }
      else if (f.kind === 'pumpkins') { g.fillStyle = alpha(PAL.moss, 0.9); g.beginPath(); g.ellipse(u, v, 0.22, 0.1, 0, 0, TAU); g.fill(); g.fillStyle = PAL.ember; g.beginPath(); g.ellipse(u + 0.04, v - 0.07, 0.13, 0.1, 0, 0, TAU); g.fill(); g.fillStyle = alpha(PAL.cream, 0.6); g.beginPath(); g.ellipse(u, v - 0.1, 0.04, 0.03, 0, 0, TAU); g.fill(); }
      else if (f.kind === 'flowers') { g.fillStyle = alpha(PAL.sage, 0.9); g.beginPath(); g.ellipse(u, v, 0.14, 0.06, 0, 0, TAU); g.fill(); g.fillStyle = [PAL.rose, PAL.gold, PAL.lavender, PAL.cream, PAL.peach][(r * 3 + Math.round(lx * 2.5) + 60) % 5]; g.beginPath(); g.arc(u, v - 0.07, 0.065, 0, TAU); g.fill(); }
      else if (f.kind === 'herbs') { g.fillStyle = alpha(r % 2 ? PAL.sage : PAL.moss, 0.95); g.beginPath(); g.ellipse(u, v - 0.04, 0.16, 0.09, 0, 0, TAU); g.fill(); g.fillStyle = alpha(tint(PAL.sage, 0.3), 0.7); g.beginPath(); g.ellipse(u - 0.04, v - 0.08, 0.07, 0.04, 0, 0, TAU); g.fill(); }
      else if (f.kind === 'rows') { g.fillStyle = alpha(r % 2 ? PAL.moss : PAL.sage, 0.95); g.beginPath(); g.ellipse(u, v - 0.06, 0.2, 0.1, 0, 0, TAU); g.fill(); g.fillStyle = alpha(PAL.cream, 0.5); g.beginPath(); g.arc(u, v - 0.12, 0.03, 0, TAU); g.fill(); }
      else { g.fillStyle = alpha(PAL.dirt, 0.2); g.fillRect(u, v, 0.1, 0.04); }   // paddock: trampled turf flecks
    }
  }
  g.restore();
  g.strokeStyle = alpha(PAL.wood2, 0.5); g.lineWidth = 0.05; path(g, lift(corners, h)); g.stroke();
}

function paintBridge(g, C, b) {
  if (!seenG(b.x, b.z, 4)) return;
  // The deck, abutments and live parapets share the same span.
  view(g);
  const hl = b.len / 2, hw = b.wid / 2, c = Math.cos(b.ang), s = Math.sin(b.ang), y0 = T.heightAt(b.x, b.z);
  const at = (a, w, y = y0) => vp(b.x + a * c - w * s, b.z + a * s + w * c, y);
  const deckY = y0 + 0.15;
  const near = -s * VIEWER[0] + c * VIEWER[1] >= 0 ? hw : -hw;
  path(g, [at(-hl, -hw), at(hl, -hw), at(hl, hw), at(-hl, hw)]);
  g.fillStyle = alpha(mixHex(PAL.ink, PAL.water, 0.5), 0.3); g.fill();
  for (const e of [-1, 1]) {
    path(g, [at(e * hl, -hw - 0.1), at(e * hl + e * 0.5, -hw - 0.1), at(e * hl + e * 0.5, hw + 0.1), at(e * hl, hw + 0.1)]);
    g.fillStyle = C.paved; g.fill();
  }
  const decking = b.road ? mixHex(PAL.road, C.slab, 0.42) : mixHex(PAL.wood, PAL.road, 0.48);
  path(g, [at(-hl, near), at(hl, near), at(hl, near, deckY), at(-hl, near, deckY)]);
  g.fillStyle = shade(decking, 0.29); g.fill();
  path(g, [at(-hl, -hw, deckY), at(hl, -hw, deckY), at(hl, hw, deckY), at(-hl, hw, deckY)]);
  g.fillStyle = decking; g.fill();
  g.strokeStyle = alpha(shade(decking, 0.35), 0.54); g.lineWidth = 0.036; g.stroke();
  const count = Math.ceil(b.len / (b.road ? 0.57 : 0.31));
  g.beginPath();
  for (let i = 1; i < count; i++) {
    const across = -hl + i * b.len / count;
    g.moveTo(...at(across, -hw, deckY)); g.lineTo(...at(across, hw, deckY));
  }
  g.strokeStyle = alpha(shade(decking, 0.32), 0.40); g.stroke();
}

// ---------------------------------------------------------------------------------------------- the bake
const resolveZ = (p, roadZ) => T.resolvePoint(p, roadZ)[1];

// a stream's chunk that lies on this terrace is painted just after the terrace itself
function paintStreamOn(g, C, stream, roadZ, ter) {
  const pts = T.sampleRoute(stream, roadZ, 8).filter((p) => T.terraceAt(p[0], p[1])?.id === ter.id);
  if (pts.length < 2) return;
  const h = ter.h; view(g);
  path(g, lift(ribbon(pts, stream.w * 0.5 + 0.34), h)); g.fillStyle = mixHex(PAL.grass3, PAL.dirt, 0.5); g.fill();
  path(g, lift(ribbon(pts, stream.w * 0.5), h)); g.fillStyle = C.water; g.fill();
}

// everything the land is made of, painted into whichever window B describes
function paintAll(g, opts) {
  const { province, roadZ, road } = opts, vale = province === 'vale';
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const C = colours();
  let t = performance.now();
  const lap = (name) => { const n = performance.now(); townStats.parts[name] = (townStats.parts[name] || 0) + n - t; t = n; };
  paintBase(g, C, province); lap('base');
  if (vale) paintMountains(g, C); lap('mountains');
  if (vale || province !== 'coast') paintFarTrees(g, C, province); lap('farTrees');
  if (vale) { paintShoreAndLake(g, C); paintIsles(g, C); } lap('shore');
  // ground-level water, fields, yards, routes
  if (vale) for (const lake of T.LAKES) paintLake(g, C, lake);
  if (vale) for (const s of T.STREAMS) paintStream(g, C, s, roadZ);
  lap('water');
  const groundPass = (chunk) => {
    for (const f of T.FIELDS) if ((T.terraceAt(f.x, f.z)?.id || null) === chunk && (vale || f.z < 7)) paintField(g, C, f);
    for (const rt of T.ROUTES) if (vale || rt.pts.every((p) => resolveZ(p, roadZ) < 7)) paintRoute(g, C, rt, roadZ, chunk);
    for (const y of T.YARDS) if (vale || y.z < 7) paintYard(g, C, y, chunk);
  };
  groundPass(null); lap('ground');
  if (vale) {
    const sorted = [...T.TERRACES].sort((a, b) => (BX * a.pts[0][0] + BZ * a.pts[0][1]) - (BX * b.pts[0][0] + BZ * b.pts[0][1]));
    for (const ter of sorted) {
      paintTerrace(g, C, ter, mulberry(ter.id.length * 17 + 9));
      for (const s of T.STREAMS) paintStreamOn(g, C, s, roadZ, ter);
      groundPass(ter.id);
    }
    for (const st of T.STAIRS) { const ter = T.terraceAt(st.x, st.z + 1.2); if (ter) paintStairs(g, C, st, ter.h); }
    for (const s of T.STREAMS) paintFalls(g, C, s, roadZ);
  }
  lap('terraces');
  // the main road is drawn by the game's road painter (it follows the player's road style and cosmetics)
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  road(g, B.unit);
  g.restore(); lap('road');
  if (vale) for (const b of T.bridgeSpans(roadZ)) paintBridge(g, C, b);
  // doors meet the lanes: paths from each building's door to the nearest street
  for (const [dx, dz, tx, tz, h = 0] of opts.connectorList) {
    if (!vale && (dz >= 7 || tz >= 7)) continue;     // the other provinces keep only the lowland: no doors beyond the road
    if (!seenPts([[dx, dz], [tx, tz]], h, 2)) continue;
    view(g);
    const [a, b, c] = [vp(dx, dz, h), vp((dx + tx) / 2 + 0.25, (dz + tz) / 2, h), vp(tx, tz, h)];
    for (const [w, col] of [[0.98, alpha(C.verge, 0.6)], [0.7, C.trail]]) {
      g.lineWidth = w; g.strokeStyle = col;
      g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(b[0], b[1], c[0], c[1]); g.stroke();
    }
  }
  // atmosphere: the far land is hazier and cooler (only the far ranges, never the town), the near shore a touch richer
  view(g);
  const hz = Math.min(B.y1, VR.v0 + 22);
  if (B.y0 < hz) {
    const haze = g.createLinearGradient(0, VR.v0, 0, VR.v0 + 22);
    haze.addColorStop(0, alpha(PAL.haze, 0.34)); haze.addColorStop(1, alpha(PAL.haze, 0));
    g.fillStyle = haze; g.fillRect(B.x0 - 1, VR.v0, B.x1 - B.x0 + 2, 22);
  }
  if (B.y1 > VR.v1 - 30) {
    const warm = g.createLinearGradient(0, VR.v1 - 30, 0, VR.v1);
    warm.addColorStop(0, alpha(PAL.grass3, 0)); warm.addColorStop(1, alpha(PAL.grass3, 0.16));
    g.fillStyle = warm; g.fillRect(B.x0 - 1, VR.v1 - 30, B.x1 - B.x0 + 2, 30);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}

export function buildTownLand(stamp, opts) {
  if (stamp === key && canvas) return;
  key = stamp; tiles.clear();
  last = { ...opts, connectorList: opts.connectors() };
  canvas ||= document.createElement('canvas');
  canvas.width = Math.ceil((VR.u1 - VR.u0) * UNIT); canvas.height = Math.ceil((VR.v1 - VR.v0) * UNIT);
  Object.assign(B, { u0: VR.u0, v0: VR.v0, unit: UNIT, x0: VR.u0, y0: VR.v0, x1: VR.u1, y1: VR.v1 });
  const t0 = performance.now();
  paintAll(canvas.getContext('2d'), last);
  townStats.base++; townStats.baseMs += performance.now() - t0;
}

// ---------------------------------------------------------------------------------------------- sharp tiles
// The whole land is cached once at a coarse unit, enough for the overview. Closer in, the visible part of the land is
// baked again as tiles at the unit the camera needs (a few at a time, nearest the centre first), so ground, lanes and
// fields are as crisp as the buildings standing on them. The coarse land shows through until a tile is ready.
const LEVELS = [24, 32, 48, 64];
const TS = 8, MARGIN = 0.4, MAX_TILES = 64;
let tick = 0, visibleTilePending = false;
function bakeTile(tile) {
  const c = tile.canvas || (tile.canvas = document.createElement('canvas'));
  const span = TS + MARGIN * 2;
  c.width = Math.ceil(span * tile.unit); c.height = Math.ceil(span * tile.unit);
  const saved = { ...B };
  Object.assign(B, { u0: tile.u0 - MARGIN, v0: tile.v0 - MARGIN, unit: tile.unit, x0: tile.u0 - MARGIN, y0: tile.v0 - MARGIN, x1: tile.u0 + TS + MARGIN, y1: tile.v0 + TS + MARGIN });
  const t0 = performance.now();
  paintAll(c.getContext('2d'), last);
  const ms = performance.now() - t0;
  townStats.tiles++; townStats.tileMs += ms; townStats.worstTileMs = Math.max(townStats.worstTileMs, ms);
  Object.assign(B, saved);
  tile.ready = true;
}

// paints the cached land with pure scale and offset: its pixels are already in the view plane
export function paintTownLand(ctx, zoom = 1) {
  visibleTilePending = false;
  if (!canvas) return;
  const [ox, oy] = Pc(0, 0, 0), ks = cam.ks, s = ks / UNIT;
  ctx.fillStyle = PAL.grass3; ctx.fillRect(0, 0, cam.W, cam.H);
  ctx.imageSmoothingQuality = 'high';
  // the view plane's origin is the ground origin, so the canvas corner sits (u0, v0) view units from it
  ctx.drawImage(canvas, ox + VR.u0 * ks, oy + VR.v0 * ks, canvas.width * s, canvas.height * s);
  const need = ks * (cam.dpr || 1) * zoom;
  if (need < UNIT * 1.5 || !last) return;
  const unit = LEVELS.find((u) => u >= need * 0.9) || LEVELS.at(-1);
  // the view-plane rectangle on screen (the focus transform has already been applied to ctx, so screen is cam.W x cam.H)
  const um = -ox / ks, vm = -oy / ks, uM = (cam.W - ox) / ks, vM = (cam.H - oy) / ks;
  const t0 = Math.max(0, Math.floor((um - VR.u0 - MARGIN) / TS)), t1 = Math.floor((uM - VR.u0 + MARGIN) / TS);
  const r0 = Math.max(0, Math.floor((vm - VR.v0 - MARGIN) / TS)), r1 = Math.floor((vM - VR.v0 + MARGIN) / TS);
  // a window showing that many tiles is a wide view: the coarse land is enough there and re-baking would only thrash
  if ((t1 - t0 + 1) * (r1 - r0 + 1) > MAX_TILES * 0.88) return;
  const cx = (um + uM) / 2, cy = (vm + vM) / 2, want = [];
  tick++;
  for (let ty = r0; ty <= r1; ty++) for (let tx = t0; tx <= t1; tx++) {
    const id = unit + ':' + tx + ':' + ty;
    let tile = tiles.get(id);
    if (!tile) { tile = { id, unit, u0: VR.u0 + tx * TS, v0: VR.v0 + ty * TS, ready: false, canvas: null }; tiles.set(id, tile); }
    tile.used = tick;
    if (tile.ready) ctx.drawImage(tile.canvas, ox + (tile.u0 - MARGIN) * ks, oy + (tile.v0 - MARGIN) * ks, tile.canvas.width / unit * ks, tile.canvas.height / unit * ks);
    else want.push(tile);
  }
  visibleTilePending = want.length > 0;
  // bake the nearest missing tiles within a small time budget; the rest wait for the next frame
  want.sort((a, b) => Math.hypot(a.u0 + TS / 2 - cx, a.v0 + TS / 2 - cy) - Math.hypot(b.u0 + TS / 2 - cx, b.v0 + TS / 2 - cy));
  const t0ms = performance.now();
  for (const tile of want) { if (performance.now() - t0ms > 12) break; bakeTile(tile); }
  if (tiles.size > MAX_TILES) {
    for (const t of [...tiles.values()].sort((a, b) => a.used - b.used)) { if (tiles.size <= MAX_TILES) break; if (t.used !== tick) tiles.delete(t.id); }
  }
}
export const townTilesPending = () => visibleTilePending;
// what the baked land holds right now, in canvas pixels (4 bytes each): the whole-land canvas and the sharp tiles
export const townMemory = () => { let tilePx = 0; for (const t of tiles.values()) if (t.canvas) tilePx += t.canvas.width * t.canvas.height; return { landPx: canvas ? canvas.width * canvas.height : 0, tiles: tiles.size, tilePx }; };
