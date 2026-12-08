// The machine, written in the world: readings you can see from across the room, even on the
// slimmest strip. Each reading has its own place and its own kind of motion, and three clear
// states (quiet / busy / straining) that change what happens, not only how much of it:
//  GPU   the forge: its fire stays in the hearth and brightens with load; the chimney gives a thin wisp when quiet,
//        steady smoke when busy, full rolling billows when straining (earlier versions: a chimney flame and sparks)
//  CPU   the sky over the Rift: a few white clouds, then wind and grey cloud, then a thunderstorm
//  RAM   four silos by the granary, a quarter each; brimming, they glow and sacks pile up
//  Disk  the mine rail: a parked cart, then carts on the move, then a racing train and a dust plume
//  Net   carrier doves around the castle: one, then a stream, then a flurry and a signal lamp
//  Procs the village hearths: one chimney per share of running programs; all of them, thick
// Hover any of them for its name in words. Everything eases, and the states have a little
// hysteresis so a reading on the edge does not flicker.
import { atm } from './atmos.js';
import { cam, P, Pc, onScreenX, ZMAX, topShoreZ } from './cam.js';
import { S, SITES, CORE_X, RIFT_X, roadZ, toast, siteAt, houseSpot, coreZ, mineYard } from './world.js';
import { tele } from './telemetry.js';
import * as A from './art.js';
import { PAL, H, alpha, mixHex, clamp, lerp, smooth, invLerp, TAU } from './util.js';
import { riftColors } from './rifts.js';
import { drawFire } from './fire.js';
import { RIG, OVERLOOK, WORKSHOP, LANTERN } from './artdir.js';
import { drawYardRails } from './perspective-mine.js';
import { t as tr } from './i18n.js';
import { roster } from './roster.js';
import { homeOf } from './pin-homes.js';

const V = { gpu: 0, cpu: 0, ram: 0.5, disk: 0, net: 0, procs: 0.3, last: 0, sparks: [], bolt: 0, boltX: 0, flash: 0,
  tier: { gpu: 0, cpu: 0, ram: 1, disk: 0, net: 0, procs: 0 } };
export const vitals = V;
export const VITAL_KEYS = ['gpu', 'cpu', 'ram', 'disk', 'net', 'procs'];
// thresholds per reading, tuned to an ordinary desktop: a typical day reads quiet or busy
// (RAM in the 50-70% range is normal; the network is busy from ~200 KB/s, straining from ~6 MB/s)
const TH = { gpu: [0.3, 0.64], cpu: [0.3, 0.64], disk: [0.3, 0.64], ram: [0.6, 0.86], net: [0.45, 0.78], procs: [0.35, 0.68] };
const T0 = performance.now();
function tierOf(k, v) {
  let n = V.tier[k];
  const th = TH[k];
  while (n < 2 && v > th[n] + 0.04) n++;
  while (n > 0 && v < th[n - 1] - 0.04) n--;
  if (n !== V.tier[k]) {
    V.tier[k] = n;
    // the first time a reading strains, the world says what it means (once, ever; not while waking up)
    if (n === 2 && S.seen && !S.seen['vt_' + k] && performance.now() - T0 > 30000) { S.seen['vt_' + k] = 1; toast(tr('vt.' + k + '.2'), 'info', tr('vt.' + k + '.h')); }
  }
  return n;
}
// running programs are read against this machine's own usual count (a slow average), so a
// desktop that always runs 400 processes reads quiet, and opening a lot more reads busy
let procBase = 0;
function procsLevel(n, dt) {
  // the first reading, or a jump no workload makes at once (the feed switching on), resets the usual
  if (!procBase || Math.abs(n - procBase) > 80) procBase = n;
  procBase += (n - procBase) * (1 - Math.exp(-dt / 1200));
  return invLerp(-25, 60, n - procBase);
}
export const vitalTier = (k) => V.tier[k];
export const vitalLabel = (k) => tr('vt.' + k + '.' + V.tier[k]);
function ease(dt) {
  const k = 1 - Math.exp(-dt * 1.6), s = tele.s;
  V.gpu = lerp(V.gpu, clamp(s.gpu), k); V.cpu = lerp(V.cpu, clamp(s.cpu), k); V.ram = lerp(V.ram, clamp(s.ram), k);
  V.disk = lerp(V.disk, clamp(s.disk * 1.15), k); V.net = lerp(V.net, clamp(s.net * 1.1), k); V.procs = lerp(V.procs, procsLevel(s.procs || 200, dt), k);
  for (const key of VITAL_KEYS) tierOf(key, V[key]);
}
const ell = (g, x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, TAU); g.fill(); };
const mx = (px, v) => Math.max(px, v);
const horizon = () => cam.groundY - ZMAX * cam.k * cam.depthF - 6;

export function collectVitals({ add, light, hit }, t, night) {
  const now = performance.now(), dt = Math.min(0.1, (now - (V.last || now)) / 1000); V.last = now;
  ease(dt);
  forge(add, light, hit, t, dt);
  storm(add, light, hit, t, dt, night);
  silos(add, light, hit, t);
  mine(add, light, hit, t, dt);
  doves(add, light, hit, t, night);
  hearths(add, light, hit, t, night);
  plaques(add, hit);
}
const tag = (hit, k, x0, y0, x1, y1) => hit && hit(x0, y0, x1, y1, 'vital', k, vitalLabel(k));

