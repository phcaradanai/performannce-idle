// Weather and seasons that leave a mark on the world: rain gathers into puddles and darkens the road, snow
// banks up along the verges and the children build snowmen, trees shed the petals and leaves of their season
// and pile them on the grass, and now and then a gale or a thunderstorm crosses the kingdom.
// All of it is drawn live from the real-time atmosphere clock (never saved, never touching the economy), so it
// stays calm at any game speed, in both art modes and under every palette.
import { screenSpace } from './focus.js';
import { cam, P, Pc, onScreenX, ZMAX } from './cam.js';
import { S, live, decor, roadZ, season, daylight } from './world.js';
import { PAL, theme, alpha, clamp, lerp, mixHex, mulberry, TAU, smooth, rand, pick } from './util.js';
import { equipped } from './cosmetics.js';
import { drawPerson, fx } from './art.js';
import { atm } from './atmos.js';
import { sfx } from './audio.js';
import './weathering-text.js';

const top = () => cam.view === 'top';
const squash = () => (top() ? 0.6 : 0.24);

// ------------------------------------------------------------------ the shared state (real time)
const Wx = { wet: 0, snow: 0, stamp: -1, trees: [], treesAt: -9, snowmen: [], build: null, buildIn: 8, lastSnow: 0, bolt: null, flash: 0, nextBolt: 9, thunderAt: -1, melt: 0 };
export const weatheringDebug = { Wx, build() { Wx.buildIn = 0; Wx.snow = Math.max(Wx.snow, 0.6); }, bolt() { Wx.nextBolt = 0; } };

function skyNow() {
  const SKY = theme.sky, d = S.day;
  for (let i = 0; i < SKY.length - 1; i++) {
    const a = SKY[i], b = SKY[i + 1];
    if (d >= a[0] && d <= b[0]) { const u = smooth((d - a[0]) / (b[0] - a[0])); return mixHex(a[2], b[2], u); }
  }
  return SKY[0][2];
}
const horizonY = () => cam.groundY - ZMAX * cam.k * cam.depthF - 6;

// ------------------------------------------------------------------ once per drawn frame
function step() {
  if (Wx.stamp === atm.t) return;
  Wx.stamp = atm.t;
  const dt = Math.min(0.25, atm.dt), w = S.weather, winter = !!PAL.snow;
  // wetness: soaks in while it rains (no puddles when it is snowing), dries out slowly afterwards
  const raining = w.rain > 0.2 && !winter;
  Wx.wet = clamp(Wx.wet + (raining ? dt / 22 : -dt / (winter ? 20 : 150)), 0, 1);
  // snow: banks up through winter, and when the season turns it melts into the ground
  const was = Wx.snow;
  if (winter) Wx.snow = clamp(Wx.snow + dt / (w.kind === 'storm' || w.kind === 'gale' ? 90 : 220), 0, 1);
  else Wx.snow = clamp(Wx.snow - dt / 75, 0, 1);
  if (!winter && Wx.snow < was) Wx.wet = clamp(Wx.wet + (was - Wx.snow) * 1.4, 0, 1);   // the thaw leaves puddles behind
  // the wind leans everyone the same way: barely at a breeze, properly in a gale
  const lean = Math.max(0, w.wind - 0.8) * 0.1;
  fx.lean = lerp(fx.lean, lean, 1 - Math.exp(-dt * 1.5));
  stepShed(dt);
  stepStorm(dt);
  stepSnowfolk(dt, winter);
}

