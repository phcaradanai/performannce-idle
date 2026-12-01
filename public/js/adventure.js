// Following the expedition: a little window onto the party's journey.
// While an expedition is away, a badge shows where it is; click it (or the party on the road)
// and a postcard-sized scene opens beside the kingdom: the party walking through the place
// they were sent to, making camp, fording a river, shooing a critter, finding the relic, and
// heading home. It follows the expedition's own clock and changes nothing.
import { cam } from './cam.js';
import { S, daylight } from './world.js';
import * as A from './art.js';
import { PAL, alpha, mixHex, clamp, lerp, mulberry, TAU } from './util.js';
import { t as tr } from './i18n.js';

const PARTY = [
  { cloth: 'teal', cloth2: 'wood', skin: PAL.skin, hair: '#8a5a44', hat: 'hood', tool: 'staff', facing: 1, phase: 0, seed: 31, moving: true, h: 1, role: 'explorer' },
  { cloth: 'peach', cloth2: 'cream', skin: PAL.skin3, hair: '#3e3040', hat: 'cap', capc: 'sage', tool: 'flag', facing: 1, phase: 1.5, seed: 32, moving: true, h: 0.95, role: 'explorer' },
  { cloth: 'lavender', cloth2: 'cream', skin: PAL.skin2, hair: '#c9925a', hat: 'straw', tool: 'lantern', facing: 1, phase: 3, seed: 33, moving: true, h: 0.9, role: 'explorer' },
];
// each destination is its own little world
const WORLDS = {
  crown: { sky: ['#e9c7b4', '#f6e3cc'], far: '#c9b2b9', mid: '#a99aa7', ground: '#cdbb9c', events: ['ruin', 'camp', 'map', 'critter'] },
  wild: { sky: ['#b8d3cf', '#eaf0dc'], far: '#9fb7a2', mid: '#7f9f88', ground: '#a8b88f', events: ['river', 'critter', 'camp', 'map'] },
  deep: { sky: ['#5e536e', '#8a7a8f'], far: '#6d6178', mid: '#584c63', ground: '#8f8290', events: ['crystal', 'camp', 'critter', 'river'] },
  star: { sky: ['#8d8ab8', '#e9c8c8'], far: '#b6b2cf', mid: '#9a97b8', ground: '#c4c2cf', events: ['climb', 'camp', 'map', 'critter'] },
};
const ADV = { rect: null, pane: null, fade: 0 };
export const adventureRect = () => ADV.rect;
// Following an expedition divides the strip: the kingdom keeps its own share and the journey
// gets a pane of its own beside it (a wide pane at the end of a top/bottom strip, a band at the
// foot of a side strip). The kingdom is re-fitted to its share, so nothing sits on top of it.
export function splitFor(W, H, vertical) {
  if (!S.exp || !S.follow) return null;
  if (vertical) { const ph = Math.round(clamp(W * 0.92, 132, H * 0.34)); return { kw: W, kh: H - ph, pane: { x: 0, y: H - ph, w: W, h: ph, v: true } }; }
  const pw = Math.round(W < 1000 ? W * 0.4 : clamp(W * 0.3, 340, 640));
  return { kw: W - pw, kh: H, pane: { x: W - pw, y: 0, w: pw, h: H, v: false } };
}
export function setPane(p) { if (!p) ADV.fade = 0; ADV.pane = p; }
export function toggleFollow(on) { S.follow = on ?? !S.follow; }

// the plan for this expedition: when each scene happens (fixed by the expedition number)
function plan(e) {
  const w = WORLDS[e.dest] || WORLDS.wild, r = mulberry(1000 + (S.expN || 1) * 17);
  const evs = [...w.events].sort(() => r() - 0.5).slice(0, 3);
  return [['out', 0, 0.08], ['walk', 0.08, 0.18], [evs[0], 0.18, 0.3], ['walk', 0.3, 0.4], [evs[1], 0.4, 0.52], ['walk', 0.52, 0.62], [evs[2], 0.62, 0.72], ['walk', 0.72, 0.78], ['find', 0.78, 0.88], ['home', 0.88, 1.01]];
}
export function phaseNow() {
  const e = S.exp;
  if (!e) return null;
  const u = clamp(e.t / e.total), p = plan(e).find(([, a, b]) => u >= a && u < b) || ['home', 0.88, 1];
  return { kind: p[0], u, k: clamp((u - p[1]) / (p[2] - p[1])) };
}