// ------------------------------------------------------------------ the places' readout plaques
// Every place that stands for a part of the machine wears a small signboard with its live number, tinted by the same three
// states as the world's own motion (quiet teal, busy gold, straining coral). It reads from across the room and says WHICH
// part of the machine this is; clicking it (like clicking the building) opens the Task Manager on that place. When a place
// changes state a ring ripples out from its board, so a change is seen even when the number is not being read. While the
// state is quiet the board is small and faded, so the scene stays clear.
const PLAQUES = [
  { k: 'cpu', abbr: 'CPU', at: () => siteAt('mill'), dx: 0, dz: 1.6 },
  { k: 'gpu', abbr: 'GPU', at: () => siteAt('forge'), dx: 0.2, dz: 1.7 },
  { k: 'ram', abbr: 'RAM', at: () => siteAt('granary'), dx: 0.5, dz: 1.6 },
  { k: 'disk', abbr: 'DISK', at: () => siteAt('mine'), dx: 0, dz: 1.7 },
  { k: 'net', abbr: 'NET', at: () => ({ x: CORE_X + 4.6, z: coreZ() + 2.4 }), dx: 0, dz: 0 },
];
const PL = {};   // per plaque: { tier, pulse }
const rate = (b) => (b >= 1048576 ? (b / 1048576).toFixed(b >= 10485760 ? 0 : 1) + ' MB/s' : Math.max(0, Math.round(b / 1024)) + ' KB/s');
function plaqueText(k) {
  const r = tele.raw;
  if (k === 'cpu') return Math.round(clamp(r.cpu) * 100) + '%';
  if (k === 'ram') return Math.round(clamp(r.ram) * 100) + '%';
  if (k === 'gpu') return tele.avail.gpu ? Math.round(clamp(r.gpu) * 100) + '%' : null;
  if (k === 'disk') return tele.avail.disk ? Math.round(clamp(r.disk) * 100) + '%' : null;
  return tele.avail.net ? rate(tele.netBps) : null;
}
// the busiest app for a place, from the probe's last few-second sample (nothing when the PC does not say)
function plaqueWho(k) {
  if (tele.mode !== 'live') return '';
  const nice = (n) => String(n).replace(/^./, (c) => c.toUpperCase()).slice(0, 14);
  // the process helper's apps (grouped, refreshed every few seconds) answer best; the probe's own short list covers the rest
  if (roster.live && (k === 'cpu' || k === 'ram')) {
    let best = null;
    for (const g of roster.groups) if (!best || (k === 'cpu' ? g.cpu > best.cpu : g.mem > best.mem)) best = g;
    return best && (k === 'ram' || best.cpu >= 1) ? nice(best.app) : '';
  }
  const tp = tele.top;
  if (!tp) return '';
  const e = k === 'cpu' ? tp.cpu?.[0] : k === 'ram' ? tp.ram?.[0] : k === 'gpu' ? (tp.gpuList?.[0] || tp.gpu) : k === 'disk' ? tp.ioList?.[0] : null;
  if (!e) return '';
  const row = e[2] && roster.live ? roster.rows.find((r) => r.pid === e[2]) : null;
  const g = row && roster.byKey.get(row.gkey);
  return nice(g ? g.app : e[0]);
}
function plaques(add, hit) {
  for (const pl of PLAQUES) {
    const site = pl.at(), x = site.x + pl.dx, z = site.z - pl.dz;   // in front of the building = nearer the viewer = smaller z
    const tier = V.tier[pl.k === 'net' ? 'net' : pl.k], st = PL[pl.k] || (PL[pl.k] = { tier, pulse: 0 });
    if (st.tier !== tier) { st.tier = tier; st.pulse = 1; }
    st.pulse = Math.max(0, st.pulse - atm.dt / 1.7);
    if (!onScreenX(x, 4)) continue;
    add(x, z, (ctx) => {
      const k = cam.ks, text = plaqueText(pl.k), ok = text != null;
      const col = !ok ? PAL.stone2 : tier === 2 ? PAL.coral : tier === 1 ? PAL.gold : PAL.teal;
      const fs = Math.round(clamp(k * 0.42, 10, 17)), q = Pc(x, z, 0), quiet = tier === 0 && !st.pulse;
      const who = ok && tier > 0 && k >= 22 ? plaqueWho(pl.k) : '';
      ctx.save();
      ctx.font = `700 ${fs}px system-ui, "Segoe UI", sans-serif`;
      const wa = ctx.measureText(pl.abbr).width, wv = ctx.measureText(ok ? text : 'n/a').width;
      ctx.font = `600 ${Math.round(fs * 0.82)}px system-ui, "Segoe UI", sans-serif`;
      const ww = who ? ctx.measureText(who).width : 0;
      const pad = fs * 0.5, gap = fs * 0.45;
      const w = Math.max(pad * 2 + wa + gap + wv, who ? pad * 2 + ww : 0), h = fs * 1.55 + (who ? fs * 1.0 : 0);
      const post = Math.max(3, k * 0.28), bx = q[0] - w / 2, by = q[1] - post - h;
      ctx.globalAlpha = quiet ? 0.78 : 1;
      // a ripple from the board when the state changes
      if (st.pulse > 0) { ctx.strokeStyle = alpha(col, st.pulse * 0.7); ctx.lineWidth = Math.max(1.5, fs * 0.22); ctx.beginPath(); const rr = (1 - st.pulse) * k * 3.2 + w * 0.5; ctx.ellipse(q[0], by + h / 2, rr, rr * 0.55, 0, 0, TAU); ctx.stroke(); }
      // the stake and a soft ground shadow
      ctx.fillStyle = alpha(PAL.ink, 0.16); ctx.beginPath(); ctx.ellipse(q[0], q[1], w * 0.32, Math.max(1.5, fs * 0.22), 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = alpha(mixHex(PAL.woodDark, PAL.ink, 0.25), 0.9); ctx.lineWidth = Math.max(1.5, fs * 0.2); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0], by + h); ctx.stroke();
      // the board
      const pulse = 1 + st.pulse * 0.06 * Math.sin(st.pulse * 12);
      ctx.translate(q[0], by + h / 2); ctx.scale(pulse, pulse); ctx.translate(-q[0], -(by + h / 2));
      ctx.fillStyle = alpha(mixHex(PAL.cream, col, tier === 0 ? 0.12 : 0.26), 0.96);
      ctx.strokeStyle = alpha(mixHex(col, PAL.ink, 0.25), 0.95); ctx.lineWidth = Math.max(1.2, fs * 0.13);
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, fs * 0.5); else ctx.rect(bx, by, w, h); ctx.fill(); ctx.stroke();
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      const ly = by + (who ? fs * 0.95 : h / 2);
      ctx.font = `700 ${fs}px system-ui, "Segoe UI", sans-serif`;
      ctx.fillStyle = alpha(mixHex(col, PAL.ink, 0.55), 0.95); ctx.fillText(pl.abbr, bx + pad, ly);
      ctx.fillStyle = PAL.ink; ctx.fillText(ok ? text : 'n/a', bx + pad + wa + gap, ly);
      if (who) { ctx.font = `600 ${Math.round(fs * 0.82)}px system-ui, "Segoe UI", sans-serif`; ctx.fillStyle = alpha(PAL.ink, 0.78); ctx.fillText(who, bx + pad, by + h - fs * 0.78); }
      ctx.restore();
      hit && hit(bx, by, bx + w, q[1], 'vital', pl.k, `${pl.abbr} ${ok ? text : 'n/a'}`);
    }, 0.9);
  }
}

