// Grand works: kingdom-scale finery you build over real time and keep for good.
// Each one changes how the whole strip looks (lanterns strung down the road, gardens at every
// door, kites over the fields, a cobbled road, the castle in its finery, a moon gate), so it
// reads even on the slimmest strip. One is built at a time, on the wall clock: scaffolding and a
// builder stand at the site while it goes up, it keeps building while the app is closed, and
// it is unveiled with fireworks. Each has three styles to choose from once built, and can be
// put away and brought back. Palette families are earned along the same road (THEME_REQ).
// None of it touches defence or earnings.
import { cam, P, Pc, onScreenX } from './cam.js';
import { S, live, canAfford, pay, toast, roadZ, CORE_X, GATE_X, houseSpot } from './world.js';
import * as A from './art.js';
import { PAL, alpha, mixHex, tint, shade, clamp, lerp, TAU } from './util.js';
import { t as tr } from './i18n.js';
import { metCount } from './guests.js';
import { CRAFT, HEARTH } from './artdir.js';
import { cfLanternRun, cfGardenFront, cfKite, cfLotus, cfArch, cfMoonRing, cfCobbles } from './craft-works.js';

const MIN = 60000;
const MOON_X = GATE_X + 7.6;   // between the first two archer towers past the wall
// requirement kinds: met = visitors greeted, done = grand works finished, rank = kingdom rank
export const WORKS = [
  // three open in a row by building; gardens, kites, waterway and archways dress the whole diorama
  { k: 'lanterns', cost: { gold: 18000, wood: 1100 }, mins: 2, req: ['rank', 1], styles: [['ember', 'emberHot', 'gold'], ['rose', 'coral', 'peach'], ['teal', 'sky', 'lavender']] },
  { k: 'gardens', cost: { gold: 32000, wood: 2000 }, mins: 3, req: ['met', 2], styles: [['rose', 'coral', 'cream'], ['lavender', 'sky', 'cream'], ['mustard', 'peach', 'cream']] },
  { k: 'kites', cost: { gold: 48000, wood: 2800 }, mins: 5, req: ['met', 3], styles: [['coral', 'teal', 'mustard', 'lavender'], ['rose', 'lavender', 'peach', 'sky'], ['teal', 'sky', 'cream', 'sage']] },
  { k: 'waterway', cost: { gold: 36000, wood: 2200, stone: 1200 }, mins: 6, req: ['rank', 3], styles: [['gold', 'rose', 'cream'], ['core', 'teal', 'cream'], ['lavender', 'peach', 'cream']] },
  { k: 'road', cost: { gold: 65000, stone: 3800 }, mins: 6, req: ['done', 1], styles: [['#e6c590', '#b8925f'], ['#c6cad6', '#8d91a8'], ['#e4bcb0', '#b5867c']] },
  { k: 'archways', cost: { gold: 85000, wood: 4200, stone: 3400 }, mins: 10, req: ['done', 3], styles: [['gold', 'rose', 'moss'], ['teal', 'cream', 'sage'], ['lavender', 'gold', 'blossom']] },
  { k: 'dress', cost: { gold: 120000, wood: 3500, stone: 3500 }, mins: 10, req: ['done', 2], styles: [['teal', 'gold'], ['rose', 'gold'], ['lavender', 'cream']] },
  { k: 'moongate', cost: { gold: 180000, stone: 6500 }, mins: 14, req: ['done', 4], req2: ['met', 5], styles: [['core', 'mist'], ['peach', 'gold'], ['lavender', 'sage']] },
];
export const WORK_KEYS = WORKS.map((w) => w.k);
// palette families, earned (the first three are always open)
export const THEME_REQ = { honey: ['rank', 2], seaglass: ['locs', 1], plum: ['met', 3], moss: ['done', 2], ember: ['done', 4] };

