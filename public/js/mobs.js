// Mobs of the Rift Packs: each pack opens onto its own world with three kinds of foe.
// Drawn in local space: origin at the feet, +x is the way the mob faces, sz = its size in px.
// C(colour) whitens a colour while the mob flashes from a hit.
import { PAL, alpha, mixHex, tint, shade, TAU, H } from './util.js';

const ell = (g, x, y, rx, ry, r = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), r, 0, TAU); g.fill(); };
const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, TAU); g.fill(); };
const rim = (g, c = '#3b2e45', w = 1) => { g.strokeStyle = alpha(shade(c, 0.52), 0.72); g.lineWidth = Math.max(0.9, w); g.stroke(); };
const stroke = (g, col, w, pts) => { g.strokeStyle = col; g.lineWidth = Math.max(1, w); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
function eyes(g, x, y, r, gap = 1.6) {
  g.fillStyle = H('#fffaf2'); circ(g, x, y, r); circ(g, x + r * gap, y, r);
  g.fillStyle = H('#3b2e45'); circ(g, x + r * 0.3, y, r * 0.55); circ(g, x + r * (gap + 0.3), y, r * 0.55);
}
function shaded(g, c, x, y, r) { const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.05, x, y, r * 1.1); gr.addColorStop(0, tint(c, 0.4)); gr.addColorStop(1, shade(c, 0.12)); return gr; }
const legs = (g, col, w, xs, y0, len, ph, amp) => xs.forEach((x, i) => stroke(g, col, w, [[x, y0], [x + Math.sin(ph * 2 + i * 1.7) * amp, y0 + len]]));

