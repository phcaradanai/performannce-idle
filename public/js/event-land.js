// The event road's landform.
//
// The road that cameos, visitors, wonders and Easter eggs travel along is a raised terrace road: a ridge path cut into the
// foothills in front of the kingdom. It is built from four pieces so that it reads as part of the same world and not a
// strip laid over it:
//   * a grassy bank that climbs from the meadow up to the terrace edge (ground layer, baked into the ground texture),
//   * ramps / approach roads that leave the kingdom road and rise onto the terrace (ground layer, live, camera aware),
//   * the terrace itself: flagstone deck, rail and lantern posts, a retaining wall with buttresses over natural rock and
//     earth, a grass-and-vine lip and mist below; where the coast cuts across the road it carries on as an arched
//     causeway (overlay layer, baked per size),
//   * the ramp mouths: gate piers and a cut in the rail where each ramp meets the deck (overlay layer, live).
// Everything follows foregroundY(), the line the actors walk, so whatever travels the road is standing on the deck.
import { cam, P, foregroundY, topShoreZ } from './cam.js';
import { roadZ, CORE_X } from './world.js';
import * as Rf from './rifts.js';
import { isWatercolor } from './watercolor.js';
import { PAL, clamp, lerp, mixHex, alpha, shade, tint, mulberry, TAU, noise1, smooth } from './util.js';

const fyAt = (x) => foregroundY(clamp(x / Math.max(1, cam.W), 0, 1));

export function geom() {
  const top = cam.view === 'top';
  const half = top ? clamp((cam.H - cam.baseY) * 0.24, 7, 13) : clamp(cam.ks * 0.62, 6, 15);
  return { top, half, deckBack: half * 0.88, deckFront: half * 0.72, curbH: Math.max(2.2, half * 0.28), ledgeH: Math.max(2.4, half * 0.3) };
}

// which part of the road runs on land and which crosses the water (top view, coast/dune/tundra)
function spans() {
  const W = cam.W, loc = Rf.location();
  if (cam.view !== 'top' || loc === 'vale') return { land: [0, W], water: null };
  const shoreX = clamp(P(0, topShoreZ(0) - (loc === 'coast' ? 0.45 : 0.12), 0)[0], 0, W);
  return cam.mirror ? { land: [shoreX, W], water: [0, shoreX] } : { land: [0, shoreX], water: [shoreX, W] };
}

function palette(loc) {
  const stoneBase = loc === 'dune' ? mixHex(PAL.road, '#dfc296', 0.52)
    : loc === 'tundra' ? mixHex(PAL.stone, '#d8e3ee', 0.45)
      : loc === 'coast' ? mixHex(PAL.stone, PAL.road, 0.45)
        : mixHex(PAL.stone, PAL.road, 0.36);
  const rock = loc === 'dune' ? mixHex(PAL.road2, '#c99a6e', 0.55)
    : loc === 'tundra' ? mixHex(PAL.stone2, '#c6d4e2', 0.42)
      : loc === 'coast' ? mixHex(PAL.stone2, PAL.waterDeep, 0.2)
        : mixHex(PAL.dirt, PAL.stone2, 0.4);
  return {
    stoneBase, rock,
    deckTop: shade(mixHex(stoneBase, PAL.road, 0.45), 0.03), deckBot: shade(mixHex(stoneBase, PAL.road2, 0.5), 0.14), coping: tint(stoneBase, 0.28),
    wallTop: mixHex(shade(stoneBase, 0.1), PAL.wood, 0.22), wallBot: shade(mixHex(stoneBase, PAL.wood2, 0.4), 0.3),
    rockLit: tint(rock, 0.2), rockDark: shade(mixHex(rock, PAL.wood2, 0.25), 0.2), rockDeep: shade(mixHex(rock, PAL.woodDark || PAL.wood2, 0.4), 0.34),
    ramp: mixHex(PAL.road, PAL.road2, loc === 'dune' ? 0.5 : 0.42),
  };
}

