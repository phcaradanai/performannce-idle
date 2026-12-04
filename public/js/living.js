// The living layer of the Atelier: companions that keep the kingdom company, and ambience that changes how the
// air itself feels. Both are drawn from time alone (no simulation, nothing saved), so they cost almost nothing.
import { PAL, alpha, mixHex, shade, tint, clamp, TAU, H } from './util.js';
import { cam } from './cam.js';
import { drawGlow } from './art.js';
import { VALLEY, WORKSHOP } from './artdir.js';
import { inkedBody, isInking } from './ink.js';

// ------------------------------------------------------------------ companions
// each follows a slow back-and-forth stroll with dwell time at both ends (so it pauses, looks around, sets off again)
// px per unit for companions, relative to cam.ks: a hearth cat stands about 0.4 of a villager, smaller than a sheep
export const COMPANION_U = 1.26;
export const COMPANIONS = {
  cat: { x: 22, span: 14, w: 0.05, ph: 0.4, size: 0.55 },
  ducklings: { x: 5.2, span: 4, w: 0.07, ph: 2.1, size: 0.5, pond: true },
  foxKit: { x: 32, span: 12, w: 0.06, ph: 1.0, size: 0.6 },
  parrot: { x: 16, span: 10, w: 0.045, ph: 3.2, size: 0.6 },
  mossling: { x: 28, span: 9, w: 0.035, ph: 0.9, size: 0.55 },
  lanternSprite: { x: 26, span: 18, w: 0.04, ph: 2.6, size: 0.5, air: 1.55 },
  turtle: { x: 12, span: 6, w: 0.03, ph: 1.7, size: 0.6 },
  raven: { x: 19, span: 8, w: 0.05, ph: 4.4, size: 0.55 },
  paperCrane: { x: 24, span: 24, w: 0.032, ph: 0.2, size: 0.55, air: 3.2 },
  cloudLamb: { x: 16, span: 15, w: 0.042, ph: 1.4, size: 0.62 },
  starOwl: { x: 29, span: 22, w: 0.048, ph: 2.3, size: 0.58, air: 2.9 },
};
// companions whose painter has its own top-view pose (shorter legs, more back, wings opened out); the rest would be drawn
// a little smaller instead. Every companion is re-posed now (Model Bible §3).
export const REPOSED = new Set(Object.keys(COMPANIONS));
export function companionPose(kind, t) {
  const c = COMPANIONS[kind];
  if (!c) return null;
  const a = Math.sin(t * c.w + c.ph), d = Math.cos(t * c.w + c.ph);
  const k = clamp(a * 1.7, -1, 1);                       // saturates: a pause at each end of the walk
  const moving = Math.abs(a * 1.7) < 1 && Math.abs(d) > 0.05;
  const dir = d >= 0 ? 1 : -1;
  return { x: c.x + k * c.span * 0.5, dir, moving, size: c.size, air: c.air || 0, pond: !!c.pond, bob: Math.sin(t * (c.air ? 1.3 : 7) + c.ph) };
}

const ell = (g, x, y, rx, ry, r = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), r, 0, TAU); };
const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, TAU); };
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
// body-unit helpers (use after g.scale(u, u)): no pixel floors, and each ellipse is its own sub-path so shared fills have no seams
const E = (g, x, y, rx, ry, r = 0) => { g.moveTo(x + rx * Math.cos(r), y + rx * Math.sin(r)); g.ellipse(x, y, rx, ry, r, 0, TAU); };
const Pp = (g, pts) => { pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };   // a polygon added to the current path
const P = (g, pts) => { g.beginPath(); Pp(g, pts); };
const stroke = (g, col, w, pts) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
// one warm key light from the upper front: tint, base, own shade
function vol(g, col, x, y, rx, ry) {
  const gr = g.createRadialGradient(x + rx * 0.25, y - ry * 0.6, Math.min(rx, ry) * 0.08, x, y, Math.max(rx, ry) * 1.3);
  gr.addColorStop(0, tint(col, 0.3)); gr.addColorStop(0.55, col); gr.addColorStop(1, shade(col, VALLEY ? 0.30 : 0.22)); return gr;
}
// a dot eye with a catch-light; never under ~0.8 px so it survives game size (px = pixels per body unit)
function eyeU(g, x, y, r, px) {
  r = Math.max(r, 0.8 / px);
  g.fillStyle = '#3b2e45'; g.beginPath(); E(g, x, y, r, r); g.fill();
  if (r * px > 1.6) { g.fillStyle = '#fff'; g.beginPath(); E(g, x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.35); g.fill(); }
}
const eye = (g, x, y, r) => { g.fillStyle = '#3b2e45'; circ(g, x, y, Math.max(0.8, r)); g.fill(); g.fillStyle = '#fff'; circ(g, x - r * 0.3, y - r * 0.3, Math.max(0.4, r * 0.35)); g.fill(); };

