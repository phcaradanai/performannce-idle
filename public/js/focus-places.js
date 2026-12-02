// More places to look at closely, and the small things that live in each of them.
//
// Built on the point-focus system (focus.js): this file only registers data - the mine, the Rift, every wonder you have built
// (they appear in the list once they stand), and a few critters per place. Each critter is drawn only while its place is
// in focus, can be tapped once to be noted (a tiny gift, never required), and many keep their own hours (dawn, night,
// season), so a place rewards a second look at another time of day.
import { registerFocusSpot, registerCritters } from './focus.js';
import { cam } from './cam.js';
import { PAL, alpha, mixHex, shade, tint, clamp, TAU } from './util.js';
import { GATE_X, CORE_X, RIFT_X, roadZ, coreZ, siteAt, PROJECTS, projLvl, projSpot, projTitle } from './world.js';
import { t as tr } from './i18n.js';
import './focus-places-text.js';

const POND = { x: 5.2, z: -4.6 };
const barnAt = () => siteAt('barn') || { x: 19.4, z: -4.8 };
const wellAt = () => siteAt('well') || { x: 19.2, z: -1.75 };
const marketAt = () => {
  const m = PROJECTS.find((p) => p.k === 'market');
  return m ? projSpot(m) : { x: 27.4, z: 1.9 };
};
const dawn = (d) => (d > 0.16 && d < 0.3) || (d > 0.72 && d < 0.86);
const nightish = (e) => e.night > 0.45;
const dayish = (e) => e.night < 0.35;

// ------------------------------------------------------------------ places
const mineAt = () => siteAt('mine') || { x: 44, z: 5.6 };
registerFocusSpot({
  id: 'mine', labelKey: 'focus.mine', descKey: 'focus.mine.d',
  anchor: () => { const m = mineAt(); return [m.x, m.z, 1.5]; },
  zoom: { side: 2.15, top: 1.9, showcase: 2.0 }, half: [4.6, 2.8], rise: 3.2, ecosystem: 'mineLife',
});
registerFocusSpot({
  id: 'rift', labelKey: 'focus.rift', descKey: 'focus.rift.d',
  anchor: () => [RIFT_X, cam.view === 'top' ? roadZ(RIFT_X) : 0, 2.0],
  zoom: { side: 2.05, top: 1.85, showcase: 2.0 }, half: [4.8, 3.2], rise: 4.2, ecosystem: 'riftLife',
});
// every wonder you have raised becomes a place to visit
for (const p of PROJECTS) {
  if (p.k === 'keep' || p.k === 'wards' || p.k === 'market') continue;
  const tall = p.k === 'spire' ? 6.5 : p.k === 'observatory' || p.k === 'bell' ? 4.4 : 3.4;
  registerFocusSpot({
    id: 'w:' + p.k, when: () => projLvl(p.k) > 0,
    label: () => projTitle(p.k), desc: () => tr('projd.' + p.k),
    anchor: () => { const s = projSpot(p); return [s.x, s.z, tall * 0.55]; },
    zoom: { side: 2.0, top: 1.8, showcase: 1.95 }, half: [3.6, 2.6], rise: tall, ecosystem: null,
  });
}

