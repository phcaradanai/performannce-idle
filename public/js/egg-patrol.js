// Easter egg: "Constable Juniper's Bad Shift". An original police-uniformed survivor sprints along the
// event road with a shambling, cartoon (and entirely bloodless) horde at her heels. She skids, turns,
// pops off three shots that only daze them, takes a radio call, answers it with her whole body while the
// horde closes in, does a double-take, and runs on.
// The horde: pastel, hunched, mismatched and a little silly. Nothing here is graphic; every hit is a comic
// starburst, a swirl of dizzy stars or a hat sent spinning into the air.
import { cam } from './cam.js';
import { PAL, alpha, clamp, lerp, smooth, TAU, mixHex, theme, themeGen, H } from './util.js';
import { t as tr } from './i18n.js';
import { sfx } from './audio.js';
import { RIG } from './artdir.js';
import { drawRig } from './rig.js';
import { MODELS } from './models/index.js';

// Living Ink: Juniper and the horde are rigged models (js/models/constable.js, shambler.js); the painters keep the
// previous drawings for the Lab's version comparison
let OLD = false;
const rigged = (id) => (RIG && !OLD && MODELS[id]) || null;
const HATS = { tuft: 'tuft', cone: 'hatCone', party: 'hatParty', bun: 'hatBun', bowler: 'hatBowler' };

let INK = '#4e3e4d', inkGen = -1;
const CREAM = '#fff5dc';
const NAVY = '#44629a', NAVY2 = '#2f4673', SKIN = '#f3c9a8', HAIR = '#6d4a3a', BOOT = '#2b2630', GOLD = '#f2c75a';
const ZSKIN = '#a9c99b', ZSKIN2 = '#86a67c';

