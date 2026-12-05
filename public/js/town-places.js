// Lantern Vale's three new places to look at closely, and the small things that live in them (focus.js registers them like
// any other place). They stand where the rebuilt town put new habitats: the front lake and its jetty, the orchard slopes and
// the wilds past the Rift. Like the rest of the vale's derived scenery they exist in fullscreen only, so the docks never list
// them. Each critter keeps its own hours (dawn, dusk, night, warm days), can be tapped for a first discovery (a tiny gift,
// never required) and has its own field note. Nothing here is saved: discoveries use the same store as every other place.
import { registerFocusSpot, registerCritters } from './focus.js';
import { cam } from './cam.js';
import { PAL, alpha, mixHex, shade, tint, clamp, TAU } from './util.js';
import './town-text.js';

const oval = (g, x, y, rx, ry, col, rot = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(0.3, rx), Math.max(0.3, ry), rot, 0, TAU); g.fill(); };
const eye = (g, x, y, r) => { g.fillStyle = PAL.ink; g.beginPath(); g.arc(x, y, Math.max(0.7, r), 0, TAU); g.fill(); };
const shadow = (g, u, w = 0.3) => oval(g, 0, 0, u * w, u * w * 0.3, alpha(PAL.ink, 0.18));
const glow = (g, x, y, r, col, a) => {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, alpha(col, a)); gr.addColorStop(1, alpha(col, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
};
const line = (g, pts, col, w) => { g.strokeStyle = col; g.lineWidth = Math.max(1, w); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const dawn = (d) => (d > 0.16 && d < 0.3) || (d > 0.72 && d < 0.86);
const nightish = (e) => e.night > 0.45;
const dayish = (e) => e.night < 0.35;
const fullscreen = () => !!cam.perspective;

// ------------------------------------------------------------------ places
registerFocusSpot({
  id: 'town.lake', labelKey: 'focus.town.lake', descKey: 'focus.town.lake.d', when: fullscreen,
  anchor: () => [54, -19.6, 0.8],
  zoom: { side: 2.0, top: 1.8, showcase: 2.1 }, half: [6.4, 3.6], rise: 2.6, ecosystem: null,
});
registerFocusSpot({
  id: 'town.orchard', labelKey: 'focus.town.orchard', descKey: 'focus.town.orchard.d', when: fullscreen,
  anchor: () => [28, 26, 1.8],
  zoom: { side: 2.0, top: 1.8, showcase: 2.0 }, half: [8, 3.2], rise: 3.0, ecosystem: null,
});
registerFocusSpot({
  id: 'town.wilds', labelKey: 'focus.town.wilds', descKey: 'focus.town.wilds.d', when: fullscreen,
  anchor: () => [114.5, -2.4, 1.2],
  zoom: { side: 2.0, top: 1.8, showcase: 2.0 }, half: [6, 4], rise: 2.8, ecosystem: null,
});

// ------------------------------------------------------------------ the front lake
const duck = (g, x, y, s, bob, t) => {
  const body = mixHex(PAL.cream, PAL.wood, 0.14), wing = mixHex(PAL.wood, PAL.stone2, 0.2);
  oval(g, x, y + s * 0.04, s * 0.42, s * 0.12, alpha(PAL.water, 0.5));                       // the water it sits in
  oval(g, x - s * 0.02, y - s * 0.12 + bob, s * 0.3, s * 0.18, body);
  oval(g, x - s * 0.06, y - s * 0.14 + bob, s * 0.17, s * 0.09, wing, -0.15);
  oval(g, x - s * 0.3, y - s * 0.2 + bob, s * 0.09, s * 0.06, shade(body, 0.1), 0.5);       // tail
  oval(g, x + s * 0.24, y - s * 0.34 + bob, s * 0.115, s * 0.115, PAL.teal);                  // the green head
  g.fillStyle = PAL.mustard; g.beginPath(); g.moveTo(x + s * 0.33, y - s * 0.36 + bob); g.lineTo(x + s * 0.5, y - s * 0.32 + bob); g.lineTo(x + s * 0.33, y - s * 0.28 + bob); g.fill();
  eye(g, x + s * 0.27, y - s * 0.37 + bob, s * 0.025);
};
registerCritters('town.lake', [
  { id: 'lake.ducks', size: 1.0, hit: 0.8, when: dayish,
    pos: (t) => [57.6 + Math.sin(t * 0.11) * 1.6, -22.6 + Math.cos(t * 0.08) * 0.5, 0],
    draw: (g, u, t, st) => {
      const bob = Math.sin(t * 1.8) * u * 0.012, dive = st.react > 0 ? Math.sin(st.react * 5) * u * 0.05 * Math.min(1, st.react) : 0;
      g.strokeStyle = alpha(PAL.cream, 0.45); g.lineWidth = 1; g.beginPath(); g.ellipse(-u * 0.5, u * 0.02, u * 0.6, u * 0.12, 0, 0, TAU); g.stroke();   // a soft wake
      duck(g, 0, 0, u * 0.9, bob + dive, t);
      duck(g, -u * 0.62, u * 0.08, u * 0.5, bob * 1.4, t);
      if (st.react > 0) { g.strokeStyle = alpha(PAL.cream, 0.7 * st.react); g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, u * 0.04, u * 0.8 * (1.3 - st.react), u * 0.22 * (1.3 - st.react), 0, 0, TAU); g.stroke(); }
    } },
  { id: 'lake.heron', size: 1.2, hit: 0.7, when: (e) => dawn(e.day) || (dayish(e) && e.day < 0.4),
    pos: () => [51.2, -20.0, 0],
    draw: (g, u, t, st) => {
      const grey = mixHex(PAL.sky, PAL.stone2, 0.45), lift = st.react > 0 ? Math.sin(st.react * 4) * u * 0.1 : 0, turn = Math.sin(t * 0.5) * u * 0.02;
      oval(g, 0, u * 0.03, u * 0.3, u * 0.07, alpha(PAL.water, 0.45));
      line(g, [[-u * 0.05, 0], [-u * 0.05, -u * 0.46]], PAL.mustard, u * 0.035);                                 // legs
      line(g, [[u * 0.06, 0], [u * 0.07, -u * 0.44 - lift]], PAL.mustard, u * 0.035);
      oval(g, 0, -u * 0.62, u * 0.2, u * 0.15, grey, -0.2);                                                    // body
      oval(g, -u * 0.16, -u * 0.55, u * 0.12, u * 0.05, shade(grey, 0.15), 0.4);                                // wing tip
      line(g, [[u * 0.12, -u * 0.7], [u * 0.2, -u * 0.9 + turn], [u * 0.17, -u * 1.08]], grey, u * 0.06);        // the S neck
      oval(g, u * 0.18, -u * 1.12, u * 0.07, u * 0.05, tint(grey, 0.3));
      g.fillStyle = PAL.mustard; g.beginPath(); g.moveTo(u * 0.23, -u * 1.13); g.lineTo(u * 0.5, -u * 1.08); g.lineTo(u * 0.23, -u * 1.08); g.fill();
      eye(g, u * 0.2, -u * 1.14, u * 0.02);
    } },
]);

// ------------------------------------------------------------------ the orchard slopes
registerCritters('town.orchard', [
  { id: 'orchard.bees', size: 0.9, hit: 0.9, when: (e) => dayish(e) && !e.winter,
    pos: () => [22.2, 26, 1.2],
    draw: (g, u, t, st) => {
      const rush = st.react > 0 ? 1 + st.react * 2 : 1;
      for (let i = 0; i < 3; i++) {
        const a = t * 1.6 * rush + i * 2.1, x = Math.cos(a) * u * (0.5 + i * 0.12), y = -u * 0.35 + Math.sin(a * 1.3) * u * 0.22;
        glow(g, x, y, u * 0.2, PAL.gold, 0.28);
        const flap = Math.abs(Math.sin(t * 38 + i)) * u * 0.1;
        oval(g, x - u * 0.03, y - u * 0.07, u * 0.07, flap + u * 0.015, alpha('#ffffff', 0.7), -0.5);
        oval(g, x + u * 0.03, y - u * 0.07, u * 0.07, flap + u * 0.015, alpha('#ffffff', 0.7), 0.5);
        oval(g, x, y, u * 0.1, u * 0.065, PAL.mustard);
        g.fillStyle = alpha(PAL.ink, 0.75); g.fillRect(x - u * 0.025, y - u * 0.06, u * 0.025, u * 0.12); g.fillRect(x + u * 0.03, y - u * 0.055, u * 0.022, u * 0.11);
      }
    } },
  { id: 'orchard.fox', size: 1.1, hit: 0.8, when: (e) => nightish(e) || dawn(e.day),
    pos: () => [46.4, 28.5, 0],
    draw: (g, u, t, st) => {
      const fur = mixHex(PAL.coral, PAL.wood, 0.25), br = Math.sin(t * 1.4) * u * 0.01, away = st.react > 0 ? Math.sin(st.react * 3) * u * 0.06 : 0;
      shadow(g, u, 0.34);
      line(g, [[-u * 0.22, -u * 0.1], [-u * 0.5, -u * 0.12 + Math.sin(t * 1.1) * u * 0.03], [-u * 0.56, -u * 0.34]], fur, u * 0.13);   // the brush of a tail
      oval(g, -u * 0.56, -u * 0.35, u * 0.07, u * 0.06, PAL.cream);
      oval(g, 0, -u * 0.2 - br, u * 0.3, u * 0.19 + br, fur);
      oval(g, u * 0.1, -u * 0.17, u * 0.15, u * 0.12, alpha(PAL.cream, 0.8));
      oval(g, u * 0.26 + away, -u * 0.38, u * 0.14, u * 0.11, fur);
      oval(g, u * 0.38 + away, -u * 0.35, u * 0.06, u * 0.04, PAL.cream);
      g.fillStyle = shade(fur, 0.2); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(u * (0.22 + s * 0.06) + away, -u * 0.46); g.lineTo(u * (0.24 + s * 0.1) + away, -u * 0.64); g.lineTo(u * (0.3 + s * 0.04) + away, -u * 0.47); g.fill(); }
      eye(g, u * 0.3 + away, -u * 0.4, u * 0.022); eye(g, u * 0.42 + away, -u * 0.35, u * 0.018);
    } },
]);