// ------------------------------------------------------------------ little drawing helpers (soft, rounded, palette-tinted)
const oval = (g, x, y, rx, ry, col, rot = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(0.3, rx), Math.max(0.3, ry), rot, 0, TAU); g.fill(); };
const eye = (g, x, y, r) => { g.fillStyle = PAL.ink; g.beginPath(); g.arc(x, y, Math.max(0.7, r), 0, TAU); g.fill(); };
const shadow = (g, u, w = 0.3) => oval(g, 0, 0, u * w, u * w * 0.3, alpha(PAL.ink, 0.18));
const glow = (g, x, y, r, col, a) => {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, alpha(col, a)); gr.addColorStop(1, alpha(col, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
};
const hopOf = (st, u, h = 0.5) => (st.react > 0 ? Math.abs(Math.sin(st.react * 7)) * u * h * Math.min(1, st.react) : 0);

// ------------------------------------------------------------------ critters
registerCritters('pond', [
  // the pond frog and the pond's dragonflies are drawn by the pond itself; these are the things you only see if you look
  { id: 'pond.koi', size: 1.1, hit: 0.7,
    pos: (t) => { const a = 0.2 + t * 0.14 * TAU; return [POND.x + Math.cos(a) * 1.55, POND.z + Math.sin(a * 1.15) * 0.55, 0]; },
    draw: (g, u, t, st) => { if (st.react > 0) { g.strokeStyle = alpha(PAL.cream, 0.7 * st.react); g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, 0, u * 0.9 * (1.2 - st.react), u * 0.32 * (1.2 - st.react), 0, 0, TAU); g.stroke(); } } },
  { id: 'pond.dragonfly', size: 0.9, hit: 0.7, when: (e) => dayish(e) && !e.winter,
    pos: (t) => { const da = t * 1.2; return [POND.x + Math.sin(da) * 1.9, POND.z + Math.cos(da * 1.4) * 0.75, 0.75 + Math.sin(t * 3) * 0.18]; },
    draw: (g, u, t, st) => { if (st.react > 0) glow(g, 0, 0, u * 0.6, PAL.cream, 0.5 * st.react); } },
  { id: 'pond.moonlotus', size: 1.0, when: nightish,
    pos: () => [POND.x + 0.15, POND.z - 0.05, 0.05],
    draw: (g, u, t, st, e) => {
      const open = 0.7 + 0.3 * Math.sin(t * 0.8) + (st.react > 0 ? 0.35 : 0);
      glow(g, 0, -u * 0.2, u * (1.0 + open * 0.3), '#cfe8ff', 0.5 * clamp(e.night));
      for (let i = -2; i <= 2; i++) oval(g, i * u * 0.13, -u * (0.16 + (2 - Math.abs(i)) * 0.04) * open, u * 0.1, u * 0.2 * open, alpha(mixHex('#e8f4ff', PAL.lavender, 0.25), 0.95), i * 0.3);
      oval(g, 0, -u * 0.12, u * 0.07, u * 0.07, PAL.gold);
    } },
]);

registerCritters('pasture', [
  { id: 'meadow.hare', size: 1.1, when: (e) => dawn(e.day) && !e.top,
    pos: (t, e, st) => { const b = barnAt(); return [b.x + 5.2 - (st.react > 0 ? (1 - st.react) * 1.2 : 0), clamp(b.z + 2.1, -5.0, 4.8), 0]; },
    draw: (g, u, t, st) => {
      const h = hopOf(st, u, 0.7), twitch = Math.sin(t * 5) > 0.92 ? 0.25 : 0;
      g.translate(0, -h); shadow(g, u, 0.3);
      const fur = mixHex(PAL.wood, PAL.cream, 0.45);
      oval(g, 0, -u * 0.22, u * 0.3, u * 0.2, fur); oval(g, -u * 0.33, -u * 0.25, u * 0.075, u * 0.075, PAL.cream);
      oval(g, u * 0.27, -u * 0.36, u * 0.14, u * 0.12, fur);
      oval(g, u * 0.2, -u * 0.58, u * 0.05, u * 0.17, fur, -0.1 + twitch); oval(g, u * 0.3, -u * 0.58, u * 0.05, u * 0.17, fur, 0.2 - twitch);
      oval(g, u * 0.2, -u * 0.58, u * 0.025, u * 0.12, alpha(PAL.rose, 0.7), -0.1 + twitch);
      eye(g, u * 0.34, -u * 0.38, u * 0.025);
    } },
  { id: 'meadow.owl', size: 1.0, when: nightish,
    pos: () => { const b = barnAt(); return [b.x - 3.0, clamp(b.z + 2.5, -5.0, 4.8), 1.2]; },
    draw: (g, u, t, st, e) => {
      const blink = Math.sin(t * 0.9) > 0.95 ? 0.15 : 1;
      oval(g, 0, u * 0.28, u * 0.06, u * 0.28, PAL.wood2);   // the fence post
      oval(g, 0, -u * 0.12, u * 0.2, u * 0.26, mixHex(PAL.wood, PAL.stone2, 0.4));
      oval(g, 0, -u * 0.08, u * 0.12, u * 0.17, alpha(PAL.cream, 0.7));
      for (const sx of [-1, 1]) { oval(g, sx * u * 0.09, -u * 0.2, u * 0.075, u * 0.075 * blink + 0.4, PAL.cream); eye(g, sx * u * 0.09, -u * 0.2, u * 0.035 * blink + 0.3); }
      g.fillStyle = PAL.gold; g.beginPath(); g.moveTo(-u * 0.025, -u * 0.15); g.lineTo(u * 0.025, -u * 0.15); g.lineTo(0, -u * 0.09); g.fill();
      if (st.react > 0) glow(g, 0, -u * 0.2, u * 0.45, PAL.gold, 0.25 * st.react * e.night);
    } },
]);

