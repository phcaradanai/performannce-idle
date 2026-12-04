// Wanderers: visitors from other worlds and other times who pass through now and then.
//  * twelve originals across four eras (fantasy, retro, modern, sci-fi), each with its own
//    hours and habits; ones you have never met are far likelier to come by
//  * greet one (click it) and it leaves a keepsake that stays in the kingdom for good
//  * a few moments break the glass: a villager peeks out at you, a window-washer cleans
//    the screen, a paper plane brings a letter, a tourist takes your picture
// Nothing here touches the economy and nothing depends on what the computer is doing.
import { cam, P, Pc, onScreenX, foregroundY, topShoreZ } from './cam.js';
import { S, live, toast, say, isNight, daylight, roadZ, season, seasonDay, B, decor, SITES, ELDER, burst } from './world.js';
import * as A from './art.js';
import { worldBox } from './focus-occlusion.js';
import { PAL, alpha, mixHex, tint, shade, clamp, lerp, smooth, easeOut, rand, pick, TAU, themeGen, theme } from './util.js';
import { t as tr, tl, nameOf, lang } from './i18n.js';
import { note } from './insight.js';
import { biscuit, drawBiscuit, lifeDebug } from './moments.js';
import { layoutPos, registerKeepProvider } from './layout.js';
import { suggestFocus, focusWorldTarget, focusedPaintId, sceneToScreen } from './focus.js';
import { SB, CRAFT, VALLEY } from './artdir.js';
import { inkWrap } from './craft.js';
import { inked, inkWidth, isInking, inkColor } from './ink.js';

// ------------------------------------------------------------------ small drawing helpers
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
const circ = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); ctx.fill(); };
const ell = (ctx, x, y, rx, ry, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU); ctx.fill(); };
function shadow(ctx, x, y, rx, a = 0.18) {
  ctx.fillStyle = alpha(theme.shadeCol, a * 0.48); ell(ctx, x, y, rx * 1.18, rx * 0.26);
  ctx.fillStyle = alpha(theme.shadeCol, a * 0.62); ell(ctx, x, y, rx * 0.82, rx * 0.15);
}
function material(ctx, color, x, y, r) {
  const wash = ctx.createRadialGradient(x - r * 0.33, y - r * 0.42, r * 0.06, x, y, r);
  wash.addColorStop(0, tint(color, 0.55));
  wash.addColorStop(0.55, color);
  wash.addColorStop(1, shade(color, VALLEY ? 0.34 : 0.28));
  return wash;
}
// Long painted surfaces turn down and away from the same upper-left light as the round pieces.
function panelWash(ctx, color, left, top, right, bottom) {
  const wash = ctx.createLinearGradient(left, top, right, bottom);
  wash.addColorStop(0, tint(color, 0.39));
  wash.addColorStop(0.52, color);
  wash.addColorStop(1, shade(color, VALLEY ? 0.35 : 0.28));
  return wash;
}
function line(ctx, pts, col, w) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, w); ctx.lineCap = 'round'; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
function wheel(ctx, x, y, r, rot) {
  ctx.fillStyle = PAL.woodDark; ell(ctx, x, y, r, r * 0.98);
  ctx.fillStyle = tint(PAL.woodDark, 0.24); ell(ctx, x - r * 0.10, y - r * 0.09, r * 0.78, r * 0.75);
  ctx.fillStyle = PAL.stone; circ(ctx, x, y, r * 0.48);
  ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = Math.max(1, r * 0.18);
  ctx.beginPath(); ctx.moveTo(x + Math.cos(rot) * r * 0.45, y + Math.sin(rot) * r * 0.45); ctx.lineTo(x - Math.cos(rot) * r * 0.45, y - Math.sin(rot) * r * 0.45); ctx.stroke();
}
function musicNote(ctx, x, y, r, col) {
  ctx.fillStyle = col; ell(ctx, x, y, r * 0.55, r * 0.42, -0.4);
  ctx.fillRect(x + r * 0.4, y - r * 1.6, Math.max(1, r * 0.22), r * 1.6);
  ctx.fillRect(x + r * 0.4, y - r * 1.6, r * 0.7, Math.max(1, r * 0.3));
}
function heartPath(ctx, x, y, r) {
  ctx.beginPath(); ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.4, y - r * 0.1, x, y + r * 0.9);
}
const fade = (u, a = 0.06) => clamp(Math.min(u / a, (1 - u) / a));
// crisp 4-point star glint + bright cream needle core: reads in daylight without washing out dark silhouettes
function eventGlint(ctx, x, y, r, col = PAL.gold, a = 0.9) {
  if (a <= 0.02 || r < 0.8) return;
  ctx.save();
  ctx.translate(x, y);
  const draw4 = (rad, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -rad); ctx.quadraticCurveTo(0, 0, rad, 0);
    ctx.quadraticCurveTo(0, 0, 0, rad); ctx.quadraticCurveTo(0, 0, -rad, 0);
    ctx.quadraticCurveTo(0, 0, 0, -rad);
    ctx.fill();
  };
  draw4(r, alpha(col, a * 0.72));
  draw4(r * 0.56, alpha('#fffaf0', Math.min(1, a * 0.95)));
  ctx.restore();
}
// localized drifting motes around a special event's focal prop or cloak
function eventMotes(ctx, x, y, s, t, count, col, spread = 0.7, lift = 1.1, aK = 0.75) {
  for (let i = 0; i < count; i++) {
    const u = (t * 0.34 + i / count) % 1;
    const mx = x + Math.sin(u * 4.5 + i * 2.1) * spread * s + (i - (count - 1) * 0.5) * 0.22 * spread * s;
    const my = y - u * lift * s;
    const a = Math.sin(u * Math.PI) * aK;
    const r = Math.max(0.8, (0.042 + (i % 2) * 0.022) * s);
    ctx.fillStyle = alpha(i % 2 ? '#fffaf0' : col, a);
    circ(ctx, mx, my, r);
  }
}

// ------------------------------------------------------------------ the visitors
const person = (o) => ({ cloth: 'teal', cloth2: 'cream', skin: PAL.skin, hair: '#5a4140', hat: 'none', facing: 1, phase: 0, seed: 7, moving: false, h: 1, role: 'visitor', ...o });

// retro: a knight from an eight-colour world, drawn in chunky pixels
const PK_TOP = ['....p....', '...hhh...', '..hhhhh..', '..hvhvh..', '..hhhhh..', '...ccc..s', '..aaaaa.s', '.aaaaaaas', '..aaaaa.k'];
const PK_A = ['..bb.bb..', '..l...l..'], PK_B = ['...bbb...', '...l.l...'];
const PK_HEART = ['.x.x.', 'xxxxx', '.xxx.', '..x..'];
function drawPixelKnight(ctx, x, y, s, t, v) {
  const C = { h: PAL.stone, v: PAL.ink, a: PAL.teal, c: PAL.gold, s: tint(PAL.stone2, 0.35), k: PAL.goldDark, b: PAL.wood, l: PAL.woodDark, p: PAL.rose };
  const rows = PK_TOP.concat(v.moving && Math.floor(t * 6) % 2 ? PK_B : PK_A);
  const px = Math.max(1, Math.round(s * 0.15)), f = v.face, w = 9;
  const x0 = Math.round(x - (w * px) / 2), y0 = Math.round(y - rows.length * px);
  shadow(ctx, x, y, s * 0.6);
  // arriving and leaving, it builds up (and breaks down) one pixel at a time
  const vis = v.u != null ? fade(v.u, 0.08) : 1;
  rows.forEach((r, j) => { for (let i = 0; i < w; i++) { const c = r[f > 0 ? i : w - 1 - i]; if (c === '.' || ((i * 37 + j * 91) % 23) / 23 > vis) continue; ctx.fillStyle = C[c]; ctx.fillRect(x0 + i * px, y0 + j * px, px, px); } });
  // three little hearts hover while it rests (its old world counted lives that way)
  if (!v.moving) {
    const hp = Math.max(1, Math.round(px * 0.5));
    for (let n = 0; n < 3; n++) {
      const hx = x0 + n * hp * 6 + px * 0.5, hy = y0 - hp * 6 + Math.round(Math.sin(t * 3 + n) * hp * 0.6);
      PK_HEART.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === 'x') { ctx.fillStyle = PAL.coral; ctx.fillRect(hx + i * hp, hy + j * hp, hp, hp); } });
    }
  }
}

// retro/modern: a pastel ice-cream van with a cone on the roof
function drawIceCream(ctx, x, y, s, t, v) {
  const f = v.face, X = (u) => x + f * u * s;
  const box = (u0, u1, h0, h1, r) => rr(ctx, Math.min(X(u0), X(u1)), y - h1 * s, Math.abs(X(u1) - X(u0)), (h1 - h0) * s, r * s);
  shadow(ctx, x, y, s * 1.9);
  const paint = (color, top, bottom) => panelWash(ctx, color, x - 1.30 * s, y - top * s, x + 1.44 * s, y - bottom * s);
  ctx.fillStyle = paint(PAL.cream, 1.95, 0.27); box(-1.7, 1.68, 0.3, 1.95, 0.32);
  if (VALLEY) {
    ctx.strokeStyle = shade(PAL.rose, 0.41);
    ctx.lineWidth = Math.max(0.8, s * 0.043); ctx.stroke();
  }
  ctx.fillStyle = paint(PAL.rose, 0.92, 0.27); box(-1.7, 1.72, 0.30, 0.76, 0.20);
  ctx.fillStyle = paint(mixHex(PAL.cream, PAL.rose, 0.66), 1.34, 0.42); box(1.09, 1.77, 0.37, 1.32, 0.24);
  ctx.fillStyle = paint(mixHex(PAL.glass, PAL.sky, 0.44), 1.82, 1.04); box(1.03, 1.55, 1.06, 1.71, 0.105);
  ctx.fillStyle = alpha(PAL.cream, 0.55); box(1.14, 1.27, 1.30, 1.58, 0.05);
  ctx.fillStyle = paint(mixHex(PAL.wood2, PAL.glassLit, 0.48), 1.28, 1.61); box(-0.90, 0.55, 0.95, 1.60, 0.10);
  ctx.fillStyle = tint(PAL.cream, 0.30); box(-0.96, 0.59, 0.88, 0.99, 0.045);
  const open = !v.moving;
  // scalloped awning over the hatch
  for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? PAL.cream : PAL.mustard; const ux = -0.95 + i * 0.26; box(ux, ux + 0.26, open ? 1.62 : 1.7, 1.86, 0.06); if (open) { ctx.beginPath(); ctx.arc(X(ux + 0.13), y - 1.62 * s, 0.13 * s, 0, Math.PI); ctx.fill(); } }
  if (open) A.drawPerson(ctx, X(-0.2), y - 0.95 * s, s * 0.62, v.st.seller, t);
  // the cone on the roof
  const cx = X(-0.4), cy = y - 1.95 * s;
  ctx.fillStyle = PAL.wheat; ctx.beginPath(); ctx.moveTo(cx - 0.28 * s, cy - 0.55 * s); ctx.lineTo(cx + 0.28 * s, cy - 0.55 * s); ctx.lineTo(cx, cy + 0.05 * s); ctx.fill();
  ctx.fillStyle = material(ctx, PAL.blossom, cx, cy - 0.7 * s, 0.34 * s); circ(ctx, cx, cy - 0.7 * s, 0.3 * s);
  ctx.fillStyle = tint(PAL.mustard, 0.3); circ(ctx, cx + 0.12 * s, cy - 0.92 * s, 0.2 * s);
  ctx.fillStyle = PAL.coral; circ(ctx, cx + 0.05 * s, cy - 1.12 * s, 0.08 * s);
  wheel(ctx, X(-1.05), y - 0.3 * s, 0.32 * s, v.x * 2); wheel(ctx, X(1.1), y - 0.3 * s, 0.32 * s, v.x * 2);
  // a jingle while it drives; children queue while it is parked
  if (v.moving) for (let i = 0; i < 2; i++) { const u = (t * 0.5 + i * 0.5) % 1; ctx.globalAlpha *= 1; musicNote(ctx, X(-1.2 - u * 0.8), y - (2.2 + u * 1.4) * s, s * 0.16, alpha(PAL.lavender, 0.9 * (1 - u))); }
  else v.st.kids.forEach((k, i) => { k.facing = -f; A.drawPerson(ctx, X(-0.3 + 0.0 * i) + f * (0.5 + i * 0.55) * s * -1 + f * 0.2 * s, y + (0.35 + i * 0.12) * s, s * 0.72, k, t); });
}

// modern: a tuk-tuk with a tasselled canopy and a sightseer with a camera
function drawTuktuk(ctx, x, y, s, t, v) {
  const f = v.face, X = (u) => x + f * u * s;
  const box = (u0, u1, h0, h1, r) => rr(ctx, Math.min(X(u0), X(u1)), y - h1 * s, Math.abs(X(u1) - X(u0)), (h1 - h0) * s, r * s);
  shadow(ctx, x, y, s * 1.6);
  // passengers first (the body sits in front of their legs)
  A.drawPerson(ctx, X(-0.55), y - 0.45 * s, s * 0.8, v.st.tourist, t);
  A.drawPerson(ctx, X(0.75), y - 0.45 * s, s * 0.8, v.st.driver, t);
  ctx.fillStyle = panelWash(ctx, PAL.coral, x - s, y - 1.07 * s, x + 0.8 * s, y - 0.3 * s);
  box(-1.25, 0.38, 0.30, 1.05, 0.28);
  if (VALLEY) {
    ctx.strokeStyle = shade(PAL.coral, 0.48);
    ctx.lineWidth = Math.max(0.8, s * 0.045); ctx.stroke();
  }
  ctx.fillStyle = panelWash(ctx, PAL.mustard, x - 0.5 * s, y - 0.97 * s, x + 1.18 * s, y - 0.28 * s);
  box(0.2, 1.4, 0.3, 0.95, 0.33);
  ctx.fillStyle = tint(PAL.coral, 0.35); box(-1.2, 0.3, 0.75, 0.85, 0.05);
  // canopy posts, roof and swaying tassels
  line(ctx, [[X(-1.15), y - 1.0 * s], [X(-1.15), y - 2.05 * s]], PAL.woodDark, s * 0.08);
  line(ctx, [[X(1.2), y - 0.95 * s], [X(1.05), y - 2.05 * s]], PAL.woodDark, s * 0.08);
  ctx.fillStyle = panelWash(ctx, PAL.teal, x - s, y - 2.38 * s, x + s, y - 1.97 * s);
  ctx.beginPath();
  ctx.moveTo(X(-1.37), y - 2.02 * s);
  ctx.quadraticCurveTo(X(-1.29), y - 2.36 * s, X(-0.76), y - 2.36 * s);
  ctx.quadraticCurveTo(X(0.88), y - 2.42 * s, X(1.14), y - 2.30 * s);
  ctx.quadraticCurveTo(X(1.34), y - 2.19 * s, X(1.33), y - 2.02 * s);
  ctx.quadraticCurveTo(X(0), y - 1.93 * s, X(-1.37), y - 2.02 * s); ctx.fill();
  if (VALLEY) {
    ctx.strokeStyle = shade(PAL.teal, 0.5);
    ctx.lineWidth = Math.max(0.8, s * 0.042); ctx.stroke();
    line(ctx, [[X(-1.12), y - 2.07 * s], [X(1.12), y - 2.07 * s]], alpha(tint(PAL.teal, 0.38), 0.72), s * 0.035);
  }
  for (let i = 0; i < 9; i++) { const ux = -1.25 + i * 0.3, sw = Math.sin(t * 4 + i) * 0.05 * s * (v.moving ? 2 : 1); ctx.fillStyle = i % 2 ? PAL.gold : PAL.rose; ctx.beginPath(); ctx.moveTo(X(ux) - 0.06 * s, y - 2.0 * s); ctx.lineTo(X(ux) + 0.06 * s, y - 2.0 * s); ctx.lineTo(X(ux) + sw, y - 1.78 * s); ctx.fill(); }
  wheel(ctx, X(-0.95), y - 0.3 * s, 0.3 * s, v.x * 2.4); wheel(ctx, X(1.15), y - 0.27 * s, 0.27 * s, v.x * 2.6);
  // the camera comes up while parked; a little lens glint
  if (v.st.cam > 0) {
    const cx = X(-0.3), cy = y - 1.5 * s;
    ctx.fillStyle = PAL.ink; rr(ctx, cx - 0.17 * s, cy - 0.12 * s, 0.34 * s, 0.24 * s, 0.05 * s);
    ctx.fillStyle = PAL.sky; circ(ctx, cx, cy, 0.08 * s);
  }
}

// sci-fi: a small, polite saucer that borrows a pumpkin and puts it back
function drawSaucer(ctx, x, y, s, t, v) {
  const gy = v.gy ?? y;
  if (v.st.beam > 0) {
    const g = ctx.createLinearGradient(x, y, x, gy);
    g.addColorStop(0, alpha(PAL.core, 0.55 * v.st.beam)); g.addColorStop(1, alpha(PAL.core, 0.08 * v.st.beam));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 0.5 * s, y); ctx.lineTo(x + 0.5 * s, y); ctx.lineTo(x + 1.3 * s, gy); ctx.lineTo(x - 1.3 * s, gy); ctx.fill();
  }
  if (v.st.pump != null) {
    const py = lerp(gy, y + 0.8 * s, v.st.pump), r = 0.32 * s, rot = v.st.pump * Math.sin(t * 2) * 0.4;
    ctx.save(); ctx.translate(x, py - r); ctx.rotate(rot);
    ctx.fillStyle = mixHex(PAL.coral, PAL.mustard, 0.45); ell(ctx, 0, 0, r * 1.25, r);
    ctx.strokeStyle = alpha(shade(PAL.coral, 0.3), 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.45, r, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = PAL.moss; ctx.fillRect(-r * 0.08, -r * 1.3, r * 0.16, r * 0.4);
    ctx.restore();
  }
  // dome with a curious little pilot
  ctx.fillStyle = alpha(tint(PAL.sky, 0.3), 0.85); ctx.beginPath(); ctx.ellipse(x, y - 0.2 * s, 0.72 * s, 0.62 * s, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.25); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = PAL.sage; circ(ctx, x + 0.08 * s, y - 0.42 * s, 0.2 * s);
  ctx.fillStyle = PAL.ink; circ(ctx, x + 0.14 * s, y - 0.46 * s, 0.04 * s); circ(ctx, x + 0.0 * s, y - 0.46 * s, 0.04 * s);
  line(ctx, [[x + 0.08 * s, y - 0.6 * s], [x + 0.14 * s, y - 0.78 * s]], PAL.sage, s * 0.04);
  ctx.fillStyle = alpha('#ffffff', 0.5); ell(ctx, x - 0.3 * s, y - 0.5 * s, 0.12 * s, 0.07 * s, -0.6);
  ctx.fillStyle = panelWash(ctx, mixHex(PAL.stone, PAL.lavender, 0.35), x - 0.5 * s, y - 0.50 * s, x + 0.9 * s, y + 0.23 * s); ell(ctx, x, y - 0.12 * s, 1.5 * s, 0.36 * s);
  ctx.fillStyle = shade(mixHex(PAL.stone, PAL.lavender, 0.35), 0.18); ell(ctx, x, y - 0.02 * s, 1.1 * s, 0.18 * s);
  const cols = [PAL.gold, PAL.coral, PAL.core, PAL.rose, PAL.gold];
  cols.forEach((c, i) => { const on = Math.floor(t * 4 + i) % 3 === 0; ctx.fillStyle = on ? c : alpha(c, 0.35); circ(ctx, x + (i - 2) * 0.55 * s, y - 0.1 * s, 0.09 * s); });
}

// sci-fi: an astronaut who has drifted down a long, long way
function drawAstronaut(ctx, x, y, s, t, v) {
  const f = v.face, st = v.st, suit = mixHex(PAL.cream, PAL.stone, 0.39), trim = PAL.coral;
  if (st.flag) drawAstroFlagAt(ctx, x + f * 1.0 * s, y, s * 0.85, t);
  shadow(ctx, x, (v.gy ?? y), s * 0.45);
  if (st.chute > 0) {
    ctx.globalAlpha *= st.chute;
    const cy = y - 3.0 * s;
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? PAL.cream : PAL.coral; ctx.beginPath(); ctx.moveTo(x, cy + 0.3 * s); ctx.arc(x, cy + 0.3 * s, 1.2 * s, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6); ctx.fill(); }
    ctx.strokeStyle = alpha(PAL.ink, 0.35); ctx.lineWidth = 1; ctx.beginPath();
    for (const k of [-1.15, -0.4, 0.4, 1.15]) { ctx.moveTo(x + k * s, cy + 0.3 * s); ctx.lineTo(x, y - 1.25 * s); }
    ctx.stroke();
    ctx.globalAlpha /= st.chute;
  }
  if (st.jet > 0) { const fl = 0.3 + Math.random() * 0.2; ctx.fillStyle = alpha(PAL.emberHot, 0.9); ell(ctx, x - f * 0.25 * s, y - 0.3 * s + fl * s * 0.5, 0.12 * s, fl * s); }
  // Quilted joints and a piped shell stay legible against cream clouds.
  const pack = mixHex(PAL.stone2, PAL.sky, 0.28);
  ctx.fillStyle = material(ctx, pack, x - f * 0.48 * s, y - 0.99 * s, 0.49 * s);
  rr(ctx, x - f * 0.45 * s - 0.17 * s, y - 1.25 * s, 0.34 * s, 0.6 * s, 0.08 * s);
  const step = v.moving ? Math.sin(t * 8) * 0.08 * s : 0;
  for (const side of [-1, 1]) {
    const dx = x + side * (0.15 * s - step);
    ctx.fillStyle = material(ctx, suit, dx, y - 0.38 * s, 0.38 * s);
    rr(ctx, dx - 0.105 * s, y - 0.57 * s, 0.21 * s, 0.54 * s, 0.08 * s);
    ctx.fillStyle = shade(pack, 0.11);
    rr(ctx, dx - 0.109 * s, y - 0.14 * s, 0.24 * s, 0.14 * s, 0.065 * s);
  }
  ctx.fillStyle = material(ctx, suit, x, y - 0.94 * s, 0.6 * s);
  rr(ctx, x - 0.33 * s, y - 1.25 * s, 0.66 * s, 0.78 * s, 0.22 * s);
  ctx.fillStyle = trim; rr(ctx, x - 0.294 * s, y - 0.89 * s, 0.588 * s, 0.079 * s, 0.035 * s);
  ctx.fillStyle = shade(pack, 0.18); rr(ctx, x - 0.14 * s, y - 1.095 * s, 0.27 * s, 0.13 * s, 0.041 * s);
  ctx.fillStyle = PAL.core; circ(ctx, x + 0.054 * s, y - 1.034 * s, 0.024 * s);
  const wave = st.wave > 0 ? Math.sin(t * 9) * 0.35 : 0;
  const armY = y - (st.wave > 0 ? 1.62 : 0.71) * s;
  const armX = x + (st.wave > 0 ? 0.55 + wave * 0.3 : 0.48) * s;
  const sleeves = shade(suit, 0.14);
  line(ctx, [[x - 0.3 * s, y - 1.12 * s], [x - 0.48 * s, y - 0.7 * s]], sleeves, s * 0.18);
  line(ctx, [[x + 0.3 * s, y - 1.12 * s], [armX, armY]], sleeves, s * 0.18);
  ctx.fillStyle = shade(pack, 0.20);
  circ(ctx, x - 0.48 * s, y - 0.7 * s, 0.086 * s); circ(ctx, armX, armY, 0.086 * s);
  // helmet; turned to face the glass while waving
  const hx = x + (st.wave > 0 ? 0 : f * 0.05 * s), hy = y - 1.55 * s;
  ctx.fillStyle = material(ctx, suit, hx - 0.04 * s, hy, 0.41 * s); circ(ctx, hx, hy, 0.36 * s);
  ctx.fillStyle = shade(pack, 0.24); ell(ctx, hx, hy + 0.025 * s, 0.292 * s, 0.234 * s);
  const g = ctx.createLinearGradient(hx - 0.25 * s, hy - 0.2 * s, hx + 0.25 * s, hy + 0.2 * s);
  g.addColorStop(0, PAL.glassLit); g.addColorStop(1, PAL.goldDark);
  ctx.fillStyle = g; ell(ctx, hx + (st.wave > 0 ? 0 : f * 0.08 * s), hy + 0.02 * s, 0.25 * s, 0.2 * s);
  ctx.fillStyle = alpha('#ffffff', 0.6); ell(ctx, hx - 0.08 * s, hy - 0.06 * s, 0.07 * s, 0.04 * s, -0.5);
}
function drawAstroFlagAt(ctx, x, y, s, t) {
  line(ctx, [[x, y], [x, y - 2.0 * s]], PAL.stone2, s * 0.07);
  const w = 0.85 * s, h = 0.55 * s, fy = y - 2.0 * s;
  ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.moveTo(x, fy);
  for (let i = 0; i <= 4; i++) ctx.lineTo(x + (i / 4) * w, fy + Math.sin(t * 3 - i) * 0.04 * s * i);
  for (let i = 4; i >= 0; i--) ctx.lineTo(x + (i / 4) * w, fy + h + Math.sin(t * 3 - i) * 0.04 * s * i);
  ctx.fill();
  ctx.fillStyle = PAL.lavender; circ(ctx, x + w * 0.5, fy + h * 0.5, h * 0.22);
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = Math.max(1, s * 0.05); ctx.beginPath(); ctx.ellipse(x + w * 0.5, fy + h * 0.5, h * 0.42, h * 0.12, -0.35, 0, TAU); ctx.stroke();
}

