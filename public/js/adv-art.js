// The storybook cast of the expedition pane: the three adventurers, the people met on the road, the eight
// guardians, the skirmish foes, and the comic-book effects (impact stars, slashes, comets, cut-in panels).
// Everything is drawn in local space around a foot point and sized by `s` (px per body-height unit).
import { PAL, alpha, mixHex, shade, tint, clamp, lerp, TAU } from './util.js';
import { t as tr, addText } from './i18n.js';
import * as A from './art.js';

addText({
  'adv.sfx.slash': 'WHAM!', 'adv.sfx.comet': 'ZAP!', 'adv.sfx.volley': 'TWANG!', 'adv.sfx.boom': 'BOOM!', 'adv.sfx.aid': 'GLOW!',
  'adv.chapter': 'Chapter {n}', 'adv.chapter.boss': 'Chapter {n} · {name}',
  'adv.cutin.aegis': 'Aegis Ward', 'adv.party': 'Party',
}, {
  'adv.sfx.slash': 'ผัวะ!', 'adv.sfx.comet': 'ปึ้ง!', 'adv.sfx.volley': 'วืดด!', 'adv.sfx.boom': 'ตูม!', 'adv.sfx.aid': 'วิ้ง!',
  'adv.chapter': 'บทที่ {n}', 'adv.chapter.boss': 'บทที่ {n} · {name}',
  'adv.cutin.aegis': 'โล่ปกป้อง', 'adv.party': 'คณะ',
}, {});

const F = (g, c) => { g.fillStyle = c; return g; };
const EL = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU); };
const CI = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, TAU); };
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const edge = (g, col, w = 1) => { g.strokeStyle = alpha(shade(col, 0.55), 0.85); g.lineWidth = Math.max(0.9, w); g.stroke(); };
const star4 = (g, x, y, r, col, a = 1) => {
  g.fillStyle = alpha(col, a); g.beginPath();
  g.moveTo(x, y - r); g.quadraticCurveTo(x + r * 0.12, y - r * 0.12, x + r, y); g.quadraticCurveTo(x + r * 0.12, y + r * 0.12, x, y + r);
  g.quadraticCurveTo(x - r * 0.12, y + r * 0.12, x - r, y); g.quadraticCurveTo(x - r * 0.12, y - r * 0.12, x, y - r); g.fill();
};

