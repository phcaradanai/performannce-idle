// Workshop Ink (art-direction version, see artdir.js): the small things that live in a place you look at closely.
// The earlier versions drew them from a few plain ovals, which up close read as coloured blobs ("what is that?").
// Each one here is built like a model (MODEL_BIBLE): its own silhouette and anatomy first (a curled cat's ears, wrapped
// tail and sleeping face; a macaw's hooked beak, folded wing and long tail; a gargoyle's horns, bat wings and grin),
// then a painted volume lit from the upper left, then the slim palette-tinted contour every Workshop creature gets.
// Shadows and light are kept out of the contour: shadows are laid first, light goes on its own layer (ink.js).
//
// Every draw works in units of u (the critter's own size, as focus.js computes it) with the origin where it touches
// the ground, a perch or the water, facing right. Only the `workshop` version calls this file.
import { PAL, alpha, mixHex, shade, tint, H, TAU } from './util.js';
import { inkedBody, lightLayer } from './ink.js';

// ------------------------------------------------------------------ drawing helpers (all in unit space after g.scale(u, u))
const E = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.002, rx), Math.max(0.002, ry), rot, 0, TAU); };
const fillE = (g, col, x, y, rx, ry, rot = 0) => { g.fillStyle = col; E(g, x, y, rx, ry, rot); g.fill(); };
// a soft painted volume: the key light from the upper left, the palette's shade underneath
const vol = (g, col, x, y, rx, ry) => {
  const gr = g.createRadialGradient(x - rx * 0.3, y - ry * 0.45, Math.min(rx, ry) * 0.1, x, y, Math.max(rx, ry) * 1.25);
  gr.addColorStop(0, tint(col, 0.28)); gr.addColorStop(0.55, col); gr.addColorStop(1, shade(col, 0.26)); return gr;
};
const volE = (g, col, x, y, rx, ry, rot = 0) => { g.fillStyle = vol(g, col, x, y, rx, ry); E(g, x, y, rx, ry, rot); g.fill(); };
// a path from points: [x,y] a line, [cx,cy,x,y] a curve, [c1x,c1y,c2x,c2y,x,y] a bezier
const path = (g, pts, close = true) => {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.length === 4) g.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    else if (p.length === 6) g.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]);
    else g.lineTo(p[0], p[1]);
  }
  if (close) g.closePath();
};
const fillP = (g, col, pts) => { g.fillStyle = col; path(g, pts); g.fill(); };
const line = (g, col, w, pts) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; path(g, pts, false); g.stroke(); };
const eye = (g, x, y, r) => { fillE(g, PAL.ink, x, y, r, r); fillE(g, alpha(PAL.cream, 0.95), x - r * 0.32, y - r * 0.36, r * 0.36, r * 0.36); };
const ground = (g, x, rx, ry = rx * 0.22) => fillE(g, alpha(PAL.ink, 0.2), x, 0, rx, ry);
const glow = (g, x, y, r, col, a) => {
  if (a <= 0) return;
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, alpha(col, a)); gr.addColorStop(1, alpha(col, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
};
const hopOf = (st, h = 0.5) => (st.react > 0 ? Math.abs(Math.sin(st.react * 7)) * h * Math.min(1, st.react) : 0);
// a pointed petal from its base (bx, by) out at angle `a` (0 = straight up)
const petal = (g, col, bx, by, a, len, w) => {
  const tx = bx + Math.sin(a) * len, ty = by - Math.cos(a) * len, mx = (bx + tx) / 2, my = (by + ty) / 2;
  const px = Math.cos(a) * w, py = Math.sin(a) * w;
  g.fillStyle = col; g.beginPath(); g.moveTo(bx, by);
  g.quadraticCurveTo(mx + px * 1.3, my + py * 1.3, tx, ty); g.quadraticCurveTo(mx - px * 1.3, my - py * 1.3, bx, by); g.fill();
};
// light that should glow over a creature without being outlined: its own layer while inking (ink.js lightLayer)
const lit = (g) => lightLayer(g) || g;
const sparkle = (g, x, y, r, a) => {
  if (a <= 0) return;
  g.fillStyle = alpha('#fffdf0', Math.min(1, a));
  g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.22, y - r * 0.22); g.lineTo(x + r, y); g.lineTo(x + r * 0.22, y + r * 0.22);
  g.lineTo(x, y + r); g.lineTo(x - r * 0.22, y + r * 0.22); g.lineTo(x - r, y); g.lineTo(x - r * 0.22, y - r * 0.22); g.closePath(); g.fill();
};

// The pieces of one critter: `box` its body's box in u (generous: a box that misses a part would clip it), `k` how much
// larger than the older drawing it is shown (the old ones were too small to name), `draw(g, u, t, st, env, part)` with
// part 'shadow' / 'body' / null (see ink.js inkedBody), `after` anything laid on top (a sleeper's z's), `ink: false` for
// a thing made of light.
export const CRITTER_ART = {};
const def = (id, d) => { CRITTER_ART[id] = { k: 1.25, ink: true, ...d }; };
// run `body(g)` in unit space; `shadowFn(g)` is laid first and stays outside the contour
const parts = (g, u, part, shadowFn, body) => {
  g.save(); g.scale(u, u);
  if (part !== 'body' && shadowFn) shadowFn(g);
  if (part !== 'shadow') body(g);
  g.restore();
};

