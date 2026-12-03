// Staged rare Easter egg mini-cutscenes along the foreground event road.
// Each vignette is cozy watercolor-styled, pop-culture inspired yet original,
// responsive across all dock orientations, and features playful fourth-wall beats.
import { cam, foregroundY } from './cam.js';
import { earn, toast, S } from './world.js';
import { PAL, alpha, clamp, lerp, smooth, TAU, mixHex, theme, themeGen, H } from './util.js';
import { sfx } from './audio.js';
import { t as tr } from './i18n.js';
import { renderLastPatrol, patrolPainters } from './egg-patrol.js';
import { RIG } from './artdir.js';
import { drawRig } from './rig.js';
import { MODELS } from './models/index.js';

// Living Ink: each cast member is a rigged model (js/models/*.js) drawn in the painter's own unit space (feet at the
// origin, s px per unit); the painters below keep the previous drawings for the Lab's version comparison.
let OLD = false;
const rigged = (id) => (RIG && !OLD && MODELS[id]) || null;
function rigAt(g, s, model, o) { g.save(); g.scale(s, s); drawRig(g, model, o); g.restore(); }

let INK = '#4e3e4d', inkGen = -1;
// outlines lean toward the biome's shadow hue instead of staying one fixed near-black
const freshInk = () => { if (inkGen !== themeGen) { inkGen = themeGen; INK = mixHex('#4e3e4d', theme.shadeCol, 0.42); } };
const CREAM = '#fff5dc';

const oval = (g, x, y, rx, ry, fill, rot = 0) => {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.4, rx), Math.max(0.4, ry), rot, 0, TAU);
  g.fillStyle = fill;
  g.fill();
};

const circ = (g, x, y, r, fill) => oval(g, x, y, r, r, fill);

function strokeOval(g, x, y, rx, ry, col, lw = 1.4, rot = 0) {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.4, rx), Math.max(0.4, ry), rot, 0, TAU);
  g.strokeStyle = col;
  g.lineWidth = lw;
  g.stroke();
}

function grad(g, x0, y0, x1, y1, a, b) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, a);
  gr.addColorStop(1, b);
  return gr;
}

const pendingBubbles = [];
function queueBubble(x, y, text, scale = 1, a = 1) {
  if (!text || a <= 0.03) return;
  pendingBubbles.push({ x, y, text, scale, a });
}

export function drawStagedLabels(g) {
  if (!pendingBubbles.length) return;
  for (const b of pendingBubbles) drawBubble(g, b.x, b.y, b.text, b.scale, b.a);
  pendingBubbles.length = 0;
}

function drawBubble(g, x, y, text, scale = 1, a = 1) {
  if (!text || a <= 0.03) return;
  g.save();
  g.globalAlpha = clamp(a);
  const px = clamp(x, 66, cam.W - 66);
  const py = Math.max(24, y);
  g.font = `600 ${Math.round(clamp(11 * scale, 10, 13))}px Georgia, serif`;
  const tw = g.measureText(text).width;
  const w = Math.min(cam.W - 18, tw + 18);
  const h = 22;
  g.fillStyle = 'rgba(255, 249, 236, 0.94)';
  g.strokeStyle = 'rgba(80, 70, 84, 0.48)';
  g.lineWidth = 1.15;
  g.beginPath();
  g.roundRect(px - w / 2, py - h, w, h, 8);
  g.fill();
  g.stroke();
  // Little tail toward actor
  const tipX = clamp(x, px - w / 2 + 12, px + w / 2 - 12);
  g.beginPath();
  g.moveTo(tipX - 4, py);
  g.lineTo(tipX, py + 5);
  g.lineTo(tipX + 4, py);
  g.fill();
  g.fillStyle = H('#4a3d4c');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, px, py - h / 2 + 0.5, w - 12);
  g.restore();
}

function stageMetrics() {
  const narrow = cam.W < 420;
  const center = cam.W * (narrow ? 0.5 : cam.view === 'top' ? 0.52 : 0.48);
  const unit = clamp(Math.min(cam.ks * 1.15, cam.H * 0.13, cam.W * 0.075), 11, 22);
  const roadY = (px) => foregroundY(px / cam.W) - unit * 0.18;
  return { narrow, center, unit, roadY };
}

function playOnce(flow, cue, soundName, shakeAmt = 0) {
  flow._sfx ||= {};
  if (flow._sfx[cue]) return;
  flow._sfx[cue] = true;
  if (soundName) sfx(soundName);
  if (shakeAmt > 0) cam.shake = Math.max(cam.shake, shakeAmt);
}

