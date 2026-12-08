// Lantern Ink mine: a hill with real volume (rock at the foot, turf on the crown, outcrops on the shoulders), a quarried
// face cut into its front, a timber portal and the short stretch of rail that crosses the threshold. The yard's loop (vitals.js
// drawMineYard) takes the rail from the threshold onward, and the carts (render.js) ride it.
import { PAL, alpha, mixHex, shade, tint, mulberry, TAU, theme } from './util.js';
import { kit, pt, SCREEN_Y, TOWARD } from './perspective-kit.js';

const S = SCREEN_Y;
export const MINE_FACE_Z = -0.32;      // the quarried face is the yard's mouth: world.js yardForm puts the loop's start here
export const MINE_GAUGE = 0.52;        // distance between the two rails, shared by the sprite, the yard and the cart
// a hump is a stack of rings; low rings are rock, higher ones turf. Lit from the left, shaded to the right. cx/cz/rx/rz is the hump's
// footprint on the ground relative to the site, so the hill stands about 3.4 units behind its anchor (the tests keep it clear of the lanes)
const HUMPS = [
  { cx: -2.15, cz: 1.5, rx: 1.45, rz: 1.15, H: 2.7 * S * 0.6, rockTo: 0.9, n: 7 },
  { cx: 1.55, cz: 1.35, rx: 1.15, rz: 1.0, H: 2.2 * S * 0.6, rockTo: 0.8, n: 6 },
  { cx: -0.2, cz: 1.55, rx: 2.45, rz: 1.9, H: 3.8 * S * 0.78, rockTo: 0.62, n: 11 },
];
export const MINE_HILL_FOOT = HUMPS.map(({ cx, cz, rx, rz }) => ({ cx, cz, rx, rz }));