export function collectAdventure({ hit }) {
  ADV.rect = null;
  if (!S.exp) return;
  const W = cam.W, H = cam.H, top = cam.view === 'top';
  if (S.follow) {
    // the pane lives beside the kingdom (stage coordinates; the kingdom starts at the origin)
    const P = ADV.pane;
    if (!P) return;
    const c = closeMark(P);
    hit(P.x, P.y, P.x + P.w, P.y + P.h, 'adventure', 'pane', tr('adv.pane'));
    hit(c.x - 11, c.y - 11, c.x + 11, c.y + 11, 'adventure', 'close', tr('adv.hide'));   // later hits win
    return;
  }
  // the badge rests with the rest of the HUD while you work
  if (document.body.classList.contains('idle')) return;
  const w = 150, h = 22, x = top ? W - w - 8 : W - w - 10, y = top ? H - h - 34 : H - h - 8;
  ADV.rect = { x, y, w, h, badge: true };
  hit(x, y, x + w, y + h, 'adventure', 'open', tr('adv.watch'));
}
// where the close mark sits: clear of the strip's corner buttons on a wide pane
const closeMark = (P) => (P.v ? { x: P.x + P.w - 14, y: P.y + 16 } : { x: P.x + 18, y: P.y + 16 });
const mmss = (e) => { const left = Math.max(0, Math.ceil(e.total - e.t)); return Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); };

// the badge (inside the kingdom while not following)
export function drawAdventure(ctx, t) {
  const R = ADV.rect, e = S.exp;
  if (!R || !e || !R.badge) return;
  ctx.textAlign = 'left';
  ctx.fillStyle = alpha(PAL.cream, 0.92); ctx.beginPath(); ctx.roundRect(R.x, R.y, R.w, R.h, R.h / 2); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.15); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = PAL.teal; ctx.beginPath(); ctx.arc(R.x + 12, R.y + R.h / 2, 4 + Math.sin(t * 1.5) * 0.6, 0, TAU); ctx.fill();
  ctx.fillStyle = PAL.ink; ctx.font = '600 11px "Segoe UI", "Leelawadee UI", sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillText(tr('adv.badge', { t: mmss(e) }), R.x + 22, R.y + R.h / 2 + 0.5); ctx.textBaseline = 'alphabetic';
}

