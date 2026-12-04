import { cam, P, foregroundY } from './cam.js';
import { t as tr } from './i18n.js';
import { H, PAL, alpha, shade, tint, TAU } from './util.js';
import { drawPerson } from './art.js';
import { RIG } from './artdir.js';
import { inkWrap } from './craft.js';
import { drawRig } from './rig.js';
import { MODELS } from './models/index.js';
import './spectacles-text.js';

let W = null;
export function bindSpecWorld(ctx) { W = ctx; }

export const SPECTACLES = {
  balloonRegatta: {
    id: 'balloonRegatta', layer: 'sky', dur: 44, cost: { gold: 700, wood: 70 },
    colors: ['#d97b62', '#e8b85a', '#6ea4bf', '#9b7cb8'],
  },
  aerialShow: {
    id: 'aerialShow', layer: 'sky', dur: 38, cost: { gold: 880, stone: 60 },
    colors: ['#c9685c', '#5a8ab0', '#e3b559'],
  },
  magicalVisitors: {
    id: 'magicalVisitors', layer: 'sky', dur: 42, cost: { gold: 1250, wood: 85, stone: 65 },
    colors: ['#a796e8', '#e6c86e', '#7ac7c4'],
  },
  meadowRace: {
    id: 'meadowRace', layer: 'ground', dur: 36, cost: { gold: 650, wood: 55 },
    colors: ['#c95f4a', '#5b8f6b', '#d9a441', '#6984b8'],
  },
  grandParade: {
    id: 'grandParade', layer: 'ground', dur: 46, cost: { gold: 1100, wood: 95, stone: 65 },
    colors: ['#d46b5e', '#e8ba58', '#6893b8', '#9974ad'],
  },
  travelingFair: {
    id: 'travelingFair', layer: 'ground', dur: 42, cost: { gold: 850, wood: 80 },
    colors: ['#cf6f4d', '#6fa17d', '#e0b153'],
  },
};
export const SPECTACLE_KEYS = Object.keys(SPECTACLES);

export const SKY_CHARMS = [
  { id: 'none' },
  { id: 'skyKites' },
  { id: 'horizonShip' },
  { id: 'isleLanterns' },
  { id: 'prismHalo' },
];

const ST = {
  active: null, // { id, t, dur, dir, actors, seed, clicks }
  cooldown: 95,
  sparks: [],
  hitBoxes: [], // { layer, sx, sy, r, id }
};

function spawnActors(def) {
  const dir = Math.random() < 0.5 ? 1 : -1;
  const actors = [];
  if (def.id === 'balloonRegatta') {
    for (let i = 0; i < 4; i++) {
      actors.push({
        off: i * 0.14,
        yFrac: 0.17 + (i % 3) * 0.08 + Math.random() * 0.03,
        scale: 0.85 + (i % 2) * 0.25,
        bob: i * 1.4,
        color: def.colors[i % def.colors.length],
        trim: i % 2 === 0 ? '#f4e3b2' : '#d6786b',
      });
    }
  } else if (def.id === 'aerialShow') {
    for (let i = 0; i < 5; i++) {
      actors.push({
        off: i * 0.085,
        yFrac: 0.20 + Math.abs(i - 2) * 0.045,
        color: def.colors[i % def.colors.length],
        loopAt: 0.36 + (i % 2) * 0.16,
      });
    }
  } else if (def.id === 'magicalVisitors') {
    actors.push({ off: 0, yFrac: 0.24, color: def.colors[0], bob: 0.4 });
    for (let i = 0; i < 3; i++) {
      actors.push({ off: 0.11 + i * 0.07, yFrac: 0.18 + i * 0.05, sprite: true, color: def.colors[i % def.colors.length] });
    }
  } else if (def.id === 'meadowRace') {
    for (let i = 0; i < 4; i++) {
      actors.push({
        off: i * 0.05,
        lane: (i - 1.5) * 3.5,
        speedMul: 0.94 + Math.random() * 0.16,
        phase: i * 1.7,
        color: def.colors[i % def.colors.length],
        mounted: i % 2 === 0,
      });
    }
  } else if (def.id === 'grandParade') {
    for (let i = 0; i < 6; i++) {
      actors.push({
        off: i * 0.075,
        kind: i === 2 ? 'float' : i === 0 ? 'banner' : i === 4 ? 'drum' : 'walker',
        color: def.colors[i % def.colors.length],
        phase: i * 1.1,
      });
    }
  } else if (def.id === 'travelingFair') {
    actors.push({ off: 0.06, kind: 'wagon', color: def.colors[0] });
    actors.push({ off: 0.00, kind: 'juggler', color: def.colors[1] });
    actors.push({ off: 0.15, kind: 'pony', color: def.colors[2] });
  }
  return { dir, actors };
}