// ------------------------------------------------------------------ 1) Pink Door Boy
function drawTimidBoy(g, s, t, opts = {}) {
  const { tremble = 0, lookDir = 0, blink = false, facingKing = 0, wave = 0 } = opts;
  const rm = rigged('shyKid');
  if (rm) {
    oval(g, 0, 0, s * 0.42, s * 0.11, alpha(INK, 0.22));
    return rigAt(g, s, rm, { t, clip: wave ? 'wave' : facingKing >= 0.7 ? 'peek' : opts.look ? 'look' : tremble ? 'tremble' : 'stand' });
  }
  const shX = tremble ? Math.sin(t * 42) * 0.03 * s : 0;
  g.save();
  g.translate(shX, 0);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  // Shadow
  oval(g, 0, 0, s * 0.42, s * 0.11, alpha(INK, 0.22));
  // Shoes & socks
  for (const side of [-1, 1]) {
    oval(g, side * 0.13 * s, -0.04 * s, 0.1 * s, 0.06 * s, H('#fff7e8'));
    oval(g, side * 0.14 * s, -0.02 * s, 0.11 * s, 0.055 * s, H('#6d94c4'));
    g.fillStyle = H('#f2caa8');
    g.fillRect(side * 0.12 * s - 0.05 * s, -0.24 * s, 0.1 * s, 0.2 * s);
  }
  // Cornflower-blue shorts
  g.fillStyle = H('#628bc4');
  g.strokeStyle = alpha(INK, 0.48);
  g.lineWidth = Math.max(0.60, s * 0.036);
  g.beginPath();
  g.roundRect(-0.24 * s, -0.46 * s, 0.48 * s, 0.26 * s, 0.05 * s);
  g.fill();
  g.stroke();
  // Yellow top + collar
  g.fillStyle = grad(g, 0, -0.92 * s, 0, -0.44 * s, H('#f6d86e'), H('#e5ba49'));
  g.beginPath();
  g.roundRect(-0.27 * s, -0.92 * s, 0.54 * s, 0.48 * s, 0.1 * s);
  g.fill();
  g.stroke();
  // White peter-pan collar
  oval(g, -0.08 * s, -0.9 * s, 0.11 * s, 0.055 * s, CREAM, -0.25);
  oval(g, 0.08 * s, -0.9 * s, 0.11 * s, 0.055 * s, CREAM, 0.25);
  // Arms
  const waveAng = wave ? Math.sin(t * 14) * 0.45 : 0;
  for (const side of [-1, 1]) {
    g.save();
    g.translate(side * 0.28 * s, -0.84 * s);
    g.rotate(side === 1 ? -0.25 + waveAng : 0.22);
    g.fillStyle = H('#f2ca58');
    g.beginPath();
    g.roundRect(-0.07 * s, 0, 0.14 * s, 0.3 * s, 0.06 * s);
    g.fill();
    g.stroke();
    circ(g, 0, 0.32 * s, 0.075 * s, H('#f6d2b6'));
    g.restore();
  }
  // Head & expressive face
  const hy = -1.16 * s;
  circ(g, 0, hy, 0.32 * s, grad(g, -0.27 * s, hy - 0.26 * s, 0.26 * s, hy + 0.33 * s, H('#fae0c6'), H('#d3937e')));
  // Fluffy dark-brown hair
  g.fillStyle = H('#4e3c40');
  g.beginPath();
  g.arc(0, hy - 0.04 * s, 0.33 * s, Math.PI * 0.92, Math.PI * 2.08);
  g.quadraticCurveTo(0.18 * s, hy - 0.2 * s, 0.02 * s, hy - 0.14 * s);
  g.quadraticCurveTo(-0.18 * s, hy - 0.22 * s, -0.32 * s, hy - 0.02 * s);
  g.fill();

  // Round glasses & fourth-wall eyes (shifted when glancing toward kingdom or cursor)
  const shift = facingKing * 0.12 * s;
  if (Math.abs(facingKing) < 0.7) {
    const px = clamp(lookDir * 0.04 * s + shift, -0.05 * s, 0.05 * s);
    for (const side of [-1, 1]) {
      const ex = side * 0.11 * s + shift * 0.5;
      if (blink) {
        g.strokeStyle = INK; g.lineWidth = Math.max(1.2, s * 0.05);
        g.beginPath(); g.moveTo(ex - 0.05 * s, hy); g.lineTo(ex + 0.05 * s, hy); g.stroke();
      } else {
        circ(g, ex, hy, 0.065 * s, '#fff');
        circ(g, ex + px, hy, 0.036 * s, INK);
        circ(g, ex + px + 0.015 * s, hy - 0.015 * s, 0.014 * s, '#fff');
      }
      strokeOval(g, ex, hy, 0.088 * s, 0.085 * s, H('#635362'), Math.max(1.0, s * 0.04));
    }
    g.strokeStyle = H('#635362'); g.lineWidth = Math.max(0.9, s * 0.035);
    g.beginPath(); g.moveTo(-0.022 * s + shift * 0.5, hy); g.lineTo(0.022 * s + shift * 0.5, hy); g.stroke();
    // Rosy cheeks + nervous tiny mouth
    oval(g, -0.18 * s, hy + 0.09 * s, 0.055 * s, 0.03 * s, alpha(H('#eb8c9c'), 0.55));
    oval(g, 0.18 * s, hy + 0.09 * s, 0.055 * s, 0.03 * s, alpha(H('#eb8c9c'), 0.55));
    oval(g, shift * 0.4, hy + 0.12 * s, tremble ? 0.035 * s : 0.025 * s, tremble ? 0.045 * s : 0.018 * s, H('#c66d74'));
  } else {
    // Turned profile peeking toward kingdom
    const ex = Math.sign(facingKing) * 0.14 * s;
    circ(g, ex, hy, 0.06 * s, '#fff');
    circ(g, ex + Math.sign(facingKing) * 0.025 * s, hy, 0.032 * s, INK);
    strokeOval(g, ex, hy, 0.085 * s, 0.082 * s, H('#635362'), Math.max(1.0, s * 0.04));
  }
  g.restore();
}

