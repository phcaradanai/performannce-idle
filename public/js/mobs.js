// Mobs of the Rift Packs: each pack opens onto its own world with three kinds of foe.
// Drawn in local space: origin at the feet, +x is the way the mob faces, sz = its size in px.
// C(colour) whitens a colour while the mob flashes from a hit.
import { PAL, alpha, mixHex, tint, shade, TAU, H } from './util.js';
import { VALLEY, OVERLOOK } from './artdir.js';
import { contourWidth } from './contours.js';

// no minimum radius: many painters work in mob units (after g.scale(sz, sz)), where a pixel-sized floor of 0.1 would
// blow an eye of radius 0.04 up to 0.1 of the whole mob
const ell = (g, x, y, rx, ry, r = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), r, 0, TAU); g.fill(); };
const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0.001, r), 0, TAU); g.fill(); };
const RAIDER_SHIRT = new Path2D('M-.193 -.677Q-.184 -.806 .026 -.812Q.206 -.791 .199 -.662L.177 -.458Q.01 -.361 -.186 -.445Z');
const rim = (g, c = '#3b2e45', w = 1) => {
  g.strokeStyle = alpha(OVERLOOK ? mixHex(PAL.ink, shade(c, 0.31), 0.37) : shade(c, 0.52), 0.72);
  g.lineWidth = OVERLOOK ? Math.max(0.72, Math.min(1.25, w)) : Math.max(0.9, w);
  g.stroke();
};
const stroke = (g, col, w, pts) => { g.strokeStyle = col; g.lineWidth = Math.max(1, w); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
function eyes(g, x, y, r, gap = 1.6) {
  g.fillStyle = H('#fffaf2'); circ(g, x, y, r); circ(g, x + r * gap, y, r);
  g.fillStyle = H('#3b2e45'); circ(g, x + r * 0.3, y, r * 0.55); circ(g, x + r * (gap + 0.3), y, r * 0.55);
}
function shaded(g, c, x, y, r) {
  const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.05, x, y, r * 1.1);
  gr.addColorStop(0, tint(c, 0.4));
  if (VALLEY) gr.addColorStop(0.56, c);
  gr.addColorStop(1, shade(c, VALLEY ? 0.26 : 0.12));
  return gr;
}
const legs = (g, col, w, xs, y0, len, ph, amp) => xs.forEach((x, i) => stroke(g, col, w, [[x, y0], [x + Math.sin(ph * 2 + i * 1.7) * amp, y0 + len]]));

// helpers for painters drawn in mob units (after g.scale(sz, sz)): no pixel clamps, sub-paths that never join
const E = (g, x, y, rx, ry, r = 0) => { g.moveTo(x + rx * Math.cos(r), y + rx * Math.sin(r)); g.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), r, 0, TAU); };
// a jointed limb: hip, knee, foot, with round joints (insects and crabs read by their bent legs)
const limb = (g, col, w, pts) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
function eyesU(g, x, y, r, gap, sz) {
  g.fillStyle = H('#fffaf2'); g.beginPath(); E(g, x, y, r, r); E(g, x + r * gap, y, r, r); g.fill();
  g.fillStyle = H('#3b2e45'); g.beginPath(); E(g, x + r * 0.3, y, r * 0.55, r * 0.55); E(g, x + r * (gap + 0.3), y, r * 0.55, r * 0.55); g.fill();
}

