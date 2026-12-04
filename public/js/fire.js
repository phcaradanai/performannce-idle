// Living fire (Living Ink): tongues of flame that curl upward, change shape and pinch off into licks.
// One painter serves every fire in the kingdom (the forge hearth, the forge chimney at full tilt in versions before Workshop Ink, braziers and lanterns
// that want a real flame). It is drawn "on twos" (12 steps a second) like hand-drawn animation: each step is a fresh
// drawing, so the silhouette changes instead of wobbling, and it costs a handful of bezier paths per fire.
//
// Shape language (see docs/ART_BIBLE.md, "Living Ink: fire"):
//   - 2 to 4 asymmetric tongues from one bed; the middle one leads. Each tongue grows on its own cycle, leans with the
//     draught, curls its tip, and at the top of the cycle pinches off a lick that rises, shrinks and is gone.
//   - flat colour bands, never a gradient: deep red rim, orange, yellow, a near-white core sitting low at the base.
//   - only the outer band is inked, as one outline around the union of the tongues.
import { H, alpha, clamp } from './util.js';

const STEP = 1 / 12;
const frac = (v) => v - Math.floor(v);
// smooth pseudo-noise from detuned sines: cheap, deterministic, never repeats visibly
const wob = (t, s) => Math.sin(t * 2.13 + s * 5.1) * 0.55 + Math.sin(t * 5.37 + s * 2.3) * 0.3 + Math.sin(t * 9.71 + s * 7.7) * 0.15;

// fixed fire hues borrow a little of the scene's light (Art Bible "one light") but stay hot: they are emitters
export function fireCols() {
  return {
    ink: H('#5b2230', 0.12), deep: H('#c2352b', 0.05), outer: H('#ee6a2b', 0.04), mid: H('#ffa93a', 0.03),
    inner: H('#ffdd6e', 0.02), core: H('#fff7dc', 0.01), coal: H('#3e2a30', 0.1), coalHot: H('#ff8a3a', 0.04),
  };
}

// one tongue of flame from a base (bx, by) of half-width w, height h; lean shifts the tip sideways (in units of h),
// curl hooks it. Built from four beziers so the belly swells on one side and pinches on the other.
function tongue(path, bx, by, w, h, lean, curl) {
  const tx = bx + lean * h, ty = by - h;
  path.moveTo(bx - w, by);
  path.bezierCurveTo(bx - w * 1.15, by - h * 0.32, bx - w * 0.55 + lean * h * 0.35, by - h * 0.62, tx - curl * 0.35, ty + h * 0.12);
  path.quadraticCurveTo(tx - curl * 0.1, ty + h * 0.02, tx, ty);
  path.quadraticCurveTo(tx + curl * 0.55, ty + h * 0.2, bx + w * 0.35 + lean * h * 0.55 + curl * 0.3, by - h * 0.5);
  path.bezierCurveTo(bx + w * 0.95 + lean * h * 0.2, by - h * 0.32, bx + w * 1.1, by - h * 0.12, bx + w, by);
  path.quadraticCurveTo(bx, by + w * 0.45, bx - w, by);
}
// a lick: a teardrop pointing up, slightly bent by the draught
function lick(path, x, y, s, lean) {
  path.moveTo(x + lean * s, y - s * 1.7);
  path.bezierCurveTo(x + s * 0.95, y - s * 0.7, x + s * 0.85, y + s * 0.55, x, y + s * 0.6);
  path.bezierCurveTo(x - s * 0.85, y + s * 0.55, x - s * 0.95, y - s * 0.7, x + lean * s, y - s * 1.7);
}

