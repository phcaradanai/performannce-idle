// Scene renderer: sky + painted ground, depth-sorted diorama, a darkening layer
// for day/night, additive lights, weather, then readable overlays on top.
import { buildPerspectiveLand, paintPerspectiveLand, collectPerspectiveLand, invalidatePerspectiveLand } from './perspective-land.js';
import { AX, AZ, BX, BZ, groundToView } from './perspective.js';
import { TOWN_LEGACY, TOWN_BLUEPRINT } from './town-mode.js';
import { buildTownLand, paintTownLand, bakePoint, invalidateTownLand } from './town-land.js';
import { collectTown, townDoors, drawBlueprint } from './town-dress.js';
import * as TW from './town.js';
import { cam, P, Pc, depthKey, onScreenX, horizonY, sceneryScale, screenToWorld, topShoreZ, inView, DEPTH_SIDE, DEPTH_TOP, overlookRidgeZ, OVERLOOK_CONNECTIONS, setLandmarkExtent } from './cam.js';
export function invalidateStatic() { worldGroundKey = ''; worldOverlookKey = ''; invalidatePerspectiveLand(); invalidateTownLand(); }
import { S, live, season, decor, groveTrees, SITES, TOWER_PLOTS, GATE_X, CORE_X, RIFT_X, roadZ, daylight, isNight, towerHeight, canAfford, COSTS, PROJECTS, projLvl, projCost, setDone, RELIC_SETS, siteAt, projSpot, houseSpot, towerSpot, groveSpot, coreZ, mineHome, mineYard } from './world.js';
import { tele } from './telemetry.js';
import * as A from './art.js';
import { t as tr, nameOf } from './i18n.js';
import * as Life from './moments.js';
import * as Gs from './guests.js';
import { collectVitals, drawMineYard } from './vitals.js';
import { collectWorks, cobbleRoad, castleDress } from './works.js';
import { drawShafts, drawMotes, atm } from './atmos.js';
import { drawFire, drawCoals, fireCols } from './fire.js';
import { RIG } from './artdir.js';
import { drawSkyClouds, drawCloudShadows } from './sky.js';
import { drawGroundWeather, drawStormSky, drawStormLight, drawWindStreaks, collectWeathering } from './weathering.js';
import { paintLights } from './lightpass.js';
import * as Rf from './rifts.js';
import { collectAdventure, drawAdventure } from './adventure.js';
import { skyArtWanted, auroraIntensity, drawSkyEventNight, drawSkyEventHorizon, drawSkyEventTopSea, drawSkyEventAir, drawSkyEventWeather } from './sky-events.js';
import { lensWanted, recent, culprit } from './insight.js';
import { collectCommissions, drawCameo, drawWonders, drawWonderLabels, wonderOnGlass, hasGroundCameo } from './wonders.js';
import { fmtBytes } from './telemetry.js';
import { PAL, theme, clamp, lerp, mix, mixHex, alpha, shade, tint, mulberry, TAU, noise1, smooth, invLerp, hexToRgb } from './util.js';
import { isWatercolor, drawPaperOverlay, wcSkyWashes, wcGroundWashes, keyGrade, paintScene, beginOverlayPaint, endOverlayPaint } from './watercolor.js';
import { equipped } from './cosmetics.js';
import { drawAurora } from './aurora.js';
import { paintBank, paintOverlook, paintWorldOverlook, paintValleySides, traceOverlook } from './event-land.js';
import { crewLabel, spotlit } from './crew.js';
import { companionPose, drawCompanion, drawAmbience, COMPANION_U, REPOSED } from './living.js';
import { collectCelebrations, drawCelebrationAir } from './celebrations.js';
import { collectPasture } from './pasture.js';
import { scenic } from './scenic.js';
import { collectLayoutProps, drawArrangeOverlay, layoutVersion, isDraggingLayout } from './layout.js';
import { drawSpectacles, hasGroundSpectacle } from './spectacles.js';
import { beginOcclusion, endOcclusion, hasOcclusionWork, paintOcclusionItem, worldBox, boundsOf } from './focus-occlusion.js';
import { focusedPaintId, fitFocusBounds, isFocused, applyFocusTransform, collectWorldCritters, drawLocalEcosystem, drawFocusOverlay, sceneToScreen, screenSpace, zoomK } from './focus.js';
import { SB, IW, CRAFT, VALLEY, OVERLOOK, WORKSHOP, LANTERN } from './artdir.js';
import { drawOreCart } from './perspective-mine.js';
import { craftFramingWorld, framingLights, framingGlow, craftFence } from './craft-props.js';
import { iwHills, iwGroundSide, iwGroundTopMarks, iwFramingWorld } from './iw-land.js';
import { iwLaundry } from './iw-build.js';
import { foregroundY } from './cam.js';
import { TRACE } from './lab-trace.js';

export const hits = [];     // clickable screen regions, rebuilt every frame (top-most last)
export const hover = { x: -1, y: -1, item: null };

let worldGround = null, worldGroundKey = '', worldGroundCols = null;
let worldOverlook = null, worldOverlookKey = '', worldOverlookBottom = null;
let vignette = null, vigKey = '';
const stars = [];
(function seed() {
  const r = mulberry(99);
  for (let i = 0; i < 90; i++) stars.push([r(), r() * 0.6, r() * 6, 0.4 + r() * 0.8]);
})();

// ------------------------------------------------------------------ sky
function skyCols(d) {
  const SKY = theme.sky;
  for (let i = 0; i < SKY.length - 1; i++) {
    const a = SKY[i], b = SKY[i + 1];
    if (d >= a[0] && d <= b[0]) { const u = smooth((d - a[0]) / (b[0] - a[0])); return [mixHex(a[1], b[1], u), mixHex(a[2], b[2], u)]; }
  }
  return [theme.sky[0][1], theme.sky[0][2]];
}
Life.setHorizon(horizonY);

function drawSky(ctx, t = 0) {
  const [top, bot] = skyCols(S.day);
  const hy = horizonY();
  if (hy <= -4) return;
  const g = ctx.createLinearGradient(0, 0, 0, hy + 10);
  g.addColorStop(0, top); g.addColorStop(1, bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, cam.W, hy + 12);
  // blue and cream average to a muddy green: the middle of the sky passes through rose-lavender instead
  wcSkyWashes(ctx, cam.W, cam.H, hy, top, mixHex(mixHex(top, bot, 0.5), PAL.rose, 0.24), bot, atm.t);
  const sunU = (S.day - 0.22) / 0.62;
  if (sunU > -0.05 && sunU < 1.05) {
    const sx = cam.W * (0.08 + sunU * 0.84), sy = hy - Math.sin(clamp(sunU) * Math.PI) * hy * 0.75 + hy * 0.12;
    A.drawGlow(ctx, sx, sy, hy * 0.52, PAL.peach, isWatercolor() ? 0.14 : 0.16);
    A.drawGlow(ctx, sx, sy, hy * 0.28, PAL.emberHot, isWatercolor() ? 0.24 : 0.28);
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.arc(sx, sy, Math.max(6, hy * 0.07), 0, TAU); ctx.fill();
  }
}
// Kept to the upper sky; drawFarSky compensates for the night grade.
function drawNightSky(ctx, night) {
  const t = atm.t;
  if (night < 0.05) return;
  const hy = horizonY();
  if (hy <= 6) return;
  ctx.fillStyle = PAL.cream;   // one fill colour, alpha per star: no colour strings built per frame
  for (const [x, y, ph, s] of stars) {
    ctx.globalAlpha = night * (0.5 + 0.5 * Math.sin(t * 0.8 + ph)) * 0.72;
    ctx.fillRect(x * cam.W, y * hy * 0.8, s * 1.4, s * 1.4);
  }
  ctx.globalAlpha = 1;
  const sunU = (S.day - 0.22) / 0.62;
  if (sunU > -0.05 && sunU < 1.05) return;
  const mu = ((S.day + 1 - 0.84) % 1) / 0.38;
  const mx = cam.W * (0.1 + mu * 0.8), my = hy * 0.22 + Math.abs(mu - 0.5) * hy * 0.4;
  const r = Math.max(5, hy * 0.055);
  A.drawGlow(ctx, mx, my, hy * 0.30, PAL.mist, 0.15 * night);
  A.drawGlow(ctx, mx, my, r * 2.4, PAL.cream, 0.14 * night);
  // crescent: outer half-disc plus an inner half-ellipse on the same side
  ctx.fillStyle = PAL.cream;
  ctx.beginPath();
  ctx.arc(mx, my, r, -Math.PI / 2, Math.PI / 2, true);
  ctx.ellipse(mx, my, r * 0.45, r, 0, Math.PI / 2, -Math.PI / 2, false);
  ctx.closePath(); ctx.fill();
}

// The night sky (stars, moon, aurora, the painterly "starry night") is the farthest layer of the world: it is drawn in
// the sky stage, behind clouds, hills and towers. Stars and the moon use a scratch layer lifted against the scene grade;
// the diffuse aurora is painted into the sky itself and takes the same grade as the landscape.
let farCv = null;
function drawFarSky(ctx, night, hy, gc, top) {
  if (night < 0.05 && !skyArtWanted()) return;
  if (!top && hy < 6) return;
  if (!top) {
    const frost = Rf.location() === 'tundra';
    const cosmetic = equipped('ambience') === 'aurora' ? 0.79 : 0;
    const gpu = 0.34 * smooth(clamp((tele.s.gpu - 0.24) / 0.66));
    const ambient = Math.max(cosmetic, gpu, frost ? 0.44 : 0);
    const display = frost ? auroraIntensity() : 0;
    const darkness = smooth(clamp((night - 0.22) / 0.58));
    const clearSky = 1 - 0.68 * smooth(clamp((S.weather.cloud - 0.28) / 0.72));
    const intensity = Math.max(ambient, display) * darkness * clearSky * Math.min(A.fx.glow, 1.12);
    drawAurora(ctx, cam.W, hy, atm.t, intensity);
  }
  const lum = (gc[0] * 0.3 + gc[1] * 0.55 + gc[2] * 0.15) / 255;
  const h = top ? Math.round(cam.H * 0.34) : Math.round(hy + 12);
  if (h < 16) return;
  const dpr = ctx.canvas.width / cam.W;
  farCv = farCv || document.createElement('canvas');
  const w = Math.round(cam.W * dpr), hh = Math.round(h * dpr);
  if (farCv.width !== w || farCv.height !== hh) { farCv.width = w; farCv.height = hh; }
  const g = farCv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, hh); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.save(); g.beginPath(); g.rect(0, 0, cam.W, h); g.clip();
  if (!top) drawNightSky(g, night);
  Life.drawNightLife(g, atm.t, night);
  drawSkyEventNight(g, atm.t, night, hy);
  g.restore();
  ctx.save();
  if (lum < 0.97) ctx.filter = `brightness(${Math.min(2.6, 1 / Math.max(0.3, lum)).toFixed(2)})`;
  ctx.drawImage(farCv, 0, 0, cam.W, h);
  ctx.restore();
}

// one multiply pass grades the whole opaque scene: night blue, dusk warmth, overcast grey
function gradeColor(night, dusk, cloud) {
  const c = [255, 255, 255];
  const mul = (rgb, t) => { for (let i = 0; i < 3; i++) c[i] *= 1 - t + (t * rgb[i]) / 255; };
  const n = theme.night;
  mul(n, night * n[3] * 0.81);
  mul([255, 205, 176], dusk * 0.36);
  mul([208, 214, 230], Math.max(0, cloud - 0.5) * 0.72);
  return c;
}

// ------------------------------------------------------------------ distant hills (side view)
const HILLS = [
  { par: 0.08, h: 0.94, col: 'hill1', amp: 0.42, f: 0.044, seed: 11, skyMix: 0.56, mist: 0.30 },
  { par: 0.18, h: 0.68, col: 'hill1', amp: 0.36, f: 0.058, seed: 1,  skyMix: 0.38, mist: 0.25 },
  { par: 0.34, h: 0.44, col: 'hill2', amp: 0.28, f: 0.088, seed: 2,  skyMix: 0.20, mist: 0.20 },
  { par: 0.56, h: 0.24, col: 'hill3', amp: 0.19, f: 0.135, seed: 3,  skyMix: 0.07, mist: 0.13 },
];
function drawHills(ctx) {
  const hy = horizonY();
  const span = cam.W;
  const dl = 0.84;
  const [skyTop, skyBot] = skyCols(S.day);
  const wc = isWatercolor();
  if (hy < -10) return hy;
  // Keep upper 40%+ of sky open for clouds, sun/moon, sky isles, and starry night
  if (IW) { const m = iwHills(ctx, skyTop, skyBot); Rf.drawProvince(ctx, cam.W, hy, true); return m; }
  const maxLift = Math.max(18, cam.k * 3.6);
  let minY = hy;
  HILLS.forEach((L, idx) => {
    const parOff = (cam.x - 50) * L.par + 50;
    const pts = [];
    for (let x = -14; x <= span + 14; x += 10) {
      const wx = (x - cam.anchorX) / cam.k + parOff;
      const n = noise1(wx * L.f, L.seed) * 0.64 + noise1(wx * L.f * 2.5, L.seed + 9) * 0.28 + noise1(wx * L.f * 4.8, L.seed + 19) * 0.08;
      const y = hy + 5 - (L.h + n * L.amp) * maxLift;
      pts.push([x, y]);
      if (y < minY) minY = y;
    }
    ctx.beginPath(); ctx.moveTo(-14, cam.H);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(span + 14, cam.H); ctx.closePath();
    // atmospheric perspective: distant ranges borrow cooler sky-horizon air, nearer ridges hold richer chroma
    let ridge = mixHex(PAL[L.col], PAL.haze, idx === 0 ? 0.36 : idx === 1 ? 0.22 : idx === 2 ? 0.09 : 0);
    ridge = mixHex(ridge, skyBot, L.skyMix * (wc ? 1.04 : 0.84));
    if (idx === 0) ridge = mixHex(ridge, skyTop, 0.22);
    const topY = hy - (L.h + L.amp) * maxLift;
    const g = ctx.createLinearGradient(0, topY, 0, hy + 8);
    g.addColorStop(0, ridge);
    g.addColorStop(0.65, mixHex(ridge, skyBot, (wc ? 0.44 : 0.36) * dl));
    g.addColorStop(1, mixHex(ridge, skyBot, (wc ? 0.70 : 0.58) * dl));
    ctx.fillStyle = g; ctx.fill();

    // Smooth mountain slope chiaroscuro: group continuous right-facing lee runs into one soft gradient wash
    ctx.save();
    ctx.clip();
    const shadeHue = mixHex(shade(ridge, 0.32), theme.shadeCol, 0.38);
    const sunRim = tint(mixHex(ridge, skyBot, 0.35), 0.24);
    const shadowAlpha = [0.09, 0.13, 0.17, 0.21][idx];
    let i = 1;
    while (i < pts.length) {
      if (pts[i][1] - pts[i - 1][1] > 0.22) {
        const start = i - 1;
        while (i < pts.length && pts[i][1] - pts[i - 1][1] > -0.15) i++;
        const end = i - 1;
        if (end - start >= 2) {
          const [sx, sy] = pts[start], [ex, ey] = pts[end];
          const drop = Math.max(18, hy + 10 - sy);
          const sg = ctx.createLinearGradient(sx, sy, ex + drop * 0.25, hy + 10);
          sg.addColorStop(0, alpha(shadeHue, shadowAlpha));
          sg.addColorStop(0.55, alpha(shadeHue, shadowAlpha * 0.55));
          sg.addColorStop(1, alpha(shadeHue, 0));
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          for (let k = start + 1; k <= end; k++) ctx.lineTo(pts[k][0], pts[k][1]);
          ctx.lineTo(ex + drop * 0.38, hy + 12);
          ctx.lineTo(sx + drop * 0.18, hy + 12);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        i++;
      }
    }
    // Soft warm sunlit shoulder highlight along left-facing rising slopes
    if (idx >= 1) {
      ctx.strokeStyle = alpha(sunRim, [0.14, 0.22, 0.26, 0.30][idx]);
      ctx.lineWidth = idx === 3 ? 2.4 : 1.8;
      ctx.lineCap = 'round';
      for (let k = 1; k < pts.length; k++) {
        if (pts[k][1] - pts[k - 1][1] < -0.25) {
          ctx.beginPath(); ctx.moveTo(pts[k - 1][0], pts[k - 1][1] + 0.9); ctx.lineTo(pts[k][0], pts[k][1] + 0.9); ctx.stroke();
        }
      }
    }
    ctx.restore();

    if (wc && idx >= 1) {
      ctx.save();
      ctx.strokeStyle = alpha(shade(ridge, 0.3), [0.05, 0.08, 0.12, 0.15][idx]);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.restore();
    }
    // soft inter-ridge valley mist veil separating each receding range
    const mTop = hy - (L.h * 0.55) * maxLift;
    const mg = ctx.createLinearGradient(0, mTop, 0, hy + 8);
    mg.addColorStop(0, alpha(skyBot, 0));
    mg.addColorStop(0.7, alpha(skyBot, L.mist * 0.72));
    mg.addColorStop(1, alpha(skyBot, L.mist));
    ctx.fillStyle = mg;
    ctx.fillRect(0, mTop, span, hy + 10 - mTop);
  });
  // Break the near ridge into copses, with sunlit upper crowns & soft shaded foot
  const unit = Math.max(2, cam.ks * 0.36);
  const parX = (cam.x - 50) * 0.8 + 50;
  const worldLeft = (0 - cam.anchorX) / cam.k + parX - 1;
  const worldRight = (cam.W - cam.anchorX) / cam.k + parX + 1;
  const i0 = Math.floor(worldLeft / 0.36), i1 = Math.ceil(worldRight / 0.36);
  const traceTreeline = (dy = 0) => {
    ctx.beginPath(); ctx.moveTo(-10, hy + 8);
    for (let i = i0; i <= i1; i++) {
      const wx = i * 0.36;
      const x = cam.anchorX + (wx - parX) * cam.k;
      const base = hy + 2 + noise1(i * 0.12, 4) * unit * 0.5 + dy;
      const crown = Math.max(0, noise1(i * 0.21, 7) + 0.35) * unit * (1.25 + Math.sin(i * 2.4) * 0.65);
      ctx.lineTo(x - unit * 0.5, base);
      ctx.quadraticCurveTo(x - unit * 0.22, base - crown * 0.85, x, base - crown);
      ctx.quadraticCurveTo(x + unit * 0.28, base - crown * 0.67, x + unit * 0.5, base);
    }
    ctx.lineTo(cam.W + 8, hy + 8); ctx.closePath();
  };
  const tg = ctx.createLinearGradient(0, hy - unit * 2.2, 0, hy + 8);
  tg.addColorStop(0, tint(mixHex(PAL.treeline, PAL.grassLight, 0.2), 0.14));
  tg.addColorStop(0.55, PAL.treeline);
  tg.addColorStop(1, mixHex(PAL.treeline, theme.shadeCol, 0.22));
  traceTreeline(0); ctx.fillStyle = tg; ctx.fill();
  Rf.drawProvince(ctx, cam.W, hy, true);
  return minY - 12;
}

// ------------------------------------------------------------------ world-space ground & overlook (LOD cached)
const WG_SIDE = { minX: -40, maxX: 144, minZ: -10.5, maxZ: 7.45 };
const WO_SIDE = OVERLOOK
  ? { minX: -40, maxX: 144, minZ: -21, maxZ: -6.9 }
  : { minX: -40, maxX: 144, minZ: -32, maxZ: -6.2 };
const WG_TOP = { minX: -18, maxX: 148, minZ: -20, maxZ: 20 };
const GROUND_LODS = [14, 22, 32];

function groundLodUnit() {
  const need = cam.ks * Math.min(2, cam.dpr || 1);
  for (const l of GROUND_LODS) if (l >= need) return l;
  return GROUND_LODS[GROUND_LODS.length - 1];
}

function buildWorldOverlook() {
  if (cam.view !== 'side') return;
  const gu = groundLodUnit();
  const depth = OVERLOOK ? cam.depthF : DEPTH_SIDE;
  const key = cam.view + '@' + gu + '|' + depth + '|' + (IW ? 'iw' : 'cl') + (CRAFT ? 'cr' : '') + '|' + PAL.grass + '|' + Rf.location() + '|' + season() + '|' + equipped('road');
  if (key === worldOverlookKey) return;
  worldOverlookKey = key;
  const W = Math.round((WO_SIDE.maxX - WO_SIDE.minX) * gu);
  const H = Math.round((WO_SIDE.maxZ - WO_SIDE.minZ) * depth * gu);
  worldOverlook = worldOverlook || document.createElement('canvas');
  worldOverlook.width = Math.max(1, W);
  worldOverlook.height = Math.max(1, H);
  const tg = worldOverlook.getContext('2d');
  tg.setTransform(1, 0, 0, 1, 0, 0);
  tg.clearRect(0, 0, W, H);
  const res = paintWorldOverlook(tg, { ...WO_SIDE, u: gu, depth });
  worldOverlookBottom = res.bottomCol;
  if (IW) (CRAFT ? craftFramingWorld : iwFramingWorld)(tg, res.mapX, res.mapZ, gu, res.trailZ);
}

function drawWorldOverlook(ctx) {
  if (cam.view !== 'side') return;
  buildWorldOverlook();
  if (!worldOverlook) return;
  const bottom = drawSideTerrain(ctx, worldOverlook, WO_SIDE);
  if (bottom < cam.H && worldOverlookBottom) {
    ctx.fillStyle = worldOverlookBottom;
    ctx.fillRect(0, Math.max(0, bottom - 1), cam.W, cam.H - Math.max(0, bottom - 1) + 2);
  }
}

// The cached flat ground and the overlook use the same affine ground transform
// as sprites and hit targets. Reframing never repaints either map.
function drawSideTerrain(ctx, canvas, bounds) {
  const [x, y] = Pc(bounds.minX, bounds.maxZ);
  const w = (bounds.maxX - bounds.minX) * cam.k;
  const h = (bounds.maxZ - bounds.minZ) * cam.k * cam.depthF;
  if (y + h > 0 && y < cam.H) {
    const shear = -cam.pitch / cam.depthF;
    const left = Math.min(0, -x, -x - shear * h);
    const right = Math.max(w, cam.W - x, cam.W - x - shear * h);
    ctx.save();
    ctx.transform(1, 0, shear, 1, x, y);
    ctx.drawImage(canvas, 0, 0, w, h);
    if (left < 0) ctx.drawImage(canvas, 0, 0, 2, canvas.height, left, 0, 1 - left, h);
    if (right > w) ctx.drawImage(canvas, canvas.width - 2, 0, 2, canvas.height, w - 1, 0, right - w + 1, h);
    ctx.restore();
  }
  return y + h;
}

function buildWorldGround() {
  const gu = groundLodUnit();
  const key = cam.view + '@' + gu + '|' + (isWatercolor() ? 'wc' : 'cl') + (IW ? 'iw' : '') + '|' + PAL.grass + '|' + Rf.location() + '|' + season() + '|' + equipped('road') + '|' + layoutVersion();
  if (worldGroundKey === key) return;
  worldGroundKey = key;
  worldGround = worldGround || document.createElement('canvas');
  const r = mulberry(7);
  const [skyTop, skyBot] = skyCols(S.day);

  if (cam.view === 'side') {
    const { minX, maxX, minZ, maxZ } = WG_SIDE;
    const W = Math.round((maxX - minX) * gu);
    const H = Math.round((maxZ - minZ) * DEPTH_SIDE * gu);
    worldGround.width = Math.max(1, W); worldGround.height = Math.max(1, H);
    const g = worldGround.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    const Pg = (wx, wz) => [(wx - minX) * gu, (maxZ - wz) * DEPTH_SIDE * gu];
    const farCol = mixHex(PAL.groundFar, skyBot, 0.34);
    if (IW) {
      iwGroundSide(g, skyBot, { y0: 0, w: W, h: H });
    } else {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, farCol);
      gr.addColorStop(0.24, mixHex(PAL.groundFar, PAL.grass, 0.45));
      gr.addColorStop(0.56, mixHex(PAL.grass, PAL.grassLight, 0.22));
      gr.addColorStop(0.84, mixHex(PAL.grass, PAL.grass2, 0.36));
      gr.addColorStop(1, PAL.groundNear);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      // rolling terrain light-and-shadow swells anchored in world coordinates
      const swells = [
        [24, 0.5, 34, 4.2, tint(PAL.grassLight, 0.24), 0.22],
        [8, 0.2, 20, 3.6, tint(PAL.wheat, 0.18), 0.14],
        [58, -1.2, 32, 3.8, mixHex(PAL.grass2, PAL.grass3, 0.35), 0.13],
        [88, 0.6, 28, 4.6, mixHex(PAL.grass3, theme.shadeCol, 0.26), 0.16],
        [44, 5.2, 42, 2.5, mixHex(PAL.treeline, theme.shadeCol, 0.22), 0.14],
      ];
      for (const [wx, wz, rx, rz, col, a] of swells) {
        const [cx, cy] = Pg(wx, wz);
        const rxPx = rx * gu, ryPx = rz * DEPTH_SIDE * gu;
        const rg = g.createRadialGradient(cx, cy, 2, cx, cy, Math.max(rxPx, ryPx));
        rg.addColorStop(0, alpha(col, a));
        rg.addColorStop(0.65, alpha(col, a * 0.4));
        rg.addColorStop(1, alpha(col, 0));
        g.save(); g.translate(cx, cy); g.scale(1, ryPx / Math.max(1, rxPx));
        g.fillStyle = rg; g.beginPath(); g.arc(0, 0, rxPx, 0, TAU); g.fill(); g.restore();
      }
      wcGroundWashes(g, r, W, H, 0, PAL.grass, PAL.grassLight, Math.max(24, Math.round(W / 55)));
      const n = (W * H) / 90;
      for (let i = 0; i < n; i++) {
        const y = Math.pow(r(), 0.8) * H, dep = y / Math.max(1, H);
        g.fillStyle = alpha(r() < 0.5 ? PAL.grass3 : PAL.grassLight, (0.09 + r() * 0.12) * (0.45 + dep * 0.75));
        g.beginPath(); g.ellipse(r() * W, y, (2 + r() * 6) * (0.35 + dep * 0.85), (0.8 + r()) * (0.35 + dep * 0.85), 0, 0, TAU); g.fill();
      }
      g.strokeStyle = alpha(PAL.grass3, 0.46); g.lineWidth = 1;
      for (let i = 0; i < W / 5; i++) {
        const x = r() * W, y = 10 + r() * Math.max(1, H - 10), dep = y / Math.max(1, H);
        const h = (1.6 + r() * 3.8) * (0.45 + dep * 0.85);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1, y - h); g.moveTo(x, y); g.lineTo(x + 1.5, y - h * 0.8); g.stroke();
      }
    }
    const roadOpts = { P: Pg, k: gu, kz: gu, ks: gu, depthF: DEPTH_SIDE, isTop: false };
    drawSecondaryPaths(g, Pg, gu);
    drawRoad(g, roadOpts);
    worldGroundCols = { top: farCol, bot: PAL.groundNear };
  } else {
    const { minX, maxX, minZ, maxZ } = WG_TOP;
    const W = Math.round((maxZ - minZ) * gu);
    const H = Math.round((maxX - minX) * DEPTH_TOP * gu);
    worldGround.width = Math.max(1, W); worldGround.height = Math.max(1, H);
    const g = worldGround.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    const Pg = (wx, wz) => [(wz - minZ) * gu, (maxX - wx) * DEPTH_TOP * gu];
    const head = Pg(101, 0)[1], yGate = Pg(GATE_X, 0)[1];
    const warm = mixHex(PAL.grass, PAL.wheat, 0.22);
    const cool = mixHex(PAL.grass, PAL.grass3, 0.32);
    const farLand = mixHex(PAL.groundFar, skyBot, 0.46);
    const farSky = mixHex(skyBot, skyTop, 0.32);
    const botCol = mixHex(warm, PAL.grassLight, 0.24);
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, farSky);
    gr.addColorStop(clamp((head * 0.52) / H), mixHex(farLand, skyBot, 0.55));
    gr.addColorStop(clamp((head * 1.08) / H), mixHex(cool, farLand, 0.48));
    gr.addColorStop(clamp((yGate - 28) / H), cool);
    gr.addColorStop(clamp((yGate + 28) / H), warm);
    gr.addColorStop(1, botCol);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);

    // receding layered foothills above the Rift anchored in world x > 101
    const topRidges = [
      { yFrac: 0.34, amp: 0.14, col: mixHex(PAL.hill1, skyBot, 0.62), mist: 0.36, seed: 41 },
      { yFrac: 0.58, amp: 0.16, col: mixHex(PAL.hill2, skyBot, 0.38), mist: 0.26, seed: 51 },
      { yFrac: 0.82, amp: 0.15, col: mixHex(PAL.hill3, PAL.haze, 0.22), mist: 0.18, seed: 61 },
    ];
    for (let li = 0; li < topRidges.length; li++) {
      const L = topRidges[li], pts = [];
      for (let n = 0; n <= 36; n++) {
        const u = n / 36;
        const crest = head * (L.yFrac + noise1(u * 4.4, L.seed) * L.amp + Math.sin(u * Math.PI) * -0.08);
        pts.push([W * u, crest]);
      }
      g.beginPath(); g.moveTo(0, head * 1.18);
      for (const [x, y] of pts) g.lineTo(x, y);
      g.lineTo(W, head * 1.18); g.closePath();
      const rg = g.createLinearGradient(0, head * (L.yFrac - 0.18), 0, head * 1.15);
      rg.addColorStop(0, L.col);
      rg.addColorStop(0.65, mixHex(L.col, skyBot, 0.34));
      rg.addColorStop(1, alpha(mixHex(L.col, cool, 0.5), 0));
      g.fillStyle = rg; g.fill();
      g.strokeStyle = alpha(tint(L.col, 0.3), 0.28); g.lineWidth = 1.4;
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      const mg = g.createLinearGradient(0, head * (L.yFrac - 0.06), 0, head * (L.yFrac + 0.28));
      mg.addColorStop(0, alpha(skyBot, 0)); mg.addColorStop(0.55, alpha(skyBot, L.mist)); mg.addColorStop(1, alpha(skyBot, 0));
      g.fillStyle = mg; g.fillRect(0, head * (L.yFrac - 0.06), W, head * 0.34);
    }

    const vCx = Pg(28, 0)[0], vCy = lerp(yGate, Pg(4, 0)[1], 0.5);
    const vgGlow = g.createRadialGradient(vCx, vCy, 4, vCx, vCy, 22 * gu);
    vgGlow.addColorStop(0, alpha(tint(PAL.grassLight, 0.24), 0.22));
    vgGlow.addColorStop(1, alpha(PAL.grassLight, 0));
    g.fillStyle = vgGlow; g.fillRect(0, yGate, W, H - yGate);

    const loc = Rf.location(), farEdge = W;
    const onLand = (sx, sy) => {
      if (sy <= head * 0.88) return false;
      if (loc === 'vale') return true;
      const wx = maxX - sy / (DEPTH_TOP * gu);
      const wz = minZ + sx / gu;
      const margin = loc === 'coast' ? 0.55 : 0.15;
      return wz < topShoreZ(wx) - margin;
    };
    wcGroundWashes(g, r, W, H, head * 0.85, warm, cool, Math.max(24, Math.round((W * H) / 14000)), onLand);
    for (let i = 0; i < (W * H) / 70; i++) {
      const sx = r() * W, sy = head * 0.85 + r() * (H - head * 0.85);
      if (!onLand(sx, sy)) continue;
      const dep = clamp((sy - head * 0.85) / Math.max(1, H - head * 0.85));
      g.fillStyle = alpha(r() < 0.5 ? PAL.grass3 : PAL.grassLight, (0.07 + r() * 0.11) * (0.35 + dep * 0.75));
      g.beginPath(); g.ellipse(sx, sy, (1.6 + r() * 6) * (0.45 + dep * 0.7), (0.8 + r() * 2.6) * (0.45 + dep * 0.7), r() * 3, 0, TAU); g.fill();
    }
    g.strokeStyle = alpha(PAL.grass3, 0.42); g.lineWidth = 1;
    for (let i = 0; i < (W * H) / 420; i++) {
      const sx = r() * W, sy = head * 0.92 + r() * (H - head * 0.92);
      if (!onLand(sx, sy)) continue;
      const dep = clamp((sy - head * 0.92) / Math.max(1, H - head * 0.92));
      const h = (1.6 + r() * 2.8) * (0.45 + dep * 0.75);
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - 1, sy - h); g.moveTo(sx, sy); g.lineTo(sx + 1.5, sy - h * 0.8); g.stroke();
    }
    if (IW) iwGroundTopMarks(g, head, onLand, { w: W, h: H });
    const traceBand = (dz) => {
      g.beginPath();
      for (let wx = minX - 4; wx <= maxX; wx += 3) {
        const q = Pg(wx, topShoreZ(wx) + dz);
        wx === minX - 4 ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]);
      }
      g.lineTo(farEdge, -4); g.lineTo(farEdge, H); g.closePath();
    };
    if (loc === 'coast') {
      traceBand(-0.7); g.fillStyle = mixHex(PAL.road, PAL.wheat, 0.28); g.fill();
      traceBand(-0.12); g.fillStyle = mixHex(PAL.road2, PAL.dirt, 0.35); g.fill();
      const s0 = Pg(50, topShoreZ(50))[0];
      const wg = g.createLinearGradient(s0, 0, farEdge, 0);
      wg.addColorStop(0, PAL.water); wg.addColorStop(0.55, mixHex(PAL.water, PAL.waterDeep, 0.65)); wg.addColorStop(1, PAL.waterDeep);
      traceBand(0.0); g.fillStyle = wg; g.fill();
    } else if (loc === 'dune') {
      traceBand(-0.5); g.fillStyle = mixHex(PAL.wheat, PAL.road, 0.45); g.fill();
      const s0 = Pg(50, topShoreZ(50))[0];
      const dg = g.createLinearGradient(s0, 0, farEdge, 0);
      dg.addColorStop(0, mixHex(PAL.hill2, PAL.wheat, 0.42)); dg.addColorStop(1, PAL.hill2);
      traceBand(0.2); g.fillStyle = dg; g.fill();
      g.save(); traceBand(-0.2); g.clip();
      g.strokeStyle = alpha(PAL.wood, 0.22); g.lineWidth = 1.2;
      for (let y = 6; y < H; y += 11) {
        const sx = Pg(50, topShoreZ(50) - 0.1)[0];
        g.beginPath(); g.moveTo(sx, y); g.quadraticCurveTo((sx + farEdge) / 2, y + 5 * Math.sin(y * 0.06), farEdge, y + 2); g.stroke();
      }
      g.restore();
    } else if (loc === 'tundra') {
      traceBand(-0.45); g.fillStyle = '#e5edf3'; g.fill();
      const s0 = Pg(50, topShoreZ(50))[0];
      const tg = g.createLinearGradient(s0, 0, farEdge, 0);
      tg.addColorStop(0, '#d2e1ec'); tg.addColorStop(1, '#aec4d7');
      traceBand(0.15); g.fillStyle = tg; g.fill();
      g.save(); traceBand(0.15); g.clip();
      g.strokeStyle = alpha('#ffffff', 0.42); g.lineWidth = 1;
      for (let y = 10; y < H; y += 16) {
        const sx = Pg(50, topShoreZ(50) + 0.2)[0];
        g.beginPath(); g.moveTo(sx, y); g.lineTo(lerp(sx, farEdge, 0.65), y + 4 * Math.sin(y * 0.09)); g.lineTo(farEdge, y + 1); g.stroke();
      }
      g.restore();
    } else {
      const s0 = Pg(50, 5.1)[0];
      const vg = g.createLinearGradient(s0, 0, farEdge, 0);
      vg.addColorStop(0, alpha(PAL.forest, 0)); vg.addColorStop(0.35, alpha(PAL.forest, 0.10)); vg.addColorStop(1, alpha(mixHex(PAL.forest, PAL.pineDark, 0.35), 0.18));
      g.fillStyle = vg; g.fillRect(Math.min(s0, farEdge), head * 0.8, Math.abs(farEdge - s0), H - head * 0.8);
    }
    const valleyW = 20 * gu, valleyPad = (W - valleyW) / 2;
    g.save(); g.translate(valleyPad, 0);
    paintValleySides(g, loc, { w: valleyW, h: H, head });
    g.restore();
    const roadOpts = { P: Pg, k: gu * DEPTH_TOP, kz: gu, ks: gu, depthF: DEPTH_TOP, isTop: true };
    drawSecondaryPaths(g, Pg, gu);
    drawRoad(g, roadOpts);
    worldGroundCols = { top: farSky, bot: botCol };
  }
}