export const MOBS = {
  // ------------------------------------------------------------ the tide (coast)
  // a shore crab, face on: a broad flat carapace, eyes on stalks, two big claws held up, three jointed legs a side
  crab(g, sz, e, t, C, ph) {
    const base = H('#e39b84'), c = C(base), dk = C(shade(base, 0.28)), lt = C(tint(base, 0.3));
    const snap = Math.max(0, Math.sin(ph * 1.3)) * 0.35;
    g.save(); g.scale(sz, sz);
    // legs splay out to both sides and scuttle in turn; the back pair is in shade
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const lift = Math.max(0, Math.sin(ph * 2.2 + i * 2.1 + (s > 0 ? Math.PI : 0))) * 0.05;
      const kx = s * (0.36 + i * 0.06), fx = s * (0.42 + i * 0.07);
      limb(g, i === 2 ? C(shade(base, 0.38)) : dk, 0.05 - i * 0.006, [[s * 0.2, -0.24 + i * 0.02], [kx, -0.36 + i * 0.03 - lift], [fx, -0.02 - lift * 0.5]]);
    }
    // arms and claws, raised; the upper finger opens and snaps
    for (const s of [-1, 1]) {
      limb(g, dk, 0.06, [[s * 0.2, -0.32], [s * 0.36, -0.44], [s * 0.38, -0.55]]);
      g.save(); g.translate(s * 0.38, -0.6); g.scale(s, 1);
      g.fillStyle = shaded(g, c, -0.02, -0.03, 0.13); g.beginPath(); E(g, 0, 0, 0.1, 0.075, -0.5); g.fill();
      g.fillStyle = c; g.save(); g.translate(0.04, -0.06); g.rotate(-0.5 - snap);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(0.07, -0.05, 0.12, 0.0); g.quadraticCurveTo(0.06, 0.015, 0, 0.03); g.fill(); g.restore();
      g.fillStyle = lt; g.beginPath(); E(g, -0.025, -0.03, 0.035, 0.02, -0.5); g.fill();
      g.restore();
    }
    // carapace: wide and flat, a lighter back, a darker rim where it turns under
    g.fillStyle = shaded(g, c, 0, -0.32, 0.34);
    g.beginPath(); g.moveTo(-0.32, -0.26); g.quadraticCurveTo(-0.3, -0.46, 0, -0.47); g.quadraticCurveTo(0.3, -0.46, 0.32, -0.26); g.quadraticCurveTo(0.2, -0.14, 0, -0.14); g.quadraticCurveTo(-0.2, -0.14, -0.32, -0.26); g.fill();
    if (VALLEY) {
      g.strokeStyle = alpha(C(OVERLOOK ? mixHex(PAL.ink, shade(base, 0.32), 0.36) : shade(base, 0.52)), 0.7);
      g.lineWidth = OVERLOOK ? contourWidth(1 / sz) : 0.85 / sz;
      g.stroke();
    }
    g.fillStyle = alpha(dk, 0.55); g.beginPath(); g.moveTo(-0.3, -0.24); g.quadraticCurveTo(0, -0.1, 0.3, -0.24); g.quadraticCurveTo(0, -0.19, -0.3, -0.24); g.fill();
    g.fillStyle = alpha(lt, 0.6); g.beginPath(); E(g, -0.08, -0.4, 0.12, 0.035, -0.1); g.fill();
    // eye stalks and a small smile
    limb(g, dk, 0.03, [[-0.07, -0.44], [-0.09, -0.54]]); limb(g, dk, 0.03, [[0.07, -0.44], [0.09, -0.54]]);
    g.fillStyle = H('#fffaf2'); g.beginPath(); E(g, -0.09, -0.56, 0.045, 0.045); E(g, 0.09, -0.56, 0.045, 0.045); g.fill();
    g.fillStyle = H('#3b2e45'); g.beginPath(); E(g, -0.085, -0.56, 0.024, 0.026); E(g, 0.095, -0.56, 0.024, 0.026); g.fill();
    g.strokeStyle = alpha(H('#3b2e45'), 0.7); g.lineWidth = 0.018; g.beginPath(); g.arc(0, -0.3, 0.05, 0.3, Math.PI - 0.3); g.stroke();
    g.restore();
  },
  jelly(g, sz, e, t, C, ph) {
    // translucent scalloped sea-jelly bell, bioluminescent core, ruffled oral arms & ribbon tentacles
    const base = H('#b8a6e0'), c = C(base), glow = C(H('#f2dffb')), deep = C(shade(base, 0.34));
    const pulse = 1 + Math.sin(ph * 2) * 0.1;
    g.save(); g.scale(sz, sz);
    const y = -0.55;
    // ribbon tentacles undulating behind
    for (let i = 0; i < 4; i++) {
      const tx = -0.21 + i * 0.14;
      g.strokeStyle = alpha(i % 2 ? glow : c, 0.72); g.lineWidth = 0.026; g.lineCap = 'round';
      g.beginPath(); g.moveTo(tx, y + 0.02);
      for (let k = 1; k <= 4; k++) g.lineTo(tx + Math.sin(ph * 2.2 + i * 1.3 + k * 0.9) * 0.055, y + k * 0.115);
      g.stroke();
    }
    // central ruffled oral arms
    g.fillStyle = alpha(deep, 0.45);
    for (const dx of [-0.07, 0.05]) { g.beginPath(); E(g, dx, y + 0.14, 0.045, 0.14, dx); g.fill(); }
    // scalloped bell dome
    const rw = 0.35 * pulse, rh = 0.31 / pulse;
    const bell = g.createRadialGradient(-rw * 0.28, y - rh * 0.55, 0.02, 0, y - rh * 0.35, rw * 1.15);
    bell.addColorStop(0, tint(c, 0.46)); bell.addColorStop(0.55, alpha(c, 0.88)); bell.addColorStop(1, alpha(deep, 0.92));
    g.fillStyle = bell;
    g.beginPath(); g.moveTo(-rw, y); g.bezierCurveTo(-rw, y - rh * 1.35, rw, y - rh * 1.35, rw, y);
    for (let i = 3; i >= -3; i -= 2) g.quadraticCurveTo((i / 4) * rw, y + 0.055, ((i - 1) / 4) * rw, y);
    g.closePath(); g.fill();
    // inner luminous organ + wet upper-left rim sheen
    g.fillStyle = alpha(glow, 0.48); g.beginPath(); E(g, 0, y - rh * 0.45, rw * 0.48, rh * 0.32); g.fill();
    g.fillStyle = alpha(H('#ffffff'), 0.52); g.beginPath(); E(g, -rw * 0.34, y - rh * 0.65, 0.085, 0.042, -0.45); g.fill();
    eyesU(g, 0.02, y - 0.10, 0.042, 2.2, sz);
    g.restore();
  },
  puffer(g, sz, e, t, C, ph) {
    // sculptural puffed reef fish with fluttering side fins, dappled back, spines & pursed snout
    const puff = e.hit > 0 ? 1.32 : 1 + Math.max(0, Math.sin(ph * 0.7)) * 0.12;
    const base = H('#e6c77e'), c = C(base), dk = C(shade(base, 0.32)), belly = C(H('#fff6e0'));
    const y = -0.42, r = 0.30 * puff, wag = Math.sin(ph * 3.4) * 0.14;
    g.save(); g.scale(sz, sz);
    // fanning tail fin
    g.fillStyle = shaded(g, dk, -r * 1.15, y, r * 0.55);
    g.beginPath(); g.moveTo(-r * 0.85, y); g.quadraticCurveTo(-r * 1.38, y - r * 0.52 + wag, -r * 1.48, y - r * 0.34 + wag);
    g.quadraticCurveTo(-r * 1.25, y, -r * 1.48, y + r * 0.34 + wag); g.quadraticCurveTo(-r * 1.38, y + r * 0.52 + wag, -r * 0.85, y); g.closePath(); g.fill();
    // shaded radial spines
    g.fillStyle = dk;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      g.beginPath(); g.moveTo(Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
      g.lineTo(Math.cos(a + 0.1) * r * 1.22, y + Math.sin(a + 0.1) * r * 1.22);
      g.lineTo(Math.cos(a + 0.2) * r * 0.9, y + Math.sin(a + 0.2) * r * 0.9); g.fill();
    }
    // volumetric body + dappled dorsal spots + pale belly
    g.fillStyle = shaded(g, c, -r * 0.15, y - r * 0.18, r * 1.05); g.beginPath(); E(g, 0, y, r, r * 0.95); g.fill();
    g.fillStyle = belly; g.beginPath(); E(g, 0.05, y + r * 0.38, r * 0.68, r * 0.42); g.fill();
    g.fillStyle = alpha(dk, 0.45);
    for (const [sx, sy, sr] of [[-0.08, -0.22, 0.04], [-0.20, -0.06, 0.032], [0.02, -0.30, 0.03]]) {
      g.beginPath(); E(g, sx, y + sy * puff, sr, sr * 0.85); g.fill();
    }
    // fluttering pectoral fin + wide eyes + pursed mouth
    g.fillStyle = alpha(belly, 0.85); g.beginPath(); E(g, -0.04, y + 0.06, 0.09, 0.05, -0.4 + Math.sin(ph * 5) * 0.35); g.fill();
    eyesU(g, 0.06, y - r * 0.24, 0.056, 1.85, sz);
    g.fillStyle = dk; g.beginPath(); E(g, r * 0.84, y + 0.02, 0.036, 0.042); g.fill();
    g.restore();
  },
  // a sea raider: striped shirt, knotted headscarf, a wooden cutlass, sea legs
  raider(g, sz, e, t, C, ph) {
    const stride = Math.sin(ph * 2) * 0.08;
    const denim = C(H('#596488')), cream = C(H('#eee7d6')), blue = C(H('#6897b5'));
    const skin = C(H('#d9a582')), scarf = C(H('#c95856')), shoe = C(H('#695047'));
    g.save(); g.scale(sz, sz);
    for (const side of [-1, 1]) {
      const x = side * (0.085 - stride);
      g.fillStyle = shaded(g, denim, x, -0.22, 0.24);
      g.beginPath(); g.roundRect(x - 0.061, -0.43, 0.126, 0.40, 0.043); g.fill();
      g.fillStyle = shoe; ell(g, x + 0.023, -0.047, 0.094, 0.048, -0.10);
    }
    g.fillStyle = shaded(g, cream, -0.028, -0.62, 0.27); g.fill(RAIDER_SHIRT);
    g.save(); g.clip(RAIDER_SHIRT);
    g.strokeStyle = alpha(blue, 0.85); g.lineWidth = 0.044;
    g.beginPath();
    for (const y of [-0.721, -0.607, -0.49]) { g.moveTo(-0.21, y); g.quadraticCurveTo(-0.031, y + 0.054, 0.21, y); }
    g.stroke(); g.restore();
    g.fillStyle = shoe; ell(g, -0.003, -0.441, 0.177, 0.044, -0.03);
    g.fillStyle = C(H('#d5ad60')); ell(g, 0.074, -0.439, 0.037, 0.028, -0.10);
    g.fillStyle = shaded(g, skin, 0.03, -0.893, 0.20); ell(g, 0.052, -0.887, 0.161, 0.155, -0.14);
    g.fillStyle = shaded(g, scarf, -0.02, -0.981, 0.22);
    ell(g, 0.037, -1.001, 0.174, 0.072, -0.05);
    ell(g, -0.154, -0.963, 0.066, 0.046, -0.22);
    ell(g, -0.209, -0.927, 0.098, 0.034, 0.14 + Math.sin(t * 6) * 0.24);
    g.fillStyle = shade(denim, 0.51); circ(g, 0.124, -0.911, 0.024);
    g.fillStyle = alpha(scarf, 0.68); ell(g, 0.121, -0.854, 0.041, 0.020, -0.15);
    g.save(); g.translate(0.145, -0.645); g.rotate(-0.61 + Math.sin(ph * 1.3) * 0.29);
    g.fillStyle = shaded(g, shoe, 0.18, -0.022, 0.31);
    g.beginPath(); g.moveTo(0.015, -0.037); g.quadraticCurveTo(0.25, -0.073, 0.453, -0.16);
    g.quadraticCurveTo(0.411, -0.042, 0.322, 0.005); g.lineTo(0.014, 0.027); g.fill();
    g.fillStyle = C(H('#d6b877')); ell(g, 0.055, -0.006, 0.024, 0.088, 0.09);
    g.fillStyle = skin; ell(g, 0.011, 0.004, 0.051, 0.051);
    g.restore(); g.restore();
  },
  // ------------------------------------------------------------ the dune (desert)
  mummy(g, sz, e, t, C, ph) {
    const step = Math.sin(ph * 1.6) * 0.055;
    const cloth = C(H('#e9d9b8')), thread = C(H('#b39d80'));
    g.save(); g.scale(sz, sz); g.lineCap = 'round';
    for (const side of [-1, 1]) {
      const x = side * (0.094 + step);
      g.fillStyle = shaded(g, cloth, x, -0.24, 0.29);
      g.beginPath(); g.roundRect(x - 0.067, -0.41, 0.143, 0.42, [0.09, 0.09, 0.057, 0.055]); g.fill();
      g.fillStyle = alpha(thread, 0.58); ell(g, x + 0.007, -0.137, 0.061, 0.022, -0.2);
    }
    g.strokeStyle = thread; g.lineWidth = 0.038;
    g.beginPath(); g.moveTo(-0.12, -0.61);
    g.quadraticCurveTo(-0.27, -0.40 + Math.sin(t * 4) * 0.045, -0.50, -0.56); g.stroke();
    g.fillStyle = shaded(g, cloth, -0.05, -0.54, 0.31);
    ell(g, -0.014, -0.565, 0.204, 0.279, -0.14);
    g.strokeStyle = alpha(thread, 0.72); g.lineWidth = 0.021;
    g.beginPath(); g.moveTo(-0.184, -0.651); g.quadraticCurveTo(-0.02, -0.59, 0.161, -0.67);
    g.moveTo(-0.207, -0.569); g.quadraticCurveTo(-0.034, -0.475, 0.161, -0.51);
    g.moveTo(-0.202, -0.454); g.quadraticCurveTo(-0.064, -0.409, 0.138, -0.451); g.stroke();
    g.fillStyle = shaded(g, cloth, 0.01, -0.892, 0.22); ell(g, 0.009, -0.902, 0.169, 0.18, 0.10);
    g.fillStyle = shade(thread, 0.39); ell(g, 0.067, -0.929, 0.111, 0.054, -0.15);
    g.fillStyle = C(H('#a0cdbb')); circ(g, 0.058, -0.937, 0.025); circ(g, 0.133, -0.946, 0.023);
    g.strokeStyle = alpha(thread, 0.63); g.lineWidth = 0.023;
    g.beginPath(); g.moveTo(-0.12, -0.994); g.quadraticCurveTo(0.003, -1.004, 0.122, -1.024);
    g.moveTo(-0.122, -0.856); g.quadraticCurveTo(-0.005, -0.825, 0.149, -0.87); g.stroke();
    g.fillStyle = shaded(g, cloth, 0.22, -0.62, 0.29);
    ell(g, 0.245, -0.655 + step * 0.63, 0.177, 0.054, 0.12 + step);
    g.restore();
  },
  // ------------------------------------------------------------ the frost: a shaggy, friendly-looking yeti cub (it still bites the gate)
  yeti(g, sz, e, t, C, ph) {
    const step = Math.sin(ph * 1.5) * 0.07;
    const fur = C(H('#eaf0f6')), deep = C(H('#9baec8')), face = C(H('#9eaccb'));
    g.save(); g.scale(sz, sz);
    g.fillStyle = deep;
    ell(g, -0.23 + step, -0.10, 0.16, 0.10, 0.12);
    ell(g, 0.19 - step, -0.09, 0.17, 0.09, -0.1);
    g.fillStyle = shaded(g, deep, -0.30, -0.47, 0.24);
    ell(g, -0.35, -0.40, 0.14, 0.25, 0.32);
    g.fillStyle = shaded(g, fur, -0.02, -0.60, 0.49);
    g.beginPath();
    g.moveTo(-0.39, -0.51);
    g.bezierCurveTo(-0.44, -0.86, -0.29, -0.98, -0.16, -0.98);
    g.quadraticCurveTo(-0.16, -1.09, -0.02, -1.02);
    g.quadraticCurveTo(0.09, -1.16, 0.13, -1.01);
    g.bezierCurveTo(0.36, -1.02, 0.52, -0.74, 0.42, -0.47);
    g.quadraticCurveTo(0.44, -0.34, 0.31, -0.28);
    g.quadraticCurveTo(0.31, -0.17, 0.15, -0.21);
    g.quadraticCurveTo(0.03, -0.12, -0.06, -0.21);
    g.quadraticCurveTo(-0.24, -0.15, -0.27, -0.26);
    g.quadraticCurveTo(-0.41, -0.24, -0.39, -0.51);
    g.fill();
    g.fillStyle = shaded(g, fur, 0.30, -0.44, 0.26);
    ell(g, 0.37, -0.34 + step * 0.4, 0.15, 0.24, -0.37);
    g.fillStyle = alpha(tint(fur, 0.45), 0.58);
    ell(g, -0.13, -0.52, 0.19, 0.21, 0.22);
    g.fillStyle = shaded(g, face, 0.10, -0.76, 0.24);
    ell(g, 0.15, -0.76, 0.23, 0.17, -0.08);
    g.fillStyle = C(H('#c9a4b6')); ell(g, 0.04, -0.72, 0.052, 0.023, 0.1);
    eyes(g, 0.09, -0.80, 0.042, 2.2);
    g.fillStyle = C(H('#67728f')); ell(g, 0.22, -0.704, 0.060, 0.025);
    g.fillStyle = tint(fur, 0.6);
    g.beginPath(); g.moveTo(0.225, -0.71); g.quadraticCurveTo(0.24, -0.63, 0.26, -0.711); g.fill();
    g.restore();
  },
  // a ground beetle, side on: domed wing cases with a seam and sheen, a shield over the thorax, a small horned head,
  // six jointed legs (the far three in shade)
  beetle(g, sz, e, t, C, ph) {
    const base = H('#6f8f8a'), c = C(base), dk = C(H('#3b2e45')), head = C(H('#4d625f'));
    g.save(); g.scale(sz * 1.3, sz * 1.3);   // the body is compact, so it is drawn a little larger to stay readable
    const y = -0.24, legAt = [-0.2, -0.02, 0.16];
    const legsOf = (col, w, off) => legAt.forEach((x, i) => {
      const sw = Math.sin(ph * 1.8 + i * 2.1 + off) * 0.05;
      limb(g, col, w, [[x, y + 0.02], [x + (i - 1) * 0.08 + sw, y + 0.11], [x + (i - 1) * 0.14 + sw * 1.6, 0]]);
    });
    legsOf(C(shade(H('#3b2e45'), -0.3)), 0.036, Math.PI);
    // wing cases
    g.fillStyle = shaded(g, c, -0.1, y - 0.1, 0.36);
    g.beginPath(); g.moveTo(-0.44, y + 0.02); g.bezierCurveTo(-0.44, y - 0.3, 0.12, y - 0.34, 0.2, y - 0.04); g.lineTo(0.2, y + 0.04); g.quadraticCurveTo(-0.1, y + 0.08, -0.44, y + 0.02); g.fill();
    g.strokeStyle = alpha(C(shade(base, 0.35)), 0.8); g.lineWidth = 0.018;
    g.beginPath(); g.moveTo(-0.42, y - 0.02); g.bezierCurveTo(-0.38, y - 0.22, 0.02, y - 0.3, 0.16, y - 0.12); g.stroke();
    g.fillStyle = alpha(H('#ffffff'), 0.38); g.beginPath(); E(g, -0.14, y - 0.2, 0.12, 0.035, -0.25); g.fill();
    // thorax shield and head
    g.fillStyle = shaded(g, C(shade(base, 0.12)), 0.24, y - 0.06, 0.14); g.beginPath(); E(g, 0.24, y - 0.04, 0.1, 0.11); g.fill();
    g.fillStyle = head; g.beginPath(); E(g, 0.36, y + 0.0, 0.08, 0.075); g.fill();
    g.fillStyle = head; g.beginPath(); g.moveTo(0.38, y - 0.06); g.quadraticCurveTo(0.5, y - 0.12, 0.47, y - 0.24); g.quadraticCurveTo(0.45, y - 0.12, 0.34, y - 0.05); g.fill();   // horn
    limb(g, head, 0.012, [[0.4, y + 0.01], [0.5, y - 0.04], [0.55, y - 0.02]]);                                         // feeler
    legsOf(dk, 0.042, 0);
    eyesU(g, 0.37, y - 0.02, 0.028, 1.7, sz);
    g.restore();
  },
  // a locust, side on: a long tapering body, a folded wing, a big jumping hind leg (thick thigh, thin shin), short feelers
  locust(g, sz, e, t, C, ph) {
    const base = H('#b6c27a'), c = C(base), dk = C(H('#7d8650')), flap = e.alt > 0.1 ? Math.sin(t * 40) * 0.5 : 0;
    g.save(); g.scale(sz * 1.35, sz * 1.35);   // the body is compact, so it is drawn a little larger to stay readable
    const y = -0.3;
    limb(g, C(shade(H('#7d8650'), 0.2)), 0.028, [[0.12, y + 0.06], [0.16, y + 0.17], [0.12, 0]]);              // far legs
    limb(g, C(shade(H('#7d8650'), 0.2)), 0.028, [[0.02, y + 0.06], [0.0, y + 0.17], [-0.04, 0]]);
    // abdomen and thorax
    g.fillStyle = shaded(g, c, 0, y, 0.34);
    g.beginPath(); g.moveTo(-0.44, y + 0.02); g.quadraticCurveTo(-0.3, y - 0.1, 0.06, y - 0.1); g.quadraticCurveTo(0.26, y - 0.1, 0.28, y + 0.02); g.quadraticCurveTo(0.2, y + 0.1, 0.0, y + 0.09); g.quadraticCurveTo(-0.3, y + 0.08, -0.44, y + 0.02); g.fill();
    g.strokeStyle = alpha(dk, 0.5); g.lineWidth = 0.014;
    for (const x of [-0.32, -0.22, -0.12]) { g.beginPath(); g.moveTo(x, y - 0.06); g.lineTo(x + 0.02, y + 0.07); g.stroke(); }
    // folded wing over the back
    g.fillStyle = alpha(C(H('#f2ecc8')), 0.75);
    g.save(); g.translate(0.08, y - 0.08); g.rotate(-0.08 + flap);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-0.3, -0.07, -0.5, 0.02); g.quadraticCurveTo(-0.28, 0.04, 0, 0.03); g.fill(); g.restore();
    // head
    g.fillStyle = shaded(g, c, 0.32, y - 0.04, 0.12); g.beginPath(); E(g, 0.32, y - 0.02, 0.09, 0.1, 0.3); g.fill();
    limb(g, dk, 0.014, [[0.35, y - 0.1], [0.45, y - 0.28], [0.5, y - 0.32]]);
    // the hind leg: thigh up and back, shin folded down
    g.fillStyle = shaded(g, c, -0.1, y - 0.06, 0.18); g.beginPath(); E(g, -0.1, y - 0.04, 0.17, 0.05, -0.45); g.fill();
    limb(g, dk, 0.026, [[-0.24, y - 0.11], [-0.3, y + 0.14], [-0.36, 0]]);
    limb(g, dk, 0.03, [[0.18, y + 0.06], [0.22, y + 0.17], [0.2, 0]]);
    eyesU(g, 0.33, y - 0.05, 0.035, 1.2, sz);
    g.restore();
  },
  scorpion(g, sz, e, t, C, ph) {
    // armored desert scorpion: jointed legs, plated abdomen, articulated segmented tail + amber stinger, raised pincers
    const base = H('#d39a6a'), c = C(base), dk = C(shade(base, 0.32)), lt = C(tint(base, 0.28));
    const sting = C(H('#8c4a38')), y = -0.22;
    const sw = Math.sin(ph * 1.2) * 0.045 + (e.atk > 0 ? Math.sin(e.atk * Math.PI) * 0.14 : 0);
    g.save(); g.scale(sz, sz);
    // far jointed legs first
    for (let i = 0; i < 4; i++) {
      const lx = -0.22 + i * 0.13, step = Math.sin(ph * 2.2 + i * 1.7) * 0.05;
      limb(g, C(shade(base, 0.4)), 0.028, [[lx, y], [lx - 0.04, y + 0.06], [lx + step, 0]]);
    }
    // articulated arching tail segments + curved stinger
    const segs = [[-0.30, y - 0.04, 0.065], [-0.42, y - 0.16, 0.06], [-0.46, y - 0.32, 0.055], [-0.40 + sw * 0.5, y - 0.47, 0.05], [-0.26 + sw, y - 0.57, 0.045]];
    for (const [tx, ty, tr] of segs) { g.fillStyle = shaded(g, c, tx, ty, tr * 1.4); g.beginPath(); E(g, tx, ty, tr, tr * 0.9); g.fill(); }
    g.fillStyle = sting; g.beginPath(); g.moveTo(-0.22 + sw, y - 0.61); g.quadraticCurveTo(-0.08 + sw, y - 0.66, -0.02 + sw, y - 0.51); g.quadraticCurveTo(-0.14 + sw, y - 0.54, -0.22 + sw, y - 0.53); g.closePath(); g.fill();
    // plated carapace & segmented abdomen
    for (let i = 0; i < 3; i++) {
      const bx = -0.18 + i * 0.12;
      g.fillStyle = shaded(g, i === 2 ? lt : c, bx, y - 0.02, 0.18); g.beginPath(); E(g, bx, y, 0.14, 0.12); g.fill();
    }
    g.fillStyle = shaded(g, c, 0.16, y - 0.02, 0.16); g.beginPath(); E(g, 0.16, y, 0.15, 0.11); g.fill();
    g.fillStyle = alpha(lt, 0.48); g.beginPath(); E(g, -0.02, y - 0.07, 0.18, 0.032, -0.1); g.fill();
    // near jointed legs
    for (let i = 0; i < 4; i++) {
      const lx = -0.20 + i * 0.13, lift = Math.max(0, Math.sin(ph * 2.2 + i * 1.7 + Math.PI)) * 0.035;
      limb(g, dk, 0.032, [[lx, y + 0.02], [lx + 0.05, y + 0.11 - lift], [lx + 0.02, -lift * 0.4]]);
    }
    // hinged pincers (snap during attack)
    const snap = e.atk > 0 ? Math.sin(e.atk * Math.PI) * 0.35 : Math.max(0, Math.sin(ph * 1.4)) * 0.18;
    limb(g, dk, 0.035, [[0.24, y - 0.01], [0.35, y - 0.05], [0.43, y - 0.14]]);
    g.save(); g.translate(0.45, y - 0.16);
    g.fillStyle = shaded(g, c, 0, 0, 0.12); g.beginPath(); E(g, 0, 0, 0.085, 0.055, -0.35); g.fill();
    g.fillStyle = lt; g.save(); g.translate(0.05, -0.02); g.rotate(-0.4 - snap);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(0.07, -0.04, 0.11, 0); g.quadraticCurveTo(0.05, 0.02, 0, 0.025); g.fill(); g.restore();
    g.restore();
    eyesU(g, 0.16, y - 0.06, 0.032, 1.5, sz);
    g.restore();
  },
  // ------------------------------------------------------------ the frost (tundra)
  snowling(g, sz, e, t, C, ph) {
    const hop = Math.max(0, Math.sin(ph * 2)) * 0.15;
    const snow = C(H('#e9f0f6')), scarf = C(H('#bc657d'));
    g.save(); g.translate(0, -hop * sz); g.scale(sz, sz);
    g.fillStyle = shaded(g, snow, -0.04, -0.36, 0.38);
    ell(g, -0.03, -0.31, 0.34, 0.31, -0.12);
    g.fillStyle = alpha(C(H('#91aac1')), 0.58); circ(g, 0.06, -0.32, 0.038); circ(g, 0.08, -0.20, 0.03);
    g.fillStyle = shaded(g, scarf, -0.12, -0.49, 0.30);
    g.save(); g.translate(-0.19, -0.48); g.rotate(0.32 + hop * 1.8);
    g.beginPath(); g.roundRect(-0.18, 0, 0.18, 0.22, 0.04); g.fill();
    g.fillStyle = alpha(tint(scarf, 0.62), 0.66);
    g.fillRect(-0.18, 0.142, 0.18, 0.033); g.restore();
    g.fillStyle = shaded(g, scarf, -0.03, -0.56, 0.25);
    ell(g, 0.02, -0.53, 0.27, 0.072, 0.07);
    g.fillStyle = shaded(g, snow, -0.01, -0.72, 0.26);
    ell(g, 0.045, -0.72, 0.234, 0.22, 0.1);
    g.fillStyle = C(H('#d77f60'));
    g.beginPath(); g.moveTo(0.229, -0.735);
    g.quadraticCurveTo(0.441, -0.673, 0.377, -0.664);
    g.quadraticCurveTo(0.267, -0.671, 0.215, -0.693); g.fill();
    eyes(g, 0.078, -0.773, 0.034, 2.1);
    g.fillStyle = alpha(C(H('#d28ca5')), 0.56); ell(g, 0.047, -0.718, 0.046, 0.023, -0.2);
    g.restore();
  },
  icehare(g, sz, e, t, C, ph) {
    const fur = C(H('#e5eff6')), foot = C(H('#adc2d6')), inner = C(H('#cfa8be'));
    const stride = Math.sin(ph * 2) * 0.092;
    g.save(); g.scale(sz, sz);
    g.fillStyle = shaded(g, foot, -0.15, -0.10, 0.24);
    ell(g, -0.18 - stride, -0.084, 0.20, 0.075, -0.15);
    ell(g, 0.21 + stride, -0.083, 0.13, 0.065, 0.12);
    g.fillStyle = shaded(g, fur, -0.27, -0.36, 0.21);
    circ(g, -0.37, -0.30, 0.109);
    g.fillStyle = shaded(g, fur, -0.09, -0.30, 0.36);
    ell(g, -0.093, -0.29, 0.33, 0.219, 0.04);
    g.fillStyle = alpha(tint(fur, 0.4), 0.65);
    ell(g, -0.19, -0.28, 0.148, 0.122, 0.12);
    for (const side of [-1, 1]) {
      g.save(); g.translate(0.21 + side * 0.064, -0.50);
      g.rotate(-0.31 + side * 0.24 + Math.sin(ph + side) * 0.13);
      g.fillStyle = shaded(g, side < 0 ? foot : fur, 0, -0.14, 0.21);
      ell(g, 0, -0.116, 0.063, 0.196);
      g.fillStyle = alpha(inner, side < 0 ? 0.53 : 0.79);
      ell(g, 0.014, -0.135, 0.030, 0.142);
      g.restore();
    }
    g.fillStyle = shaded(g, fur, 0.24, -0.43, 0.21);
    ell(g, 0.244, -0.43, 0.176, 0.151, 0.18);
    g.fillStyle = tint(fur, 0.52); ell(g, 0.34, -0.377, 0.097, 0.060);
    eyes(g, 0.273, -0.468, 0.035, 1.42);
    g.fillStyle = C(H('#9c7088')); ell(g, 0.411, -0.397, 0.031, 0.021, -0.2);
    g.restore();
  },
  frostmoth(g, sz, e, t, C, ph) {
    const flap = Math.sin(t * 14 + e.seed), frost = C(H('#d7e9f7')), body = C(H('#839ab9'));
    g.save(); g.translate(0, -0.41 * sz); g.scale(sz, sz);
    for (const side of [-1, 1]) {
      g.save();
      g.scale(1, side * (0.76 + side * flap * 0.23));
      g.fillStyle = shaded(g, body, -0.22, 0.30, 0.37);
      ell(g, -0.20, 0.22, 0.24, 0.14, -0.48);
      g.fillStyle = shaded(g, frost, -0.17, 0.24, 0.39);
      g.beginPath(); g.moveTo(0.12, 0.015);
      g.bezierCurveTo(-0.02, 0.26, -0.18, 0.50, -0.43, 0.48);
      g.bezierCurveTo(-0.65, 0.46, -0.42, 0.07, -0.25, 0.027);
      g.quadraticCurveTo(-0.09, -0.054, 0.12, 0.015); g.fill();
      g.fillStyle = alpha(tint(frost, 0.52), 0.70);
      ell(g, -0.35, 0.314, 0.095, 0.057, -0.7);
      g.fillStyle = alpha(body, 0.61);
      circ(g, -0.43, 0.411, 0.027); circ(g, -0.32, 0.426, 0.021);
      g.restore();
    }
    g.fillStyle = shaded(g, body, -0.06, 0, 0.26);
    ell(g, -0.02, 0, 0.26, 0.079, 0.08);
    g.fillStyle = frost; ell(g, 0.125, -0.022, 0.084, 0.084);
    g.fillStyle = alpha(body, 0.86);
    ell(g, 0.237, -0.116, 0.022, 0.11, 0.61);
    ell(g, 0.285, 0.047, 0.021, 0.093, -1.14);
    eyes(g, 0.176, -0.035, 0.034, 1.36);
    g.restore();
  },
  // ------------------------------------------------------------ the bloom (fungal garden)
  shroom(g, sz, e, t, C, ph) {
    // tapered bulbous stalk, pleated gills under tilted spotted cap, bouncy stride
    const stem = C(H('#f2e8d8')), stemDk = C(shade(H('#f2e8d8'), 0.25)), cap = C(H('#d9849a'));
    const hop = Math.max(0, Math.sin(ph * 2)) * 0.07, wob = Math.sin(ph * 2) * 0.06;
    g.save(); g.translate(0, -hop * sz); g.scale(sz, sz);
    for (const s of [-1, 1]) {
      const lx = s * 0.09 + Math.sin(ph * 2 + (s > 0 ? Math.PI : 0)) * 0.05;
      limb(g, s < 0 ? stemDk : stem, 0.075, [[s * 0.07, -0.18], [lx, -0.04]]);
    }
    // tapered stem
    g.fillStyle = shaded(g, stem, -0.04, -0.34, 0.24);
    g.beginPath(); g.moveTo(-0.15, -0.15); g.quadraticCurveTo(-0.17, -0.34, -0.12, -0.48);
    g.lineTo(0.12, -0.48); g.quadraticCurveTo(0.17, -0.34, 0.15, -0.15); g.quadraticCurveTo(0, -0.11, -0.15, -0.15); g.fill();
    g.save(); g.translate(0, -0.47); g.rotate(wob);
    // pleated gill underside peeking beneath the dome
    g.fillStyle = stemDk; g.beginPath(); E(g, 0, 0.01, 0.37, 0.08); g.fill();
    g.fillStyle = shaded(g, cap, -0.08, -0.18, 0.44);
    g.beginPath(); g.ellipse(0, 0, 0.42, 0.33, 0, Math.PI, 0); g.quadraticCurveTo(0, 0.05, -0.42, 0); g.fill();
    g.fillStyle = alpha(tint(H('#d9849a'), 0.42), 0.5); g.beginPath(); E(g, -0.16, -0.18, 0.13, 0.055, -0.45); g.fill();
    g.fillStyle = C(H('#fff4f0'));
    for (const [x, yy, rx, ry] of [[-0.21, -0.12, 0.06, 0.048], [0.05, -0.23, 0.072, 0.052], [0.24, -0.09, 0.05, 0.042]]) { g.beginPath(); E(g, x, yy, rx, ry, x * 0.7); g.fill(); }
    g.restore();
    eyesU(g, 0.01, -0.34, 0.044, 1.9, sz);
    g.restore();
  },
  spore(g, sz, e, t, C, ph) {
    // layered dandelion-puff floater with soft luminescent heart and curved seed plumes
    const base = H('#d8c06a'), c = C(base), puff = C(H('#f3e8be'));
    const r = 0.24 * (1 + Math.sin(ph * 2) * 0.06);
    g.save(); g.scale(sz, sz);
    const y = -0.42;
    g.fillStyle = alpha(C(H('#fff2b2')), 0.28); g.beginPath(); E(g, 0, y, r * 1.65, r * 1.55); g.fill();
    // curved radial seed plumes with flared feathery tips
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + t * 0.45 + Math.sin(t * 2 + i) * 0.06;
      const sx = Math.cos(a), sy = Math.sin(a);
      limb(g, alpha(puff, 0.85), 0.018, [[sx * r * 0.8, y + sy * r * 0.8], [sx * r * 1.48, y + sy * r * 1.48]]);
      g.fillStyle = alpha(puff, 0.82); g.beginPath(); E(g, sx * r * 1.54, y + sy * r * 1.54, 0.052, 0.025, a + Math.PI / 2); g.fill();
    }
    // delicate trailing rootlets underneath
    limb(g, alpha(c, 0.65), 0.018, [[-0.04, y + r], [-0.08, y + r + 0.14]]);
    limb(g, alpha(c, 0.65), 0.018, [[0.04, y + r], [0.07, y + r + 0.13]]);
    g.fillStyle = shaded(g, c, -0.04, y - 0.06, r * 1.1); g.beginPath(); E(g, 0, y, r, r * 0.96); g.fill();
    eyesU(g, -0.02, y - 0.02, 0.042, 2.0, sz);
    g.restore();
  },
  snail(g, sz, e, t, C, ph) {
    // sculpted spiral shell with flared lip + soft undulating foot + bobbing eye stalks
    const body = C(H('#cfd4a8')), bodyDk = C(H('#aeb486')), sh = C(H('#b98fb8')), shDk = C(H('#8c6a91'));
    const str = Math.sin(ph) * 0.035;
    g.save(); g.scale(sz, sz);
    const y = -0.08;
    // soft undulating foot & head neck
    g.fillStyle = shaded(g, body, 0.05, y - 0.12, 0.48);
    g.beginPath(); g.moveTo(-0.46, y + 0.06); g.quadraticCurveTo(-0.08, y - 0.08 + str, 0.34, y + 0.06);
    g.quadraticCurveTo(0.46, y + 0.07, 0.50, y - 0.16); g.quadraticCurveTo(0.42, y - 0.35, 0.31, y - 0.20);
    g.lineTo(0.24, y - 0.08); g.closePath(); g.fill();
    // eye stalks with glowing bulbs
    for (const [bx, tx] of [[0.42, 0.50], [0.35, 0.38]]) {
      limb(g, bodyDk, 0.024, [[bx, y - 0.24], [tx, y - 0.46]]);
      g.fillStyle = H('#fffaf2'); g.beginPath(); E(g, tx, y - 0.47, 0.034, 0.034); g.fill();
      g.fillStyle = H('#3b2e45'); g.beginPath(); E(g, tx + 0.008, y - 0.47, 0.018, 0.018); g.fill();
    }
    // coiled shell + flared aperture collar + wet highlight + sprout
    const cx = -0.08, cy = y - 0.29;
    g.fillStyle = shaded(g, sh, cx - 0.06, cy - 0.08, 0.33); g.beginPath(); E(g, cx, cy, 0.30, 0.29); g.fill();
    g.fillStyle = alpha(H('#ffffff'), 0.42); g.beginPath(); E(g, cx - 0.12, cy - 0.14, 0.08, 0.04, -0.5); g.fill();
    g.strokeStyle = shDk; g.lineWidth = 0.038; g.lineCap = 'round'; g.beginPath();
    for (let a = 0; a < TAU * 2.1; a += 0.28) { const rr = 0.25 * (1 - a / (TAU * 2.3)); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    g.stroke();
    g.fillStyle = tint(sh, 0.26); g.beginPath(); E(g, cx + 0.25, cy + 0.08, 0.065, 0.15, -0.35); g.fill();
    g.fillStyle = C(H('#f2b8c8')); g.beginPath(); E(g, cx - 0.05, cy - 0.31, 0.055, 0.055); g.fill();
    g.fillStyle = C(H('#9bbf7f')); g.beginPath(); E(g, cx + 0.06, cy - 0.31, 0.06, 0.03, 0.5); g.fill();
    g.restore();
  },
  // ------------------------------------------------------------ the clockwork (toy box)
  tinsoldier(g, sz, e, t, C, ph) {
    // cylindrical painted-tin jacket, cream cross-belt, brass epaulettes, tall shako with plume, rifle & bayonet
    const jacket = C(H('#c95f5f')), navy = C(H('#3e4a6b')), brass = C(H('#e8c06a')), cream = C(H('#fff6e4')), skin = C(H('#f0c8a8'));
    const sw = Math.sin(ph * 2) * 0.08;
    g.save(); g.scale(sz, sz);
    for (const [s, off] of [[-1, sw], [1, -sw]]) {
      const lx = s * 0.075 + off;
      limb(g, s < 0 ? C(shade(H('#3e4a6b'), 0.25)) : navy, 0.082, [[s * 0.06, -0.29], [lx, -0.04]]);
      g.fillStyle = H('#3b2e45'); g.beginPath(); E(g, lx + 0.025, -0.025, 0.065, 0.032); g.fill();
    }
    // cylindrical painted torso + diagonal cross-belt + epaulettes
    const tg = g.createLinearGradient(-0.17, 0, 0.17, 0);
    tg.addColorStop(0, tint(jacket, 0.28)); tg.addColorStop(0.55, jacket); tg.addColorStop(1, shade(jacket, 0.28));
    g.fillStyle = tg; g.beginPath(); g.roundRect(-0.17, -0.66, 0.34, 0.38, 0.06); g.fill();
    limb(g, cream, 0.04, [[-0.14, -0.63], [0.14, -0.32]]);
    g.fillStyle = brass; g.fillRect(-0.17, -0.44, 0.34, 0.042);
    for (const kx of [-0.15, 0.15]) { g.beginPath(); E(g, kx, -0.62, 0.065, 0.038); g.fill(); }
    // head + rose cheek + eye
    g.fillStyle = shaded(g, skin, 0, -0.77, 0.13); g.beginPath(); E(g, 0.02, -0.76, 0.12, 0.12); g.fill();
    g.fillStyle = C(H('#e6a3a3')); g.beginPath(); E(g, 0.09, -0.71, 0.03, 0.025); g.fill();
    g.fillStyle = H('#3b2e45'); g.beginPath(); E(g, 0.08, -0.77, 0.023, 0.023); g.fill();
    // tall shako hat with brass band, visor & swaying plume
    const sg = g.createLinearGradient(-0.11, 0, 0.13, 0);
    sg.addColorStop(0, H('#54445e')); sg.addColorStop(1, H('#2b2133'));
    g.fillStyle = sg; g.beginPath(); g.roundRect(-0.10, -1.06, 0.22, 0.25, 0.05); g.fill();
    g.fillStyle = H('#2b2133'); g.fillRect(0.02, -0.84, 0.14, 0.035);
    g.fillStyle = brass; g.fillRect(-0.10, -0.86, 0.22, 0.032);
    g.fillStyle = cream; g.beginPath(); E(g, 0.02, -1.11 + Math.sin(ph * 2) * 0.015, 0.042, 0.075); g.fill();
    // musket & gleaming bayonet
    limb(g, C(PAL.wood2), 0.042, [[0.14, -0.34], [0.22, -0.72]]);
    limb(g, C(H('#d6d3de')), 0.032, [[0.22, -0.72], [0.25, -1.15]]);
    g.restore();
  },
  gearling(g, sz, e, t, C, ph) {
    // beveled brass cogwheel + counter-rotating dark spoked core + sunlit teeth glints + ticking feet
    const brass = C(H('#d8b46a')), bronze = C(H('#8a6f45')), lit = C(H('#fff2c4'));
    const r = 0.30, rot = -e.x * 2.2, tick = Math.sin(ph * 4) * 0.05;
    g.save(); g.scale(sz, sz);
    const y = -0.34;
    for (const s of [-1, 1]) limb(g, bronze, 0.055, [[s * 0.10, -0.10], [s * 0.10 + (s > 0 ? -tick : tick), -0.02]]);
    g.save(); g.translate(0, y); g.rotate(rot);
    // beveled cog teeth
    for (let i = 0; i < 10; i++) {
      g.save(); g.rotate((i / 10) * TAU);
      g.fillStyle = shaded(g, brass, -0.02, -r * 1.05, 0.12);
      g.beginPath(); g.roundRect(-0.048, -r * 1.22, 0.096, r * 0.32, 0.015); g.fill();
      g.fillStyle = alpha(lit, 0.45); g.fillRect(-0.042, -r * 1.21, 0.035, r * 0.22);
      g.restore();
    }
    g.fillStyle = shaded(g, brass, -0.10, -0.12, r * 1.1); g.beginPath(); E(g, 0, 0, r, r); g.fill();
    g.fillStyle = bronze; g.beginPath(); E(g, 0, 0, r * 0.72, r * 0.72); g.fill();
    // four radial brass spokes inside recessed bronze ring
    g.strokeStyle = brass; g.lineWidth = 0.045;
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * 0.70, Math.sin(a) * r * 0.70); g.stroke(); }
    g.restore();
    // luminous clockwork face plate + riveted brow + eyes
    g.fillStyle = shaded(g, C(H('#fff6dc')), -0.04, y - 0.04, r * 0.45); g.beginPath(); E(g, 0, y, r * 0.42, r * 0.42); g.fill();
    eyesU(g, -0.045, y - 0.01, 0.038, 2.2, sz);
    g.restore();
  },
  // a wind-up tin beetle: a pressed-tin dome with a brass band and rivets, wire legs, a key that turns in its back
  keybug(g, sz, e, t, C, ph) {
    const tin = C(H('#9fb0c8')), brass = C(H('#e2c27a')), wire = C(H('#5d4d45'));
    g.save(); g.scale(sz * 1.15, sz * 1.15);   // the body is compact, so it is drawn a little larger to stay readable
    const y = -0.2, legAt = [-0.16, 0.0, 0.14];
    const legsOf = (col, off) => legAt.forEach((x, i) => { const sw = Math.sin(ph * 2.2 + i * 2 + off) * 0.04; limb(g, col, 0.025, [[x, y + 0.02], [x + (i - 1) * 0.07 + sw, y + 0.1], [x + (i - 1) * 0.11 + sw, 0]]); });
    legsOf(C(shade(H('#5d4d45'), 0.2)), Math.PI);
    g.fillStyle = shaded(g, tin, -0.04, y - 0.1, 0.32);
    g.beginPath(); g.moveTo(-0.32, y + 0.03); g.bezierCurveTo(-0.32, y - 0.3, 0.24, y - 0.3, 0.24, y + 0.03); g.closePath(); g.fill();
    g.fillStyle = brass; g.beginPath(); g.roundRect(-0.33, y - 0.005, 0.58, 0.05, 0.02); g.fill();                         // brass band
    g.fillStyle = C(shade(H('#e2c27a'), 0.3)); g.beginPath(); for (const k of [-0.24, -0.12, 0, 0.12]) E(g, k, y + 0.02, 0.012, 0.012); g.fill();
    g.fillStyle = alpha(H('#ffffff'), 0.5); g.beginPath(); E(g, -0.1, y - 0.17, 0.1, 0.03, -0.2); g.fill();
    g.fillStyle = shaded(g, C(H('#8ea0bb')), 0.3, y - 0.02, 0.12); g.beginPath(); E(g, 0.3, y - 0.01, 0.09, 0.08); g.fill();
    legsOf(wire, 0);
    // the key: shaft and a bow that turns (seen edge-on half the time)
    const k = Math.cos(t * 6);
    g.strokeStyle = brass; g.lineWidth = 0.035; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-0.05, y - 0.2); g.lineTo(-0.05, y - 0.34); g.stroke();
    g.lineWidth = 0.03; g.beginPath(); E(g, -0.05 - 0.1 * k, y - 0.4, Math.abs(k) * 0.08 + 0.01, 0.055); E(g, -0.05 + 0.1 * k, y - 0.4, Math.abs(k) * 0.08 + 0.01, 0.055); g.stroke();
    eyesU(g, 0.31, y - 0.03, 0.03, 1.6, sz);
    g.restore();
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
