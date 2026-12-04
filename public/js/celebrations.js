import { concertCourt } from './perspective.js';
import { worldBox } from './focus-occlusion.js';
// Repeatable, world-visible kingdom celebrations: fireworks, flower festival, night market,
// royal dance, meadow tourney, starlight concert, harvest fair, and masquerade carnival.
import { cam, Pc, onScreenX, topShoreZ } from './cam.js';
import * as A from './art.js';
import { PAL, alpha, mixHex, clamp, lerp, rand, pick, TAU } from './util.js';
import { t as tr, tl } from './i18n.js';
import './celebrations-text.js';
import { IW } from './artdir.js';
import { collectConcertIW, concertState, concertFocusTarget, stageX } from './iw-concert.js';

let W = null; // bound { S, live, canAfford, pay, earn, toast, note, refreshBonus, sfx, roadZ, burst, B }
export function bindCelebWorld(ctx) { W = ctx; }

export const CELEBRATIONS = [
  { id: 'fireworks', cost: { gold: 1300 }, dur: 120, col: '#f0b868', focusX: 23.5, fx: { tax: 0.35 } },
  { id: 'flowers', cost: { gold: 1100, wood: 90 }, dur: 240, col: '#e89bb4', focusX: 22.0, fx: { farm: 0.45 } },
  { id: 'nightMarket', cost: { gold: 1500, wood: 110 }, dur: 260, col: '#f29a6e', focusX: 24.0, fx: { trade: 0.3, caravan: 1 } },
  { id: 'dance', cost: { gold: 1200 }, dur: 220, col: '#9ac4b8', focusX: 22.0, fx: { tax: 0.4 } },
  { id: 'tournament', cost: { gold: 1700, wood: 130 }, dur: 240, col: '#7ea2c8', focusX: 31.0, fx: { reload: 0.75, gateRegen: 2 } },
  { id: 'concert', cost: { gold: 1400, wood: 95 }, dur: 220, col: '#b59ce0', focusX: 24.5, fx: { expSpeed: 0.45, healParty: 1.2 } },
  { id: 'fair', cost: { gold: 1850, wood: 140 }, dur: 240, col: '#e8c468', focusX: 28.0, fx: { wood: 0.45, stone: 0.45 } },
  { id: 'carnival', cost: { gold: 2400, wood: 140, stone: 100 }, dur: 280, col: '#d47ca0', focusX: 25.0, fx: { all: 0.3, rare: 2.5 } },
];
export const CELEB_KEYS = CELEBRATIONS.map((c) => c.id);
const defOf = (id) => CELEBRATIONS.find((c) => c.id === id);

export function ensureCeleb() {
  if (!W) return { active: null, counts: {}, total: 0 };
  const S = W.S;
  S.celeb ||= { active: null, counts: {}, total: 0 };
  S.celeb.counts ||= {};
  return S.celeb;
}

export function activeCelebration() {
  const c = ensureCeleb();
  if (!c.active || W.S.t >= c.active.until) return null;
  return c.active;
}

export function celebEffect() {
  const act = activeCelebration();
  return act ? (defOf(act.id)?.fx || {}) : null;
}

export function celebFocusX() {
  const act = activeCelebration();
  return act ? (act.id === 'concert' && IW ? stageX() : defOf(act.id)?.focusX ?? 24) : 24;
}

export function distinctCelebCount() {
  const counts = ensureCeleb().counts || {};
  return CELEB_KEYS.filter((k) => (counts[k] || 0) > 0).length;
}

export function celebCost(id) {
  const d = defOf(id);
  if (!d) return null;
  const k = W?.B?.celebCost || 1;
  return Object.fromEntries(Object.entries(d.cost).map(([r, v]) => [r, Math.max(40, Math.round((v * k) / 10) * 10)]));
}

export function startCelebration(id, free = false) {
  const d = defOf(id);
  if (!d || !W) return false;
  const st = ensureCeleb();
  if (activeCelebration()) return false;
  const cost = celebCost(id);
  if (!free && !W.canAfford(cost)) return false;
  if (!free) W.pay(cost);
  st.active = { id, start: W.S.t, until: W.S.t + d.dur, seed: Math.random() * 1000 };
  st.counts[id] = (st.counts[id] || 0) + 1;
  st.total = (st.total || 0) + 1;
  W.refreshBonus();
  W.toast(tr('celeb.start', { name: tr('celeb.' + id) }), 'elite', tr('celeb.start.sub', { perk: tr('celeb.' + id + '.perk') }));
  W.note('celeb', id);
  W.sfx('build');
  W.saveNow?.();
  if (id === 'fireworks') {
    for (let i = 0; i < 4; i++) launchRocket(12 + i * 10, 0.35 + i * 0.14);
  }
  return true;
}

