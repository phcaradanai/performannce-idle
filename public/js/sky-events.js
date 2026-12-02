// Signature watercolor sky & biome events:
//  1. Painterly Starry Night (Van Gogh-inspired swirling cobalt sky, haloed stars & moonlight corona)
//  2. Parrot Flocks across all maps (red, blue & occasional mixed 3-color flocks in natural rotation)
//  3. Coastal Pirate Fleet (4-ship armada, crimson-dark sails, sea haze, wakes & distant cannon flashes)
//  4. Tundra Aurora Borealis (layered vertical emerald/cyan/violet/rose curtains & arctic snow bounce)
//  5. Desert Sandstorm (warm saffron-ochre haze, rolling dust billows, wind ribbons & drifting grains)
import { cam, P } from './cam.js';
import { S, live, toast, say, daylight, isNight } from './world.js';
import { location } from './rifts.js';
import { PAL, alpha, mixHex, shade, tint, clamp, lerp, rand, pick, TAU, mulberry } from './util.js';
import { drawGlow } from './art.js';
import { isWatercolor } from './watercolor.js';
import { t as tr, tl } from './i18n.js';
import { note } from './insight.js';
import './sky-events-text.js';

const ROTATION = ['red', 'blue', 'red', 'mixed', 'blue', 'mixed'];

const E = {
  // Van Gogh starry night
  starryNight: { active: false, intensity: 0, dayId: -1, force: false },
  // Rotating parrot flocks across all realms
  parrot: { flock: null, next: 24, rotIdx: 0, dir: 1 },
  // Coast pirate fleet spectacle
  pirates: { fleet: null, next: 95, dir: -1 },
  // Tundra aurora borealis
  aurora: { t: 0, dur: 0, fade: 0, next: 45, active: false },
  // Desert sandstorm
  sand: { t: 0, dur: 0, fade: 0, next: 80, active: false },
};

// Static seeded arrays so draw calls allocate zero per-frame garbage
const HERO_STARS = (() => {
  const r = mulberry(1889), out = [];
  for (let i = 0; i < 12; i++) {
    out.push({
      x: 0.08 + (i / 11) * 0.84 + (r() - 0.5) * 0.05,
      y: 0.14 + r() * 0.52,
      rad: 5.5 + r() * 6.5,
      warm: i % 3 === 0 ? '#ffd76d' : i % 3 === 1 ? '#fff1b8' : '#f4c064',
      ph: r() * TAU,
    });
  }
  return out;
})();

const SAND_GRAINS = Array.from({ length: 42 }, (_, i) => ({
  u: (i * 0.618) % 1,
  v: (i * 0.381) % 1,
  sp: 0.75 + (i % 5) * 0.16,
  sz: 0.8 + (i % 4) * 0.45,
  ph: i * 1.4,
}));

function seeEvent(key, toastTitleKey, toastSubKey) {
  const first = !S.seen[key];
  S.seen[key] = (S.seen[key] || 0) + 1;
  note('seen', key, 'm');
  if (first && toastTitleKey) {
    toast(tr(toastTitleKey), 'moment', toastSubKey ? tr(toastSubKey) : '');
  }
  const pool = tl(key);
  const folk = live.villagers.filter((v) => v.visible && v.role === 'townsfolk');
  if (pool.length && folk.length) say(pick(folk), pick(pool));
}