// draws one companion with feet at (0,0), facing +x, sized by u (px per unit); returns the glow it casts (or null)
export function drawCompanion(g, kind, u, t, o) {
  if (WORKSHOP && !o.part && !isInking()) return inkedBody(g, -1.6 * u, -2.4 * u, 1.6 * u, 0.35 * u, (c, part) => drawCompanion(c, kind, u, t, { ...o, part: part || 'all' }));
  const m = o.moving, ph = t * 8, step = m ? Math.sin(ph) : 0, nightGlow = o.night || 0;
  // top view (vertical docks): shorter legs, a deeper back, a rounder shadow; never the side pose squashed
  const top = !!o.top, LF = top ? 0.55 : 1, BD = top ? 1.2 : 1;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  if (o.part !== 'body') { g.fillStyle = 'rgba(59,46,69,0.2)'; ell(g, 0, 0, u * 0.5, u * (top ? 0.16 : 0.1)); g.fill(); }
  if (o.part === 'shadow') { g.restore(); return; }
  if (kind === 'cat') {
    // a calico house cat: a long supple body, a deep chest, thin legs with neat paws, a tail held up in a question mark,
    // a round skull with a short muzzle and tall triangular ears (Model Bible: real anatomy, then the house style)
    const c = H('#f0d9b8'), o2 = H('#d98f54'), dk = H('#5a4a52'), top = !!o.top;
    const LF = top ? 0.55 : 1, BD = top ? 1.22 : 1, legLen = 0.17 * LF;
    const bob = m ? Math.abs(Math.cos(ph)) * 0.03 : Math.sin(t * 2) * 0.01;
    g.save(); g.scale(u, u); g.translate(0, -legLen - bob);
    const E = (x, y, rx, ry, r = 0) => { g.moveTo(x + rx * Math.cos(r), y + rx * Math.sin(r)); g.ellipse(x, y, rx, ry, r, 0, TAU); };
    const vol = (col, x, y, rx, ry) => { const gr = g.createRadialGradient(x + rx * 0.25, y - ry * 0.6, Math.min(rx, ry) * 0.08, x, y, Math.max(rx, ry) * 1.3); gr.addColorStop(0, tint(col, 0.3)); gr.addColorStop(0.55, col); gr.addColorStop(1, shade(col, 0.22)); return gr; };
    const pawLeg = (x, col, sw) => { g.strokeStyle = col; g.lineWidth = 0.055; g.beginPath(); g.moveTo(x, -0.02); g.lineTo(x + sw, legLen - 0.02); g.stroke(); g.fillStyle = col; g.beginPath(); E(x + sw + 0.012, legLen - 0.015, 0.035, 0.02); g.fill(); };
    const sw = step * 0.05;
    pawLeg(-0.16, shade(c, 0.2), sw); pawLeg(0.17, shade(c, 0.2), -sw);                         // far legs in shade
    // tail: rises from the rump and curls over at the tip
    const tw = Math.sin(t * 3) * 0.05;
    g.strokeStyle = o2; g.lineWidth = 0.075;
    g.beginPath(); g.moveTo(-0.27, -0.1 * BD); g.bezierCurveTo(-0.45, -0.2, -0.42, -0.5 + tw, -0.33 + tw, -0.52); g.stroke();
    const ry = 0.12 * BD, cy = -ry + 0.02;
    g.fillStyle = vol(c, 0, cy, 0.3, ry + 0.04);
    g.beginPath(); E(0, cy, 0.29, ry); E(0.15, cy + 0.01, 0.13, ry * 1.05); g.fill();   // body and deep chest
    g.save(); g.beginPath(); E(0, cy, 0.29, ry); g.clip();
    g.fillStyle = alpha(o2, 0.92); g.beginPath(); E(-0.12, cy - ry * 0.5, 0.13, 0.09, -0.3); g.fill();
    g.fillStyle = alpha(dk, 0.85); g.beginPath(); E(0.06, cy - ry * 0.7, 0.07, 0.05); g.fill();
    g.restore();
    pawLeg(-0.2, c, -sw); pawLeg(0.13, c, sw);
    // head: round skull, short muzzle, tall ears
    const hx = 0.29, hy = cy - ry - 0.04;
    g.fillStyle = vol(c, hx, hy, 0.13, 0.12); g.beginPath(); E(hx, hy, 0.12, 0.11); g.fill(); g.strokeStyle = alpha(shade(c, 0.5), 0.45); g.lineWidth = 1 / u; g.stroke();
    g.fillStyle = tint(c, 0.25); g.beginPath(); E(hx + 0.07, hy + 0.04, 0.06, 0.045); g.fill();
    g.fillStyle = o2; poly(g, [[hx - 0.1, hy - 0.04], [hx - 0.08, hy - 0.2], [hx - 0.01, hy - 0.09]]); g.fill();
    g.fillStyle = c; poly(g, [[hx + 0.01, hy - 0.1], [hx + 0.07, hy - 0.21], [hx + 0.1, hy - 0.05]]); g.fill();
    g.fillStyle = H('#e8a3a3'); poly(g, [[hx + 0.03, hy - 0.1], [hx + 0.065, hy - 0.17], [hx + 0.08, hy - 0.08]]); g.fill();
    g.fillStyle = H('#e58f8f'); g.beginPath(); E(hx + 0.12, hy + 0.02, 0.016, 0.014); g.fill();
    g.restore();
    eye(g, (hx + 0.05) * u, (hy - legLen - bob - 0.01) * u, u * 0.024);
  } else if (kind === 'ducklings') {
    // a mother duck leading three ducklings: teardrop bodies with a raised tail, a broad flat bill, a folded wing, webbed feet
    g.scale(u, u);
    const bill = H('#f2a65a');
    const duck = (x, s, col) => {
      const bob = m ? Math.abs(Math.cos(ph + x * 6)) * 0.02 : 0, lg = 0.07 * LF, ry = 0.15 * BD, cy = -lg - ry + 0.03;
      g.save(); g.translate(x, -bob); g.scale(s, s);
      stroke(g, shade(bill, 0.25), 0.035, [[0.06, cy + ry * 0.6], [0.06 - step * 0.04, 0], [0.12 - step * 0.04, 0]]);   // far leg
      g.fillStyle = vol(g, col, 0, cy, 0.27, ry);
      g.beginPath(); E(g, 0, cy, 0.25, ry); Pp(g, [[-0.16, cy - ry * 0.55], [-0.33, cy - ry * 1.15], [-0.2, cy + ry * 0.3]]); g.fill();
      g.fillStyle = shade(col, 0.12); g.beginPath(); E(g, -0.06, cy - ry * 0.1, 0.15, ry * 0.55, -0.15); g.fill();     // folded wing
      stroke(g, shade(col, 0.28), 0.015, [[-0.17, cy], [-0.05, cy + ry * 0.12], [0.06, cy - ry * 0.2]]);
      stroke(g, bill, 0.035, [[-0.03, cy + ry * 0.6], [-0.03 + step * 0.04, 0], [0.03 + step * 0.04, 0]]);             // near leg
      const hx = 0.2, hy = cy - ry - 0.06;
      g.fillStyle = vol(g, col, hx, hy, 0.12, 0.11);
      g.beginPath(); E(g, hx, hy, 0.115, 0.105); E(g, hx - 0.04, hy + 0.08, 0.075, 0.075); g.fill();                 // head and neck
      g.fillStyle = bill; g.beginPath(); g.moveTo(hx + 0.08, hy - 0.005); g.quadraticCurveTo(hx + 0.23, hy - 0.01, hx + 0.22, hy + 0.035);
      g.quadraticCurveTo(hx + 0.15, hy + 0.06, hx + 0.08, hy + 0.04); g.closePath(); g.fill();
      stroke(g, shade(bill, 0.3), 0.01, [[hx + 0.09, hy + 0.02], [hx + 0.2, hy + 0.025]]);
      eyeU(g, hx + 0.04, hy - 0.025, 0.022, u * s);
      g.restore();
    };
    duck(-0.75, 0.5, H('#f6e08a')); duck(-0.45, 0.52, H('#f8e79a')); duck(-0.15, 0.48, H('#f4d97a')); duck(0.35, 0.95, H('#fbf4e4'));
  } else if (kind === 'foxKit') {
    // a red fox kit: dark stockings, a white bib and tail tip, a bushy brush, a narrow muzzle and big ears; it lights its own way
    const c = H('#e58f5a'), w = H('#fff3e4'), sock = H('#5a4040');
    const lg = 0.2 * LF, bob = m ? Math.abs(Math.cos(ph)) * 0.04 : 0, sw = step * 0.07;
    const ry = 0.14 * BD, cy = -lg - ry + 0.04 - bob, tw = Math.sin(t * 3) * 0.06;
    const tipX = -0.66, tipY = cy - 0.06 + tw * 0.5, ly = tipY - 0.34 + Math.sin(t * 3) * 0.02;
    drawGlow(g, -0.74 * u, (ly + 0.1) * u, u * (0.6 + nightGlow * 1.4), H('#ffd88a'), 0.4 + nightGlow * 0.5);   // the lantern, not the fox
    g.scale(u, u);
    const leg = (x, col, s) => { stroke(g, col, 0.06, [[x, cy + ry * 0.3], [x + s, -0.02]]); g.fillStyle = col; g.beginPath(); E(g, x + s + 0.015, -0.017, 0.035, 0.02); g.fill(); };
    leg(-0.17, shade(sock, 0.3), sw); leg(0.15, shade(sock, 0.3), -sw);
    g.fillStyle = vol(g, c, -0.45, cy - 0.04, 0.25, 0.12);                                                         // the brush
    g.beginPath(); g.moveTo(-0.24, cy - ry * 0.5); g.quadraticCurveTo(-0.5, cy - 0.22 + tw, tipX, tipY - 0.05);
    g.quadraticCurveTo(-0.58, cy + 0.07, -0.24, cy + ry * 0.35); g.closePath(); g.fill();
    g.fillStyle = w; g.beginPath(); E(g, tipX + 0.01, tipY - 0.03, 0.07, 0.055, -0.4); g.fill();
    g.fillStyle = vol(g, c, 0, cy, 0.3, ry);
    const torso = () => { g.beginPath(); E(g, 0, cy, 0.28, ry); E(g, 0.14, cy - 0.01, 0.14, ry * 1.05); };
    torso(); g.fill();
    g.save(); torso(); g.clip(); g.fillStyle = w; g.beginPath(); E(g, 0.14, cy + ry * 0.8, 0.22, ry * 0.45); g.fill(); g.restore();   // bib and belly
    leg(-0.21, sock, -sw); leg(0.11, sock, sw);
    const hx = 0.3, hy = cy - ry - 0.05;
    g.fillStyle = shade(c, 0.22); P(g, [[hx - 0.1, hy - 0.05], [hx - 0.09, hy - 0.26], [hx - 0.01, hy - 0.09]]); g.fill();   // far ear
    g.fillStyle = vol(g, c, hx, hy, 0.14, 0.12);
    g.beginPath(); E(g, hx, hy, 0.13, 0.115); Pp(g, [[hx + 0.05, hy - 0.05], [hx + 0.25, hy + 0.03], [hx + 0.05, hy + 0.08]]); g.fill();
    g.fillStyle = w; P(g, [[hx - 0.02, hy + 0.03], [hx + 0.22, hy + 0.045], [hx + 0.04, hy + 0.105]]); g.fill();      // white jaw
    g.fillStyle = c; P(g, [[hx - 0.01, hy - 0.08], [hx + 0.06, hy - 0.28], [hx + 0.11, hy - 0.06]]); g.fill();         // near ear
    g.fillStyle = sock; P(g, [[hx + 0.025, hy - 0.11], [hx + 0.058, hy - 0.24], [hx + 0.085, hy - 0.09]]); g.fill();
    g.beginPath(); E(g, hx + 0.245, hy + 0.03, 0.024, 0.019); g.fill();                                               // nose
    eyeU(g, hx + 0.06, hy - 0.025, 0.024, u);
    stroke(g, H('#6a4a3e'), 1 / u, [[tipX, tipY - 0.05], [-0.74, ly + 0.03]]);
    const lgr = g.createRadialGradient(-0.74, ly + 0.1, 0.01, -0.74, ly + 0.1, 0.13);
    lgr.addColorStop(0, '#fff6d6'); lgr.addColorStop(0.55, H('#f6c873')); lgr.addColorStop(1, H('#d9a050'));
    g.fillStyle = lgr; g.beginPath(); g.roundRect(-0.82, ly, 0.16, 0.2, 0.05); g.fill();
    g.fillStyle = H('#6a4a3e'); g.fillRect(-0.785, ly - 0.012, 0.09, 0.026); g.fillRect(-0.775, ly + 0.19, 0.07, 0.022);
  } else if (kind === 'parrot') {
    // a macaw: upright on short legs, a long graduated tail, a deep hooked beak, a bare white face patch, gold and blue wing coverts
    const hop = o.hopping ? Math.abs(Math.sin(t * 5)) * 0.25 : (m ? Math.abs(Math.cos(ph)) * 0.04 : 0);
    g.scale(u, u); g.translate(0, -hop);
    const red = H('#e8564c'), blue = H('#3d7fb0'), sky = H('#3d9fc4'), gold = H('#f2c94c'), foot = H('#8a7a80');
    const lg = 0.16 * LF, ry = 0.25 * (top ? 0.92 : 1), cy = -lg - ry + 0.01;
    g.fillStyle = shade(blue, 0.08); P(g, [[-0.08, cy + 0.02], [-0.5, -0.06], [-0.46, -0.0], [-0.04, cy + 0.17]]); g.fill();   // tail
    g.fillStyle = red; P(g, [[-0.07, cy + 0.07], [-0.44, -0.05], [-0.05, cy + 0.14]]); g.fill();
    const foot2 = (x, col, s) => stroke(g, col, 0.032, [[x, cy + ry * 0.75], [x + s, -0.01], [x + s + 0.06, -0.01]]);
    foot2(0.08, shade(foot, 0.3), -step * 0.04);
    g.fillStyle = vol(g, red, 0, cy, 0.18, ry); g.beginPath(); E(g, 0, cy, 0.17, ry, -0.2); g.fill();
    const fl = o.hopping ? Math.sin(t * 24) * 0.5 : 0.1;
    g.save(); g.translate(-0.03, cy - 0.04); g.rotate(-0.4 - fl);
    g.fillStyle = vol(g, sky, -0.02, 0.06, 0.1, 0.2); g.beginPath(); E(g, -0.02, 0.06, 0.09, 0.2, 0.2); g.fill();
    stroke(g, shade(blue, 0.25), 0.014, [[-0.07, 0.02], [-0.04, 0.22]]); stroke(g, shade(blue, 0.25), 0.014, [[0.0, 0.0], [0.01, 0.2]]);
    g.fillStyle = gold; g.beginPath(); E(g, -0.01, -0.07, 0.065, 0.075); g.fill();                                     // coverts
    g.restore();
    foot2(-0.02, foot, step * 0.04);
    const hx = 0.07, hy = cy - ry - 0.07;
    g.fillStyle = vol(g, red, hx, hy, 0.14, 0.13); g.beginPath(); E(g, hx, hy, 0.13, 0.125); g.fill();
    g.fillStyle = H('#fff6ec'); g.beginPath(); E(g, hx + 0.035, hy, 0.068, 0.062); g.fill();                         // bare face patch
    g.fillStyle = H('#f4efe4'); g.beginPath(); g.moveTo(hx + 0.1, hy - 0.06); g.quadraticCurveTo(hx + 0.27, hy - 0.05, hx + 0.19, hy + 0.1);
    g.quadraticCurveTo(hx + 0.16, hy + 0.03, hx + 0.1, hy + 0.035); g.closePath(); g.fill();                         // hooked upper bill
    g.fillStyle = H('#3b2e45'); P(g, [[hx + 0.1, hy + 0.035], [hx + 0.165, hy + 0.055], [hx + 0.11, hy + 0.08]]); g.fill();
    eyeU(g, hx + 0.045, hy - 0.01, 0.025, u);
  } else if (kind === 'mossling') {
    // a little standing stone that woke up: a weathered boulder body, a moss cap with a sprout, stubby stone feet
    const bob = m ? Math.abs(Math.cos(ph * 0.7)) * 0.05 : 0, k = top ? 0.88 : 1, mt = top ? 1.5 : 1;
    g.scale(u, u); g.translate(0, -bob);
    const st = H('#a9a4ab');
    g.fillStyle = shade(st, 0.32); g.beginPath(); E(g, 0.14 - step * 0.03, -0.07, 0.12, 0.07); g.fill();          // far foot
    g.fillStyle = vol(g, st, 0, -0.38 * k, 0.36, 0.3 * k);
    g.beginPath(); g.moveTo(-0.32, -0.1); g.quadraticCurveTo(-0.4, -0.55 * k, -0.12, -0.64 * k); g.quadraticCurveTo(0.16, -0.7 * k, 0.3, -0.5 * k);
    g.quadraticCurveTo(0.38, -0.2, 0.3, -0.1); g.closePath(); g.fill();
    stroke(g, shade(st, 0.3), 0.018, [[-0.2, -0.3 * k], [-0.14, -0.22 * k], [-0.17, -0.14]]);                       // a weathered crack
    g.fillStyle = shade(st, 0.14); g.beginPath(); E(g, -0.14 + step * 0.03, -0.07, 0.12, 0.07); g.fill();          // near foot
    g.fillStyle = vol(g, PAL.moss, -0.05, -0.62 * k, 0.3, 0.1 * mt);
    g.beginPath(); E(g, -0.05, -0.62 * k, 0.3, 0.1 * mt); E(g, 0.2, -0.52 * k, 0.1, 0.06 * mt); E(g, -0.28, -0.5 * k, 0.06, 0.05); g.fill();
    stroke(g, PAL.moss, 0.04, [[-0.05, -0.66 * k], [-0.03, -0.78 * k], [0.02, -0.86 * k]]);
    g.fillStyle = PAL.grassLight; g.beginPath(); E(g, 0.07, -0.88 * k, 0.09, 0.045, -0.5); E(g, -0.04, -0.82 * k, 0.08, 0.04, 0.6); g.fill();
    g.fillStyle = H('#f6a5b8'); g.beginPath(); E(g, 0.17, -0.58 * k, 0.035, 0.035); g.fill();
    eyeU(g, 0.12, -0.38 * k, 0.035, u); eyeU(g, 0.26, -0.37 * k, 0.035, u);
  } else if (kind === 'lanternSprite') {
    // a paper lantern spirit: lit from inside (its own flame is the only glow), ribbed paper, a brass cap and handle
    const pu = 0.85 + 0.15 * Math.sin(t * 3), hy = -0.2;
    drawGlow(g, 0, hy * u, u * (1.2 + nightGlow * 1.8) * pu, H('#ffd88a'), 0.35 + nightGlow * 0.55);
    g.scale(u, u);
    const paper = H('#fff3d0'), brass = H('#d9a050');
    const gr = g.createRadialGradient(0.02, hy + 0.04, 0.02, 0, hy, 0.32);
    gr.addColorStop(0, '#fffbe8'); gr.addColorStop(0.55, paper); gr.addColorStop(1, H('#f2cf8a'));
    g.fillStyle = gr; g.beginPath(); g.roundRect(-0.18, hy - 0.28, 0.36, 0.5, 0.14); g.fill();
    g.strokeStyle = alpha(brass, 0.85); g.lineWidth = 0.022; g.beginPath(); g.moveTo(-0.17, hy - 0.04); g.lineTo(0.17, hy - 0.04);
    g.moveTo(-0.09, hy - 0.27); g.quadraticCurveTo(-0.14, hy - 0.04, -0.09, hy + 0.21); g.moveTo(0.09, hy - 0.27); g.quadraticCurveTo(0.14, hy - 0.04, 0.09, hy + 0.21); g.stroke();
    g.fillStyle = shade(brass, 0.15); g.fillRect(-0.08, hy + 0.2, 0.16, 0.035);
    if (top) {   // from above: the cap's open ring and the glow inside it
      g.fillStyle = brass; g.beginPath(); E(g, 0, hy - 0.29, 0.13, 0.05); g.fill();
      g.fillStyle = '#fff6d6'; g.beginPath(); E(g, 0, hy - 0.29, 0.08, 0.028); g.fill();
    } else {
      const cg = g.createLinearGradient(-0.1, 0, 0.1, 0); cg.addColorStop(0, tint(brass, 0.3)); cg.addColorStop(1, shade(brass, 0.25));
      g.fillStyle = cg; g.fillRect(-0.1, hy - 0.32, 0.2, 0.05);
      g.strokeStyle = brass; g.lineWidth = 0.02; g.beginPath(); g.arc(0, hy - 0.32, 0.07, Math.PI, 0); g.stroke();
    }
    eyeU(g, -0.05, hy - 0.04, 0.03, u); eyeU(g, 0.08, hy - 0.04, 0.03, u);
    g.strokeStyle = H('#e8a0a8'); g.lineWidth = 0.025; g.beginPath(); g.arc(0.015, hy + 0.03, 0.04, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = alpha(H('#ffe9b0'), 0.8);
    for (let i = 0; i < 3; i++) { const v = (t * 0.6 + i / 3) % 1, r = Math.max(0.7 / u, 0.03 * (1 - v)); g.beginPath(); E(g, Math.sin(v * 6 + i) * 0.18, hy + 0.28 + v * 0.5, r, r); g.fill(); }
  } else if (kind === 'turtle') {
    // a box turtle: a high domed carapace of plates over a pale rim, a wrinkled neck, stout legs with blunt feet
    g.scale(u, u);
    const sh = H('#7fa889'), dk = H('#4f7a63'), skin = H('#8fbf9a'), rimC = H('#e8c88a');
    const lg = 0.2 * LF, D = BD, base = -lg;
    const foot = (x, col, s) => { stroke(g, col, 0.1, [[x, base + 0.02], [x + s, -0.03]]); g.fillStyle = col; g.beginPath(); E(g, x + s + 0.02, -0.025, 0.06, 0.03); g.fill(); };
    foot(-0.16, shade(skin, 0.25), step * 0.05); foot(0.2, shade(skin, 0.25), -step * 0.05);
    const hy = base - 0.06 + Math.sin(t * 1.5) * 0.01;
    stroke(g, skin, 0.13, [[0.26, base + 0.0], [0.38, hy + 0.04], [0.46, hy]]);                                     // neck
    stroke(g, shade(skin, 0.2), 0.012, [[0.33, base - 0.04], [0.35, base + 0.02]]);
    g.fillStyle = vol(g, skin, 0.5, hy, 0.13, 0.11); g.beginPath(); E(g, 0.5, hy, 0.13, 0.105); g.fill();
    stroke(g, shade(skin, 0.35), 0.012, [[0.55, hy + 0.04], [0.62, hy + 0.03]]);
    eyeU(g, 0.54, hy - 0.03, 0.03, u);
    const dome = () => { g.beginPath(); g.ellipse(0, base, 0.44, 0.3 * D, 0, Math.PI, 0); g.closePath(); };
    g.fillStyle = vol(g, sh, 0, base - 0.15 * D, 0.44, 0.3 * D); dome(); g.fill();
    g.save(); dome(); g.clip();
    g.fillStyle = alpha(dk, 0.55);
    for (const [x, y, s] of [[0, -0.2, 1], [-0.24, -0.1, 0.85], [0.24, -0.1, 0.85]]) {
      const cx = x, cy = base + y * D * 1.2, w = 0.09 * s, h = 0.07 * s * D;
      P(g, [[cx - w, cy - h * 0.3], [cx - w * 0.5, cy - h], [cx + w * 0.5, cy - h], [cx + w, cy - h * 0.3], [cx + w * 0.7, cy + h], [cx - w * 0.7, cy + h]]); g.fill();
    }
    g.fillStyle = alpha('#fff', 0.35); g.beginPath(); E(g, -0.12, base - 0.21 * D, 0.14, 0.05, -0.3); g.fill();      // sheen
    g.restore();
    g.fillStyle = rimC; g.fillRect(-0.44, base - 0.025, 0.88, 0.045);                                                // marginal plates
    g.strokeStyle = shade(rimC, 0.25); g.lineWidth = 0.012; g.beginPath();
    for (let x = -0.33; x < 0.4; x += 0.11) { g.moveTo(x, base - 0.025); g.lineTo(x, base + 0.02); } g.stroke();
    foot(-0.22, skin, -step * 0.06); foot(0.24, skin, step * 0.06);
  } else if (kind === 'raven') {
    // a raven: a heavy arched bill, a shaggy throat, a wedge tail, blue-black gloss; a rolled letter tucked under its wing
    const bob = m ? Math.abs(Math.cos(ph)) * 0.03 : 0;
    g.scale(u, u); g.translate(0, -bob);
    const b = H('#3e3a52'), sheen = H('#6b78b8'), legC = H('#5a5468');
    const lg = 0.18 * LF, ry = 0.17 * (top ? 1.15 : 1), cy = -lg - ry;
    g.fillStyle = shade(b, 0.12); P(g, [[-0.1, cy - 0.02], [-0.5, cy + 0.08], [-0.48, cy + 0.17], [-0.08, cy + 0.1]]); g.fill();   // wedge tail
    const leg = (x, col, s) => stroke(g, col, 0.03, [[x, cy + ry * 0.7], [x + s, -0.01], [x + s + 0.07, -0.01]]);
    leg(0.08, shade(legC, 0.3), -step * 0.05);
    g.fillStyle = vol(g, b, 0, cy, 0.22, ry); g.beginPath(); E(g, 0, cy, 0.21, ry, -0.3); g.fill();
    g.fillStyle = H('#f3ead0'); g.beginPath(); g.roundRect(0.04, cy + 0.02, 0.16, 0.06, 0.03); g.fill();          // the letter
    stroke(g, H('#c95f5f'), 0.025, [[0.12, cy + 0.02], [0.12, cy + 0.08]]);
    g.fillStyle = shade(b, 0.06); g.beginPath(); E(g, -0.06, cy - 0.03, 0.17, 0.085, -0.3); g.fill();              // folded wing
    stroke(g, alpha(sheen, 0.75), 0.028, [[-0.18, cy + 0.0], [-0.06, cy - 0.08], [0.08, cy - 0.06]]);
    leg(-0.02, legC, step * 0.05);
    const hx = 0.2, hy = cy - ry - 0.03;
    g.fillStyle = vol(g, b, hx, hy, 0.12, 0.11);
    g.beginPath(); E(g, hx, hy, 0.115, 0.105); Pp(g, [[hx - 0.06, hy + 0.06], [hx + 0.07, hy + 0.12], [hx - 0.01, hy + 0.15]]); g.fill();   // head, shaggy throat
    g.fillStyle = H('#2a2638'); g.beginPath(); g.moveTo(hx + 0.07, hy - 0.05); g.quadraticCurveTo(hx + 0.22, hy - 0.05, hx + 0.27, hy + 0.02);
    g.lineTo(hx + 0.08, hy + 0.045); g.closePath(); g.fill();
    stroke(g, alpha(sheen, 0.6), 0.012, [[hx + 0.09, hy - 0.035], [hx + 0.2, hy - 0.025]]);
    g.fillStyle = H('#f6e4a0'); g.beginPath(); E(g, hx + 0.03, hy - 0.02, 0.03, 0.03); g.fill();
    g.fillStyle = '#2a2638'; g.beginPath(); E(g, hx + 0.035, hy - 0.02, 0.014, 0.014); g.fill();
  } else if (kind === 'paperCrane') {
    // an origami crane: folded paper, so each plane is one flat value (lit, mid, shaded) with a crisp fold line.
    // From above (top view) the wings open out instead of rising: one toward the camera, one away.
    g.scale(u, u);
    const fl = Math.sin(t * 2.6) * 0.5, lit = H('#fff5ec'), mid = H('#fbe0e4'), sh = H('#f4c4cc'), fold = H('#e8b0b8');
    const far = top ? [-0.3, -(0.32 + fl * 0.15)] : [-0.34, -(0.5 + fl * 0.3)];
    const near = top ? [0.26, 0.34 + fl * 0.15] : [0.3, -(0.52 + fl * 0.3)];
    g.fillStyle = sh; P(g, [[-0.1, -0.04], far, [0.08, -0.06]]); g.fill();
    g.fillStyle = lit; P(g, [[-0.5, -0.04], [0, -0.1], [0.5, -0.02]]); g.fill();
    g.fillStyle = mid; P(g, [[-0.5, -0.04], [0, 0], [0.5, -0.02]]); g.fill();
    g.fillStyle = lit; P(g, [[0.42, -0.02], [0.66, -0.18], [0.52, -0.04]]); g.fill();                             // neck
    g.fillStyle = mid; P(g, [[0.6, -0.165], [0.71, -0.12], [0.66, -0.19]]); g.fill();                              // head fold
    g.fillStyle = lit; P(g, [[0, -0.04], near, [0.09, -0.05]]); g.fill();
    g.fillStyle = top ? sh : mid; P(g, [[0.09, -0.05], near, [0.18, -0.06]]); g.fill();
    g.strokeStyle = fold; g.lineWidth = 1 / u; g.beginPath();
    g.moveTo(-0.5, -0.04); g.lineTo(0.5, -0.02); g.moveTo(0.09, -0.05); g.lineTo(near[0], near[1]); g.stroke();
    g.fillStyle = H('#e8566c'); g.beginPath(); E(g, 0.64, -0.17, 0.025, 0.025); g.fill();
  } else if (kind === 'cloudLamb') {
    // a lamb whose fleece is a little cloud: slim dark legs with hooves, a curl-edged fleece, a soft face with ears out sideways
    const bob = m ? Math.abs(Math.cos(ph)) * 0.045 : Math.sin(t * 2) * 0.01;
    g.scale(u, u); g.translate(0, -bob);
    const legC = H('#6b564a'), wool = H('#fffaf2'), face = H('#f0d9c8');
    const lg = 0.18 * LF, fy = -lg - 0.14 * BD + 0.02;
    const leg = (x, col, s) => { stroke(g, col, 0.055, [[x, fy], [x + s, -0.02]]); g.fillStyle = shade(col, 0.3); g.beginPath(); E(g, x + s + 0.01, -0.015, 0.03, 0.018); g.fill(); };
    leg(-0.22, shade(legC, 0.25), step * 0.06); leg(0.14, shade(legC, 0.25), -step * 0.06);
    g.fillStyle = vol(g, wool, 0, fy - 0.06, 0.45, 0.3 * BD); g.beginPath();
    for (const [x, y, r] of [[-0.22, -0.02, 0.2], [0, -0.08, 0.23], [0.18, 0, 0.18], [-0.08, 0.05, 0.2], [-0.36, 0.02, 0.1], [0.08, 0.07, 0.16]]) E(g, x, fy + y * BD, r, r * 0.8 * BD);
    g.fill();
    g.strokeStyle = alpha(shade(wool, 0.16), 0.9); g.lineWidth = 0.018; g.beginPath();
    g.arc(-0.12, fy - 0.02, 0.09, 0.3, 2.2); g.moveTo(0.14, fy + 0.04); g.arc(0.06, fy + 0.04, 0.08, 0, 1.9); g.stroke();
    leg(-0.06, legC, -step * 0.06); leg(0.28, legC, step * 0.06);
    g.fillStyle = H('#e49bb0'); g.beginPath(); E(g, 0.2, fy - 0.2 * BD, 0.05, 0.045); g.fill();                     // a pink ribbon
    const hx = 0.34, hy = fy - 0.05;
    g.fillStyle = shade(face, 0.18); g.beginPath(); E(g, hx - 0.07, hy - 0.06, 0.075, 0.03, -0.5); g.fill();          // far ear
    g.fillStyle = vol(g, face, hx, hy, 0.15, 0.13); g.beginPath(); E(g, hx, hy, 0.12, 0.11); E(g, hx + 0.07, hy + 0.04, 0.08, 0.07); g.fill();
    g.fillStyle = wool; g.beginPath(); E(g, hx - 0.03, hy - 0.1, 0.08, 0.055); g.fill();                             // woolly topknot
    g.fillStyle = face; g.beginPath(); E(g, hx - 0.04, hy - 0.01, 0.085, 0.032, 0.45); g.fill();                     // near ear
    g.fillStyle = shade(face, 0.35); g.beginPath(); E(g, hx + 0.14, hy + 0.04, 0.016, 0.012); g.fill();
    eyeU(g, hx + 0.05, hy - 0.025, 0.028, u);
  } else if (kind === 'starOwl') {
    // a little owl in flight: a round body, broad rounded wings with darker flight feathers, a flat facial disc,
    // ear tufts, a gold star on its brow (its only glow). From above the wings open out toward and away from the camera.
    const fl = Math.sin(t * 7.5) * 0.35, hx = 0.28, hy = -0.4;
    drawGlow(g, (hx + 0.02) * u, (hy - 0.12) * u, u * (0.55 + nightGlow * 1.0), H('#f5d878'), 0.25 + nightGlow * 0.45);
    g.scale(u, u);
    const body = H('#e8dcc8'), wing = H('#8e86c9');
    const wingAt = (col, sx, sy, a) => { g.save(); g.translate(-0.04, -0.34); g.scale(1, sy); g.rotate(a);
      g.fillStyle = col; g.beginPath(); E(g, -0.08 * sx, -0.16, 0.26, 0.11, -0.4); g.fill();
      stroke(g, shade(wing, 0.32), 0.02, [[-0.3, -0.05], [-0.16, -0.08], [0.02, -0.04]]); g.restore(); };
    wingAt(shade(wing, 0.22), 1, top ? 0.8 : 1, -fl * 0.8);                                                         // far wing
    g.fillStyle = shade(body, 0.15); P(g, [[-0.25, -0.3], [-0.42, -0.25], [-0.4, -0.18], [-0.24, -0.22]]); g.fill();   // tail
    g.fillStyle = vol(g, body, 0, -0.28, 0.32, 0.22); g.beginPath(); E(g, 0, -0.28, 0.31, 0.21, -0.15); g.fill();
    g.strokeStyle = alpha(shade(body, 0.25), 0.8); g.lineWidth = 0.018; g.beginPath();
    for (const x of [0.06, 0.14, 0.22]) { g.moveTo(x, -0.26); g.lineTo(x - 0.01, -0.2); } g.stroke();             // breast streaks
    stroke(g, H('#d9a45b'), 0.025, [[0.06, -0.1], [0.1, -0.06]]);                                                  // tucked talons
    g.fillStyle = vol(g, body, hx, hy, 0.17, 0.16);
    g.beginPath(); E(g, hx, hy, 0.16, 0.15); Pp(g, [[hx - 0.09, hy - 0.11], [hx - 0.13, hy - 0.24], [hx - 0.02, hy - 0.14]]); g.fill();
    g.fillStyle = tint(body, 0.35); g.beginPath(); E(g, hx + 0.05, hy + 0.01, 0.1, 0.1); g.fill();                 // facial disc
    g.strokeStyle = shade(body, 0.22); g.lineWidth = 0.014; g.stroke();
    g.fillStyle = H('#f5d878'); g.beginPath(); E(g, hx + 0.07, hy - 0.01, 0.045, 0.045); g.fill();
    g.fillStyle = '#3b2e45'; g.beginPath(); E(g, hx + 0.075, hy - 0.01, Math.max(0.022, 0.8 / u), Math.max(0.022, 0.8 / u)); g.fill();
    g.fillStyle = H('#d9a45b'); P(g, [[hx + 0.13, hy + 0.02], [hx + 0.17, hy + 0.05], [hx + 0.12, hy + 0.07]]); g.fill();
    g.fillStyle = H('#f5d878'); g.beginPath();                                                                      // the brow star
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.02 : 0.05; g.lineTo(hx + 0.02 + Math.cos(a) * r, hy - 0.12 + Math.sin(a) * r); }
    g.closePath(); g.fill();
    wingAt(vol(g, wing, -0.08, -0.16, 0.26, 0.11), 1, top ? -0.8 : 1, fl);                                           // near wing
  }
  g.restore();
}