// ------------------------------------------------------------------ the wilds
registerCritters('town.wilds', [
  { id: 'wilds.deer', size: 1.3, hit: 0.75, when: (e) => dawn(e.day) && !e.winter,
    pos: () => [118.4, 3.2, 0],
    draw: (g, u, t, st) => {
      const coat = mixHex(PAL.wood, PAL.peach, 0.3), graze = st.react > 0 ? 0 : Math.max(0, Math.sin(t * 0.35)) * u * 0.28, up = st.react > 0 ? Math.min(1, st.react) * u * 0.12 : 0;
      shadow(g, u, 0.46);
      for (const [lx, d] of [[-0.26, 0.4], [-0.14, 0.52], [0.2, 0.44], [0.32, 0.5]]) line(g, [[u * lx, -u * 0.38], [u * (lx + 0.02), -u * 0.02 + u * (d - 0.5) * 0.04]], shade(coat, 0.15), u * 0.045);
      oval(g, 0, -u * 0.5, u * 0.42, u * 0.2, coat, -0.04);
      oval(g, -u * 0.08, -u * 0.44, u * 0.28, u * 0.1, alpha(PAL.cream, 0.55));
      for (let i = 0; i < 6; i++) oval(g, -u * 0.3 + i * u * 0.11, -u * (0.6 - (i % 2) * 0.1), u * 0.022, u * 0.022, alpha(PAL.cream, 0.85));   // fawn spots
      line(g, [[u * 0.34, -u * 0.58], [u * 0.5, -u * (0.82 - graze * 0.0035) + graze * 0.4 - up]], coat, u * 0.1);                         // the neck dips to graze
      const hx = u * 0.54, hy = -u * 0.86 + graze * 0.9 - up;
      oval(g, hx, hy, u * 0.12, u * 0.09, coat, 0.3); oval(g, hx + u * 0.1, hy + u * 0.02, u * 0.05, u * 0.035, shade(coat, 0.2));
      oval(g, hx - u * 0.07, hy - u * 0.1, u * 0.035, u * 0.09, shade(coat, 0.1), -0.5); oval(g, hx - u * 0.01, hy - u * 0.11, u * 0.035, u * 0.09, shade(coat, 0.1), 0.2);
      eye(g, hx + u * 0.04, hy - u * 0.02, u * 0.018);
    } },
  { id: 'wilds.fireflies', size: 1.0, hit: 1.0, when: (e) => nightish(e) && !e.winter,
    pos: () => [113.5, -3.6, 0.8],
    draw: (g, u, t, st, e) => {
      const n = clamp(e.night), ping = st.react > 0 ? 1 + st.react : 1;
      for (let i = 0; i < 6; i++) {
        const a = t * (0.25 + i * 0.04) * ping + i * 1.9, x = Math.cos(a) * u * (0.9 + (i % 3) * 0.3), y = -u * (0.2 + (i % 4) * 0.18) + Math.sin(a * 1.7) * u * 0.14;
        const blink = Math.max(0, Math.sin(t * 1.3 + i * 2.2));
        glow(g, x, y, u * (0.22 + 0.2 * blink), '#fff2a6', (0.25 + 0.7 * blink) * n);
        oval(g, x, y, u * 0.025, u * 0.025, alpha('#fffbe0', 0.4 + 0.6 * blink));
      }
    } },
  { id: 'wilds.frog', size: 0.85, hit: 0.8, when: (e) => dayish(e) && !e.winter,
    pos: () => [117.8, 8.3, 0.02],
    draw: (g, u, t, st) => {
      const hop = st.react > 0 ? Math.abs(Math.sin(st.react * 6)) * u * 0.25 * Math.min(1, st.react) : 0, br = Math.sin(t * 1.9) * u * 0.012;
      oval(g, 0, u * 0.02, u * 0.34, u * 0.1, mixHex(PAL.moss, PAL.water, 0.3));                              // the lily pad
      oval(g, u * 0.1, u * 0.02, u * 0.12, u * 0.04, alpha(PAL.water, 0.6));
      g.translate(0, -hop);
      oval(g, 0, -u * 0.1 - br, u * 0.17, u * 0.1 + br, PAL.sage); oval(g, 0, -u * 0.06, u * 0.12, u * 0.05, alpha(PAL.cream, 0.6));
      for (const s of [-1, 1]) { oval(g, s * u * 0.08, -u * 0.22, u * 0.05, u * 0.05, tint(PAL.sage, 0.15)); eye(g, s * u * 0.08, -u * 0.22, u * 0.022); }
    } },
]);