const st = () => { S.showpieces.grand ||= {}; return S.showpieces.grand; };
const def = (k) => WORKS.find((w) => w.k === k);
export const doneCount = () => Object.values(st()).filter((g) => g.done).length;
function have([kind, n]) {
  if (kind === 'rank') return (S.rank || 0) >= n;
  if (kind === 'met') return metCount() >= n;
  if (kind === 'done') return doneCount() >= n;
  if (kind === 'locs') return Object.values(S.locs || {}).filter(Boolean).length >= n;
  return false;
}
export const reqText = ([kind, n]) => tr('wk.req.' + kind, { n });
export function reqMet(k) { const w = def(k); return have(w.req) && (!w.req2 || have(w.req2)); }
export function missing(k) { const w = def(k); return [w.req, w.req2].filter((r) => r && !have(r)); }
export const themeOpen = (id) => !THEME_REQ[id] || have(THEME_REQ[id]);
export const themeReq = (id) => THEME_REQ[id] ? reqText(THEME_REQ[id]) : '';
export function workState(k) {
  const g = st()[k];
  if (g?.done) return 'done';
  if (S.showpieces.build === k) return 'building';
  return reqMet(k) ? 'ready' : 'locked';
}
export const shown = (k) => { const g = st()[k]; return !!(g && g.done && g.on !== false); };
export const styleOf = (k) => def(k).styles[(st()[k]?.style || 0) % 3];
export function progress(k) { const g = st()[k]; if (!g) return 0; if (g.done) return 1; return clamp((Date.now() - g.at) / (def(k).mins * MIN)); }
export const minutesLeft = (k) => Math.max(1, Math.ceil(def(k).mins * (1 - progress(k))));
// what to look forward to: the first work not yet finished
export const nextWork = () => WORKS.find((w) => !st()[w.k]?.done) || null;

export function startWork(k) {
  const w = def(k);
  if (!w || S.showpieces.build || workState(k) !== 'ready' || !canAfford(w.cost)) return false;
  pay(w.cost);
  st()[k] = { at: Date.now(), style: 0, on: true, done: false };
  S.showpieces.build = k;
  toast(tr('wk.started', { name: tr('wk.' + k) }), 'info', tr('wk.eta', { n: w.mins }));
  return true;
}
export function setStyle(k, i) { const g = st()[k]; if (g?.done) { g.style = i; onChange(k); } }
export function toggleShow(k) { const g = st()[k]; if (g?.done) { g.on = g.on === false; onChange(k); } }
let changeHook = () => {};
export const setWorksHook = (fn) => { changeHook = fn; };
const onChange = (k) => changeHook(k);

// the unveiling: fireworks over the site for a few seconds
const FX = { k: null, t: 0 };
function finish(k, away) {
  const g = st()[k]; g.done = true; g.on = true; S.showpieces.build = null;
  FX.k = k; FX.t = 0;
  toast(tr(away ? 'wk.doneAway' : 'wk.done', { name: tr('wk.' + k) }), 'win', tr('wk.doneSub'));
  onChange(k);
}
const OPENED = Date.now();
export function updateWorks(dt) {
  const k = S.showpieces?.build;
  // finished before this session began: it was done while you were away
  if (k && st()[k] && progress(k) >= 1) finish(k, st()[k].at + def(k).mins * MIN < OPENED);
  if (FX.k) { FX.t += dt; if (FX.t > 7) FX.k = null; }
}
export const worksDebug = { finish: (k) => { if (S.showpieces.build === k || !st()[k]) { st()[k] ||= { at: 0, style: 0, on: true }; st()[k].at = 0; S.showpieces.build = k; } }, FX };