// ------------------------------------------------------------------ the bank (ground layer)
// The meadow rises into the terrace: a deeper, damper grass slope with outcrops and shrubs so the road sits in the hill.
export function paintBank(g) {
  const { top, half, deckBack, curbH } = geom();
  const W = cam.W, loc = Rf.location(), wc = isWatercolor(), sp = spans();
  const [x0, x1] = sp.land;
  if (x1 - x0 < 14) return;
  const r = mulberry(404);
  const bankH = half * (top ? 2.6 : 3.5);
  const base = (x) => fyAt(x) - deckBack - curbH + 1.5;
  const crest = (x) => base(x) - bankH * (0.72 + 0.28 * noise1(x * 0.018, 12) + 0.1 * Math.sin(x * 0.11));
  const col = loc === 'tundra' ? mixHex('#dfe9f1', PAL.grass3, 0.25) : loc === 'dune' ? mixHex(PAL.wheat, PAL.road2, 0.45) : mixHex(PAL.grass3, PAL.moss, 0.3);
  const xs = []; for (let x = x0 - 6; x <= x1 + 6; x += 6) xs.push(x);
  g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, cam.H); g.clip();
  g.beginPath();
  xs.forEach((x, i) => { const y = crest(x); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  for (let i = xs.length - 1; i >= 0; i--) g.lineTo(xs[i], base(xs[i]));
  g.closePath();
  const gr = g.createLinearGradient(0, crest((x0 + x1) / 2) - 2, 0, base((x0 + x1) / 2));
  gr.addColorStop(0, alpha(col, 0)); gr.addColorStop(0.3, alpha(col, 0.62)); gr.addColorStop(1, alpha(shade(col, 0.2), 0.96));
  g.fillStyle = gr; g.fill();
  g.clip();
  // wet-in-wet washes on the slope
  if (wc) for (let i = 0; i < Math.max(6, (x1 - x0) / 60); i++) {
    const x = x0 + r() * (x1 - x0), y = lerp(crest(x), base(x), 0.3 + r() * 0.6);
    g.fillStyle = alpha(i % 2 ? PAL.grassLight : PAL.grass3, 0.16); g.beginPath(); g.ellipse(x, y, half * (1.2 + r() * 1.6), half * 0.5, 0, 0, TAU); g.fill();
  }
  // grass blades, denser toward the foot
  g.lineWidth = 1;
  for (let i = 0; i < (x1 - x0) / 3.2; i++) {
    const x = x0 + r() * (x1 - x0), u = Math.pow(r(), 0.7), y = lerp(crest(x) + 2, base(x) - 1, u), h = 2 + r() * 3.2;
    g.strokeStyle = alpha(r() < 0.5 ? PAL.grass3 : PAL.grassLight, 0.34 + u * 0.3);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 0.8, y - h); g.moveTo(x + 1, y); g.lineTo(x + 1.6, y - h * 0.8); g.stroke();
  }
  // outcrops and shrubs rooted in the bank
  for (let i = 0; i < Math.max(3, (x1 - x0) / 70); i++) {
    const x = x0 + (i + 0.2 + r() * 0.6) * ((x1 - x0) / Math.max(3, (x1 - x0) / 70)), y = base(x) - half * (0.25 + r() * 0.5), rad = half * (0.35 + r() * 0.4);
    if (i % 3 === 1) {
      g.fillStyle = alpha(shade(PAL.stone2, 0.12), 0.9); g.beginPath(); g.ellipse(x, y, rad * 1.2, rad * 0.62, 0, 0, TAU); g.fill();
      g.fillStyle = alpha(tint(PAL.stone, 0.3), 0.8); g.beginPath(); g.ellipse(x - rad * 0.25, y - rad * 0.2, rad * 0.7, rad * 0.3, 0, 0, TAU); g.fill();
      g.fillStyle = alpha(PAL.moss, 0.7); g.beginPath(); g.ellipse(x + rad * 0.3, y - rad * 0.38, rad * 0.55, rad * 0.2, 0, 0, TAU); g.fill();
    } else {
      g.fillStyle = alpha(i % 2 ? PAL.moss : PAL.grass3, 0.85); g.beginPath(); g.ellipse(x, y, rad * 1.3, rad * 0.7, 0, 0, TAU); g.fill();
      g.fillStyle = alpha(PAL.grassLight, 0.5); g.beginPath(); g.ellipse(x - rad * 0.3, y - rad * 0.25, rad * 0.7, rad * 0.32, 0, 0, TAU); g.fill();
      if (i % 2 === 0) { g.fillStyle = [PAL.cream, PAL.blossom, PAL.wheatHead][i % 3]; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + (k - 1) * rad * 0.6, y - rad * (0.3 + 0.1 * k), Math.max(1, half * 0.11), 0, TAU); g.fill(); } }
    }
  }
  g.restore();
}

// ------------------------------------------------------------------ ramps and approach roads (ground layer, live)
let posts = [];                              // lantern positions for the night lighting pass
export const rampPosts = () => posts;

function ramps() {
  const { half, deckBack, curbH } = geom();
  const W = cam.W, out = [];
  const gap = (ty, by) => by - ty;
  const lower = (sx) => fyAt(sx) - deckBack - curbH * 0.3;
  if (cam.view === 'side') {
    const w0 = Math.max(9, cam.ks * 1.05);
    for (const [wx, dir] of [[22.5, -1], [48.8, 1], [84, 1]]) {
      const t = P(wx, roadZ(wx), 0), tx = t[0], ty = t[1];
      if (tx < -60 || tx > W + 60) continue;
      let by = lower(tx), span = clamp(gap(ty, by) * 0.42, 14, W * 0.12);
      by = lower(tx + dir * span);
      if (gap(ty, by) < 8) continue;
      out.push({ tx, ty, bx: tx + dir * span, by, w0, w1: w0 * 1.8, dir });
    }
  } else {
    // from the keep's forecourt two stairs-ramps splay down to the terrace, left and right
    const t = P(CORE_X - 1.5, roadZ(CORE_X - 1.5), 0), tx = t[0], ty = t[1];
    const w0 = Math.max(6, cam.kz * 0.34);
    const sp = spans();
    for (const dir of [-1, 1]) {
      let span = clamp(cam.kz * 2.6, 30, W * 0.3) * (dir < 0 ? 0.85 : 1);
      let bx = tx + dir * span;
      if (bx < sp.land[0] + 12 || bx > sp.land[1] - 12) { bx = clamp(bx, sp.land[0] + 14, sp.land[1] - 14); }
      const by = lower(bx);
      if (gap(ty, by) < 8 || Math.abs(bx - tx) < 12) continue;
      out.push({ tx, ty, bx, by, w0, w1: w0 * 1.7, dir: Math.sign(bx - tx) || dir });
    }
  }
  return out;
}