// ------------------------------------------------------------------ GPU: the forge
function forge(add, light, hit, t, dt) {
  if (cam.perspective || WORKSHOP) return forgeSmoke(add, hit);
  const f = siteAt('forge'), g = smooth(clamp(V.gpu)), tier = V.tier.gpu, s0 = A.forgeSprite();
  const cx = f.x + s0.meta.chimney[0], cy = -s0.meta.chimney[1];
  const rate = tier === 0 ? 0 : tier === 1 ? 10 + g * 30 : 60 + g * 80;
  V.sAcc = (V.sAcc || 0) + rate * dt;
  while (V.sAcc > 1 && V.sparks.length < 110) { V.sAcc -= 1; V.sparks.push({ x: cx, y: cy + 0.3, vx: (Math.random() - 0.5) * (tier === 2 ? 4 : 2.4), vy: 2 + Math.random() * 3.5 * (0.5 + g), life: 0.8 + Math.random() * 0.8, t: 0 }); }
  V.sparks = V.sparks.filter((p) => (p.t += dt) < p.life);
  for (const p of V.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 4.5 * dt; }
  if (!onScreenX(f.x, 6)) return;
  add(f.x, f.z, (ctx) => {
    const k = cam.ks, top = cam.view === 'top', [bx, by] = P(cx, f.z, cy);
    const H = tier === 0 ? 0 : (tier === 1 ? 1.1 + g * 2 : 2.6 + g * 3.4) * k * (top ? 0.6 : 1);
    if (tier === 0) {
      // quiet: a lazy soft smoke puff and a dull ember in the door
      const sc = mixHex(PAL.stone2, PAL.cream, 0.35);
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.042 + i / 3) % 1;
        const a = Math.sin(u * Math.PI) * 0.36;
        A.drawPuff(ctx, bx + u * k * 0.75 + Math.sin(t * 0.3 + i) * k * 0.1, by - u * k * 1.75, mx(3, k * (0.28 + u * 0.4)), mx(2.4, k * (0.22 + u * 0.3)), sc, a);
      }
      light(bx, by, k * 1.4, PAL.ember, 0.25);
    } else {
      if (tier === 2) {
        // straining: heat shimmer and a ring of glow on the ground
        ctx.strokeStyle = alpha('#fff4e0', RIG ? 0.22 : 0.45); ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let j = 0; j <= 8; j++) { const y = by - H - j * k * 0.3; ctx.lineTo(bx + Math.sin(t * 6 + j + i * 2) * k * 0.2 + (i - 1) * k * 0.3, y); } ctx.stroke(); }
        const gq = Pc(f.x, f.z + 0.2, 0); light(gq[0], gq[1], k * 2.8, PAL.coral, 0.34, 0.55);
      }
      const wk = tier === 1 ? 0.75 : 1.15;
      if (RIG) {
        // Living Ink: the same living fire as the hearth, roaring out of the chimney pot, with dark smoke riding it
        const sm = mixHex(PAL.stoneDark, PAL.ink, 0.35);
        for (let i = 0; i < 3; i++) {
          const u = (atm.t * (0.3 + g * 0.3) + i / 3) % 1;
          A.drawPuff(ctx, bx + u * k * 0.9 + Math.sin(atm.t * 0.5 + i) * k * 0.15, by - H * 0.9 - u * k * 2.2, mx(3, k * (0.3 + u * 0.5)), mx(2.4, k * (0.24 + u * 0.36)), sm, Math.sin(u * Math.PI) * 0.4);
        }
        drawFire(ctx, bx, by + k * 0.05, Math.max(mx(2.2, k * 0.42 * wk), H * 0.2), H * 0.85, { tongues: 3, t: atm.t, heat: 0.4 + g * 0.6, seed: 7.7, wind: 0.35, ink: Math.max(0.7, Math.min(1.5, k * 0.08)) });
      } else
      for (const [col, w, hk] of [[alpha(PAL.ember, 0.55), 0.95 * wk, 1.12], [PAL.ember, 0.66 * wk, 1], [PAL.emberHot, 0.42 * wk, 0.78], ['#fffbe8', 0.2 * wk, 0.5]]) {
        const ww = mx(1.5, k * w);
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(bx - ww, by);
        for (let i = 1; i <= 6; i++) { const u = i / 6; ctx.lineTo(bx - ww * (1 - u) + Math.sin(t * 13 + i * 1.7) * k * 0.1 * u, by - H * hk * u); }
        for (let i = 6; i >= 1; i--) { const u = i / 6; ctx.lineTo(bx + ww * (1 - u) + Math.sin(t * 11 + i * 2.3) * k * 0.1 * u, by - H * hk * u * 0.96); }
        ctx.lineTo(bx + ww, by); ctx.fill();
      }
      light(bx, by - H * 0.4, k * (1.8 + g * 2.6), PAL.ember, 0.34 + g * 0.32);
      light(bx, by - H, k * (1.0 + g * 1.4), PAL.emberHot, 0.22 + g * 0.28);
    }
    ctx.fillStyle = PAL.emberHot;
    const sp = mx(2, k * 0.3);
    for (const p of V.sparks) { const q = P(p.x, f.z, p.y), a = 1 - p.t / p.life; ctx.globalAlpha = a; ctx.fillRect(q[0] - sp / 2, q[1] - sp / 2, sp, sp); }
    ctx.globalAlpha = 1;
    // the anvil rings faster as the load rises: a white flash at the door on each strike
    const beat = (t * (0.8 + g * 3.5)) % 1;
    if (tier > 0 && beat < 0.12) { const d = Pc(f.x + 1.05, f.z + 0.3, 0.7); ctx.fillStyle = alpha('#fffbe8', (1 - beat / 0.12) * 0.9); ell(ctx, d[0], d[1], mx(2.5, k * 0.35), mx(2.5, k * 0.35)); light(d[0], d[1], k * 2.2, PAL.emberHot, 0.8); }
    tag(hit, 'gpu', bx - Math.max(4, k * 0.5), by - Math.max(H, k * 2), bx + Math.max(4, k * 0.5), by);
  }, 0.05);
}