// ------------------------------------------------------------------ ambience
// env: { P(x,z,y)->[sx,sy], light(x,y,r,col,a), night: 0..1, view: 'side'|'top', showcase }
export const AMBIENCE_LIST = ['petals', 'butterflies', 'skyLanterns', 'aurora', 'starfall', 'goldenMotes', 'fireflySymphony', 'prismVeil'];
const PETAL_COLS = ['#f4bac6', '#fbe3e6', '#eea0b4', '#fff1f2'];
const BFLY_COLS = ['#f4b25a', '#9ac4ef', '#e88fb4', '#f6e27a', '#b9a0e8'];
export function drawAmbience(g, kind, t, env) {
  const W = cam.W, height = cam.H, night = env.night, day = 1 - night;
  if (kind === 'petals') {
    // blossom petals on a slow diagonal breeze; denser by day, a few linger at night
    const n = 30, a0 = 0.35 + day * 0.5;
    for (let i = 0; i < n; i++) {
      const sp = 14 + (i % 5) * 5, x = ((i * 97.1 + t * sp * 1.5) % (W + 80)) - 40, y = ((i * 53.3 + t * (16 + (i % 4) * 7)) % (height + 40)) - 20;
      const wob = Math.sin(t * 1.4 + i * 2) * 8, rot = t * (1 + (i % 3) * 0.6) + i, r = 2.4 + (i % 3) * 0.9;
      g.save(); g.translate(x + wob, y); g.rotate(rot); g.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(t * 2 + i)));
      g.fillStyle = alpha(PETAL_COLS[i % 4], a0); g.beginPath(); g.ellipse(0, 0, r, r * 0.6, 0, 0, TAU); g.fill();
      g.restore();
    }
  } else if (kind === 'butterflies') {
    if (day < 0.25) return;
    const n = 9;
    for (let i = 0; i < n; i++) {
      const x = 14 + (i * 9.7) % 84 + Math.sin(t * 0.21 + i * 1.9) * 3.4, z = Math.sin(i * 3.1 + t * 0.11) * 2.4 - 0.5;
      const y = 0.9 + 0.5 * Math.sin(t * 0.8 + i * 2.2) + (i % 3) * 0.35;
      const q = env.P(x, z, y);
      if (q[0] < -20 || q[0] > W + 20) continue;
      const u = Math.max(5, cam.ks * 0.2), fl = Math.abs(Math.sin(t * 11 + i * 4)), c = BFLY_COLS[i % 5];
      g.save(); g.translate(q[0], q[1]); g.globalAlpha = day;
      g.fillStyle = c; g.beginPath(); g.ellipse(-u * 0.5 * fl - 1, -u * 0.2, u * 0.55 * fl + 1, u * 0.45, -0.4, 0, TAU); g.ellipse(u * 0.5 * fl + 1, -u * 0.2, u * 0.55 * fl + 1, u * 0.45, 0.4, 0, TAU); g.fill();
      g.fillStyle = alpha('#fff', 0.55); g.beginPath(); g.ellipse(-u * 0.55 * fl - 1, -u * 0.28, u * 0.2 * fl + 0.6, u * 0.16, -0.4, 0, TAU); g.ellipse(u * 0.55 * fl + 1, -u * 0.28, u * 0.2 * fl + 0.6, u * 0.16, 0.4, 0, TAU); g.fill();
      g.fillStyle = H('#4a3a44'); g.fillRect(-0.7, -u * 0.4, 1.4, u * 0.7);
      g.restore();
    }
  } else if (kind === 'skyLanterns') {
    if (night < 0.12) return;
    const n = 16;
    for (let i = 0; i < n; i++) {
      const u = (t * 0.016 + i / n) % 1, x = 14 + ((i * 6.13) % 60) + Math.sin(u * 7 + i) * 1.6, z = ((i * 1.7) % 5) - 4, y = 1 + u * 15;
      const q = env.P(x, z, y);
      if (q[0] < -30 || q[0] > W + 30) continue;
      const fade = Math.sin(clamp(u, 0, 1) * Math.PI) * clamp((night - 0.12) / 0.4), s = Math.max(4, cam.ks * (0.34 - u * 0.12));
      g.save(); g.translate(q[0], q[1]); g.globalAlpha = fade;
      drawGlow(g, 0, 0, s * 2.0, H('#ffcf80'), 0.42);
      g.fillStyle = H('#ffe2a0'); g.beginPath(); g.roundRect(-s * 0.5, -s * 0.6, s, s * 1.2, s * 0.3); g.fill();
      g.fillStyle = H('#f5a85a'); g.fillRect(-s * 0.5, s * 0.5, s, s * 0.14); g.fillStyle = alpha(H('#c8744a'), 0.7); g.fillRect(-s * 0.04, -s * 0.6, s * 0.08, s * 1.2);
      g.restore();
    }
  } else if (kind === 'starfall') {
    if (night < 0.3 || env.view === 'top') return;
    for (let k = 0; k < 3; k++) {
      const cyc = 6.5 + k * 1.7, u = ((t + k * 2.3) % cyc) / cyc;
      if (u > 0.2) continue;
      const v = u / 0.2, x0 = W * (0.12 + ((k * 0.37 + Math.floor((t + k * 2.3) / cyc) * 0.23) % 0.7)), y0 = height * (0.06 + k * 0.07);
      const len = Math.min(W, height) * 0.34, x = x0 + v * len, y = y0 + v * len * 0.55, tail = 0.35 * len;
      const gr = g.createLinearGradient(x, y, x - tail, y - tail * 0.55); gr.addColorStop(0, alpha(H('#fffbe8'), 0.95 * (1 - v * v) * night)); gr.addColorStop(1, alpha(H('#fffbe8'), 0));
      g.strokeStyle = gr; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - tail, y - tail * 0.55); g.stroke();
      drawGlow(g, x, y, 10, H('#fff2c0'), 0.5 * (1 - v) * night);
    }
  } else if (kind === 'goldenMotes') {
    const gold = clamp(1 - Math.abs(night - 0.25) * 2.4);   // strongest as the day tips toward dusk
    const a = 0.25 + gold * 0.6;
    for (let i = 0; i < 34; i++) {
      const x = ((i * 73.9 + t * (4 + (i % 4) * 2)) % (W + 40)) - 20, y = height * (0.3 + ((i * 37.7) % 60) / 100) + Math.sin(t * 0.6 + i * 1.7) * 14 - ((t * 3 + i * 11) % 30);
      const tw = 0.5 + 0.5 * Math.sin(t * 1.6 + i * 2.4);
      g.fillStyle = alpha(H('#ffe29a'), a * tw * 0.8); g.beginPath(); g.arc(x, y, 1 + (i % 3) * 0.5, 0, TAU); g.fill();
      if (i % 5 === 0) drawGlow(g, x, y, 7, H('#ffd88a'), 0.22 * tw * a);
    }
  } else if (kind === 'fireflySymphony') {
    const a = 0.35 + night * 0.65;
    for (let i = 0; i < 28; i++) {
      const x = 6 + ((i * 3.7 + Math.sin(t * 0.28 + i) * 3.2) % 88), z = Math.sin(i * 2.3 + t * 0.18) * 3.5, y = 0.7 + ((i * 0.7) % 2.8) + Math.sin(t * 0.9 + i * 1.3) * 0.4;
      const q = env.P(x, z, y);
      if (q[0] < -20 || q[0] > W + 20) continue;
      const tw = 0.35 + 0.65 * Math.sin(t * 2.4 + i * 2.1);
      const col = i % 3 === 0 ? H('#7fe0b8') : i % 3 === 1 ? H('#ffe88a') : H('#f5b8d0');
      drawGlow(g, q[0], q[1], 8, col, 0.3 * tw * a);
      g.fillStyle = alpha(H('#fffef0'), 0.9 * tw * a); g.beginPath(); g.arc(q[0], q[1], 1.4, 0, TAU); g.fill();
    }
  } else if (kind === 'prismVeil') {
    if (env.view === 'top') return;
    const cols = [H('#f5b8d0'), H('#ffe498'), H('#92d8e8'), H('#c6a8e8')];
    g.save();
    for (let r = 0; r < 4; r++) {
      const y0 = height * (0.14 + r * 0.08);
      const gr = g.createLinearGradient(0, y0 - 18, 0, y0 + 26);
      gr.addColorStop(0, alpha(cols[r], 0));
      gr.addColorStop(0.5, alpha(cols[r], 0.14 + day * 0.08));
      gr.addColorStop(1, alpha(cols[r], 0));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(0, y0 - 16);
      for (let x = 0; x <= W; x += 32) g.lineTo(x, y0 - 14 + Math.sin(x * 0.008 + t * 0.25 + r * 1.1) * 14);
      for (let x = W; x >= 0; x -= 32) g.lineTo(x, y0 + 20 + Math.cos(x * 0.009 - t * 0.2 + r) * 12);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
}