function drawWorldGround(ctx) {
  buildWorldGround();
  if (!worldGround) return;
  if (cam.view === 'side') {
    drawSideTerrain(ctx, worldGround, WG_SIDE);
  } else {
    const p0 = Pc(WG_TOP.maxX, WG_TOP.minZ, 0), p1 = P(WG_TOP.minX, WG_TOP.maxZ, 0);
    const dx = Math.min(p0[0], p1[0]), dw = Math.abs(p1[0] - p0[0]);
    const dy = p0[1], dh = p1[1] - dy;
    if (dy > 0 && worldGroundCols) { ctx.fillStyle = worldGroundCols.top; ctx.fillRect(0, 0, cam.W, dy + 1); }
    if (dy + dh < cam.H && worldGroundCols) { ctx.fillStyle = worldGroundCols.bot; ctx.fillRect(0, dy + dh - 1, cam.W, cam.H - (dy + dh) + 2); }
    ctx.save();
    if (cam.mirror) {
      ctx.translate(p0[0], p0[1]); ctx.scale(-1, 1);
      ctx.drawImage(worldGround, 0, 0, dw, dh);
    } else {
      ctx.drawImage(worldGround, dx, dy, dw, dh);
    }
    ctx.restore();
    if (dx > 0) {
      const sx = cam.mirror ? worldGround.width - 2 : 0;
      ctx.drawImage(worldGround, sx, 0, 2, worldGround.height, 0, dy, dx + 1, dh);
    }
    if (dx + dw < cam.W) {
      const sx = cam.mirror ? 0 : worldGround.width - 2;
      ctx.drawImage(worldGround, sx, 0, 2, worldGround.height, dx + dw - 1, dy, cam.W - (dx + dw) + 1, dh);
    }
  }
}
function mapTreeType(t) {
  const c = equipped('tree');
  if (c === 'default' || t === 'pine') return t;
  if (c === 'sakura') return 'blossom';
  return c;
}
function drawDecorStatic(ctx, o) {
  const p = Pc(o.x, o.z, 0);
  const sc = sceneryScale(o.x, o.z);
  if (o.kind === 'tree') {
    const tt = mapTreeType(o.type);
    const tr = A.trunkSprite(tt, o.size, o.seed), cn = A.canopySprite(tt, o.size, o.seed);
    ctx.save();
    ctx.translate(p[0], p[1]); ctx.scale(sc, sc * (cam.view === 'top' ? 0.56 : 0.31));
    A.drawGlowPlain(ctx, cam.ks * o.size * 0.45, 0, cam.ks * o.size * 1.55, PAL.ink, 0.26);
    ctx.restore();
    A.blit(ctx, tr, p[0], p[1], sc); A.blit(ctx, cn, p[0], p[1] - tr.meta.h * cam.ks * sc + 2, sc);
  } else if (o.kind === 'bush') A.blit(ctx, A.bushSprite(o.seed, o.col), p[0], p[1], sc);
  else if (o.kind === 'rock') A.blit(ctx, A.rockSprite(o.seed, o.s), p[0], p[1], sc);
  else if (o.kind === 'flowers') A.blit(ctx, A.flowerSprite(o.seed), p[0], p[1], sc);
}
function bakeDecor(ctx, layer) {
  const list = decor.filter((o) => !o.hide && staticLayer(o) === layer).sort((a, b) => depthKey(a.x, a.z) - depthKey(b.x, b.z));
  const top = cam.view === 'top';
  for (const o of list) {
    // seen from above, stones and shrubs recede so buildings and the road lead the eye
    ctx.globalAlpha = top && (o.kind === 'rock' || o.kind === 'bush') ? 0.55 : 1;
    drawDecorStatic(ctx, o);
  }
  ctx.globalAlpha = 1;
}
// the companion chosen in the Atelier: a stroll with pauses, drawn from time alone, over the foreground so it is never lost behind a tree
function drawCompanionLayer(ctx, t, night) {
  const comp = equipped('companion');
  if (comp === 'none' || cam.showcase && cam.view !== 'side') return;
  let cp = companionPose(comp, t);
  if (!cp || !onScreenX(cp.x, 3)) return;
  const cz = cp.pond ? POND.z + Math.sin(t * 0.4) * 0.4 : roadZ(cp.x) - 4.6;
  const q = Pc(cp.x, cz, cp.air ? cp.air + cp.bob * 0.25 : 0), u = cam.ks * cp.size * COMPANION_U * (cam.view === 'top' && !REPOSED.has(comp) ? 0.8 : 1);   // re-posed painters foreshorten themselves
  // resting, it turns to look at a visitor nearby
  const vg = !cp.moving && Gs.currentGuest();
  if (vg && Math.abs(vg.x - cp.x) < 8) cp = { ...cp, dir: vg.x >= cp.x ? 1 : -1 };
  ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.translate(q[0], q[1]); ctx.scale(cp.dir, 1);
  drawCompanion(ctx, comp, u, t, { moving: cp.moving, night, top: cam.view === 'top', hopping: comp === 'parrot' && Math.sin(t * 0.37) > 0.8 });
  ctx.restore();
  if (comp === 'lanternSprite' || comp === 'foxKit') light(q[0] - cp.dir * (comp === 'foxKit' ? u * 0.72 : 0), q[1] - u * (comp === 'foxKit' ? 0.45 : 0.2), u * 2.4, PAL.emberHot, 0.25 + night * 0.7);
  hit(q[0] - u * 0.6, q[1] - u * 1.0, q[0] + u * 0.6, q[1] + 2, 'info', 'companion', tr('cos.companion.' + comp));
}
// (world ground and overlook are baked in buildWorldGround / drawWorldOverlook)

function groundPoly(ctx, pts, Pg = P) {
  ctx.beginPath();
  pts.forEach(([x, z], i) => { const p = Pg(x, z, 0); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
  ctx.closePath();
}

function drawPathRibbon(ctx, pts, halfW, col, vergeCol, Pg) {
  const left = [], right = [];
  const inL = [], inR = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    left.push([pts[i][0] + nx * halfW, pts[i][1] + nz * halfW]);
    right.push([pts[i][0] - nx * halfW, pts[i][1] - nz * halfW]);
    inL.push([pts[i][0] + nx * halfW * 0.72, pts[i][1] + nz * halfW * 0.72]);
    inR.push([pts[i][0] - nx * halfW * 0.72, pts[i][1] - nz * halfW * 0.72]);
  }
  groundPoly(ctx, left.concat(right.reverse()), Pg);
  ctx.fillStyle = vergeCol; ctx.fill();
  groundPoly(ctx, inL.concat(inR.reverse()), Pg);
  ctx.fillStyle = col; ctx.fill();
}

function drawSecondaryPaths(ctx, Pg, gu) {
  const pathCol = mixHex(PAL.road, PAL.grass2, 0.24);
  const vergeCol = alpha(mixHex(PAL.grass3, PAL.dirt, 0.45), 0.34);
  const spur = (x0, z0, x1, z1, bend = 0.4, hw = 0.34) => {
    const cx = lerp(x0, x1, 0.5) + bend, cz = lerp(z0, z1, 0.5);
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8, inv = 1 - u;
      pts.push([inv * inv * x0 + 2 * inv * u * cx + u * u * x1, inv * inv * z0 + 2 * inv * u * cz + u * u * z1]);
    }
    drawPathRibbon(ctx, pts, hw, pathCol, vergeCol, Pg);
  };
  spur(6.2, roadZ(6.2), POND.x + 1.0, POND.z + 1.0, 0.6, 0.30);
  const well = siteAt('well');
  spur(well.x - 0.5, roadZ(well.x - 0.5), well.x, well.z, -0.4, 0.36);
  const barn = siteAt('barn');
  spur(barn.x - 1.4, roadZ(barn.x - 1.4), barn.x - 0.3, barn.z + 0.9, 0.4, 0.32);
  const f1 = SITES.field1, f2 = SITES.field2;
  spur(f1.x0 + 2.5, roadZ(f1.x0 + 2.5), f1.x0 + 2.5, f1.z1 - 0.3, -0.3, 0.28);
  spur(f2.x0 + 2.5, roadZ(f2.x0 + 2.5), f2.x0 + 2.5, f2.z1 - 0.3, 0.3, 0.28);
  for (const k of ['granary', 'mill', 'forge']) {
    const s = siteAt(k);
    spur(s.x, roadZ(s.x), s.x, s.z + (s.z < 0 ? 0.8 : -0.8), 0.25, 0.30);
  }
  const mh = mineHome();
  spur(mh.x - 1.2, roadZ(mh.x - 1.2), mh.x - 0.2, mh.z + 0.6, 0.3, 0.30);
  if (VALLEY) {
    // Market, farm and mine have their own gathering spaces connected to the
    // highway. These are painted ground accents anchored to the existing sites.
    const mill = siteAt('mill'), mine = siteAt('mine');
    const plaza = (x, z, rx, rz, seed) => {
      const rng = mulberry(seed), points = [];
      for (let i = 0; i < 16; i++) {
        const a = i * TAU / 16, r = 0.9 + rng() * 0.14;
        points.push([x + Math.cos(a) * rx * r, z + Math.sin(a) * rz * r]);
      }
      groundPoly(ctx, points, Pg);
      ctx.fillStyle = alpha(pathCol, 0.78); ctx.fill();
      ctx.lineWidth = gu * 0.075; ctx.strokeStyle = vergeCol; ctx.stroke();
      // A broken ring of offset, flat stones leaves the centre open for work.
      for (let i = 0; i < points.length; i++) {
        const [x0, z0] = points[i];
        const px = lerp(x, x0, 0.84), pz = lerp(z, z0, 0.84);
        const w = 0.10 + rng() * 0.14, d = 0.06 + rng() * 0.11;
        groundPoly(ctx, [[px - w, pz - d], [px + w * 0.8, pz - d], [px + w, pz + d], [px - w * 0.7, pz + d]], Pg);
        ctx.fillStyle = alpha(i % 3 === 0 ? PAL.stone2 : PAL.stone, 0.52);
        ctx.fill();
      }
    };
    spur(4.2, roadZ(4.2), CORE_X, coreZ() - 0.35, 0.2, 0.8);
    spur(22.0, roadZ(22), barn.x + 0.5, barn.z + 0.2, -0.18, 0.32);
    spur(mine.x - 1.55, roadZ(mine.x - 1.55), mine.x - 0.38, mine.z - 0.95, 0.5, 0.40);
    spur(93.4, roadZ(93.4), RIFT_X - 0.4, roadZ(RIFT_X) + 0.7, 0.32, 0.45);
    for (const x of OVERLOOK_CONNECTIONS) spur(x + 1.5, roadZ(x + 1.5), x, overlookRidgeZ(x) - 0.1, 0.64, 0.43);
    const loc = Rf.location(), localLandmark = { coast: 'dock', dune: 'arch', tundra: 'igloo' }[loc];
    const local = localLandmark && Rf.propSpot(loc, localLandmark);
    if (local) spur(local.x + 1.15, roadZ(local.x + 1.15), local.x + 0.85, local.z - 0.18, 0.74, 0.34);
    plaza(well.x, well.z + 0.16, 2.15, 1.25, 42);
    plaza(barn.x, barn.z + 0.55, 2.17, 1.1, 177);
    plaza(mill.x, mill.z - 0.8, 1.65, 1.04, 321);
    plaza(mine.x - 0.45, mine.z - 1.12, 1.8, 1.12, 14);
    plaza(RIFT_X - 0.5, roadZ(RIFT_X) + 0.65, 2.7, 1.22, 239);
  }
}