export function paintPerspectiveMine(g, px) {
  const k = kit(g, px), rng = mulberry(901), FZ = MINE_FACE_Z;
  const rockMid = mixHex(PAL.stone2, PAL.dirt, 0.3), rockDark = shade(rockMid, 0.2), rockLight = mixHex(PAL.stone, PAL.stone2, 0.4);
  const turf = mixHex(PAL.moss, PAL.grass2 || PAL.grass, 0.45), turfLight = tint(turf, 0.2);
  k.castFoot([[-3.1, 0.2], [2.6, 0.2], [2.4, 3.4], [-2.8, 3.2]], 1.6, 0.3);

  const humps = HUMPS;
  const all = [];
  for (const h of humps.slice().sort((a, b) => b.cz - a.cz)) {
    const pts = [];
    for (let i = 0; i < h.n; i++) {
      const f = i / h.n, s = Math.sqrt(Math.max(0, 1 - Math.pow(f, 2.2)));
      const r = k.ring(h.cx - f * 0.25, h.cz + f * 0.5, h.rx * s, h.H * f, 34, h.rz * s);
      pts.push(...r);
      const t = Math.max(0, Math.min(1, (f - h.rockTo * 0.5) / 0.28));
      const col = shade(mixHex(rockMid, turf, t), (1 - f) * 0.1);
      const xs = r.map((q) => q[0]);
      k.trace(r); g.closePath(); g.fillStyle = k.ramp(Math.min(...xs), Math.max(...xs), col, 0.2, 0.36); g.fill();
      k.trace(k.arc(h.cx - f * 0.25, h.cz + f * 0.5, h.rx * s, h.H * f, -Math.PI * 5 / 6 + 0.12, Math.PI / 6 - 0.12, 16, h.rz * s));
      g.strokeStyle = k.seam(col, t > 0.5 ? 0.2 : 0.4); g.lineWidth = k.lw(0.55); g.stroke();
    }
    const sil = k.hull(pts);
    // one broad wash over the whole hump gives it its light side and its cool shaded flank
    const xs = sil.map((q) => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
    g.save(); k.trace(sil); g.closePath(); g.clip();
    const wash = g.createLinearGradient(x0, 0, x1, 0);
    wash.addColorStop(0, alpha(PAL.cream, 0.16)); wash.addColorStop(0.3, alpha(PAL.cream, 0)); wash.addColorStop(0.55, alpha(theme.shadeCol, 0.08)); wash.addColorStop(1, alpha(theme.shadeCol, 0.4));
    g.fillStyle = wash; g.fillRect(x0 - 1, -20, x1 - x0 + 2, 40);
    g.restore();
    k.trace(sil); g.closePath(); g.strokeStyle = k.edge(rockMid, 0.7); g.lineWidth = k.lw(1.05); g.stroke();
    all.push(...sil);
  }

  // rock outcrops on the shoulders, turf tufts and low bushes on the crown
  const outcrop = (x, z, y, w, h, col) => {
    const c = pt(x, z, y), n = 9, ptsO = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, rr = 0.86 + 0.2 * Math.sin(i * 2.3 + x * 3); return [c[0] + Math.cos(a) * w * rr, c[1] + Math.sin(a) * h * rr]; });
    k.trace(ptsO); g.closePath(); g.fillStyle = k.ramp(c[0] - w, c[0] + w, col, 0.22, 0.32); g.fill(); g.strokeStyle = k.edge(col, 0.66); g.lineWidth = k.lw(0.9); g.stroke();
    g.beginPath(); g.moveTo(c[0] - w * 0.7, c[1] - h * 0.1); g.lineTo(c[0] + w * 0.6, c[1] - h * 0.25); g.moveTo(c[0] - w * 0.5, c[1] + h * 0.3); g.lineTo(c[0] + w * 0.7, c[1] + h * 0.15);
    g.strokeStyle = k.seam(col, 0.45); g.lineWidth = k.lw(0.5); g.stroke();
  };
  outcrop(-2.5, 0.75, 0.15, 0.55, 0.32, rockLight); outcrop(-1.5, 0.35, 0.1, 0.34, 0.22, rockMid); outcrop(2.1, 0.7, 0.2, 0.5, 0.3, rockLight); outcrop(-2.05, 2.1, 1.4, 0.5, 0.3, rockLight); outcrop(1.9, 1.9, 1.0, 0.42, 0.26, rockMid);
  const tuft = (x, z, y, s, col) => {
    const p = pt(x, z, y); g.beginPath();
    g.moveTo(p[0] - s, p[1]); g.quadraticCurveTo(p[0] - s * 0.4, p[1] - s * 1.5, p[0], p[1] - s * 0.5); g.quadraticCurveTo(p[0] + s * 0.3, p[1] - s * 1.6, p[0] + s, p[1]); g.closePath();
    g.fillStyle = col; g.fill(); g.strokeStyle = k.edge(col, 0.4); g.lineWidth = k.lw(0.55); g.stroke();
  };
  const bush = (x, z, y, s, col) => {
    const p = pt(x, z, y);
    for (const [dx, dy, r] of [[-0.55, 0.05, 0.62], [0.5, 0.05, 0.56], [0, -0.38, 0.72]]) {
      g.beginPath(); g.ellipse(p[0] + dx * s, p[1] + dy * s, r * s, r * s * 0.82, 0, 0, TAU);
      g.fillStyle = k.ramp(p[0] - s, p[0] + s, col, 0.2, 0.28); g.fill(); g.strokeStyle = k.edge(col, 0.6); g.lineWidth = k.lw(0.8); g.stroke();
    }
  };
  bush(-0.9, 2.5, 3.5, 0.34, mixHex(PAL.moss, PAL.pine || PAL.moss, 0.25)); bush(0.7, 2.3, 3.4, 0.28, turfLight);
  for (let i = 0; i < 10; i++) { const x = -1.8 + rng() * 3.2, z = 1.2 + rng() * 1.8, y = 2.2 + rng() * 1.5; tuft(x, z, y, 0.12 + rng() * 0.08, tint(turf, 0.1 + rng() * 0.25)); }

  // the quarried face: a vertical cut at the front of the hill, the right return in shade, a mossy lip on top
  const fx0 = -1.9, fx1 = 1.75, fh = 3.3;
  const topAt = (x) => fh * (0.9 + 0.1 * Math.sin(x * 2.3 + 0.4)) - Math.max(0, Math.abs(x) - 1.1) * 0.9;
  const xsFace = []; for (let x = fx0; x <= fx1 + 1e-6; x += 0.2) xsFace.push(x);
  const face = [[fx0, FZ, 0], [fx1, FZ, 0], ...xsFace.slice().reverse().map((x) => [x, FZ, topAt(x)])];
  const fq = face.map((v) => pt(...v)), fys = fq.map((q) => q[1]), fxs = fq.map((q) => q[0]);
  // the top of the cut: a strip of turf that runs back to the hill
  k.trace([...xsFace.map((x) => pt(x, FZ, topAt(x))), ...xsFace.slice().reverse().map((x) => pt(x, FZ + 0.55, topAt(x) + 0.12))]); g.closePath(); g.fillStyle = k.ramp(Math.min(...fxs), Math.max(...fxs), turf, 0.2, 0.3); g.fill();
  // the right return of the cut
  k.plane([[fx1, FZ, 0], [fx1, FZ + 1.4, 0], [fx1 - 0.1, FZ + 1.4, topAt(fx1) * 0.5], [fx1, FZ, topAt(fx1)]], shade(rockMid, 0.3), 0.1);
  k.trace(fq); g.closePath();
  const fg = g.createLinearGradient(0, Math.min(...fys), 0, Math.max(...fys)); fg.addColorStop(0, tint(rockLight, 0.08)); fg.addColorStop(1, shade(rockMid, 0.08));
  g.fillStyle = fg; g.fill();
  g.save(); g.clip();
  const lg = g.createLinearGradient(Math.min(...fxs), 0, Math.max(...fxs), 0); lg.addColorStop(0, alpha(PAL.cream, 0.2)); lg.addColorStop(0.55, alpha(PAL.cream, 0)); lg.addColorStop(1, alpha(theme.shadeCol, 0.2));
  g.fillStyle = lg; g.fillRect(Math.min(...fxs) - 1, Math.min(...fys) - 1, Math.max(...fxs) - Math.min(...fxs) + 2, Math.max(...fys) - Math.min(...fys) + 2);
  for (let i = 1; i < 7; i++) {   // strata: gently wavering seams; every other one a darker band
    const y = (fh / 7) * i; g.beginPath();
    for (let x = fx0; x <= fx1; x += 0.2) { const q = pt(x, FZ, y + Math.sin(x * 2.4 + i * 1.7) * 0.08); x === fx0 ? g.moveTo(...q) : g.lineTo(...q); }
    g.strokeStyle = k.seam(rockMid, i % 2 ? 0.5 : 0.3); g.lineWidth = k.lw(i % 2 ? 0.65 : 0.45); g.stroke();
  }
  g.beginPath();
  for (let i = 0; i < 9; i++) { const x = fx0 + 0.3 + rng() * (fx1 - fx0 - 0.6), y0 = rng() * fh * 0.55; g.moveTo(...pt(x, FZ, y0)); g.lineTo(...pt(x + (rng() - 0.5) * 0.25, FZ, y0 + 0.35 + rng() * 0.6)); }
  g.strokeStyle = k.seam(rockMid, 0.4); g.lineWidth = k.lw(0.45); g.stroke();
  const fy = pt(0, FZ, 0)[1], ao = g.createLinearGradient(0, fy - 0.8, 0, fy); ao.addColorStop(0, alpha(theme.shadeCol, 0)); ao.addColorStop(1, alpha(theme.shadeCol, 0.3));
  g.fillStyle = ao; g.fillRect(Math.min(...fxs) - 1, fy - 0.8, Math.max(...fxs) - Math.min(...fxs) + 2, 0.9);
  g.restore();
  g.strokeStyle = k.edge(rockMid, 0.7); g.lineWidth = k.lw(1.05); k.trace(fq); g.closePath(); g.stroke();
  for (let x = fx0 + 0.1; x < fx1; x += 0.28) tuft(x, FZ + 0.08, topAt(x) - 0.03, 0.1 + rng() * 0.08, tint(turf, 0.05 + rng() * 0.25));

  // the portal opening: dark, deep, with the left jamb and the floor inside, rails running into it
  const ow = 0.92, oh = 2.55;
  const open = [[-ow, FZ - 0.01, 0], [ow, FZ - 0.01, 0], [ow, FZ - 0.01, oh], [-ow, FZ - 0.01, oh]].map((v) => pt(...v));
  const oy0 = open[3][1], oy1 = open[0][1];
  k.trace(open); g.closePath();
  const og = g.createLinearGradient(0, oy0, 0, oy1); og.addColorStop(0, mixHex(PAL.ink, PAL.lavender, 0.03)); og.addColorStop(1, mixHex(PAL.ink, theme.shadeCol, 0.2));
  g.fillStyle = og; g.fill();
  g.save(); g.clip();
  k.trace([pt(-ow, FZ, 0), pt(-ow, FZ + 1.8, 0), pt(-ow, FZ + 1.8, oh * 0.9), pt(-ow, FZ, oh)]); g.closePath(); g.fillStyle = alpha(shade(rockMid, 0.66), 0.94); g.fill();
  k.trace([pt(-ow, FZ, 0), pt(ow, FZ, 0), pt(ow, FZ + 1.8, 0), pt(-ow, FZ + 1.8, 0)]); g.closePath(); g.fillStyle = mixHex(PAL.dirt, PAL.ink, 0.74); g.fill();
  for (let i = 0; i < 7; i++) { const zz = FZ + 0.12 + i * 0.26; g.beginPath(); g.moveTo(...pt(-0.45, zz, 0.01)); g.lineTo(...pt(0.45, zz, 0.01)); g.strokeStyle = alpha(PAL.woodDark, 0.9 - i * 0.1); g.lineWidth = k.lw(1.8); g.stroke(); }
  for (const x of [-MINE_GAUGE / 2, MINE_GAUGE / 2]) { g.beginPath(); g.moveTo(...pt(x, FZ, 0.03)); g.lineTo(...pt(x, FZ + 1.8, 0.03)); g.strokeStyle = alpha(PAL.stone2, 0.85); g.lineWidth = k.lw(1.2); g.stroke(); }
  const gl = pt(0, FZ + 1.5, oh * 0.35), gg = g.createRadialGradient(gl[0], gl[1], 0, gl[0], gl[1], 0.7); gg.addColorStop(0, alpha(PAL.emberHot, 0.34)); gg.addColorStop(1, alpha(PAL.emberHot, 0));
  g.fillStyle = gg; g.fillRect(gl[0] - 0.8, gl[1] - 0.8, 1.6, 1.6);
  // a lamp hung from the first beam: one small warm light against the dark mouth is the district's focal point
  const lamp = pt(0.1, FZ + 0.8, 1.3);   // deeper points rise on screen, so it hangs low enough to stay inside the opening
  g.beginPath(); g.moveTo(lamp[0], lamp[1] - 0.34); g.lineTo(lamp[0], lamp[1] - 0.08); g.strokeStyle = alpha(PAL.stoneDark, 0.9); g.lineWidth = k.lw(0.7); g.stroke();
  g.beginPath(); g.ellipse(lamp[0], lamp[1], 0.095, 0.115, 0, 0, TAU); g.fillStyle = tint(PAL.emberHot, 0.55); g.fill(); g.strokeStyle = alpha(shade(PAL.ember, 0.3), 0.8); g.lineWidth = k.lw(0.7); g.stroke();
  g.restore();
  // timber frame: posts stand proud of the face, a lintel and braces tie them
  const wood = PAL.wood2, dark = PAL.woodDark, pd = 0.32;
  k.box(-ow - 0.26, FZ - pd, 0, 0.26, pd, oh + 0.05, wood);
  k.box(ow, FZ - pd, 0, 0.26, pd, oh + 0.05, wood);
  k.box(-ow - 0.4, FZ - pd - 0.03, oh, ow * 2 + 0.8, pd + 0.03, 0.34, shade(wood, 0.04));
  k.box(-ow - 0.48, FZ - pd - 0.06, oh + 0.34, ow * 2 + 0.96, pd + 0.06, 0.15, dark);
  for (const sgn of [-1, 1]) { const bx = sgn * (ow - 0.02); k.plane([[bx, FZ - pd - 0.01, oh - 0.04], [bx - sgn * 0.5, FZ - pd - 0.01, oh - 0.04], [bx, FZ - pd - 0.01, oh - 0.55]], shade(wood, 0.08), 0.08); }
  // the stone threshold, with the rails crossing it
  k.box(-ow - 0.1, FZ - 0.62, 0, ow * 2 + 0.2, 0.62, 0.07, PAL.stone2, tint(PAL.stone2, 0.2));
  for (let i = 0; i < 3; i++) { const zz = FZ - 0.14 - i * 0.18; g.beginPath(); g.moveTo(...pt(-0.45, zz, 0.075)); g.lineTo(...pt(0.45, zz, 0.075)); g.strokeStyle = alpha(PAL.woodDark, 0.9); g.lineWidth = k.lw(1.8); g.stroke(); }
  for (const x of [-MINE_GAUGE / 2, MINE_GAUGE / 2]) {
    g.beginPath(); g.moveTo(...pt(x, FZ + 0.05, 0.08)); g.lineTo(...pt(x, FZ - 0.62, 0.08)); g.strokeStyle = k.edge(PAL.stoneDark, 0.92); g.lineWidth = k.lw(1.7); g.lineCap = 'butt'; g.stroke();
    g.beginPath(); g.moveTo(...pt(x, FZ + 0.05, 0.085)); g.lineTo(...pt(x, FZ - 0.62, 0.085)); g.strokeStyle = alpha(PAL.cream, 0.55); g.lineWidth = k.lw(0.6); g.stroke();
  }
  g.lineCap = 'round';
  // boulders at the foot of the face
  const boulder = (x, z, s, col) => {
    k.castFoot([[x - s, z - s * 0.8], [x + s, z - s * 0.8], [x + s, z + s * 0.8], [x - s, z + s * 0.8]], 0.5, 0.22);
    const ptsB = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, rr = s * (0.9 + 0.2 * Math.sin(i * 2.7 + x)); return pt(x + Math.cos(a) * rr * 1.15, z + Math.sin(a) * rr, 0.01 + (Math.sin(a) > 0 ? s * 1.0 : s * 0.12)); });
    k.trace(ptsB); g.closePath(); g.fillStyle = k.ramp(Math.min(...ptsB.map((q) => q[0])), Math.max(...ptsB.map((q) => q[0])), col, 0.24, 0.3); g.fill(); g.strokeStyle = k.edge(col, 0.66); g.lineWidth = k.lw(0.9); g.stroke();
  };
  boulder(-2.35, -0.2, 0.36, PAL.stone2); boulder(-1.85, -0.62, 0.22, rockLight); boulder(2.15, -0.1, 0.3, PAL.stone2);
  // the lantern bracket on the right post (the renderer lights the lantern itself)
  const lantern = pt(ow + 0.26, FZ - pd * 0.7, oh * 0.78);
  g.beginPath(); g.moveTo(lantern[0], lantern[1] - 0.3); g.lineTo(lantern[0], lantern[1] - 0.03); g.strokeStyle = k.edge(dark, 0.85); g.lineWidth = k.lw(0.9); g.stroke();
  return { lantern: [lantern[0], lantern[1] + 0.06], door: pt(0, FZ, 0.2) };
}

