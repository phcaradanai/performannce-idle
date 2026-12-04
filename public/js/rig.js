// Rig: CORE DEFENDER's 2.5D model system (Living Ink). See docs/MODEL_BIBLE.md, "Rigged models".
//
// A model is plain data (public/js/models/*.js): a tree of parts, each a simple 3D primitive hung on a pivot, painted
// with named materials and moved by animation channels. Every frame the tree is posed, projected through a yaw/pitch
// camera, sorted by depth and drawn as flat cel-shaded, ink-outlined shapes, so it sits in the inked storybook world
// while still turning, bending and overlapping like a solid thing. The same objects are drawn in gameplay and edited
// live in the Visual Lab's model workspace (edits mutate the model; the next frame shows them).
//
// Coordinates: model units, x forward (direction of travel), y DOWN (canvas convention), z toward the viewer.
// The cameo contract puts the ground line at y = 0.6 with the body roughly within x -2..2.
//
// Part fields
//   id, parent       name and parent id (parents must come first)
//   at [x,y,z]       pivot in the parent's space            rot [rx,ry,rz]  rotation about the pivot (radians)
//   s  number|[x,y,z] scale                                   off [x,y,z]     shape offset from the pivot
//   kind             ball | capsule | cyl | cone | box | plate | mark | lamp | flame | puffs | sparkle | eye
//   mat              material id                              z               depth bias (+ draws later)
//   ball   r [rx,ry,rz]                         capsule  to [x,y,z], r0, r1 (a tapered limb from the pivot to `to`)
//   cyl    r, len, axis 'x'|'y'|'z', spokes n   cone     r, len (apex toward -y)
//   box    size [w,h,d]                         plate    pts [[x,y],...] closed shape in the local xy plane, smooth
//   mark   pts [[x,y],...] open stroke, w       lamp     r, glow (halo radius in r)
//   flame  w, h, heat                           puffs    n, r, rise, drift, rate     sparkle  n, r, spread, rate
//   eye    r (an eye with a pupil and catch-light that looks along the part's facing and blinks)
// Kits (js/models/kit.js): a part with "kit": "folk" instances a reusable assembly. "mats" maps the kit's $slots to this
//   model's materials, "clip" (or "clips": { modelClip: kitClip }) picks the kit's motion, "phase" offsets its clock,
//   and "over": { kitPartId: { ...fields } } adjusts single kit parts for this instance only. Kit parts are addressed
//   as "<instance>.<part>" (as parents, in clips, in the Lab).
// Material fields: base (#hex or PAL key), shade (optional), gloss 0..1, ink (false to skip), back (plate back face), alpha (caps),
//   glow (true: self-lit, no shadow)
// Clips: { name: { ch: { partId: { rz: ['sin', amp, hz, phase, bias] | ['spin', radPerSec] | ['keys', period, [[u,v],...]] } } } }
//   channel targets: x y z (pivot offset), rx ry rz, s (uniform scale), sx sy sz, vis (shown while > 0)
// drawRig(g, model, { t, clip, from, mix, yaw, pitch, tint, hide, ... }): `from` + `mix` ease between two clips' poses;
//   `tint` { matId: '#hex' } recolours materials for this draw, `hide` [partId] leaves parts (and their children) out
import { PAL, theme, themeGen, mixHex, alpha, H, clamp } from './util.js';
import { inkCol } from './inkwell.js';
import { VALLEY, OVERLOOK } from './artdir.js';
import { contourWidth } from './contours.js';
import { drawFire, fireCols } from './fire.js';
import KITS from './models/kit.js';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- 3x4 affine matrices [m00 m01 m02 m10 m11 m12 m20 m21 m22 tx ty tz]
const I = () => [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
function mul(A, B) {   // A·B (apply B first)
  return [
    A[0] * B[0] + A[1] * B[3] + A[2] * B[6], A[0] * B[1] + A[1] * B[4] + A[2] * B[7], A[0] * B[2] + A[1] * B[5] + A[2] * B[8],
    A[3] * B[0] + A[4] * B[3] + A[5] * B[6], A[3] * B[1] + A[4] * B[4] + A[5] * B[7], A[3] * B[2] + A[4] * B[5] + A[5] * B[8],
    A[6] * B[0] + A[7] * B[3] + A[8] * B[6], A[6] * B[1] + A[7] * B[4] + A[8] * B[7], A[6] * B[2] + A[7] * B[5] + A[8] * B[8],
    A[0] * B[9] + A[1] * B[10] + A[2] * B[11] + A[9], A[3] * B[9] + A[4] * B[10] + A[5] * B[11] + A[10], A[6] * B[9] + A[7] * B[10] + A[8] * B[11] + A[11],
  ];
}
const ap = (M, x, y, z) => [M[0] * x + M[1] * y + M[2] * z + M[9], M[3] * x + M[4] * y + M[5] * z + M[10], M[6] * x + M[7] * y + M[8] * z + M[11]];
const dirOf = (M, x, y, z) => [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, M[6] * x + M[7] * y + M[8] * z];
function rotM(rx, ry, rz) {   // Rx·Ry·Rz
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const Rz = [cz, -sz, 0, sz, cz, 0, 0, 0, 1, 0, 0, 0];
  const Ry = [cy, 0, -sy, 0, 1, 0, sy, 0, cy, 0, 0, 0];
  const Rx = [1, 0, 0, 0, cx, sx, 0, -sx, cx, 0, 0, 0];
  return mul(Rx, mul(Ry, Rz));
}
// the view: yaw turns the model so its front (+x) swings toward the viewer; pitch looks down from above
export function viewM(yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const Y = [cy, 0, -sy, 0, 1, 0, sy, 0, cy, 0, 0, 0];
  const P = [1, 0, 0, 0, cp, sp, 0, -sp, cp, 0, 0, 0];
  return mul(P, Y);
}

// ---------------------------------------------------------------- materials (resolved per palette generation)
const matCache = new WeakMap();
function resolveMats(model, tint) {
  const key = tint ? JSON.stringify(tint) : '';
  let c = matCache.get(model);
  if (c && c.gen === themeGen && c.rev === model._rev && c.key === key) return c.m;
  if (tint) {   // one model, many looks (a crowd's shirts): a small cache of tinted material sets per model
    c = matCache.get(model)?.tints?.get(key);
    if (c && c.gen === themeGen && c.rev === model._rev) return c.m;
  }
  const m = {}, src = tint ? Object.fromEntries(Object.entries(model.mats || {}).map(([id, d]) => [id, tint[id] ? { ...d, base: tint[id], shade: undefined } : d])) : model.mats || {};
  for (const [id, d] of Object.entries(src)) {
    const raw = d.base || '#cccccc', base = raw[0] === '#' ? H(raw, d.glow ? 0.03 : 0.08) : (PAL[raw] || '#cccccc');
    const shade = d.shade ? (d.shade[0] === '#' ? H(d.shade, 0.1) : PAL[d.shade]) : mixHex(base, mixHex(theme.shadeCol, '#2a2340', 0.35), 0.34);
    m[id] = { base, shade, lite: mixHex(base, '#fffdf4', 0.45), back: d.back ? (d.back[0] === '#' ? H(d.back, 0.08) : PAL[d.back]) : shade,
      gloss: d.gloss || 0, ink: d.ink !== false, glow: !!d.glow, alpha: d.alpha ?? 1 };
  }
  if (tint) {
    let base = matCache.get(model);
    if (!base) { resolveMats(model); base = matCache.get(model); }
    (base.tints ||= new Map()).set(key, { gen: themeGen, rev: model._rev, m });
    if (base.tints.size > 24) base.tints.delete(base.tints.keys().next().value);
    return m;
  }
  matCache.set(model, { gen: themeGen, rev: model._rev, key, m, tints: matCache.get(model)?.tints });
  return m;
}
export const touch = (model) => { model._rev = (model._rev || 0) + 1; };

// ---------------------------------------------------------------- animation
function chan(spec, t) {
  if (typeof spec === 'number') return spec;
  const [fn, a = 0, b = 1, c = 0, d = 0] = spec;
  if (fn === 'sin') return Math.sin((t * b + c) * TAU) * a + d;
  if (fn === 'spin') return t * a;
  if (fn === 'abs') return Math.abs(Math.sin((t * b + c) * TAU)) * a + d;   // a bounce
  if (fn === 'keys') {
    const keys = b, u = ((t / Math.max(0.01, a)) % 1 + 1) % 1;
    for (let i = 0; i < keys.length; i++) {
      const k0 = keys[i], k1 = keys[(i + 1) % keys.length], u1 = i + 1 < keys.length ? k1[0] : k1[0] + 1;
      if (u >= k0[0] && u < u1) { const f = (u - k0[0]) / Math.max(1e-4, u1 - k0[0]), e = f * f * (3 - 2 * f); return k0[1] + (k1[1] - k0[1]) * e; }
    }
    return keys[0]?.[1] || 0;
  }
  return 0;
}
// kits expanded into plain parts (cached until the model is edited: rig.touch)
const flatCache = new WeakMap();
export function flatParts(model) {
  let c = flatCache.get(model);
  if (c && c.rev === model._rev && c.n === model.parts.length) return c.parts;
  const parts = [];
  for (const p of model.parts) {
    if (!p.kit) { parts.push(p); continue; }
    parts.push({ ...p, kind: 'node' });
    const kit = KITS[p.kit];
    if (!kit) continue;
    for (const kp of kit.parts) {
      const q = { ...kp, ...(p.over?.[kp.id] || {}), id: p.id + '.' + kp.id, parent: kp.parent ? p.id + '.' + kp.parent : p.id, _kit: p.id, _inner: kp.id };
      if (typeof q.mat === 'string' && q.mat[0] === '$') q.mat = p.mats?.[q.mat.slice(1)] ?? q.mat.slice(1);
      if (q.group) q.group = p.id + '.' + q.group;   // a kit's groups belong to its instance
      if (p.hideParts?.includes(kp.id)) q.hide = true;
      parts.push(q);
    }
  }
  flatCache.set(model, { rev: model._rev, n: model.parts.length, parts });
  return parts;
}
function kitChannels(model, clip) {
  const out = {};
  for (const p of model.parts) {
    if (!p.kit || !KITS[p.kit]) continue;
    const name = p.clips?.[clip] ?? p.clip ?? clip, kc = KITS[p.kit].clips?.[name]?.ch;
    if (kc) for (const [id, ch] of Object.entries(kc)) out[p.id + '.' + id] = { ch, phase: p.phase || 0 };
  }
  return out;
}
// one part's channel values for a clip at time t ({ rz: 0.4, ... }), or null when the clip does not move it
function chVals(p, C, K, t) {
  const kc = K[p.id], mc = C[p.id];
  const ch = kc ? (mc ? { ...kc.ch, ...mc } : kc.ch) : mc;
  if (!ch) return null;
  const v = {};
  for (const k in ch) v[k] = chan(ch[k], kc && !(mc && k in mc) ? t + kc.phase : t);
  return v;
}
// the pose: every part's matrix in model space for clip `clip` at time t. With `from` and `mix` (0..1) the channels
// ease from clip `from` to `clip` (an event stepping between staged poses: a singer's phrases, a bow)
export function pose(model, t, clip, from, mix = 1) {
  const name = clip || model.clip, C = model.clips?.[name]?.ch || {}, K = kitChannels(model, name), out = new Map();
  const blend = from && from !== name && mix < 1, C0 = blend ? model.clips?.[from]?.ch || {} : null, K0 = blend ? kitChannels(model, from) : null;
  for (const p of flatParts(model)) {
    let ch = chVals(p, C, K, t);
    if (blend) {
      const a = chVals(p, C0, K0, t) || {}, b = ch || {}, m = {};
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        const z0 = k === 'vis' ? 1 : 0;
        m[k] = k === 'vis' ? (b[k] ?? z0) : (a[k] ?? z0) + ((b[k] ?? z0) - (a[k] ?? z0)) * mix;
      }
      ch = m;
    }
    const at = p.at || [0, 0, 0], r = p.rot || [0, 0, 0];
    let x = at[0], y = at[1], z = at[2], rx = r[0], ry = r[1], rz = r[2], s = p.s ?? 1, vis = 1;
    let sx = Array.isArray(s) ? s[0] : s, sy = Array.isArray(s) ? s[1] : s, sz = Array.isArray(s) ? s[2] : s;
    if (ch) {
      for (const k in ch) {
        const v = ch[k];
        if (k === 'x') x += v; else if (k === 'y') y += v; else if (k === 'z') z += v;
        else if (k === 'rx') rx += v; else if (k === 'ry') ry += v; else if (k === 'rz') rz += v;
        else if (k === 's') { sx *= 1 + v; sy *= 1 + v; sz *= 1 + v; }
        else if (k === 'sx') sx *= 1 + v; else if (k === 'sy') sy *= 1 + v; else if (k === 'sz') sz *= 1 + v;
        else if (k === 'vis') vis = v;
      }
    }
    let M = mul(rotM(rx, ry, rz), [sx, 0, 0, 0, sy, 0, 0, 0, sz, 0, 0, 0]);
    M[9] = x; M[10] = y; M[11] = z;
    const par = p.parent && out.get(p.parent);
    if (par) { M = mul(par.M, M); vis = Math.min(vis, par.vis); }
    out.set(p.id, { M, vis, p });
  }
  return out;
}