function rampPoints(a, n = 16) {
  const L = [], R = [], C = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n, e = smooth(s);
    const cx = lerp(a.tx, a.bx, e), cy = lerp(a.ty, a.by, s);
    const dx = (a.bx - a.tx) * 6 * s * (1 - s) / Math.max(1, (a.by - a.ty)), nl = Math.hypot(dx, 1);
    const w = lerp(a.w0, a.w1, Math.pow(s, 0.8)) / 2;
    const nx = 1 / nl, ny = -dx / nl;   // perpendicular to the path
    L.push([cx - nx * w, cy - ny * w]); R.push([cx + nx * w, cy + ny * w]); C.push([cx, cy, w]);
  }
  return { L, R, C };
}

export function drawApproaches(ctx) {
  const { half } = geom(), loc = Rf.location(), pal = palette(loc);
  const list = ramps();
  posts = [];
  for (const a of list) {
    const { L, R, C } = rampPoints(a);
    // retaining cheeks: a stone lip along both edges that holds the cutting
    const edge = (pts, off) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0] + off, p[1]) : ctx.moveTo(p[0] + off, p[1]))); };
    ctx.beginPath(); L.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]); ctx.closePath();
    // a soft shadow where the cutting meets the slope
    ctx.save(); ctx.translate(0, 1.6); ctx.fillStyle = alpha(PAL.ink, 0.16); ctx.fill(); ctx.restore();
    const g0 = ctx.createLinearGradient(0, a.ty, 0, a.by);
    g0.addColorStop(0, mixHex(pal.ramp, PAL.road, 0.5)); g0.addColorStop(1, tint(pal.ramp, 0.08));
    ctx.fillStyle = g0; ctx.fill();
    ctx.strokeStyle = alpha(PAL.ink, 0.34); ctx.lineWidth = 1.2; ctx.stroke();
    // wheel-worn centre + steps/cobbles
    ctx.save(); ctx.clip();
    ctx.strokeStyle = alpha(PAL.road2, 0.4); ctx.lineWidth = Math.max(1, a.w0 * 0.22);
    ctx.beginPath(); C.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
    ctx.strokeStyle = alpha(PAL.ink, 0.15); ctx.lineWidth = 0.9;
    for (let i = 1; i < C.length - 1; i += 2) { ctx.beginPath(); ctx.moveTo(L[i][0], L[i][1]); ctx.quadraticCurveTo(C[i][0], C[i][1] + 1.2, R[i][0], R[i][1]); ctx.stroke(); }
    ctx.restore();
    for (const side of [L, R]) {
      ctx.strokeStyle = alpha(PAL.ink, 0.3); ctx.lineWidth = Math.max(3, half * 0.34);
      ctx.beginPath(); side.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
      ctx.strokeStyle = tint(pal.stoneBase, 0.2); ctx.lineWidth = Math.max(2, half * 0.24);
      ctx.beginPath(); side.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
      ctx.strokeStyle = alpha(PAL.cream, 0.45); ctx.lineWidth = 0.8;
      ctx.beginPath(); side.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1] - 0.9) : ctx.moveTo(p[0], p[1] - 0.9))); ctx.stroke();
    }
    // low posts along the cutting, one lantern post halfway down
    for (let i = 3; i < L.length - 2; i += 3) for (const side of [L, R]) {
      const p = side[i], h = Math.max(3, half * 0.55) * (0.7 + i / L.length * 0.5);
      ctx.fillStyle = alpha(PAL.ink, 0.2); ctx.fillRect(p[0] - 1.2, p[1] - h + 1, 2.6, h);
      ctx.fillStyle = pal.coping; ctx.fillRect(p[0] - 1.1, p[1] - h, 2.2, h);
    }
    const mid = L.length >> 1, lp = R[mid];
    posts.push([lp[0], lp[1] - Math.max(8, half * 1.1)]);
    ctx.strokeStyle = PAL.woodDark || PAL.wood2; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(lp[0], lp[1]); ctx.lineTo(lp[0], lp[1] - Math.max(8, half * 1.1)); ctx.stroke();
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.arc(lp[0], lp[1] - Math.max(8, half * 1.1), Math.max(1.6, half * 0.17), 0, TAU); ctx.fill();
  }
}