registerCritters('plaza', [
  { id: 'plaza.dove', size: 0.9, hit: 0.8, when: dayish,
    pos: (t) => { const w = wellAt(); return [w.x + 1.8 + Math.sin(t * 0.45) * 0.5, w.z + 0.65 + Math.cos(t * 0.35) * 0.35, 0.15]; },
    draw: (g, u, t, st) => { if (st.react > 0) { g.strokeStyle = alpha(PAL.cream, st.react); g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-u * 0.2 + i * u * 0.2, -u * 0.3); g.lineTo(-u * 0.2 + i * u * 0.2, -u * (0.5 + (1 - st.react) * 0.6)); g.stroke(); } } } },
  { id: 'plaza.coin', size: 0.8,
    pos: () => { const w = wellAt(); return [clamp(w.x + 4.7, 8.5, GATE_X - 2.2), clamp(w.z + 1.4, -5.0, 5.0), 0]; },
    draw: (g, u, t, st) => {
      oval(g, 0, -u * 0.04, u * 0.13, u * 0.05, PAL.gold); oval(g, 0, -u * 0.06, u * 0.1, u * 0.035, tint(PAL.gold, 0.35));
      const gl = Math.max(0, Math.sin(t * 2.2));
      if (gl > 0.7) { g.strokeStyle = alpha('#fff', (gl - 0.7) * 3); g.lineWidth = 1; g.beginPath(); g.moveTo(-u * 0.14, -u * 0.1); g.lineTo(u * 0.14, -u * 0.1); g.moveTo(0, -u * 0.22); g.lineTo(0, u * 0.02); g.stroke(); }
    } },
  { id: 'plaza.cat', size: 1.0, when: dayish,
    pos: () => { const w = wellAt(); return [w.x + 0.8, clamp(w.z + 1.65, -5.0, 5.0), 0]; },
    draw: (g, u, t, st) => {
      const br = Math.sin(t * 1.3) * u * 0.012, fur = mixHex(PAL.peach, PAL.wood, 0.3);
      shadow(g, u, 0.3);
      oval(g, 0, -u * 0.12 - br, u * 0.28, u * 0.13 + br, fur); oval(g, u * 0.2, -u * 0.18, u * 0.1, u * 0.09, fur);
      oval(g, u * 0.16, -u * 0.28, u * 0.03, u * 0.05, fur, -0.3); oval(g, u * 0.25, -u * 0.28, u * 0.03, u * 0.05, fur, 0.3);
      g.strokeStyle = shade(fur, 0.15); g.lineWidth = Math.max(1.2, u * 0.05); g.lineCap = 'round'; g.beginPath(); g.moveTo(-u * 0.27, -u * 0.1); g.quadraticCurveTo(-u * 0.38, -u * 0.04, -u * 0.22, u * 0.0); g.stroke();
      g.strokeStyle = alpha(PAL.ink, 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(u * 0.17, -u * 0.19); g.lineTo(u * 0.21, -u * 0.19); g.stroke();
      if (Math.sin(t * 0.6) > 0.3) { g.fillStyle = alpha(PAL.ink, 0.5); g.font = `${Math.max(8, u * 0.2)}px sans-serif`; g.fillText('z', u * 0.3, -u * (0.4 + (t % 2) * 0.1)); }
    } },
]);