function drawPinkDoor(g, s, openAmt, vanishAmt, t) {
  const sc = vanishAmt;
  if (sc <= 0.02) return;
  const rm = rigged('roseDoor');
  if (rm) {
    oval(g, 0, 0.04 * s * sc, 0.72 * s * sc, 0.14 * s * sc, alpha(INK, 0.24));
    return rigAt(g, s * sc, rm, { t, clip: 'open', from: 'closed', mix: openAmt });
  }
  g.save();
  g.scale(sc, sc);
  oval(g, 0, 0.04 * s, 0.72 * s, 0.14 * s, alpha(INK, 0.24));
  // Outer door frame
  g.fillStyle = grad(g, -0.53 * s, -1.94 * s, 0.54 * s, 0, H('#f2b4bd'), H('#b86082'));
  g.strokeStyle = alpha(INK, 0.43);
  g.lineWidth = Math.max(0.66, s * 0.040);
  g.beginPath();
  g.roundRect(-0.56 * s, -1.96 * s, 1.12 * s, 1.96 * s, [0.12 * s, 0.12 * s, 0.02 * s, 0.02 * s]);
  g.fill();
  g.stroke();
  // Shimmering otherworld portal interior when open
  const portal = g.createLinearGradient(0, -1.86 * s, 0, 0);
  portal.addColorStop(0, H('#76658e'));
  portal.addColorStop(0.66, H('#c5a8ca'));
  portal.addColorStop(1, H('#f0d9c2'));
  g.fillStyle = portal;
  g.fillRect(-0.46 * s, -1.86 * s, 0.92 * s, 1.84 * s);
  for (let i = 0; i < 4; i++) {
    const ph = (t * 1.1 + i * 0.3) % 1;
    circ(g, Math.sin(t * 2 + i * 2) * 0.28 * s, -0.2 * s - ph * 1.5 * s, 0.04 * s, alpha('#fff', 0.7 * (1 - ph)));
  }
  // Hinged pink door leaf swinging outward cleanly
  const leafW = Math.max(0.14, Math.cos(openAmt * Math.PI * 0.46)) * 0.92 * s;
  g.fillStyle = grad(g, -0.46 * s, -1.86 * s, -0.46 * s + leafW, 0, H('#f4a4bc'), H('#df7696'));
  g.strokeStyle = alpha(INK, 0.45);
  g.beginPath();
  g.rect(-0.46 * s, -1.86 * s, leafW, 1.84 * s);
  g.fill();
  g.stroke();
  if (leafW > 0.28 * s) {
    // Brass doorknob & recessed panel
    g.strokeStyle = alpha(H('#b64c6c'), 0.55);
    g.strokeRect(-0.37 * s, -1.72 * s, leafW * 0.76, 0.68 * s);
    g.strokeRect(-0.37 * s, -0.92 * s, leafW * 0.76, 0.74 * s);
    circ(g, -0.46 * s + leafW * 0.84, -0.92 * s, 0.065 * s, H('#f2cc70'));
  }
  g.restore();
}

function renderPinkDoor(g, flow, hover, layer) {
  if (layer !== 'road') return null;
  const u = clamp(flow.age / flow.time);
  const { center, unit, roadY } = stageMetrics();
  const s = unit * 1.15;
  const px = center;
  const py = roadY(px);

  // Phases:
  // 0..0.14 appear, 0.14..0.24 open, 0.24..0.40 step out, 0.40..0.58 fourth wall look,
  // 0.58..0.74 peek kingdom, 0.74..0.88 step back & close, 0.88..1.00 dissolve
  const appear = u < 0.14 ? smooth(u / 0.14) : u > 0.88 ? smooth((1 - u) / 0.12) : 1;
  const openAmt = u < 0.14 ? 0 : u < 0.24 ? smooth((u - 0.14) / 0.1) : u < 0.8 ? 1 : u < 0.88 ? smooth((0.88 - u) / 0.08) : 0;
  if (u >= 0.03) playOnce(flow, 'doorPop', 'pop');

  g.save();
  g.translate(px, py);
  // Pink sparkle burst during appear & vanish
  if (u < 0.2 || u > 0.84) {
    const pRate = u < 0.2 ? 1 - u / 0.2 : (u - 0.84) / 0.16;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + flow.age * 2;
      const r = (0.4 + pRate * 1.1) * s;
      circ(g, Math.cos(a) * r, -s + Math.sin(a) * r * 0.8, 0.08 * s, alpha(H('#f7b4ca'), 0.85 * (1 - pRate * 0.5)));
    }
  }
  drawPinkDoor(g, s, openAmt, appear, flow.age);

  if (u >= 0.22 && u <= 0.84) {
    const stepOut = u < 0.4 ? smooth((u - 0.22) / 0.18) : u < 0.74 ? 1 : smooth((0.84 - u) / 0.1);
    const bx = lerp(0, 1.05 * s, stepOut);
    const bzOff = lerp(-0.08 * s, 0.18 * s, stepOut);
    const lookViewer = u >= 0.38 && u < 0.6;
    const facingKing = u >= 0.6 && u < 0.74 ? 1 : 0;
    const lookDir = hover?.x >= 0 ? clamp((hover.x - (px + bx)) / 120, -1, 1) : 0;
    const blink = (flow.age * 1.3) % 3.4 > 3.22;
    g.save();
    g.translate(bx, bzOff);
    drawTimidBoy(g, s * 0.92, flow.age, {
      tremble: u >= 0.24 && u < 0.58,
      lookDir: lookViewer ? lookDir : 0,
      blink,
      facingKing,
      wave: flow._clicked && (flow.age - flow._clicked) < 1.5,
      look: lookViewer,
    });
    g.restore();

    if (lookViewer) {
      queueBubble(px + bx, py - s * 1.85, tr('eg.pinkDoor.look'), clamp(s / 18, 0.9, 1.15), smooth(clamp((u - 0.4) * 14)) * smooth(clamp((0.6 - u) * 14)));
    } else if (u >= 0.61 && u < 0.73) {
      // Curious '!' / '?' glint looking at kingdom
      queueBubble(px + bx + s * 0.2, py - s * 1.85, '✦ ?', 1, smooth(clamp((0.73 - u) * 14)));
    }
  }
  g.restore();

  return { x0: px - s * 0.9, y0: py - s * 2.1, x1: px + s * 1.8, y1: py + s * 0.4, x: px + s * 0.4, y: py - s * 0.9 };
}

