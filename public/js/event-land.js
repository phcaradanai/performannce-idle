// The event road's landform: a continuous natural foreground cliff / ridge overlooking the kingdom below.
//
// Characters, cameos, wonders and Easter eggs travel along an earthen ridge path set into solid grassy
// cliff-top ground closer to the viewer than the city valley. No constructed walls, pillars, or viaducts:
// organic grassy overlook crest, wildflowers, buried fieldstones, a continuous winding trail extending past
// both screen edges, and natural layered rock & earth falling toward the near edge.
import { cam, P, foregroundY, topShoreZ } from './cam.js';
import { season } from './world.js';
import { equipped } from './cosmetics.js';
import * as Rf from './rifts.js';
import { isWatercolor } from './watercolor.js';
import { PAL, theme, clamp, lerp, mixHex, alpha, shade, tint, mulberry, TAU, noise1 } from './util.js';

// Unclamped sampling so incoming/outgoing travelers follow exact trail geometry beyond both screen edges.
const fyAt = (x) => foregroundY(x / Math.max(1, cam.W));
const MARGIN = 48;

export function geom() {
  const top = cam.view === 'top';
  const edge = cam.edge || 'bottom';
  const half = top
    ? clamp((cam.H - cam.baseY) * 0.22, 6.5, 12)
    : clamp(cam.ks * (edge === 'top' ? 0.54 : 0.62), 6, 14);
  return {
    top,
    edge,
    half,
    roadBack: half * 0.66,
    roadFront: half * 0.58,
  };
}

// Which part of the foreground cliff sits over inland ground vs coastal sea/dune/ice (top view)
function spans() {
  const W = cam.W, loc = Rf.location();
  if (cam.view !== 'top' || loc === 'vale') return { land: [-MARGIN, W + MARGIN], water: null, shoreX: null };
  const shoreX = clamp(P(0, topShoreZ(0) - (loc === 'coast' ? 0.45 : 0.12), 0)[0], 0, W);
  return cam.mirror
    ? { land: [shoreX, W + MARGIN], water: [-MARGIN, shoreX], shoreX }
    : { land: [-MARGIN, shoreX], water: [shoreX, W + MARGIN], shoreX };
}

function cliffPalette(loc) {
  const sn = season(), winter = !!PAL.snow;
  const grassA = winter ? mixHex(PAL.snow, PAL.sage, 0.22)
    : loc === 'dune' ? mixHex(PAL.wheat, PAL.grass3, 0.42)
      : loc === 'tundra' ? mixHex('#dce7f0', PAL.sage, 0.25)
        : sn === 2 ? mixHex(PAL.grass3, PAL.autumn, 0.24)
          : mixHex(PAL.grass3, PAL.moss, 0.34);
  const grassB = winter ? mixHex(PAL.snow, theme.shadeCol, 0.24)
    : loc === 'dune' ? mixHex(PAL.road2, PAL.grass3, 0.32)
      : shade(mixHex(grassA, PAL.moss, 0.35), 0.16);
  const grassRim = winter ? tint(PAL.snow, 0.15)
    : loc === 'dune' ? tint(PAL.wheat, 0.2)
      : tint(mixHex(PAL.grassLight, grassA, 0.45), 0.14);

  const pathTop = winter ? mixHex(PAL.road, '#d7c9b8', 0.45)
    : loc === 'dune' ? mixHex(PAL.road, '#e4c89c', 0.5)
      : tint(PAL.road, 0.08);
  const pathBot = shade(mixHex(pathTop, PAL.road2, 0.6), 0.1);
  const pathTrack = shade(mixHex(PAL.road2, PAL.dirt, 0.45), 0.08);

  const rock = loc === 'dune' ? mixHex(PAL.dirt, '#c8956a', 0.52)
    : loc === 'tundra' || winter ? mixHex(PAL.stone2, '#9ba8b8', 0.48)
      : loc === 'coast' ? mixHex(PAL.stone2, PAL.dirt, 0.35)
        : mixHex(PAL.dirt, PAL.stone2, 0.48);

  return {
    winter,
    grassA,
    grassB,
    grassRim,
    pathTop,
    pathBot,
    pathTrack,
    rockLit: tint(rock, 0.18),
    rockMid: shade(rock, 0.06),
    rockDark: shade(mixHex(rock, theme.shadeCol, 0.3), 0.24),
    rockDeep: shade(mixHex(rock, theme.shadeCol, 0.45), 0.38),
    earth: mixHex(PAL.dirt, theme.shadeCol, 0.18),
    flowerCols: winter ? [PAL.cream, PAL.lavender, PAL.mist]
      : sn === 2 ? [PAL.autumn, PAL.gold, PAL.cream]
        : [PAL.cream, PAL.blossom, PAL.wheatHead],
  };
}