// ------------------------------------------------------------------ live firework & note pools
const rockets = [];
const bursts = [];
const airNotes = [];
let fireCd = 0, noteCd = 0, petalCd = 0;
const FW_COLS = ['#ffd670', '#f490a4', '#86e8dc', '#c6a8f4', '#ffab78', '#fff4c8'];

export function launchRocket(wx = rand(12, 42), fuse = rand(0.55, 0.85)) {
  if (rockets.length >= 12) return;
  const col = pick(FW_COLS);
  rockets.push({
    x: wx, z: rand(-2, 2.5), y: 0.4,
    vx: rand(-1.0, 1.0), vy: rand(6.0, 8.6),
    t: 0, fuse, col, style: Math.floor(Math.random() * 3),
  });
}

function explodeRocket(r) {
  bursts.push({ x: r.x, z: r.z, y: r.y, t: 0, life: rand(1.4, 2.1), col: r.col, col2: pick(FW_COLS), style: r.style, seed: Math.random() * 20 });
  if (bursts.length > 14) bursts.shift();
  W?.sfx('pop');
}

let interactCd = 0;
export function interactCelebration(ref, sx, sy) {
  const act = activeCelebration();
  if (!act || interactCd > 0) return false;
  interactCd = 1.1;
  if (act.id === 'fireworks') {
    launchRocket(rand(14, 40), 0.55);
    launchRocket(rand(14, 40), 0.72);
    W.earn('gold', 15, 23.5, -2.0, 2.2);
    W.sfx('pop');
    return true;
  }
  if (act.id === 'flowers') {
    W.earn('gold', 20, 23.5, 0, 2.2);
    W.toast(tr('celeb.pollen', { n: 20 }), 'moment');
    W.burst(23.5, 0, 1.8, 12, 'spark', PAL.rose);
    W.sfx('coin');
    return true;
  }
  if (act.id === 'concert') {
    for (let i = 0; i < 6; i++) {
      airNotes.push({ x: (IW ? stageX() : 24) + rand(-2.5, 2.5), z: -1.6, y: 1.8 + rand(0, 0.8), vy: rand(1.1, 1.8), t: 0, life: 2.6, col: pick(FW_COLS) });
    }
    W.earn('gold', 16, IW ? stageX() : 24.5, -1.9, 2.2);
    W.toast(tr('celeb.encore', { n: 16 }), 'moment');
    W.sfx('coin');
    return true;
  }
  if (act.id === 'nightMarket') {
    const line = pick(tl('celeb.stallChat'));
    W.earn('gold', 25, 24.0, -1.8, 2.0);
    W.toast(tr('celeb.marketCurio', { line, n: 25 }), 'moment');
    W.burst(24, -1.6, 1.4, 8, 'spark', PAL.gold);
    W.sfx('coin');
    return true;
  }
  if (act.id === 'tournament') {
    W.earn('gold', 22, 31.0, -2.0, 2.2);
    W.toast(tr('celeb.volley', { n: 22 }), 'moment');
    W.burst(31, -2.0, 1.6, 10, 'spark', PAL.sky);
    W.sfx('bow');
    return true;
  }
  if (act.id === 'fair') {
    const roll = Math.random();
    if (roll < 0.35) { W.earn('gold', 45, 28, -2, 2.2); W.toast(tr('celeb.prizeGold', { n: 45 }), 'win'); }
    else if (roll < 0.6) { W.earn('wood', 18, 28, -2, 2.2); W.toast(tr('celeb.prizeWood', { n: 18 }), 'win'); }
    else if (roll < 0.85) { W.earn('stone', 14, 28, -2, 2.2); W.toast(tr('celeb.prizeStone', { n: 14 }), 'win'); }
    else { W.feedScatter?.(22, -3.5); W.toast(tr('celeb.prizeFeed'), 'moment'); }
    W.burst(28, -2.0, 2.0, 10, 'spark', PAL.gold);
    W.sfx('coin');
    return true;
  }
  W.earn('gold', 18, celebFocusX(), -1.5, 2.0);
  W.burst(celebFocusX(), -1.5, 1.4, 10, 'spark', PAL.gold);
  W.sfx('coin');
  return true;
}