// ------------------------------------------------------------------ ramp mouths (overlay layer, live)
// Painted over the terrace: the rail opens, the deck flares out under the ramp, two gate piers frame the way up.
export function drawRampMouths(ctx) {
  const { half, deckBack, deckFront, curbH } = geom(), loc = Rf.location(), pal = palette(loc);
  for (const a of ramps()) {
    const w = a.w1 * 0.5 + half * 0.35, fy = fyAt(a.bx);
    const top = fy - deckBack - curbH - 0.6, bot = fy + deckFront * 0.2;
    // the opening in the rail: deck flagstone flaring out of the ramp
    const g0 = ctx.createLinearGradient(0, top, 0, bot);
    g0.addColorStop(0, pal.ramp); g0.addColorStop(1, pal.deckTop);
    ctx.fillStyle = g0;
    ctx.beginPath();
    ctx.moveTo(a.bx - w * 0.78, top); ctx.lineTo(a.bx + w * 0.78, top);
    ctx.quadraticCurveTo(a.bx + w * 1.0, fy - deckBack, a.bx + w * 1.25, bot);
    ctx.lineTo(a.bx - w * 1.25, bot);
    ctx.quadraticCurveTo(a.bx - w * 1.0, fy - deckBack, a.bx - w * 0.78, top);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha(PAL.ink, 0.12); ctx.lineWidth = 0.9;
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(a.bx + k * w * 0.36, top + 1); ctx.lineTo(a.bx + k * w * 0.5, bot); ctx.stroke(); }
    // gate piers
    const ph = Math.max(9, half * 1.25), pw = Math.max(3.4, half * 0.4);
    for (const sx of [-1, 1]) {
      const px = a.bx + sx * w * 0.9, py = fy - deckBack - curbH * 0.4;
      ctx.fillStyle = alpha(PAL.ink, 0.22); ctx.fillRect(px - pw * 0.5, py - ph + 1.5, pw * 1.35, ph);
      const pg = ctx.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
      pg.addColorStop(0, tint(pal.stoneBase, 0.25)); pg.addColorStop(1, shade(pal.stoneBase, 0.16));
      ctx.fillStyle = pg; ctx.beginPath(); ctx.roundRect(px - pw / 2, py - ph, pw, ph, 1.2); ctx.fill();
      ctx.strokeStyle = alpha(PAL.ink, 0.32); ctx.lineWidth = 0.85; ctx.stroke();
      ctx.fillStyle = pal.coping; ctx.beginPath(); ctx.roundRect(px - pw * 0.68, py - ph - 1.8, pw * 1.36, 2.6, 1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = loc === 'tundra' ? '#f6fafd' : alpha(PAL.cream, 0.92); ctx.beginPath(); ctx.arc(px, py - ph - 4.2, Math.max(1.6, half * 0.17), 0, TAU); ctx.fill();
      posts.push([px, py - ph - 4.2]);
    }
  }
}

// lantern posts along the rail (same spacing the terrace is painted with), for the night lights
export function roadLanterns() {
  const { half, deckBack, curbH } = geom(), W = cam.W, postStep = clamp(half * 4.6, 36, 74), bH = Math.max(5, half * 0.72), out = [];
  let n = 0;
  for (let x = postStep * 0.45; x <= W - postStep * 0.3; x += postStep, n++) if (n % 3 === 1) out.push([x, fyAt(x) - deckBack - curbH * 0.7 - bH * 2.5 - 1.5]);
  return out;
}