// ------------------------------------------------------------------ where each one stands
function site(k) {
  if (k === 'lanterns') return [30, roadZ(30) + 1.4];
  if (k === 'gardens') { const h = S.houses.find((v) => v.lvl > 0); const hs = h && houseSpot(h); return hs ? [hs.x + 1.6, hs.z - 0.8] : [12, -1]; }
  if (k === 'kites') return [11.5, -4.2];
  if (k === 'waterway') return [5.2, -4.6];
  if (k === 'archways') return [24.0, roadZ(24.0)];
  if (k === 'road') return [38, roadZ(38) - 1.4];
  if (k === 'dress') return [CORE_X + 3.6, 1.2];
  return [MOON_X, roadZ(MOON_X) + 2.2];
}
const ell = (g, x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, TAU); g.fill(); };
const mx = Math.max;
const col = (c) => PAL[c] || c;
const BUILDER = { cloth: 'mustard', cloth2: 'cream', skin: '#d9a582', hair: '#6b4a3a', hat: 'cap', capc: 'teal', tool: 'hammer', facing: -1, phase: 0, seed: 77, moving: false, h: 1, role: 'builder' };

export function collectWorks({ add, light, hit }, t, night) {
  if (!S.showpieces) return;
  if (shown('lanterns')) lanterns(add, light, t, night);
  if (shown('gardens')) gardens(add, t);
  if (shown('kites')) kites(add, t);
  if (shown('waterway')) waterway(add, light, t, night);
  if (shown('archways')) archways(add, light, t, night);
  if (shown('moongate')) moongate(add, light, t, night);
  const b = S.showpieces.build;
  if (b) scaffold(add, hit, b, t);
  if (FX.k) fireworks(add, light, FX.k, FX.t);
}

// Put runs at the courts and streets they serve, with an open sight line at the Mine and Gate.
const LANTERN_STREETS = [[7, 19], [22, 34], [55, 67], [79, 91]];
function lanterns(add, light, t, night) {
  const cs = styleOf('lanterns').map(col);
  const streets = HEARTH && cam.perspective ? LANTERN_STREETS : [[7, 97]];
  for (const [start, end] of streets) for (let x = start; x < end; x += 6) {
    const xb = x + 6, xm = x + 3;
    if (!onScreenX(xm, 6)) continue;
    const za = roadZ(x) + 1.4, zb = roadZ(xb) + 1.4;
    add(xm, (za + zb) / 2, (ctx) => {
      const k = cam.ks, a = Pc(x, za, 2.6), b = Pc(xb, zb, 2.6), a0 = Pc(x, za, 0), sag = mx(5, k * 0.8);
      if (CRAFT) {
        const endPost = xb === end ? Pc(xb, zb, 0) : null;
        cfLanternRun(ctx, a0, a, b, sag, cs, x, t, night, light, endPost);
        return;
      }
      ctx.strokeStyle = PAL.wood2; ctx.lineWidth = mx(1.5, k * 0.12);
      ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a[0], a[1]); ctx.stroke();
      ctx.fillStyle = cs[0]; ell(ctx, a[0], a[1] - 1, mx(1.6, k * 0.16), mx(1.6, k * 0.16));
      ctx.strokeStyle = alpha(PAL.ink, 0.45); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag * 2, b[0], b[1]); ctx.stroke();
      const rx = mx(2.4, k * 0.24), ry = mx(3, k * 0.3);
      for (let i = 1; i <= 4; i++) {
        const u = i / 5, lx = lerp(a[0], b[0], u), ly = lerp(a[1], b[1], u) + sag * 4 * u * (1 - u) + ry * 0.9 + Math.sin(t * 1.5 + x + i) * 0.6;
        const c = cs[(i + Math.round(x)) % cs.length];
        ctx.fillStyle = night > 0.3 ? mixHex(c, '#fff4dc', 0.45) : c; ell(ctx, lx, ly, rx, ry);
        ctx.fillStyle = PAL.woodDark; ctx.fillRect(lx - rx * 0.5, ly - ry - 1, rx, 1.5); ctx.fillRect(lx - rx * 0.4, ly + ry - 0.5, rx * 0.8, 1.5);
        if (night > 0.2 && i === 2) light(lx + (b[0] - a[0]) * 0.1, ly, k * 2.0, c, night * 0.52);
      }
    }, 0.3);
  }
}