// ------------------------------------------------------------------ 2) Bat Noble + Glass Crack
function drawBat(g, s, flap, opts = {}) {
  const { dizzy = false, t = 0, flat = false } = opts;
  const rm = rigged('bat');
  if (rm) return rigAt(g, s, rm, { t: dizzy ? t : flap / 16, clip: flat ? 'splat' : dizzy ? 'dizzy' : 'fly' });
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const wy = flat ? 0 : Math.sin(flap) * 0.22 * s;
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    g.fillStyle = grad(g, 0, -0.3 * s, s, 0.2 * s, H('#5b446c'), H('#3b2c4a'));
    g.strokeStyle = alpha(INK, 0.45);
    g.lineWidth = Math.max(0.60, s * 0.032);
    g.beginPath();
    g.moveTo(0.1 * s, -0.05 * s);
    g.quadraticCurveTo(0.55 * s, -0.45 * s + wy, 0.95 * s, -0.15 * s + wy);
    g.quadraticCurveTo(0.75 * s, 0.22 * s + wy * 0.4, 0.48 * s, 0.16 * s);
    g.quadraticCurveTo(0.32 * s, 0.25 * s, 0.14 * s, 0.12 * s);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
  // Fluffy torso + tufted ears
  oval(g, 0, 0.02 * s, 0.24 * s, 0.28 * s, grad(g, -0.21 * s, -0.21 * s, 0.21 * s, 0.26 * s, H('#8e7599'), H('#483652')));
  for (const side of [-1, 1]) {
    g.fillStyle = H('#5d496e');
    g.beginPath();
    g.moveTo(side * 0.08 * s, -0.2 * s);
    g.lineTo(side * 0.24 * s, -0.44 * s);
    g.lineTo(side * 0.24 * s, -0.14 * s);
    g.closePath();
    g.fill();
    g.stroke();
  }
  // Eyes & fangs
  for (const side of [-1, 1]) {
    if (dizzy) {
      g.strokeStyle = H('#ffdf88'); g.lineWidth = Math.max(1.2, s * 0.055);
      g.beginPath();
      g.arc(side * 0.09 * s, -0.05 * s, 0.055 * s, t * 7, t * 7 + Math.PI * 1.35);
      g.stroke();
    } else {
      circ(g, side * 0.09 * s, -0.05 * s, 0.052 * s, H('#ffd876'));
      circ(g, side * 0.09 * s, -0.05 * s, 0.022 * s, INK);
    }
  }
  // Tiny fangs
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(-0.07 * s, 0.08 * s); g.lineTo(-0.04 * s, 0.15 * s); g.lineTo(-0.01 * s, 0.08 * s);
  g.moveTo(0.01 * s, 0.08 * s); g.lineTo(0.04 * s, 0.15 * s); g.lineTo(0.07 * s, 0.08 * s);
  g.fill();
  g.restore();
}

function drawVampireNoble(g, s, t, bow = 0, lookDir = 0) {
  const rm = rigged('velvetCount');
  if (rm) {
    oval(g, 0, 0, s * 0.56, s * 0.12, alpha(INK, 0.26));
    return rigAt(g, s, rm, { t, clip: bow > 0.02 ? 'bow' : Math.abs(lookDir) > 0.3 ? 'flourish' : 'stand', from: 'stand', mix: bow > 0.02 ? bow : 1 });
  }
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  oval(g, 0, 0, s * 0.56, s * 0.12, alpha(INK, 0.26));
  const sway = Math.sin(t * 2.5) * 0.03 * s;
  // Dramatic plum-and-crimson cloak + tall collar
  g.fillStyle = grad(g, 0, -1.65 * s, 0, 0, H('#49375a'), H('#2e223d'));
  g.strokeStyle = alpha(INK, 0.47);
  g.lineWidth = Math.max(0.62, s * 0.039);
  g.beginPath();
  g.moveTo(-0.34 * s, -1.06 * s);
  g.quadraticCurveTo(-0.38 * s, -0.58 * s, -0.56 * s + sway, -0.04 * s);
  g.quadraticCurveTo(sway, 0.10 * s, 0.56 * s + sway, -0.04 * s);
  g.quadraticCurveTo(0.43 * s, -0.50 * s, 0.34 * s, -1.06 * s);
  g.closePath();
  g.fill();
  g.stroke();
  // Crimson inner cape lining + high gothic collar
  g.fillStyle = H('#9e4356');
  g.beginPath();
  g.moveTo(-0.34 * s, -1.08 * s);
  g.lineTo(-0.46 * s, -1.48 * s);
  g.lineTo(-0.18 * s, -1.24 * s);
  g.lineTo(0.18 * s, -1.24 * s);
  g.lineTo(0.46 * s, -1.48 * s);
  g.lineTo(0.34 * s, -1.08 * s);
  g.closePath();
  g.fill();
  g.stroke();
  // Vest + cream cravat + ruby brooch
  g.fillStyle = H('#73384a');
  g.fillRect(-0.2 * s, -1.02 * s, 0.4 * s, 0.56 * s);
  g.fillStyle = CREAM;
  g.beginPath();
  g.moveTo(-0.1 * s, -1.05 * s); g.lineTo(0.1 * s, -1.05 * s); g.lineTo(0.05 * s, -0.76 * s); g.lineTo(-0.05 * s, -0.76 * s); g.closePath();
  g.fill();
  circ(g, 0, -0.98 * s, 0.048 * s, H('#e8687a'));

  // Head + swept silver-black hair + theatrical smirk
  g.save();
  g.translate(0, -1.25 * s + bow * 0.09 * s);
  g.rotate(bow * 0.12);
  circ(g, 0, 0, 0.25 * s, grad(g, -0.2 * s, -0.22 * s, 0.23 * s, 0.25 * s, H('#f7e4df'), H('#b4909f')));
  // Widow's peak hair
  g.fillStyle = H('#34293d');
  g.beginPath();
  g.arc(0, -0.05 * s, 0.26 * s, Math.PI, TAU);
  g.lineTo(0.24 * s, 0); g.lineTo(0, -0.06 * s); g.lineTo(-0.24 * s, 0);
  g.closePath();
  g.fill();
  // Amber eyes glancing right at viewer
  const px = clamp(lookDir * 0.03 * s, -0.035 * s, 0.035 * s);
  for (const side of [-1, 1]) {
    circ(g, side * 0.09 * s, -0.01 * s, 0.048 * s, '#fff');
    circ(g, side * 0.09 * s + px, -0.01 * s, 0.026 * s, H('#d98f3a'));
  }
  g.strokeStyle = INK; g.lineWidth = Math.max(1.0, s * 0.04);
  g.beginPath(); g.moveTo(-0.06 * s, 0.11 * s); g.quadraticCurveTo(0.02 * s, 0.15 * s, 0.08 * s, 0.1 * s); g.stroke();
  g.restore();
  g.restore();
}