// the expedition pane (drawn by main.js beside the kingdom, outside the kingdom's clip)
export function drawPane(ctx, t, dt) {
  const P = ADV.pane, e = S.exp;
  if (!P || !e) return;
  ADV.fade = Math.min(1, ADV.fade + (dt || 0.1) * 2.5);
  const mode = P.v ? (P.w < 230 ? 'narrow' : 'card') : 'wide';
  ctx.save();
  ctx.beginPath(); ctx.rect(P.x, P.y, P.w, P.h); ctx.clip();
  ctx.globalAlpha = 0.35 + ADV.fade * 0.65;
  scenePane(ctx, t, e, P, mode);
  ctx.restore();
  // the seam between the kingdom and the journey: a soft shadow and a parchment rule
  ctx.save();
  if (P.v) {
    const g = ctx.createLinearGradient(0, P.y - 10, 0, P.y); g.addColorStop(0, alpha(PAL.ink, 0)); g.addColorStop(1, alpha(PAL.ink, 0.22));
    ctx.fillStyle = g; ctx.fillRect(P.x, P.y - 10, P.w, 10);
    ctx.fillStyle = PAL.parchment; ctx.fillRect(P.x, P.y, P.w, 3); ctx.fillStyle = alpha(PAL.ink, 0.35); ctx.fillRect(P.x, P.y + 3, P.w, 1);
  } else {
    const g = ctx.createLinearGradient(P.x - 12, 0, P.x, 0); g.addColorStop(0, alpha(PAL.ink, 0)); g.addColorStop(1, alpha(PAL.ink, 0.22));
    ctx.fillStyle = g; ctx.fillRect(P.x - 12, P.y, 12, P.h);
    ctx.fillStyle = PAL.parchment; ctx.fillRect(P.x, P.y, 3, P.h); ctx.fillStyle = alpha(PAL.ink, 0.35); ctx.fillRect(P.x + 3, P.y, 1, P.h);
  }
  ctx.restore();
}
function scenePane(ctx, t, e, R, mode) {
  ctx.textAlign = 'left';
  const ph = phaseNow(), mm = mmss(e);
  const w = WORLDS[e.dest] || WORLDS.wild, x = R.x + (R.v ? 0 : 4), y = R.y + (R.v ? 4 : 0), W = R.w - (R.v ? 0 : 4), H = R.h - (R.v ? 4 : 0);
  const narrow = mode === 'narrow', wide = mode === 'wide', capH = narrow ? 30 : 22;
  // sky, far range, near hills, ground and a passing foreground: scrolling with the party's footsteps
  const walking = ['walk', 'out', 'home', 'climb'].includes(ph.kind), home = ph.kind === 'home';
  const dist = e.t * 14 * (home ? -1 : 1);
  const g = ctx.createLinearGradient(0, y, 0, y + H); g.addColorStop(0, w.sky[0]); g.addColorStop(1, w.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(x, y, W, H);
  const gy = narrow ? y + H - capH - 10 : y + (H - capH) * 0.8;
  if (e.dest === 'star' || ph.kind === 'camp') { ctx.fillStyle = alpha('#ffffff', 0.85); for (let i = 0; i < 18; i++) { const sx = x + ((i * 53.3) % W), sy = y + 8 + ((i * 29.7) % (H * 0.35)); ctx.fillRect(sx, sy, 1.5, 1.5); } }
  // the same sun and moon as at home, and slow clouds
  const dl = daylight(), sr = clamp(H * 0.07, 5, 12), sx = x + W * (wide ? 0.82 : 0.78), sy = y + H * (0.36 - dl * 0.16);
  A.drawGlow(ctx, sx, sy, sr * 4, dl > 0.4 ? PAL.emberHot : PAL.mist, 0.45);
  ctx.fillStyle = dl > 0.4 ? '#fff3dc' : '#eef0ff'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
  if (dl > 0.25) { ctx.fillStyle = alpha('#ffffff', 0.6); for (let i = 0; i < 3; i++) { const cxx = x + (((i * 0.37 + t * 0.0025) % 1) * (W + 80)) - 40, cyy = y + H * (0.12 + i * 0.07); ctx.beginPath(); ctx.ellipse(cxx, cyy, sr * 2.4, sr * 0.7, 0, 0, TAU); ctx.ellipse(cxx + sr, cyy - sr * 0.4, sr * 1.3, sr * 0.7, 0, 0, TAU); ctx.fill(); } }
  layer(ctx, x, W, gy - H * 0.2, H * 0.32, w.far, dist * 0.12, 0.9, e.dest);
  layer(ctx, x, W, gy - H * 0.06, H * 0.22, w.mid, dist * 0.35, 1.7, e.dest);
  ctx.fillStyle = w.ground; ctx.fillRect(x, gy, W, H - (gy - y));
  // a worn path the party follows
  ctx.fillStyle = alpha('#ffffff', 0.18); ctx.fillRect(x, gy + 2, W, Math.max(3, H * 0.03));
  ctx.fillStyle = alpha('#ffffff', 0.25); for (let i = 0; i < 14; i++) { const px = x + (((i * 47 - dist) % W) + W) % W; ctx.fillRect(px, gy + 6 + (i % 3) * 5, 6, 1.5); }
  const s = clamp(H * (wide ? 0.19 : 0.17), 12, 44), cx = x + W * (wide ? 0.38 : 0.42);
  scene(ctx, ph, cx, gy, s, t, w, x, W, H, y);
  PARTY.forEach((p, i) => {
    p.moving = walking || ph.kind === 'river'; p.facing = home ? -1 : 1; p.phase = t * 6.5 + i * 1.6;
    const sit = ph.kind === 'camp', jump = ph.kind === 'find' ? Math.abs(Math.sin(t * 4 + i)) * s * 0.45 : 0;
    const px = cx - (home ? -1 : 1) * i * s * 1.1, py = gy + (ph.kind === 'river' ? s * 0.25 : 0) - jump + (sit ? s * 0.25 : 0);
    ctx.fillStyle = alpha('#3b2e45', 0.16); ctx.beginPath(); ctx.ellipse(px, gy + 1, s * 0.4, s * 0.1, 0, 0, TAU); ctx.fill();
    A.drawPerson(ctx, px, py, s * (sit ? 0.85 : 1), p, t);
  });
  if (ph.kind === 'river') { ctx.fillStyle = alpha(PAL.water, 0.75); ctx.fillRect(x, gy + s * 0.05, W, s * 0.4); ctx.strokeStyle = alpha('#ffffff', 0.7); ctx.lineWidth = 1; for (let i = 0; i < 8; i++) { const px = x + ((i * 41 + t * 12) % W); ctx.beginPath(); ctx.moveTo(px, gy + s * 0.2); ctx.lineTo(px + 8, gy + s * 0.2); ctx.stroke(); } }
  fore(ctx, x, W, gy, H, y, dist, e.dest, s, capH);
  if (dl < 0.7) { ctx.fillStyle = alpha('#3b2e55', (0.7 - dl) * 0.45); ctx.fillRect(x, y, W, H); if (ph.kind === 'camp') A.drawGlow(ctx, cx + s * 1.6, gy - s * 0.4, s * 4, PAL.emberHot, 0.6); }
  // caption and progress
  const cap = tr('adv.' + ph.kind, { place: tr('dest.' + e.dest) });
  ctx.fillStyle = alpha(PAL.parchment, 0.94); ctx.fillRect(x, y + H - capH, W, capH);
  ctx.fillStyle = PAL.teal; ctx.fillRect(x, y + H - 3, W * clamp(e.t / e.total), 3);
  ctx.fillStyle = PAL.ink; ctx.font = `600 ${narrow ? 10 : 11}px "Segoe UI", "Leelawadee UI", sans-serif`; ctx.textBaseline = 'middle';
  const tw = ctx.measureText(mm).width + 14, cyc = y + H - capH / 2 - 1;
  const fit = (str, room) => { let c = str; while (c.length > 4 && ctx.measureText(c).width > room) c = c.slice(0, -2); return c === str ? str : c.trimEnd() + '…'; };
  if (narrow) {
    const words = cap.split(' '), l1 = [];
    while (words.length && ctx.measureText([...l1, words[0]].join(' ')).width <= W - 14) l1.push(words.shift());
    if (!l1.length) l1.push(words.shift() || '');
    ctx.fillText(fit(l1.join(' '), W - 14), x + 7, y + H - capH + 9);
    if (words.length) ctx.fillText(fit(words.join(' '), W - 14 - tw), x + 7, y + H - capH + 21);
  } else ctx.fillText(fit(cap, W - 16 - tw), x + 8, cyc);
  ctx.textAlign = 'right'; ctx.fillStyle = alpha(PAL.ink, 0.6); ctx.fillText(mm, x + W - 8, narrow ? y + H - capH + 21 : cyc); ctx.textAlign = 'left';
  // the close mark and the destination tag
  const c = closeMark(R);
  ctx.fillStyle = alpha(PAL.parchment, 0.9); ctx.beginPath(); ctx.arc(c.x, c.y, 8, 0, TAU); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.6); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(c.x - 3, c.y - 3); ctx.lineTo(c.x + 3, c.y + 3); ctx.moveTo(c.x + 3, c.y - 3); ctx.lineTo(c.x - 3, c.y + 3); ctx.stroke();
  const dn = tr('dest.' + e.dest), fs = narrow ? 10 : 11;
  ctx.font = `600 ${fs}px "Segoe UI", "Leelawadee UI", sans-serif`;
  const tx = R.v ? x + 6 : c.x + 14, dw = Math.min(R.v ? W - 34 : W - 120, ctx.measureText(dn).width + 26), dh = fs + 7;
  ctx.fillStyle = alpha(PAL.parchment, 0.88); ctx.beginPath(); ctx.roundRect(tx, c.y - dh / 2, dw, dh, dh / 2); ctx.fill();
  ctx.fillStyle = PAL.ink; ctx.fillText('✦ ' + fit(dn, dw - 24), tx + 6, c.y + 0.5);
  ctx.textBaseline = 'alphabetic';
}
// a near layer that slides past faster than the hills: what you would brush past on the road
function fore(ctx, x, W, gy, H, y, dist, dest, s, capH) {
  const bottom = y + H - capH;
  for (let i = 0; i < 5; i++) {
    // uneven spacing and sizes, so the near ground never reads as a fence
    const r = ((i * 0.618) % 1), span = W + 160, px = x + ((((i * 157 + r * 90) - dist * 1.6) % span) + span) % span - 80, py = bottom + 2, k = 0.6 + r * 0.8;
    ctx.fillStyle = alpha('#3b2e45', 0.24);
    if (dest === 'crown') { if (i % 2) { ctx.fillRect(px, py - s * 1.2 * k, s * 0.42, s * 1.2 * k); ctx.fillRect(px - s * 0.1, py - s * 1.3 * k, s * 0.62, s * 0.14); } else { ctx.beginPath(); ctx.ellipse(px, py, s * 0.6 * k, s * 0.3 * k, -0.2, Math.PI, 0); ctx.fill(); } }
    else if (dest === 'deep') { ctx.beginPath(); ctx.moveTo(px - s * 0.4 * k, py); ctx.lineTo(px, py - s * 1.2 * k); ctx.lineTo(px + s * 0.4 * k, py); ctx.fill(); }
    else if (dest === 'star') { ctx.beginPath(); ctx.ellipse(px, py, s * 0.8 * k, s * 0.45 * k, 0, Math.PI, 0); ctx.fill(); }
    else { for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.ellipse(px + (j - 1.5) * s * 0.3, py - s * 0.25, s * 0.25, s * (0.35 + (j % 2) * 0.2), 0, 0, TAU); ctx.fill(); } }
  }
}
function layer(ctx, x, W, base, h, col, off, f, dest) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, base + h);
  for (let i = 0; i <= 24; i++) {
    const u = i / 24, wx = u * W + off;
    let yy = base - Math.abs(Math.sin(wx * 0.02 * f) * 0.6 + Math.sin(wx * 0.047 * f) * 0.4) * h * 0.7;
    if (dest === 'deep') yy = base - h * 0.2 - Math.abs(Math.sin(wx * 0.05)) * h * 0.3;
    if (dest === 'crown' && f < 1 && Math.sin(wx * 0.013) > 0.7) yy = base - h * 0.95;   // ruined towers on the skyline
    ctx.lineTo(x + u * W, yy);
  }
  ctx.lineTo(x + W, base + h); ctx.fill();
  if (dest === 'deep') { ctx.fillStyle = col; ctx.fillRect(x, base - h * 1.9, W, h * 0.5); }
}
function scene(ctx, ph, cx, gy, s, t, w, x, W, H, y) {
  const k = ph.kind;
  if (k === 'camp') {
    const fx = cx + s * 1.6;
    ctx.fillStyle = PAL.wood2; ctx.fillRect(fx - s * 0.5, gy - s * 0.12, s, s * 0.12);
    for (const [c, r] of [[PAL.ember, 0.45], [PAL.emberHot, 0.3]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(fx - s * r, gy - s * 0.1); ctx.quadraticCurveTo(fx + Math.sin(t * 9) * s * 0.1, gy - s * (r * 2.6), fx + s * r, gy - s * 0.1); ctx.fill(); }
    A.drawGlow(ctx, fx, gy - s * 0.4, s * 3, PAL.emberHot, 0.5);
    ctx.fillStyle = PAL.coral; ctx.beginPath(); ctx.moveTo(cx - s * 3.4, gy); ctx.lineTo(cx - s * 2.6, gy - s * 1.4); ctx.lineTo(cx - s * 1.8, gy); ctx.fill();
  } else if (k === 'ruin' || k === 'find') {
    const rx = cx + s * 2.4;
    if (k === 'ruin') { ctx.fillStyle = PAL.stone; for (const [dx, hh] of [[0, 2.4], [1.2, 1.6], [2.4, 2.0]]) ctx.fillRect(rx + dx * s, gy - hh * s, s * 0.5, hh * s); ctx.fillStyle = PAL.stone2; ctx.fillRect(rx - s * 0.2, gy - 2.6 * s, s * 1.9, s * 0.3); }
    else {
      const o = clamp(ph.k * 3);
      ctx.fillStyle = PAL.wood; ctx.fillRect(rx, gy - s * 0.6, s * 1.1, s * 0.6);
      ctx.save(); ctx.translate(rx, gy - s * 0.6); ctx.rotate(-o * 1.1); ctx.fillStyle = PAL.wood2; ctx.fillRect(0, -s * 0.3, s * 1.1, s * 0.3); ctx.restore();
      ctx.fillStyle = PAL.gold; ctx.fillRect(rx + s * 0.25, gy - s * 0.6, s * 0.12, s * 0.6);
      if (o > 0.5) { A.drawGlow(ctx, rx + s * 0.55, gy - s * 0.9, s * 3, PAL.gold, o); ctx.fillStyle = alpha(PAL.gold, 0.8); for (let i = 0; i < 6; i++) { const a = t * 2 + i; ctx.fillRect(rx + s * 0.55 + Math.cos(a) * s * (0.6 + (t + i) % 1), gy - s * 1.2 - ((t * 0.7 + i / 6) % 1) * s * 1.5, 2, 2); } }
    }
  } else if (k === 'critter') {
    const bx = cx + s * (2.2 + Math.sin(t * 2) * 0.4), hop = Math.abs(Math.sin(t * 6)) * s * 0.3;
    ctx.fillStyle = mixHex(w.mid, PAL.coral, 0.4); ctx.beginPath(); ctx.ellipse(bx, gy - s * 0.35 - hop, s * 0.45, s * 0.32, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fffaf2'; ctx.beginPath(); ctx.arc(bx - s * 0.15, gy - s * 0.45 - hop, s * 0.08, 0, TAU); ctx.fill(); ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.arc(bx - s * 0.17, gy - s * 0.45 - hop, s * 0.04, 0, TAU); ctx.fill();
  } else if (k === 'map') {
    ctx.fillStyle = PAL.parchment; ctx.save(); ctx.translate(cx + s * 0.6, gy - s * 1.1); ctx.rotate(Math.sin(t) * 0.05); ctx.fillRect(-s * 0.6, -s * 0.4, s * 1.2, s * 0.8); ctx.strokeStyle = PAL.coral; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(-s * 0.4, s * 0.2); ctx.quadraticCurveTo(0, -s * 0.3, s * 0.4, s * 0.1); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  } else if (k === 'crystal') {
    for (const [dx, hh, c] of [[1.6, 1.4, PAL.core], [2.2, 2.0, PAL.lavender], [2.8, 1.1, PAL.core]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx + (dx - 0.25) * s, gy); ctx.lineTo(cx + dx * s, gy - hh * s); ctx.lineTo(cx + (dx + 0.25) * s, gy); ctx.fill(); A.drawGlow(ctx, cx + dx * s, gy - hh * s * 0.5, s * 1.6, c, 0.4 + 0.2 * Math.sin(t * 2 + dx)); }
  } else if (k === 'climb') {
    ctx.strokeStyle = PAL.wood2; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, gy - s * 0.2); ctx.lineTo(x + W, gy - s * 2.2); ctx.stroke();
  }
}