// a picket fence and a flower bed before every lived-in cottage
function gardens(add, t) {
  const cs = styleOf('gardens').map(col);
  for (const h of S.houses) {
    if (!h.lvl) continue;
    const hs = houseSpot(h);
    if (!onScreenX(hs.x)) continue;
    const z = hs.z - 1.15;
    add(hs.x, z, (ctx) => {
      const k = cam.ks, top = cam.view === 'top', n = 7, r = mx(1.8, k * 0.2), fh = mx(3, k * 0.4);
      const L = Pc(hs.x - 1.3, z, 0), R = Pc(hs.x + 1.3, z, 0);
      if (CRAFT) { cfGardenFront(ctx, L, R, k, top, cs, h.seed, t); return; }
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = lerp(L[0], R[0], u), y = lerp(L[1], R[1], u) - (top ? 0 : 1);
        ctx.fillStyle = PAL.moss; ell(ctx, x, y - r * 0.6, r * 1.3, r * 0.8);
        ctx.fillStyle = cs[(i + (h.seed || 0)) % 2]; ell(ctx, x + Math.sin(t + i) * 0.5, y - r * 1.4, r, r);
        if (i % 3 === 1) { ctx.fillStyle = cs[2]; ell(ctx, x + r * 0.9, y - r * 2, r * 0.7, r * 0.7); }
      }
      // the fence in front
      ctx.strokeStyle = PAL.cream; ctx.lineWidth = mx(1, k * 0.08);
      ctx.beginPath(); ctx.moveTo(L[0], L[1] + 1 - fh * 0.55); ctx.lineTo(R[0], R[1] + 1 - fh * 0.55);
      for (let i = 0; i <= 8; i++) { const u = i / 8, x = lerp(L[0], R[0], u), y = lerp(L[1], R[1], u) + 1; ctx.moveTo(x, y); ctx.lineTo(x, y - fh); }
      ctx.stroke();
    }, -0.2);
  }
}

// kites over the fields, tethered to stakes in the grass
const KITES = [[11.5, -4.2, 0], [31, -4.4, 1.7], [56, -4.0, 3.1], [72, -4.6, 4.4]];
function kites(add, t) {
  const cs = styleOf('kites').map(col);
  KITES.forEach(([x, z, ph], i) => {
    if (!onScreenX(x, 10)) return;
    add(x, z, (ctx) => {
      const k = cam.ks, s = mx(8, k * 1.05), top = cam.view === 'top';
      const g = Pc(x, z, 0), kx = x + 3 + Math.sin(t * 0.4 + ph) * 1.2, ky = (top ? 4.5 : 8.2) + Math.sin(t * 0.7 + ph) * 0.6;
      const q = Pc(kx, z + 1, ky), tilt = Math.sin(t * 0.9 + ph) * 0.25;
      if (CRAFT) { cfKite(ctx, g, q, s, tilt, t, ph, cs, i, top); return; }
      ctx.strokeStyle = alpha(PAL.ink, 0.35); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.quadraticCurveTo(lerp(g[0], q[0], 0.6), lerp(g[1], q[1], 0.25), q[0], q[1] + s); ctx.stroke();
      // the tail: little bows on a ribbon
      ctx.beginPath(); ctx.moveTo(q[0], q[1] + s);
      for (let j = 1; j <= 5; j++) ctx.lineTo(q[0] - j * s * 0.35, q[1] + s + Math.sin(t * 4 + j + ph) * s * 0.2 + j * s * 0.12);
      ctx.stroke();
      for (let j = 1; j <= 5; j += 2) { const bx = q[0] - j * s * 0.35, by = q[1] + s + Math.sin(t * 4 + j + ph) * s * 0.2 + j * s * 0.12; ctx.fillStyle = cs[(i + j) % 4]; ctx.fillRect(bx - 2, by - 1.5, 4, 3); }
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(tilt);
      ctx.fillStyle = cs[i % 4]; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, 0); ctx.lineTo(0, s); ctx.fill();
      ctx.fillStyle = cs[(i + 1) % 4]; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(-s * 0.72, 0); ctx.lineTo(0, s); ctx.fill();
      ctx.strokeStyle = alpha(PAL.ink, 0.4); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s); ctx.moveTo(-s * 0.72, 0); ctx.lineTo(s * 0.72, 0); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = PAL.woodDark; ctx.fillRect(g[0] - 1, g[1] - 4, 2, 4);
    }, 0.5);
  });
}