const pebbles = (() => { const r = mulberry(5); const a = []; for (let i = 0; i < 140; i++) a.push([5 + r() * 90, (r() - 0.5) * 1.6, r()]); return a; })();
function drawRoad(ctx, opts = null) {
  const Pg = opts?.P || P;
  const ks = opts?.ks || cam.ks;
  const kk = opts?.k || cam.k;
  const kz = opts?.kz || cam.kz;
  const df = opts?.depthF || cam.depthF;
  const top = opts ? !!opts.isTop : cam.view === 'top';
  const rd = equipped('road');
  const rw = top ? Math.min(0.95, 1.12 * ks / Math.max(1, kz)) : 0.95;
  const pts = [], pts2 = [];
  for (let x = 3; x <= 95; x += 1.5) { pts.push([x, roadZ(x) + rw]); pts2.push([x, roadZ(x) - rw]); }
  const poly = pts.concat(pts2.reverse());
  // soft trodden verge shadow grounding the road into the turf
  if (rd !== 'stepping') {
    const vPts = [], vPts2 = [];
    for (let x = 3; x <= 95; x += 1.5) { vPts.push([x, roadZ(x) + rw * 1.24]); vPts2.push([x, roadZ(x) - rw * 1.24]); }
    groundPoly(ctx, vPts.concat(vPts2.reverse()), Pg);
    ctx.fillStyle = alpha(mixHex(PAL.grass3, PAL.dirt, 0.55), 0.28); ctx.fill();
  }
  groundPoly(ctx, poly, Pg);
  const roadCol = rd === 'cobble' ? mixHex(PAL.stone, PAL.road, 0.45)
    : rd === 'brick' ? mixHex(PAL.coral, PAL.road2, 0.52)
      : rd === 'stepping' ? alpha(mixHex(PAL.grass, PAL.road, 0.3), 0.72)
        : rd === 'petalLane' ? mixHex(PAL.road, PAL.blossom || PAL.rose, 0.24)
          : rd === 'mosaic' ? mixHex(PAL.road, '#e7c9a4', 0.5)
            : rd === 'moonstone' ? mixHex(PAL.stone, '#cfd8ef', 0.55)
              : rd === 'goldDust' ? mixHex(PAL.road, '#efd6a0', 0.55)
                : rd === 'starpath' ? mixHex('#5b648f', PAL.stone, 0.35)
                  : PAL.road;
  if (!top && rd !== 'stepping') {
    const rTop = Pg(50, rw, 0)[1], rBot = Pg(50, -rw, 0)[1];
    const rg = ctx.createLinearGradient(0, rTop, 0, rBot);
    rg.addColorStop(0, mixHex(roadCol, PAL.road2, 0.35));
    rg.addColorStop(0.42, tint(roadCol, 0.14));
    rg.addColorStop(0.76, roadCol);
    rg.addColorStop(1, mixHex(roadCol, PAL.road2, 0.42));
    ctx.fillStyle = rg;
  } else if (top && rd !== 'stepping') {
    const y0 = Pg(3, roadZ(3), 0)[1], y1 = Pg(95, roadZ(95), 0)[1];
    const rg = ctx.createLinearGradient(0, y0, 0, y1);
    rg.addColorStop(0, tint(roadCol, 0.12));
    rg.addColorStop(0.55, roadCol);
    rg.addColorStop(1, mixHex(roadCol, PAL.haze, 0.32));
    ctx.fillStyle = rg;
  } else {
    ctx.fillStyle = roadCol;
  }
  ctx.fill();
  if (top) { ctx.strokeStyle = alpha(mixHex(PAL.road2, theme.shadeCol, 0.35), 0.55); ctx.lineWidth = 1.4; }
  else { ctx.strokeStyle = alpha(mixHex(PAL.road2, theme.shadeCol, 0.26), 0.45); ctx.lineWidth = Math.max(1.1, ks * 0.08); }
  if (rd !== 'stepping') ctx.stroke();
  cobbleRoad(ctx, () => groundPoly(ctx, poly, Pg), opts);
  if (rd === 'cobble' || rd === 'brick') {
    ctx.save(); groundPoly(ctx, poly, Pg); ctx.clip();
    for (let x = 4; x < 95; x += rd === 'brick' ? 1.1 : 1.5) {
      for (const sgn of [-0.45, 0, 0.45]) {
        const q = Pg(x + (sgn === 0 ? 0.55 : 0), roadZ(x) + sgn * rw * 0.75, 0);
        ctx.fillStyle = alpha(rd === 'brick' ? PAL.wood : PAL.cream, 0.28 + ((x + sgn) % 2 ? 0.1 : 0));
        ctx.beginPath(); ctx.ellipse(q[0], q[1], Math.max(2, ks * 0.24), Math.max(1.2, ks * 0.11), rd === 'brick' && sgn ? sgn * 0.4 : 0, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  } else if (rd === 'stepping') {
    for (let x = 4; x < 95; x += 2.1) {
      const q = Pg(x, roadZ(x) + Math.sin(x * 1.4) * rw * 0.36, 0);
      ctx.fillStyle = mixHex(PAL.stone, PAL.cream, ((x * 7) | 0) % 3 * 0.12);
      ctx.beginPath(); ctx.ellipse(q[0], q[1], Math.max(3, ks * 0.42), Math.max(2, ks * 0.22), Math.sin(x) * 0.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = alpha(PAL.moss, 0.4); ctx.lineWidth = 1; ctx.stroke();
    }
  } else if (rd === 'petalLane') {
    for (let i = 0; i < 60; i++) {
      const x = 4 + (i * 1.52) % 90, z = Math.sin(i * 4.1) * rw * 0.7;
      const q = Pg(x, roadZ(x) + z, 0);
      ctx.fillStyle = alpha(i % 2 ? (PAL.blossom || PAL.rose) : PAL.cream, 0.72);
      ctx.beginPath(); ctx.ellipse(q[0], q[1], Math.max(1.4, ks * 0.11), Math.max(0.9, ks * 0.06), i, 0, TAU); ctx.fill();
    }
  }
  if (rd === 'mosaic' || rd === 'moonstone' || rd === 'goldDust' || rd === 'starpath') {
    ctx.save(); groundPoly(ctx, poly, Pg); ctx.clip();
    const tiles = ['#6aa6b0', '#e49bb0', '#f2e2c4', '#d1a05a'];
    for (let x = 4; x < 95; x += rd === 'moonstone' ? 2.2 : rd === 'mosaic' ? 0.9 : 1.1) {
      const rows = rd === 'moonstone' ? [-0.4, 0.4] : [-0.62, -0.31, 0, 0.31, 0.62];
      rows.forEach((sgn, ri) => {
        const q = Pg(x + (ri % 2) * 0.45, roadZ(x) + sgn * rw * 0.9, 0), k = (((x * 7 + ri * 3) | 0) % 4 + 4) % 4;
        if (rd === 'mosaic') {
          ctx.fillStyle = alpha(tiles[k], 0.62); ctx.beginPath(); ctx.ellipse(q[0], q[1], Math.max(1.6, ks * 0.2), Math.max(1, ks * 0.095), 0, 0, TAU); ctx.fill();
        } else if (rd === 'moonstone') {
          ctx.fillStyle = alpha(mixHex('#dde6fb', '#aebfe6', k / 4), 0.8); ctx.beginPath(); ctx.ellipse(q[0], q[1], Math.max(3, ks * 0.62), Math.max(1.6, ks * 0.24), 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = alpha('#8fa2cf', 0.6); ctx.lineWidth = 1; ctx.stroke();
        } else if (rd === 'starpath') {
          ctx.fillStyle = alpha(k === 0 ? '#fff0a8' : '#b7c4eb', k === 0 ? 0.9 : 0.45);
          ctx.beginPath(); ctx.arc(q[0], q[1], k === 0 ? 1.8 : 1.1, 0, TAU); ctx.fill();
        } else {
          ctx.fillStyle = alpha(k % 2 ? '#fff0b8' : '#d1a05a', 0.7); ctx.fillRect(q[0], q[1], 1.4 + (k % 3) * 0.5, 1.2);
        }
      });
    }
    ctx.restore();
  }
  // wheel ruts + pebbles
  if (rd !== 'stepping') {
    ctx.strokeStyle = alpha(PAL.road2, 0.55); ctx.lineWidth = Math.max(1, ks * 0.05);
    for (const off of [-rw * 0.37, rw * 0.37]) {
      ctx.beginPath();
      for (let x = 3; x <= 95; x += 2) { const p = Pg(x, roadZ(x) + off, 0); x === 3 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
      ctx.stroke();
    }
  }
  const rs = rw / 0.95;
  for (const [x, z, s] of pebbles) {
    const p = Pg(x, roadZ(x) + z * rs, 0);
    ctx.fillStyle = s < 0.5 ? alpha(PAL.road2, 0.8) : alpha(PAL.cream, 0.6);
    ctx.fillRect(p[0], p[1], 1 + s * 1.5, 1);
  }
  // castle courtyard + rift threshold plaza (the rebuilt town paves its own court and plaza as yards)
  if (opts?.noCourt) return;
  ctx.save();
  const c = Pg(CORE_X + 2, coreZ(), 0);
  ctx.translate(c[0], c[1]);
  ctx.fillStyle = alpha(PAL.road, 0.88);
  if (!top) {
    ctx.scale(1, df * 1.2);
    ctx.beginPath(); ctx.arc(0, 0, 6 * kk, 0, TAU); ctx.fill();
  } else {
    ctx.beginPath(); ctx.ellipse(0, 0, Math.min(3.4 * kz, 4.8 * ks), 4.0 * kk, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
  if (top) {
    const rEnd = Pg(95, roadZ(95), 0);
    ctx.save();
    ctx.translate(rEnd[0], rEnd[1]);
    ctx.fillStyle = PAL.road;
    ctx.strokeStyle = mixHex(PAL.road2, PAL.ink, 0.32);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.min(rw * 1.65 * kz, 2.2 * ks), 1.5 * kk, 0, Math.PI, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawField(ctx, f, t, crop = 'wheat') {
  const poly = [[f.x0, f.z0], [f.x1, f.z0], [f.x1, f.z1], [f.x0, f.z1]];
  groundPoly(ctx, poly);
  ctx.fillStyle = mixHex(PAL.dirt, PAL.grass2, 0.25); ctx.fill();
  ctx.strokeStyle = alpha(PAL.wood2, 0.5); ctx.lineWidth = 1; ctx.stroke();
  const wind = S.weather.wind;
  const rows = 6;
  const stemColA = crop === 'wheat' ? PAL.wheat : crop === 'pumpkin' || crop === 'berry' ? PAL.moss : PAL.sage;
  const stemColB = crop === 'wheat' ? PAL.wheat2 : PAL.grass3;
  const headCol = crop === 'lavender' ? PAL.lavender
    : crop === 'sunflower' ? PAL.gold
      : crop === 'pumpkin' ? PAL.ember
        : crop === 'berry' ? PAL.rose
          : crop === 'tulip' ? PAL.coral
            : PAL.wheatHead;

  for (let r = 0; r < rows; r++) {
    const z = lerp(f.z1 + 0.25, f.z0 - 0.25, r / (rows - 1));
    ctx.beginPath();
    for (let x = f.x0 + 0.2; x < f.x1 - 0.1; x += crop === 'pumpkin' ? 0.65 : 0.28) {
      const p = P(x, z, 0);
      const h = cam.ks * (cam.view === 'side' ? (crop === 'pumpkin' ? 0.35 : 0.75) : 0.55);
      const sway = Math.sin(atm.t * 1.1 + x * 0.8 + r) * (1.0 + wind * 1.8);
      ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + sway, p[1] - h);
    }
    ctx.strokeStyle = r % 2 ? stemColA : stemColB;
    ctx.lineCap = 'butt';
    ctx.lineWidth = Math.max(1, cam.ks * 0.07); ctx.stroke();
    // crop heads / blossoms / pumpkins
    ctx.beginPath();
    const stepX = crop === 'pumpkin' ? 0.95 : crop === 'sunflower' ? 0.72 : 0.56;
    for (let x = f.x0 + 0.25; x < f.x1 - 0.15; x += stepX) {
      const p = P(x, z, 0);
      const h = cam.ks * (cam.view === 'side' ? (crop === 'pumpkin' ? 0.12 : 0.75) : 0.55);
      const sway = Math.sin(atm.t * 1.1 + x * 0.8 + r) * (1.0 + wind * 1.8);
      if (crop === 'pumpkin') {
        ctx.fillStyle = PAL.ember;
        ctx.moveTo(p[0] + cam.ks * 0.2, p[1]);
        ctx.ellipse(p[0], p[1] - cam.ks * 0.1, Math.max(2, cam.ks * 0.22), Math.max(1.5, cam.ks * 0.16), 0, 0, TAU);
      } else if (crop === 'sunflower') {
        ctx.fillStyle = PAL.gold;
        ctx.moveTo(p[0] + sway + cam.ks * 0.18, p[1] - h);
        ctx.arc(p[0] + sway, p[1] - h, Math.max(2, cam.ks * 0.18), 0, TAU);
      } else if (crop === 'tulip') {
        ctx.fillStyle = ((Math.round(x * 3) + r) % 2) ? PAL.coral : PAL.gold;
        ctx.rect(p[0] + sway - 1.5, p[1] - h - 2.5, 3, 4);
      } else {
        ctx.fillStyle = headCol;
        ctx.rect(p[0] + sway - 1, p[1] - h - 1.5, 2, crop === 'lavender' ? 4 : 3);
      }
    }
    ctx.fill();
  }
}

function drawPastureGround(ctx) {
  if (!onScreenX(21.2, 8)) return;
  const top = cam.view === 'top';
  const zBack = -5.3, zFront = -2.35;
  const poly = [[15.2, zFront], [27.2, zFront], [27.2, zBack], [15.2, zBack]];
  ctx.save();
  groundPoly(ctx, poly);
  ctx.fillStyle = alpha(mixHex(PAL.grassLight, PAL.wheat, 0.24), 0.34);
  ctx.fill();
  // Soft warm clearing edge + split-rail paddock fence along the front/back edge
  const safeRailZ = top ? Math.min(zBack, topShoreZ(21) - 1.35) : zBack;
  const posts = [15.4, 18.3, 21.2, 24.1, 27.0];
  const s = cam.ks;
  ctx.strokeStyle = alpha(PAL.wood2, top ? 0.52 : 0.72);
  ctx.lineWidth = Math.max(1.1, s * (top ? 0.065 : 0.08));
  if (top) {
    // In vertical view x runs vertically, so draw a single crisp horizontal-offset rail line + small ground posts
    ctx.beginPath();
    posts.forEach((px, i) => {
      const q = P(px, safeRailZ, 0);
      i ? ctx.lineTo(q[0], q[1] - 0.16 * s) : ctx.moveTo(q[0], q[1] - 0.16 * s);
    });
    ctx.stroke();
    for (const px of posts) {
      const q = P(px, safeRailZ, 0);
      ctx.fillStyle = PAL.woodDark;
      ctx.beginPath(); ctx.arc(q[0], q[1] - 0.16 * s, Math.max(1.3, s * 0.075), 0, TAU); ctx.fill();
    }
  } else {
    for (const ry of [0.22, 0.44]) {
      ctx.beginPath();
      posts.forEach((px, i) => {
        const q = P(px, safeRailZ, 0);
        i ? ctx.lineTo(q[0], q[1] - ry * s) : ctx.moveTo(q[0], q[1] - ry * s);
      });
      ctx.stroke();
    }
    for (const px of posts) {
      const q = P(px, safeRailZ, 0);
      ctx.fillStyle = PAL.woodDark;
      ctx.fillRect(q[0] - Math.max(1, s * 0.05), q[1] - 0.54 * s, Math.max(2, s * 0.1), 0.54 * s);
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ pond with ducks (pure ambience)
export const POND = { x: 5.2, z: -4.6, rx: 3.0, rz: 1.25 };
const ducks = [{ ph: 0, sp: 0.038, r: 0.62 }, { ph: 2.4, sp: 0.032, r: 0.45 }, { ph: 4.1, sp: 0.046, r: 0.55, baby: true }];
function pondPts(rx, rz, n = 28) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pts.push([POND.x + Math.cos(a) * rx * (1 + 0.06 * Math.sin(a * 3)), POND.z + Math.sin(a) * rz]); }
  return pts;
}
function drawPond(ctx, t, night = 0) {
  if (!onScreenX(POND.x, 4)) return;
  groundPoly(ctx, pondPts(POND.rx + 0.35, POND.rz + 0.25));
  ctx.fillStyle = alpha(mixHex(PAL.moss, PAL.dirt, 0.45), 0.72); ctx.fill();
  groundPoly(ctx, pondPts(POND.rx + 0.16, POND.rz + 0.12));
  ctx.fillStyle = PAL.dirt; ctx.fill();
  groundPoly(ctx, pondPts(POND.rx, POND.rz));
  const c = P(POND.x, POND.z, 0);
  const g = ctx.createRadialGradient(c[0], c[1], 1, c[0], c[1], POND.rx * cam.k);
  g.addColorStop(0, PAL.waterDeep); g.addColorStop(1, PAL.water);
  ctx.fillStyle = g; ctx.fill();
  if (isHover('pond')) {
    ctx.strokeStyle = alpha(PAL.cream, 0.72 + 0.2 * Math.sin(t * 3));
    ctx.lineWidth = Math.max(1.5, cam.ks * 0.12);
    ctx.stroke();
  }
  ctx.save(); ctx.clip();
  const pSc = sceneryScale(POND.x, POND.z);
  const depth = (cam.view === 'top' ? POND.rx * cam.k : POND.rz * cam.k * cam.depthF) * pSc * 1.12;
  const reflection = ctx.createLinearGradient(c[0], c[1] - depth, c[0], c[1] + depth);
  reflection.addColorStop(0, alpha(PAL.forest, 0.41));
  reflection.addColorStop(0.44, alpha(PAL.forest, 0));
  reflection.addColorStop(1, alpha(skyCols(S.day)[0], 0.38));
  const width = (cam.view === 'top' ? POND.rz * cam.kz : POND.rx * cam.k) * pSc * 1.12;
  ctx.fillStyle = reflection;
  ctx.fillRect(c[0] - width - 6, c[1] - depth - 6, width * 2 + 12, depth * 2 + 12);
  // sunken bank undercut shadow along the upper-left rim + sunlit water lip on lower-right
  ctx.strokeStyle = alpha(theme.shadeCol, 0.34);
  ctx.lineWidth = Math.max(2.2, cam.ks * pSc * 0.22);
  ctx.beginPath();
  ctx.ellipse(c[0] + width * 0.04, c[1] + depth * 0.12, width * 0.92, depth * 0.92, 0, Math.PI * 0.92, Math.PI * 1.92);
  ctx.stroke();
  ctx.strokeStyle = alpha(PAL.cream, 0.30);
  ctx.lineWidth = Math.max(1, cam.ks * pSc * 0.08);
  ctx.beginPath();
  ctx.ellipse(c[0] - width * 0.02, c[1] - depth * 0.05, width * 0.9, depth * 0.9, 0, Math.PI * 0.08, Math.PI * 0.88);
  ctx.stroke();
  // drifting shimmer
  ctx.strokeStyle = 'rgba(255,250,240,0.45)'; ctx.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    const u = (i * 0.37 + t * 0.015) % 1;
    const q = P(POND.x - POND.rx + u * POND.rx * 2, POND.z + Math.sin(i * 2.3) * POND.rz * 0.6, 0);
    const w = cam.ks * (0.25 + 0.18 * Math.sin(t * 0.7 + i));
    ctx.beginPath(); ctx.moveTo(q[0] - w, q[1]); ctx.lineTo(q[0] + w, q[1]); ctx.stroke();
  }
  // rain rings
  if (S.weather.rain > 0.2) {
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.9 + i * 0.173) % 1;
      const q = P(POND.x + Math.sin(i * 7.1) * POND.rx * 0.7, POND.z + Math.cos(i * 3.3) * POND.rz * 0.6, 0);
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - u) * S.weather.rain})`;
      ctx.beginPath(); ctx.ellipse(q[0], q[1], cam.ks * 0.5 * u, cam.ks * 0.5 * u * (cam.view === 'side' ? 0.3 : 0.6), 0, 0, TAU); ctx.stroke();
    }
  }
  ctx.restore();
  // submerged pond koi & surface ripples under lily pads
  drawLocalEcosystem(ctx, 'water', t, night, hit);
  // lily pads
  for (const [dx, dz, r] of [[-1.6, 0.3, 0.32], [1.4, -0.4, 0.26], [0.9, 0.6, 0.2]]) {
    const q = P(POND.x + dx, POND.z + dz, 0);
    ctx.fillStyle = PAL.moss;
    ctx.beginPath(); ctx.ellipse(q[0], q[1], cam.ks * r, cam.ks * r * (cam.view === 'side' ? 0.35 : 0.65), 0, 0.3, TAU - 0.1); ctx.fill();
  }
  // lotus flowers, shy pond frog & skimming dragonflies
  drawLocalEcosystem(ctx, 'surface', t, night, hit);
  // small reed tufts and bank pebbles along the pond margin
  for (const [dx, dz] of [[-2.7, 0.35], [2.5, -0.4], [-2.1, -0.95]]) {
    const q = P(POND.x + dx, POND.z + dz, 0), rh = cam.ks * 0.45;
    ctx.strokeStyle = PAL.grass3; ctx.lineWidth = Math.max(1, cam.ks * 0.05);
    ctx.beginPath();
    ctx.moveTo(q[0] - 2, q[1]); ctx.lineTo(q[0] - 4, q[1] - rh * 0.85);
    ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + Math.sin(t * 0.8 + dx) * 1.5, q[1] - rh);
    ctx.moveTo(q[0] + 2, q[1]); ctx.lineTo(q[0] + 4, q[1] - rh * 0.7);
    ctx.stroke();
  }
  // pond footbridge cosmetic
  const br = equipped('bridge');
  if (br !== 'none') {
    const a = Pc(POND.x - 1.75, POND.z - 0.1, 0), b = Pc(POND.x + 1.75, POND.z + 0.1, 0);
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const arch = cam.view === 'top' ? 0 : cam.ks * 0.65;
    const bCol = br === 'stoneBridge' ? PAL.stone2 : br === 'crimsonBridge' ? PAL.coral : br === 'vineBridge' ? PAL.moss : br === 'jadeArch' ? PAL.teal : PAL.wood;
    const rCol = br === 'crimsonBridge' || br === 'jadeArch' ? PAL.gold : br === 'vineBridge' ? PAL.rose : shade(bCol, 0.25);
    ctx.save();
    ctx.strokeStyle = alpha(PAL.ink, 0.18); ctx.lineWidth = Math.max(3, cam.ks * 0.45);
    ctx.beginPath(); ctx.moveTo(a[0], a[1] + 2); ctx.quadraticCurveTo(mx, my - arch * 0.5 + 3, b[0], b[1] + 2); ctx.stroke();
    ctx.strokeStyle = bCol; ctx.lineWidth = Math.max(2.5, cam.ks * 0.38); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(mx, my - arch, b[0], b[1]); ctx.stroke();
    ctx.strokeStyle = rCol; ctx.lineWidth = Math.max(1.2, cam.ks * 0.12);
    ctx.beginPath(); ctx.moveTo(a[0], a[1] - cam.ks * 0.28); ctx.quadraticCurveTo(mx, my - arch - cam.ks * 0.28, b[0], b[1] - cam.ks * 0.28); ctx.stroke();
    for (const u of [0, 0.33, 0.66, 1]) {
      const qx = (1 - u) ** 2 * a[0] + 2 * (1 - u) * u * mx + u ** 2 * b[0];
      const qy = (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * (my - arch) + u ** 2 * b[1];
      ctx.fillStyle = rCol; ctx.fillRect(qx - 1, qy - cam.ks * 0.32, 2, cam.ks * 0.32);
      if (br === 'vineBridge' && (u === 0.33 || u === 0.66)) {
        ctx.fillStyle = PAL.rose; ctx.beginPath(); ctx.arc(qx, qy - cam.ks * 0.26, Math.max(1.6, cam.ks * 0.08), 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }
  // ducks paddling in loops, with a wake
  for (const d of ducks) {
    const a = d.ph + t * d.sp * TAU;
    const x = POND.x + Math.cos(a) * POND.rx * d.r, z = POND.z + Math.sin(a) * POND.rz * d.r;
    const q = P(x, z, 0);
    const dir = cam.view === 'side' ? (-Math.sin(a) >= 0 ? 1 : -1) : (Math.cos(a) >= 0 ? -1 : 1);
    const s = cam.ks * (d.baby ? 0.22 : 0.34);
    const bob = Math.sin(t * 1.6 + d.ph) * s * 0.05;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(q[0] - dir * s * 1.0, q[1] + 1); ctx.lineTo(q[0] - dir * s * 2.2, q[1] + s * 0.35); ctx.moveTo(q[0] - dir * s * 1.0, q[1] + 1); ctx.lineTo(q[0] - dir * s * 2.2, q[1] - s * 0.15); ctx.stroke();
    ctx.fillStyle = d.baby ? PAL.wheatHead : PAL.cream;
    ctx.beginPath(); ctx.ellipse(q[0], q[1] - s * 0.35 + bob, s, s * 0.5, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(q[0] + dir * s * 0.75, q[1] - s * 0.95 + bob, s * 0.38, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.ember; ctx.beginPath(); ctx.moveTo(q[0] + dir * s * 1.05, q[1] - s * 0.98 + bob); ctx.lineTo(q[0] + dir * s * 1.45, q[1] - s * 0.88 + bob); ctx.lineTo(q[0] + dir * s * 1.05, q[1] - s * 0.8 + bob); ctx.fill();
    ctx.fillStyle = PAL.ink; ctx.fillRect(q[0] + dir * s * 0.85, q[1] - s * 1.05 + bob, 1.2, 1.2);
  }
}

// ------------------------------------------------------------------ scene graph
let items = [];
let foreground = [];
function add(x, z, fn, bias = 0, occlusion = null) {
  if (TRACE.on && occlusion) { const k = occlusion.key; TRACE.items.add(typeof k === 'string' ? k : (occlusion.id || k?.kind || 'object')); }
  if (cam.perspective && occlusion) {
    const paint = fn;
    const id = occlusion.id || inspectionId(occlusion.key);
    const figure = occlusion.figure;
    occlusion = { ...occlusion, id };
    fn = (ctx) => {
      const first = hits.length;
      paint(ctx);
      for (let i = first; i < hits.length; i++) {
        const h = hits[i];
        h.inspect = { id, x, z, figure };
      }
    };
  }
  items.push({ k: depthKey(x, z) + bias, fn, occlusion });
}

const inspectionIds = new WeakMap();
let nextInspectionId = 1;
function inspectionId(key) {
  if (!key || typeof key !== 'object') return 'scenery:' + key;
  if (!inspectionIds.has(key)) inspectionIds.set(key, 'scenery:' + nextInspectionId++);
  return inspectionIds.get(key);
}
function solid(key, x, z, half, rise, cover = 'local', id = null, drop = 1) {
  return { key, id, cover, bounds: () => worldBox(x, z, half, rise, drop) };
}
function treeLimits(o) {
  return [Math.max(2, o.size * 2.45), Math.max(3, o.size * 6.6)];
}
function hit(x0, y0, x1, y1, kind, ref, label, at) {
  if (TRACE.on) TRACE.hits.add(typeof ref === 'string' ? kind + ':' + ref : kind);
  hits.push({ x0, y0, x1, y1, kind, ref, label, at });
}

function spriteHit(s, sx, sy, kind, ref, label, scale = 1) {
  const left = sx - s.ax * scale, top = sy - s.ay * scale;
  const right = left + s.w * scale;
  hit(left, top, right, cam.perspective ? top + s.h * scale : sy, kind, ref, label);
  if (cam.perspective) hits.at(-1).sprite = s;
}

const hitMasks = new WeakMap();
function onSprite(h, x, y) {
  let mask = hitMasks.get(h.sprite);
  if (!mask) {
    const c = document.createElement('canvas');
    c.width = c.height = 80;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(h.sprite.c, 0, 0, 80, 80);
    mask = g.getImageData(0, 0, 80, 80).data;
    hitMasks.set(h.sprite, mask);
  }
  const ix = Math.floor((x - h.x0) / (h.x1 - h.x0) * 80), iy = Math.floor((y - h.y0) / (h.y1 - h.y0) * 80);
  return ix >= 0 && ix < 80 && iy >= 0 && iy < 80 && mask[(iy * 80 + ix) * 4 + 3] >= 107;
}
// Directional palette-tinted cast shadow on the ground plane, driven by the warm upper-left sun.
// Lengthens gently at golden hour, softens under cloud and night, and stays crisp without harsh black.
function castShadow(ctx, sx, sy, wU, hU, sc = 1, night = 0) {
  const vis = (1 - night * 0.72) * (1 - S.weather.cloud * 0.52);
  if (vis < 0.08) return;
  const k = cam.ks * sc;
  const top = cam.view === 'top';
  const golden = Math.max(0, 1 - Math.abs(S.day - 0.78) / 0.1) + Math.max(0, 1 - Math.abs(S.day - 0.26) / 0.09);
  const reach = hU * k * (top ? 0.44 : 0.42) * (1 + golden * 0.36);
  const [dx, dy] = cam.perspective ? groundToView(reach * 0.98, -reach * 0.48)
    : [reach * (top ? 0.92 : 1.0), reach * (top ? 0.48 : clamp(cam.depthF * 1.15, 0.22, 0.42))];
  const halfW = wU * k * 0.46;
  const baseD = wU * k * (top ? 0.22 : 0.14);
  const gr = ctx.createLinearGradient(sx, sy, sx + dx + halfW * 0.45, sy + dy);
  gr.addColorStop(0, alpha(theme.shadeCol, 0.26 * vis));
  gr.addColorStop(0.55, alpha(theme.shadeCol, 0.13 * vis));
  gr.addColorStop(1, alpha(theme.shadeCol, 0));
  ctx.save();
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.moveTo(sx - halfW * 0.7, sy + baseD * 0.2);
  ctx.lineTo(sx + halfW * 0.82, sy - baseD * 0.45);
  ctx.quadraticCurveTo(sx + dx + halfW * 0.92, sy + dy * 0.55, sx + dx + halfW * 0.38, sy + dy + baseD * 0.35);
  ctx.lineTo(sx + dx * 0.55 - halfW * 0.35, sy + dy + baseD * 0.65);
  ctx.quadraticCurveTo(sx - halfW * 0.55, sy + baseD * 0.6, sx - halfW * 0.7, sy + baseD * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
function isHover(ref) { return hover.item && hover.item.ref === ref; }
function hoverRing(ctx, sx, sy, r, col = PAL.gold, t = 0) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
  ctx.save(); ctx.translate(sx, sy); ctx.scale(1, cam.view === 'side' ? 0.3 : 0.55);
  ctx.fillStyle = alpha(col, 0.08 + 0.07 * pulse);
  ctx.beginPath(); ctx.arc(0, 0, r * 1.06, 0, TAU); ctx.fill();
  ctx.strokeStyle = alpha(col, 0.42 + 0.28 * pulse); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.strokeStyle = alpha(col, 0.22 + 0.16 * pulse); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(0, 0, r * 1.18, 0, TAU); ctx.stroke();
  ctx.restore();
}

const lights = [], fgLights = [];
const archers = [];
// Living Ink: the forge hearth burns. A dark firebox with a bed of breathing coals, a fire of curling tongues that
// grows with the GPU load, the inner arch stones lit from below, and warm light thrown out onto the yard.
function forgeHearth(ctx, p, k, meta, g, night) {
  const { cx, sy, r } = meta.hearth, C = fireCols(), t = atm.t;
  const ax = p[0] + cx * k, ay = p[1] + sy * k, R = r * k, by = p[1] - k * 0.12;
  const arch = new Path2D(); arch.moveTo(ax - R, p[1]); arch.lineTo(ax - R, ay); arch.arc(ax, ay, R, Math.PI, 0); arch.lineTo(ax + R, p[1]); arch.closePath();
  const heat = 0.35 + g * 0.65, flick = 0.85 + 0.15 * Math.sin(t * 9.3) * Math.sin(t * 5.1);
  ctx.save(); ctx.clip(arch);
  // the firebox glows from the bed up: flat bands, hottest at the bottom (no gradient: Inkwell keeps light cel-shaded)
  ctx.fillStyle = alpha(C.deep, 0.55 + heat * 0.25); ctx.beginPath(); ctx.ellipse(ax, by, R * 1.05, R * (0.95 + heat * 0.35) * flick, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = alpha(C.outer, 0.45 + heat * 0.25); ctx.beginPath(); ctx.ellipse(ax, by, R * 0.85, R * (0.55 + heat * 0.25) * flick, 0, 0, TAU); ctx.fill();
  drawFire(ctx, ax + R * 0.04, by - R * 0.06, R * 0.62, (ay - p[1]) * -1 * (0.55 + heat * 0.5) + R * 0.5, { t, heat, seed: 3.1, wind: 0.15, ink: Math.max(0.7, Math.min(1.6, k * 0.09)), cols: C });
  drawCoals(ctx, ax, p[1] - k * 0.02, R * 0.9, { t, heat, cols: C });
  // the inside face of the arch catches the light
  ctx.strokeStyle = alpha(C.mid, 0.35 + heat * 0.3); ctx.lineWidth = Math.max(1.5, k * 0.16); ctx.stroke(arch);
  ctx.restore();
  // heat escapes over the lintel: a few embers drift up the soot stain (Workshop Ink keeps every spark of fire in the hearth)
  for (let i = 0; i < (WORKSHOP ? 0 : 4); i++) {
    const u = (t * (0.35 + heat * 0.3) + i * 0.27) % 1;
    const ex = ax + Math.sin(i * 2.7 + u * 6) * R * 0.5, ey = ay - R * (0.9 + u * 1.6);
    ctx.fillStyle = alpha(i % 2 ? C.inner : C.mid, (1 - u) * (0.4 + heat * 0.6)); const es = Math.max(1, k * 0.06);
    ctx.fillRect(ex - es / 2, ey - es / 2, es, es);
  }
  // warm light on the forge front, the yard in front of the door, and the smith's corner
  light(ax, by - R * 0.4, k * (1.7 + heat * 1.6) * flick, C.mid, 0.3 + heat * 0.3 + night * 0.2);
  light(ax, p[1] + k * 0.25, k * (2.2 + heat * 1.4), C.outer, 0.18 + heat * 0.16 + night * 0.18, 0.45);
  if (WORKSHOP) {
    // the opening reads warm at any load: a lit sill and a glow on the ground before the door, both growing with the GPU
    ctx.fillStyle = alpha(C.outer, 0.22 + heat * 0.2); ctx.beginPath(); ctx.ellipse(ax, p[1] + k * 0.12, R * (1.1 + heat * 0.5), k * 0.16, 0, 0, TAU); ctx.fill();
    return;
  }
  const cxs = p[0] + meta.chimney[0] * k, cys = p[1] + meta.chimney[1] * k;
  light(cxs, cys, k * (0.5 + g * 0.9), PAL.emberHot, 0.18 + g * 0.3);
}
function light(sx, sy, r, col, a, aspect = 1) { lights.push([sx, sy, r, col, a, false, aspect]); }
// telemetry, combat and event lights: they keep a readable floor whatever the Glow Intensity
function lightSignal(sx, sy, r, col, a, aspect = 1) { lights.push([sx, sy, r, col, a, true, aspect]); }
function fgLight(sx, sy, r, col, a, aspect = 1) { fgLights.push([sx, sy, r, col, a, false, aspect]); }

function treeItem(o, t) {
  const gp = o.grove ? groveSpot(o) : o;
  if (!onScreenX(gp.x)) return;
  add(gp.x, gp.z, (ctx) => {
    const p = Pc(gp.x, gp.z, 0);
    const sc = sceneryScale(gp.x, gp.z);
    if (o.grove) {
      const tt = mapTreeType(o.type);
      if (o.fall > 0 && o.fall < 1) {
        // falling tree
        const tk = A.trunkSprite(tt, o.size, o.seed), cn = A.canopySprite(tt, o.size, o.seed);
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate((o.fallDir || 1) * smooth(o.fall) * 1.45); ctx.scale(sc, sc);
        ctx.globalAlpha = 1 - smooth(Math.max(0, o.fall - 0.6) / 0.4);
        A.blit(ctx, tk, 0, 0); A.blit(ctx, cn, 0, -tk.meta.h * cam.ks + 2);
        ctx.restore(); ctx.globalAlpha = 1;
        return;
      }
      if (o.growth < 1) {
        // stump + sapling growing back
        ctx.fillStyle = PAL.wood2; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 2, cam.ks * 0.25, cam.ks * 0.12, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = PAL.road; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 3, cam.ks * 0.18, cam.ks * 0.07, 0, 0, TAU); ctx.fill();
        if (o.growth > 0.15) {
          const g = o.growth;
          const tk = A.trunkSprite(tt, o.size, o.seed), cn = A.canopySprite(tt, o.size, o.seed);
          const growth = (0.25 + g * 0.75) * sc;
          A.blit(ctx, tk, p[0] + cam.ks * 0.6, p[1], growth); A.blit(ctx, cn, p[0] + cam.ks * 0.6, p[1] - tk.meta.h * cam.ks * growth + 2, growth);
        }
        return;
      }
    }
    const tt = mapTreeType(o.type);
    const tk = A.trunkSprite(tt, o.size, o.seed);
    const cn = A.canopySprite(tt, o.size, o.seed);
    castShadow(ctx, p[0], p[1], 1.7 * o.size, 3.2 * o.size, sc, 1 - daylight());
    A.blit(ctx, tk, p[0], p[1], sc);
    const sway = Math.sin(atm.t * (0.55 + (o.seed % 7) * 0.04) + o.seed) * (0.5 + S.weather.wind * 1.5) * cam.ks * 0.055;
    ctx.save();
    ctx.translate(p[0], p[1] - tk.meta.h * cam.ks * sc + 2);
    ctx.transform(1, 0, sway * 0.02, 1, 0, 0);
    A.blit(ctx, cn, sway, 0, sc);
    ctx.restore();
    if (o.grove) spriteHit(cn, p[0], p[1], 'lumber', 'lumber', tr('lbl.grove'), sc);
  }, 0, solid(o, gp.x, gp.z, ...treeLimits(o)));
}

function collectCosmetics({ add, light }, t, night) {
  const top = cam.view === 'top';
  const safeZ = (x, z) => top ? Math.min(z, topShoreZ(x) - 1.15) : z;

  // 1) Fences bordering lanes
  const fn = equipped('fence');
  if (fn !== 'none') {
    for (const [x0, x1, z] of [[11, 23, -1.65], [27, 41, -1.65], [14, 26, 1.75]]) {
      if (!onScreenX((x0 + x1) / 2, 7)) continue;
      add((x0 + x1) / 2, safeZ((x0 + x1) / 2, z), (ctx) => {
        const a = Pc(x0, safeZ(x0, z), 0), b = Pc(x1, safeZ(x1, z), 0), s = cam.ks;
        if (CRAFT) craftFence(ctx, a, b, s, fn);
        else if (fn === 'ivyHedge') {
          ctx.strokeStyle = PAL.moss; ctx.lineWidth = Math.max(3, s * 0.45); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(a[0], a[1] - s * 0.22); ctx.lineTo(b[0], b[1] - s * 0.22); ctx.stroke();
          for (let i = 0; i < 6; i++) {
            const u = (i + 0.5) / 6, qx = lerp(a[0], b[0], u), qy = lerp(a[1], b[1], u);
            ctx.fillStyle = i % 2 ? PAL.rose : PAL.cream; ctx.beginPath(); ctx.arc(qx, qy - s * 0.3, Math.max(1.6, s * 0.09), 0, TAU); ctx.fill();
          }
        } else {
          const col = fn === 'picket' ? PAL.cream : fn === 'stoneWall' ? PAL.stone2 : fn === 'lacquerRail' ? PAL.coral : fn === 'gildedIron' ? '#4f4858' : PAL.wood;
          ctx.strokeStyle = fn === 'gildedIron' ? PAL.gold : shade(col, 0.2); ctx.lineWidth = Math.max(1.4, s * 0.12);
          ctx.beginPath(); ctx.moveTo(a[0], a[1] - s * 0.32); ctx.lineTo(b[0], b[1] - s * 0.32); ctx.stroke();
          if (fn === 'stoneWall') {
            ctx.strokeStyle = col; ctx.lineWidth = Math.max(2.5, s * 0.32);
            ctx.beginPath(); ctx.moveTo(a[0], a[1] - s * 0.16); ctx.lineTo(b[0], b[1] - s * 0.16); ctx.stroke();
          } else {
            for (let i = 0; i <= 8; i++) {
              const u = i / 8, qx = lerp(a[0], b[0], u), qy = lerp(a[1], b[1], u);
              ctx.fillStyle = col; ctx.fillRect(qx - 1, qy - s * 0.48, Math.max(1.5, s * 0.09), s * 0.48);
              if (fn === 'gildedIron' && i % 2 === 0) { ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(qx, qy - s * 0.52, Math.max(1.4, s * 0.07), 0, TAU); ctx.fill(); }
            }
          }
        }
      }, -0.3, { key: 'fence:' + x0 + ':' + z, cover: 'local',
        bounds: () => boundsOf([Pc(x0, safeZ(x0, z)), Pc(x1, safeZ(x1, z))], cam.ks * 0.8) });
    }
  }

  // 2) Courtyard Garden Bed
  const gd = equipped('garden');
  if (gd !== 'none' && onScreenX(14.5, 4)) {
    const gz = safeZ(14.5, 2.05);
    add(14.5, gz, (ctx) => {
      const c = Pc(14.5, gz, 0), s = cam.ks;
      ctx.fillStyle = gd === 'zen' ? mixHex(PAL.cream, PAL.road, 0.35) : PAL.wood2;
      ctx.beginPath(); ctx.roundRect(c[0] - 1.35 * s, c[1] - 0.38 * s, 2.7 * s, 0.72 * s, 0.16 * s); ctx.fill();
      if (gd === 'zen') {
        ctx.strokeStyle = alpha(PAL.road2, 0.55); ctx.lineWidth = 1;
        for (let dy = -0.18; dy <= 0.18; dy += 0.12) { ctx.beginPath(); ctx.moveTo(c[0] - 1.15 * s, c[1] + dy * s); ctx.lineTo(c[0] + 1.15 * s, c[1] + dy * s); ctx.stroke(); }
        ctx.fillStyle = PAL.stone2; ctx.beginPath(); ctx.ellipse(c[0] - 0.3 * s, c[1], 0.28 * s, 0.18 * s, 0, 0, TAU); ctx.fill();
      } else if (gd === 'crystalGreenhouse') {
        ctx.fillStyle = PAL.moss; ctx.beginPath(); ctx.roundRect(c[0] - 1.2 * s, c[1] - 0.28 * s, 2.4 * s, 0.52 * s, 0.1 * s); ctx.fill();
        ctx.fillStyle = alpha('#c8f6f2', 0.62); ctx.beginPath(); ctx.arc(c[0], c[1] - 0.22 * s, 0.85 * s, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = 1.2; ctx.stroke();
      } else {
        // the bed follows the year: buds in spring, full bloom in summer, copper and seed-heads in autumn, snow-capped in winter
        const sn = season(), bed = sn === 3 ? mixHex(PAL.moss, PAL.snow || '#fbf9f6', 0.55) : sn === 2 ? mixHex(PAL.moss, PAL.autumn, 0.3) : PAL.moss;
        ctx.fillStyle = bed; ctx.beginPath(); ctx.roundRect(c[0] - 1.2 * s, c[1] - 0.28 * s, 2.4 * s, 0.52 * s, 0.1 * s); ctx.fill();
        const bloom = gd === 'sunflowerPlot' ? PAL.gold : gd === 'roseGarden' || gd === 'bloomArbor' ? PAL.rose : PAL.sage;
        for (let i = -2; i <= 2; i++) {
          const sway = Math.sin(atm.t * (1 + S.weather.wind) + i * 1.3) * 0.03 * s * (0.5 + S.weather.wind);
          ctx.fillStyle = sn === 3 ? mixHex(bloom, PAL.snow || '#fbf9f6', 0.7) : sn === 2 ? mixHex(bloom, PAL.autumn, 0.55) : sn === 0 && gd !== 'herb' ? mixHex(bloom, PAL.moss, 0.45) : bloom;
          ctx.beginPath(); ctx.arc(c[0] + i * 0.45 * s + sway, c[1] - (sn === 3 ? 0.12 : 0.18) * s, (sn === 3 ? 0.17 : sn === 0 ? 0.11 : 0.15) * s, 0, TAU); ctx.fill();
        }
        if (gd === 'bloomArbor') {
          // a climbing-rose arch over the bed
          const ax0 = c[0] - 0.75 * s, ax1 = c[0] + 0.75 * s, top0 = c[1] - 1.5 * s;
          ctx.strokeStyle = PAL.wood2; ctx.lineWidth = Math.max(1.6, 0.1 * s);
          ctx.beginPath(); ctx.moveTo(ax0, c[1] - 0.1 * s); ctx.lineTo(ax0, top0 + 0.4 * s); ctx.quadraticCurveTo(c[0], top0 - 0.35 * s, ax1, top0 + 0.4 * s); ctx.lineTo(ax1, c[1] - 0.1 * s); ctx.stroke();
          const lush = sn === 3 ? 0.15 : sn === 0 ? 0.55 : 1, leaf = sn === 2 ? mixHex(PAL.moss, PAL.autumn, 0.5) : sn === 3 ? mixHex(PAL.moss, PAL.snow || '#fbf9f6', 0.55) : PAL.moss;
          for (let i = 0; i < 14; i++) {
            const u = i / 13, side = u < 0.5 ? 0 : 1, uu = side ? (u - 0.5) * 2 : u * 2;
            const px = c[0] + (u - 0.5) * 1.5 * s, py = c[1] - 0.1 * s - Math.sin(u * Math.PI) * 1.35 * s - (1 - Math.abs(u - 0.5) * 2) * 0.1 * s + Math.sin(atm.t * 1.4 + i) * 0.02 * s * (0.5 + S.weather.wind);
            ctx.fillStyle = leaf; ctx.beginPath(); ctx.arc(px, py, 0.1 * s * (0.6 + lush * 0.4), 0, TAU); ctx.fill();
            if (i % 2 === 0 && sn !== 3) { ctx.fillStyle = sn === 2 ? PAL.gold : PAL.rose; ctx.globalAlpha = lush; ctx.beginPath(); ctx.arc(px + 0.03 * s, py - 0.04 * s, 0.075 * s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
            else if (sn === 3) { ctx.fillStyle = PAL.snow || '#fbf9f6'; ctx.beginPath(); ctx.ellipse(px, py - 0.07 * s, 0.1 * s, 0.045 * s, 0, 0, TAU); ctx.fill(); }
          }
        }
      }
    }, -0.2);
  }

  // 3) Courtyard Decor & Street Furniture
  const dc = equipped('decor');
  if (dc !== 'none') {
    const dx = 22.8, dz = safeZ(22.8, -1.35);
    if (onScreenX(dx, 4)) add(dx, dz, (ctx) => {
      const c = Pc(dx, dz, 0), s = cam.ks;
      if (dc === 'benches' || dc === 'teaTables' || dc === 'stoneLanterns' || dc === 'gazebo') {
        A.blit(ctx, A.gardenOrnamentSprite(dc), c[0], c[1]);
        if (dc === 'stoneLanterns') light(c[0], c[1] - s, s * 2.1, PAL.emberHot, 0.4 + night * 0.55);
      } else if (dc === 'bunting') {
        for (const [xA, xB] of [[18, 28], [32, 41]]) {
          const pA = Pc(xA, -1.6, 2.2), pB = Pc(xB, -1.6, 2.2);
          ctx.strokeStyle = alpha(PAL.woodDark, 0.5); ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(pA[0], pA[1]); ctx.quadraticCurveTo((pA[0] + pB[0]) / 2, (pA[1] + pB[1]) / 2 + s * 0.45, pB[0], pB[1]); ctx.stroke();
          for (let i = 1; i < 6; i++) {
            const u = i / 6, qx = lerp(pA[0], pB[0], u), qy = lerp(pA[1], pB[1], u) + Math.sin(u * Math.PI) * s * 0.45;
            ctx.fillStyle = [PAL.rose, PAL.gold, PAL.teal, PAL.lavender][i % 4];
            ctx.beginPath(); ctx.moveTo(qx - s * 0.14, qy); ctx.lineTo(qx + s * 0.14, qy); ctx.lineTo(qx, qy + s * 0.28); ctx.closePath(); ctx.fill();
          }
        }
      } else if (dc === 'chimes') {
        ctx.strokeStyle = PAL.wood2; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(c[0] - 0.4 * s, c[1]); ctx.lineTo(c[0] - 0.4 * s, c[1] - 1.5 * s); ctx.lineTo(c[0] + 0.45 * s, c[1] - 1.5 * s); ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const sw = Math.sin(t * 1.4 + i) * 0.08 * s;
          ctx.fillStyle = i % 2 ? PAL.gold : PAL.sage;
          ctx.fillRect(c[0] - 0.1 * s + i * 0.22 * s + sw, c[1] - 1.45 * s, 0.09 * s, (0.45 + (i % 2) * 0.18) * s);
        }
      }
    }, 0, solid('decor:' + dc, dx, dz, 1.9, 3, dc === 'gazebo' ? 'local' : 'whole'));
  }

  // 4) Plaza Sculpture
  const st = equipped('statue');
  if (st !== 'none') {
    const sx = 8.4, sz = safeZ(8.4, 2.2);
    if (onScreenX(sx, 3)) add(sx, sz, (ctx) => {
      const c = Pc(sx, sz, 0), s = cam.ks;
      A.blit(ctx, A.gardenOrnamentSprite(st), c[0], c[1]);
      if (st === 'obelisk') light(c[0], c[1] - 1.25 * s, s * 1.8, PAL.core, 0.35 + night * 0.55);
    }, 0, solid('statue:' + st, sx, sz, 1.1, 2.45, 'whole'));
  }
}
const SCAFF = { fountain: [3, 2.4], gardens: [6, 1.6], market: [5, 2.6], wards: [1.4, 2.4], bell: [2.4, 6], conservatory: [3.6, 3.2], library: [4, 4], amphitheater: [3.8, 2.4], observatory: [3.2, 4.6], skyharbor: [2.6, 5.2], spire: [1.8, 1.6] };
const builder = { cloth: 'mustard', cloth2: 'cream', skin: PAL.skin2, hair: '#6b4a3a', hat: 'cap', capc: 'coral', tool: 'hammer', facing: 1, phase: 0, seed: 23, moving: false, h: 1, role: 'builder' };
// where the player has arranged things (moved buildings, placed props): the town's own small scenery steps aside from them
function playerPlacements() {
  const lay = S.layout; if (!lay) return null;
  const pts = [];
  if (lay.pos) for (const k in lay.pos) pts.push([lay.pos[k].x, lay.pos[k].z]);
  if (lay.props) for (const q of lay.props) pts.push([q.x, q.z]);
  return pts.length ? pts : null;
}
function projectItems(t, night) {
  const sitesShown = (S.rank ?? 0) >= 3;
  for (const pj of PROJECTS) {
    const lvl = projLvl(pj.k), building = S.build && S.build.k === pj.k;
    if (pj.k === 'keep') {
      // scaffolding climbs behind the keep while a new spire goes up
      if (building) add(CORE_X - 1.2, coreZ() + 0.8, (ctx) => { const p = Pc(CORE_X - 1.2, coreZ() + 0.8, 0), s = A.scaffoldSprite(1.6, 9, S.build.t / S.build.total); A.blit(ctx, s, p[0], p[1]); }, -0.6);
      continue;
    }
    const sp = projSpot(pj);
    if (!onScreenX(sp.x, 6)) continue;
    if (!lvl && !building && !sitesShown) continue;
    const spots = pj.k === 'wards' ? [[sp.x, 1.9], [sp.x, -1.9]] : [[sp.x, sp.z]];
    for (const [x, z] of spots) add(x, z, (ctx) => {
      const p = Pc(x, z, 0);
      const label = tr('proj.' + pj.k);
      if (building) {
        const u = S.build.t / S.build.total, [w, h] = SCAFF[pj.k];
        const s = A.scaffoldSprite(w, h, u);
        // an upgrade keeps the building standing; the spire grows a floor on top
        let oy = 0;
        if (lvl) { const b = A.projectSprite(pj.k, lvl); A.blit(ctx, b, p[0], p[1]); if (pj.k === 'spire') oy = b.meta.top * cam.ks; }
        ctx.globalAlpha = lvl && pj.k !== 'spire' ? 0.8 : 1; A.blit(ctx, s, p[0], p[1] + oy); ctx.globalAlpha = 1;
        builder.action = true; builder.actT = t; builder.facing = 1;
        A.drawPerson(ctx, p[0] - (w / 2 + 0.4) * cam.ks, p[1], cam.ks * 0.95, builder, t);
        hpBar(ctx, p[0], p[1] + oy - (h + 0.9) * cam.ks, cam.ks * Math.min(w, 3), u, PAL.gold);
        spriteHit(s, p[0], p[1], 'project', pj.k, label);
        return;
      }
      if (!lvl) {
        const s = A.siteSprite();
        A.blit(ctx, s, p[0], p[1]);
        if (canAfford(projCost(pj)) && !S.build) hoverRing(ctx, p[0], p[1], cam.ks * 1.2, PAL.gold, t);
        hit(p[0] - cam.ks * 1.3, p[1] - cam.ks * 1.2, p[0] + cam.ks * 1.3, p[1] + cam.ks * 0.4, 'project', pj.k, label);
        return;
      }
      const s = A.projectSprite(pj.k, lvl), m = s.meta;
      const topScale = cam.view === 'top' && pj.k === 'gardens' ? 0.55 : 1;
      const pSc = sceneryScale(x, z);
      const scale = topScale * pSc, k = cam.ks * scale;
      if (pj.k !== 'gardens' && pj.k !== 'fountain') castShadow(ctx, p[0], p[1], s.w / cam.ks * 0.55, s.h / cam.ks * 0.65, scale, night);
      A.blit(ctx, s, p[0], p[1], scale);
      spriteHit(s, p[0], p[1], 'project', pj.k, label, scale);
      if (isHover(pj.k)) hoverRing(ctx, p[0], p[1], k * 1.6, PAL.cream, t);
      for (const [lx, ly] of m.lights || []) light(p[0] + lx * k, p[1] + ly * k, k * 1.15, PAL.emberHot, night * 0.56, 0.85);
      if (pj.k === 'fountain') {
        // three arcs of water and a shimmer in the basin
        const [sx, sy] = m.spout;
        ctx.strokeStyle = alpha(PAL.water, 0.85); ctx.lineWidth = Math.max(1, k * 0.07);
        for (const d of [-1, 0, 1]) {
          const ph = (t * 1.6 + d) % 1;
          ctx.beginPath(); ctx.moveTo(p[0] + sx * k, p[1] + sy * k);
          ctx.quadraticCurveTo(p[0] + (sx + d * 0.5) * k, p[1] + (sy - 0.5) * k, p[0] + (sx + d * 0.95) * k, p[1] + (m.basin[1] - 0.05) * k); ctx.stroke();
          ctx.fillStyle = alpha(PAL.cream, 0.8 * (1 - ph)); ctx.beginPath(); ctx.arc(p[0] + (sx + d * 0.95) * k, p[1] + m.basin[1] * k, k * 0.1 * (1 + ph), 0, TAU); ctx.fill();
        }
        if (m.gem) light(p[0] + m.gem[0] * k, p[1] + m.gem[1] * k, k * 1.3, PAL.core, 0.3 + night * 0.5);
      } else if (pj.k === 'wards') {
        lightSignal(p[0] + m.glow[0] * k, p[1] + m.glow[1] * k, k * 1.4, PAL.core, 0.25 + night * 0.5 + (live.enemies.some((e) => e.hp > 0 && e.x < GATE_X + 9) ? 0.4 : 0));
      } else if (pj.k === 'bell') {
        // the bell swings for a while when a wave is sighted
        const sw = live.bellT > 0 ? Math.sin(t * 9) * 0.5 * Math.min(1, live.bellT) : 0;
        const [bx, by] = m.bell;
        ctx.save(); ctx.translate(p[0] + bx * k, p[1] + (by - 0.25) * k); ctx.rotate(sw);
        ctx.fillStyle = PAL.goldDark; ctx.beginPath(); ctx.moveTo(-k * 0.28, k * 0.55); ctx.quadraticCurveTo(-k * 0.24, 0, 0, 0); ctx.quadraticCurveTo(k * 0.24, 0, k * 0.28, k * 0.55); ctx.closePath(); ctx.fill();
        ctx.restore();
        light(p[0] + m.clock[0] * k, p[1] + m.clock[1] * k, k * 1.2, PAL.emberHot, night * 0.6);
      } else if (pj.k === 'spire' && m.crown) {
        light(p[0] + m.crown[0] * k, p[1] + m.crown[1] * k, k * (3 + Math.sin(t * 1.5)), PAL.core, 0.5 + night * 0.5);
      } else if (pj.k === 'observatory') {
        light(p[0] + m.slit[0] * k, p[1] + m.slit[1] * k, k * 1.4, PAL.lavender, night * 0.9);
      }
    }, 0, solid('project:' + pj.k + ':' + z, x, z, 5.5, pj.k === 'spire' ? 15 : pj.k === 'bell' && LANTERN ? 13.6 : 10, 'local', pj.k === 'market' ? 'market' : 'w:' + pj.k));
  }
}

function collect(t) {
  items = [];
  foreground = [];
  hits.length = 0;
  lights.length = 0;
  fgLights.length = 0;
  const night = 1 - daylight();
  const top = cam.view === 'top';
  if (cam.perspective) { if (TOWN_LEGACY) collectPerspectiveLand({ add, solid, light }, Rf.location(), night); else collectTown({ add, solid, light, mine: playerPlacements() }, roadZ, night); }
  projectItems(t, night);
  // Crafted Ink: the near bank's lantern burns from dusk to dawn
  if (CRAFT && night > 0.15) for (const L of framingLights) {
    const p = P(L.wx, L.wz, L.wy || 0), sz = L.szU * cam.ks;
    fgLight(p[0], p[1], sz * 0.7, PAL.emberHot, 1, 1.2);
    fgLight(p[0], p[1], sz * 2.8, PAL.emberHot, 0.8 * night, 0.9);
  }
  const visitor = Gs.visitingActor();
  Life.collectLife({ add, light, hit, foregroundCat: visitor === Life.biscuit,
    hitBack: (x0, y0, x1, y1, kind, ref, label) => hits.unshift({ x0, y0, x1, y1, kind, ref, label }) }, t, night);
  collectWorldCritters({ add, hit }, t, night);
  collectWeathering({ add });
  Gs.collectGuests({ add, light, hit, isHover, hoverRing }, t, night);
  collectVitals({ add, light: lightSignal, hit }, t, night);
  collectWorks({ add, light, hit }, t, night);
  collectCosmetics({ add, light }, t, night);
  Rf.collectProvince({ add, light, hit }, P, t, night);
  collectAdventure({ add, hit }, t);
  collectCommissions({ add }, t, night);
  collectCelebrations({ add, light, hit, isHover, hoverRing }, t, night);
  collectPasture({ add, light, hit, spriteHit, isHover, hoverRing }, t, night);
  collectLayoutProps({ add, light, hit }, t, night);
  // clickable castle pond area for point-focus inspection
  if (onScreenX(POND.x, 4)) {
    const pq = Pc(POND.x, POND.z, 0);
    const prx = Math.max(18, (top ? POND.rz * cam.kz : POND.rx * cam.k) * 0.98);
    const pry = Math.max(16, (top ? POND.rx * cam.k : POND.rz * cam.k * cam.depthF) * 1.35);
    const box = cam.perspective ? boundsOf(pondPts(POND.rx + 0.35, POND.rz + 0.24).map(([x, z]) => Pc(x, z))) : [pq[0] - prx, pq[1] - pry, pq[0] + prx, pq[1] + pry];
    hit(...box, 'spot', 'pond', tr('focus.pond'));
  }
  // decor (world-culled via inView; foreground overhang trees render after main diorama)
  for (const o of decor) {
    if (o.hide) continue;
    if (cam.perspective && o.kind === 'tree' && !o.grove && o.x > 10 && o.x < 43 && o.z > 5.5 && o.seed % 3 !== 0) continue;
    const at = o.kind === 'prop' ? (o.p === 'stones' ? siteAt('stonepile') : o.p === 'well' ? siteAt('well') : o) : o;
    if (!inView(at.x, at.z, 6, 5)) continue;
    if (o.kind === 'tree') {
      if (!top && !cam.perspective && !o.grove && o.z <= -6) {
        const [half, rise] = treeLimits(o);
        foreground.push({ k: depthKey(o.x, o.z), fn: (ctx) => drawDecorStatic(ctx, o),
          occlusion: solid(o, o.x, o.z, half, rise, 'local') });
      } else {
        treeItem(o, t);
      }
      continue;
    }
    const dimTop = top && (o.kind === 'rock' || o.kind === 'bush');
    add(at.x, at.z, (ctx) => {
      const p = P(o.x, o.z, 0);
      const sc = sceneryScale(at.x, at.z);
      if (dimTop) ctx.globalAlpha = 0.55;
      if (o.kind === 'bush') A.blit(ctx, A.bushSprite(o.seed, o.col), p[0], p[1], sc);
      else if (o.kind === 'rock') A.blit(ctx, A.rockSprite(o.seed, o.s), p[0], p[1], sc);
      else if (o.kind === 'flowers') A.blit(ctx, A.flowerSprite(o.seed), p[0], p[1], sc);
      else if (o.kind === 'lamp') {
        const s = A.propSprite('lamp');
        A.blit(ctx, s, p[0], p[1], sc);
        const idx = [9.5, 17.5, 26, 34, 42.5, 49].indexOf(o.x);
        const lit = idx < live.lampsLit || (isNight() && S.day < 0.21);
        const k = cam.ks * sc;
        if (lit) light(p[0] + k * 0.35, p[1] - k * 1.7, k * 1.9, PAL.emberHot, 0.55 * Math.max(night, 0.2), 0.82);
      } else if (o.kind === 'prop') {
        const s = A.propSprite(o.p);
        const pos = o.p === 'stones' ? siteAt('stonepile') : o.p === 'well' ? siteAt('well') : o;
        const q = Pc(pos.x, pos.z, 0);
        const psc = sceneryScale(pos.x, pos.z);
        A.blit(ctx, s, q[0], q[1], psc);
        if (o.p === 'well' && isHover('well')) hoverRing(ctx, q[0], q[1], cam.ks * psc * 1.1, PAL.cream, t);
        if (o.p === 'logs') spriteHit(s, q[0], q[1], 'lumber', 'lumber', tr('lbl.logs'), psc);
        if (o.p === 'stones') spriteHit(s, q[0], q[1], 'quarry', 'stones', tr('lbl.stones'), psc);
        if (o.p === 'hay' || o.p === 'well') spriteHit(s, q[0], q[1], o.p === 'hay' ? 'farm' : 'info', o.p, tr(o.p === 'hay' ? 'lbl.hay' : 'lbl.well'), psc);
      }
      if (dimTop) ctx.globalAlpha = 1;
    }, 0, solid(o, at.x, at.z, 2.8, 3.1, 'whole', o.p === 'well' ? 'plaza' : null));
  }
  // castle + core + per-core braziers
  const cz = coreZ();
  add(CORE_X, cz, (ctx) => {
    const p = Pc(CORE_X, cz, 0);
    const s = A.castleSprite(1 + projLvl('keep'));
    const pSc = sceneryScale(CORE_X, cz);
    const scale = pSc, k = cam.ks * scale;
    castShadow(ctx, p[0], p[1], 8.2, top ? 4.4 : 6.2, scale, night);
    A.blit(ctx, s, p[0], p[1], scale);
    spriteHit(s, p[0], p[1], 'castle', 'castle', tr('lbl.castle'), scale);
    // the camera's castle-end limit is held to the castle as drawn (cam.js LANDMARKS), not to a guess
    if (!top && !cam.perspective) { const kk = cam.ks; setLandmarkExtent('castle', { x0: CORE_X - (s.ax * scale) / kk, x1: CORE_X + ((s.w - s.ax) * scale) / kk, z: cz, top: (s.ay * scale) / (kk * cam.heightF) }); }
    if (isHover('castle')) hoverRing(ctx, p[0], p[1], k * 2.8, PAL.cream, t);
    const m = s.meta;
    // per-core braziers along the battlement: flame height = that core's load
    const cores = tele.cores.length ? tele.cores : [tele.s.cpu];
    const n = Math.min(16, cores.length);
    const [bx0, bx1, by, by1 = by] = m.battlement;
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0.5 : i / (n - 1);
      const x = p[0] + (bx0 + (bx1 - bx0) * u) * k, y = p[1] + lerp(by, by1, u) * k;
      const ld = clamp(cores[i] || 0);
      const fh = k * (0.15 + ld * 0.65) * (1 + Math.sin(t * 13 + i * 2.1) * 0.12);
      ctx.fillStyle = PAL.stoneDark; ctx.fillRect(x - k * 0.12, y - 1, k * 0.24, k * 0.14);
      ctx.fillStyle = mixHex(PAL.ember, PAL.emberHot, ld);
      ctx.beginPath(); ctx.moveTo(x - k * 0.1, y - 1); ctx.quadraticCurveTo(x - k * 0.08, y - fh * 0.6, x, y - fh); ctx.quadraticCurveTo(x + k * 0.08, y - fh * 0.6, x + k * 0.1, y - 1); ctx.fill();
      light(x, y - fh * 0.5, k * (0.6 + ld * 1.3), PAL.ember, 0.35 + night * 0.5);
    }
    // Core crystal
    const cy = p[1] + m.coreY * k, cx = p[0] + (m.coreX || 0) * k;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    A.drawCore(ctx, cx, cy, k, t, S.core.hp / S.core.max, pulse);
    lightSignal(cx, cy, k * (2.0 + pulse * 0.5 + live.corePulse * 1.4), PAL.core, 0.42 + night * 0.32 + live.corePulse * 0.28);
    for (const [lx, ly] of m.lights.concat(m.extraLights || [])) light(p[0] + lx * k, p[1] + ly * k, k * 1.15, PAL.emberHot, night * 0.54, 0.85);
    // pennants for each completed relic set fly from the battlement
    const sets = Object.keys(RELIC_SETS).filter(setDone);
    sets.forEach((set, i) => { const x = p[0] + (m.battlement[0] + 0.6 + i * 0.9) * k, y = p[1] + m.battlement[2] * k; A.drawBanner(ctx, x, y, k * 0.7, t + i * 1.3, { crown: PAL.gold, wild: PAL.sage, deep: PAL.peach, star: PAL.lavender }[set], 0.7); });
    // flags flutter faster with network traffic
    const rank = S.rank || 0;
    const cols = [PAL.sky, PAL.sky, PAL.coral, PAL.mustard, PAL.lavender, PAL.gold, PAL.teal, PAL.rose];
    const bn = S.banner || {}, bcol = bn.c ? PAL[bn.c] : cols[rank], bs = k * (1 + rank * 0.08);
    m.flagTops.forEach(([fx, fy], i) => {
      const bx = p[0] + fx * k, by = p[1] + fy * k, sp = 0.6 + tele.s.net * 1.6;
      A.drawBanner(ctx, bx, by, bs, t + i, bcol, sp);
      if (bn.e) Gs.drawEmblem(ctx, bx + bs * 0.4, by + bs * 0.2 + Math.sin((t + i) * 5 * sp - 1.8) * 0.035 * bs, bs * 0.3, bn.e, alpha(PAL.cream, 0.95));
    });
    castleDress(ctx, p[0], p[1], k, m, t, night, light);
    if (live.dimFlash > 0) lightSignal(cx, cy, k * 9 * live.dimFlash, PAL.coreHot, 0.55 * live.dimFlash);
  }, -0.5, solid('keep', CORE_X, cz, 7, 13, 'local', 'keep', cam.perspective ? 2.4 : 1));
  // houses
  for (const h of S.houses) {
    const hs = houseSpot(h);
    if (!onScreenX(hs.x)) continue;
    add(hs.x, hs.z, (ctx) => {
      const p = Pc(hs.x, hs.z, 0);
      const sc = sceneryScale(hs.x, hs.z), k = cam.ks * sc;
      if (h.lvl <= 0) {
        const s = A.plotSprite();
        A.blit(ctx, s, p[0], p[1], sc);
        const sg = A.propSprite('sign');
        A.blit(ctx, sg, p[0] - k * 0.6, p[1] + 1, 0.7 * sc);
        const aff = canAfford(COSTS.house[0]);
        if (aff || isHover(h)) hoverRing(ctx, p[0], p[1], k * 1.3, aff ? PAL.gold : PAL.cream, t);
        hit(p[0] - k * 1.4, p[1] - k * 1.4, p[0] + k * 1.4, p[1] + k * 0.4, 'house', h, tr('lbl.plot'));
        return;
      }
      const s = A.houseSprite(h);
      const pop = h.flash > 0 ? 1 + Math.sin(h.flash * Math.PI) * 0.08 : 1;
      castShadow(ctx, p[0], p[1], h.style === 'thatch' ? 3.8 : 3.0, h.style === 'tall' ? 4.4 : 3.2, sc * pop, night);
      A.blit(ctx, s, p[0], p[1], sc * pop);
      if (s.meta.wash != null) iwLaundry(ctx, p[0], p[1], k * pop, s.meta.wash, h.seed || 0, atm.t, atm.wind);   // Inkwell: washing that flaps
      spriteHit(s, p[0], p[1], 'house', h, tr('lbl.cottage'), sc * pop);
      if (isHover(h)) hoverRing(ctx, p[0], p[1], k * 2, PAL.cream, t);
      const winOn = night > 0.25 || S.weather.rain > 0.5;
      if (winOn) for (const [lx, ly] of s.meta.lights) {
        const x = p[0] + lx * k, y = p[1] + ly * k;
        ctx.fillStyle = alpha(PAL.emberHot, 0.85 * Math.max(night, 0.4));
        ctx.beginPath(); ctx.ellipse(x, y, k * 0.17, k * 0.2, 0, 0, TAU); ctx.fill();
        light(x, y, k * 1.1, PAL.emberHot, Math.max(night, 0.25) * 0.58, 0.85);
      }
    }, 0, h.lvl > 0 ? solid(h, hs.x, hs.z, 4, 6.8) : null);
  }
  // granary (RAM sacks)
  {
    const g = siteAt('granary');
    add(g.x, g.z, (ctx) => {
      const p = Pc(g.x, g.z, 0);
      const sc = sceneryScale(g.x, g.z), k = cam.ks * sc;
      const s = A.granarySprite();
      castShadow(ctx, p[0], p[1], 3.7, 3.6, sc, night);
      A.blit(ctx, s, p[0], p[1], sc);
      if (isHover('granary')) hoverRing(ctx, p[0], p[1], k * 1.8, PAL.cream, t);
      spriteHit(s, p[0], p[1], 'farm', 'granary', tr('lbl.granary'), sc);
      // memory is read from the four silos beside it (vitals.js)
    }, 0, solid('granary', g.x, g.z, 3.9, 4.8));
  }
  // windmill (CPU)
  {
    const m = siteAt('mill');
    add(m.x, m.z, (ctx) => {
      const p = Pc(m.x, m.z, 0);
      const sc = sceneryScale(m.x, m.z), k = cam.ks * sc;
      const s = A.windmillSprite();
      castShadow(ctx, p[0], p[1], 2.6, 5.2, sc, night);
      A.blit(ctx, s, p[0], p[1], sc);
      if (isHover('mill')) hoverRing(ctx, p[0], p[1], k * 1.6, PAL.cream, t);
      const hx = p[0] + s.meta.hub[0] * k, hy = p[1] + s.meta.hub[1] * k;
      hit(hx - k * 1.18, hy - k * 0.7, hx + k * 1.18, p[1], 'farm', 'mill', tr('lbl.mill'));
      ctx.save(); ctx.translate(hx, hy);
      if (top) ctx.scale(1, 0.75);
      ctx.rotate(live.millAngle);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = PAL.wood2; ctx.fillRect(-k * 0.05, 0, k * 0.1, k * 2.3);
        ctx.fillStyle = alpha(PAL.cream, 0.92); ctx.fillRect(k * 0.07, k * 0.4, k * 0.42, k * 1.8);
        ctx.strokeStyle = alpha(PAL.wood2, 0.55); ctx.lineWidth = 1; ctx.strokeRect(k * 0.07, k * 0.4, k * 0.42, k * 1.8);
        ctx.beginPath();
        for (let r = 1; r <= 3; r++) { const ry = k * (0.4 + r * 0.45); ctx.moveTo(k * 0.07, ry); ctx.lineTo(k * 0.49, ry); }
        ctx.stroke();
      }
      ctx.fillStyle = PAL.woodDark; ctx.beginPath(); ctx.arc(0, 0, k * 0.16, 0, TAU); ctx.fill();
      ctx.restore();
      for (const [lx, ly] of s.meta.lights) light(p[0] + lx * k, p[1] + ly * k, k * 1.05, PAL.emberHot, night * 0.5, 0.85);
    }, 0, solid('mill', m.x, m.z, 3.1, 7.7));
  }
  // forge (GPU)
  {
    const f = siteAt('forge');
    add(f.x, f.z, (ctx) => {
      const p = Pc(f.x, f.z, 0);
      const sc = sceneryScale(f.x, f.z), k = cam.ks * sc;
      const s = A.forgeSprite();
      castShadow(ctx, p[0], p[1], 3.2, 3.0, sc, night);
      A.blit(ctx, s, p[0], p[1], sc);
      if (isHover('forge')) hoverRing(ctx, p[0], p[1], k * 1.6, PAL.cream, t);
      spriteHit(s, p[0], p[1], 'info', 'forge', tr('lbl.forge'), sc);
      const g = tele.s.gpu;
      if (cam.perspective) {
        const [ox, oy] = s.meta.fire, fx = p[0] + ox * k, fy = p[1] + oy * k;
        drawFire(ctx, fx, fy + k * 0.17, k * 0.46, k * (0.38 + g * 0.48), { heat: 0.38 + g * 0.62, t: atm.t, seed: 3.1 });
        lightSignal(fx, fy, k * (0.8 + g), PAL.ember, 0.25 + g * 0.24);
        return;
      }
      if (RIG && s.meta.hearth) { forgeHearth(ctx, p, k, s.meta, g, night); return; }
      const fx = p[0] + s.meta.fire[0] * k, fy = p[1] + s.meta.fire[1] * k;
      const fl = 0.6 + 0.4 * Math.sin(t * 11) * Math.sin(t * 7.3);
      ctx.fillStyle = mixHex(PAL.ember, PAL.emberHot, g);
      ctx.beginPath(); ctx.ellipse(fx, fy, k * (0.35 + g * 0.2), k * (0.25 + g * 0.35 * fl), 0, 0, TAU); ctx.fill();
      light(fx, fy, k * (1.1 + g * 1.5) * (0.9 + fl * 0.15), PAL.ember, 0.34 + g * 0.26);
      const cx = p[0] + s.meta.chimney[0] * k, cy = p[1] + s.meta.chimney[1] * k;
      light(cx, cy, k * (0.5 + g * 0.9), PAL.emberHot, 0.24 + g * 0.36);
    }, 0, solid('forge', f.x, f.z, 3.5, 4.8));
  }
  // mine (Disk)
  {
    const m = siteAt('mine');
    add(m.x, m.z, (ctx) => {
      const p = Pc(m.x, m.z, 0);
      const sc = sceneryScale(m.x, m.z) * (top ? 0.86 : 1), k = cam.ks * sc;
      const s = A.mineSprite();
      castShadow(ctx, p[0], p[1], 5.6, 2.8, sc, night);
      A.blit(ctx, s, p[0], p[1], sc);
      if (isHover('mine')) hoverRing(ctx, p[0], p[1], k * 1.7, PAL.cream, t);
      spriteHit(s, p[0], p[1], 'quarry', 'mine', tr('lbl.mine'), sc);
      const lx = p[0] + s.meta.lantern[0] * k, ly = p[1] + s.meta.lantern[1] * k;
      ctx.fillStyle = PAL.emberHot; ctx.fillRect(lx - 2, ly - 2, 4, 5);
      lightSignal(lx, ly, k * (1.3 + tele.s.disk * 1.5) * (0.9 + Math.random() * 0.15 * tele.s.disk), PAL.emberHot, 0.4 + night * 0.5);
    }, -0.2, WORKSHOP ? { key: 'mine', id: 'mine', cover: 'local', mask: (g) => { const y = mineYard(); g.fillStyle = '#000'; g.beginPath(); y.pts.forEach(([x, z], i) => { const q = Pc(x, z, 0); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); g.lineWidth = cam.ks * 0.6; g.fill(); g.stroke(); const q = Pc(y.pile[0] ?? y.pile.x, y.pile[1] ?? y.pile.z, 0); g.beginPath(); g.ellipse(q[0], q[1] - cam.ks * 0.3, cam.ks * 0.9, cam.ks * 0.6, 0, 0, TAU); g.fill(); }, bounds: () => {
      // the mine is its whole yard: hill, loop, tipple and pile share one footprint, so a focus on it clears whatever stands in front
      const b = mineYard().box, hill = worldBox(m.x, m.z, 5.1, 5.5, 1);
      return boundsOf([[hill[0], hill[1]], [hill[2], hill[3]], Pc(b.x0, b.z0, 0), Pc(b.x1, b.z0, 0), Pc(b.x0, b.z1, 0), Pc(b.x1, b.z1, 0)], cam.ks * 0.4);
    } } : solid('mine', m.x, m.z, 5.1, 5.5, 'local', 'mine'));
  }
  // ore carts (clickable, occludable, spoked wheels rotating with phase)
  for (const c of live.carts) {
    if (!inView(c.x, c.z, 4, 3)) continue;
    add(c.x, c.z, (ctx) => {
      const p = Pc(c.x, c.z, 0);
      const k = cam.ks * sceneryScale(c.x, c.z);
      const dir = c.dir >= 0 ? 1 : -1;
      if (LANTERN && cam.perspective) {
        // Lantern Ink: the cart turns with the track under it, and its wheels stand on the two rails
        const yq = mineYard().atS(c.s || 0), hl = Math.hypot(yq[2], yq[3]) || 1;
        const o = drawOreCart(ctx, p, k, c, yq[2] / hl, yq[3] / hl, night);
        light(o.lantern[0], o.lantern[1], k * (0.9 + night * 0.9), PAL.emberHot, 0.28 + night * 0.52);
        if (isHover(c)) hoverRing(ctx, p[0], p[1], k * 1.1, PAL.cream, t);
        hit(p[0] - k * 0.85, p[1] - k * 1.18, p[0] + k * 0.85, p[1] + k * 0.22, 'cart', c, tr('lbl.cart'));
        return;
      }
      // contact shadow on rails
      ctx.fillStyle = alpha(PAL.ink, 0.28);
      ctx.beginPath(); ctx.ellipse(p[0], p[1] - k * 0.04, k * 0.68, k * 0.16, 0, 0, TAU); ctx.fill();
      // hopper body (warm lit wooden planks + iron bands)
      ctx.fillStyle = PAL.wood;
      ctx.beginPath();
      ctx.moveTo(p[0] - 0.64 * k, p[1] - 0.80 * k);
      ctx.lineTo(p[0] + 0.64 * k, p[1] - 0.80 * k);
      ctx.lineTo(p[0] + 0.50 * k, p[1] - 0.25 * k);
      ctx.lineTo(p[0] - 0.50 * k, p[1] - 0.25 * k);
      ctx.closePath(); ctx.fill();
      // lower shade belly + top rim highlight
      ctx.fillStyle = alpha(shade(PAL.wood, 0.28), 0.55);
      ctx.beginPath();
      ctx.moveTo(p[0] - 0.56 * k, p[1] - 0.50 * k);
      ctx.lineTo(p[0] + 0.56 * k, p[1] - 0.50 * k);
      ctx.lineTo(p[0] + 0.50 * k, p[1] - 0.25 * k);
      ctx.lineTo(p[0] - 0.50 * k, p[1] - 0.25 * k);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = alpha(tint(PAL.wood, 0.28), 0.7); ctx.lineWidth = Math.max(1, k * 0.07);
      ctx.beginPath(); ctx.moveTo(p[0] - 0.64 * k, p[1] - 0.80 * k); ctx.lineTo(p[0] + 0.64 * k, p[1] - 0.80 * k); ctx.stroke();
      // vertical iron/wood straps
      ctx.strokeStyle = alpha(PAL.ink, 0.72); ctx.lineWidth = Math.max(1, k * 0.06);
      ctx.strokeRect(p[0] - 0.28 * k, p[1] - 0.78 * k, k * 0.04, k * 0.52);
      ctx.strokeRect(p[0] + 0.24 * k, p[1] - 0.78 * k, k * 0.04, k * 0.52);
      ctx.beginPath();
      ctx.moveTo(p[0] - 0.64 * k, p[1] - 0.80 * k); ctx.lineTo(p[0] + 0.64 * k, p[1] - 0.80 * k);
      ctx.lineTo(p[0] + 0.50 * k, p[1] - 0.25 * k); ctx.lineTo(p[0] - 0.50 * k, p[1] - 0.25 * k); ctx.closePath();
      ctx.stroke();
      // spoked iron wheels rotating with travel distance
      const spin = (c.phase || 0) * 4.5;
      for (const dx of [-0.36, 0.36]) {
        const wx = p[0] + dx * k, wy = p[1] - k * 0.16, wr = k * 0.16;
        ctx.fillStyle = '#474557';
        ctx.beginPath(); ctx.arc(wx, wy, wr, 0, TAU); ctx.fill();
        ctx.strokeStyle = alpha(PAL.cream, 0.45); ctx.lineWidth = Math.max(0.8, k * 0.035);
        for (let a = 0; a < 2; a++) {
          const ang = spin + a * (Math.PI / 2);
          ctx.beginPath(); ctx.moveTo(wx - Math.cos(ang) * wr * 0.8, wy - Math.sin(ang) * wr * 0.8);
          ctx.lineTo(wx + Math.cos(ang) * wr * 0.8, wy + Math.sin(ang) * wr * 0.8); ctx.stroke();
        }
        ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(wx, wy, wr * 0.26, 0, TAU); ctx.fill();
      }
      // heaped ore + gleaming core crystal when loaded
      if (c.load) {
        for (const [dx, dy, col] of [[-0.32, 0.02, PAL.stone2], [0.28, 0.03, PAL.stone2], [-0.08, -0.14, PAL.stone], [0.12, -0.09, tint(PAL.stone, 0.18)]]) {
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(p[0] + dx * k, p[1] - 0.82 * k + dy * k, k * 0.17, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = PAL.core;
        ctx.beginPath();
        ctx.moveTo(p[0] - 0.05 * k, p[1] - 1.12 * k);
        ctx.lineTo(p[0] + 0.10 * k, p[1] - 0.94 * k);
        ctx.lineTo(p[0] - 0.03 * k, p[1] - 0.82 * k);
        ctx.lineTo(p[0] - 0.15 * k, p[1] - 0.96 * k);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = PAL.cream; ctx.fillRect(p[0] - 0.04 * k, p[1] - 1.05 * k, Math.max(1.5, k * 0.06), Math.max(1.5, k * 0.06));
      }
      // tiny warm front lantern
      const lx = p[0] + dir * k * 0.56, ly = p[1] - k * 0.58;
      ctx.fillStyle = PAL.emberHot;
      ctx.beginPath(); ctx.arc(lx, ly, Math.max(1.4, k * 0.07), 0, TAU); ctx.fill();
      light(lx, ly, k * (0.9 + night * 0.9), PAL.emberHot, 0.28 + night * 0.52);
      if (isHover(c)) hoverRing(ctx, p[0], p[1], k * 1.1, PAL.cream, t);
      hit(p[0] - k * 0.85, p[1] - k * 1.18, p[0] + k * 0.85, p[1] + k * 0.22, 'cart', c, tr('lbl.cart'));
    }, 0, {
      key: 'cart:' + c.id, id: 'cart:' + c.id,
      figure: true,
      bounds: () => worldBox(c.x, c.z, 1.4, 1.3),
      frame: () => worldBox(c.x, c.z, 1.4, 1.3),
      hit: (h) => h.kind === 'cart' && h.ref === c,
    });
  }
  // fields: hit regions (drawn on the ground pass)
  for (const f of [SITES.field1, SITES.field2]) {
    const corners = [Pc(f.x0, f.z0), Pc(f.x1, f.z0), Pc(f.x1, f.z1), Pc(f.x0, f.z1)];
    const xs = corners.map(p => p[0]), ys = corners.map(p => p[1]);
    hit(Math.min(...xs), Math.min(...ys) - cam.ks * 0.8, Math.max(...xs), Math.max(...ys), 'farm', 'field', tr('lbl.field'));
  }
  // side-view town curtain wall wings extending north & south from the gatehouse flank
  if (!top && onScreenX(GATE_X, 5)) {
    const wx = GATE_X + 0.95;
    const drawWing = (z0, z1, hU) => {
      const zMid = (z0 + z1) / 2;
      add(wx, zMid, (ctx) => {
        const a = Pc(wx, z0, 0), b = Pc(wx, z1, 0), k = cam.ks;
        if (cam.perspective) {
          const face = S.gate.lvl < 2 ? PAL.wood : PAL.stone;
          const wall = (verts, color) => {
            ctx.beginPath();
            verts.forEach(([x, z, y], i) => { const p = P(x, z, y); i ? ctx.lineTo(...p) : ctx.moveTo(...p); });
            ctx.closePath(); ctx.fillStyle = color; ctx.fill();
            ctx.strokeStyle = alpha(PAL.ink, 0.48); ctx.lineWidth = 1.15; ctx.stroke();
          };
          const lx = wx - 0.26, rx = wx + 0.26, y = hU * 1.32;
          wall([[rx, z0, 0], [rx, z1, 0], [rx, z1, y], [rx, z0, y]], shade(face, 0.15));
          wall([[lx, z0, 0], [rx, z0, 0], [rx, z0, y], [lx, z0, y]], face);
          wall([[lx, z0, y], [rx, z0, y], [rx, z1, y], [lx, z1, y]], tint(face, 0.23));
          for (let z = z1 - 0.49; z >= z0; z -= 0.59) {
            wall([[rx, z, y], [rx, z + 0.28, y], [rx, z + 0.28, y + 0.32], [rx, z, y + 0.32]], face);
            wall([[lx, z, y + 0.32], [rx, z, y + 0.32], [rx, z + 0.28, y + 0.32], [lx, z + 0.28, y + 0.32]], tint(face, 0.24));
          }
          return;
        }
        const h = hU * k, th = k * 0.56, lx = a[0] - th * 0.52, mx = a[0] + th * 0.04, rx = a[0] + th * 0.48;
        const y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
        const wood = S.gate.lvl < 2;
        const face = wood ? PAL.wood : mixHex(PAL.stone, PAL.stone2, 0.32);
        const side = shade(face, 0.24);
        const rim = tint(face, 0.22);
        // right-cast shadow
        ctx.fillStyle = alpha(PAL.ink, 0.16);
        ctx.beginPath(); ctx.moveTo(rx, y0); ctx.lineTo(rx + th * 1.1, y0 + k * 0.08);
        ctx.lineTo(rx + th * 1.1, y1 + k * 0.08); ctx.lineTo(rx, y1); ctx.closePath(); ctx.fill();
        // lit west wall face & shaded east return running along depth
        ctx.fillStyle = face;
        ctx.fillRect(lx, y0 - h, mx - lx, y1 - (y0 - h));
        ctx.fillStyle = side;
        ctx.fillRect(mx, y0 - h, rx - mx, y1 - (y0 - h));
        // sunlit wall walk rim on top
        ctx.fillStyle = rim;
        ctx.fillRect(lx, y0 - h, rx - lx, Math.max(1.5, k * 0.12));
        // courses / stakes along the run
        if (!wood) {
          ctx.strokeStyle = alpha(PAL.ink, 0.22); ctx.lineWidth = 0.9;
          for (let yy = y0 - h + k * 0.42; yy < y1; yy += k * 0.42) {
            ctx.beginPath(); ctx.moveTo(lx, yy); ctx.lineTo(rx, yy); ctx.stroke();
          }
        } else {
          ctx.strokeStyle = alpha(PAL.woodDark, 0.55); ctx.lineWidth = Math.max(1, k * 0.05);
          for (let px = lx + k * 0.12; px < rx; px += k * 0.16) {
            ctx.beginPath(); ctx.moveTo(px, y0 - h); ctx.lineTo(px, y1); ctx.stroke();
          }
        }
        // merlons / timber stakes
        const steps = 6;
        for (let i = 0; i < steps; i++) {
          const u = (i + 0.5) / steps, py = lerp(a[1], b[1], u) - h;
          if (wood) {
            ctx.fillStyle = PAL.woodDark;
            ctx.beginPath(); ctx.moveTo(lx, py + k * 0.04); ctx.lineTo(mx, py - k * 0.26); ctx.lineTo(rx, py + k * 0.04); ctx.closePath(); ctx.fill();
          } else if (i % 2 === 0) {
            ctx.fillStyle = face; ctx.fillRect(lx, py - k * 0.28, mx - lx, k * 0.28);
            ctx.fillStyle = side; ctx.fillRect(mx, py - k * 0.28, rx - mx, k * 0.28);
            ctx.fillStyle = rim; ctx.fillRect(lx, py - k * 0.28, rx - lx, k * 0.08);
          }
        }
        ctx.strokeStyle = alpha(PAL.ink, 0.65); ctx.lineWidth = Math.max(1, k * 0.045);
        ctx.strokeRect(lx, y0 - h, rx - lx, y1 - (y0 - h));
      }, 0, solid('wall:' + zMid, wx, zMid, 1.2, hU * 1.3, 'local', 'gate'));
    };
    drawWing(1.6, 6.4, 1.45);
    drawWing(-5.2, -1.6, 0.68);
  }
  // gate
  add(GATE_X, 0, (ctx) => {
    const p = Pc(GATE_X, 0, 0);
    const sc = sceneryScale(GATE_X, 0), k = cam.ks * sc;
    const hpU = S.gate.hp / S.gate.max;
    const s = A.gateSprite(S.gate.lvl, S.loc !== 'vale', hpU);
    const broken = S.gate.hp <= 0;
    if (!top) castShadow(ctx, p[0], p[1], 3.4, 4.4, sc, night);
    A.blit(ctx, s, p[0], p[1], sc, top && cam.mirror);
    // the gate door: lowers when broken, shakes when hit
    const dw = s.meta.doorW * k, dt = s.meta.doorTop * k;
    const shake = live.enemies.some((e) => e.hp > 0 && e.atk > 0.85 && e.x < GATE_X + 3) ? (Math.random() - 0.5) * 2 : 0;
    if (!s.meta.projected && !broken) {
      ctx.fillStyle = mixHex(S.gate.lvl >= 2 ? PAL.wood : PAL.wood2, '#5d4a52', 1 - hpU);
      ctx.fillRect(p[0] - dw / 2 + shake, p[1] + dt, dw, -dt);
      ctx.strokeStyle = alpha(PAL.woodDark, 0.8); ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(p[0] - dw / 2 + (dw * i) / 4 + shake, p[1] + dt); ctx.lineTo(p[0] - dw / 2 + (dw * i) / 4 + shake, p[1]); ctx.stroke(); }
      if (S.gate.lvl >= 3) { ctx.fillStyle = '#6f6d80'; ctx.fillRect(p[0] - dw / 2 + shake, p[1] + dt * 0.7, dw, 2); ctx.fillRect(p[0] - dw / 2 + shake, p[1] + dt * 0.3, dw, 2); }
    } else if (!s.meta.projected) {
      ctx.fillStyle = alpha('#3c3147', 0.5); ctx.fillRect(p[0] - dw / 2, p[1] + dt, dw, -dt);
      ctx.fillStyle = PAL.wood2; ctx.save(); ctx.translate(p[0] - dw / 2, p[1]); ctx.rotate(-0.3); ctx.fillRect(0, -3, dw * 0.6, 4); ctx.restore();
    }
    spriteHit(s, p[0], p[1], 'gate', 'gate', tr('lbl.gate'), sc);
    if (isHover('gate')) hoverRing(ctx, p[0], p[1], k * 2.4, PAL.cream, t);
    for (const [tx, ty] of s.meta.torches) {
      const x = p[0] + tx * k, y = p[1] + ty * k;
      ctx.fillStyle = PAL.emberHot; ctx.beginPath(); ctx.ellipse(x, y, k * 0.1, k * 0.18 * (1 + Math.sin(t * 12 + tx) * 0.2), 0, 0, TAU); ctx.fill();
      light(x, y, k * 2.2, PAL.ember, 0.3 + night * 0.6);
    }
  }, top ? 0 : 0.5, {
    ...solid('gate', GATE_X, 0, top ? cam.W / cam.ks : 5.7, 7.9, 'local', 'gate'),
    frame: () => worldBox(GATE_X, 0, 5, top ? 2.65 : 5.9),
  });
  // tower plots + towers
  S.towers.forEach((tw, i) => {
    const tp = towerSpot(tw);
    if (!onScreenX(tp.x)) return;
    add(tp.x, tp.z, (ctx) => {
      const p = Pc(tp.x, tp.z, 0);
      const sc = sceneryScale(tp.x, tp.z), k = cam.ks * sc;
      if (!tw.type) {
        const s = A.plotSprite();
        A.blit(ctx, s, p[0], p[1], sc);
        const aff = canAfford(COSTS.archer[0]);
        hoverRing(ctx, p[0], p[1], k * 1.3, aff ? PAL.gold : PAL.cream, t);
        if (aff) { const gy = p[1] - k * (1.1 + Math.sin(t * 3) * 0.15); ctx.fillStyle = alpha(PAL.gold, 0.9); ctx.font = `600 ${Math.round(k * 0.9)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.fillText('+', p[0], gy); }
        hit(p[0] - k * 1.3, p[1] - k * 1.6, p[0] + k * 1.3, p[1] + k * 0.5, 'tower', tw, tr('lbl.towerPlot'));
        return;
      }
      const s = A.towerSprite(tw.type, tw.lvl);
      const pop = tw.flash > 0 ? 1 + Math.sin(tw.flash * Math.PI) * 0.1 : 1;
      castShadow(ctx, p[0], p[1], 2.1, 5.2 + Math.min(tw.lvl, 5) * 0.7, sc * pop, night);
      A.blit(ctx, s, p[0], p[1], sc * pop);
      spriteHit(s, p[0], p[1], 'tower', tw, tr('lbl.' + tw.type), sc * pop);
      if (isHover(tw)) hoverRing(ctx, p[0], p[1], k * 1.6, PAL.cream, t);
      for (const [lx, ly] of s.meta.lights || []) light(p[0] + lx * k, p[1] + ly * k, k * 1.05, PAL.emberHot, night * 0.5, 0.85);
      if (tw.type === 'archer') {
        const mx = p[0] + s.meta.muzzle[0] * k, my = p[1] + s.meta.muzzle[1] * k;
        A.drawPerson(ctx, mx, my + k * 0.55, k * 0.8, archers[i] || (archers[i] = { cloth: 'sage', skin: PAL.skin, hair: '#6b4a3a', hat: 'hood', tool: 'bow', facing: 1, phase: 0, seed: i * 7 + 3, moving: false, h: 1 }), t);
        if (tw.lvl >= 3) A.drawBanner(ctx, p[0] + s.meta.flag[0] * k, p[1] + s.meta.flag[1] * k, k * 0.8, t, PAL.coral, 0.8 + tele.s.net);
      } else {
        const ox = p[0] + s.meta.orb[0] * k, oy = p[1] + s.meta.orb[1] * k + Math.sin(t * 2 + i) * k * 0.12;
        const ch = 1 - Math.max(0, tw.cd) / 2.4;
        ctx.fillStyle = mixHex(PAL.lavender, PAL.cream, ch);
        ctx.beginPath(); ctx.arc(ox, oy, k * (0.2 + ch * 0.08), 0, TAU); ctx.fill();
        if (tw.lvl >= 3) { ctx.strokeStyle = alpha(PAL.cream, 0.6); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(ox, oy, k * 0.55, k * 0.18, Math.sin(t) * 0.3, 0, TAU); ctx.stroke(); }
        lightSignal(ox, oy, k * (1.2 + ch * 1.2), PAL.lavender, 0.45 + night * 0.4);
      }
    }, 0, tw.type ? solid(tw, tp.x, tp.z, 3, 11) : null);
  });
  // rift
  const riftZ = roadZ(RIFT_X);
  add(RIFT_X, riftZ, (ctx) => {
    const p = Pc(RIFT_X, riftZ, 0);
    const sc = sceneryScale(RIFT_X, riftZ), k = cam.ks * sc;
    const fr = A.riftFrameSprite();
    const power = clamp(tele.s.cpu * 0.8 + live.riftPulse * 0.5);
    const rc = Rf.riftColors();
    if (top) { A.drawRift(ctx, p[0], p[1], k, t, power, true, rc); A.blit(ctx, fr, p[0], p[1] + k * 0.6, sc); }
    else { castShadow(ctx, p[0], p[1], 4.2, 4.0, sc, night); A.blit(ctx, fr, p[0], p[1], sc); A.drawRift(ctx, p[0], p[1], k, t, power, false, rc); }
    Rf.riftWeather(ctx, p[0], p[1], k, t, top);
    lightSignal(p[0], p[1] - (top ? 0 : k * 2), k * (2.2 + power * 1.6), rc.a, 0.30 + power * 0.26, top ? 0.62 : 1.15);
    hit(p[0] - k * 2.5, p[1] - k * (top ? 2 : 5), p[0] + k * 2.5, p[1] + k * 0.5, 'info', 'rift', tr('lbl.rift'));
  }, 0, solid('rift', RIFT_X, riftZ, 3.55, 6.2, 'local', 'rift', 2));
  // villagers
  for (const v of live.villagers) {
    if (v === visitor || !v.visible || !onScreenX(v.x, 2)) continue;
    add(v.x, v.z, (ctx) => {
      const p = Pc(v.x, v.z, 0);
      const pSc = sceneryScale(v.x, v.z), k = cam.ks * pSc;
      const sc = (v.emerge > 0 ? 1 - v.emerge : 1) * pSc;
      const sp = spotlit();
      if (sp && sp.v === v) {
        const pu = 0.5 + 0.5 * Math.sin(t * 5);
        ctx.strokeStyle = alpha(PAL.gold, 0.55 + pu * 0.4); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(p[0], p[1], k * (0.62 + pu * 0.1), k * (0.2 + pu * 0.04), 0, 0, TAU); ctx.stroke();
      }
      A.drawPerson(ctx, p[0], p[1], cam.ks * sc, v, t);
      if (v.tool === 'lantern' && (isNight() || S.day > 0.74)) light(p[0] + v.facing * k * 0.3, p[1] - k * 0.6, k * 1.8, PAL.emberHot, 0.6);
      if (v.lamp) light(p[0] + v.facing * k * 0.25, p[1] - k * 0.7, k * 1.6, PAL.emberHot, 0.45);
      hit(p[0] - k * 0.45, p[1] - k * 1.4, p[0] + k * 0.45, p[1], 'villager', v, v.job ? crewLabel(v) : nameOf(v.ni));
    }, 0, { ...solid(v, v.x, v.z, 1.5, 2.4, 'whole', 'v' + v.id), figure: true });
  }
  // guards
  for (const g of live.guards) {
    if (!onScreenX(g.x, 2)) continue;
    add(g.x, g.z, (ctx) => {
      const p = Pc(g.x, g.z, 0);
      const k = cam.ks * sceneryScale(g.x, g.z);
      const gg = g.action === 'thrust' ? { ...g, action: 'chop', actT: g.actT } : g;
      ctx.globalAlpha = g.state === 'ko' ? 0.75 : 1;
      A.drawPerson(ctx, p[0], p[1], k, gg, t);
      ctx.globalAlpha = 1;
      if (g.hp < g.max && g.hp > 0) hpBar(ctx, p[0], p[1] - k * 1.65, k * 0.9, g.hp / g.max, PAL.sky);
      hit(p[0] - k * 0.45, p[1] - k * 1.4, p[0] + k * 0.45, p[1], 'guard', g, tr('lbl.guard'));
    }, 0, { ...solid(g, g.x, g.z, 1.5, 2.4, 'whole', 'v' + g.id), figure: true });
  }
  // enemies
  for (const e of live.enemies) {
    if (!onScreenX(e.x, 3)) continue;
    add(e.x, e.z, (ctx) => {
      const p = Pc(e.x, e.z, 0);
      const pSc = sceneryScale(e.x, e.z), k = cam.ks * pSc;
      const appear = Math.min(1, e.spawnT * 2);
      let a = appear;
      if (e.hp <= 0) a = 1 - e.dieT * 2;
      ctx.globalAlpha = clamp(a);
      const sc = (e.hp <= 0 ? 1 + e.dieT * 0.6 : appear) * pSc;
      A.drawEnemy(ctx, p[0], p[1], cam.ks * sc, e, t);
      ctx.globalAlpha = 1;
      if (e.hp > 0) {
        if (e.rank) {
          lightSignal(p[0], p[1] - e.alt * k - e.size * k * 0.5, k * e.size * 1.6, e.auraColor, 0.25 + night * 0.4);
          for (let i = 0; i < e.rank; i++) { ctx.fillStyle = e.auraColor; ctx.beginPath(); ctx.arc(p[0] + (i - (e.rank - 1) / 2) * k * 0.35, p[1] - (e.alt + e.size * 1.45 + 0.35) * k, k * 0.12, 0, TAU); ctx.fill(); }
        }
        if (e.hp < e.max) hpBar(ctx, p[0], p[1] - (e.alt + e.size * 1.42) * k, k * (0.7 + e.size * 0.35), e.hp / e.max, e.rank ? e.auraColor : PAL.rose);
        const r = k * (0.5 + e.size * 0.3);
        hit(p[0] - r, p[1] - (e.alt + e.size * 1.3) * k, p[0] + r, p[1] + 2, 'enemy', e, e.rank ? `${tr('foe.' + e.kind)} ${'I'.repeat(e.rank)}${e.culprit ? ' · ' + e.culprit : ''}` : tr('foe.' + e.kind));
        if (isHover(e)) hoverRing(ctx, p[0], p[1], r * 1.2, S.smiteCd <= 0 ? PAL.core : PAL.cream, t);
      }
    });
  }
  // projectiles
  for (const pr of live.projectiles) {
    add(pr.x, pr.z, (ctx) => {
      const a = Pc(pr.x, pr.z, pr.y), b = P(pr.px, pr.pz, pr.py);
      if (pr.kind === 'arrow') {
        const ang = Math.atan2(a[1] - b[1], a[0] - b[0]), k = cam.ks;
        ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(ang);
        ctx.strokeStyle = alpha(PAL.cream, 0.5); ctx.lineWidth = Math.max(1.2, k * 0.07);   // the streak it leaves
        ctx.beginPath(); ctx.moveTo(-k * 1.5, 0); ctx.lineTo(-k * 0.7, 0); ctx.stroke();
        ctx.strokeStyle = alpha(PAL.ink, 0.7); ctx.lineWidth = Math.max(2.2, k * 0.12);   // dark under-stroke so it reads on sky and on snow
        ctx.beginPath(); ctx.moveTo(-k * 0.7, 0); ctx.lineTo(0, 0); ctx.stroke();
        ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = Math.max(1.3, k * 0.075);
        ctx.beginPath(); ctx.moveTo(-k * 0.7, 0); ctx.lineTo(0, 0); ctx.stroke();
        ctx.fillStyle = PAL.stone; ctx.beginPath(); ctx.moveTo(-k * 0.02, -Math.max(2, k * 0.1)); ctx.lineTo(k * 0.24, 0); ctx.lineTo(-k * 0.02, Math.max(2, k * 0.1)); ctx.closePath(); ctx.fill();
        ctx.fillStyle = PAL.coral; ctx.beginPath(); ctx.moveTo(-k * 0.7, 0); ctx.lineTo(-k * 0.86, -k * 0.11); ctx.lineTo(-k * 0.5, -0.5); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-k * 0.7, 0); ctx.lineTo(-k * 0.86, k * 0.11); ctx.lineTo(-k * 0.5, 0.5); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        ctx.strokeStyle = alpha(PAL.lavender, 0.5); ctx.lineWidth = Math.max(2, cam.ks * 0.26); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(a[0], a[1]); ctx.stroke();   // the comet's tail
        A.drawGlowSignal(ctx, a[0], a[1], cam.ks * 1.15, PAL.lavender, 0.75);
        ctx.fillStyle = alpha(PAL.ink, 0.5); ctx.beginPath(); ctx.arc(a[0], a[1], cam.ks * 0.22, 0, TAU); ctx.fill();
        ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.arc(a[0], a[1], cam.ks * 0.17, 0, TAU); ctx.fill();
        lightSignal(a[0], a[1], cam.ks * 2, PAL.lavender, 0.45);
      }
    }, -5);
  }
}