// ------------------------------------------------------------------ Scheduler
export function updateSkyEvents(dt) {
  const loc = location();
  const dl = daylight(), night = 1 - dl;
  const dayNum = Math.floor(S.t / S.dayLen);
  const rain = S.weather?.rain || 0;

  // 1) Van Gogh Painterly Starry Night (~50% of nights when not raining hard)
  const sn = E.starryNight;
  if (E.starryNight.dayId !== dayNum && isNight()) {
    sn.dayId = dayNum;
    const roll = ((dayNum * 73 + 19) % 10) < 5; // alternates naturally across nights
    sn.active = roll && rain < 0.45;
    if (sn.active) seeEvent('starryNight', 'ev.starryNight', 'ev.starryNight.sub');
  }
  if (!isNight() && night < 0.1) sn.force = false;
  const targetStarry = (sn.active || sn.force) && night > 0.15 ? clamp((night - 0.15) / 0.45) : 0;
  sn.intensity = lerp(sn.intensity, targetStarry, 1 - Math.exp(-dt * 0.6));

  // 2) Parrot Flocks (all maps, rotating red / blue / mixed)
  const pr = E.parrot;
  if (pr.flock) {
    pr.flock.u += dt / pr.flock.dur;
    if (pr.flock.u >= 1) pr.flock = null;
  } else if (dl > 0.35 && rain < 0.35 && E.sand.fade < 0.45) {
    pr.next -= dt;
    if (pr.next <= 0) {
      spawnParrotFlock();
    }
  }

  // 3) Coastal Pirate Fleet
  const pf = E.pirates;
  if (loc !== 'coast') {
    pf.fleet = null;
  } else {
    if (pf.fleet) {
      pf.fleet.t += dt;
      pf.fleet.u = pf.fleet.t / pf.fleet.dur;
      pf.fleet.cannonCd -= dt;
      if (pf.fleet.cannonCd <= 0 && pf.fleet.u > 0.16 && pf.fleet.u < 0.84) {
        pf.fleet.cannonCd = rand(4.5, 9.5);
        const shipIdx = Math.floor(Math.random() * pf.fleet.ships.length);
        pf.fleet.flashes.push({ shipIdx, t: 0, life: 1.6, splashDx: rand(22, 46) });
      }
      for (let i = pf.fleet.flashes.length - 1; i >= 0; i--) {
        pf.fleet.flashes[i].t += dt;
        if (pf.fleet.flashes[i].t >= pf.fleet.flashes[i].life) pf.fleet.flashes.splice(i, 1);
      }
      if (pf.fleet.u >= 1) pf.fleet = null;
    } else {
      const raiderActive = live.enemies.some((e) => e.hp > 0 && e.kind === 'raider');
      pf.next -= dt * (raiderActive ? 4 : 1);
      if (pf.next <= 0) spawnPirateFleet();
    }
  }

  // 4) Tundra Aurora Borealis
  const au = E.aurora;
  if (loc !== 'tundra') {
    au.active = false;
    au.fade = Math.max(0, au.fade - dt * 0.4);
  } else if (au.active) {
    au.t += dt;
    const ramp = Math.min(1, au.t / 7, (au.dur - au.t) / 9);
    au.fade = clamp(ramp) * clamp((night + 0.15) / 0.55);
    if (au.t >= au.dur) { au.active = false; au.fade = 0; au.next = rand(85, 145); }
  } else {
    au.fade = Math.max(0, au.fade - dt * 0.3);
    if (night > 0.15) {
      au.next -= dt;
      if (au.next <= 0) startAurora();
    }
  }

  // 5) Desert Sandstorm
  const sd = E.sand;
  if (loc !== 'dune') {
    sd.active = false;
    sd.fade = Math.max(0, sd.fade - dt * 0.35);
  } else if (sd.active) {
    sd.t += dt;
    const ramp = Math.min(1, sd.t / 8, (sd.dur - sd.t) / 10);
    sd.fade = clamp(ramp);
    if (sd.t >= sd.dur) { sd.active = false; sd.fade = 0; sd.next = rand(110, 185); }
  } else {
    sd.fade = Math.max(0, sd.fade - dt * 0.25);
    if (dl > 0.2) {
      sd.next -= dt;
      if (sd.next <= 0) startSandstorm();
    }
  }
}

function spawnParrotFlock(kindOverride) {
  const pr = E.parrot;
  const kind = kindOverride || ROTATION[pr.rotIdx++ % ROTATION.length];
  pr.dir = -pr.dir;
  const dir = pr.dir;
  const count = Math.floor(rand(5, 8));
  const yBand = rand(0.18, 0.46);
  const baseSpeed = rand(40, 56);
  const birds = [];
  for (let i = 0; i < count; i++) {
    const col = kind === 'red' ? 'red' : kind === 'blue' ? 'blue' : ['red', 'blue', 'green'][i % 3];
    // Loose staggered V/ribbon formation with organic offsets
    const row = Math.floor((i + 1) / 2);
    const side = i === 0 ? 0 : (i % 2 === 1 ? -1 : 1);
    birds.push({
      col,
      dx: -row * rand(16, 24) * dir + rand(-4, 4),
      dy: side * row * rand(7, 13) + rand(-3, 3),
      size: rand(0.84, 1.24),
      ph: i * 0.9 + rand(0, 1.2),
      flapRate: rand(6.2, 7.6),
    });
  }
  pr.flock = { kind, dir, yBand: rand(0.14, 0.28), dur: baseSpeed, u: 0, birds };
  seeEvent('parrots', 'ev.parrots');
}

function spawnPirateFleet() {
  const pf = E.pirates;
  pf.dir = Math.random() < 0.5 ? 1 : -1;
  pf.next = rand(130, 210);
  const ships = [
    { lead: true, uOff: 0, k: 1.45, masts: 3, bobPh: 0.2, z: 6.4 },
    { lead: false, uOff: -0.075, k: 1.05, masts: 2, bobPh: 1.5, z: 5.8 },
    { lead: false, uOff: -0.14, k: 1.12, masts: 2, bobPh: 2.8, z: 6.7 },
    { lead: false, uOff: -0.205, k: 0.92, masts: 2, bobPh: 4.1, z: 6.0 },
  ];
  pf.fleet = { dir: pf.dir, t: 0, dur: 64, u: 0, ships, flashes: [], cannonCd: 3.5 };
  seeEvent('pirateFleet', 'ev.pirateFleet', 'ev.pirateFleet.sub');
}