const win = (a, a0, a1) => clamp((a - a0) / (a1 - a0));
const eo = (k) => 1 - (1 - k) * (1 - k);
const ei = (k) => k * k;
const oval = (g, x, y, rx, ry, fill, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.3, rx), Math.max(0.3, ry), rot, 0, TAU); g.fillStyle = fill; g.fill(); };
const poly = (g, pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
function limb(g, x, y, a1, l1, a2, l2, w, col) {
  const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1, ex = kx + Math.sin(a2) * l2, ey = ky + Math.cos(a2) * l2;
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.lineTo(ex, ey); g.stroke();
  return [kx, ky, ex, ey];
}
function star(g, x, y, r, fill, rot = 0, n = 5, inner = 0.45) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * TAU - Math.PI / 2, rr = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fillStyle = fill; g.fill();
}
function comicWord(g, text, x, y, size, fill, a, rot = -0.1) {
  if (a <= 0.02) return;
  g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot);
  g.font = `900 ${Math.round(size)}px "Segoe UI", "Leelawadee UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = Math.max(2.5, size * 0.28); g.strokeStyle = INK; g.strokeText(text, 0, 0);
  g.fillStyle = fill; g.fillText(text, 0, 0); g.restore();
}

// ------------------------------------------------------------------ Constable Juniper
// pose: run phase, stride amount, lean, aim, recoil, radio, gesture, panic, hat lift, talk, skid
function drawOfficer(g, u, P) {
  const { run = 0, amt = 0, lean = 0, aim = 0, recoil = 0, radio = 0, gest = '', gt = 0, panic = 0, hatUp = 0, talk = 0, skid = 0, t = 0, ledOn = 0 } = P;
  const rm = rigged('constable');
  if (rm) {
    oval(g, 0, 0, u * 0.52, u * 0.1, alpha(INK, 0.22));
    const base = skid ? 'skid' : amt > 0.05 ? 'run' : 'stand', tt = amt > 0.05 && !skid ? run / (TAU * 2.6) : t;
    const o = aim > 0.02 ? { clip: 'aim', from: base, mix: aim } : radio > 0.02 ? { clip: 'radio', from: base, mix: radio }
      : gest === 'shrug' ? { clip: 'shrug', from: base, mix: smooth(gt) } : { clip: base };
    g.save(); g.translate(0, -hatUp * u * 0.2); g.rotate(lean * 0.5 - recoil * 0.05); g.scale(u, u); drawRig(g, rm, { t: tt, ...o }); g.restore();
    return;
  }
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  oval(g, 0, 0, u * 0.52, u * 0.1, alpha(INK, 0.22));
  const bob = amt ? Math.abs(Math.sin(run)) * 0.07 * u * amt : Math.sin(t * 2.2) * 0.008 * u;
  g.translate(0, -bob);
  // legs
  const legs = (far) => {
    const o = far ? Math.PI : 0;
    let a = Math.sin(run + o) * 0.95 * amt, b = a - (0.35 + 0.95 * Math.max(0, Math.cos(run + o))) * amt;
    if (skid) { a = far ? -0.55 : 0.8; b = far ? -0.75 : 0.9; }
    if (!amt && !skid) { a = far ? -0.07 : 0.07; b = a; }
    const col = far ? H('#26385c') : NAVY2;
    const q = limb(g, far ? -0.03 * u : 0.03 * u, -0.76 * u, a, 0.4 * u, b, 0.38 * u, 0.15 * u, col);
    oval(g, q[2] + 0.05 * u, q[3] - 0.015 * u, 0.13 * u, 0.065 * u, far ? H('#1f1c26') : BOOT, (b > 0.4 ? -0.3 : 0.1));
  };
  legs(true); legs(false);
  // upper body, hinged at the hips
  g.save(); g.translate(0, -0.76 * u); g.rotate(lean - recoil * 0.1); g.translate(0, 0.76 * u);
  // ponytail (behind): streams with the run, swings when she turns
  const sw = Math.sin(run * 1 + 1) * 0.12 * amt + (skid ? 0.3 : 0) + Math.sin(t * 2.4) * 0.03;
  g.strokeStyle = HAIR; g.lineWidth = 0.13 * u;
  g.beginPath(); g.moveTo(-0.16 * u, -1.58 * u); g.quadraticCurveTo(-0.38 * u, -1.52 * u + sw * u, -0.44 * u - amt * 0.12 * u, -1.28 * u + sw * u * 2); g.stroke();
  oval(g, -0.17 * u, -1.57 * u, 0.045 * u, 0.06 * u, H('#d95b58'));
  // far arm
  const armBase = [0.0, -1.27 * u];
  const arm = (far) => {
    const sx = armBase[0] + (far ? -0.03 : 0.03) * u, sy = armBase[1] - (gest === 'shrug' ? smooth(gt) * 0.05 * u : 0);
    let a = 0, b = 0, col = far ? H('#2f4673') : NAVY;
    if (amt > 0.05) { const ph = run + (far ? 0 : Math.PI); a = Math.sin(ph) * 0.95 * amt; b = a + 1.25 * amt + 0.1; }
    else { a = far ? -0.08 : 0.08; b = a + 0.08; }
    if (aim) { const rc = recoil * 0.28; a = lerp(a, (far ? 1.32 : 1.5) + rc, aim); b = lerp(b, (far ? 1.5 : 1.55) + rc, aim); }
    if (!far) {
      if (radio) { a = lerp(a, 0.4, radio); b = lerp(b, 3.15, radio); }
      if (gest === 'halt') { a = lerp(a, 1.25, gt); b = lerp(b, 1.4, gt); }
      else if (gest === 'shrug') { const w = smooth(gt); a = lerp(a, 0.32, w); b = lerp(b, 1.78 + Math.sin(t * 9) * 0.08, w); }
      else if (gest === 'point') { const w = smooth(gt); a = lerp(a, 1.5, w); b = lerp(b, 1.52 + Math.sin(t * 8) * 0.07, w); }
      else if (gest === 'freeze') { a = lerp(a, 0.9, gt); b = lerp(b, 1.8, gt); }
    } else {
      if (gest === 'shrug') { const w = smooth(gt); a = lerp(a, -0.18, w); b = lerp(b, 1.55 - Math.sin(t * 9) * 0.08, w); }
      if (gest === 'freeze') { a = lerp(a, -0.9, gt); b = lerp(b, -1.8, gt); }
    }
    const q = limb(g, sx, sy, a, 0.28 * u, b, 0.27 * u, 0.12 * u, col);
    return { q, a, b };
  };
  const farArm = arm(true);
  oval(g, farArm.q[2], farArm.q[3], gest === 'shrug' && gt > 0.3 ? 0.09 * u : 0.06 * u, 0.06 * u, SKIN);
  // torso
  g.fillStyle = NAVY; g.beginPath(); g.roundRect(-0.2 * u, -1.33 * u, 0.4 * u, 0.6 * u, 0.1 * u); g.fill();
  g.strokeStyle = alpha(INK, 0.5); g.lineWidth = Math.max(0.8, 0.025 * u); g.stroke();
  g.fillStyle = H('#1f2638'); g.fillRect(-0.2 * u, -0.8 * u, 0.4 * u, 0.07 * u);                              // belt
  g.fillStyle = GOLD; g.fillRect(-0.03 * u, -0.8 * u, 0.08 * u, 0.07 * u);
  g.fillStyle = H('#7a5640'); g.beginPath(); g.roundRect(-0.2 * u, -0.74 * u, 0.12 * u, 0.2 * u, 0.03 * u); g.fill();   // holster
  poly(g, [[0.0, -1.33 * u], [0.1 * u, -1.33 * u], [0.04 * u, -1.2 * u]], H('#e6eef6'));                     // collar
  star(g, 0.07 * u, -1.1 * u, 0.075 * u, GOLD, 0, 5, 0.5);                                                  // badge
  // shoulder radio: antenna and a little light that blinks when a call comes in
  g.fillStyle = H('#3a3541'); g.beginPath(); g.roundRect(0.1 * u, -1.28 * u, 0.1 * u, 0.15 * u, 0.025 * u); g.fill();
  g.strokeStyle = H('#3a3541'); g.lineWidth = Math.max(0.8, 0.02 * u); g.beginPath(); g.moveTo(0.17 * u, -1.28 * u); g.lineTo(0.2 * u, -1.55 * u); g.stroke();
  oval(g, 0.2 * u, -1.56 * u, 0.025 * u, 0.025 * u, ledOn ? (Math.sin(t * 26) > 0 ? H('#ff7a6b') : H('#ffd0c8')) : H('#8fbf9a'));
  // neck + head
  g.fillStyle = SKIN; g.fillRect(-0.04 * u, -1.4 * u, 0.1 * u, 0.1 * u);
  g.save();
  const tilt = gest === 'shrug' ? Math.sin(win(gt, 0, 1) * 1.2) * 0.2 : gest === 'halt' ? -0.06 : panic * 0.1;
  g.translate(0.02 * u, -1.5 * u); g.rotate(tilt); g.translate(-0.02 * u, 1.5 * u);
  oval(g, 0.02 * u, -1.52 * u, 0.2 * u, 0.205 * u, SKIN); g.strokeStyle = alpha(INK, 0.45); g.lineWidth = Math.max(0.8, 0.025 * u); g.stroke();
  oval(g, 0.12 * u, -1.46 * u, 0.04 * u, 0.025 * u, alpha(H('#e98d86'), 0.55));                               // cheek
  // eyes
  const ex = 0.09 * u, ey = -1.55 * u;
  if (panic > 0.3) {
    for (const dx of [0, 0.095 * u]) { oval(g, ex + dx, ey, 0.052 * u, 0.065 * u, '#fff'); g.strokeStyle = alpha(INK, 0.6); g.lineWidth = 0.7; g.stroke(); oval(g, ex + dx + 0.012 * u, ey, 0.018 * u, 0.02 * u, INK); }
    g.strokeStyle = INK; g.lineWidth = Math.max(0.8, 0.025 * u); g.beginPath(); g.moveTo(ex - 0.04 * u, ey - 0.1 * u); g.lineTo(ex + 0.02 * u, ey - 0.08 * u); g.moveTo(ex + 0.07 * u, ey - 0.085 * u); g.lineTo(ex + 0.14 * u, ey - 0.11 * u); g.stroke();
  } else {
    const blink = ((t * 1.1) % 3.7) < 0.1 ? 0.3 : 1;
    for (const dx of [0, 0.095 * u]) oval(g, ex + dx, ey, 0.026 * u, 0.04 * u * blink, INK);
    g.strokeStyle = alpha(INK, 0.8); g.lineWidth = Math.max(0.8, 0.022 * u);
    const bd = aim ? 0.04 * u : gest === 'shrug' ? -0.015 * u : 0;   // aiming: a determined frown
    g.beginPath(); g.moveTo(ex - 0.03 * u, ey - 0.075 * u + bd * 0.4); g.lineTo(ex + 0.035 * u, ey - 0.075 * u - bd * 0.3); g.moveTo(ex + 0.07 * u, ey - 0.075 * u - bd * 0.3); g.lineTo(ex + 0.13 * u, ey - 0.075 * u + bd * 0.4); g.stroke();
  }
  // mouth
  const my = -1.43 * u;
  if (panic > 0.3) oval(g, 0.1 * u, my + 0.02 * u, 0.05 * u, 0.06 * u * (0.85 + 0.15 * Math.sin(t * 30)), H('#7b3a3a'));
  else if (talk > 0.05) oval(g, 0.1 * u, my, 0.04 * u, (0.012 + Math.abs(Math.sin(t * 13)) * 0.032) * u, H('#7b3a3a'));
  else if (amt > 0.3) oval(g, 0.1 * u, my, 0.035 * u, 0.028 * u, H('#7b3a3a'));
  else { g.strokeStyle = alpha(INK, 0.7); g.lineWidth = Math.max(0.8, 0.02 * u); g.beginPath(); g.moveTo(0.07 * u, my); g.quadraticCurveTo(0.1 * u, my + 0.025 * u, 0.14 * u, my - 0.005 * u); g.stroke(); }
  // sweat drops when it gets close
  if (panic > 0.3) { const k = (t * 2.4) % 1; oval(g, -0.17 * u - k * 0.05 * u, -1.6 * u + k * 0.25 * u, 0.025 * u, 0.04 * u, alpha(H('#a9d4ec'), 1 - k)); }
  // police cap: dome, band, visor and a gold badge; it jumps when she is startled
  g.save(); g.translate(0, -hatUp * u); g.rotate(hatUp * 0.25);
  g.fillStyle = NAVY2; g.beginPath(); g.ellipse(0.0, -1.64 * u, 0.235 * u, 0.2 * u, 0, Math.PI, TAU); g.lineTo(0.235 * u, -1.63 * u); g.lineTo(-0.235 * u, -1.63 * u); g.fill();
  g.fillStyle = H('#1f2f52'); g.fillRect(-0.235 * u, -1.67 * u, 0.47 * u, 0.06 * u);
  oval(g, 0.19 * u, -1.62 * u, 0.2 * u, 0.04 * u, H('#1b1a24'), -0.05);                                      // the visor
  star(g, 0.13 * u, -1.71 * u, 0.05 * u, GOLD, 0, 5, 0.5);
  g.restore();
  g.restore();                                                                                                // head
  // near arm last, so the hand and what it holds read clearly
  const na = arm(false);
  const hx = na.q[2], hy = na.q[3];
  oval(g, hx, hy, 0.062 * u, 0.062 * u, SKIN);
  if (aim) {   // a compact pistol, drawn small and plain
    g.save(); g.translate(hx, hy); g.rotate(-0.04 - recoil * 0.3);
    g.fillStyle = H('#34303a'); g.beginPath(); g.roundRect(-0.02 * u, -0.05 * u, 0.3 * u, 0.09 * u, 0.02 * u); g.fill();
    g.fillRect(0.0, 0.0, 0.07 * u, 0.13 * u);
    g.restore();
  }
  if (gest === 'halt' && gt > 0.2) { g.save(); g.translate(hx, hy); g.rotate(-0.1); g.fillStyle = SKIN; g.beginPath(); g.roundRect(-0.015 * u, -0.17 * u, 0.1 * u, 0.2 * u, 0.04 * u); g.fill(); g.strokeStyle = alpha(INK, 0.4); g.lineWidth = 0.8; g.stroke(); g.restore(); }
  if (gest === 'point' && gt > 0.2) { g.fillStyle = SKIN; g.beginPath(); g.roundRect(hx, hy - 0.03 * u, 0.17 * u, 0.055 * u, 0.025 * u); g.fill(); }
  if (gest === 'shrug' && gt > 0.3) { oval(g, hx + 0.03 * u, hy - 0.03 * u, 0.09 * u, 0.045 * u, SKIN); }
  g.restore();
  g.restore();
}

// ------------------------------------------------------------------ the horde
const ZK = [
  { tee: H('#e0b457'), pants: H('#7b6a5c'), hat: 'tuft', sz: 1.0 },
  { tee: H('#b9a5d6'), pants: H('#6a7396'), hat: 'cone', sz: 1.06 },
  { tee: H('#e98d86'), pants: H('#6d6a78'), hat: 'party', sz: 0.94 },
  { tee: H('#9ec7d9'), pants: H('#8f7f6a'), hat: 'bun', sz: 1.0, slippers: true },
  { tee: H('#a7b88d'), pants: H('#5f5560'), hat: 'bowler', sz: 1.1, tie: true },
  { tee: H('#d9a38c'), pants: H('#6a7a6a'), hat: 'bald', sz: 0.92 },
  { tee: H('#c9c1a4'), pants: H('#7d6a7a'), hat: 'tuft', sz: 1.03 },
  { tee: H('#b8d1a6'), pants: H('#8a7468'), hat: 'bun', sz: 0.97 },
];
function drawZombie(g, u, Z) {
  const { ph = 0, kind = 0, daze = 0, trip = 0, t = 0, hatOff = false } = Z;
  const K = ZK[kind % ZK.length];
  const rm = rigged('shambler');
  if (rm) {
    const us = u * K.sz, hide = Object.values(HATS).filter((id) => hatOff || id !== HATS[K.hat]);
    if (!K.tie) hide.push('tie');
    oval(g, 0, 0, us * 0.5, us * 0.1, alpha(INK, 0.2));
    const o = trip > 0.02 ? { clip: 'trip', from: 'shamble', mix: trip } : daze > 0.3 ? { clip: 'daze' } : { clip: 'shamble' };
    g.save(); g.scale(us, us); drawRig(g, rm, { t: daze > 0.3 ? t : ph / (TAU * 0.9), tint: { tee: K.tee, pants: K.pants }, hide, ...o }); g.restore();
    return;
  }
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  u *= K.sz;
  oval(g, 0, 0, u * 0.5, u * 0.1, alpha(INK, 0.2));
  if (trip > 0) { g.translate(u * 0.2 * trip, -u * 0.05 * trip); g.rotate(trip * 1.35); }
  const sh = Math.sin(ph), bob = Math.abs(sh) * 0.05 * u;
  g.translate(0, -bob);
  // shuffling legs, one of them dragging
  for (const far of [true, false]) {
    const a = far ? 0.28 + sh * 0.18 : sh * 0.5, b = far ? a - 0.1 : a - Math.max(0, Math.cos(ph)) * 0.5;
    const q = limb(g, far ? -0.03 * u : 0.03 * u, -0.72 * u, a, 0.38 * u, b, 0.36 * u, 0.15 * u, far ? shadeHex(K.pants) : K.pants);
    if (K.slippers && !far) { oval(g, q[2] + 0.06 * u, q[3], 0.15 * u, 0.08 * u, H('#f0b4c4')); oval(g, q[2] + 0.12 * u, q[3] - 0.1 * u, 0.04 * u, 0.1 * u, H('#f0b4c4'), -0.2); }
    else if (kind === 5 && !far) oval(g, q[2] + 0.04 * u, q[3], 0.1 * u, 0.05 * u, ZSKIN);            // a missing shoe
    else oval(g, q[2] + 0.05 * u, q[3] - 0.01 * u, 0.12 * u, 0.06 * u, H('#5a4a52'));
  }
  g.save(); g.translate(0, -0.72 * u); g.rotate(0.38 + sh * 0.05); g.translate(0, 0.72 * u);
  // far arm reaching forward
  const reach = (far) => {
    const a = 1.38 + (far ? 0.18 : -0.05) + Math.sin(ph * 2 + (far ? 1 : 0)) * 0.1, b = a + 0.12;
    const q = limb(g, 0.04 * u, -1.15 * u, a, 0.27 * u, b, 0.26 * u, 0.12 * u, far ? shadeHex(K.tee) : K.tee);
    oval(g, q[2], q[3], 0.065 * u, 0.065 * u, far ? ZSKIN2 : ZSKIN);
  };
  reach(true);
  // torso: ragged tee
  g.fillStyle = K.tee; g.beginPath(); g.roundRect(-0.2 * u, -1.25 * u, 0.4 * u, 0.52 * u, 0.08 * u); g.fill();
  g.strokeStyle = alpha(INK, 0.4); g.lineWidth = Math.max(0.8, 0.025 * u); g.stroke();
  g.beginPath(); for (let i = 0; i <= 5; i++) g.lineTo(-0.2 * u + i * 0.08 * u, -0.73 * u + (i % 2 ? 0.1 : 0.02) * u); g.lineTo(0.2 * u, -0.75 * u); g.lineTo(-0.2 * u, -0.75 * u); g.fillStyle = K.tee; g.fill();
  if (K.tie) poly(g, [[0.05 * u, -1.2 * u], [0.11 * u, -1.2 * u], [0.1 * u, -0.9 * u], [0.075 * u, -0.84 * u], [0.05 * u, -0.9 * u]], H('#c1675d'));
  g.fillStyle = alpha('#fff', 0.2); g.fillRect(-0.16 * u, -1.22 * u, 0.06 * u, 0.4 * u);
  // head: a little too big, lolling forward
  g.save(); g.translate(0.1 * u, -1.32 * u); g.rotate(0.28 + Math.sin(ph * 0.5) * 0.06);
  oval(g, 0, 0, 0.22 * u, 0.2 * u, ZSKIN); g.strokeStyle = alpha(INK, 0.45); g.lineWidth = Math.max(0.8, 0.025 * u); g.stroke();
  oval(g, -0.02 * u, 0.1 * u, 0.15 * u, 0.07 * u, alpha(ZSKIN2, 0.6));
  if (!hatOff || K.hat === 'bald') drawZHat(g, u, K.hat);
  // eyes: one big, one small, and neither quite agrees where to look
  if (daze > 0.05) {
    for (const dx of [0.0, 0.1 * u]) { g.strokeStyle = INK; g.lineWidth = Math.max(0.8, 0.02 * u); g.beginPath(); for (let i = 0; i < 26; i++) { const a = i * 0.5, r = 0.004 * u + i * 0.0028 * u; g.lineTo(dx + 0.04 * u + Math.cos(a + t * 8) * r, -0.03 * u + Math.sin(a + t * 8) * r); } g.stroke(); }
  } else {
    oval(g, 0.04 * u, -0.03 * u, 0.07 * u, 0.075 * u, '#fff'); g.strokeStyle = alpha(INK, 0.55); g.lineWidth = 0.7; g.stroke();
    oval(g, 0.055 * u + Math.sin(t * 1.3) * 0.01 * u, -0.025 * u, 0.025 * u, 0.025 * u, INK);
    oval(g, 0.14 * u, -0.02 * u, 0.04 * u, 0.045 * u, '#fff'); g.stroke(); oval(g, 0.14 * u, -0.01 * u, 0.014 * u, 0.014 * u, INK);
  }
  g.strokeStyle = alpha(INK, 0.75); g.lineWidth = Math.max(0.9, 0.025 * u);   // a wobbly, toothy grin
  g.beginPath(); g.moveTo(0.0, 0.11 * u); g.quadraticCurveTo(0.07 * u, 0.15 * u, 0.12 * u, 0.1 * u); g.quadraticCurveTo(0.15 * u, 0.12 * u, 0.17 * u, 0.09 * u); g.stroke();
  g.fillStyle = '#fff'; g.fillRect(0.045 * u, 0.115 * u, 0.026 * u, 0.04 * u); g.fillRect(0.1 * u, 0.1 * u, 0.026 * u, 0.04 * u);
  g.strokeStyle = alpha(H('#f3e2c5'), 0.95); g.lineWidth = Math.max(1, 0.035 * u); g.beginPath(); g.moveTo(-0.06 * u, -0.14 * u); g.lineTo(0.0 * u, -0.07 * u); g.moveTo(0.0 * u, -0.14 * u); g.lineTo(-0.06 * u, -0.07 * u); g.stroke();   // a plaster on the forehead
  g.restore();
  reach(false);
  g.restore();
  if (daze > 0.05) { for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; star(g, Math.cos(a) * 0.3 * u + 0.1 * u, -1.75 * u + Math.sin(a) * 0.07 * u, 0.06 * u, H('#ffe27a'), a, 4, 0.4); } }
  g.restore();
}
const shadeHex = (hex) => { const n = parseInt(hex.slice(1), 16); const c = (v) => Math.max(0, Math.round(v * 0.82)).toString(16).padStart(2, '0'); return '#' + c((n >> 16) & 255) + c((n >> 8) & 255) + c(n & 255); };
function drawZHat(g, u, kind) {
  if (kind === 'cone') {
    poly(g, [[-0.13 * u, -0.17 * u], [0.12 * u, -0.17 * u], [0.04 * u, -0.5 * u], [-0.05 * u, -0.5 * u]], H('#f08a4b'));
    poly(g, [[-0.09 * u, -0.3 * u], [0.095 * u, -0.3 * u], [0.075 * u, -0.38 * u], [-0.07 * u, -0.38 * u]], H('#fff5dc'));
    oval(g, -0.01 * u, -0.17 * u, 0.17 * u, 0.03 * u, H('#d9753d'));
  } else if (kind === 'party') {
    poly(g, [[-0.1 * u, -0.17 * u], [0.12 * u, -0.17 * u], [0.01 * u, -0.5 * u]], H('#7ec3d9'));
    poly(g, [[-0.05 * u, -0.32 * u], [0.075 * u, -0.32 * u], [0.065 * u, -0.38 * u], [-0.03 * u, -0.38 * u]], H('#fff5dc'));
    oval(g, 0.01 * u, -0.52 * u, 0.05 * u, 0.05 * u, H('#f2c75a'));
  } else if (kind === 'bowler') {
    oval(g, 0.0, -0.17 * u, 0.25 * u, 0.04 * u, H('#3b3340'));
    g.fillStyle = H('#4a4050'); g.beginPath(); g.ellipse(0.0, -0.18 * u, 0.15 * u, 0.15 * u, 0, Math.PI, TAU); g.fill();
  } else if (kind === 'bun') {
    oval(g, -0.06 * u, -0.3 * u, 0.1 * u, 0.1 * u, H('#8a6a7a')); oval(g, -0.04 * u, -0.17 * u, 0.2 * u, 0.06 * u, H('#8a6a7a'));
  } else if (kind === 'tuft') {
    g.fillStyle = H('#6a5a48'); g.beginPath(); g.moveTo(-0.12 * u, -0.17 * u); g.lineTo(-0.13 * u, -0.34 * u); g.lineTo(-0.04 * u, -0.24 * u); g.lineTo(0.02 * u, -0.4 * u); g.lineTo(0.07 * u, -0.24 * u); g.lineTo(0.16 * u, -0.3 * u); g.lineTo(0.14 * u, -0.15 * u); g.closePath(); g.fill();
  }
}

// ------------------------------------------------------------------ timeline (seconds)
const T = { enter: 5.2, skid: 6.4, turned: 7.6, shots: [7.9, 8.8, 9.7], lowered: 10.9, radio: 11.3, radioMsg: [11.6, 14.0], reply1: [14.0, 16.2], reply2: [16.2, 18.4], zBub: [16.5, 18.2], double: 18.4, scream: [18.7, 20.2], whip: 19.5, run: 19.9 };
const HORDE = (narrow) => (narrow ? 5 : 8);
const LAG = [0, 0.8, 1.55, 2.5, 3.2, 4.0, 4.9, 5.7], DZ = [0.12, -0.3, 0.22, -0.16, 0.3, -0.34, 0.1, 0.2], LATE = [0, 0.4, -0.3, 0.6, 0.1, 0.5, -0.2, 0.3];

export function renderLastPatrol(g, flow, hover, layer, K) {
  if (inkGen !== themeGen) { inkGen = themeGen; INK = mixHex('#4e3e4d', theme.shadeCol, 0.42); }
  const a = flow.age;
  const { center, unit, roadY, narrow } = K.stageMetrics();
  const u = unit * 1.32, W = cam.W;
  const stopX = clamp(W * 0.6, u * 4, W - u * 3);
  const baseY = (x) => roadY(clamp(x, 0, W));
  const spent = (k) => { flow._sfx ||= {}; if (flow._sfx[k]) return false; flow._sfx[k] = true; return true; };

  // ---- Juniper's path and pose
  let ox, face = 1, P = { t: a };
  const runPhase = a * 15;
  if (a < T.enter) { const k = a / T.enter; ox = lerp(-2.6 * u, stopX, k); P = { ...P, run: runPhase, amt: 1, lean: 0.2, ledOn: 0 }; }
  else if (a < T.skid) { const k = eo(win(a, T.enter, T.skid)); ox = stopX + 0.95 * u * k; P = { ...P, skid: 1, lean: -0.2 * (1 - k) - 0.05 }; if (spent('skid')) { sfx('thud'); } }
  else ox = stopX + 0.95 * u;
  // turning round to face the horde, and back again
  if (a >= T.skid && a < T.turned) { const k = win(a, T.skid + 0.35, T.turned); face = Math.cos(k * Math.PI); }
  else if (a >= T.turned && a < T.whip) face = -1;
  else if (a >= T.whip && a < T.run) face = -Math.cos(win(a, T.whip, T.run) * Math.PI);
  else if (a >= T.run) face = 1;
  // aiming, recoil, radio and the gestures
  let aim = 0, recoil = 0;
  if (a >= T.turned - 0.5 && a < T.lowered) aim = smooth(win(a, T.turned - 0.5, T.turned + 0.1)) * (1 - smooth(win(a, T.lowered - 0.5, T.lowered)));
  for (const ts of T.shots) { const d = a - ts; if (d > 0 && d < 0.45) recoil = Math.max(recoil, Math.pow(1 - d / 0.45, 2)); }
  if (aim) { P = { ...P, aim, recoil, lean: 0.08 - recoil * 0.12 }; if (a >= T.turned && a < T.lowered) P.lean = -0.02 - recoil * 0.1; }
  const radioOn = a >= T.radio && a < T.whip;
  if (radioOn) P = { ...P, radio: smooth(win(a, T.radio, T.radio + 0.5)) * (a < T.reply1[0] + 1.4 ? 1 : 1 - smooth(win(a, T.reply1[0] + 1.4, T.reply1[0] + 2.0))), ledOn: a < T.radioMsg[1] ? 1 : 0 };
  if (a >= T.radio && a < T.radio + 0.5) P.hatUp = 0.12 * Math.sin(win(a, T.radio, T.radio + 0.5) * Math.PI);   // startled by the crackle
  if (a >= T.radioMsg[0] + 0.8 && a < T.reply1[0] + 0.6) { P.gest = 'halt'; P.gt = smooth(win(a, T.radioMsg[0] + 0.8, T.radioMsg[0] + 1.3)); }            // "one moment..." at the horde
  if (a >= T.reply1[0] + 0.5 && a < T.reply2[0]) { P.gest = 'shrug'; P.gt = smooth(win(a, T.reply1[0] + 0.5, T.reply1[0] + 1.0)) * (1 - smooth(win(a, T.reply2[0] - 0.4, T.reply2[0]))); P.talk = 1; }
  if (a >= T.reply2[0] && a < T.double) { P.gest = 'point'; P.gt = smooth(win(a, T.reply2[0], T.reply2[0] + 0.5)); P.talk = 1; }
  if (a >= T.radioMsg[0] + 1.2 && a < T.reply1[0] + 0.5) P.talk = 0.6;
  if (a >= T.double && a < T.run) {   // double-take: freeze, look, jump
    const k = win(a, T.double, T.double + 0.55), jump = a >= T.whip ? Math.sin(win(a, T.whip, T.run) * Math.PI) * 0.35 * u : 0;
    P = { ...P, gest: 'freeze', gt: smooth(k), panic: 1, hatUp: 0.22 * Math.sin(clamp(k * 1.4) * Math.PI), lean: -0.12 };
    P.jump = jump; P.run = 0;
  }
  if (a >= T.run) {
    const k = win(a, T.run, flow.time);
    ox = (stopX + 0.95 * u) + Math.pow(k, 1.5) * (W + 4 * u - stopX);
    P = { ...P, run: runPhase * 1.1, amt: 1, lean: 0.28, panic: 1 - smooth(win(a, T.run + 0.4, T.run + 1.0)), gest: '', t: a };
  }
  const oy = baseY(ox);

  // ---- the horde: one front runner, everyone else follows at their own pace
  const kf = [[0, -7 * u], [T.enter, stopX - 4.2 * u], [T.skid, stopX - 3.8 * u], [T.lowered, stopX - 2.9 * u], [T.radio + 1, stopX - 2.6 * u], [T.double, stopX - 0.95 * u], [T.run, stopX - 0.7 * u], [flow.time, W + 7 * u]];
  let front = kf[kf.length - 1][1];
  for (let i = 0; i < kf.length - 1; i++) if (a >= kf[i][0] && a <= kf[i + 1][0]) { const k = win(a, kf[i][0], kf[i + 1][0]); front = lerp(kf[i][1], kf[i + 1][1], i >= kf.length - 2 ? k * k : k); }
  const N = HORDE(narrow), zs = [];
  const compress = 1 - 0.8 * win(a, T.run, flow.time);
  for (let i = 0; i < N; i++) {
    let zx = front - (LAG[i] + LATE[i] * Math.sin(a * 0.8 + i)) * u * compress, daze = 0, trip = 0, knock = 0, hatOff = false;
    // each shot lands on one of the front three: knock-back, dizzy stars, a trip, a hat sent spinning
    const hits = [7.9 + 0.12, 8.8 + 0.12, 9.7 + 0.12];
    if (i < 3) {
      const h = hits[i], d = a - h;
      if (d > 0) {
        knock = -0.6 * u * Math.pow(Math.max(0, 1 - d / 0.8), 2);
        if (i === 0) daze = d < 1.7 ? 1 - win(a, h + 1.2, h + 1.7) : 0;
        if (i === 1) trip = d < 3.0 ? smooth(win(a, h, h + 0.35)) * (1 - smooth(win(a, h + 2.2, h + 3.0))) : 0;
        if (i === 2) { daze = d < 1.5 ? 1 - win(a, h + 1.0, h + 1.5) : 0; hatOff = d < 1.4; }
      }
    }
    // the party-hat zombie trips over the one lying down and straggles in last
    if (i === 3 && a > 9.2 && a < 12.4) { trip = smooth(win(a, 10.1, 10.5)) * (1 - smooth(win(a, 11.4, 12.2))); knock = -0.9 * u * smooth(win(a, 10.1, 10.6)); }
    zx += knock - (trip && i === 1 ? 0.3 * u : 0);
    if (zx < -3 * u || zx > W + 3 * u) continue;
    zs.push({ i, x: zx, y: baseY(zx) + DZ[i] * u, daze, trip, hatOff });
  }
  zs.sort((p, q) => p.y - q.y);

  // overlay layer: flashes, words and the radio, over everything
  if (layer === 'overlay') {
    // muzzle flashes and tracers
    for (let s = 0; s < 3; s++) {
      const d = a - T.shots[s];
      if (d > 0 && d < 0.09) {
        const mx = ox - 0.9 * u, my = oy - 1.05 * u + recoil * 0.1 * u;
        star(g, mx, my, u * (0.34 - d * 1.5), H('#fff2b8'), d * 20, 7, 0.45);
        star(g, mx, my, u * (0.18 - d * 0.8), H('#ffffff'), 0, 6, 0.5);
        if (spent('shot' + s)) { sfx('pop'); }
        const zt = zs.find((z) => z.i === s);
        if (zt) { g.strokeStyle = alpha(H('#fff6c8'), 1 - d * 9); g.lineWidth = Math.max(1.4, u * 0.05); g.beginPath(); g.moveTo(mx - u * 0.3, my); g.lineTo(lerp(mx - u * 0.3, zt.x + u * 0.3, clamp(d * 14)), lerp(my, zt.y - u * 1.1, clamp(d * 14))); g.stroke(); }
      }
      const h = T.shots[s] + 0.12, e = a - h;
      if (e > 0 && e < 0.55) {   // the comic hit: a starburst and a little word
        const zt = zs.find((z) => z.i === s);
        if (zt) {
          const k = e / 0.55;
          star(g, zt.x + u * 0.25, zt.y - u * 1.3, u * (0.3 + k * 0.5), alpha(H('#ffe27a'), 1 - k), e * 3, 9, 0.5);
          comicWord(g, ['POP!', 'BOP!', 'POOF!'][s], zt.x + u * 0.3, zt.y - u * (1.9 + k * 0.4), u * 0.5, H('#fff6d8'), 1 - k * k, -0.15 + s * 0.15);
          if (s === 2) { const f = clamp(e / 0.55); g.save(); g.translate(zt.x + u * 0.1 + f * u * 0.6, zt.y - u * (1.5 + Math.sin(f * Math.PI) * 1.6)); g.rotate(f * 9); drawZHat(g, u * 0.8, 'party'); g.restore(); }
        }
      }
    }
    // the dust of her skid
    if (a > T.enter && a < T.skid + 0.4) {
      const k = win(a, T.enter, T.skid + 0.4);
      for (let i = 0; i < 6; i++) { const px = ox - u * (0.4 + i * 0.28) * (0.4 + k), py = oy - u * (0.05 + i * 0.07) * (0.5 + k); oval(g, px, py, u * (0.12 + i * 0.03) * (1 + k), u * 0.08 * (1 + k), alpha(H('#f4e8d2'), 0.6 * (1 - k))); }
    }
    // the radio: crackle, a waveform and Dispatch's message
    if (a > T.radio && a < T.radio + 0.7) comicWord(g, 'KZZT!', ox + u * 0.7, oy - u * 2.15, u * 0.4, H('#d9f0d0'), 1 - win(a, T.radio + 0.3, T.radio + 0.7), 0.1);
    if (a > T.radio && spent('radio')) sfx('cameo');
    const mA = Math.min(win(a, T.radioMsg[0], T.radioMsg[0] + 0.3), 1 - win(a, T.radioMsg[1] - 0.3, T.radioMsg[1]));
    if (mA > 0.03) radioBubble(g, ox + u * 1.1, oy - u * 2.7, tr('eg.lastPatrol.radio'), mA, a);
    // the double-take
    if (a > T.double && a < T.run) { const k = win(a, T.double, T.double + 0.4); comicWord(g, '!!', ox + u * 0.1, oy - u * (2.5 + 0.2 * Math.sin(a * 20)), u * 0.7 * (0.6 + 0.4 * k), H('#ffd36a'), 1 - win(a, T.scream[1] - 0.5, T.scream[1]), 0.08); }
    return null;
  }

  // ---- road layer: draw back to front
  const drawZ = (z) => { g.save(); g.translate(z.x, z.y); drawZombie(g, u, { ph: a * 6.4 + z.i * 1.7, kind: z.i, daze: z.daze, trip: z.trip, t: a + z.i, hatOff: z.hatOff }); g.restore(); };
  for (const z of zs) if (z.y < oy) drawZ(z);
  g.save(); g.translate(ox, oy - (P.jump || 0)); g.scale(face === 0 ? 0.001 : face, 1); drawOfficer(g, u, P); g.restore();
  for (const z of zs) if (z.y >= oy) drawZ(z);

  // speech: Juniper's replies, a groan from the horde and the scream
  const talkY = oy - u * 2.4;
  const rA = (r) => Math.min(win(a, r[0], r[0] + 0.3), 1 - win(a, r[1] - 0.3, r[1]));
  K.queueBubble(ox - u * 0.2, talkY, tr('eg.lastPatrol.reply1'), 1, rA(T.reply1));
  K.queueBubble(ox - u * 0.2, talkY, tr('eg.lastPatrol.reply2'), 1, rA(T.reply2));
  const z0 = zs.find((z) => z.i === 0);
  if (z0) K.queueBubble(z0.x, z0.y - u * 2.2, tr('eg.lastPatrol.groan'), 0.95, rA(T.zBub));
  K.queueBubble(ox - u * 0.1, talkY - u * 0.3, tr('eg.lastPatrol.scream'), 1.05, rA(T.scream));
  if (a > T.double + 0.3 && spent('startle')) sfx('pop');
  return { x0: Math.min(ox, ...(zs.length ? zs.map((z) => z.x) : [ox])) - u, y0: oy - u * 2.2, x1: ox + u, y1: oy + u * 0.3, x: ox, y: oy - u };
}

function wrapLines(g, text, maxW) {
  const segs = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)].map((x) => x.segment) : text.split(/(?=\s)/);
  const lines = []; let line = '';
  for (const seg of segs) { if (!line || g.measureText(line + seg).width <= maxW) line += seg; else { lines.push(line.trimEnd()); line = seg.trimStart(); } }
  if (line.trim()) lines.push(line.trimEnd());
  return lines.slice(0, 3);
}
function radioBubble(g, x, y, text, a, t) {
  g.save(); g.globalAlpha = clamp(a);
  g.font = '600 11px "Segoe UI", "Leelawadee UI", Georgia, serif';
  const maxW = Math.min(cam.W - 56, 250), lines = wrapLines(g, text, maxW);
  const tw = Math.max(...lines.map((l) => g.measureText(l).width)), w = Math.min(cam.W - 14, tw + 40), h = lines.length * 14 + 10;
  const px = clamp(x, w / 2 + 7, cam.W - w / 2 - 7), lx = px - w / 2, ly = Math.max(6, y - h);
  const tipX = clamp(x, lx + 10, lx + w - 10);
  g.fillStyle = 'rgba(224, 243, 220, 0.96)'; g.strokeStyle = 'rgba(70, 100, 80, 0.55)'; g.lineWidth = 1.2;
  g.beginPath(); g.roundRect(lx, ly, w, h, 7); g.fill(); g.stroke();
  g.fillStyle = 'rgba(224, 243, 220, 0.96)'; g.beginPath(); g.moveTo(tipX - 4, ly + h); g.lineTo(tipX, ly + h + 5); g.lineTo(tipX + 4, ly + h); g.fill();
  // the little waveform of a crackling signal
  g.strokeStyle = 'rgba(70, 120, 90, 0.9)'; g.lineWidth = 1.2; g.beginPath();
  for (let i = 0; i <= 8; i++) { const yy = ly + h / 2 + Math.sin(t * 22 + i * 1.7) * (i % 2 ? 4 : 2) * (0.6 + 0.4 * Math.sin(t * 5)); i ? g.lineTo(lx + 8 + i * 2, yy) : g.moveTo(lx + 8, yy); }
  g.stroke();
  g.fillStyle = H('#35503f'); g.textAlign = 'left'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, lx + 28, ly + 12 + i * 14));
  g.restore();
}

// ------------------------------------------------------------------ the previous painters, for the Visual Lab's version comparison
const oldP = (fn) => (g, t, clip) => {   // drawn in pixel space at the frame's scale k (the painters size lines in pixels)
  const tf = g.getTransform(), k = Math.hypot(tf.a, tf.b) || 1;
  OLD = true; g.save(); g.scale(1 / k, 1 / k);
  try { fn(g, t, clip, k); } finally { g.restore(); OLD = false; }
};
export const patrolPainters = {
  constable: oldP((g, t, clip, k) => drawOfficer(g, k, { t, run: t * 16, amt: clip === 'run' ? 1 : 0, skid: clip === 'skid' ? 1 : 0, aim: clip === 'aim' ? 1 : 0,
    radio: clip === 'radio' ? 1 : 0, gest: clip === 'shrug' ? 'shrug' : '', gt: 1, talk: clip === 'radio' ? 1 : 0 })),
  shambler: oldP((g, t, clip, k) => drawZombie(g, k, { ph: t * 6.4, kind: 0, t, daze: clip === 'daze' ? 1 : 0, trip: clip === 'trip' ? 1 : 0 })),
};