// ------------------------------------------------------------------ the terrace (overlay layer, baked)
export function paintTerrace(g) {
  const W = cam.W, H = cam.H, loc = Rf.location(), wc = isWatercolor();
  const { top, half, deckBack, deckFront, curbH, ledgeH } = geom();
  const r = mulberry(91), pal = palette(loc), sp = spans();
  const step = Math.max(5, W / 120);
  const xs = []; for (let x = -step; x <= W + step; x += step) xs.push(x);
  const rev = [...xs].reverse();
  const trace = (list, fn) => list.forEach((x, i) => { const y = fn(x); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  const faceTop = (x) => fyAt(x) + deckFront + ledgeH - 0.5;
  const midFy = fyAt(W / 2);
  const faceH = Math.max(8, H - (midFy + deckFront + ledgeH));
  const masonH = clamp(faceH * 0.46, half * 1.3, half * 3.1);
  const rowH = clamp(half * 0.58, 4.5, 9.5), blockW = clamp(half * 1.6, 14, 28);
  const [lx0, lx1] = sp.land;
  let minTopY = H;
  for (const x of xs) minTopY = Math.min(minTopY, fyAt(x) - deckBack - curbH - half * 3.4);

  const ashlar = (x0, x1, yOf, depth, jitter) => {
    g.strokeStyle = alpha(PAL.ink, wc ? 0.2 : 0.25); g.lineWidth = 0.9;
    for (let row = 0; row * rowH < depth; row++) {
      g.beginPath(); trace(xs.filter((x) => x >= x0 - step && x <= x1 + step), (x) => yOf(x) + row * rowH); g.stroke();
      const sh = (row % 2) * blockW * 0.5;
      for (let x = x0 + sh; x < x1; x += blockW) { const y0 = yOf(x) + row * rowH; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (jitter ? (((x * 7) | 0) % 3 - 1) * 0.6 : 0), y0 + rowH); g.stroke(); }
    }
  };

  // ---- A) the cliff face over land: dressed retaining wall on top of natural rock and earth
  if (lx1 - lx0 > 6) {
    g.save(); g.beginPath(); g.rect(lx0, 0, lx1 - lx0, H + 4); g.clip();
    g.beginPath(); trace(xs, faceTop); g.lineTo(W + step, H + 2); g.lineTo(-step, H + 2); g.closePath();
    const rg = g.createLinearGradient(0, midFy + deckFront, 0, H);
    rg.addColorStop(0, pal.rockLit); rg.addColorStop(0.3, pal.rock); rg.addColorStop(0.75, pal.rockDark); rg.addColorStop(1, pal.rockDeep);
    g.fillStyle = rg; g.fill();
    g.save(); g.clip();
    // strata: wavy beds with light and dark edges, so the face reads as stone laid down in layers
    for (let b = 0; b < 4; b++) {
      const off = masonH + (b + 0.6) * (faceH - masonH) / 4.4, amp = faceH * 0.07;
      const yAt = (x) => faceTop(x) + off + (noise1(x * 0.016 + b * 7.3, 9) - 0.5) * 2 * amp;
      g.strokeStyle = alpha(PAL.ink, 0.3); g.lineWidth = 1.3; g.beginPath(); trace(xs, yAt); g.stroke();
      g.strokeStyle = alpha(PAL.cream, 0.1); g.lineWidth = 1; g.beginPath(); trace(xs, (x) => yAt(x) + 1.4); g.stroke();
      if (b % 2 === 0 && wc) { g.fillStyle = alpha(pal.rockLit, 0.1); g.beginPath(); trace(xs, yAt); trace(rev, (x) => yAt(x) + faceH * 0.11); g.closePath(); g.fill(); }
    }
    // retaining wall: ashlar courses whose lower edge runs out into the rock
    const wallBot = (x) => faceTop(x) + masonH * (0.78 + 0.22 * noise1(x * 0.03, 21));
    g.beginPath(); trace(xs, (x) => faceTop(x) - 0.5); trace(rev, wallBot); g.closePath();
    const wg = g.createLinearGradient(0, midFy + deckFront, 0, midFy + deckFront + masonH);
    wg.addColorStop(0, pal.wallTop); wg.addColorStop(1, pal.wallBot);
    g.fillStyle = wg; g.fill();
    g.save(); g.clip(); ashlar(lx0, lx1, faceTop, masonH, true); g.restore();
    // ragged foot of the wall: a few fallen blocks and a shadow where wall meets rock
    g.strokeStyle = alpha(PAL.ink, 0.3); g.lineWidth = 1.2; g.beginPath(); trace(xs, wallBot); g.stroke();
    for (let x = lx0 + r() * 20; x < lx1; x += 26 + r() * 40) {
      const y = wallBot(x) + 1 + r() * half * 0.5, w = blockW * (0.25 + r() * 0.3), h = rowH * 0.7;
      g.fillStyle = alpha(shade(pal.stoneBase, 0.1), 0.9); g.beginPath(); g.roundRect(x, y, w, h, 1.5); g.fill();
      g.strokeStyle = alpha(PAL.ink, 0.28); g.lineWidth = 0.8; g.stroke();
    }
    // buttress piers: battered masonry that tie the wall into the hillside
    const gapX = clamp(half * 9, 84, 170);
    for (let x = lx0 + gapX * 0.5; x < lx1 - 6; x += gapX) {
      const ty = faceTop(x) - 1, pw = clamp(half * 1.5, 12, 24);
      g.beginPath(); g.moveTo(x - pw / 2, ty); g.lineTo(x + pw / 2, ty); g.lineTo(x + pw * 0.72, H + 2); g.lineTo(x - pw * 0.72, H + 2); g.closePath();
      const pg = g.createLinearGradient(x - pw / 2, 0, x + pw / 2, 0);
      const pb = mixHex(pal.stoneBase, pal.rock, 0.42); pg.addColorStop(0, tint(pb, 0.1)); pg.addColorStop(0.7, pb); pg.addColorStop(1, shade(pb, 0.22));
      g.fillStyle = pg; g.fill(); g.strokeStyle = alpha(PAL.ink, 0.3); g.lineWidth = 0.9; g.stroke();
      g.save(); g.clip();
      g.strokeStyle = alpha(PAL.ink, 0.2);
      for (let yy = ty + rowH; yy < H + 2; yy += rowH) { g.beginPath(); g.moveTo(x - pw, yy); g.lineTo(x + pw, yy); g.stroke(); }
      g.restore();
    }
    // natural rock and earth below the wall: fissures, embedded boulders, moss and roots
    const rockY = (u) => midFy + deckFront + ledgeH + masonH * 0.9 + u * Math.max(4, faceH - masonH * 0.9);
    for (let i = 0; i < Math.max(3, (lx1 - lx0) / 46); i++) {
      const x = lx0 + r() * (lx1 - lx0);
      let y = rockY(r() * 0.2), len = 6 + r() * faceH * 0.4;
      g.strokeStyle = alpha(PAL.ink, 0.3); g.lineWidth = 1; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { y += len / 4; g.lineTo(x + (r() - 0.5) * 4, y); }
      g.stroke();
    }
    for (let i = 0; i < Math.max(3, (lx1 - lx0) / 58); i++) {
      const x = lx0 + r() * (lx1 - lx0), y = rockY(0.15 + r() * 0.7), rad = clamp(half * (0.45 + r() * 0.6), 3, 10);
      const local = mixHex(pal.rock, pal.rockDark, clamp((y - midFy) / Math.max(1, faceH), 0, 1) * 0.9);
      g.fillStyle = alpha(shade(local, 0.22), 0.9); g.beginPath(); g.ellipse(x + 1, y + 1.2, rad * 1.3, rad * 0.8, 0, 0, TAU); g.fill();
      g.fillStyle = alpha(tint(local, 0.1), 0.95); g.beginPath(); g.ellipse(x, y, rad * 1.25, rad * 0.75, 0, 0, TAU); g.fill();
      g.fillStyle = alpha(tint(local, 0.26), 0.5); g.beginPath(); g.ellipse(x - rad * 0.3, y - rad * 0.28, rad * 0.55, rad * 0.24, 0, 0, TAU); g.fill();
      if (i % 2) { g.fillStyle = alpha(PAL.moss, 0.75); g.beginPath(); g.ellipse(x + rad * 0.2, y - rad * 0.6, rad * 0.7, rad * 0.22, 0, 0, TAU); g.fill(); }
    }
    for (let i = 0; i < (lx1 - lx0) / 38; i++) {
      const x = lx0 + r() * (lx1 - lx0), y = wallBot(x) + r() * Math.max(3, faceH * 0.28), rad = clamp(half * (0.35 + r() * 0.5), 2.5, 8);
      g.fillStyle = alpha(i % 2 ? PAL.moss : PAL.grass3, 0.5); g.beginPath(); g.ellipse(x, y, rad * 1.5, rad * 0.55, 0, 0, TAU); g.fill();
      g.strokeStyle = alpha(PAL.grassLight, 0.7); g.lineWidth = 1;
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x + k * rad * 0.4, y); g.lineTo(x + k * rad * 0.7, y - rad * 0.9); g.stroke(); }
    }
    // rain-washed streaks down from the wall
    g.strokeStyle = alpha(PAL.cream, 0.1); g.lineWidth = 2;
    for (let i = 0; i < (lx1 - lx0) / 70; i++) { const x = lx0 + r() * (lx1 - lx0), y = faceTop(x) + masonH * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y + faceH * (0.15 + r() * 0.3)); g.stroke(); }
    // the drop continues past the edge of the screen: a valley mist rolls in at the foot
    const mg = g.createLinearGradient(0, midFy + deckFront + faceH * 0.5, 0, H);
    mg.addColorStop(0, alpha(PAL.haze, 0)); mg.addColorStop(1, alpha(PAL.haze, 0.26));
    g.fillStyle = mg; g.fillRect(lx0, midFy + deckFront + faceH * 0.5, lx1 - lx0, faceH);
    g.restore();
    // shadow beneath the cornice
    g.beginPath(); trace(xs, faceTop); trace(rev, (x) => faceTop(x) + Math.max(3, half * 0.5)); g.closePath();
    const sg = g.createLinearGradient(0, midFy + deckFront, 0, midFy + deckFront + ledgeH + half * 0.5);
    sg.addColorStop(0, alpha(PAL.ink, 0.4)); sg.addColorStop(1, alpha(PAL.ink, 0));
    g.fillStyle = sg; g.fill();
    g.restore();
  }

  // ---- B) where the coast crosses the road: an arched causeway, the sea (or sand, or ice) running beneath
  if (sp.water) {
    const [wx0, wx1] = sp.water;
    g.save(); g.beginPath(); g.rect(wx0, 0, wx1 - wx0, H + 4); g.clip();
    const archSpan = clamp(half * 4.6, 40, 74), ar = archSpan * 0.34, pierW = archSpan - ar * 2;
    const spring = (x) => faceTop(x) + masonH * 0.5 + ar;
    g.beginPath(); trace(xs, faceTop); g.lineTo(W + step, H + 2); g.lineTo(-step, H + 2); g.closePath();
    const c0 = (cam.mirror ? wx1 : wx0), dirA = cam.mirror ? -1 : 1;
    for (let i = 0; i < Math.ceil((wx1 - wx0) / archSpan) + 1; i++) {
      const cx = c0 + dirA * (archSpan * 0.5 + i * archSpan), sy = spring(cx);
      g.moveTo(cx - ar, H + 4); g.lineTo(cx - ar, sy); g.arc(cx, sy, ar, Math.PI, 0); g.lineTo(cx + ar, H + 4); g.closePath();
    }
    const vg = g.createLinearGradient(0, midFy + deckFront, 0, H);
    vg.addColorStop(0, pal.wallTop); vg.addColorStop(1, pal.wallBot);
    g.fillStyle = vg; g.fill('evenodd');
    g.save(); g.beginPath(); trace(xs, faceTop); g.lineTo(W + step, H + 2); g.lineTo(-step, H + 2); g.closePath(); g.clip();
    ashlar(wx0 - archSpan, wx1 + archSpan, faceTop, faceH + masonH, true);
    g.restore();
    // keystones, a cast shadow in each arch, and foam where the piers meet the water
    for (let i = 0; i < Math.ceil((wx1 - wx0) / archSpan) + 1; i++) {
      const cx = c0 + dirA * (archSpan * 0.5 + i * archSpan), sy = spring(cx);
      if (cx < wx0 - archSpan || cx > wx1 + archSpan) continue;
      g.fillStyle = alpha(PAL.ink, 0.2); g.beginPath(); g.moveTo(cx - ar, H + 4); g.lineTo(cx - ar, sy); g.arc(cx, sy, ar, Math.PI, 0); g.lineTo(cx + ar, H + 4); g.closePath(); g.fill();
      g.fillStyle = tint(pal.stoneBase, 0.2); g.beginPath(); g.roundRect(cx - 2.6, sy - ar - 2.2, 5.2, 4.6, 1); g.fill(); g.strokeStyle = alpha(PAL.ink, 0.3); g.lineWidth = 0.8; g.stroke();
      const px = cx + dirA * archSpan * 0.5;
      g.strokeStyle = alpha('#ffffff', 0.5); g.lineWidth = 1.2;
      for (let k = 0; k < 2; k++) { g.beginPath(); g.ellipse(px, H - 4 - k * 3, pierW * 0.7 + k * 2, 1.6 + k * 0.5, 0, 0, TAU); g.stroke(); }
    }
    g.restore();
    // shadow under the cornice
    g.save(); g.beginPath(); g.rect(wx0, 0, wx1 - wx0, H + 4); g.clip();
    g.beginPath(); trace(xs, faceTop); trace(rev, (x) => faceTop(x) + Math.max(3, half * 0.5)); g.closePath();
    const sg = g.createLinearGradient(0, midFy + deckFront, 0, midFy + deckFront + ledgeH + half * 0.5);
    sg.addColorStop(0, alpha(PAL.ink, 0.36)); sg.addColorStop(1, alpha(PAL.ink, 0));
    g.fillStyle = sg; g.fill(); g.restore();
  }

  // ---- C) deck (full width: the route is continuous), cornice, back curb
  g.beginPath(); trace(xs, (x) => fyAt(x) - deckBack); trace(rev, (x) => fyAt(x) + deckFront); g.closePath();
  const dg = g.createLinearGradient(0, midFy - deckBack, 0, midFy + deckFront);
  dg.addColorStop(0, pal.deckTop); dg.addColorStop(1, pal.deckBot);
  g.fillStyle = dg; g.fill();
  g.save(); g.clip();
  if (wc) for (let i = 0; i < Math.max(6, Math.ceil(W / 48)); i++) {
    const wx = r() * W, wy = fyAt(wx) + (r() - 0.5) * half * 0.8;
    g.fillStyle = alpha(i % 2 ? pal.coping : pal.wallTop, 0.14); g.beginPath(); g.ellipse(wx, wy, half * (1.5 + r() * 1.8), half * 0.5, 0, 0, TAU); g.fill();
  }
  const slabW = clamp(half * 1.45, 12, 24);
  g.strokeStyle = alpha(PAL.ink, 0.14); g.lineWidth = 0.85;
  g.beginPath(); trace(xs, (x) => fyAt(x) - deckBack * 0.12); g.stroke();
  for (let x = slabW * 0.5; x < W; x += slabW) { const cy = fyAt(x); g.beginPath(); g.moveTo(x - slabW * 0.08, cy - deckBack); g.lineTo(x + slabW * 0.08, cy + deckFront); g.stroke(); }
  // a worn track down the middle, where the traffic is
  g.strokeStyle = alpha(PAL.road2, 0.3); g.lineWidth = Math.max(2, half * 0.34);
  g.beginPath(); trace(xs, (x) => fyAt(x) + deckFront * 0.1); g.stroke();
  for (let i = 0; i < Math.ceil(W / 9); i++) {
    const px = r() * W, py = fyAt(px) + (r() - 0.5) * half * 1.1;
    g.fillStyle = alpha(r() < 0.55 ? PAL.cream : PAL.road2, 0.16 + r() * 0.22); g.fillRect(px, py, 1 + r() * 2, 0.9);
  }
  g.restore();

  g.beginPath(); trace(xs, (x) => fyAt(x) + deckFront - 0.6); trace(rev, (x) => fyAt(x) + deckFront + ledgeH); g.closePath();
  g.fillStyle = shade(pal.coping, 0.06); g.fill();
  g.strokeStyle = alpha(PAL.ink, 0.26); g.lineWidth = 1; g.beginPath(); trace(xs, (x) => fyAt(x) + deckFront + ledgeH); g.stroke();
  g.strokeStyle = alpha(PAL.cream, 0.45); g.beginPath(); trace(xs, (x) => fyAt(x) + deckFront - 0.6); g.stroke();

  g.beginPath(); trace(xs, (x) => fyAt(x) - deckBack - curbH); trace(rev, (x) => fyAt(x) - deckBack); g.closePath();
  g.fillStyle = pal.coping; g.fill();
  g.strokeStyle = alpha(PAL.cream, 0.58); g.lineWidth = 1; g.beginPath(); trace(xs, (x) => fyAt(x) - deckBack - curbH); g.stroke();
  g.strokeStyle = alpha(PAL.ink, 0.22); g.beginPath(); trace(xs, (x) => fyAt(x) - deckBack); g.stroke();

  // ---- D) rail along the back: posts and a rail (rope swags on the coast), a lantern post now and then
  const postStep = clamp(half * 4.6, 36, 74), bW = Math.max(2.6, half * 0.26), bH = Math.max(5, half * 0.72);
  let prev = null, n = 0;
  for (let x = postStep * 0.45; x <= W - postStep * 0.3; x += postStep, n++) {
    const by = fyAt(x) - deckBack - curbH * 0.7;
    if (prev) {
      g.strokeStyle = alpha(loc === 'coast' ? PAL.wood2 : mixHex(PAL.wood, PAL.stone2, 0.3), 0.75); g.lineWidth = Math.max(1, half * 0.1);
      if (loc === 'coast') { g.beginPath(); g.moveTo(prev[0], prev[1] - bH * 0.65); g.quadraticCurveTo((prev[0] + x) / 2, (prev[1] + by) / 2 - bH * 0.15, x, by - bH * 0.65); g.stroke(); }
      else { for (const f of [0.82, 0.42]) { g.beginPath(); g.moveTo(prev[0], prev[1] - bH * f); g.lineTo(x, by - bH * f); g.stroke(); } }
    }
    g.fillStyle = alpha(PAL.ink, 0.2); g.fillRect(x - bW * 0.55, by - bH + 1, bW * 1.35, bH);
    g.fillStyle = loc === 'coast' ? PAL.wood : tint(pal.coping, 0.1);
    g.beginPath(); g.roundRect(x - bW * 0.5, by - bH, bW, bH, bW * 0.35); g.fill();
    g.strokeStyle = alpha(PAL.ink, 0.32); g.lineWidth = 0.85; g.stroke();
    g.fillStyle = loc === 'tundra' ? '#f6fafd' : alpha(PAL.cream, 0.75); g.fillRect(x - bW * 0.45, by - bH, bW * 0.9, Math.max(1.2, bH * 0.22));
    if (n % 3 === 1) {
      const lh = bH * 1.5;
      g.strokeStyle = PAL.woodDark || PAL.wood2; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, by - bH); g.lineTo(x, by - bH - lh); g.stroke();
      g.fillStyle = alpha(PAL.cream, 0.95); g.beginPath(); g.roundRect(x - 1.8, by - bH - lh - 3.6, 3.6, 4.4, 1.2); g.fill();
      g.strokeStyle = alpha(PAL.ink, 0.35); g.lineWidth = 0.8; g.stroke();
    }
    prev = [x, by];
  }

  // ---- E) lip dressing over land: grass tufts on the edge, blades and flowers over the cornice, hanging vines
  if (lx1 - lx0 > 6) {
    g.save(); g.beginPath(); g.rect(lx0, 0, lx1 - lx0, H + 4); g.clip();
    g.lineWidth = 1.1;
    for (let x = lx0 + 2; x < lx1; x += 5 + r() * 6) {
      const y = fyAt(x) + deckFront + ledgeH * 0.35;
      g.strokeStyle = alpha(r() < 0.5 ? PAL.grass3 : PAL.moss, 0.85);
      g.beginPath(); g.moveTo(x, y - 1); g.quadraticCurveTo(x - 1.5, y + 1, x - 1.2, y + 2.5 + r() * 4); g.moveTo(x + 1.5, y - 1); g.quadraticCurveTo(x + 2.8, y + 1, x + 2.2, y + 2 + r() * 3.5); g.stroke();
      if (r() < 0.22) { g.fillStyle = [PAL.cream, PAL.blossom, PAL.wheatHead][(x | 0) % 3]; g.beginPath(); g.arc(x, y + 1 + r() * 3, Math.max(1, half * 0.1), 0, TAU); g.fill(); }
    }
    for (let x = lx0 + 30 + r() * 50; x < lx1 - 10; x += 90 + r() * 110) {
      const y0 = fyAt(x) + deckFront + ledgeH, len = Math.max(10, faceH * (0.3 + r() * 0.35));
      g.strokeStyle = alpha(PAL.grass3, 0.9); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y0);
      for (let k = 1; k <= 5; k++) g.lineTo(x + Math.sin(k * 1.7 + x) * 2, y0 + len * k / 5);
      g.stroke();
      for (let k = 1; k <= 5; k++) { g.fillStyle = alpha(k % 2 ? PAL.moss : PAL.grassLight, 0.85); g.beginPath(); g.ellipse(x + Math.sin(k * 1.7 + x) * 2 + (k % 2 ? 2 : -2), y0 + len * k / 5, 2.2, 1.3, 0, 0, TAU); g.fill(); }
    }
    g.restore();
  }
  return minTopY;
}