// ------------------------------------------------------------------ plaza: a tabby cat asleep in a curled loaf by the well
def('plaza.cat', {
  box: [-0.52, -0.5, 0.5, 0.12],
  draw(g, u, t, st, e, part) {
    parts(g, u, part, (g) => ground(g, 0.02, 0.38, 0.065), (g) => {
      const br = 1 + Math.sin(t * 1.3) * 0.025;
      const fur = mixHex(PAL.stone2, PAL.wood, 0.3), dark = shade(fur, 0.32), pale = mixHex(PAL.cream, fur, 0.18);
      const ear = shade(fur, 0.12), pink = mixHex(PAL.rose, PAL.cream, 0.25);
      // the loaf of a body, breathing
      volE(g, fur, -0.05, -0.145 * br, 0.31, 0.15 * br);
      // tabby stripes across the back and the line of the haunch
      g.strokeStyle = alpha(dark, 0.55); g.lineWidth = 0.03; g.lineCap = 'round';
      for (const x of [-0.25, -0.14, -0.03, 0.07]) { g.beginPath(); g.moveTo(x - 0.03, -0.27 * br); g.quadraticCurveTo(x + 0.035, -0.21, x + 0.015, -0.14); g.stroke(); }
      line(g, alpha(dark, 0.4), 0.02, [[-0.29, -0.06], [-0.24, -0.2, -0.12, -0.14]]);
      // cream front paws tucked under the chin
      fillE(g, pale, 0.12, -0.025, 0.075, 0.034); fillE(g, tint(pale, 0.15), 0.22, -0.028, 0.072, 0.034);
      // the tail wrapped round the front, its tip a shade darker
      line(g, fur, 0.075, [[-0.33, -0.09], [-0.42, 0.03, -0.1, 0.035, 0.07, 0.0]]);
      line(g, dark, 0.075, [[0.0, 0.022], [0.04, 0.014, 0.07, 0.0]]);
      line(g, alpha(dark, 0.6), 0.025, [[-0.28, 0.015], [-0.18, 0.035, -0.08, 0.035]]);
      // the head resting on the paws, face to us
      const hx = 0.2, hy = -0.15;
      fillP(g, ear, [[hx - 0.1, hy - 0.04], [hx - 0.085, hy - 0.185], [hx - 0.005, hy - 0.085]]);
      fillP(g, ear, [[hx + 0.02, hy - 0.09], [hx + 0.1, hy - 0.185], [hx + 0.12, hy - 0.035]]);
      fillP(g, pink, [[hx - 0.08, hy - 0.06], [hx - 0.075, hy - 0.15], [hx - 0.03, hy - 0.085]]);
      fillP(g, pink, [[hx + 0.04, hy - 0.09], [hx + 0.088, hy - 0.15], [hx + 0.1, hy - 0.06]]);
      volE(g, fur, hx, hy, 0.12, 0.098);
      line(g, alpha(dark, 0.6), 0.018, [[hx - 0.02, hy - 0.09], [hx - 0.015, hy - 0.06]]);
      line(g, alpha(dark, 0.6), 0.018, [[hx + 0.015, hy - 0.095], [hx + 0.012, hy - 0.06]]);
      line(g, alpha(dark, 0.6), 0.018, [[hx + 0.05, hy - 0.085], [hx + 0.038, hy - 0.058]]);
      fillE(g, pale, hx + 0.012, hy + 0.045, 0.07, 0.042);
      // closed, contented eyes; a pink nose; whiskers
      g.strokeStyle = PAL.ink; g.lineWidth = 0.016; g.lineCap = 'round';
      g.beginPath(); g.arc(hx - 0.04, hy - 0.012, 0.026, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      g.beginPath(); g.arc(hx + 0.058, hy - 0.012, 0.026, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      fillP(g, PAL.rose, [[hx - 0.0, hy + 0.022], [hx + 0.03, hy + 0.022], [hx + 0.015, hy + 0.04]]);
      g.strokeStyle = alpha(PAL.ink, 0.35); g.lineWidth = 0.008;
      for (const s of [-1, 1]) for (const dy of [0.04, 0.058]) { g.beginPath(); g.moveTo(hx + 0.015 + s * 0.045, hy + dy); g.lineTo(hx + 0.015 + s * 0.13, hy + dy + (dy - 0.05) * 1.5); g.stroke(); }
    });
  },
  after(g, u, t) {
    const zu = (t * 0.32) % 1;
    if (zu > 0.75) return;
    g.save(); g.fillStyle = alpha(PAL.ink, 0.55 * (1 - zu / 0.75));
    g.font = `600 ${Math.max(9, Math.round(u * (0.16 + zu * 0.06)))}px Georgia, serif`;
    g.fillText('z', u * (0.3 + zu * 0.12), -u * (0.32 + zu * 0.22));
    if (zu > 0.3) { g.font = `600 ${Math.max(7, Math.round(u * 0.11))}px Georgia, serif`; g.fillText('z', u * (0.24 + zu * 0.1), -u * (0.22 + zu * 0.16)); }
    g.restore();
  },
});

// a dove of the plaza flock (drawn by the plaza itself, focus.js plazaLife): s is the scene scale, f its facing
export function drawDove(g, s, t, f, peck, part = null) {
  if (!part) return inkedBody(g, -0.36 * s, -0.36 * s, 0.36 * s, 0.06 * s, (c, p) => drawDove(c, s, t, f, peck, p || 'all'));
  g.save(); g.scale(s * f, s);
  if (part !== 'body') ground(g, 0, 0.17, 0.035);
  if (part !== 'shadow') {
    const body = mixHex(PAL.cream, PAL.lavender, 0.12), wing = mixHex(PAL.cream, PAL.lavender, 0.32), foot = mixHex(PAL.rose, PAL.coral, 0.3);
    line(g, foot, 0.016, [[0.0, -0.05], [0.0, 0.0]]); line(g, foot, 0.016, [[0.035, -0.05], [0.045, 0.0]]);
    fillP(g, wing, [[-0.1, -0.12], [-0.29, -0.1], [-0.3, -0.045], [-0.09, -0.06]]);
    fillP(g, alpha(PAL.stone2, 0.55), [[-0.26, -0.098], [-0.3, -0.095], [-0.3, -0.045], [-0.26, -0.05]]);
    volE(g, body, 0, -0.105, 0.155, 0.085, -0.1);
    fillE(g, tint(body, 0.3), 0.06, -0.08, 0.08, 0.045, -0.2);
    volE(g, wing, -0.04, -0.12, 0.11, 0.055, -0.12);
    line(g, alpha(PAL.ink, 0.35), 0.018, [[-0.08, -0.115], [-0.02, -0.105]]);
    line(g, alpha(PAL.ink, 0.35), 0.018, [[-0.11, -0.095], [-0.05, -0.085]]);
    const hy = -0.19 + peck;
    volE(g, body, 0.12, hy, 0.058, 0.055);
    fillP(g, mixHex(PAL.stone2, PAL.rose, 0.3), [[0.168, hy - 0.006], [0.215, hy + 0.012], [0.168, hy + 0.018]]);
    fillE(g, PAL.cream, 0.168, hy - 0.004, 0.009, 0.007);
    eye(g, 0.135, hy - 0.008, 0.013);
  }
  g.restore();
}

// ------------------------------------------------------------------ market: a macaw on its perch above the stall
def('market.parrot', {
  k: 1.15, box: [-0.42, -0.82, 0.42, 0.48],
  draw(g, u, t, st, e, part) {
    if (part === 'shadow') return;
    const sway = Math.sin(t * 1.6) * 0.05 + (st.react > 0 ? Math.sin(t * 30) * 0.16 * st.react : 0);
    parts(g, u, part, null, (g) => {
      const red = PAL.coral, redD = shade(PAL.coral, 0.28), blue = mixHex(PAL.teal, PAL.roofBlue || PAL.teal, 0.45), yel = PAL.mustard || PAL.gold;
      const bark = PAL.wood2, beak = mixHex(PAL.cream, PAL.stone, 0.18);
      // the perch: a branch with a stub and a leaf
      line(g, bark, 0.06, [[-0.34, 0.035], [0.0, 0.015, 0.34, 0.03]]);
      line(g, shade(bark, 0.25), 0.018, [[-0.3, 0.05], [0.0, 0.035, 0.3, 0.048]]);
      line(g, bark, 0.03, [[0.22, 0.03], [0.28, -0.04]]);
      fillE(g, PAL.sage || PAL.moss, 0.3, -0.07, 0.05, 0.022, -0.7);
      g.save(); g.rotate(sway);
      // the long tail hanging behind the perch: red with a blue edge
      fillP(g, blue, [[-0.07, -0.14], [-0.2, 0.42], [-0.13, 0.44], [0.03, -0.1]]);
      fillP(g, redD, [[-0.05, -0.14], [-0.15, 0.4], [-0.11, 0.41], [0.02, -0.1]]);
      // body: an upright teardrop
      g.fillStyle = vol(g, red, 0.0, -0.32, 0.16, 0.3);
      path(g, [[0.03, -0.6], [0.18, -0.44, 0.16, -0.14, 0.05, -0.03], [-0.04, 0.01], [-0.15, -0.1, -0.13, -0.46, 0.03, -0.6]]); g.fill();
      // the folded wing: yellow shoulder, blue flight feathers
      g.fillStyle = vol(g, blue, -0.03, -0.25, 0.09, 0.2);
      path(g, [[-0.01, -0.45], [0.09, -0.4, 0.07, -0.18, 0.0, -0.04], [-0.12, 0.02], [-0.08, -0.2, -0.1, -0.38, -0.01, -0.45]]); g.fill();
      fillP(g, yel, [[-0.01, -0.45], [0.07, -0.41, 0.065, -0.34], [-0.07, -0.3], [-0.08, -0.38, -0.01, -0.45]]);
      g.strokeStyle = alpha(shade(blue, 0.4), 0.7); g.lineWidth = 0.014;
      for (const k of [0, 1, 2]) { g.beginPath(); g.moveTo(-0.03 + k * 0.03, -0.27); g.quadraticCurveTo(-0.04 + k * 0.03, -0.12, -0.08 + k * 0.04, -0.01); g.stroke(); }
      // feet gripping the perch
      fillE(g, PAL.stone2, -0.01, 0.005, 0.035, 0.022); fillE(g, PAL.stone2, 0.05, 0.005, 0.035, 0.022);
      // head, white face patch, eye, big hooked beak
      volE(g, red, 0.06, -0.63, 0.11, 0.1);
      fillE(g, tint(PAL.cream, 0.2), 0.1, -0.615, 0.058, 0.048, 0.2);
      g.strokeStyle = alpha(PAL.stone2, 0.6); g.lineWidth = 0.007;
      for (const dy of [-0.01, 0.012]) { g.beginPath(); g.moveTo(0.07, -0.6 + dy); g.lineTo(0.13, -0.595 + dy); g.stroke(); }
      fillE(g, PAL.gold, 0.095, -0.632, 0.024, 0.024);
      eye(g, 0.095, -0.632, 0.016);
      fillP(g, beak, [[0.14, -0.68], [0.22, -0.69, 0.235, -0.62], [0.225, -0.56], [0.2, -0.6, 0.15, -0.59]]);
      fillP(g, mixHex(PAL.ink, PAL.stone2, 0.35), [[0.145, -0.59], [0.2, -0.585], [0.17, -0.545], [0.145, -0.56]]);
      line(g, alpha(PAL.ink, 0.35), 0.008, [[0.15, -0.66], [0.2, -0.665, 0.22, -0.6]]);
      g.restore();
    });
  },
});

// ------------------------------------------------------------------ keep: a stone gargoyle crouched on the battlement
def('keep.gargoyle', {
  k: 1.2, box: [-0.4, -0.7, 0.4, 0.12],
  draw(g, u, t, st, e, part) {
    if (part === 'shadow') return;
    const wink = Math.sin(t * 0.7) > 0.96 || st.react > 0;
    parts(g, u, part, null, (g) => {
      const stone = mixHex(PAL.stone2, PAL.stone, 0.35), dark = shade(stone, 0.3), light = tint(stone, 0.25);
      const moss = mixHex(PAL.sage || PAL.moss, PAL.moss || PAL.sage, 0.5);
      // the plinth it sits on
      g.fillStyle = shade(stone, 0.12); g.fillRect(-0.25, -0.06, 0.5, 0.12);
      g.fillStyle = light; g.fillRect(-0.25, -0.07, 0.5, 0.03);
      fillE(g, moss, -0.2, -0.06, 0.06, 0.02);
      // bat wings raised behind, scalloped, with ribs
      for (const s of [-1, 1]) {
        g.fillStyle = vol(g, shade(stone, 0.14), s * 0.2, -0.42, 0.14, 0.16);
        path(g, [[s * 0.07, -0.32], [s * 0.2, -0.5, s * 0.33, -0.6], [s * 0.3, -0.47, s * 0.32, -0.42], [s * 0.25, -0.44, s * 0.22, -0.36], [s * 0.16, -0.38, s * 0.12, -0.26]]); g.fill();
        g.strokeStyle = alpha(dark, 0.7); g.lineWidth = 0.014;
        for (const [x, y] of [[0.31, -0.44], [0.22, -0.37]]) { g.beginPath(); g.moveTo(s * 0.1, -0.33); g.lineTo(s * x, y); g.stroke(); }
      }
      // haunches, body, belly
      volE(g, stone, -0.12, -0.12, 0.09, 0.08); volE(g, stone, 0.12, -0.12, 0.09, 0.08);
      volE(g, stone, 0, -0.21, 0.11, 0.14);
      fillE(g, alpha(light, 0.6), 0, -0.18, 0.06, 0.08);
      // front legs down to the edge, claws over it
      for (const s of [-1, 1]) {
        line(g, stone, 0.055, [[s * 0.055, -0.18], [s * 0.062, -0.065]]);
        g.strokeStyle = PAL.ink; g.lineWidth = 0.01;
        for (const c of [-0.02, 0, 0.02]) { g.beginPath(); g.moveTo(s * 0.062 + c, -0.05); g.lineTo(s * 0.062 + c * 1.3, -0.03); g.stroke(); }
      }
      line(g, alpha(dark, 0.55), 0.01, [[0.03, -0.3], [0.05, -0.24], [0.035, -0.2]]);
      // head with curled horns and pointed ears
      for (const s of [-1, 1]) {
        fillP(g, light, [[s * 0.045, -0.45], [s * 0.1, -0.44], [s * 0.2, -0.5, s * 0.165, -0.6], [s * 0.13, -0.5, s * 0.045, -0.45]]);
        fillP(g, stone, [[s * 0.1, -0.41], [s * 0.22, -0.43], [s * 0.11, -0.35]]);
      }
      volE(g, stone, 0, -0.385, 0.125, 0.1);
      fillE(g, moss, -0.04, -0.47, 0.04, 0.014);
      // heavy brow, round eyes (one winks), a broad muzzle with a toothy grin
      line(g, dark, 0.03, [[-0.085, -0.42], [-0.04, -0.405], [0.0, -0.415], [0.04, -0.405], [0.085, -0.42]]);
      eye(g, -0.045, -0.385, 0.024);
      if (wink) line(g, PAL.ink, 0.014, [[0.025, -0.385], [0.045, -0.375, 0.065, -0.385]]); else eye(g, 0.045, -0.385, 0.024);
      volE(g, light, 0, -0.335, 0.075, 0.045);
      fillE(g, PAL.ink, -0.018, -0.345, 0.008, 0.006); fillE(g, PAL.ink, 0.018, -0.345, 0.008, 0.006);
      line(g, PAL.ink, 0.012, [[-0.05, -0.318], [0.0, -0.298, 0.05, -0.318]]);
      fillP(g, PAL.cream, [[-0.035, -0.312], [-0.025, -0.33], [-0.018, -0.308]]);
      fillP(g, PAL.cream, [[0.018, -0.308], [0.025, -0.33], [0.035, -0.312]]);
    });
  },
});

// ------------------------------------------------------------------ a lotus on its pad: the night pond's moon lotus and the day's blossoms
export function drawLotus(g, r, open, petals, centre, pad = true) {
  // r: radius in ctx units, origin at the water
  g.save(); g.scale(r, r);
  if (pad) {
    const leaf = H('#5f9a62');
    g.fillStyle = vol(g, leaf, 0, 0, 1.15, 0.36);
    g.beginPath(); g.moveTo(0, 0); g.ellipse(0, 0, 1.15, 0.36, 0, -1.25, TAU - 1.65); g.closePath(); g.fill();
    g.strokeStyle = alpha(shade(leaf, 0.3), 0.6); g.lineWidth = 0.04;
    for (const a of [0.4, 1.2, 2.2, 3.0, 3.8]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 0.95, Math.sin(a) * 0.3); g.stroke(); }
  }
  const back = mixHex(petals, PAL.lavender, 0.3), front = tint(petals, 0.25);
  for (let i = -3; i <= 3; i++) petal(g, back, i * 0.06, -0.08, i * 0.42 * open, 0.75, 0.2);
  for (let i = -2; i <= 2; i++) petal(g, mixHex(petals, back, 0.4), i * 0.05, -0.06, i * 0.3 * open, 0.68, 0.2);
  for (let i = -1; i <= 1; i++) petal(g, front, i * 0.07, -0.05, i * 0.22 * open, 0.5, 0.17);
  fillE(g, centre, 0, -0.3, 0.13, 0.07);
  for (let i = -2; i <= 2; i++) fillE(g, tint(centre, 0.5), i * 0.05, -0.34, 0.022, 0.022);
  g.restore();
}
def('pond.moonlotus', {
  k: 1.2, box: [-0.6, -0.65, 0.6, 0.18],
  draw(g, u, t, st, e, part) {
    const open = 0.8 + 0.2 * Math.sin(t * 0.8) + (st.react > 0 ? 0.25 : 0);
    if (part !== 'body') { glow(g, 0, -u * 0.25, u * (0.9 + open * 0.3), '#cfe8ff', 0.5 * Math.min(1, e.night)); }
    if (part === 'shadow') return;
    drawLotus(g, u * 0.4, open, mixHex('#eef6ff', PAL.lavender, 0.12), PAL.gold);
    glow(lit(g), 0, -u * 0.18, u * 0.22, '#fffbe8', 0.45 * Math.min(1, e.night));
  },
});

// ------------------------------------------------------------------ pasture: a hare at dawn, an owl on a fence post at night
def('meadow.hare', {
  box: [-0.42, -0.85, 0.42, 0.12],
  draw(g, u, t, st, e, part) {
    const h = hopOf(st, 0.6), twitch = Math.sin(t * 5) > 0.92 ? 0.22 : 0;
    parts(g, u, part, (g) => ground(g, 0, 0.3, 0.06), (g) => {
      g.translate(0, -h);
      const fur = mixHex(PAL.wood, PAL.cream, 0.4), dark = shade(fur, 0.3), pale = mixHex(PAL.cream, fur, 0.15);
      fillE(g, PAL.cream, -0.27, -0.13, 0.05, 0.05);
      volE(g, fur, -0.08, -0.15, 0.22, 0.15);
      line(g, alpha(dark, 0.45), 0.02, [[-0.2, -0.04], [-0.12, -0.2, 0.0, -0.1]]);
      volE(g, fur, -0.02, -0.02, 0.17, 0.035);
      volE(g, fur, 0.1, -0.24, 0.11, 0.13);
      fillE(g, alpha(pale, 0.8), 0.15, -0.2, 0.05, 0.08);
      line(g, fur, 0.042, [[0.13, -0.14], [0.15, -0.015]]);
      fillE(g, pale, 0.165, -0.012, 0.04, 0.018);
      // ears: long, the near one pink inside, black tips
      const ears = [[0.13, -0.56, 0.034, 0.16, -0.38 + twitch, shade(fur, 0.12)], [0.19, -0.57, 0.04, 0.17, -0.16 - twitch, fur]];
      for (const [x, y, rx, ry, rot, c] of ears) {
        volE(g, c, x, y, rx, ry, rot);
        fillE(g, alpha(PAL.ink, 0.75), x + Math.sin(rot) * ry * 0.82, y - Math.cos(rot) * ry * 0.82, rx * 0.75, ry * 0.22, rot);
      }
      fillE(g, alpha(PAL.rose, 0.75), 0.19, -0.56, 0.018, 0.12, -0.16 - twitch);
      volE(g, fur, 0.21, -0.38, 0.115, 0.09, -0.2);
      fillE(g, pale, 0.29, -0.35, 0.05, 0.036);
      fillE(g, PAL.rose, 0.325, -0.37, 0.014, 0.012);
      fillE(g, mixHex(PAL.wood2, PAL.gold, 0.4), 0.235, -0.4, 0.027, 0.027);
      eye(g, 0.238, -0.4, 0.019);
      g.strokeStyle = alpha(PAL.ink, 0.3); g.lineWidth = 0.007;
      for (const dy of [-0.008, 0.012]) { g.beginPath(); g.moveTo(0.3, -0.355 + dy); g.lineTo(0.39, -0.365 + dy * 2); g.stroke(); }
    });
  },
});
def('meadow.owl', {
  box: [-0.32, -0.72, 0.32, 0.62],
  draw(g, u, t, st, e, part) {
    const blink = Math.sin(t * 0.9) > 0.95;
    if (part !== 'body' && st.react > 0) glow(g, 0, -u * 0.4, u * 0.55, PAL.gold, 0.3 * st.react * Math.min(1, e.night));
    parts(g, u, part, null, (g) => {
      // the fence post, grain and a weathered top
      const post = PAL.wood2;
      g.fillStyle = post; g.fillRect(-0.075, -0.03, 0.15, 0.6);
      g.fillStyle = shade(post, 0.2); g.fillRect(0.035, -0.03, 0.04, 0.6);
      g.fillStyle = tint(post, 0.15); fillP(g, tint(post, 0.15), [[-0.08, -0.03], [0.08, -0.045], [0.08, -0.01], [-0.08, 0.005]]);
      line(g, alpha(shade(post, 0.35), 0.6), 0.01, [[-0.03, 0.08], [-0.025, 0.3]]);
      line(g, alpha(shade(post, 0.35), 0.6), 0.01, [[0.0, 0.2], [0.005, 0.5]]);
      const plume = mixHex(PAL.wood, PAL.stone2, 0.4), wing = shade(plume, 0.15);
      volE(g, plume, 0, -0.2, 0.16, 0.2);
      for (const s of [-1, 1]) {
        volE(g, wing, s * 0.12, -0.18, 0.06, 0.15, s * 0.12);
        g.fillStyle = alpha(PAL.cream, 0.6);
        for (const y of [-0.24, -0.17, -0.1]) g.fillRect(s * 0.12 - 0.02, y, 0.04, 0.012);
      }
      fillE(g, alpha(PAL.cream, 0.75), 0, -0.15, 0.1, 0.13);
      g.strokeStyle = alpha(shade(plume, 0.3), 0.7); g.lineWidth = 0.011;
      for (const [x, y] of [[-0.04, -0.2], [0.03, -0.17], [-0.02, -0.11], [0.045, -0.08], [-0.05, -0.06]]) { g.beginPath(); g.moveTo(x - 0.015, y - 0.01); g.lineTo(x, y); g.lineTo(x + 0.015, y - 0.01); g.stroke(); }
      for (const s of [-1, 1]) { fillP(g, PAL.gold, [[s * 0.03, -0.035], [s * 0.04, -0.005], [s * 0.05, -0.035]]); }
      // head: ear tufts, a heart-shaped face, big eyes, a little hooked beak
      for (const s of [-1, 1]) fillP(g, wing, [[s * 0.07, -0.51], [s * 0.15, -0.6], [s * 0.14, -0.47]]);
      volE(g, plume, 0, -0.43, 0.155, 0.125);
      for (const s of [-1, 1]) fillE(g, tint(PAL.cream, 0.1), s * 0.058, -0.42, 0.068, 0.078);
      for (const s of [-1, 1]) {
        if (blink) line(g, PAL.ink, 0.014, [[s * 0.058 - 0.03, -0.42], [s * 0.058 + 0.03, -0.42]]);
        else { fillE(g, PAL.gold, s * 0.058, -0.425, 0.042, 0.042); eye(g, s * 0.058, -0.425, 0.026); }
      }
      fillP(g, mixHex(PAL.gold, PAL.wood2, 0.35), [[-0.02, -0.39], [0.02, -0.39], [0.0, -0.345]]);
    });
  },
});

// ------------------------------------------------------------------ plaza: a coin someone dropped, standing on its edge
def('plaza.coin', {
  k: 1.3, box: [-0.2, -0.3, 0.2, 0.05],
  draw(g, u, t, st, e, part) {
    parts(g, u, part, (g) => ground(g, 0.01, 0.12, 0.025), (g) => {
      const gold = PAL.gold, rim = PAL.goldDark || shade(PAL.gold, 0.3);
      fillE(g, rim, -0.022, -0.125, 0.095, 0.12);
      volE(g, gold, 0, -0.125, 0.095, 0.12);
      g.strokeStyle = alpha(rim, 0.8); g.lineWidth = 0.014; E(g, 0, -0.125, 0.07, 0.092); g.stroke();
      // a little crown stamped on it
      fillP(g, tint(gold, 0.35), [[-0.04, -0.09], [-0.045, -0.155], [-0.02, -0.125], [0, -0.165], [0.02, -0.125], [0.045, -0.155], [0.04, -0.09]]);
      line(g, alpha(rim, 0.7), 0.01, [[-0.04, -0.09], [0.04, -0.09]]);
    });
  },
  after(g, u, t) {
    const gl = Math.max(0, Math.sin(t * 2.2));
    if (gl > 0.6) sparkle(g, u * 0.06, -u * 0.24, u * 0.07, (gl - 0.6) * 2.5);
  },
});

// ------------------------------------------------------------------ market: a little treasure chest (it opens when tapped), a mouse at night
def('market.curio', {
  box: [-0.3, -0.5, 0.3, 0.06],
  draw(g, u, t, st, e, part) {
    const open = st.react > 0 ? Math.min(1, st.react * 2) : 0;
    parts(g, u, part, (g) => ground(g, 0, 0.24, 0.04), (g) => {
      const wood = PAL.wood, band = PAL.goldDark || shade(PAL.gold, 0.3);
      g.fillStyle = vol(g, wood, -0.05, -0.12, 0.2, 0.12); g.fillRect(-0.19, -0.2, 0.38, 0.2);
      g.fillStyle = shade(wood, 0.25); g.fillRect(-0.19, -0.03, 0.38, 0.03);
      line(g, alpha(shade(wood, 0.35), 0.6), 0.008, [[-0.19, -0.1], [0.19, -0.1]]);
      g.fillStyle = band; g.fillRect(-0.15, -0.2, 0.035, 0.2); g.fillRect(0.115, -0.2, 0.035, 0.2);
      if (open > 0) {
        fillE(g, mixHex(PAL.ink, wood, 0.5), 0, -0.2, 0.18, 0.04);
        for (const [x, y] of [[-0.08, -0.22], [0.0, -0.235], [0.07, -0.22], [-0.03, -0.25]]) fillE(g, PAL.gold, x, y, 0.035, 0.018);
      }
      // the domed lid on its back hinge
      g.save(); g.translate(-0.19, -0.2); g.rotate(-open * 1.1); g.translate(0.19, 0.2);
      g.fillStyle = vol(g, shade(wood, 0.08), 0, -0.24, 0.2, 0.08);
      g.beginPath(); g.ellipse(0, -0.2, 0.195, 0.095, 0, Math.PI, TAU); g.closePath(); g.fill();
      g.fillStyle = band; g.fillRect(-0.15, -0.29, 0.035, 0.09); g.fillRect(0.115, -0.29, 0.035, 0.09);
      g.restore();
      // the lock plate
      g.fillStyle = PAL.gold; g.beginPath(); g.roundRect(-0.035, -0.23, 0.07, 0.08, 0.015); g.fill();
      fillE(g, PAL.ink, 0, -0.2, 0.011, 0.011); g.fillStyle = PAL.ink; g.fillRect(-0.005, -0.2, 0.01, 0.028);
      if (open > 0) glow(lit(g), 0, -0.28, 0.35, PAL.gold, 0.5 * open);
    });
  },
  after(g, u, t) { const gl = Math.sin(t * 1.7); if (gl > 0.82) sparkle(g, u * 0.03, -u * 0.24, u * 0.07, (gl - 0.82) * 6); },
});
def('market.mouse', {
  k: 1.35, box: [-0.36, -0.25, 0.26, 0.06],
  draw(g, u, t, st, e, part) {
    const nib = Math.sin(t * 9) * 0.008;
    parts(g, u, part, (g) => ground(g, 0, 0.15, 0.03), (g) => {
      const fur = mixHex(PAL.stone2, PAL.wood, 0.25), pink = mixHex(PAL.rose, PAL.cream, 0.25);
      line(g, pink, 0.018, [[-0.11, -0.04], [-0.24, -0.02, -0.24, 0.045, -0.33, 0.01]]);
      fillE(g, pink, -0.06, -0.005, 0.025, 0.012); fillE(g, pink, 0.06, -0.005, 0.025, 0.012);
      volE(g, fur, -0.02, -0.07, 0.12, 0.075);
      fillE(g, shade(fur, 0.15), 0.06, -0.15, 0.04, 0.04);
      volE(g, fur, 0.1, -0.085 + nib, 0.07, 0.055, 0.2);
      fillP(g, fur, [[0.13, -0.12 + nib], [0.19, -0.075 + nib], [0.13, -0.05 + nib]]);
      fillE(g, fur, 0.095, -0.155, 0.046, 0.046); fillE(g, pink, 0.095, -0.155, 0.03, 0.03);
      fillE(g, PAL.rose, 0.188, -0.076 + nib, 0.014, 0.013);
      eye(g, 0.135, -0.1 + nib, 0.013);
      g.strokeStyle = alpha(PAL.ink, 0.35); g.lineWidth = 0.006;
      for (const dy of [-0.012, 0.008]) { g.beginPath(); g.moveTo(0.17, -0.072 + dy + nib); g.lineTo(0.24, -0.08 + dy * 2.2); g.stroke(); }
      // a crumb of bread from the stall, held up to nibble
      volE(g, PAL.wheat || PAL.mustard || PAL.gold, 0.2, -0.04, 0.03, 0.026);
    });
  },
});

// ------------------------------------------------------------------ gate: a sparrow on the wall, a puppy dozing by the road, a firefly at night
def('gate.sparrow', {
  k: 1.35, box: [-0.3, -0.32, 0.26, 0.06],
  draw(g, u, t, st, e, part) {
    const hop = hopOf(st, 0.5), peck = Math.max(0, Math.sin(t * 3.1)) * 0.04;
    parts(g, u, part, (g) => ground(g, 0, 0.12, 0.025), (g) => {
      g.translate(0, -hop);
      const brown = PAL.wood, dark = shade(brown, 0.3), cap = PAL.stone2, belly = mixHex(PAL.cream, PAL.stone, 0.3);
      line(g, shade(brown, 0.4), 0.012, [[-0.005, -0.05], [-0.005, 0.0]]); line(g, shade(brown, 0.4), 0.012, [[0.03, -0.05], [0.035, 0.0]]);
      fillP(g, dark, [[-0.06, -0.11], [-0.25, -0.2], [-0.26, -0.15], [-0.06, -0.07]]);
      volE(g, brown, 0, -0.1, 0.115, 0.075, -0.1);
      fillE(g, belly, 0.025, -0.07, 0.075, 0.042, -0.1);
      volE(g, shade(brown, 0.1), -0.03, -0.11, 0.085, 0.045, -0.15);
      g.strokeStyle = alpha(PAL.cream, 0.7); g.lineWidth = 0.01;
      for (const x of [-0.07, -0.03]) { g.beginPath(); g.moveTo(x - 0.02, -0.12); g.lineTo(x + 0.02, -0.105); g.stroke(); }
      g.strokeStyle = alpha(PAL.ink, 0.5);
      for (const x of [-0.05, -0.01]) { g.beginPath(); g.moveTo(x - 0.02, -0.1); g.lineTo(x + 0.02, -0.088); g.stroke(); }
      const hy = -0.17 + peck;
      volE(g, brown, 0.09, hy, 0.06, 0.058);
      g.fillStyle = cap; g.beginPath(); g.ellipse(0.09, hy - 0.005, 0.058, 0.05, 0, Math.PI * 1.05, Math.PI * 1.95); g.fill();
      fillE(g, belly, 0.1, hy + 0.02, 0.035, 0.022);
      fillE(g, PAL.ink, 0.12, hy + 0.04, 0.025, 0.02);
      fillP(g, shade(PAL.wood2, 0.4), [[0.14, hy - 0.012], [0.19, hy + 0.005], [0.14, hy + 0.014]]);
      eye(g, 0.112, hy - 0.008, 0.013);
    });
  },
});
def('gate.pup', {
  box: [-0.46, -0.36, 0.42, 0.08],
  draw(g, u, t, st, e, part) {
    const br = Math.sin(t * 1.5) * 0.008, wag = st.react > 0 ? Math.sin(t * 22) : Math.sin(t * 0.8) * 0.2;
    parts(g, u, part, (g) => ground(g, -0.02, 0.34, 0.055), (g) => {
      const fur = mixHex(PAL.cream, PAL.wood, 0.35), patch = shade(fur, 0.28), earC = shade(fur, 0.38);
      line(g, fur, 0.05, [[-0.24, -0.1], [-0.33, -0.12, -0.38, -0.2 - wag * 0.08]]);
      volE(g, fur, -0.15, -0.045, 0.1, 0.05);
      volE(g, fur, -0.03, -0.11 - br, 0.24, 0.1 + br);
      fillE(g, alpha(patch, 0.75), -0.1, -0.15 - br, 0.085, 0.05, 0.1);
      volE(g, fur, 0.2, -0.025, 0.1, 0.032); volE(g, tint(fur, 0.1), 0.24, -0.018, 0.09, 0.03);
      g.strokeStyle = alpha(PAL.ink, 0.3); g.lineWidth = 0.008;
      for (const x of [0.29, 0.31]) { g.beginPath(); g.moveTo(x, -0.03); g.lineTo(x, -0.005); g.stroke(); }
      volE(g, fur, 0.2, -0.19, 0.1, 0.085);
      fillE(g, alpha(patch, 0.7), 0.21, -0.225, 0.04, 0.03);
      volE(g, tint(fur, 0.2), 0.28, -0.16, 0.058, 0.04);
      fillE(g, PAL.ink, 0.327, -0.172, 0.02, 0.015);
      line(g, alpha(PAL.ink, 0.5), 0.008, [[0.31, -0.135], [0.285, -0.128, 0.265, -0.137]]);
      if (st.react > 0) fillE(g, PAL.rose, 0.3, -0.12, 0.018, 0.025);
      eye(g, 0.235, -0.205, 0.016);
      const flap = st.react > 0 ? Math.sin(t * 14) * 0.25 : 0;
      volE(g, earC, 0.15, -0.19, 0.04, 0.078, 0.4 + flap);
    });
  },
});
def('gate.firefly', {
  ink: false, k: 1.4, box: null,
  draw(g, u, t, st) {
    const pulse = 0.6 + 0.4 * Math.sin(t * 5);
    glow(g, 0, u * 0.05, u * (0.6 + (st.react > 0 ? 0.45 : 0)), '#f7e58a', 0.8 * pulse);
    g.save(); g.scale(u, u);
    const fl = Math.abs(Math.sin(t * 30));
    fillE(g, alpha(PAL.cream, 0.55), -0.05, -0.04, 0.06, 0.025 + fl * 0.02, -0.5);
    fillE(g, alpha(PAL.cream, 0.55), 0.05, -0.04, 0.06, 0.025 + fl * 0.02, 0.5);
    fillE(g, mixHex(PAL.ink, PAL.wood2, 0.3), 0, -0.035, 0.022, 0.03);
    fillE(g, mixHex('#fff6b0', '#ffe26a', pulse), 0, 0.03, 0.03, 0.045);
    g.restore();
  },
});

// ------------------------------------------------------------------ keep: a wisp of the Core, a raven on the parapet at night
function wisp(g, u, t, st, col) {
  const r = st.react > 0 ? 0.55 : 0, bob = Math.sin(t * 2.4) * 0.02;
  glow(g, 0, 0, u * (0.65 + r), col, 0.75);
  g.save(); g.scale(u, u); g.translate(0, bob);
  const sw = Math.sin(t * 3) * 0.05;
  const gr = g.createRadialGradient(0, 0.02, 0.01, 0, 0, 0.16);
  gr.addColorStop(0, '#fffdf2'); gr.addColorStop(0.5, tint(col, 0.6)); gr.addColorStop(1, alpha(col, 0.9));
  g.fillStyle = gr;
  path(g, [[0, 0.11], [0.12, 0.1, 0.1, -0.02], [0.08, -0.12, 0.03 + sw, -0.2], [0.0 + sw, -0.13, -0.04, -0.1], [-0.11, -0.04, -0.1, 0.04], [-0.08, 0.11, 0, 0.11]]); g.fill();
  fillE(g, alpha(PAL.ink, 0.75), -0.03, 0.02, 0.012, 0.016); fillE(g, alpha(PAL.ink, 0.75), 0.03, 0.02, 0.012, 0.016);
  line(g, alpha(PAL.ink, 0.5), 0.008, [[-0.015, 0.05], [0, 0.06, 0.015, 0.05]]);
  g.restore();
}
def('keep.wisp', { ink: false, k: 1.3, box: null, draw(g, u, t, st) { wisp(g, u, t, st, PAL.core); } });
def('rift.wisp', { ink: false, k: 1.3, box: null, draw(g, u, t, st) { wisp(g, u, t, st, PAL.lavender); } });
def('keep.raven', {
  k: 1.3, box: [-0.36, -0.42, 0.34, 0.06],
  draw(g, u, t, st, e, part) {
    if (part === 'shadow') return;
    const tilt = Math.sin(t * 0.9) * 0.08;
    parts(g, u, part, null, (g) => {
      g.rotate(tilt);
      const ink = mixHex(PAL.ink, PAL.lavender, 0.22), sheen = mixHex(tint(ink, 0.35), PAL.teal, 0.25), legs = mixHex(PAL.ink, PAL.stone2, 0.3);
      line(g, legs, 0.016, [[0.0, -0.05], [-0.005, 0.0]]); line(g, legs, 0.016, [[0.04, -0.05], [0.045, 0.0]]);
      fillP(g, shade(ink, 0.1), [[-0.07, -0.12], [-0.31, -0.06], [-0.3, -0.01], [-0.06, -0.06]]);
      volE(g, ink, 0, -0.12, 0.145, 0.09, -0.25);
      g.fillStyle = vol(g, shade(ink, 0.08), -0.05, -0.12, 0.13, 0.06);
      path(g, [[0.06, -0.18], [-0.08, -0.2, -0.24, -0.1], [-0.08, -0.06, 0.06, -0.1]]); g.fill();
      line(g, alpha(sheen, 0.8), 0.012, [[0.04, -0.17], [-0.06, -0.18, -0.18, -0.12]]);
      g.strokeStyle = alpha(tint(ink, 0.3), 0.6); g.lineWidth = 0.008;
      for (const x of [-0.12, -0.17, -0.21]) { g.beginPath(); g.moveTo(x, -0.115); g.lineTo(x - 0.04, -0.09); g.stroke(); }
      volE(g, ink, 0.12, -0.245, 0.072, 0.066);
      for (const [x, y] of [[0.1, -0.18], [0.13, -0.175], [0.155, -0.185]]) fillP(g, ink, [[x - 0.02, y - 0.02], [x, y + 0.02], [x + 0.02, y - 0.02]]);
      fillP(g, mixHex(PAL.ink, PAL.stone2, 0.45), [[0.17, -0.275], [0.24, -0.27, 0.29, -0.24], [0.24, -0.22], [0.17, -0.215]]);
      line(g, alpha(tint(ink, 0.5), 0.7), 0.006, [[0.18, -0.268], [0.25, -0.26]]);
      eye(g, 0.14, -0.262, 0.019);
    });
  },
});

// ------------------------------------------------------------------ mine: a mole popping up, a geode cracked open, a bat at night
def('mine.mole', {
  box: [-0.34, -0.4, 0.34, 0.08],
  draw(g, u, t, st, e, part) {
    const up = Math.max(0, Math.min(1, Math.sin(t * 0.8) * 1.6 + 0.4 + (st.react > 0 ? 1 : 0)));
    parts(g, u, part, (g) => ground(g, 0, 0.3, 0.05), (g) => {
      const dirt = PAL.dirt, velvet = mixHex(PAL.ink, PAL.stone2, 0.45), pink = mixHex(PAL.rose, PAL.cream, 0.2);
      g.fillStyle = vol(g, shade(dirt, 0.1), 0, -0.06, 0.28, 0.1);
      path(g, [[-0.28, 0.02], [-0.2, -0.1, 0, -0.11], [0.2, -0.1, 0.28, 0.02]]); g.fill();
      fillE(g, mixHex(PAL.ink, dirt, 0.45), 0, -0.075, 0.12, 0.035);
      if (up > 0.05) {
        g.save(); g.beginPath(); g.rect(-0.4, -0.6, 0.8, 0.53); g.clip(); g.translate(0, (1 - up) * 0.28);
        volE(g, velvet, 0, -0.17, 0.105, 0.11);
        fillE(g, pink, 0, -0.13, 0.04, 0.03);
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; fillE(g, tint(pink, 0.2), Math.cos(a) * 0.035, -0.13 + Math.sin(a) * 0.022, 0.012, 0.012); }
        fillE(g, PAL.ink, -0.038, -0.19, 0.009, 0.009); fillE(g, PAL.ink, 0.038, -0.19, 0.009, 0.009);
        g.strokeStyle = alpha(PAL.cream, 0.55); g.lineWidth = 0.006;
        for (const s of [-1, 1]) for (const dy of [-0.01, 0.01]) { g.beginPath(); g.moveTo(s * 0.04, -0.13 + dy); g.lineTo(s * 0.12, -0.14 + dy * 2.5); g.stroke(); }
        g.restore();
      }
      // the front lip of the hole, the clods, and (when up) the big pink digging paws on the rim
      g.fillStyle = vol(g, dirt, 0, -0.03, 0.28, 0.06);
      path(g, [[-0.27, 0.02], [-0.16, -0.08, 0, -0.065], [0.16, -0.08, 0.27, 0.02]]); g.fill();
      for (const [x, y, r] of [[-0.22, -0.01, 0.035], [0.2, 0.0, 0.03], [0.1, -0.06, 0.022]]) volE(g, tint(dirt, 0.08), x, y, r, r * 0.75);
      if (up > 0.6) for (const s of [-1, 1]) {
        fillE(g, pink, s * 0.1, -0.075, 0.05, 0.028, s * 0.3);
        g.strokeStyle = alpha(PAL.cream, 0.8); g.lineWidth = 0.008;
        for (const c of [-0.02, 0, 0.02]) { g.beginPath(); g.moveTo(s * (0.13 + c * 0.3), -0.09 + c); g.lineTo(s * (0.16 + c * 0.3), -0.08 + c * 1.2); g.stroke(); }
      }
    });
  },
});
def('mine.geode', {
  box: [-0.32, -0.42, 0.32, 0.06],
  draw(g, u, t, st, e, part) {
    parts(g, u, part, (g) => ground(g, 0, 0.26, 0.045), (g) => {
      const rock = mixHex(PAL.stone2, PAL.wood2, 0.4);
      g.fillStyle = vol(g, rock, -0.02, -0.15, 0.25, 0.16);
      path(g, [[-0.23, -0.01], [-0.26, -0.13], [-0.18, -0.26], [-0.04, -0.31], [0.12, -0.28], [0.24, -0.17], [0.22, -0.02]]); g.fill();
      line(g, alpha(shade(rock, 0.35), 0.7), 0.012, [[-0.2, -0.06], [-0.16, -0.12]]);
      fillE(g, tint(PAL.cream, 0.05), 0, -0.155, 0.165, 0.11);
      fillE(g, mixHex(PAL.ink, PAL.lavender, 0.45), 0, -0.155, 0.145, 0.095);
      // crystals growing in from the rim, each with a lit face and a shaded face
      const cols = [PAL.lavender, PAL.teal, PAL.rose, PAL.lavender, PAL.teal, PAL.lavender];
      const xs = [[-0.1, -0.11, -0.04], [-0.05, -0.08, 0.02], [0.02, -0.09, 0.0], [0.08, -0.1, -0.03], [-0.07, -0.21, 0.4], [0.06, -0.22, -0.3]];
      xs.forEach(([x, y, a], i) => {
        const c = cols[i], h = i < 4 ? 0.12 : 0.07, w = 0.028;
        const tx = x + Math.sin(a) * h, ty = y - Math.cos(a) * h * (i < 4 ? 1 : -1);
        fillP(g, tint(c, 0.3), [[x - w, y], [tx, ty], [x, y]]);
        fillP(g, shade(c, 0.15), [[x, y], [tx, ty], [x + w, y]]);
      });
    });
  },
  after(g, u, t, st) {
    const sp = Math.max(0, Math.sin(t * 2 + 1));
    if (sp > 0.6 || st.react > 0) { glow(g, 0, -u * 0.22, u * 0.35, '#fff', 0.35 * (sp - 0.4 + st.react)); sparkle(g, u * 0.04, -u * 0.27, u * 0.08, sp - 0.4 + st.react); }
  },
});
def('mine.bat', {
  k: 1.35, box: [-0.42, -0.32, 0.42, 0.14],
  draw(g, u, t, st, e, part) {
    if (part === 'shadow') return;
    const fl = Math.sin(t * 16);
    parts(g, u, part, null, (g) => {
      const wing = mixHex(PAL.ink, PAL.lavender, 0.35), fur = mixHex(PAL.wood2, PAL.lavender, 0.3), rib = tint(wing, 0.3);
      for (const s of [-1, 1]) {
        const wy = -0.12 - fl * 0.09, ty = -0.03 - fl * 0.12;
        g.fillStyle = vol(g, wing, s * 0.2, -0.05, 0.18, 0.1);
        path(g, [[s * 0.04, -0.03], [s * 0.2, wy], [s * 0.37, ty], [s * 0.33, 0.01, s * 0.27, 0.025], [s * 0.22, 0.0, s * 0.17, 0.035], [s * 0.11, 0.01, s * 0.05, 0.04]]); g.fill();
        g.strokeStyle = alpha(rib, 0.7); g.lineWidth = 0.01;
        for (const [x, y] of [[0.27, 0.02], [0.17, 0.03]]) { g.beginPath(); g.moveTo(s * 0.2, wy); g.lineTo(s * x, y); g.stroke(); }
        g.beginPath(); g.moveTo(s * 0.04, -0.03); g.lineTo(s * 0.2, wy); g.lineTo(s * 0.37, ty); g.stroke();
      }
      volE(g, fur, 0, 0.0, 0.07, 0.085);
      for (const s of [-1, 1]) { fillP(g, fur, [[s * 0.015, -0.1], [s * 0.065, -0.21], [s * 0.06, -0.09]]); fillP(g, alpha(PAL.rose, 0.7), [[s * 0.03, -0.11], [s * 0.058, -0.18], [s * 0.052, -0.1]]); }
      volE(g, fur, 0, -0.085, 0.058, 0.05);
      eye(g, -0.022, -0.09, 0.012); eye(g, 0.022, -0.09, 0.012);
      fillP(g, PAL.cream, [[-0.012, -0.055], [-0.006, -0.04], [0.0, -0.055]]);
    });
  },
});