// the road, cobbled (painted into the cached ground by render.js)
export function cobbleRoad(ctx, poly, opts = null) {
  if (!shown('road')) return;
  const Pfn = opts?.P || P;
  const k = opts?.k ?? cam.k, kz = opts?.kz ?? cam.kz, ks = opts?.ks ?? cam.ks, depthF = opts?.depthF ?? cam.depthF;
  const [stone, joint] = styleOf('road'), side = cam.view === 'side';
  // Keep the large fullscreen street below the landmark faces in contrast, including in bright palettes.
  const base = cam.perspective ? mixHex(stone, mixHex(PAL.stone, PAL.road, 0.6), 0.62) : stone;
  const mortar = cam.perspective ? mixHex(joint, base, 0.45) : joint;
  poly(); ctx.fillStyle = mortar; ctx.fill();
  if (CRAFT) { ctx.save(); poly(); ctx.clip(); cfCobbles(ctx, Pfn, roadZ, base, mortar, side, k, kz, depthF); ctx.restore(); return; }
  // the stones: rows of rounded setts with mortar between, a lit edge on each
  const band = side ? 1.9 * k * depthF : 1.9 * kz, rows = side ? 3 : 4;
  const rx = side ? mx(2.2, k * 0.27) : mx(1.6, band / rows * 0.42), ry = side ? mx(0.8, band / rows * 0.36) : mx(1.4, k * 0.26);
  const step = side ? 0.62 : 0.6;
  for (let r = 0; r < rows; r++) {
    const off = -0.95 + (r + 0.5) * (1.9 / rows), shift = r % 2 ? step / 2 : 0;
    for (let x = 3.2 + shift; x <= 94.8; x += step) {
      const p = Pfn(x, roadZ(x) + off, 0), v = ((x * 7.3 + r * 3.1) % 1) * 0.18;
      ctx.fillStyle = mixHex(base, mortar, v); ctx.beginPath(); ctx.ellipse(p[0], p[1], rx, ry, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = alpha('#ffffff', 0.3); ctx.fillRect(p[0] - rx * 0.5, p[1] - ry * 0.7, rx * 0.8, Math.max(0.8, ry * 0.4));
    }
  }
  // kerbstones along both edges
  ctx.strokeStyle = mortar; ctx.lineWidth = mx(1.5, ks * 0.16);
  for (const e of [-0.95, 0.95]) { ctx.beginPath(); for (let x = 3; x <= 95; x += 1.5) { const p = Pfn(x, roadZ(x) + e, 0); x === 3 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); } ctx.stroke(); }
}