// sci-fi/retro: a gentle gardener giant that waters the far hills
function drawMecha(ctx, x, y, s, t, v) {
  // a gentle giant gardener, built like a walking machine: hip, thigh, knee joint, shin and a broad foot; a barrel torso with
  // panel seams; ball shoulders and an elbowed arm; a domed head. Every part is lit as a volume (material()) so the far giant
  // still reads as solid through the haze.
  const f = v.face, body = mixHex(PAL.sage, PAL.stone, 0.45), dark = shade(body, 0.2), ph = t * 1.4;
  const lift = (k) => Math.max(0, Math.sin(ph + k)) * 0.35 * s;
  const seam = alpha(shade(body, 0.35), 0.55);
  ctx.fillStyle = 'rgba(70,55,79,0.12)'; ell(ctx, x, y, 2.2 * s, 0.35 * s);
  // legs: the far one first, a shade darker
  for (const [lx, k, col] of [[0.6, Math.PI, shade(body, 0.16)], [-0.6, 0, body]]) {
    const fx = x + lx * s, ly = lift(k), kneeY = y - 1.45 * s - ly;
    ctx.fillStyle = material(ctx, col, fx, y - 2.3 * s - ly, 0.7 * s); rr(ctx, fx - 0.38 * s, y - 2.75 * s - ly, 0.76 * s, 1.35 * s, 0.3 * s);    // thigh
    ctx.fillStyle = material(ctx, shade(col, 0.06), fx, kneeY + 0.6 * s, 0.6 * s); rr(ctx, fx - 0.3 * s, kneeY, 0.6 * s, 1.1 * s, 0.22 * s);  // shin
    ctx.fillStyle = material(ctx, tint(col, 0.05), fx, kneeY, 0.36 * s); circ(ctx, fx, kneeY, 0.32 * s);                                                   // knee
    ctx.fillStyle = material(ctx, shade(col, 0.12), fx + f * 0.15 * s, y - 0.2 * s - ly, 0.6 * s); rr(ctx, fx - 0.55 * s + f * 0.12 * s, y - 0.42 * s - ly, 1.1 * s, 0.42 * s, 0.18 * s);  // foot
  }
  // torso: a rounded barrel with a chest hatch, seams and a soft core light
  ctx.fillStyle = material(ctx, body, x, y - 4.4 * s, 2.0 * s); rr(ctx, x - 1.4 * s, y - 6.0 * s, 2.8 * s, 3.6 * s, 0.9 * s);
  ctx.strokeStyle = seam; ctx.lineWidth = Math.max(1, s * 0.06);
  ctx.beginPath(); ctx.moveTo(x - 1.35 * s, y - 3.2 * s); ctx.quadraticCurveTo(x, y - 2.95 * s, x + 1.35 * s, y - 3.2 * s); ctx.stroke();
  ctx.fillStyle = material(ctx, dark, x, y - 4.4 * s, 0.9 * s); rr(ctx, x - 0.8 * s, y - 5.0 * s, 1.6 * s, 1.2 * s, 0.3 * s);
  ctx.fillStyle = PAL.core; circ(ctx, x, y - 4.4 * s, 0.25 * s);
  ctx.fillStyle = alpha(shade(body, 0.4), 0.6); for (const k of [-0.62, 0.62]) circ(ctx, x + k * s, y - 5.75 * s, 0.07 * s);   // rivets
  // arms: ball shoulders, an elbow, the can held out front; the other arm swings
  const sw = Math.sin(ph) * 0.35;
  const elbowA = [x - f * (1.75 + sw * 0.3) * s, y - 4.5 * s], handA = [x - f * (1.6 + sw * 0.4) * s, y - 3.5 * s];
  line(ctx, [[x - f * 1.3 * s, y - 5.4 * s], elbowA, handA], dark, s * 0.45);
  ctx.fillStyle = material(ctx, body, elbowA[0], elbowA[1], 0.3 * s); circ(ctx, elbowA[0], elbowA[1], 0.24 * s);
  line(ctx, [[x + f * 1.3 * s, y - 5.4 * s], [x + f * 2.1 * s, y - 5.55 * s], [x + f * 2.6 * s, y - 5.05 * s]], dark, s * 0.45);
  for (const k of [-1, 1]) { ctx.fillStyle = material(ctx, body, x + k * 1.35 * s, y - 5.4 * s, 0.5 * s); circ(ctx, x + k * 1.35 * s, y - 5.4 * s, 0.42 * s); }
  const cx = x + f * 3.0 * s, cy = y - 5.1 * s;
  ctx.fillStyle = material(ctx, PAL.mustard, cx, cy, 0.6 * s); rr(ctx, cx - 0.5 * s, cy - 0.45 * s, 1.0 * s, 0.8 * s, 0.2 * s);
  line(ctx, [[cx + f * 0.45 * s, cy + 0.1 * s], [cx + f * 1.2 * s, cy + 0.45 * s]], PAL.mustard, s * 0.16);
  ctx.fillStyle = alpha(PAL.water, 0.85);
  for (let i = 0; i < 7; i++) { const u = (t * 0.9 + i / 7) % 1; circ(ctx, cx + f * (1.25 + u * 0.4) * s + Math.sin(i * 7) * 0.2 * s, cy + 0.5 * s + u * 4.6 * s, 0.07 * s); }
  // head: a dome on a short neck, one big kind eye, rosy cheeks, a sprout for an antenna
  const hy = y - 7.0 * s;
  ctx.fillStyle = dark; rr(ctx, x - 0.4 * s, hy + 0.6 * s, 0.8 * s, 0.5 * s, 0.15 * s);
  ctx.fillStyle = material(ctx, body, x, hy - 0.2 * s, 1.2 * s); rr(ctx, x - 1.05 * s, hy - 1.0 * s, 2.1 * s, 1.75 * s, 0.75 * s);
  ctx.fillStyle = PAL.cream; circ(ctx, x + f * 0.2 * s, hy - 0.1 * s, 0.45 * s);
  ctx.strokeStyle = seam; ctx.lineWidth = Math.max(1, s * 0.07); ctx.beginPath(); ctx.arc(x + f * 0.2 * s, hy - 0.1 * s, 0.5 * s, 0, TAU); ctx.stroke();
  const blink = (t % 6) < 0.18;
  ctx.fillStyle = PAL.ink; if (blink) ctx.fillRect(x + f * 0.2 * s - 0.3 * s, hy - 0.12 * s, 0.6 * s, 0.08 * s); else circ(ctx, x + f * 0.28 * s, hy - 0.08 * s, 0.2 * s);
  ctx.fillStyle = alpha(PAL.coral, 0.5); circ(ctx, x + f * 0.75 * s, hy + 0.3 * s, 0.15 * s); circ(ctx, x - f * 0.4 * s, hy + 0.3 * s, 0.15 * s);
  line(ctx, [[x, hy - 1.0 * s], [x, hy - 1.6 * s]], dark, s * 0.1);
  ctx.fillStyle = PAL.moss; ell(ctx, x - 0.2 * s, hy - 1.7 * s, 0.25 * s, 0.12 * s, 0.5); ell(ctx, x + 0.2 * s, hy - 1.75 * s, 0.25 * s, 0.12 * s, -0.5);
}

// fantasy: a wandering bard with a carved rosewood lute
function drawBard(ctx, x, y, s, t, v) {
  if (SB) { drawStoryBard(ctx, x, y, s, t, v); return; }
  const p = v.st.p; p.facing = v.face; p.moving = v.moving; p.phase = t * 9;
  A.drawPerson(ctx, x, y, s, p, t);
  const play = !v.moving, f = v.face, sway = play ? Math.sin(t * 3) * 0.08 : 0;
  ctx.save(); ctx.translate(x + f * 0.18 * s, y - 0.72 * s); ctx.rotate(f * (-0.6 + sway));
  ctx.fillStyle = material(ctx, PAL.wood, -0.04 * s, -0.04 * s, 0.28 * s); ell(ctx, 0, 0, 0.25 * s, 0.18 * s);
  ctx.fillStyle = shade(PAL.woodDark, 0.2); circ(ctx, 0.03 * s, 0, 0.055 * s);
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = Math.max(0.8, 0.02 * s); ctx.beginPath(); ctx.arc(0.03 * s, 0, 0.065 * s, 0, TAU); ctx.stroke();
  ctx.fillStyle = PAL.woodDark; ctx.fillRect(0.2 * s, -0.03 * s, 0.38 * s, 0.06 * s);
  ctx.restore();
  if (play) {
    eventGlint(ctx, x + f * 0.22 * s, y - 0.80 * s, Math.max(1.8, 0.14 * s), PAL.gold, 0.45 + 0.3 * Math.sin(t * 4));
    for (let i = 0; i < 3; i++) { const u = (t * 0.45 + i / 3) % 1; musicNote(ctx, x + f * (0.3 + Math.sin(u * 6 + i) * 0.3) * s, y - (1.4 + u * 1.6) * s, s * 0.14, alpha([PAL.rose, PAL.teal, PAL.gold][i], 0.9 * (1 - u))); }
  }
}