function hpBar(ctx, x, y, w, u, col) {
  ctx.fillStyle = 'rgba(59,46,69,0.52)';
  ctx.beginPath(); ctx.roundRect(x - w / 2 - 1, y - 1, w + 2, 5.5, 2.75); ctx.fill();
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y, Math.max(1.5, w * clamp(u)), 3.5, 1.75); ctx.fill();
  ctx.fillStyle = 'rgba(255,250,242,0.28)';
  ctx.fillRect(x - w / 2 + 0.5, y, Math.max(0, w * clamp(u) - 1), 1);
}

// ------------------------------------------------------------------ particles, birds, bolts
function drawParticles(ctx) {
  for (const p of live.particles) {
    if (!onScreenX(p.x, 2)) continue;
    const q = P(p.x, p.z, p.y);
    const u = p.t / p.life;
    const s = p.s * cam.ks;
    switch (p.type) {
      case 'smoke': {
        // a lazy plume: it widens, sways a little more as it climbs and dissolves without a visible edge
        const sway = Math.sin(p.t * 0.9 + p.x * 3.1) * s * 0.4 * u;
        A.drawPuff(ctx, q[0] + sway, q[1], Math.max(2, s * 1.7), Math.max(2, s * 1.45), p.col || PAL.stone2, 0.3 * Math.pow(Math.sin(u * Math.PI), 1.35)); break;
      }
      case 'spark': case 'ember':
        ctx.fillStyle = alpha(p.col || PAL.emberHot, 1 - u);
        ctx.fillRect(q[0] - s / 2, q[1] - s / 2, Math.max(1.5, s), Math.max(1.5, s)); break;
      case 'magic':
        ctx.fillStyle = alpha(p.col || PAL.lavender, 0.9 * (1 - u));
        ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1, s * (1 - u * 0.5)), 0, TAU); ctx.fill(); break;
      case 'chip':
        ctx.fillStyle = alpha(p.col || PAL.wood, 1 - u * 0.5); ctx.fillRect(q[0], q[1], Math.max(1.5, s), Math.max(1.5, s)); break;
      case 'dust':
        ctx.fillStyle = alpha(p.col || PAL.road, 0.45 * (1 - u)); ctx.beginPath(); ctx.arc(q[0], q[1], s * (0.6 + u), 0, TAU); ctx.fill(); break;
      case 'coin':
        ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.ellipse(q[0], q[1], Math.max(1.5, s) * Math.abs(Math.cos(p.t * 12)), Math.max(1.5, s), 0, 0, TAU); ctx.fill(); break;
      case 'wisp': {
        const a = Math.min(1, p.t * 3);
        A.drawGlowSignal(ctx, q[0], q[1], s * 3.2, p.col, 0.38 * a);
        ctx.fillStyle = alpha(PAL.coreHot, 0.9 * a); ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1.2, s * 0.9), 0, TAU); ctx.fill();
        lightSignal(q[0], q[1], s * 4.0, p.col, 0.38);
        break;
      }
      case 'leaf':
        ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(p.ph);
        ctx.fillStyle = alpha(p.col, Math.min(1, (1 - u) * 3)); ctx.beginPath(); ctx.ellipse(0, 0, Math.max(2, s), Math.max(1, s * 0.5), 0, 0, TAU); ctx.fill();
        ctx.restore(); break;
    }
  }
}
function drawBirds(ctx) {
  for (const b of live.birds) {
    const q = P(b.x, b.z, b.y);
    const s = Math.max(3, cam.ks * 0.32);
    const f = Math.sin(b.phase) * s * 0.7;
    if (cam.view === 'top') {
      const g = P(b.x, b.z, 0);
      ctx.fillStyle = 'rgba(59,46,69,0.15)'; ctx.beginPath(); ctx.ellipse(g[0] + 6, g[1], s, s * 0.4, 0, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = Math.max(1.2, s * 0.25);
    ctx.beginPath(); ctx.moveTo(q[0] - s, q[1] - f); ctx.quadraticCurveTo(q[0] - s * 0.4, q[1] - f * 0.2, q[0], q[1]); ctx.quadraticCurveTo(q[0] + s * 0.4, q[1] - f * 0.2, q[0] + s, q[1] - f); ctx.stroke();
    if (b.letter) { ctx.fillStyle = PAL.cream; ctx.fillRect(q[0] - s * 0.3, q[1] + 1, s * 0.6, s * 0.4); }
  }
}
function drawBolts(ctx, t) {
  for (const b of live.bolts) {
    const u = b.t / b.life;
    const g = P(b.x, b.z, b.y);
    if (b.pop) {
      // a hand-inked impact star: bright core, jagged rays, gone in a blink
      const k = 0.55 + u * 0.9, R = cam.ks * b.r * k * 1.5, n = b.big ? 9 : 7, fade = 1 - u * u;
      ctx.save(); ctx.translate(g[0], g[1]); ctx.rotate(b.rot + u * 0.4);
      ctx.beginPath();
      for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, rr = i % 2 ? R * 0.45 : R * (0.9 + ((i * 7) % 3) * 0.14); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath();
      ctx.fillStyle = alpha(b.col || PAL.cream, 0.92 * fade); ctx.fill();
      ctx.lineWidth = Math.max(1, cam.ks * 0.07); ctx.strokeStyle = alpha(PAL.ink, 0.55 * fade); ctx.stroke();
      ctx.fillStyle = alpha('#ffffff', 0.9 * fade); ctx.beginPath(); ctx.arc(0, 0, R * 0.32, 0, TAU); ctx.fill();
      ctx.restore();
    } else if (b.lightning) {
      const gx = g[0], gy = g[1], fade = 1 - u;
      ctx.strokeStyle = alpha(PAL.core, 0.35 * fade); ctx.lineWidth = Math.max(4, cam.ks * 0.36) * fade;
      ctx.beginPath(); let x = gx + (Math.random() - 0.5) * 16; ctx.moveTo(x, -10);
      const steps = 9, pts = [[x, -10]];
      for (let i = 1; i <= steps; i++) { x = lerp(x, gx, i / steps) + (Math.random() - 0.5) * cam.ks * (1 - i / steps) * 1.4; const yy = lerp(-10, gy - cam.ks * 0.5, i / steps); ctx.lineTo(x, yy); pts.push([x, yy]); }
      ctx.stroke();
      ctx.strokeStyle = alpha(PAL.coreHot, 0.92 * fade); ctx.lineWidth = Math.max(1.8, cam.ks * 0.15) * fade;
      ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
      lightSignal(gx, gy - cam.ks, cam.ks * 4.2 * fade, PAL.coreHot, fade * 0.62);
      ctx.fillStyle = alpha(PAL.coreHot, 0.3 * fade); ctx.beginPath(); ctx.ellipse(gx, gy, cam.ks * b.r * (0.45 + u), cam.ks * b.r * 0.28 * (0.45 + u), 0, 0, TAU); ctx.fill();
    } else if (b.beam) {
      const c = P(CORE_X, coreZ(), cam.view === 'top' ? 4 : 7.6);
      const cx = c[0], cy = c[1], fade = 1 - u;
      ctx.strokeStyle = alpha(PAL.core, 0.4 * fade); ctx.lineWidth = Math.max(4, cam.ks * 0.35) * fade;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(g[0], g[1] - cam.ks * 0.6); ctx.stroke();
      ctx.strokeStyle = alpha(PAL.coreHot, 0.9 * fade); ctx.lineWidth = Math.max(1.6, cam.ks * 0.14) * fade;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(g[0], g[1] - cam.ks * 0.6); ctx.stroke();
      lightSignal(g[0], g[1], cam.ks * 2.1, PAL.core, fade * 0.62);
    } else {
      const sy = cam.view === 'side' ? 0.3 : 0.6, fade = 1 - u;
      ctx.strokeStyle = alpha(PAL.lavender, 0.55 * fade); ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(g[0], g[1], cam.ks * b.r * u, cam.ks * b.r * u * sy, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = alpha(PAL.cream, 0.72 * fade); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(g[0], g[1], cam.ks * b.r * u * 0.72, cam.ks * b.r * u * sy * 0.72, 0, 0, TAU); ctx.stroke();
      lightSignal(g[0], g[1], cam.ks * 2.0, PAL.lavender, 0.48 * fade);
    }
  }
}

// ------------------------------------------------------------------ atmosphere
const fireflies = Array.from({ length: 26 }, (_, i) => ({ x: Math.random() * 100, z: (Math.random() - 0.5) * 12, y: 0.5 + Math.random() * 2, ph: Math.random() * 10 }));
// aerial perspective: the far field melts into the colour of the horizon sky
// Storybook Ink: the land steps back so the town, its people and its events lead. A quiet wash over the ground (drawn
// under every building and figure, so they keep full contrast) and a little more air on the far ridges.
function storyQuiet(ctx) {
  const air = mixHex(skyCols(S.day)[1], PAL.cream, 0.35);
  if (cam.view === 'side') {
    const hy = horizonY(), d = cam.groundY - hy;
    const g = ctx.createLinearGradient(0, hy - d * 0.45, 0, cam.H);
    g.addColorStop(0, alpha(air, 0));
    g.addColorStop(0.12, alpha(air, 0.16));
    g.addColorStop(0.35, alpha(air, 0.09));
    g.addColorStop(1, alpha(air, 0.12));
    ctx.fillStyle = g; ctx.fillRect(0, hy - d * 0.45, cam.W, cam.H - hy + d * 0.45);
  } else {
    ctx.fillStyle = alpha(air, 0.1); ctx.fillRect(0, 0, cam.W, cam.H);
  }
}
function drawHaze(ctx) {
  if (SB) storyQuiet(ctx);
  if (cam.view !== 'side') return;
  const hy = horizonY(), d = cam.groundY - hy;
  const bot = skyCols(S.day)[1];
  const g = ctx.createLinearGradient(0, hy - d * 0.38, 0, hy + d * 0.62);
  g.addColorStop(0, alpha(bot, 0));
  g.addColorStop(0.36, alpha(bot, 0.22));
  g.addColorStop(0.62, alpha(bot, 0.12));
  g.addColorStop(1, alpha(bot, 0));
  ctx.fillStyle = g; ctx.fillRect(0, hy - d * 0.38, cam.W, d * 1.0);
}
// vertical dock aerial perspective: distant wilds, far towers and Rift sit behind a breath of valley air
function drawTopDepthVeil(ctx) {
  if (cam.view !== 'top') return;
  const yGate = P(GATE_X, 0, 0)[1];
  const head = P(101, 0, 0)[1];
  const endY = Math.max(head + 40, yGate);
  if (endY <= 2) return;
  const air = mixHex(skyCols(S.day)[1], PAL.haze, 0.42);
  const topY = Math.min(0, head);
  const g = ctx.createLinearGradient(0, topY, 0, endY);
  g.addColorStop(0, alpha(air, 0.22));
  g.addColorStop(clamp((head * 1.05 - topY) / Math.max(1, endY - topY)), alpha(air, 0.15));
  g.addColorStop(0.75, alpha(air, 0.06));
  g.addColorStop(1, alpha(air, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cam.W, endY);
}
function drawFireflies(ctx, _t, night) {
  const t = atm.t;
  if (night < 0.3) {
    // by day: slow drifting pollen and dandelion fluff
    const a0 = (0.3 - night) / 0.3 * 0.42;
    for (let i = 0; i < 12; i++) {
      const f = fireflies[i];
      const x = ((f.x + t * (0.12 + (i % 3) * 0.06)) % 104) - 2, y = 1.4 + f.y * 0.7 + Math.sin(t * 0.28 + f.ph) * 0.65;
      if (!onScreenX(x)) continue;
      const q = P(x, f.z, y);
      ctx.fillStyle = alpha(PAL.cream, a0 * (0.55 + 0.45 * Math.sin(t * 0.5 + f.ph)));
      ctx.beginPath(); ctx.arc(q[0], q[1], 1.1 / Math.sqrt(zoomK()), 0, TAU); ctx.fill();
    }
    return;
  }
  for (const f of fireflies) {
    const x = f.x + Math.sin(t * 0.14 + f.ph) * 1.6, y = f.y + Math.sin(t * 0.35 + f.ph * 2) * 0.45;
    if (!onScreenX(x)) continue;
    const q = P(x, f.z, y);
    const a = (night - 0.3) * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.2 + f.ph * 5)));
    light(q[0], q[1], cam.ks * 0.85, PAL.glassLit, a * 0.85);
    ctx.fillStyle = alpha(PAL.cream, a); ctx.beginPath(); ctx.arc(q[0], q[1], 1.15 / Math.sqrt(zoomK()), 0, TAU); ctx.fill();
  }
}
// mist: broad soft banks that slowly drift and breathe (real-time, so the pace never depends on game speed)
const MIST = Array.from({ length: 12 }, (_, i) => ({ x: (i * 0.381) % 1, v: 0.5 + ((i * 0.57) % 1) * 0.9, ph: i * 2.3, band: i % 3, w: 0.8 + ((i * 0.31) % 1) * 0.7 }));
function drawFog(ctx, _t) {
  const f = live.fog;
  if (f < 0.02) return;
  const t = atm.t;
  if (cam.view === 'side') {
    const W = cam.W, ks = cam.ks, y = cam.groundY;
    for (const m of MIST) {
      const rx = W * 0.3 * m.w, span = W + rx * 2;
      const x = ((((m.x * span + atm.drift * 420 * m.v) % span) + span) % span) - rx;
      const yy = y - ks * (0.2 + m.band * 0.9) + Math.sin(t * 0.05 + m.ph) * ks * 0.16;
      const breathe = 0.78 + 0.22 * Math.sin(t * 0.06 + m.ph * 1.7);
      A.drawPuff(ctx, x, yy, rx, ks * 1.7, PAL.mist, f * (0.16 - m.band * 0.035) * breathe * Math.min(1, (x + rx) / rx) * Math.min(1, (W + rx - x) / rx));
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const u = (i / 6 + t * 0.0022) % 1;
      const x = (Math.sin(t * 0.025 + i * 1.7) * 0.45 + 0.5) * cam.W, y = u * cam.H;
      const edgeFade = Math.sin(u * Math.PI);
      A.drawGlowPlain(ctx, x, y, cam.W * 0.58, PAL.mist, f * 0.17 * edgeFade);
    }
  }
}
function drawRain(ctx, _t) {
  const t = atm.t;
  const r = S.weather.rain;
  if (r < 0.03 || PAL.snow) return;   // in winter it snows instead (moments.js)
  ctx.strokeStyle = alpha(mixHex(PAL.mist, '#ffffff', 0.45), 0.4 * r); ctx.lineWidth = 1;
  ctx.beginPath();
  const n = Math.round(cam.W * cam.H / 4800 * r);
  const slant = 2.5 + S.weather.wind * 5;
  for (let i = 0; i < n; i++) {
    const x = ((i * 97.13 + t * 22 * ((i % 3) + 2)) % (cam.W + 40)) - 20;
    const y = ((i * 53.7 + t * 360 * (0.8 + (i % 5) * 0.08)) % (cam.H + 30)) - 15;
    ctx.moveTo(x, y); ctx.lineTo(x - slant, y + 9);
  }
  ctx.stroke();
}
function corruption(ctx) {
  // the wilds near the Rift tinge purple; deeper under CPU pressure
  const a = 0.12 + tele.s.cpu * 0.22 + live.riftPulse * 0.1;
  if (cam.perspective) {
    if (!onScreenX(95, 32)) return;
    const [x, y] = Pc(70, 0), u = cam.ks;
    ctx.save();
    ctx.transform(AX, BX, AZ, BZ, x, y);
    const g = ctx.createLinearGradient(0, 0, 31 * u, 0);
    g.addColorStop(0, alpha(PAL.gloom, 0));
    g.addColorStop(0.7, alpha(PAL.gloom, a * 0.68));
    g.addColorStop(1, alpha(PAL.gloom, a));
    ctx.fillStyle = g; ctx.fillRect(0, -180 * u, 240 * u, 360 * u);
    ctx.restore();
  } else if (cam.view === 'side') {
    const x0 = P(70, 0, 0)[0], x1 = P(101, 0, 0)[0];
    if (x1 <= 0) return;
    const hy = Math.max(0, horizonY());
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, alpha(PAL.gloom, 0)); g.addColorStop(1, alpha(PAL.gloom, a));
    ctx.fillStyle = g; ctx.fillRect(Math.max(0, x0), hy, cam.W - Math.max(0, x0), cam.H - hy);
  } else {
    const y0 = P(70, 0, 0)[1], y1 = P(101, 0, 0)[1];
    if (y0 <= 0) return;
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, alpha(PAL.gloom, 0)); g.addColorStop(1, alpha(PAL.gloom, a));
    ctx.fillStyle = g; ctx.fillRect(0, 0, cam.W, Math.min(cam.H, y0));
  }
}
function drawVignette(ctx) {
  const key = cam.W + 'x' + cam.H;
  if (vigKey !== key) {
    vigKey = key;
    vignette = document.createElement('canvas');
    vignette.width = Math.max(1, Math.round(cam.W / 2)); vignette.height = Math.max(1, Math.round(cam.H / 2));
    const g = vignette.getContext('2d');
    const w = vignette.width, h = vignette.height;
    const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    gr.addColorStop(0, 'rgba(70,55,79,0)'); gr.addColorStop(1, 'rgba(70,55,79,0.16)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // paper grain
    const r = mulberry(3);
    for (let i = 0; i < (w * h) / 30; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,248,234,0.05)' : 'rgba(59,46,69,0.04)'; g.fillRect(r() * w, r() * h, 1, 1); }
  }
  ctx.drawImage(vignette, 0, 0, cam.W, cam.H);
}

// ------------------------------------------------------------------ text overlays
function drawTexts(ctx) {
  ctx.textAlign = 'center';
  const fs = Math.round(clamp(cam.ks * 0.75, 11, 18));
  ctx.font = `700 ${fs}px "Palatino Linotype", Georgia, "Leelawadee UI", serif`;
  for (const tx of live.texts) {
    if (!onScreenX(tx.x)) continue;
    const raw = P(tx.x, tx.z, tx.y);
    const q = sceneToScreen(raw[0], raw[1]);
    const u = tx.t / tx.life;
    const a = u < 0.15 ? u / 0.15 : 1 - smooth((u - 0.5) / 0.5) * (u > 0.5 ? 1 : 0);
    const col = tx.kind === 'gold' ? PAL.gold : tx.kind === 'wood' ? PAL.peach : PAL.stone;
    ctx.lineWidth = 3.2; ctx.lineJoin = 'round'; ctx.strokeStyle = alpha(PAL.ink, 0.52 * a);
    ctx.strokeText(tx.text, q[0], q[1]);
    ctx.fillStyle = alpha(col, a); ctx.fillText(tx.text, q[0], q[1]);
    ctx.fillStyle = alpha(col, a);
    ctx.beginPath(); ctx.arc(q[0] + ctx.measureText(tx.text).width / 2 + fs * 0.45, q[1] - fs * 0.33, fs * 0.28, 0, TAU); ctx.fill();
  }
}
// Thought bubbles are a murmur, not a crowd: only one is shown at a time (two in the full view), a bubble that would sit
// on another is nudged up out of the way or skipped, and they are drawn soft so the scenery stays readable beneath.
function drawBubbles(ctx) {
  const fs = Math.round(clamp(cam.ks * 0.52, 9.5, 11.5));
  ctx.font = `600 ${fs}px "Segoe UI", "Leelawadee UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const cap = scenic.mode === 'full' && cam.W >= 330 ? 2 : 1;   // one at a time, so the view is never papered with speech
  const seen = live.bubbles.filter((b) => b.who.visible !== false && onScreenX(b.who.x)).sort((a, b) => (b.pri || 0) - (a.pri || 0) || a.t - b.t).slice(0, cap);
  const placed = [];
  for (const b of seen) {
    const v = b.who;
    const raw = P(v.x, v.z, (v.h || 1) * 1.9);
    const q = sceneToScreen(raw[0], raw[1]);
    const u = b.t / b.life;
    const a = Math.min(1, b.t * 3, (1 - u) * 3) * 0.86;
    const maxW = Math.min(150, cam.W - 24);
    if (maxW < 24) continue;
    const lines = Gs.wrap(ctx, b.text, maxW);
    if (!lines.length) continue;
    const row = fs + 4, w = Math.min(maxW, Math.max(...lines.map(line => ctx.measureText(line).width))) + 14, h = row * lines.length + 8;
    const x = clamp(q[0], w / 2 + 8, cam.W - w / 2 - 8);
    const floor = cam.H - 9, ceil = Math.min(floor, h + (cam.view === 'top' ? 108 : cam.W <= 465 ? 74 : 44));
    let y = clamp(q[1] - 4, ceil, floor), ok = true;
    for (let n = 0; n < 3; n++) {
      const hit = placed.find((r) => x - w / 2 < r.x1 + 4 && x + w / 2 > r.x0 - 4 && y - h < r.y1 + 3 && y > r.y0 - 3);
      if (!hit) break;
      y = hit.y0 - 6;
      if (y < ceil) { ok = false; break; }
    }
    if (!ok) continue;
    placed.push({ x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y + 5 });
    const tip = clamp(q[0], x - w / 2 + 8, x + w / 2 - 8);
    ctx.globalAlpha = a;
    ctx.fillStyle = alpha(PAL.cream, 0.88);
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h, w, h, Math.min(12, h / 2)); ctx.fill();
    if (y >= q[1] - 6) { ctx.beginPath(); ctx.moveTo(tip - 3.5, y - 1); ctx.lineTo(tip, y + 4.5); ctx.lineTo(tip + 3.5, y - 1); ctx.fill(); }
    ctx.strokeStyle = alpha(PAL.ink, 0.12); ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h, w, h, Math.min(12, h / 2)); ctx.stroke();
    ctx.fillStyle = alpha(PAL.ink, 0.92);
    lines.forEach((line, i) => ctx.fillText(line, x, y - h + fs + 3 + i * row, maxW));
    ctx.globalAlpha = 1;
  }
}

// ------------------------------------------------------------------ the Warden's Lens
// Live readings pinned to the scenery each one drives, with a half-hour sparkline and the
// busiest process. Shown on demand only (toggle, hover on its button, or a herald's peek).
const LENS = [
  { k: 'cpu', col: 'coral', at: () => [RIFT_X - 2, roadZ(RIFT_X), 3.6] },
  { k: 'gpu', col: 'lavender', at: () => { const f = siteAt('forge'); return [f.x - 0.4, f.z, 3.2]; } },
  { k: 'ram', col: 'sage', at: () => { const g = siteAt('granary'); return [g.x + 0.4, g.z, 4.4]; } },
  { k: 'disk', col: 'peach', at: () => { const m = siteAt('mine'); return [m.x, m.z, 3.0]; } },
  { k: 'net', col: 'teal', at: () => [CORE_X + 3.4, coreZ(), cam.view === 'top' ? 5 : 9.5] },
  { k: 'procs', col: 'gold', at: () => { const w = siteAt('well'); return [w.x, w.z, 2.2]; } },
];
let lensA = 0;
const pct = (v) => Math.round(v * 100) + '%';
function lensText(k) {
  const live = tele.mode === 'live';
  const r = tele.s;
  let val = '', sub = '';
  if (k === 'cpu') { val = pct(r.cpu); const c = culprit('cpu'); if (c) sub = c.name + ' ' + c.txt; }
  else if (k === 'gpu') { val = tele.avail.gpu ? pct(r.gpu) : 'n/a'; const c = culprit('gpu'); if (c) sub = c.name + ' ' + c.txt; }
  else if (k === 'ram') { val = pct(r.ram) + ' · ' + (r.ram * tele.ramGB).toFixed(1) + '/' + Math.round(tele.ramGB) + ' GB'; const c = culprit('ram'); if (c) sub = c.name + ' ' + c.txt; }
  else if (k === 'disk') { val = tele.avail.disk ? pct(r.disk) + ' · ' + fmtBytes(tele.diskBps) : 'n/a'; if (tele.diskFree) sub = tr('lens.free', { d: tele.diskFree[2], gb: Math.round(tele.diskFree[1]) }); }
  else if (k === 'net') val = tele.avail.net ? fmtBytes(tele.netBps) : 'n/a';
  else if (k === 'procs') { val = String(Math.round(tele.raw.procs)); sub = tr('lens.procsSub'); }
  if (!live) sub = tr('lens.sim');
  return { title: tr('lens.' + k), val, sub };
}
const F_T = '700 9.5px "Segoe UI", "Leelawadee UI", sans-serif', F_V = '600 12px "Segoe UI", "Leelawadee UI", sans-serif', F_S = '500 10px "Segoe UI", "Leelawadee UI", sans-serif';
function drawLens(ctx) {
  const want = lensWanted() ? 1 : 0;
  lensA += (want - lensA) * (want ? 0.25 : 0.42);
  if (!want && lensA < 0.04) { lensA = 0; return; }
  if (lensA < 0.02) return;
  const small = cam.H < 190 && cam.view === 'side';
  const pad = 8, gap = 8;
  const boxes = [];
  for (const L of LENS) {
    const [x, z, y] = L.at();
    if (!onScreenX(x, 2)) continue;
    const rawA = Pc(x, z, y);
    const a = sceneToScreen(rawA[0], rawA[1]);
    const tx = lensText(L.k);
    ctx.font = F_T; const tw = ctx.measureText(tx.title).width;
    ctx.font = F_V; const vw = ctx.measureText(tx.val).width;
    ctx.font = F_S; const sw = tx.sub && !small ? ctx.measureText(tx.sub).width : 0;
    const spark = recent[L.k]?.some(v => v != null) && !small;
    const w = Math.min(cam.W - pad * 2, Math.ceil(Math.max(tw + vw + 28 + (spark ? 48 : 0), sw + 22))), h = tx.sub && !small ? 39 : 26;
    boxes.push({ L, tx, a, w, h, x: a[0] - w / 2, y: a[1] - h - 14, spark });
  }
  // keep the labels inside the strip and off each other
  // stay clear of the HUD pills along the top (they stack higher on side strips)
  const minY = cam.view === 'top' ? 108 : cam.W <= 465 ? 72 : 46;
  const placed = [];
  for (const b of boxes) {
    const low = cam.H - b.h - pad, right = cam.W - b.w - pad;
    if (low < minY || right < pad) continue;
    const xs = [clamp(b.x, pad, right), pad, right];
    const ys = [clamp(b.y, minY, low), clamp(b.a[1] + 14, minY, low), minY, low];
    for (const p of placed) {
      xs.push(clamp(p.x - b.w - gap, pad, right), clamp(p.x + p.w + gap, pad, right));
      ys.push(clamp(p.y - b.h - gap, minY, low), clamp(p.y + p.h + gap, minY, low));
    }
    let distance = Infinity, best = null;
    for (const x of xs) for (const y of ys) {
      if (placed.some(p => x < p.x + p.w + gap && x + b.w + gap > p.x && y < p.y + p.h + gap && y + b.h + gap > p.y)) continue;
      const delta = Math.abs(x - b.x) + Math.abs(y - b.y);
      if (delta < distance) { best = [x, y]; distance = delta; }
    }
    if (best) { [b.x, b.y] = best; placed.push(b); }
  }
  ctx.globalAlpha = lensA;
  for (const b of placed) {
    const col = PAL[b.L.col];
    // a thread from the label to the thing it describes
    const cx = clamp(b.a[0], b.x + 8, b.x + b.w - 8), cy = b.a[1] < b.y ? b.y : b.y + b.h;
    ctx.strokeStyle = alpha(PAL.ink, 0.35); ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(b.a[0], b.a[1]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(b.a[0], b.a[1], 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = alpha(PAL.cream, 0.94); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = alpha(PAL.ink, 0.14); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(b.x + 10, b.y + 12.5, 3.2, 0, TAU); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = F_T; ctx.fillStyle = alpha(PAL.ink, 0.62); ctx.fillText(b.tx.title, b.x + 18, b.y + 12.5);
    const tw = ctx.measureText(b.tx.title).width;
    ctx.font = F_V; ctx.fillStyle = PAL.ink;
    const spark = b.spark && b.w >= 145;
    ctx.fillText(b.tx.val, b.x + 24 + tw, b.y + 12.5, Math.max(10, b.w - tw - 29 - (spark ? 48 : 0)));
    if (spark) {
      const sp = recent[b.L.k], sx = b.x + b.w - 50, sy = b.y + 6, sw = 42, sh = 12;
      ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.beginPath();
      let previous = false;
      sp.forEach((v, i) => {
        if (v == null) { previous = false; return; }
        const px = sx + (i / 59) * sw + (60 - sp.length) / 59 * sw, py = sy + sh - clamp(v) * sh;
        if (previous) ctx.lineTo(px, py); else { ctx.moveTo(px, py); ctx.lineTo(px + .6, py); }
        previous = true;
      });
      ctx.stroke();
    }
    if (b.h > 26) { ctx.font = F_S; ctx.fillStyle = alpha(PAL.ink, 0.76); ctx.fillText(b.tx.sub, b.x + 10, b.y + 28, b.w - 20); }
    hit(b.x, b.y, b.x + b.w, b.y + b.h, 'lens', b.L.k, b.tx.title);
  }
  ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ frame
// Visitors at the glass are painted after the scene's grade, so they would stay bright at dusk, at night and under
// storm cloud. They are drawn into a scratch layer first and given the same tint, then laid over the painting.
let sceneGrade = [255, 255, 255], gradeCv = null;
function inLight(ctx, fn) {
  const c = sceneGrade, lum = (c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15) / 255;
  if (lum > 0.985) return fn(ctx);
  const w = ctx.canvas.width, h = ctx.canvas.height;
  gradeCv = gradeCv || document.createElement('canvas');
  if (gradeCv.width !== w || gradeCv.height !== h) { gradeCv.width = w; gradeCv.height = h; }
  const g = gradeCv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(ctx.getTransform());
  fn(g);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
  g.fillStyle = `rgba(${(c[0] * 0.55) | 0},${(c[1] * 0.55) | 0},${(c[2] * 0.62) | 0},${Math.min(0.38, (1 - lum) * 0.6)})`;
  g.fillRect(0, 0, w, h); g.restore();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(gradeCv, 0, 0); ctx.restore();
}
// doors of the player's own buildings and the plan's cottages, joined to the nearest lane by the baked land
function townConnectors() {
  const doors = townDoors();
  const door = (x, z) => { const [dx, dz] = TW.doorOf(x, z); doors.push([dx, dz]); };
  for (const pj of PROJECTS) {
    if (pj.k === 'keep' || !projLvl(pj.k)) continue;
    const sp = projSpot(pj);
    if (pj.k === 'wards') { door(sp.x, 1.9); door(sp.x, -1.9); } else door(sp.x, sp.z);
  }
  for (const h of S.houses) { const hs = houseSpot(h); door(hs.x, hs.z); }
  for (const k of ['granary', 'mill', 'forge', 'barn']) { const st = siteAt(k); if (st) door(st.x, st.z); }
  const mh = mineHome(); if (mh) door(mh.x, mh.z);
  return TW.connectorsFor(doors, roadZ);
}
export function renderFrame(ctx, dt, t) {
  const perspective = cam.perspective;
  if (perspective && TOWN_LEGACY) buildPerspectiveLand([PAL.grass, PAL.road, Rf.location(), season(), equipped('road'), layoutVersion()].join('|'),
    Rf.location(), drawSecondaryPaths, drawRoad);
  else if (perspective) { TW.setProvince(Rf.location()); buildTownLand([PAL.grass, PAL.grassLight, PAL.water, PAL.road, PAL.stone, Rf.location(), season(), equipped('road'), layoutVersion(), S.houses.length, PROJECTS.reduce((n, pj) => n + projLvl(pj.k), 0)].join('|'), {
    province: Rf.location(), roadZ,
    road: (g, unit) => drawRoad(g, { P: bakePoint, k: unit, ks: unit, kz: unit, depthF: 1, isTop: false, noCourt: true }),
    connectors: townConnectors,
  }); }
  else { buildWorldGround(); buildWorldOverlook(); }
  collect(t);
  items.sort((a, b) => a.k - b.k);
  const night = 1 - daylight();
  const top = cam.view === 'top';
  const pond = { fn: (g) => drawPond(g, t, night), occlusion: {
    key: 'pond', id: 'pond', hit: (h) => h.kind === 'spot' && h.ref === 'pond',
    bounds: () => boundsOf(pondPts(POND.rx + 0.4, POND.rz + 0.35).map(([x, z]) => Pc(x, z, 0)), cam.ks * 0.55),
  } };
  const selected = focusedPaintId();
  const occlusion = beginOcclusion([pond, ...items], selected, isFocused(), dt);
  if (selected && occlusion.subjects.size) {
    const points = [...occlusion.subjects].flatMap(([it, box]) => {
      const [l, t, r, b] = it.occlusion.frame?.() || box;
      return [[l, t], [r, b]];
    });
    fitFocusBounds(boundsOf(points));
  }
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, cam.W, cam.H); ctx.clip();
  applyFocusTransform(ctx);
  // 1) sky, clouds, hills and world ground
  const dusk = Math.max(0, 1 - Math.abs(S.day - 0.79) / 0.06) + Math.max(0, 1 - Math.abs(S.day - 0.24) / 0.05) * 0.6;
  const gc = gradeColor(night, dusk * (top ? 0.5 : 1), S.weather.cloud);
  if (!top && !perspective) drawSky(ctx, t);
  if (!top && !perspective) drawFarSky(ctx, night, horizonY(), gc, false);   // farthest: behind clouds, isles, hills and the town
  if (!perspective) drawSkyClouds(ctx, horizonY());
  if (!top && !perspective) { Life.drawSkyLife(ctx, atm.t, horizonY(), light); Life.drawSkyIsles(ctx, atm.t, horizonY(), light, skyCols(S.day)[1]); }
  if (!top && !perspective) drawHills(ctx);
  if (perspective) { if (TOWN_LEGACY) paintPerspectiveLand(ctx); else paintTownLand(ctx); }
  else { drawWorldGround(ctx); paintBank(ctx); }
  if (top || perspective) drawFarSky(ctx, night, 0, gc, true);
  if (perspective) {
    Life.drawSkyLife(ctx, atm.t, cam.H * 0.34, light);
    Life.drawSkyIsles(ctx, atm.t, cam.H * 0.25, light, PAL.haze);
  }
  if (!top && !perspective) { Rf.drawProvinceLive(ctx, cam.W, horizonY(), atm.t, night); drawSkyEventHorizon(ctx, atm.t, horizonY(), night); }
  else drawSkyEventTopSea(ctx, atm.t, P);
  if (!perspective) drawHaze(ctx);
  drawCameo(ctx, 'sky');
  drawSpectacles(ctx, 'sky', t, night, light);
  drawCloudShadows(ctx);
  if (!top) drawStormSky(ctx);
  Life.drawGroundShadows(ctx, atm.t);
  drawPastureGround(ctx);
  drawField(ctx, SITES.field1, t, S.farm?.crops?.[0] || 'wheat');
  drawField(ctx, SITES.field2, t, S.farm?.crops?.[1] || 'wheat');
  drawMineYard(ctx);   // the mine's loop of track lies on the ground, under the carts, the hill and the pile
  paintOcclusionItem(ctx, pond, hits);
  drawGroundWeather(ctx);
  corruption(ctx);
  // 2) the diorama, far to near
  for (const it of items) paintOcclusionItem(ctx, it, hits);
  Life.drawAirLife(ctx, atm.t, light);
  drawSkyEventAir(ctx, atm.t);
  if (foreground.length) {
    foreground.sort((a, b) => a.k - b.k);
    for (const it of foreground) paintOcclusionItem(ctx, it, hits);
  }
  endOcclusion(hits);
  drawCompanionLayer(ctx, t, night);
  drawLocalEcosystem(ctx, 'air', t, night, hit);
  drawTopDepthVeil(ctx);
  if (!perspective) drawWorldOverlook(ctx);
  if (TOWN_BLUEPRINT && perspective) drawBlueprint(ctx, roadZ);
  drawParticles(ctx);
  drawWindStreaks(ctx);
  drawBolts(ctx, t);
  drawBirds(ctx);
  screenSpace(ctx, () => drawMotes(ctx, night));
  keyGrade(ctx, 0, 0, cam.W, cam.H, top);
  // 3) grade: multiply keeps contrast (no milky haze at night)
  const snowy = !!PAL.snow || Rf.location() === 'tundra';
  sceneGrade = gc;
  if (gc[0] < 252 || gc[1] < 252 || gc[2] < 252) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${gc[0] | 0},${gc[1] | 0},${gc[2] | 0})`;
    ctx.fillRect(0, 0, cam.W, cam.H);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (night > 0.04) {
    // multiply alone crushes darks into grey-brown mud; a breath of the palette's night hue keeps shadows luminous and coloured
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = alpha(mixHex(theme.shadeCol, '#4458b0', 0.55), night * (snowy ? 0.10 : 0.14));
    ctx.fillRect(0, 0, cam.W, cam.H);
    ctx.globalCompositeOperation = 'source-over';
  }
  drawStormLight(ctx);
  drawFog(ctx, t);
  drawShafts(ctx);
  // 4) depth-aware lighting: kingdom/valley lights clip above the foreground cliff ridge so city/portal glows
  // never bleach foreground event-road actors, and event visibility always takes priority over decorative glow
  drawFireflies(ctx, t, night);
  { const amb = equipped('ambience'); if (amb !== 'none' && amb !== 'aurora') drawAmbience(ctx, amb, atm.t, { P, night, view: cam.view }); }
  if ((equipped('road') === 'moonstone' || equipped('road') === 'starpath') && night > 0.25 && cam.view === 'side') for (let x = 6; x < 92; x += 4.4) { if (onScreenX(x, 2)) { const q = P(x, roadZ(x), 0); light(q[0], q[1], cam.ks * 1.15, equipped('road') === 'starpath' ? '#f5da88' : '#9fb8ff', (night - 0.25) * 0.55, 0.72); } }
  ctx.save();
  if (!perspective) {
    ctx.beginPath();
    traceOverlook(ctx);
    ctx.lineTo(cam.W + 64, -16);
    ctx.lineTo(-64, -16);
    ctx.closePath();
    ctx.clip();
  }
  paintLights(ctx, lights, night, { snowy });
  ctx.restore();
  // Foreground event-road actors & spectacles painted above kingdom fog/lights, with their own gentle local lights
  if (hasGroundCameo() || hasGroundSpectacle()) {
    inLight(ctx, (c) => {
      drawCameo(c, 'ground', hover);
      drawSpectacles(c, 'ground', t, night, fgLight);
    });
  }
  if (CRAFT) framingGlow(ctx, night);
  if (fgLights.length) paintLights(ctx, fgLights, night, { snowy });
  const lateFrom = lights.length;
  screenSpace(ctx, () => { drawRain(ctx, t); Life.drawWeatherLife(ctx, t, night); });
  drawSkyEventWeather(ctx, atm.t);
  drawCelebrationAir(ctx, t, night, light);
  if (lights.length > lateFrom) paintLights(ctx, lights.slice(lateFrom), night, { snowy });   // lights pushed by the air layers above
  ctx.restore();
  if (!document.body.classList.contains('app')) drawVignette(ctx);
  // 4b) watercolor: the whole finished scene is repainted in one pass (paper overlay only as a fallback)
  if (!paintScene(ctx, 0, 0, cam.W, cam.H)) drawPaperOverlay(ctx, cam.W, cam.H, 0.16);
  if (SB) { if (isWatercolor()) Gs.drawStoryAccents(ctx); else Gs.drawStoryAccents(null); }   // Storybook Ink: event glints crisp after the wash
  Gs.captureQueuedPhoto(ctx);
  // 5) readable overlays
  drawFocusOverlay(ctx, t);
  drawTexts(ctx);
  drawBubbles(ctx);
  if (!isDraggingLayout()) Gs.drawKeepsakeBeacons(ctx, t, hit);
  drawLens(ctx);
  drawArrangeOverlay(ctx, t, hover);
  // Encounters at the glass sit in front of the kingdom and its labels; in watercolor they are
  // painted too, but only where they changed pixels, so the labels beneath stay crisp.
  const wc = isWatercolor();
  if (!wc) inLight(ctx, (c) => drawWonders(c, hover));
  drawAdventure(ctx, t);
  const glassArt = wc && (Gs.glassBusy() || wonderOnGlass());
  if (glassArt) beginOverlayPaint(ctx, 0, 0, cam.W, cam.H);
  if (wc) inLight(ctx, (c) => drawWonders(c, hover));
  inLight(ctx, (c) => Gs.drawGlass(c, t, hit));
  if (glassArt) endOverlayPaint(ctx);
  drawWonderLabels(ctx);
  drawHoverCue(ctx, t);
}

const HIT_PRIO = {
  adventure: 6, keepBeacon: 6, lens: 6, enemy: 6,
  guest: 5, celeb: 5, cart: 5,
  animal: 4, spot: 4, trade: 4, critter: 4, // the merchant wagon wins over villagers who happen to stand in front of it
  villager: 3, guard: 3, keep: 3, statue: 3,
  tower: 2, house: 2, gate: 2, castle: 2, barn: 2, project: 2, work: 2,
  farm: 1, lumber: 1, quarry: 1, vital: 1, info: 1,
};

function drawHoverCue(ctx, t) {
  const h = hover.item;
  if (!h || !['animal', 'guest', 'celeb', 'cart', 'spot', 'easter', 'spectacle', 'critter', 'keepBeacon'].includes(h.kind)) return;
  const rawX = h.x0 != null && h.x1 != null ? (h.x0 + h.x1) / 2 : hover.x;
  const rawY = h.y0 != null ? h.y0 - 6 : hover.y - 10;
  const screenAnchored = h.kind === 'adventure' || h.kind === 'lens' || h.kind === 'keepBeacon';
  const pt = screenAnchored ? [rawX, rawY] : sceneToScreen(rawX, rawY);
  const tx = clamp(pt[0], 12, cam.W - 12);
  const ty = clamp(pt[1], 12, cam.H - 12);
  const pulse = 0.5 + 0.5 * Math.sin(t * 4);
  const r = 4 + pulse * 1.4;
  ctx.save();
  ctx.translate(tx, ty);
  ctx.fillStyle = alpha(PAL.cream, 0.92);
  ctx.strokeStyle = alpha(PAL.goldDark || PAL.ink, 0.72);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r); ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function inspectAt(x, y, active) {
  const candidates = new Map();
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (!h.inspect || x < h.x0 || x > h.x1 || y < h.y0 || y > h.y1 || (h.sprite && !onSprite(h, x, y))) continue;
    candidates.set(h.inspect.id, h);
  }
  const subjects = [...candidates.values()];
  // Give small subjects first refusal when an oversized prop covers them.
  subjects.sort((a, b) => Number(!!b.inspect.figure) - Number(!!a.inspect.figure));
  const i = subjects.findIndex(h => h.inspect.id === active);
  return subjects[(i + 1) % subjects.length] || null;
}