registerCritters('market', [
  { id: 'market.parrot', size: 1.0, when: dayish,
    pos: () => { const m = marketAt(); return [m.x - 0.4, m.z - 0.9, 1.7]; },
    draw: (g, u, t, st) => {
      const sway = Math.sin(t * 1.6) * 0.06 + (st.react > 0 ? Math.sin(t * 30) * 0.2 : 0);
      g.rotate(sway);
      oval(g, 0, -u * 0.15, u * 0.11, u * 0.2, PAL.coral); oval(g, 0, -u * 0.05, u * 0.09, u * 0.14, PAL.teal, 0.2);
      oval(g, 0, -u * 0.36, u * 0.1, u * 0.1, PAL.coral); eye(g, u * 0.03, -u * 0.38, u * 0.025);
      g.fillStyle = PAL.gold; g.beginPath(); g.moveTo(u * 0.07, -u * 0.38); g.lineTo(u * 0.17, -u * 0.34); g.lineTo(u * 0.07, -u * 0.31); g.fill();
      g.strokeStyle = PAL.wood2; g.lineWidth = Math.max(1.2, u * 0.05); g.beginPath(); g.moveTo(-u * 0.2, u * 0.04); g.lineTo(u * 0.2, u * 0.04); g.stroke();
    } },
  { id: 'market.curio', size: 0.9,
    pos: () => { const m = marketAt(); return [m.x + 2.6, m.z - 1.4, 0]; },
    draw: (g, u, t, st) => {
      shadow(g, u, 0.25);
      g.fillStyle = PAL.wood; g.beginPath(); g.roundRect(-u * 0.16, -u * 0.22, u * 0.32, u * 0.2, u * 0.04); g.fill();
      g.fillStyle = shade(PAL.wood, 0.12); g.beginPath(); g.roundRect(-u * 0.17, -u * 0.3, u * 0.34, u * 0.1, u * 0.05); g.fill();
      g.fillStyle = PAL.gold; g.fillRect(-u * 0.02, -u * 0.3, u * 0.04, u * 0.28);
      const open = st.react > 0 ? 1 : 0;
      if (open || Math.sin(t * 1.7) > 0.8) glow(g, 0, -u * 0.3, u * 0.35, PAL.gold, 0.45);
    } },
  { id: 'market.mouse', size: 0.8, when: nightish,
    pos: (t) => { const m = marketAt(); return [m.x - 0.6 + Math.sin(t * 0.7) * 0.25, m.z - 1.65, 0]; },
    draw: (g, u, t, st) => {
      const nib = Math.sin(t * 9) * u * 0.01;
      shadow(g, u, 0.15);
      oval(g, 0, -u * 0.07, u * 0.12, u * 0.07, PAL.stone2); oval(g, u * 0.11, -u * 0.07 + nib, u * 0.05, u * 0.045, PAL.stone2);
      oval(g, u * 0.07, -u * 0.13, u * 0.035, u * 0.035, PAL.rose); eye(g, u * 0.14, -u * 0.08, u * 0.014);
      g.strokeStyle = PAL.rose; g.lineWidth = 1; g.beginPath(); g.moveTo(-u * 0.11, -u * 0.06); g.quadraticCurveTo(-u * 0.22, -u * 0.02, -u * 0.18, u * 0.01); g.stroke();
    } },
]);