function drawGlassCrack(g, cx, cy, s, alphaFade) {
  if (alphaFade <= 0.02) return;
  g.save();
  g.globalAlpha = clamp(alphaFade);
  // Subtle frost starburst backing
  const halo = g.createRadialGradient(cx, cy, 0, cx, cy, s * 1.45);
  halo.addColorStop(0, 'rgba(255,255,255,0.45)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  oval(g, cx, cy, s * 1.45, s * 1.25, halo);

  g.strokeStyle = 'rgba(248, 250, 255, 0.92)';
  g.lineWidth = 1.65;
  const rays = 8;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * TAU + (i % 2 ? 0.22 : -0.14);
    const len = s * (0.95 + (i % 3) * 0.35);
    const mx = cx + Math.cos(a + 0.12) * len * 0.5;
    const my = cy + Math.sin(a + 0.12) * len * 0.5;
    const ex = cx + Math.cos(a) * len;
    const ey = cy + Math.sin(a) * len;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(mx, my);
    g.lineTo(ex, ey);
    g.stroke();
    // Tiny secondary fork
    g.beginPath();
    g.moveTo(mx, my);
    g.lineTo(mx + Math.cos(a + 0.45) * len * 0.32, my + Math.sin(a + 0.45) * len * 0.32);
    g.stroke();
  }
  // Concentric shatter rings
  g.strokeStyle = 'rgba(78, 62, 77, 0.38)';
  g.lineWidth = 1.05;
  for (const r of [0.36 * s, 0.72 * s]) {
    g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
  }
  g.restore();
}

function renderBatNoble(g, flow, hover, layer) {
  const u = clamp(flow.age / flow.time);
  const { center, unit, roadY } = stageMetrics();
  const s = unit * 1.08;
  const gx = center, gy = roadY(gx);
  const lookDir = hover?.x >= 0 ? clamp((hover.x - gx) / 120, -1, 1) : 0;

  // On road: 0..0.56 (swoop in -> transform -> dramatic 4th wall -> poof back to bat)
  if (layer === 'road') {
    if (u >= 0.58) return null;
    if (u < 0.16) {
      const k = smooth(u / 0.16);
      const bx = lerp(gx - s * 3.8, gx, k);
      const by = lerp(gy - s * 3.2, gy - s * 0.45, k);
      g.save();
      g.translate(bx, by);
      drawBat(g, s * 0.9, flow.age * 16);
      g.restore();
      return { x0: bx - s, y0: by - s, x1: bx + s, y1: by + s, x: bx, y: by };
    }
    if (u < 0.3 || u >= 0.48) {
      // Swirling plum transformation cloud
      const trP = u < 0.3 ? (u - 0.16) / 0.14 : (u - 0.48) / 0.1;
      if (u < 0.3) playOnce(flow, 'poof1', 'pop');
      else playOnce(flow, 'poof2', 'pop');
      g.save();
      g.translate(gx, gy);
      const showNoble = u < 0.3 ? trP > 0.45 : trP < 0.45;
      if (showNoble) drawVampireNoble(g, s, flow.age, 0, lookDir);
      else { g.save(); g.translate(0, -0.5 * s); drawBat(g, s * 0.9, flow.age * 14); g.restore(); }
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + flow.age * 5;
        const r = Math.sin(trP * Math.PI) * 1.15 * s;
        circ(g, Math.cos(a) * r, -0.8 * s + Math.sin(a) * r * 0.7, 0.2 * s * Math.sin(trP * Math.PI), alpha(H('#9c7ac4'), 0.75));
      }
      g.restore();
      return { x0: gx - s, y0: gy - 1.9 * s, x1: gx + s, y1: gy + 0.3 * s, x: gx, y: gy - s };
    }
    // 0.30..0.48 Vampire Noble breaks fourth wall & bows
    const bow = Math.sin(clamp((u - 0.34) / 0.12) * Math.PI);
    g.save();
    g.translate(gx, gy);
    drawVampireNoble(g, s, flow.age, bow, lookDir);
    g.restore();
    queueBubble(gx, gy - s * 1.8, tr('eg.batNoble.look'), 1, smooth(clamp((u - 0.31) * 14)) * smooth(clamp((0.47 - u) * 14)));
    return { x0: gx - s, y0: gy - 1.9 * s, x1: gx + s, y1: gy + 0.3 * s, x: gx, y: gy - s };
  }

  // On glass overlay: 0.56..1.00 (zooms at glass -> BONK + glass crack -> dizzy stars -> regains dignity -> flies off)
  if (u < 0.56) return null;
  const hitX = cam.W * 0.54;
  const hitY = clamp(cam.H * 0.48, 36, cam.H - 42);
  const crackLife = u < 0.65 ? 0 : smooth(clamp((1 - u) / 0.14));
  const crackScale = clamp(Math.min(cam.W, cam.H) * 0.15, 22, 46);
  if (u >= 0.655) {
    playOnce(flow, 'glassBonk', 'thud', 0.45);
    drawGlassCrack(g, hitX, hitY, crackScale, crackLife);
  }
  let bx = gx, by = gy - s * 0.6, bScale = s * 0.9, dizzy = false, rot = 0;
  if (u < 0.66) {
    const k = smooth((u - 0.56) / 0.1);
    bx = lerp(gx, hitX, k);
    by = lerp(gy - s * 0.6, hitY, k);
    bScale = lerp(s * 0.9, crackScale * 1.05, k);
  } else if (u < 0.84) {
    const k = (u - 0.66) / 0.18;
    bx = hitX + Math.sin(k * Math.PI * 5) * (1 - k) * 3;
    by = hitY + k * crackScale * 0.38;
    bScale = crackScale * (1.05 - k * 0.08);
    dizzy = k < 0.72;
    rot = Math.sin(k * Math.PI * 3) * 0.18 * (1 - k);
  } else {
    const k = smooth((u - 0.84) / 0.16);
    bx = lerp(hitX, cam.W + crackScale * 2.5, k);
    by = lerp(hitY + crackScale * 0.38, -crackScale * 2, k);
    bScale = lerp(crackScale * 0.95, s * 0.75, k);
  }
  g.save();
  g.translate(bx, by);
  g.rotate(rot);
  drawBat(g, bScale, u >= 0.66 && u < 0.84 ? 0.3 : flow.age * 18, { dizzy, t: flow.age, flat: u >= 0.66 && u < 0.78 });
  if (dizzy) {
    for (let i = 0; i < 3; i++) {
      const a = flow.age * 6 + (i * TAU) / 3;
      circ(g, Math.cos(a) * bScale * 0.42, -bScale * 0.45 + Math.sin(a) * bScale * 0.14, bScale * 0.06, H('#ffe078'));
    }
  }
  g.restore();
  if (u >= 0.72 && u < 0.88) {
    queueBubble(bx, by - bScale * 0.65, tr('eg.batNoble.dazed'), 1, smooth(clamp((u - 0.72) * 14)) * smooth(clamp((0.88 - u) * 14)));
  }
  return { x0: bx - bScale, y0: by - bScale, x1: bx + bScale, y1: by + bScale, x: bx, y: by };
}