// ------------------------------------------------------------------ the yard's rails and the ore cart
// Rails are offset curves of the loop in the ground plane, so the two rails stay MINE_GAUGE apart on the ground however the
// loop is foreshortened, and a cart's wheels (same gauge, same ground axes) sit exactly on them.
export function drawYardRails(ctx, y, Pc, k) {
  const N = 72, G = MINE_GAUGE, wp = [], tn = [];
  for (let i = 0; i < N; i++) wp.push(y.at(i / N));
  for (let i = 0; i < N; i++) { const a = wp[(i + N - 1) % N], b = wp[(i + 1) % N], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; tn.push([-dz / l, dx / l]); }
  const off = (d) => wp.map((q, i) => Pc(q[0] + tn[i][0] * d, q[1] + tn[i][1] * d, 0));
  const poly = (pts) => { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); };
  const lw = (v) => Math.max(1, v * k);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // ballast: a bed of trodden gravel between two offset curves
  const outer = off(G / 2 + 0.3), inner = off(-(G / 2 + 0.3));
  ctx.beginPath(); poly(outer); poly(inner);
  ctx.fillStyle = alpha(mixHex(PAL.dirt, PAL.stone2, 0.5), 0.82); ctx.fill('evenodd');
  ctx.strokeStyle = alpha(mixHex(PAL.dirt, PAL.ink, 0.25), 0.4); ctx.lineWidth = lw(0.028); ctx.beginPath(); poly(outer); ctx.stroke(); ctx.beginPath(); poly(inner); ctx.stroke();
  // the spur into the hill: ballast and rails running back into the portal
  const m = y.mouth, s0 = y.spur;
  const spur = (d, z0, z1) => Pc(m[0] + d, z0, 0).concat(Pc(m[0] + d, z1, 0));
  void spur;
  ctx.beginPath(); const sa = Pc(m[0] - G / 2 - 0.3, m[1], 0), sb = Pc(m[0] + G / 2 + 0.3, m[1], 0), sc = Pc(m[0] + G / 2 + 0.3, s0[1], 0), sd = Pc(m[0] - G / 2 - 0.3, s0[1], 0);
  ctx.moveTo(...sa); ctx.lineTo(...sb); ctx.lineTo(...sc); ctx.lineTo(...sd); ctx.closePath(); ctx.fill();
  // sleepers across the loop and the spur
  ctx.strokeStyle = alpha(PAL.woodDark, 0.92); ctx.lineWidth = lw(0.07);
  ctx.beginPath();
  for (let i = 0; i < N; i += 2) { const a = Pc(wp[i][0] + tn[i][0] * (G / 2 + 0.13), wp[i][1] + tn[i][1] * (G / 2 + 0.13), 0), b = Pc(wp[i][0] - tn[i][0] * (G / 2 + 0.13), wp[i][1] - tn[i][1] * (G / 2 + 0.13), 0); ctx.moveTo(...a); ctx.lineTo(...b); }
  for (let z = m[1] + 0.14; z < s0[1]; z += 0.2) { ctx.moveTo(...Pc(m[0] - G / 2 - 0.13, z, 0)); ctx.lineTo(...Pc(m[0] + G / 2 + 0.13, z, 0)); }
  ctx.stroke();
  // two iron rails with a thin sunlit edge
  for (const d of [-G / 2, G / 2]) {
    const pts = off(d);
    ctx.strokeStyle = alpha(mixHex(PAL.ink, PAL.stone2, 0.3), 0.94); ctx.lineWidth = lw(0.062); ctx.beginPath(); poly(pts); ctx.stroke();
    ctx.strokeStyle = alpha(PAL.cream, 0.45); ctx.lineWidth = lw(0.022); ctx.beginPath(); pts.forEach(([x, yy], i) => (i ? ctx.lineTo(x, yy - 0.7) : ctx.moveTo(x, yy - 0.7))); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = alpha(mixHex(PAL.ink, PAL.stone2, 0.3), 0.94); ctx.lineWidth = lw(0.062); ctx.beginPath(); ctx.moveTo(...Pc(m[0] + d, m[1], 0)); ctx.lineTo(...Pc(m[0] + d, s0[1], 0)); ctx.stroke();
  }
  ctx.restore();
}