registerCritters('gate', [
  { id: 'gate.sparrow', size: 0.8, when: dayish,
    pos: () => [GATE_X - 1.2, 0.2, 2.6],
    draw: (g, u, t, st) => {
      const hop = hopOf(st, u, 0.6), peck = Math.max(0, Math.sin(t * 3.1)) * u * 0.05;
      g.translate(0, -hop);
      oval(g, 0, -u * 0.1, u * 0.12, u * 0.09, PAL.wood); oval(g, u * 0.1, -u * 0.16 + peck, u * 0.06, u * 0.06, PAL.wood2);
      oval(g, -u * 0.04, -u * 0.12, u * 0.07, u * 0.04, shade(PAL.wood, 0.2), 0.2); eye(g, u * 0.12, -u * 0.17 + peck, u * 0.014);
    } },
  { id: 'gate.pup', size: 1.1, when: dayish,
    pos: () => [GATE_X + 1.5, -0.8, 0],
    draw: (g, u, t, st) => {
      const br = Math.sin(t * 1.5) * u * 0.012, fur = mixHex(PAL.cream, PAL.wood, 0.35), wag = st.react > 0 ? Math.sin(t * 22) * 0.5 : 0;
      shadow(g, u, 0.3);
      oval(g, 0, -u * 0.12 - br, u * 0.26, u * 0.12 + br, fur); oval(g, u * 0.24, -u * 0.12, u * 0.1, u * 0.085, fur);
      oval(g, u * 0.3, -u * 0.17, u * 0.05, u * 0.06, shade(fur, 0.2), 0.6); oval(g, u * 0.18, -u * 0.2, u * 0.04, u * 0.07, shade(fur, 0.2), -0.4);
      g.strokeStyle = fur; g.lineWidth = Math.max(1.4, u * 0.06); g.lineCap = 'round'; g.beginPath(); g.moveTo(-u * 0.25, -u * 0.12); g.lineTo(-u * 0.34, -u * (0.2 + wag * 0.12)); g.stroke();
      eye(g, u * 0.29, -u * 0.13, u * 0.014);
    } },
  { id: 'gate.firefly', size: 0.6, when: nightish,
    pos: (t) => [GATE_X + 0.2 + Math.sin(t * 0.8) * 0.7, 0.6 + Math.cos(t * 0.6) * 0.3, 1.6 + Math.sin(t * 1.3) * 0.2],
    draw: (g, u, t, st, e) => { glow(g, 0, 0, u * (0.7 + (st.react > 0 ? 0.5 : 0)), '#f7e58a', 0.85 * (0.6 + 0.4 * Math.sin(t * 5))); oval(g, 0, 0, u * 0.05, u * 0.05, '#fffbe0'); } },
]);