export function activeSpectacle() { return ST.active; }
export function nextSpectacleIn() { return Math.max(0, Math.round(ST.cooldown)); }
export function setSkyCharm(id) {
  if (!W) return false;
  if (!SKY_CHARMS.some((c) => c.id === id)) return false;
  W.S.skyCharm = id;
  W.toast?.(tr('spec.toast.charm', { name: tr('spec.charm.' + id) }));
  W.sfx?.('click');
  return true;
}

export function startSpectacle(id, free = false) {
  if (!W) return false;
  const def = SPECTACLES[id];
  if (!def) return false;
  if (!free) {
    if (!W.canAfford(def.cost)) { W.toast?.(tr('spec.toast.afford')); return false; }
    W.pay(def.cost);
  }
  const { dir, actors } = spawnActors(def);
  ST.active = { id, layer: def.layer, t: 0, dur: def.dur, dir, actors, seed: Math.random() * 100, clicks: 0 };
  ST.cooldown = 160 + Math.random() * 110;
  if (W.S.seen?.[`spec:${id}`]) W.note?.('seen', id, 'spec');
  else W.seen?.(id, 'spec');
  W.S.specCount = (W.S.specCount || 0) + 1;
  W.toast?.(tr('spec.toast.start', { name: tr(`spec.${id}.name`) }));
  W.sfx?.('build');
  return true;
}

export function interactSpectacle(id, sx, sy) {
  if (!W || !ST.active || ST.active.id !== id) return false;
  ST.active.clicks++;
  const gold = 8 + Math.min(18, ST.active.clicks * 2);
  W.earn?.('gold', gold);
  W.toast?.(tr('spec.toast.cheer', { n: gold }));
  W.sfx?.('coin');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
    const sp = 35 + Math.random() * 65;
    ST.sparks.push({ x: sx, y: sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 28, life: 0.9, max: 0.9, c: H('#ffe082') });
  }
  return true;
}

export function hitTestSpectacle(sx, sy) {
  for (let i = ST.hitBoxes.length - 1; i >= 0; i--) {
    const h = ST.hitBoxes[i];
    if (Math.hypot(sx - h.sx, sy - h.sy) <= h.r) {
      return { kind: 'spectacle', ref: h.id, label: tr(`spec.${h.id}.name`), x: h.sx, y: h.sy };
    }
  }
  return null;
}

