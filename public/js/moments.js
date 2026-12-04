// Ambient life and rare moments: the things that reward a glance at the strip.
//  * always there: Biscuit the cat, the Elder Oak (lanterns + swing), two sky isles
//  * now and then: a patchwork balloon, a merchant caravan, lantern night, a rainbow
//    after rain, shooting stars, deer at dawn and dusk, a cloud shaped like a whale
// None of it touches the economy; it only adds to the Almanac's Sightings.
import { cam, P, Pc, onScreenX } from './cam.js';
import { atm } from './atmos.js';
import { S, live, toast, say, isNight, daylight, roadZ, SITES, ELDER, CORE_X, season, festActive, projLvl, PROJECTS, projSpot, earn, B, siteAt, coreZ } from './world.js';
import * as A from './art.js';
import { worldBox } from './focus-occlusion.js';
import { PAL, alpha, mixHex, tint, shade, clamp, lerp, smooth, rand, pick, TAU, mulberry, themeGen, theme } from './util.js';
import { t as tr, tl } from './i18n.js';
import { note } from './insight.js';
import { suggestFocus, focusWorldTarget } from './focus.js';
import { WORKSHOP } from './artdir.js';
import { inkedBody, isInking } from './ink.js';
// Workshop Ink: wild creatures and the village cat get the shared slim contour (body only; shadows stay outside it)
const inkCreature = (part) => WORKSHOP && !part && !isInking();

export const MOMENT_KEYS = ['balloon', 'caravan', 'lanterns', 'rainbow', 'star', 'deer', 'whale', 'starryNight', 'parrots', 'pirateFleet', 'aurora', 'sandstorm'];
// rare visitors, each tied to a season or an hour; the Observatory makes them likelier
export const CREATURE_KEYS = ['stag', 'foxes', 'tortoise', 'spirit', 'owl', 'dragon'];
const M = { next: 45, balloon: null, caravan: null, lanterns: null, rainbow: 0, whale: null, deer: null, stars: [], starT: 15, wasRain: 0, lanternDay: -1,
  stag: null, foxes: null, tortoise: null, spirit: null, owl: null, dragon: null, cnext: 70, festC: -1 };
export const currentCaravan = () => M.caravan;
export const activeRareCreature = () => { const k = CREATURE_KEYS.find((c) => M[c]); return k ? { key: k, data: M[k] } : null; };

function see(k, toastKey, onlyFirst = false, action = null) {
  const first = !S.seen[k];
  S.seen[k] = (S.seen[k] || 0) + 1;
  if (k !== 'star' || first) note('seen', k, CREATURE_KEYS.includes(k) ? 'cr' : 'm');
  if (toastKey && (first || !onlyFirst)) toast(tr(toastKey), 'moment', '', action);
  // someone in the village notices
  const lines = tl(k);
  const folk = live.villagers.filter((v) => v.visible && v.role === 'townsfolk');
  if (lines.length > 1 && folk.length) say(pick(folk), pick(lines), 3.2, true);
}
const fade = (u, a = 0.12) => Math.min(1, u / a, (1 - u) / a);

// ------------------------------------------------------------------ the cat
const CAT_SPOTS = () => {
  const gr = siteAt('granary'), el = siteAt('elder'), wl = siteAt('well'), fg = siteAt('forge');
  return [
    { x: wl.x + 1.1, z: wl.z - 0.5 }, { x: fg.x + 1.9, z: fg.z - 0.3, warm: true },
    { x: 23.4, z: 1.4 }, { x: 8.6, z: -0.9 }, { x: gr.x - 1.4, z: gr.z - 0.6 }, { x: el.x + 1.2, z: el.z - 1.4 },
  ];
};
const cat = { x: SITES.well.x + 1.1, z: SITES.well.z - 0.5, tx: 0, tz: 0, state: 'nap', t: 30, face: 1, phase: 0 };
export const biscuit = cat;
function updateCat(dt) {
  cat.t -= dt;
  if (cat.state === 'walk') {
    const dx = cat.tx - cat.x, dz = cat.tz - cat.z, d = Math.hypot(dx, dz);
    if (d < 0.1) { cat.state = Math.random() < 0.4 ? 'sit' : 'nap'; cat.t = cat.state === 'sit' ? rand(8, 16) : rand(35, 90); return; }
    const sp = 0.85 * dt;
    cat.x += (dx / d) * Math.min(sp, d); cat.z += (dz / d) * Math.min(sp, d);
    cat.face = dx >= 0 ? 1 : -1; cat.phase += dt * 9;
  } else if (cat.t <= 0) {
    // by night the cat heads for the forge's warmth; by day anywhere sunny
    const all = CAT_SPOTS(), spots = isNight() ? all.filter((s) => s.warm) : all;
    const s = pick(spots);
    cat.tx = s.x + rand(-0.3, 0.3); cat.tz = s.z + rand(-0.2, 0.2);
    cat.state = 'walk';
  }
}
export const BISCUIT_S = 0.46;
// fur lit like every animal (Model Bible): a tint toward the upper front, the base, its own shade at the far edge
function furVol(ctx, fur, x, y, rx, ry) {
  const gr = ctx.createRadialGradient(x + rx * 0.25, y - ry * 0.6, Math.min(rx, ry) * 0.08, x, y, Math.max(rx, ry) * 1.3);
  gr.addColorStop(0, tint(fur, 0.3)); gr.addColorStop(0.55, fur); gr.addColorStop(1, shade(fur, 0.22)); return gr;
}
export function drawBiscuit(ctx, t, p, s, cat, part = null) {
  if (inkCreature(part)) return inkedBody(ctx, p[0] - 1.4 * s, p[1] - 2 * s, p[0] + 1.4 * s, p[1] + 0.35 * s, (c, pt) => drawBiscuit(c, t, p, s, cat, pt || 'all'));
  const f = cat.face;
  const fur = PAL.peach, dark = shade(PAL.peach, 0.35);
  if (part !== 'body') { ctx.fillStyle = 'rgba(70,55,79,0.18)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], s * 0.7, s * 0.16, 0, 0, TAU); ctx.fill(); }
  if (part === 'shadow') return;
  if (cat.state === 'nap') {
    // a curled loaf, tail wrapped round, breathing
    const br = 1 + Math.sin(t * 1.8) * 0.04;
    ctx.fillStyle = furVol(ctx, fur, p[0], p[1] - s * 0.28, s * 0.62, s * 0.32);
    ctx.beginPath(); ctx.ellipse(p[0], p[1] - s * 0.28, s * 0.62 * br, s * 0.32 * br, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = furVol(ctx, fur, p[0] + f * s * 0.45, p[1] - s * 0.36, s * 0.24, s * 0.24);
    ctx.beginPath(); ctx.arc(p[0] + f * s * 0.45, p[1] - s * 0.36, s * 0.24, 0, TAU); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(p[0] + f * s * 0.32, p[1] - s * 0.52); ctx.lineTo(p[0] + f * s * 0.4, p[1] - s * 0.72); ctx.lineTo(p[0] + f * s * 0.5, p[1] - s * 0.55); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1, s * 0.12); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(p[0], p[1] - s * 0.22, s * 0.55, 0.3, 1.9); ctx.stroke();
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(p[0] - s * 0.3 + i * s * 0.2, p[1] - s * 0.52); ctx.lineTo(p[0] - s * 0.26 + i * s * 0.2, p[1] - s * 0.4); ctx.stroke(); }
    // z's drift up now and then
    const zu = (t * 0.35) % 1;
    if (s > 4 && zu < 0.7) { ctx.fillStyle = alpha(PAL.ink, 0.5 * (1 - zu / 0.7)); ctx.font = `600 ${Math.round(s * 0.55)}px Georgia, serif`; ctx.fillText('z', p[0] + f * s * 0.6 + zu * s * 0.5, p[1] - s * (0.8 + zu)); }
    return;
  }
  const walk = cat.state === 'walk';
  const bob = walk ? Math.abs(Math.sin(cat.phase)) * s * 0.05 : 0;
  const sit = cat.state === 'sit';
  // legs: the far pair first, a step darker, so the body overlaps them
  ctx.lineWidth = Math.max(1, s * 0.12); ctx.lineCap = 'round';
  const legs = (pairs, col) => { ctx.strokeStyle = col; for (const [lx, ph] of pairs) {
    const sw = walk ? Math.sin(cat.phase + ph) * s * 0.1 : 0;
    ctx.beginPath(); ctx.moveTo(p[0] + f * lx * s, p[1] - s * 0.3 - bob); ctx.lineTo(p[0] + f * lx * s + sw, p[1] - 1); ctx.stroke();
  } };
  if (!sit) legs([[-0.2, Math.PI], [0.32, 0]], shade(fur, 0.2));
  // body
  const bx = p[0] - f * s * (sit ? 0.05 : 0.08), by = p[1] - s * (sit ? 0.42 : 0.4) - bob, brx = s * (sit ? 0.32 : 0.48), bry = s * (sit ? 0.36 : 0.22);
  ctx.fillStyle = furVol(ctx, fur, bx, by, brx, bry);
  ctx.beginPath(); ctx.ellipse(bx, by, brx, bry, sit ? -0.5 * f : 0, 0, TAU); ctx.fill();
  if (!sit) legs([[-0.35, 0], [0.18, Math.PI]], fur);
  // tail: up and curling when walking, a slow swish when sitting
  const sw = Math.sin(t * (walk ? 4 : 1.4)) * 0.25;
  ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1, s * 0.11);
  ctx.beginPath(); ctx.moveTo(p[0] - f * s * 0.5, p[1] - s * 0.45 - bob);
  if (walk) ctx.quadraticCurveTo(p[0] - f * s * 0.8, p[1] - s * 0.9, p[0] - f * s * (0.65 + sw * 0.4), p[1] - s * 1.15);
  else ctx.quadraticCurveTo(p[0] - f * s * 0.75, p[1] - s * 0.1, p[0] - f * s * (0.45 + sw), p[1] - s * 0.05);
  ctx.stroke();
  // head with ears
  const looking = cat.glance != null;
  const hx = p[0] + s * (looking ? cat.glance * 0.12 : f * (sit ? 0.12 : 0.42));
  const hy = p[1] - s * (sit ? 0.82 : 0.6) - bob;
  ctx.fillStyle = furVol(ctx, fur, hx, hy, s * 0.2, s * 0.2); ctx.beginPath(); ctx.arc(hx, hy, s * 0.2, 0, TAU); ctx.fill();
  ctx.fillStyle = dark;
  for (const e of [-0.12, 0.1]) { ctx.beginPath(); ctx.moveTo(hx + e * s - s * 0.07, hy - s * 0.12); ctx.lineTo(hx + e * s, hy - s * 0.32); ctx.lineTo(hx + e * s + s * 0.07, hy - s * 0.12); ctx.fill(); }
  if (s > 5) {
    ctx.fillStyle = PAL.ink;
    const blink = ((t + 3) % 3.7) < 0.19;
    const eyes = looking ? [-0.084, 0.084] : [f * 0.07];
    for (const eye of eyes) ctx.fillRect(hx + (eye + (cat.glance ?? 0) * 0.021) * s, hy - s * 0.02, Math.max(1, s * 0.05), blink ? 0.65 : Math.max(1, s * 0.067));
    if (looking) {
      ctx.fillStyle = PAL.rose; ctx.beginPath(); ctx.ellipse(hx + s * 0.023, hy + s * 0.08, s * 0.037, s * 0.024, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = alpha(dark, 0.78); ctx.lineWidth = Math.max(0.7, s * 0.022); ctx.beginPath();
      for (const side of [-1, 1]) for (const dy of [-0.035, 0.038]) {
        ctx.moveTo(hx + side * s * 0.12, hy + s * 0.09);
        ctx.lineTo(hx + side * s * 0.30, hy + s * (0.09 + dy));
      }
      ctx.stroke();
    }
  }
}