// the castle in its finery: long tapestries from the battlement, bunting, and a lit facade at night
export function castleDress(ctx, px, py, k, m, t, night, light) {
  if (!shown('dress')) return;
  const [c1, c2] = styleOf('dress').map(col), [bx0, bx1, by] = m.battlement;
  const w = mx(5, k * 0.8), h = mx(14, k * 2.8);
  for (const u of [0.18, 0.82]) {
    const x = px + lerp(bx0, bx1, u) * k, y = py + lerp(by, m.battlement[3] ?? by, u) * k + 2, sw = Math.sin(t * 1.2 + u * 5) * w * 0.08;
    ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w / 2 + sw, y + h); ctx.lineTo(x + sw, y + h - w * 0.45); ctx.lineTo(x - w / 2 + sw, y + h); ctx.fill();
    ctx.strokeStyle = c2; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = c2; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 2);
    ell(ctx, x + sw * 0.5, y + h * 0.4, w * 0.24, w * 0.24);
    if (night > 0.2) light(x, y + h * 0.5, k * 2.5, c2, night * 0.6);
  }
  // bunting between the two flag towers
  const [[fx0, fy0], [fx1, fy1]] = m.flagTops, ax = px + fx0 * k, ay = py + fy0 * k + k * 1.2, bxp = px + fx1 * k, byp = py + fy1 * k + k * 1.2;
  ctx.strokeStyle = alpha(PAL.ink, 0.4); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bxp) / 2, ay + k * 1.2, bxp, byp); ctx.stroke();
  for (let i = 1; i < 9; i++) {
    const u = i / 9, x = lerp(ax, bxp, u), y = lerp(ay, byp, u) + k * 2.4 * u * (1 - u), s = mx(2.5, k * 0.28);
    ctx.fillStyle = i % 2 ? c1 : c2; ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s * 1.6); ctx.fill();
  }
  if (night > 0.2) { light(px - k * 1.8, py - k * 2, k * 2.8, c2, night * 0.30); light(px + k * 1.8, py - k * 2, k * 2.8, c1, night * 0.30); }
}

// floating lotus lanterns on the duck pond
function waterway(add, light, t, night) {
  const cs = styleOf('waterway').map(col);
  for (let i = 0; i < 6; i++) {
    const a = t * 0.14 + i * 1.05;
    const x = 5.2 + Math.cos(a) * 2.1, z = -4.6 + Math.sin(a) * 0.78;
    if (!onScreenX(x, 4)) continue;
    add(x, z, (ctx) => {
      const p = Pc(x, z, 0), k = cam.ks, r = mx(2.2, k * 0.22);
      if (CRAFT) { cfLotus(ctx, p, r, cs, i, night, light, k); return; }
      ctx.fillStyle = PAL.moss; ell(ctx, p[0], p[1], r * 1.45, r * 0.75);
      ctx.fillStyle = cs[i % 2]; ell(ctx, p[0], p[1] - r * 0.55, r * 0.9, r * 0.85);
      ctx.fillStyle = cs[2]; ell(ctx, p[0], p[1] - r * 0.9, r * 0.45, r * 0.4);
      if (night > 0.12) light(p[0], p[1] - r * 0.7, k * 1.25, cs[0], 0.25 + night * 0.4, 0.65);
    }, -0.1);
  }
}

// gilded vine-wreathed promenade arches spanning the road
function archways(add, light, t, night) {
  const [c1, c2, c3] = styleOf('archways').map(col);
  for (const x of [15.5, 29.0, 41.5]) {
    if (!onScreenX(x, 6)) continue;
    const z = roadZ(x);
    add(x, z - 1.05, (ctx) => {
      const k = cam.ks, L = Pc(x, z - 1.15, 0), R = Pc(x, z + 1.15, 0);
      const h = mx(14, k * 2.4), mxX = (L[0] + R[0]) / 2, topY = Math.min(L[1], R[1]) - h;
      if (CRAFT) { cfArch(ctx, L, R, h, k, c1, c2, c3, night, light); return; }
      ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = mx(1.8, k * 0.15);
      ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.lineTo(L[0], topY + h * 0.25);
      ctx.quadraticCurveTo(mxX, topY - h * 0.2, R[0], topY + h * 0.25); ctx.lineTo(R[0], R[1]); ctx.stroke();
      for (let i = 0; i <= 6; i++) {
        const u = i / 6, qx = lerp(L[0], R[0], u), qy = lerp(topY + h * 0.25, topY + h * 0.25, u) - Math.sin(u * Math.PI) * h * 0.24;
        ctx.fillStyle = i % 2 ? c3 : c2; ell(ctx, qx, qy, mx(1.8, k * 0.18), mx(1.6, k * 0.15));
      }
      ctx.fillStyle = c1; ell(ctx, mxX, topY + h * 0.04, mx(2.2, k * 0.2), mx(2.2, k * 0.2));
      if (night > 0.2) light(mxX, topY + h * 0.1, k * 1.6, c1, night * 0.48);
    }, 0.2);
  }
}