// Organic rolling grassy cliff rim behind the event road (in screen Y).
// Lower terrain/kingdom below sits farther away behind this crest.
export function cliffCrestY(x) {
  const { top, edge, half, roadBack } = geom();
  const base = fyAt(x) - roadBack;
  const hill = noise1(x * 0.013, 17) * 0.52 + Math.sin(x * 0.041 + 1.1) * 0.22 + noise1(x * 0.031, 41) * 0.2;
  if (top) {
    const u = clamp(x / Math.max(1, cam.W), 0, 1);
    const inland = cam.mirror ? u : 1 - u;
    return base - half * (0.62 + 0.38 * inland + hill * 0.28);
  }
  const scale = edge === 'top' ? 0.92 : 1.18;
  return base - half * scale * (0.95 + hill * 0.45);
}

// Undulating line where the foreground turf breaks over natural exposed rock & earth toward the viewer.
function cliffLipY(x, sp) {
  const { top, half, roadFront } = geom();
  const base = fyAt(x) + roadFront;
  const und = 0.68 + 0.42 * noise1(x * 0.019, 33) + 0.18 * Math.cos(x * 0.054 + 0.7);
  if (top && sp?.water) {
    const distCoast = cam.mirror ? Math.max(0, sp.shoreX - x) : Math.max(0, x - sp.shoreX);
    const k = clamp(distCoast / 42, 0, 1);
    return base + half * lerp(0.55 * und, 0.42 + 0.25 * noise1(x * 0.03, 55), k);
  }
  return base + half * (top ? 0.48 : 0.72) * und;
}

// ------------------------------------------------------------------ valley depth transition (ground layer)
// Subtle foothill drop shadow right below the foreground crest in `groundTex` so the kingdom reads below & farther.
export function paintBank(g) {
  const { top, half } = geom();
  const W = cam.W, loc = Rf.location(), pal = cliffPalette(loc);
  const step = 8;
  const xs = [];
  for (let x = -MARGIN; x <= W + MARGIN; x += step) xs.push(x);
  const foot = (x) => cliffCrestY(x) + 4;
  const hazeTop = (x) => cliffCrestY(x) - half * (top ? 1.1 : 1.75);
  let yMin = cam.H, yMax = 0;
  for (const x of xs) { yMin = Math.min(yMin, hazeTop(x)); yMax = Math.max(yMax, foot(x)); }

  g.save();
  g.beginPath();
  xs.forEach((x, i) => (i ? g.lineTo(x, hazeTop(x)) : g.moveTo(x, hazeTop(x))));
  for (let i = xs.length - 1; i >= 0; i--) g.lineTo(xs[i], foot(xs[i]));
  g.closePath();
  const gr = g.createLinearGradient(0, yMin, 0, yMax);
  const shadowTint = mixHex(pal.grassB, PAL.haze || theme.shadeCol, 0.35);
  gr.addColorStop(0, alpha(shadowTint, 0));
  gr.addColorStop(0.55, alpha(shadowTint, 0.14));
  gr.addColorStop(1, alpha(shade(pal.grassB, 0.12), 0.32));
  g.fillStyle = gr;
  g.fill();
  g.restore();
}

// Keep exports expected by render.js intact (ramps/pillars/lantern posts removed with the bridge)
export const rampPosts = () => [];
export const roadLanterns = () => [];
export function drawApproaches() {}
export function drawRampMouths() {}