// ------------------------------------------------------------------ rift: a pale moon moth, a floating shard
def('rift.moth', {
  k: 1.35, box: [-0.36, -0.3, 0.36, 0.28],
  draw(g, u, t, st, e, part) {
    const fl = 0.35 + 0.65 * Math.abs(Math.sin(t * 11));
    if (part !== 'body') glow(g, 0, 0, u * 0.45, PAL.lavender, 0.25);
    if (part === 'shadow') return;
    parts(g, u, part, null, (g) => {
      const w1 = tint(PAL.lavender, 0.55), w2 = mixHex(tint(PAL.lavender, 0.4), PAL.teal, 0.2);
      g.save(); g.scale(fl, 1);
      for (const s of [-1, 1]) {
        fillP(g, w2, [[s * 0.01, 0.0], [s * 0.16, 0.0, s * 0.17, 0.06], [s * 0.12, 0.24], [s * 0.08, 0.1, s * 0.01, 0.04]]);
        g.fillStyle = vol(g, w1, s * 0.15, -0.08, 0.16, 0.1);
        path(g, [[s * 0.015, -0.05], [s * 0.15, -0.2, s * 0.28, -0.15], [s * 0.24, -0.03, s * 0.18, 0.02], [s * 0.08, 0.03, s * 0.015, 0.01]]); g.fill();
        fillE(g, PAL.gold, s * 0.16, -0.08, 0.03, 0.03); fillE(g, PAL.ink, s * 0.16, -0.08, 0.013, 0.013);
        line(g, alpha(shade(w1, 0.3), 0.6), 0.007, [[s * 0.02, -0.03], [s * 0.15, -0.12, s * 0.26, -0.14]]);
      }
      g.restore();
      volE(g, tint(PAL.cream, 0.1), 0, 0.0, 0.03, 0.085);
      for (const s of [-1, 1]) {
        line(g, alpha(PAL.ink, 0.65), 0.008, [[0, -0.08], [s * 0.03, -0.14, s * 0.07, -0.18]]);
        for (const k of [0.3, 0.55, 0.8]) line(g, alpha(PAL.ink, 0.45), 0.005, [[s * 0.07 * k, -0.08 - 0.1 * k], [s * (0.07 * k + 0.02), -0.075 - 0.1 * k]]);
      }
    });
  },
});
def('rift.shard', {
  k: 1.2, box: [-0.32, -0.4, 0.32, 0.36],
  draw(g, u, t, st, e, part) {
    if (part !== 'body') glow(g, 0, 0, u * 0.55, PAL.core, 0.45);
    if (part === 'shadow') return;
    parts(g, u, part, null, (g) => {
      g.rotate(Math.sin(t * 0.6) * 0.22 + (st.react > 0 ? (1 - st.react) * 6 : 0));
      const c = mixHex(PAL.teal, PAL.lavender, 0.5);
      const T = [0, -0.28], R = [0.11, -0.02], B = [0, 0.24], L = [-0.11, 0.0], M = [0.015, -0.035];
      fillP(g, tint(c, 0.45), [T, M, L]); fillP(g, c, [T, R, M]);
      fillP(g, shade(c, 0.1), [L, M, B]); fillP(g, shade(c, 0.3), [M, R, B]);
      line(g, alpha('#ffffff', 0.7), 0.01, [[-0.005, -0.24], [-0.07, -0.02]]);
      for (let i = 0; i < 3; i++) {
        const a = t * 1.2 + i * 2.1;
        fillP(g, tint(c, 0.3), [[Math.cos(a) * 0.2, Math.sin(a) * 0.08 - 0.03], [Math.cos(a) * 0.2 + 0.02, Math.sin(a) * 0.08], [Math.cos(a) * 0.2, Math.sin(a) * 0.08 + 0.03], [Math.cos(a) * 0.2 - 0.02, Math.sin(a) * 0.08]]);
      }
    });
  },
});

