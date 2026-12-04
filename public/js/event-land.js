// Near mountainside and trail, projected from the uphill side of the slope.
import { cam, foregroundY, overlookY, overlookRidgeZ, overlookTrailZ, OVERLOOK_CONNECTIONS } from './cam.js';
import { season } from './world.js';
import { equipped } from './cosmetics.js';
import * as Rf from './rifts.js';
import { isWatercolor } from './watercolor.js';
import { PAL, clamp, lerp, mixHex, alpha, shade, tint, H, mulberry, TAU, noise1 } from './util.js';
import { OVERLOOK, VALLEY } from './artdir.js';

const MARGIN = 64;
const across = (x) => x / cam.W;
const trailY = (x) => foregroundY(across(x));

function hillReach(x) {
  const u = across(x);
  const q = cam.view === 'top' && cam.mirror ? 1 - u : u;
  return 0.8 + 0.29 * Math.cos(q * 6.8 + 0.3) + 0.24 * noise1(q * 9, 41);
}

export function cliffCrestY(x) {
  if (OVERLOOK && cam.view === 'side') return overlookY(across(x));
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
export function paintValleySides(ctx, location, bounds = null) {
  const W = bounds ? bounds.w : cam.W;
  const H = bounds ? bounds.h : cam.H;
  const mirror = bounds ? false : cam.mirror;
  const head = bounds ? bounds.head : (cam.baseY - 101 * cam.k);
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

// World-space foreground overlook canvas (x in [minX, maxX], z in [minZ, maxZ]).
export function paintWorldOverlook(ctx, { minX, maxX, minZ, maxZ, u, depth }) {
  if (OVERLOOK) return paintHillside(ctx, { minX, maxX, minZ, maxZ, u, depth });
  const W = (maxX - minX) * u, height = (maxZ - minZ) * depth * u;
  const mapX = (wx) => (wx - minX) * u;
  const mapZ = (wz) => (maxZ - wz) * depth * u;
  const wxAt = (px) => minX + px / u;
  const ridgeZ = overlookRidgeZ;
  const trailZ = (wx) => ridgeZ(wx) - 1.05;
  const p = slopePalette(), wc = isWatercolor(), random = mulberry(737);
  const size = 1.15 * u;
  const grassY = (px) => mapZ(ridgeZ(wxAt(px))) - noise1(wxAt(px) * 0.4, 71) * size * 0.16;
  const trailY0 = (px) => mapZ(trailZ(wxAt(px)));
  const pathBack = (px) => trailY0(px) - size * (0.62 + noise1(wxAt(px) * 0.28, 37) * 0.16);
  const pathFront = (px) => trailY0(px) + size * (0.72 + noise1(wxAt(px) * 0.32, 22) * 0.18);
  const step = Math.max(4, u * 0.35);

  const traceW = (yFn) => {
    ctx.moveTo(-20, yFn(-20));
    for (let x = -20 + step; x <= W + 20; x += step) ctx.lineTo(x, yFn(x));
    ctx.lineTo(W + 20, yFn(W + 20));
  };

  ctx.save();
  ctx.beginPath();
  traceW(grassY);
  ctx.lineTo(W + 20, height + 20);
  ctx.lineTo(-20, height + 20);
  ctx.closePath();
  const turf = ctx.createLinearGradient(0, 0, 0, height);
  turf.addColorStop(0, mixHex(p.grass, p.sun, 0.44));
  turf.addColorStop(0.36, p.grass);
  turf.addColorStop(0.76, p.dark);
  turf.addColorStop(1, shade(p.dark, p.winter ? 0.08 : 0.20));
  ctx.fillStyle = turf;
  ctx.fill();
  ctx.clip();

  // Warm sunlit rim grazing the uphill lip of the overlook
  ctx.beginPath();
  traceW((x) => grassY(x) + size * 0.08);
  ctx.strokeStyle = alpha(tint(p.sun, 0.22), 0.55);
  ctx.lineWidth = Math.max(2, size * 0.24);
  ctx.stroke();

  for (let x = 0; x < W + 20; x += 12 + random() * size * 2.4) {
    const y = grassY(x), w = size * (0.8 + random() * 2.1);
    if (random() < 0.24) brush(ctx, x, y + size * 0.04, w, size * 0.16, 0.12, alpha(p.soil, 0.26));
    brush(ctx, x - w * 0.22, y + size * 0.32, w, size * 0.38, -0.13, alpha(p.sun, 0.16));
  }
  const dabs = Math.ceil(W / (wc ? 9 : 14));
  for (let i = 0; i < dabs; i++) {
    const x = random() * W, y = lerp(grassY(x), height, random());
    brush(ctx, x, y, size * (0.4 + random() * 1.9), size * (0.18 + random() * 0.5),
      (random() - 0.5) * 0.6, alpha(i % 3 ? p.sun : p.dark, (wc ? 0.13 : 0.07) + random() * 0.06));
  }

  // Soft shadowed turf verge along the foreground trail
  ctx.beginPath();
  traceW((x) => pathBack(x) - size * 0.22);
  for (let x = W + 20; x >= -20; x -= step) ctx.lineTo(x, pathFront(x) + size * 0.16);
  ctx.closePath();
  ctx.fillStyle = alpha(shade(p.dark, 0.18), 0.36);
  ctx.fill();

  ctx.beginPath();
  traceW(pathBack);
  for (let x = W + 20; x >= -20; x -= step) ctx.lineTo(x, pathFront(x));
  ctx.closePath();
  const trail = ctx.createLinearGradient(0, 0, 0, height);
  trail.addColorStop(0, mixHex(p.dirt, p.soil, 0.24));
  trail.addColorStop(0.45, tint(p.dirt, 0.14));
  trail.addColorStop(0.75, p.dirt);
  trail.addColorStop(1, mixHex(p.dirt, p.soil, 0.44));
  ctx.fillStyle = trail;
  ctx.fill();

  ctx.save(); ctx.clip();
  ctx.beginPath();
  traceW((x) => pathBack(x) + 1);
  ctx.strokeStyle = alpha(p.soil, 0.42);
  ctx.lineWidth = Math.max(1.5, size * 0.16);
  ctx.stroke();
  const road = equipped('road');
  const dust = road === 'moonstone' ? H('#b9ccff') : road === 'starpath' ? H('#f5da88') : p.soil;
  for (let x = 0; x < W; x += 6 + random() * 12) {
    const y = lerp(pathBack(x) + 1, pathFront(x) - 1, random());
    brush(ctx, x, y, 1 + random() * size * 0.24, 0.6 + random() * size * 0.08,
      (random() - 0.5) * 0.4, alpha(random() < 0.46 ? p.sun : dust, 0.24 + random() * 0.16));
  }
  ctx.restore();

  if (VALLEY) for (const wx of OVERLOOK_CONNECTIONS) {
    // Three stone steps bridge the near trail and each of its town paths.
    const cx = mapX(wx), y = mapZ(ridgeZ(wx));
    for (let i = 0; i < 3; i++) {
      const cy = y + size * (0.05 + i * 0.13), x = cx + i * size * 0.05;
      const hw = size * (0.49 - i * 0.045);
      ctx.fillStyle = alpha(shade(p.soil, 0.28), 0.73);
      ctx.beginPath(); ctx.roundRect(x - hw, cy, hw * 2, size * 0.16, size * 0.06); ctx.fill();
      ctx.fillStyle = tint(mixHex(PAL.stone, p.dirt, 0.43), 0.16);
      ctx.beginPath(); ctx.roundRect(x - hw, cy, hw * 2, size * 0.105, size * 0.055); ctx.fill();
    }
  }

  // Mossy boulders tucked into the foreground shoulder
  if (!p.winter) {
    for (const wx of [14.5, 45.2, 66.0, 88.5]) {
      const x = mapX(wx);
      const y = lerp(pathFront(x) + size * 0.22, height - size * 0.25, 0.42);
      const rx = size * (0.48 + (wx % 3) * 0.08), ry = rx * 0.52;
      brush(ctx, x + rx * 0.22, y + ry * 0.28, rx * 1.08, ry * 0.72, 0.08, alpha(shade(p.dark, 0.32), 0.44));
      brush(ctx, x, y, rx, ry, -0.08, PAL.stone2);
      brush(ctx, x - rx * 0.22, y - ry * 0.22, rx * 0.58, ry * 0.45, -0.1, tint(PAL.stone, 0.24));
    }
  }

  // Terraced lower hillside swells, scattered stones & tufts extending cleanly down for fullscreen/overview
  for (let band = 0; band < 3; band++) {
    const zBand = minZ + (maxZ - minZ) * (0.48 - band * 0.19);
    const bandY = (px) => mapZ(zBand + 0.55 * Math.sin(wxAt(px) * (0.07 + band * 0.03) + band * 2.1));
    ctx.beginPath();
    traceW(bandY);
    ctx.lineTo(W + 20, height + 20);
    ctx.lineTo(-20, height + 20);
    ctx.closePath();
    ctx.fillStyle = alpha(shade(p.dark, 0.08 + band * 0.07), p.winter ? 0.10 : 0.16 + band * 0.06);
    ctx.fill();
    ctx.beginPath();
    traceW((x) => bandY(x) + size * 0.06);
    ctx.strokeStyle = alpha(mixHex(p.sun, p.grass, 0.6), 0.14);
    ctx.lineWidth = Math.max(1.2, size * 0.10);
    ctx.stroke();
  }

  for (let x = 0; x < W; x += size * (0.75 + random() * 1.05)) {
    const front = random() < 0.65;
    const y0 = front ? pathFront(x) + 1 : grassY(x) + 1.2;
    const y1 = front ? Math.min(height - size * 0.15, pathFront(x) + size * 8.5) : pathBack(x) - 1.5;
    if (y1 <= y0) continue;
    const y = lerp(y0, y1, Math.pow(random(), 0.72));
    const n = size * (0.55 + random() * 0.85) * (front ? 1.25 : 0.9);
    if (p.winter) {
      const dr = n * 1.1;
      const sg = ctx.createRadialGradient(x, y, 0, x, y, dr);
      sg.addColorStop(0, alpha(p.sun, 0.32)); sg.addColorStop(0.65, alpha(p.sun, 0.14)); sg.addColorStop(1, alpha(p.sun, 0));
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.34); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, dr, 0, TAU); ctx.fill(); ctx.restore();
    } else {
      grassClump(ctx, x, y, n, p, random, random() < 0.36);
      if (random() < 0.38) grassClump(ctx, x + n * 0.86, y + n * 0.19, n * 0.66, p, random, false);
    }
  }
  ctx.restore();
  return { mapX, mapZ, trailZ, bottomCol: shade(p.dark, p.winter ? 0.12 : 0.30) };
}