registerCritters('keep', [
  { id: 'keep.wisp', size: 0.9, hit: 0.7,
    pos: (t) => { const a = t * 0.7; return [CORE_X + 1.4 + Math.cos(a) * 1.9, coreZ() + Math.sin(a) * 0.7, 2.2 + Math.sin(t * 1.3) * 0.3]; },
    draw: (g, u, t, st) => { glow(g, 0, 0, u * (0.7 + (st.react > 0 ? 0.6 : 0)), PAL.core, 0.8); oval(g, 0, 0, u * 0.09, u * 0.09, tint(PAL.core, 0.7)); } },
  { id: 'keep.raven', size: 0.95, when: nightish,
    pos: () => [CORE_X + 0.2, coreZ() - 0.1, 4.0],
    draw: (g, u, t, st) => {
      const tilt = Math.sin(t * 0.9) * 0.1, ink = mixHex(PAL.ink, PAL.lavender, 0.2);
      g.rotate(tilt); oval(g, 0, -u * 0.12, u * 0.13, u * 0.1, ink); oval(g, u * 0.1, -u * 0.2, u * 0.065, u * 0.06, ink);
      g.fillStyle = PAL.gold; g.beginPath(); g.moveTo(u * 0.15, -u * 0.21); g.lineTo(u * 0.24, -u * 0.18); g.lineTo(u * 0.15, -u * 0.16); g.fill();
      eye(g, u * 0.12, -u * 0.22, u * 0.014); g.fillStyle = '#fff'; g.fillRect(u * 0.115, -u * 0.225, 1, 1);
    } },
  { id: 'keep.gargoyle', size: 1.0,
    pos: () => [CORE_X + 2.6, coreZ() + 0.2, 3.1],
    draw: (g, u, t, st) => {
      const stone = mixHex(PAL.stone2, PAL.stone, 0.35), wink = (Math.sin(t * 0.7) > 0.96 || st.react > 0);
      oval(g, 0, -u * 0.1, u * 0.14, u * 0.12, stone); oval(g, -u * 0.1, -u * 0.22, u * 0.045, u * 0.07, stone, -0.4); oval(g, u * 0.1, -u * 0.22, u * 0.045, u * 0.07, stone, 0.4);
      oval(g, -u * 0.12, -u * 0.04, u * 0.07, u * 0.05, shade(stone, 0.1)); oval(g, u * 0.12, -u * 0.04, u * 0.07, u * 0.05, shade(stone, 0.1));
      eye(g, -u * 0.05, -u * 0.12, u * 0.018); if (wink) { g.strokeStyle = PAL.ink; g.lineWidth = 1.2; g.beginPath(); g.moveTo(u * 0.03, -u * 0.12); g.lineTo(u * 0.08, -u * 0.12); g.stroke(); } else eye(g, u * 0.06, -u * 0.12, u * 0.018);
      g.strokeStyle = alpha(PAL.ink, 0.5); g.lineWidth = 1; g.beginPath(); g.arc(0, -u * 0.06, u * 0.05, 0.2, Math.PI - 0.2); g.stroke();
    } },
]);

registerCritters('mine', [
  { id: 'mine.mole', size: 1.0,
    pos: () => { const m = mineAt(); return [m.x + 1.7, m.z - 1.0, 0]; },
    draw: (g, u, t, st) => {
      const up = clamp(Math.sin(t * 0.8) * 1.6 + 0.4 + (st.react > 0 ? 1 : 0), 0, 1);
      oval(g, 0, 0, u * 0.2, u * 0.06, shade(PAL.dirt, 0.25));
      if (up > 0.05) { g.save(); g.beginPath(); g.rect(-u, -u, u * 2, u); g.clip(); g.translate(0, u * (1 - up) * 0.3);
        oval(g, 0, -u * 0.12, u * 0.13, u * 0.14, mixHex(PAL.stone2, PAL.wood2, 0.5)); oval(g, u * 0.03, -u * 0.13, u * 0.05, u * 0.04, PAL.rose);
        eye(g, -u * 0.05, -u * 0.18, u * 0.016); eye(g, u * 0.07, -u * 0.18, u * 0.016); g.restore(); }
      oval(g, -u * 0.16, -u * 0.01, u * 0.09, u * 0.04, tint(PAL.dirt, 0.1));
    } },
  { id: 'mine.geode', size: 1.0,
    pos: () => { const m = mineAt(); return [m.x - 1.9, m.z - 0.6, 0]; },
    draw: (g, u, t, st) => {
      shadow(g, u, 0.25);
      oval(g, 0, -u * 0.1, u * 0.22, u * 0.14, mixHex(PAL.stone2, PAL.wood2, 0.4));
      const cols = [PAL.teal, PAL.lavender, PAL.rose];
      cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); const x = (i - 1) * u * 0.1; g.moveTo(x - u * 0.045, -u * 0.12); g.lineTo(x, -u * (0.3 + (i === 1 ? 0.06 : 0))); g.lineTo(x + u * 0.045, -u * 0.12); g.fill(); });
      const sp = Math.max(0, Math.sin(t * 2 + 1)); if (sp > 0.6 || st.react > 0) glow(g, 0, -u * 0.25, u * 0.4, '#fff', 0.5 * (sp - 0.4 + st.react));
    } },
  { id: 'mine.bat', size: 0.8, when: nightish,
    pos: (t) => { const m = mineAt(); return [m.x + Math.sin(t * 1.3) * 0.9, m.z + 0.3 + Math.cos(t * 0.9) * 0.4, 1.9 + Math.sin(t * 2.1) * 0.25]; },
    draw: (g, u, t) => {
      const fl = Math.sin(t * 16) * 0.5, ink = mixHex(PAL.ink, PAL.lavender, 0.3);
      oval(g, 0, 0, u * 0.07, u * 0.07, ink); oval(g, -u * 0.12, -u * (0.02 + fl * 0.06), u * 0.1, u * 0.04, ink, -0.5 + fl); oval(g, u * 0.12, -u * (0.02 + fl * 0.06), u * 0.1, u * 0.04, ink, 0.5 - fl);
      eye(g, -u * 0.025, -u * 0.01, u * 0.012); eye(g, u * 0.025, -u * 0.01, u * 0.012);
    } },
]);

