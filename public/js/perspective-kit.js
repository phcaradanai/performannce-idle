// The Lantern standard's drawing kit: hand-drawn volumes painted in the town's one shared three-quarter projection.
//
// Everything here draws in *world units* through the same ground axes as the scene (`pt`), so a tower, a mine, a cart and a
// cottage agree about where their bases touch the ground, how tall a unit is and which faces the viewer sees. The viewer sees
// the front (-z) face and the right (+x) face of anything standing on the ground; the warm key light comes from the upper
// left, so front faces are mid, right faces are shaded and cool, tops are lightest, and round things shade left to right.
import { AX, AZ, BX, BZ, LIFT, VIEWER } from './perspective.js';
import { PAL, alpha, mixHex, shade, tint, mulberry, TAU, theme } from './util.js';
import { contourWidth } from './contours.js';
import { brush } from './perspective-buildings.js';

export const pt = (x, z, y = 0) => [AX * x + AZ * z, BX * x + BZ * z - LIFT * y];
// world height that shows as `h` screen units: the oblique camera foreshortens height by LIFT
export const SCREEN_Y = 1 / LIFT;
// the front arc of a ring on the ground (the half the viewer sees), as the angle range of its parameter
const FRONT_TH = Math.atan2(VIEWER[1], VIEWER[0]), FRONT_A0 = FRONT_TH - Math.PI / 2, FRONT_A1 = FRONT_TH + Math.PI / 2;
// the viewer's direction on the ground (from far to near), unit length
export const TOWARD = VIEWER;
// the light's direction on the ground: shadows fall toward +x and toward the viewer
export const SHADOW_DIR = [0.9, -0.43];

function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cross(up.at(-2), up.at(-1), q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop();
  return lo.concat(up);
}