// ---------------------------------------------------------------- geometry
function hull(pts) {   // monotone chain on [x,y,...] points
  if (pts.length < 3) return pts;
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  up.pop(); lo.pop();
  return lo.concat(up);
}
const ringOf = (n) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU), Math.sin((i / n) * TAU)]);
const RING = ringOf(18), RING12 = ringOf(12), RING8 = ringOf(8);
// level of detail: a cylinder's rings need fewer points when the part is only a few pixels across
const ringFor = (px) => (px < 5 ? RING8 : px < 14 ? RING12 : RING);
// the exact outline of a projected ellipsoid (orthographic camera): the image of the unit sphere under the 2×3 map
// [W · diag(r)] is an ellipse with shape matrix P·Pᵀ. Returns [semi-major, semi-minor, angle].
function ellipseOf(W, r) {
  const a0 = W[0] * r[0], a1 = W[1] * r[1], a2 = W[2] * r[2], b0 = W[3] * r[0], b1 = W[4] * r[1], b2 = W[5] * r[2];
  const A = a0 * a0 + a1 * a1 + a2 * a2, C = b0 * b0 + b1 * b1 + b2 * b2, B = a0 * b0 + a1 * b1 + a2 * b2;
  const m = (A + C) / 2, d = Math.sqrt(((A - C) / 2) ** 2 + B * B);
  return [Math.sqrt(m + d), Math.sqrt(Math.max(0, m - d)), 0.5 * Math.atan2(2 * B, A - C)];
}
// the outline of a tapered capsule: two end circles joined by their outer tangents
function capsulePath(a, b, r0, r1) {
  const P = new Path2D(), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
  if (d <= Math.abs(r0 - r1) + 1e-6) { const [c, r] = r0 >= r1 ? [a, r0] : [b, r1]; P.arc(c[0], c[1], r, 0, TAU); return P; }
  const th = Math.atan2(dy, dx), ph = Math.acos(clamp((r0 - r1) / d, -1, 1));
  P.arc(a[0], a[1], r0, th + ph, th + TAU - ph);
  P.arc(b[0], b[1], r1, th - ph, th + ph);
  P.closePath();
  return P;
}
function polyPath(pts, smooth = true) {
  const P = new Path2D();
  if (!smooth || pts.length < 4) { pts.forEach((p, i) => (i ? P.lineTo(p[0], p[1]) : P.moveTo(p[0], p[1]))); P.closePath(); return P; }
  const n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const s = m(pts[n - 1], pts[0]); P.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const q = m(pts[i], pts[(i + 1) % n]); P.quadraticCurveTo(pts[i][0], pts[i][1], q[0], q[1]); }
  P.closePath();
  return P;
}
const scaleOf = (M) => (Math.hypot(M[0], M[3], M[6]) + Math.hypot(M[1], M[4], M[7]) + Math.hypot(M[2], M[5], M[8])) / 3;