export function updateSpectacles(dt, busy = false) {
  if (!W) return;
  for (let i = ST.sparks.length - 1; i >= 0; i--) {
    const p = ST.sparks[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt; p.life -= dt;
    if (p.life <= 0) ST.sparks.splice(i, 1);
  }
  if (ST.active) {
    ST.active.t += dt;
    if (ST.active.t >= ST.active.dur) ST.active = null;
    return;
  }
  if (busy) return;
  ST.cooldown -= dt;
  if (ST.cooldown <= 0) {
    const pickId = SPECTACLE_KEYS[Math.floor(Math.random() * SPECTACLE_KEYS.length)];
    startSpectacle(pickId, true);
  }
}

function drawCharm(ctx, charmId, t, night, light) {
  if (!charmId || charmId === 'none' || cam.view === 'top') return;
  const w = cam.W, h = cam.H;
  ctx.save();
  if (charmId === 'skyKites') {
    for (let i = 0; i < 3; i++) {
      const kx = w * (0.22 + i * 0.28) + Math.sin(t * 0.45 + i * 1.9) * 26;
      const ky = h * (0.19 + (i % 2) * 0.08) + Math.cos(t * 0.65 + i) * 9;
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(Math.sin(t * 0.8 + i) * 0.14);
      ctx.fillStyle = [H('#d4735c'), H('#e6b858'), H('#689ab8')][i];
      ctx.beginPath();
      ctx.moveTo(0, -10); ctx.lineTo(8, 0); ctx.lineTo(0, 12); ctx.lineTo(-8, 0); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,245,220,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.quadraticCurveTo(-5 + Math.sin(t * 2 + i) * 4, 24, 2, 34);
      ctx.stroke();
      ctx.restore();
    }
  } else if (charmId === 'horizonShip') {
    const x = ((t * 9) % (w + 140)) - 70;
    const y = h * 0.21 + Math.sin(t * 0.4) * 5;
    ctx.globalAlpha = 0.58;
    ctx.fillStyle = night ? H('#5f688a') : H('#7b6859');
    ctx.beginPath(); ctx.ellipse(x, y, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = H('#4e3f35');
    ctx.fillRect(x - 7, y + 10, 14, 4);
    if (night) light?.(x, y + 12, 18, H('#ffcd78'), 0.45);
  } else if (charmId === 'isleLanterns') {
    for (let i = 0; i < 6; i++) {
      const lx = w * (0.1 + i * 0.16) + Math.sin(t * 0.35 + i * 1.3) * 18;
      const ly = h * (0.14 + ((i * 37) % 15) * 0.012) - ((t * 4 + i * 18) % 34);
      const a = night ? 0.85 : 0.42;
      ctx.fillStyle = `rgba(255,202,110,${a})`;
      ctx.fillRect(lx - 3, ly - 4, 6, 8);
      if (night) light?.(lx, ly, 20, H('#ffbe69'), 0.36);
    }
  } else if (charmId === 'prismHalo') {
    const cx = w * 0.72, cy = h * 0.22;
    const g = ctx.createRadialGradient(cx, cy, 18, cx, cy, 90);
    g.addColorStop(0, 'rgba(255,244,210,0)');
    g.addColorStop(0.6, 'rgba(255,214,150,0.09)');
    g.addColorStop(0.8, 'rgba(165,215,255,0.08)');
    g.addColorStop(1, 'rgba(255,244,210,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, 90, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawBalloon(ctx, x, y, sc, col, trim, night, light) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  col = H(col); trim = H(trim);
  const cloth = ctx.createLinearGradient(-15, -30, 13, 3);
  cloth.addColorStop(0, tint(col, 0.53)); cloth.addColorStop(0.53, col); cloth.addColorStop(1, shade(col, 0.33));
  ctx.fillStyle = cloth;
  ctx.beginPath(); ctx.moveTo(-5, 5);
  ctx.bezierCurveTo(-10, -1, -16, -10, -15, -17);
  ctx.bezierCurveTo(-14, -37, 14, -39, 15, -16);
  ctx.bezierCurveTo(15, -7, 9, 1, 5, 5);
  ctx.quadraticCurveTo(0, 7, -5, 5); ctx.fill();
  const panel = ctx.createLinearGradient(-7, -33, 8, 5);
  panel.addColorStop(0, tint(trim, 0.57)); panel.addColorStop(1, shade(trim, 0.25));
  ctx.fillStyle = panel;
  ctx.beginPath(); ctx.moveTo(-2.6, 5);
  ctx.bezierCurveTo(-5, -8, -9, -24, -3.5, -31);
  ctx.quadraticCurveTo(0, -35, 4, -31);
  ctx.bezierCurveTo(9, -21, 5.5, -5, 2.8, 5); ctx.fill();
  ctx.strokeStyle = alpha(shade(col, 0.44), 0.44); ctx.lineWidth = 0.9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-11.2, -23); ctx.quadraticCurveTo(-11.7, -7, -5.4, 1);
  ctx.moveTo(11.2, -23); ctx.quadraticCurveTo(12.3, -8, 5.6, 1); ctx.stroke();
  ctx.strokeStyle = H('#795f51'); ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-4.9, 4.7); ctx.lineTo(-4, 12);
  ctx.moveTo(4.9, 4.7); ctx.lineTo(4, 12); ctx.stroke();
  const wicker = H('#aa7a57');
  const basket = ctx.createLinearGradient(-5, 11, 5, 18);
  basket.addColorStop(0, tint(wicker, 0.37)); basket.addColorStop(1, shade(wicker, 0.26));
  ctx.fillStyle = basket; ctx.beginPath(); ctx.roundRect(-5, 11.2, 10, 6, [1.2, 1.2, 2.2, 2.2]); ctx.fill();
  ctx.fillStyle = tint(wicker, 0.48); ctx.beginPath(); ctx.roundRect(-5.3, 10.9, 10.6, 1.55, 0.7); ctx.fill();
  if (night) {
    ctx.fillStyle = H('#ffd98a'); ctx.beginPath(); ctx.ellipse(0, 8.5, 1.4, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    light?.(x, y + 7 * sc, 26 * sc, H('#ffcd78'), 0.48);
  }
  ctx.restore();
}

function drawGlider(ctx, x, y, dir, col, roll) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.rotate(roll);
  col = H(col);
  const sail = ctx.createLinearGradient(-8, -7, 5, 7);
  sail.addColorStop(0, tint(col, 0.58)); sail.addColorStop(0.58, col); sail.addColorStop(1, shade(col, 0.22));
  ctx.fillStyle = sail;
  ctx.beginPath(); ctx.moveTo(14, 0); ctx.quadraticCurveTo(3, -2, -10, -8);
  ctx.quadraticCurveTo(-10, -4, -5, -0.1); ctx.quadraticCurveTo(-8, 3, -10, 7);
  ctx.quadraticCurveTo(3, 4, 14, 0); ctx.fill();
  ctx.strokeStyle = alpha(tint(col, 0.71), 0.81);
  ctx.lineWidth = 1.1; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, -0.2); ctx.quadraticCurveTo(6, -0.5, 13, 0); ctx.stroke();
  ctx.fillStyle = shade(col, 0.46);
  ctx.beginPath(); ctx.ellipse(-2, 1.25, 4, 1.65, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = alpha(tint(col, 0.8), 0.43);
  ctx.beginPath(); ctx.moveTo(-9, 1); ctx.quadraticCurveTo(-17, 0, -25, Math.sin(roll * 4) * 4); ctx.stroke();
  ctx.restore();
}

function drawStarCaravel(ctx, x, y, dir, night, light, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  // Hull
  ctx.fillStyle = H('#5c4e75');
  ctx.beginPath();
  ctx.moveTo(-24, 0); ctx.quadraticCurveTo(0, 12, 26, -2);
  ctx.lineTo(18, -7); ctx.lineTo(-18, -6); ctx.closePath();
  ctx.fill();
  // Shimmering sails
  ctx.fillStyle = H('#ede3ff');
  ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(6, -30); ctx.lineTo(14, -7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = H('#d9c2f0');
  ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(-6, -24); ctx.lineTo(0, -6); ctx.closePath(); ctx.fill();
  // Lantern
  ctx.fillStyle = H('#ffe58f');
  ctx.beginPath(); ctx.arc(24, -4, 3, 0, Math.PI * 2); ctx.fill();
  if (night) light?.(x, y - 6, 46, H('#c3b4ff'), 0.44);
  ctx.restore();
  // Stardust sparkles
  for (let i = 0; i < 4; i++) {
    const sx = x - dir * (18 + i * 12) + Math.sin(t * 3 + i) * 4;
    const sy = y + Math.cos(t * 2.5 + i * 1.4) * 5;
    ctx.fillStyle = 'rgba(255,235,165,0.75)';
    ctx.fillRect(sx, sy, 2, 2);
  }
}

function drawParadeWagon(ctx, color, bob, phase, fair) {
  color = H(color);
  const wood = H(fair ? '#a87556' : '#b16760');
  const base = -bob * 0.35;
  ctx.save(); ctx.translate(0, base);
  const boards = ctx.createLinearGradient(-13, -18, 13, -5);
  boards.addColorStop(0, tint(wood, 0.42)); boards.addColorStop(1, shade(wood, 0.29));
  ctx.fillStyle = boards; ctx.beginPath(); ctx.roundRect(-16, -18, 32, 14, 3.1); ctx.fill();
  ctx.fillStyle = shade(wood, 0.42); ctx.beginPath(); ctx.roundRect(-10, -17, 20, 8, 2); ctx.fill();
  ctx.fillStyle = PAL.glassLit; ctx.beginPath(); ctx.roundRect(-8.5, -16.3, 17, 5.4, 1.3); ctx.fill();
  ctx.fillStyle = tint(wood, 0.43);
  ctx.fillRect(-13, -8, 26, 1.45); ctx.fillRect(-0.8, -17, 1.6, 8);
  const canopy = ctx.createLinearGradient(-11, -30, 15, -17);
  canopy.addColorStop(0, tint(color, 0.57)); canopy.addColorStop(1, shade(color, 0.26));
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.moveTo(-18, -18);
  ctx.quadraticCurveTo(-15, -20, -11, -27); ctx.quadraticCurveTo(0, -32, 10, -28);
  ctx.quadraticCurveTo(14, -22, 18, -19); ctx.quadraticCurveTo(0, -14.7, -18, -18); ctx.fill();
  ctx.strokeStyle = alpha(PAL.cream, 0.66); ctx.lineWidth = 1.35; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-16, -18); ctx.quadraticCurveTo(0, -15, 16, -18.5); ctx.stroke();
  ctx.restore();
  for (const x of [-10, 10]) {
    ctx.save(); ctx.translate(x, -4.25); ctx.rotate(phase);
    ctx.fillStyle = shade(wood, 0.49); ctx.beginPath(); ctx.arc(0, 0, 4.45, 0, TAU); ctx.fill();
    ctx.fillStyle = tint(wood, 0.35); ctx.beginPath(); ctx.arc(0, 0, 2.55, 0, TAU); ctx.fill();
    ctx.strokeStyle = shade(wood, 0.40); ctx.lineWidth = 1.05;
    ctx.beginPath(); ctx.moveTo(-2.4, 0); ctx.lineTo(2.4, 0); ctx.moveTo(0, -2.4); ctx.lineTo(0, 2.4); ctx.stroke();
    ctx.restore();
  }
}

const PONY_BODY = new Path2D('M-10 -9Q-9 -15 .5 -14Q4 -15 5 -20Q8 -23 11 -21L11 -18Q15 -16 14 -13Q12 -11 8 -14Q7 -8 4 -7Q-4 -5 -10 -9Z');
// parade ponies are bays (Clover is cream): a darker coat reads against the meadow at dock size
const PONY_TINT = (color) => ({ coat: H('#a97455'), coatD: shade(H('#a97455'), 0.18), spot: shade(H('#a97455'), 0.3), mane: shade(H('#a97455'), 0.45), blanket: H(color) });
function drawParadePony(ctx, color, bob, phase) {
  // Living Ink: Clover's model (the concert's troupe pony), recoloured as a bay, trots in the parade with a
  // blanket in the float's colour.
  // 10 px per unit puts her back where the rider sits (about -14 px); one walk cycle per 1.1 strides of `phase`.
  if (RIG && MODELS.pony) {
    ctx.save(); ctx.translate(2, -bob * 0.6); ctx.scale(10, 10);
    drawRig(ctx, MODELS.pony, { t: phase / (TAU * 1.1), clip: 'walk', tint: PONY_TINT(color) });
    ctx.restore(); return;
  }
  const coat = H('#a97455'), mane = shade(coat, 0.38);
  ctx.save(); ctx.translate(0, -bob * 0.6);
  ctx.strokeStyle = mane; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, -11); ctx.quadraticCurveTo(-13, -13, -14, -6 + Math.sin(phase) * 2); ctx.stroke();
  for (const [x, side] of [[-6, -1], [4.5, 1], [-3, 1], [7, -1]]) {
    const stride = Math.sin(phase) * 2.65 * side;
    ctx.strokeStyle = side < 0 ? mane : shade(coat, 0.18);
    ctx.beginPath(); ctx.moveTo(x, -10); ctx.quadraticCurveTo(x - stride, -5, x + stride, -1 + Math.max(0, stride)); ctx.stroke();
  }
  const wash = ctx.createLinearGradient(-6, -17, 6, -7);
  wash.addColorStop(0, tint(coat, 0.42)); wash.addColorStop(1, shade(coat, 0.23));
  ctx.fillStyle = wash; ctx.fill(PONY_BODY);
  ctx.fillStyle = mane;
  ctx.beginPath(); ctx.ellipse(5.5, -16.7, 1.5, 4.6, 0.37, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(9.7, -17.8, 0.93, 0, TAU); ctx.fill();
  ctx.fillStyle = H(color); ctx.beginPath(); ctx.roundRect(-5.7, -14.4, 9.3, 5.6, 2); ctx.fill();
  ctx.fillStyle = alpha(PAL.cream, 0.70); ctx.fillRect(-5.5, -10.7, 8.8, 1.1);
  ctx.restore();
}

export function hasGroundSpectacle() {
  return !!((ST.active && ST.active.layer === 'ground') || ST.sparks.length);
}
export function drawSpectacles(ctx, layer, t, night, light) {
  if (!W) return;
  if (layer === 'sky') {
    ST.hitBoxes.length = 0;
    drawCharm(ctx, W.S.skyCharm || 'none', t, night, light);
  }
  const sp = ST.active;
  const w = cam.W, h = cam.H;
  if (sp && sp.layer === layer) {
    const progress = sp.t / sp.dur;
    if (layer === 'sky') {
      for (const a of sp.actors) {
        const p = Math.min(1.15, Math.max(-0.15, (progress - a.off) * 1.25));
        if (p < -0.1 || p > 1.1) continue;
        const sx = sp.dir > 0 ? lerp(-60, w + 60, p) : lerp(w + 60, -60, p);
        let sy = h * a.yFrac + Math.sin(t * 1.1 + (a.bob || 0)) * 7;
        if (sp.id === 'balloonRegatta') {
          inkWrap(ctx, sx - 22 * a.scale, sy - 40 * a.scale, 44 * a.scale, 62 * a.scale, (g) => drawBalloon(g, sx, sy, a.scale, a.color, a.trim, night, light));
        } else if (sp.id === 'aerialShow') {
          const loopP = Math.abs(p - a.loopAt);
          const roll = loopP < 0.08 ? Math.sin(((p - a.loopAt) / 0.08) * Math.PI) * 0.45 : 0;
          if (loopP < 0.08) sy -= Math.cos(((p - a.loopAt) / 0.08) * Math.PI) * 14;
          inkWrap(ctx, sx - 22, sy - 20, 44, 36, (g) => drawGlider(g, sx, sy, sp.dir, a.color, roll), 0.7);
        } else if (sp.id === 'magicalVisitors') {
          if (a.sprite) {
            ctx.fillStyle = H(a.color);
            ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
            if (night) light?.(sx, sy, 20, H('#b4d2ff'), 0.42);
          } else {
            inkWrap(ctx, sx - 40, sy - 50, 80, 70, (g) => drawStarCaravel(g, sx, sy, sp.dir, night, light, t));
          }
        }
        ST.hitBoxes.push({ layer: 'sky', sx, sy, r: 28, id: sp.id });
      }
    } else if (layer === 'ground') {
      for (const a of sp.actors) {
        const spd = a.speedMul || 1;
        const p = (progress * spd - a.off) * 1.18;
        if (p < -0.08 || p > 1.08) continue;
        const u = Math.max(0, Math.min(1, p));
        const sx = sp.dir > 0 ? lerp(-40, w + 40, p) : lerp(w + 40, -40, p);
        const fyBase = foregroundY(sp.dir > 0 ? u : 1 - u);
        const groundY = cam.view === 'top' ? Math.min(h - 14, fyBase) : fyBase;
        const sy = groundY + (a.lane || 0);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(sp.dir, 1);
        const bob = Math.abs(Math.sin(t * (sp.id === 'meadowRace' ? 11 : 6) + (a.phase || 0))) * 3;
        const phase = t * 9 + (a.phase || 0);
        ctx.fillStyle = alpha(PAL.ink, 0.20);
        ctx.beginPath(); ctx.ellipse(0, 1, a.kind === 'float' || a.kind === 'wagon' ? 16 : 9.5, 2.7, 0, 0, TAU); ctx.fill();
        if (a.kind === 'float' || a.kind === 'wagon') {
          inkWrap(ctx, -24, -44, 48, 50, (g) => drawParadeWagon(g, a.color, bob, phase * 0.5, a.kind === 'wagon'));
          if (night) light?.(sx, sy - 18, 32, H('#ffcd78'), 0.46);
        } else {
          const mounted = a.mounted || a.kind === 'pony';
          if (mounted) drawParadePony(ctx, a.color, bob, phase);
          const person = a.person ||= { seed: Math.round((a.off || 0) * 100) + 32, h: 1, cloth2: 'cream',
            hat: a.kind === 'banner' ? 'plume' : 'cap', role: 'visitor', noShadow: true, facing: 1 };
          person.cloth = H(a.color); person.skin = PAL.skin; person.hair = PAL.woodDark; person.capc = person.cloth;
          person.phase = phase; person.moving = !mounted; person.sit = mounted;
          drawPerson(ctx, mounted ? -1.4 : 0, mounted ? -10 - bob * 0.6 : 0, mounted ? 12.8 : 15.3, person, t);
          if (a.kind === 'banner') {
            ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(4.5, -6 - bob); ctx.lineTo(4.5, -33 - bob); ctx.stroke();
            const flutter = Math.sin(t * 3.7) * 2;
            ctx.fillStyle = H('#e6b858');
            ctx.beginPath(); ctx.moveTo(4.5, -32 - bob); ctx.quadraticCurveTo(11, -34 - bob, 17, -31 - bob + flutter);
            ctx.lineTo(13.8, -28 - bob + flutter); ctx.lineTo(16, -25 - bob + flutter);
            ctx.quadraticCurveTo(10, -26 - bob, 4.5, -24 - bob); ctx.fill();
          } else if (a.kind === 'drum') {
            ctx.fillStyle = H('#ad7860'); ctx.beginPath(); ctx.roundRect(1, -12.5 - bob, 7.5, 6, 1.7); ctx.fill();
            ctx.fillStyle = H('#eed2a6'); ctx.beginPath(); ctx.ellipse(4.75, -12.5 - bob, 3.75, 1.62, 0, 0, TAU); ctx.fill();
          }
          if (night && sp.id === 'grandParade') light?.(sx, sy - 16, 22, H('#ffc873'), 0.42);
        }
        ctx.restore();
        ST.hitBoxes.push({ layer: 'ground', sx, sy: sy - 12, r: 24, id: sp.id });
      }
    }
  }
  // Sparks always draw on ground/overlay pass
  if (layer === 'ground' && ST.sparks.length) {
    ctx.save();
    for (const p of ST.sparks) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function lerp(a, b, t) { return a + (b - a) * t; }

export const spectacleDebug = {
  ST,
  active: () => ST.active,
  start: (id) => startSpectacle(id, true),
  setCharm: (id) => setSkyCharm(id),
};