function paintHillside(ctx, { minX, maxX, minZ, maxZ, u, depth }) {
  const mapX = (x) => (x - minX) * u, mapZ = (z) => (maxZ - z) * depth * u;
  const p = slopePalette(), rng = mulberry(2081), dz = u * depth;
  const crest = (x) => mapZ(overlookRidgeZ(x)), trail = (x) => mapZ(overlookTrailZ(x));
  const back = (x) => trail(x) - dz * (0.36 + 0.15 * Math.sin(x * 0.42));
  const edge = (x) => trail(x) + dz * (0.43 + 0.13 * Math.cos(x * 0.35));
  const bottom = () => mapZ(minZ) + 2;
  const toe = (x) => edge(x) + dz * (1.2 + 0.68 * Math.sin(x * 0.21 + 0.6) + 0.35 * Math.cos(x * 0.51));
  const gradient = (top, foot, from, to) => {
    const g = ctx.createLinearGradient(0, top, 0, foot);
    g.addColorStop(0, from); g.addColorStop(1, to);
    return g;
  };
  const ribbon = (upper, lower, col) => {
    ctx.beginPath();
    ctx.moveTo(-1, upper(minX));
    for (let x = minX; x < maxX; x += 0.38) ctx.lineTo(mapX(x), upper(x));
    ctx.lineTo(mapX(maxX) + 1, upper(maxX));
    ctx.lineTo(mapX(maxX) + 1, lower(maxX));
    for (let x = maxX; x > minX; x -= 0.38) ctx.lineTo(mapX(x), lower(x));
    ctx.lineTo(-1, lower(minX));
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
  };

  // Light on the rounded shoulder turns into shade on its near face.
  const grass = mixHex(p.grass, PAL.grass, 0.36), foot = mixHex(p.dark, grass, 0.23);
  ribbon(crest, bottom, gradient(dz, mapZ(minZ), tint(grass, 0.22), foot));
  ribbon(crest, (x) => crest(x) + dz * (0.25 + 0.18 * Math.sin(x * 0.43 + 0.3)), alpha(p.sun, 0.65));
  ribbon((x) => edge(x) - 0.1 * dz, toe,
    gradient(2.2 * dz, 9 * dz, alpha(mixHex(p.soil, foot, 0.45), 0.72), alpha(foot, 0.08)));

  // Spur faces run diagonally downhill from the cut. Their rounded shoulders
  // catch light and their feet merge with the ground below the trail.
  for (let x = minX + 3.5; x < maxX - 6; x += 6.7 + rng() * 8.5) {
    const w = 2 + rng() * 3.8, d = 2.7 + rng() * 2.8;
    const a = edge(x), b = toe(x + w * 0.48);
    const pth = new Path2D();
    pth.moveTo(mapX(x - w * 0.5), a - dz * 0.18);
    pth.bezierCurveTo(mapX(x + w * 0.16), a - dz * 0.13, mapX(x + w * 0.23), b, mapX(x + w * 0.38), b + d * dz * 0.23);
    pth.quadraticCurveTo(mapX(x + w * 0.62), b + d * dz * 0.68, mapX(x + w), b + d * dz);
    pth.quadraticCurveTo(mapX(x + w * 0.12), b + d * dz * 0.74, mapX(x - w * 0.5), a - dz * 0.18);
    ctx.fillStyle = gradient(a, b + d * dz, alpha(tint(grass, 0.26), 0.57), alpha(foot, 0));
    ctx.fill(pth);
  }

  // A footpath cut into the bank, with a soft tread and a deeper near lip.
  ribbon((x) => back(x) - 0.18 * dz, (x) => edge(x) + 0.18 * dz, alpha(shade(p.soil, 0.24), 0.32));
  const tread = mixHex(p.dirt, p.soil, 0.23);
  ribbon(back, edge, gradient(1.4 * dz, 7 * dz, tint(tread, 0.19), shade(tread, 0.03)));
  ribbon((x) => edge(x) - 0.10 * dz, edge, alpha(shade(p.soil, 0.18), 0.5));
  for (let x = minX + 0.4; x < maxX; x += 0.38 + rng() * 0.46) {
    brush(ctx, mapX(x), lerp(back(x), edge(x), 0.15 + rng() * 0.74),
      u * (0.025 + 0.09 * rng()), u * 0.023, -0.18, alpha(rng() < 0.5 ? p.sun : p.soil, 0.45));
  }

  for (const x of OVERLOOK_CONNECTIONS) {
    // The stairs span the uphill bank from the valley spur to the cut path.
    const x0 = mapX(x), y0 = crest(x) - dz * 0.13, y1 = back(x) + dz * 0.18;
    const ramp = new Path2D();
    ramp.moveTo(x0 - u * 0.52, y0);
    ramp.quadraticCurveTo(x0 - u * 0.37, (y0 + y1) / 2, x0 - u * 0.16, y1);
    ramp.lineTo(x0 + u * 0.58, y1);
    ramp.quadraticCurveTo(x0 + u * 0.37, (y0 + y1) / 2, x0 + u * 0.48, y0);
    ramp.closePath();
    ctx.fillStyle = gradient(Math.min(y0, y1) - 1, Math.max(y0, y1) + 1, alpha(tread, 0.72), alpha(p.soil, 0.78));
    ctx.fill(ramp);
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.22) / 4;
      const cx = mapX(x + (t - 0.5) * 0.50), y = lerp(crest(x), back(x) + dz * 0.10, t);
      const rx = u * (0.46 - t * 0.085), h = dz * 0.19;
      ctx.fillStyle = shade(p.soil, 0.31);
      ctx.beginPath(); ctx.roundRect(cx - rx, y, rx * 2, h * 1.32, h * 0.28); ctx.fill();
      ctx.fillStyle = tint(mixHex(PAL.stone, p.dirt, 0.38), 0.15);
      ctx.beginPath(); ctx.roundRect(cx - rx, y, rx * 2, h * 0.78, h * 0.27); ctx.fill();
    }
  }

  // Broken rock shelves face the viewer. Each one blends back into a patch
  // of planted turf instead of drawing a stripe across the hillside.
  for (let x = minX + 2.2; x < maxX - 2; x += 4.3 + rng() * 10.6) {
    const cx = mapX(x), cy = toe(x) + dz * (0.10 + rng() * 2.8), width = u * (0.48 + rng() * 1.12);
    const relief = dz * (0.81 + rng() * 0.68), lean = (rng() - 0.5) * width;
    if (cy + dz > bottom()) continue;
    const stone = mixHex(PAL.stone2, p.soil, p.winter ? 0.26 : 0.48);
    brush(ctx, cx + width * 0.13, cy + dz * 0.25, width * 1.14, dz * 0.64, -0.08, alpha(shade(foot, 0.34), 0.4));
    const face = new Path2D();
    face.moveTo(cx - width, cy + dz * 0.06);
    face.quadraticCurveTo(cx - width * 0.72, cy - relief * 0.39, cx + lean - width * 0.27, cy - relief * 0.59);
    face.lineTo(cx + lean + width * 0.23, cy - relief * 0.53);
    face.quadraticCurveTo(cx + width * 0.72, cy - relief * 0.40, cx + width, cy + relief * 0.09);
    face.quadraticCurveTo(cx + width * 0.22, cy + relief * 0.49, cx - width, cy + dz * 0.06); face.closePath();
    ctx.fillStyle = gradient(cy - relief * 0.57, cy + relief * 0.48, tint(stone, 0.2), shade(stone, 0.38)); ctx.fill(face);
    brush(ctx, cx + lean - width * 0.13, cy - relief * 0.41, width * 0.63, relief * 0.20, -0.13, p.winter ? p.sun : tint(grass, 0.15));
    ctx.strokeStyle = alpha(shade(stone, 0.43), 0.60); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx - width * 0.38, cy + dz * 0.12);
    ctx.quadraticCurveTo(cx, cy - dz * 0.07, cx + width * 0.55, cy - dz * 0.08); ctx.stroke();
    if (width > u) {
      const x2 = cx + width * (0.89 + rng() * 0.40), y = cy + relief * 0.53;
      brush(ctx, x2, y, width * 0.32, relief * 0.18, 0.08, shade(stone, 0.23));
      brush(ctx, x2 - width * 0.03, y - relief * 0.08, width * 0.27, relief * 0.10, 0.08, tint(stone, 0.17));
    }
  }
  for (let x = minX + 0.2; x < maxX; x += 0.45 + rng() * 1.52) {
    const near = rng() > 0.37;
    const y = near ? lerp(edge(x), toe(x) + dz * 1.3, 0.23 + rng() * 0.66)
      : lerp(crest(x), back(x), 0.41 + rng() * 0.49);
    if (y + 2 > bottom() || (!near && OVERLOOK_CONNECTIONS.some((wx) => Math.abs(wx - x) < 0.58))) continue;
    const s = u * (0.42 + rng() * 0.65);
    if (p.winter) brush(ctx, mapX(x), y, s * 0.56, s * 0.10, -0.15, alpha(p.sun, 0.53));
    else grassClump(ctx, mapX(x), y, s, p, rng, rng() < 0.22);
  }
  return { mapX, mapZ, trailZ: overlookTrailZ, bottomCol: foot };
}