// ------------------------------------------------------------------ comic effects
// a spiky inked burst: the universal "that landed" mark
export function impactStar(g, x, y, r, col, u = 0, rot = 0) {
  const n = 8, k = 0.6 + u * 0.7, R = r * k, fade = 1 - u * u;
  g.save(); g.translate(x, y); g.rotate(rot + u * 0.5);
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, rr = i % 2 ? R * 0.46 : R * (0.92 + ((i * 5) % 3) * 0.12); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  g.closePath();
  g.fillStyle = alpha(col, 0.95 * fade); g.fill();
  g.lineWidth = Math.max(1.2, r * 0.1); g.strokeStyle = alpha('#3b2e45', 0.6 * fade); g.stroke();
  g.fillStyle = alpha('#fffbe8', 0.95 * fade); CI(g, 0, 0, R * 0.3); g.fill();
  g.restore();
}
// radiating speed lines from a point (focus on a character, a hit, a reveal)
export function speedLines(g, cx, cy, r0, r1, n, col, a, seed = 0, t = 0) {
  g.save(); g.fillStyle = alpha(col, a);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + seed + Math.sin(t * 13 + i * 3.1) * 0.012, w = 0.035 + ((i * 7) % 5) * 0.012;
    g.beginPath(); g.moveTo(cx + Math.cos(ang - w) * r1, cy + Math.sin(ang - w) * r1); g.lineTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0); g.lineTo(cx + Math.cos(ang + w) * r1, cy + Math.sin(ang + w) * r1); g.closePath(); g.fill();
  }
  g.restore();
}
// bold slanted sound-effect lettering with a thick ink outline
export function sfxText(g, text, x, y, size, col, a, rot = -0.12, pop = 1) {
  g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot); g.scale(pop, pop);
  g.font = `900 italic ${size}px "Segoe UI", "Leelawadee UI", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = Math.max(3, size * 0.26); g.strokeStyle = '#3b2e45'; g.strokeText(text, 0, 0);
  g.lineWidth = Math.max(1.5, size * 0.1); g.strokeStyle = '#fffbe8'; g.strokeText(text, 0, 0);
  g.fillStyle = col; g.fillText(text, 0, 0);
  g.restore();
}

// ------------------------------------------------------------------ the adventurers
const HJOB = ['vanguard', 'arcanist', 'ranger'], HH = [1.0, 0.94, 0.84], HRING = ['#e8b95a', '#a98be0', '#6fc4a3'];
const heroCache = new Map();
function heroPerson(i, pDef, out, hat) {
  const key = i + out.c1 + out.accent + hat;
  let p = heroCache.get(key);
  if (!p) {
    if (heroCache.size > 40) heroCache.clear();
    p = { cloth: out.c1, cloth2: out.c2, skin: pDef.skin, hair: pDef.hair, hat, capc: out.accent, plume: 'coral', facing: 1, phase: 0, seed: 11 + i * 13, moving: false, h: HH[i], role: 'hero', job: HJOB[i] };
    heroCache.set(key, p);
  }
  return p;
}
export function drawHero(g, px, py, s, i, pDef, hData, out, st, t) {
  const p = heroPerson(i, pDef, out, hData?.hat || 'plume');
  const f = st.facing || 1, H = s * 1.2 * HH[i];
  p.facing = f; p.moving = !!st.moving; p.phase = t * 11 + i * 1.4; p.glance = st.glance;
  p.emote = st.emote; p.speaking = !!st.talk; p.back = !!st.back;
  g.save(); g.translate(px, py);
  // a coloured ground ring: each hero is findable by colour even at a glance
  g.strokeStyle = alpha(HRING[i], 0.55); g.lineWidth = Math.max(1.2, s * 0.06); EL(g, 0, 0, H * 0.46, H * 0.12); g.stroke();
  if (st.sit) { g.translate(0, H * 0.02); g.scale(1, 0.84); }
  if (st.hurt > 0) { g.translate(-f * st.hurt * H * 0.12, 0); g.rotate(-f * st.hurt * 0.14); }
  g.restore();
  g.save(); g.translate(px, py);
  if (st.sit) { g.translate(0, 0); g.scale(1, 0.86); }
  if (st.hurt > 0) { g.translate(-f * st.hurt * H * 0.12, 0); g.rotate(-f * st.hurt * 0.12); }
  if (st.talk) g.translate(0, -Math.abs(Math.sin(t * 7 + i)) * H * 0.014);   // a nod with each phrase
  A.drawPerson(g, 0, 0, H, p, t);
  const hx = f * H * 0.1, hy = -H * 0.48;   // where the hand ends up
  const cast = st.cast, sway = Math.sin(t * 3 + i) * 0.05;
  if (i === 0) {   // Aerin: a bright blade and, when she guards, a glowing aegis
    g.save(); g.translate(hx, hy); g.scale(f, 1); g.rotate(cast ? -1.35 + (1 - cast) * 0.9 : -0.45 + sway);
    const L = H * 0.78;
    g.fillStyle = '#f4efe4'; poly(g, [[-H * 0.035, 0], [-H * 0.03, -L], [0, -L - H * 0.08], [H * 0.03, -L], [H * 0.035, 0]]); g.fill(); edge(g, '#f4efe4', 1);
    g.fillStyle = alpha('#ffffff', 0.7); g.fillRect(-H * 0.01, -L * 0.95, H * 0.02, L * 0.9);
    g.fillStyle = PAL.gold; g.fillRect(-H * 0.11, -H * 0.02, H * 0.22, H * 0.05); g.fillStyle = PAL.woodDark; g.fillRect(-H * 0.02, H * 0.03, H * 0.04, H * 0.11);
    if (cast) { star4(g, 0, -L, H * 0.22 * cast, '#fff6c8', 0.95); }
    g.restore();
    if (st.shielded) {
      const pu = 0.85 + 0.15 * Math.sin(t * 5);
      A.drawGlow(g, f * H * 0.38, -H * 0.55, H * 0.7 * pu, PAL.gold, 0.45);
      g.fillStyle = PAL.gold; EL(g, f * H * 0.36, -H * 0.55, H * 0.2, H * 0.28); g.fill(); edge(g, PAL.gold, Math.max(1, H * 0.035));
      g.fillStyle = '#fff6d8'; CI(g, f * H * 0.36, -H * 0.55, H * 0.09); g.fill();
      speedLines(g, f * H * 0.36, -H * 0.55, H * 0.1, H * 0.26, 8, '#fff6d8', 0.7, t, t);
    }
  } else if (i === 1) {   // Lira: a paintbrush staff whose orb brightens when she casts
    g.save(); g.translate(f * H * 0.3, 0);
    g.strokeStyle = '#7b5844'; g.lineWidth = Math.max(1.6, H * 0.06); g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -H * 0.02); g.lineTo(f * H * 0.03, -H * 1.18); g.stroke();
    g.strokeStyle = PAL.gold; g.lineWidth = Math.max(1, H * 0.035); g.beginPath(); g.moveTo(-H * 0.04, -H * 0.5); g.lineTo(H * 0.07, -H * 0.5); g.stroke();
    const oy = -H * 1.22, ox = f * H * 0.03, r = H * (0.12 + (cast ? 0.07 * cast : 0));
    A.drawGlowSignal(g, ox, oy, r * (cast ? 4.5 : 3), PAL.core, cast ? 0.85 : 0.55);
    g.fillStyle = PAL.core; CI(g, ox, oy, r); g.fill(); edge(g, PAL.core, 1);
    g.fillStyle = '#ffffff'; CI(g, ox - r * 0.3, oy - r * 0.3, r * 0.34); g.fill();
    if (cast) for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; star4(g, ox + Math.cos(a) * r * 2, oy + Math.sin(a) * r * 1.6, r * 0.5, '#fff0b0', 0.9 * cast); }
    g.restore();
  } else {   // Pip: a quiver of fletched arrows and a short bow, drawn when she shoots
    g.save(); g.translate(-f * H * 0.26, -H * 0.78); g.rotate(-0.35 * f);
    g.fillStyle = '#8b5e3f'; g.beginPath(); g.roundRect(-H * 0.06, 0, H * 0.12, H * 0.34, H * 0.03); g.fill(); edge(g, '#8b5e3f', 1);
    for (let k = 0; k < 3; k++) { g.fillStyle = [PAL.coral, PAL.cream, PAL.sage][k]; poly(g, [[(k - 1) * H * 0.045, 0], [(k - 1) * H * 0.045 - H * 0.03, -H * 0.12], [(k - 1) * H * 0.045 + H * 0.03, -H * 0.12]]); g.fill(); }
    g.restore();
    g.save(); g.translate(f * H * 0.3, -H * 0.55); g.scale(f, 1);
    const draw = cast ? 0.5 + 0.5 * cast : 0;
    g.strokeStyle = '#8b5e3f'; g.lineWidth = Math.max(1.6, H * 0.06); g.lineCap = 'round'; g.beginPath(); g.arc(-H * 0.12, 0, H * 0.4, -1.15, 1.15); g.stroke();
    g.strokeStyle = alpha('#fffbe8', 0.9); g.lineWidth = Math.max(1, H * 0.02); g.beginPath(); g.moveTo(H * 0.05, -H * 0.36); g.lineTo(-H * 0.1 - draw * H * 0.22, 0); g.lineTo(H * 0.05, H * 0.36); g.stroke();
    if (cast) { g.strokeStyle = PAL.woodDark; g.lineWidth = Math.max(1.2, H * 0.04); g.beginPath(); g.moveTo(-H * 0.1 - draw * H * 0.22, 0); g.lineTo(H * 0.38, 0); g.stroke(); g.fillStyle = PAL.stone; poly(g, [[H * 0.38, -H * 0.05], [H * 0.5, 0], [H * 0.38, H * 0.05]]); g.fill(); }
    g.restore();
  }
  g.restore();
}

// ------------------------------------------------------------------ the people met on the road
const npcCache = {};
// what the person met on the road is doing right now: set by the stage before drawing
export const npcAct = { talk: false, emote: undefined };
function npcPerson(id, o) {
  const p = (npcCache[id] ||= { cloth: 'sage', cloth2: 'cream', skin: PAL.skin2, hair: '#5a4140', hat: 'none', facing: -1, phase: 0, seed: 5, moving: false, h: 1.05, role: id, job: id, ...o });
  p.speaking = npcAct.talk; p.emote = npcAct.emote;
  return p;
}
// every figure faces left, toward the party, and gives the odd wave
export function drawNpc(g, evId, nx, gy, s, t, sailing) {
  const bob = Math.sin(t * 2.5) * s * 0.04, wave = Math.max(0, Math.sin(t * 0.9)) * 0.55;
  g.save(); g.translate(nx, gy);
  if (sailing) { // a small skiff so nothing floats on the sea
    g.fillStyle = '#7e553d'; poly(g, [[-s * 0.85, -s * 0.08], [s * 1.35, -s * 0.08], [s * 1.05, s * 0.38], [-s * 0.55, s * 0.38]]); g.fill(); edge(g, '#7e553d', 1.2);
    g.fillStyle = alpha('#fff', 0.3); g.fillRect(-s * 0.7, s * 0.05, s * 1.8, s * 0.04);
  }
  if (evId === 'fox') {
    // a blossom spirit fox: a fan of nine tails, a glowing mark, petals on the breeze
    const fur = '#fff3ea', pink = '#e890a4';
    for (let i = 0; i < 9; i++) {
      const a = -0.5 + (i / 8) * 1.7 + Math.sin(t * 1.8 + i) * 0.06, L = s * (0.95 + (i % 2) * 0.12);
      g.save(); g.translate(s * 0.35, -s * 0.4); g.rotate(a - Math.PI * 0.25);
      g.fillStyle = i % 2 ? '#ffe3dc' : fur; g.beginPath(); g.moveTo(0, -s * 0.07); g.quadraticCurveTo(L * 0.7, -s * 0.34, L, -s * 0.05); g.quadraticCurveTo(L * 0.7, s * 0.2, 0, s * 0.07); g.fill(); edge(g, '#e8b8b0', 1);
      g.fillStyle = pink; g.beginPath(); g.moveTo(L * 0.72, -s * 0.18); g.quadraticCurveTo(L, -s * 0.05, L * 0.98, -s * 0.03); g.quadraticCurveTo(L * 0.85, s * 0.1, L * 0.7, s * 0.12); g.fill();
      g.restore();
    }
    g.fillStyle = fur; EL(g, 0, -s * 0.34 + bob, s * 0.38, s * 0.3); g.fill(); edge(g, '#d9b8b0', 1);
    g.fillStyle = '#ffd9d0'; EL(g, -s * 0.05, -s * 0.22 + bob, s * 0.2, s * 0.16); g.fill();
    g.fillStyle = fur; CI(g, -s * 0.3, -s * 0.66 + bob, s * 0.25); g.fill(); edge(g, '#d9b8b0', 1);
    g.fillStyle = pink; poly(g, [[-s * 0.46, -s * 0.78 + bob], [-s * 0.4, -s * 1.12 + bob], [-s * 0.22, -s * 0.84 + bob]]); g.fill(); poly(g, [[-s * 0.26, -s * 0.84 + bob], [-s * 0.14, -s * 1.1 + bob], [-s * 0.06, -s * 0.74 + bob]]); g.fill();
    g.fillStyle = '#3b2e45'; EL(g, -s * 0.38, -s * 0.68 + bob, s * 0.04, s * 0.03); g.fill(); EL(g, -s * 0.24, -s * 0.68 + bob, s * 0.04, s * 0.03); g.fill();
    g.fillStyle = '#3b2e45'; CI(g, -s * 0.5, -s * 0.6 + bob, s * 0.025); g.fill();
    star4(g, -s * 0.3, -s * 0.8 + bob, s * 0.11, '#ff9fb8', 0.95);   // the forehead mark
    for (let i = 0; i < 4; i++) { const u = ((t * 0.3 + i * 0.27) % 1); g.fillStyle = alpha('#f4bac6', 0.85 * (1 - u)); EL(g, s * (0.1 + i * 0.3) - u * s * 0.4, -s * (0.5 + u * 0.9), s * 0.07, s * 0.035, u * 4); g.fill(); }
  } else if (evId === 'monolith') {
    A.drawGlow(g, 0, -s * 1.3, s * 2.8, '#90ebe8', 0.6);
    g.fillStyle = '#c8c4cf'; poly(g, [[-s * 0.36, 0], [-s * 0.22, -s * 2.0], [s * 0.22, -s * 2.0], [s * 0.36, 0]]); g.fill(); edge(g, '#c8c4cf', 1.5);
    g.fillStyle = alpha('#fff', 0.35); poly(g, [[-s * 0.3, -s * 0.05], [-s * 0.18, -s * 1.95], [-s * 0.08, -s * 1.95], [-s * 0.14, -s * 0.05]]); g.fill();
    g.strokeStyle = alpha('#90ebe8', 0.95); g.lineWidth = Math.max(1, s * 0.05);
    for (let i = 0; i < 4; i++) { const y = -s * (0.5 + i * 0.4); g.beginPath(); g.moveTo(-s * 0.1, y); g.lineTo(s * 0.02, y - s * 0.12); g.lineTo(s * 0.1, y); g.stroke(); }
    g.strokeStyle = PAL.gold; g.lineWidth = Math.max(1.4, s * 0.06);
    g.beginPath(); g.ellipse(0, -s * 1.3 + bob, s * 0.6, s * 0.16, t * 0.8, 0, TAU); g.stroke();
    g.fillStyle = PAL.gold; CI(g, Math.cos(t * 2) * s * 0.6, -s * 1.3 + bob + Math.sin(t * 2) * s * 0.16, s * 0.07); g.fill();
  } else if (evId === 'merchant') {
    // a travelling stall: striped awning, hanging lanterns, crates, and a cheerful seller with a big hat
    g.fillStyle = '#9c6e4b'; g.fillRect(s * 0.3, -s * 0.5, s * 1.25, s * 0.5); edge(g, '#9c6e4b', 1.2);
    g.fillStyle = '#b98558'; g.fillRect(s * 0.3, -s * 0.5, s * 1.25, s * 0.08);
    for (const [k, c] of [[0.5, PAL.coral], [0.8, PAL.gold], [1.1, PAL.sage], [1.35, PAL.rose]]) { g.fillStyle = c; CI(g, s * k, -s * 0.6, s * 0.11); g.fill(); }   // wares
    g.strokeStyle = PAL.woodDark; g.lineWidth = Math.max(1.3, s * 0.05); g.beginPath(); g.moveTo(s * 0.3, -s * 0.5); g.lineTo(s * 0.3, -s * 1.75); g.moveTo(s * 1.55, -s * 0.5); g.lineTo(s * 1.55, -s * 1.75); g.stroke();
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? PAL.cream : PAL.coral; const x0 = s * (0.2 + i * 0.28), x1 = s * (0.48 + i * 0.28); poly(g, [[x0, -s * 1.82], [x1, -s * 1.82], [x1, -s * 1.55], [(x0 + x1) / 2, -s * 1.43], [x0, -s * 1.55]]); g.fill(); }
    for (const k of [0.6, 1.4]) { const sw = Math.sin(t * 2 + k) * s * 0.04; g.strokeStyle = PAL.ink; g.lineWidth = 1; g.beginPath(); g.moveTo(s * k, -s * 1.43); g.lineTo(s * k + sw, -s * 1.25); g.stroke(); A.drawGlow(g, s * k + sw, -s * 1.17, s * 0.4, PAL.emberHot, 0.55); g.fillStyle = PAL.emberHot; g.beginPath(); g.roundRect(s * k + sw - s * 0.06, -s * 1.25, s * 0.12, s * 0.16, s * 0.03); g.fill(); }
    const p = npcPerson('merchant', { cloth: 'sage', hat: 'straw', h: 1.05, seed: 6 }); p.greeting = wave;
    A.drawPerson(g, 0, -bob, s, p, t);
  } else if (evId === 'pirate') {
    const p = npcPerson('pirate', { cloth: 'coral', cloth2: 'cream', hat: 'tricorn', hair: '#2e2630', tool: 'sword', seed: 9, h: 1.08, skin: PAL.skin3 }); p.greeting = wave * 0.6;
    A.drawPerson(g, 0, -bob, s, p, t);
    g.fillStyle = '#2e2630'; CI(g, -s * 0.02, -s * 1.1 - bob, s * 0.055); g.fill();   // an eyepatch
    const hop = Math.abs(Math.sin(t * 2.2)) * s * 0.05;   // a parrot on the shoulder
    g.fillStyle = PAL.coral; EL(g, s * 0.2, -s * 0.9 - hop, s * 0.08, s * 0.12); g.fill(); g.fillStyle = PAL.teal; EL(g, s * 0.24, -s * 0.78 - hop, s * 0.04, s * 0.1, 0.4); g.fill(); g.fillStyle = PAL.gold; poly(g, [[s * 0.12, -s * 0.94 - hop], [s * 0.04, -s * 0.9 - hop], [s * 0.12, -s * 0.88 - hop]]); g.fill();
    if (sailing) { g.fillStyle = PAL.coral; poly(g, [[s * 0.75, -s * 0.08], [s * 0.75, -s * 1.5], [s * 1.3, -s * 0.9]]); g.fill(); g.strokeStyle = PAL.woodDark; g.lineWidth = 1.5; g.beginPath(); g.moveTo(s * 0.75, -s * 0.08); g.lineTo(s * 0.75, -s * 1.55); g.stroke(); }
  } else if (evId === 'oasis') {
    // a caravan trader and a patient camel with a laden hump
    const cx = s * 1.65;
    g.fillStyle = '#cfa56e'; g.strokeStyle = '#cfa56e'; g.lineCap = 'round'; g.lineWidth = s * 0.1;
    for (const x of [-s * 0.45, -s * 0.28, s * 0.22, s * 0.4]) { g.beginPath(); g.moveTo(cx + x, -s * 0.55); g.lineTo(cx + x, -s * 0.03); g.stroke(); }
    EL(g, cx, -s * 0.78 + bob * 0.5, s * 0.62, s * 0.3); g.fill(); edge(g, '#cfa56e', 1);
    EL(g, cx - s * 0.18, -s * 1.12, s * 0.18, s * 0.2); g.fill(); EL(g, cx + s * 0.2, -s * 1.1, s * 0.16, s * 0.18); g.fill();
    g.beginPath(); g.moveTo(cx - s * 0.5, -s * 0.9); g.quadraticCurveTo(cx - s * 0.78, -s * 1.5, cx - s * 0.9, -s * 1.35); g.lineWidth = s * 0.16; g.stroke();
    EL(g, cx - s * 0.98, -s * 1.38, s * 0.18, s * 0.11, 0.3); g.fill(); g.fillStyle = '#3b2e45'; CI(g, cx - s * 1.02, -s * 1.42, s * 0.025); g.fill();
    g.fillStyle = PAL.teal; g.beginPath(); g.roundRect(cx - s * 0.28, -s * 1.22, s * 0.56, s * 0.2, s * 0.04); g.fill(); g.fillStyle = PAL.rose; g.fillRect(cx - s * 0.28, -s * 1.14, s * 0.56, s * 0.04);   // a tasselled saddle blanket
    g.fillStyle = '#b98558'; CI(g, cx + s * 0.08, -s * 1.42, s * 0.18); g.fill(); edge(g, '#b98558', 1);   // a bundle
    const p = npcPerson('caravan', { cloth: '#d98f54', cloth2: '#f6ebd2', hat: 'turban', capc: 'cream', hair: '#3e3040', seed: 14, skin: PAL.skin3, h: 1.04, tool: 'cane' }); p.greeting = wave;
    A.drawPerson(g, 0, -bob, s, p, t);
  } else if (evId === 'rail') {
    // a lantern-rail miner with a cart of glowing crystals
    g.strokeStyle = '#6a5d7a'; g.lineWidth = Math.max(1.5, s * 0.07); g.beginPath(); g.moveTo(-s * 0.5, -s * 0.02); g.lineTo(s * 2.0, -s * 0.02); g.stroke();
    g.fillStyle = '#8a6f5e'; poly(g, [[s * 0.4, -s * 0.62], [s * 1.5, -s * 0.62], [s * 1.35, -s * 0.12], [s * 0.55, -s * 0.12]]); g.fill(); edge(g, '#8a6f5e', 1.2);
    g.fillStyle = PAL.stoneDark; CI(g, s * 0.7, -s * 0.08, s * 0.1); g.fill(); CI(g, s * 1.25, -s * 0.08, s * 0.1); g.fill();
    for (const [x, y, c] of [[0.6, 0.8, '#9be7e5'], [0.95, 0.95, '#d6a8f0'], [1.25, 0.78, '#9be7e5'], [0.8, 0.72, '#f3ca7a']]) { g.fillStyle = c; poly(g, [[s * x, -s * (y - 0.28)], [s * (x + 0.14), -s * (y - 0.08)], [s * x, -s * (y + 0.1)], [s * (x - 0.14), -s * (y - 0.08)]].map(([a, b]) => [a, b])); g.fill(); edge(g, c, 1); }
    A.drawGlow(g, s * 0.95, -s * 0.95, s * 1.1, '#9be7e5', 0.4 + 0.15 * Math.sin(t * 2));
    const p = npcPerson('miner', { cloth: '#8b6b52', cloth2: '#e9dcc6', hat: 'minerHelm', hair: '#3e3040', tool: 'pick', seed: 17, h: 1.0 }); p.greeting = wave;
    A.drawPerson(g, 0, -bob, s, p, t);
  } else if (evId === 'observatory') {
    // an astronomer beside a brass telescope aimed at the sky
    g.strokeStyle = PAL.woodDark; g.lineWidth = Math.max(1.4, s * 0.06); g.beginPath(); g.moveTo(s * 0.9, -s * 0.85); g.lineTo(s * 0.55, 0); g.moveTo(s * 0.9, -s * 0.85); g.lineTo(s * 1.25, 0); g.moveTo(s * 0.9, -s * 0.85); g.lineTo(s * 0.9, 0); g.stroke();
    g.save(); g.translate(s * 0.9, -s * 0.9); g.rotate(-0.95); g.fillStyle = '#c9a55e'; g.fillRect(-s * 0.1, -s * 0.9, s * 0.2, s * 0.95); g.fillStyle = '#a9854a'; g.fillRect(-s * 0.12, -s * 0.95, s * 0.24, s * 0.12); g.fillRect(-s * 0.1, -s * 0.4, s * 0.2, s * 0.06); edge(g, '#c9a55e', 1); g.restore();
    star4(g, s * 1.45, -s * 1.9, s * 0.14 + Math.sin(t * 3) * s * 0.03, '#fff0b0', 0.95);
    const p = npcPerson('astronomer', { cloth: '#6a5a92', cloth2: '#e9dcc6', hat: 'wizard', hair: '#e8e2da', seed: 21, h: 1.0 }); p.greeting = wave;
    A.drawPerson(g, 0, -bob, s, p, t);
  } else if (evId === 'shrine') {
    // a masked shrine keeper with a lantern, a little torii gate behind
    g.fillStyle = PAL.roofRed; g.fillRect(s * 0.75, -s * 1.7, s * 0.14, s * 1.7); g.fillRect(s * 1.6, -s * 1.7, s * 0.14, s * 1.7);
    g.fillRect(s * 0.6, -s * 1.7, s * 1.28, s * 0.14); g.fillStyle = PAL.woodDark; g.fillRect(s * 0.72, -s * 1.45, s * 1.04, s * 0.09);
    A.drawGlow(g, s * 1.17, -s * 0.95, s * 1.3, PAL.emberHot, 0.35 + 0.1 * Math.sin(t * 2));
    const p = npcPerson('shrinekeeper', { cloth: '#6a5678', cloth2: '#f4e3c3', hat: 'mask', hair: '#2e2630', tool: 'lantern', seed: 25, h: 1.05 }); p.greeting = wave * 0.5;
    A.drawPerson(g, 0, -bob, s, p, t);
    A.drawGlow(g, s * 0.27, -s * 0.45 - bob, s * 0.9, PAL.emberHot, 0.5);
  } else {   // a generic friendly traveller
    const p = npcPerson('traveller', { cloth: 'sage', hat: 'hood', seed: 3 }); p.greeting = wave;
    A.drawPerson(g, 0, -bob, s, p, t);
  }
  g.restore();
}

// a guardian must never melt into its own realm: if its coat sits too close to the scenery in value, push it lighter or darker
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
export function contrastWith(col, bgs) {
  if (typeof col !== 'string' || col[0] !== '#' || col.length !== 7) return col;
  const lc = lum(col);
  let worst = 1, avg = 0, n = 0;
  for (const b of bgs) { if (typeof b !== 'string' || b[0] !== '#' || b.length !== 7) continue; const d = Math.abs(lum(b) - lc); worst = Math.min(worst, d); avg += lum(b); n++; }
  if (!n || worst > 0.17) return col;
  return avg / n > lc ? mixHex(col, '#2d2438', 0.34) : mixHex(col, '#fff6e6', 0.38);
}

// ------------------------------------------------------------------ the eight guardians
// local space: origin near the body's centre, +x away from the party (the guardian faces left), bs = size
export function drawBossModel(g, kind, bs, col, glow, t, o) {
  const body = o.flash ? '#fff6e5' : col, dark = shade(body, 0.32), lite = tint(body, 0.3);
  const tele = o.tele, lean = tele ? Math.sin(t * 30) * bs * 0.012 : 0;
  g.save(); g.translate(lean, 0);
  if (kind === 'leviathan') {
    g.fillStyle = alpha('#eefbff', 0.75); EL(g, 0, bs * 0.7, bs * 1.0, bs * 0.2); g.fill();
    // coils rise out of the sea; a spined fin runs along them
    for (let i = 3; i >= 0; i--) { const cx = bs * (0.55 - i * 0.34) + Math.sin(t * 2.2 + i) * bs * 0.03, cy = bs * (0.42 - i * 0.02), r = bs * (0.34 - i * 0.03); F(g, i % 2 ? dark : body); CI(g, cx, cy, r); g.fill(); edge(g, body, 1.5); g.fillStyle = alpha(lite, 0.55); for (let k = 0; k < 4; k++) { EL(g, cx - r * 0.2 + (k % 2) * r * 0.3, cy - r * 0.2 + k * r * 0.2, r * 0.18, r * 0.1); g.fill(); } }
    g.fillStyle = glow; for (let i = 0; i < 4; i++) poly(g, [[bs * (0.5 - i * 0.34), bs * 0.1], [bs * (0.55 - i * 0.34), -bs * 0.1 - (i % 2) * bs * 0.1], [bs * (0.62 - i * 0.34), bs * 0.1]]), g.fill();
    g.strokeStyle = body; g.lineCap = 'round'; g.lineWidth = bs * 0.34; g.beginPath(); g.moveTo(-bs * 0.1, bs * 0.3); g.bezierCurveTo(-bs * 0.5, bs * 0.1, -bs * 0.6, -bs * 0.3, -bs * 0.42, -bs * 0.42); g.stroke();   // neck
    F(g, body); EL(g, -bs * 0.52, -bs * 0.5, bs * 0.3, bs * 0.2, -0.25); g.fill(); edge(g, body, 1.6);
    g.fillStyle = dark; poly(g, [[-bs * 0.72, -bs * 0.42], [-bs * 0.5, -bs * 0.36], [-bs * 0.66, -bs * 0.3]]); g.fill();   // the jaw
    g.fillStyle = '#fff6e8'; for (let i = 0; i < 4; i++) poly(g, [[-bs * (0.72 - i * 0.05), -bs * 0.4], [-bs * (0.7 - i * 0.05), -bs * 0.32], [-bs * (0.68 - i * 0.05), -bs * 0.4]]), g.fill();
    g.fillStyle = glow; poly(g, [[-bs * 0.46, -bs * 0.66], [-bs * 0.3, -bs * 1.0], [-bs * 0.34, -bs * 0.62]]); g.fill();
    g.fillStyle = tele ? '#ff9d7e' : '#fff6c8'; CI(g, -bs * 0.6, -bs * 0.55, bs * 0.05); g.fill();
    for (let i = 0; i < 5; i++) { const u = (t * 0.6 + i / 5) % 1; g.fillStyle = alpha('#eefbff', 0.8 * (1 - u)); CI(g, -bs * 0.9 + i * bs * 0.4, bs * 0.7 - u * bs * 0.5, bs * 0.05 * (1 - u) + 1); g.fill(); }
  } else if (kind === 'stag') {
    g.strokeStyle = dark; g.lineCap = 'round'; g.lineWidth = Math.max(2, bs * 0.08);
    for (const lx of [-bs * 0.34, -bs * 0.16, bs * 0.2, bs * 0.38]) { g.beginPath(); g.moveTo(lx, bs * 0.2); g.lineTo(lx + Math.sin(t * 2 + lx) * bs * 0.03, bs * 0.78); g.stroke(); }
    F(g, body); EL(g, bs * 0.05, bs * 0.06, bs * 0.56, bs * 0.32); g.fill(); edge(g, body, 1.5);
    F(g, lite); EL(g, bs * 0.0, bs * 0.18, bs * 0.4, bs * 0.14); g.fill();
    g.fillStyle = alpha(glow, 0.8); for (const [x, y] of [[0.2, -0.05], [0.0, 0.0], [0.34, 0.1]]) { CI(g, bs * x, bs * y, bs * 0.035); g.fill(); }   // glowing dapples
    g.strokeStyle = body; g.lineWidth = bs * 0.2; g.beginPath(); g.moveTo(-bs * 0.3, -bs * 0.05); g.quadraticCurveTo(-bs * 0.42, -bs * 0.3, -bs * 0.42, -bs * 0.46); g.stroke();
    F(g, body); EL(g, -bs * 0.48, -bs * 0.52, bs * 0.2, bs * 0.15, -0.35); g.fill(); edge(g, body, 1.2);
    F(g, dark); poly(g, [[-bs * 0.3, -bs * 0.6], [-bs * 0.22, -bs * 0.78], [-bs * 0.2, -bs * 0.58]]); g.fill();
    g.fillStyle = '#3b2e45'; CI(g, -bs * 0.5, -bs * 0.55, bs * 0.03); g.fill(); CI(g, -bs * 0.65, -bs * 0.47, bs * 0.03); g.fill();
    // antlers branch into blossoms
    g.strokeStyle = '#6f4e3d'; g.lineWidth = Math.max(1.6, bs * 0.045);
    const ant = (x0, dir) => { g.beginPath(); g.moveTo(x0, -bs * 0.62); g.lineTo(x0 + dir * bs * 0.18, -bs * 0.98); g.moveTo(x0 + dir * bs * 0.06, -bs * 0.76); g.lineTo(x0 + dir * bs * 0.28, -bs * 0.82); g.moveTo(x0 + dir * bs * 0.12, -bs * 0.88); g.lineTo(x0 - dir * bs * 0.04, -bs * 1.08); g.moveTo(x0 + dir * bs * 0.18, -bs * 0.98); g.lineTo(x0 + dir * bs * 0.34, -bs * 1.1); g.stroke(); return [[x0 + dir * bs * 0.28, -bs * 0.82], [x0 - dir * bs * 0.04, -bs * 1.08], [x0 + dir * bs * 0.34, -bs * 1.1], [x0 + dir * bs * 0.18, -bs * 0.98]]; };
    for (const [x, y] of [...ant(-bs * 0.46, -1), ...ant(-bs * 0.34, 1)]) { A.drawGlow(g, x, y, bs * 0.2, glow, 0.35); g.fillStyle = glow; for (let k = 0; k < 5; k++) { EL(g, x + Math.cos(k * 1.256) * bs * 0.05, y + Math.sin(k * 1.256) * bs * 0.05, bs * 0.04, bs * 0.025, k * 1.256); g.fill(); } g.fillStyle = '#fff6d8'; CI(g, x, y, bs * 0.02); g.fill(); }
    for (let i = 0; i < 5; i++) { const u = (t * 0.35 + i * 0.21) % 1; g.fillStyle = alpha(glow, 0.8 * (1 - u)); EL(g, -bs * 0.2 + i * bs * 0.25 + Math.sin(u * 6 + i) * bs * 0.06, -bs * 0.9 + u * bs * 1.6, bs * 0.045, bs * 0.025, u * 5); g.fill(); }
  } else if (kind === 'sphinx') {
    // seated, paws forward, a striped headdress and folded wings
    F(g, shade(body, 0.12)); poly(g, [[bs * 0.2, -bs * 0.2], [bs * 0.9, -bs * 0.75], [bs * 0.7, 0], [bs * 0.3, bs * 0.15]]); g.fill(); edge(g, body, 1.2);   // folded wing
    F(g, body); g.beginPath(); g.moveTo(-bs * 0.65, bs * 0.7); g.quadraticCurveTo(-bs * 0.7, bs * 0.15, -bs * 0.28, -bs * 0.05); g.lineTo(bs * 0.2, -bs * 0.2); g.quadraticCurveTo(bs * 0.85, 0, bs * 0.8, bs * 0.7); g.closePath(); g.fill(); edge(g, body, 1.6);
    F(g, lite); EL(g, -bs * 0.55, bs * 0.66, bs * 0.3, bs * 0.1); g.fill(); EL(g, -bs * 0.25, bs * 0.7, bs * 0.18, bs * 0.08); g.fill();   // the paws
    g.strokeStyle = dark; g.lineWidth = Math.max(1, bs * 0.025); g.beginPath(); g.moveTo(-bs * 0.5, bs * 0.7); g.lineTo(-bs * 0.5, bs * 0.62); g.moveTo(-bs * 0.62, bs * 0.7); g.lineTo(-bs * 0.62, bs * 0.62); g.stroke();
    g.strokeStyle = body; g.lineWidth = bs * 0.1; g.beginPath(); g.moveTo(bs * 0.8, bs * 0.55); g.quadraticCurveTo(bs * 1.0, bs * 0.4, bs * 0.95, bs * 0.1); g.stroke();
    F(g, body); g.beginPath(); g.moveTo(-bs * 0.2, -bs * 0.05); g.quadraticCurveTo(-bs * 0.35, -bs * 0.4, -bs * 0.3, -bs * 0.55); g.fill();
    // the nemes headdress: gold and teal stripes flare out around the face
    F(g, PAL.gold); poly(g, [[-bs * 0.6, -bs * 0.9], [-bs * 0.05, -bs * 0.9], [bs * 0.08, -bs * 0.25], [-bs * 0.7, -bs * 0.25]]); g.fill(); edge(g, PAL.gold, 1.4);
    g.fillStyle = PAL.teal; for (let i = 0; i < 4; i++) { g.fillRect(-bs * 0.68 + i * bs * 0.02, -bs * (0.8 - i * 0.14), bs * 0.7, bs * 0.05); }
    F(g, mixHex(body, PAL.skin2, 0.5)); EL(g, -bs * 0.34, -bs * 0.58, bs * 0.2, bs * 0.26); g.fill(); edge(g, body, 1.2);
    g.fillStyle = '#3b2e45'; EL(g, -bs * 0.42, -bs * 0.62, bs * 0.04, bs * 0.025); g.fill(); EL(g, -bs * 0.3, -bs * 0.62, bs * 0.04, bs * 0.025); g.fill();
    g.fillStyle = tele ? '#ff9d7e' : glow; EL(g, -bs * 0.34, -bs * 0.9, bs * 0.05, bs * 0.05); g.fill();   // a gem in the brow
    g.fillStyle = PAL.coral; EL(g, -bs * 0.34, -bs * 0.4, bs * 0.05, bs * 0.025); g.fill();
    g.fillStyle = PAL.gold; EL(g, -bs * 0.28, -bs * 0.22, bs * 0.34, bs * 0.08); g.fill();   // a broad collar
  } else if (kind === 'griffin') {
    // eagle head and wings over a lion's body
    const fl = Math.sin(t * 2.4) * 0.14;
    const wing = (sx, a0) => { g.save(); g.translate(bs * 0.1, -bs * 0.25); g.rotate(a0 + fl * sx); F(g, sx > 0 ? shade(body, 0.1) : tint(body, 0.05)); for (let i = 0; i < 5; i++) { g.save(); g.rotate(-i * 0.2); poly(g, [[0, 0], [bs * (0.2 - i * 0.015), -bs * (0.95 - i * 0.12)], [bs * 0.34, -bs * (0.7 - i * 0.1)], [bs * 0.18, 0]]); g.fill(); edge(g, body, 1); g.restore(); } g.restore(); };
    wing(-1, -0.5); wing(1, -0.1);
    g.strokeStyle = dark; g.lineCap = 'round'; g.lineWidth = Math.max(2, bs * 0.09); for (const lx of [-bs * 0.1, bs * 0.04, bs * 0.46, bs * 0.58]) { g.beginPath(); g.moveTo(lx, bs * 0.25); g.lineTo(lx, bs * 0.72); g.stroke(); }
    g.fillStyle = PAL.gold; for (const lx of [-bs * 0.1, bs * 0.04]) poly(g, [[lx - bs * 0.07, bs * 0.7], [lx - bs * 0.14, bs * 0.8], [lx + bs * 0.04, bs * 0.8]]), g.fill();   // talons
    F(g, mixHex(body, PAL.gold, 0.28)); EL(g, bs * 0.3, bs * 0.18, bs * 0.45, bs * 0.27); g.fill(); edge(g, body, 1.4);
    g.strokeStyle = mixHex(body, PAL.gold, 0.28); g.lineWidth = bs * 0.09; g.beginPath(); g.moveTo(bs * 0.7, bs * 0.15); g.quadraticCurveTo(bs * 1.0, bs * 0.1, bs * 0.95, bs * 0.45); g.stroke(); g.fillStyle = PAL.gold; CI(g, bs * 0.95, bs * 0.5, bs * 0.08); g.fill();
    F(g, '#f1ead8'); EL(g, -bs * 0.12, -bs * 0.2, bs * 0.3, bs * 0.34); g.fill(); edge(g, '#f1ead8', 1.4);   // a white eagle chest and head
    F(g, '#f1ead8'); CI(g, -bs * 0.22, -bs * 0.55, bs * 0.22); g.fill(); edge(g, '#f1ead8', 1.2);
    g.fillStyle = PAL.gold; poly(g, [[-bs * 0.38, -bs * 0.58], [-bs * 0.62, -bs * 0.48], [-bs * 0.4, -bs * 0.4]]); g.fill(); edge(g, PAL.gold, 1.2);   // the beak
    g.fillStyle = tele ? '#ff9d7e' : '#3b2e45'; CI(g, -bs * 0.28, -bs * 0.6, bs * 0.04); g.fill();
    g.fillStyle = PAL.gold; poly(g, [[-bs * 0.16, -bs * 0.72], [-bs * 0.12, -bs * 0.9], [-bs * 0.04, -bs * 0.72]]); g.fill();
  } else if (kind === 'golem') {
    // an amethyst sovereign: a faceted crystal torso, orbiting shards, fists floating free
    const hov = Math.sin(t * 1.6) * bs * 0.03;
    A.drawGlow(g, 0, 0, bs * 1.2, glow, 0.4);
    F(g, shade(body, 0.2)); poly(g, [[-bs * 0.3, bs * 0.7], [-bs * 0.08, bs * 0.3], [bs * 0.12, bs * 0.7]]); g.fill(); poly(g, [[bs * 0.1, bs * 0.7], [bs * 0.28, bs * 0.34], [bs * 0.46, bs * 0.7]]); g.fill();
    const hex = [[-bs * 0.5, -bs * 0.1], [-bs * 0.28, -bs * 0.62], [bs * 0.22, -bs * 0.62], [bs * 0.5, -bs * 0.1], [bs * 0.3, bs * 0.45], [-bs * 0.3, bs * 0.45]].map(([x, y]) => [x, y + hov]);
    const gr = g.createLinearGradient(-bs * 0.5, -bs * 0.6, bs * 0.5, bs * 0.45); gr.addColorStop(0, tint(body, 0.35)); gr.addColorStop(0.5, body); gr.addColorStop(1, shade(body, 0.28));
    g.fillStyle = gr; poly(g, hex); g.fill(); edge(g, body, 1.8);
    g.strokeStyle = alpha('#fff', 0.45); g.lineWidth = Math.max(1, bs * 0.025); g.beginPath(); g.moveTo(hex[1][0], hex[1][1]); g.lineTo(0, hov); g.lineTo(hex[4][0], hex[4][1]); g.moveTo(hex[2][0], hex[2][1]); g.lineTo(0, hov); g.lineTo(hex[5][0], hex[5][1]); g.moveTo(hex[0][0], hex[0][1]); g.lineTo(0, hov); g.lineTo(hex[3][0], hex[3][1]); g.stroke();
    g.fillStyle = alpha('#fff', 0.35); poly(g, [[hex[1][0], hex[1][1]], [hex[2][0], hex[2][1]], [0, hov]]); g.fill();
    g.fillStyle = tele ? '#ff9d7e' : glow; poly(g, [[-bs * 0.24, -bs * 0.28 + hov], [-bs * 0.06, -bs * 0.22 + hov], [-bs * 0.14, -bs * 0.16 + hov]]); g.fill(); poly(g, [[bs * 0.06, -bs * 0.24 + hov], [bs * 0.24, -bs * 0.3 + hov], [bs * 0.16, -bs * 0.16 + hov]]); g.fill();
    for (const sx of [-1, 1]) { const fx = sx * bs * 0.82, fy = bs * 0.0 + Math.sin(t * 2 + sx) * bs * 0.08; F(g, body); poly(g, [[fx - bs * 0.16, fy - bs * 0.1], [fx, fy - bs * 0.26], [fx + bs * 0.16, fy - bs * 0.1], [fx + bs * 0.12, fy + bs * 0.2], [fx - bs * 0.12, fy + bs * 0.2]]); g.fill(); edge(g, body, 1.4); }
    for (let i = 0; i < 4; i++) { const a = t * 0.9 + i * 1.571; const sx = Math.cos(a) * bs * 0.85, sy = Math.sin(a) * bs * 0.32 - bs * 0.2; star4(g, sx, sy, bs * 0.09, glow, 0.9); }
  } else if (kind === 'eclipse') {
    // a tall ember-lit warden before a black sun
    const px = bs * 0.0, py = -bs * 0.55;
    A.drawGlow(g, px, py, bs * 1.4, glow, 0.5);
    g.strokeStyle = alpha(glow, 0.9); g.lineWidth = Math.max(2, bs * 0.07); CI(g, px, py, bs * 0.55); g.stroke();
    g.fillStyle = '#2a2230'; CI(g, px, py, bs * 0.46); g.fill();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t * 0.3; star4(g, px + Math.cos(a) * bs * 0.62, py + Math.sin(a) * bs * 0.62, bs * 0.05, glow, 0.7); }
    g.fillStyle = dark; g.beginPath(); g.moveTo(-bs * 0.38, bs * 0.78); g.lineTo(-bs * 0.3, -bs * 0.1); g.lineTo(bs * 0.3, -bs * 0.1); g.lineTo(bs * 0.44, bs * 0.78); g.closePath(); g.fill();
    for (let i = 0; i < 5; i++) { g.fillStyle = alpha(glow, 0.7); poly(g, [[-bs * 0.34 + i * bs * 0.17, bs * 0.78], [-bs * 0.28 + i * bs * 0.17, bs * (0.5 + Math.sin(t * 5 + i) * 0.08)], [-bs * 0.2 + i * bs * 0.17, bs * 0.78]]); g.fill(); }
    F(g, body); g.beginPath(); g.roundRect(-bs * 0.34, -bs * 0.45, bs * 0.68, bs * 0.8, bs * 0.1); g.fill(); edge(g, body, 1.8);
    g.fillStyle = shade(body, 0.2); for (const k of [-1, 1]) { EL(g, k * bs * 0.4, -bs * 0.4, bs * 0.17, bs * 0.12, k * 0.4); g.fill(); edge(g, body, 1.2); poly(g, [[k * bs * 0.4, -bs * 0.5], [k * bs * 0.52, -bs * 0.74], [k * bs * 0.28, -bs * 0.5]]); g.fill(); }
    F(g, body); CI(g, -bs * 0.02, -bs * 0.62, bs * 0.22); g.fill(); edge(g, body, 1.6);
    g.fillStyle = tele ? '#ff9d7e' : glow; g.fillRect(-bs * 0.18, -bs * 0.64, bs * 0.2, Math.max(2, bs * 0.04));
    g.fillStyle = dark; poly(g, [[-bs * 0.12, -bs * 0.82], [-bs * 0.04, -bs * 1.1], [bs * 0.04, -bs * 0.84]]); g.fill();
    g.strokeStyle = '#d6d3e0'; g.lineWidth = Math.max(2.4, bs * 0.09); g.lineCap = 'round'; g.beginPath(); g.moveTo(-bs * 0.5, bs * 0.78); g.lineTo(-bs * 0.5, -bs * 0.7); g.stroke();
    g.strokeStyle = glow; g.lineWidth = Math.max(1, bs * 0.03); g.beginPath(); g.moveTo(-bs * 0.5, bs * 0.7); g.lineTo(-bs * 0.5, -bs * 0.62); g.stroke();
    g.fillStyle = PAL.gold; g.fillRect(-bs * 0.6, bs * 0.0, bs * 0.2, bs * 0.05);
  } else if (kind === 'archon') {
    // a celestial sovereign: robes that taper to nothing, haloed rings, wings of light
    const hov = Math.sin(t * 1.4) * bs * 0.06;
    A.drawGlow(g, 0, -bs * 0.2, bs * 1.6, glow, 0.5);
    for (let i = 0; i < 3; i++) { g.strokeStyle = alpha(i % 2 ? glow : '#ffffff', 0.7); g.lineWidth = Math.max(1.4, bs * 0.04); g.beginPath(); g.ellipse(0, -bs * 0.78 + hov, bs * (0.3 + i * 0.13), bs * (0.09 + i * 0.04), 0, 0, TAU); g.stroke(); }
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { g.save(); g.translate(sx * bs * 0.2, -bs * 0.3 + hov); g.rotate(sx * (0.35 + i * 0.28) - Math.sin(t * 1.5) * 0.05); g.fillStyle = alpha(i % 2 ? '#ffffff' : glow, 0.7); poly(g, [[0, 0], [sx * bs * 0.1, -bs * (0.6 - i * 0.06)], [sx * bs * 0.22, -bs * (0.1)]]); g.fill(); g.restore(); }
    const gr = g.createLinearGradient(0, -bs * 0.6, 0, bs * 0.8); gr.addColorStop(0, tint(body, 0.4)); gr.addColorStop(1, alpha(body, 0.08));
    g.fillStyle = gr; g.beginPath(); g.moveTo(-bs * 0.2, -bs * 0.6 + hov); g.quadraticCurveTo(-bs * 0.55, bs * 0.2, -bs * 0.12, bs * 0.8); g.lineTo(bs * 0.12, bs * 0.8); g.quadraticCurveTo(bs * 0.55, bs * 0.2, bs * 0.2, -bs * 0.6 + hov); g.closePath(); g.fill(); edge(g, body, 1.2);
    F(g, '#f1e6d6'); CI(g, 0, -bs * 0.7 + hov, bs * 0.17); g.fill(); edge(g, '#f1e6d6', 1.2);
    g.fillStyle = tele ? '#ff9d7e' : '#3b2e45'; g.fillRect(-bs * 0.09, -bs * 0.72 + hov, bs * 0.07, Math.max(1.5, bs * 0.025)); g.fillRect(bs * 0.02, -bs * 0.72 + hov, bs * 0.07, Math.max(1.5, bs * 0.025));
    star4(g, 0, -bs * 0.28 + hov, bs * 0.15, '#fffbe0', 1);
    for (const sx of [-1, 1]) { const a = t * 1.4 * sx; A.drawGlow(g, sx * bs * 0.55, -bs * 0.1 + Math.sin(a) * bs * 0.12, bs * 0.3, glow, 0.7); g.fillStyle = '#fffbe0'; CI(g, sx * bs * 0.55, -bs * 0.1 + Math.sin(a) * bs * 0.12, bs * 0.07); g.fill(); }
  } else {   // sentinel: a mossy stone knight with a sun shield
    g.strokeStyle = dark; g.lineCap = 'round'; g.lineWidth = bs * 0.22; g.beginPath(); g.moveTo(-bs * 0.16, bs * 0.3); g.lineTo(-bs * 0.18, bs * 0.78); g.moveTo(bs * 0.16, bs * 0.3); g.lineTo(bs * 0.18, bs * 0.78); g.stroke();
    F(g, shade(body, 0.2)); g.beginPath(); g.roundRect(-bs * 0.34, bs * 0.72, bs * 0.3, bs * 0.1, bs * 0.03); g.roundRect(bs * 0.04, bs * 0.72, bs * 0.3, bs * 0.1, bs * 0.03); g.fill();
    F(g, body); g.beginPath(); g.roundRect(-bs * 0.42, -bs * 0.52, bs * 0.84, bs * 0.9, bs * 0.1); g.fill(); edge(g, body, 1.8);
    g.strokeStyle = alpha(dark, 0.8); g.lineWidth = Math.max(1, bs * 0.025); g.beginPath(); g.moveTo(-bs * 0.42, -bs * 0.1); g.lineTo(bs * 0.42, -bs * 0.1); g.moveTo(-bs * 0.1, -bs * 0.52); g.lineTo(-bs * 0.1, -bs * 0.1); g.moveTo(bs * 0.12, -bs * 0.1); g.lineTo(bs * 0.12, bs * 0.38); g.stroke();
    g.fillStyle = alpha(PAL.moss, 0.85); EL(g, bs * 0.1, -bs * 0.5, bs * 0.32, bs * 0.08); g.fill(); EL(g, -bs * 0.3, bs * 0.3, bs * 0.14, bs * 0.06); g.fill(); g.fillStyle = PAL.rose; for (const [x, y] of [[0.0, -0.56], [0.2, -0.57], [0.34, -0.5]]) { CI(g, bs * x, bs * y, bs * 0.03); g.fill(); }
    F(g, body); CI(g, -bs * 0.1, -bs * 0.68, bs * 0.22); g.fill(); edge(g, body, 1.6); g.fillStyle = shade(body, 0.35); g.fillRect(-bs * 0.3, -bs * 0.7, bs * 0.4, bs * 0.08);
    g.fillStyle = tele ? '#ff9d7e' : glow; g.fillRect(-bs * 0.28, -bs * 0.68, bs * 0.34, Math.max(2, bs * 0.045));
    g.fillStyle = dark; poly(g, [[-bs * 0.2, -bs * 0.84], [-bs * 0.1, -bs * 1.08], [bs * 0.0, -bs * 0.84]]); g.fill();
    // a sun shield held out front, a heavy blade raised behind
    F(g, PAL.gold); EL(g, -bs * 0.45, bs * 0.0, bs * 0.22, bs * 0.34); g.fill(); edge(g, PAL.gold, 1.6); g.fillStyle = '#fff6d8'; CI(g, -bs * 0.45, bs * 0.0, bs * 0.1); g.fill();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.strokeStyle = '#fff6d8'; g.lineWidth = 1; g.beginPath(); g.moveTo(-bs * 0.45 + Math.cos(a) * bs * 0.12, Math.sin(a) * bs * 0.16); g.lineTo(-bs * 0.45 + Math.cos(a) * bs * 0.19, Math.sin(a) * bs * 0.26); g.stroke(); }
    g.save(); g.translate(bs * 0.4, -bs * 0.2); g.rotate(0.35 - (tele ? 0.5 : 0)); g.fillStyle = '#a9a79f'; poly(g, [[-bs * 0.06, 0], [-bs * 0.05, -bs * 0.9], [0, -bs * 1.0], [bs * 0.05, -bs * 0.9], [bs * 0.06, 0]]); g.fill(); edge(g, '#a9a79f', 1.4); g.fillStyle = PAL.gold; g.fillRect(-bs * 0.14, 0, bs * 0.28, bs * 0.05); g.restore();
  }
  g.restore();
}

// ------------------------------------------------------------------ skirmish foes: the same models the kingdom uses, per realm
const FOES = { crown: ['slime', 'imp'], wild: ['boar', 'shroom'], deep: ['beetle', 'keybug'], star: ['icehare', 'frostmoth'], ocean: ['crab', 'puffer'], desert: ['scorpion', 'locust'], forbidden: ['imp', 'wraith'], sunken: ['gearling', 'tinsoldier'] };
const foeObjs = [0, 1, 2].map((i) => ({ kind: 'slime', size: 1, facing: -1, phase: 0, hit: 0, rank: 0, alt: 0, seed: i * 5 + 2, x: i, atk: 0, cd: 1, moving: true, auraColor: PAL.gloom }));
export function foeKinds(dest) { return FOES[dest] || FOES.crown; }
export function drawFoe(g, i, kind, fx, gy, s, t, o) {
  const e = foeObjs[i];
  e.kind = kind; e.phase = t * 4 + i * 2; e.hit = o.hit; e.atk = o.atk; e.cd = o.cd; e.moving = !o.wind; e.x = fx / 40;
  e.alt = kind === 'frostmoth' || kind === 'locust' || kind === 'jelly' ? 0.9 + Math.sin(t * 3 + i) * 0.3 : 0;
  A.drawEnemy(g, fx, gy, s * 0.95, e, t);
}

// ------------------------------------------------------------------ combat effects (scene layer)
const easeOut = (u) => 1 - (1 - u) * (1 - u);
export function drawFxScene(g, e, heroes, bossX, gy, s, px, py, W, H) {
  if (!Array.isArray(e.fx)) return;
  const tx = bossX - s * 0.2, ty = gy - s * 0.95;
  for (const fx of e.fx) {
    const u = clamp(fx.t / fx.life), fade = 1 - u;
    if (fx.kind === 'aidBeam') {
      const tX = heroes[1]?.x || (px + W * 0.35);
      const gr = g.createLinearGradient(tX - s * 2, py, tX + s * 2, gy);
      gr.addColorStop(0, alpha(PAL.gold, 0)); gr.addColorStop(0.5, alpha('#fff0aa', 0.5 * fade)); gr.addColorStop(1, alpha(PAL.gold, 0));
      g.fillStyle = gr; g.fillRect(tX - s * 2.2, py, s * 4.4, gy - py);
      for (let i = 0; i < 8; i++) { const v = (u * 1.2 + i / 8) % 1; star4(g, tX + (((i * 37) % 9) - 4) * s * 0.4, gy - v * (gy - py), s * 0.12, '#fff6c8', 0.9 * fade); }
    } else if (fx.kind === 'slash') {
      // a thick crescent sweeping down through the foe
      const sweep = easeOut(Math.min(1, u * 1.6));
      g.save(); g.translate(tx, ty);
      const R = s * (1.05 + (fx.emp ? 0.35 : 0)), a0 = -2.2, a1 = a0 + 2.1 * sweep;
      g.beginPath(); g.arc(0, 0, R, a0, a1); g.arc(-s * 0.08, s * 0.1, R * 0.8, a1, a0, true); g.closePath();
      g.fillStyle = alpha(fx.col, 0.92 * fade); g.fill(); g.lineWidth = Math.max(1, s * 0.05); g.strokeStyle = alpha('#fffbe8', 0.9 * fade); g.stroke();
      g.restore();
      if (u > 0.3) impactStar(g, tx, ty, s * (fx.emp ? 0.9 : 0.65), fx.emp ? '#ffe9a0' : '#fff3c8', (u - 0.3) / 0.7, fx.fromIdx * 1.3);
    } else if (fx.kind === 'comet') {
      const from = heroes[fx.fromIdx || 1] || { x: px + W * 0.3, y: gy };
      const k = Math.min(1, u / 0.72), arc = (kk) => ({ x: lerp(from.x + s * 0.4, tx, kk), y: lerp(from.y - s * 1.3, ty, kk) - Math.sin(kk * Math.PI) * s * 1.3 });
      if (u < 0.78) { for (let i = 7; i >= 0; i--) { const q = arc(Math.max(0, k - i * 0.05)); g.fillStyle = alpha(fx.col, 0.5 * (1 - i / 8) * fade); CI(g, q.x, q.y, s * (0.26 - i * 0.022)); g.fill(); }
        const h = arc(k); A.drawGlowSignal(g, h.x, h.y, s * 1.5, fx.col, 0.85); star4(g, h.x, h.y, s * (fx.emp ? 0.42 : 0.3), '#ffffff', 1); }
      if (u > 0.68) { const v = (u - 0.68) / 0.32; impactStar(g, tx, ty, s * (fx.emp ? 1.0 : 0.72), fx.col, v, 0.5); for (let i = 0; i < 6; i++) { const a = i * 1.047 + v; g.fillStyle = alpha(fx.col, 0.8 * (1 - v)); EL(g, tx + Math.cos(a) * s * (0.5 + v), ty + Math.sin(a) * s * (0.5 + v), s * 0.1, s * 0.06, a); g.fill(); } }
    } else if (fx.kind === 'volley') {
      const from = heroes[fx.fromIdx || 2] || { x: px + W * 0.25, y: gy };
      const k = Math.min(1, u / 0.62);
      for (let a = -1; a <= 1; a++) {
        const ex = tx + a * s * 0.22, ey = ty + a * s * 0.3, sx = from.x + s * 0.5, sy = from.y - s * 0.7;
        const ax = lerp(sx, ex, k), ay = lerp(sy, ey, k) - Math.sin(k * Math.PI) * s * 0.55 + a * s * 0.05;
        if (u < 0.7) {
          const ang = Math.atan2(ey - sy, ex - sx);
          g.save(); g.translate(ax, ay); g.rotate(ang * 0.8);
          g.strokeStyle = alpha(fx.col, 0.5 * fade); g.lineWidth = Math.max(1, s * 0.06); g.beginPath(); g.moveTo(-s * 0.9, 0); g.lineTo(-s * 0.3, 0); g.stroke();
          g.strokeStyle = '#3b2e45'; g.lineWidth = Math.max(1.8, s * 0.09); g.beginPath(); g.moveTo(-s * 0.3, 0); g.lineTo(s * 0.12, 0); g.stroke();
          g.strokeStyle = '#fffbe8'; g.lineWidth = Math.max(1, s * 0.045); g.beginPath(); g.moveTo(-s * 0.3, 0); g.lineTo(s * 0.12, 0); g.stroke();
          g.fillStyle = fx.col; poly(g, [[s * 0.1, -s * 0.07], [s * 0.26, 0], [s * 0.1, s * 0.07]]); g.fill(); poly(g, [[-s * 0.3, 0], [-s * 0.42, -s * 0.07], [-s * 0.22, 0]]); g.fill(); poly(g, [[-s * 0.3, 0], [-s * 0.42, s * 0.07], [-s * 0.22, 0]]); g.fill();
          g.restore();
        } else impactStar(g, ex, ey, s * 0.4, fx.col, (u - 0.7) / 0.3, a);
      }
    } else if (fx.kind === 'shockwave') {
      // the foe strikes back: a ground ring races toward the party with jagged cracks
      const cx = bossX - s * 0.5, v = easeOut(u);
      g.strokeStyle = alpha(PAL.coral, 0.85 * fade); g.lineWidth = Math.max(2, s * 0.12 * fade + 1);
      g.beginPath(); g.ellipse(cx - v * s * 2.4, gy - s * 0.04, s * (0.3 + v * 2.6), s * (0.1 + v * 0.35), 0, 0, TAU); g.stroke();
      g.strokeStyle = alpha('#fffbe8', 0.9 * fade); g.lineWidth = Math.max(1, s * 0.04);
      g.beginPath(); g.moveTo(cx, gy); for (let i = 1; i <= 6; i++) g.lineTo(cx - i * s * 0.5 * v * 1.4, gy + (i % 2 ? -1 : 1) * s * 0.05 * i); g.stroke();
      if (u < 0.35) impactStar(g, (heroes[0]?.x || cx - s * 3) + s * 0.4, gy - s * 0.7, s * 0.6, PAL.coral, u / 0.35, 1);
    } else if (fx.kind === 'mend') {
      const cx = heroes[1]?.x || px + W * 0.3;
      for (let i = 0; i < 7; i++) { const v = (u + i / 7) % 1, x = cx + (((i * 53) % 7) - 3) * s * 0.35; g.fillStyle = alpha('#9ee8c8', 0.9 * (1 - v) * fade + 0.1); const r = s * 0.13; g.fillRect(x - r * 0.3, gy - s * 0.3 - v * s * 1.8 - r, r * 0.6, r * 2); g.fillRect(x - r, gy - s * 0.3 - v * s * 1.8 - r * 0.3, r * 2, r * 0.6); }
      g.strokeStyle = alpha('#9ee8c8', 0.6 * fade); g.lineWidth = 2; g.beginPath(); g.ellipse(cx, gy - s * 0.05, s * (0.4 + u * 1.6), s * (0.12 + u * 0.3), 0, 0, TAU); g.stroke();
    } else if (fx.kind === 'spark') {
      const ang = (fx.idx / (fx.n || 8)) * TAU + u * 2;
      star4(g, bossX + Math.cos(ang) * s * (0.4 + u * 1.5), gy - s * 0.9 - u * s * 1.2 + Math.sin(ang) * s * 0.4, s * 0.12 * (1 + (fx.idx % 3) * 0.3), fx.col, fade);
    }
  }
}
// sound-effect lettering for the strongest moments (text layer: drawn after the painted pass so it stays crisp)
export function drawFxText(g, e, bossX, gy, s, M) {
  if (!Array.isArray(e.fx)) return;
  let shown = 0;
  for (const fx of e.fx) {
    const u = clamp(fx.t / fx.life);
    let key = null, col = '#ffe08a', x = bossX - s * 0.2, y = gy - s * 1.9, a = 0;
    if (fx.kind === 'slash' && u > 0.28) { key = 'adv.sfx.slash'; a = Math.min(1, (u - 0.28) * 6) * (1 - u) * 1.8; }
    else if (fx.kind === 'comet' && u > 0.7) { key = 'adv.sfx.comet'; col = '#d9c8ff'; a = Math.min(1, (u - 0.7) * 8) * (1 - u) * 2.6; }
    else if (fx.kind === 'volley' && u > 0.66) { key = 'adv.sfx.volley'; col = '#bdf2d8'; a = Math.min(1, (u - 0.66) * 8) * (1 - u) * 2.6; }
    else if (fx.kind === 'shockwave' && u < 0.6) { key = 'adv.sfx.boom'; col = '#ffb09c'; x = bossX - s * 2.2; y = gy - s * 1.2; a = Math.min(1, u * 8) * (1 - u) * 1.6; }
    else if (fx.kind === 'aidBeam' && u < 0.7) { key = 'adv.sfx.aid'; col = '#fff0aa'; x = M.x + M.W * 0.4; y = gy - s * 2.2; a = Math.min(1, u * 6) * (1 - u) * 1.6; }
    if (!key || a <= 0.02) continue;
    if (++shown > 2) break;
    const size = clamp(s * (fx.emp ? 0.95 : 0.7), 11, 30), pop = 1 + Math.max(0, 0.3 - u) * 1.4;
    sfxText(g, tr(key), clamp(x, M.x + size * 1.6, M.x + M.W - size * 1.6), clamp(y, M.y + 70, gy), size, col, a, fx.fromIdx === 1 ? 0.1 : -0.12, pop);
  }
}

// ------------------------------------------------------------------ cut-in panel: the hero's close-up when a skill lands
export function drawCutIn(g, e, M, AState, outfits, HERO_DEFS, t) {
  if (!Array.isArray(e.fx) || M.W < 300 || M.H < 200) return;
  let fx = null;
  for (const f of e.fx) if ((f.kind === 'slash' || f.kind === 'comet' || f.kind === 'volley') && f.emp && f.t < f.life) fx = f;
  if (!fx) return;
  const u = clamp(fx.t / fx.life), slide = Math.min(1, u * 7) * (u > 0.82 ? (1 - u) / 0.18 : 1);
  if (slide <= 0.02) return;
  const i = fx.fromIdx || 0, def = HERO_DEFS[i], hData = AState.party[i], out = outfits[hData?.outfit] || outfits.meadow;
  const w = Math.min(M.W * 0.32, 124), h = w * 0.82, x = M.x + M.W - w - 8 + (1 - slide) * (w + 20), y = M.y + 68;
  g.save();
  g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + w, y); g.lineTo(x + w - 10, y + h); g.lineTo(x, y + h); g.closePath();
  g.save(); g.clip();
  const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, mixHex(HRING[i], '#fffbe8', 0.55)); gr.addColorStop(1, HRING[i]);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  speedLines(g, x + w * 0.5, y + h * 0.58, h * 0.22, h * 1.2, 22, '#ffffff', 0.55, t * 0.2, t);
  const k = h * 0.5;
  drawHero(g, x + w * 0.52, y + h * 1.04, k, i, def, hData, out, { facing: 1, cast: 1, glance: 0 }, t);
  g.restore();
  g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#3b2e45'; g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + w, y); g.lineTo(x + w - 10, y + h); g.lineTo(x, y + h); g.closePath(); g.stroke();
  g.lineWidth = 1; g.strokeStyle = '#fffbe8'; g.stroke();
  // the skill's name on a ribbon across the bottom edge
  const name = tr('adv.skill.' + def.skills[1]);
  g.font = '800 italic 11px "Segoe UI", "Leelawadee UI", sans-serif';
  const tw = Math.min(w - 4, g.measureText(name).width + 18), rx = x + w - tw - 2, ry = y + h - 8;
  g.fillStyle = '#fffbe8'; poly(g, [[rx + 6, ry], [rx + tw, ry], [rx + tw - 6, ry + 17], [rx, ry + 17]]); g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#3b2e45'; g.stroke();
  g.fillStyle = '#3b2e45'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, rx + tw / 2, ry + 9, tw - 10);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.restore();
}