function startAurora() {
  E.aurora = { active: true, t: 0, dur: rand(68, 92), fade: 0.05, next: 120 };
  seeEvent('aurora', 'ev.aurora', 'ev.aurora.sub');
}

function startSandstorm() {
  E.sand = { active: true, t: 0, dur: rand(44, 62), fade: 0.05, next: 140 };
  seeEvent('sandstorm', 'ev.sandstorm', 'ev.sandstorm.sub');
}

export const auroraIntensity = () => E.aurora.fade;

// ------------------------------------------------------------------ 1. Van Gogh Night & Tundra Aurora
export const skyArtWanted = () => E.starryNight.intensity > 0.02 || E.aurora.fade > 0.02;
export function drawSkyEventNight(ctx, t, night, hy) {
  const W = cam.W, H = cam.H, top = cam.view === 'top';
  // A) Van Gogh Painterly Starry Night
  if (E.starryNight.intensity > 0.02 && night > 0.08) {
    const a = E.starryNight.intensity;
    if (top) {
      drawPainterlyTopNight(ctx, W, H, t, a);
    } else {
      drawPainterlySideSky(ctx, W, hy, t, a, night);
    }
  }
  // B) Tundra Aurora Borealis
  if (location() === 'tundra' && E.aurora.fade > 0.02) {
    drawAuroraDisplay(ctx, W, H, hy, t, E.aurora.fade, top);
  }
}