// ------------------------------------------------------------------ deer
function drawDeer(ctx, d, t, dx, small, white = false, part = null) {
  const p = Pc(d.x + dx, d.z + (small ? -0.6 : 0), 0), s = cam.ks * (small ? 0.55 : white ? 1.0 : 0.8), f = d.face;
  if (inkCreature(part)) return inkedBody(ctx, p[0] - 1.7 * s, p[1] - 3 * s, p[0] + 1.7 * s, p[1] + 0.35 * s, (c, pt) => drawDeer(c, d, t, dx, small, white, pt || 'all'));
  const coat = white ? '#f3f0ec' : mixHex(PAL.wood, PAL.peach, 0.35);
  const graze = d.graze, step = d.moving ? Math.sin(t * 7 + dx) : 0;
  if (part !== 'body') { ctx.fillStyle = alpha(theme.shadeCol, 0.16); ctx.beginPath(); ctx.ellipse(p[0], p[1], s * 0.62, s * 0.13, 0, 0, TAU); ctx.fill(); }
  if (part === 'shadow') return;
  ctx.strokeStyle = shade(coat, 0.24); ctx.lineWidth = Math.max(1, s * 0.08); ctx.lineCap = 'round';
  for (const [lx, ph] of [[-0.38, 0], [-0.24, 1], [0.22, 1], [0.36, 0]]) { ctx.beginPath(); ctx.moveTo(p[0] + f * lx * s, p[1] - s * 0.55); ctx.lineTo(p[0] + f * lx * s + step * (ph ? 1 : -1) * s * 0.08, p[1]); ctx.stroke(); }
  // volumetric body + soft cream chest/tail + subtle spotted fawn back
  ctx.fillStyle = creatureWash(ctx, coat, p[0], p[1] - s * 0.72, s * 0.58);
  ctx.beginPath(); ctx.ellipse(p[0], p[1] - s * 0.68, s * 0.5, s * 0.21, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.ellipse(p[0] - f * s * 0.48, p[1] - s * 0.74, s * 0.075, s * 0.095, 0, 0, TAU); ctx.fill();
  if (small) { ctx.fillStyle = alpha(PAL.cream, 0.85); for (const k of [-0.2, 0, 0.18]) { ctx.beginPath(); ctx.arc(p[0] + k * s, p[1] - s * 0.74, s * 0.04, 0, TAU); ctx.fill(); } }
  // neck and head: lowered to graze, lifted to listen
  const nx = p[0] + f * s * 0.4, ny = p[1] - s * 0.78;
  const hx = nx + f * s * (0.18 + graze * 0.12), hy = ny - s * (0.5 - graze * 0.85);
  ctx.strokeStyle = coat; ctx.lineWidth = Math.max(1.5, s * 0.16); ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = creatureWash(ctx, coat, hx + f * s * 0.06, hy - s * 0.02, s * 0.24);
  ctx.beginPath(); ctx.ellipse(hx + f * s * 0.08, hy, s * 0.16, s * 0.095, f * 0.35, 0, TAU); ctx.fill();
  ctx.fillStyle = shade(coat, 0.18); ctx.beginPath(); ctx.ellipse(hx - f * s * 0.06, hy - s * 0.12, s * 0.055, s * 0.11, -f * 0.6, 0, TAU); ctx.fill();
  ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.arc(hx + f * s * 0.12, hy - s * 0.02, Math.max(0.9, s * 0.026), 0, TAU); ctx.fill();
  if (white) {
    // a luminous crown of gilded antlers with crisp starlight glints & drifting motes
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = Math.max(1.1, s * 0.055);
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(hx, hy - s * 0.1); ctx.quadraticCurveTo(hx + side * s * 0.25, hy - s * 0.4, hx + side * s * 0.15, hy - s * 0.65);
      ctx.moveTo(hx + side * s * 0.12, hy - s * 0.3); ctx.lineTo(hx + side * s * 0.3, hy - s * 0.42);
      ctx.moveTo(hx + side * s * 0.18, hy - s * 0.48); ctx.lineTo(hx + side * s * 0.32, hy - s * 0.62); ctx.stroke();
      const gx = hx + side * s * 0.17, gy = hy - s * 0.64;
      const gr = Math.max(2.0, s * 0.20) * (0.75 + 0.25 * Math.sin(t * 3.8 + side));
      ctx.save(); ctx.translate(gx, gy); ctx.fillStyle = alpha('#fffaf0', 0.85);
      ctx.beginPath(); ctx.moveTo(0, -gr); ctx.quadraticCurveTo(0, 0, gr, 0); ctx.quadraticCurveTo(0, 0, 0, gr); ctx.quadraticCurveTo(0, 0, -gr, 0); ctx.quadraticCurveTo(0, 0, 0, -gr); ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.32 + i / 4) % 1;
      ctx.fillStyle = alpha(i % 2 ? PAL.gold : '#fffaf0', Math.sin(u * Math.PI) * 0.72);
      ctx.beginPath(); ctx.arc(p[0] + Math.sin(u * 4 + i * 2) * s * 0.65, p[1] - s * (0.4 + u * 1.4), Math.max(0.9, s * 0.04), 0, TAU); ctx.fill();
    }
  } else if (!small) { ctx.strokeStyle = PAL.parchment; ctx.lineWidth = Math.max(1, s * 0.05); ctx.beginPath(); ctx.moveTo(hx, hy - s * 0.1); ctx.lineTo(hx - f * s * 0.05, hy - s * 0.38); ctx.lineTo(hx - f * s * 0.15, hy - s * 0.48); ctx.moveTo(hx - f * s * 0.04, hy - s * 0.28); ctx.lineTo(hx + f * s * 0.08, hy - s * 0.4); ctx.stroke(); }
}