// a round moon gate by the road just past the walls: the veil inside shimmers, brightest at night
function moongate(add, light, t, night) {
  const x = MOON_X, z = roadZ(x) + 2.2;
  if (!onScreenX(x, 6)) return;
  const [c1, c2] = styleOf('moongate').map(col);
  add(x, z, (ctx) => {
    const k = cam.ks, R = mx(11, k * 2.1), c = Pc(x, z, 0), cx = c[0], cy = c[1] - R - mx(2, k * 0.25);
    ctx.fillStyle = alpha(PAL.ink, 0.18); ell(ctx, cx, c[1], R * 1.20, R * 0.18);
    const plinth = mx(2, k * 0.25);
    ctx.fillStyle = PAL.stone2; ctx.beginPath();
    ctx.roundRect(cx - R * 1.15, c[1] - plinth, R * 2.3, plinth, plinth * 0.28); ctx.fill();
    // the veil
    const a = 0.3 + night * 0.5;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * 0.82, 0, TAU); ctx.clip();
    ctx.fillStyle = alpha(c2, a * 0.6); ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = alpha(i % 2 ? c1 : c2, a * 0.7); ell(ctx, cx + Math.sin(t * 0.6 + i * 1.6) * R * 0.4, cy + Math.cos(t * 0.5 + i * 2.1) * R * 0.35, R * 0.45, R * 0.3); }
    ctx.fillStyle = alpha('#ffffff', 0.5 + night * 0.4);
    for (let i = 0; i < 7; i++) { const tw = (Math.sin(t * 2 + i * 3.3) + 1) / 2; ctx.globalAlpha = tw; ctx.fillRect(cx + Math.cos(i * 2.4) * R * 0.55, cy + Math.sin(i * 1.7) * R * 0.5, 1.5, 1.5); }
    ctx.globalAlpha = 1; ctx.restore();
    // the ring of stones
    if (CRAFT) { cfMoonRing(ctx, cx, cy, R, k); ctx.fillStyle = c1; ell(ctx, cx, cy - R * 0.95, mx(2, k * 0.25), mx(2, k * 0.25)); light(cx, cy, R * 1.45, c1, 0.22 + night * 0.42); return; }
    const stone = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    stone.addColorStop(0, tint(PAL.stone, 0.46)); stone.addColorStop(0.51, PAL.stone);
    stone.addColorStop(1, shade(PAL.stone2, 0.36));
    ctx.strokeStyle = stone; ctx.lineWidth = mx(3, k * 0.42); ctx.beginPath(); ctx.arc(cx, cy, R * 0.92, 0, TAU); ctx.stroke();
    ctx.strokeStyle = alpha(shade(PAL.stone2, 0.32), 0.67); ctx.lineWidth = 0.8; ctx.beginPath();
    for (let i = 0; i < 14; i++) { const an = (i / 14) * TAU; ctx.moveTo(cx + Math.cos(an) * R * 0.83, cy + Math.sin(an) * R * 0.83); ctx.lineTo(cx + Math.cos(an) * R * 1.01, cy + Math.sin(an) * R * 1.01); }
    ctx.stroke();
    ctx.fillStyle = c1; ell(ctx, cx, cy - R * 0.95, mx(2, k * 0.25), mx(2, k * 0.25));
    light(cx, cy, R * 1.45, c1, 0.22 + night * 0.42);
  }, 0.2);
}

