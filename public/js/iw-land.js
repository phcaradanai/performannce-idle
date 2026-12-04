// Inkwell land: the ground, the receding hills and the near overlook, drawn as an illustrated countryside.
// Depth reads in clear steps the way a picture book stages it: a pale, cool far range with only a whisper of ink;
// bluer middle hills; a patchwork of fields and hedgerows on the far meadow; flat, warm grass in the town; and a dark,
// richly inked near bank (repoussoir) that frames the strip. All of it is baked once per size/palette.
import { cam, horizonY, P } from './cam.js';
import { PAL, theme, mixHex, alpha, shade, tint, mulberry, TAU, clamp, noise1, lerp } from './util.js';
import { inkCol, scallop, wellipse } from './inkwell.js';
import { CRAFT } from './artdir.js';

const D = (c, k = 0.3) => shade(c, k);
const L = (c, k = 0.14) => tint(c, k);
const ink = () => inkCol();

// ------------------------------------------------------------------ distant hills (side view)
const RANGES = [
  { h: 0.98, amp: 0.36, f: 0.04, seed: 11, air: 0.72, ink: 0.0 },
  { h: 0.74, amp: 0.34, f: 0.056, seed: 1, air: 0.5, ink: 0.12 },
  { h: 0.5, amp: 0.26, f: 0.085, seed: 2, air: 0.28, ink: 0.22 },
  { h: 0.28, amp: 0.18, f: 0.13, seed: 3, air: 0.1, ink: 0.38 },
];
export function iwHills(ctx, skyTop, skyBot) {
  const hy = horizonY(), W = cam.W;
  if (hy < -10) return hy;
  const maxLift = Math.max(18, cam.k * 3.6);
  let minY = hy;
  const far = mixHex(PAL.hill1, mixHex(skyBot, '#9fb6dc', 0.4), 0.55);
  const near = mixHex(PAL.hill3, PAL.treeline, 0.45);
  RANGES.forEach((R, idx) => {
    const u = idx / (RANGES.length - 1);
    const col = mixHex(mixHex(far, near, u), skyBot, R.air * 0.55);
    const par = 0.08 + u * 0.44;
    const pts = [];
    for (let x = -16; x <= W + 16; x += 8) {
      const wx = (x - cam.anchorX) / cam.k + (cam.x - 50) * par + 50;
      const n = noise1(wx * R.f, R.seed) * 0.66 + noise1(wx * R.f * 2.6, R.seed + 9) * 0.26 + noise1(wx * R.f * 6, R.seed + 4) * 0.08;
      const y = hy + 4 - (R.h + n * R.amp) * maxLift;
      pts.push([x, y]); if (y < minY) minY = y;
    }
    ctx.beginPath(); ctx.moveTo(-16, hy + 14);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(W + 16, hy + 14); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    // one hard shadow on the lee slopes (no gradients): a flat darker plane under each crest that faces away from the sun
    ctx.save(); ctx.clip();
    ctx.fillStyle = D(col, 0.12 + u * 0.1);
    if (CRAFT) craftRidges(ctx, pts, col, hy, u, R);
    else for (let i = 1; i < pts.length - 1; i++) {
      if (pts[i][1] < pts[i - 1][1] && pts[i][1] <= pts[i + 1][1]) {   // a summit: its right flank is in shade
        const [sx, sy] = pts[i];
        let j = i + 1; while (j < pts.length - 1 && pts[j + 1][1] >= pts[j][1]) j++;
        const [ex] = pts[j];
        ctx.beginPath(); ctx.moveTo(sx, sy);
        for (let k = i + 1; k <= j; k++) ctx.lineTo(pts[k][0], pts[k][1]);
        const ey = pts[j][1];   // the shade hugs the flank and stops partway down: a plane, not a curtain
        ctx.lineTo(ex, ey + (hy - ey) * 0.3); ctx.lineTo(sx + (ex - sx) * 0.35, sy + (hy - sy) * 0.5); ctx.closePath(); ctx.fill();
      }
    }
    // valley air follows each crest (a ridge-parallel mist step), never a straight band across the picture
    ctx.fillStyle = alpha(mixHex(skyBot, PAL.haze, 0.4), 0.16 + (1 - u) * 0.1);
    ctx.beginPath(); ctx.moveTo(-16, hy + 14);
    for (const [x, y] of pts) ctx.lineTo(x, y + (hy - y) * 0.55 + noise1(x * 0.02, R.seed + 31) * maxLift * 0.05);
    ctx.lineTo(W + 16, hy + 14); ctx.closePath(); ctx.fill();
    ctx.restore();
    // the ridge line in ink, fainter with distance
    if (R.ink > 0) {
      ctx.strokeStyle = alpha(ink(), R.ink); ctx.lineWidth = idx === 3 ? 1.2 : 1;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    // copses of little lollipop trees on the two nearer ranges, and a far hamlet on the middle one
    if (idx >= 2) {
      const r = mulberry(300 + idx), unit = clamp(cam.ks * (idx === 3 ? 0.42 : 0.3), 2.5, 9);
      for (let i = 0; i < pts.length; i += 1) {
        if (r() > (idx === 3 ? 0.42 : 0.3)) continue;
        const [x, y] = pts[i], n = 1 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) {
          const tx = x + (k - n / 2) * unit * 1.2 + r() * unit * 0.4, ty = y + unit * 0.4 + r() * unit * 0.5, s = unit * (0.75 + r() * 0.5);
          const tc = mixHex(mixHex(PAL.treeOak, PAL.treePine, r()), col, 0.35 - idx * 0.08);
          ctx.fillStyle = tc; ctx.beginPath(); ctx.ellipse(tx, ty - s * 0.9, s * 0.62, s * 0.8, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = D(tc, 0.22); ctx.beginPath(); ctx.ellipse(tx + s * 0.18, ty - s * 0.7, s * 0.42, s * 0.55, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = alpha(ink(), R.ink * 0.9); ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.ellipse(tx, ty - s * 0.9, s * 0.62, s * 0.8, 0, 0, TAU); ctx.stroke();
        }
      }
    }
    if (idx === 1) farHamlet(ctx, pts, col, maxLift);
  });
  return minY - 12;
}
// Crafted Ink: each summit is a turned form, not a cut-out. Its lee flank falls into shade along a curved spur that
// runs down and away from the light (no straight cuts), the sunny flank gets a thin lit edge under the crest, and in
// winter the highest crests carry snow that thins with altitude. Shade and snow are the palette's own hues.
function craftRidges(ctx, pts, col, hy, u, R) {
  const sh = D(col, 0.14 + u * 0.1), r = mulberry(R.seed * 71 + 5);
  const crest = Math.min(...pts.map((p) => p[1]));
  for (let i = 1; i < pts.length - 1; i++) {
    if (!(pts[i][1] < pts[i - 1][1] && pts[i][1] <= pts[i + 1][1])) continue;
    const [sx, sy] = pts[i];
    let j = i + 1; while (j < pts.length - 1 && pts[j + 1][1] >= pts[j][1]) j++;
    const [ex, ey] = pts[j], depth = hy - sy, rel = Math.max(4, ey - sy);
    // a facet sized by the summit's own relief, slanting down and away from the light, so a low ridge gets a small
    // facet and a tall peak a long one (never a wall dropped to the valley floor)
    const len = Math.min(depth * 0.75, rel * (2.2 + r() * 0.8) + 6);
    ctx.fillStyle = sh;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    for (let k = i + 1; k <= j; k++) ctx.lineTo(pts[k][0], pts[k][1]);
    ctx.quadraticCurveTo(ex + len * 0.15, ey + len * 0.4, ex - (ex - sx) * 0.1 + len * 0.18, sy + len);
    ctx.quadraticCurveTo(sx + (ex - sx) * 0.12, sy + len * 0.55, sx, sy);
    ctx.fill();
    // a second, lighter step of shade along the facet's foot: the slope turning back toward the light
    ctx.fillStyle = alpha(sh, 0.45);
    ctx.beginPath(); ctx.moveTo(ex - (ex - sx) * 0.1 + len * 0.18, sy + len);
    ctx.quadraticCurveTo(sx + (ex - sx) * 0.4, sy + len * 1.25, sx + (ex - sx) * 0.05, sy + len * 1.35);
    ctx.quadraticCurveTo(sx + (ex - sx) * 0.08, sy + len * 0.8, sx + (ex - sx) * 0.1, sy + len * 0.6);
    ctx.fill();
    // a lit lip on the sunny flank, just under the crest
    let a = i - 1; while (a > 0 && pts[a - 1][1] >= pts[a][1]) a--;
    ctx.strokeStyle = alpha(L(col, 0.3), 0.7); ctx.lineWidth = 1.4;
    ctx.beginPath(); for (let k = Math.max(a, i - 4); k <= i; k++) { const [x, y] = pts[k]; k === Math.max(a, i - 4) ? ctx.moveTo(x, y + 1.5) : ctx.lineTo(x, y + 1.5); } ctx.stroke();
    // winter: snow on the high crests, following the ridge and fading out down the flanks
    if (PAL.snow && sy < crest + (hy - crest) * 0.45) {
      const cap = Math.min(depth * 0.28, 22);
      ctx.fillStyle = alpha(mixHex(PAL.snow, col, 0.12), 0.9);
      ctx.beginPath(); ctx.moveTo(pts[Math.max(a, i - 3)][0], pts[Math.max(a, i - 3)][1]);
      for (let k = Math.max(a, i - 3); k <= Math.min(j, i + 3); k++) ctx.lineTo(pts[k][0], pts[k][1]);
      for (let k = Math.min(j, i + 3); k >= Math.max(a, i - 3); k--) { const [x, y] = pts[k], t = Math.max(0, 1 - Math.abs(k - i) / 3.6); ctx.lineTo(x, y + 1 + cap * Math.pow(t, 1.3) * (0.8 + 0.2 * Math.sin(k * 1.7))); }
      ctx.fill();
    }
  }
}
// a far-off hamlet and a lonely tower on the middle range: tiny, pale, inked lightly (the world goes on beyond the valley)
function farHamlet(ctx, pts, col, lift) {
  const s = clamp(cam.ks * 0.16, 1.2, 4), c = mixHex(col, PAL.cream, 0.28), r = c && D(col, 0.08);
  for (const u of [0.18, 0.71]) {
    const i = Math.round(u * (pts.length - 1)), [x, y] = pts[i];
    ctx.strokeStyle = alpha(ink(), 0.18); ctx.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      const hx = x + (k - 1.5) * s * 4.2, hy = y + s * (1.5 + (k % 2)), hw = s * 1.6, hh = s * 1.4;
      ctx.fillStyle = c; ctx.fillRect(hx - hw, hy - hh, hw * 2, hh);
      ctx.fillStyle = mixHex(PAL.roofRed, col, 0.55); ctx.beginPath(); ctx.moveTo(hx - hw * 1.2, hy - hh); ctx.lineTo(hx, hy - hh * 2); ctx.lineTo(hx + hw * 1.2, hy - hh); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (u > 0.5) {   // the tower
      ctx.fillStyle = r; ctx.fillRect(x + s * 9, y - s * 5, s * 1.6, s * 6);
      ctx.fillStyle = mixHex(PAL.roofBlue, col, 0.5); ctx.beginPath(); ctx.moveTo(x + s * 8.6, y - s * 5); ctx.lineTo(x + s * 9.8, y - s * 7.4); ctx.lineTo(x + s * 11, y - s * 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  void lift;
}

// ------------------------------------------------------------------ ground (side view)
export function iwGroundSide(g, skyBot, bounds = null) {
  const hy = bounds ? bounds.y0 : horizonY(), W = bounds ? bounds.w : cam.W, H = bounds ? bounds.h : cam.H, span = Math.max(1, H - hy);
  const r = mulberry(7);
  // three flat bands with hand-drawn borders: far meadow, town green, near turf
  const far = mixHex(PAL.groundFar, skyBot, 0.18), mid = mixHex(PAL.grass, PAL.grassLight, 0.25), nearC = mixHex(PAL.grass, PAL.grass2, 0.55);
  g.fillStyle = far; g.fillRect(0, hy, W, span);
  const band = (y0, col, seed) => {
    g.beginPath(); g.moveTo(-4, H + 4);
    for (let x = -4; x <= W + 8; x += 8) g.lineTo(x, y0 + noise1(x * 0.012, seed) * span * 0.05 + noise1(x * 0.05, seed + 2) * span * 0.015);
    g.lineTo(W + 8, H + 4); g.closePath(); g.fillStyle = col; g.fill();
  };
  band(hy + span * 0.2, mid, 5);
  band(hy + span * 0.72, nearC, 8);
  // a patchwork of fields and hedgerows on the far meadow, getting smaller toward the horizon
  const rows = 3;
  for (let row = 0; row < rows; row++) {
    const y0 = hy + 1 + span * (row * 0.06), y1 = hy + 1 + span * ((row + 1) * 0.065 + 0.005);
    let x = -r() * 40;
    while (x < W) {
      const w = (28 + r() * 70) * (0.6 + row * 0.25);
      const k = r(), col = k < 0.35 ? mixHex(PAL.wheat, far, 0.35) : k < 0.6 ? mixHex(PAL.grassLight, far, 0.3) : k < 0.8 ? D(far, 0.08) : mixHex(PAL.treeOak, far, 0.45);
      const sk = (r() - 0.5) * 6;
      g.fillStyle = col;
      g.beginPath(); g.moveTo(x + sk, y0); g.lineTo(x + w + sk, y0); g.lineTo(x + w, y1); g.lineTo(x, y1); g.closePath(); g.fill();
      // furrows on ploughed and wheat fields
      if (k < 0.35) { g.strokeStyle = alpha(D(col, 0.25), 0.4); g.lineWidth = 0.8; for (let fx = x + 4; fx < x + w - 2; fx += 5) { g.beginPath(); g.moveTo(fx + sk * 0.8, y0 + 0.5); g.lineTo(fx, y1 - 0.5); g.stroke(); } }
      // the hedgerow: a dark inked line with little bumps
      g.strokeStyle = alpha(mixHex(PAL.forest, ink(), 0.35), 0.75); g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x + w + sk, y0); g.lineTo(x + w, y1); g.stroke();
      if (r() < 0.4) { const tx = x + w, ty = y0 + 0.5, s = 2 + row * 1.1; g.fillStyle = mixHex(PAL.treeOak, far, 0.2); g.beginPath(); g.arc(tx, ty - s, s, 0, TAU); g.fill(); g.strokeStyle = alpha(ink(), 0.4); g.lineWidth = 0.8; g.stroke(); }
      x += w;
    }
    g.strokeStyle = alpha(mixHex(PAL.forest, ink(), 0.35), 0.55); g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, y1); for (let xx = 0; xx <= W; xx += 10) g.lineTo(xx, y1 + noise1(xx * 0.1, row) * 0.8); g.stroke();
  }
  // band borders in faint ink
  g.strokeStyle = alpha(ink(), 0.16); g.lineWidth = 1;
  for (const [y0, seed] of [[hy + span * 0.2, 5], [hy + span * 0.72, 8]]) {
    g.beginPath(); for (let x = -4; x <= W + 8; x += 8) { const y = y0 + noise1(x * 0.012, seed) * span * 0.05 + noise1(x * 0.05, seed + 2) * span * 0.015; x < 0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
  }
  // mown stripes and soft cel patches in the town green
  for (let i = 0; i < 18; i++) {
    const x = r() * W, y = hy + span * (0.25 + r() * 0.5), rx = 18 + r() * 60, ry = 2 + r() * 5;
    g.fillStyle = alpha(r() < 0.5 ? L(mid, 0.12) : D(mid, 0.08), 0.6);
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill();
  }
  // ink grass tufts ("w" marks), larger and darker toward the viewer, and a few dotted flowers
  const n = Math.round(W / 4);
  for (let i = 0; i < n; i++) {
    const y = hy + span * 0.18 + Math.pow(r(), 0.7) * span * 0.82, dep = clamp((y - hy) / span);
    const x = r() * W, s = (1.2 + r() * 1.8) * (0.4 + dep * 1.1);
    g.strokeStyle = alpha(r() < 0.75 ? D(PAL.grass2, 0.35) : ink(), 0.3 + dep * 0.35); g.lineWidth = dep > 0.7 ? 1.1 : 0.9;
    g.beginPath(); g.moveTo(x - s, y - s * 1.1); g.lineTo(x - s * 0.3, y); g.lineTo(x, y - s * 1.4); g.lineTo(x + s * 0.3, y); g.lineTo(x + s, y - s); g.stroke();
    if (r() < 0.08) { g.fillStyle = [PAL.cream, PAL.mustard, PAL.rose, PAL.coral][Math.floor(r() * 4)]; g.beginPath(); g.arc(x + s, y - s * 1.6, Math.max(0.9, s * 0.45), 0, TAU); g.fill(); }
  }
}

// ------------------------------------------------------------------ ground (top view, vertical docks)
// Over the classic painted map: firmer colour fields, ink tufts and hedgerows across the far valley floor
export function iwGroundTopMarks(g, head, onLand, bounds = null) {
  const W = bounds ? bounds.w : cam.W, H = bounds ? bounds.h : cam.H, r = mulberry(17);
  // patchwork plots beyond the wall (far end of the valley): soft hand-cut shapes that shrink with distance
  const yWall = bounds ? bounds.yWall : P(46.5, 0, 0)[1];
  for (let i = 0; i < 16; i++) {
    const y = lerp(head * 1.05, yWall - 24, Math.pow(r(), 0.8)), x = r() * W;
    const dep = clamp((y - head) / Math.max(1, yWall - head)), w = (12 + r() * 22) * (0.55 + dep * 0.7), h = w * (0.32 + dep * 0.18);
    if (!onLand(x - w, y - h) || !onLand(x + w, y + h)) continue;
    const k = r(), col = k < 0.4 ? mixHex(PAL.wheat, PAL.grass, 0.35) : k < 0.7 ? L(PAL.grass, 0.12) : D(PAL.grass, 0.08);
    const sk = (r() - 0.5) * w * 0.3, q = [[x - w + sk, y - h], [x + w + sk, y - h * 1.1], [x + w, y + h], [x - w, y + h * 0.9]];
    g.beginPath(); q.forEach(([a, b], j) => (j ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath();
    g.fillStyle = alpha(col, 0.42); g.fill();
    if (k < 0.4) { g.strokeStyle = alpha(D(col, 0.25), 0.25); g.lineWidth = 0.7; for (let fx = -w + 3; fx < w - 2; fx += 4) { g.beginPath(); g.moveTo(x + fx + sk, y - h + 1); g.lineTo(x + fx, y + h - 1); g.stroke(); } }
    // a hedgerow along the far edge: dotted bumps, not a box
    g.fillStyle = alpha(mixHex(PAL.forest, ink(), 0.25), 0.5);
    for (let t = 0; t <= 1.001; t += 0.25) { g.beginPath(); g.arc(lerp(q[0][0], q[1][0], t), lerp(q[0][1], q[1][1], t), 0.8 + dep * 1.1, 0, TAU); g.fill(); }
  }
  for (let i = 0; i < (W * H) / 260; i++) {
    const x = r() * W, y = head * 0.9 + r() * (H - head * 0.9);
    if (!onLand(x, y)) continue;
    const dep = clamp((y - head) / Math.max(1, H - head)), s = (1.1 + r() * 1.4) * (0.5 + dep * 0.8);
    g.strokeStyle = alpha(D(PAL.grass2, 0.35), 0.35 + dep * 0.25); g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x - s * 0.3, y); g.lineTo(x, y - s * 1.3); g.lineTo(x + s * 0.3, y); g.lineTo(x + s, y - s); g.stroke();
  }
}

// ------------------------------------------------------------------ the near bank (repoussoir)
// Big, dark, inked foreground pieces at the strip's corners and along its lower lip: they frame the town, sit nearer
// than anything else, and tell their own small stories (a trail signpost, a lantern post, a resting wheelbarrow).
export function iwFraming(ctx, trailY, top) {
  const W = cam.W, H = cam.H;
  const s = top ? clamp(W * 0.065, 11, 26) : clamp(H * 0.1, 11, 40);
  const leaf = mixHex(PAL.forest, PAL.pineDark, 0.5), leafD = D(leaf, 0.3);
  const fern = (x, y, sz, flip) => {
    const p = scallop(x, y - sz * 0.55, sz * 1.25, sz * 0.7, 8, 0.32, (x * 7) | 0);
    ctx.fillStyle = leaf; ctx.fill(p);
    ctx.save(); ctx.clip(p); ctx.fillStyle = leafD; ctx.beginPath(); ctx.ellipse(x + flip * sz * 0.45, y - sz * 0.25, sz * 1.1, sz * 0.6, 0, 0, TAU); ctx.fill(); ctx.restore();
    ctx.strokeStyle = ink(); ctx.lineWidth = Math.max(1, sz * 0.07); ctx.stroke(p);
    ctx.strokeStyle = alpha(L(leaf, 0.35), 0.8); ctx.lineWidth = Math.max(0.8, sz * 0.05);
    for (let i = 0; i < 4; i++) { const a = -2.6 + i * 0.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * sz * 0.5, y + Math.sin(a) * sz * 0.9, x + Math.cos(a) * sz * 1.05, y + Math.sin(a) * sz * 0.75); ctx.stroke(); }
  };
  const post = (x, y, sz) => {
    // a weathered trail signpost with two arrows
    ctx.lineCap = 'round';
    ctx.strokeStyle = ink(); ctx.lineWidth = sz * 0.26; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - sz * 0.05, y - sz * 2.4); ctx.stroke();
    ctx.strokeStyle = PAL.wood2; ctx.lineWidth = sz * 0.16; ctx.stroke();
    for (const [dy, dir, c] of [[-2.15, 1, PAL.cream], [-1.7, -1, mixHex(PAL.cream, PAL.wheat, 0.4)]]) {
      const y0 = y + dy * sz, w = sz * 1.2;
      ctx.beginPath(); ctx.moveTo(x, y0 - sz * 0.17); ctx.lineTo(x + dir * w, y0 - sz * 0.17); ctx.lineTo(x + dir * (w + sz * 0.25), y0); ctx.lineTo(x + dir * w, y0 + sz * 0.17); ctx.lineTo(x, y0 + sz * 0.17); ctx.closePath();
      ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = ink(); ctx.lineWidth = Math.max(1, sz * 0.07); ctx.stroke();
      ctx.strokeStyle = alpha(ink(), 0.55); ctx.lineWidth = Math.max(0.8, sz * 0.05);
      ctx.beginPath(); ctx.moveTo(x + dir * sz * 0.2, y0); ctx.lineTo(x + dir * sz * 0.85, y0); ctx.stroke();
    }
  };
  const lantern = (x, y, sz) => {
    ctx.strokeStyle = ink(); ctx.lineWidth = sz * 0.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - sz * 2.6); ctx.lineTo(x + sz * 0.6, y - sz * 2.6); ctx.stroke();
    ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = sz * 0.12; ctx.stroke();
    const lx = x + sz * 0.6, ly = y - sz * 2.35;
    ctx.fillStyle = PAL.emberHot; ctx.fillRect(lx - sz * 0.2, ly, sz * 0.4, sz * 0.5);
    ctx.strokeStyle = ink(); ctx.lineWidth = Math.max(1, sz * 0.07); ctx.strokeRect(lx - sz * 0.2, ly, sz * 0.4, sz * 0.5);
    ctx.fillStyle = PAL.stoneDark; ctx.fillRect(lx - sz * 0.26, ly - sz * 0.08, sz * 0.52, sz * 0.12);
  };
  const barrow = (x, y, sz) => {
    const w = wellipse(x + sz * 0.9, y - sz * 0.35, sz * 0.35, sz * 0.35, 3, 0.02, 12);
    ctx.fillStyle = PAL.wood2; ctx.fill(w); ctx.strokeStyle = ink(); ctx.lineWidth = Math.max(1, sz * 0.08); ctx.stroke(w);
    ctx.beginPath(); ctx.moveTo(x - sz * 0.6, y - sz * 0.95); ctx.lineTo(x + sz * 1.25, y - sz * 0.95); ctx.lineTo(x + sz * 0.95, y - sz * 0.45); ctx.lineTo(x - sz * 0.35, y - sz * 0.45); ctx.closePath();
    ctx.fillStyle = mixHex(PAL.coral, PAL.wood, 0.3); ctx.fill(); ctx.stroke();
    ctx.lineWidth = sz * 0.12; ctx.beginPath(); ctx.moveTo(x - sz * 0.6, y - sz * 0.95); ctx.lineTo(x - sz * 1.3, y - sz * 0.75); ctx.stroke();
    for (let i = 0; i < 3; i++) { const p = wellipse(x + i * sz * 0.4 - sz * 0.1, y - sz * 1.08, sz * 0.24, sz * 0.2, 9 + i, 0.08, 10); ctx.fillStyle = [PAL.mustard, PAL.coral, PAL.mustard][i]; ctx.fill(p); ctx.lineWidth = Math.max(0.8, sz * 0.06); ctx.stroke(p); }
  };
  if (top) {
    fern(W * 0.04, H + s * 0.15, s * 1.2, 1); fern(W * 0.96, H + s * 0.2, s * 1.3, -1);
    return;
  }
  const yA = (u) => H + s * 0.25 - (H - trailY(W * u)) * 0.15;
  fern(W * 0.012, yA(0.012), s * 1.5, 1);
  fern(W * 0.05, yA(0.05) + s * 0.3, s * 1.1, 1);
  post(W * 0.075, Math.min(H - s * 0.1, trailY(W * 0.075) + s * 0.4), s * 0.9);
  lantern(W * 0.382, Math.min(H + s * 0.4, trailY(W * 0.382) + s * 1.6), s * 0.75);
  barrow(W * 0.62, Math.min(H, trailY(W * 0.62) + s * 1.25), s * 0.85);
  fern(W * 0.95, yA(0.95) + s * 0.2, s * 1.2, -1);
  fern(W * 0.99, yA(0.99), s * 1.6, -1);
}

export function iwFramingWorld(ctx, mapX, mapZ, u, trailZAt) {
  const leaf = mixHex(PAL.forest, PAL.pineDark, 0.5), leafD = D(leaf, 0.3);
  const fern = (x, y, sz, flip) => {
    const p = scallop(x, y - sz * 0.55, sz * 1.25, sz * 0.7, 8, 0.32, (x * 7) | 0);
    ctx.fillStyle = leaf; ctx.fill(p);
    ctx.save(); ctx.clip(p); ctx.fillStyle = leafD; ctx.beginPath(); ctx.ellipse(x + flip * sz * 0.45, y - sz * 0.25, sz * 1.1, sz * 0.6, 0, 0, TAU); ctx.fill(); ctx.restore();
    ctx.strokeStyle = ink(); ctx.lineWidth = Math.max(1, sz * 0.07); ctx.stroke(p);
    ctx.strokeStyle = alpha(L(leaf, 0.35), 0.8); ctx.lineWidth = Math.max(0.8, sz * 0.05);
    for (let i = 0; i < 4; i++) { const a = -2.6 + i * 0.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * sz * 0.5, y + Math.sin(a) * sz * 0.9, x + Math.cos(a) * sz * 1.05, y + Math.sin(a) * sz * 0.75); ctx.stroke(); }
  };
  const post = (x, y, sz) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = ink(); ctx.lineWidth = sz * 0.26; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - sz * 0.05, y - sz * 2.4); ctx.stroke();
    ctx.strokeStyle = PAL.wood2; ctx.lineWidth = sz * 0.16; ctx.stroke();
    for (const [dy, dir, c] of [[-2.15, 1, PAL.cream], [-1.7, -1, mixHex(PAL.cream, PAL.wheat, 0.4)]]) {
      const y0 = y + dy * sz, w = sz * 1.2;
      ctx.beginPath(); ctx.moveTo(x, y0 - sz * 0.17); ctx.lineTo(x + dir * w, y0 - sz * 0.17); ctx.lineTo(x + dir * (w + sz * 0.25), y0); ctx.lineTo(x + dir * w, y0 + sz * 0.17); ctx.lineTo(x, y0 + sz * 0.17); ctx.closePath();
      ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = ink(); ctx.lineWidth = Math.max(1, sz * 0.07); ctx.stroke();
    }
  };
  const barrow = (x, y, sz) => {
    const w = wellipse(x + sz * 0.9, y - sz * 0.35, sz * 0.35, sz * 0.35, 3, 0.02, 12);
    ctx.fillStyle = PAL.wood2; ctx.fill(w); ctx.strokeStyle = ink(); ctx.lineWidth = Math.max(1, sz * 0.08); ctx.stroke(w);
    ctx.beginPath(); ctx.moveTo(x - sz * 0.6, y - sz * 0.95); ctx.lineTo(x + sz * 1.25, y - sz * 0.95); ctx.lineTo(x + sz * 0.95, y - sz * 0.45); ctx.lineTo(x - sz * 0.35, y - sz * 0.45); ctx.closePath();
    ctx.fillStyle = mixHex(PAL.coral, PAL.wood, 0.3); ctx.fill(); ctx.stroke();
    ctx.lineWidth = sz * 0.12; ctx.beginPath(); ctx.moveTo(x - sz * 0.6, y - sz * 0.95); ctx.lineTo(x - sz * 1.3, y - sz * 0.75); ctx.stroke();
    for (let i = 0; i < 3; i++) { const p = wellipse(x + i * sz * 0.4 - sz * 0.1, y - sz * 1.08, sz * 0.24, sz * 0.2, 9 + i, 0.08, 10); ctx.fillStyle = [PAL.mustard, PAL.coral, PAL.mustard][i]; ctx.fill(p); ctx.lineWidth = Math.max(0.8, sz * 0.06); ctx.stroke(p); }
  };
  fern(mapX(0.8), mapZ(trailZAt(0.8) - 1.0), 2.1 * u, 1);
  post(mapX(8.5), mapZ(trailZAt(8.5) - 0.75), 1.45 * u);
  fern(mapX(24.0), mapZ(trailZAt(24.0) - 1.1), 1.4 * u, 1);
  barrow(mapX(56.0), mapZ(trailZAt(56.0) - 0.82), 1.4 * u);
  post(mapX(77.5), mapZ(trailZAt(77.5) - 0.85), 1.2 * u);
  fern(mapX(96.5), mapZ(trailZAt(96.5) - 1.0), 2.1 * u, -1);
}
