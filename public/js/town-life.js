// Lantern Vale's working folk: the small routines that make each district look lived in. A farmer hoes his rows and walks on
// to the next, a porter carries sacks from the mill yard to the market stalls, a recruit drills at the practice dummy, a
// fisher dangles a line from the jetty. They are the vale's own neighbours: the player's real apps stay the village crew
// (crew.js), and these never touch the roster, the economy or a save. Every position is a pure function of the real-time
// atmosphere clock, so the routines run the same at any game speed, cost nothing while off screen and never need stored state.
import { cam, Pc, inView } from './cam.js';
import { PAL, alpha, TAU } from './util.js';
import * as A from './art.js';
import { atm } from './atmos.js';
import * as T from './town.js';

const SKIN = ['#f0c8a8', '#d9a582', '#b98066', '#e8b896', '#9c6b55'], HAIR = ['#6b4a3a', '#3e3040', '#c9925a', '#e0c08a', '#8a5a44', '#b7b1ad'];
const WALK = 1.0;      // world units per second

// a looping route through stops; each stop is { x, z, dwell, act?, carry? }. `carry` is what is held while walking AWAY from it.
function routine(stops) {
  const legs = stops.map((s, i) => { const n = stops[(i + 1) % stops.length]; return Math.hypot(n.x - s.x, (n.z - s.z) * 1.1) / WALK; });
  const total = stops.reduce((a, s, i) => a + s.dwell + legs[i], 0);
  return (t0) => {
    let u = ((t0 % total) + total) % total;
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i], n = stops[(i + 1) % stops.length];
      if (u < s.dwell) return { x: s.x, z: s.z, moving: false, act: s.act || null, dx: n.x - s.x, carry: null };
      u -= s.dwell;
      if (u < legs[i]) { const f = u / legs[i]; return { x: s.x + (n.x - s.x) * f, z: s.z + (n.z - s.z) * f, moving: true, act: null, dx: n.x - s.x, carry: s.carry || null }; }
      u -= legs[i];
    }
    return { x: stops[0].x, z: stops[0].z, moving: false, act: null, dx: 1, carry: null };
  };
}
const make = (seed, o) => ({ seed, skin: SKIN[seed % SKIN.length], hair: HAIR[(seed * 3) % HAIR.length], h: 0.98 + (seed % 5) * 0.03, facing: 1, moving: false, phase: 0, action: null, actT: 0, carry: null, station: null, sit: false, hit: 0, ...o });
const fisherJetty = T.PIERS.find(p => p.id === 'fisher-jetty');
const fisherSeat = T.pierPoint(fisherJetty, 0.84), fisherDeckEnd = T.pierPoint(fisherJetty, 1);

const ACTORS = [
  { id: 'farmer-wheat', body: make(3, { job: 'gardener', hat: 'straw', cloth: 'sage', cloth2: 'cream', tool: 'hoe' }), day: 1,
    go: routine([{ x: 5.8, z: -12.8, dwell: 11, act: 'hoe' }, { x: 8.2, z: -13.6, dwell: 10, act: 'hoe' }, { x: 10.2, z: -12.2, dwell: 9, act: 'hoe' }, { x: 8.2, z: -13.6, dwell: 4, act: 'hoe' }]) },
  { id: 'farmer-rows', body: make(8, { job: 'gardener', hat: 'straw', cloth: 'moss', cloth2: 'cream', tool: 'hoe' }), day: 1,
    go: routine([{ x: 30.6, z: -17.2, dwell: 9, act: 'hoe' }, { x: 33.2, z: -18.1, dwell: 12, act: 'hoe' }, { x: 30.6, z: -17.2, dwell: 3, act: 'hoe' }]) },
  // the market porter: sacks from the mill yard to the stalls, set down, then back for the next
  { id: 'porter', body: make(11, { job: 'merchant', hat: 'cap', capc: 'mustard', cloth: 'roofPlum', cloth2: 'cream' }), day: 1,
    go: routine([{ x: 33.6, z: 1.2, dwell: 6, act: 'hoe', carry: 'sack' }, { x: 29.2, z: -0.9, dwell: 5, act: 'hoe' }]) },
  { id: 'recruit', body: make(14, { job: 'champion', hat: 'helm', plume: 'coral', cloth: 'roofRed', cloth2: 'cream', tool: 'sword', station: 'dummy', facing: 1 }), day: 1, fixed: { x: 65.6, z: -12.8 } },
  { id: 'fisher', body: make(17, { job: 'wayfarer', hat: 'straw', cloth: 'sky', cloth2: 'cream', sit: true, facing: 1 }), day: 1,
    fixed: fisherSeat, sortAt: fisherDeckEnd, line: { x: 56.45, z: -21.04 } },
];

