// Atmosphere: the air between you and the kingdom.
//  * golden hour: soft shafts of light lean across the strip at dawn and dusk (clear days only)
//  * the season drifts by: blossom petals in spring, pollen motes on summer afternoons,
//    tumbling leaves in autumn, a few dry flakes in winter
// Cheap by design: a handful of shapes per frame, nothing cached, nothing that ever flashes.
import { cam } from './cam.js';
import { S, season } from './world.js';
import { PAL, alpha, clamp, TAU } from './util.js';
import { fx } from './art.js';

// The atmosphere's own clock. Sky, mist, wind and drifting air read this instead of the game clock, so
// they keep one calm pace at any game speed, frame rate, window focus or dock edge: it advances by real
// elapsed time (never by a count of frames), and a long stall is eased rather than lurched across.
// `wind` is the weather's wind eased over about half a minute, and `drift` is the distance the air has
// carried things: integrated, so a change in the weather bends the pace instead of teleporting everything.
export const atm = { t: 0, dt: 0, at: 0, wind: 0.3, drift: 0, fall: 0 };
// The Lab's gallery holds the sky still while it captures, so drifting clouds are not mistaken for the item.
export function holdAtmos(nowMs) { atm.at = nowMs; atm.dt = 0; }
export function tickAtmos(nowMs) {
  const d = atm.at ? (nowMs - atm.at) / 1000 : 0;
  atm.at = nowMs;
  atm.dt = clamp(d, 0, 0.5);
  atm.t += atm.dt;
  atm.wind += ((S.weather?.wind ?? 0.3) - atm.wind) * (1 - Math.exp(-atm.dt / 30));
  atm.drift += atm.dt * (0.0022 + atm.wind * 0.0035);
  atm.fall += atm.dt * (S.weather?.rain || 0) * 4.5;   // extra fall speed in heavy weather, integrated for the same reason
  return atm.dt;
}

const MOTES = Array.from({ length: 22 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.377) % 1, p: i * 1.7, s: 0.6 + ((i * 0.53) % 1) * 0.6 }));

// a 0..1 "golden hour" strength: around sunrise (0.24) and sunset (0.79), on clear days
function golden() {
  const d = S.day, g = Math.max(0, 1 - Math.abs(d - 0.255) / 0.05), e = Math.max(0, 1 - Math.abs(d - 0.775) / 0.06);
  return Math.max(g, e) * clamp(1 - (S.weather?.cloud || 0) * 1.4) * clamp(1 - (S.weather?.rain || 0) * 2);
}
export function drawShafts(ctx) {
  const t = atm.t, a = golden() * fx.glow;
  if (a < 0.03) return;
  const W = cam.W, H = cam.H, morning = S.day < 0.5, top = cam.view === 'top';
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 5; i++) {
    const u = (i + 0.5) / 5, w = (top ? W * 0.18 : W * 0.045) * (0.7 + (i % 3) * 0.3), sway = Math.sin(t * 0.03 + i * 1.9) * w * 0.25;
    const x0 = (morning ? u * 0.6 : 0.4 + u * 0.6) * W + sway, lean = (morning ? 1 : -1) * H * 0.9;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, alpha(PAL.emberHot, 0.065 * a)); g.addColorStop(1, alpha(PAL.emberHot, 0));
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(x0, 0); ctx.lineTo(x0 + w, 0); ctx.lineTo(x0 + w + lean, H); ctx.lineTo(x0 + lean, H); ctx.fill();
  }
  ctx.restore();
}
export function drawMotes(ctx, night) {
  const t = atm.t;
  const sn = season(), W = cam.W, H = cam.H, k = Math.max(2, cam.ks * 0.22);
  const rain = S.weather?.rain || 0;
  if (rain > 0.3) return;
  let n = 0, cols, fall, spin;
  if (sn === 0) { n = 12; cols = [PAL.blossom, PAL.rose, '#fff4f2']; fall = 0.0085; spin = true; }
  else if (sn === 1) { if (night > 0.5) return; n = 10; cols = [PAL.gold, PAL.emberHot]; fall = -0.0022; spin = false; }
  else if (sn === 2) { n = 13; cols = [PAL.autumn, PAL.coral, PAL.mustard]; fall = 0.011; spin = true; }
  else { n = 8; cols = ['#ffffff']; fall = 0.0075; spin = false; }
  // drifting, not flying: a petal crosses a wide strip calmly over a couple of minutes
  for (let i = 0; i < n; i++) {
    const m = MOTES[i], top = cam.view === 'top';
    const along = (m.x + atm.drift * m.s) % 1, drop = ((m.y + t * fall * m.s) % 1 + 1) % 1;
    const x = top ? W * ((m.x + Math.sin(t * 0.09 + m.p) * 0.035) % 1) : along * (W + 40) - 20 + Math.sin(t * 0.16 + m.p) * 10;
    const y = top ? along * (H + 40) - 20 : drop * H * 0.95 + Math.sin(t * 0.22 + m.p) * 4;
    const c = cols[i % cols.length], s = k * m.s;
    // ease in and out at the ends of the loop instead of popping
    const depthFade = 0.55 + ((i * 0.31) % 0.45);
    ctx.globalAlpha = depthFade * (top ? Math.min(1, Math.sin(Math.PI * along) * 4) : Math.min(1, Math.sin(Math.PI * drop) * 4, Math.sin(Math.PI * along) * 4));
    if (sn === 1) {
      const a = 0.24 + 0.26 * Math.sin(t * 0.35 + m.p) ** 2;
      ctx.fillStyle = alpha(c, a * 0.35); ctx.beginPath(); ctx.arc(x, y, s * 1.1, 0, TAU); ctx.fill();
      ctx.fillStyle = alpha(c, a); ctx.beginPath(); ctx.arc(x, y, s * 0.48, 0, TAU); ctx.fill();
      continue;
    }
    ctx.save(); ctx.translate(x, y);
    if (spin) { ctx.rotate(Math.sin(t * 0.22 + m.p) * 1.4 + m.p); ctx.scale(1, Math.abs(Math.sin(t * 0.28 + m.p)) * 0.65 + 0.35); }
    ctx.fillStyle = alpha(c, sn === 3 ? 0.72 : 0.8);
    ctx.beginPath(); sn === 3 ? ctx.arc(0, 0, s * 0.42, 0, TAU) : ctx.ellipse(0, 0, s, s * 0.55, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