// ------------------------------------------------------------------ 3) Rival Fighters Duel
function drawFighter(g, s, t, opts = {}) {
  const { red = false, pose = 'stance', spin = 0, facing = 1 } = opts;
  const rm = rigged(red ? 'ember' : 'sorrel');
  if (rm) {
    oval(g, 0, 0, s * 0.46, s * 0.11, alpha(INK, 0.24));
    g.save(); g.scale(facing, 1); rigAt(g, s, rm, { t, clip: spin > 0.02 && spin < 0.98 ? 'spin' : pose }); g.restore();
    return;
  }
  const gi = red ? H('#cf5b52') : H('#f4eee6');
  const giDark = red ? H('#9b3d3a') : H('#cfc5bc');
  const belt = H('#3d313d');
  const skin = H('#f2c8a8');
  g.save();
  g.scale(facing, 1);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  oval(g, 0, 0, s * 0.46, s * 0.11, alpha(INK, 0.24));

  g.save();
  if (pose === 'uppercut') g.translate(0, -0.58 * s);
  else if (pose === 'ko') { g.rotate(-1.35); g.translate(0, -0.2 * s); }
  else if (spin) g.scale(Math.cos(spin * Math.PI * 6) >= 0 ? 1 : -1, 1);

  // Legs
  g.strokeStyle = alpha(INK, 0.48);
  g.lineWidth = Math.max(0.60, s * 0.036);
  const bob = pose === 'stance' ? Math.abs(Math.sin(t * 7)) * 0.05 * s : 0;
  g.fillStyle = giDark;
  if (pose === 'kick') {
    g.beginPath(); g.roundRect(-0.22 * s, -0.45 * s, 0.17 * s, 0.44 * s, 0.052 * s); g.fill();
    g.save(); g.translate(0.1 * s, -0.52 * s); g.rotate(-0.3);
    g.beginPath(); g.roundRect(0, -0.07 * s, 0.62 * s, 0.16 * s, 0.05 * s); g.fill(); g.restore();
  } else {
    g.beginPath(); g.roundRect(-0.26 * s, -0.46 * s, 0.17 * s, 0.46 * s, 0.06 * s);
    g.roundRect(0.06 * s, -0.46 * s, 0.17 * s, 0.46 * s, 0.06 * s); g.fill();
  }

  // Gi torso + black belt
  g.fillStyle = grad(g, -0.24 * s, -0.98 * s, 0.25 * s, -0.42 * s, gi, giDark);
  g.beginPath();
  g.roundRect(-0.25 * s, -0.98 * s + bob, 0.5 * s, 0.54 * s, 0.08 * s);
  g.fill();
  g.stroke();
  g.fillStyle = belt;
  g.fillRect(-0.25 * s, -0.54 * s + bob, 0.5 * s, 0.08 * s);

  // Arms
  const punchExt = pose === 'punch' ? 0.44 * s : pose === 'clash' ? 0.48 * s : 0.18 * s;
  g.fillStyle = skin;
  if (pose === 'uppercut') {
    g.fillRect(0.05 * s, -1.52 * s, 0.15 * s, 0.56 * s);
    circ(g, 0.12 * s, -1.54 * s, 0.1 * s, red ? H('#f5b84c') : H('#8fd8e8'));
  } else {
    g.fillRect(0.12 * s, -0.84 * s + bob, punchExt, 0.14 * s);
    circ(g, 0.14 * s + punchExt, -0.77 * s + bob, 0.095 * s, skin);
  }

  // Head + bandana or spiky golden hair
  const hy = -1.2 * s + bob;
  circ(g, 0, hy, 0.25 * s, grad(g, -0.22 * s, hy - 0.21 * s, 0.21 * s, hy + 0.25 * s, skin, H('#be8576')));
  if (red) {
    // Flame-gold spiky hair
    g.fillStyle = H('#d99e44');
    g.beginPath();
    g.moveTo(-0.24 * s, hy - 0.06 * s);
    g.lineTo(-0.28 * s, hy - 0.28 * s); g.lineTo(-0.08 * s, hy - 0.22 * s);
    g.lineTo(0.04 * s, hy - 0.36 * s); g.lineTo(0.18 * s, hy - 0.2 * s);
    g.lineTo(0.28 * s, hy - 0.26 * s); g.lineTo(0.22 * s, hy - 0.04 * s);
    g.closePath();
    g.fill();
  } else {
    // Dark tousled hair + fluttering crimson headband
    g.fillStyle = H('#43343e');
    g.beginPath();
    g.arc(0, hy - 0.05 * s, 0.25 * s, Math.PI, TAU);
    g.fill();
    g.fillStyle = H('#d85b58');
    g.fillRect(-0.25 * s, hy - 0.12 * s, 0.5 * s, 0.08 * s);
    const tail = Math.sin(t * 14) * 0.06 * s;
    g.beginPath();
    g.moveTo(-0.25 * s, hy - 0.08 * s);
    g.lineTo(-0.5 * s, hy - 0.16 * s + tail);
    g.lineTo(-0.46 * s, hy - 0.02 * s + tail);
    g.closePath();
    g.fill();
  }
  // Eyes: wide surprised look during clash/KO
  circ(g, 0.1 * s, hy, pose === 'ko' ? 0.055 * s : 0.036 * s, pose === 'ko' ? '#fff' : INK);
  if (pose === 'ko') circ(g, 0.1 * s, hy, 0.022 * s, INK);

  g.restore();
  g.restore();
}