export function updateCelebrations(dt) {
  if (!W) return;
  if (interactCd > 0) interactCd = Math.max(0, interactCd - dt);
  const st = ensureCeleb();
  if (st.active && W.S.t >= st.active.until) {
    st.active = null;
    W.refreshBonus();
  }
  const act = activeCelebration();
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.t += dt;
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.vy -= 2.2 * dt;
    if (r.t >= r.fuse) {
      explodeRocket(r);
      rockets.splice(i, 1);
    }
  }
  for (let i = bursts.length - 1; i >= 0; i--) {
    bursts[i].t += dt;
    if (bursts[i].t >= bursts[i].life) bursts.splice(i, 1);
  }
  for (let i = airNotes.length - 1; i >= 0; i--) {
    const n = airNotes[i];
    n.t += dt;
    n.y += n.vy * dt;
    if (n.t >= n.life) airNotes.splice(i, 1);
  }
  if (!act) return;

  if (act.id === 'fireworks') {
    fireCd -= dt;
    if (fireCd <= 0) {
      fireCd = rand(0.75, 1.7);
      launchRocket(rand(11, 43));
    }
  }
  if (act.id === 'concert' || act.id === 'dance' || act.id === 'carnival') {
    noteCd -= dt;
    if (noteCd <= 0) {
      noteCd = rand(0.45, 0.95);
      const concert = act.id === 'concert';
      const bx = concert ? (IW ? stageX() : 24.5) : act.id === 'dance' ? 20.5 : 26;
      const z = concert && IW && cam.perspective ? concertCourt.z : -1.4;
      airNotes.push({ x: bx + rand(-2.2, 2.2), z, y: 1.5, vy: rand(0.9, 1.4), t: 0, life: 2.5, col: pick(FW_COLS) });
    }
  }
  if (act.id === 'flowers' || act.id === 'carnival') {
    petalCd -= dt;
    if (petalCd <= 0) {
      petalCd = 0.22;
      W.live.particles.push({
        type: 'leaf', x: rand(8, 45), z: rand(-4.5, 4.5), y: rand(4.5, 7.5),
        vx: rand(0.25, 0.65), vz: 0, vy: -0.3, t: 0, life: 6.5, s: 0.13,
        col: pick(act.id === 'flowers' ? [PAL.blossom || PAL.rose, PAL.cream, PAL.peach, PAL.lavender] : [PAL.gold, PAL.coral, PAL.teal, PAL.rose]),
        ph: rand(0, 6),
      });
    }
  }
}

// ------------------------------------------------------------------ world visuals
const SAFE_Z = (x, z) => (cam.view === 'top' ? Math.min(z, topShoreZ(x) - 1.2) : z);
const ACTOR_POOL = Array.from({ length: 6 }, (_, i) => ({
  cloth: ['coral', 'teal', 'lavender', 'mustard', 'rose', 'sky'][i],
  cloth2: 'cream',
  skin: [PAL.skin, PAL.skin2, PAL.skin3][i % 3],
  hair: ['#6b4a3a', '#3e3040', '#c9925a'][i % 3],
  hat: i % 2 === 0 ? 'kerchief' : 'none',
  tool: null, facing: i % 2 ? 1 : -1, phase: 0, seed: 200 + i, moving: true, h: 0.96, role: 'townsfolk',
}));

function ell(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, Math.max(0.4, rx), Math.max(0.4, ry), 0, 0, TAU); g.fill(); }
function celebGlow(ctx, x, y, r, t) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.8);
  ctx.save(); ctx.translate(x, y); ctx.scale(1, cam.view === 'side' ? 0.28 : 0.52);
  ctx.fillStyle = alpha(PAL.gold, 0.06 + 0.05 * pulse);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, TAU); ctx.fill();
  ctx.restore();
}

function eventActor(event, index, x, z, half, rise, drop = 0.65) {
  return { event, id: 'celeb:' + event.id, key: 'event:' + event.id + ':' + index,
    hit: (h) => h.kind === 'celeb',
    bounds: () => worldBox(x, z, half, rise, drop) };
}