// Storybook Ink version of the bard (artdir.js): same walk, same stop, same timing; a costume you can name from across
// the screen (a long plume on the cap, a pennant-hemmed motley half-cape) and a staged arrival: the bard stops, sweeps a
// deep bow while a handful of paper confetti pops, then plays with a glint running up the lute's neck.
const BARD_DUR = 170, BARD_STOP = 0.3;
let storyAccent = null;   // the bard's moment this frame, for drawStoryAccents()
// Storybook Ink, Watercolor only: called after the wash (render.js, beside the keepsake beacons). Repeats just the bard's
// localized shimmer, crisp: a star at the cap through the bow, the arrival sparkle, and the glint on the lute neck.
// The figure itself stays washed with the scene. Consumed each frame, so nothing lingers once the bard is off screen.
export function drawStoryAccents(ctx) {
  const a = storyAccent; storyAccent = null;
  if (!ctx) return;   // Normal: the glints were already drawn in the scene
  if (!SB || !a) return;
  const { x, y, s, f, age, play, luteA, t } = a;
  if (age > 0.2 && age < 2.4) {
    const k = clamp((age - 0.2) / 2.2), r = Math.max(3.2, 0.34 * s) * Math.sin(Math.PI * k);
    eventGlint(ctx, x + f * 0.45 * s, y - 1.15 * s, r * 1.45, inkColor(), 0.4);   // an ink halo: gold alone vanishes on pale ground
    eventGlint(ctx, x + f * 0.45 * s, y - 1.15 * s, r, PAL.gold, 0.95);
    for (let i = 0; i < 4; i++) {   // a few flecks of the confetti, crisp
      const ang = -Math.PI / 2 + (i / 3 - 0.5) * 2.0 + f * 0.35, out = easeOut(clamp(k * 2.2));
      const fx = x + f * 0.35 * s + Math.cos(ang) * 1.3 * s * out - 1.3, fy = y - 1.0 * s + Math.sin(ang) * 1.2 * s * out + k * k * s - 1.3;
      ctx.fillStyle = alpha(inkColor(), 0.5 * (1 - k * k)); ctx.fillRect(fx - 0.6, fy - 0.6, 3.8, 3.8);
      ctx.fillStyle = alpha([PAL.rose, PAL.teal, PAL.mustard, PAL.coral][i], 1 - k * k); ctx.fillRect(fx, fy, 2.6, 2.6);
    }
  }
  if (play) {
    const ox = x + f * 0.18 * s, oy = y - 0.72 * s, k = (t * 0.55) % 1, d = (0.2 + 0.46 * k) * s;
    const gx = ox + f * Math.cos(luteA) * d, gy = oy + Math.sin(luteA) * d, gr = Math.max(2.4, 0.16 * s), ga = Math.sin(Math.PI * k);
    eventGlint(ctx, gx, gy, gr * 1.45, inkColor(), 0.35 * ga);
    eventGlint(ctx, gx, gy, gr, PAL.gold, 0.9 * ga);
  }
}
function storyBardCape(ctx, x, y, s, t, f, moving) {
  const fl = moving ? 0.13 + 0.05 * Math.sin(t * 8) : 0.03 * Math.sin(t * 1.7);   // flutter while walking
  const X = (k) => x - f * k * s;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(X(-0.07), y - 0.86 * s);
  ctx.quadraticCurveTo(X(0.16 + fl * 0.4), y - 0.92 * s, X(0.30 + fl * 0.8), y - 0.62 * s);
  ctx.lineTo(X(0.42 + fl), y - 0.30 * s);
  ctx.lineTo(X(0.32 + fl * 0.8), y - 0.38 * s);   // a pennant-cut hem: three points
  ctx.lineTo(X(0.24 + fl * 0.6), y - 0.27 * s);
  ctx.lineTo(X(0.15 + fl * 0.4), y - 0.37 * s);
  ctx.lineTo(X(0.05 + fl * 0.2), y - 0.28 * s);
  ctx.lineTo(X(-0.02), y - 0.50 * s);
  ctx.closePath();
  ctx.fillStyle = PAL.teal; ctx.fill();
  ctx.clip();
  // motley: mustard diamonds over teal, the inner lining a shade darker
  ctx.fillStyle = PAL.mustard;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
    if ((r + c) % 2) continue;
    const cx = X(0.02 + c * 0.15 + r * fl * 0.25), cy = y - (0.84 - r * 0.15) * s, d = 0.075 * s;
    ctx.beginPath(); ctx.moveTo(cx, cy - d); ctx.lineTo(cx + d, cy); ctx.lineTo(cx, cy + d); ctx.lineTo(cx - d, cy); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = alpha(shade(PAL.teal, 0.35), 0.55); ctx.fillRect(Math.min(X(-0.1), X(0.06)), y - 0.95 * s, 0.16 * s, 0.7 * s);
  ctx.restore();
}
function storyBardPlume(ctx, x, y, s, t, f, sweep) {
  // a long feather tucked in the cap band, curling back; in the bow it sweeps forward with the cap
  // it arcs up and droops behind the head (a musketeer's sweep, never upright, so it cannot read as an ear)
  const bx = x - f * 0.10 * s, by = y - 1.12 * s;
  // one full, low swoosh: a thin high arch breaks into two lobes at dock size and reads as rabbit ears
  const a = -0.18 + Math.sin(t * 2.2) * 0.05 - sweep * 1.4;
  ctx.save(); ctx.translate(bx, by); ctx.scale(-f, 1); ctx.rotate(a);
  const L = 0.62 * s, W = 0.14 * s;
  // golden, with a barbed lower edge: cream with a pink tip read as a rabbit's ear
  ctx.fillStyle = mixHex(PAL.gold, PAL.cream, 0.2);
  ctx.beginPath(); ctx.moveTo(0, -W * 0.2);
  ctx.bezierCurveTo(L * 0.35, -W * 1.2, L * 0.75, -W * 1.1, L, W * 0.35);
  ctx.lineTo(L * 0.84, W * 0.28); ctx.lineTo(L * 0.76, W * 0.5); ctx.lineTo(L * 0.6, W * 0.38); ctx.lineTo(L * 0.5, W * 0.6); ctx.lineTo(L * 0.32, W * 0.45);
  ctx.quadraticCurveTo(L * 0.12, W * 0.55, 0, W * 0.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAL.rose;   // a rose tip, so the plume reads as a feather and not a stick
  ctx.beginPath(); ctx.moveTo(L * 0.66, -W * 0.85); ctx.bezierCurveTo(L * 0.86, -W * 0.75, L * 0.97, -W * 0.15, L, W * 0.35);
  ctx.lineTo(L * 0.84, W * 0.28); ctx.lineTo(L * 0.76, W * 0.5); ctx.lineTo(L * 0.64, W * 0.3); ctx.closePath(); ctx.fill();
  if (s > 34) {   // the quill only up close: a darker line across a small plume splits it in two
    ctx.strokeStyle = alpha(shade(PAL.cream, 0.22), 0.7); ctx.lineWidth = Math.max(0.6, 0.016 * s);
    ctx.beginPath(); ctx.moveTo(0, W * 0.25); ctx.bezierCurveTo(L * 0.35, -W * 0.5, L * 0.72, -W * 0.45, L * 0.94, W * 0.3); ctx.stroke();
  }
  ctx.restore();
}
function storyBardLute(ctx, x, y, s, f, a) {
  ctx.save(); ctx.translate(x + f * 0.18 * s, y - 0.72 * s); ctx.scale(f, 1); ctx.rotate(a);   // the neck points the way the bard faces
  ctx.fillStyle = material(ctx, PAL.wood, -0.04 * s, -0.04 * s, 0.28 * s); ell(ctx, 0, 0, 0.27 * s, 0.19 * s);
  ctx.fillStyle = shade(PAL.woodDark, 0.2); circ(ctx, 0.03 * s, 0, 0.06 * s);
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = Math.max(0.8, 0.02 * s); ctx.beginPath(); ctx.arc(0.03 * s, 0, 0.07 * s, 0, TAU); ctx.stroke();
  ctx.fillStyle = PAL.woodDark; ctx.fillRect(0.2 * s, -0.035 * s, 0.42 * s, 0.07 * s);
  ctx.save(); ctx.translate(0.62 * s, 0); ctx.rotate(0.5); ctx.fillRect(-0.02 * s, -0.04 * s, 0.13 * s, 0.08 * s); ctx.restore();   // bent-back peghead
  ctx.fillStyle = PAL.rose; ell(ctx, 0.58 * s, 0.07 * s, 0.05 * s, 0.09 * s, 0.4);   // a ribbon tied at the neck
  ctx.restore();
}
function storyBardFigure(ctx, x, y, s, t, v, bow, sweep, luteA) {
  const p = v.st.p, f = v.face;
  ctx.save();
  if (bow) { ctx.translate(x, y); ctx.rotate(f * 0.5 * bow); ctx.translate(-x, -y); }   // a deep bow from the ankles
  storyBardCape(ctx, x, y, s, t, f, v.moving);
  A.drawPerson(ctx, x, y, s, p, t);
  storyBardLute(ctx, x, y, s, f, luteA);
  storyBardPlume(ctx, x, y, s, t, f, sweep);
  ctx.restore();
}
function drawStoryBard(ctx, x, y, s, t, v) {
  const p = v.st.p, f = v.face; p.facing = f; p.moving = v.moving; p.phase = t * 9;
  const age = (v.u - BARD_STOP) * BARD_DUR;   // seconds since the bard stopped in the square (from the visit's own clock)
  const bow = !v.moving && age > 0 && age < 2.2 ? Math.sin(Math.PI * clamp(age / 2.0)) : 0;
  const sweep = !v.moving && age > 0 && age < 2.2 ? Math.sin(Math.PI * clamp(age / 2.2)) : 0;
  const play = !v.moving && bow < 0.02, sway = play ? Math.sin(t * 3) * 0.08 : 0;
  const luteA = -0.6 + sway + bow * 0.9;   // lowered to the side through the bow
  const w = inkWidth(ctx, s);
  if (w > 0 && !isInking()) {
    ctx.save(); ctx.translate(x, y); A.personShadow(ctx, s, false, cam.view === 'top'); ctx.restore();
    const ns = p.noShadow; p.noShadow = true;
    try { inked(ctx, x - 1.6 * s, y - 2.1 * s, x + 1.6 * s, y + 0.3 * s, w, (g) => storyBardFigure(g, x, y, s, t, v, bow, sweep, luteA)); }
    finally { p.noShadow = ns; }
  } else storyBardFigure(ctx, x, y, s, t, v, bow, sweep, luteA);
  // the arrival: paper confetti thrown up from the bow, falling in front of the bard (seeded by index, no randomness)
  if (age > 0.4 && age < 3.6) {
    const k = (age - 0.4) / 3.2, cols = [PAL.rose, PAL.mustard, PAL.teal, PAL.gold, PAL.cream];
    for (let i = 0; i < 11; i++) {
      const ang = -Math.PI / 2 + (i / 10 - 0.5) * 2.3 + f * 0.35, sp = 1.0 + ((i * 37) % 7) / 9;
      const out = easeOut(Math.min(1, k * 3.2));
      const px = x + f * 0.35 * s + Math.cos(ang) * sp * s * out + Math.sin(age * 3 + i) * 0.08 * s;
      const py = y - 1.0 * s + Math.sin(ang) * sp * s * out * 0.9 + k * k * 1.3 * s;
      const sz = Math.max(1.6, 0.085 * s);   // a paper scrap still reads as a fleck of colour at dock size
      ctx.save(); ctx.translate(px, py); ctx.rotate(age * (4 + i % 3) + i); ctx.globalAlpha *= clamp((1 - k) * 3);
      ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(-sz, -sz * 0.45, sz * 2, sz * 0.9);
      ctx.restore();
    }
    if (age < 1.6) eventGlint(ctx, x + f * 0.5 * s, y - 1.1 * s, Math.max(2.2, 0.3 * s * (1 - (age - 0.5) / 1.1)), PAL.gold, 0.9);
  }
  // the Watercolor wash would blur these small glints away at dock size: keep where they are for a crisp repeat after it
  storyAccent = { x, y, s, f, age, play, luteA, t };
  if (play) {
    // a glint runs up the lute's neck and off the peghead, a small star each time a phrase begins
    const ox = x + f * 0.18 * s, oy = y - 0.72 * s, k = (t * 0.55) % 1;
    const d = (0.2 + 0.46 * k) * s;
    eventGlint(ctx, ox + f * Math.cos(luteA) * d, oy + Math.sin(luteA) * d, Math.max(1.6, 0.12 * s), PAL.gold, 0.85 * Math.sin(Math.PI * k));
    for (let i = 0; i < 3; i++) { const u = (t * 0.45 + i / 3) % 1; musicNote(ctx, x + f * (0.3 + Math.sin(u * 6 + i) * 0.3) * s, y - (1.4 + u * 1.6) * s, s * 0.14, alpha([PAL.rose, PAL.teal, PAL.gold][i], 0.9 * (1 - u))); }
  }
}

// fantasy: a shy mimic that is mostly a strapped oak treasure chest
function drawMimicAt(ctx, x, y, s, t, st) {
  const happy = st.happy > 0, hop = happy ? Math.abs(Math.sin(t * 7)) * 0.35 * s : 0;
  const peek = happy ? 0 : Math.max(0, Math.sin(t * 0.9 + (st.seed || 0)) - 0.85) / 0.15;   // a crack of an eye now and then
  const lid = happy ? 0.75 : peek * 0.30;
  y -= hop;
  shadow(ctx, x, y + hop, s * 0.85);
  const w = 1.32 * s, h = 0.62 * s, x0 = x - w / 2;
  ctx.fillStyle = panelWash(ctx, PAL.wood, x0, y - h, x0 + w, y); rr(ctx, x0, y - h, w, h, 0.08 * s);
  ctx.strokeStyle = alpha(PAL.woodDark, 0.55); ctx.lineWidth = Math.max(0.8, 0.025 * s);
  for (const py of [0.33, 0.66]) line(ctx, [[x0 + 0.04 * s, y - h * py], [x0 + w - 0.04 * s, y - h * py]], alpha(PAL.woodDark, 0.45), 0.024 * s);
  if (lid > 0.02) {
    ctx.fillStyle = shade(PAL.woodDark, 0.35); rr(ctx, x0 + 0.06 * s, y - h - lid * 0.55 * s, w - 0.12 * s, lid * 0.55 * s + 0.05 * s, 0.05 * s);
    const ey = y - h - lid * 0.27 * s, look = Math.sin(t * 1.7) * 0.06 * s;
    for (const ex of [-0.22, 0.22]) { ctx.fillStyle = PAL.cream; circ(ctx, x + ex * s, ey, 0.1 * s); ctx.fillStyle = PAL.ink; circ(ctx, x + ex * s + look, ey + 0.01 * s, 0.05 * s); }
    eventGlint(ctx, x + 0.02 * s, ey + 0.04 * s, Math.max(2, 0.16 * s), PAL.gold, clamp(lid * 1.4, 0, 0.9));
    if (happy) {
      ctx.fillStyle = PAL.rose; ell(ctx, x + 0.1 * s, y - h + 0.05 * s, 0.2 * s, 0.32 * s + Math.sin(t * 9) * 0.05 * s);
      ctx.fillStyle = PAL.cream; for (let i = 0; i < 5; i++) { const tx = x0 + 0.15 * s + i * 0.25 * s; ctx.beginPath(); ctx.moveTo(tx, y - h); ctx.lineTo(tx + 0.1 * s, y - h + 0.14 * s); ctx.lineTo(tx + 0.2 * s, y - h); ctx.fill(); }
    }
  }
  ctx.save(); ctx.translate(x, y - h); ctx.rotate(-lid * 0.9 * (happy ? 1 : 0.4));
  ctx.fillStyle = panelWash(ctx, tint(PAL.wood, 0.12), -w / 2, -0.5 * s, w / 2, 0);
  ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.quadraticCurveTo(-w / 2, -0.5 * s, 0, -0.5 * s); ctx.quadraticCurveTo(w / 2, -0.5 * s, w / 2, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = panelWash(ctx, PAL.gold, -w * 0.3, -0.48 * s, w * 0.3, 0);
  ctx.fillRect(-w * 0.3, -0.48 * s, 0.12 * s, 0.48 * s); ctx.fillRect(w * 0.3 - 0.12 * s, -0.48 * s, 0.12 * s, 0.48 * s);
  ctx.restore();
  ctx.fillStyle = panelWash(ctx, PAL.gold, x - w * 0.3, y - h, x + w * 0.3, y);
  ctx.fillRect(x - w * 0.3, y - h, 0.12 * s, h); ctx.fillRect(x + w * 0.3 - 0.12 * s, y - h, 0.12 * s, h);
  ctx.fillStyle = material(ctx, PAL.gold, x, y - h + 0.04 * s, 0.18 * s); rr(ctx, x - 0.11 * s, y - h - 0.05 * s, 0.22 * s, 0.23 * s, 0.04 * s);
  ctx.fillStyle = PAL.ink; circ(ctx, x, y - h + 0.05 * s, 0.03 * s);
  if (!happy && !peek && st.sleepy) { const zu = (t * 0.3) % 1; ctx.fillStyle = alpha(PAL.ink, 0.4 * (1 - zu)); ctx.font = `600 ${Math.round(s * 0.4)}px Georgia, serif`; ctx.fillText('z', x + 0.5 * s + zu * s * 0.3, y - h - (0.4 + zu * 0.6) * s); }
}

// fantasy: a wizard who travels by flying porcelain teapot with fragrant steam glints
function drawTeapot(ctx, x, y, s, t, v) {
  const f = v.face, glaze = PAL.teal;
  const u = v.u ?? 0.5;
  const tilt = u < 0.16 ? -0.14 * f * (1 - u / 0.16) : u > 0.86 ? 0.12 * f * ((u - 0.86) / 0.14) : Math.sin(t * 2.2) * 0.035;
  // curling cream steam puffs + subtle tea-star glints drifting from the spout
  for (let i = 0; i < 5; i++) {
    const pu = (t * 0.55 + i / 5) % 1;
    const sx = x + f * (1.46 - pu * 1.85) * s, sy = y - (1.08 + pu * 1.05) * s;
    A.drawPuff(ctx, sx, sy, (0.14 + pu * 0.28) * s, (0.10 + pu * 0.19) * s, i % 2 ? PAL.cream : tint(PAL.gold, 0.6), 0.56 * (1 - pu));
    if (i % 2 === 0) eventGlint(ctx, sx, sy - 0.08 * s, Math.max(1.5, (0.22 - pu * 0.1) * s), PAL.gold, 0.72 * (1 - pu));
  }
  eventMotes(ctx, x - f * 0.7 * s, y - 0.45 * s, s, t, 4, PAL.gold, 0.55, 0.75, 0.65);
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(f * s, s);
  ctx.strokeStyle = material(ctx, glaze, -1.04, -0.80, 0.65);
  ctx.lineWidth = 0.16;
  ctx.beginPath(); ctx.ellipse(-0.93, -0.66, 0.33, 0.31, -0.16, 0, TAU); ctx.stroke();
  ctx.fillStyle = material(ctx, glaze, 1.02, -0.77, 0.63);
  ctx.beginPath(); ctx.moveTo(0.61, -0.60);
  ctx.bezierCurveTo(1.02, -0.67, 1.15, -0.64, 1.30, -1.04);
  ctx.quadraticCurveTo(1.39, -1.13, 1.53, -1.06);
  ctx.bezierCurveTo(1.44, -0.97, 1.43, -0.42, 0.77, -0.39);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(glaze, 0.43); ell(ctx, 1.43, -1.062, 0.097, 0.036, 0.10);
  // fluttering tea-bag tag hanging off spout
  const tagSw = Math.sin(t * 5.2) * 0.08;
  ctx.strokeStyle = PAL.cream; ctx.lineWidth = 0.028; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(1.35, -0.82); ctx.lineTo(1.46 + tagSw, -0.54); ctx.stroke();
  ctx.fillStyle = PAL.coral; ctx.fillRect(1.40 + tagSw, -0.54, 0.12, 0.14);
  // porcelain belly + crisp upper-left ceramic shine + gilded cream/gold band
  ctx.fillStyle = material(ctx, glaze, -0.12, -0.78, 1.16);
  ell(ctx, 0, -0.65, 0.96, 0.65);
  ctx.fillStyle = alpha('#fffcf2', 0.46); ell(ctx, -0.42, -0.92, 0.28, 0.11, -0.32);
  ctx.fillStyle = alpha(PAL.cream, 0.88);
  ctx.beginPath(); ctx.moveTo(-0.91, -0.75); ctx.quadraticCurveTo(0, -0.59, 0.91, -0.75);
  ctx.quadraticCurveTo(0.94, -0.71, 0.92, -0.62);
  ctx.quadraticCurveTo(0, -0.47, -0.92, -0.62); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 0.038;
  ctx.beginPath(); ctx.moveTo(-0.90, -0.76); ctx.quadraticCurveTo(0, -0.60, 0.90, -0.76); ctx.stroke();
  ctx.fillStyle = PAL.rose;
  for (const k of [-1, 0, 1]) ell(ctx, k * 0.45, -0.61 - 0.025 * k * k, 0.048, 0.034, k * 0.25);
  ctx.fillStyle = tint(glaze, 0.27); ell(ctx, -0.03, -1.211, 0.48, 0.11);
  ctx.fillStyle = PAL.gold; ctx.strokeStyle = PAL.gold; ctx.lineWidth = 0.032;
  ctx.beginPath(); ctx.ellipse(-0.03, -1.21, 0.46, 0.095, 0, 0, Math.PI); ctx.stroke();
  ctx.fillStyle = shade(glaze, 0.43); ell(ctx, -0.03, -1.218, 0.35, 0.067);
  ctx.restore();
  A.drawPerson(ctx, x - f * 0.06 * s, y - 1.24 * s, s * 0.82, v.st.p, t);
  ctx.fillStyle = tint(glaze, 0.30);
  ctx.beginPath(); ctx.ellipse(x - f * 0.03 * s, y - 1.20 * s, 0.46 * s, 0.095 * s, 0, 0, Math.PI); ctx.fill();
  // glint on wizard's hat star & teapot belly highlight
  eventGlint(ctx, x - f * 0.42 * s, y - 0.92 * s, Math.max(2.0, 0.22 * s), '#fffaf0', 0.65 + 0.3 * Math.sin(t * 4.5));
  eventGlint(ctx, x + f * 0.04 * s, y - 2.38 * s, Math.max(1.8, 0.18 * s), PAL.gold, 0.55 + 0.35 * Math.sin(t * 3.8 + 1));
}

// modern: a courier on a scooter, looking for an address
function drawScooter(ctx, x, y, s, t, v) {
  const f = v.face, X = (u) => x + f * u * s;
  shadow(ctx, x, y, s * 1.1);
  const p = v.st.p; p.facing = v.st.look ? -f : f;
  A.drawPerson(ctx, X(-0.1), y - 0.42 * s, s * 0.9, p, t);
  ctx.fillStyle = PAL.mustard; rr(ctx, Math.min(X(-1.0), X(-0.35)), y - 1.25 * s, 0.65 * s, 0.6 * s, 0.08 * s);
  ctx.fillStyle = tint(PAL.mustard, 0.4); ctx.fillRect(Math.min(X(-1.0), X(-0.35)), y - 1.0 * s, 0.65 * s, 0.08 * s);
  ctx.fillStyle = panelWash(ctx, PAL.teal, x - s, y - 0.66 * s, x + s, y - 0.25 * s);
  rr(ctx, Math.min(X(-0.75), X(0.55)), y - 0.60 * s, 1.31 * s, 0.30 * s, 0.125 * s);
  line(ctx, [[X(0.55), y - 0.45 * s], [X(0.75), y - 1.35 * s]], PAL.teal, s * 0.14);
  line(ctx, [[X(0.6), y - 1.35 * s], [X(0.95), y - 1.38 * s]], PAL.ink, s * 0.07);
  ctx.fillStyle = PAL.gold; circ(ctx, X(0.82), y - 1.1 * s, 0.08 * s);
  wheel(ctx, X(-0.6), y - 0.22 * s, 0.22 * s, v.x * 3); wheel(ctx, X(0.75), y - 0.22 * s, 0.22 * s, v.x * 3);
}

// fantasy: a little naga in the duck pond, with a duck that likes riding on its head
const POND = { x: 5.2, z: -4.6, rx: 3.0, rz: 1.25 };
function drawNagaHead(ctx, x, y, waterY, s, body) {
  const cool = shade(body, 0.29), light = tint(body, 0.50);
  ctx.save();
  ctx.strokeStyle = material(ctx, body, x, y + 0.19 * s, 0.63 * s);
  ctx.lineWidth = s * 0.38; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 0.17 * s, waterY - s * 0.09);
  ctx.quadraticCurveTo(x - 0.09 * s, (waterY + y) * 0.5, x, y + 0.11 * s); ctx.stroke();
  ctx.fillStyle = material(ctx, mixHex(PAL.rose, body, 0.20), x + 0.17 * s, y - 0.22 * s, 0.35 * s);
  for (const k of [-1, 0, 1]) ell(ctx, x + (0.21 + 0.046 * (1 - Math.abs(k))) * s,
    y + (k * 0.124 - 0.06) * s, 0.21 * s, 0.071 * s, -0.53 + k * 0.41);
  ctx.fillStyle = material(ctx, body, x - 0.15 * s, y - 0.04 * s, 0.48 * s);
  ell(ctx, x - 0.09 * s, y, 0.37 * s, 0.275 * s, -0.16);
  ctx.fillStyle = light; ell(ctx, x - 0.294 * s, y + 0.086 * s, 0.198 * s, 0.118 * s, -0.19);
  ctx.fillStyle = PAL.cream; circ(ctx, x - 0.195 * s, y - 0.066 * s, 0.085 * s);
  ctx.fillStyle = PAL.ink; circ(ctx, x - 0.222 * s, y - 0.067 * s, 0.043 * s);
  ctx.fillStyle = cool; circ(ctx, x - 0.404 * s, y + 0.042 * s, 0.028 * s);
  ctx.restore();
}

function drawNagaCoil(ctx, x, y, height, s, body) {
  ctx.fillStyle = material(ctx, body, x - 0.07 * s, y - height * 0.31, 0.49 * s);
  ctx.beginPath(); ctx.ellipse(x, y, 0.36 * s, height, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = alpha(tint(body, 0.6), 0.55);
  ell(ctx, x - 0.09 * s, y - height * 0.64, 0.112 * s, height * 0.21, -0.24);
}

function drawSerpentAt(ctx, t, u, light) {
  const body = mixHex(PAL.teal, PAL.sage, 0.4);
  const up = clamp(Math.min(u / 0.12, (1 - u) / 0.1));
  const s = cam.ks * 0.95;
  const ox = Math.sin(t * 0.25) * 1.1;
  for (let i = 3; i >= 0; i--) {
    const x = POND.x + ox + (i - 1.5) * 0.85, q = P(x, POND.z + 0.2, 0);
    const hh = (0.28 + 0.12 * Math.sin(t * 1.6 + i)) * up * s;
    ctx.strokeStyle = alpha(PAL.cream, 0.47 * up); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(q[0], q[1] + 0.024 * s, 0.45 * s, 0.12 * s, 0, 0, TAU); ctx.stroke();
    if (i > 0 && hh > 0.01) drawNagaCoil(ctx, q[0], q[1], hh, s, body);
  }
  if (up <= 0.2) return;
  const hq = P(POND.x + ox - 1.6, POND.z + 0.2, 0), hy = hq[1] - (0.9 * up) * s;
  drawNagaHead(ctx, hq[0], hy, hq[1], s, body);
  ctx.fillStyle = material(ctx, PAL.cream, hq[0] - 0.13 * s, hy - 0.39 * s, 0.23 * s);
  ell(ctx, hq[0] - 0.05 * s, hy - 0.38 * s, 0.22 * s, 0.12 * s);
  circ(ctx, hq[0] - 0.20 * s, hy - 0.49 * s, 0.1 * s);
  ctx.fillStyle = PAL.ember; ell(ctx, hq[0] - 0.30 * s, hy - 0.47 * s, 0.076 * s, 0.035 * s, 0.06);
  ctx.fillStyle = PAL.ink; circ(ctx, hq[0] - 0.232 * s, hy - 0.506 * s, 0.018 * s);
}

// retro: a wind-up tin pup that came to meet the cat
function drawTinPupAt(ctx, x, y, s, t, f, moving, sitting) {
  const tin = mixHex(PAL.stone, PAL.sky, 0.25), dark = shade(tin, 0.25);
  const hop = moving ? Math.abs(Math.sin(t * 10)) * 0.06 * s : 0;
  shadow(ctx, x, y, s * 0.55);
  y -= hop;
  ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1, 0.1 * s);
  for (const [lx, ph] of [[-0.3, 0], [-0.15, 1], [0.2, 1], [0.33, 0]]) { const sw = moving ? Math.sin(t * 10 + ph * Math.PI) * 0.08 * s : 0; ctx.beginPath(); ctx.moveTo(x + f * lx * s, y - 0.32 * s); ctx.lineTo(x + f * lx * s + sw, y - (sitting && lx < 0 ? 0.12 : 0) * s); ctx.stroke(); }
  ctx.fillStyle = panelWash(ctx, tin, x - 0.45 * s, y - 0.63 * s, x + 0.45 * s, y - 0.25 * s);
  rr(ctx, x - 0.45 * s, y - (sitting ? 0.62 : 0.6) * s, 0.9 * s, 0.34 * s, 0.14 * s);
  ctx.fillStyle = dark; for (const k of [-0.25, 0, 0.25]) circ(ctx, x + k * s, y - 0.43 * s, 0.025 * s + 0.4);
  // tail spring
  ctx.beginPath(); for (let i = 0; i < 5; i++) ctx.lineTo(x - f * (0.45 + i * 0.05) * s, y - (0.5 + i * 0.06) * s + (i % 2 ? 0.04 : -0.04) * s); ctx.stroke();
  // head with a flap ear
  const hx = x + f * 0.45 * s, hy = y - 0.78 * s;
  ctx.fillStyle = material(ctx, tin, hx, hy, 0.25 * s); rr(ctx, hx - 0.2 * s, hy - 0.18 * s, 0.4 * s, 0.34 * s, 0.1 * s);
  ctx.fillStyle = PAL.coral; ell(ctx, hx - f * 0.12 * s, hy - 0.05 * s, 0.07 * s, 0.16 * s, f * 0.3 + Math.sin(t * 6) * 0.15);
  ctx.fillStyle = PAL.ink; circ(ctx, hx + f * 0.07 * s, hy - 0.05 * s, 0.035 * s + 0.3); circ(ctx, hx + f * 0.22 * s, hy + 0.04 * s, 0.04 * s + 0.3);
  // the wind-up key turns
  const kx = x - f * 0.05 * s, ky = y - 0.68 * s, c = Math.cos(t * (moving ? 6 : 1.5));
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = Math.max(1, 0.07 * s);
  ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(kx, ky - 0.2 * s); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(kx - 0.12 * s * c, ky - 0.24 * s, 0.11 * s * Math.abs(c) + 0.5, 0.07 * s, 0, 0, TAU); ctx.ellipse(kx + 0.12 * s * c, ky - 0.24 * s, 0.11 * s * Math.abs(c) + 0.5, 0.07 * s, 0, 0, TAU); ctx.stroke();
}

// ---- 10 new original visitors ----
function drawPainter(ctx, x, y, s, t, v) {
  const f = v.face, p = v.st.p;
  p.facing = f; p.moving = v.moving; p.phase = v.x * 3;
  A.drawPerson(ctx, x - f * 0.45 * s, y, s, p, t);
  if (!v.moving) {
    const ex = x + f * 0.45 * s;
    line(ctx, [[ex, y - 1.32 * s], [ex - 0.28 * s, y]], PAL.woodDark, 0.065 * s);
    line(ctx, [[ex, y - 1.32 * s], [ex + 0.28 * s, y]], PAL.wood2, 0.065 * s);
    ctx.fillStyle = panelWash(ctx, PAL.cream, ex - 0.34 * s, y - 1.15 * s, ex + 0.34 * s, y - 0.6 * s);
    rr(ctx, ex - 0.34 * s, y - 1.15 * s, 0.68 * s, 0.55 * s, 0.04 * s);
    ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = Math.max(1, 0.045 * s); ctx.stroke();
    // miniature painted landscape inside easel frame
    ctx.fillStyle = PAL.sky; ctx.fillRect(ex - 0.26 * s, y - 1.08 * s, 0.52 * s, 0.26 * s);
    ctx.fillStyle = PAL.sage; ctx.fillRect(ex - 0.26 * s, y - 0.84 * s, 0.52 * s, 0.16 * s);
    ctx.fillStyle = PAL.rose; circ(ctx, ex - 0.08 * s, y - 0.92 * s, 0.09 * s);
    // held oval palette with bright pigment dabs
    const px = x - f * 0.18 * s, py = y - 0.72 * s;
    ctx.fillStyle = PAL.wood; ell(ctx, px, py, 0.16 * s, 0.10 * s, 0.25);
    ctx.fillStyle = PAL.teal; circ(ctx, px - 0.06 * s, py - 0.02 * s, 0.03 * s);
    ctx.fillStyle = PAL.coral; circ(ctx, px + 0.05 * s, py - 0.03 * s, 0.03 * s);
  }
}
function drawBotanist(ctx, x, y, s, t, v) {
  const f = v.face, p = v.st.p;
  p.facing = f; p.moving = v.moving; p.phase = v.x * 3;
  A.drawPerson(ctx, x, y, s, p, t);
  const tx = x + f * 0.56 * s, ty = y - (1.05 + Math.sin(t * 2) * 0.07) * s;
  ctx.fillStyle = PAL.goldDark; rr(ctx, tx - 0.13 * s, ty + 0.20 * s, 0.26 * s, 0.08 * s, 0.03 * s);
  const glass = ctx.createRadialGradient(tx - 0.1 * s, ty - 0.1 * s, 0.02 * s, tx, ty, 0.3 * s);
  glass.addColorStop(0, alpha('#ffffff', 0.45)); glass.addColorStop(0.6, alpha(PAL.sky, 0.34)); glass.addColorStop(1, alpha(PAL.teal, 0.42));
  ctx.fillStyle = glass; circ(ctx, tx, ty, 0.28 * s);
  ctx.strokeStyle = alpha(PAL.cream, 0.88); ctx.lineWidth = Math.max(1, 0.035 * s); ctx.stroke();
  ctx.fillStyle = PAL.moss; ell(ctx, tx, ty + 0.12 * s, 0.17 * s, 0.07 * s);
  ctx.fillStyle = PAL.sage; ell(ctx, tx - 0.05 * s, ty - 0.01 * s, 0.06 * s, 0.11 * s, -0.35);
  ctx.fillStyle = PAL.blossom; circ(ctx, tx + 0.07 * s, ty - 0.04 * s, 0.07 * s);
  ctx.fillStyle = alpha('#ffffff', 0.65); ell(ctx, tx - 0.12 * s, ty - 0.13 * s, 0.07 * s, 0.035 * s, -0.6);
  eventGlint(ctx, tx + 0.14 * s, ty - 0.16 * s, Math.max(1.5, 0.14 * s), PAL.cream, 0.45 + 0.35 * Math.sin(t * 3.5));
}
function drawHorologist(ctx, x, y, s, t, v) {
  const f = v.face, p = v.st.p;
  p.facing = f; p.moving = v.moving; p.phase = v.x * 2.8;
  A.drawPerson(ctx, x - f * 0.4 * s, y, s, p, t);
  const wx = x + f * 0.48 * s, wy = y - 0.78 * s;
  ctx.fillStyle = panelWash(ctx, PAL.wood2, wx - 0.34 * s, y - 0.78 * s, wx + 0.34 * s, y - 0.2 * s);
  rr(ctx, wx - 0.32 * s, y - 0.72 * s, 0.64 * s, 0.48 * s, 0.08 * s);
  wheel(ctx, wx - 0.22 * s, y - 0.22 * s, 0.22 * s, v.x * 2);
  wheel(ctx, wx + 0.22 * s, y - 0.22 * s, 0.22 * s, v.x * 2);
  // swinging brass pendulum inside cabinet
  const pa = Math.sin(t * 3.2) * 0.25;
  line(ctx, [[wx, y - 0.56 * s], [wx + Math.sin(pa) * 0.22 * s, y - 0.32 * s]], PAL.goldDark, 0.03 * s);
  ctx.fillStyle = PAL.gold; circ(ctx, wx + Math.sin(pa) * 0.22 * s, y - 0.32 * s, 0.055 * s);
  ctx.fillStyle = material(ctx, PAL.gold, wx, wy, 0.4 * s); circ(ctx, wx, wy, 0.35 * s);
  ctx.fillStyle = PAL.cream; circ(ctx, wx, wy, 0.26 * s);
  const a = t * 1.8;
  line(ctx, [[wx, wy], [wx + Math.cos(a) * 0.19 * s, wy + Math.sin(a) * 0.19 * s]], PAL.ink, 0.04 * s);
  line(ctx, [[wx, wy], [wx + Math.cos(a * 0.12) * 0.13 * s, wy + Math.sin(a * 0.12) * 0.13 * s]], PAL.coral, 0.035 * s);
  eventGlint(ctx, wx - 0.22 * s, wy - 0.22 * s, Math.max(1.5, 0.14 * s), '#fffaf0', 0.55 + 0.3 * Math.sin(t * 3.1));
}
function drawTeaMonk(ctx, x, y, s, t, v) {
  const f = v.face, p = v.st.p;
  p.facing = f; p.moving = v.moving; p.phase = v.x * 2.5;
  A.drawPerson(ctx, x, y, s, p, t);
  // layered woven bamboo kasa hat with underside rim shadow + brass kettle
  const hy = y - 1.24 * s;
  ctx.fillStyle = shade(PAL.wheat, 0.32); ell(ctx, x, hy + 0.08 * s, 0.44 * s, 0.07 * s);
  ctx.fillStyle = panelWash(ctx, PAL.wheat, x - 0.44 * s, hy - 0.28 * s, x + 0.44 * s, hy + 0.08 * s);
  ctx.beginPath(); ctx.moveTo(x - 0.45 * s, hy + 0.08 * s); ctx.quadraticCurveTo(x, hy - 0.32 * s, x + 0.45 * s, hy + 0.08 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = alpha(PAL.woodDark, 0.4); ctx.lineWidth = Math.max(0.8, 0.02 * s); ctx.stroke();
  const kx = x + f * 0.38 * s, ky = y - 0.62 * s;
  ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = Math.max(1, 0.03 * s);
  ctx.beginPath(); ctx.arc(kx, ky - 0.04 * s, 0.15 * s, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = material(ctx, PAL.coral, kx, ky, 0.18 * s); circ(ctx, kx, ky, 0.15 * s);
  ctx.fillStyle = PAL.coral; ctx.beginPath(); ctx.moveTo(kx + f * 0.12 * s, ky); ctx.lineTo(kx + f * 0.22 * s, ky - 0.1 * s); ctx.lineTo(kx + f * 0.16 * s, ky + 0.04 * s); ctx.fill();
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.6 + i / 3) % 1;
    ctx.fillStyle = alpha(PAL.cream, (1 - u) * 0.65); circ(ctx, kx + Math.sin(u * 6 + i) * 0.05 * s, y - (0.8 + u * 0.55) * s, (0.05 + u * 0.06) * s);
  }
}
function drawVinylFox(ctx, x, y, s, t, v) {
  const f = v.face, bob = Math.sin(t * 5) * 0.04 * s;
  shadow(ctx, x, y, s * 0.65);
  // bushy shaded fox tail with cream tip
  ctx.fillStyle = material(ctx, PAL.coral, x - f * 0.36 * s, y - 0.44 * s + bob, 0.36 * s);
  ell(ctx, x - f * 0.36 * s, y - 0.42 * s + bob, 0.33 * s, 0.15 * s, f * 0.5);
  ctx.fillStyle = material(ctx, PAL.cream, x - f * 0.58 * s, y - 0.52 * s + bob, 0.12 * s);
  circ(ctx, x - f * 0.59 * s, y - 0.52 * s + bob, 0.095 * s);
  // hoodie body with shaded fold, front pocket & sneakers
  const step = v.moving ? Math.sin(t * 8) * 0.07 * s : 0;
  for (const [lx, off] of [[-0.10, step], [0.10, -step]]) {
    line(ctx, [[x + lx * s, y - 0.34 * s], [x + lx * s + off, y - 0.04 * s]], PAL.ink, 0.095 * s);
    ctx.fillStyle = PAL.cream; ell(ctx, x + (lx + f * 0.03) * s + off, y - 0.03 * s, 0.075 * s, 0.04 * s);
  }
  ctx.fillStyle = panelWash(ctx, PAL.teal, x - 0.24 * s, y - 0.86 * s + bob, x + 0.24 * s, y - 0.30 * s);
  rr(ctx, x - 0.24 * s, y - 0.86 * s + bob, 0.48 * s, 0.56 * s, 0.13 * s);
  ctx.fillStyle = shade(PAL.teal, 0.24); rr(ctx, x - 0.14 * s, y - 0.50 * s + bob, 0.28 * s, 0.15 * s, 0.05 * s);
  // sculpted fox head, pale muzzle cheeks, dark expressive eyes & retro headphones
  const hx = x, hy = y - 1.06 * s + bob;
  ctx.fillStyle = material(ctx, PAL.coral, hx, hy, 0.28 * s); circ(ctx, hx, hy, 0.23 * s);
  for (const sx of [-1, 1]) {
    ctx.fillStyle = PAL.coral;
    ctx.beginPath(); ctx.moveTo(hx + sx * 0.17 * s, hy - 0.1 * s); ctx.lineTo(hx + sx * 0.25 * s, hy - 0.38 * s); ctx.lineTo(hx + sx * 0.03 * s, hy - 0.21 * s); ctx.fill();
    ctx.fillStyle = PAL.cream;
    ctx.beginPath(); ctx.moveTo(hx + sx * 0.16 * s, hy - 0.16 * s); ctx.lineTo(hx + sx * 0.21 * s, hy - 0.31 * s); ctx.lineTo(hx + sx * 0.09 * s, hy - 0.21 * s); ctx.fill();
  }
  ctx.fillStyle = PAL.cream; ell(ctx, hx + f * 0.07 * s, hy + 0.08 * s, 0.16 * s, 0.10 * s);
  ctx.fillStyle = PAL.ink; circ(ctx, hx + f * 0.18 * s, hy + 0.05 * s, 0.032 * s);
  circ(ctx, hx + f * 0.08 * s, hy - 0.02 * s, 0.028 * s); circ(ctx, hx - f * 0.04 * s, hy - 0.02 * s, 0.028 * s);
  ctx.strokeStyle = PAL.cream; ctx.lineWidth = Math.max(1.4, 0.065 * s); ctx.beginPath(); ctx.arc(hx, hy - 0.02 * s, 0.24 * s, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = material(ctx, PAL.gold, hx - 0.23 * s, hy, 0.11 * s); circ(ctx, hx - 0.23 * s, hy, 0.085 * s);
  ctx.fillStyle = material(ctx, PAL.gold, hx + 0.23 * s, hy, 0.11 * s); circ(ctx, hx + 0.23 * s, hy, 0.085 * s);
  const u = (t * 0.55) % 1;
  musicNote(ctx, x + 0.36 * s, y - (1.2 + u * 0.85) * s, 0.14 * s, alpha(PAL.lavender, 1 - u));
  eventGlint(ctx, hx + f * 0.24 * s, hy - 0.06 * s, Math.max(1.5, 0.12 * s), '#fffaf0', 0.4 + 0.35 * Math.sin(t * 5));
}
function drawStargazer(ctx, x, y, s, t, v) {
  const f = v.face, p = v.st.p;
  const u = v.u ?? 0.5;
  // Memorable reveal: smooth opening while paused in the square (u in 0.28..0.74) or full open in still/portrait
  const reveal = v.moving ? 0 : smooth(clamp((u - 0.28) / 0.05)) * smooth(clamp((0.74 - u) / 0.04));
  const indigo = shade(mixHex(PAL.lavender, PAL.ink, 0.52), 0.18);
  const starGold = tint(PAL.gold, 0.18);
  // trailing starlight dust motes behind her cloak as she walks in or reveals
  eventMotes(ctx, x - f * 0.25 * s, y - 0.45 * s, s, t, reveal > 0.2 ? 6 : 3, starGold, reveal > 0.2 ? 0.95 : 0.45, reveal > 0.2 ? 1.85 : 0.95, 0.72);
  // draw celestial midnight cape behind her silhouette
  ctx.save();
  const sw = v.moving ? Math.sin(v.x * 3) * 0.07 * s : Math.sin(t * 1.8) * 0.03 * s;
  ctx.fillStyle = panelWash(ctx, indigo, x - 0.42 * s, y - 1.15 * s, x + 0.42 * s, y - 0.08 * s);
  ctx.beginPath();
  ctx.moveTo(x - 0.18 * s, y - 0.92 * s); ctx.lineTo(x + 0.18 * s, y - 0.92 * s);
  ctx.quadraticCurveTo(x + 0.42 * s - f * sw, y - 0.45 * s, x + 0.36 * s - f * sw, y - 0.08 * s);
  ctx.quadraticCurveTo(x, y - 0.04 * s, x - 0.36 * s - f * sw, y - 0.08 * s);
  ctx.quadraticCurveTo(x - 0.42 * s - f * sw, y - 0.45 * s, x - 0.18 * s, y - 0.92 * s);
  ctx.fill();
  ctx.strokeStyle = alpha(starGold, 0.85); ctx.lineWidth = Math.max(0.9, 0.03 * s);
  ctx.beginPath(); ctx.moveTo(x - 0.32 * s - f * sw, y - 0.11 * s); ctx.quadraticCurveTo(x, y - 0.06 * s, x + 0.32 * s - f * sw, y - 0.11 * s); ctx.stroke();
  ctx.restore();

  p.facing = f; p.moving = v.moving; p.phase = v.x * 2.5;
  A.drawPerson(ctx, x, y, s, p, t);
  // golden celestial collar clasp + brass spectacles glint
  ctx.fillStyle = starGold; circ(ctx, x, y - 0.85 * s, 0.055 * s);
  // brass astrolabe staff held in front
  const sx = x + f * 0.38 * s;
  line(ctx, [[sx, y - 0.02 * s], [sx + f * 0.06 * s, y - 1.46 * s]], PAL.woodDark, 0.055 * s);
  ctx.fillStyle = material(ctx, starGold, sx + f * 0.06 * s, y - 1.50 * s, 0.14 * s);
  circ(ctx, sx + f * 0.06 * s, y - 1.50 * s, 0.085 * s);

  // Unfurling overhead multi-ring Celestial Orrery during reveal (and portraits)
  const k = Math.max(0.22, reveal);
  const ox = lerp(sx + f * 0.1 * s, x + f * 0.16 * s, reveal);
  const oy = y - lerp(1.52, 1.92, reveal) * s + Math.sin(t * 2.1) * 0.05 * s;
  const rx = (0.34 + 0.56 * reveal) * s, ry = (0.11 + 0.20 * reveal) * s;
  ctx.save();
  ctx.translate(ox, oy);
  // delicate starlight halo behind the sun core
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 0.85);
  halo.addColorStop(0, alpha(starGold, 0.42 * k)); halo.addColorStop(0.5, alpha(PAL.lavender, 0.18 * k)); halo.addColorStop(1, alpha(PAL.lavender, 0));
  ctx.fillStyle = halo; circ(ctx, 0, 0, rx * 0.85);
  // outer tilted armillary brass ring
  ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = Math.max(1.1, 0.048 * s);
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, -0.32 + Math.sin(t * 0.7) * 0.08, 0, TAU); ctx.stroke();
  ctx.strokeStyle = alpha('#fff8dc', 0.85); ctx.lineWidth = Math.max(0.8, 0.022 * s);
  ctx.beginPath(); ctx.ellipse(0, -0.01 * s, rx, ry, -0.32 + Math.sin(t * 0.7) * 0.08, Math.PI * 0.9, Math.PI * 1.9); ctx.stroke();
  // counter-tilted inner celestial ring
  if (reveal > 0.15) {
    ctx.strokeStyle = alpha(starGold, 0.9 * reveal); ctx.lineWidth = Math.max(1.0, 0.036 * s);
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.74, ry * 0.88, 0.42 - Math.cos(t * 0.6) * 0.07, 0, TAU); ctx.stroke();
  }
  // golden sun center + orbiting jewel worlds
  ctx.fillStyle = material(ctx, starGold, 0, 0, 0.18 * s); circ(ctx, 0, 0, (0.09 + 0.06 * reveal) * s);
  const planets = [
    [rx, ry, -0.32, 1.35, 0.085, PAL.sky],
    [rx * 0.74, ry * 0.88, 0.42, -1.75, 0.072, PAL.rose],
    [rx * 0.48, ry * 0.55, -0.1, 2.4, 0.058, PAL.lavender],
  ];
  for (const [arx, ary, rot, spd, pr, col] of planets) {
    const a = t * spd + rot * 4, lx = Math.cos(a) * arx, ly = Math.sin(a) * ary;
    const px = lx * Math.cos(rot) - ly * Math.sin(rot), py = lx * Math.sin(rot) + ly * Math.cos(rot);
    ctx.fillStyle = material(ctx, col, px, py, pr * s * 1.5); circ(ctx, px, py, pr * (0.7 + 0.4 * reveal) * s);
  }
  // crisp 4-point daylight/night glints on sun core & crest
  eventGlint(ctx, 0, 0, Math.max(2.6, (0.28 + 0.16 * reveal) * s), '#fffaf0', 0.78 + 0.22 * Math.sin(t * 4.2));
  if (reveal > 0.35) {
    eventGlint(ctx, -rx * 0.68, -ry * 0.75, Math.max(1.8, 0.20 * s), starGold, (0.55 + 0.4 * Math.sin(t * 3.6 + 1.4)) * reveal);
    eventGlint(ctx, rx * 0.72, ry * 0.45, Math.max(1.8, 0.18 * s), PAL.sky, (0.5 + 0.4 * Math.cos(t * 3.1)) * reveal);
  }
  ctx.restore();
}
function drawBaker(ctx, x, y, s, t, v) {
  const f = v.face, p = v.st.p;
  p.facing = f; p.moving = v.moving; p.phase = v.x * 3;
  A.drawPerson(ctx, x - f * 0.4 * s, y, s, p, t);
  // puffy pleated chef toque with warm crown light
  const tx = x - f * 0.4 * s;
  ctx.fillStyle = PAL.cream; ctx.fillRect(tx - 0.16 * s, y - 1.32 * s, 0.32 * s, 0.12 * s);
  ctx.fillStyle = material(ctx, PAL.cream, tx - 0.04 * s, y - 1.46 * s, 0.28 * s);
  circ(ctx, tx - 0.09 * s, y - 1.43 * s, 0.13 * s); circ(ctx, tx + 0.09 * s, y - 1.43 * s, 0.13 * s); circ(ctx, tx, y - 1.49 * s, 0.15 * s);
  // oak & wicker bread cart with warm golden loaves & rising steam
  const cx = x + f * 0.46 * s;
  ctx.fillStyle = panelWash(ctx, PAL.wood, cx - 0.38 * s, y - 0.70 * s, cx + 0.38 * s, y - 0.24 * s);
  rr(ctx, cx - 0.38 * s, y - 0.70 * s, 0.76 * s, 0.44 * s, 0.06 * s);
  ctx.strokeStyle = alpha(PAL.woodDark, 0.5); ctx.lineWidth = Math.max(0.8, 0.025 * s);
  line(ctx, [[cx - 0.34 * s, y - 0.50 * s], [cx + 0.34 * s, y - 0.50 * s]], alpha(PAL.woodDark, 0.45), 0.025 * s);
  wheel(ctx, cx - 0.2 * s, y - 0.2 * s, 0.2 * s, v.x * 2); wheel(ctx, cx + 0.2 * s, y - 0.2 * s, 0.2 * s, v.x * 2);
  for (const [lx, rx] of [[-0.12, 0.19], [0.14, 0.17]]) {
    ctx.fillStyle = material(ctx, PAL.wheatHead, cx + lx * s, y - 0.75 * s, rx * 1.4 * s);
    ell(ctx, cx + lx * s, y - 0.73 * s, rx * s, 0.105 * s);
    ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = Math.max(0.8, 0.02 * s);
    line(ctx, [[cx + (lx - 0.05) * s, y - 0.78 * s], [cx + (lx + 0.05) * s, y - 0.71 * s]], PAL.goldDark, 0.02 * s);
  }
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.5 + i * 0.5) % 1;
    ctx.fillStyle = alpha(PAL.cream, (1 - u) * 0.55); circ(ctx, cx + Math.sin(u * 5 + i) * 0.06 * s, y - (0.9 + u * 0.45) * s, (0.045 + u * 0.05) * s);
  }
}
function drawOrigamiCrane(ctx, x, y, s, t, v) {
  const f = v.face, p = v.st.p;
  p.facing = f; p.moving = v.moving; p.phase = v.x * 2.5;
  A.drawPerson(ctx, x, y, s, p, t);
  for (let i = 0; i < 3; i++) {
    const a = t * 1.1 + i * (TAU / 3), wing = Math.sin(t * 6 + i * 2) * 0.061;
    const color = i === 0 ? PAL.cream : i === 1 ? PAL.blossom : PAL.sky;
    ctx.save(); ctx.translate(x + Math.cos(a) * 0.76 * s, y - (1.23 + Math.sin(a) * 0.25) * s);
    ctx.scale((Math.sin(a) < 0 ? 1 : -1) * s, s);
    ctx.fillStyle = shade(color, 0.24);
    ctx.beginPath(); ctx.moveTo(-0.19, 0.06); ctx.lineTo(-0.026, -0.029);
    ctx.lineTo(0.11, 0.02); ctx.lineTo(0.065, 0.096); ctx.closePath(); ctx.fill();
    ctx.fillStyle = material(ctx, color, 0.02, -0.06, 0.25);
    ctx.beginPath(); ctx.moveTo(-0.037, 0.024); ctx.lineTo(-0.13, -0.15 - wing);
    ctx.lineTo(0.054, -0.071); ctx.lineTo(0.125, -0.185 + wing);
    ctx.lineTo(0.133, 0.019); ctx.lineTo(0.059, 0.074); ctx.closePath(); ctx.fill();
    ctx.fillStyle = tint(color, 0.55);
    ctx.beginPath(); ctx.moveTo(0.068, 0.031); ctx.lineTo(0.133, -0.078);
    ctx.lineTo(0.182, -0.09); ctx.lineTo(0.228, -0.055); ctx.lineTo(0.174, -0.061);
    ctx.lineTo(0.144, 0.043); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawDiver(ctx, x, y, s, t, v) {
  const f = v.face, step = v.moving ? Math.sin(t * 5) : 0;
  shadow(ctx, x, y, s * 0.55);
  ctx.save(); ctx.translate(x, y); ctx.scale(f * s, s);
  const bob = -Math.abs(step) * 0.045;
  ctx.fillStyle = shade(PAL.wood, 0.25);
  rr(ctx, -0.35, -0.79 + bob, 0.24, 0.48, 0.105);
  ctx.fillStyle = PAL.goldDark; rr(ctx, -0.36, -0.66 + bob, 0.24, 0.06, 0.022);
  for (const side of [-1, 1]) {
    const dx = side * (0.11 + step * 0.08);
    ctx.fillStyle = material(ctx, PAL.woodDark, dx, -0.29, 0.38);
    rr(ctx, dx - 0.065, -0.38, 0.136, 0.34, 0.055);
    rr(ctx, dx - 0.08, -0.095, 0.195, 0.095, 0.045);
  }
  ctx.fillStyle = material(ctx, PAL.sage, -0.03, -0.61 + bob, 0.38);
  rr(ctx, -0.255, -0.84 + bob, 0.52, 0.55, 0.15);
  ctx.fillStyle = material(ctx, PAL.sage, 0.19, -0.54 + bob, 0.21);
  ell(ctx, 0.232, -0.47 + bob, 0.101, 0.19, -0.32 - step * 0.18);
  ctx.fillStyle = PAL.cream; rr(ctx, 0.015, -0.61 + bob, 0.156, 0.058, 0.023);
  const copper = mixHex(PAL.ember, PAL.gold, 0.42);
  ctx.fillStyle = shade(copper, 0.34); rr(ctx, -0.245, -0.902 + bob, 0.495, 0.124, 0.045);
  ctx.fillStyle = material(ctx, copper, -0.04, -1.076 + bob, 0.32);
  ell(ctx, 0, -1.064 + bob, 0.281, 0.253);
  ctx.fillStyle = shade(copper, 0.44); ell(ctx, 0.085, -1.069 + bob, 0.168, 0.155);
  const glass = mixHex(PAL.sky, PAL.teal, 0.43);
  ctx.fillStyle = material(ctx, glass, 0.080, -1.073 + bob, 0.15);
  ell(ctx, 0.093, -1.069 + bob, 0.125, 0.112);
  ctx.fillStyle = alpha(PAL.cream, 0.64); ell(ctx, 0.063, -1.121 + bob, 0.067, 0.021, -0.38);
  ctx.fillStyle = tint(copper, 0.48); circ(ctx, -0.181, -1.062 + bob, 0.026);
  ctx.restore();
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.41 + i * 0.5) % 1, r = (0.04 + u * 0.05) * s;
    ctx.strokeStyle = alpha(PAL.sky, 0.72 * (1 - u)); ctx.lineWidth = Math.max(0.85, s * 0.021);
    ctx.beginPath(); ctx.arc(x + f * 0.2 * s + Math.sin(t * 2.1 + i) * 0.07 * s, y - (1.25 + u * 0.57) * s, r, 0, TAU); ctx.stroke();
  }
}