function renderRivalDuel(g, flow, hover, layer) {
  const u = clamp(flow.age / flow.time);
  const { center, unit, roadY } = stageMetrics();
  const s = unit * 1.05;
  const gx = center, gy = roadY(gx);
  const span = Math.min(cam.W * 0.22, s * 2.4);

  if (layer === 'overlay') {
    // Climax shockwave & flying-off cartoon twinkles live above everything cleanly
    if (u >= 0.77 && u <= 0.87) {
      const k = (u - 0.77) / 0.1;
      playOnce(flow, 'clash', 'crash', 0.55);
      const R = s * (1.2 + k * 2.8);
      g.save();
      g.translate(gx, gy - s * 0.85);
      const ringA = 1 - k * 0.8;
      const halo = g.createRadialGradient(0, 0, 0, 0, 0, R);
      halo.addColorStop(0, alpha(H('#fff8dc'), 0.9 * ringA));
      halo.addColorStop(0.5, alpha(H('#ffd076'), 0.45 * ringA));
      halo.addColorStop(1, alpha(H('#e87860'), 0));
      circ(g, 0, 0, R, halo);
      g.strokeStyle = alpha(CREAM, ringA);
      g.lineWidth = Math.max(1.8, s * 0.12);
      g.beginPath(); g.arc(0, 0, R * 0.72, 0, TAU); g.stroke();
      g.restore();
      queueBubble(gx, gy - s * 2.1, tr('eg.rivalDuel.clash'), 1.08, ringA);
    }
    return null;
  }

  // Layer === 'road'
  let lx = gx - span * 0.55, rx = gx + span * 0.55;
  let ly = gy, ry = gy;
  let lPose = 'stance', rPose = 'stance', lSpin = 0, rSpin = 0;

  if (u < 0.14) {
    const k = smooth(u / 0.14);
    lx = lerp(-s * 2, gx - span * 0.55, k);
    rx = lerp(cam.W + s * 2, gx + span * 0.55, k);
  } else if (u < 0.32) {
    const beat = Math.floor((u - 0.14) * 28) % 2;
    lx = gx - span * 0.42 + beat * s * 0.25;
    rx = gx + span * 0.42 - (1 - beat) * s * 0.25;
    lPose = beat ? 'punch' : 'stance';
    rPose = beat ? 'stance' : 'punch';
    if (beat) playOnce(flow, 'exchange1', 'hit');
    // Impact sparks between them
    for (let i = 0; i < 4; i++) {
      const a = flow.age * 10 + i * 1.5;
      circ(g, gx + Math.cos(a) * s * 0.28, gy - s * 0.8 + Math.sin(a) * s * 0.2, s * 0.06, H('#ffe288'));
    }
  } else if (u < 0.5) {
    // Spinning hurricane kick from White!
    const k = (u - 0.32) / 0.18;
    lx = lerp(gx - span * 0.45, gx + span * 0.12, Math.sin(k * Math.PI));
    ly = gy - Math.sin(k * Math.PI) * s * 0.45;
    lPose = 'kick'; lSpin = k;
    rx = gx + span * 0.55 + Math.sin(k * Math.PI) * s * 0.18;
    if (k > 0.2) playOnce(flow, 'kick', 'bow');
    // Cyan wind arc ribbons
    g.save();
    g.strokeStyle = alpha(H('#88e0ec'), 0.72 * Math.sin(k * Math.PI));
    g.lineWidth = Math.max(1.6, s * 0.11);
    g.beginPath(); g.ellipse(lx, ly - 0.55 * s, s * 0.9, s * 0.28, 0, 0, TAU); g.stroke();
    g.restore();
  } else if (u < 0.68) {
    // Rising fiery uppercut from Red!
    const k = (u - 0.5) / 0.18;
    rx = lerp(gx + span * 0.48, gx - span * 0.1, smooth(clamp(k * 1.4)));
    ry = gy - Math.sin(k * Math.PI) * s * 1.35;
    rPose = 'uppercut';
    lx = gx - span * 0.52 - Math.sin(k * Math.PI) * s * 0.18;
    if (k > 0.15) playOnce(flow, 'uppercut', 'zap');
    g.save();
    g.strokeStyle = alpha(H('#f49a52'), 0.82 * Math.sin(k * Math.PI));
    g.lineWidth = Math.max(2, s * 0.14);
    g.beginPath();
    g.arc(rx, gy - 0.8 * s, s * 1.05, Math.PI * 0.9, Math.PI * 1.75);
    g.stroke();
    g.restore();
  } else if (u < 0.78) {
    // Charge & dash clash
    const k = smooth((u - 0.68) / 0.1);
    lx = lerp(gx - span * 0.65, gx - s * 0.35, k);
    rx = lerp(gx + span * 0.65, gx + s * 0.35, k);
    lPose = 'clash'; rPose = 'clash';
    circ(g, lx + s * 0.5, gy - 0.78 * s, s * (0.14 + k * 0.16), alpha(H('#84e2f0'), 0.8));
    circ(g, rx - s * 0.5, gy - 0.78 * s, s * (0.14 + k * 0.16), alpha(H('#f59a58'), 0.8));
  } else {
    // Blasted apart in opposite arcs off-screen!
    const k = clamp((u - 0.78) / 0.22);
    lx = lerp(gx - s * 0.35, -s * 4, k);
    rx = lerp(gx + s * 0.35, cam.W + s * 4, k);
    ly = gy - Math.sin(k * Math.PI * 0.85) * s * 2.1;
    ry = gy - Math.sin(k * Math.PI * 0.85) * s * 2.1;
    lPose = 'ko'; rPose = 'ko';
    // Cartoon twinkle glint as they vanish off-edge
    if (k > 0.72) {
      for (const tx of [20, cam.W - 20]) circ(g, tx, gy - s * 1.4, s * 0.18 * (1 - (k - 0.72) * 3.5), H('#fff6cc'));
    }
  }

  g.save(); g.translate(lx, ly); drawFighter(g, s, flow.age, { red: false, pose: lPose, spin: lSpin, facing: 1 }); g.restore();
  g.save(); g.translate(rx, ry); drawFighter(g, s, flow.age, { red: true, pose: rPose, spin: rSpin, facing: -1 }); g.restore();
  return { x0: Math.min(lx, rx) - s, y0: Math.min(ly, ry) - 1.8 * s, x1: Math.max(lx, rx) + s, y1: gy + 0.3 * s, x: gx, y: gy - s * 0.8 };
}

