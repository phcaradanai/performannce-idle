// Near mountainside and trail, projected from the uphill side of the slope.
import { cam, foregroundY, overlookY } from './cam.js';
import { season } from './world.js';
import { equipped } from './cosmetics.js';
import * as Rf from './rifts.js';
import { isWatercolor } from './watercolor.js';
import { PAL, clamp, lerp, mixHex, alpha, shade, tint, H, mulberry, TAU, noise1 } from './util.js';

const MARGIN = 64;
const across = (x) => x / cam.W;
const trailY = (x) => foregroundY(across(x));

function hillReach(x) {
  const u = across(x);
  const q = cam.view === 'top' && cam.mirror ? 1 - u : u;
  return 0.8 + 0.29 * Math.cos(q * 6.8 + 0.3) + 0.24 * noise1(q * 9, 41);
}

export function cliffCrestY(x) {
  return overlookY(across(x), hillReach(x));
}

// The rim is shared by the terrain and by effects that the terrain occludes.
export function traceOverlook(ctx, yAt = cliffCrestY) {
  const step = clamp(cam.W / 120, 3, 12);
  ctx.moveTo(-MARGIN, yAt(-MARGIN));
  for (let x = -MARGIN + step; x < cam.W + MARGIN; x += step) ctx.lineTo(x, yAt(x));
  ctx.lineTo(cam.W + MARGIN, yAt(cam.W + MARGIN));
}

export function paintBank(ctx) {
  const { W, H, view } = cam;
  const top = view === 'top';
  const air = mixHex(PAL.groundFar, PAL.haze, 0.58);
  const shadow = mixHex(PAL.grass3, PAL.haze, 0.42);
  // The valley floor rolls down to the foot of the overlook. Nearby shadow
  // and a cooler, wider wash suggest the drop where the foot is hidden.
  const falloff = top ? (H - cam.baseY) * 0.7 : H * 0.18;
  const washTop = (x) => cliffCrestY(x) - falloff * (0.8 + 0.25 * noise1(across(x) * 6, 51));
  ctx.beginPath();
  traceOverlook(ctx, washTop);
  ctx.lineTo(W + MARGIN, H);
  ctx.lineTo(-MARGIN, H);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, cliffCrestY(W / 2) - falloff, 0, cliffCrestY(W / 2) + falloff * 0.23);
  g.addColorStop(0, alpha(air, 0));
  g.addColorStop(0.52, alpha(air, 0.24));
  g.addColorStop(1, alpha(shadow, 0.65));
  ctx.fillStyle = g;
  ctx.fill();
}

// The rotated view looks along the basin between its side slopes. In
// coastal and other provinces the existing shoreline takes the far flank.
export function paintValleySides(ctx, location) {
  const { W, H, mirror } = cam;
  // The slopes are grass in shade, not haze: palette greens (no grey haze or pine-black mixed in, which turned the
  // vertical dock's sides into a murky grey-violet fog), a lighter touch, and a sunlit crest so they read as terrain.
  const far = mixHex(PAL.grass2, PAL.grassLight, 0.3);   // the outer slope faces the sky: lighter, not darker
  const near = mixHex(PAL.grass2, PAL.grass3, 0.3);
  const crest = alpha(tint(PAL.grassLight, 0.12), 0.3);
  const blur = 'blur(' + Math.max(4, W * 0.026) + 'px)';
  for (const side of [-1, 1]) {
    if (side === 1 && location !== 'vale') continue;
    const direction = side * (mirror ? -1 : 1);
    const edge = direction < 0 ? 0 : W;
    for (let layer = 0; layer < 2; layer++) {
      const span = (side < 0 ? 0.31 : 0.24) - layer * 0.08;
      const pts = [];
      for (let i = 0; i <= 36; i++) {
        const t = i / 36;
        const shoulder = (1 - t) ** 1.48 * (0.72 + 0.31 * noise1(t * 4.6, side + layer * 4));
        const spur = Math.sin(t * Math.PI) ** 2 * (0.45 + 0.36 * Math.cos(t * 8.8 + side));
        pts.push([edge - direction * W * (span * shoulder + 0.12 * spur), H * t]);
      }
      ctx.beginPath();
      ctx.moveTo(edge, 0);
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.lineTo(edge, H);
      ctx.closePath();
      const wash = ctx.createLinearGradient(edge, 0, edge - direction * W * span, 0);
      const pigment = layer ? near : far;
      wash.addColorStop(0, alpha(pigment, layer ? 0.18 : 0.34));
      wash.addColorStop(0.55, alpha(pigment, 0.1));
      wash.addColorStop(1, alpha(pigment, 0));
      ctx.fillStyle = wash;
      ctx.save();
      ctx.filter = blur;
      ctx.fill();
      if (!layer) {   // the crest of the slope catches the light
        ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.strokeStyle = crest; ctx.lineWidth = Math.max(2, W * 0.014); ctx.stroke();
      }
      ctx.restore();
    }
  }
}

