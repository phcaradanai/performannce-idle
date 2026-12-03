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
  // A subtle luminous valley-air mist rising from the hidden drop behind the foreground crest
  const air = mixHex(PAL.groundFar, PAL.haze, 0.68);
  const rim = tint(mixHex(PAL.cream, PAL.haze, 0.52), 0.12);
  const falloff = top ? (H - cam.baseY) * 0.58 : H * 0.14;
  const washTop = (x) => cliffCrestY(x) - falloff * (0.85 + 0.22 * noise1(across(x) * 6, 51));
  ctx.beginPath();
  traceOverlook(ctx, washTop);
  ctx.lineTo(W + MARGIN, H);
  ctx.lineTo(-MARGIN, H);
  ctx.closePath();
  const cy = cliffCrestY(W / 2);
  const g = ctx.createLinearGradient(0, cy - falloff, 0, cy + falloff * 0.14);
  g.addColorStop(0, alpha(air, 0));
  g.addColorStop(0.55, alpha(air, top ? 0.15 : 0.20));
  g.addColorStop(0.92, alpha(rim, top ? 0.18 : 0.24));
  g.addColorStop(1, alpha(PAL.grass3, 0.24));
  ctx.fillStyle = g;
  ctx.fill();
}

// The rotated view looks along the basin between its side slopes. In
// coastal and other provinces the existing shoreline takes the far flank.
export function paintValleySides(ctx, location) {
  const { W, H, mirror } = cam;
  const head = cam.baseY - 101 * cam.k;
  const far = mixHex(PAL.grass2, PAL.grassLight, 0.32);
  const near = mixHex(PAL.grass2, PAL.grass3, 0.32);
  const crest = alpha(tint(PAL.grassLight, 0.16), 0.32);
  const blur = 'blur(' + Math.max(4, W * 0.024) + 'px)';
  for (const side of [-1, 1]) {
    if (side === 1 && location !== 'vale') continue;
    const direction = side * (mirror ? -1 : 1);
    const edge = direction < 0 ? 0 : W;
    for (let layer = 0; layer < 2; layer++) {
      const span = (side < 0 ? 0.26 : 0.21) - layer * 0.07;
      const pts = [];
      for (let i = 0; i <= 36; i++) {
        const t = i / 36;
        const y = lerp(head * 0.85, H, t);
        const fade = clamp((y - head * 0.85) / Math.max(40, H * 0.16));
        const shoulder = (1 - t * 0.72) ** 1.35 * (0.68 + 0.3 * noise1(t * 4.6, side + layer * 4));
        const spur = Math.sin(t * Math.PI) ** 2 * (0.4 + 0.32 * Math.cos(t * 8.8 + side));
        pts.push([edge - direction * W * (span * shoulder + 0.10 * spur) * fade, y]);
      }
      ctx.beginPath();
      ctx.moveTo(edge, head * 0.85);
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.lineTo(edge, H);
      ctx.closePath();
      const wash = ctx.createLinearGradient(edge, 0, edge - direction * W * span, 0);
      const pigment = layer ? near : far;
      wash.addColorStop(0, alpha(pigment, layer ? 0.18 : 0.30));
      wash.addColorStop(0.55, alpha(pigment, 0.09));
      wash.addColorStop(1, alpha(pigment, 0));
      ctx.fillStyle = wash;
      ctx.save();
      ctx.filter = blur;
      ctx.fill();
      if (!layer) {
        ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.strokeStyle = crest; ctx.lineWidth = Math.max(1.8, W * 0.012); ctx.stroke();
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

function nearBough(ctx, x, y, size, lean, pal, random) {
  // Large tactile near-foreground grass blades, fern-like fronds & sunlit wildflowers
  // tucked strictly along the bottom edge so the trail and town remain wide open.
  const dark = shade(pal.dark, 0.18);
  const mid = mixHex(pal.grass, pal.dark, 0.45);
  const rim = tint(pal.sun, 0.18);
  for (let i = 0; i < 7; i++) {
    const spread = ((i / 6) - 0.5) * size * 1.65;
    const h = size * (0.78 + random() * 0.82);
    const tipX = x + spread + lean * h * 0.45 + (random() - 0.5) * size * 0.3;
    const tipY = y - h;
    const baseW = Math.max(1.8, size * (0.11 + random() * 0.06));
    ctx.fillStyle = alpha(i % 3 === 0 ? rim : i % 2 ? mid : dark, i % 3 === 0 ? 0.72 : 0.86);
    ctx.beginPath();
    ctx.moveTo(x + spread * 0.35 - baseW, y + size * 0.25);
    ctx.quadraticCurveTo(x + spread * 0.45 + lean * h * 0.2, y - h * 0.55, tipX, tipY);
    ctx.quadraticCurveTo(x + spread * 0.45 + lean * h * 0.2 + baseW * 1.4, y - h * 0.45, x + spread * 0.35 + baseW, y + size * 0.25);
    ctx.closePath();
    ctx.fill();
    if (!pal.winter && (i === 1 || i === 4)) {
      const col = pal.flowers[i % pal.flowers.length];
      brush(ctx, tipX + size * 0.04, tipY + size * 0.04, size * 0.22, size * 0.18, spread * 0.04, alpha(pal.soil, 0.52));
      brush(ctx, tipX, tipY, size * 0.22, size * 0.18, spread * 0.04, col);
      brush(ctx, tipX, tipY + size * 0.02, size * 0.07, size * 0.06, 0, PAL.wheatHead);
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
  turf.addColorStop(0, mixHex(p.grass, p.sun, 0.44));
  turf.addColorStop(0.36, p.grass);
  turf.addColorStop(0.76, p.dark);
  turf.addColorStop(1, shade(p.dark, p.winter ? 0.08 : 0.20));
  ctx.fillStyle = turf;
  ctx.fill();
  ctx.clip();

  // Warm sunlit rim grazing the uphill lip of the overlook before the slope drops into the valley
  ctx.save();
  ctx.beginPath();
  traceOverlook(ctx, (x) => grassY(x) + size * 0.08);
  ctx.strokeStyle = alpha(tint(p.sun, 0.22), 0.55);
  ctx.lineWidth = Math.max(2, size * 0.28);
  ctx.stroke();
  ctx.restore();

  // Lumps of turf break up the silhouette. A few exposed pockets of earth
  // sit just inside it, where the grass falls away on the other side.
  for (let x = -12; x < W + 20; x += 9 + random() * size * 2.7) {
    const y = grassY(x);
    const w = size * (0.8 + random() * 2.1);
    if (random() < 0.24) brush(ctx, x, y + size * 0.04, w, size * 0.17, 0.12, alpha(p.soil, 0.26));
    brush(ctx, x - w * 0.22, y + size * 0.36, w, size * 0.42, -0.13, alpha(p.sun, 0.16));
  }
  const dabs = Math.ceil(W / (wc ? 8 : 13));
  for (let i = 0; i < dabs; i++) {
    const x = random() * W;
    const y = lerp(grassY(x), height + 12, random());
    brush(ctx, x, y, size * (0.4 + random() * 1.95), size * (0.18 + random() * 0.55),
      (random() - 0.5) * 0.6, alpha(i % 3 ? p.sun : p.dark, (wc ? 0.13 : 0.07) + random() * 0.06));
  }

  // Soft shadowed turf verge tucked along the uphill edge of the foreground trail
  ctx.beginPath();
  traceOverlook(ctx, (x) => pathBack(x) - size * 0.22);
  for (let x = W + MARGIN; x > -MARGIN; x -= step) ctx.lineTo(x, pathFront(x) + size * 0.16);
  ctx.closePath();
  ctx.fillStyle = alpha(shade(p.dark, 0.18), 0.36);
  ctx.fill();

  ctx.beginPath();
  traceOverlook(ctx, pathBack);
  for (let x = W + MARGIN; x > -MARGIN; x -= step) ctx.lineTo(x, pathFront(x));
  ctx.lineTo(-MARGIN, pathFront(-MARGIN));
  ctx.closePath();
  const trail = ctx.createLinearGradient(0, minY, W * 0.12, height);
  trail.addColorStop(0, mixHex(p.dirt, p.soil, 0.24));
  trail.addColorStop(0.42, tint(p.dirt, 0.16));
  trail.addColorStop(0.75, p.dirt);
  trail.addColorStop(1, mixHex(p.dirt, p.soil, 0.44));
  ctx.fillStyle = trail;
  ctx.fill();
  // subtle worn center-crown highlight + uphill lip shadow inside the path
  ctx.save(); ctx.clip();
  ctx.beginPath();
  traceOverlook(ctx, (x) => pathBack(x) + 1);
  ctx.strokeStyle = alpha(p.soil, 0.42);
  ctx.lineWidth = Math.max(1.5, size * 0.18);
  ctx.stroke();

  const road = equipped('road');
  const dust = road === 'moonstone' ? H('#b9ccff') : road === 'starpath' ? H('#f5da88') : p.soil;
  for (let x = -9; x < W + 9; x += 5 + random() * 13) {
    const y = lerp(pathBack(x) + 0.8, pathFront(x) - 0.8, random());
    brush(ctx, x, y, 0.7 + random() * size * 0.28, 0.45 + random() * size * 0.09,
      (random() - 0.5) * 0.4, alpha(random() < 0.46 ? p.sun : dust, 0.22 + random() * 0.16));
  }
  ctx.restore();
  // rich deepened lower edge shadow right at the very bottom lip nearest the viewer
  const nearEdge = ctx.createLinearGradient(0, height - size * 1.9, 0, height + 4);
  nearEdge.addColorStop(0, alpha(shade(p.dark, 0.28), 0));
  nearEdge.addColorStop(1, alpha(shade(p.dark, 0.34), p.winter ? 0.18 : 0.34));
  ctx.fillStyle = nearEdge;
  ctx.fillRect(0, height - size * 1.9, W, size * 2.1);
  ctx.restore();

  // Small mossy stones tucked into the foreground shoulder (below the trail) for tactile scale
  if (!p.winter) {
    for (const [u, rMul] of [[0.14, 0.52], [0.84, 0.62]]) {
      const x = W * (cam.mirror ? 1 - u : u);
      const y = lerp(pathFront(x) + size * 0.25, height - size * 0.15, 0.58);
      if (y < height - 2) {
        const rx = size * rMul, ry = rx * 0.52;
        brush(ctx, x + rx * 0.22, y + ry * 0.28, rx * 1.08, ry * 0.72, 0.08, alpha(shade(p.dark, 0.32), 0.44));
        brush(ctx, x, y, rx, ry, -0.08, PAL.stone2);
        brush(ctx, x - rx * 0.22, y - ry * 0.22, rx * 0.58, ry * 0.45, -0.1, tint(PAL.stone, 0.24));
      }
    }
  }

  // The nearest flowers and grasses are larger than valley foliage and
  // overlap the crest and trail shoulder in loose, uneven groups.
  for (let x = -18; x < W + 18; x += size * (0.7 + random() * 1.1)) {
    const front = random() < 0.55;
    const y0 = front ? pathFront(x) + 1 : grassY(x) + 1.2;
    const y1 = front ? height + size * 0.5 : pathBack(x) - 1.5;
    if (y1 <= y0) continue;
    const y = lerp(y0, y1, random());
    const n = size * (0.58 + random() * 0.94) * (front ? 1.34 : 0.94);
    if (p.winter) {
      // soft watercolor snowdrift puffs instead of hard opaque ovals
      const dr = n * 1.15;
      const sg = ctx.createRadialGradient(x, y, 0, x, y, dr);
      sg.addColorStop(0, alpha(p.sun, 0.32));
      sg.addColorStop(0.65, alpha(p.sun, 0.14));
      sg.addColorStop(1, alpha(p.sun, 0));
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.34);
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, dr, 0, TAU); ctx.fill(); ctx.restore();
    } else {
      grassClump(ctx, x, y, n, p, random, random() < 0.34);
      if (random() < 0.38) grassClump(ctx, x + n * 0.86, y + n * 0.19, n * 0.66, p, random, false);
    }
  }
  // Tactile near-camera framing fronds anchored strictly at the bottom lip & corners (never blocking the trail!)
  if (!p.winter) {
    const cornerScale = top ? clamp(size * 1.55, 10, 20) : clamp(size * 2.15, 13, 36);
    const anchors = top
      ? [[0.06, 0.55], [0.93, -0.55]]
      : [[0.02, 0.62], [0.09, 0.34], [0.28, 0.12], [0.76, -0.18], [0.91, -0.35], [0.98, -0.62]];
    for (const [u, lean] of anchors) {
      const x = W * (cam.mirror ? 1 - u : u);
      const y = Math.max(pathFront(x) + size * 0.72, height + size * 0.08);
      nearBough(ctx, x, y, cornerScale * (u < 0.12 || u > 0.88 ? 1.18 : 0.82), cam.mirror ? -lean : lean, p, random);
    }
  }
  return minY - size * 1.5;
}