// ------------------------------------------------------------------ foreground cliff & trail (overlay layer, baked)
export function paintTerrace(g) {
  const W = cam.W, H = cam.H, loc = Rf.location(), wc = isWatercolor();
  const { top, half, roadBack, roadFront } = geom();
  const pal = cliffPalette(loc);
  const sp = spans();
  const r = mulberry(137);
  const roadCos = equipped('road');

  const step = Math.max(5, W / 110);
  const xs = [];
  for (let x = -MARGIN; x <= W + MARGIN; x += step) xs.push(x);
  const rev = [...xs].reverse();
  const trace = (list, fn) => list.forEach((x, i) => {
    const y = fn(x);
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  });

  // Natural path edges with organic width variation (curves smoothly off both screen edges)
  const pathTop = (x) => fyAt(x) - roadBack * (0.94 + 0.16 * noise1(x * 0.021, 7));
  const pathBot = (x) => fyAt(x) + roadFront * (0.94 + 0.16 * noise1(x * 0.019, 19));
  const midFy = fyAt(W * 0.5);

  let minTopY = H, maxCliffSpan = 0;
  for (const x of xs) {
    minTopY = Math.min(minTopY, cliffCrestY(x) - half * 1.4);
    maxCliffSpan = Math.max(maxCliffSpan, H - cliffLipY(x, sp));
  }
  const cliffH = Math.max(10, maxCliffSpan);

  // ---- 1) Solid natural cliff plateau extending continuously beyond both screen edges
  g.save();
  g.beginPath();
  trace(xs, cliffCrestY);
  g.lineTo(W + MARGIN, H + 8);
  g.lineTo(-MARGIN, H + 8);
  g.closePath();

  const tg = g.createLinearGradient(0, minTopY, 0, midFy + half * 1.6);
  tg.addColorStop(0, pal.grassRim);
  tg.addColorStop(0.28, pal.grassA);
  tg.addColorStop(1, pal.grassB);
  g.fillStyle = tg;
  g.fill();

  g.save();
  g.clip();
  // Soft sunlit brow band along the overlook crest
  g.strokeStyle = alpha(pal.grassRim, 0.72);
  g.lineWidth = Math.max(2, half * 0.3);
  g.beginPath();
  trace(xs, (x) => cliffCrestY(x) + 1);
  g.stroke();

  if (wc) {
    for (let i = 0; i < Math.max(10, Math.ceil(W / 44)); i++) {
      const wx = lerp(-MARGIN, W + MARGIN, r());
      const wy = lerp(cliffCrestY(wx), cliffLipY(wx, sp), r());
      g.fillStyle = alpha(i % 2 ? pal.grassRim : pal.grassB, 0.17);
      g.beginPath();
      g.ellipse(wx, wy, half * (1.2 + r() * 1.6), half * (0.42 + r() * 0.35), (r() - 0.5) * 0.3, 0, TAU);
      g.fill();
    }
  }

  // Natural scattered grass tufts on the plateau slopes (behind & in front of the trail)
  g.lineWidth = 1;
  g.lineCap = 'round';
  const tuftCount = Math.ceil((W + MARGIN * 2) / 5.5);
  for (let i = 0; i < tuftCount; i++) {
    const x = lerp(-MARGIN, W + MARGIN, r());
    const front = r() > 0.48;
    const y = front
      ? lerp(pathBot(x) + 1.5, cliffLipY(x, sp) - 1, r())
      : lerp(cliffCrestY(x) + 2, pathTop(x) - 1.5, r());
    if (!Number.isFinite(y)) continue;
    const h = 2 + r() * half * 0.34;
    g.strokeStyle = alpha(r() < 0.5 ? pal.grassB : pal.grassRim, 0.42 + r() * 0.28);
    g.beginPath();
    g.moveTo(x, y); g.lineTo(x - 1, y - h);
    g.moveTo(x + 1.1, y); g.lineTo(x + 2, y - h * 0.78);
    g.stroke();
  }
  g.restore();

  // Soft edge-tinted crest silhouette contour (no harsh ink outline)
  g.strokeStyle = alpha(shade(pal.grassB, 0.25), 0.32);
  g.lineWidth = 1.1;
  g.beginPath();
  trace(xs, cliffCrestY);
  g.stroke();

  // ---- 2) Overlook ridge details: mossy shrubs, tucked rocks & wildflowers perched on the grassy rim
  const shrubStep = clamp(half * 4.5, 34, 72);
  let idx = 0;
  for (let x = -18 + r() * 16; x <= W + 18; x += shrubStep * (0.75 + r() * 0.5), idx++) {
    const crest = cliffCrestY(x);
    const backLim = pathTop(x) - half * 0.22;
    if (backLim - crest < 4) continue;
    const y = lerp(crest + 2.5, backLim, 0.25 + r() * 0.5);
    const rad = clamp(half * (0.34 + r() * 0.32), 2.8, 7.5);
    // Soft contact shadow
    g.fillStyle = alpha(theme.shadeCol, 0.18);
    g.beginPath(); g.ellipse(x + 0.8, y + rad * 0.28, rad * 1.28, rad * 0.42, 0, 0, TAU); g.fill();
    if (idx % 4 === 1) {
      // Natural partially-buried limestone/moss boulder along the ridge
      g.fillStyle = pal.rockMid;
      g.beginPath(); g.ellipse(x, y, rad * 1.15, rad * 0.58, (r() - 0.5) * 0.2, 0, TAU); g.fill();
      g.fillStyle = alpha(pal.rockLit, 0.65);
      g.beginPath(); g.ellipse(x - rad * 0.25, y - rad * 0.18, rad * 0.68, rad * 0.26, -0.1, 0, TAU); g.fill();
      if (!pal.winter) {
        g.fillStyle = alpha(PAL.moss, 0.68);
        g.beginPath(); g.ellipse(x + rad * 0.3, y - rad * 0.28, rad * 0.46, rad * 0.18, 0, 0, TAU); g.fill();
      }
    } else {
      // Rounded cozy shrub clump + tiny blossoms (matches reference hills)
      const sc = idx % 2 ? pal.grassB : shade(PAL.moss, 0.08);
      g.fillStyle = pal.winter ? mixHex(PAL.snow, sc, 0.55) : sc;
      g.beginPath(); g.ellipse(x, y, rad * 1.32, rad * 0.66, 0, 0, TAU); g.fill();
      g.fillStyle = alpha(pal.grassRim, 0.55);
      g.beginPath(); g.ellipse(x - rad * 0.28, y - rad * 0.22, rad * 0.72, rad * 0.32, 0, 0, TAU); g.fill();
      if (!pal.winter && idx % 2 === 0) {
        g.fillStyle = pal.flowerCols[idx % pal.flowerCols.length];
        for (let f = -1; f <= 1; f++) {
          g.beginPath();
          g.arc(x + f * rad * 0.45, y - rad * (0.24 + (f & 1) * 0.14), Math.max(1.1, rad * 0.22), 0, TAU);
          g.fill();
        }
      }
    }
  }

  // ---- 3) Continuous natural earthen event path along the grassy cliff top
  g.beginPath();
  trace(xs, pathTop);
  trace(rev, pathBot);
  g.closePath();

  const pg = g.createLinearGradient(0, midFy - roadBack, 0, midFy + roadFront);
  pg.addColorStop(0, pal.pathTop);
  pg.addColorStop(0.55, mixHex(pal.pathTop, pal.pathBot, 0.48));
  pg.addColorStop(1, pal.pathBot);
  g.fillStyle = pg;
  g.fill();

  g.save();
  g.clip();
  // Watercolor soil washes
  if (wc) {
    for (let i = 0; i < Math.max(8, Math.ceil(W / 48)); i++) {
      const wx = lerp(-MARGIN, W + MARGIN, r());
      const wy = fyAt(wx) + (r() - 0.5) * half * 0.65;
      g.fillStyle = alpha(i % 2 ? pal.pathTop : pal.pathTrack, 0.2);
      g.beginPath(); g.ellipse(wx, wy, half * (1.4 + r() * 1.8), half * 0.36, 0, 0, TAU); g.fill();
    }
  }
  // Worn sunlit walker/wagon track slightly offset down the trail
  g.strokeStyle = alpha(pal.pathTrack, 0.42);
  g.lineWidth = Math.max(2, half * 0.34);
  g.lineCap = 'round';
  g.beginPath();
  trace(xs, (x) => fyAt(x) + roadFront * 0.1 + noise1(x * 0.03, 9) * half * 0.1);
  g.stroke();

  // Scattered organic pebbles & wheel-dust speckles
  const pebN = Math.ceil((W + MARGIN * 2) / 9);
  for (let i = 0; i < pebN; i++) {
    const px = lerp(-MARGIN, W + MARGIN, r());
    const py = lerp(pathTop(px) + 1.5, pathBot(px) - 1.5, r());
    g.fillStyle = alpha(r() < 0.5 ? pal.pathTop : pal.rockDark, 0.18 + r() * 0.22);
    g.beginPath();
    g.ellipse(px, py, 0.8 + r() * 1.4, 0.55 + r() * 0.7, r() * 0.6, 0, TAU);
    g.fill();
  }

  // Optional subtle Atelier road dressing adapted to natural earth (never flagstones/rails)
  if (roadCos && roadCos !== 'default') {
    const col = roadCos === 'moonstone' ? '#b9ccff' : roadCos === 'starpath' ? '#f5da88' : PAL.cream;
    for (let x = 10; x < W - 10; x += clamp(half * 2.2, 14, 28)) {
      const y = fyAt(x) + (r() - 0.5) * half * 0.55;
      g.fillStyle = alpha(col, 0.42);
      g.beginPath(); g.ellipse(x, y, half * 0.2, half * 0.11, (r() - 0.5) * 0.4, 0, TAU); g.fill();
    }
  }
  g.restore();

  // Soft grass-and-earth verge blending the trail naturally into the cliff turf (never sharp lines)
  g.strokeStyle = alpha(pal.grassRim, 0.58);
  g.lineWidth = 1.25;
  g.beginPath(); trace(xs, pathTop); g.stroke();
  g.strokeStyle = alpha(pal.grassB, 0.36);
  g.lineWidth = 1.2;
  g.beginPath(); trace(xs, pathBot); g.stroke();

  for (let x = -20 + r() * 8; x < W + 20; x += 6 + r() * 7) {
    const side = r() > 0.5 ? pathBot(x) : pathTop(x);
    const dir = side === pathBot(x) ? -1 : 1;
    const bh = 1.8 + r() * 2.4;
    g.strokeStyle = alpha(r() < 0.5 ? pal.grassB : pal.grassRim, 0.6);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, side + dir * 0.5);
    g.lineTo(x + (r() - 0.5) * 2, side - dir * bh);
    g.stroke();
  }

  // ---- 4) Natural exposed cliff face / rocky headland below the near grass edge (zero pillars/walls!)
  g.save();
  g.beginPath();
  trace(xs, (x) => cliffLipY(x, sp));
  g.lineTo(W + MARGIN, H + 8);
  g.lineTo(-MARGIN, H + 8);
  g.closePath();

  const rg = g.createLinearGradient(0, midFy + roadFront + half * 0.5, 0, H);
  rg.addColorStop(0, pal.rockLit);
  rg.addColorStop(0.32, pal.rockMid);
  rg.addColorStop(0.76, pal.rockDark);
  rg.addColorStop(1, pal.rockDeep);
  g.fillStyle = rg;
  g.fill();

  g.save();
  g.clip();
  // Undulating natural rock & earth strata bands
  const strataN = top ? 2 : 3;
  for (let b = 0; b < strataN; b++) {
    const off = (b + 0.5) * (cliffH / (strataN + 0.8));
    const amp = cliffH * 0.14;
    const yAt = (x) => cliffLipY(x, sp) + off + (noise1(x * 0.015 + b * 6.7, 11) - 0.5) * 2 * amp;
    if (wc) {
      g.fillStyle = alpha(b % 2 ? pal.rockDeep : pal.rockLit, 0.12);
      g.beginPath();
      trace(xs, yAt);
      trace(rev, (x) => yAt(x) + cliffH * 0.22);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = alpha(theme.shadeCol, 0.24);
    g.lineWidth = 1.25;
    g.beginPath(); trace(xs, yAt); g.stroke();
    g.strokeStyle = alpha(pal.rockLit, 0.24);
    g.lineWidth = 0.9;
    g.beginPath(); trace(xs, (x) => yAt(x) + 1.4); g.stroke();
  }

  // Natural embedded boulders & outcrop ledges along the cliff face
  const rockCount = Math.max(4, Math.ceil((W + MARGIN * 2) / 48));
  for (let i = 0; i < rockCount; i++) {
    const rx = lerp(-MARGIN + 10, W + MARGIN - 10, (i + 0.2 + r() * 0.6) / rockCount);
    const topY = cliffLipY(rx, sp);
    const ry = topY + Math.max(3, (H - topY) * (0.28 + r() * 0.52));
    const rad = clamp(half * (0.42 + r() * 0.55), 3.2, 10.5);
    g.fillStyle = alpha(pal.rockDeep, 0.55);
    g.beginPath(); g.ellipse(rx + 1.2, ry + 1.5, rad * 1.45, rad * 0.72, (r() - 0.5) * 0.25, 0, TAU); g.fill();
    g.fillStyle = mixHex(pal.rockMid, pal.rockLit, 0.3);
    g.beginPath(); g.ellipse(rx, ry, rad * 1.38, rad * 0.66, (r() - 0.5) * 0.25, 0, TAU); g.fill();
    g.fillStyle = alpha(pal.rockLit, 0.52);
    g.beginPath(); g.ellipse(rx - rad * 0.3, ry - rad * 0.22, rad * 0.68, rad * 0.26, -0.1, 0, TAU); g.fill();
    if (!pal.winter && i % 2 === 0) {
      g.fillStyle = alpha(PAL.moss, 0.55);
      g.beginPath(); g.ellipse(rx + rad * 0.25, ry - rad * 0.42, rad * 0.58, rad * 0.2, 0, 0, TAU); g.fill();
    }
  }

  // Earth fissures / rain cracks angled organically
  for (let i = 0; i < Math.max(3, Math.ceil(W / 65)); i++) {
    const cx = lerp(-20, W + 20, r());
    let cy = cliffLipY(cx, sp) + 2 + r() * cliffH * 0.25;
    const len = 5 + r() * cliffH * 0.45;
    g.strokeStyle = alpha(theme.shadeCol, 0.28);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx, cy);
    for (let k = 0; k < 3; k++) {
      cy += len / 3;
      g.lineTo(cx + (r() - 0.5) * 6, cy);
    }
    g.stroke();
  }

  // Coastal headland surf when ocean/dune/ice crosses the promontory in vertical docks
  if (sp.water) {
    const [wx0, wx1] = sp.water;
    const foamCol = loc === 'coast' ? mixHex(PAL.water, PAL.cream, 0.72) : loc === 'tundra' ? '#e8f1f8' : pal.rockLit;
    g.strokeStyle = alpha(foamCol, 0.55);
    g.lineWidth = 1.4;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      for (let x = wx0; x <= wx1; x += 6) {
        const y = H - 3 - k * 3 + Math.sin(x * 0.14 + k * 2) * 1.4;
        if (x === wx0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  }

  // Subtle turf overhang shadow directly beneath the grassy lip
  g.beginPath();
  trace(xs, (x) => cliffLipY(x, sp) - 0.5);
  trace(rev, (x) => cliffLipY(x, sp) + Math.max(3.5, half * 0.52));
  g.closePath();
  const sg = g.createLinearGradient(0, midFy + roadFront + half * 0.5, 0, midFy + roadFront + half * 1.15);
  sg.addColorStop(0, alpha(theme.shadeCol, 0.46));
  sg.addColorStop(1, alpha(theme.shadeCol, 0));
  g.fillStyle = sg;
  g.fill();
  g.restore();

  // Overhanging grass blades, moss cushions & cliff-edge wildflowers draping over the rock lip
  g.lineWidth = 1.1;
  g.lineCap = 'round';
  for (let x = -20 + r() * 5; x < W + 20; x += 5 + r() * 6.5) {
    const y = cliffLipY(x, sp);
    g.strokeStyle = alpha(r() < 0.5 ? pal.grassB : pal.grassRim, 0.85);
    g.beginPath();
    g.moveTo(x, y - 1);
    g.quadraticCurveTo(x - 1.4, y + 1.2, x - 1, y + 2.8 + r() * 3.5);
    g.moveTo(x + 1.5, y - 1);
    g.quadraticCurveTo(x + 2.7, y + 1.0, x + 2.1, y + 2.2 + r() * 3.0);
    g.stroke();
    if (!pal.winter && r() < 0.2) {
      g.fillStyle = pal.flowerCols[(x | 0) % pal.flowerCols.length];
      g.beginPath();
      g.arc(x, y + 1 + r() * 2.5, Math.max(1, half * 0.1), 0, TAU);
      g.fill();
    }
  }

  g.restore();
  g.restore();
  return minTopY;
}