function slopePalette() {
  const loc = Rf.location(), winter = !!PAL.snow || loc === 'tundra';
  const grass = winter ? mixHex(PAL.snow || PAL.groundFar, PAL.sage, 0.22)
    : loc === 'dune' ? mixHex(PAL.wheat, PAL.grass, 0.44) : mixHex(PAL.grass2, PAL.moss, 0.27);
  return {
    grass,
    dark: shade(mixHex(grass, PAL.grass3, 0.65), winter ? 0.08 : 0.13),
    sun: tint(mixHex(grass, PAL.grassLight, 0.58), 0.12),
    dirt: winter ? mixHex(PAL.road, PAL.snow || PAL.cream, 0.36) : tint(PAL.road, loc === 'dune' ? 0.03 : 0.12),
    soil: mixHex(PAL.dirt, PAL.road2, 0.58),
    flowers: winter ? [PAL.snow || PAL.cream]
      : season() === 2 ? [PAL.autumn, PAL.wheatHead, PAL.cream] : [PAL.cream, PAL.blossom, PAL.wheatHead],
    winter,
  };
}

function brush(ctx, x, y, rx, ry, angle, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fill();
}

function grassClump(ctx, x, y, size, pal, random, flower) {
  brush(ctx, x, y + 1, size * 0.64, size * 0.14, 0, alpha(pal.dark, 0.32));
  for (let j = 0; j < 5; j++) {
    const dx = (random() - 0.5) * size, dy = size * (0.28 + random() * 0.63);
    ctx.fillStyle = alpha(j % 2 ? pal.sun : pal.dark, 0.7);
    ctx.beginPath();
    ctx.moveTo(x + dx * 0.3, y + size * 0.08);
    ctx.quadraticCurveTo(x + dx * 0.25, y - dy * 0.74, x + dx, y - dy);
    ctx.quadraticCurveTo(x + dx * 0.74 + size * 0.16, y - dy * 0.62, x + dx * 0.3, y + size * 0.08);
    ctx.fill();
    if (flower && j % 2 === 0) {
      const px = x + dx, py = y - dy;
      brush(ctx, px + size * 0.06, py + size * 0.03, size * 0.19, size * 0.16, dx * 0.06, alpha(pal.soil, 0.67));
      brush(ctx, px, py, size * 0.19, size * 0.16, dx * 0.06, pal.flowers[(j / 2) % pal.flowers.length]);
      brush(ctx, px, py + size * 0.015, size * 0.054, size * 0.046, 0, PAL.wheatHead);
    }
  }
}