// Draws a fire whose bed is centred at (x, y) on screen: w is the bed half-width, h the tallest tongue, both in px.
// o.t        time in seconds (use atm.t: fire does not race with game speed)
// o.tongues  how many tongues (default from size)
// o.wind     steady lean (-1..1), o.seed a per-fire offset, o.ink outline width in px (0 for none)
// o.heat     0..1: low heat is lazy, short and red; high heat is tall, quick and yellow-white
// Returns { tipX, tipY } of the tallest tongue, for lights and sparks.
export function drawFire(ctx, x, y, w, h, o = {}) {
  const C = o.cols || fireCols(), heat = clamp(o.heat ?? 0.6, 0, 1);
  const t = Math.floor((o.t || 0) / STEP) * STEP, seed = o.seed || 0;
  const n = o.tongues || (w > 9 ? 4 : w > 4 ? 3 : 2);
  const speed = 0.8 + heat * 0.9;
  const T = [];
  let tip = { tipX: x, tipY: y - h };
  for (let i = 0; i < n; i++) {
    const s = seed + i * 1.618, mid = 1 - Math.abs(i - (n - 1) / 2) / Math.max(1, (n - 1) / 2);   // 1 in the middle
    const p = frac(t * (0.9 + i * 0.23) * speed + s * 0.37);              // growth cycle: rise, pinch off, start again
    const grow = 0.55 + 0.45 * Math.sin(Math.min(1, p * 1.15) * Math.PI * 0.5);
    const hh = h * (0.5 + 0.5 * mid) * grow * (0.9 + 0.12 * wob(t, s));
    const ww = w * (0.42 + 0.22 * mid) * (0.92 + 0.1 * wob(t * 1.3, s + 3));
    const bx = x + (i - (n - 1) / 2) * w * (n > 1 ? 1.25 / (n - 1) : 0) * 0.85 + wob(t * 0.7, s + 9) * w * 0.06;
    const lean = (o.wind || 0) * 0.25 + wob(t, s + 1) * 0.16 + (i - (n - 1) / 2) * 0.06;
    const curl = wob(t * 1.6, s + 5) * ww * 0.9;
    T.push({ bx, hh, ww, lean, curl, p, s });
    if (mid >= 0.99 || (n % 2 === 0 && i === n / 2)) tip = { tipX: bx + lean * hh, tipY: y - hh };
  }
  const bands = [
    [C.outer, 1, 1, 0],
    [C.mid, 0.68, 0.74, 0.04],
    [C.inner, 0.42, 0.5 + heat * 0.08, 0.06],
    [C.core, 0.24, 0.26 + heat * 0.12, 0.07],
  ];
  // licks first (behind the bed outline), each a two-band teardrop
  const lk = new Path2D(), lkIn = new Path2D();
  for (const tg of T) {
    if (tg.p > 0.6) continue;
    const q = tg.p / 0.6, sz = tg.ww * 0.55 * (1 - q) * (0.7 + heat * 0.4);
    if (sz < 0.5) continue;
    const lx = tg.bx + tg.lean * tg.hh * (1 + q * 0.5), ly = y - tg.hh * (1.02 + q * 0.75);
    lick(lk, lx, ly, sz, tg.lean * 2);
    if (sz > 1.4) lick(lkIn, lx, ly + sz * 0.1, sz * 0.5, tg.lean * 2);
  }
  const ink = o.ink ?? Math.max(0.8, Math.min(2, w * 0.14));
  if (ink > 0) { ctx.lineJoin = 'round'; ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 2; ctx.stroke(lk); }
  ctx.fillStyle = C.outer; ctx.fill(lk);
  ctx.fillStyle = C.inner; ctx.fill(lkIn);
  // the tongues, band by band (outer band inked as one union outline: stroke all, then fill all)
  for (let b = 0; b < bands.length; b++) {
    const [col, kw, kh, lift] = bands[b];
    if (b === 3 && heat < 0.15) continue;
    const path = new Path2D();
    for (const tg of T) tongue(path, tg.bx + tg.lean * tg.hh * lift * 2, y - h * lift * 0.5, tg.ww * kw, tg.hh * kh, tg.lean * (1 - lift * 4), tg.curl * kw);
    if (b === 0) {
      if (ink > 0) { ctx.strokeStyle = C.ink; ctx.lineWidth = ink * 2; ctx.stroke(path); }
      // a deep-red rim reads as the cooler edge of the flame and separates it from bright backgrounds
      ctx.strokeStyle = C.deep; ctx.lineWidth = Math.max(0.8, ink * 0.9); ctx.stroke(path);
    }
    ctx.fillStyle = col; ctx.fill(path);
  }
  return tip;
}

// A bed of coals: dark lumps whose cracks breathe orange. (x, y) is the bed centre, w its half-width, both px.
export function drawCoals(ctx, x, y, w, o = {}) {
  const C = o.cols || fireCols(), t = o.t || 0, heat = clamp(o.heat ?? 0.6, 0, 1);
  const n = Math.max(3, Math.min(9, Math.round(w / 2.2)));
  const r = (w * 2) / n * 0.62;
  ctx.fillStyle = C.coalHot;
  ctx.beginPath(); ctx.ellipse(x, y - r * 0.2, w * 1.02, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, cx = x - w + u * w * 2, cy = y - Math.sin(u * Math.PI) * r * 0.5;
    ctx.fillStyle = C.coal; ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.62, r * 0.48, (i % 3 - 1) * 0.4, 0, Math.PI * 2); ctx.fill();
    const glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1.3 + (i % 4) * 0.4) + i * 2.1)) * (0.5 + heat * 0.5);
    ctx.fillStyle = alpha(C.mid, glow); ctx.beginPath(); ctx.ellipse(cx + r * 0.1, cy - r * 0.05, r * 0.3, r * 0.14, 0.2, 0, Math.PI * 2); ctx.fill();
  }
}