// ------------------------------------------------------------------ caravan
function drawCaravan(ctx, c, t) {
  const z = roadZ(c.x) - 0.55, p = Pc(c.x, z, 0), s = cam.ks, f = c.dir;
  const moving = c.state !== 'stop';
  const step = moving ? t * 8 : 0;
  // wagon (behind the pony)
  const wx = p[0] - f * s * 1.7, wy = p[1];
  ctx.fillStyle = 'rgba(70,55,79,0.18)'; ctx.beginPath(); ctx.ellipse(wx + f * s * 0.6, wy, s * 2.2, s * 0.3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = PAL.wood; ctx.beginPath(); ctx.roundRect(wx - s * 1.0, wy - s * 1.1, s * 2.0, s * 0.62, s * 0.08); ctx.fill();
  // striped canopy
  ctx.save(); ctx.beginPath(); ctx.moveTo(wx - s * 1.0, wy - s * 1.05); ctx.quadraticCurveTo(wx, wy - s * 2.6, wx + s * 1.0, wy - s * 1.05); ctx.closePath(); ctx.clip();
  for (let i = -3; i < 4; i++) { ctx.fillStyle = i % 2 ? PAL.cream : PAL.coral; ctx.fillRect(wx + i * s * 0.3 - s * 0.15, wy - s * 2.6, s * 0.3, s * 1.6); }
  ctx.restore();
  ctx.strokeStyle = alpha(PAL.ink, 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(wx - s * 1.0, wy - s * 1.05); ctx.quadraticCurveTo(wx, wy - s * 2.6, wx + s * 1.0, wy - s * 1.05); ctx.stroke();
  // pennant on a pole
  ctx.strokeStyle = PAL.wood2; ctx.beginPath(); ctx.moveTo(wx - f * s * 0.8, wy - s * 1.1); ctx.lineTo(wx - f * s * 0.8, wy - s * 2.4); ctx.stroke();
  ctx.fillStyle = PAL.teal; ctx.beginPath(); ctx.moveTo(wx - f * s * 0.8, wy - s * 2.4); ctx.lineTo(wx - f * s * (0.8 + 0.55 + Math.sin(t * 5) * 0.06), wy - s * 2.28); ctx.lineTo(wx - f * s * 0.8, wy - s * 2.15); ctx.fill();
  // wheels with turning spokes
  for (const ox of [-0.62, 0.62]) {
    const cx = wx + ox * s, cy = wy - s * 0.36, r = s * 0.36;
    ctx.fillStyle = PAL.woodDark; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.wood; ctx.beginPath(); ctx.arc(cx, cy, r * 0.75, 0, TAU); ctx.fill();
    ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = Math.max(1, s * 0.06);
    for (let k = 0; k < 3; k++) { const a = f * step * 0.5 + (k * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.75, cy + Math.sin(a) * r * 0.75); ctx.lineTo(cx - Math.cos(a) * r * 0.75, cy - Math.sin(a) * r * 0.75); ctx.stroke(); }
  }
  // the merchant on the bench
  A.drawPerson(ctx, wx + f * s * 0.95, wy - s * 0.95, s * 0.8, c.merchant, t);
  // pony
  const px = p[0], py = p[1], body = PAL.stone, mane = PAL.woodDark;
  ctx.strokeStyle = shade(body, 0.25); ctx.lineWidth = Math.max(1.2, s * 0.13); ctx.lineCap = 'round';
  for (const [lx, ph] of [[-0.45, 0], [-0.3, Math.PI], [0.3, Math.PI], [0.45, 0]]) { const sw = moving ? Math.sin(step + ph) * s * 0.12 : 0; ctx.beginPath(); ctx.moveTo(px + f * lx * s, py - s * 0.7); ctx.lineTo(px + f * lx * s + sw, py); ctx.stroke(); }
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(px, py - s * 0.85, s * 0.62, s * 0.3, 0, 0, TAU); ctx.fill();
  const nod = moving ? Math.sin(step * 2) * s * 0.04 : Math.sin(t * 0.8) * s * 0.05;
  ctx.beginPath(); ctx.moveTo(px + f * s * 0.4, py - s * 1.0); ctx.lineTo(px + f * s * 0.72, py - s * 1.55 + nod); ctx.lineTo(px + f * s * 0.95, py - s * 1.35 + nod); ctx.lineTo(px + f * s * 0.62, py - s * 0.8); ctx.fill();
  ctx.beginPath(); ctx.ellipse(px + f * s * 0.95, py - s * 1.35 + nod, s * 0.22, s * 0.13, f * 0.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = mane; ctx.lineWidth = Math.max(1, s * 0.1); ctx.beginPath(); ctx.moveTo(px + f * s * 0.42, py - s * 1.08); ctx.lineTo(px + f * s * 0.7, py - s * 1.6 + nod); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px - f * s * 0.6, py - s * 0.9); ctx.quadraticCurveTo(px - f * s * 0.85, py - s * 0.7, px - f * s * 0.78, py - s * 0.45); ctx.stroke();
  // harness line to the wagon
  ctx.strokeStyle = alpha(PAL.woodDark, 0.7); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px - f * s * 0.4, py - s * 0.85); ctx.lineTo(wx + f * s * 1.0, wy - s * 0.8); ctx.stroke();
}

// ------------------------------------------------------------------ sky
let whaleSprite = null, whaleKey = '';
function whale() {
  const k = cam.ks.toFixed(2) + PAL.cream;
  if (whaleKey === k) return whaleSprite;
  whaleKey = k;
  whaleSprite = A.sprite('whale', 9, 3.4, (g) => {
    const puff = (x, y, r) => { const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0.1, x, y, r); gr.addColorStop(0, alpha(PAL.cream, 0.95)); gr.addColorStop(1, alpha(PAL.haze, 0)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    for (const [x, y, r] of [[-1.6, -1.2, 1.2], [-0.4, -1.4, 1.35], [0.9, -1.3, 1.2], [2.0, -1.05, 0.9], [-2.6, -1.0, 0.8], [3.0, -0.95, 0.6], [3.7, -1.5, 0.55], [3.8, -0.6, 0.5]]) puff(x, y, r);
    g.fillStyle = alpha(PAL.ink, 0.25); g.beginPath(); g.arc(-2.4, -1.25, 0.12, 0, TAU); g.fill();
    for (const [x, y, r] of [[-2.0, -2.6, 0.35], [-1.7, -2.95, 0.3], [-2.3, -2.95, 0.3]]) puff(x, y, r);
  });
  return whaleSprite;
}
export function drawSkyLife(ctx, t, hy, light) {
  if (cam.view !== 'side') return;
  const W = cam.W;
  // rainbow: soft bands, the far end tucked behind the hills
  if (M.rainbow > 0) {
    const a = Math.min(1, (45 - M.rainbow) / 6, M.rainbow / 8) * 0.22;
    const cx = W * 0.64, cy = hy + W * 0.05, r0 = Math.min(W * 0.3, hy * 2.4);
    ctx.lineWidth = Math.max(3, r0 * 0.025);
    [PAL.rose, PAL.peach, PAL.mustard, PAL.sage, PAL.sky, PAL.lavender].forEach((c, i) => { ctx.strokeStyle = alpha(c, a); ctx.beginPath(); ctx.arc(cx, cy, r0 - i * ctx.lineWidth, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); });
  }
  // the whale cloud
  if (M.whale) {
    const w = M.whale, s = whale();
    const x = -s.w + (W + s.w * 2) * w.u, y = hy * 0.3 + Math.sin(t * 0.2) * hy * 0.03;
    ctx.globalAlpha = fade(w.u, 0.08) * 0.85; A.blit(ctx, s, x, y, clamp(hy / (cam.ks * 7), 0.5, 1.3)); ctx.globalAlpha = 1;
  }
  // balloon (side view: far away, high in the sky)
  if (M.balloon) drawBalloon(ctx, t, M.balloon, !cam.perspective);
}
function drawBalloon(ctx, t, b, sky) {
  const x = lerp(-8, 108, b.u);
  const p = sky ? [cam.W * cam.vx + (x - cam.camX) * cam.k, horizon() * 0.32 + Math.sin(t * 0.5) * 3] : Pc(x, 2, 9 + Math.sin(t * 0.5) * 0.3);
  const s = cam.ks * (sky ? 0.55 : 0.9);
  ctx.globalAlpha = fade(b.u, 0.06);
  // envelope: patchwork gores in the palette
  const cols = [PAL.coral, PAL.cream, PAL.teal, PAL.mustard, PAL.rose];
  for (let i = 0; i < 5; i++) {
    const a0 = -Math.PI / 2 - 0.9 + i * 0.36;
    ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(p[0], p[1] + s * 0.9);
    ctx.quadraticCurveTo(p[0] + Math.cos(a0) * s * 1.5, p[1] - s * 0.2 + Math.sin(a0) * s, p[0] + Math.cos(a0) * s * 0.2, p[1] - s * 1.15);
    ctx.quadraticCurveTo(p[0] + Math.cos(a0 + 0.36) * s * 1.5, p[1] - s * 0.2 + Math.sin(a0 + 0.36) * s, p[0], p[1] + s * 0.9); ctx.fill();
  }
  ctx.strokeStyle = alpha(PAL.ink, 0.3); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p[0], p[1] - s * 0.15, s * 0.95, s * 1.05, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = alpha(PAL.ink, 0.5); ctx.beginPath(); ctx.moveTo(p[0] - s * 0.35, p[1] + s * 0.75); ctx.lineTo(p[0] - s * 0.2, p[1] + s * 1.3); ctx.moveTo(p[0] + s * 0.35, p[1] + s * 0.75); ctx.lineTo(p[0] + s * 0.2, p[1] + s * 1.3); ctx.stroke();
  ctx.fillStyle = PAL.wood; ctx.fillRect(p[0] - s * 0.25, p[1] + s * 1.3, s * 0.5, s * 0.32);
  ctx.fillStyle = PAL.skin; ctx.beginPath(); ctx.arc(p[0] + s * 0.05, p[1] + s * 1.22, s * 0.1, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
}
let horizon = () => cam.H * 0.4;
export function setHorizon(fn) { horizon = fn; }

// Shooting stars belong to the night sky layer (drawn with it, behind the kingdom).
export function drawNightLife(ctx, t, night) {
  if (night > 0.4) for (const st of M.stars) {
    const u = st.t / st.life;
    const x = st.x + st.vx * u, y = st.y + st.vy * u;
    const g = ctx.createLinearGradient(x, y, x - st.vx * 0.18, y - st.vy * 0.18);
    g.addColorStop(0, alpha(PAL.cream, 0.95 * fade(u, 0.2) * night)); g.addColorStop(1, alpha(PAL.cream, 0));
    ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - st.vx * 0.18, y - st.vy * 0.18); ctx.stroke();
  }
}

// The two sky isles are far scenery: smaller, kept to the upper band of the sky (above the busiest rows of kingdom and
// the lane the flying visitors use), drawn before the hills so the horizon can pass in front of them, and washed with the
// horizon's haze so they read as distant rather than pasted over the town. Drawn before the scene grade, like the sky.
const hazed = new WeakMap();
function hazedSprite(s, col, amt) {
  const key = col + amt.toFixed(2) + themeGen;
  let e = hazed.get(s);
  if (e && e.key === key) return e.c;
  const c = e?.c || document.createElement('canvas');
  c.width = s.c.width; c.height = s.c.height;
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.drawImage(s.c, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = alpha(col, amt); g.fillRect(0, 0, c.width, c.height);
  hazed.set(s, { key, c });
  return c;
}
export function drawSkyIsles(ctx, t, hy, light, haze) {
  if (cam.view !== 'side' || hy < 28) return;
  if (cam.perspective) {
    for (const [v, x, z, y] of [[1, 13, 20, 9.5], [2, 75, 14, 12.0]]) {
      const [sx, sy] = Pc(x + 0.72 * Math.sin(t * 0.022 + v), z, y + 0.27 * Math.sin(t * 0.36 + v));
      if (sx < -cam.ks * 4 || sx > cam.W + cam.ks * 4 || sy < 0 || sy > cam.H + cam.ks * 5) continue;
      const s = A.skyIsleSprite(v), k = 0.63, u = cam.ks * k;
      ctx.drawImage(hazedSprite(s, haze, 0.22), sx - s.ax * k, sy - s.ay * k, s.w * k, s.h * k);
      light(sx + s.meta.shard[0] * u, sy + s.meta.shard[1] * u, u * 1.3, PAL.core, 0.4);
      apiHitBack?.(sx - s.ax * k, sy - s.ay * k, sx + s.ax * k, sy, 'info', 'isle', tr('lbl.isle'));
    }
    return;
  }
  const par = -(cam.x - 46) * cam.k * 0.06;
  const span = Math.max(cam.W, 900);
  for (const [v, fx, fy, sp, sz] of [[1, 0.24, 0.26, 0.011, 0.42], [2, 0.82, 0.32, 0.008, 0.34]]) {
    const s = A.skyIsleSprite(v);
    const x = cam.W * 0.5 + (fx - 0.5) * span + par + Math.sin(t * sp * 2 + v) * span * 0.025;
    const y = hy * fy + Math.sin(t * 0.45 + v * 2) * hy * 0.02;
    const k = Math.min(0.72, hy * sz / s.h);
    const yy = clamp(y + s.ay * 0.36 * k, s.ay * k + 6, hy * 0.62);
    ctx.drawImage(hazedSprite(s, haze, 0.2), x - s.ax * k, yy - s.ay * k, s.w * k, s.h * k);
    light(x + s.meta.shard[0] * cam.ks * k, yy + s.meta.shard[1] * cam.ks * k, cam.ks * 1.3 * k, PAL.core, 0.4);
    apiHitBack?.(x - s.ax * k * 0.8, yy - s.ay * k * 0.8, x + s.ax * k * 0.8, yy, 'info', 'isle', tr('lbl.isle'));
  }
}

// ------------------------------------------------------------------ rare visitors
function creatureWash(ctx, c, x, y, r) {
  const wash = ctx.createRadialGradient(x - r * 0.34, y - r * 0.45, r * 0.06, x, y, r);
  wash.addColorStop(0, tint(c, 0.38)); wash.addColorStop(0.56, c); wash.addColorStop(1, shade(c, 0.26));
  return wash;
}
function drawFox(ctx, x, z, s, f, t, kit, hop, part = null) {
  const p = Pc(x, z, 0), fur = mixHex(PAL.coral, PAL.peach, 0.35);
  if (inkCreature(part)) return inkedBody(ctx, p[0] - 1.5 * s, p[1] - 1.8 * s, p[0] + 1.5 * s, p[1] + 0.35 * s, (c, pt) => drawFox(c, x, z, s, f, t, kit, hop, pt || 'all'));
  const b = hop ? Math.abs(Math.sin(t * 9 + x)) * s * 0.18 : 0;
  if (part !== 'body') { ctx.fillStyle = alpha(theme.shadeCol, 0.18 - 0.3 * b / s); ctx.beginPath(); ctx.ellipse(p[0], p[1], s * 0.55, s * (cam.view === 'top' ? 0.15 : 0.1), 0, 0, TAU); ctx.fill(); }
  if (part === 'shadow') return;
  ctx.strokeStyle = shade(fur, 0.4); ctx.lineWidth = Math.max(0.7, s * 0.078);
  for (const lx of [-0.25, 0.25]) {
    const foot = p[0] + f * lx * s, step = Math.sin(t * 9 + lx * 9) * s * 0.12;
    ctx.beginPath(); ctx.moveTo(foot, p[1] - s * 0.33 - b);
    ctx.quadraticCurveTo(foot + step * 0.7, p[1] - s * 0.16 - b, foot + step, p[1] - b); ctx.stroke();
  }
  ctx.fillStyle = creatureWash(ctx, fur, p[0], p[1] - s * 0.41 - b, s * 0.55);
  ctx.beginPath(); ctx.ellipse(p[0], p[1] - s * 0.38 - b, s * 0.38, s * 0.17, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = shade(fur, 0.14);
  // the big brush of a tail with a cream tip
  ctx.beginPath(); ctx.ellipse(p[0] - f * s * 0.55, p[1] - s * 0.42 - b, s * 0.3, s * 0.12, -f * 0.4, 0, TAU); ctx.fill();
  ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.arc(p[0] - f * s * 0.8, p[1] - s * 0.52 - b, s * 0.08, 0, TAU); ctx.fill();
  ctx.fillStyle = creatureWash(ctx, fur, p[0] + f * s * 0.4, p[1] - s * 0.57 - b, s * 0.30); ctx.beginPath(); ctx.arc(p[0] + f * s * 0.4, p[1] - s * 0.55 - b, s * 0.15, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(p[0] + f * s * 0.5, p[1] - s * 0.55 - b); ctx.lineTo(p[0] + f * s * 0.72, p[1] - s * 0.5 - b); ctx.lineTo(p[0] + f * s * 0.5, p[1] - s * 0.46 - b); ctx.fill();
  for (const e of [0.3, 0.46]) { ctx.beginPath(); ctx.moveTo(p[0] + f * e * s - s * 0.05, p[1] - s * 0.65 - b); ctx.lineTo(p[0] + f * e * s, p[1] - s * 0.85 - b); ctx.lineTo(p[0] + f * e * s + s * 0.05, p[1] - s * 0.65 - b); ctx.fill(); }
  if (s > 6) { ctx.fillStyle = PAL.ink; ctx.fillRect(p[0] + f * s * 0.48, p[1] - s * 0.6 - b, Math.max(1, s * 0.05), Math.max(1, s * 0.05)); }
}
function drawTortoise(ctx, x, z, t, part = null) {
  // a giant, gentle wanderer with a little forest on its shell
  const p = Pc(x, z, 0), s = cam.ks * (cam.view === 'side' ? 1.0 : 0.8);
  if (inkCreature(part)) return inkedBody(ctx, p[0] - 4.4 * s, p[1] - 8 * s, p[0] + 4.4 * s, p[1] + 0.8 * s, (c, pt) => drawTortoise(c, x, z, t, pt || 'all'));
  const shell = mixHex(PAL.moss, PAL.stone2, 0.35), skin = mixHex(PAL.stone2, PAL.sage, 0.4);
  const step = Math.sin(t * 0.9);
  const [px, py] = p, leg = cam.view === 'top' ? 1.03 : 1.3;
  if (part !== 'body') { ctx.fillStyle = alpha(theme.shadeCol, 0.22); ctx.beginPath(); ctx.ellipse(px, py, 3.29 * s, 0.43 * s, 0, 0, TAU); ctx.fill(); }
  if (part === 'shadow') return;
  for (const [lx, far] of [[-0.8, true], [2.17, true], [0.9, false], [-2.2, false]]) {
    const lift = Math.max(0, (far ? -step : step) * 0.2) + (far ? 0.15 : 0);
    ctx.fillStyle = far ? shade(skin, 0.31) : skin;
    rr2(ctx, px + lx * s - s * 0.35, py - s * (leg + lift + 0.28), s * 0.7, s * (leg + 0.28), s * 0.25);
  }
  ctx.fillStyle = creatureWash(ctx, skin, px - s * 3.27, py - s * 1.63, 0.9 * s);
  ctx.beginPath(); ctx.ellipse(px - s * 3.3, py - s * 1.6 + step * s * 0.05, s * 0.7, s * 0.5, -0.2, 0, TAU); ctx.fill();
  ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.ellipse(p[0] - s * 3.55, p[1] - s * 1.75, s * 0.08, s * 0.04, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = creatureWash(ctx, shell, px - 0.2 * s, py - 2.43 * s, 3.1 * s);
  ctx.beginPath(); ctx.moveTo(px - 2.93 * s, py - 1.64 * s);
  ctx.bezierCurveTo(px - 2.73 * s, py - 3.08 * s, px - 1.42 * s, py - 3.86 * s, px + 0.10 * s, py - 3.81 * s);
  ctx.bezierCurveTo(px + 1.47 * s, py - 3.82 * s, px + 2.60 * s, py - 3.05 * s, px + 2.96 * s, py - 1.63 * s);
  ctx.quadraticCurveTo(px + 0.01 * s, py - 0.84 * s, px - 2.93 * s, py - 1.64 * s); ctx.fill();
  ctx.save(); ctx.translate(px, py); ctx.scale(s, s);
  ctx.strokeStyle = alpha(shade(shell, 0.36), 0.66); ctx.lineWidth = 0.08; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2.82, -1.97); ctx.quadraticCurveTo(-0.1, -1.18, 2.81, -1.97);
  ctx.moveTo(-2.25, -2.93); ctx.quadraticCurveTo(-0.13, -2.12, 2.24, -2.96);
  ctx.moveTo(-1.13, -3.67); ctx.quadraticCurveTo(-1.25, -3.15, -1.52, -2.69);
  ctx.moveTo(0.76, -3.72); ctx.quadraticCurveTo(0.91, -3.2, 1.17, -2.67);
  ctx.moveTo(-0.29, -2.52); ctx.quadraticCurveTo(-0.30, -2.12, -0.35, -1.60);
  ctx.moveTo(1.79, -2.82); ctx.quadraticCurveTo(2.10, -2.37, 2.13, -1.77);
  ctx.stroke(); ctx.restore();
  ctx.fillStyle = PAL.wood2; ctx.fillRect(p[0] + s * 0.3, p[1] - s * 4.4, s * 0.18, s * 0.8);
  for (const [dx, dy, r] of [[0.4, -4.7, 0.55], [0, -4.4, 0.4], [0.8, -4.4, 0.4]]) { ctx.fillStyle = PAL.treeBlossom; ctx.beginPath(); ctx.arc(p[0] + dx * s, p[1] + dy * s, r * s, 0, TAU); ctx.fill(); }
  ctx.fillStyle = PAL.stone; ctx.beginPath(); ctx.ellipse(p[0] - s * 1.3, p[1] - s * 3.6, s * 0.45, s * 0.25, 0, 0, TAU); ctx.fill();
}
function rr2(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
function drawOwl(ctx, x, y, s, t, part = null) {
  if (inkCreature(part)) return inkedBody(ctx, x - 0.8 * s, y - 1.5 * s, x + 0.8 * s, y + 0.25 * s, (c, pt) => drawOwl(c, x, y, s, t, pt || 'all'));
  if (part === 'shadow') return;
  const turn = Math.sin(t * 0.4) > 0.6 ? 1 : 0, blink = (t % 5.3) < 0.18;
  ctx.fillStyle = creatureWash(ctx, mixHex(PAL.cream, PAL.stone, 0.53), x, y - 0.69 * s, s * 0.62); ctx.beginPath(); ctx.ellipse(x, y - s * 0.4, s * 0.3, s * 0.42, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = tint(PAL.stone, 0.31); ctx.beginPath(); ctx.arc(x, y - s * 0.9, s * 0.26, 0, TAU); ctx.fill();
  ctx.fillStyle = alpha(PAL.stone2, 0.6); for (const [dx, dy] of [[-0.1, -0.3], [0.08, -0.45], [-0.05, -0.15]]) { ctx.fillRect(x + dx * s, y + dy * s, s * 0.06, s * 0.04); }
  ctx.fillStyle = blink ? PAL.stone2 : PAL.gold;
  for (const e of [-0.1, 0.1]) { ctx.beginPath(); ctx.arc(x + (e + turn * 0.06) * s, y - s * 0.92, s * (blink ? 0.03 : 0.06), 0, TAU); ctx.fill(); }
  ctx.fillStyle = PAL.ink; if (!blink) for (const e of [-0.1, 0.1]) ctx.fillRect(x + (e + turn * 0.06) * s - 0.5, y - s * 0.93, 1, 1);
}
function drawDragonling(ctx, x, y, s, t, awake, part = null) {
  if (inkCreature(part)) return inkedBody(ctx, x - 1.6 * s, y - 1.6 * s, x + 1.6 * s, y + 0.35 * s, (c, pt) => drawDragonling(c, x, y, s, t, awake, pt || 'all'));
  if (part === 'shadow') return;
  const body = mixHex(PAL.lavender, PAL.teal, 0.25), br = 1 + Math.sin(t * 1.6) * 0.04;
  ctx.fillStyle = creatureWash(ctx, body, x, y - s * 0.39, s * 0.65);
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.3, s * 0.55 * br, s * 0.3 * br, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = body; ctx.lineWidth = Math.max(1.5, s * 0.14); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - s * 0.5, y - s * 0.25); ctx.quadraticCurveTo(x - s * 0.9, y - s * 0.05, x - s * 0.7, y + s * 0.02); ctx.stroke();
  // folded wing and a little horned head tucked in (or raised when awake)
  ctx.fillStyle = tint(body, 0.25); ctx.beginPath(); ctx.moveTo(x - s * 0.15, y - s * 0.5); ctx.lineTo(x + s * 0.25, y - s * (awake ? 0.95 : 0.65)); ctx.lineTo(x + s * 0.35, y - s * 0.42); ctx.closePath(); ctx.fill();
  const hx = x + s * 0.55, hy = y - s * (awake ? 0.55 : 0.28);
  ctx.fillStyle = creatureWash(ctx, body, hx, hy, 0.28 * s); ctx.beginPath(); ctx.ellipse(hx, hy, s * 0.22, s * 0.16, 0.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = PAL.cream; ctx.lineWidth = Math.max(1, s * 0.05); ctx.beginPath(); ctx.moveTo(hx - s * 0.05, hy - s * 0.12); ctx.lineTo(hx - s * 0.15, hy - s * 0.3); ctx.stroke();
  ctx.fillStyle = PAL.ink; if (awake) ctx.fillRect(hx + s * 0.05, hy - s * 0.04, Math.max(1, s * 0.05), Math.max(1, s * 0.05));
  else { ctx.fillRect(hx + s * 0.02, hy - s * 0.02, Math.max(1, s * 0.08), 1); const zu = (t * 0.3) % 1; ctx.fillStyle = alpha(PAL.ink, 0.45 * (1 - zu)); ctx.font = `600 ${Math.round(s * 0.35)}px Georgia, serif`; ctx.fillText('z', hx + s * 0.3 + zu * s * 0.3, hy - s * (0.3 + zu * 0.6)); }
}
const explorers = [
  { cloth: 'teal', cloth2: 'wood', skin: PAL.skin, hair: '#8a5a44', hat: 'hood', tool: 'staff', facing: 1, phase: 0, seed: 31, moving: true, h: 1, role: 'explorer' },
  { cloth: 'peach', cloth2: 'cream', skin: PAL.skin3, hair: '#3e3040', hat: 'cap', capc: 'sage', tool: 'flag', facing: 1, phase: 1.5, seed: 32, moving: true, h: 0.95, role: 'explorer' },
];
const LAMPS = [9.5, 17.5, 26, 34, 42.5, 49];
function collectRare(api, t, night) {
  const { add, light, hit } = api;
  if (M.stag && onScreenX(M.stag.x)) { const sz = cam.view === 'top' ? Math.min(M.stag.z, 3.4) : M.stag.z; add(M.stag.x, sz, (ctx) => { ctx.globalAlpha = fade(M.stag.u, 0.08); drawDeer(ctx, { ...M.stag, z: sz }, t, 0, false, true); ctx.globalAlpha = 1; light(...P(M.stag.x, sz, 1.2), cam.ks * 2.4, PAL.cream, 0.35); }); }
  if (M.foxes) {
    const f = M.foxes, x = lerp(-2, 70, f.u);
    if (onScreenX(x)) add(x, -5.4, (ctx) => { const s = cam.ks * 0.95; drawFox(ctx, x, -5.4, s, 1, t, false, false); drawFox(ctx, x - 1.1, -5.9, s * 0.6, 1, t, true, true); drawFox(ctx, x - 1.9, -5.2, s * 0.6, 1, t + 0.5, true, true); });
  }
  if (M.tortoise) {
    const x = lerp(108, -8, M.tortoise.u), z = cam.view === 'side' ? 7.6 : 3.7;
    add(x, z, (ctx) => { ctx.globalAlpha = fade(M.tortoise.u, 0.05); drawTortoise(ctx, x, z, t); ctx.globalAlpha = 1; });
  }
  const el = siteAt('elder');
  if (M.spirit) add(el.x, el.z - 1.5, (ctx) => {
    const a = t * 0.7, q = P(el.x + Math.cos(a) * 3.2, el.z - 1 + Math.sin(a) * 1.2, 4.6 + Math.sin(t * 1.3) * 0.8), al = fade(M.spirit.u, 0.08);
    for (let i = 1; i < 6; i++) { const b = a - i * 0.12, r = P(el.x + Math.cos(b) * 3.2, el.z - 1 + Math.sin(b) * 1.2, 4.6 + Math.sin((t - i * 0.17) * 1.3) * 0.8); ctx.fillStyle = alpha(PAL.core, 0.35 * al * (1 - i / 6)); ctx.beginPath(); ctx.arc(r[0], r[1], cam.ks * 0.12 * (1 - i / 7), 0, TAU); ctx.fill(); }
    const [qx, qy] = P(el.x + Math.cos(a) * 3.2, el.z - 1 + Math.sin(a) * 1.2, 4.6 + Math.sin(t * 1.3) * 0.8);
    ctx.fillStyle = alpha(PAL.coreHot, al); ctx.beginPath(); ctx.arc(qx, qy, cam.ks * 0.18, 0, TAU); ctx.fill();
    light(qx, qy, cam.ks * 2.4, PAL.core, al);
  }, 1);
  if (M.owl) add(el.x, el.z, (ctx) => {
    const q = P(el.x - 2.6, el.z, cam.view === 'side' ? 3.9 : 2.4);
    ctx.globalAlpha = fade(M.owl.u, 0.06); drawOwl(ctx, q[0], q[1], cam.ks * 0.8, t); ctx.globalAlpha = 1;
  }, 0.5);
  if (M.dragon) add(CORE_X + 3, coreZ(), (ctx) => {
    const d = M.dragon, fly = Math.max(0, (d.u - 0.88) / 0.12);
    const q = P(CORE_X + 3 + fly * 8, coreZ(), (cam.view === 'side' ? 4.4 : 2.8) + fly * 6);
    ctx.globalAlpha = 1 - fly * 0.9; drawDragonling(ctx, q[0], q[1], cam.ks * 0.9, t, d.u > 0.8); ctx.globalAlpha = 1;
    if (!fly) hit(q[0] - cam.ks * 0.7, q[1] - cam.ks * 0.8, q[0] + cam.ks * 0.8, q[1], 'info', 'dragon', tr('cr.dragon'));
  }, 0.6);
  // expedition party on the road (out and back; away in between)
  if (S.exp) {
    const e = S.exp, walk = Math.min(35, (e.total || 180) * 0.16), out = e.t < walk, back = e.t > e.total - walk;
    if (out || back) {
      const u = out ? e.t / walk : 1 - (e.total - e.t) / walk;
      const x = lerp(CORE_X + 4, 101, u), f = out ? 1 : -1;
      explorers.forEach((v, i) => { v.facing = f; v.phase = t * 9 + i * 1.6; v.carry = back && i === 1 ? 'sack' : null; });
      if (onScreenX(x)) add(x, roadZ(x) + 0.3, (ctx) => {
        const z = roadZ(x) + 0.3;
        explorers.forEach((v, i) => { const q = P(x - f * i * 0.9, z - i * 0.3, 0); A.drawPerson(ctx, q[0], q[1], cam.ks, v, t); });
        const q = P(x, z, 0);
        hit(q[0] - cam.ks * 1.4, q[1] - cam.ks * 1.4, q[0] + cam.ks * 1.4, q[1], 'info', 'expedition', tr('lbl.expedition'));
      });
    }
  }
  // festival bunting strung between the road lamps
  if (festActive()) {
    for (let i = 0; i < LAMPS.length - 1; i++) {
      const x0 = LAMPS[i] + 0.35, x1 = LAMPS[i + 1] + 0.35;
      if (!onScreenX((x0 + x1) / 2, 10)) continue;
      add((x0 + x1) / 2, -1.45, (ctx) => {
        const a = Pc(x0, -1.45, 1.95), b = Pc(x1, -1.45, 1.95), sag = cam.ks * 0.7;
        ctx.strokeStyle = alpha(PAL.ink, 0.4); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag * 2, b[0], b[1]); ctx.stroke();
        const n = 7, cols = [PAL.coral, PAL.cream, PAL.teal, PAL.mustard, PAL.rose, PAL.lavender];
        for (let j = 1; j < n; j++) {
          const u = j / n, x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u) + sag * 4 * u * (1 - u) + Math.sin(t * 3 + j + i) * 0.6;
          ctx.fillStyle = cols[(j + i) % cols.length]; ctx.beginPath(); ctx.moveTo(x - cam.ks * 0.17, y); ctx.lineTo(x + cam.ks * 0.17, y); ctx.lineTo(x, y + cam.ks * 0.38); ctx.fill();
        }
      }, 0.01);
    }
  }
}
// winter snow and the seasons' drifting petals/leaves are drawn after the grade
export function drawWeatherLife(ctx, _t, night = 0) {
  if (season() !== 3) return;
  const t = atm.t;
  const n = Math.round((cam.W * cam.H) / 2800 * (0.35 + S.weather.rain * 0.65 + S.weather.cloud * 0.2));
  const col = night > 0.08 ? mixHex('#ffffff', PAL.mist, night * 0.45) : '#ffffff';
  for (let i = 0; i < n; i++) {
    const sp = 4.5 + (i % 4) * 1.8;
    const x = (((i * 97.13 + t * (1.0 + (i % 3) * 0.7) + Math.sin(t * 0.28 + i) * 5) % (cam.W + 20)) + cam.W + 20) % (cam.W + 20) - 10;
    const y = ((i * 53.7 + t * sp + atm.fall) % (cam.H + 10)) - 5;
    const r = 0.8 + (i % 3) * 0.45;
    ctx.fillStyle = alpha(col, 0.42 + (i % 3) * 0.11);
    ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, TAU); ctx.fill();
  }
}

// ------------------------------------------------------------------ ground things (depth-sorted with the diorama)
const swingKid = { cloth: 'rose', skin: PAL.skin2, hair: '#6b4a3a', hat: 'none', facing: 1, phase: 0, seed: 11, moving: false, h: 0.7, role: 'child' };
let apiHitBack = null;
export function collectLife(api, t, night) {
  const { add, light, hit } = api;
  apiHitBack = api.hitBack;
  collectRare(api, t, night);
  const top = cam.view === 'top';
  // the Elder Oak
  const el = siteAt('elder');
  if (onScreenX(el.x, 8)) add(el.x, el.z, (ctx) => {
    const p = Pc(el.x, el.z, 0);
    const s = A.elderOakSprite();
    const sc = top ? 0.76 : 1;
    A.blit(ctx, s, p[0], p[1], sc);
    for (const [lx, ly] of s.meta.lanterns) {
      const x = p[0] + lx * cam.ks * sc, y = p[1] + ly * cam.ks * sc;
      if (night > 0.2) { ctx.fillStyle = alpha(PAL.emberHot, 0.8 * night); ctx.beginPath(); ctx.arc(x, y, cam.ks * 0.11 * sc, 0, TAU); ctx.fill(); }
      light(x, y, cam.ks * 1.3 * sc, PAL.peach, night * 0.75);
    }
    // the swing: occupied for a while every couple of minutes by day
    const busy = !isNight() && (t % 130) < 50;
    const [bx, by] = s.meta.bough, len = s.meta.trunkTop * 0.82;
    const ang = busy ? Math.sin(t * 1.9) * 0.42 : Math.sin(t * 0.9) * 0.05 * (0.5 + S.weather.wind);
    const ax = p[0] + bx * cam.ks * sc, ay = p[1] + by * cam.ks * sc;
    const sx = ax + Math.sin(ang) * len * cam.ks * sc, sy = ay + Math.cos(ang) * len * cam.ks * sc;
    ctx.strokeStyle = alpha(PAL.ink, 0.5); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(ax - cam.ks * 0.25 * sc, ay); ctx.lineTo(sx - cam.ks * 0.25 * sc, sy); ctx.moveTo(ax + cam.ks * 0.25 * sc, ay); ctx.lineTo(sx + cam.ks * 0.25 * sc, sy); ctx.stroke();
    if (busy) A.drawPerson(ctx, sx, sy + cam.ks * 0.3 * sc, cam.ks * 0.85 * sc, swingKid, t);
    ctx.fillStyle = PAL.wood; ctx.fillRect(sx - cam.ks * 0.33 * sc, sy - 1, cam.ks * 0.66 * sc, Math.max(2, cam.ks * 0.1 * sc));
    hit(p[0] - s.ax * 0.6 * sc, p[1] - s.ay * 0.9 * sc, p[0] + s.ax * 0.6 * sc, p[1] - cam.ks * 0.5 * sc, 'info', 'elder', tr('lbl.elder'));
  }, 0, { key: 'elder', cover: 'local', bounds: () => worldBox(el.x, el.z, 5.9, 8.2, 1.45) });
  // Biscuit the cat
  if (onScreenX(cat.x) && !api.foregroundCat) add(cat.x, cat.z, (ctx) => {
    drawBiscuit(ctx, t, Pc(cat.x, cat.z, 0), cam.ks * BISCUIT_S, cat);   // the same size as the hearth-cat companion
    const p = P(cat.x, cat.z, 0);
    hit(p[0] - cam.ks * 0.5, p[1] - cam.ks * 0.8, p[0] + cam.ks * 0.5, p[1] + 2, 'info', 'cat', tr('lbl.cat'));
  }, 0.002);
  // deer at the forest edge
  if (M.deer && onScreenX(M.deer.x)) {
    const dz = top ? Math.min(M.deer.z, 3.4) : M.deer.z;
    add(M.deer.x, dz, (ctx) => {
      ctx.globalAlpha = fade(M.deer.u, 0.06);
      const dd = { ...M.deer, z: dz };
      drawDeer(ctx, dd, t, 0, false); drawDeer(ctx, dd, t, -1.3 * dd.face, true);
      ctx.globalAlpha = 1;
    });
  }
  // merchant caravan on the road
  if (M.caravan && onScreenX(M.caravan.x, 8)) {
    add(M.caravan.x, roadZ(M.caravan.x) - 0.55, (ctx) => {
      ctx.globalAlpha = clamp(Math.min((74 - M.caravan.x) / 3, 1));
      drawCaravan(ctx, M.caravan, t);
      ctx.globalAlpha = 1;
    });
    // the wagon, its merchant and the pony are one tap target: it opens the trade card (see ui.js)
    const cp = Pc(M.caravan.x, roadZ(M.caravan.x) - 0.55, 0), s = cam.ks, f = M.caravan.dir;
    const x0 = Math.min(cp[0] - f * s * 2.8, cp[0] + f * s * 1.1), x1 = Math.max(cp[0] - f * s * 2.8, cp[0] + f * s * 1.1);
    if (M.caravan.x < 72) hit(x0, cp[1] - s * 2.5, x1, cp[1] + 2, 'trade', 'caravan', tr('lbl.caravan'));
  }
  if (top && M.balloon) add(-50, 0, (ctx) => drawBalloon(ctx, t, M.balloon, false), 1e6);
}
// bird's-eye: the sky isles pass over as slow, soft shadows
export function drawGroundShadows(ctx, t) {
  if (cam.view !== 'top') return;
  for (const [v, fx, sp] of [[1, 0.3, 0.004], [2, 0.72, 0.003]]) {
    const y = ((t * sp + v * 0.37) % 1.4 - 0.2) * cam.H, x = cam.W * fx, r = cam.W * 0.3 * (v === 2 ? 0.8 : 1);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.55);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(70,55,79,0.12)'); g.addColorStop(1, 'rgba(70,55,79,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.restore();
  }
}
// lanterns rise above everything, so they are drawn after the diorama
export function drawAirLife(ctx, t, light) {
  if (cam.view === 'top') {
    // seen from above: the rainbow arcs over the map, the whale cloud glides by with its shadow
    if (M.rainbow > 0) {
      const a = Math.min(1, (45 - M.rainbow) / 6, M.rainbow / 8) * 0.16, r0 = cam.H * 0.55;
      ctx.lineWidth = Math.max(4, cam.W * 0.03);
      [PAL.rose, PAL.peach, PAL.mustard, PAL.sage, PAL.sky, PAL.lavender].forEach((c, i) => { ctx.strokeStyle = alpha(c, a); ctx.beginPath(); ctx.arc(cam.W / 2, cam.H * 0.85, r0 - i * ctx.lineWidth, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); });
    }
    if (M.whale) {
      const s = whale(), y = -s.h + (cam.H + s.h * 2) * M.whale.u, x = cam.W * 0.5 + Math.sin(t * 0.15) * cam.W * 0.1;
      const k = clamp(cam.W / (cam.ks * 10), 0.6, 1.4);
      ctx.save(); ctx.globalAlpha = 0.14 * fade(M.whale.u, 0.08); ctx.translate(x + cam.ks * 2, y + cam.ks * 3); ctx.scale(k, k * 0.6);
      ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.ellipse(0, -s.ay * 0.35, s.ax * 0.8, s.ay * 0.45, 0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.globalAlpha = 0.8 * fade(M.whale.u, 0.08); A.blit(ctx, s, x, y, k); ctx.globalAlpha = 1;
    }
  }
  if (!M.lanterns) return;
  for (const l of M.lanterns.list) {
    if (l.t < 0) continue;
    const u = l.t / l.life;
    const q = P(l.x + Math.sin(l.t * 0.6 + l.ph) * 0.6, l.z, 2 + l.t * l.vy);
    const a = fade(u, 0.1);
    const r = cam.ks * 0.22;
    ctx.fillStyle = alpha(mixHex(PAL.emberHot, PAL.peach, l.c), 0.95 * a);
    ctx.beginPath(); ctx.roundRect(q[0] - r, q[1] - r * 1.3, r * 2, r * 2.3, r * 0.7); ctx.fill();
    ctx.fillStyle = alpha(PAL.cream, a); ctx.fillRect(q[0] - r * 0.4, q[1] + r * 0.6, r * 0.8, r * 0.35);
    light(q[0], q[1], cam.ks * 1.8, PAL.emberHot, a * 0.9);
  }
}

// ------------------------------------------------------------------ scheduler
export function updateLife(dt) {
  updateCat(dt);
  // seasonal drift: occasional gentle fallen leaves (atmos.js carries the steady motes)
  const sn = season();
  if ((sn === 0 || sn === 2) && Math.random() < dt * 0.35 * live.atmK) {
    live.particles.push({ type: 'leaf', x: rand(-2, 100), z: rand(-5, 5), y: rand(4, 7.5), vx: rand(0.18, 0.42) * (0.6 + S.weather.wind), vz: 0, vy: -0.18, t: 0, life: 9, s: sn === 0 ? 0.11 : 0.14, ph: rand(0, 6),
      col: pick(sn === 0 ? [PAL.blossom, PAL.cream, PAL.rose] : [PAL.autumn, PAL.coral, PAL.mustard]) });
  }
  // rare visitors run on their own slower clock
  for (const k of CREATURE_KEYS) if (M[k]) { M[k].u += dt / M[k].dur; if (M[k].u >= 1) M[k] = null; }
  if (M.stag) M.stag.graze = lerp(M.stag.graze, Math.sin(M.stag.u * 30) > -0.2 ? 1 : 0, 1 - Math.exp(-dt * 1.2));
  M.cnext -= dt * B.rare;
  if (M.cnext <= 0 || M.cforce) {
    M.cnext = rand(240, 480);
    const d = S.day, dawnDusk = (d > 0.2 && d < 0.32) || (d > 0.72 && d < 0.84), day = daylight() > 0.7, night = isNight();
    const opts = [];
    if (sn === 3 && dawnDusk) opts.push('stag');
    if (sn === 2 && day) opts.push('foxes');
    if (sn === 0 && day) opts.push('tortoise');
    if (sn === 1 && night) opts.push('spirit');
    if (sn === 3 && night) opts.push('owl');
    if (day && Math.random() < 0.35) opts.push('dragon');
    const k = M.cforce || (opts.length ? pick(opts) : null);
    M.cforce = null;
    if (k && !M[k]) {
      const dur = { stag: 80, foxes: 70, tortoise: 260, spirit: 90, owl: 120, dragon: 150 }[k];
      M[k] = { u: 0, dur, x: rand(76, 84), z: 4.4, face: Math.random() < 0.5 ? 1 : -1, graze: 1, moving: false };
      const yOff = k === 'dragon' || k === 'spirit' || k === 'owl' ? 2.4 : 0.9;
      const rareTarget = { id: 'cr:' + k, anchor: () => [M[k]?.x ?? 80, M[k]?.z ?? 4.4, yOff], zoom: 2.05, half: [3.2, 2.2], rise: 2.5, alive: () => !!M[k], ring: true };
      see(k, 'cr.' + k + '.m', true, () => { if (M[k]) focusWorldTarget({ ...rareTarget, get label() { return tr('cr.' + k); }, get desc() { return tr('cr.' + k + '.m'); } }); });
      suggestFocus({ ...rareTarget, label: () => tr('focus.sg.rare', { name: tr('cr.' + k) }), sub: () => tr('focus.sg.rare.sub'), ttl: 26, pri: 2 });
    } else if (!k) M.cnext = 60;
  }
  // a festival or celebration brings the merchants by day and lanterns by night
  const festKey = S.fest && S.t < S.fest.until ? S.fest.start : S.celeb?.active && S.t < S.celeb.active.until ? S.celeb.active.until : null;
  if (festActive() && festKey != null) {
    if (M.festC !== festKey && daylight() > 0.6 && !M.caravan) { M.festC = festKey; M.force = 'caravan'; }
    else if (isNight() && M.lanternDay !== Math.floor(S.t / S.dayLen) && !M.lanterns) M.force = 'lanterns';
  }
  const day = daylight(), night = isNight();
  const side = cam.view === 'side';
  // rainbow when rain clears in daylight
  if (S.weather.rain > 0.6) M.wasRain = 1;
  if (M.wasRain && S.weather.rain < 0.3) { M.wasRain = 0; if (day > 0.6) { M.rainbow = 45; see('rainbow', 'm.rainbow', true); } }
  if (M.rainbow > 0) M.rainbow = Math.max(0, M.rainbow - dt);
  // shooting stars on clear nights
  if (night && S.weather.cloud < 0.6) {
    M.starT -= dt;
    if (M.starT <= 0) {
      M.starT = rand(25, 75);
      const hy = side ? horizon() : cam.H * 2;
      M.stars.push({ x: rand(0.15, 0.85) * cam.W, y: rand(0.05, 0.3) * hy, vx: rand(120, 220) * (Math.random() < 0.5 ? -1 : 1), vy: rand(40, 80), t: 0, life: 0.9 });
      see('star', 'm.star', true);
    }
  }
  for (const st of M.stars) st.t += dt * live.atmK;   // what crosses the sky keeps real-time pace at any game speed
  M.stars = M.stars.filter((st) => st.t < st.life);
  // running moments
  if (M.balloon && (M.balloon.u += dt * live.atmK / 80) >= 1) M.balloon = null;
  if (M.whale && (M.whale.u += dt * live.atmK / 110) >= 1) M.whale = null;
  if (M.deer) {
    const d = M.deer;
    d.u += dt / 70;
    d.graze = lerp(d.graze, Math.sin(d.u * 40) > -0.3 ? 1 : 0, 1 - Math.exp(-dt * 1.5));
    if (d.u > 0.85) { d.moving = true; d.x += d.face * -dt * 1.2; }
    if (d.u >= 1) M.deer = null;
  }
  if (M.caravan) {
    const c = M.caravan;
    const foes = live.enemies.some((e) => e.hp > 0);
    if (c.state === 'in') {
      c.x -= dt * 1.6;
      const mkt = PROJECTS.find((p) => p.k === 'market');
      const stopX = projLvl('market') > 0 && mkt ? clamp(projSpot(mkt).x + 2.0, 14, 58) : 30.5;
      if (c.x <= stopX) {
        c.state = 'stop'; c.wait = foes ? 2 : 28;
        const market = projLvl('market');
        if (market) {
          const gold = 300 * market, wood = 100 * market;
          earn('gold', gold, c.x, roadZ(c.x), 2.5);
          earn('wood', wood, c.x - 1, roadZ(c.x), 3.2);
          note('market', gold, wood);
        }
      }
    }
    else if (c.state === 'stop') { c.wait -= dt; if (c.wait <= 0 || foes) { c.state = 'out'; c.dir = 1; c.merchant.facing = 1; } }
    else { c.x += dt * (foes ? 3 : 1.6); if (c.x > 76) M.caravan = null; }
  }
  if (M.lanterns) {
    let alive = false;
    for (const l of M.lanterns.list) { l.t += dt * live.atmK; if (l.t < l.life) alive = true; }
    if (!alive) M.lanterns = null;
  }
  // start something new now and then (never two big moments at once)
  M.next -= dt;
  if (!M.force && (M.next > 0 || M.balloon || M.caravan || M.lanterns || M.whale)) return;
  M.next = rand(110, 240);
  const opts = [];
  const dawnDusk = (S.day > 0.2 && S.day < 0.32) || (S.day > 0.72 && S.day < 0.84);
  if (day > 0.7 && S.weather.rain < 0.3) opts.push('balloon');
  if (day > 0.7 && !live.enemies.some((e) => e.hp > 0)) opts.push('caravan', 'caravan', ...(projLvl('market') ? ['caravan', 'caravan'] : []));
  if (night && S.weather.rain < 0.3 && M.lanternDay !== Math.floor(S.t / S.dayLen)) opts.push('lanterns', 'lanterns');
  if (dawnDusk && !M.deer) opts.push('deer', 'deer');
  if (day > 0.7 && S.weather.cloud > 0.4) opts.push('whale');
  const k = M.force || (opts.length ? pick(opts) : null);
  M.force = null;
  if (!k) { M.next = 30; return; }
  if (k === 'rainbow') { M.rainbow = 45; see('rainbow', 'm.rainbow'); }
  if (k === 'star') { M.starT = 0; }
  if (k === 'balloon') { M.balloon = { u: 0 }; see('balloon', 'm.balloon', true); }
  else if (k === 'whale') { M.whale = { u: 0 }; see('whale', 'm.whale', true); }
  else if (k === 'deer') {
    M.deer = { x: rand(77, 85), z: 4.6, face: Math.random() < 0.5 ? 1 : -1, u: 0, graze: 1, moving: false };
    see('deer', 'm.deer', true, () => { if (M.deer) focusWorldTarget({ id: 'seen:deer', label: tr('focus.sg.deer'), desc: tr('focus.sg.deer.sub'), anchor: () => [M.deer?.x ?? 80, M.deer?.z ?? 4.6, 0.9], zoom: 2, subject: 1.5, half: [3, 2], rise: 2, alive: () => !!M.deer }); });
  }
  else if (k === 'caravan') {
    M.caravan = { x: 74, dir: -1, state: 'in', wait: 0, merchant: { cloth: 'teal', cloth2: 'cream', skin: PAL.skin2, hair: '#3e3040', hat: 'cap', capc: 'mustard', facing: -1, phase: 0, seed: 5, moving: false, h: 1, role: 'merchant' } };
    see('caravan', 'm.caravan', true, () => { if (M.caravan) focusWorldTarget({ id: 'seen:caravan', label: tr('focus.sg.caravan'), desc: tr('focus.sg.caravan.sub'), anchor: () => [M.caravan?.x ?? 30, roadZ(M.caravan?.x ?? 30), 0.9], zoom: 2, subject: 2, half: [3, 2], rise: 2, alive: () => !!M.caravan }); });
  } else if (k === 'lanterns') {
    M.lanternDay = Math.floor(S.t / S.dayLen);
    const homes = S.houses.filter((h) => h.lvl > 0);
    const r = mulberry((S.t * 1000) | 0);
    const list = [];
    for (let i = 0; i < 16; i++) {
      const h = homes.length ? homes[i % homes.length] : { x: 20, z: 0 };
      list.push({ x: h.x + (r() - 0.5) * 3, z: h.z - 0.5, t: -i * 1.6 - r() * 1.5, life: 26 + r() * 8, vy: 0.45 + r() * 0.25, ph: r() * 6, c: r() });
    }
    M.lanterns = { list };
    see('lanterns', 'm.lanterns');
  }
}
// for testing from the console: CD.life.start('balloon')
export const lifeDebug = { M, cat, start(k) { if (CREATURE_KEYS.includes(k)) { M[k] = null; M.cforce = k; return; } M.balloon = M.caravan = M.lanterns = M.whale = M.deer = null; M.force = k; } };

// The wild creatures for the Lab's contact sheet, each at the sheet's origin and scale: the painters place themselves in
// the world (Pc), so the sheet moves the world under them instead.
export const WILD_SHEET = ['fox', 'fox kits', 'deer', 'white stag', 'tortoise', 'owl', 'dragonling'];
export function drawWildForSheet(g, kind, ks, t) {
  const x = 30, z = -5, q = Pc(x, z, 0), f = ks / Math.max(1, cam.ks);
  g.save(); g.scale(f, f);
  if (kind === 'owl') drawOwl(g, 0, 0, cam.ks * 0.8, t);
  else if (kind === 'dragonling') drawDragonling(g, 0, 0, cam.ks * 0.9, t, true);
  else {
    g.translate(-q[0], -q[1]);
    if (kind === 'fox') drawFox(g, x, z, cam.ks * 0.95, 1, t, false, false);
    else if (kind === 'fox kits') { drawFox(g, x - 0.5, z, cam.ks * 0.57, 1, t, true, true); drawFox(g, x + 0.5, z, cam.ks * 0.57, -1, t + 0.5, true, false); }
    else if (kind === 'deer') drawDeer(g, { x, z, face: 1, graze: 0, moving: false }, t, 0, false);
    else if (kind === 'white stag') drawDeer(g, { x, z, face: 1, graze: 0, moving: false }, t, 0, false, true);
    else if (kind === 'tortoise') drawTortoise(g, x, z, t);
  }
  g.restore();
}