function drawDroidCat(ctx, x, y, s, t, v) {
  shadow(ctx, x, y, s * 0.47, 0.14);
  ctx.save(); ctx.translate(x, y - (0.62 - Math.sin(t * 2.8) * 0.07) * s); ctx.scale(s, s);
  const shell = PAL.mint || PAL.sage, edge = shade(shell, 0.34);
  ctx.strokeStyle = edge; ctx.lineWidth = 0.069; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0.22, 0.15); ctx.quadraticCurveTo(0.55, 0.21, 0.49, -0.055); ctx.stroke();
  ctx.fillStyle = material(ctx, shell, -0.06, -0.26, 0.48);
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 0.26, -0.14);
    ctx.quadraticCurveTo(side * 0.34, -0.40, side * 0.265, -0.47);
    ctx.quadraticCurveTo(side * 0.20, -0.49, side * 0.053, -0.263); ctx.closePath(); ctx.fill();
    ctx.fillStyle = alpha(PAL.rose, 0.52);
    ell(ctx, side * 0.224, -0.351, 0.043, 0.091, side * 0.29);
    ctx.fillStyle = material(ctx, shell, -0.06, -0.26, 0.48);
  }
  rr(ctx, -0.315, -0.292, 0.63, 0.53, 0.175);
  ctx.fillStyle = material(ctx, mixHex(PAL.ink, PAL.teal, 0.43), -0.09, -0.09, 0.31);
  rr(ctx, -0.227, -0.174, 0.454, 0.252, 0.099);
  ctx.fillStyle = alpha(PAL.cream, 0.31); ell(ctx, -0.12, -0.126, 0.086, 0.022, -0.22);
  ctx.fillStyle = PAL.core;
  const blink = Math.sin(t * 1.39) > 0.987 ? 0.011 : 0.040;
  ell(ctx, -0.091, -0.046, 0.032, blink); ell(ctx, 0.091, -0.046, 0.032, blink);
  ctx.fillStyle = edge; rr(ctx, -0.16, 0.17, 0.32, 0.104, 0.049);
  ctx.fillStyle = PAL.sky; rr(ctx, -0.078, 0.211, 0.156, 0.038, 0.017);
  ctx.fillStyle = shade(PAL.rose, 0.12); circ(ctx, 0, -0.004, 0.026);
  if (v.st.greeted) { ctx.fillStyle = PAL.rose; heartPath(ctx, 0, -0.60, 0.12); ctx.fill(); }
  ctx.restore();
}

