// Crafted Ink: the grand works (lantern strings, garden fronts, kites, the lotus lanterns, the archways, the moon gate,
// the cobbled road and the castle's finery) drawn per frame with the shared standard. They are cheap canvas shapes, so
// the standard is applied with a few fixed moves instead of cached sprites: one light from the upper left (lit band,
// shaded side), one warm ink line around each form, a contact shadow under each post and a thickness on each board.
import { cam } from './cam.js';
import { PAL, theme, alpha, mixHex, tint, shade, lerp, TAU } from './util.js';
import { inkCol } from './inkwell.js';

const mx = Math.max;
const ink = () => inkCol();
const lw = (k) => mx(1, k * 0.045);

// a round post standing on the ground at (x, yb) up to yt
export function pPost(ctx, x, yb, yt, w, col, k, cap = true) {
  ctx.fillStyle = alpha(theme.shadeCol, 0.32); ctx.beginPath(); ctx.ellipse(x + w * 0.6, yb, w * 1.6, w * 0.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = col; ctx.fillRect(x - w / 2, yt, w, yb - yt);
  ctx.fillStyle = shade(col, 0.32); ctx.fillRect(x + w * 0.08, yt, w * 0.42, yb - yt);
  ctx.fillStyle = tint(col, 0.25); ctx.fillRect(x - w * 0.38, yt, mx(0.6, w * 0.2), yb - yt);
  ctx.strokeStyle = w < 2.5 ? alpha(ink(), 0.55) : ink(); ctx.lineWidth = w < 2.5 ? 0.8 : lw(k); ctx.strokeRect(x - w / 2, yt, w, yb - yt);
  if (cap) { ctx.fillStyle = tint(col, 0.3); ctx.beginPath(); ctx.ellipse(x, yt, w * 0.7, w * 0.3, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
}
// a paper lantern: lit left half, shaded right half, dark caps with thickness, a warm core when lit
export function pLantern(ctx, x, y, rx, ry, c, k, night) {
  const body = night > 0.3 ? mixHex(c, '#fff4dc', 0.45) : c;
  if (rx < 3.6) {   // too small to carry caps and a full line: a two-tone bead with a light edge
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(body, 0.25); ctx.beginPath(); ctx.ellipse(x + rx * 0.35, y + ry * 0.15, rx * 0.6, ry * 0.75, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = alpha(ink(), 0.35); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke();
    return;
  }
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = night > 0.3 ? alpha(shade(body, 0.2), 0.6) : shade(body, 0.3); ctx.beginPath(); ctx.ellipse(x + rx * 0.55, y + ry * 0.2, rx * 0.8, ry * 1.2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = tint(body, 0.35); ctx.fillRect(x - rx * 0.6, y - ry * 0.5, mx(0.8, rx * 0.25), ry);
  ctx.strokeStyle = alpha(shade(body, 0.4), 0.6); ctx.lineWidth = mx(0.6, k * 0.02);
  ctx.beginPath(); ctx.moveTo(x - rx, y - ry * 0.3); ctx.quadraticCurveTo(x, y - ry * 0.15, x + rx, y - ry * 0.3); ctx.moveTo(x - rx, y + ry * 0.3); ctx.quadraticCurveTo(x, y + ry * 0.45, x + rx, y + ry * 0.3); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = ink(); ctx.lineWidth = lw(k); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = PAL.woodDark;
  for (const [yy, w] of [[y - ry - mx(1, ry * 0.18), rx * 1.05], [y + ry - mx(0.5, ry * 0.05), rx * 0.85]]) { ctx.fillRect(x - w / 2, yy, w, mx(1.5, ry * 0.22)); ctx.strokeRect(x - w / 2, yy, w, mx(1.5, ry * 0.22)); }
}

// lanterns swagged between posts the whole length of the road
export function cfLanternRun(ctx, a0, a, b, sag, cs, x, t, night, light, endPost) {
  const k = cam.ks, w = mx(1.6, k * 0.13);
  const post = (foot, top) => {
    pPost(ctx, foot[0], foot[1], top[1], w, PAL.wood2, k);
    ctx.fillStyle = cs[0]; ctx.beginPath(); ctx.arc(top[0], top[1] - w * 0.6, w * 0.75, 0, TAU); ctx.fill();
    if (k >= 14) { ctx.strokeStyle = ink(); ctx.lineWidth = lw(k); ctx.stroke(); }
  };
  post(a0, a);
  if (endPost) post(endPost, b);
  ctx.strokeStyle = alpha(ink(), k < 14 ? 0.4 : 0.7); ctx.lineWidth = k < 14 ? 0.7 : 1;
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag * 2, b[0], b[1]); ctx.stroke();
  const rx = mx(2.4, k * 0.24), ry = mx(3, k * 0.3);
  for (let i = 1; i <= 4; i++) {
    const u = i / 5, lx = lerp(a[0], b[0], u), ly = lerp(a[1], b[1], u) + sag * 4 * u * (1 - u) + ry * 0.9 + Math.sin(t * 1.5 + x + i) * 0.6;
    const c = cs[(i + Math.round(x)) % cs.length];
    pLantern(ctx, lx, ly, rx, ry, c, k, night);
    if (night > 0.2 && i === 2) light(lx, ly, k * 2.0, c, night * 0.52);
  }
}

// a garden front: clipped bushes with flowers and a little picket fence with posts and rails
export function cfGardenFront(ctx, L, R, k, top, cs, seed, t) {
  const n = 7, r = mx(1.8, k * 0.2), fh = mx(3, k * 0.4);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, x = lerp(L[0], R[0], u), y = lerp(L[1], R[1], u) - (top ? 0 : 1);
    ctx.fillStyle = PAL.moss; ctx.beginPath(); ctx.ellipse(x, y - r * 0.6, r * 1.3, r * 0.8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(PAL.moss, 0.3); ctx.beginPath(); ctx.ellipse(x + r * 0.4, y - r * 0.35, r * 0.9, r * 0.5, 0, 0, TAU); ctx.fill();
    const fx = x + Math.sin(t + i) * 0.5, c = cs[(i + (seed || 0)) % 2];
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(fx, y - r * 1.4, r, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(c, 0.28); ctx.beginPath(); ctx.arc(fx + r * 0.35, y - r * 1.2, r * 0.65, 0, TAU); ctx.fill();
    ctx.fillStyle = tint(c, 0.4); ctx.beginPath(); ctx.arc(fx - r * 0.35, y - r * 1.7, r * 0.3, 0, TAU); ctx.fill();
    ctx.strokeStyle = alpha(ink(), 0.8); ctx.lineWidth = lw(k) * 0.8; ctx.beginPath(); ctx.arc(fx, y - r * 1.4, r, 0, TAU); ctx.stroke();
    if (i % 3 === 1) { ctx.fillStyle = cs[2]; ctx.beginPath(); ctx.arc(x + r * 0.9, y - r * 2, r * 0.7, 0, TAU); ctx.fill(); ctx.stroke(); }
  }
  // pickets: lit face, shaded side, pointed tops, a rail with an edge, ink
  const y0 = (u) => lerp(L[1], R[1], u) + 1, pw = mx(1.2, k * 0.08);
  ctx.fillStyle = shade(PAL.cream, 0.25);
  ctx.beginPath(); ctx.moveTo(L[0], y0(0) - fh * 0.55); ctx.lineTo(R[0], y0(1) - fh * 0.55); ctx.lineTo(R[0], y0(1) - fh * 0.42); ctx.lineTo(L[0], y0(0) - fh * 0.42); ctx.fill();
  for (let i = 0; i <= 8; i++) {
    const u = i / 8, x = lerp(L[0], R[0], u), y = y0(u);
    ctx.fillStyle = alpha(theme.shadeCol, 0.28); ctx.beginPath(); ctx.ellipse(x + pw, y, pw * 1.4, pw * 0.45, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.moveTo(x - pw / 2, y); ctx.lineTo(x - pw / 2, y - fh); ctx.lineTo(x, y - fh - pw * 0.8); ctx.lineTo(x + pw / 2, y - fh); ctx.lineTo(x + pw / 2, y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha(ink(), 0.85); ctx.lineWidth = lw(k) * 0.8; ctx.stroke();
  }
}

// a kite: two lit/shaded halves with a spar cross, ink, a ribbon tail with bows
export function cfKite(ctx, g, q, s, tilt, t, ph, cs, i, top) {
  ctx.strokeStyle = alpha(ink(), 0.45); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.quadraticCurveTo(lerp(g[0], q[0], 0.6), lerp(g[1], q[1], 0.25), q[0], q[1] + s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(q[0], q[1] + s);
  const bows = [];
  for (let j = 1; j <= 5; j++) { const bx = q[0] - j * s * 0.35, by = q[1] + s + Math.sin(t * 4 + j + ph) * s * 0.2 + j * s * 0.12; ctx.lineTo(bx, by); if (j % 2) bows.push([bx, by, j]); }
  ctx.stroke();
  for (const [bx, by, j] of bows) {
    const c = cs[(i + j) % 4], bw = mx(2, s * 0.22);
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - bw, by - bw * 0.6); ctx.lineTo(bx - bw, by + bw * 0.6); ctx.closePath(); ctx.moveTo(bx, by); ctx.lineTo(bx + bw, by - bw * 0.6); ctx.lineTo(bx + bw, by + bw * 0.6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha(ink(), 0.6); ctx.lineWidth = 0.8; ctx.stroke();
  }
  ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(tilt);
  const c0 = cs[i % 4], c1 = cs[(i + 1) % 4];
  ctx.fillStyle = tint(c1, 0.12); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(-s * 0.72, 0); ctx.lineTo(0, s); ctx.fill();
  ctx.fillStyle = shade(c0, 0.22); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, 0); ctx.lineTo(0, s); ctx.fill();
  ctx.fillStyle = c0; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, 0); ctx.lineTo(0, -s * 0.1); ctx.fill();
  ctx.fillStyle = alpha('#ffffff', 0.35); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(-s * 0.72, 0); ctx.lineTo(-s * 0.36, -s * 0.12); ctx.fill();
  ctx.strokeStyle = alpha(PAL.woodDark, 0.85); ctx.lineWidth = mx(1, s * 0.06); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s); ctx.moveTo(-s * 0.72, 0); ctx.lineTo(s * 0.72, 0); ctx.stroke();
  ctx.strokeStyle = ink(); ctx.lineWidth = mx(1, s * 0.07); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.72, 0); ctx.closePath(); ctx.stroke();
  ctx.restore();
  pPost(ctx, g[0], g[1], g[1] - mx(4, s * 0.45), mx(1.6, s * 0.14), PAL.woodDark, s * 2, false);
  void top;
}

// a lotus lantern floating on the pond: a leaf with a lit rim, a two-tone bloom, a ripple
export function cfLotus(ctx, p, r, cs, i, night, light, k) {
  ctx.strokeStyle = alpha('#ffffff', 0.4); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p[0], p[1] + r * 0.2, r * 1.9, r * 0.5, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = shade(PAL.moss, 0.2); ctx.beginPath(); ctx.ellipse(p[0] + r * 0.12, p[1] + r * 0.1, r * 1.45, r * 0.75, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = PAL.moss; ctx.beginPath(); ctx.ellipse(p[0], p[1], r * 1.4, r * 0.68, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = ink(); ctx.lineWidth = lw(k) * 0.8; ctx.stroke();
  const c = cs[i % 2];
  for (const [dx, sc] of [[-0.45, 0.6], [0.45, 0.6], [0, 0.85]]) {
    ctx.fillStyle = dx > 0 ? shade(c, 0.25) : c; ctx.beginPath(); ctx.ellipse(p[0] + dx * r, p[1] - r * 0.55, r * 0.45 * sc / 0.6, r * 0.85 * sc, dx * 0.6, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = cs[2]; ctx.beginPath(); ctx.ellipse(p[0], p[1] - r * 0.95, r * 0.4, r * 0.36, 0, 0, TAU); ctx.fill(); ctx.stroke();
  if (night > 0.12) light(p[0], p[1] - r * 0.7, k * 1.25, cs[0], 0.25 + night * 0.4, 0.65);
}

// an archway: two posts, a curved beam with thickness, garland blooms each lit and shaded, a lantern at the crown
export function cfArch(ctx, L, R, h, k, c1, c2, c3, night, light) {
  const mxX = (L[0] + R[0]) / 2, topY = Math.min(L[1], R[1]) - h, w = mx(2, k * 0.17);
  const beam = (dy) => { ctx.beginPath(); ctx.moveTo(L[0], topY + h * 0.25 + dy); ctx.quadraticCurveTo(mxX, topY - h * 0.2 + dy, R[0], topY + h * 0.25 + dy); };
  pPost(ctx, L[0], L[1], topY + h * 0.25, w, PAL.woodDark, k);
  pPost(ctx, R[0], R[1], topY + h * 0.25, w, PAL.woodDark, k);
  ctx.lineCap = 'round';
  beam(w * 0.5); ctx.strokeStyle = k < 14 ? alpha(ink(), 0.5) : ink(); ctx.lineWidth = k < 14 ? w * 1.15 : w * 1.5; ctx.stroke();
  beam(w * 0.3); ctx.strokeStyle = shade(PAL.woodDark, 0.2); ctx.lineWidth = w; ctx.stroke();
  beam(0); ctx.strokeStyle = tint(PAL.woodDark, 0.25); ctx.lineWidth = w * 0.5; ctx.stroke();
  for (let i = 0; i <= 6; i++) {
    const u = i / 6, qx = lerp(L[0], R[0], u), qy = topY + h * 0.25 - Math.sin(u * Math.PI) * h * 0.24;
    const c = i % 2 ? c3 : c2, rr = mx(1.8, k * 0.18);
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(qx, qy, rr, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(c, 0.28); ctx.beginPath(); ctx.arc(qx + rr * 0.35, qy + rr * 0.3, rr * 0.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = alpha(ink(), 0.8); ctx.lineWidth = lw(k) * 0.8; ctx.beginPath(); ctx.arc(qx, qy, rr, 0, TAU); ctx.stroke();
  }
  pLantern(ctx, mxX, topY + h * 0.08, mx(2, k * 0.18), mx(2.4, k * 0.22), c1, k, night);
  if (night > 0.2) light(mxX, topY + h * 0.1, k * 1.6, c1, night * 0.48);
}

// the moon gate's ring: cut stones each lit on the upper left and shaded on the lower right, with ink joints
export function cfMoonRing(ctx, cx, cy, R, k) {
  const n = 14, wd = mx(3, k * 0.42);
  ctx.lineWidth = wd + (k < 14 ? 1 : lw(k) * 2); ctx.strokeStyle = k < 14 ? alpha(ink(), 0.45) : ink(); ctx.beginPath(); ctx.arc(cx, cy, R * 0.92, 0, TAU); ctx.stroke();
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, am = (a0 + a1) / 2;
    const lit = -Math.cos(am - Math.PI * 1.25);   // facing the upper-left light
    ctx.strokeStyle = lit > 0.3 ? tint(PAL.stone, 0.3) : lit < -0.3 ? shade(PAL.stone2, 0.3) : PAL.stone;
    ctx.lineWidth = wd; ctx.beginPath(); ctx.arc(cx, cy, R * 0.92, a0 + 0.02, a1 - 0.02); ctx.stroke();
  }
  ctx.strokeStyle = alpha(ink(), 0.7); ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i < n; i++) { const an = (i / n) * TAU; ctx.moveTo(cx + Math.cos(an) * (R * 0.92 - wd / 2), cy + Math.sin(an) * (R * 0.92 - wd / 2)); ctx.lineTo(cx + Math.cos(an) * (R * 0.92 + wd / 2), cy + Math.sin(an) * (R * 0.92 + wd / 2)); }
  ctx.stroke();
}

// the cobbled road: setts of varied size and tone, each sitting in its own mortar shadow (lower right) with a lit
// upper-left edge, nearer rows larger; kerbstones with a lit top and a shaded face
// Paving seen at an oblique angle lies on the ground: setts in tone-on-tone with thin joints, a hairline kerb and no outline or drop
// shadow, so the street is a quiet plane under the buildings and never reads as a masonry wall (Art Bible, "Mine–Gate at playing zoom").
function cfFlatCobbles(ctx, P, roadZ, base, mortar, k) {
  const rows = 4, step = 0.6, rx0 = mx(1.5, k * 0.27), ry0 = mx(1.1, k * 0.13);
  for (let r = 0; r < rows; r++) {
    const off = -0.95 + (r + 0.5) * (1.9 / rows), shift = r % 2 ? step / 2 : 0;
    for (let x = 3.2 + shift; x <= 94.8; x += step) {
      const h = Math.sin(x * 12.9898 + r * 78.233) * 43758.5453, v = h - Math.floor(h);
      const p = P(x + (v - 0.5) * 0.08, roadZ(x) + off, 0), rx = rx0 * (0.9 + v * 0.18), ry = ry0 * (0.92 + (1 - v) * 0.16);
      ctx.fillStyle = mixHex(base, v < 0.3 ? mortar : v > 0.72 ? tint(base, 0.1) : base, 0.3 + v * 0.1);
      ctx.beginPath(); ctx.ellipse(p[0], p[1], rx, ry, 0, 0, TAU); ctx.fill();
    }
  }
  ctx.lineWidth = mx(1.1, k * 0.06); ctx.strokeStyle = alpha(shade(mortar, 0.12), 0.55);
  for (const e of [-0.95, 0.95]) { ctx.beginPath(); for (let x = 3; x <= 95; x += 1.5) { const p = P(x, roadZ(x) + e, 0); x === 3 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); } ctx.stroke(); }
}
export function cfCobbles(ctx, P, roadZ, base, mortar, side, k, kz, depthF) {
  if (cam.perspective) { cfFlatCobbles(ctx, P, roadZ, base, mortar, k); return; }
  const rows = side ? 3 : 4, step = side ? 0.62 : 0.6;
  const band = side ? 1.9 * k * depthF : 1.9 * kz;
  for (let r = 0; r < rows; r++) {
    const off = -0.95 + (r + 0.5) * (1.9 / rows), shift = r % 2 ? step / 2 : 0, near = side ? 0.85 + (r / (rows - 1)) * 0.3 : 1;
    const rx0 = side ? mx(2.2, k * 0.27) * near : mx(1.6, band / rows * 0.42), ry0 = side ? mx(0.8, band / rows * 0.36) * near : mx(1.4, k * 0.26);
    for (let x = 3.2 + shift; x <= 94.8; x += step) {
      const h = Math.sin(x * 12.9898 + r * 78.233) * 43758.5453, v = h - Math.floor(h);
      const p = P(x + (v - 0.5) * 0.1, roadZ(x) + off, 0), rx = rx0 * (0.85 + v * 0.3), ry = ry0 * (0.88 + (1 - v) * 0.24);
      ctx.fillStyle = shade(mortar, 0.25); ctx.beginPath(); ctx.ellipse(p[0] + rx * 0.14, p[1] + ry * 0.22, rx, ry, 0, 0, TAU); ctx.fill();
      const c = mixHex(base, v < 0.33 ? mortar : v > 0.75 ? tint(base, 0.2) : base, v < 0.33 ? 0.25 : 0.4);
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(p[0], p[1], rx * 0.94, ry * 0.9, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = alpha(tint(c, 0.5), 0.75); ctx.beginPath(); ctx.ellipse(p[0] - rx * 0.25, p[1] - ry * 0.35, rx * 0.45, mx(0.5, ry * 0.3), 0, 0, TAU); ctx.fill();
    }
  }
  for (const [e, lit] of [[-0.95, false], [0.95, true]]) {
    ctx.beginPath(); for (let x = 3; x <= 95; x += 1.5) { const p = P(x, roadZ(x) + e, 0); x === 3 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
    ctx.strokeStyle = ink(); ctx.lineWidth = mx(2.5, k * 0.2); ctx.stroke();
    ctx.strokeStyle = lit ? tint(mortar, 0.25) : shade(mortar, 0.15); ctx.lineWidth = mx(1.5, k * 0.15); ctx.stroke();
  }
}