export function hitTest(x, y, includeCritters = true) {
  // Prioritize small high-value interactive targets (enemies, guests, celebs, animals, spots)
  // with comfortable minimum hit padding so they are never shadowed by large buildings behind them.
  let best = null, bestScore = -1, bestDist = Infinity;
  const outside = x > cam.W || y > cam.H;
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (!includeCritters && h.kind === 'critter') continue;
    if (outside && h.kind !== 'adventure') continue;
    const prio = h.ref === 'mill' ? HIT_PRIO.house
      : h.kind === 'spot' && h.ref === 'pond' ? 2
      : HIT_PRIO[h.kind] || 1;
    const minBox = prio >= 3 ? 24 : 18;
    const w = h.x1 - h.x0, hh = h.y1 - h.y0;
    const px = Math.max(0, (minBox - w) * 0.5);
    const py = Math.max(0, (minBox - hh) * 0.5);
    if (x >= h.x0 - px && x <= h.x1 + px && y >= h.y0 - py && y <= h.y1 + py) {
      if (h.sprite && !onSprite(h, x, y)) continue;
      if (h.kind === 'enemy') return h;
      const dist = Math.hypot(x - (h.x0 + h.x1) * 0.5, y - (h.y0 + h.y1) * 0.5);
      if (prio > bestScore || (prio === bestScore && dist < bestDist)) {
        best = h; bestScore = prio; bestDist = dist;
      }
    }
  }
  return best;
}