function drawPainterlySideSky(ctx, W, hy, t, a, night) {
  if (hy < 24) return;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, hy + 8); ctx.clip();

  // Deep ultramarine -> cobalt -> cerulean watercolor wash
  const skyG = ctx.createLinearGradient(0, 0, 0, hy);
  skyG.addColorStop(0, alpha('#182a59', 0.44 * a));
  skyG.addColorStop(0.55, alpha('#26487f', 0.34 * a));
  skyG.addColorStop(1, alpha('#406c9b', 0.16 * a));
  ctx.fillStyle = skyG;
  ctx.fillRect(0, 0, W, hy + 6);

  // Flowing painted wind streams & spiral eddies (organic watercolor/impasto curves)
  ctx.lineCap = 'round';
  const eddies = [
    { cx: W * 0.24, cy: hy * 0.44, r: hy * 0.34, dir: 1 },
    { cx: W * 0.54, cy: hy * 0.36, r: hy * 0.42, dir: -1 },
    { cx: W * 0.81, cy: hy * 0.50, r: hy * 0.30, dir: 1 },
  ];
  const brushCols = ['#1e3c78', '#3c6ca8', '#78a5d0', '#d6e3ef', '#f2cf78'];
  for (let ei = 0; ei < eddies.length; ei++) {
    const ed = eddies[ei];
    for (let ring = 0; ring < 3; ring++) {
      const rBase = ed.r * (0.42 + ring * 0.34);
      const col = brushCols[(ring + ei) % brushCols.length];
      ctx.strokeStyle = alpha(col, (ring === 2 ? 0.20 : 0.32) * a);
      ctx.lineWidth = Math.max(2, hy * (0.028 - ring * 0.005));
      for (let seg = 0; seg < 7; seg++) {
        const a0 = t * 0.08 * ed.dir + seg * (TAU / 7) + ring * 0.55;
        const a1 = a0 + 0.54 * ed.dir;
        const am = (a0 + a1) * 0.5;
        const r0 = rBase + Math.sin(seg * 2.1 + ring) * ed.r * 0.09;
        const r1 = rBase + Math.cos(seg * 1.7 + ring) * ed.r * 0.11;
        const rm = (r0 + r1) * 0.5 + ed.r * 0.07;
        ctx.beginPath();
        ctx.moveTo(ed.cx + Math.cos(a0) * r0, ed.cy + Math.sin(a0) * r0 * 0.78);
        ctx.quadraticCurveTo(ed.cx + Math.cos(am) * rm, ed.cy + Math.sin(am) * rm * 0.78, ed.cx + Math.cos(a1) * r1, ed.cy + Math.sin(a1) * r1 * 0.78);
        ctx.stroke();
      }
    }
  }

  // Sweeping horizontal brush-ribbons across the horizon ridge
  for (let band = 0; band < 4; band++) {
    const y0 = hy * (0.24 + band * 0.18);
    ctx.strokeStyle = alpha(band % 2 ? '#598ec2' : '#d5e5f2', (0.22 - band * 0.03) * a);
    ctx.lineWidth = Math.max(1.8, hy * 0.024);
    for (let s = 0; s < 11; s++) {
      const u = ((s / 11 + t * 0.006 * (band % 2 ? 1 : -1)) % 1 + 1) % 1;
      const sx = u * (W + 60) - 30;
      const sy = y0 + Math.sin(u * TAU * 2 + band) * hy * 0.08;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 18, sy - 4 + Math.cos(u * 9 + band) * 5, sx + 36, sy + 2);
      ctx.stroke();
    }
  }

  // 12 Luminous Van Gogh haloed hero stars
  ctx.globalCompositeOperation = 'screen';
  for (const st of HERO_STARS) {
    const sx = st.x * W, sy = st.y * hy * 0.85;
    const pulse = 0.88 + 0.12 * Math.sin(t * 1.3 + st.ph);
    const rad = clamp(st.rad * (hy / 115), 3.5, 13) * pulse;
    drawGlow(ctx, sx, sy, rad * 2.5, st.warm, 0.34 * a);
    // Concentric broken painterly ring strokes around the star
    ctx.strokeStyle = alpha(st.warm, 0.55 * a);
    ctx.lineWidth = Math.max(1.2, rad * 0.22);
    for (let k = 0; k < 3; k++) {
      const r0 = k * (TAU / 3) + t * 0.15 + st.ph;
      ctx.beginPath(); ctx.arc(sx, sy, rad, r0, r0 + 1.35); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx, sy, rad * 0.58, r0 + 0.7, r0 + 2.1); ctx.stroke();
    }
    ctx.fillStyle = alpha('#fffdf0', 0.92 * a);
    ctx.beginPath(); ctx.arc(sx, sy, rad * 0.28, 0, TAU); ctx.fill();
  }

  // Crescent moon corona if the moon is in the night sky
  const sunU = (S.day - 0.22) / 0.62;
  if (sunU <= -0.05 || sunU >= 1.05) {
    const mu = ((S.day + 1 - 0.84) % 1) / 0.38;
    const mx = W * (0.1 + mu * 0.8), my = hy * 0.22 + Math.abs(mu - 0.5) * hy * 0.4;
    const mr = Math.max(8, hy * 0.085);
    drawGlow(ctx, mx, my, mr * 3.6, '#ffcf6e', 0.32 * a);
    ctx.strokeStyle = alpha('#f8d578', 0.52 * a);
    ctx.lineWidth = Math.max(1.5, mr * 0.2);
    for (let r = 1; r <= 2; r++) {
      for (let k = 0; k < 4; k++) {
        const a0 = t * 0.1 * (r === 1 ? 1 : -1) + k * (TAU / 4);
        ctx.beginPath(); ctx.arc(mx, my, mr * (0.95 + r * 0.45), a0, a0 + 1.05); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawPainterlyTopNight(ctx, W, H, t, a) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.35);
  g.addColorStop(0, alpha('#1c3266', 0.36 * a));
  g.addColorStop(1, alpha('#1c3266', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H * 0.35);

  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const st = HERO_STARS[i];
    const sx = st.x * W, sy = (0.06 + (i % 3) * 0.08) * H;
    const r = 6 + (i % 2) * 3;
    drawGlow(ctx, sx, sy, r * 2.4, st.warm, 0.25 * a);
    ctx.strokeStyle = alpha(st.warm, 0.45 * a);
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(sx, sy, r, t * 0.18 + i, t * 0.18 + i + 4.2); ctx.stroke();
  }
  ctx.restore();
}

function drawAuroraDisplay(ctx, W, H, hy, t, fade, top) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const colors = ['#5ee5b8', '#68d5f2', '#b08ae8', '#eb93ba'];
  if (top) {
    for (let b = 0; b < 4; b++) {
      const col = colors[b];
      const base = (cam.mirror ? 0.15 : 0.65) * W;
      const gr = ctx.createLinearGradient(0, 0, W, H * 0.6);
      gr.addColorStop(0, alpha(col, 0.24 * fade));
      gr.addColorStop(1, alpha(col, 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(base, 0);
      for (let y = 0; y <= H; y += 26) {
        const wave = Math.sin(y * 0.012 + t * 0.42 + b * 1.4) * W * 0.14 + Math.cos(y * 0.021 - t * 0.25 + b) * W * 0.06;
        ctx.lineTo(base + (cam.mirror ? 1 : -1) * (W * 0.12 - wave), y);
      }
      ctx.lineTo(cam.mirror ? 0 : W, H);
      ctx.lineTo(cam.mirror ? 0 : W, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Side view: 4 gracefully flowing folded aurora curtains with soft glow (no stiff vertical sticks)
  if (hy < 20) { ctx.restore(); return; }
  for (let b = 0; b < 4; b++) {
    const col = colors[b];
    const nextCol = colors[(b + 1) % colors.length];
    const topY = hy * (0.02 + b * 0.05);
    const botY = hy * (0.64 + b * 0.06);
    const gr = ctx.createLinearGradient(0, topY, 0, botY);
    gr.addColorStop(0, alpha('#f0a2c7', 0));
    gr.addColorStop(0.24, alpha(col, 0.38 * fade));
    gr.addColorStop(0.68, alpha(nextCol, 0.26 * fade));
    gr.addColorStop(1, alpha(col, 0));

    ctx.fillStyle = gr;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 20) {
      const yy = topY + Math.sin(x * 0.0085 + t * 0.34 + b * 1.7) * hy * 0.10 + Math.cos(x * 0.017 - t * 0.2 + b) * hy * 0.045;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    for (let x = W; x >= 0; x -= 20) {
      const yy = botY + Math.sin(x * 0.01 + t * 0.28 + b * 1.2) * hy * 0.08;
      ctx.lineTo(x, yy);
    }
    ctx.closePath();
    ctx.fill();

    // Soft feathered luminous vertical folds following the ribbon fold
    ctx.strokeStyle = alpha(tint(col, 0.35), 0.14 * fade);
    ctx.lineWidth = Math.max(4, W * 0.007);
    ctx.lineCap = 'round';
    for (let rx = 28 + b * 17; rx < W - 20; rx += 64) {
      const topR = topY + hy * 0.08 + Math.sin(rx * 0.0085 + t * 0.34 + b * 1.7) * hy * 0.09;
      const midR = topR + (botY - topY) * (0.48 + 0.18 * Math.sin(rx * 0.025 + t * 0.6));
      ctx.beginPath(); ctx.moveTo(rx, topR); ctx.quadraticCurveTo(rx + 6, (topR + midR) * 0.5, rx - 3, midR); ctx.stroke();
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ 2. Rotating Parrot Flocks (All Realms)
export function drawSkyEventAir(ctx, t) {
  const fl = E.parrot.flock;
  if (!fl) return;
  const top = cam.view === 'top';
  const W = cam.W, H = cam.H;
  const fadeEnv = Math.min(1, fl.u * 8, (1 - fl.u) * 8);
  const s = clamp(cam.ks * (top ? 0.62 : 0.86), 8, 17);

  const headX = fl.dir > 0 ? lerp(-60, W + 120, fl.u) : lerp(W + 60, -120, fl.u);
  const headY = top ? lerp(H * 0.14, H * 0.84, fl.u) : H * fl.yBand + Math.sin(t * 0.5) * H * 0.03;

  for (const b of fl.birds) {
    const px = headX + b.dx * (s / 9);
    const py = headY + b.dy * (s / 9) + Math.sin(t * 2.1 + b.ph) * 2.5;
    if (top) {
      // Soft ground shadow below high-flying bird
      ctx.fillStyle = alpha('#3b2e45', 0.12 * fadeEnv);
      ctx.beginPath(); ctx.ellipse(px + s * 1.1, py + s * 1.3, s * b.size * 0.45, s * b.size * 0.22, 0, 0, TAU); ctx.fill();
    }
    drawParrot(ctx, px, py, s * b.size, b.col, fl.dir, t * b.flapRate + b.ph, fadeEnv, top);
  }
}

function drawParrot(ctx, x, y, s, colKind, dir, phase, fade, top) {
  const pal = colKind === 'red'
    ? { body: '#df554e', wing: '#f2bf57', tip: '#4e83c4', tail: '#d64541' }
    : colKind === 'blue'
      ? { body: '#4982c7', wing: '#f2ca63', tip: '#59b9b0', tail: '#376aad' }
      : { body: '#52a86f', wing: '#f2c356', tip: '#e05b53', tail: '#418c5b' };

  const flap = Math.sin(phase);
  ctx.save();
  ctx.translate(x, y);
  if (dir < 0 && !top) ctx.scale(-1, 1);
  if (top) ctx.rotate(dir > 0 ? 0.72 : 2.42);
  ctx.globalAlpha = fade * (isWatercolor() ? 0.92 : 0.96);

  // Long graceful tail streamer feathers
  ctx.fillStyle = pal.tail;
  ctx.beginPath();
  ctx.moveTo(-s * 0.35, 0);
  ctx.quadraticCurveTo(-s * 1.15, s * 0.14 + flap * s * 0.12, -s * 1.65, -s * 0.05 + flap * s * 0.16);
  ctx.quadraticCurveTo(-s * 1.05, s * 0.32 + flap * s * 0.08, -s * 0.32, s * 0.2);
  ctx.closePath();
  ctx.fill();

  // Back wing
  ctx.fillStyle = shade(pal.wing, 0.1);
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, -s * 0.05);
  ctx.quadraticCurveTo(-s * 0.28, -s * (0.85 + flap * 0.48), -s * 0.85, -s * (0.45 + flap * 0.35));
  ctx.lineTo(s * 0.18, -s * 0.1);
  ctx.closePath();
  ctx.fill();

  // Sleek body & head
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.56, s * 0.26, -0.1, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s * 0.48, -s * 0.12, s * 0.23, 0, TAU);
  ctx.fill();

  // Curved golden beak & pale eye patch
  ctx.fillStyle = '#f5ecd9';
  ctx.beginPath(); ctx.arc(s * 0.55, -s * 0.14, s * 0.09, 0, TAU); ctx.fill();
  ctx.fillStyle = PAL.ink;
  ctx.beginPath(); ctx.arc(s * 0.56, -s * 0.15, Math.max(0.8, s * 0.038), 0, TAU); ctx.fill();
  ctx.fillStyle = '#f0be59';
  ctx.beginPath();
  ctx.moveTo(s * 0.67, -s * 0.18);
  ctx.quadraticCurveTo(s * 0.92, -s * 0.12, s * 0.77, s * 0.04);
  ctx.lineTo(s * 0.65, -s * 0.03);
  ctx.closePath();
  ctx.fill();

  // Front articulated colorful wing
  ctx.fillStyle = pal.wing;
  ctx.beginPath();
  ctx.moveTo(-s * 0.05, -s * 0.02);
  ctx.quadraticCurveTo(s * 0.05, -s * (0.95 * flap + 0.18), -s * 0.78, -s * (0.58 * flap + 0.05));
  ctx.quadraticCurveTo(-s * 0.45, -s * 0.04, s * 0.2, s * 0.05);
  ctx.closePath();
  ctx.fill();

  // Wingtip accent wash
  ctx.fillStyle = pal.tip;
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, -s * (0.48 * flap + 0.08));
  ctx.lineTo(-s * 0.82, -s * (0.58 * flap + 0.05));
  ctx.lineTo(-s * 0.55, -s * (0.22 * flap));
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// ------------------------------------------------------------------ 3. Coastal Pirate Fleet
export function drawSkyEventHorizon(ctx, t, hy, night) {
  const fl = E.pirates.fleet;
  if (!fl || location() !== 'coast' || cam.view !== 'side') return;
  const W = cam.W, y0 = hy - 5;
  const env = Math.min(1, fl.u * 7, (1 - fl.u) * 7);

  ctx.save();
  ctx.globalAlpha = env;

  // Dramatic slate-indigo squall haze rolling behind the pirate fleet
  const leadX = fl.dir > 0 ? lerp(-0.15, 1.18, fl.u) * W : lerp(1.15, -0.18, fl.u) * W;
  const gr = ctx.createRadialGradient(leadX - fl.dir * W * 0.06, y0 - 16, 10, leadX - fl.dir * W * 0.06, y0 - 12, W * 0.24);
  gr.addColorStop(0, alpha('#3a3652', 0.34));
  gr.addColorStop(1, alpha('#3a3652', 0));
  ctx.fillStyle = gr;
  ctx.fillRect(0, y0 - 52, W, 64);

  // Draw escort vessels behind flagship
  const sorted = [...fl.ships].sort((a, b) => (a.lead ? 1 : 0) - (b.lead ? 1 : 0));
  sorted.forEach((sh, i) => {
    const su = fl.u + sh.uOff;
    if (su < -0.15 || su > 1.15) return;
    const sx = (fl.dir > 0 ? lerp(-0.14, 1.16, su) : lerp(1.14, -0.16, su)) * W;
    const sy = y0 + (sh.lead ? 2 : -1) + Math.sin(t * 1.4 + sh.bobPh) * 1.2;
    const sc = clamp(cam.ks * 1.45, 13, 23) * sh.k;
    drawPirateVesselSide(ctx, sx, sy, sc, fl.dir, sh, t, night);
  });

  // Cannon muzzle bursts, smoke puffs & distant water splashes
  for (const f of fl.flashes) {
    const sh = fl.ships[f.shipIdx] || fl.ships[0];
    const su = fl.u + sh.uOff;
    const sx = (fl.dir > 0 ? lerp(-0.14, 1.16, su) : lerp(1.14, -0.16, su)) * W;
    const sy = y0 - 4;
    if (f.t < 0.28) {
      drawGlow(ctx, sx + fl.dir * 10, sy - 2, 16, '#ffb868', (1 - f.t / 0.28) * 0.9);
    }
    const smU = clamp(f.t / f.life);
    ctx.fillStyle = alpha('#e9e2dc', 0.65 * (1 - smU));
    ctx.beginPath(); ctx.arc(sx + fl.dir * (12 + smU * 14), sy - 5 - smU * 12, 4 + smU * 8, 0, TAU); ctx.fill();
    if (f.t > 0.35 && f.t < 1.35) {
      const spU = (f.t - 0.35) / 1.0;
      const spX = sx + fl.dir * f.splashDx;
      ctx.fillStyle = alpha('#ffffff', 0.85 * Math.sin(spU * Math.PI));
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath(); ctx.arc(spX + k * 3.5, y0 + 1 - Math.sin(spU * Math.PI) * (9 - Math.abs(k) * 3), 2.1, 0, TAU); ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawPirateVesselSide(ctx, x, y, s, dir, sh, t, night) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);

  // White water wake
  ctx.strokeStyle = alpha('#ffffff', 0.68); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-s * 1.4, 1.5); ctx.lineTo(s * 1.1, 1.5); ctx.stroke();

  // Dark weathered hull + raised stern forecastle
  ctx.fillStyle = '#3a2d3c';
  ctx.beginPath();
  ctx.moveTo(-s * 1.1, -s * 0.38);
  ctx.lineTo(-s * 0.8, -s * 0.56);
  ctx.lineTo(-s * 0.45, -s * 0.25);
  ctx.lineTo(s * 0.95, -s * 0.25);
  ctx.lineTo(s * 1.25, -s * 0.44);
  ctx.lineTo(s * 0.9, s * 0.1);
  ctx.lineTo(-s * 0.88, s * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a65c4d';
  ctx.fillRect(-s * 0.82, -s * 0.16, s * 1.72, s * 0.08);
  if (night > 0.2) {
    ctx.fillStyle = alpha(PAL.emberHot, night);
    ctx.fillRect(-s * 0.85, -s * 0.38, s * 0.22, s * 0.14);
  }

  // Masts & dark charcoal/crimson striped billowing sails
  const xs = sh.masts === 3 ? [-0.55, 0, 0.55] : [-0.36, 0.32];
  xs.forEach((mx, idx) => {
    const mh = idx === 1 || (xs.length === 2 && idx === 1) ? 1.55 : 1.25;
    ctx.strokeStyle = '#2d232f'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(mx * s, -s * 0.25); ctx.lineTo(mx * s, -s * mh); ctx.stroke();
    // Sail
    ctx.fillStyle = idx === 1 ? '#362c3d' : '#4a3d52';
    ctx.beginPath();
    ctx.moveTo(mx * s - s * 0.22, -s * (mh - 0.14));
    ctx.quadraticCurveTo(mx * s + s * 0.38, -s * (mh * 0.62), mx * s - s * 0.18, -s * 0.42);
    ctx.lineTo(mx * s + s * 0.24, -s * 0.42);
    ctx.quadraticCurveTo(mx * s + s * 0.46, -s * (mh * 0.62), mx * s + s * 0.22, -s * (mh - 0.14));
    ctx.closePath();
    ctx.fill();
    // Crimson pirate band & pale skull emblem on flagship main sail
    ctx.fillStyle = '#c85858';
    ctx.fillRect(mx * s - s * 0.12, -s * (mh * 0.72), s * 0.42, s * 0.12);
    if (sh.lead && idx === 1) {
      ctx.fillStyle = '#f2e8dc';
      ctx.beginPath(); ctx.arc(mx * s + s * 0.12, -s * (mh * 0.52), s * 0.11, 0, TAU); ctx.fill();
    }
    // Fluttering crimson pennant on masthead
    ctx.fillStyle = '#d45a55';
    ctx.beginPath();
    ctx.moveTo(mx * s, -s * mh);
    ctx.lineTo(mx * s - s * 0.42, -s * (mh + 0.08) + Math.sin(t * 5 + idx) * 1.5);
    ctx.lineTo(mx * s, -s * (mh - 0.14));
    ctx.fill();
  });
  ctx.restore();
}

export function drawSkyEventTopSea(ctx, t, Pfn) {
  const fl = E.pirates.fleet;
  if (!fl || location() !== 'coast' || cam.view !== 'top') return;
  const env = Math.min(1, fl.u * 7, (1 - fl.u) * 7);
  const s = cam.ks * 0.9;
  ctx.save();
  ctx.globalAlpha = env;
  for (const sh of fl.ships) {
    const su = fl.u + sh.uOff;
    if (su < -0.1 || su > 1.1) continue;
    const wx = fl.dir > 0 ? lerp(-4, 104, su) : lerp(104, -4, su);
    const q = Pfn(wx, sh.z, 0);
    const X = q[0] + Math.sin(t * 1.3 + sh.bobPh) * 1.5, Y = q[1];
    const k = sh.k;
    // Hull
    ctx.fillStyle = '#3a2d3c';
    ctx.beginPath();
    ctx.ellipse(X, Y, s * 0.5 * k, s * 1.2 * k, 0, 0, TAU);
    ctx.fill();
    // Sails & crimson stripe
    ctx.fillStyle = '#4a3d52';
    ctx.fillRect(X - s * 0.65 * k, Y - s * 0.4 * k, s * 1.3 * k, s * 0.35 * k);
    ctx.fillStyle = '#c85858';
    ctx.fillRect(X - s * 0.55 * k, Y + s * 0.25 * k, s * 1.1 * k, s * 0.28 * k);
    // White wake behind ship
    ctx.strokeStyle = alpha('#ffffff', 0.6); ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(X, Y + fl.dir * s * 1.2 * k);
    ctx.lineTo(X - s * 0.3, Y + fl.dir * s * 2.2 * k);
    ctx.moveTo(X, Y + fl.dir * s * 1.2 * k);
    ctx.lineTo(X + s * 0.3, Y + fl.dir * s * 2.2 * k);
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ 5. Desert Sandstorm
export function drawSkyEventWeather(ctx, t) {
  const fade = E.sand.fade;
  if (location() !== 'dune' || fade < 0.02) return;
  const W = cam.W, H = cam.H, top = cam.view === 'top';
  ctx.save();

  // Warm saffron-ochre atmosphere veil (keeps contrast & readability comfortable)
  const veil = ctx.createLinearGradient(0, 0, 0, H);
  veil.addColorStop(0, alpha('#ecc894', 0.14 * fade));
  veil.addColorStop(1, alpha('#d99e63', 0.26 * fade));
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, W, H);

  // Rolling watercolor dust clouds along the lower ridge
  for (let i = 0; i < 6; i++) {
    const u = ((i / 6 + t * 0.06) % 1.2) - 0.1;
    const dx = u * W;
    const dy = (top ? (0.2 + (i % 4) * 0.2) : (0.68 + (i % 3) * 0.12)) * H;
    const r = Math.min(W, H) * (0.28 + (i % 2) * 0.12);
    const gr = ctx.createRadialGradient(dx, dy, r * 0.1, dx, dy, r);
    gr.addColorStop(0, alpha('#dfad74', 0.26 * fade));
    gr.addColorStop(1, alpha('#dfad74', 0));
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.ellipse(dx, dy, r * 1.5, r * 0.72, 0, 0, TAU); ctx.fill();
  }

  // Sweeping translucent wind ribbons (2 layered curves for stronger desert movement)
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const u = ((i * 0.31 + t * (0.30 + (i % 3) * 0.08)) % 1.3) - 0.15;
    const sx = u * W;
    const sy = H * (0.14 + ((i * 0.17) % 0.78));
    const len = 48 + (i % 4) * 28;
    ctx.strokeStyle = alpha(i % 2 ? '#fff2d6' : '#c68346', (0.34 - (i % 3) * 0.05) * fade);
    ctx.lineWidth = 1.8 + (i % 2);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + len * 0.5, sy - 7 + Math.sin(t * 3 + i) * 4, sx + len, sy + 2);
    ctx.stroke();
  }

  // Wind-driven golden sand grains
  for (const g of SAND_GRAINS) {
    const gx = ((g.u + t * 0.22 * g.sp) % 1) * W;
    const gy = ((g.v + t * 0.04 * g.sp + Math.sin(t * 2 + g.ph) * 0.015) % 1) * H;
    ctx.fillStyle = alpha(g.sz > 1.4 ? '#f7dfa8' : '#b87642', 0.52 * fade);
    ctx.fillRect(gx, gy, g.sz * 2.2, g.sz * 0.85);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ QA & Console Debug Helper
export const skyEventDebug = {
  state: E,
  start(kind) {
    const k = String(kind || '').toLowerCase();
    if (k === 'starry' || k === 'starrynight') {
      E.starryNight.active = true; E.starryNight.force = true; E.starryNight.intensity = 1;
      seeEvent('starryNight', 'ev.starryNight', 'ev.starryNight.sub');
    } else if (k === 'parrots' || k === 'parrot' || k === 'parrots:red' || k === 'parrots:blue' || k === 'parrots:mixed') {
      const col = k.includes(':') ? k.split(':')[1] : undefined;
      spawnParrotFlock(col);
      E.parrot.flock.dir = 1;
      E.parrot.flock.yBand = 0.22;
      E.parrot.flock.u = 0.26;
    } else if (k === 'pirates' || k === 'piratefleet' || k === 'fleet') {
      spawnPirateFleet();
      E.pirates.fleet.dir = -1;
      E.pirates.fleet.u = 0.38; E.pirates.fleet.t = E.pirates.fleet.dur * 0.38;
      E.pirates.fleet.flashes.push({ shipIdx: 0, t: 0.2, life: 1.6, splashDx: 34 });
    } else if (k === 'aurora') {
      startAurora();
      E.aurora.t = 18; E.aurora.fade = 1;
    } else if (k === 'sandstorm' || k === 'sand') {
      startSandstorm();
      E.sand.t = 16; E.sand.fade = 1;
    }
  },
};