// while a work goes up: scaffolding, a builder at work and a pennant that rises with progress
function scaffold(add, hit, k, t) {
  const [x, z] = site(k), u = progress(k);
  if (!onScreenX(x, 6)) return;
  add(x, z, (ctx) => {
    const s = cam.ks, b = Pc(x, z, 0), w = mx(14, s * 2.2), h = mx(16, s * 2.6);
    ctx.strokeStyle = PAL.wood2; ctx.lineWidth = mx(1.5, s * 0.12); ctx.beginPath();
    ctx.moveTo(b[0] - w / 2, b[1]); ctx.lineTo(b[0] - w / 2, b[1] - h); ctx.moveTo(b[0] + w / 2, b[1]); ctx.lineTo(b[0] + w / 2, b[1] - h);
    ctx.moveTo(b[0] - w / 2, b[1] - h * 0.5); ctx.lineTo(b[0] + w / 2, b[1] - h * 0.5); ctx.moveTo(b[0] - w / 2, b[1] - h); ctx.lineTo(b[0] + w / 2, b[1] - h);
    ctx.moveTo(b[0] - w / 2, b[1]); ctx.lineTo(b[0] + w / 2, b[1] - h * 0.5); ctx.stroke();
    ctx.fillStyle = PAL.wood; ctx.fillRect(b[0] - w / 2 - 2, b[1] - h * 0.5 - 2, w + 4, 3);
    BUILDER.phase = t * 6; A.drawPerson(ctx, b[0] + w * 0.15, b[1] - h * 0.5 - 1, mx(7, s * 0.95), BUILDER, t);
    if ((t * 2.2) % 1 < 0.15) { ctx.fillStyle = '#fffbe8'; ctx.fillRect(b[0] - w * 0.1, b[1] - h * 0.5 - s * 0.9, 3, 3); }
    // the pennant climbs its pole as the work nears done
    const py = b[1] - h - mx(6, s) * 0.2 - u * mx(10, s * 1.4);
    ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(b[0] + w / 2, b[1] - h); ctx.lineTo(b[0] + w / 2, b[1] - h - mx(12, s * 1.7)); ctx.stroke();
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.moveTo(b[0] + w / 2, py); ctx.lineTo(b[0] + w / 2 + mx(6, s * 0.8), py + 2.5); ctx.lineTo(b[0] + w / 2, py + 5); ctx.fill();
    hit(b[0] - w / 2 - 3, b[1] - h - mx(12, s * 1.7), b[0] + w / 2 + 8, b[1] + 2, 'work', k, tr('wk.building', { name: tr('wk.' + k), n: minutesLeft(k) }));
  }, 0.4);
}

// the unveiling: bursts of light over the new work
function fireworks(add, light, k, T) {
  const [x, z] = site(k), cs = (k === 'road' ? ['gold', 'coral', 'teal'] : styleOf(k)).map(col);
  add(x, z, (ctx) => {
    const s = cam.ks, top = cam.view === 'top';
    for (let i = 0; i < 6; i++) {
      const t0 = i * 0.9, u = (T - t0) / 1.6;
      if (u < 0 || u > 1) continue;
      const c = Pc(x + (i % 3 - 1) * 3, z, (top ? 4 : 6.5) + (i % 2) * 1.2), r = mx(10, s * 2) * Math.sqrt(u), cc = cs[i % cs.length];
      ctx.fillStyle = alpha(cc, 1 - u);
      for (let j = 0; j < 14; j++) { const an = (j / 14) * TAU + i; ctx.fillRect(c[0] + Math.cos(an) * r - 1.5, c[1] + Math.sin(an) * r + u * u * 6 - 1.5, 3, 3); }
      if (u < 0.3) light(c[0], c[1], r * 2.5, cc, 1 - u * 3);
    }
  }, 2);
}