// walk in from beyond the gate, linger, and walk back out
function roadTrip(v, a, b, c, i = 0.28, o = 0.74, dz = -0.25) {
  const u = v.u;
  v.moving = u < i || u > o;
  v.x = u < i ? lerp(a, b, smooth(u / i)) : u > o ? lerp(b, c, smooth((u - o) / (1 - o))) : b;
  if (v.moving) v.face = (u < i ? b - a : c - b) >= 0 ? 1 : -1;
  v.z = roadZ(v.x) + dz; v.y = 0;
}
const dayTime = () => daylight() > 0.65;
const ERAS = ['fantasy', 'retro', 'modern', 'scifi'];
export const GUESTS = [
  { k: 'pixelKnight', era: 'retro', dur: 150, road: true, box: [0.8, 1.9], when: () => true,
    // it does not walk in: it builds up out of pixels in the square, paces about, then fades out
    path: (v) => { const d = Math.cos(v.u * 7); v.x = 30.8 + Math.sin(v.u * 7) * 1.3; v.moving = Math.abs(d) > 0.35 && v.u > 0.08 && v.u < 0.92; if (v.moving) v.face = d > 0 ? 1 : -1; v.z = roadZ(v.x) - 0.25; v.y = 0; },
    draw: drawPixelKnight },
  { k: 'icecream', era: 'modern', dur: 170, road: true, box: [1.8, 2.9], when: () => dayTime() && season() !== 3 && S.weather.rain < 0.3,
    init: (v) => { v.st.seller = person({ cloth: 'rose', hat: 'cap', capc: 'cream', skin: PAL.skin2, seed: 41 }); v.st.kids = [person({ cloth: 'mustard', h: 0.7, seed: 42, skin: PAL.skin3, role: 'child' }), person({ cloth: 'sky', h: 0.66, seed: 43, hair: '#a0704a', role: 'child' })]; },
    path: (v) => roadTrip(v, -5, 28.6, -5, 0.25, 0.78, -0.15), draw: drawIceCream },
  { k: 'tuktuk', era: 'modern', dur: 150, road: true, box: [1.5, 2.4], when: dayTime,
    init: (v) => { v.st.driver = person({ cloth: 'sky', skin: PAL.skin2, hair: '#2e2630', hat: 'cap', capc: 'teal', seed: 51 }); v.st.tourist = person({ cloth: 'coral', cloth2: 'cream', hat: 'straw', seed: 52, skin: PAL.skin }); v.st.cam = 0; },
    path: (v) => roadTrip(v, -5, 30.4, -5, 0.27, 0.72, -0.2),
    tick: (v) => {
      v.st.driver.facing = v.st.tourist.facing = v.face;
      v.st.cam = v.u > 0.42 && v.u < 0.6 ? 1 : 0;
      if (v.u > 0.5 && !v.st.shot) { v.st.shot = 1; G.shotReq = { x: v.x, z: v.z, by: 'tourist', flash: true }; }
    },
    draw: drawTuktuk },
  { k: 'saucer', era: 'scifi', dur: 120, air: true, box: [1.6, 1.0], when: () => isNight() && S.weather.cloud < 0.75,
    path: (v) => {
      const u = v.u, hx = 11.5, hz = -3.6;
      if (u < 0.2) { const k = easeOut(u / 0.2); v.x = lerp(40, hx, k); v.y = lerp(14, 5.4, k); }
      else if (u > 0.82) { const k = (u - 0.82) / 0.18; v.x = lerp(hx, hx - 10, k * k); v.y = lerp(5.4, 16, k * k); }
      else { v.x = hx + Math.sin(u * 30) * 0.3; v.y = 5.4 + Math.sin(u * 50) * 0.15; }
      v.z = hz; v.face = 1;
      const b = u > 0.3 && u < 0.7 ? 1 : 0; v.st.beam = lerp(v.st.beam || 0, b, 0.08);
      v.st.pump = u > 0.32 && u < 0.68 ? Math.sin(((u - 0.32) / 0.36) * Math.PI) : null;
    }, draw: drawSaucer, glow: PAL.core },
  { k: 'astronaut', era: 'scifi', dur: 140, air: true, box: [0.6, 2.0], when: () => S.weather.rain < 0.3,
    path: (v) => {
      const u = v.u, lx = 30.2, lz = -1.3;
      v.x = lx; v.z = lz; v.face = -1; v.moving = false;
      if (u < 0.3) { v.y = lerp(14, 0, easeOut(u / 0.3)); v.st.chute = 1; v.x = lx + Math.sin(u * 20) * 0.4; }
      else if (u > 0.82) { const k = (u - 0.82) / 0.18; v.y = k * k * 16; v.st.jet = 1; v.st.chute = 0; }
      else { v.y = 0; v.st.chute = clamp(1 - (u - 0.3) / 0.04); v.st.jet = 0; }
      v.st.flag = u > 0.42; v.st.wave = u > 0.5 && u < 0.72 ? 1 : 0;
    }, draw: drawAstronaut },
  { k: 'mecha', era: 'scifi', dur: 220, sc: 0.8, fit: 9.8, box: [2.4, 9.0], when: () => daylight() > 0.5,
    path: (v) => { v.x = lerp(110, -12, v.u); v.z = cam.view === 'side' ? 9.2 : 6.3; v.y = 0; v.face = -1; v.moving = true; }, draw: drawMecha },
  { k: 'bard', era: 'fantasy', dur: 170, road: true, box: [0.5, 1.4], when: () => S.day > 0.6 || S.day < 0.15,
    init: (v) => { v.st.p = person({ cloth: 'rose', cloth2: 'mustard', hat: 'cap', capc: 'teal', seed: 61, hair: '#7a4b3a' }); },
    path: (v) => roadTrip(v, -4, 28.8, -4, 0.3, 0.75, -1.0), draw: drawBard, glow: PAL.emberHot },
  { k: 'mimic', era: 'fantasy', dur: 160, box: [0.8, 1.0], when: () => true,
    path: (v) => { v.x = 53.8; v.z = -1.1; v.y = 0; v.face = 1; },
    draw: (ctx, x, y, s, t, v) => { ctx.globalAlpha *= fade(v.u, 0.05); drawMimicAt(ctx, x, y, s, t, v.st); } },
  { k: 'teapot', era: 'fantasy', dur: 120, air: true, box: [1.5, 2.7], when: () => daylight() > 0.4 && S.weather.rain < 0.5,
    init: (v) => { v.st.p = person({ cloth: 'lavender', cloth2: 'cream', hat: 'wizard', seed: 71, hair: '#e8e2da', skin: PAL.skin }); },
    path: (v) => {
      const u = v.u;
      v.x = lerp(108, -10, u); v.z = -0.8; v.face = -1; v.st.p.facing = -1;
      const ceiling = cam.view === 'side' ? clamp(cam.groundY / Math.max(1, cam.ks) - 3.2, 5.8, 10.4) : 6.6;
      const enter = u < 0.16 ? lerp(ceiling + 3.6, ceiling, easeOut(u / 0.16)) : u > 0.86 ? lerp(ceiling, ceiling + 4.0, Math.pow((u - 0.86) / 0.14, 2)) : ceiling;
      const dip = u > 0.38 && u < 0.74 ? -Math.sin(((u - 0.38) / 0.36) * Math.PI) * 0.9 : 0;
      v.y = enter + dip + Math.sin(u * 24) * 0.35;
    }, draw: drawTeapot, glow: PAL.gold },
  { k: 'scooter', era: 'modern', dur: 130, road: true, box: [1.0, 1.9], when: dayTime,
    init: (v) => { v.st.p = person({ cloth: 'teal', cloth2: 'mustard', hat: 'cap', capc: 'mustard', seed: 81, skin: PAL.skin3 }); },
    path: (v) => roadTrip(v, -5, 30.5, -5, 0.3, 0.7, -0.2),
    tick: (v) => {
      v.st.look = v.u > 0.4 && v.u < 0.62;
      if (v.u > 0.46 && !v.st.knocked) { v.st.knocked = 1; G.knockAt = { x: v.x, z: v.z, t: 0 }; sayAs(v, pick(tl('gq.scooter.knock'))); }
    }, draw: drawScooter },
  { k: 'serpent', era: 'fantasy', dur: 130, pond: true, box: [2.4, 1.6], when: () => !isNight() || S.weather.cloud < 0.8,
    path: (v) => { v.x = POND.x - 1.6; v.z = POND.z + 0.2; v.y = 0; v.face = -1; } },
  { k: 'tinPup', era: 'retro', dur: 160, road: true, box: [0.6, 1.0], when: () => true,
    init: (v) => { const c = lifeDebug.cat; v.st.stop = clamp(c.x + 0.9, 6, 60); },
    path: (v) => roadTrip(v, -4, v.st.stop, -4, 0.35, 0.8, -0.35),
    draw: (ctx, x, y, s, t, v) => drawTinPupAt(ctx, x, y, s * 0.95, t, v.face, v.moving, !v.moving) },
  { k: 'painter', era: 'modern', dur: 160, road: true, box: [1.1, 1.8], when: dayTime,
    init: (v) => { v.st.p = person({ cloth: 'peach', cloth2: 'cream', hat: 'kerchief', capc: 'coral', seed: 101, skin: PAL.skin }); },
    path: (v) => roadTrip(v, -5, 19.5, -5, 0.26, 0.74, -0.35), draw: drawPainter },
  { k: 'botanist', era: 'fantasy', dur: 165, road: true, box: [1.0, 1.8], when: () => S.weather.rain < 0.4,
    init: (v) => { v.st.p = person({ cloth: 'sage', cloth2: 'cream', hat: 'hood', seed: 102, skin: PAL.skin2 }); },
    path: (v) => roadTrip(v, -4, 15.2, -4, 0.28, 0.72, 0.25), draw: drawBotanist },
  { k: 'horologist', era: 'retro', dur: 155, road: true, box: [1.1, 1.8], when: () => true,
    init: (v) => { v.st.p = person({ cloth: 'plum', cloth2: 'gold', hat: 'cap', capc: 'stone2', seed: 103, hair: '#b8aa9f', skin: PAL.skin }); },
    path: (v) => roadTrip(v, -5, 29.4, -5, 0.27, 0.73, 0.15), draw: drawHorologist },
  { k: 'teaMonk', era: 'fantasy', dur: 160, road: true, box: [0.9, 1.9], when: () => daylight() > 0.35,
    init: (v) => { v.st.p = person({ cloth: 'cream', cloth2: 'wood2', hat: 'none', seed: 104, skin: PAL.skin3 }); },
    path: (v) => roadTrip(v, -4, 24.5, -4, 0.28, 0.72, -0.3), draw: drawTeaMonk },
  { k: 'vinylFox', era: 'retro', dur: 155, road: true, box: [0.9, 1.7], when: () => true,
    path: (v) => roadTrip(v, -4, 33.2, -4, 0.25, 0.75, 0.2), draw: drawVinylFox },
  { k: 'stargazer', era: 'scifi', dur: 165, road: true, box: [1.1, 2.3], when: () => isNight() || S.day > 0.65,
    init: (v) => { v.st.p = person({ cloth: 'lavender', cloth2: 'gold', hat: 'hood', seed: 106, skin: PAL.skin }); },
    path: (v) => roadTrip(v, -5, 21.8, -5, 0.28, 0.74, -0.35), draw: drawStargazer, glow: PAL.lavender },
  { k: 'baker', era: 'modern', dur: 160, road: true, box: [1.1, 1.9], when: dayTime,
    init: (v) => { v.st.p = person({ cloth: 'cream', cloth2: 'rose', hat: 'none', seed: 107, skin: PAL.skin2 }); },
    path: (v) => roadTrip(v, -5, 26.8, -5, 0.26, 0.74, 0.22), draw: drawBaker },
  { k: 'origamiCrane', era: 'fantasy', dur: 165, road: true, box: [1.2, 1.8], when: () => true,
    init: (v) => { v.st.p = person({ cloth: 'rose', cloth2: 'cream', hat: 'kerchief', capc: 'teal', seed: 108, skin: PAL.skin }); },
    path: (v) => roadTrip(v, -4, 17.8, -4, 0.28, 0.72, -0.3), draw: drawOrigamiCrane },
  { k: 'diver', era: 'retro', dur: 150, road: true, box: [0.9, 1.7], when: () => true,
    path: (v) => roadTrip(v, -4, 11.2, -4, 0.26, 0.74, -0.45), draw: drawDiver },
  { k: 'droidCat', era: 'scifi', dur: 150, road: true, box: [0.8, 1.6], when: () => true,
    path: (v) => roadTrip(v, -4, 35.4, -4, 0.24, 0.76, -0.2), draw: drawDroidCat, glow: PAL.core },
];
export const GUEST_KEYS = GUESTS.map((g) => g.k);
const E = Object.fromEntries(GUESTS.map((g) => [g.k, g]));
// each visitor leaves one keepsake (shown in the kingdom from then on)
export const KEEPS = {
  pixelKnight: 'pixelFlag', icecream: 'parasol', tuktuk: 'garland', saucer: 'cropCircle', astronaut: 'astroFlag', mecha: 'mechaTree',
  bard: 'bandstand', mimic: 'mimic', teapot: 'teacup', scooter: 'snowglobe', serpent: 'lilyLamps', tinPup: 'tinPup',
  painter: 'easel', botanist: 'terrarium', horologist: 'clockpost', teaMonk: 'teaPavilion', vinylFox: 'jukebox',
  stargazer: 'orrery', baker: 'breadOven', origamiCrane: 'craneTree', diver: 'anchorBell', droidCat: 'chargePad',
};
export const eraOfDay = () => ERAS[Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000) % 4];

// ------------------------------------------------------------------ guest records (saved)
export const rec = (k) => (S.guests[k] ||= { n: 0, met: 0, seen: 0 });
export const metCount = () => GUEST_KEYS.filter((k) => S.guests[k]?.met).length;
export const keepShown = (k) => S.guests[k]?.met && !(S.keepOff || {})[KEEPS[k]];

// ------------------------------------------------------------------ the scheduler
const V = { cur: null, next: 150, recent: [], force: null };
function sayAs(v, text) {
  // the visitor speaks in a little bubble at its own spot (villagers' bubbles need a villager)
  live.bubbles.push({ who: { x: v.x, z: v.z, h: ((E[v.k].box[1] + 0.3) * (E[v.k].sc || 1) + (v.y || 0)) / 1.9 }, text, t: 0, life: 4.5, pri: 1 });
}
function start(e) {
  const v = { k: e.k, u: 0, dur: e.dur, x: 0, z: 0, y: 0, face: -1, moving: true, st: { seed: Math.random() * 9 } };
  e.init?.(v);
  e.path(v, 0);
  V.cur = v;
  const r = rec(e.k);
  r.n++; r.seen ||= Date.now();
  V.recent = [e.k, ...V.recent].slice(0, 4);
  const focusGuest = () => {
    if (V.cur !== v) return;
    focusWorldTarget({ id: 'guest:' + e.k, anchor: () => [v.x, v.z, (v.y || 0) + 0.9], label: tr('g.' + e.k), desc: tr('focus.sg.guest.sub'), zoom: 2.25, half: [2.4, 1.8], rise: 2.2, alive: () => V.cur === v, ring: true, subject: 2.3 });
  };
  toast(tr('g.' + e.k + '.m'), 'moment', '', focusGuest);
  note('seen', e.k, 'g');
  suggestFocus({ id: 'guest:' + e.k, label: () => tr('focus.sg.guest'), sub: () => tr('focus.sg.guest.sub'), anchor: () => [v.x, v.z, (v.y || 0) + 0.9], zoom: 2.25, half: [2.4, 1.8], rise: 2.2, alive: () => V.cur === v, ttl: 20, ring: true, subject: 2.3 });
  // a returning visitor is recognised by the keepsake they left: it glows softly as they arrive
  if (keepShown(e.k)) setTimeout(() => { if (V.cur === v) pingKeepsake(KEEPS[e.k], { dur: 3.4, kind: 'locate', burstNow: false }); }, 1400);
  const folk = live.villagers.filter((p) => p.visible && p.role === 'townsfolk');
  const lines = tl('gv.' + e.k);
  if (folk.length && lines.length) setTimeout(() => say(pick(folk), pick(lines), 3.2, true), 2500);
}
// the market road must be clear of the caravan
const roadFree = () => !lifeDebug.M.caravan;
export function updateGuests(dt) {
  const rdt = dt * (live.atmK || 1);
  for (let i = KEEP_PINGS.length - 1; i >= 0; i--) {
    KEEP_PINGS[i].t += rdt;
    if (KEEP_PINGS[i].t >= KEEP_PINGS[i].dur) KEEP_PINGS.splice(i, 1);
  }
  const v = V.cur;
  if (v) {
    v.u += dt / v.dur;
    if (v.u >= 1) V.cur = null;
    else { const e = E[v.k]; e.path(v, dt); e.tick?.(v, dt); if (v.st.happy > 0) v.st.happy -= dt; }
  }
  // the quiet between visitors only counts down while nobody is visiting
  if (!V.cur) V.next -= dt * Math.sqrt(B.rare);
  if (V.cur || (V.next > 0 && !V.force)) return;
  const era = eraOfDay();
  let pool = GUESTS.filter((e) => e.when() && !V.recent.slice(0, 3).includes(e.k) && (!e.road || roadFree()));
  if (V.force) pool = [E[V.force]];
  V.force = null;
  if (!pool.length) { V.next = 40; return; }
  // the unmet are far likelier; today's era is a little likelier still
  const w = pool.map((e) => { const r = S.guests[e.k]; return (r?.met ? 1 : r?.n ? 2.5 : 5) * (e.era === era ? 1.8 : 1); });
  let x = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
  while (x > w[i] && i < w.length - 1) x -= w[i++];
  start(pool[i]);
  V.next = rand(420, 780);
}
export function currentGuest() { return V.cur; }

// greeting a visitor: the first time, it leaves its keepsake
export function greet(k) {
  const r = rec(k), first = !r.met;
  if (first) {
    r.met = Date.now();
    const kid = KEEPS[k];
    lastUnlockedKeep = kid;
    const goKeep = () => {
      focusWorldTarget({ id: 'keep:' + kid, anchor: () => { const sp = keepsakeSpot(kid); return sp ? [sp.x, sp.z, sp.y || 0.7] : [20, 0, 0.7]; }, label: tr('k.' + kid), desc: tr('kd.' + kid), zoom: 2.15 });
      pingKeepsake(kid, { dur: 6.5, kind: 'locate', burstNow: true });
    };
    pingKeepsake(kid, { dur: 7.0, kind: 'new', burstNow: true });
    toast(tr('t.keep', { who: tr('g.' + k), k: tr('k.' + kid) }), 'win', tr('kd.' + kid), goKeep);
    suggestFocus({ id: 'keep:' + kid, label: () => tr('focus.sg.keep', { k: tr('k.' + kid) }), sub: () => tr('focus.sg.keep.sub', { who: tr('g.' + k) }), anchor: () => { const sp = keepsakeSpot(kid); return sp ? [sp.x, sp.z, sp.y || 0.7] : [20, 0, 0.7]; }, zoom: 2.15, half: [2.2, 1.5], rise: 1.8, ttl: 26, pri: 2, onAccept: () => pingKeepsake(kid, { dur: 6.5, kind: 'locate', burstNow: true }) });
  }
  if (V.cur && V.cur.k === k) {
    V.cur.st.greeted = 1;
    if (k === 'mimic') V.cur.st.happy = 3;
    // gentle celebratory shimmer around the greeted friend
    burst(V.cur.x, V.cur.z, 1.2 + (V.cur.y || 0), 7, 'magic', PAL.gold);
    // a greeted visitor lingers a little longer
    if (!V.cur.st.stay) { V.cur.st.stay = 1; V.cur.dur *= 1.15; V.cur.u /= 1.15; }
  }
  const pool = tl('gq.' + k);
  const realm = S.realm || tr('realm.default');
  return { first, line: pick(pool).replace('{realm}', realm), visits: r.n };
}

// ------------------------------------------------------------------ keepsakes in the kingdom
// fixed homes, cleared of scenery at start-up so nothing overlaps them (kept safely on dry land <= 3.1)
const SPOT = {
  pixelFlag: [80.4, 2.9], parasol: [32.2, 1.55], astroFlag: [85.6, -1.9], mechaTree: [8.2, 3.0], bandstand: [12.6, -1.25],
  mimic: [19.7, 1.45], teacup: [54.2, 1.4], snowglobe: [9.4, 1.7], tinPup: [27.5, -0.95],
  easel: [16.2, 1.5], terrarium: [13.8, 2.6], clockpost: [29.8, 1.4], teaPavilion: [24.2, -1.7], jukebox: [33.8, 1.4],
  orrery: [22.2, 2.7], breadOven: [26.0, 1.7], craneTree: [17.8, -1.9], anchorBell: [10.8, -2.5], chargePad: [35.6, -1.3],
};
export const MOVABLE_KEEPS = Object.keys(SPOT);
const KEEP_OWNER = Object.fromEntries(Object.entries(KEEPS).map(([k, id]) => [id, k]));
// the statue walk: open meadow beside the road just outside the gate, clear of the barn, the pasture and the snowman spots
// (it used to stand right in front of the barn door). Statues are saved by order, so moving the plinths is save-safe.
export const STATUE_SPOTS = [[52.2, -6.0], [54.6, -6.0], [57.0, -6.0], [59.4, -6.0], [61.8, -6.0], [64.2, -6.0]];

export function keepShownById(id) {
  const owner = KEEP_OWNER[id];
  return !!(owner && keepShown(owner));
}

