// The living layer of the Atelier: companions that keep the kingdom company, and ambience that changes how the
// air itself feels. Both are drawn from time alone (no simulation, nothing saved), so they cost almost nothing.
import { PAL, alpha, mixHex, shade, tint, clamp, TAU, H } from './util.js';
import { cam } from './cam.js';
import { drawGlow } from './art.js';

// ------------------------------------------------------------------ companions
// each follows a slow back-and-forth stroll with dwell time at both ends (so it pauses, looks around, sets off again)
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
const rim = (g, c, w = 1) => { g.strokeStyle = alpha(shade(c, 0.55), 0.8); g.lineWidth = Math.max(0.9, w); g.stroke(); };
const eye = (g, x, y, r) => { g.fillStyle = '#3b2e45'; circ(g, x, y, Math.max(0.8, r)); g.fill(); g.fillStyle = '#fff'; circ(g, x - r * 0.3, y - r * 0.3, Math.max(0.4, r * 0.35)); g.fill(); };

// draws one companion with feet at (0,0), facing +x, sized by u (px per unit); returns the glow it casts (or null)
export function drawCompanion(g, kind, u, t, o) {
  const m = o.moving, ph = t * 8, step = m ? Math.sin(ph) : 0, nightGlow = o.night || 0;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = 'rgba(59,46,69,0.2)'; ell(g, 0, 0, u * 0.5, u * 0.1); g.fill();
  if (kind === 'cat') {
    const c = H('#f0d9b8'), o2 = H('#d98f54'), dk = H('#5a4a52');
    const bob = m ? Math.abs(Math.cos(ph)) * u * 0.03 : Math.sin(t * 2) * u * 0.01;
    g.translate(0, -bob);
    g.strokeStyle = c; g.lineWidth = u * 0.1;   // a tail that curls and sways
    g.beginPath(); g.moveTo(-u * 0.32, -u * 0.3); g.quadraticCurveTo(-u * 0.62, -u * 0.35 + Math.sin(t * 3) * u * 0.06, -u * 0.5, -u * 0.62); g.stroke();
    g.strokeStyle = H('#c9a77c'); g.lineWidth = u * 0.07; for (const k of [-0.2, 0.2]) { g.beginPath(); g.moveTo(u * k, -u * 0.2); g.lineTo(u * k + step * u * (k > 0 ? -0.07 : 0.07), -u * 0.01); g.stroke(); }
    g.fillStyle = c; ell(g, -u * 0.02, -u * 0.3, u * 0.34, u * 0.2); g.fill(); rim(g, c, u * 0.025);
    g.fillStyle = o2; ell(g, -u * 0.12, -u * 0.36, u * 0.13, u * 0.09, -0.3); g.fill(); g.fillStyle = dk; ell(g, u * 0.1, -u * 0.22, u * 0.08, u * 0.06); g.fill();
    g.fillStyle = c; circ(g, u * 0.3, -u * 0.42, u * 0.17); g.fill(); rim(g, c, u * 0.025);
    g.fillStyle = o2; poly(g, [[u * 0.18, -u * 0.52], [u * 0.2, -u * 0.7], [u * 0.3, -u * 0.56]]); g.fill(); g.fillStyle = c; poly(g, [[u * 0.33, -u * 0.56], [u * 0.42, -u * 0.7], [u * 0.45, -u * 0.5]]); g.fill();
    eye(g, u * 0.35, -u * 0.44, u * 0.035); g.fillStyle = H('#e58f8f'); circ(g, u * 0.44, -u * 0.38, u * 0.025); g.fill();
  } else if (kind === 'ducklings') {
    const duck = (x, s, tint0) => {
      const bob = m ? Math.abs(Math.cos(ph + x * 6)) * u * 0.02 : 0;
      g.save(); g.translate(x * u, -bob * u); g.scale(s, s);
      g.fillStyle = tint0; ell(g, 0, -u * 0.22, u * 0.26, u * 0.18); g.fill(); rim(g, tint0, u * 0.02);
      g.fillStyle = shade(tint0, 0.1); ell(g, -u * 0.08, -u * 0.22, u * 0.14, u * 0.09, -0.3); g.fill();
      g.fillStyle = tint0; circ(g, u * 0.22, -u * 0.38, u * 0.13); g.fill(); rim(g, tint0, u * 0.02);
      g.fillStyle = H('#f2a65a'); poly(g, [[u * 0.32, -u * 0.38], [u * 0.45, -u * 0.35], [u * 0.32, -u * 0.31]]); g.fill();
      eye(g, u * 0.26, -u * 0.41, u * 0.025);
      g.strokeStyle = H('#f2a65a'); g.lineWidth = u * 0.03; g.beginPath(); g.moveTo(-u * 0.04, -u * 0.07); g.lineTo(-u * 0.04 + step * u * 0.05, 0); g.moveTo(u * 0.08, -u * 0.07); g.lineTo(u * 0.08 - step * u * 0.05, 0); g.stroke();
      g.restore();
    };
    duck(-0.75, 0.5, H('#f6e08a')); duck(-0.45, 0.52, H('#f8e79a')); duck(-0.15, 0.48, H('#f4d97a')); duck(0.35, 0.95, H('#fbf4e4'));
  } else if (kind === 'foxKit') {
    const c = H('#e58f5a'), w = H('#fff3e4');
    const bob = m ? Math.abs(Math.cos(ph)) * u * 0.04 : 0; g.translate(0, -bob);
    g.fillStyle = c; g.beginPath(); g.moveTo(-u * 0.26, -u * 0.28); g.quadraticCurveTo(-u * 0.78, -u * 0.46 + Math.sin(t * 3) * u * 0.06, -u * 0.66, -u * 0.12); g.quadraticCurveTo(-u * 0.5, -u * 0.22, -u * 0.26, -u * 0.18); g.fill(); rim(g, c, u * 0.02);
    g.fillStyle = w; circ(g, -u * 0.66, -u * 0.14, u * 0.11); g.fill();
    g.strokeStyle = H('#6a4a3e'); g.lineWidth = u * 0.07; for (const k of [-0.15, 0.2]) { g.beginPath(); g.moveTo(u * k, -u * 0.2); g.lineTo(u * k + step * u * (k > 0 ? -0.08 : 0.08), -u * 0.01); g.stroke(); }
    g.fillStyle = c; ell(g, 0, -u * 0.28, u * 0.32, u * 0.17); g.fill(); rim(g, c, u * 0.025); g.fillStyle = w; ell(g, u * 0.08, -u * 0.22, u * 0.18, u * 0.08); g.fill();
    g.fillStyle = c; circ(g, u * 0.32, -u * 0.42, u * 0.16); g.fill(); rim(g, c, u * 0.025);
    g.fillStyle = c; poly(g, [[u * 0.2, -u * 0.52], [u * 0.22, -u * 0.72], [u * 0.32, -u * 0.56]]); g.fill(); poly(g, [[u * 0.35, -u * 0.56], [u * 0.46, -u * 0.72], [u * 0.46, -u * 0.5]]); g.fill();
    g.fillStyle = H('#4a3a44'); poly(g, [[u * 0.22, -u * 0.58], [u * 0.23, -u * 0.68], [u * 0.28, -u * 0.6]]); g.fill();
    g.fillStyle = w; poly(g, [[u * 0.38, -u * 0.36], [u * 0.5, -u * 0.4], [u * 0.44, -u * 0.3]]); g.fill(); eye(g, u * 0.37, -u * 0.45, u * 0.03);
    // a tiny paper lantern on a string from its tail: the fox kit lights its own way
    const ly = -u * 0.55 + Math.sin(t * 3) * u * 0.02;
    g.strokeStyle = H('#6a4a3e'); g.lineWidth = 1; g.beginPath(); g.moveTo(-u * 0.66, -u * 0.22); g.lineTo(-u * 0.72, ly + u * 0.04); g.stroke();
    g.fillStyle = H('#f6c873'); g.beginPath(); g.roundRect(-u * 0.8, ly, u * 0.16, u * 0.2, u * 0.05); g.fill(); rim(g, H('#f6c873'), 1);
    drawGlow(g, -u * 0.72, ly + u * 0.1, u * (0.6 + nightGlow * 1.4), H('#ffd88a'), 0.4 + nightGlow * 0.5);
  } else if (kind === 'parrot') {
    const hop = o.hopping ? Math.abs(Math.sin(t * 5)) * u * 0.25 : (m ? Math.abs(Math.cos(ph)) * u * 0.04 : 0);
    g.translate(0, -hop);
    g.strokeStyle = H('#3d7fb0'); g.lineWidth = u * 0.07; g.beginPath(); g.moveTo(-u * 0.12, -u * 0.34); g.quadraticCurveTo(-u * 0.38, -u * 0.22, -u * 0.46, -u * 0.04); g.stroke();
    g.strokeStyle = H('#e8564c'); g.lineWidth = u * 0.045; g.beginPath(); g.moveTo(-u * 0.14, -u * 0.34); g.lineTo(-u * 0.44, -u * 0.08); g.stroke();
    g.strokeStyle = H('#f2a65a'); g.lineWidth = u * 0.03; g.beginPath(); g.moveTo(-u * 0.02, -u * 0.2); g.lineTo(-u * 0.02 + step * u * 0.04, 0); g.moveTo(u * 0.08, -u * 0.2); g.lineTo(u * 0.08 - step * u * 0.04, 0); g.stroke();
    g.fillStyle = H('#e8564c'); ell(g, 0, -u * 0.42, u * 0.17, u * 0.26, -0.2); g.fill(); rim(g, H('#e8564c'), u * 0.02);
    const fl = o.hopping ? Math.sin(t * 24) * 0.5 : 0.1;
    g.fillStyle = H('#3d9fc4'); g.save(); g.translate(-u * 0.03, -u * 0.46); g.rotate(-0.4 - fl); ell(g, -u * 0.02, u * 0.06, u * 0.09, u * 0.2, 0.2); g.fill(); g.restore();
    g.fillStyle = H('#f2c94c'); ell(g, -u * 0.04, -u * 0.38, u * 0.06, u * 0.08); g.fill();
    g.fillStyle = H('#e8564c'); circ(g, u * 0.07, -u * 0.74, u * 0.13); g.fill(); rim(g, H('#e8564c'), u * 0.02);
    g.fillStyle = H('#fff6ec'); circ(g, u * 0.1, -u * 0.75, u * 0.06); g.fill(); eye(g, u * 0.11, -u * 0.75, u * 0.025);
    g.fillStyle = H('#f4efe4'); g.beginPath(); g.moveTo(u * 0.17, -u * 0.8); g.quadraticCurveTo(u * 0.32, -u * 0.78, u * 0.24, -u * 0.64); g.quadraticCurveTo(u * 0.2, -u * 0.7, u * 0.17, -u * 0.7); g.fill();
  } else if (kind === 'mossling') {
    const bob = m ? Math.abs(Math.cos(ph * 0.7)) * u * 0.05 : 0; g.translate(0, -bob);
    const st = H('#a9a4ab');
    g.fillStyle = shade(st, 0.2); ell(g, -u * 0.14 + step * u * 0.03, -u * 0.07, u * 0.12, u * 0.07); g.fill(); ell(g, u * 0.14 - step * u * 0.03, -u * 0.07, u * 0.12, u * 0.07); g.fill();
    g.fillStyle = st; g.beginPath(); g.moveTo(-u * 0.32, -u * 0.1); g.quadraticCurveTo(-u * 0.4, -u * 0.55, -u * 0.12, -u * 0.64); g.quadraticCurveTo(u * 0.16, -u * 0.7, u * 0.3, -u * 0.5); g.quadraticCurveTo(u * 0.38, -u * 0.2, u * 0.3, -u * 0.1); g.closePath(); g.fill(); rim(g, st, u * 0.025);
    g.fillStyle = alpha(PAL.moss, 0.9); ell(g, -u * 0.05, -u * 0.62, u * 0.3, u * 0.1); g.fill(); ell(g, u * 0.2, -u * 0.52, u * 0.1, u * 0.06); g.fill();
    g.strokeStyle = PAL.moss; g.lineWidth = u * 0.04; g.beginPath(); g.moveTo(-u * 0.05, -u * 0.66); g.quadraticCurveTo(-u * 0.02, -u * 0.82, u * 0.02, -u * 0.86); g.stroke();
    g.fillStyle = PAL.grassLight; ell(g, u * 0.07, -u * 0.88, u * 0.09, u * 0.045, -0.5); g.fill(); ell(g, -u * 0.04, -u * 0.82, u * 0.08, u * 0.04, 0.6); g.fill();
    g.fillStyle = H('#f6a5b8'); circ(g, u * 0.17, -u * 0.58, u * 0.035); g.fill();
    eye(g, u * 0.12, -u * 0.38, u * 0.035); eye(g, u * 0.26, -u * 0.37, u * 0.035);
  } else if (kind === 'lanternSprite') {
    const pu = 0.85 + 0.15 * Math.sin(t * 3), hy = -u * 0.2;
    drawGlow(g, 0, hy, u * (1.2 + nightGlow * 1.8) * pu, H('#ffd88a'), 0.35 + nightGlow * 0.55);
    g.fillStyle = H('#fff3d0'); g.beginPath(); g.roundRect(-u * 0.18, hy - u * 0.28, u * 0.36, u * 0.5, u * 0.14); g.fill(); rim(g, H('#f6c873'), u * 0.025);
    g.strokeStyle = alpha(H('#d9a050'), 0.9); g.lineWidth = u * 0.025; g.beginPath(); g.moveTo(-u * 0.18, hy - u * 0.04); g.lineTo(u * 0.18, hy - u * 0.04); g.moveTo(-u * 0.09, hy - u * 0.27); g.quadraticCurveTo(-u * 0.14, hy - u * 0.04, -u * 0.09, hy + u * 0.21); g.moveTo(u * 0.09, hy - u * 0.27); g.quadraticCurveTo(u * 0.14, hy - u * 0.04, u * 0.09, hy + u * 0.21); g.stroke();
    g.fillStyle = H('#f6c873'); g.fillRect(-u * 0.1, hy - u * 0.32, u * 0.2, u * 0.05);
    eye(g, -u * 0.05, hy - u * 0.04, u * 0.03); eye(g, u * 0.08, hy - u * 0.04, u * 0.03);
    g.strokeStyle = H('#e8a0a8'); g.lineWidth = u * 0.025; g.beginPath(); g.arc(u * 0.015, hy + u * 0.03, u * 0.04, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = alpha(H('#ffe9b0'), 0.8); for (let i = 0; i < 3; i++) { const v = (t * 0.6 + i / 3) % 1; circ(g, Math.sin(v * 6 + i) * u * 0.18, hy + u * 0.28 + v * u * 0.5, Math.max(0.7, u * 0.03 * (1 - v))); g.fill(); }
  } else if (kind === 'turtle') {
    const sh = H('#7fa889'), dk = H('#4f7a63');
    g.strokeStyle = H('#8fbf9a'); g.lineWidth = u * 0.11;
    g.beginPath(); g.moveTo(-u * 0.2, -u * 0.12); g.lineTo(-u * 0.26 + step * u * 0.06, -u * 0.01); g.moveTo(u * 0.2, -u * 0.12); g.lineTo(u * 0.26 - step * u * 0.06, -u * 0.01); g.stroke();
    g.fillStyle = H('#8fbf9a'); circ(g, u * 0.5, -u * 0.26 + Math.sin(t * 1.5) * u * 0.01, u * 0.13); g.fill(); rim(g, H('#8fbf9a'), u * 0.02); ell(g, u * 0.4, -u * 0.2, u * 0.1, u * 0.05); g.fill();
    eye(g, u * 0.54, -u * 0.29, u * 0.03);
    g.fillStyle = sh; g.beginPath(); g.ellipse(0, -u * 0.26, u * 0.44, u * 0.3, 0, Math.PI, 0); g.closePath(); g.fill(); rim(g, sh, u * 0.025);
    g.fillStyle = alpha(dk, 0.7); for (const [x, y] of [[0, -0.42], [-0.22, -0.3], [0.22, -0.3]]) { poly(g, [[u * x - u * 0.09, -u * 0.5 + (y + 0.42) * u * 0.5], [u * x, -u * 0.58 + (y + 0.42) * u * 0.5], [u * x + u * 0.09, -u * 0.5 + (y + 0.42) * u * 0.5], [u * x + u * 0.07, -u * 0.38 + (y + 0.42) * u * 0.5], [u * x - u * 0.07, -u * 0.38 + (y + 0.42) * u * 0.5]]); g.fill(); }
    g.fillStyle = H('#e8c88a'); g.fillRect(-u * 0.44, -u * 0.27, u * 0.88, u * 0.045);
    g.fillStyle = alpha('#fff', 0.35); ell(g, -u * 0.12, -u * 0.46, u * 0.14, u * 0.05, -0.3); g.fill();
  } else if (kind === 'raven') {
    const bob = m ? Math.abs(Math.cos(ph)) * u * 0.03 : 0; g.translate(0, -bob);
    const b = H('#3e3a52'), sheen = H('#6b78b8');
    g.strokeStyle = b; g.lineWidth = u * 0.1; g.beginPath(); g.moveTo(-u * 0.14, -u * 0.34); g.lineTo(-u * 0.5, -u * 0.2); g.stroke();
    g.strokeStyle = H('#d9a050'); g.lineWidth = u * 0.03; g.beginPath(); g.moveTo(-u * 0.02, -u * 0.2); g.lineTo(-u * 0.02 + step * u * 0.05, 0); g.moveTo(u * 0.08, -u * 0.2); g.lineTo(u * 0.08 - step * u * 0.05, 0); g.stroke();
    g.fillStyle = b; ell(g, 0, -u * 0.36, u * 0.2, u * 0.26, -0.5); g.fill(); rim(g, b, u * 0.02);
    g.fillStyle = alpha(sheen, 0.7); ell(g, -u * 0.05, -u * 0.4, u * 0.09, u * 0.17, -0.5); g.fill();
    g.fillStyle = b; circ(g, u * 0.2, -u * 0.6, u * 0.12); g.fill(); rim(g, b, u * 0.02);
    g.fillStyle = H('#2a2638'); poly(g, [[u * 0.28, -u * 0.64], [u * 0.46, -u * 0.58], [u * 0.28, -u * 0.55]]); g.fill();
    g.fillStyle = H('#f6e4a0'); circ(g, u * 0.23, -u * 0.62, u * 0.03); g.fill();
    g.fillStyle = H('#f3ead0'); g.beginPath(); g.roundRect(u * 0.04, -u * 0.34, u * 0.16, u * 0.06, u * 0.03); g.fill(); g.strokeStyle = H('#c95f5f'); g.lineWidth = u * 0.025; g.beginPath(); g.moveTo(u * 0.12, -u * 0.34); g.lineTo(u * 0.12, -u * 0.28); g.stroke();   // a rolled letter under its wing
  } else if (kind === 'paperCrane') {
    const fl = Math.sin(t * 2.6) * 0.5;
    g.fillStyle = H('#fff5ec'); poly(g, [[-u * 0.5, -u * 0.04], [0, 0], [u * 0.5, -u * 0.02], [0, -u * 0.1]]); g.fill(); rim(g, H('#e8b0b8'), 1);
    g.fillStyle = H('#f4c4cc'); poly(g, [[-u * 0.1, -u * 0.04], [-u * 0.34, -u * (0.5 + fl * 0.3)], [u * 0.08, -u * 0.06]]); g.fill(); rim(g, H('#e8b0b8'), 1);
    g.fillStyle = H('#fbe0e4'); poly(g, [[u * 0.0, -u * 0.04], [u * 0.3, -u * (0.52 + fl * 0.3)], [u * 0.18, -u * 0.06]]); g.fill(); rim(g, H('#e8b0b8'), 1);
    g.fillStyle = H('#fff5ec'); poly(g, [[u * 0.42, -u * 0.02], [u * 0.66, -u * 0.18], [u * 0.52, -u * 0.04]]); g.fill(); rim(g, H('#e8b0b8'), 1);
    g.fillStyle = H('#e8566c'); circ(g, u * 0.64, -u * 0.17, u * 0.025); g.fill();
  } else if (kind === 'cloudLamb') {
    const bob = m ? Math.abs(Math.cos(ph)) * u * 0.045 : Math.sin(t * 2) * u * 0.01;
    g.translate(0, -bob);
    g.strokeStyle = H('#6b564a'); g.lineWidth = u * 0.07;
    for (const k of [-0.22, -0.06, 0.14, 0.28]) { g.beginPath(); g.moveTo(u * k, -u * 0.16); g.lineTo(u * k + step * u * (k > 0 ? -0.06 : 0.06), 0); g.stroke(); }
    g.fillStyle = H('#fffaf2');
    for (const [cx, cy, cr] of [[-0.22, -0.32, 0.22], [0, -0.38, 0.25], [0.18, -0.3, 0.2], [-0.08, -0.25, 0.22]]) { circ(g, cx * u, cy * u, cr * u); g.fill(); }
    rim(g, H('#e6dcd0'), u * 0.02);
    g.fillStyle = H('#f0d9c8'); circ(g, u * 0.34, -0.36 * u, u * 0.15); g.fill(); rim(g, H('#d8baa4'), u * 0.02);
    g.fillStyle = H('#e49bb0'); circ(g, u * 0.24, -0.52 * u, u * 0.06); g.fill();
    eye(g, u * 0.39, -0.38 * u, u * 0.03);
  } else if (kind === 'starOwl') {
    const fl = Math.sin(t * 7.5) * 0.35;
    drawGlow(g, 0, -u * 0.3, u * (0.9 + nightGlow * 1.2), H('#f5d878'), 0.22 + nightGlow * 0.45);
    g.fillStyle = H('#e8dcc8'); ell(g, 0, -u * 0.28, u * 0.32, u * 0.22, -0.15); g.fill(); rim(g, H('#b8a894'), u * 0.02);
    g.fillStyle = H('#8e86c9'); g.save(); g.translate(-u * 0.05, -u * 0.34); g.rotate(fl);
    ell(g, -u * 0.08, -u * 0.16, u * 0.26, u * 0.11, -0.4); g.fill(); g.restore();
    g.fillStyle = H('#e8dcc8'); circ(g, u * 0.28, -u * 0.4, u * 0.16); g.fill(); rim(g, H('#b8a894'), u * 0.02);
    g.fillStyle = H('#f5d878'); circ(g, u * 0.33, -u * 0.42, u * 0.045); g.fill();
    g.fillStyle = H('#d9a45b'); poly(g, [[u * 0.42, -u * 0.4], [u * 0.52, -u * 0.37], [u * 0.42, -u * 0.34]]); g.fill();
  }
  g.restore();
}

// ------------------------------------------------------------------ ambience
// env: { P(x,z,y)->[sx,sy], light(x,y,r,col,a), night: 0..1, view: 'side'|'top', showcase }
let aur = null, aurT = -1;
export const AMBIENCE_LIST = ['petals', 'butterflies', 'skyLanterns', 'aurora', 'starfall', 'goldenMotes', 'fireflySymphony', 'prismVeil'];
const PETAL_COLS = ['#f4bac6', '#fbe3e6', '#eea0b4', '#fff1f2'];
const BFLY_COLS = ['#f4b25a', '#9ac4ef', '#e88fb4', '#f6e27a', '#b9a0e8'];
export function drawAmbience(g, kind, t, env) {
  const W = cam.W, H = cam.H, night = env.night, day = 1 - night;
  if (kind === 'petals') {
    // blossom petals on a slow diagonal breeze; denser by day, a few linger at night
    const n = 30, a0 = 0.35 + day * 0.5;
    for (let i = 0; i < n; i++) {
      const sp = 14 + (i % 5) * 5, x = ((i * 97.1 + t * sp * 1.5) % (W + 80)) - 40, y = ((i * 53.3 + t * (16 + (i % 4) * 7)) % (H + 40)) - 20;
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
      drawGlow(g, 0, 0, s * 3.2, H('#ffcf80'), 0.7);
      g.fillStyle = H('#ffe2a0'); g.beginPath(); g.roundRect(-s * 0.5, -s * 0.6, s, s * 1.2, s * 0.3); g.fill();
      g.fillStyle = H('#f5a85a'); g.fillRect(-s * 0.5, s * 0.5, s, s * 0.14); g.fillStyle = alpha(H('#c8744a'), 0.7); g.fillRect(-s * 0.04, -s * 0.6, s * 0.08, s * 1.2);
      g.restore();
    }
  } else if (kind === 'aurora') {
    if (night < 0.3 || env.view === 'top') return;
    // painted small and stretched up: the ribbons are soft, so a coarse canvas redrawn a few times a second costs next to nothing
    const AW = 160, AH = 48;
    if (!aur) { aur = document.createElement('canvas'); aur.width = AW; aur.height = AH; }
    if (t - aurT > 0.12 || aurT > t) {
      aurT = t;
      const a = aur.getContext('2d');
      a.clearRect(0, 0, AW, AH);
      const k = AH / 0.55, A0 = clamp((night - 0.3) / 0.5) * 0.4;
      const cols = [[H('#7be8c0'), H('#58b8e8')], [H('#a98bf0'), H('#7be8c0')], [H('#e88bc0'), H('#a98bf0')]];
      for (let r = 0; r < 3; r++) {
        const gr = a.createLinearGradient(0, 0.05 * k, 0, (0.42 + r * 0.04) * k);
        gr.addColorStop(0, alpha(cols[r][0], 0)); gr.addColorStop(0.45, alpha(cols[r][0], A0 * (1 - r * 0.2))); gr.addColorStop(1, alpha(cols[r][1], 0));
        a.fillStyle = gr;
        for (let x = 0; x < AW; x++) {
          const wv = Math.sin(x * 0.055 + t * 0.22 + r * 2.1), wv2 = Math.sin(x * 0.13 - t * 0.17 + r);
          a.globalAlpha = 0.55 + 0.45 * Math.sin(x * 0.25 + t * 0.4 + r);
          a.fillRect(x, (0.08 + r * 0.05 + wv * 0.05) * k, 1.05, (0.2 + 0.07 * wv2) * k);
        }
      }
    }
    g.save(); g.imageSmoothingEnabled = true; g.drawImage(aur, 0, 0, AW, AH, 0, 0, W, H * 0.55); g.restore();
  } else if (kind === 'starfall') {
    if (night < 0.3 || env.view === 'top') return;
    for (let k = 0; k < 3; k++) {
      const cyc = 6.5 + k * 1.7, u = ((t + k * 2.3) % cyc) / cyc;
      if (u > 0.2) continue;
      const v = u / 0.2, x0 = W * (0.12 + ((k * 0.37 + Math.floor((t + k * 2.3) / cyc) * 0.23) % 0.7)), y0 = H * (0.06 + k * 0.07);
      const len = Math.min(W, H) * 0.34, x = x0 + v * len, y = y0 + v * len * 0.55, tail = 0.35 * len;
      const gr = g.createLinearGradient(x, y, x - tail, y - tail * 0.55); gr.addColorStop(0, alpha(H('#fffbe8'), 0.95 * (1 - v * v) * night)); gr.addColorStop(1, alpha(H('#fffbe8'), 0));
      g.strokeStyle = gr; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - tail, y - tail * 0.55); g.stroke();
      drawGlow(g, x, y, 14, H('#fff2c0'), 0.8 * (1 - v) * night);
    }
  } else if (kind === 'goldenMotes') {
    const gold = clamp(1 - Math.abs(night - 0.25) * 2.4);   // strongest as the day tips toward dusk
    const a = 0.25 + gold * 0.6;
    for (let i = 0; i < 34; i++) {
      const x = ((i * 73.9 + t * (4 + (i % 4) * 2)) % (W + 40)) - 20, y = H * (0.3 + ((i * 37.7) % 60) / 100) + Math.sin(t * 0.6 + i * 1.7) * 14 - ((t * 3 + i * 11) % 30);
      const tw = 0.5 + 0.5 * Math.sin(t * 1.6 + i * 2.4);
      g.fillStyle = alpha(H('#ffe29a'), a * tw * 0.8); g.beginPath(); g.arc(x, y, 1 + (i % 3) * 0.5, 0, TAU); g.fill();
      if (i % 5 === 0) drawGlow(g, x, y, 10, H('#ffd88a'), 0.3 * tw * a);
    }
  } else if (kind === 'fireflySymphony') {
    const a = 0.35 + night * 0.65;
    for (let i = 0; i < 28; i++) {
      const x = 6 + ((i * 3.7 + Math.sin(t * 0.28 + i) * 3.2) % 88), z = Math.sin(i * 2.3 + t * 0.18) * 3.5, y = 0.7 + ((i * 0.7) % 2.8) + Math.sin(t * 0.9 + i * 1.3) * 0.4;
      const q = env.P(x, z, y);
      if (q[0] < -20 || q[0] > W + 20) continue;
      const tw = 0.35 + 0.65 * Math.sin(t * 2.4 + i * 2.1);
      const col = i % 3 === 0 ? H('#7fe0b8') : i % 3 === 1 ? H('#ffe88a') : H('#f5b8d0');
      drawGlow(g, q[0], q[1], 11, col, 0.42 * tw * a);
      g.fillStyle = alpha(H('#fffef0'), 0.9 * tw * a); g.beginPath(); g.arc(q[0], q[1], 1.4, 0, TAU); g.fill();
    }
  } else if (kind === 'prismVeil') {
    if (env.view === 'top') return;
    const cols = [H('#f5b8d0'), H('#ffe498'), H('#92d8e8'), H('#c6a8e8')];
    g.save();
    for (let r = 0; r < 4; r++) {
      const y0 = H * (0.14 + r * 0.08);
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