// Each axle follows its own point on the loop. A cart centered on a tight bend needs a different tangent at either end.
export function oreCartAxles(yard, s) {
  return [-0.34, 0.34].map(offset => {
    const at = s + offset;
    const [x, z] = yard.atS(at);
    const a = yard.atS(at - 0.04), b = yard.atS(at + 0.04);
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz) || 1;
    return { x, z, ux: dx / length, uz: dz / length };
  });
}

export function drawOreCart(ctx, p, k, c, yard) {
  ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(k, k);
  const q = kit(ctx, 1 / k), G = MINE_GAUGE;
  const axles = oreCartAxles(yard, c.s || 0);
  const [rear, front] = axles;
  const dx = front.x - rear.x, dz = front.z - rear.z, length = Math.hypot(dx, dz) || 1;
  const ux = dx / length, uz = dz / length, vx = -uz, vz = ux;
  const wood = PAL.wood, dark = PAL.woodDark, iron = mixHex(PAL.ink, PAL.stone2, 0.35);
  // contact shadow on the ballast
  q.castFoot([[-ux * 0.5 - vx * 0.3, -uz * 0.5 - vz * 0.3], [ux * 0.5 - vx * 0.3, uz * 0.5 - vz * 0.3], [ux * 0.5 + vx * 0.3, uz * 0.5 + vz * 0.3], [-ux * 0.5 + vx * 0.3, -uz * 0.5 + vz * 0.3]], 0.28, 0.3);
  const wheel = (axle, side) => {
    const offset = side * G / 2, r = 0.17, spin = (c.phase || 0) * 4.5;
    const cx = axle.x - c.x - axle.uz * offset, cz = axle.z - c.z + axle.ux * offset;
    const at = (angle, radius) => pt(cx + axle.ux * Math.cos(angle) * radius, cz + axle.uz * Math.cos(angle) * radius, r + Math.sin(angle) * radius);
    const rim = Array.from({ length: 16 }, (_, i) => at(i / 16 * TAU, r));
    q.trace(rim); ctx.closePath(); ctx.fillStyle = iron; ctx.fill(); ctx.strokeStyle = q.edge(iron, 0.8); ctx.lineWidth = q.lw(0.8); ctx.stroke();
    ctx.beginPath();
    for (let s = 0; s < 2; s++) { const t = spin + s * Math.PI / 2; ctx.moveTo(...at(t + Math.PI, r * 0.78)); ctx.lineTo(...at(t, r * 0.78)); }
    ctx.strokeStyle = alpha(PAL.cream, 0.5); ctx.lineWidth = q.lw(0.5); ctx.stroke();
    const hub = pt(cx, cz, 0.17); ctx.beginPath(); ctx.arc(hub[0], hub[1], 0.045, 0, TAU); ctx.fillStyle = PAL.gold; ctx.fill();
  };
  // the wheels on the far side of the cart first, the near side after the body
  const nearSide = (vx * TOWARD[0] + vz * TOWARD[1]) > 0 ? 1 : -1;
  for (const axle of axles) wheel(axle, -nearSide);
  q.obox({ cx: 0, cz: 0, ux, uz, len: 0.92, wid: 0.56, y0: 0.2, h: 0.42, col: wood, top: false });
  q.obox({ cx: 0, cz: 0, ux, uz, len: 1.14, wid: 0.72, y0: 0.58, h: 0.2, col: tint(wood, 0.06), top: false });
  // inside the hopper, then the heap
  const rim = [[-0.57, -0.36], [0.57, -0.36], [0.57, 0.36], [-0.57, 0.36]].map(([a, cc]) => pt(ux * a + vx * cc, uz * a + vz * cc, 0.78));
  q.trace(rim); ctx.closePath(); ctx.fillStyle = shade(wood, 0.34); ctx.fill();
  if (c.load) {
    const base = pt(0, 0, 0.8);
    for (const [dx, dy, col, r] of [[-0.26, 0.02, PAL.stone2, 0.2], [0.24, 0.03, PAL.stone2, 0.18], [-0.04, -0.12, PAL.stone, 0.22], [0.13, -0.06, tint(PAL.stone, 0.18), 0.16]]) {
      ctx.beginPath(); ctx.arc(base[0] + dx, base[1] + dy, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = q.edge(col, 0.6); ctx.lineWidth = q.lw(0.7); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(base[0] - 0.02, base[1] - 0.46); ctx.lineTo(base[0] + 0.12, base[1] - 0.28); ctx.lineTo(base[0] - 0.01, base[1] - 0.16); ctx.lineTo(base[0] - 0.13, base[1] - 0.3); ctx.closePath();
    ctx.fillStyle = PAL.core; ctx.fill(); ctx.strokeStyle = q.edge(PAL.core, 0.7); ctx.lineWidth = q.lw(0.6); ctx.stroke();
  }
  for (const axle of axles) wheel(axle, nearSide);
  // iron straps on the near face and the little lantern at the front
  const fr = pt(ux * 0.5, uz * 0.5, 0.52);
  ctx.restore();
  return { lantern: [p[0] + fr[0] * k, p[1] + fr[1] * k - 0.1 * k] };
}