const KEEP_LIT = {};
export function keepsakeSpot(id) {
  if (id === 'cropCircle') return { x: 11.5, z: -3.8, y: 0.25, movable: false };
  if (id === 'lilyLamps') return { x: POND.x, z: POND.z, y: 0.25, movable: false };
  if (id === 'garland') return { x: 42.85, z: -1.45, y: 1.55, movable: false };
  const base = SPOT[id];
  if (!base) return null;
  const [sx0, sz0] = base;
  const lp = layoutPos('keep:' + id, sx0, sz0);
  let z = lp.z;
  if (S.loc !== 'vale') z = Math.min(z, topShoreZ(lp.x) - 0.55);
  const y = id === 'mechaTree' ? 1.4 : id === 'tinPup' ? 0.5 : 0.9;
  return { x: lp.x, z, y, movable: true };
}

const KEEP_PINGS = [];
let lastUnlockedKeep = null;
export function getLastUnlockedKeep() { return lastUnlockedKeep; }
export function clearLastUnlockedKeep() { lastUnlockedKeep = null; }
export function pingKeepsake(id, { dur = 5.8, kind = 'locate', burstNow = true } = {}) {
  if (!id || !keepsakeSpot(id)) return false;
  for (let i = KEEP_PINGS.length - 1; i >= 0; i--) {
    if (KEEP_PINGS[i].id === id) KEEP_PINGS.splice(i, 1);
  }
  KEEP_PINGS.push({ id, t: 0, dur, kind });
  if (burstNow) {
    const sp = keepsakeSpot(id);
    if (sp) burst(sp.x, sp.z, sp.y + 0.35, 10, 'spark', PAL.gold);
  }
  return true;
}

export function initGuests() {
  const spots = Object.values(SPOT).concat(STATUE_SPOTS);
  for (let i = decor.length - 1; i >= 0; i--) {
    const o = decor[i];
    if (o.grove || o.kind === 'lamp') continue;
    if (spots.some(([x, z]) => Math.hypot(o.x - x, (o.z - z) * 1.4) < (o.kind === 'tree' ? 1.6 : 1.1))) decor.splice(i, 1);
  }
  S.guests ||= {}; S.keepOff ||= {}; S.statues ||= []; S.letters ||= []; S.glass ||= {}; S.banner ||= {};
  registerKeepProvider({ ids: MOVABLE_KEEPS, spot: keepsakeSpot, shown: keepShownById });
}
function groundRing(ctx, x, z, R, col, w) {
  const c = Pc(x, z, 0), a = P(x + R, z, 0), ax = [a[0] - c[0], a[1] - c[1]];
  const b = P(x, z + R, 0), bx = [b[0] - c[0], b[1] - c[1]];
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, w);
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) { const th = (i / 32) * TAU, px = c[0] + ax[0] * Math.cos(th) + bx[0] * Math.sin(th), py = c[1] + ax[1] * Math.cos(th) + bx[1] * Math.sin(th); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  ctx.stroke();
}
export function drawKeepsake(id, ctx, x, y, s, t, night, light) {
  if (id === 'pixelFlag') {
    line(ctx, [[x, y], [x, y - 2.4 * s]], PAL.woodDark, s * 0.09);
    const px = Math.max(1, Math.round(s * 0.16)), fr = Math.floor(t * 2) % 2, cols = [PAL.coral, PAL.cream, PAL.teal];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { ctx.fillStyle = cols[(j + (i > 2 ? 1 : 0)) % 3]; ctx.fillRect(Math.round(x + i * px), Math.round(y - 2.4 * s + j * px + (i % 2 === fr ? px * 0.5 : 0)), px, px); }
  } else if (id === 'parasol') {
    ctx.fillStyle = PAL.wood; rr(ctx, x - 0.45 * s, y - 0.62 * s, 0.9 * s, 0.1 * s, 0.03 * s); ctx.fillRect(x - 0.05 * s, y - 0.6 * s, 0.1 * s, 0.6 * s);
    for (const k of [-0.75, 0.75]) { ctx.fillStyle = PAL.wood2; rr(ctx, x + k * s - 0.14 * s, y - 0.36 * s, 0.28 * s, 0.08 * s, 0.03 * s); ctx.fillRect(x + k * s - 0.03 * s, y - 0.32 * s, 0.06 * s, 0.32 * s); }
    line(ctx, [[x, y - 0.6 * s], [x, y - 2.0 * s]], PAL.cream, s * 0.06);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? PAL.cream : PAL.coral; ctx.beginPath(); ctx.moveTo(x, y - 2.25 * s); ctx.lineTo(x - 1.1 * s + i * 0.367 * s, y - 1.7 * s); ctx.lineTo(x - 1.1 * s + (i + 1) * 0.367 * s, y - 1.7 * s); ctx.fill(); }
    ctx.fillStyle = PAL.blossom; circ(ctx, x + 0.2 * s, y - 0.7 * s, 0.09 * s);
  } else if (id === 'astroFlag') drawAstroFlagAt(ctx, x, y, s, t);
  else if (id === 'mechaTree') {
    ctx.fillStyle = PAL.wood2; rr(ctx, x - 0.12 * s, y - 1.6 * s, 0.24 * s, 1.6 * s, 0.08 * s);
    const leaf = mixHex(PAL.teal, PAL.sky, 0.35);
    for (const [dx, dy, r] of [[-0.55, -2.0, 0.6], [0.5, -2.1, 0.62], [0, -2.6, 0.72], [0, -1.9, 0.55]]) { ctx.fillStyle = dx < 0 ? shade(leaf, 0.08) : leaf; circ(ctx, x + dx * s, y + dy * s, r * s); }
    ctx.fillStyle = alpha(PAL.core, 0.8); for (const [dx, dy] of [[-0.3, -2.4], [0.4, -2.0], [0.1, -2.9]]) circ(ctx, x + dx * s, y + dy * s, 0.07 * s);
    ctx.fillStyle = PAL.mustard; rr(ctx, x + 0.3 * s, y - 0.32 * s, 0.4 * s, 0.32 * s, 0.06 * s);
    if (night > 0.3) light(x, y - 2.3 * s, s * 1.6, PAL.core, night * 0.35);
  } else if (id === 'bandstand') {
    ctx.fillStyle = PAL.stone2; ell(ctx, x, y - 0.1 * s, 1.0 * s, 0.25 * s);
    ctx.fillStyle = PAL.stone; ctx.fillRect(x - 1.0 * s, y - 0.32 * s, 2.0 * s, 0.22 * s); ell(ctx, x, y - 0.32 * s, 1.0 * s, 0.25 * s);
    for (const k of [-0.85, -0.3, 0.3, 0.85]) line(ctx, [[x + k * s, y - 0.35 * s], [x + k * s, y - 1.55 * s]], PAL.cream, s * 0.08);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? PAL.cream : PAL.rose; ctx.beginPath(); ctx.moveTo(x, y - 2.3 * s); ctx.lineTo(x - 1.15 * s + i * 0.383 * s, y - 1.5 * s); ctx.lineTo(x - 1.15 * s + (i + 1) * 0.383 * s, y - 1.5 * s); ctx.fill(); }
    A.drawBanner(ctx, x, y - 2.3 * s, s * 0.5, t, PAL.teal, 0.6);
    // someone plays here most evenings
    if (S.day > 0.66 && S.day < 0.9) for (let i = 0; i < 2; i++) { const u = (t * 0.4 + i / 2) % 1; musicNote(ctx, x + (Math.sin(u * 5 + i) * 0.5) * s, y - (1.0 + u * 1.6) * s, s * 0.13, alpha(PAL.lavender, 0.8 * (1 - u))); }
    if (night > 0.3) light(x, y - 1.2 * s, s * 2, PAL.emberHot, night * 0.5);
  } else if (id === 'mimic') drawMimicAt(ctx, x, y, s * 0.85, t, { seed: 3, sleepy: true, happy: 0 });
  else if (id === 'teacup') {
    ctx.fillStyle = PAL.cream; ell(ctx, x, y - 0.08 * s, 0.95 * s, 0.2 * s);
    ctx.fillStyle = material(ctx, PAL.cream, x - 0.15 * s, y - 0.7 * s, 0.9 * s);
    ctx.beginPath(); ctx.moveTo(x - 0.75 * s, y - 1.1 * s); ctx.quadraticCurveTo(x - 0.7 * s, y - 0.12 * s, x, y - 0.15 * s); ctx.quadraticCurveTo(x + 0.7 * s, y - 0.12 * s, x + 0.75 * s, y - 1.1 * s); ctx.fill();
    ctx.fillStyle = PAL.rose; ctx.fillRect(x - 0.72 * s, y - 0.95 * s, 1.44 * s, 0.14 * s);
    ctx.strokeStyle = PAL.cream; ctx.lineWidth = Math.max(1.2, 0.12 * s); ctx.beginPath(); ctx.arc(x + 0.8 * s, y - 0.75 * s, 0.24 * s, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
    ctx.fillStyle = PAL.moss; ell(ctx, x, y - 1.1 * s, 0.72 * s, 0.14 * s);
    for (const [dx, dy, c] of [[-0.4, -1.3, 'blossom'], [0, -1.45, 'mustard'], [0.35, -1.28, 'rose'], [-0.12, -1.2, 'cream']]) { ctx.fillStyle = PAL[c]; circ(ctx, x + dx * s, y + dy * s, 0.14 * s); }
  } else if (id === 'snowglobe') {
    ctx.fillStyle = panelWash(ctx, PAL.wood, x - 0.42 * s, y - 0.32 * s, x + 0.42 * s, y); rr(ctx, x - 0.42 * s, y - 0.32 * s, 0.84 * s, 0.32 * s, 0.06 * s);
    const cx = x, cy = y - 0.85 * s, r = 0.55 * s;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
    ctx.fillStyle = alpha(tint(PAL.sky, 0.5), 0.55); ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    ctx.fillStyle = PAL.cream; ell(ctx, cx, cy + r * 0.75, r, r * 0.35);
    ctx.fillStyle = PAL.plaster; ctx.fillRect(cx - 0.16 * s, cy, 0.32 * s, 0.25 * s);
    ctx.fillStyle = PAL.roofRed; ctx.beginPath(); ctx.moveTo(cx - 0.22 * s, cy); ctx.lineTo(cx, cy - 0.2 * s); ctx.lineTo(cx + 0.22 * s, cy); ctx.fill();
    ctx.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) circ(ctx, cx + Math.sin(i * 2.3 + t * 0.4) * r * 0.7, cy - r + ((t * 0.15 + i / 7) % 1) * r * 1.8, 0.03 * s + 0.4);
    ctx.restore();
    ctx.strokeStyle = alpha('#ffffff', 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    ctx.fillStyle = alpha('#ffffff', 0.55); ell(ctx, cx - r * 0.4, cy - r * 0.45, r * 0.18, r * 0.1, -0.6);
  } else if (id === 'easel') {
    line(ctx, [[x, y - 1.3 * s], [x - 0.3 * s, y]], PAL.woodDark, 0.08 * s);
    line(ctx, [[x, y - 1.3 * s], [x + 0.3 * s, y]], PAL.wood2, 0.08 * s);
    ctx.fillStyle = panelWash(ctx, PAL.cream, x - 0.35 * s, y - 1.15 * s, x + 0.35 * s, y - 0.6 * s); rr(ctx, x - 0.35 * s, y - 1.15 * s, 0.7 * s, 0.55 * s, 0.04 * s);
    ctx.fillStyle = PAL.sky; rr(ctx, x - 0.28 * s, y - 1.08 * s, 0.56 * s, 0.3 * s, 0.02 * s);
    ctx.fillStyle = PAL.sage; rr(ctx, x - 0.28 * s, y - 0.82 * s, 0.56 * s, 0.15 * s, 0.02 * s);
  } else if (id === 'terrarium') {
    ctx.fillStyle = panelWash(ctx, PAL.wood, x - 0.32 * s, y - 0.25 * s, x + 0.32 * s, y); rr(ctx, x - 0.32 * s, y - 0.25 * s, 0.64 * s, 0.25 * s, 0.06 * s);
    ctx.fillStyle = alpha(PAL.sky, 0.45); circ(ctx, x, y - 0.7 * s, 0.45 * s);
    ctx.fillStyle = PAL.moss; ell(ctx, x, y - 0.46 * s, 0.36 * s, 0.12 * s);
    ctx.fillStyle = PAL.blossom; circ(ctx, x - 0.1 * s, y - 0.7 * s, 0.09 * s); circ(ctx, x + 0.12 * s, y - 0.65 * s, 0.07 * s);
    ctx.fillStyle = alpha('#ffffff', 0.5); ell(ctx, x - 0.16 * s, y - 0.88 * s, 0.11 * s, 0.05 * s, -0.5);
    if (night > 0.3) light(x, y - 0.7 * s, s * 1.4, PAL.sage, night * 0.4);
  } else if (id === 'clockpost') {
    ctx.fillStyle = PAL.ink; ctx.fillRect(x - 0.06 * s, y - 1.4 * s, 0.12 * s, 1.4 * s);
    ctx.fillStyle = material(ctx, PAL.gold, x, y - 1.65 * s, 0.4 * s); circ(ctx, x, y - 1.65 * s, 0.36 * s);
    ctx.fillStyle = PAL.cream; circ(ctx, x, y - 1.65 * s, 0.27 * s);
    const a = t * 0.8; line(ctx, [[x, y - 1.65 * s], [x + Math.cos(a) * 0.18 * s, y - 1.65 * s + Math.sin(a) * 0.18 * s]], PAL.ink, 0.04 * s);
  } else if (id === 'teaPavilion') {
    ctx.fillStyle = panelWash(ctx, PAL.wood, x - 0.45 * s, y - 0.4 * s, x + 0.45 * s, y); ctx.fillRect(x - 0.45 * s, y - 0.4 * s, 0.9 * s, 0.4 * s);
    ctx.fillStyle = material(ctx, PAL.coral, x, y - 0.54 * s, 0.2 * s); circ(ctx, x, y - 0.54 * s, 0.16 * s);
    for (let i = 0; i < 2; i++) { const u = (t * 0.45 + i * 0.5) % 1; ctx.fillStyle = alpha(PAL.cream, (1 - u) * 0.5); circ(ctx, x, y - (0.75 + u * 0.5) * s, 0.07 * s); }
  } else if (id === 'jukebox') {
    ctx.fillStyle = panelWash(ctx, PAL.teal, x - 0.36 * s, y - 1.15 * s, x + 0.36 * s, y); rr(ctx, x - 0.36 * s, y - 1.15 * s, 0.72 * s, 1.15 * s, [0.36 * s, 0.36 * s, 0.06 * s, 0.06 * s]);
    ctx.fillStyle = material(ctx, PAL.gold, x, y - 0.74 * s, 0.3 * s); rr(ctx, x - 0.22 * s, y - 0.95 * s, 0.44 * s, 0.42 * s, 0.2 * s);
    const u = (t * 0.5) % 1; musicNote(ctx, x + 0.3 * s, y - (1.0 + u * 0.7) * s, 0.12 * s, alpha(PAL.lavender, 1 - u));
  } else if (id === 'orrery') {
    ctx.fillStyle = panelWash(ctx, PAL.stone2, x - 0.1 * s, y - 0.75 * s, x + 0.1 * s, y); ctx.fillRect(x - 0.1 * s, y - 0.75 * s, 0.2 * s, 0.75 * s);
    ctx.fillStyle = material(ctx, PAL.gold, x, y - 0.95 * s, 0.2 * s); circ(ctx, x, y - 0.95 * s, 0.14 * s);
    const px = x + Math.cos(t * 1.1) * 0.42 * s, py = y - 0.95 * s + Math.sin(t * 1.1) * 0.14 * s;
    ctx.strokeStyle = alpha(PAL.gold, 0.75); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x, y - 0.95 * s, 0.42 * s, 0.14 * s, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = material(ctx, PAL.sky, px, py, 0.12 * s); circ(ctx, px, py, 0.08 * s);
    eventGlint(ctx, x, y - 0.95 * s, Math.max(1.5, 0.18 * s), '#fffaf0', 0.65);
  } else if (id === 'breadOven') {
    ctx.fillStyle = material(ctx, PAL.stone2, x, y - 0.45 * s, 0.65 * s); ctx.beginPath(); ctx.arc(x, y - 0.1 * s, 0.55 * s, Math.PI, 0); ctx.fill();
    ctx.fillStyle = PAL.emberHot; ctx.beginPath(); ctx.arc(x, y - 0.1 * s, 0.25 * s, Math.PI, 0); ctx.fill();
    if (night > 0.2) light(x, y - 0.25 * s, s * 1.4, PAL.emberHot, 0.45);
  } else if (id === 'craneTree') {
    line(ctx, [[x, y], [x, y - 1.35 * s]], PAL.wood2, 0.09 * s);
    line(ctx, [[x - 0.45 * s, y - 1.1 * s], [x + 0.45 * s, y - 1.1 * s]], PAL.wood2, 0.06 * s);
    for (const [dx, c] of [[-0.4, PAL.cream], [0, PAL.blossom], [0.4, PAL.sky]]) {
      const yy = y - 0.85 * s + Math.sin(t * 1.6 + dx * 4) * 0.05 * s;
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x + dx * s - 0.12 * s, yy); ctx.lineTo(x + dx * s, yy - 0.14 * s); ctx.lineTo(x + dx * s + 0.12 * s, yy); ctx.closePath(); ctx.fill();
    }
  } else if (id === 'anchorBell') {
    ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = Math.max(1, 0.08 * s);
    ctx.beginPath(); ctx.moveTo(x - 0.35 * s, y); ctx.lineTo(x - 0.35 * s, y - 1.3 * s); ctx.lineTo(x + 0.35 * s, y - 1.3 * s); ctx.lineTo(x + 0.35 * s, y); ctx.stroke();
    ctx.fillStyle = material(ctx, PAL.goldDark, x, y - 0.78 * s, 0.3 * s); ctx.beginPath(); ctx.arc(x, y - 0.9 * s, 0.22 * s, Math.PI, 0); ctx.lineTo(x + 0.26 * s, y - 0.65 * s); ctx.lineTo(x - 0.26 * s, y - 0.65 * s); ctx.closePath(); ctx.fill();
  } else if (id === 'chargePad') {
    ctx.fillStyle = PAL.stone2; ell(ctx, x, y - 0.08 * s, 0.55 * s, 0.16 * s);
    ctx.strokeStyle = alpha(PAL.core, 0.5 + 0.4 * Math.sin(t * 2.5)); ctx.lineWidth = Math.max(1.5, 0.08 * s);
    ctx.beginPath(); ctx.ellipse(x, y - 0.12 * s, 0.38 * s, 0.1 * s, 0, 0, TAU); ctx.stroke();
    if (night > 0.2) light(x, y - 0.15 * s, s * 1.2, PAL.core, 0.45);
  }
}
const STILL = { u: 0.5, face: 1, moving: false, st: {} };
function drawStarSparkle(ctx, x, y, r, col, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = alpha(col, a);
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r); ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.fill();
  ctx.restore();
}
function guestOcclusion(v, e, sc, x, z) {
  const y = e.pond ? 0 : v.y || 0;
  const modelScale = () => e.fit ? Math.min(sc, Math.max(4, Pc(x, z, y)[1] - 4) / (e.fit * cam.ks)) : sc;
  return { id: 'guest:' + v.k, key: v, figure: true,
    bounds: () => worldBox(x, z, Math.max(3.5, e.box[0] + 0.7) * sc, (e.box[1] + 2.5) * sc, Math.max(3, y + 1.5), y),
    frame: () => worldBox(x, z, e.box[0] * modelScale(), e.box[1] * modelScale(), 0.42 * sc, y) };
}
function keepsakeOcclusion(id, x, z, half = 2.3, rise = 3.0) {
  const key = 'keep:' + id;
  return { id: key, key, cover: 'whole', bounds: () => worldBox(x, z, half, rise, 1.1),
    frame: () => worldBox(x, z, half * 0.78, rise * 0.9, 0.38) };
}
export function collectGuests({ add, light, hit, isHover, hoverRing }, t, night) {
  const v = V.cur;
  // the visitor of the moment
  if (v) {
    const e = E[v.k], sc = e.sc || 1;
    const unGreeted = !v.st?.greeted;
    if (e.pond) {
      if (onScreenX(POND.x, 6)) add(POND.x, POND.z, (ctx) => {
        const q = P(POND.x, POND.z, 0);
        if (isHover?.(v.k)) hoverRing?.(ctx, q[0], q[1], cam.ks * 1.9, PAL.gold, t);
        drawSerpentAt(ctx, t, v.u, light);
        if (unGreeted) {
          const sy = q[1] - cam.ks * 1.7 + Math.sin(t * 3.1) * cam.ks * 0.14;
          drawStarSparkle(ctx, q[0] - cam.ks * 1.1, sy, cam.ks * 0.28, PAL.gold, 0.72 + 0.25 * Math.sin(t * 4));
        }
        hit(q[0] - cam.ks * 2.6, q[1] - cam.ks * 1.6, q[0] + cam.ks * 1.6, q[1] + cam.ks * 0.4, 'guest', v.k, tr('g.' + v.k));
      }, 0.35, guestOcclusion(v, e, sc, POND.x, POND.z));
    } else if (e.air) {
      // Airborne guests (teapot, saucer, astronaut) live in the open sky layer rather than behind tall building occlusion
      if (onScreenX(v.x, 8)) add(v.x, v.z, (ctx) => {
        const q = Pc(v.x, v.z, v.y || 0), s = cam.ks * sc;
        const gq = P(v.x, v.z, 0); v.gy = gq[1];
        if (v.y > 0.2) shadow(ctx, gq[0], gq[1], s * 0.8 * clamp(1 - v.y / 20), 0.12);
        if (isHover?.(v.k)) hoverRing?.(ctx, q[0], q[1], Math.max(12, e.box[0] * s * 0.85), PAL.gold, t);
        ctx.save();
        e.draw(ctx, q[0], q[1], s, t, v);
        ctx.restore();
        if (unGreeted) {
          const sy = q[1] - (e.box[1] + 0.48) * s + Math.sin(t * 3.2) * s * 0.12;
          if (sy > 8) eventGlint(ctx, q[0], sy, clamp(s * 0.30, 3.8, 7.5), PAL.gold, 0.76 + 0.24 * Math.sin(t * 4.5));
          light(q[0], q[1] - s * 1.0, s * 2.4, e.glow || PAL.gold, 0.24 + night * 0.42);
        }
        if (e.glow && night > 0.18) light(q[0], q[1] - s * 1.15, s * 3.2, e.glow, night * 0.68);
        const [bw, bh] = e.box;
        hit(q[0] - bw * s, q[1] - bh * s, q[0] + bw * s, q[1] + 0.2 * s, 'guest', v.k, tr('g.' + v.k));
      }, 1e4);
    } else if (onScreenX(v.x, 8)) add(v.x, v.z, (ctx) => {
      // a giant shrinks to stay inside a short strip (it is far away, after all)
      const q = Pc(v.x, v.z, v.y || 0), s = e.fit ? Math.min(cam.ks * sc, Math.max(4, q[1] - 4) / e.fit) : cam.ks * sc;
      if (e.air) { const gq = P(v.x, v.z, 0); v.gy = gq[1]; if (v.y > 0.2) shadow(ctx, gq[0], gq[1], s * 0.8 * clamp(1 - v.y / 20), 0.12); }
      // delicate warm shadow tint underfoot so visiting wanderers stand cleanly without a harsh disc
      if (!e.air) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
        ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(1, cam.view === 'side' ? 0.26 : 0.52);
        const ug = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.95);
        ug.addColorStop(0, alpha(e.glow || PAL.gold, (unGreeted ? 0.15 : 0.07) + pulse * 0.04));
        ug.addColorStop(1, alpha(e.glow || PAL.gold, 0));
        ctx.fillStyle = ug; ctx.beginPath(); ctx.arc(0, 0, s * 0.95, 0, TAU); ctx.fill();
        ctx.restore();
      }
      if (isHover?.(v.k)) hoverRing?.(ctx, q[0], q[1], Math.max(12, e.box[0] * s * 0.85), PAL.gold, t);
      ctx.save();
      e.draw(ctx, q[0], q[1], s, t, v);
      ctx.restore();
      if (unGreeted) {
        const sy = q[1] - (e.box[1] + 0.48) * s + Math.sin(t * 3.2) * s * 0.12;
        if (sy > 8) eventGlint(ctx, q[0], sy, clamp(s * 0.30, 3.8, 7.5), PAL.gold, 0.76 + 0.24 * Math.sin(t * 4.5));
        light(q[0], q[1] - s * (v.k === 'stargazer' ? 1.85 : 0.95), s * 2.3, e.glow || PAL.gold, 0.24 + night * 0.42);
      }
      if (e.glow && night > 0.18) {
        const ly = v.k === 'stargazer' ? 1.85 : v.k === 'teapot' ? 1.15 : 1.0;
        light(q[0], q[1] - s * ly, s * (v.k === 'stargazer' ? 3.5 : 3.2), e.glow, night * 0.68);
      }
      const [bw, bh] = e.box;
      hit(q[0] - bw * s, q[1] - bh * s, q[0] + bw * s, q[1] + 0.2 * s, 'guest', v.k, tr('g.' + v.k));
    }, 0.35, guestOcclusion(v, e, sc, v.x, v.z));
  }
  // A hidden keepsake can be inspected without changing its saved visibility.
  const inspection = focusedPaintId();
  for (const k of GUEST_KEYS) {
    const id = KEEPS[k];
    if (!keepShown(k) && !(inspection === 'keep:' + id && S.guests[k]?.met)) continue;
    if (id === 'cropCircle') {
      if (!onScreenX(11.5, 4)) continue;
      add(11.5, -3.8, (ctx) => {
        // flattened stalks, not paint: a pale trodden channel with the standing wheat's shadow along its lower lip
        const w = cam.k * 0.22, lip = alpha(shade(PAL.wheatHead, 0.32), 0.22), col = alpha(tint(PAL.wheatHead, 0.28), 0.6);
        const rings = [[0, 0, 1.3], [0, 0, 0.7], [-2.2, 0.6, 0.35], [2.1, -0.5, 0.3], [0, 1.45, 0.2]];
        ctx.save(); ctx.translate(0, Math.max(0.6, w * 0.45));
        for (const [dx, dz, r] of rings) groundRing(ctx, 11.5 + dx, -3.8 + dz, r, lip, w * 0.8);
        ctx.restore();
        for (const [dx, dz, r] of rings) groundRing(ctx, 11.5 + dx, -3.8 + dz, r, col, w);
        const q = Pc(11.5, -3.8, 0);
        if (isHover?.(id)) hoverRing?.(ctx, q[0], q[1], cam.ks * 1.4, PAL.gold, t);
        hit(q[0] - cam.ks * 1.4, q[1] - cam.ks * 0.7, q[0] + cam.ks * 1.4, q[1] + cam.ks * 0.7, 'keep', id, tr('k.' + id));
      }, -1e5, keepsakeOcclusion(id, 11.5, -3.8, 5.5, 3.7));
      continue;
    }
    if (id === 'lilyLamps') {
      if (!onScreenX(POND.x, 4)) continue;
      add(POND.x, POND.z, (ctx) => {
        for (let i = 0; i < 5; i++) {
          const a = i * 1.26 + t * 0.03, q = Pc(POND.x + Math.cos(a) * POND.rx * 0.6, POND.z + Math.sin(a) * POND.rz * 0.55, 0), s = cam.ks;
          ctx.fillStyle = PAL.moss; ell(ctx, q[0], q[1], 0.32 * s, 0.1 * s);
          ctx.fillStyle = night > 0.3 ? PAL.emberHot : PAL.blossom; circ(ctx, q[0], q[1] - 0.12 * s, 0.11 * s);
          if (night > 0.2) light(q[0], q[1] - 0.12 * s, s * 1.2, PAL.emberHot, night * 0.7);
        }
        const q = Pc(POND.x, POND.z, 0);
        if (isHover?.(id)) hoverRing?.(ctx, q[0], q[1], cam.ks * 1.4, PAL.gold, t);
        hit(q[0] - cam.ks * 1.3, q[1] - cam.ks * 0.65, q[0] + cam.ks * 1.3, q[1] + cam.ks * 0.65, 'keep', id, tr('k.' + id));
      }, 0.1, keepsakeOcclusion(id, POND.x, POND.z, 4.0, 3.6));
      continue;
    }
    if (id === 'garland') {
      if (!onScreenX(42.85, 3)) continue;
      add(42.85, -1.45, (ctx) => {
        const q = Pc(42.85, -1.45, 1.55), s = cam.ks;
        for (let i = 0; i <= 8; i++) { const a = Math.PI * (i / 8); ctx.fillStyle = i === 4 ? PAL.mustard : PAL.cream; circ(ctx, q[0] + Math.cos(a) * 0.22 * s, q[1] + Math.sin(a) * 0.32 * s, (i === 4 ? 0.09 : 0.06) * s); }
        line(ctx, [[q[0], q[1] + 0.38 * s], [q[0] + Math.sin(t * 1.5) * 0.04 * s, q[1] + 0.62 * s]], PAL.rose, s * 0.06);
        if (isHover?.(id)) hoverRing?.(ctx, q[0], q[1] + 0.2 * s, s * 0.6, PAL.gold, t);
        hit(q[0] - s * 0.45, q[1] - s * 0.2, q[0] + s * 0.45, q[1] + s * 0.75, 'keep', id, tr('k.' + id));
      }, 0.05, keepsakeOcclusion(id, 42.85, -1.45, 1.0, 2.5));
      continue;
    }
    const sp = keepsakeSpot(id);
    if (!sp || !onScreenX(sp.x)) continue;
    if (id === 'tinPup') {
      add(sp.x, sp.z, (ctx) => {
        const q = Pc(sp.x, sp.z, 0);
        if (isHover?.(id)) hoverRing?.(ctx, q[0], q[1], cam.ks * 0.75, PAL.gold, t);
        inkWrap(ctx, q[0] - cam.ks, q[1] - cam.ks * 1.6, cam.ks * 2, cam.ks * 1.9, (g) => drawTinPupAt(g, q[0], q[1], cam.ks * 0.85, t, -1, false, true), 1, 'tinpup');
        hit(q[0] - cam.ks * 0.5, q[1] - cam.ks, q[0] + cam.ks * 0.5, q[1], 'keep', id, tr('k.' + id));
      }, 0, keepsakeOcclusion(id, sp.x, sp.z, 1.15, 1.5));
      continue;
    }
    add(sp.x, sp.z, (ctx) => {
      const q = Pc(sp.x, sp.z, 0);
      if (isHover?.(id)) hoverRing?.(ctx, q[0], q[1], cam.ks * 0.9, PAL.gold, t);
      // a cached frame skips the painter, so the keepsake's own lights are recorded (relative to it) and replayed
      const lit = KEEP_LIT[id] ||= [];
      const built = inkWrap(ctx, q[0] - cam.ks * 1.6, q[1] - cam.ks * 3.2, cam.ks * 3.2, cam.ks * 3.5, (g) => {
        lit.length = 0;
        drawKeepsake(id, g, q[0], q[1], cam.ks, t, night, light && ((x, y, ...r) => { lit.push([x - q[0], y - q[1], ...r]); light(x, y, ...r); }));
      }, 1, 'keep:' + id);
      if (!built && light) for (const [dx, dy, ...r] of lit) light(q[0] + dx, q[1] + dy, ...r);
      hit(q[0] - cam.ks * 0.7, q[1] - cam.ks * 2.0, q[0] + cam.ks * 0.7, q[1], 'keep', id, tr('k.' + id));
    }, 0, keepsakeOcclusion(id, sp.x, sp.z));
  }
  // the statue walk
  (S.statues || []).forEach((k, i) => {
    const [x, z] = statueSpot(i);
    if (!onScreenX(x)) return;
    add(x, z, (ctx) => {
      const q = Pc(x, z, 0), s = cam.ks;
      ctx.fillStyle = 'rgba(70,55,79,0.18)'; ell(ctx, q[0], q[1], 0.75 * s, 0.17 * s);
      inkWrap(ctx, q[0] - 1.3 * s, q[1] - 2.8 * s, 2.6 * s, 2.9 * s, (g) => {
        g.fillStyle = PAL.stone2; rr(g, q[0] - 0.62 * s, q[1] - 0.55 * s, 1.24 * s, 0.55 * s, 0.06 * s);
        if (CRAFT) { g.fillStyle = shade(PAL.stone2, 0.25); g.fillRect(q[0] + 0.2 * s, q[1] - 0.52 * s, 0.4 * s, 0.5 * s); }
        g.fillStyle = PAL.stone; rr(g, q[0] - 0.7 * s, q[1] - 0.68 * s, 1.4 * s, 0.16 * s, 0.05 * s);
        const sp = statueSprite(k);
        // statues stand about two units tall and never wider than their plinth allows
        const k2 = Math.min((1.9 * s) / sp.c.height, (2.1 * s) / sp.c.width), w = sp.c.width * k2, h = sp.c.height * k2;
        g.drawImage(sp.c, q[0] - w / 2, q[1] - 0.66 * s - h, w, h);
      }, 1, 'statue:' + i, 2);
      hit(q[0] - 0.7 * s, q[1] - 2.6 * s, q[0] + 0.7 * s, q[1], 'statue', k, tr('st.of', { who: tr('g.' + k) }));
    }, 0, { key: 'statue:' + i, cover: 'whole', bounds: () => worldBox(x, z, 1.4, 3.15) });
  });
}