// Build the projected drawables of one part: [{ depth, draw(g) }]
function build(part, M, V, ppu) {
  const k = part.kind, W = mul(V, M), o = part.off || [0, 0, 0];
  if (k === 'node') return [];
  const c = ap(W, o[0], o[1], o[2]);
  const items = [];
  const push = (depth, fn) => items.push({ depth: depth + (part.z || 0) * 0.05, fn, grp: part.group });
  if (k === 'ball' || k === 'lamp' || k === 'eye') {
    const r = Array.isArray(part.r) ? part.r : [part.r || 0.2, part.r || 0.2, part.r || 0.2];
    const [ea, eb, et] = ellipseOf(W, r), rad = ea;
    const outline = () => { const P = new Path2D(); P.ellipse(c[0], c[1], Math.max(ea, 1e-6), Math.max(eb, 1e-6), et, 0, TAU); return P; };
    if (k === 'eye') {
      const fwd = dirOf(W, 1, 0, 0), facing = fwd[2];
      push(c[2], (g, S, md) => md !== 'ink' && eye(g, S, outline, c, rad, fwd, facing, part));
    } else push(c[2], (g, S, md) => solid(g, S, outline(), c, rad, part, k === 'lamp', md));
  } else if (k === 'capsule') {
    const to = part.to || [0, 0.5, 0], a = ap(W, o[0], o[1], o[2]), b = ap(W, o[0] + to[0], o[1] + to[1], o[2] + to[2]);
    const sc = scaleOf(W), r0 = (part.r0 ?? 0.08) * sc, r1 = (part.r1 ?? part.r0 ?? 0.08) * sc;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    push(mid[2], (g, S, md) => solid(g, S, capsulePath(a, b, r0, r1), mid, Math.max(r0, r1) * 1.3, part, false, md));
  } else if (k === 'cyl' || k === 'cone') {
    const r = part.r || 0.2, L = part.len || 0.2, ax = part.axis || 'y';
    const at = (u, v, h) => ax === 'x' ? [o[0] + h, o[1] + u, o[2] + v] : ax === 'z' ? [o[0] + u, o[1] + v, o[2] + h] : [o[0] + u, o[1] + h, o[2] + v];
    const h0 = k === 'cone' ? 0 : -L / 2, h1 = k === 'cone' ? -L : L / 2, rTop = k === 'cone' ? 0 : (part.r1 ?? r);
    const RG = ringFor(scaleOf(W) * Math.max(r, rTop, L / 2) * ppu);
    const ring0 = RG.map(([u, v]) => ap(W, ...at(u * r, v * r, h0)));
    const ring1 = rTop > 0 ? RG.map(([u, v]) => ap(W, ...at(u * rTop, v * rTop, h1))) : [ap(W, ...at(0, 0, h1))];
    const hl = hull([...ring0, ...ring1].map((p) => [p[0], p[1], p[2]]));
    const axisV = dirOf(W, ...(ax === 'x' ? [1, 0, 0] : ax === 'z' ? [0, 0, 1] : [0, 1, 0]));
    const rad = Math.max(...hl.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
    // the end cap that faces the viewer (a wheel's face, a boiler's front, a chimney's mouth)
    const capRing = k === 'cone' ? ring0 : axisV[2] >= 0 ? ring1 : ring0, capC = ap(W, ...at(0, 0, k === 'cone' ? h0 : axisV[2] >= 0 ? h1 : h0));
    const showCap = k !== 'cone' || axisV[2] < 0;
    push(c[2], (g, S, md) => {
      solid(g, S, polyPath(hl, false), c, rad, part, false, md);
      if (md === 'ink') return;
      if (showCap && Math.abs(axisV[2]) > 0.18) cap(g, S, capRing, capC, part, W, at, axisV[2] >= 0 ? h1 : h0, r);
    });
  } else if (k === 'box') {
    const [w, h, d] = part.size || [0.4, 0.4, 0.4], x0 = o[0] - w / 2, x1 = o[0] + w / 2, y0 = o[1] - h / 2, y1 = o[1] + h / 2, z0 = o[2] - d / 2, z1 = o[2] + d / 2;
    const V8 = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]].map((q) => ap(W, ...q));
    const F = [[4, 5, 6, 7, [0, 0, 1]], [1, 0, 3, 2, [0, 0, -1]], [5, 1, 2, 6, [1, 0, 0]], [0, 4, 7, 3, [-1, 0, 0]], [0, 1, 5, 4, [0, -1, 0]], [7, 6, 2, 3, [0, 1, 0]]];
    const faces = [];
    for (const [a, b, cc, d2, n] of F) { const nn = dirOf(W, ...n); if (nn[2] > 0.02) faces.push({ pts: [V8[a], V8[b], V8[cc], V8[d2]], n: nn }); }
    push(c[2], (g, S, md) => md !== 'ink' && boxFaces(g, S, faces, part, hull(V8.map((p) => [p[0], p[1]]))));
  } else if (k === 'plate' || k === 'mark') {
    const pts = (part.pts || []).map(([x, y]) => ap(W, o[0] + x, o[1] + y, o[2]));
    const n = dirOf(W, 0, 0, 1), cz = pts.reduce((s, p) => s + p[2], 0) / Math.max(1, pts.length);
    if (k === 'plate') push(cz, (g, S, md) => plate(g, S, pts, n[2] >= 0, part, md));
    else if (n[2] > -0.25 || part.always) push(cz + 0.01, (g, S, md) => md !== 'ink' && mark(g, S, pts, part, scaleOf(W)));
  } else if (k === 'flame') {
    const sc = scaleOf(W);
    push(c[2], (g, S, md) => {
      if (md === 'ink') return;
      g.save(); g.translate(c[0], c[1]); const px = S.ppu; g.scale(1 / px, 1 / px);
      drawFire(g, 0, 0, (part.w || 0.2) * sc * px, (part.h || 0.5) * sc * px, { t: S.t, heat: part.heat ?? 0.7, seed: part.seed || 0, wind: S.wind ?? 0.4, ink: Math.max(0.7, Math.min(1.4, sc * px * 0.03)), cols: S.fc });
      g.restore();
    });
  } else if (k === 'puffs' || k === 'sparkle') {
    const sc = scaleOf(W);
    push(c[2] + (part.z || 0), (g, S, md) => md !== 'ink' && (k === 'puffs' ? puffs : sparkle)(g, S, c, sc, part));
  }
  return items;
}