export function collectCelebrations({ add, light, hit, isHover, hoverRing }, t, night) {
  const act = activeCelebration();
  if (!act) return;
  const id = act.id;
  const top = cam.view === 'top';

  // Festive string-light bunting spanning the town square during any celebration
  if (!top) {
    for (const sx of [16, 24, 32]) {
      if (!onScreenX(sx, 6)) continue;
      add(sx, -2.4, (ctx) => {
        const s = cam.ks, p0 = Pc(sx - 3.6, -2.4, 0), p1 = Pc(sx + 3.6, -2.4, 0);
        ctx.strokeStyle = alpha(PAL.woodDark, 0.5); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1] - 2.3 * s); ctx.quadraticCurveTo((p0[0] + p1[0]) / 2, p0[1] - 1.55 * s, p1[0], p1[1] - 2.3 * s); ctx.stroke();
        for (let b = 0; b <= 4; b++) {
          const u = b / 4, lx = lerp(p0[0], p1[0], u), ly = lerp(p0[1] - 2.3 * s, p1[1] - 2.3 * s, u) + Math.sin(u * Math.PI) * 0.72 * s;
          ctx.fillStyle = FW_COLS[(b + Math.floor(sx)) % FW_COLS.length];
          ell(ctx, lx, ly, Math.max(1.5, s * 0.13), Math.max(1.8, s * 0.16));
          if (night > 0.2 && b % 2 === 0) light(lx, ly, s * 1.05, FW_COLS[b % FW_COLS.length], 0.2 + night * 0.32);
        }
      });
    }
  }

  if (id === 'fireworks') {
    const x = 23.5, z = SAFE_Z(x, -2.0);
    if (onScreenX(x, 6)) add(x, z, (ctx) => {
      const p = Pc(x, z, 0), s = cam.ks;
      celebGlow(ctx, p[0], p[1], s * 1.15, t);
      if (isHover?.('fireworks')) hoverRing?.(ctx, p[0], p[1], s * 1.25, PAL.gold, t);
      // mortar rack with glowing fuses
      ctx.fillStyle = PAL.woodDark; ctx.fillRect(p[0] - 0.8 * s, p[1] - 0.55 * s, 1.6 * s, 0.2 * s);
      for (let i = -1; i <= 1; i++) {
        ctx.fillStyle = PAL.coral; ctx.fillRect(p[0] + i * 0.45 * s - 0.12 * s, p[1] - 0.95 * s, 0.24 * s, 0.6 * s);
        ctx.fillStyle = PAL.gold; ctx.fillRect(p[0] + i * 0.45 * s - 0.12 * s, p[1] - 0.95 * s, 0.24 * s, 0.12 * s);
      }
      light(p[0], p[1] - 0.8 * s, s * 1.5, PAL.emberHot, 0.3 + night * 0.36);
      hit(p[0] - s, p[1] - 1.2 * s, p[0] + s, p[1] + 2, 'celeb', 'fireworks', tr('celeb.fireTip'));
    }, 0.2, eventActor(act, 0, x, z, 1.5, 1.4));
  } else if (id === 'flowers') {
    for (const x of [13.5, 23.5, 34.5]) {
      if (!onScreenX(x, 5)) continue;
      const z = SAFE_Z(x, W.roadZ(x));
      add(x, z - 1.1, (ctx) => {
        const s = cam.ks, L = Pc(x, z - 1.2, 0), R = Pc(x, z + 1.2, 0);
        const h = Math.max(12, s * 2.3), mxX = (L[0] + R[0]) / 2, topY = Math.min(L[1], R[1]) - h;
        celebGlow(ctx, mxX, (L[1] + R[1]) * 0.5, s * 1.2, t);
        if (isHover?.('flowers')) hoverRing?.(ctx, mxX, (L[1] + R[1]) * 0.5, s * 1.35, PAL.rose, t);
        ctx.strokeStyle = PAL.moss; ctx.lineWidth = Math.max(2, s * 0.18);
        ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.quadraticCurveTo(mxX, topY - h * 0.2, R[0], R[1]); ctx.stroke();
        for (let i = 0; i <= 8; i++) {
          const u = i / 8, fx = lerp(L[0], R[0], u), fy = lerp(L[1], R[1], u) - Math.sin(u * Math.PI) * h * 1.1;
          ctx.fillStyle = [PAL.rose, PAL.peach, PAL.lavender, PAL.cream][i % 4];
          ell(ctx, fx, fy, Math.max(1.8, s * 0.16), Math.max(1.8, s * 0.16));
        }
        hit(mxX - 1.2 * s, topY - 0.5 * s, mxX + 1.2 * s, Math.max(L[1], R[1]), 'celeb', 'flowers', tr('celeb.flowers'));
      }, 0.2);
    }
    for (let i = 0; i < 3; i++) {
      const cx = 19 + i * 5 + Math.sin(t * 0.9 + i * 2) * 1.6, cz = SAFE_Z(cx, -1.6);
      if (!onScreenX(cx, 3)) continue;
      add(cx, cz, (ctx) => {
        const p = Pc(cx, cz, 0);
        const d = ACTOR_POOL[i]; d.phase = t * 6 + i; d.facing = Math.cos(t * 0.9 + i * 2) >= 0 ? 1 : -1;
        A.drawPerson(ctx, p[0], p[1], cam.ks, d, t);
      }, 0, eventActor(act, i, cx, cz, 1.3, 2.1));
    }
  } else if (id === 'nightMarket') {
    const stalls = [[14.5, '#e47a6c'], [20.5, '#6aa6b0'], [26.8, '#e8b85a'], [33.2, '#a88ec4']];
    stalls.forEach(([x, col], i) => {
      const z = SAFE_Z(x, -1.9);
      if (!onScreenX(x, 4)) return;
      add(x, z, (ctx) => {
        const p = Pc(x, z, 0), s = cam.ks;
        celebGlow(ctx, p[0], p[1], s * 1.25, t);
        if (isHover?.('nightMarket:' + i)) hoverRing?.(ctx, p[0], p[1], s * 1.3, PAL.gold, t);
        ctx.fillStyle = PAL.wood; ctx.fillRect(p[0] - 0.95 * s, p[1] - 0.7 * s, 1.9 * s, 0.7 * s);
        ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = Math.max(1.2, s * 0.09);
        ctx.beginPath(); ctx.moveTo(p[0] - 0.9 * s, p[1]); ctx.lineTo(p[0] - 0.9 * s, p[1] - 1.75 * s); ctx.moveTo(p[0] + 0.9 * s, p[1]); ctx.lineTo(p[0] + 0.9 * s, p[1] - 1.75 * s); ctx.stroke();
        // striped awning
        for (let k = 0; k < 5; k++) {
          ctx.fillStyle = k % 2 ? PAL.cream : col;
          ctx.fillRect(p[0] - 1.05 * s + k * 0.42 * s, p[1] - 2.05 * s, 0.42 * s, 0.36 * s);
        }
        // warm lantern + wares
        ctx.fillStyle = PAL.emberHot; ell(ctx, p[0], p[1] - 1.55 * s, 0.16 * s, 0.2 * s);
        light(p[0], p[1] - 1.5 * s, s * 1.65, PAL.emberHot, 0.32 + night * 0.38, 0.82);
        for (let w = 0; w < 3; w++) { ctx.fillStyle = [PAL.gold, PAL.rose, PAL.sage][(w + i) % 3]; ell(ctx, p[0] + (w - 1) * 0.45 * s, p[1] - 0.8 * s, 0.14 * s, 0.12 * s); }
        hit(p[0] - s, p[1] - 2.1 * s, p[0] + s, p[1] + 2, 'celeb', 'nightMarket:' + i, tr('celeb.stallTip'));
      }, 0, eventActor(act, i, x, z, 1.6, 2.6));
    });
  } else if (id === 'dance') {
    const mx = 22.0, mz = SAFE_Z(mx, -1.7);
    if (onScreenX(mx, 6)) add(mx, mz, (ctx) => {
      const p = Pc(mx, mz, 0), s = cam.ks;
      celebGlow(ctx, p[0], p[1], s * 2.1, t);
      if (isHover?.('dance')) hoverRing?.(ctx, p[0], p[1], s * 2.2, PAL.gold, t);
      ctx.fillStyle = alpha(PAL.cream, 0.6); ell(ctx, p[0], p[1], 2.2 * s, (top ? 1.3 : 0.68) * s);
      ctx.strokeStyle = PAL.wood2; ctx.lineWidth = Math.max(2, s * 0.14);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 3.1 * s); ctx.stroke();
      ctx.fillStyle = PAL.gold; ell(ctx, p[0], p[1] - 3.15 * s, 0.2 * s, 0.2 * s);
      const cols = [PAL.rose, PAL.teal, PAL.gold, PAL.lavender];
      for (let i = 0; i < 4; i++) {
        const ang = t * 1.4 + (i * TAU) / 4;
        const dx = Math.cos(ang) * 1.6, dz = Math.sin(ang) * 0.8;
        const dp = Pc(mx + dx, mz + dz, 0);
        ctx.strokeStyle = alpha(cols[i], 0.85); ctx.lineWidth = Math.max(1.2, s * 0.07);
        ctx.beginPath(); ctx.moveTo(p[0], p[1] - 3.05 * s); ctx.lineTo(dp[0], dp[1] - 0.75 * s); ctx.stroke();
        const actor = ACTOR_POOL[i]; actor.phase = t * 8 + i; actor.facing = Math.sin(ang) >= 0 ? -1 : 1;
        A.drawPerson(ctx, dp[0], dp[1], s * 0.92, actor, t);
      }
      light(p[0], p[1] - 2.2 * s, s * 2.2, PAL.gold, 0.24 + night * 0.36);
      hit(p[0] - 1.8 * s, p[1] - 3.2 * s, p[0] + 1.8 * s, p[1] + 2, 'celeb', 'dance', tr('celeb.dance'));
    }, 0, eventActor(act, 0, mx, mz, top ? 2.5 : 3.25, top ? 5.5 : 3.7, top ? 4 : 1.25));
  } else if (id === 'tournament') {
    const tx = 31.0, tz = SAFE_Z(tx, -2.0);
    if (onScreenX(tx, 7)) add(tx, tz, (ctx) => {
      const p = Pc(tx, tz, 0), s = cam.ks;
      celebGlow(ctx, p[0], p[1], s * 1.6, t);
      if (isHover?.('tournament')) hoverRing?.(ctx, p[0], p[1], s * 1.7, PAL.sky, t);
      // heraldic tent
      ctx.fillStyle = PAL.cream; ctx.fillRect(p[0] - 1.3 * s, p[1] - 1.4 * s, 2.6 * s, 1.4 * s);
      ctx.fillStyle = PAL.coral; ctx.beginPath(); ctx.moveTo(p[0] - 1.5 * s, p[1] - 1.4 * s); ctx.lineTo(p[0], p[1] - 2.5 * s); ctx.lineTo(p[0] + 1.5 * s, p[1] - 1.4 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PAL.gold; ctx.fillRect(p[0] - 0.04 * s, p[1] - 2.9 * s, 0.08 * s, 0.45 * s);
      // archery target
      const tp = Pc(tx + 3.2, tz, 0);
      ctx.strokeStyle = PAL.wood2; ctx.lineWidth = Math.max(1.5, s * 0.1);
      ctx.beginPath(); ctx.moveTo(tp[0] - 0.3 * s, tp[1]); ctx.lineTo(tp[0], tp[1] - 1.2 * s); ctx.lineTo(tp[0] + 0.3 * s, tp[1]); ctx.stroke();
      ctx.fillStyle = PAL.cream; ell(ctx, tp[0], tp[1] - 1.0 * s, 0.38 * s, 0.44 * s);
      ctx.fillStyle = PAL.coral; ell(ctx, tp[0], tp[1] - 1.0 * s, 0.22 * s, 0.26 * s);
      ctx.fillStyle = PAL.gold; ell(ctx, tp[0], tp[1] - 1.0 * s, 0.09 * s, 0.11 * s);
      // tilting miniature riders
      const j = Math.sin(t * 2.2) * 1.9;
      for (const [dir, col] of [[1, PAL.sky], [-1, PAL.rose]]) {
        const rx = tx - 2.5 + dir * (1.2 - Math.abs(j) * 0.45);
        const rp = Pc(rx, tz + 0.6, 0);
        ctx.fillStyle = PAL.wood2; ell(ctx, rp[0], rp[1] - 0.45 * s, 0.42 * s, 0.22 * s);
        ctx.fillStyle = col; ell(ctx, rp[0], rp[1] - 0.85 * s, 0.2 * s, 0.28 * s);
        ctx.strokeStyle = PAL.gold; ctx.lineWidth = Math.max(1.2, s * 0.07);
        ctx.beginPath(); ctx.moveTo(rp[0], rp[1] - 0.85 * s); ctx.lineTo(rp[0] - dir * 0.9 * s, rp[1] - 0.92 * s); ctx.stroke();
      }
      hit(p[0] - 1.6 * s, p[1] - 2.6 * s, tp[0] + 0.6 * s, p[1] + 2, 'celeb', 'tournament', tr('celeb.tourneyTip'));
    }, 0, eventActor(act, 0, tx, tz, top ? 3.15 : 5.2, top ? 7.0 : 3.5, top ? 5 : 1));
  } else if (id === 'concert' && IW) {
    collectConcertIW({ add, light, hit, isHover, hoverRing }, t, night, act, { W, safeZ: SAFE_Z, eventActor });
  } else if (id === 'concert') {
    const cx = 24.5, cz = SAFE_Z(cx, -1.9);
    if (onScreenX(cx, 6)) add(cx, cz, (ctx) => {
      const p = Pc(cx, cz, 0), s = cam.ks;
      celebGlow(ctx, p[0], p[1], s * 2.2, t);
      if (isHover?.('concert')) hoverRing?.(ctx, p[0], p[1], s * 2.3, PAL.lavender, t);
      ctx.fillStyle = PAL.wood; ctx.fillRect(p[0] - 2.1 * s, p[1] - 0.42 * s, 4.2 * s, 0.42 * s);
      ctx.fillStyle = PAL.wood2; ctx.fillRect(p[0] - 2.2 * s, p[1] - 0.48 * s, 4.4 * s, 0.1 * s);
      for (const ox of [-1.2, 0, 1.2]) {
        const m = ACTOR_POOL[(ox > 0 ? 2 : ox < 0 ? 0 : 1)];
        m.phase = t * 5 + ox; m.facing = ox < 0 ? 1 : -1;
        A.drawPerson(ctx, p[0] + ox * s, p[1] - 0.48 * s, s * 0.95, m, t);
      }
      for (const lx of [-1.6, 0, 1.6]) {
        ctx.fillStyle = PAL.gold; ell(ctx, p[0] + lx * s, p[1] - 0.48 * s, 0.14 * s, 0.1 * s);
        light(p[0] + lx * s, p[1] - 0.6 * s, s * 1.5, PAL.gold, 0.32 + night * 0.35);
      }
      hit(p[0] - 2.2 * s, p[1] - 1.9 * s, p[0] + 2.2 * s, p[1] + 2, 'celeb', 'concert', tr('celeb.stageTip'));
    }, 0, eventActor(act, 0, cx, cz, 2.6, 2.45, 0.9));
  } else if (id === 'fair') {
    const fx = 28.0, fz = SAFE_Z(fx, -2.1);
    if (onScreenX(fx, 6)) add(fx, fz, (ctx) => {
      const p = Pc(fx, fz, 0), s = cam.ks;
      celebGlow(ctx, p[0], p[1], s * 1.4, t);
      if (isHover?.('fair')) hoverRing?.(ctx, p[0], p[1], s * 1.5, PAL.gold, t);
      const cy = p[1] - 2.1 * s, R = 1.45 * s;
      // support A-frame
      ctx.strokeStyle = PAL.wood2; ctx.lineWidth = Math.max(1.8, s * 0.12);
      ctx.beginPath(); ctx.moveTo(p[0] - 1.1 * s, p[1]); ctx.lineTo(p[0], cy); ctx.lineTo(p[0] + 1.1 * s, p[1]); ctx.stroke();
      // turning prize wheel
      ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = Math.max(1.5, s * 0.1);
      ctx.beginPath(); ctx.arc(p[0], cy, R, 0, TAU); ctx.stroke();
      const cols = [PAL.coral, PAL.teal, PAL.mustard, PAL.lavender, PAL.rose, PAL.sage];
      for (let i = 0; i < 6; i++) {
        const a = t * 0.65 + (i * TAU) / 6;
        const gx = p[0] + Math.cos(a) * R, gy = cy + Math.sin(a) * R;
        ctx.strokeStyle = alpha(PAL.wood, 0.6); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p[0], cy); ctx.lineTo(gx, gy); ctx.stroke();
        ctx.fillStyle = cols[i]; ctx.fillRect(gx - 0.18 * s, gy, 0.36 * s, 0.32 * s);
      }
      light(p[0], cy, R * 1.15, PAL.gold, 0.2 + night * 0.34);
      hit(p[0] - R, cy - R, p[0] + R, p[1] + 2, 'celeb', 'fair', tr('celeb.wheelTip'));
    }, 0, eventActor(act, 0, fx, fz, 2.1, 4.0));
  } else if (id === 'carnival') {
    for (let i = 0; i < 4; i++) {
      const cx = 14 + i * 7 + Math.sin(t * 0.7 + i * 1.3) * 2.2, cz = SAFE_Z(cx, -1.5);
      if (!onScreenX(cx, 3)) continue;
      add(cx, cz, (ctx) => {
        const p = Pc(cx, cz, 0), s = cam.ks;
        if (i === 1) {
          celebGlow(ctx, p[0], p[1], s * 1.0, t);
          if (isHover?.('carnival')) hoverRing?.(ctx, p[0], p[1], s * 1.1, PAL.rose, t);
        }
        const actor = ACTOR_POOL[i % ACTOR_POOL.length];
        actor.phase = t * 7 + i; actor.facing = Math.cos(t * 0.7 + i * 1.3) >= 0 ? 1 : -1;
        A.drawPerson(ctx, p[0], p[1], s * (i === 1 ? 1.25 : 1), actor, t);
        // handheld carnival lantern
        const lx = p[0] + actor.facing * 0.35 * s, ly = p[1] - 0.95 * s;
        ctx.fillStyle = FW_COLS[i % FW_COLS.length]; ell(ctx, lx, ly, 0.16 * s, 0.2 * s);
        light(lx, ly, s * 1.4, FW_COLS[i % FW_COLS.length], 0.3 + night * 0.4);
        if (i === 1) hit(p[0] - 0.7 * s, p[1] - 1.6 * s, p[0] + 0.7 * s, p[1] + 2, 'celeb', 'carnival', tr('celeb.carnival'));
      }, 0, eventActor(act, i, cx, cz, 1.5, 2.45));
    }
  }
}