// a visitor in stone: drawn once into a small canvas, then greyed and kept
const statueCache = new Map();
function figure(k, ctx, x, y, s, t) {
  const e = E[k], v = { ...STILL, k, st: { seed: 1, happy: 0 }, x: 30, gy: y };
  e.init?.(v);
  if (k === 'astronaut') { v.st.wave = 1; }
  if (k === 'saucer') { v.st.beam = 0; v.st.pump = null; }
  if (k === 'serpent') { ctx.save(); ctx.translate(x, y); drawSerpentPortrait(ctx, s, t); ctx.restore(); return; }
  if (k === 'mimic') return drawMimicAt(ctx, x, y, s, t, { seed: 0, happy: 0 });
  if (k === 'tinPup') return drawTinPupAt(ctx, x, y, s, t, 1, false, true);
  if (k === 'pixelKnight' || k === 'tuktuk' || k === 'scooter' || k === 'icecream') v.face = 1;
  if (k === 'icecream' || k === 'bard') v.moving = true;
  e.draw(ctx, x, y, s, t, v);
}
// Visual Lab: a guest at its true in-scene size (ks = world units to pixels), feet at (x, y)
export function guestFigure(k, ctx, x, y, ks, t) { if (E[k] && FIG[k]) figure(k, ctx, x, y, ks * (E[k].sc || 1), t); }
export const guestFit = (k) => !!(E[k]?.fit || E[k]?.air);
function drawSerpentPortrait(ctx, s, t) {
  const body = mixHex(PAL.teal, PAL.sage, 0.4);
  for (let i = 3; i >= 1; i--) drawNagaCoil(ctx, (i - 1.5) * 0.76 * s, -0.02 * s, (0.49 - i * 0.06) * s, s, body);
  drawNagaHead(ctx, -1.55 * s, -0.83 * s, 0, s, body);
}
// portrait/statue canvas: hU units tall, drawn at 20 px per unit
const FIG = {
  pixelKnight: [2.2, 2.6], icecream: [4.4, 3.6], tuktuk: [3.4, 2.8], saucer: [3.4, 2.0, 1.4], astronaut: [3.2, 2.6], mecha: [8.4, 9.4],
  bard: [1.8, 2.6], mimic: [1.8, 1.5], teapot: [3.4, 3.0, 0.2], scooter: [2.6, 2.2], serpent: [4.4, 1.6], tinPup: [1.6, 1.3],
  painter: [2.4, 2.2], botanist: [2.2, 2.2], horologist: [2.4, 2.2], teaMonk: [2.0, 2.2], vinylFox: [2.0, 2.2],
  stargazer: [2.6, 2.9], baker: [2.4, 2.3], origamiCrane: [2.4, 2.2], diver: [1.8, 2.0], droidCat: [1.6, 1.8],
};
export function portrait(k, mode = 'color') {
  const key = k + mode + themeGen;
  if (statueCache.has(key)) return statueCache.get(key);
  const [wU, hU, lift = 0] = FIG[k], scale = 36, dpr = 1;
  const c0 = document.createElement('canvas');
  c0.width = Math.ceil(wU * scale); c0.height = Math.ceil(hU * scale);
  const g0 = c0.getContext('2d');
  const s = scale * 0.9;
  figure(k, g0, c0.width / 2 + (k === 'serpent' ? 0.6 * s : 0), c0.height - 2 - lift * scale, s, 0.4);
  // trim to the drawn pixels so every portrait fills its frame
  const px = g0.getImageData(0, 0, c0.width, c0.height).data;
  let x0 = c0.width, y0 = c0.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c0.height; y++) for (let x = 0; x < c0.width; x++) if (px[(y * c0.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const c = document.createElement('canvas');
  if (x1 < x0) { c.width = c.height = 1; } else { c.width = x1 - x0 + 3; c.height = y1 - y0 + 3; c.getContext('2d').drawImage(c0, x0 - 1, y0 - 1, c.width, c.height, 0, 0, c.width, c.height); }
  if (mode !== 'color') {
    const c2 = document.createElement('canvas'); c2.width = c.width; c2.height = c.height;
    const g2 = c2.getContext('2d');
    if (mode === 'stone') { g2.filter = 'grayscale(1) sepia(0.28) brightness(1.06) contrast(0.82)'; g2.drawImage(c, 0, 0); }
    else { g2.drawImage(c, 0, 0); g2.globalCompositeOperation = 'source-in'; g2.fillStyle = alpha(PAL.ink, mode === 'ghost' ? 0.35 : 0.75); g2.fillRect(0, 0, c.width, c.height); }
    const out = { c: c2, hU, dpr, scale: 1 };
    statueCache.set(key, out);
    return out;
  }
  const out = { c, hU, dpr, scale: 1 };
  statueCache.set(key, out);
  return out;
}
export const statueSprite = (k) => portrait(k, 'stone');
export function statueCost(n = (S.statues || []).length) { return { gold: Math.round((60000 * 1.6 ** n) / 1000) * 1000, stone: 500 + 250 * n }; }
export const STATUE_MAX = STATUE_SPOTS.length;
export const statueSpot = (i) => STATUE_SPOTS[i] || STATUE_SPOTS[0];

// ------------------------------------------------------------------ heraldry: emblems for the castle banners
export const EMBLEMS = {
  crown: 'M1 8h8l.6-5-2.6 2L5 1.5 3 5 .4 3z',
  heart: 'M5 9 1.2 5.2A2.3 2.3 0 0 1 5 2.6a2.3 2.3 0 0 1 3.8 2.6z',
  sun: 'M5 2.7a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 1 1 0-4.6zM4.55 0h.9v1.8h-.9zM4.55 8.2h.9V10h-.9zM0 4.55h1.8v.9H0zM8.2 4.55H10v.9H8.2z',
  moon: 'M6.5 1A4 4 0 1 0 9 7.5 3.2 3.2 0 1 1 6.5 1z',
  star: 'M5 .6l1.3 2.9 3.1.3-2.4 2.1.7 3.1L5 7.4 2.3 9l.7-3.1L.6 3.8l3.1-.3z',
  leaf: 'M1.5 8.5C1.5 3.5 4.5 1.5 8.8 1.2 8.5 5.5 6.5 8.5 1.5 8.5z',
  key: 'M3.2 1.2a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 1 1 0-4.6zM4.5 5l4.3 4.2-.8.8-1-1-.7.7-.7-.7.7-.7L3.8 5.8z',
  cat: 'M2 9V4.2L1.4 1l2.5 2h2.2l2.5-2L8 4.2V9z',
  wave: 'M0 5.4c1.7-2 3.3-2 5 0s3.3 2 5 0v2.2c-1.7 2-3.3 2-5 0s-3.3-2-5 0z',
  flower: 'M5 3.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 1 1 0-3zM5 .4a1.6 1.6 0 0 1 1.3 2.6L5 3.5 3.7 3A1.6 1.6 0 0 1 5 .4zM9.5 4.1A1.6 1.6 0 0 1 7.8 6.6L6.5 5.6l.3-1.3a1.6 1.6 0 0 1 2.7-.2zM.5 4.1a1.6 1.6 0 0 0 1.7 2.5l1.3-1-.3-1.3A1.6 1.6 0 0 0 .5 4.1zM7.9 9.1A1.6 1.6 0 0 1 5.5 8.2l.1-1.4 1.3-.5a1.6 1.6 0 0 1 1 2.8zM2.1 9.1A1.6 1.6 0 0 0 4.5 8.2l-.1-1.4-1.3-.5a1.6 1.6 0 0 0-1 2.8z',
  bell: 'M5 .8c2 0 3 1.6 3 3.6V7l1 1.2H1L2 7V4.4C2 2.4 3 .8 5 .8zM4 8.8h2a1 1 0 0 1-2 0z',
  tower: 'M2 9.6V4h1V2.4h1.2V4h1.6V2.4H7V4h1v5.6z',
};
export const EMBLEM_KEYS = Object.keys(EMBLEMS);
export const BANNER_COLS = ['sky', 'coral', 'mustard', 'lavender', 'gold', 'teal', 'rose', 'sage'];
// two to start with; each new friend teaches the heralds one more
export const emblemsOpen = () => Math.min(EMBLEM_KEYS.length, 2 + metCount());
const paths = {};
export function drawEmblem(ctx, x, y, size, e, col) {
  const d = EMBLEMS[e];
  if (!d) return;
  const p = (paths[e] ||= new Path2D(d));
  ctx.save(); ctx.translate(x - size / 2, y - size / 2); ctx.scale(size / 10, size / 10);
  ctx.fillStyle = col; ctx.fill(p); ctx.restore();
}

// ------------------------------------------------------------------ the glass: moments that know you are there
// Driven by real time (not the game clock), drawn in screen space after the grade.
const G = { m: null, flash: 0, ptr: null, lastPtr: Date.now(), rand: 240, lastActor: null, noticeAt: 0, shotReq: null, knockAt: null, pend: null, seg: null };
export function setAway(ms) { G.lastPtr = Date.now() - ms; }
export function pointerAt(x, y) { const now = performance.now(); if (!G.ptr) G.ptr = { since: now }; G.ptr.x = x; G.ptr.y = y; G.ptr.at = now; }
export function pointerGone() { G.ptr = null; }
const dayStr = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
// any pointer movement over the window: if you had been away, someone notices you are back
export function touch() {
  const now = Date.now(), away = now - G.lastPtr;
  G.lastPtr = now;
  if (away < 60000 || G.m || G.pend) return;
  const d = new Date(), h = d.getHours(), dk = dayStr(d), gl = S.glass;
  if (h < 5 && gl.night !== dk) { gl.night = dk; queue('night'); }
  else if (h >= 5 && h < 11 && gl.morning !== dk && away > 20 * 60000) { gl.morning = dk; queue('morning'); }
  else if (away > 25 * 60000 && now - (gl.knock || 0) > 30 * 60000) { gl.knock = now; queue('knock', { away }); }
}
function queue(k, o = {}) { G.pend = { k, o, at: performance.now() + 1400 }; }
const VISITS = { peek: 10, knock: 12, morning: 12, night: 13 };
function begin(k, o = {}) {
  const m = { k, t: 0, ...o };
  const gl = S.glass;
  (gl.n ||= {})[k] = (gl.n[k] || 0) + 1;
  if (VISITS[k]) {
    const villagers = live.villagers.filter(p => p.visible && !p.dead && !p.child &&
      onScreenX(p.x, 0) && p.role === (k === 'night' ? 'lamplighter' : 'townsfolk'));
    const cast = k === 'peek' && onScreenX(biscuit.x, 0) ? [...villagers, biscuit] : villagers;
    const fresh = cast.filter(p => p !== G.lastActor);
    m.actor = pick(fresh.length ? fresh : cast) || biscuit;
    G.lastActor = m.actor;
    m.dur = m.actor === biscuit ? 9 : VISITS[k];
    m.dir = Math.random() < 0.5 ? 1 : -1;
    m.gesture = k === 'peek' ? pick(['wave', 'bow']) : k;
    m.costume = m.actor === biscuit ? null : { ...m.actor, action: null, carry: null };
    if (m.costume) {
      m.who = nameOf(m.actor.ni);
      if (k === 'knock' && o.away) {
        const mins = Math.round(o.away / 60000);
        m.line = tr('gl.knockAway', { t: mins >= 60 ? tr('dur.hm', { h: Math.floor(mins / 60), m: mins % 60 }) : tr('dur.m', { m: mins }) });
      } else if (k !== 'peek') m.line = pick(tl('gl.' + k));
    }
  } else if (k === 'washer') {
    m.dur = 26; m.who = nameOf(Math.floor(Math.random() * 20));
    m.suds = Array.from({ length: Math.round((cam.view === 'top' ? cam.H : cam.W) / 16) }, () => ({ c: Math.random(), o: Math.random(), r: rand(0.5, 1) }));
    m.line = pick(tl('gl.washer'));
  } else if (k === 'plane') {
    m.dur = 16;
    const pool = tl('gl.letter');
    m.li = Math.floor(Math.random() * pool.length);
    m.wi = Math.floor(Math.random() * 20); m.who = nameOf(m.wi);
    m.from = rand(0.2, 0.8);
    m.to = rand(0.35, 0.65);
  }
  if (!['knock', 'morning', 'night'].includes(k)) gl.last = Date.now();
  note('glass', k);
  G.m = m;
}
export function glassDebug(k) { if (k === 'photo') G.shotReq = { x: 22, z: 0, by: 'tourist', flash: true }; else begin(k, k === 'knock' ? { away: 47 * 60000 } : {}); }
export function updateGlass(dt, spectacle = false) {
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.2);
  if (G.knockAt) { G.knockAt.t += dt; if (G.knockAt.t > 1.6) G.knockAt = null; }
  if (G.pend && performance.now() > G.pend.at && !G.m && !spectacle) { begin(G.pend.k, G.pend.o); G.pend = null; }
  if (G.m) { G.m.t += dt; if (G.m.t > G.m.dur) G.m = null; }
  // now and then, unprompted (first one a few minutes in, then every half hour or so)
  G.rand -= dt;
  if (G.rand <= 0) {
    if (G.m || spectacle) { G.rand = 20; return; }
    const gl = S.glass, n = gl.n || {}, fresh = !n.peek && !n.washer && !n.plane;
    G.rand = fresh ? 360 : rand(1500, 3000);
    if (!fresh && Date.now() - (gl.last || 0) < 15 * 60000) return;
    const opts = ['peek', 'washer', 'plane'];
    const least = Math.min(...opts.map((k) => n[k] || 0));
    begin(pick(opts.filter((k) => (n[k] || 0) <= least + 1)));
  }
  // villagers near the pointer turn to look at it; one may remark on it
  if (G.ptr && performance.now() - G.ptr.at < 2000) {
    const now = performance.now();
    let near = null, best = 1e9;
    for (const v of live.villagers) {
      if (!v.visible || v.moving || v.role !== 'townsfolk') continue;
      const q = P(v.x, v.z, 1), d = Math.hypot(q[0] - G.ptr.x, q[1] - G.ptr.y);
      if (d < 140) { v.facing = G.ptr.x > q[0] ? 1 : -1; if (d < best) { best = d; near = v; } }
    }
    if (near && now - G.ptr.since > 3500 && now > G.noticeAt) { G.noticeAt = now + 12 * 60000; say(near, pick(tl('gl.notice')), 3.2, true); }
  }
}

// --- drawing the glass layer
const easeIO = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
function bubble(ctx, x, y, text, maxW, fs = 12) {
  ctx.font = `600 ${fs}px "Segoe UI", "Leelawadee UI", sans-serif`;
  const limit = Math.min(maxW, cam.W - 26);
  if (limit < 20) return;
  const lines = wrap(ctx, text, limit);
  const w = Math.min(limit, Math.max(...lines.map((l) => ctx.measureText(l).width))) + 18, h = lines.length * (fs + 4) + 10;
  const bx = clamp(x - w / 2, 4, cam.W - w - 4), by = clamp(y - h, 4, cam.H - h - 4);
  ctx.fillStyle = alpha(PAL.cream, 0.96); ctx.beginPath(); ctx.roundRect(bx, by, w, h, 10); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.15); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = PAL.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, bx + w / 2, by + 6 + i * (fs + 4), limit));
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}
// word wrap that also works for Thai (no spaces between words)
export function wrap(ctx, text, maxW) {
  if (G.segmentLang !== lang) {
    G.segmentLang = lang;
    G.seg = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(lang, { granularity: 'word' }) : null;
  }
  const parts = G.seg ? [...G.seg.segment(text)].map((p) => p.segment) : text.split(/(\s+)/);
  const out = []; let cur = '';
  for (const p of parts) {
    if (cur && ctx.measureText(cur + p).width > maxW) { out.push(cur.trim()); cur = p.trimStart(); }
    else cur += p;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
export function visitingActor() { return G.m?.actor; }

function drawVisit(ctx, m, t, hit) {
  const { W, H, ks } = cam;
  const u = m.t, from = Pc(m.actor.x, m.actor.z);
  const approach = smooth(clamp(u / 2.7));
  const leave = smooth(clamp((m.dur - u) / 2.5));
  const reach = approach * leave;
  const atGlass = reach > .98;
  const endX = clamp(from[0] + m.dir * Math.min(W * .13, 94), W < 220 ? 24 : 32, W - (W < 220 ? 24 : 32));
  const endY = foregroundY(endX / W) + (m.actor === biscuit ? Math.min(6, H * .035) : 0);
  const x = lerp(from[0], endX, reach);
  const y = lerp(from[1], endY, reach) - Math.sin(reach * Math.PI) * Math.min(11, H * .04);
  const maxSize = Math.min(53, H * .34, W * .25);
  const ptr = G.ptr && performance.now() - G.ptr.at < 4000 ? G.ptr : null;
  const look = ptr ? clamp((ptr.x - x) / Math.max(32, W * .22), -1, 1) : 0;
  const step = u * 12;
  const inbound = Math.sign(endX - from[0]) || m.dir;
  const face = u < m.dur - 2.5 ? inbound : -inbound;
  ctx.save();
  if (m.actor === biscuit) {
    const size = lerp(ks * .62, maxSize * .68, reach);
    const sniff = atGlass ? Math.sin(u * 7) * .7 * Math.max(0, 1 - Math.abs(u - 4.1)) : 0;
    drawBiscuit(ctx, t, [x, y + sniff], size, {
      face, phase: step, state: atGlass ? 'sit' : 'walk', glance: atGlass ? look : null,
    });
    hit(x - size * .58, y - size, x + size * .58, y + 2, 'info', 'cat', tr('lbl.cat'));
  } else {
    const p = m.costume;
    const size = lerp(ks, maxSize * .84, reach);
    p.facing = face;
    p.moving = !atGlass;
    p.phase = step;
    p.glance = atGlass ? look : null;
    const gesture = smooth(clamp((u - 3.3) * 3)) * smooth(clamp((5.25 - u) * 2.5));
    p.greeting = ['wave', 'knock'].includes(m.gesture) ? gesture * .74 : 0;
    const nod = m.gesture === 'bow' ? Math.sin(gesture * Math.PI / 2) : 0;
    if (nod) {
      ctx.translate(x, y); ctx.rotate(nod * m.dir * .16); ctx.translate(-x, -y);
    }
    if (m.gesture === 'night') {
      A.drawGlow(ctx, x + face * size * .28, y - size * .39, size * (1.3 + Math.sin(t * 7) * .05), PAL.emberHot, reach * .62);
    }
    A.drawPerson(ctx, x, y, size, p, t);
    ctx.restore();
    ctx.save();
    if (m.gesture === 'knock' && u > 3.6 && u < 4.9) knockRings(ctx, x + face * size * .39, y - size * .8, u - 3.6, size * .54);
    if (m.line && atGlass && u > 5) bubble(ctx, x, y - size * 1.4 - 6, m.line + '  — ' + m.who, 264, 12);
    hit(x - size * .4, y - size * 1.35, x + size * .4, y + 2, 'villager', m.actor, m.who);
  }
  ctx.restore();
}
function knockRings(ctx, x, y, u, R) {
  for (let i = 0; i < 3; i++) {
    const k = u * 2.2 - i * 0.35;
    if (k <= 0 || k > 1) continue;
    ctx.strokeStyle = alpha('#ffffff', 0.8 * (1 - k)); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + i * R * 0.12, y + i * R * 0.05, R * (0.1 + k * 0.4), 0, TAU); ctx.stroke();
  }
}
function drawWasher(ctx, m, t) {
  const top = cam.view === 'top', W = cam.W, H = cam.H, u = m.t / m.dur;
  // across and back: suds on the way out, the squeegee on the way back
  const out = u < 0.45, p = out ? easeIO(u / 0.45) : u < 0.52 ? 1 : 1 - easeIO(clamp((u - 0.52) / 0.43));
  const sP = top ? clamp(W * 0.2, 26, 60) : clamp(H * 0.24, 26, 60);
  const along = top ? H : W, pos = lerp(-sP * 1.2, along + sP * 1.2, p);
  const px = top ? W * 0.5 : pos, py = top ? pos : H * 0.42 + Math.sin(t * 1.3) * 3;
  const bandC = top ? W * 0.5 : H * 0.42 - sP * 0.9, bandR = top ? sP * 1.0 : sP * 0.55;
  // suds and the clean, shining glass left behind
  for (const s of m.suds) {
    const applied = s.c * (along + sP * 2.4) - sP * 1.2 < (out || u < 0.52 ? pos : along + 99);
    const wiped = !out && u >= 0.52 && s.c * (along + sP * 2.4) - sP * 1.2 > pos;
    const sx = top ? bandC + (s.o - 0.5) * 2 * bandR : s.c * (along + sP * 2.4) - sP * 1.2;
    const sy = top ? s.c * (along + sP * 2.4) - sP * 1.2 : bandC + (s.o - 0.5) * 2 * bandR;
    if (wiped) {
      const since = Math.abs(s.c * (along + sP * 2.4) - sP * 1.2 - pos) / (sP * 4);
      if (since < 1) { ctx.strokeStyle = alpha('#ffffff', 0.7 * (1 - since)); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sx - 6, sy + 6); ctx.lineTo(sx + 6, sy - 6); ctx.moveTo(sx - 2, sy + 9); ctx.lineTo(sx + 9, sy - 2); ctx.stroke(); }
      continue;
    }
    if (!applied) continue;
    const r = sP * 0.22 * s.r;
    ctx.fillStyle = 'rgba(255,255,255,0.72)'; circ(ctx, sx, sy, r);
    ctx.strokeStyle = 'rgba(200,220,235,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(sx - r * 0.3, sy - r * 0.3, r * 0.35, 0, TAU); ctx.stroke();
  }
  // ropes from the top edge, the plank and the washer
  ctx.strokeStyle = alpha(PAL.ink, 0.5); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(px - sP * 0.9, 0); ctx.lineTo(px - sP * 0.9, py); ctx.moveTo(px + sP * 0.9, 0); ctx.lineTo(px + sP * 0.9, py); ctx.stroke();
  ctx.fillStyle = PAL.wood; rr(ctx, px - sP * 1.0, py, sP * 2.0, sP * 0.13, 3);
  ctx.fillStyle = PAL.sky; rr(ctx, px + sP * 0.45, py - sP * 0.32, sP * 0.35, sP * 0.32, 3);
  A.drawPerson(ctx, px - sP * 0.1, py, sP, m.p ||= person({ cloth: 'teal', cloth2: 'cream', hat: 'cap', capc: 'mustard', skin: PAL.skin2, seed: 91 }), t);
  // the squeegee pressed to the glass
  const sx = px - sP * 0.1 + (top ? 0 : (out ? 1 : -1) * sP * 0.45), sy = py - sP * 0.95;
  line(ctx, [[px - sP * 0.05, py - sP * 0.55], [sx, sy]], PAL.woodDark, sP * 0.07);
  line(ctx, top ? [[sx - sP * 0.3, sy], [sx + sP * 0.3, sy]] : [[sx, sy - sP * 0.3], [sx, sy + sP * 0.3]], PAL.ink, sP * 0.09);
  if (u > 0.35 && u < 0.62) bubble(ctx, px, py - sP * 1.5, m.line + '  — ' + m.who, Math.min(W - 16, 240), 12);
}
function drawPlane(ctx, m, t) {
  const top = cam.view === 'top', W = cam.W, H = cam.H, u = m.t;
  const cw = Math.min(W - 14, top ? Math.max(W * 0.88, W - 18) : clamp(W * 0.36, 220, 420));
  const fs = top ? (W < 175 ? 11 : 13) : clamp(H * 0.06, 11, 14);
  const tx = top ? W * 0.5 : clamp(m.to * W, cw / 2 + 7, W - cw / 2 - 7);
  ctx.font = `italic 500 ${fs + 1}px Georgia, "Leelawadee UI", serif`;
  const text = tl('gl.letter')[m.li % tl('gl.letter').length].replace('{realm}', S.realm || tr('realm.default'));
  const lines = wrap(ctx, text, cw - 34);
  const ch = Math.min(top ? H * 0.6 : H - 16, lines.length * (fs + 7) + fs * 3.2 + 18);
  if (u < 2.4) {
    // the plane flies toward the glass, growing as it comes
    const k = easeIO(u / 2.4), x = lerp(m.from * W, tx, k), y = lerp(H * (top ? 0.25 : 0.35), H * (top ? 0.42 : 0.5), k) - Math.sin(k * Math.PI) * H * 0.18;
    const sz = lerp(6, Math.min(W, H) * 0.32, k * k);
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(u * 3) * 0.15 - 0.2);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.8, -sz * 0.55); ctx.lineTo(-sz * 0.45, 0); ctx.lineTo(-sz * 0.8, sz * 0.25); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.parchment; ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.45, 0); ctx.lineTo(-sz * 0.6, sz * 0.32); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha(PAL.ink, 0.25); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.45, 0); ctx.stroke();
    ctx.restore();
    return;
  }
  if (u < 2.6 && !m.bumped) { m.bumped = 1; cam.shake = Math.max(cam.shake, 0.25); }
  // it unfolds against the glass into a letter
  if (!m.kept) {
    m.kept = 1;
    S.letters.unshift({ i: m.li, w: m.wi, at: Date.now() });
    S.letters.length = Math.min(S.letters.length, 40);
  }
  const open = clamp((u - 2.5) / 0.6), close = clamp((m.dur - u) / 1.0);
  const cx = tx, cy = top ? H * 0.42 : H / 2;
  const w = lerp(40, cw, easeOut(open)), h = lerp(30, ch, easeOut(open));
  ctx.save(); ctx.globalAlpha = close; ctx.translate(cx, cy + (1 - close) * H * 0.3); ctx.rotate(-0.025 + (1 - close) * 0.2);
  ctx.fillStyle = 'rgba(70,55,79,0.18)'; rr(ctx, -w / 2 + 3, -h / 2 + 4, w, h, 4);
  ctx.fillStyle = PAL.parchment; rr(ctx, -w / 2, -h / 2, w, h, 4);
  ctx.strokeStyle = alpha(PAL.ink, 0.08); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-w / 2, -h / 6); ctx.lineTo(w / 2, -h / 6); ctx.moveTo(-w / 2, h / 6); ctx.lineTo(w / 2, h / 6); ctx.moveTo(0, -h / 2); ctx.lineTo(0, h / 2); ctx.stroke();
  if (open > 0.9) {
    ctx.fillStyle = PAL.ink; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.font = `italic 500 ${fs + 1}px Georgia, "Leelawadee UI", serif`;
    lines.forEach((l, i) => ctx.fillText(l, -w / 2 + 17, -h / 2 + 14 + i * (fs + 7)));
    ctx.font = `600 ${fs}px Georgia, "Leelawadee UI", serif`; ctx.textAlign = 'right'; ctx.fillStyle = alpha(PAL.ink, 0.7);
    ctx.fillText('— ' + m.who, w / 2 - 16, h / 2 - fs - 12);
    ctx.fillStyle = PAL.coral; heartPath(ctx, -w / 2 + 22, h / 2 - fs * 0.5 - 12, fs * 0.45); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
}
export function captureQueuedPhoto(ctx) {
  if (G.shotReq) { const r = G.shotReq; G.shotReq = null; takePhoto(ctx.canvas, r); if (r.flash) G.flash = 1; }
}
export function drawGlass(ctx, t, hit) {
  if (G.knockAt) { const q = P(G.knockAt.x, G.knockAt.z, 0); knockRings(ctx, clamp(q[0], 30, cam.W - 30), cam.view === 'top' ? q[1] - 40 : cam.H * 0.35, G.knockAt.t, Math.min(cam.W, cam.H) * 0.3); }
  const m = G.m;
  if (m) {
    if (m.actor) drawVisit(ctx, m, t, hit);
    else if (m.k === 'washer') drawWasher(ctx, m, t);
    else if (m.k === 'plane') drawPlane(ctx, m, t);
  }
  if (G.flash > 0) { ctx.fillStyle = `rgba(255,252,245,${0.85 * G.flash})`; ctx.fillRect(0, 0, cam.W, cam.H); }
}
export const glassBusy = () => !!(G.m || G.flash > 0);