export function paintOverlook(ctx) {
  const { W, H: height, ks, view } = cam;
  const top = view === 'top';
  const p = slopePalette(), wc = isWatercolor(), random = mulberry(737);
  const width = top ? clamp(W * 0.034, 6, Math.max(6, (height - cam.baseY) * 0.14)) : clamp(height * 0.026 + ks * 0.15, 5, 24);
  const pathBack = (x) => trailY(x) - width * (0.83 + noise1(across(x) * 7, 37) * 0.21 + 0.05 * noise1(x * 0.07, 11));
  const pathFront = (x) => trailY(x) + width * (0.94 + noise1(across(x) * 8, 22) * 0.22 + 0.05 * noise1(x * 0.09, 14));
  const size = clamp(width, 5, 23);
  const step = clamp(W / 116, 3, 12);
  const grassY = (x) => cliffCrestY(x) - noise1(x * 0.04, 71) * size * 0.16;
  let minY = height;
  for (let x = -MARGIN; x <= W + MARGIN; x += step) minY = Math.min(minY, grassY(x));

  ctx.save();
  ctx.beginPath();
  traceOverlook(ctx, grassY);
  ctx.lineTo(W + MARGIN, height + 12);
  ctx.lineTo(-MARGIN, height + 12);
  ctx.closePath();
  const turf = ctx.createLinearGradient(W * 0.35, minY, W * 0.43, height);
  turf.addColorStop(0, mixHex(p.grass, p.sun, 0.36));
  turf.addColorStop(0.46, p.grass);
  turf.addColorStop(1, p.dark);
  ctx.fillStyle = turf;
  ctx.fill();
  ctx.clip();

  // Lumps of turf break up the silhouette. A few exposed pockets of earth
  // sit just inside it, where the grass falls away on the other side.
  for (let x = -12; x < W + 20; x += 9 + random() * size * 2.7) {
    const y = grassY(x);
    const w = size * (0.8 + random() * 2.1);
    if (random() < 0.22) brush(ctx, x, y + size * 0.03, w, size * 0.17, 0.12, alpha(p.soil, 0.24));
    brush(ctx, x - w * 0.22, y + size * 0.34, w, size * 0.42, -0.13, alpha(p.sun, 0.14));
  }
  const dabs = Math.ceil(W / (wc ? 8 : 13));
  for (let i = 0; i < dabs; i++) {
    const x = random() * W;
    const y = lerp(grassY(x), height + 12, random());
    brush(ctx, x, y, size * (0.4 + random() * 1.95), size * (0.18 + random() * 0.55),
      (random() - 0.5) * 0.6, alpha(i % 3 ? p.sun : p.dark, (wc ? 0.12 : 0.06) + random() * 0.06));
  }

  ctx.beginPath();
  traceOverlook(ctx, pathBack);
  for (let x = W + MARGIN; x > -MARGIN; x -= step) ctx.lineTo(x, pathFront(x));
  ctx.lineTo(-MARGIN, pathFront(-MARGIN));
  ctx.closePath();
  const trail = ctx.createLinearGradient(0, minY, W * 0.12, height);
  trail.addColorStop(0, tint(p.dirt, 0.1));
  trail.addColorStop(0.5, p.dirt);
  trail.addColorStop(1, mixHex(p.dirt, p.soil, 0.38));
  ctx.fillStyle = trail;
  ctx.fill();

  const road = equipped('road');
  const dust = road === 'moonstone' ? H('#b9ccff') : road === 'starpath' ? H('#f5da88') : p.soil;
  for (let x = -9; x < W + 9; x += 5 + random() * 13) {
    const y = lerp(pathBack(x) + 0.8, pathFront(x) - 0.8, random());
    brush(ctx, x, y, 0.7 + random() * size * 0.26, 0.45 + random() * size * 0.08,
      (random() - 0.5) * 0.4, alpha(random() < 0.44 ? p.sun : dust, 0.2 + random() * 0.15));
  }
  ctx.restore();

  // The nearest flowers and grasses are larger than valley foliage and
  // overlap the crest and trail shoulder in loose, uneven groups.
  for (let x = -18; x < W + 18; x += size * (0.7 + random() * 1.1)) {
    const front = random() < 0.53;
    const y0 = front ? pathFront(x) + 1 : grassY(x) + 1.2;
    const y1 = front ? height + size * 0.5 : pathBack(x) - 1.5;
    if (y1 <= y0) continue;
    const y = lerp(y0, y1, random());
    const n = size * (0.55 + random() * 0.9) * (front ? 1.27 : 0.93);
    if (p.winter) {
      brush(ctx, x, y, n * 0.85, n * 0.28, -0.11, alpha(p.sun, 0.55));
    } else {
      grassClump(ctx, x, y, n, p, random, random() < 0.32);
      if (random() < 0.37) grassClump(ctx, x + n * 0.86, y + n * 0.19, n * 0.64, p, random, false);
    }
  }
  if (!p.winter) {
    for (const u of [0.025, 0.32, 0.77, 0.96]) {
      const x = W * (cam.mirror ? 1 - u : u);
      const y = lerp(pathFront(x), height + size * 0.22, 0.64);
      grassClump(ctx, x, y, size * 1.9, p, random, true);
      grassClump(ctx, x + size * 0.81, y + size * 0.16, size * 1.48, p, random, false);
    }
  }
  return minY - size * 1.5;
}
