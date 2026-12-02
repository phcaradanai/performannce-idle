import { cam, P, foregroundY } from './cam.js';
import { t as tr } from './i18n.js';
import { H } from './util.js';
import './spectacles-text.js';

let W = null;
export function bindSpecWorld(ctx) { W = ctx; }

export const SPECTACLES = {
  balloonRegatta: {
    id: 'balloonRegatta', layer: 'sky', dur: 44, cost: { gold: 700, wood: 70 },
    colors: [H('#d97b62'), H('#e8b85a'), H('#6ea4bf'), H('#9b7cb8')],
  },
  aerialShow: {
    id: 'aerialShow', layer: 'sky', dur: 38, cost: { gold: 880, stone: 60 },
    colors: [H('#c9685c'), H('#5a8ab0'), H('#e3b559')],
  },
  magicalVisitors: {
    id: 'magicalVisitors', layer: 'sky', dur: 42, cost: { gold: 1250, wood: 85, stone: 65 },
    colors: [H('#a796e8'), H('#e6c86e'), H('#7ac7c4')],
  },
  meadowRace: {
    id: 'meadowRace', layer: 'ground', dur: 36, cost: { gold: 650, wood: 55 },
    colors: [H('#c95f4a'), H('#5b8f6b'), H('#d9a441'), H('#6984b8')],
  },
  grandParade: {
    id: 'grandParade', layer: 'ground', dur: 46, cost: { gold: 1100, wood: 95, stone: 65 },
    colors: [H('#d46b5e'), H('#e8ba58'), H('#6893b8'), H('#9974ad')],
  },
  travelingFair: {
    id: 'travelingFair', layer: 'ground', dur: 42, cost: { gold: 850, wood: 80 },
    colors: [H('#cf6f4d'), H('#6fa17d'), H('#e0b153')],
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
        trim: i % 2 === 0 ? H('#f4e3b2') : H('#d6786b'),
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
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(0, -14, 15, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.ellipse(0, -14, 6, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = H('#5a4636');
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-5, 3); ctx.lineTo(-4, 11);
  ctx.moveTo(5, 3); ctx.lineTo(4, 11);
  ctx.stroke();
  ctx.fillStyle = H('#73533b');
  ctx.fillRect(-5, 11, 10, 6);
  if (night) {
    ctx.fillStyle = H('#ffd98a');
    ctx.fillRect(-2, 6, 4, 4);
    light?.(x, y + 7 * sc, 26 * sc, H('#ffcd78'), 0.48);
  }
  ctx.restore();
}

function drawGlider(ctx, x, y, dir, col, roll) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(roll);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(14, 0); ctx.lineTo(-9, -6); ctx.lineTo(-5, 0); ctx.lineTo(-9, 6); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-9, 0); ctx.lineTo(-28, Math.sin(roll * 4) * 4);
  ctx.stroke();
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
          drawBalloon(ctx, sx, sy, a.scale, a.color, a.trim, night, light);
        } else if (sp.id === 'aerialShow') {
          const loopP = Math.abs(p - a.loopAt);
          const roll = loopP < 0.08 ? Math.sin(((p - a.loopAt) / 0.08) * Math.PI) * 0.45 : 0;
          if (loopP < 0.08) sy -= Math.cos(((p - a.loopAt) / 0.08) * Math.PI) * 14;
          drawGlider(ctx, sx, sy, sp.dir, a.color, roll);
        } else if (sp.id === 'magicalVisitors') {
          if (a.sprite) {
            ctx.fillStyle = a.color;
            ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
            if (night) light?.(sx, sy, 20, H('#b4d2ff'), 0.42);
          } else {
            drawStarCaravel(ctx, sx, sy, sp.dir, night, light, t);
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
        // Shadow
        ctx.fillStyle = 'rgba(20,24,20,0.22)';
        ctx.beginPath(); ctx.ellipse(0, 2, 10, 3, 0, 0, Math.PI * 2); ctx.fill();
        if (a.kind === 'float' || a.kind === 'wagon') {
          ctx.fillStyle = a.kind === 'wagon' ? H('#8c5d3c') : H('#9c4b44');
          ctx.fillRect(-16, -20 - bob * 0.4, 32, 14);
          ctx.fillStyle = a.color;
          ctx.beginPath();
          ctx.moveTo(-18, -20 - bob * 0.4); ctx.lineTo(0, -32 - bob * 0.4); ctx.lineTo(18, -20 - bob * 0.4); ctx.closePath();
          ctx.fill();
          ctx.fillStyle = H('#402c1f');
          ctx.beginPath(); ctx.arc(-9, -4, 4.5, 0, Math.PI * 2); ctx.arc(9, -4, 4.5, 0, Math.PI * 2); ctx.fill();
          if (night) light?.(sx, sy - 18, 32, H('#ffcd78'), 0.46);
        } else if (a.mounted || a.kind === 'pony') {
          ctx.fillStyle = H('#9c714c');
          ctx.fillRect(-9, -13 - bob, 16, 7);
          ctx.fillRect(5, -18 - bob, 5, 7);
          ctx.fillStyle = a.color;
          ctx.fillRect(-3, -22 - bob, 6, 9);
          ctx.fillStyle = H('#edd2b4');
          ctx.beginPath(); ctx.arc(0, -25 - bob, 3, 0, Math.PI * 2); ctx.fill();
        } else {
          // Walker / banner / drum / juggler
          ctx.fillStyle = a.color;
          ctx.fillRect(-3, -15 - bob, 6, 11);
          ctx.fillStyle = H('#edd2b4');
          ctx.beginPath(); ctx.arc(0, -18 - bob, 3.2, 0, Math.PI * 2); ctx.fill();
          if (a.kind === 'banner') {
            ctx.strokeStyle = H('#5c422c'); ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(3, -8 - bob); ctx.lineTo(3, -34 - bob); ctx.stroke();
            ctx.fillStyle = H('#e6b858');
            ctx.fillRect(3, -34 - bob, 12, 7);
          } else if (a.kind === 'drum') {
            ctx.fillStyle = H('#d9b578');
            ctx.fillRect(2, -13 - bob, 6, 5);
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
  active: () => ST.active,
  start: (id) => startSpectacle(id, true),
  setCharm: (id) => setSkyCharm(id),
};