// ------------------------------------------------------------------ shedding trees
const shed = [];   // petals and leaves, falling and then resting on the grass
const PETAL = ['#f6d3d8', '#f2c2cc', '#fbe6e8'], LILAC = ['#c6aee8', '#b79ae0', '#dccdf2'], COPPER = ['#d8703f', '#c4553a', '#e39a52'], GOLD = ['#e6c15a', '#f0d27a', '#d9a63e'], PLAIN = ['#c9b36a', '#b89a4a', '#d8a86a'];
function treeKind(o) {
  const c = equipped('tree');
  return c === 'default' || o.type === 'pine' ? o.type : c === 'sakura' ? 'blossom' : c;
}
function shedOf(kind, sn) {
  switch (kind) {
    case 'blossom': return sn === 0 ? { rate: 1, cols: PETAL } : sn === 1 ? { rate: 0.1, cols: PETAL } : null;
    case 'plum': return sn === 0 ? { rate: 0.9, cols: PETAL } : sn === 3 ? { rate: 0.45, cols: ['#fbeeee', '#f4d6dc'] } : null;
    case 'wisteria': return sn === 0 ? { rate: 0.8, cols: LILAC } : sn === 1 ? { rate: 0.35, cols: LILAC } : null;
    case 'jacaranda': return sn === 1 ? { rate: 0.9, cols: LILAC } : sn === 0 ? { rate: 0.4, cols: LILAC } : null;
    case 'maple': return { rate: sn === 2 ? 1.1 : 0.14, cols: COPPER };
    case 'ginkgo': return { rate: sn === 2 ? 1.1 : 0.12, cols: GOLD };
    case 'autumn': return sn === 2 ? { rate: 0.9, cols: COPPER } : null;
    case 'oak': case 'birch': case 'silverBirch': case 'willow': return sn === 2 ? { rate: 0.5, cols: PLAIN } : null;
    default: return null;
  }
}
function stepShed(dt) {
  const w = S.weather, sn = season();
  if (atm.t - Wx.treesAt > 0.6) { Wx.treesAt = atm.t; Wx.trees = decor.filter((o) => o.kind === 'tree' && !o.hide && onScreenX(o.x, 2)); }
  const gust = 0.35 + w.wind * 0.9;
  for (const o of Wx.trees) {
    const sh = shedOf(treeKind(o), sn);
    if (!sh || shed.length > 130) continue;
    if (Math.random() < dt * sh.rate * 0.3 * (0.4 + w.wind)) {
      shed.push({ x: o.x + (Math.random() - 0.5) * o.size * 1.5, z: o.z + (Math.random() - 0.5) * 0.4, y: o.size * (1.5 + Math.random() * 1.5), vx: 0, t: 0, ph: Math.random() * TAU, col: pick(sh.cols), s: 0.07 + Math.random() * 0.05, rest: 0, sw: Math.random() * TAU });
    }
  }
  for (let i = shed.length - 1; i >= 0; i--) {
    const p = shed[i];
    p.t += dt;
    if (p.rest > 0) { p.rest += dt; if (p.rest > 16) shed.splice(i, 1); continue; }
    p.x += (0.25 + gust * 0.8) * dt * (0.7 + Math.sin(p.sw + atm.t * 1.3) * 0.3);
    p.y -= (0.42 + (p.s - 0.07) * 4) * dt;
    p.ph += dt * (1.2 + w.wind);
    if (p.y <= 0) { p.y = 0; p.rest = 0.001; }
  }
}
function drawShedGround(ctx) {
  for (const p of shed) {
    if (p.rest <= 0 || !onScreenX(p.x, 1)) continue;
    const q = P(p.x, p.z, 0), s = p.s * cam.ks, a = Math.min(1, p.rest * 2) * (1 - smooth(clamp((p.rest - 11) / 5)));
    ctx.fillStyle = alpha(p.col, 0.78 * a);
    ctx.beginPath(); ctx.ellipse(q[0], q[1], Math.max(1.4, s), Math.max(0.7, s * 0.42), p.ph, 0, TAU); ctx.fill();
  }
}
function drawShedAir(ctx) {
  for (const p of shed) {
    if (p.rest > 0 || !onScreenX(p.x, 1)) continue;
    const q = P(p.x, p.z, p.y), s = p.s * cam.ks, flutter = Math.abs(Math.sin(p.ph * 1.7));
    ctx.fillStyle = alpha(p.col, Math.min(1, p.t * 2));
    ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(Math.sin(p.ph) * 1.1);
    ctx.beginPath(); ctx.ellipse(0, 0, Math.max(1.5, s), Math.max(0.6, s * (0.3 + 0.5 * flutter)), 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

// ------------------------------------------------------------------ puddles, wet road, snow banks
const PUDS = (() => {
  const r = mulberry(77), a = [];
  for (let i = 0; i < 46; i++) a.push({ x: 4 + i * 2 + r() * 1.4, road: r() < 0.7, off: (r() < 0.5 ? -1 : 1) * (0.28 + r() * 0.62), z: -2.2 - r() * 3.6, size: 0.4 + r() * 0.75, th: r() * 0.62, seed: r() * 10 });
  return a;
})();
function roadPoly(ctx, half) {
  ctx.beginPath();
  const a = [], b = [];
  for (let x = 3; x <= 95; x += 1.5) { a.push(P(x, roadZ(x) + half, 0)); b.push(P(x, roadZ(x) - half, 0)); }
  a.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  for (let i = b.length - 1; i >= 0; i--) ctx.lineTo(b[i][0], b[i][1]);
  ctx.closePath();
}
function drawPuddles(ctx) {
  const wet = Wx.wet, rain = S.weather.rain;
  if (wet < 0.04) return;
  if (!top() || true) {
    // the road darkens and catches a little of the sky
    ctx.fillStyle = alpha(mixHex(PAL.ink, theme.shadeCol, 0.5), 0.13 * wet); roadPoly(ctx, 0.95); ctx.fill();
    ctx.fillStyle = alpha(skyNow(), 0.1 * wet); roadPoly(ctx, 0.5); ctx.fill();
  }
  const sky = mixHex(skyNow(), PAL.water, 0.35), deep = mixHex(PAL.water, theme.shadeCol, 0.12), rim = mixHex(PAL.dirt, PAL.ink, 0.4);
  for (const p of PUDS) {
    if (!onScreenX(p.x, 2)) continue;
    const k = smooth(clamp((wet - p.th) / 0.3));
    if (k < 0.03) continue;
    const z = p.road ? roadZ(p.x) + p.off : p.z, q = P(p.x, z, 0), rx = cam.ks * (0.45 + p.size * 0.55) * (0.55 + 0.45 * k), ry = rx * squash();
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(1, squash());
    // wet earth around it, then the water itself holding the colour of the sky
    ctx.fillStyle = alpha(mixHex(PAL.ink, theme.shadeCol, 0.5), 0.1 * k); ctx.beginPath(); ctx.arc(0, 0, rx * 1.18, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(0, -rx * 0.25, 0, 0, 0, rx);
    g.addColorStop(0, alpha(mixHex(sky, '#ffffff', 0.42), 0.8 * k)); g.addColorStop(0.6, alpha(sky, 0.72 * k)); g.addColorStop(1, alpha(deep, 0.38 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = alpha(rim, 0.34 * k); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(q[0], q[1], rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = alpha('#ffffff', 0.34 * k); ctx.lineWidth = Math.max(1, cam.ks * 0.05);
    ctx.beginPath(); ctx.ellipse(q[0] - rx * 0.12, q[1] - ry * 0.18, rx * 0.74, ry * 0.62, 0, Math.PI * 1.08, Math.PI * 1.55); ctx.stroke();
    if (rain > 0.25) {
      // drops landing: slow rings that widen and disappear
      for (let j = 0; j < 2; j++) {
        const u = (atm.t * 0.85 + p.seed * 0.37 + j * 0.5) % 1, a = (1 - u) * 0.5 * rain * k, ang = p.seed * 5 + j * 2.1 + Math.floor(atm.t * 0.85 + p.seed * 0.37 + j * 0.5);
        ctx.strokeStyle = alpha('#ffffff', a); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(q[0] + Math.cos(ang) * rx * 0.4, q[1] + Math.sin(ang) * ry * 0.4, 1 + u * rx * 0.32, (1 + u * rx * 0.32) * squash(), 0, 0, TAU); ctx.stroke();
      }
    }
  }
}
function drawSnowBanks(ctx) {
  const sn = Wx.snow;
  if (sn < 0.04 || !PAL.snow) return;
  const shade = mixHex(PAL.snow, theme.shadeCol, 0.3), r = mulberry(31);
  for (let x = 3; x <= 95; x += 2.1) {
    for (const side of [-1, 1]) {
      const j = r(), j2 = r();
      if (!onScreenX(x, 2)) continue;
      const q = P(x + j, roadZ(x + j) + side * (1.08 + j2 * 0.12), 0), rx = cam.ks * (0.95 + j2 * 0.5) * (0.5 + sn * 0.5), ry = cam.ks * (0.1 + 0.13 * sn) * (top() ? 2.2 : 1);
      ctx.fillStyle = alpha(shade, 0.9 * sn); ctx.beginPath(); ctx.ellipse(q[0], q[1] + ry * 0.35, rx, ry, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = alpha(PAL.snow, 0.96 * sn); ctx.beginPath(); ctx.ellipse(q[0] - rx * 0.05, q[1] - ry * 0.1, rx * 0.93, ry * 0.84, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = alpha('#ffffff', 0.5 * sn); ctx.beginPath(); ctx.ellipse(q[0] - rx * 0.22, q[1] - ry * 0.4, rx * 0.4, ry * 0.3, 0, 0, TAU); ctx.fill();
    }
  }
}
// ground layer: wet road and puddles, banks of snow, petals and leaves settled on the grass
export function drawGroundWeather(ctx) {
  step();
  drawPuddles(ctx);
  drawSnowBanks(ctx);
  drawShedGround(ctx);
}

// ------------------------------------------------------------------ snow folk
const SCARF = [PAL.rose, PAL.teal, PAL.gold, PAL.lavender, PAL.coral];
// the open front meadow, in view of the whole village and clear of the edge trees
const SPOTS = [[12.5, -6.1], [24.5, -6.2], [36.5, -6.0]];
function spotFor() {
  const free = SPOTS.filter(([x]) => Wx.snowmen.every((m) => Math.abs(m.x - x) < 0.5 ? false : true));
  if (!free.length) return null;
  const [x, z] = pick(free);
  return { x, z };
}
function stepSnowfolk(dt, winter) {
  if (winter && Wx.snow > 0.3 && !Wx.snowmen.length && !Wx.build && Wx.buildIn > 3) {
    const sp = spotFor();   // a snowman already stands after a reload deep in winter
    if (sp) Wx.snowmen.push({ ...sp, seed: Math.random() * 99, scarf: pick(SCARF), melt: 0, born: -99 });
  }
  if (winter && Wx.snow > 0.38 && !Wx.build && Wx.snowmen.length < 3 && daylight() > 0.3 && S.weather.kind !== 'storm' && S.weather.kind !== 'gale') {
    Wx.buildIn -= dt;
    if (Wx.buildIn <= 0) {
      const sp = spotFor();
      if (sp) Wx.build = { ...sp, t: 0, seed: Math.random() * 99, scarf: pick(SCARF), side: Math.random() < 0.5 ? -1 : 1 };
      Wx.buildIn = rand(70, 140);
    }
  }
  const b = Wx.build;
  if (b) {
    b.t += dt;
    if (b.t > 12.5 && !b.placed) { b.placed = true; Wx.snowmen.push({ x: b.x, z: b.z, seed: b.seed, scarf: b.scarf, melt: 0, born: atm.t }); }
    if (b.t > 31 || S.weather.kind === 'storm' || S.weather.kind === 'gale') {
      if (!b.placed) Wx.snowmen.push({ x: b.x, z: b.z, seed: b.seed, scarf: b.scarf, melt: 0, born: atm.t });
      Wx.build = null;
    }
  }
  // the thaw
  for (let i = Wx.snowmen.length - 1; i >= 0; i--) {
    const m = Wx.snowmen[i];
    if (!winter && Wx.snow < 0.5) { m.melt += dt / 22; if (m.melt >= 1) Wx.snowmen.splice(i, 1); }
  }
}
function drawSnowman(ctx, m, build) {
  const q = Pc(m.x, m.z, 0), s = cam.ks * 1.2, built = build == null ? 1 : build;
  const melt = m.melt || 0, sag = 1 - melt * 0.8, pop = m.born > 0 ? smooth(clamp((atm.t - m.born) / 0.5)) : 1;
  const shade = mixHex(PAL.snow || '#fbf9f6', theme.shadeCol, 0.3), lit = PAL.snow || '#fbf9f6';
  const r1 = 0.34 * s * pop, r2 = 0.25 * s * pop * (built < 0.7 ? 0 : 1), r3 = 0.17 * s * pop * (built < 0.86 ? 0 : 1);
  const lean = Math.sin(m.seed) * 0.05;
  ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(1, sag);
  ctx.fillStyle = alpha(PAL.ink, 0.2); ctx.beginPath(); ctx.ellipse(r1 * 0.2, 0, r1 * 1.25, r1 * 0.3, 0, 0, TAU); ctx.fill();
  if (melt > 0.1) { ctx.fillStyle = alpha(PAL.water, 0.4 * melt); ctx.beginPath(); ctx.ellipse(0, 0, r1 * (1 + melt), r1 * 0.3 * (1 + melt), 0, 0, TAU); ctx.fill(); }
  const ball = (cx, cy, r) => {
    if (r < 1) return;
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, lit); g.addColorStop(1, shade);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  };
  const y1 = -r1 * 0.95, y2 = y1 - r1 * 0.78 - r2 * 0.55, y3 = y2 - r2 * 0.78 - r3 * 0.5;
  ball(0, y1, r1); ball(lean * s, y2, r2); ball(lean * s * 1.6, y3, r3);
  if (r3 > 2) {
    const hx = lean * s * 1.6;
    ctx.fillStyle = '#4b4350'; for (const e of [-1, 1]) { ctx.beginPath(); ctx.arc(hx + e * r3 * 0.36 + r3 * 0.12, y3 - r3 * 0.18, Math.max(1, r3 * 0.12), 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#e48a52'; ctx.beginPath(); ctx.moveTo(hx + r3 * 0.2, y3 + r3 * 0.02); ctx.lineTo(hx + r3 * 1.25, y3 + r3 * 0.18); ctx.lineTo(hx + r3 * 0.22, y3 + r3 * 0.24); ctx.closePath(); ctx.fill();
    // a scarf that stirs in the wind
    const sw = Math.sin(atm.t * 2.2 + m.seed) * r3 * 0.3 * (0.4 + S.weather.wind);
    ctx.strokeStyle = m.scarf; ctx.lineWidth = Math.max(2, r3 * 0.34); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx - r3 * 0.75, y3 + r3 * 0.82); ctx.quadraticCurveTo(hx, y3 + r3 * 1.05, hx + r3 * 0.75, y3 + r3 * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + r3 * 0.5, y3 + r3 * 0.9); ctx.quadraticCurveTo(hx + r3 * 0.9 + sw, y3 + r3 * 1.5, hx + r3 * 0.7 + sw * 1.6, y3 + r3 * 2.1); ctx.stroke();
    ctx.strokeStyle = '#6e5a48'; ctx.lineWidth = Math.max(1, r3 * 0.12);
    ctx.beginPath(); ctx.moveTo(-r2 * 0.8 + lean * s, y2); ctx.lineTo(-r2 * 1.7, y2 - r2 * 0.55); ctx.moveTo(r2 * 0.8 + lean * s, y2); ctx.lineTo(r2 * 1.7, y2 - r2 * 0.4); ctx.stroke();
    ctx.fillStyle = '#4b4350'; for (const dy of [-0.2, 0.28]) { ctx.beginPath(); ctx.arc(lean * s, y2 + r2 * dy, Math.max(1, r2 * 0.1), 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}
const kidA = { cloth: 'rose', skin: PAL.skin2, hair: '#6b4a3a', hat: 'hood', facing: 1, phase: 0, seed: 21, moving: false, h: 0.7, role: 'child' };
const kidB = { cloth: 'teal', skin: PAL.skin1 || PAL.skin2, hair: '#c9925a', hat: 'cap', facing: -1, phase: 0, seed: 22, moving: false, h: 0.66, role: 'child' };
function kidAt(ctx, k, x, z, moving, facing, hop = 0) {
  const q = Pc(x, z, 0);
  k.moving = moving; k.facing = facing; k.phase = atm.t * 7 + k.seed;
  drawPerson(ctx, q[0], q[1] - hop * cam.ks, cam.ks * 0.85, k, atm.t);
}
export function collectWeathering(api) {
  step();
  const { add } = api;
  for (const m of Wx.snowmen) if (onScreenX(m.x, 2)) add(m.x, m.z, (ctx) => drawSnowman(ctx, m), 0.001);
  const b = Wx.build;
  if (!b || !onScreenX(b.x, 6)) return;
  const t = b.t, E = (u) => smooth(clamp(u));
  // two children each roll a ball in from the sides, stack them, dress the snowman and cheer
  const walkIn = E(t / 5), roll = E((t - 5) / 7), away = E((t - 25) / 6);
  const ax = b.x - 3.6 * (1 - walkIn) + roll * 2.2 - away * 4.5, bx = b.x + 3.6 * (1 - walkIn) - roll * 2.2 + away * 4.5;
  const dressing = t > 17.5 && t < 24, cheer = t >= 24 && t < 26.5 ? Math.abs(Math.sin((t - 24) * 5)) * 0.18 : 0;
  const rolling = t > 5 && t < 12;
  add(b.x - 0.4, b.z, (ctx) => {
    const built = t < 12.5 ? 0 : t < 14.5 ? 0.75 : t < 17 ? 0.9 : 1;
    if (t >= 12.5) drawSnowman(ctx, { x: b.x, z: b.z, seed: b.seed, scarf: dressing || t > 21 ? b.scarf : 'rgba(0,0,0,0)', melt: 0, born: -99 }, built);
  }, 0.002);
  // the two balls on their way
  if (rolling) {
    const q1 = Pc(b.x - 1.4 + roll * 1.4, b.z, 0), q2 = Pc(b.x + 1.4 - roll * 1.4, b.z + 0.25, 0), s = cam.ks;
    add(b.x, b.z + 0.05, (ctx) => {
      const sw = alpha(mixHex(PAL.grass, PAL.woodDark, 0.4), 0.45);
      ctx.fillStyle = sw; ctx.beginPath(); ctx.ellipse((q1[0] + Pc(b.x - 3.6, b.z, 0)[0]) / 2, q1[1], Math.abs(q1[0] - Pc(b.x - 3.6, b.z, 0)[0]) / 2, s * 0.07, 0, 0, TAU); ctx.fill();
      for (const [q, r] of [[q1, (0.08 + roll * 0.26) * s], [q2, (0.07 + roll * 0.19) * s]]) {
        const g = ctx.createRadialGradient(q[0] - r * 0.35, q[1] - r * 1.35, r * 0.1, q[0], q[1] - r, r);
        g.addColorStop(0, PAL.snow || '#fbf9f6'); g.addColorStop(1, mixHex(PAL.snow || '#fbf9f6', theme.shadeCol, 0.32));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1] - r, r, 0, TAU); ctx.fill();
      }
    }, 0.003);
  }
  add(ax, b.z + 0.2, (ctx) => kidAt(ctx, kidA, ax - (rolling ? 0.55 : 0), b.z + 0.2, walkIn < 1 || rolling || away > 0 && away < 1, away > 0 ? -1 : 1, cheer), 0.01);
  add(bx, b.z + 0.1, (ctx) => kidAt(ctx, kidB, bx + (rolling ? 0.5 : 0), b.z + 0.1, walkIn < 1 || rolling || away > 0 && away < 1, away > 0 ? 1 : -1, cheer * 0.8), 0.01);
}

// ------------------------------------------------------------------ gale and thunderstorm
function stepStorm(dt) {
  const w = S.weather;
  Wx.flash = Math.max(0, Wx.flash - dt * 2.6);
  if (Wx.thunderAt > 0 && atm.t >= Wx.thunderAt) { Wx.thunderAt = -1; sfx('thunder'); }
  if (!(w.storm > 0.5)) return;
  Wx.nextBolt -= dt;
  if (Wx.nextBolt <= 0) {
    Wx.nextBolt = rand(7, 17);
    Wx.flash = 1;
    Wx.bolt = { x: cam.W * (0.12 + Math.random() * 0.76), seed: Math.random() * 1000, at: atm.t };
    Wx.thunderAt = atm.t + rand(1.2, 3.2);
  }
}
function boltPath(x0, y0, y1, seed) {
  const r = mulberry((seed | 0) + 5), pts = [[x0, y0]];
  let x = x0, y = y0;
  while (y < y1) { y += 12 + r() * 18; x += (r() - 0.5) * 34; pts.push([x, Math.min(y, y1)]); }
  return pts;
}
// sky layer: the bolt itself, soft and short-lived, drawn behind the village
export function drawStormSky(ctx) {
  const b = Wx.bolt;
  if (!b || atm.t - b.at > 0.7) return;
  const a = Wx.flash > 0 ? Math.min(1, Wx.flash * 1.4) * (0.65 + 0.35 * Math.sin((atm.t - b.at) * 60)) : 0;
  if (a <= 0.02) return;
  const pts = boltPath(b.x, 0, horizonY() + 4, b.seed);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = alpha('#c8cdf5', 0.28 * a); ctx.lineWidth = 7; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
  ctx.strokeStyle = alpha('#fbfaff', 0.9 * a); ctx.lineWidth = 1.8; ctx.stroke();
  const m = pts[Math.min(3, pts.length - 1)];
  ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(m[0] + 28, m[1] + 30); ctx.lineTo(m[0] + 38, m[1] + 52); ctx.stroke();
}
// after the grade: a soft cool wash lights the whole painting for an instant, then the storm dims it again
export function drawStormLight(ctx) {
  const f = Wx.flash, st = S.weather.storm || 0;
  if (f > 0.02) {
    const a = f * (0.62 + 0.38 * Math.sin(f * 14)) * 0.14;
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = alpha(mixHex('#dfe6ff', theme.key, 0.2), a); ctx.fillRect(0, 0, cam.W, cam.H); ctx.globalCompositeOperation = 'source-over';
  }
  if (st > 0.02) { ctx.fillStyle = alpha(mixHex(theme.shadeCol, '#2a3350', 0.5), 0.2 * st); ctx.fillRect(0, 0, cam.W, cam.H); }
}
// wind made visible: long soft streaks and hurrying leaves, only when the gale is up
export function drawWindStreaks(ctx) {
  const w = S.weather.wind;
  drawShedAir(ctx);
  if (w < 1.05) return;
  const k = clamp((w - 1.05) / 0.5), n = Math.round(14 * k), t = atm.t;
  screenSpace(ctx, () => {   // the gale blows across the lens, so it keeps its size in a close-up
    ctx.lineCap = 'round'; ctx.lineWidth = 1.2;
    for (let i = 0; i < n; i++) {
      const sp = 260 + (i % 4) * 90, len = 50 + (i % 5) * 26, x = (((i * 211.7 + t * sp) % (cam.W + 200)) + cam.W + 200) % (cam.W + 200) - 100, y = (i * 71.3 + Math.sin(t * 0.6 + i) * 18) % (cam.H * 0.78);
      ctx.strokeStyle = alpha('#ffffff', 0.13 * k);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - len * 0.5, y + 4 + Math.sin(i) * 4, x - len, y + 1); ctx.stroke();
    }
  });
}