// ------------------------------------------------------------------ the album
export function requestPhoto(by = 'you') { G.shotReq = { by, flash: true, manual: true }; }
let albumHook = null;
export function setAlbumHook(fn) { albumHook = fn; }
function takePhoto(src, r) {
  if (location.protocol === 'file:') return;
  const W = cam.W, H = cam.H, top = cam.view === 'top';
  let sx, sy, sw, sh;
  if (r.manual) {
    if (top) { sw = W; sh = Math.min(H, W * 1.5); const cy = P(26, 0, 0)[1]; sx = 0; sy = clamp(cy - sh / 2, 0, H - sh); }
    else { sh = H; sw = Math.min(W, H * 3); sx = clamp(W / 2 - sw / 2, 0, W - sw); sy = 0; }
  } else {
    const q = P(r.x, r.z, 1);
    if (top) { sw = W; sh = Math.min(H, W * 1.25); sx = 0; sy = clamp(q[1] - sh / 2, 0, H - sh); }
    else { sh = H; sw = Math.min(W, H * 1.6); sx = clamp(q[0] - sw / 2, 0, W - sw); sy = 0; }
  }
  // device pixels per CSS pixel of the whole strip (the kingdom may hold only part of it)
  const r0 = src.getBoundingClientRect(), k = 420 / Math.max(sw, sh), dx = src.width / (r0.width || W), dy = src.height / (r0.height || H);
  const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  c.getContext('2d').drawImage(src, sx * dx, sy * dy, sw * dx, sh * dy, 0, 0, c.width, c.height);
  const img = c.toDataURL('image/jpeg', 0.82);
  const cap = JSON.stringify({ s: season(), d: seasonDay(), g: V.cur ? V.cur.k : null, n: isNight() ? 1 : 0 });
  fetch('/api/album', { method: 'POST', body: JSON.stringify({ img, cap, by: r.by }) })
    .then((res) => { if (res.ok) { toast(tr('t.photo'), 'moment'); albumHook?.(); } }).catch(() => {});
}
export function captionOf(p) {
  let c = {};
  try { c = JSON.parse(p.cap || '{}'); } catch (_) {}
  const d = new Date(p.at).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short' });
  return d + ' · ' + tr('hud.season', { s: tr('season.' + (c.s ?? 0)), n: c.d ?? 1 }) + (c.g ? ' · ' + tr('g.' + c.g) : '');
}

// ------------------------------------------------------------------ keepsake beacons (temporary gentle pop & pointer)
export function drawKeepsakeBeacons(ctx, t, hit) {
  if (!KEEP_PINGS.length) return;
  const W = cam.W, H = cam.H, s = cam.ks;
  const aspect = cam.view === 'side' ? 0.34 : 0.58;
  for (const ping of KEEP_PINGS) {
    if (!keepShownById(ping.id)) continue;
    const sp = keepsakeSpot(ping.id);
    if (!sp) continue;
    const fadeIn = smooth(clamp(ping.t / 0.22));
    const fadeOut = smooth(clamp((ping.dur - ping.t) / 1.1));
    const vis = fadeIn * fadeOut;
    if (vis <= 0.02) continue;

    const rawTop = Pc(sp.x, sp.z, sp.y + 0.5);
    const rawBase = Pc(sp.x, sp.z, 0);
    const [sx, sy] = sceneToScreen(rawTop[0], rawTop[1]);
    const [bx, by] = sceneToScreen(rawBase[0], rawBase[1]);
    const label = tr('k.' + ping.id);
    const inView = sx >= 14 && sx <= W - 14 && sy >= 12 && sy <= H - 8;

    ctx.save();
    if (inView) {
      // 1) Soft initial warm flash attached to the keepsake (never an opaque white patch)
      if (ping.t < 0.85) {
        const fu = 1 - ping.t / 0.85;
        const fr = Math.max(16, s * (1.15 + (1 - fu) * 0.8));
        const g = ctx.createRadialGradient(sx, (sy + by) * 0.5, 1, sx, (sy + by) * 0.5, fr);
        g.addColorStop(0, alpha('#fff8e6', 0.36 * fu));
        g.addColorStop(0.55, alpha(PAL.gold, 0.2 * fu));
        g.addColorStop(1, alpha(PAL.gold, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sx, (sy + by) * 0.5, fr, 0, TAU); ctx.fill();
      }
      // 2) Two gentle concentric pulse rings underfoot
      for (let i = 0; i < 2; i++) {
        const u = (ping.t * 0.85 + i * 0.5) % 1;
        const r = Math.max(10, s * (0.75 + u * 1.45));
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(1, aspect);
        ctx.strokeStyle = alpha(i === 0 ? PAL.gold : PAL.cream, (1 - u) * 0.72 * vis);
        ctx.lineWidth = Math.max(1.2, 2.1 - u);
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
        ctx.restore();
      }
      // 3) Soft orbiting star sparkles
      for (let i = 0; i < 4; i++) {
        const a = t * 1.6 + i * (TAU / 4);
        const rx = sx + Math.cos(a) * Math.max(10, s * 0.85);
        const ry = (sy + by) * 0.5 + Math.sin(a * 1.3) * Math.max(5, s * 0.36) - Math.sin(ping.t * 2.5 + i) * 3;
        drawStarSparkle(ctx, rx, ry, clamp(s * 0.24, 3, 5.5), i % 2 ? PAL.cream : PAL.gold, (0.55 + 0.35 * Math.sin(t * 4 + i)) * vis);
      }
      // 4) Cozy floating parchment pointer tag
      ctx.font = '600 11px "Segoe UI", "Leelawadee UI", sans-serif';
      const txt = '✦ ' + label;
      const tw = ctx.measureText(txt).width;
      const pw = Math.min(W - 16, tw + 18), ph = 22;
      const bob = Math.sin(t * 3.2) * 2.5;
      const px = clamp(sx - pw / 2, 8, W - pw - 8);
      const py = clamp(sy - s * 1.2 - ph - 6 + bob, Math.min(H - ph - 8, 40), H - ph - 8);
      ctx.globalAlpha = vis;
      ctx.fillStyle = alpha(PAL.cream, 0.94);
      ctx.strokeStyle = alpha(PAL.goldDark || PAL.gold, 0.75);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 10); ctx.fill(); ctx.stroke();
      // pointer nib toward the keepsake
      const nx = clamp(sx, px + 10, px + pw - 10);
      ctx.fillStyle = alpha(PAL.cream, 0.94);
      ctx.beginPath(); ctx.moveTo(nx - 4, py + ph - 0.5); ctx.lineTo(nx, py + ph + 4.5); ctx.lineTo(nx + 4, py + ph - 0.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PAL.ink;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, px + pw / 2, py + ph / 2 + 0.5, pw - 10);
      hit?.(px, py, px + pw, py + ph + 5, 'keepBeacon', ping.id, label);
    } else {
      // Off-screen gentle directional beacon pill pinned to nearest edge
      const arrow = cam.view === 'top' ? (sy < 12 ? '↑' : '↓') : (sx < 14 ? '←' : '→');
      const txt = sx < 14 || sy < 12 ? `${arrow} ✦ ${label}` : `✦ ${label} ${arrow}`;
      ctx.font = '600 11px "Segoe UI", "Leelawadee UI", sans-serif';
      const tw = ctx.measureText(txt).width;
      const pw = Math.min(W - 16, tw + 18), ph = 24;
      const px = cam.view === 'top' ? clamp(sx - pw / 2, 8, W - pw - 8) : (sx < 14 ? 8 : W - pw - 8);
      const py = cam.view === 'top' ? (sy < 12 ? 46 : H - ph - 10) : clamp(sy - ph / 2, 46, H - ph - 10);
      const pulse = 0.65 + 0.35 * Math.sin(t * 4);
      ctx.globalAlpha = vis;
      ctx.fillStyle = alpha(PAL.cream, 0.94);
      ctx.strokeStyle = alpha(PAL.gold, pulse);
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 11); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PAL.ink;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, px + pw / 2, py + ph / 2 + 0.5, pw - 10);
      hit?.(px, py, px + pw, py + ph, 'keepBeacon', ping.id, label);
    }
    ctx.restore();
  }
}

// console testing: CD.guests.start('saucer'), CD.guests.glass('peek')
export const guestDebug = { V, G, KEEP_PINGS, keepsakeSpot, pingKeepsake, start(k) { V.cur = null; V.force = k; V.next = 0; }, glass: glassDebug, meet(k) { return greet(k); } };