const RENDERERS = {
  pinkDoor: renderPinkDoor,
  batNoble: renderBatNoble,
  rivalDuel: renderRivalDuel,
  lastPatrol: (g, flow, hover, layer) => renderLastPatrol(g, flow, hover, layer, { stageMetrics, queueBubble, playOnce }),
};

let lastBounds = null;
export function drawStagedRoad(ctx, flow, hover) {
  freshInk();
  const fn = RENDERERS[flow?.key];
  if (!fn) return;
  const b = fn(ctx, flow, hover, 'road');
  if (b) lastBounds = { ...b, key: flow.key };
}

export function drawStagedOverlay(ctx, flow, hover) {
  freshInk();
  const fn = RENDERERS[flow?.key];
  if (!fn) return;
  const b = fn(ctx, flow, hover, 'overlay');
  if (b) lastBounds = { ...b, key: flow.key };
}

export function hitTestStaged(flow, x, y) {
  if (!flow?.staged || !lastBounds || lastBounds.key !== flow.key) return null;
  if (x >= lastBounds.x0 && x <= lastBounds.x1 && y >= lastBounds.y0 && y <= lastBounds.y1) {
    return { kind: 'easter', ref: flow.key, label: tr('wonder.' + flow.key), x: lastBounds.x, y: lastBounds.y };
  }
  return null;
}

export function interactStaged(flow) {
  if (!flow?.staged || flow._clicked) return false;
  flow._clicked = flow.age;
  const gold = flow.key === 'lastPatrol' ? 55 : flow.key === 'rivalDuel' ? 45 : flow.key === 'batNoble' ? 40 : 35;
  earn('gold', gold, clamp((S.t * 3) % 40 + 10, 12, 36), 0, 2.2);
  toast(tr(`eg.${flow.key}.click`, { n: gold }), 'moment');
  sfx('coin');
  return true;
}

// ------------------------------------------------------------------ the previous painters, for the Visual Lab's version comparison
// Each draws one cast member in its model's unit space (feet at y = 0; the bat centred on its body), whatever the art
// direction, so old and new can be compared live with the same clock.
// (they size their lines and dots in pixels, so they draw in pixel space at the frame's scale k)
const oldP = (fn) => (g, t, clip) => {
  const tf = g.getTransform(), k = Math.hypot(tf.a, tf.b) || 1;
  OLD = true; freshInk(); g.save(); g.scale(1 / k, 1 / k);
  try { fn(g, t, clip, k); } finally { g.restore(); OLD = false; }
};
export const eggPainters = {
  shyKid: oldP((g, t, clip, k) => drawTimidBoy(g, k, t, { tremble: clip === 'tremble', wave: clip === 'wave', facingKing: clip === 'peek' ? 1 : 0 })),
  roseDoor: oldP((g, t, clip, k) => drawPinkDoor(g, k, clip === 'open' ? 1 : 0, 1, t)),
  velvetCount: oldP((g, t, clip, k) => drawVampireNoble(g, k, t, clip === 'bow' ? 1 : 0, 0)),
  bat: oldP((g, t, clip, k) => drawBat(g, k, t * 16, { dizzy: clip === 'dizzy', flat: clip === 'splat', t })),
  sorrel: oldP((g, t, clip, k) => drawFighter(g, k, t, { red: false, pose: clip === 'spin' ? 'kick' : clip || 'stance', spin: clip === 'spin' ? (t % 1) : 0 })),
  ember: oldP((g, t, clip, k) => drawFighter(g, k, t, { red: true, pose: clip === 'spin' ? 'kick' : clip || 'stance', spin: clip === 'spin' ? (t % 1) : 0 })),
  ...patrolPainters,
};