export function kit(g, px) {
  const b = brush(g, px);
  const lw = (w = 0.95) => contourWidth(px, w);
  const edge = (c, a = 0.66) => alpha(mixHex(PAL.ink, shade(c, 0.38), 0.3), a);
  const seam = (c, a = 0.4) => alpha(shade(c, 0.34), a);
  const trace = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
  const ramp = (x0, x1, col, lit = 0.2, dark = 0.3) => {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, tint(col, lit)); gr.addColorStop(0.38, col); gr.addColorStop(0.76, shade(col, dark * 0.72)); gr.addColorStop(1, shade(col, dark));
    return gr;
  };
  const ring = (cx, cz, r, y, n = 28, rz = r) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return pt(cx + r * Math.cos(a), cz + rz * Math.sin(a), y); });
  const arc = (cx, cz, r, y, a0 = FRONT_A0, a1 = FRONT_A1, n = 18, rz = r) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * (i / n); return pt(cx + r * Math.cos(a), cz + rz * Math.sin(a), y); });

  // A soft shadow cast by a footprint (convex polygon of [x, z] points) toward the lower right, plus a tight darker contact
  // band along the base. `len` is how far the shadow reaches in world units; it is baked, so it stays short and the
  // renderer's own long cast shadow still follows the day.
  function castFoot(foot, len = 1.0, strength = 0.26) {
    const sx = SHADOW_DIR[0] * len, sz = SHADOW_DIR[1] * len;
    const pts = [];
    for (const [x, z] of foot) { pts.push(pt(x, z), pt(x + sx, z + sz)); }
    const h = hull(pts);
    const a = pt(0, 0), c = pt(sx, sz);
    const gr = g.createLinearGradient(a[0], a[1], a[0] + (c[0] - a[0]) * 1.1, a[1] + (c[1] - a[1]) * 1.1);
    gr.addColorStop(0, alpha(theme.shadeCol, strength)); gr.addColorStop(0.6, alpha(theme.shadeCol, strength * 0.55)); gr.addColorStop(1, alpha(theme.shadeCol, 0));
    trace(h); g.closePath(); g.fillStyle = gr; g.fill();
    // contact: the darkest line sits right under the wall, on the side away from the light as well
    const f = foot.map(([x, z]) => pt(x, z));
    trace(f); g.closePath(); g.lineJoin = 'round';
    g.strokeStyle = alpha(theme.shadeCol, strength * 0.9); g.lineWidth = lw(2.2); g.stroke();
    g.fillStyle = alpha(theme.shadeCol, strength * 0.55); g.fill();
  }

  // a straight or tapered round shaft: the lit left side wraps to a shaded right side, courses curve with the form
  function roundShaft(o) {
    const { x = 0, z = 0, r0, r1 = r0, y0 = 0, y1, col, courses = 0.42, seed = 1, bend = null, steps = bend ? 8 : 1, joints = true, band = null } = o;
    const rng = mulberry(seed);
    const C = (t) => (bend ? bend(t) : [x, z]);
    const R = (t) => r0 + (r1 - r0) * t, Y = (t) => y0 + (y1 - y0) * t;
    for (let s = 0; s < steps; s++) {
      const ta = s / steps, tb = (s + 1) / steps;
      const [ax, az] = C(ta), [bx, bz] = C(tb);
      const bot = arc(ax, az, R(ta), Y(ta)), top = arc(bx, bz, R(tb), Y(tb)).reverse();
      const poly = bot.concat(top);
      const xs = poly.map((q) => q[0]);
      trace(poly); g.closePath();
      g.fillStyle = ramp(Math.min(...xs), Math.max(...xs), col, 0.22, 0.34); g.fill();
    }
    // courses and staggered joints follow the curve of each ring
    if (courses) {
      const n = Math.max(2, Math.round((Y(1) - Y(0)) / courses));
      for (let j = 1; j < n; j++) {
        const t = j / n, [cx, cz] = C(t), r = R(t);
        trace(arc(cx, cz, r, Y(t), FRONT_A0 + 0.03, FRONT_A1 - 0.03)); g.strokeStyle = seam(col, 0.5); g.lineWidth = lw(0.5); g.stroke();
        if (joints) {
          const dA = Math.max(0.28, 0.6 / r), off = (j % 2) * dA * 0.5 + rng() * 0.08, t2 = Math.min(1, t + 1 / n), [c2x, c2z] = C(t2);
          g.beginPath();
          for (let a = FRONT_A0 + off + dA * 0.4; a < FRONT_A1 - 0.1; a += dA) {
            const p0 = pt(cx + r * Math.cos(a), cz + r * Math.sin(a), Y(t)), p1 = pt(c2x + R(t2) * Math.cos(a), c2z + R(t2) * Math.sin(a), Y(t2));
            g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]);
          }
          g.strokeStyle = seam(col, 0.3); g.lineWidth = lw(0.42); g.stroke();
        }
      }
    }
    if (band) {   // a painted or carved band at a fraction of the height: [t0, t1, colour]
      const [t0, t1, bc] = band; const [c0x, c0z] = C(t0), [c1x, c1z] = C(t1);
      const lo = arc(c0x, c0z, R(t0) + 0.01, Y(t0)), hi = arc(c1x, c1z, R(t1) + 0.01, Y(t1)).reverse();
      const poly = lo.concat(hi), xs = poly.map((q) => q[0]);
      trace(poly); g.closePath(); g.fillStyle = ramp(Math.min(...xs), Math.max(...xs), bc, 0.18, 0.3); g.fill();
      g.strokeStyle = edge(bc, 0.45); g.lineWidth = lw(0.6); g.stroke();
    }
    // the base takes the ground's shade; the silhouette gets the shared contour
    const [bx0, bz0] = C(0), [tx, tz] = C(1);
    const base = arc(bx0, bz0, R(0), Y(0)), top = arc(tx, tz, R(1), Y(1));
    const xs0 = base.map((q) => q[0]);
    const ao = g.createLinearGradient(0, base[Math.floor(base.length / 2)][1] - LIFT * (Y(1) - Y(0)) * 0.22, 0, base[Math.floor(base.length / 2)][1]);
    ao.addColorStop(0, alpha(theme.shadeCol, 0)); ao.addColorStop(1, alpha(theme.shadeCol, 0.22));
    trace(base.concat(arc(bx0, bz0, R(0), Y(0) + (Y(1) - Y(0)) * 0.22).reverse())); g.closePath(); g.fillStyle = ao; g.fill();
    g.strokeStyle = edge(col); g.lineWidth = lw(1);
    trace(base); g.stroke();
    g.beginPath(); g.moveTo(...base[0]); g.lineTo(...top[0]); g.moveTo(...base.at(-1)); g.lineTo(...top.at(-1)); g.stroke();
    void xs0;
    return { top: (t = 1) => [C(t), R(t), Y(t)] };
  }

  // the flat round top of a shaft or platform
  function disc(cx, cz, r, y, col, o = {}) {
    const pts = ring(cx, cz, r, y, 28, o.rz ?? r);
    trace(pts); g.closePath();
    const xs = pts.map((q) => q[0]);
    g.fillStyle = ramp(Math.min(...xs), Math.max(...xs), tint(col, 0.18), 0.1, 0.18); g.fill();
    g.strokeStyle = edge(col, o.soft ? 0.4 : 0.66); g.lineWidth = lw(o.soft ? 0.7 : 0.95); g.stroke();
    return pts;
  }

  // a cone or witch hat: broad brim, lit left, shaded right, rows of shingles that curve with the brim
  function coneRoof(o) {
    const { x = 0, z = 0, r, y, h, col, tx = 0, tz = 0, rows = 5, seed = 3, brim = 0.1, bendTo = null } = o;
    const rng = mulberry(seed), R = r + brim;
    const tip = pt(x + tx, z + tz, y + h);
    const base = arc(x, z, R, y), L = pt(x + R * Math.cos(Math.PI * 7 / 6), z + R * Math.sin(Math.PI * 7 / 6), y), Rt = pt(x + R * Math.cos(Math.PI / 6), z + R * Math.sin(Math.PI / 6), y);
    const sil = [L, ...(bendTo ? [bendTo] : []), tip, Rt, ...base.slice().reverse()];
    const xs = [L[0], Rt[0], tip[0]];
    trace(sil); g.closePath(); g.fillStyle = ramp(Math.min(...xs), Math.max(...xs), col, 0.2, 0.34); g.fill();
    g.save(); g.clip();
    // rows of shingles
    for (let i = 1; i < rows; i++) {
      const u = i / rows, rr = R * (1 - u);
      trace(arc(x + tx * u, z + tz * u, rr, y + h * u, FRONT_A0 - 0.2, FRONT_A1 + 0.2)); g.strokeStyle = seam(col, 0.5); g.lineWidth = lw(0.55); g.stroke();
      g.beginPath();
      const dA = Math.max(0.4, 0.8 / Math.max(rr, 0.2)), off = (i % 2) * dA * 0.5 + rng() * 0.1;
      for (let a = FRONT_A0 - 0.1 + off; a < FRONT_A1 + 0.1; a += dA) {
        const p0 = pt(x + tx * u + rr * Math.cos(a), z + tz * u + rr * Math.sin(a), y + h * u), u2 = (i + 1) / rows, r2 = R * (1 - u2);
        const p1 = pt(x + tx * u2 + r2 * Math.cos(a), z + tz * u2 + r2 * Math.sin(a), y + h * u2);
        g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]);
      }
      g.strokeStyle = seam(col, 0.28); g.lineWidth = lw(0.4); g.stroke();
    }
    // the sunlit edge near the left tangent
    g.strokeStyle = alpha(tint(col, 0.5), 0.35); g.lineWidth = lw(1.2); g.beginPath(); g.moveTo(...L); g.lineTo(...tip); g.stroke();
    g.restore();
    g.strokeStyle = edge(col, 0.72); g.lineWidth = lw(1.05); trace(sil); g.closePath(); g.stroke();
    // the brim's shaded underside, just under the front edge
    trace(arc(x, z, R, y - 0.01, FRONT_A0 + 0.1, FRONT_A1 - 0.1)); g.strokeStyle = alpha(theme.shadeCol, 0.34); g.lineWidth = lw(2.4); g.stroke();
    return { tip };
  }

  // a hipped (four-sided) roof over [x0..x1] x [z0..z1]: the viewer sees the front slope and the right slope
  function hipRoof(o) {
    const { x0, x1, z0, z1, y, h, ov = 0.28, col, rows = 4, seed = 5, ax = (x0 + x1) / 2, az = (z0 + z1) / 2 } = o;
    const rng = mulberry(seed);
    const a = [x0 - ov, z0 - ov], bb = [x1 + ov, z0 - ov], c = [x1 + ov, z1 + ov];
    const ap = [ax, az, y + h];
    const slopeFront = [[a[0], a[1], y], [bb[0], bb[1], y], ap];
    const slopeRight = [[bb[0], bb[1], y], [c[0], c[1], y], ap];
    // eave undersides read as a soft shade line, then the two planes
    const planeShade = (P, col2, dark) => {
      const q = P.map((v) => pt(...v));
      trace(q); g.closePath();
      const ys = q.map((v) => v[1]);
      const gr = g.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
      gr.addColorStop(0, tint(col2, 0.16)); gr.addColorStop(1, shade(col2, dark));
      g.fillStyle = gr; g.fill();
    };
    planeShade(slopeRight, shade(col, 0.22), 0.1);
    planeShade(slopeFront, col, 0.14);
    // courses on both planes, running parallel to the eave and narrowing toward the apex
    for (const [P, dim] of [[slopeFront, 0], [slopeRight, 0.18]]) {
      for (let i = 1; i < rows; i++) {
        const u = i / rows;
        const p0 = [P[0][0] + (ap[0] - P[0][0]) * u, P[0][1] + (ap[1] - P[0][1]) * u, P[0][2] + (ap[2] - P[0][2]) * u];
        const p1 = [P[1][0] + (ap[0] - P[1][0]) * u, P[1][1] + (ap[1] - P[1][1]) * u, P[1][2] + (ap[2] - P[1][2]) * u];
        const q0 = pt(...p0), q1 = pt(...p1);
        g.beginPath(); g.moveTo(...q0); g.lineTo(...q1); g.strokeStyle = seam(shade(col, dim), 0.55); g.lineWidth = lw(0.55); g.stroke();
        const u2 = (i + 1) / rows;
        const r0 = [P[0][0] + (ap[0] - P[0][0]) * u2, P[0][1] + (ap[1] - P[0][1]) * u2, P[0][2] + (ap[2] - P[0][2]) * u2];
        const r1 = [P[1][0] + (ap[0] - P[1][0]) * u2, P[1][1] + (ap[1] - P[1][1]) * u2, P[1][2] + (ap[2] - P[1][2]) * u2];
        const n = Math.max(2, Math.round((1 - u) * 6));
        g.beginPath();
        for (let k = 0; k < n; k++) {
          const f = (k + 0.5 + (i % 2) * 0.5) / (n + 0.5); if (f > 1) continue;
          const A = pt(p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, p0[2] + (p1[2] - p0[2]) * f);
          const B = pt(r0[0] + (r1[0] - r0[0]) * f, r0[1] + (r1[1] - r0[1]) * f, r0[2] + (r1[2] - r0[2]) * f);
          g.moveTo(...A); g.lineTo(...B);
        }
        g.strokeStyle = seam(shade(col, dim), 0.3); g.lineWidth = lw(0.4); g.stroke();
      }
    }
    // the hip line is the one lit edge; the eaves cast a soft band
    const hipA = pt(bb[0], bb[1], y), apx = pt(...ap);
    g.beginPath(); g.moveTo(...hipA); g.lineTo(...apx); g.strokeStyle = alpha(tint(col, 0.45), 0.5); g.lineWidth = lw(1.2); g.stroke();
    for (const P of [slopeRight, slopeFront]) { trace(P.map((v) => pt(...v))); g.closePath(); g.strokeStyle = edge(col, 0.72); g.lineWidth = lw(1.05); g.stroke(); }
    void rng;
    return { apex: apx };
  }

  // squared tapered stone volume: front and right faces with courses, quoins on the corner, a lit top
  function stoneBlock(o) {
    const { x0, x1, z0, z1, y0, y1, inset = 0, col, seed = 7, course = 0.46, top = true, topCol = tint(col, 0.2) } = o;
    const rng = mulberry(seed);
    const fl = [x0, z0, y0], fr = [x1, z0, y0], flt = [x0 + inset, z0 + inset, y1], frt = [x1 - inset, z0 + inset, y1];
    const br = [x1, z1, y0], brt = [x1 - inset, z1 - inset, y1];
    b.plane([fl, fr, frt, flt], col, 0.12);
    b.plane([fr, br, brt, frt], shade(col, 0.24), 0.1);
    const n = Math.max(2, Math.round((y1 - y0) / course));
    const lerp3 = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
    for (let j = 1; j < n; j++) {
      const t = j / n;
      const l = lerp3(fl, flt, t), r = lerp3(fr, frt, t), rb = lerp3(br, brt, t);
      g.beginPath(); g.moveTo(...pt(...l)); g.lineTo(...pt(...r)); g.lineTo(...pt(...rb));
      g.strokeStyle = seam(col, 0.5); g.lineWidth = lw(0.5); g.stroke();
      const t2 = (j + 1) / n, l2 = lerp3(fl, flt, t2), r2 = lerp3(fr, frt, t2), rb2 = lerp3(br, brt, t2);
      g.beginPath();
      const w = Math.hypot(r[0] - l[0], r[1] - l[1]);
      for (let a = 0.3 + (j % 2) * 0.3 + rng() * 0.15; a < w - 0.1; a += 0.62) {
        const f = a / w, p0 = [l[0] + (r[0] - l[0]) * f, l[1] + (r[1] - l[1]) * f, l[2] + (r[2] - l[2]) * f], p1 = [l2[0] + (r2[0] - l2[0]) * f, l2[1] + (r2[1] - l2[1]) * f, l2[2] + (r2[2] - l2[2]) * f];
        g.moveTo(...pt(...p0)); g.lineTo(...pt(...p1));
      }
      const d = Math.hypot(rb[0] - r[0], rb[1] - r[1]);
      for (let a = 0.25 + (j % 2) * 0.3; a < d - 0.1; a += 0.62) {
        const f = a / d, p0 = [r[0] + (rb[0] - r[0]) * f, r[1] + (rb[1] - r[1]) * f, r[2] + (rb[2] - r[2]) * f], p1 = [r2[0] + (rb2[0] - r2[0]) * f, r2[1] + (rb2[1] - r2[1]) * f, r2[2] + (rb2[2] - r2[2]) * f];
        g.moveTo(...pt(...p0)); g.lineTo(...pt(...p1));
      }
      g.strokeStyle = seam(col, 0.3); g.lineWidth = lw(0.4); g.stroke();
    }
    // lighter quoins down the near corner give the block its edge
    g.beginPath(); g.moveTo(...pt(...fr)); g.lineTo(...pt(...frt)); g.strokeStyle = alpha(tint(col, 0.5), 0.5); g.lineWidth = lw(1.5); g.stroke();
    // base shade: the foot of the wall sits in its own shadow
    const bl = pt(...fl), brr = pt(...fr), bk = pt(...br);
    const gr = g.createLinearGradient(0, bl[1] - LIFT * (y1 - y0) * 0.3, 0, bl[1]);
    gr.addColorStop(0, alpha(theme.shadeCol, 0)); gr.addColorStop(1, alpha(theme.shadeCol, 0.2));
    trace([pt(...fl), pt(...fr), pt(fr[0], fr[1], y0 + (y1 - y0) * 0.3), pt(fl[0], fl[1], y0 + (y1 - y0) * 0.3)]); g.closePath(); g.fillStyle = gr; g.fill();
    void brr; void bk;
    if (top) b.plane([[x0 + inset, z0 + inset, y1], [x1 - inset, z0 + inset, y1], [x1 - inset, z1 - inset, y1], [x0 + inset, z1 - inset, y1]], topCol, 0.1);
  }

  // steps down toward the viewer from a landing at (x..x+w, z0) at height `top`
  function stairs(x, z0, w, n, top, run = 0.32, col = PAL.stone2) {
    const rise = top / n;
    for (let j = 0; j < n; j++) {
      const z = z0 - run * (j + 1), h = top - j * rise;
      b.plane([[x, z, 0], [x + w, z, 0], [x + w, z, h], [x, z, h]], shade(col, 0.04 + j * 0.02), 0.08);   // riser
      b.plane([[x + w, z, 0], [x + w, z + run, 0], [x + w, z + run, h], [x + w, z, h]], shade(col, 0.28), 0.08);   // right cheek
      b.plane([[x, z, h], [x + w, z, h], [x + w, z + run, h], [x, z + run, h]], tint(col, 0.22), 0.08);   // tread
    }
  }

  // a box turned to face along (ux, uz): carts, boats, rails, rafts. Faces the viewer cannot see are skipped.
  function obox(o) {
    const { cx, cz, ux, uz, len, wid, y0 = 0, h, col, cap = tint(col, 0.2), top = true } = o;
    const vx = -uz, vz = ux;   // across
    const P = (a, c, y) => [cx + ux * a * len / 2 + vx * c * wid / 2, cz + uz * a * len / 2 + vz * c * wid / 2, y];
    const faces = [[[1, 0], [P(1, -1, y0), P(1, 1, y0), P(1, 1, y0 + h), P(1, -1, y0 + h)]], [[-1, 0], [P(-1, 1, y0), P(-1, -1, y0), P(-1, -1, y0 + h), P(-1, 1, y0 + h)]],
      [[0, 1], [P(-1, 1, y0), P(1, 1, y0), P(1, 1, y0 + h), P(-1, 1, y0 + h)]], [[0, -1], [P(1, -1, y0), P(-1, -1, y0), P(-1, -1, y0 + h), P(1, -1, y0 + h)]]];
    const out = [];
    for (const [[na, nc], quad] of faces) {
      const nx = ux * na + vx * nc, nz = uz * na + vz * nc;
      const vis = nx * TOWARD[0] + nz * TOWARD[1];
      if (vis <= 0.02) continue;
      const lit = nx * -0.9 + nz * 0.42;   // toward the light
      out.push({ quad, lit, vis });
    }
    out.sort((p, q) => p.vis - q.vis);
    for (const f of out) b.plane(f.quad, f.lit > 0.1 ? tint(col, 0.04 + f.lit * 0.08) : shade(col, 0.1 + Math.min(0.2, -f.lit * 0.22 + 0.1)), 0.1);
    if (top) b.plane([P(-1, -1, y0 + h), P(1, -1, y0 + h), P(1, 1, y0 + h), P(-1, 1, y0 + h)], cap, 0.08);
    return { P };
  }

  return { ...b, pt, lw, edge, seam, trace, ramp, ring, arc, castFoot, roundShaft, disc, coneRoof, hipRoof, stoneBlock, stairs, obox, hull };
}