// ---------------------------------------------------------------- painters (all in model units; S carries style)
function inkW(S, k = 1) {
  return OVERLOOK ? contourWidth(1 / S.ppu, k * (1 - S.edgeDepth * 0.25)) : clamp(S.ppu * S.inkU * k, 0.7, 2.4) / S.ppu;
}
// a cel-shaded convex solid: lit body, a hard shadow crescent away from the key light, an optional gloss chip
function solid(g, S, path, c, rad, part, lamp = false, md = 'both') {
  const m = S.mats[part.mat] || S.mats._;
  // a group's outline pass: a doubled ink stroke under all its fills, so the group reads as one silhouette
  if (md === 'ink') { if (m.ink && !lamp && !m.glow && !S.flat) { g.strokeStyle = S.ink; g.lineWidth = inkW(S) * 2; g.stroke(path); } return; }
  if (lamp || m.glow) {
    const gr = (part.glow ?? 2.4) * rad;
    if (gr > 0) { const wash = g.createRadialGradient(c[0], c[1], 0, c[0], c[1], gr); wash.addColorStop(0, alpha(m.base, 0.55 * S.glow)); wash.addColorStop(0.45, alpha(m.base, 0.18 * S.glow)); wash.addColorStop(1, alpha(m.base, 0)); g.fillStyle = wash; g.beginPath(); g.arc(c[0], c[1], gr, 0, TAU); g.fill(); }
    g.fillStyle = m.base; g.fill(path);
    g.fillStyle = m.lite; g.beginPath(); g.ellipse(c[0] - rad * 0.2, c[1] - rad * 0.2, rad * 0.4, rad * 0.32, 0, 0, TAU); g.fill();
    if (m.ink && !lamp) { g.strokeStyle = S.ink; g.lineWidth = inkW(S); g.stroke(path); }
    return;
  }
  if (S.flat) { g.fillStyle = S.flat; g.fill(path); return; }
  // level of detail: a part under ~3 px across shows no readable shadow crescent, so skip the clipped shading pass
  if (rad * S.ppu < 1.6 && m.alpha >= 1) { g.fillStyle = m.base; g.fill(path); if (m.ink && md === 'both') { g.strokeStyle = S.ink; g.lineWidth = inkW(S); g.stroke(path); } return; }
  g.save(); g.globalAlpha *= m.alpha; g.clip(path);
  g.fillStyle = m.shade; g.fill(path);
  const d = rad * 0.34;
  g.translate(S.lx * d, S.ly * d); g.fillStyle = m.base; g.fill(path); g.translate(-S.lx * d, -S.ly * d);
  if (m.gloss > 0) { g.fillStyle = alpha(m.lite, 0.55 + m.gloss * 0.45); g.beginPath(); g.ellipse(c[0] + S.lx * rad * 0.42, c[1] + S.ly * rad * 0.42, rad * 0.26 * (0.6 + m.gloss), rad * 0.15 * (0.6 + m.gloss), -0.5, 0, TAU); g.fill(); }
  g.restore();
  if (m.ink && md === 'both' && m.alpha > 0.6) { g.strokeStyle = S.ink; g.lineWidth = inkW(S); g.stroke(path); }
}
function cap(g, S, ring, cc, part, W, at, h, r) {
  const m = S.mats[part.capMat || part.mat] || S.mats._;
  const P = polyPath(ring, false);
  // a cap material with alpha < 1 is see-through (a penny-farthing's spoked wheel, a lantern's glass)
  g.globalAlpha = S.flat ? 1 : m.alpha; g.fillStyle = S.flat || (part.capMat ? m.base : m.lite); g.fill(P); g.globalAlpha = 1;
  if (S.flat) return;
  if (part.spokes) {
    g.strokeStyle = S.mats[part.spokeMat || part.mat]?.shade || S.ink; g.lineWidth = inkW(S, 0.9);
    g.beginPath();
    for (let i = 0; i < part.spokes; i++) { const a = (i / part.spokes) * Math.PI; const p0 = ap(W, ...at(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, h)), p1 = ap(W, ...at(-Math.cos(a) * r * 0.85, -Math.sin(a) * r * 0.85, h)); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); }
    g.stroke();
  }
  if (part.hub) { const hm = S.mats[part.hub] || m; const hr = RING.map(([u, v]) => ap(W, ...at(u * r * 0.3, v * r * 0.3, h))); g.fillStyle = hm.base; g.fill(polyPath(hr, false)); }
  g.strokeStyle = S.ink; g.lineWidth = inkW(S, 0.8); g.stroke(P);
}
function boxFaces(g, S, faces, part, sil) {
  const m = S.mats[part.mat] || S.mats._;
  for (const f of faces) {
    const P = polyPath(f.pts, false);
    const lit = -(f.n[0] * S.lx + f.n[1] * S.ly) + f.n[2] * 0.5;
    g.fillStyle = S.flat || (lit > 0.45 ? m.lite : lit > -0.05 ? m.base : m.shade); g.fill(P);
    if (!S.flat && m.ink) { g.strokeStyle = alpha(S.ink, 0.55); g.lineWidth = inkW(S, 0.6); g.stroke(P); }
  }
  if (m.ink && !S.flat) { g.strokeStyle = S.ink; g.lineWidth = inkW(S); g.stroke(polyPath(sil, false)); }
}
function plate(g, S, pts, front, part, md = 'both') {
  const m = S.mats[part.mat] || S.mats._, P = polyPath(pts, part.smooth !== false);
  if (md === 'ink') { if (m.ink && !S.flat) { g.strokeStyle = S.ink; g.lineWidth = inkW(S) * 2; g.stroke(P); } return; }
  g.globalAlpha = S.flat ? 1 : m.alpha; g.fillStyle = S.flat || (front ? m.base : m.back); g.fill(P); g.globalAlpha = 1;
  if (!S.flat && part.vein) {
    g.save(); g.clip(P); g.strokeStyle = alpha(front ? m.shade : m.base, 0.7); g.lineWidth = inkW(S, 0.7);
    const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
    g.beginPath(); for (const p of pts.filter((_, i) => i % 2 === 0)) { g.moveTo(c[0], c[1]); g.lineTo(p[0], p[1]); } g.stroke(); g.restore();
  }
  if (m.ink && !S.flat && md === 'both' && m.alpha > 0.6) { g.strokeStyle = S.ink; g.lineWidth = inkW(S); g.stroke(P); }
}
function mark(g, S, pts, part, sc) {
  if (S.flat || pts.length < 2) return;
  const m = S.mats[part.mat];
  g.strokeStyle = m ? m.base : S.ink; g.lineWidth = Math.max(inkW(S, 0.8), (part.w || 0.04) * sc); g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 3) g.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
  else for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke();
}
// an eye: white, pupil looking along the head's facing, a catch-light; blinks shut every few seconds
function eye(g, S, outline, c, rad, fwd, facing, part) {
  if (facing < -0.55 && !part.always) return;
  if (S.flat) { g.fillStyle = S.flat; g.fill(outline()); return; }
  const blink = part.blink !== false && ((S.t + (part.seed || 0)) % 4.3) > 4.15;
  const m = S.mats[part.mat];
  if (blink) { g.strokeStyle = S.ink; g.lineWidth = Math.max(inkW(S), rad * 0.4); g.beginPath(); g.moveTo(c[0] - rad, c[1]); g.quadraticCurveTo(c[0], c[1] + rad * 0.5, c[0] + rad, c[1]); g.stroke(); return; }
  const P = outline();
  if (!part.dot) { g.fillStyle = m ? m.base : '#fffaf0'; g.fill(P); }
  const look = part.dot ? 0 : 0.35, px = c[0] + fwd[0] * rad * look, py = c[1] + fwd[1] * rad * look, pr = part.dot ? rad : rad * 0.58;
  g.fillStyle = part.pupil ? (S.mats[part.pupil]?.base || S.ink) : S.ink; g.beginPath(); g.ellipse(px, py, pr * 0.85, pr, 0, 0, TAU); g.fill();
  g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(px - pr * 0.3, py - pr * 0.35, pr * 0.32, 0, TAU); g.fill();
  if (!part.dot) { g.strokeStyle = S.ink; g.lineWidth = inkW(S, 0.8); g.stroke(P); }
}
function puffs(g, S, c, sc, part) {
  const a0 = g.globalAlpha, m = S.mats[part.mat] || S.mats._, n = part.n || 4, rise = (part.rise || 1) * sc, drift = (part.drift ?? -1) * sc, r = (part.r || 0.14) * sc;
  for (let i = 0; i < n; i++) {
    const u = ((S.t * (part.rate || 0.8) + i / n) % 1 + 1) % 1, a = Math.sin(u * Math.PI) * (part.alpha ?? 0.7);
    const x = c[0] + drift * u + Math.sin(u * 7 + i) * r * 0.3, y = c[1] - rise * u, rr = r * (0.6 + u * 1.3);
    if (S.flat || a <= 0.01) continue;
    g.globalAlpha = a0 * a;
    g.fillStyle = m.shade; g.beginPath(); g.arc(x + rr * 0.15, y + rr * 0.15, rr, 0, TAU); g.fill();
    g.fillStyle = m.base; g.beginPath(); g.arc(x, y, rr * 0.9, 0, TAU); g.fill();
  }
  g.globalAlpha = a0;
}
function sparkle(g, S, c, sc, part) {
  if (S.flat) return;
  const a0 = g.globalAlpha, m = S.mats[part.mat] || S.mats._, n = part.n || 4, sp = (part.spread || 0.6) * sc, r0 = (part.r || 0.12) * sc;
  for (let i = 0; i < n; i++) {
    const u = ((S.t * (part.rate || 0.7) + i * 0.37) % 1 + 1) % 1, a = Math.sin(u * Math.PI);
    const x = c[0] - u * sp * (part.trail ?? 1.6) + Math.cos(i * 2.4) * sp * 0.4, y = c[1] + Math.sin(i * 3.1 + u * 4) * sp * 0.5, r = r0 * (0.5 + a * 0.6);
    g.globalAlpha = a0 * a; g.fillStyle = m.base; g.beginPath();
    g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill();
  }
  g.globalAlpha = a0;
}