// Workshop Ink: every flame stays in the hearth (render.js forgeHearth brightens it with the load). The chimney only
// smokes: the load sets how often a puff leaves the pot, how big it grows and how far it climbs, continuously, so a
// light wisp at rest thickens into rolling billows at full tilt. Puffs rise, drift with the wind, spread and fade.
const SMOKE_MAX = 16;
function forgeSmoke(add, hit) {
  const f = siteAt('forge'), g = smooth(clamp(V.gpu)), s0 = A.forgeSprite();
  const cx = f.x + s0.meta.chimney[0], cy = -s0.meta.chimney[1];
  const sm = (V.smoke ||= []);
  // one puff every 2.6 s at rest, every 0.35 s flat out; each lives 5–8 s on the sky's own clock
  V.smokeAcc = (V.smokeAcc || 0) + atm.dt * lerp(0.38, 2.9, g);
  while (V.smokeAcc > 1) {
    V.smokeAcc -= 1;
    if (sm.length >= SMOKE_MAX) sm.shift();
    sm.push({ t: 0, life: lerp(5.2, 7.8, Math.random()), size: lerp(0.24, 0.9, g) * (0.85 + Math.random() * 0.3), w: Math.random() * TAU, rise: lerp(0.32, 0.6, g) });
  }
  for (const p of sm) p.t += atm.dt;
  while (sm.length && sm[0].t >= sm[0].life) sm.shift();
  if (!onScreenX(f.x, 6)) return;
  add(f.x, f.z, (ctx) => {
    const k = cam.ks, top = cam.view === 'top';
    const [px, py] = s0.meta.projected ? Pc(f.x, f.z) : Pc(cx, f.z, cy);
    const [bx, by] = s0.meta.projected ? [px + s0.meta.chimney[0] * k, py + s0.meta.chimney[1] * k] : [px, py];
    // a billow is drawn like the rest of the town: a lit body, its own shade on the underside away from the sun, and a
    // faint palette-charcoal rim, so even a single wisp reads against the light roofs and the road behind the forge
    const lit = mixHex(PAL.stone2, PAL.cream, 0.62), shadeC = mixHex(mixHex(PAL.stone2, PAL.lavender, 0.45), PAL.ink, 0.12);
    const rim = mixHex(PAL.ink, PAL.lavender, 0.35), lift = top ? 0.55 : 1, lw = Math.max(0.8, k * 0.028);
    let topY = by;
    for (const p of sm) {
      const u = p.t / p.life, a = Math.min(1, u / 0.1) * (1 - u) ** 1.2 * lerp(0.62, 0.88, g);
      const x = bx + (u * 1.6 + Math.sin(p.w + p.t * 0.7) * 0.18 * u) * k, y = by - (0.15 + p.rise * p.t) * k * lift;
      const r = Math.max(2, k * p.size * (0.3 + u * 1.05));
      // two or three lobes as it grows (a wisp is one), turning slowly
      const lobes = u < 0.25 || p.size < 0.45 ? [[0, 0, 1]] : [[0, 0, 1], [Math.cos(p.w) * 0.62, -0.22, 0.68], [Math.cos(p.w + 2.4) * 0.6, -0.05, 0.6]];
      ctx.save(); ctx.globalAlpha = a;
      for (const [ox, oy, rs] of lobes) { ctx.fillStyle = shadeC; ctx.beginPath(); ctx.arc(x + ox * r + r * rs * 0.1, y + oy * r + r * rs * 0.14, r * rs, 0, TAU); ctx.fill(); }
      for (const [ox, oy, rs] of lobes) { ctx.fillStyle = lit; ctx.beginPath(); ctx.arc(x + ox * r - r * rs * 0.07, y + oy * r - r * rs * 0.1, r * rs * 0.84, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = a * 0.4; ctx.strokeStyle = rim; ctx.lineWidth = lw;
      for (const [ox, oy, rs] of lobes) { ctx.beginPath(); ctx.arc(x + ox * r + r * rs * 0.02, y + oy * r + r * rs * 0.02, r * rs * 1.02, Math.PI * 0.05, Math.PI * 1.05); ctx.stroke(); }
      ctx.restore();
      topY = Math.min(topY, y - r * 1.4);
    }
    tag(hit, 'gpu', bx - mx(6, k * 0.8), Math.min(by - k * 1.2, topY), bx + mx(8, k * 1.6), by);
  }, 0.05);
}

// ------------------------------------------------------------------ CPU: the sky over the Rift
const CLOUDS = Array.from({ length: 14 }, (_, i) => ({ u: ((i * 0.618) % 1), y: ((i * 0.37) % 1), s: 0.7 + ((i * 0.53) % 1) * 0.6 }));
// a soft painted cloud: a flat shaded base, three billows, a lit crown (opaque, so overlaps stay clean)
function cloud(ctx, x, y, r, body, belly, rim) {
  if (OVERLOOK) {
    A.drawPuff(ctx, x, y + r * 0.16, r * 1.15, r * 0.48, belly, 0.72);
    A.drawPuff(ctx, x - r * 0.46, y - r * 0.04, r * 0.71, r * 0.48, body, 0.82);
    A.drawPuff(ctx, x + r * 0.48, y - r * 0.02, r * 0.72, r * 0.48, body, 0.78);
    A.drawPuff(ctx, x - r * 0.07, y - r * 0.23, r * 0.75, r * 0.62, body, 0.91);
    A.drawPuff(ctx, x - r * 0.27, y - r * 0.31, r * 0.58, r * 0.38, rim, 0.42);
    return;
  }
  ctx.fillStyle = belly; ell(ctx, x, y + r * 0.22, r * 1.02, r * 0.3);
  ctx.fillStyle = body; ell(ctx, x, y + r * 0.08, r * 0.98, r * 0.3); ell(ctx, x - r * 0.5, y - r * 0.02, r * 0.5, r * 0.36); ell(ctx, x + r * 0.48, y, r * 0.55, r * 0.34); ell(ctx, x - r * 0.02, y - r * 0.2, r * 0.6, r * 0.48);
  ctx.fillStyle = rim; ell(ctx, x - r * 0.12, y - r * 0.42, r * 0.34, r * 0.16);
}
function storm(add, light, hit, _t, dt, night) {
  const t = atm.t;   // weather moves in real time, not game time
  const c = smooth(clamp(V.cpu)), tier = V.tier.cpu, col = riftColors();
  // the clouds' drift is integrated: a change in CPU load changes their pace, never their place
  V.cu = (V.cu || 0) + atm.dt * (0.0003 + c * 0.001);
  V.bolt = Math.max(0, V.bolt - dt * 2.6); V.flash = Math.max(0, V.flash - dt * 4);
  if (tier === 2 && Math.random() < dt * (0.25 + (V.cpu - 0.6) * 1.6)) { V.bolt = 1; V.flash = 1; V.boltX = Math.random(); V.boltSeed = Math.random() * 99; }
  add(RIFT_X, 7, (ctx) => {
    const k = cam.ks, top = cam.view === 'top', W = cam.W;
    // where the weather sits: across the sky above the Rift end (side), or across the strip at the Rift end (top)
    const n = tier === 0 ? 3 : tier === 1 ? 7 : 9;
    let body = tier === 0 ? '#fbf8f4' : tier === 1 ? mixHex(PAL.mist, PAL.stone2, 0.6) : mixHex(PAL.gloom, PAL.gloom2, 0.6);
    let belly = tier === 0 ? mixHex(PAL.mist, '#ffffff', 0.3) : tier === 1 ? mixHex(PAL.stone2, PAL.stoneDark, 0.5) : mixHex(PAL.ink, '#2c2436', 0.45);
    let rim = tier === 0 ? '#ffffff' : tier === 1 ? mixHex(PAL.mist, '#ffffff', 0.5) : mixHex(PAL.gloom, col.a, 0.35);
    if (OVERLOOK) {
      body = tier === 0 ? H(body) : mixHex(body, PAL.mist, tier === 2 ? 0.56 : 0.26);
      belly = mixHex(body, PAL.lavender, tier === 2 ? 0.42 : 0.32);
      rim = mixHex(body, H('#fff6ed'), 0.44);
    }
    let x0, x1, y0, y1;
    if (!top) { const hy = horizon(); x0 = P(lerp(86, 56, c), 0, 0)[0]; x1 = W + 20; y0 = 6; y1 = Math.max(18, hy * (tier === 2 ? 0.55 : 0.4)); }
    else { const ry = P(RIFT_X, 0, 0)[1]; x0 = -10; x1 = W + 10; y0 = Math.max(4, ry - k * 9); y1 = ry - k * (tier === 2 ? 2 : 4); }
    const r0 = mx(top ? 11 : 13, k * (OVERLOOK ? 1.26 : 1.6)) * (tier === 2 ? 1.25 : 1);
    if (OVERLOOK && (x0 >= W + r0 || (top && y1 < -r0))) return;
    if (tier === 2) {
      // straining: one heavy thunderhead deck over the whole Rift end, its shadow on the land below
      const edge = (x) => y1 * 0.8 + Math.sin(x * 0.03 + t * 0.12) * 5 + Math.sin(x * 0.011 - t * 0.07) * 7;
      const sh = top ? ctx.createLinearGradient(0, y1 + k * 10, 0, 0) : ctx.createLinearGradient(x0, 0, x0 + 160, 0);
      sh.addColorStop(0, alpha(PAL.ink, 0)); sh.addColorStop(1, alpha(PAL.ink, 0.11));
      ctx.fillStyle = sh; ctx.fillRect(x0, 0, x1 - x0, top ? y1 + k * 10 : cam.H);
      if (OVERLOOK) {
        // The rim of the storm is a haze bank with feathered billows.
        for (let x = Math.max(x0 + r0 * 0.58, -r0); x < x1 + r0; x += r0 * 1.37) {
          const a = clamp((x - x0) / (r0 * 2.3));
          A.drawPuff(ctx, x, edge(x) - r0 * 0.65, r0 * 1.45, r0 * 1.38, body, a * 0.78);
          A.drawPuff(ctx, x - r0 * 0.22, edge(x) - r0 * 0.24, r0 * 1.24, r0 * 0.72, belly, a * 0.57);
        }
      } else {
        ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(x0 + 40, -4); ctx.lineTo(x1, -4);
        for (let x = x1; x >= x0 + 40; x -= 20) ctx.lineTo(x, edge(x));
        ctx.quadraticCurveTo(x0, edge(x0) * 0.7, x0 + 40, -4); ctx.fill();
        ctx.fillStyle = belly;
        for (let x = x0 + 30; x < x1; x += r0 * 1.1) ell(ctx, x + Math.sin(x) * 6, edge(x) - 2, r0 * 0.75, r0 * 0.32);
      }
    }
    for (let i = 0; i < n; i++) {
      const cl = CLOUDS[i], u = (cl.u + V.cu) % 1;
      const x = lerp(x0, x1, u), y = lerp(y0, y1, cl.y) - (tier === 2 ? r0 * 0.3 : 0), r = r0 * cl.s;
      cloud(ctx, x, y, r, body, belly, rim);
    }
    // straining: rain curtains under the thunderhead and lightning down to the field
    if (tier === 2) {
      ctx.strokeStyle = alpha(PAL.mist, 0.6); ctx.lineWidth = 1.3;
      const gy = top ? y1 + k * 6 : cam.groundY;
      ctx.beginPath();
      for (let i = 0; i < 46; i++) { const x = lerp(x0, x1, (i * 0.137 + t * 0.004) % 1), y = lerp(y1, gy, ((t * 0.9 + i * 0.29) % 1)); ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 8); }
      ctx.stroke();
      if (V.flash > 0) {
        const flash = alpha(OVERLOOK ? H('#efe8ff') : '#efe8ff', V.flash * 0.16);
        if (OVERLOOK && !top) {
          const glow = ctx.createLinearGradient(x0, 0, x1, 0);
          glow.addColorStop(0, alpha(H('#efe8ff'), 0)); glow.addColorStop(0.55, flash); ctx.fillStyle = glow;
        } else ctx.fillStyle = flash;
        ctx.fillRect(x0, 0, x1 - x0, top ? y1 + k * 8 : cam.H);
      }
      if (V.bolt > 0) {
        const bx = lerp(x0 + 40, x1 - 40, V.boltX), by = lerp(y0, y1, 0.7), g = top ? [bx + 20, y1 + k * 6] : [bx + 15, cam.groundY - 4];
        ctx.strokeStyle = alpha('#fffbe8', V.bolt); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(bx, by);
        for (let i = 1; i <= 6; i++) ctx.lineTo(lerp(bx, g[0], i / 6) + (i < 6 ? Math.sin(V.boltSeed + i * 7) * 7 : 0), lerp(by, g[1], i / 6));
        ctx.stroke(); light(g[0], g[1], k * 3.8, '#e6dcff', V.bolt * 0.65);
      }
      // the Rift's own colour glows inside the storm
      light(lerp(x0, x1, 0.7), lerp(y0, y1, 0.6), k * 3.6, col.a, 0.28 + Math.sin(t * 3) * 0.08);
    }
    tag(hit, 'cpu', x0, y0 - 6, x1, y1 + r0 * 0.5);
  }, 0.4);
  // busy and up: wind streaks cross the whole strip (the windmill races with them)
  if (tier > 0) add(-50, -9, (ctx) => {
    ctx.lineWidth = 1.5;
    const n = tier === 2 ? 9 : 5, W = cam.W, H = cam.H, top = cam.view === 'top', span = top ? H : W;
    for (let i = 0; i < n; i++) {
      // each gust lives for several seconds: it eases in, glides calmly, and fades before reaching the far side
      const life = 7.5 + (i % 3) * 2.2, ph = (t / life + i * 0.37) % 1, a = Math.sin(ph * Math.PI) ** 2;
      const start = ((i * 0.61 + Math.floor(t / life + i * 0.37) * 0.29) % 1) * span * 0.8, L = 50 + (i % 3) * 30;
      const p0 = start + ph * span * (0.1 + c * 0.07);
      ctx.strokeStyle = alpha('#ffffff', a * (tier === 2 ? 0.36 : 0.24)); ctx.beginPath();
      if (top) { const x = W * ((i * 0.37) % 1); ctx.moveTo(x, p0); ctx.quadraticCurveTo(x + 4, p0 + L / 2, x, p0 + L); }
      else { const y = H * (0.12 + ((i * 0.29) % 0.6)); ctx.moveTo(p0, y); ctx.quadraticCurveTo(p0 + L / 2, y - 4, p0 + L, y); ctx.arc(p0 + L, y - 3, 3, Math.PI / 2, -Math.PI, true); }
      ctx.stroke();
    }
  }, 1e6);
}

// ------------------------------------------------------------------ RAM: four silos by the granary
function siloSpots() {
  const g = siteAt('granary');
  return [0, 1, 2, 3].map((i) => {
    const x = g.x + 1.95 + i * 0.62;
    let z = g.z + 0.3;
    if (S.loc !== 'vale') z = Math.min(z, topShoreZ(x) - 0.55);
    return [x, z];
  });
}
function silos(add, light, hit, t) {
  const r = clamp(V.ram), tier = V.tier.ram, hot = tier === 2;
  const spots = siloSpots();
  if (!onScreenX(spots[0][0], 8)) return;
  const [ax, az] = spots[0];
  add(ax, az + 0.3, (ctx) => {
    const k = cam.ks, top = cam.view === 'top';
    const w = mx(7, k * 0.95), h = mx(top ? 16 : 26, k * (top ? 2.2 : 3.3));
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
    spots.forEach(([x, z], i) => {
      const q = Pc(x, z, 0), X = q[0] - w / 2, Y = q[1] - h, f = clamp(r * 4 - i);
      bx0 = Math.min(bx0, X); by0 = Math.min(by0, Y - w * 0.5); bx1 = Math.max(bx1, X + w); by1 = Math.max(by1, q[1]);
      if (LANTERN && cam.perspective) {
        // Lantern Ink: a round glass-and-timber silo that stands on the ground, lit from the left, with a conical cap
        const R = w * 0.5, ry = R * 0.8, top = q[1] - h, cap = top - w * 0.95;
        ctx.fillStyle = alpha('#3b2e45', 0.2); ell(ctx, q[0] + R * 0.95, q[1] - ry * 0.05, R * 1.3, ry * 0.85);
        const bodyPath = () => { ctx.beginPath(); ctx.moveTo(q[0] - R, top); ctx.lineTo(q[0] - R, q[1]); ctx.ellipse(q[0], q[1], R, ry, 0, Math.PI, 0, true); ctx.lineTo(q[0] + R, top); ctx.ellipse(q[0], top, R, ry, 0, 0, Math.PI); ctx.closePath(); };
        bodyPath(); const gl = ctx.createLinearGradient(q[0] - R, 0, q[0] + R, 0); const glass = mixHex(PAL.sky, PAL.cream, 0.35);
        gl.addColorStop(0, mixHex(glass, '#ffffff', 0.35)); gl.addColorStop(0.55, glass); gl.addColorStop(1, mixHex(glass, PAL.ink, 0.3)); ctx.fillStyle = gl; ctx.fill();
        ctx.save(); bodyPath(); ctx.clip();
        if (f > 0) {
          const lv = h * f, gy = q[1] - lv + (f < 1 ? Math.sin(t * 2 + i) * 0.8 : 0), gc = hot ? mixHex(PAL.wheat, PAL.coral, 0.55) : PAL.wheat;
          const gg = ctx.createLinearGradient(q[0] - R, 0, q[0] + R, 0); gg.addColorStop(0, mixHex(gc, '#ffffff', 0.18)); gg.addColorStop(1, mixHex(gc, PAL.ink, 0.25));
          ctx.fillStyle = gg; ctx.fillRect(q[0] - R, gy, w, lv + ry); ctx.fillStyle = alpha(PAL.wheatHead, 0.9); ell(ctx, q[0], gy, R, ry);
        }
        ctx.fillStyle = alpha('#ffffff', 0.3); ctx.fillRect(q[0] - R * 0.68, top, Math.max(1, R * 0.22), h);
        ctx.restore();
        ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1.6; for (let j = 1; j < 3; j++) { ctx.beginPath(); ctx.ellipse(q[0], q[1] - (h * j) / 3, R, ry, 0, 0, Math.PI); ctx.stroke(); }
        bodyPath(); ctx.strokeStyle = alpha(PAL.ink, 0.5); ctx.lineWidth = 1; ctx.stroke();
        const capCol = f >= 1 ? (hot ? PAL.coral : PAL.roofRed) : PAL.roofBlue, cg = ctx.createLinearGradient(q[0] - R - 2, 0, q[0] + R + 2, 0);
        cg.addColorStop(0, mixHex(capCol, '#ffffff', 0.22)); cg.addColorStop(0.5, capCol); cg.addColorStop(1, mixHex(capCol, PAL.ink, 0.32));
        ctx.beginPath(); ctx.moveTo(q[0] - R - 2, top); ctx.lineTo(q[0], cap); ctx.lineTo(q[0] + R + 2, top); ctx.ellipse(q[0], top, R + 2, ry + 1, 0, 0, Math.PI); ctx.closePath();
        ctx.fillStyle = cg; ctx.fill(); ctx.strokeStyle = alpha(PAL.ink, 0.5); ctx.stroke();
        if (hot && f >= 1) light(q[0], Y + h * 0.4, k * 2.6, PAL.coral, 0.7);
        return;
      }
      ctx.fillStyle = alpha('#3b2e45', 0.18); ell(ctx, q[0] + 1, q[1], w * 0.8, w * 0.22);
      // the tube: dark glass, subtle cylindrical sheen, wooden frame, grain level, conical cap
      ctx.fillStyle = PAL.woodDark; ctx.fillRect(X - 1, Y - 1, w + 2, h + 1);
      ctx.fillStyle = mixHex(PAL.sky, PAL.cream, 0.35); ctx.fillRect(X, Y, w, h);
      ctx.fillStyle = alpha(PAL.ink, 0.1); ctx.fillRect(X + w * 0.68, Y, w * 0.32, h);
      if (f > 0) {
        const lv = h * f, gy = Y + h - lv, gc = hot ? mixHex(PAL.wheat, PAL.coral, 0.55) : PAL.wheat;
        ctx.fillStyle = gc; ctx.fillRect(X, gy + (f < 1 ? Math.sin(t * 2 + i) * 0.8 : 0), w, lv);
        ctx.fillStyle = alpha(PAL.wheatHead, 0.9); ctx.fillRect(X, gy, w, Math.max(1, h * 0.05));
      }
      ctx.fillStyle = alpha('#ffffff', 0.34); ctx.fillRect(X + w * 0.14, Y + 2, Math.max(1, w * 0.16), h - 4);
      ctx.fillStyle = PAL.wood; for (let j = 1; j < 3; j++) ctx.fillRect(X - 1, Y + (h * j) / 3, w + 2, 1.5);
      ctx.fillStyle = f >= 1 ? (hot ? PAL.coral : PAL.roofRed) : PAL.roofBlue;
      ctx.beginPath(); ctx.moveTo(X - 2, Y); ctx.lineTo(q[0], Y - w * 0.75); ctx.lineTo(X + w + 2, Y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = alpha(PAL.ink, 0.35); ctx.lineWidth = 1; ctx.stroke();
      if (hot && f >= 1) light(q[0], Y + h * 0.4, k * 2.6, PAL.coral, 0.7);
    });
    // brimming: grain pours from the last silo and sacks pile up at its foot
    if (hot) {
      const [x, z] = spots[3], q = Pc(x, z, 0), X = q[0] + w / 2, Y = q[1] - h;
      ctx.fillStyle = mixHex(PAL.wheat, PAL.coral, 0.4);
      for (let i = 0; i < 8; i++) { const u = (t * 0.7 + i / 8) % 1; ctx.fillRect(X + 1 + u * 3, Y + u * h, 2, 2); }
      for (let i = 0; i < 5; i++) { const sx = q[0] + w * 0.6 + (i % 3) * w * 0.7, sy = q[1] - Math.floor(i / 3) * w * 0.55; ctx.fillStyle = PAL.plaster2; ell(ctx, sx, sy - w * 0.3, w * 0.42, w * 0.34); ctx.strokeStyle = alpha(PAL.wood2, 0.7); ctx.lineWidth = 1; ctx.stroke(); }
    }
    tag(hit, 'ram', bx0 - 2, by0, bx1 + (hot ? w * 2.4 : 2), by1 + 2);
  }, 0.1);
}

// ------------------------------------------------------------------ Disk: the mine rail
// The mine yard on the ground (ground pass, under everything that stands): a trodden earth apron, a loop of track on
// gravel and sleepers from the mine mouth round to a timber tipple at the stockpile, and a short spur into the tunnel.
// The carts that run on it are drawn and moved elsewhere (render.js, world.js updateCarts); this is the track they use.
export function drawMineYard(ctx) {
  const y = mineYard();
  if (!onScreenX(y.box.x0, 4) && !onScreenX(y.box.x1, 4)) return;
  const k = cam.ks, N = 48, sp = [];
  for (let i = 0; i < N; i++) { const q = y.at(i / N), p = Pc(q[0], q[1], 0); sp.push(p); }
  const gauge = mx(2.2, k * 0.2);
  // screen-space normals, so the two rails stay parallel however the loop is foreshortened
  const nrm = sp.map((p, i) => { const a = sp[(i + N - 1) % N], b = sp[(i + 1) % N], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
  const ring = (off, dy = 0) => { ctx.beginPath(); sp.forEach((p, i) => { const x = p[0] + nrm[i][0] * off, yy = p[1] + nrm[i][1] * off + dy; if (i) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); }); ctx.closePath(); };
  const mouth = Pc(y.mouth[0], y.mouth[1], 0), spur = Pc(y.spur[0], y.spur[1], 0), L = Pc(y.tipple[0], y.tipple[1], 0), pile = Pc(y.pile.x, y.pile.z, 0);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // the trodden apron: the yard reads as one worked patch of ground, not a line laid over the grass
  const cx = sp.reduce((s0, p) => s0 + p[0], 0) / N, cy = sp.reduce((s0, p) => s0 + p[1], 0) / N;
  const rx = Math.max(...sp.map((p) => Math.abs(p[0] - cx))) + k * 0.7, ry = Math.max(...sp.map((p) => Math.abs(p[1] - cy))) + k * 0.4;
  ctx.fillStyle = alpha(mixHex(PAL.dirt, PAL.wheat, 0.25), 0.34);
  ctx.beginPath(); ctx.ellipse(cx, cy + k * 0.05, rx, ry, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = alpha(mixHex(PAL.dirt, PAL.ink, 0.12), 0.18);
  ctx.beginPath(); ctx.ellipse(cx, cy + k * 0.05, rx * 0.55, ry * 0.42, 0, 0, TAU); ctx.fill();
  if (LANTERN && cam.perspective) {
    drawYardRails(ctx, y, Pc, k);
    drawTipple(ctx, k, L, pile);
    ctx.restore();
    return;
  }
  // gravel ballast under the whole run, the spur included
  ctx.strokeStyle = alpha(mixHex(PAL.dirt, PAL.stone2, 0.45), 0.7); ctx.lineWidth = Math.max(4, gauge * 2.3);
  ring(0, gauge * 0.3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(mouth[0], mouth[1] + gauge * 0.3); ctx.lineTo(spur[0], spur[1] + gauge * 0.3); ctx.stroke();
  // sleepers, evenly along the loop
  ctx.strokeStyle = alpha(PAL.woodDark, 0.85); ctx.lineWidth = Math.max(1.2, k * 0.08);
  ctx.beginPath();
  for (let i = 0; i < N; i += 2) { const p = sp[i], n = nrm[i]; ctx.moveTo(p[0] - n[0] * gauge * 0.8, p[1] - n[1] * gauge * 0.8 + gauge * 0.25); ctx.lineTo(p[0] + n[0] * gauge * 0.8, p[1] + n[1] * gauge * 0.8 + gauge * 0.25); }
  ctx.stroke();
  // twin iron rails, each with a thin sunlit edge
  for (const off of [-0.42, 0.42]) {
    ctx.strokeStyle = alpha(mixHex(PAL.ink, PAL.stone2, 0.25), 0.92); ctx.lineWidth = Math.max(1.3, k * 0.08);
    ring(gauge * off, gauge * 0.15); ctx.stroke();
    ctx.strokeStyle = alpha(PAL.cream, 0.4); ctx.lineWidth = Math.max(0.6, k * 0.028);
    ring(gauge * off, gauge * 0.15 - 0.7); ctx.stroke();
  }
  ctx.strokeStyle = alpha(mixHex(PAL.ink, PAL.stone2, 0.25), 0.92); ctx.lineWidth = Math.max(1.3, k * 0.08);
  ctx.beginPath(); ctx.moveTo(mouth[0] - gauge * 0.42, mouth[1] + gauge * 0.15); ctx.lineTo(spur[0] - gauge * 0.42, spur[1] + gauge * 0.15);
  ctx.moveTo(mouth[0] + gauge * 0.42, mouth[1] + gauge * 0.15); ctx.lineTo(spur[0] + gauge * 0.42, spur[1] + gauge * 0.15); ctx.stroke();
  drawTipple(ctx, k, L, pile);
  ctx.restore();
}

// the tipple: a low timber stage at the far end of the loop, its chute leaning toward the stockpile
function drawTipple(ctx, k, L, pile) {
  const ex = pile[0] - L[0], ey = pile[1] - L[1], el = Math.hypot(ex, ey) || 1, ux = ex / el, uy = ey / el;
  const tw = k * 0.55, th = k * 0.32, wood = PAL.wood2 || PAL.wood;
  ctx.fillStyle = alpha(PAL.ink, 0.22); ctx.beginPath(); ctx.ellipse(L[0], L[1] + k * 0.05, tw * 1.1, k * 0.14, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = wood; ctx.strokeStyle = alpha(mixHex(PAL.ink, PAL.woodDark, 0.4), 0.8); ctx.lineWidth = mx(1, k * 0.05);
  for (const sx of [-1, 1]) { ctx.fillRect(L[0] + sx * tw * 0.8 - k * 0.05, L[1] - th, k * 0.1, th); ctx.strokeRect(L[0] + sx * tw * 0.8 - k * 0.05, L[1] - th, k * 0.1, th); }
  ctx.fillStyle = mixHex(wood, PAL.cream, 0.18);
  ctx.beginPath(); ctx.rect(L[0] - tw, L[1] - th - k * 0.08, tw * 2, k * 0.1); ctx.fill(); ctx.stroke();
  ctx.fillStyle = mixHex(wood, PAL.ink, 0.15);
  ctx.beginPath(); ctx.moveTo(L[0] + ux * tw * 0.4, L[1] - th); ctx.lineTo(L[0] + ux * tw * 1.5, L[1] - th * 0.35 + uy * k * 0.2); ctx.lineTo(L[0] + ux * tw * 1.5, L[1] - th * 0.1 + uy * k * 0.2); ctx.lineTo(L[0] + ux * tw * 0.4, L[1] - th + k * 0.12); ctx.closePath(); ctx.fill(); ctx.stroke();
}

function mine(add, light, hit, t, dt) {
  const m = siteAt('mine'), y = mineYard(), tier = V.tier.disk;
  if (!onScreenX(y.box.x0, 4) && !onScreenX(y.box.x1, 4)) return;
  add(m.x, m.z - 0.5, (ctx) => {
    const k = cam.ks;
    // dust from the mouth: a soft puff when busy, a tall ochre plume when straining
    const mq = Pc(m.x, m.z - 0.5, 0.9), dustC = mixHex(PAL.dirt, PAL.mustard, 0.35);
    if (tier > 0) {
      const np = tier === 1 ? 3 : 8, hgt = tier === 1 ? 1.5 : 5.0;
      for (let i = 0; i < np; i++) {
        const u = (t * (tier === 1 ? 0.045 : 0.085) + i / np) % 1;
        const aa = (tier === 1 ? 0.32 : 0.48) * Math.sin(u * Math.PI);
        const rr = mx(4, k * (0.42 + u * (tier === 1 ? 0.6 : 1.3)));
        A.drawPuff(ctx, mq[0] + Math.sin(i * 2.3 + t * 0.45) * k * 0.3 - u * k * 0.5, mq[1] - u * k * hgt, rr, rr * 0.8, dustC, aa);
      }
      if (tier === 2) light(mq[0], mq[1], k * 3, PAL.mustard, 0.45 + Math.sin(t * 5) * 0.15);
    }
    // the whole loop answers to the storage tooltip
    for (let i = 0; i < y.pts.length; i += 3) { const p = Pc(y.pts[i][0], y.pts[i][1], 0); tag(hit, 'disk', p[0] - k * 0.5, p[1] - k * 0.4, p[0] + k * 0.5, p[1] + k * 0.3); }
  }, 0.4);
}

// ------------------------------------------------------------------ Net: carrier doves at the castle
function dove(ctx, x, y, s, flap, dir, letter) {
  const w = Math.sin(flap) * s * 0.9;
  ctx.fillStyle = '#fffaf2'; ctx.strokeStyle = alpha(PAL.ink, 0.4); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - s * 0.9 * dir, y); ctx.quadraticCurveTo(x, y - s * 0.55, x + s * 0.8 * dir, y - s * 0.1); ctx.quadraticCurveTo(x, y + s * 0.4, x - s * 0.9 * dir, y); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - s * 0.2 * dir, y - s * 0.1); ctx.lineTo(x - s * 0.1 * dir, y - s * 0.2 - w); ctx.lineTo(x + s * 0.4 * dir, y - s * 0.15); ctx.fill(); ctx.stroke();
  if (letter) { ctx.fillStyle = PAL.cream; ctx.fillRect(x - s * 0.3, y + s * 0.15, s * 0.6, s * 0.4); ctx.fillStyle = PAL.coral; ctx.fillRect(x - s * 0.08, y + s * 0.25, s * 0.16, s * 0.16); }
}
function doves(add, light, hit, t, night) {
  const tier = V.tier.net, nv = clamp(V.net);
  const n = tier === 0 ? (nv > 0.04 ? 1 : 0) : tier === 1 ? 5 : 14;
  add(CORE_X + 10, -1, (ctx) => {
    const k = cam.ks, s = mx(7, k * 0.85), top = cam.view === 'top';
    const home = Pc(CORE_X + 0.5, coreZ(), 7.5);
    for (let i = 0; i < n; i++) {
      let x, y, dir;
      if (tier === 0) {
        // one dove circling the keep
        const a = t * 0.9; x = home[0] + Math.cos(a) * k * 2.4; y = home[1] - k * 1.2 + Math.sin(a) * k * 0.8; dir = -Math.sin(a) > 0 ? 1 : -1;
      } else {
        // a stream: out from the keep and away over the village, and back again
        const out = i % 2 === 0, sp = tier === 1 ? 0.07 : 0.11, u = (t * sp + i / n) % 1, uu = out ? u : 1 - u;
        const wx = CORE_X + 1 + uu * (top ? 30 : 40), wy = (top ? 7 + uu * 8 : 5.6 + Math.sin(uu * Math.PI) * 2.2 + (i % 3) * 0.5) + Math.sin(uu * 9 + i) * 0.4, wz = top ? Math.sin(i * 1.7) * 4 : 0.5 + (i % 3);
        const q = P(wx, wz, wy); x = q[0]; y = q[1]; dir = top ? (Math.sin(i * 1.7) > 0 ? 1 : -1) : out ? 1 : -1;
      }
      dove(ctx, x, y, s, t * (tier === 2 ? 16 : 11) + i * 1.3, dir, tier > 0 && i % 2 === 0);
      tag(hit, 'net', x - s, y - s, x + s, y + s * 0.7);
    }
    // straining: the signal lamp on the keep flashes like a lighthouse
    if (tier === 2) {
      const on = (t * 2.2) % 1 < 0.5;
      ctx.fillStyle = on ? '#fffbe8' : PAL.gold; ell(ctx, home[0], home[1] + k * 0.6, mx(2.5, k * 0.28), mx(2.5, k * 0.28));
      if (on) light(home[0], home[1] + k * 0.6, k * 2.6, PAL.gold, 0.58);
      tag(hit, 'net', home[0] - 5, home[1] + k * 0.6 - 5, home[0] + 5, home[1] + k * 0.6 + 5);
    }
  }, 1e5);
}

// ------------------------------------------------------------------ Processes: the village hearths
function hearths(add, light, hit, _t, night) {
  // one chimney per pinned app: cold while the app is not running, a thin wisp when it idles, steady smoke while it works,
  // thick smoke when it works hard (by the pin's own measure: processor or memory). Empty homes keep a cold chimney.
  const t = atm.t;
  V.hu = (V.hu || 0) + atm.dt * 0.04;
  for (const h of S.houses) {
    if (h.lvl <= 0) continue;
    const home = homeOf(h);
    if (!home || home.state !== 'on') continue;
    const hs = houseSpot(h);
    if (!onScreenX(hs.x)) continue;
    add(hs.x, hs.z - 0.01, (ctx) => {
      const k = cam.ks, lvl = home.level, puffs = lvl === 0 ? 2 : lvl === 1 ? 4 : 6, thick = lvl === 2;
      const sc = A.houseSprite(h).meta.chimney, base = Pc(hs.x, hs.z, 0);
      const cx = sc ? base[0] + sc[0] * k : Pc(hs.x + 0.6, hs.z, 0)[0], cy = sc ? base[1] + sc[1] * k : Pc(hs.x, hs.z, 3.4 + h.lvl * 0.4)[1];
      const scC = thick ? mixHex(PAL.stone2, PAL.stoneDark, 0.2) : mixHex(PAL.stone2, PAL.cream, 0.38);
      for (let i = 0; i < puffs; i++) {
        const u = (V.hu + i / puffs + (h.seed || 0) * 0.13) % 1;
        const r = mx(thick ? 4.5 : 3.2, k * ((thick ? 0.38 : 0.26) + u * (thick ? 0.82 : 0.55)));
        const a = (thick ? 0.52 : lvl === 0 ? 0.26 : 0.38) * Math.sin(u * Math.PI);
        A.drawPuff(ctx, cx + u * u * k * 1.1 + Math.sin(t * 0.22 + i + u * 2.4) * k * 0.14, cy - u * k * (thick ? 2.8 : lvl === 0 ? 1.3 : 1.9), r, r * 0.82, scC, a);
      }
      // a house whose app works keeps a lamp in the window by day too
      if (lvl > 0 && night < 0.25) { const q = Pc(hs.x, hs.z, 1); light(q[0], q[1], k * 1.4, PAL.emberHot, 0.5 + lvl * 0.1); }
    }, 0.2);
  }
}

// the nameplate of a pinned house: a status dot, the app's name and, while it works, its reading. Returns its box (for the click).
export function houseTag(ctx, x, y, k, home) {
  if (k < 11) return null;   // too small to read on the slimmest strips: the house still opens on a click and says its name on hover
  const on = home.state === 'on', fs = Math.round(clamp(k * 0.36, 9, 14));
  const name = String(home.pin.app).slice(0, 15);
  const reading = on && home.level > 0 && k >= 20 ? (home.pin.metric === 'ram' ? 'RAM ' + (home.mem >= 1024 ? (home.mem / 1024).toFixed(1) + ' GB' : Math.round(home.mem) + ' MB') : 'CPU ' + (home.cpu >= 10 ? Math.round(home.cpu) : home.cpu.toFixed(1)) + '%') : '';
  ctx.save();
  ctx.font = `700 ${fs}px system-ui, "Segoe UI", sans-serif`;
  const wn = ctx.measureText(name).width;
  ctx.font = `600 ${Math.round(fs * 0.8)}px system-ui, "Segoe UI", sans-serif`;
  const wr = reading ? ctx.measureText(reading).width : 0;
  const dot = fs * 0.5, pad = fs * 0.5, w = pad * 2 + dot + fs * 0.35 + Math.max(wn, wr), h = fs * 1.5 + (reading ? fs * 0.95 : 0);
  const x0 = x - w / 2, y0 = y + Math.max(2, k * 0.1);
  const col = on ? (home.level === 2 ? PAL.coral : home.level === 1 ? PAL.gold : PAL.teal) : PAL.stone2;
  ctx.globalAlpha = on ? 1 : 0.82;
  ctx.fillStyle = alpha(mixHex(PAL.cream, col, on ? 0.16 : 0.04), 0.95); ctx.strokeStyle = alpha(mixHex(col, PAL.ink, 0.3), 0.9); ctx.lineWidth = Math.max(1.1, fs * 0.12);
  ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0, y0, w, h, fs * 0.45); else ctx.rect(x0, y0, w, h); ctx.fill(); ctx.stroke();
  ctx.fillStyle = on ? mixHex(col, PAL.ink, 0.1) : alpha(PAL.stone2, 0.9);
  const ty = y0 + (reading ? fs * 0.8 : h / 2);
  ctx.beginPath(); ctx.arc(x0 + pad + dot / 2, ty, dot / 2, 0, TAU); ctx.fill();
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.font = `700 ${fs}px system-ui, "Segoe UI", sans-serif`; ctx.fillStyle = on ? PAL.ink : alpha(PAL.ink, 0.62);
  ctx.fillText(name, x0 + pad + dot + fs * 0.35, ty);
  if (reading) { ctx.font = `600 ${Math.round(fs * 0.8)}px system-ui, "Segoe UI", sans-serif`; ctx.fillStyle = alpha(PAL.ink, 0.78); ctx.fillText(reading, x0 + pad + dot + fs * 0.35, y0 + h - fs * 0.7); }
  ctx.restore();
  return [x0, y0, x0 + w, y0 + h];
}