// Draw a critter's Workshop art at the origin (focus.js translates to its spot first).
export function drawCritterArt(a, g, u, t, st, env) {
  if (a.ink && a.box) inkedBody(g, a.box[0] * u, a.box[1] * u, a.box[2] * u, a.box[3] * u, (c, part) => a.draw(c, u, t, st, env, part));
  else a.draw(g, u, t, st, env, null);
  if (a.after) a.after(g, u, t, st, env);
}

// ------------------------------------------------------------------ the pond's own creatures and the meadow's butterflies (focus.js ecosystems)
// a frog sitting on its lily pad: s is the scene scale
export function drawFrog(g, s, part = null) {
  if (!part) return inkedBody(g, -0.3 * s, -0.36 * s, 0.32 * s, 0.05 * s, (c, p) => drawFrog(c, s, p || 'all'));
  if (part === 'shadow') return;
  g.save(); g.scale(s, s);
  const skin = H('#62a067'), dark = shade(skin, 0.3), belly = H('#d8e8a8'), iris = PAL.gold;
  volE(g, skin, -0.02, -0.015, 0.16, 0.03);
  volE(g, skin, -0.12, -0.07, 0.11, 0.075, -0.2);
  volE(g, skin, 0.01, -0.12, 0.17, 0.1, -0.35);
  fillE(g, belly, 0.1, -0.08, 0.075, 0.05, -0.4);
  for (const [x, y, r] of [[-0.06, -0.16, 0.025], [-0.13, -0.1, 0.02], [0.0, -0.19, 0.018]]) fillE(g, alpha(dark, 0.6), x, y, r, r * 0.8);
  line(g, skin, 0.035, [[0.1, -0.09], [0.14, -0.005]]);
  for (const x of [0.12, 0.145, 0.17]) fillE(g, tint(skin, 0.2), x, -0.002, 0.012, 0.008);
  volE(g, skin, 0.11, -0.18, 0.11, 0.07, -0.15);
  line(g, alpha(PAL.ink, 0.55), 0.012, [[0.21, -0.16], [0.16, -0.13, 0.08, -0.145]]);
  fillE(g, shade(skin, 0.1), 0.06, -0.245, 0.045, 0.045);
  for (const [x, y, r] of [[0.06, -0.25, 0.036], [0.135, -0.255, 0.042]]) {
    volE(g, skin, x, y, r * 1.15, r * 1.15);
    fillE(g, iris, x + 0.004, y - 0.002, r * 0.8, r * 0.8);
    fillE(g, PAL.ink, x + 0.004, y - 0.002, r * 0.55, r * 0.3);
    fillE(g, alpha(PAL.cream, 0.95), x - r * 0.2, y - r * 0.35, r * 0.22, r * 0.22);
  }
  g.restore();
}
// a dragonfly over the reeds (light and quick: no contour), facing along +x
export function drawDragonfly(g, s, t, i) {
  g.save(); g.scale(s, s);
  const body = i ? H('#5cb5ae') : H('#6f8fd8'), wing = alpha('#f4fbff', 0.55), vein = alpha(PAL.ink, 0.22);
  const fl = Math.sin(t * 28 + i);
  for (const [x, a, k] of [[0.0, -0.35, 1], [0.0, 0.35, 1], [-0.04, -0.55, 0.85], [-0.04, 0.55, 0.85]]) {
    const up = a < 0 ? 1 : -1, w = 0.05 + (up * fl > 0 ? 0.02 : -0.01);
    g.save(); g.translate(x, -0.005); g.rotate(a * 0.5 + up * fl * 0.12);
    fillE(g, wing, 0.0, up * -0.15 * k, w, 0.16 * k); g.strokeStyle = vein; g.lineWidth = 0.008;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, up * -0.3 * k); g.stroke();
    g.restore();
  }
  g.strokeStyle = body; g.lineWidth = 0.032; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-0.02, 0); g.lineTo(-0.42, 0.03); g.stroke();
  g.strokeStyle = alpha(PAL.ink, 0.35); g.lineWidth = 0.01;
  for (let k = 1; k < 6; k++) { const x = -0.06 - k * 0.065; g.beginPath(); g.moveTo(x, -0.015 + k * 0.004); g.lineTo(x, 0.015 + k * 0.004); g.stroke(); }
  volE(g, body, 0.02, 0, 0.05, 0.034);
  fillE(g, shade(body, 0.2), 0.08, -0.005, 0.034, 0.034); fillE(g, alpha(PAL.cream, 0.8), 0.085, -0.015, 0.01, 0.01);
  g.restore();
}
// a butterfly: forewing and hindwing with a dark border and spots; `flap` 0..1 opens the wings
export function drawButterfly(g, s, col, flap, part = null) {
  if (!part) return inkedBody(g, -0.26 * s, -0.3 * s, 0.26 * s, 0.14 * s, (c, p) => drawButterfly(c, s, col, flap, p || 'all'));
  if (part === 'shadow') return;
  g.save(); g.scale(s, s);
  const edge = shade(col, 0.45), k = 0.25 + flap * 0.75;
  g.save(); g.scale(k, 1);
  for (const sd of [-1, 1]) {
    fillP(g, shade(col, 0.08), [[sd * 0.01, -0.02], [sd * 0.12, 0.0, sd * 0.15, 0.06], [sd * 0.13, 0.12, sd * 0.06, 0.11], [sd * 0.02, 0.07, sd * 0.01, 0.02]]);
    g.fillStyle = vol(g, col, sd * 0.11, -0.1, 0.12, 0.1);
    path(g, [[sd * 0.01, -0.03], [sd * 0.08, -0.2, sd * 0.22, -0.2], [sd * 0.22, -0.08, sd * 0.16, -0.01], [sd * 0.08, 0.01, sd * 0.01, 0.0]]); g.fill();
    g.strokeStyle = alpha(edge, 0.85); g.lineWidth = 0.022;
    path(g, [[sd * 0.09, -0.185], [sd * 0.2, -0.205, sd * 0.215, -0.1]], false); g.stroke();
    fillE(g, alpha(PAL.cream, 0.85), sd * 0.16, -0.14, 0.018, 0.018);
    fillE(g, alpha(edge, 0.7), sd * 0.09, 0.06, 0.018, 0.018);
  }
  g.restore();
  volE(g, mixHex(PAL.ink, PAL.wood2, 0.35), 0, -0.02, 0.016, 0.075);
  for (const sd of [-1, 1]) { line(g, alpha(PAL.ink, 0.7), 0.008, [[0, -0.09], [sd * 0.03, -0.16, sd * 0.05, -0.19]]); fillE(g, PAL.ink, sd * 0.05, -0.19, 0.01, 0.01); }
  g.restore();
}
// a koi seen from above the water, facing +x (in the water: no contour)
export function drawKoi(g, sz, wag, k) {
  g.save(); g.scale(sz, sz);
  const body = k.col, belly = k.belly || k.col;
  fillE(g, alpha(PAL.waterDeep, 0.35), 0, 0.08, 0.95, 0.3);
  // the flowing tail, forked, swinging
  g.fillStyle = alpha(belly, 0.85);
  path(g, [[-0.6, 0], [-0.9, -0.05 + wag * 0.4, -1.2, -0.34 + wag], [-1.0, wag * 0.6], [-1.2, 0.34 + wag], [-0.9, 0.05 + wag * 0.4, -0.6, 0]]); g.fill();
  // pectoral fins
  fillE(g, alpha(belly, 0.75), 0.25, -0.3, 0.16, 0.07, -0.6); fillE(g, alpha(belly, 0.75), 0.25, 0.3, 0.16, 0.07, 0.6);
  g.fillStyle = vol(g, body, 0.05, 0, 0.75, 0.3);
  path(g, [[0.72, 0], [0.7, -0.24, 0.3, -0.3], [-0.2, -0.3, -0.65, -0.05], [-0.65, 0.05], [-0.2, 0.3, 0.3, 0.3], [0.7, 0.24, 0.72, 0]]); g.fill();
  if (k.spot) { fillE(g, k.spot, 0.12, -0.05, 0.2, 0.15, 0.2); fillE(g, k.spot, -0.3, 0.06, 0.12, 0.09); }
  line(g, alpha(shade(body, 0.3), 0.5), 0.06, [[0.35, 0], [-0.45, 0]]);
  fillE(g, PAL.ink, 0.55, -0.12, 0.04, 0.04); fillE(g, PAL.ink, 0.55, 0.12, 0.04, 0.04);
  g.restore();
}