export function drawCelebrationAir(ctx, t, night, light) {
  // rising firework rockets
  for (const r of rockets) {
    const p = Pc(r.x, r.z, r.y);
    ctx.fillStyle = r.col;
    ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(2.4, cam.ks * 0.17), 0, TAU); ctx.fill();
    ctx.strokeStyle = alpha(r.col, 0.55); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] - r.vx * 2, p[1] + 10); ctx.stroke();
    light?.(p[0], p[1], cam.ks * 1.8, r.col, 0.75);
  }
  // firework bursts
  for (const b of bursts) {
    const u = b.t / b.life;
    const p = Pc(b.x, b.z, b.y);
    const R = cam.ks * (3.2 + b.style * 0.8) * Math.pow(u, 0.5);
    const fade = clamp(1 - u * u);
    // soft bloom behind burst so it reads crisply on bright & dark skies alike
    ctx.fillStyle = alpha(b.col, fade * 0.14);
    ctx.beginPath(); ctx.arc(p[0], p[1], R * 0.68, 0, TAU); ctx.fill();
    const count = b.style === 2 ? 24 : 18;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + b.seed;
      const rad = b.style === 1 && i % 2 ? R * 0.58 : R;
      const px = p[0] + Math.cos(a) * rad;
      const py = p[1] + Math.sin(a) * rad + u * u * cam.ks * 1.1;
      const col = i % 2 ? b.col : b.col2;
      ctx.strokeStyle = alpha(col, fade * 0.55);
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(p[0] + Math.cos(a) * rad * 0.45, p[1] + Math.sin(a) * rad * 0.45); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = alpha(col, fade * 0.98);
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.8, cam.ks * 0.16 * (1 - u * 0.35)), 0, TAU); ctx.fill();
    }
    if (u < 0.55) light?.(p[0], p[1], R * 1.35, b.col, (1 - u / 0.55) * 0.55);
  }
  // floating musical notes
  for (const n of airNotes) {
    const u = n.t / n.life;
    const p = Pc(n.x + Math.sin(n.t * 2.5) * 0.35, n.z, n.y);
    const a = Math.min(1, n.t * 4, (1 - u) * 2);
    ctx.fillStyle = alpha(n.col, a);
    ctx.font = `700 ${Math.round(clamp(cam.ks * 0.75, 11, 18))}px Georgia, serif`;
    ctx.fillText('♪', p[0], p[1]);
  }
}

// Inkwell: where the touring concert stage is right now (null when no concert plays), and the staged camera that follows it
export function concertStageNow() {
  const act = activeCelebration();
  return IW && act?.id === 'concert' ? concertState(act, W.S, W.roadZ, SAFE_Z) : null;
}
export const concertFocus = () => concertFocusTarget(concertStageNow);
export const celebrationDebug = {
  start: (id) => startCelebration(id, true),
  stop: () => { if (W?.S?.celeb) { W.S.celeb.active = null; W.refreshBonus(); } },
  launchRocket,
};