// ---------------------------------------------------------------- the entry point
// Draw `model` into g, whose current transform maps model units to pixels (the cameo contract).
// o.t time, o.clip clip name, o.yaw/o.pitch camera, o.flat silhouette colour (squint test), o.select part id to outline
export function drawRig(g, model, o = {}) {
  const tf = g.getTransform(), ppu = o.ppu || Math.max(1e-3, Math.hypot(tf.a, tf.b)), mirrored = tf.a * tf.d < 0;
  const cam = model.cam || {};
  const V = viewM(o.yaw ?? cam.yaw ?? 0.3, o.pitch ?? cam.pitch ?? 0.16);
  const P = pose(model, o.t || 0, o.clip, o.from, o.mix);
  const mats = resolveMats(model, o.tint);
  mats._ = mats._ || { base: '#cccccc', shade: '#999999', lite: '#eeeeee', back: '#999999', ink: true };
  // key light from the upper left of the picture (mirrored cameos keep the light where the world has it)
  const edgeDepth = o.edgeDepth ?? 0;
  const ink = o.ink || (OVERLOOK && edgeDepth ? mixHex(inkCol(), theme.shadeCol, 0.6 * edgeDepth) : inkCol());
  const S = { ppu, t: o.t || 0, mats, ink, edgeDepth, inkU: (model.ink ?? 0.045) * (VALLEY ? 0.88 : 1), lx: mirrored ? 0.55 : -0.55, ly: -0.84,
    flat: o.flat || null, glow: o.glow ?? 1, wind: o.wind, fc: fireCols() };
  const items = [], hidden = o.hide?.length ? new Set() : null;
  for (const { M, vis, p } of P.values()) {
    if (hidden && (o.hide.includes(p.id) || hidden.has(p.parent))) { hidden.add(p.id); continue; }
    if (vis <= 0 || p.hide) continue;
    for (const it of build(p, M, V, ppu)) { it.id = p.id; items.push(it); }
  }
  items.sort((a, b) => a.depth - b.depth);
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  // parts sharing a "group" are drawn together where the group's back-most part sorts: all outlines first, then all
  // fills, so a body built of several solids reads as one inked silhouette (no seams where they overlap)
  const groups = new Set();
  for (const it of items) {
    if (!it.grp) { it.fn(g, S, 'both'); continue; }
    if (groups.has(it.grp)) continue;
    groups.add(it.grp);
    const gi = items.filter((x) => x.grp === it.grp);
    for (const x of gi) x.fn(g, S, 'ink');
    for (const x of gi) x.fn(g, S, 'fill');
  }
  if (o.select) {
    // the Lab's selection: redraw the chosen part's pieces as a highlight on top
    const S2 = { ...S, flat: alpha('#4fd6c4', 0.45) };
    for (const it of items) if (it.id === o.select) it.fn(g, S2, 'both');
  }
  g.restore();
}

// pivots projected to the picture, for the Lab's handles: [{ id, x, y, depth }]
export function pivots(model, o = {}) {
  const V = viewM(o.yaw ?? model.cam?.yaw ?? 0.3, o.pitch ?? model.cam?.pitch ?? 0.16);
  return [...pose(model, o.t || 0, o.clip, o.from, o.mix).values()].filter(({ p }) => !p.hide).map(({ M, p }) => { const q = ap(mul(V, M), 0, 0, 0); return { id: p.id, x: q[0], y: q[1], depth: q[2] }; });
}