registerCritters('rift', [
  { id: 'rift.wisp', size: 0.9, hit: 0.7,
    pos: (t) => { const a = t * 0.55; return [RIFT_X - 0.4 + Math.cos(a) * 2.0, (cam.view === 'top' ? roadZ(RIFT_X) : 0) + Math.sin(a) * 0.8, 1.9 + Math.sin(t * 1.1) * 0.4]; },
    draw: (g, u, t, st) => { glow(g, 0, 0, u * (0.75 + (st.react > 0 ? 0.6 : 0)), PAL.lavender, 0.85); oval(g, 0, 0, u * 0.08, u * 0.08, tint(PAL.lavender, 0.75)); } },
  { id: 'rift.moth', size: 0.8, when: nightish,
    pos: (t) => [RIFT_X - 2.6 + Math.sin(t * 0.9) * 0.5, (cam.view === 'top' ? roadZ(RIFT_X) : 0) - 0.6, 1.2 + Math.sin(t * 1.7) * 0.25],
    draw: (g, u, t) => {
      const fl = Math.abs(Math.sin(t * 11)), col = alpha(tint(PAL.lavender, 0.6), 0.95);
      oval(g, -u * 0.09 * fl, -u * 0.02, u * 0.1 * fl + 0.5, u * 0.07, col, -0.3); oval(g, u * 0.09 * fl, -u * 0.02, u * 0.1 * fl + 0.5, u * 0.07, col, 0.3);
      oval(g, 0, 0, u * 0.02, u * 0.07, PAL.ink);
    } },
  { id: 'rift.shard', size: 1.0,
    pos: (t) => [RIFT_X + 1.8, (cam.view === 'top' ? roadZ(RIFT_X) : 0) - 0.4, 2.5 + Math.sin(t * 0.9) * 0.2],
    draw: (g, u, t, st) => {
      g.rotate(Math.sin(t * 0.6) * 0.25 + (st.react > 0 ? (1 - st.react) * 6 : 0));
      glow(g, 0, 0, u * 0.55, PAL.core, 0.45);
      g.fillStyle = mixHex(PAL.teal, PAL.lavender, 0.5); g.beginPath(); g.moveTo(0, -u * 0.26); g.lineTo(u * 0.1, 0); g.lineTo(0, u * 0.22); g.lineTo(-u * 0.1, 0); g.closePath(); g.fill();
      g.fillStyle = alpha('#fff', 0.55); g.beginPath(); g.moveTo(0, -u * 0.26); g.lineTo(u * 0.04, -u * 0.02); g.lineTo(-u * 0.1, 0); g.closePath(); g.fill();
    } },
]);