export const MOBS = {
  // ------------------------------------------------------------ the tide (coast)
  crab(g, sz, e, t, C, ph) {
    const c = C(H('#e39b84')), y = -0.32 * sz;
    legs(g, C(shade(H('#e39b84'), 0.25)), 0.06 * sz, [-0.3, -0.15, 0.12, 0.28].map((k) => k * sz), y + 0.08 * sz, 0.24 * sz, ph * 1.5, 0.08 * sz);
    g.fillStyle = shaded(g, c, 0, y, 0.38 * sz); ell(g, 0, y, 0.4 * sz, 0.24 * sz);
    const snap = Math.max(0, Math.sin(ph * 1.3)) * 0.4;
    for (const k of [-1, 1]) {
      g.fillStyle = c; ell(g, (0.36 + 0.05 * k) * sz, y - (0.18 - 0.05 * k) * sz, 0.13 * sz, 0.1 * sz, -0.4 - snap * k);
      g.fillStyle = C(tint(H('#e39b84'), 0.25)); ell(g, (0.44 + 0.05 * k) * sz, y - (0.24 - 0.05 * k) * sz, 0.07 * sz, 0.05 * sz, -0.6 - snap * k);
    }
    stroke(g, C(shade(c, 0.3)), 0.04 * sz, [[0.05 * sz, y - 0.2 * sz], [0.08 * sz, y - 0.36 * sz]]); stroke(g, C(shade(c, 0.3)), 0.04 * sz, [[0.18 * sz, y - 0.2 * sz], [0.22 * sz, y - 0.36 * sz]]);
    eyes(g, 0.06 * sz, y - 0.38 * sz, 0.055 * sz, 2.6);
  },
  jelly(g, sz, e, t, C, ph) {
    const c = C(H('#b8a6e0')), pulse = 1 + Math.sin(ph * 2) * 0.1, y = -0.55 * sz;
    g.strokeStyle = alpha(C(H('#d6c9f0')), 0.8); g.lineWidth = Math.max(1, 0.04 * sz);
    for (let i = 0; i < 5; i++) { const x = (-0.24 + i * 0.12) * sz; g.beginPath(); g.moveTo(x, y); for (let k = 1; k <= 4; k++) g.lineTo(x + Math.sin(ph * 2 + i + k) * 0.05 * sz, y + k * 0.12 * sz); g.stroke(); }
    g.fillStyle = alpha(c, 0.85); g.beginPath(); g.ellipse(0, y, 0.34 * sz * pulse, 0.3 * sz / pulse, 0, Math.PI, 0); g.closePath(); g.fill();
    g.fillStyle = alpha(H('#ffffff'), 0.45); ell(g, -0.1 * sz, y - 0.18 * sz, 0.08 * sz, 0.05 * sz, -0.5);
    eyes(g, 0.02 * sz, y - 0.1 * sz, 0.045 * sz, 2.4);
  },
  puffer(g, sz, e, t, C, ph) {
    const puff = e.hit > 0 ? 1.35 : 1 + Math.max(0, Math.sin(ph * 0.7)) * 0.12, c = C(H('#e6c77e')), y = -0.42 * sz, r = 0.3 * sz * puff;
    g.fillStyle = c; g.beginPath(); g.moveTo(-r * 0.9, y); g.lineTo(-r * 1.5, y - r * 0.5 + Math.sin(ph * 3) * r * 0.2); g.lineTo(-r * 1.5, y + r * 0.5 + Math.sin(ph * 3) * r * 0.2); g.fill();
    g.fillStyle = shaded(g, c, 0, y, r); circ(g, 0, y, r);
    g.fillStyle = C(shade(H('#e6c77e'), 0.3));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); g.lineTo(Math.cos(a + 0.12) * r * 1.22, y + Math.sin(a + 0.12) * r * 1.22); g.lineTo(Math.cos(a + 0.24) * r * 0.92, y + Math.sin(a + 0.24) * r * 0.92); g.fill(); }
    g.fillStyle = C(H('#fff6e0')); ell(g, 0.05 * sz, y + r * 0.45, r * 0.6, r * 0.35);
    eyes(g, 0.08 * sz, y - r * 0.25, 0.06 * sz, 1.9);
  },
  // a sea raider: striped shirt, knotted headscarf, a wooden cutlass, sea legs
  raider(g, sz, e, t, C, ph) {
    const sw = Math.sin(ph * 2) * 0.08 * sz, y = 0;
    g.fillStyle = C(H('#4b4a63')); g.fillRect(-0.13 * sz + sw, y - 0.38 * sz, 0.1 * sz, 0.38 * sz); g.fillRect(0.03 * sz - sw, y - 0.38 * sz, 0.1 * sz, 0.38 * sz);
    g.fillStyle = C(H('#f3ece0')); g.beginPath(); g.roundRect(-0.18 * sz, y - 0.78 * sz, 0.36 * sz, 0.42 * sz, 0.08 * sz); g.fill();
    g.fillStyle = C(H('#5f8fb0')); for (let i = 0; i < 3; i++) g.fillRect(-0.18 * sz, y - (0.72 - i * 0.12) * sz, 0.36 * sz, 0.05 * sz);
    g.fillStyle = C(H('#8c5a3e')); g.fillRect(-0.18 * sz, y - 0.42 * sz, 0.36 * sz, 0.06 * sz);
    g.fillStyle = C(H('#d9a582')); g.beginPath(); g.arc(0.03 * sz, y - 0.9 * sz, 0.14 * sz, 0, TAU); g.fill();
    g.fillStyle = C(H('#c9584f')); g.beginPath(); g.ellipse(0.0, y - 0.98 * sz, 0.16 * sz, 0.08 * sz, 0, Math.PI, 0); g.fill();
    stroke(g, C(H('#c9584f')), 0.05 * sz, [[-0.14 * sz, y - 0.97 * sz], [-0.26 * sz, y - 0.9 * sz + Math.sin(t * 6) * 0.03 * sz]]);
    g.fillStyle = C(H('#3b2e45')); circ(g, 0.1 * sz, y - 0.91 * sz, 0.025 * sz); g.fillRect(0.0, y - 0.95 * sz, 0.14 * sz, 0.015 * sz + 0.5);
    const swing = Math.sin(ph * 1.3) * 0.4;
    g.save(); g.translate(0.18 * sz, y - 0.6 * sz); g.rotate(-0.6 + swing);
    g.fillStyle = C(H('#d8cdb8')); g.fillRect(0, -0.03 * sz, 0.42 * sz, 0.06 * sz); g.fillStyle = C(H('#e2c27a')); g.fillRect(-0.03 * sz, -0.07 * sz, 0.05 * sz, 0.14 * sz);
    g.restore();
  },
  // ------------------------------------------------------------ the dune (desert)
  mummy(g, sz, e, t, C, ph) {
    const sw = Math.sin(ph * 1.6) * 0.06 * sz, y = 0, c = C(H('#efe4cc')), band = C(H('#cdbb99'));
    g.fillStyle = c; g.fillRect(-0.12 * sz + sw, y - 0.4 * sz, 0.11 * sz, 0.4 * sz); g.fillRect(0.02 * sz - sw, y - 0.4 * sz, 0.11 * sz, 0.4 * sz);
    g.beginPath(); g.roundRect(-0.19 * sz, y - 0.86 * sz, 0.38 * sz, 0.5 * sz, 0.12 * sz); g.fill(); rim(g, band, 0.025 * sz);
    g.beginPath(); g.arc(0.02 * sz, y - 0.98 * sz, 0.16 * sz, 0, TAU); g.fill(); rim(g, band, 0.025 * sz);
    g.strokeStyle = band; g.lineWidth = Math.max(1, 0.025 * sz);
    for (let i = 0; i < 6; i++) { const yy = y - (0.42 + i * 0.1) * sz; g.beginPath(); g.moveTo(-0.19 * sz, yy + 0.03 * sz); g.lineTo(0.19 * sz, yy - 0.02 * sz); g.stroke(); }
    for (let i = 0; i < 3; i++) { const yy = y - (0.9 + i * 0.07) * sz; g.beginPath(); g.moveTo(-0.13 * sz, yy); g.lineTo(0.17 * sz, yy - 0.03 * sz); g.stroke(); }
    // arms out in front, a loose wrapping trailing behind
    stroke(g, c, 0.1 * sz, [[0.12 * sz, y - 0.74 * sz], [0.42 * sz, y - 0.72 * sz + Math.sin(ph) * 0.03 * sz]]);
    stroke(g, band, 0.04 * sz, [[-0.18 * sz, y - 0.6 * sz], [-0.38 * sz, y - 0.5 * sz + Math.sin(t * 5) * 0.05 * sz], [-0.5 * sz, y - 0.56 * sz]]);
    g.fillStyle = C(H('#3b2e45')); g.fillRect(0.0, y - 1.02 * sz, 0.17 * sz, 0.05 * sz);
    g.fillStyle = C(H('#9be0d0')); circ(g, 0.06 * sz, y - 1.0 * sz, 0.022 * sz); circ(g, 0.13 * sz, y - 1.0 * sz, 0.022 * sz);
  },
  // ------------------------------------------------------------ the frost: a shaggy, friendly-looking yeti cub (it still bites the gate)
  yeti(g, sz, e, t, C, ph) {
    const sw = Math.sin(ph * 1.5) * 0.06 * sz, y = 0, c = C(H('#f4f6fa'));
    g.fillStyle = C(H('#b9c6d6')); g.fillRect(-0.18 * sz + sw, y - 0.3 * sz, 0.14 * sz, 0.3 * sz); g.fillRect(0.04 * sz - sw, y - 0.3 * sz, 0.14 * sz, 0.3 * sz);
    g.fillStyle = shaded(g, c, 0, y - 0.62 * sz, 0.42 * sz); ell(g, 0, y - 0.62 * sz, 0.36 * sz, 0.4 * sz); rim(g, H('#7a8ea8'), 0.03 * sz);
    g.fillStyle = c; for (let i = 0; i < 7; i++) { const a = Math.PI * (0.1 + i * 0.13); circ(g, Math.cos(a) * 0.34 * sz, y - 0.62 * sz - Math.sin(a) * 0.38 * sz, 0.08 * sz); }
    g.fillStyle = C(H('#a9b8d8')); ell(g, 0.12 * sz, y - 0.78 * sz, 0.17 * sz, 0.14 * sz);
    eyes(g, 0.06 * sz, y - 0.82 * sz, 0.04 * sz, 2.2);
    g.fillStyle = C(H('#ffffff')); g.beginPath(); g.moveTo(0.1 * sz, y - 0.72 * sz); g.lineTo(0.13 * sz, y - 0.67 * sz); g.lineTo(0.16 * sz, y - 0.72 * sz); g.fill();
    stroke(g, c, 0.13 * sz, [[0.25 * sz, y - 0.62 * sz], [0.38 * sz, y - 0.38 * sz + Math.sin(ph) * 0.04 * sz]]);
  },
  beetle(g, sz, e, t, C, ph) {
    const c = C(H('#6f8f8a')), y = -0.3 * sz;
    legs(g, C(H('#3b2e45')), 0.05 * sz, [-0.25, -0.05, 0.18].map((k) => k * sz), y + 0.05 * sz, 0.25 * sz, ph * 1.6, 0.07 * sz);
    g.fillStyle = shaded(g, c, 0, y - 0.05 * sz, 0.42 * sz); g.beginPath(); g.ellipse(-0.04 * sz, y - 0.06 * sz, 0.4 * sz, 0.3 * sz, 0, Math.PI, 0); g.closePath(); g.fill();
    stroke(g, alpha(C(H('#d9e7d8')), 0.6), 0.03 * sz, [[-0.04 * sz, y - 0.36 * sz], [-0.04 * sz, y - 0.06 * sz]]);
    g.fillStyle = C(H('#4d625f')); ell(g, 0.38 * sz, y - 0.06 * sz, 0.13 * sz, 0.12 * sz);
    stroke(g, C(H('#4d625f')), 0.06 * sz, [[0.42 * sz, y - 0.12 * sz], [0.6 * sz, y - 0.42 * sz], [0.5 * sz, y - 0.5 * sz]]);
    g.fillStyle = alpha(H('#ffffff'), 0.35); ell(g, -0.18 * sz, y - 0.24 * sz, 0.1 * sz, 0.05 * sz, -0.3);
    eyes(g, 0.4 * sz, y - 0.1 * sz, 0.04 * sz, 1.8);
  },
  locust(g, sz, e, t, C, ph) {
    const c = C(H('#b6c27a')), y = -0.32 * sz, flap = e.alt > 0.1 ? Math.sin(t * 40) * 0.5 : 0;
    stroke(g, C(shade(H('#b6c27a'), 0.3)), 0.06 * sz, [[-0.1 * sz, y + 0.05 * sz], [-0.3 * sz, y - 0.25 * sz], [-0.38 * sz, y + 0.28 * sz]]);
    g.fillStyle = alpha(C(H('#f2ecc8')), 0.7); ell(g, -0.15 * sz, y - 0.14 * sz, 0.34 * sz, 0.1 * sz, -0.2 + flap);
    g.fillStyle = shaded(g, c, 0, y, 0.3 * sz); ell(g, 0, y, 0.36 * sz, 0.13 * sz);
    g.fillStyle = c; ell(g, 0.3 * sz, y - 0.06 * sz, 0.12 * sz, 0.11 * sz);
    stroke(g, C(H('#7d8650')), 0.025 * sz, [[0.34 * sz, y - 0.14 * sz], [0.5 * sz, y - 0.42 * sz]]);
    legs(g, C(H('#7d8650')), 0.04 * sz, [0.05 * sz, 0.18 * sz], y + 0.08 * sz, 0.22 * sz, ph, 0.05 * sz);
    eyes(g, 0.33 * sz, y - 0.09 * sz, 0.04 * sz, 1.4);
  },
  scorpion(g, sz, e, t, C, ph) {
    const c = C(H('#d39a6a')), y = -0.22 * sz;
    legs(g, C(shade(H('#d39a6a'), 0.3)), 0.045 * sz, [-0.3, -0.15, 0, 0.15].map((k) => k * sz), y + 0.04 * sz, 0.18 * sz, ph * 1.7, 0.06 * sz);
    g.fillStyle = shaded(g, c, 0, y, 0.3 * sz); ell(g, 0, y, 0.32 * sz, 0.13 * sz);
    // the tail curls over, ready to tap
    const sw = Math.sin(ph * 1.2) * 0.06 * sz;
    g.strokeStyle = c; g.lineWidth = 0.11 * sz; g.beginPath(); g.moveTo(-0.28 * sz, y); g.quadraticCurveTo(-0.62 * sz, y - 0.25 * sz, -0.42 * sz + sw, y - 0.58 * sz); g.quadraticCurveTo(-0.2 * sz + sw, y - 0.72 * sz, -0.05 * sz + sw, y - 0.55 * sz); g.stroke();
    g.fillStyle = C(H('#8c5a3e')); circ(g, -0.03 * sz + sw, y - 0.52 * sz, 0.06 * sz);
    for (const k of [-1, 1]) { g.fillStyle = c; ell(g, 0.38 * sz, y + k * 0.04 * sz - 0.02 * sz, 0.1 * sz, 0.07 * sz, 0.3 * k); }
    eyes(g, 0.2 * sz, y - 0.08 * sz, 0.035 * sz, 2);
  },
  // ------------------------------------------------------------ the frost (tundra)
  snowling(g, sz, e, t, C, ph) {
    const hop = Math.max(0, Math.sin(ph * 2)) * 0.15 * sz, y = -0.36 * sz - hop;
    g.fillStyle = shaded(g, C(H('#f6f8fb')), 0, y, 0.38 * sz); circ(g, 0, y, 0.36 * sz); rim(g, H('#7c94b0'), 0.028 * sz);
    g.fillStyle = shaded(g, C(H('#f6f8fb')), 0.05 * sz, y - 0.42 * sz, 0.24 * sz); circ(g, 0.05 * sz, y - 0.4 * sz, 0.22 * sz); rim(g, H('#7c94b0'), 0.025 * sz);
    g.fillStyle = C(H('#e8946f')); g.beginPath(); g.moveTo(0.22 * sz, y - 0.4 * sz); g.lineTo(0.4 * sz, y - 0.37 * sz); g.lineTo(0.22 * sz, y - 0.34 * sz); g.fill();
    g.fillStyle = C(H('#9fc3df')); for (const k of [-0.1, 0.05]) circ(g, k * sz + 0.05 * sz, y - 0.02 * sz, 0.035 * sz);
    stroke(g, C(H('#c77b84')), 0.08 * sz, [[-0.16 * sz, y - 0.22 * sz], [0.22 * sz, y - 0.2 * sz]]);
    eyes(g, 0.05 * sz, y - 0.46 * sz, 0.04 * sz, 2.2);
  },
  icehare(g, sz, e, t, C, ph) {
    const c = C(H('#e2ecf4')), y = -0.3 * sz;
    g.fillStyle = shaded(g, c, 0, y, 0.34 * sz); ell(g, -0.05 * sz, y, 0.32 * sz, 0.2 * sz); rim(g, H('#7c94b0'), 0.025 * sz);
    g.fillStyle = c; circ(g, 0.26 * sz, y - 0.14 * sz, 0.14 * sz); rim(g, H('#7c94b0'), 0.022 * sz);
    for (const k of [0, 1]) { g.fillStyle = c; ell(g, (0.2 + k * 0.08) * sz, y - 0.38 * sz, 0.05 * sz, 0.17 * sz, -0.25 + k * 0.15 + Math.sin(ph + k) * 0.1); g.fillStyle = C(H('#c9d9ef')); ell(g, (0.2 + k * 0.08) * sz, y - 0.38 * sz, 0.025 * sz, 0.12 * sz, -0.25 + k * 0.15); }
    g.fillStyle = C(H('#ffffff')); circ(g, -0.36 * sz, y - 0.05 * sz, 0.08 * sz);
    legs(g, C(H('#bccde0')), 0.06 * sz, [-0.18 * sz, 0.1 * sz], y + 0.12 * sz, 0.16 * sz, ph, 0.08 * sz);
    eyes(g, 0.3 * sz, y - 0.17 * sz, 0.035 * sz, 1.4);
    g.fillStyle = alpha(H('#9fd0f0'), 0.7); for (let i = 0; i < 3; i++) circ(g, (-0.3 - i * 0.12) * sz, y + Math.sin(t * 9 + i) * 0.05 * sz, 0.025 * sz);
  },
  frostmoth(g, sz, e, t, C, ph) {
    const flap = Math.sin(t * 14 + e.seed) * 0.55, y = -0.4 * sz;
    g.fillStyle = alpha(C(H('#cfe4f6')), 0.88);
    for (const k of [-1, 1]) { g.save(); g.translate(-0.02 * sz, y); g.scale(1, 1 - Math.abs(flap) * 0.5); ell(g, -0.05 * sz, k * 0.22 * sz, 0.28 * sz, 0.18 * sz, k * 0.5); rim(g, H('#7c94b0'), 0.022 * sz); g.restore(); }
    g.fillStyle = alpha(C(H('#ffffff')), 0.6); for (const k of [-1, 1]) circ(g, -0.12 * sz, y + k * 0.18 * sz * (1 - Math.abs(flap) * 0.5), 0.05 * sz);
    g.fillStyle = C(H('#8faac8')); ell(g, 0.05 * sz, y, 0.2 * sz, 0.07 * sz);
    stroke(g, C(H('#8faac8')), 0.02 * sz, [[0.22 * sz, y - 0.02 * sz], [0.36 * sz, y - 0.18 * sz]]);
    eyes(g, 0.18 * sz, y - 0.03 * sz, 0.03 * sz, 1.4);
  },
  // ------------------------------------------------------------ the bloom (fungal garden)
  shroom(g, sz, e, t, C, ph) {
    const y = -0.2 * sz, wob = Math.sin(ph * 2) * 0.05;
    legs(g, C(H('#e9dcc9')), 0.08 * sz, [-0.08 * sz, 0.1 * sz], y + 0.02 * sz, 0.18 * sz, ph, 0.06 * sz);
    g.fillStyle = C(H('#f2e8d8')); g.beginPath(); g.roundRect(-0.16 * sz, y - 0.32 * sz, 0.32 * sz, 0.34 * sz, 0.1 * sz); g.fill();
    g.save(); g.translate(0, y - 0.32 * sz); g.rotate(wob);
    g.fillStyle = shaded(g, C(H('#d9849a')), 0, -0.1 * sz, 0.4 * sz); g.beginPath(); g.ellipse(0, 0, 0.42 * sz, 0.32 * sz, 0, Math.PI, 0); g.closePath(); g.fill();
    g.fillStyle = C(H('#fff4f0')); for (const [x, yy, r] of [[-0.2, -0.12, 0.06], [0.05, -0.22, 0.07], [0.24, -0.08, 0.05]]) circ(g, x * sz, yy * sz, r * sz);
    g.restore();
    eyes(g, 0.0, y - 0.2 * sz, 0.045 * sz, 2.1);
  },
  spore(g, sz, e, t, C, ph) {
    const y = -0.4 * sz, r = 0.24 * sz * (1 + Math.sin(ph * 2) * 0.06);
    g.fillStyle = alpha(C(H('#e6d07a')), 0.25); circ(g, 0, y, r * 1.6);
    g.fillStyle = shaded(g, C(H('#d8c06a')), 0, y, r); circ(g, 0, y, r);
    g.strokeStyle = alpha(C(H('#efe3a8')), 0.9); g.lineWidth = Math.max(1, 0.02 * sz);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + t * 0.5; g.beginPath(); g.moveTo(Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(Math.cos(a) * r * 1.45, y + Math.sin(a) * r * 1.45); g.stroke(); }
    eyes(g, -0.02 * sz, y - 0.03 * sz, 0.04 * sz, 2.2);
  },
  snail(g, sz, e, t, C, ph) {
    const y = -0.08 * sz, str = Math.sin(ph) * 0.04 * sz;
    g.fillStyle = C(H('#cfd4a8')); g.beginPath(); g.moveTo(-0.45 * sz, y + 0.06 * sz); g.quadraticCurveTo(0, y - 0.12 * sz + str, 0.42 * sz, y + 0.06 * sz); g.lineTo(0.5 * sz, y - 0.25 * sz); g.quadraticCurveTo(0.42 * sz, y - 0.38 * sz, 0.32 * sz, y - 0.2 * sz); g.lineTo(-0.45 * sz, y + 0.06 * sz); g.fill();
    stroke(g, C(H('#aeb486')), 0.025 * sz, [[0.42 * sz, y - 0.28 * sz], [0.5 * sz, y - 0.5 * sz]]); stroke(g, C(H('#aeb486')), 0.025 * sz, [[0.36 * sz, y - 0.28 * sz], [0.38 * sz, y - 0.5 * sz]]);
    g.fillStyle = C(H('#3b2e45')); circ(g, 0.5 * sz, y - 0.5 * sz, 0.03 * sz); circ(g, 0.38 * sz, y - 0.5 * sz, 0.03 * sz);
    const cx = -0.08 * sz, cy = y - 0.3 * sz;
    g.fillStyle = shaded(g, C(H('#b98fb8')), cx, cy, 0.32 * sz); circ(g, cx, cy, 0.3 * sz);
    g.strokeStyle = C(H('#8c6a91')); g.lineWidth = Math.max(1, 0.04 * sz); g.beginPath();
    for (let a = 0; a < TAU * 2.2; a += 0.3) { const rr = 0.26 * sz * (1 - a / (TAU * 2.4)); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.stroke();
    g.fillStyle = C(H('#f2b8c8')); circ(g, cx - 0.05 * sz, cy - 0.32 * sz, 0.06 * sz); g.fillStyle = C(H('#9bbf7f')); ell(g, cx + 0.06 * sz, cy - 0.32 * sz, 0.06 * sz, 0.03 * sz, 0.5);
  },
  // ------------------------------------------------------------ the clockwork (toy box)
  tinsoldier(g, sz, e, t, C, ph) {
    const y = 0, sw = Math.sin(ph * 2) * 0.07 * sz;
    g.fillStyle = C(H('#3e4a6b')); g.fillRect(-0.12 * sz + sw, y - 0.3 * sz, 0.09 * sz, 0.3 * sz); g.fillRect(0.03 * sz - sw, y - 0.3 * sz, 0.09 * sz, 0.3 * sz);
    g.fillStyle = C(H('#c95f5f')); g.beginPath(); g.roundRect(-0.17 * sz, y - 0.66 * sz, 0.34 * sz, 0.38 * sz, 0.06 * sz); g.fill(); rim(g, H('#8a3e44'), 0.024 * sz);
    g.fillStyle = C(H('#e8c06a')); g.fillRect(-0.17 * sz, y - 0.5 * sz, 0.34 * sz, 0.04 * sz); circ(g, 0, y - 0.58 * sz, 0.025 * sz); circ(g, 0, y - 0.44 * sz, 0.025 * sz);
    g.fillStyle = C(H('#f0c8a8')); circ(g, 0.02 * sz, y - 0.76 * sz, 0.12 * sz);
    g.fillStyle = C(H('#3b2e45')); g.beginPath(); g.roundRect(-0.1 * sz, y - 1.06 * sz, 0.22 * sz, 0.26 * sz, 0.06 * sz); g.fill();
    g.fillStyle = C(H('#e8c06a')); g.fillRect(-0.1 * sz, y - 0.84 * sz, 0.22 * sz, 0.03 * sz);
    stroke(g, C(H('#c8c4cc')), 0.04 * sz, [[0.2 * sz, y - 0.6 * sz], [0.24 * sz, y - 1.15 * sz]]);
    g.fillStyle = C(H('#3b2e45')); circ(g, 0.08 * sz, y - 0.77 * sz, 0.022 * sz);
    g.fillStyle = C(H('#e6a3a3')); circ(g, 0.1 * sz, y - 0.71 * sz, 0.03 * sz);
  },
  gearling(g, sz, e, t, C, ph) {
    const r = 0.32 * sz, y = -r, rot = -e.x * 2.2;
    g.save(); g.translate(0, y); g.rotate(rot);
    g.fillStyle = C(H('#c9a55e'));
    for (let i = 0; i < 10; i++) { g.save(); g.rotate((i / 10) * TAU); g.fillRect(-0.05 * sz, -r * 1.18, 0.1 * sz, r * 0.3); g.restore(); }
    g.fillStyle = shaded(g, C(H('#d8b46a')), 0, 0, r); circ(g, 0, 0, r);
    g.fillStyle = C(H('#8a6f45')); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; circ(g, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.14); }
    g.restore();
    g.fillStyle = C(H('#fff6dc')); circ(g, 0, y, r * 0.38); eyes(g, -0.05 * sz, y - 0.02 * sz, 0.04 * sz, 2.4);
  },
  keybug(g, sz, e, t, C, ph) {
    const y = -0.26 * sz;
    legs(g, C(H('#5d4d45')), 0.04 * sz, [-0.18, -0.02, 0.14].map((k) => k * sz), y + 0.06 * sz, 0.2 * sz, ph * 1.8, 0.06 * sz);
    g.fillStyle = shaded(g, C(H('#9fb0c8')), 0, y, 0.3 * sz); ell(g, 0, y, 0.3 * sz, 0.2 * sz);
    g.fillStyle = C(H('#7a8aa4')); for (const k of [-0.12, 0, 0.12]) circ(g, k * sz, y - 0.04 * sz, 0.025 * sz);
    g.fillStyle = C(H('#8ea0bb')); ell(g, 0.3 * sz, y + 0.02 * sz, 0.11 * sz, 0.1 * sz);
    const c = Math.cos(t * 6);
    g.strokeStyle = C(H('#e2c27a')); g.lineWidth = Math.max(1, 0.04 * sz);
    g.beginPath(); g.moveTo(-0.05 * sz, y - 0.2 * sz); g.lineTo(-0.05 * sz, y - 0.36 * sz); g.stroke();
    g.beginPath(); g.ellipse(-0.05 * sz - 0.1 * sz * c, y - 0.42 * sz, Math.abs(c) * 0.09 * sz + 0.5, 0.06 * sz, 0, 0, TAU); g.ellipse(-0.05 * sz + 0.1 * sz * c, y - 0.42 * sz, Math.abs(c) * 0.09 * sz + 0.5, 0.06 * sz, 0, 0, TAU); g.stroke();
    eyes(g, 0.3 * sz, y - 0.01 * sz, 0.035 * sz, 1.6);
  },
};

// how each mob moves (altitude, sideways drift); called from the world's enemy update
export const MOTION = {
  jelly: (e) => { e.alt = 1.3 + Math.sin(e.phase * 0.5) * 0.3; },
  frostmoth: (e) => { e.alt = 1.7 + Math.sin(e.phase * 0.8) * 0.5; },
  spore: (e) => { e.alt = 0.9 + Math.sin(e.phase * 0.4) * 0.35; },
  locust: (e) => { e.alt = Math.max(0, Math.sin(e.phase * 0.9)) * 1.1; },
  icehare: (e) => { e.alt = Math.max(0, Math.sin(e.phase * 1.1)) * 0.7; },
  crab: (e, dt) => { e.z += Math.cos(e.phase * 0.7) * dt * 0.8; },
  scorpion: (e, dt) => { e.z += Math.sin(e.phase * 0.5) * dt * 0.4; },
};