const lit = (ctx, sx, sy) => { ctx.fillStyle = alpha(PAL.ink, 0.12); ctx.beginPath(); ctx.ellipse(sx + cam.ks * 0.18, sy + cam.ks * 0.05, cam.ks * 0.5, cam.ks * 0.17, 0, 0, TAU); ctx.fill(); };

function draw(ctx, a, st, y) {
  const p = a.body, k = cam.ks, t = atm.t;
  const [sx, sy] = Pc(st.x, st.z, y || 0);
  p.moving = st.moving; p.phase = t * 7 + p.seed; p.carry = st.carry; p.actT = t * (a.id === 'porter' ? 0.9 : a.id.startsWith('farmer') ? 0.55 : 1);
  p.action = st.act || (a.id === 'recruit' ? 'chop' : null);
  if (st.moving || a.id !== 'recruit') p.facing = Math.sign(st.dx) || p.facing;
  if (a.id === 'recruit') p.hit = Math.max(0, Math.sin(t * 9) - 0.85) * 1.8;
  lit(ctx, sx, sy);
  A.drawPerson(ctx, sx, sy, k, p, t);
  if (a.line) {   // the fisher's line: from the rod tip to a float that bobs, with a ripple when something bites
    const [fx, fy] = Pc(a.line.x, a.line.z, 0.02), bob = Math.sin(t * 1.7) * 0.03 * k, bite = (t % 23) / 23;
    const gripX = sx + k * 0.16, gripY = sy - k * 0.48;
    const tipX = sx + k * 0.99, tipY = sy - k * (0.92 + Math.sin(t * 1.7) * 0.035), sag = k * 0.14;
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gripX - 0.12 * k, gripY + 0.07 * k);
    ctx.quadraticCurveTo(sx + k * 0.52, sy - k * 0.88, tipX, tipY);
    ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = Math.max(1.1, k * 0.050); ctx.stroke();
    ctx.strokeStyle = PAL.wood; ctx.lineWidth = Math.max(0.7, k * 0.026); ctx.stroke();
    ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(gripX, gripY, k * 0.056, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = alpha(PAL.cream, 0.75); ctx.lineWidth = Math.max(0.8, k * 0.02);
    ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.quadraticCurveTo((tipX + fx) / 2, (tipY + fy) / 2 + sag, fx, fy + bob); ctx.stroke();
    ctx.fillStyle = PAL.coral; ctx.beginPath(); ctx.arc(fx, fy + bob - k * 0.03, k * 0.06, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.arc(fx, fy + bob - k * 0.07, k * 0.03, 0, TAU); ctx.fill();
    ctx.strokeStyle = alpha(PAL.cream, 0.5); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(fx, fy + k * 0.02, k * 0.28, k * 0.09, 0, 0, TAU); ctx.stroke();
    if (bite > 0.9) { const u = (bite - 0.9) / 0.1; ctx.strokeStyle = alpha(PAL.cream, 0.8 * (1 - u)); ctx.beginPath(); ctx.ellipse(fx, fy + k * 0.02, k * (0.3 + u * 0.7), k * (0.1 + u * 0.22), 0, 0, TAU); ctx.stroke(); }
  }
}

export function collectLife({ add, light }, night) {
  if (!T.isVale()) return;
  // the day shift keeps its hours: the fisher and the field hands go home in the evening, the recruit rests at night
  const rest = night > 0.62;
  for (const a of ACTORS) {
    if (rest) continue;
    const st = a.fixed ? { x: a.fixed.x, z: a.fixed.z, moving: false, act: null, dx: a.body.facing, carry: null } : a.go(atm.t + a.body.seed * 7);
    if (!inView(st.x, st.z, 3, 4)) continue;
    const sortAt = a.sortAt || st;
    add(sortAt.x, sortAt.z, (ctx) => draw(ctx, a, st, a.fixed?.y), a.sortAt ? 0.7 : 0.05);
  }
}
