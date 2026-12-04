// Inkwell: the Starlight Concert, staged as a small show.
// Lumen, the Lantern Songstress, tours the kingdoms in a showman's wagon. A pony draws it in along the road, its side
// drops into a stage, the awning lifts, the curtain parts on her silhouette with a glint off her crescent, the lanterns
// light one after another, and she sings in phrases: arms open, a high note that sends a shimmer up from her lantern
// gown, a hand to the heart. Folk walk in to watch, cheer on the high notes, and she bows as the evening ends.
// Every beat is keyed from when the concert began (never stored), so a reload lands in the same moment.
import { cam, Pc, onScreenX, sceneryScale } from './cam.js';
import { AX, BX, concertCourt } from './perspective.js';
import * as A from './art.js';
import { PAL, alpha, mixHex, shade, tint, clamp, lerp, TAU, H as hx } from './util.js';
import { inkCol } from './inkwell.js';
import { t as tr } from './i18n.js';
import { RIG, VALLEY, OVERLOOK, WORKSHOP } from './artdir.js';
import { contourWidth } from './contours.js';
import { drawRig } from './rig.js';
import { MODELS } from './models/index.js';

export const STAGE_X = 24.5;
// Where the wagon stops in the side view. Workshop Ink stages it on the green in front of the east wheat field, just
// beside the forge: earlier it stood straight in front of the forge and hid it (only the chimney showed, rising out of
// the wagon roof). Now the forge's lit hearth and doorway stay in view at the stage's left. The vertical dock keeps
// the old spot beside the road.
const SIDE_STAGE = WORKSHOP ? { x: 31.2, z: -6.6 } : { x: STAGE_X, z: -5.7 };
// Workshop Ink parks the stage clear of the forge in both views (the old spot put the wagon over the forge's chimney)
export const stageX = () => cam.perspective ? concertCourt.x : (cam.view === 'top' && !WORKSHOP ? STAGE_X : SIDE_STAGE.x);
const SC = 1.4;   // the touring troupe is drawn larger than life: the wagon reads as a landmark, Lumen stands over the folk
const DUR = 220;
const ROLL = 6.5, UNFOLD = 2.5, CURTAIN = 1.6, STEP = 1.6;
const T_UNFOLD = ROLL, T_CURTAIN = ROLL + UNFOLD, T_STEP = T_CURTAIN + CURTAIN, T_SING = T_STEP + STEP;
const LANTERNS = 6, T_LANTERN = T_CURTAIN + 0.9, LANTERN_GAP = 0.42;
const PHRASE = 4.2;
const ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const easeOut = (u) => { u = clamp(u); return 1 - (1 - u) ** 3; };
const POSES = { rest: [0.28, 0.28], open: [1.95, 1.95], reach: [0.45, 2.85], heart: [-0.55, 0.3], bow: [0.4, 0.4], wave: [0.3, 2.4] };
const ORDER = ['open', 'reach', 'heart', 'open', 'wave', 'reach'];

// where the show is at a moment: the wagon's place on its route, how far it has unfolded, what Lumen is doing
export function concertState(act, S, roadZ, safeZ) {
  const start = act.start ?? (act.until - DUR);
  const e = Math.max(0, S.t - start), left = act.until - S.t;
  const top = cam.view === 'top';
  // side view: on the open front green before the forge (negative z is toward the viewer), clear of every roof;
  // the vertical dock: beside the road
  const X = stageX(), cz = cam.perspective ? concertCourt.z : top ? safeZ(X, roadZ(X) - 2.4) : SIDE_STAGE.z;
  let x = X, z = cz;
  const u = easeOut(e / ROLL);
  if (top) z = lerp(cz - 5.5, cz, u);   // the vertical dock: it rolls in across the strip
  else {
    x = lerp(X - (cam.perspective ? 6.8 : 11), X, u);
    if (cam.perspective) z = lerp(cz + 3.2, cz, u);
  }
  const st = { e, left, x, z, cz, moving: e < ROLL, roll: 0, q: ease((e - T_UNFOLD) / UNFOLD), c: ease((e - T_CURTAIN) / CURTAIN) };
  st.roll = top ? (z - (cz - 5.5)) : (x - (X - 11));
  st.reveal = clamp((e - T_CURTAIN) / (CURTAIN + STEP));
  st.step = ease((e - T_STEP) / STEP);
  st.singing = e >= T_SING && left > 7;
  st.bow = left <= 7 ? clamp((7 - left) / 1.5) : 0;
  const ph = Math.max(0, e - T_SING), k = Math.floor(ph / PHRASE);
  st.phraseU = (ph % PHRASE) / PHRASE;
  st.pose = st.bow ? 'bow' : st.singing ? ORDER[k % ORDER.length] : e >= T_STEP ? 'open' : 'rest';
  st.prev = st.singing && k > 0 ? ORDER[(k - 1) % ORDER.length] : 'rest';
  st.high = st.singing && st.pose === 'reach' ? Math.sin(Math.PI * clamp((st.phraseU - 0.15) / 0.7)) : 0;
  st.glint = e >= T_STEP - 0.2 && e < T_STEP + 1.2 ? Math.sin(Math.PI * clamp((e - T_STEP + 0.2) / 1.4)) : 0;
  st.lit = (i) => clamp((e - T_LANTERN - i * LANTERN_GAP) / 0.35);
  st.cheer = st.high > 0.4 || st.bow > 0.3 || (st.glint > 0.3);
  return st;
}

// the staged camera: follow the wagon in, holding it on the golden line with the road it travels ahead of it; push in a
// little as the curtain opens, and stay there through the song
export function concertFocusTarget(getState) {
  return {
    anchor: () => { const s = getState(); return s ? [s.x, s.z, 2.9] : [stageX(), 0, 2.9]; },
    frameX: () => 0.382,
    zoom: () => {
      const s = getState(), base = cam.showcase ? 1.72 : 1.55;
      return base + (s ? (cam.showcase ? 0.54 : 0.3) * ease((s.e - T_CURTAIN) / 2.5) : 0);
    },
    half: [5.6, 1.6], rise: 6.6,
  };
}

const ARRIVED = new Set();
export function collectConcertIW(api, t, night, act, h) {
  const { add, light, hit, isHover, hoverRing } = api;
  const st = concertState(act, h.W.S, h.W.roadZ, h.safeZ);
  if (st.e >= T_STEP && st.e < T_STEP + 6 && !ARRIVED.has(act.start)) { ARRIVED.add(act.start); h.W.toast?.(tr('celeb.concert.arrive'), 'moment'); }
  const top = cam.view === 'top';
  const X = stageX(), p0 = Pc(top ? st.x : X - 11, top ? st.cz - 5.5 : st.cz, 0), p1 = Pc(X, st.cz, 0);
  const dir = p1[0] >= p0[0] ? 1 : -1;
  if (onScreenX(st.x, 7)) add(st.x, st.z, (ctx) => {
    const p = Pc(st.x, st.z, 0), s = cam.ks * sceneryScale(st.x, st.z) * (cam.perspective ? 1.23 : SC);
    if (isHover?.('concert')) hoverRing?.(ctx, p[0], p[1], s * 2.6, PAL.lavender, t);
    if (cam.perspective) {
      const [x, y] = p;
      ctx.save();
      ctx.transform(AX, BX, 0, 1, x * (1 - AX), -x * BX);
      drawShow(ctx, x, y, s, dir, st, t, night, (sx, sy, ...rest) => light(x + (sx - x) * AX, sy + (sx - x) * BX, ...rest));
      ctx.restore();
    } else drawShow(ctx, p[0], p[1], s, dir, st, t, night, light);
    hit(p[0] - 2.3 * s, p[1] - (cam.perspective ? 4.9 : 4.0) * s,
      p[0] + 2.3 * s, p[1] + (cam.perspective ? s : 2), 'celeb', 'concert', tr('celeb.stageTip'));
  }, 0, h.eventActor(act, 0, st.x, st.z, 7.6, 7.4, cam.perspective ? 3.4 : 1.4));
  // the audience: walks in during the arrival, then watches, sways, and cheers the high notes
  CROWD.forEach((c, i) => {
    const dx = top ? c.dz * 0.6 : c.dx * dir * (cam.perspective ? 0.68 : 1);
    const dz = top ? c.dx * 0.35 : cam.perspective ? Math.min(c.dz, -0.58) - (i % 3) * 0.46 : c.dz;
    const hx2 = X + (top ? c.dz * 0.9 : dx), hz = h.safeZ(X, st.cz + (top ? dx : dz));
    const arrive = clamp((st.e - c.at) / 4.5);
    const fromX = hx2 + (top ? 0 : c.from * dir), fromZ = hz + (top ? c.from * 0.5 : 0);
    const x = lerp(fromX, hx2, easeOut(arrive)), z = lerp(fromZ, hz, easeOut(arrive));
    if (!onScreenX(x, 3)) return;
    add(x, z, (ctx) => {
      const p = Pc(x, z, 0), d = c.p;
      d.moving = arrive < 1; d.phase = t * 7 + i;
      const sp = Pc(st.x, st.cz, 0);
      d.facing = arrive < 1 ? (fromX > hx2 ? -1 : 1) * (top ? 1 : 1) : (sp[0] >= p[0] ? 1 : -1);
      if (top && arrive >= 1) d.facing = sp[0] >= p[0] ? 1 : -1;
      d.back = !top && c.back && arrive >= 1 ? 'ots' : null;
      const cheer = st.cheer && arrive >= 1 && ((i + Math.floor(t * 1.5)) % 3 !== 0);
      d.greeting = cheer ? 0.6 + 0.4 * Math.sin(t * 9 + i) : null;
      d.emote = cheer ? 'joy' : st.singing ? (i % 2 ? 'awe' : null) : null;
      A.drawPerson(ctx, p[0], p[1], cam.ks * sceneryScale(x, z), d, t);
    }, 0);
  });
}

const CROWD = [
  { dx: 6.9, dz: 0.2, from: 7, at: 2.5, p: folk(0, 'rose', 'kerchief') },
  { dx: 7.8, dz: 0.75, from: 8, at: 3.2, p: folk(1, 'teal', 'straw') },
  { dx: 8.6, dz: -0.2, from: 7, at: 4.6, p: folk(2, 'mustard', 'none') },
  { dx: -4.4, dz: 0.5, from: -7, at: 3.8, p: folk(6, 'sage', 'hood') },
  { dx: -5.3, dz: -0.1, from: -8, at: 5.0, p: folk(7, 'coral', 'straw') },
  { dx: -1.2, dz: -1.3, from: 8, at: 5.4, back: 1, p: folk(3, 'sky', 'none', 0.76) },
  { dx: 0.6, dz: -1.5, from: 9, at: 6.1, back: 1, p: folk(4, 'coral', 'none', 0.72) },
  { dx: 2.3, dz: -1.25, from: 8, at: 7.0, back: 1, p: folk(5, 'lavender', 'none', 0.78) },
];
function folk(i, cloth, hat, h = 0.96) {
  return { cloth, cloth2: 'cream', skin: [PAL.skin, PAL.skin2, PAL.skin3][i % 3], hair: ['#6b4a3a', '#3e3040', '#c9925a'][i % 3],
    hat, tool: null, facing: 1, phase: 0, seed: 300 + i * 7, moving: false, h, role: h < 0.8 ? 'child' : 'townsfolk' };
}
let OLD = false;   // the Lab's version comparison draws the previous painters even under Living Ink
const BAND_K = 0.95;   // a rigged player's model unit, in units of the show's s
const BAND = [
  { ox: -1.45, p: { cloth: 'teal', cloth2: 'cream', skin: null, hair: '#3e3040', hat: 'plume', capc: 'mustard', tool: 'lute', facing: 1, phase: 0, seed: 411, moving: false, h: 0.92, role: 'bard' } },
  { ox: 1.3, p: { cloth: 'coral', cloth2: 'cream', skin: null, hair: '#c9925a', hat: 'none', tool: null, facing: -1, phase: 0, seed: 417, moving: false, h: 0.88, role: 'townsfolk' } },
];

// ------------------------------------------------------------------ the wagon, its stage and the show (units of s, feet at origin)
function drawShow(ctx, px, py, s, dir, st, t, night, light) {
  const valley = VALLEY && !OLD;
  const ink = inkCol();
  const iw = OVERLOOK ? contourWidth(1 / s) * s : Math.max(1, s * (valley ? 0.049 : 0.07));
  const iw2 = OVERLOOK ? iw * 0.68 : Math.max(0.8, s * (valley ? 0.039 : 0.045));
  const body = mixHex(PAL.lavender, PAL.roofBlue, 0.25), bodyD = shade(body, 0.3), trim = PAL.gold, wood = PAL.wood2;
  const inkFill = (col, w = iw) => { ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = w; ctx.stroke(); };
  ctx.save(); ctx.translate(px, py);
  // shadow on the ground
  ctx.fillStyle = alpha(PAL.ink, 0.16); ctx.beginPath(); ctx.ellipse(0.4 * s * dir, 0, 3.3 * s, 0.32 * s, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.scale(dir, 1);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // the pony and its shafts
  drawPony(ctx, s, st, t, ink, iw);
  ctx.strokeStyle = ink; ctx.lineWidth = s * 0.13; ctx.beginPath(); ctx.moveTo(1.85 * s, -1.0 * s); ctx.lineTo(3.0 * s, -1.08 * s); ctx.stroke();
  ctx.strokeStyle = wood; ctx.lineWidth = s * 0.07; ctx.stroke();
  // wheels (behind the body's lower edge), turning with the distance travelled
  for (const [wx, wr] of [[-1.3, 0.56], [1.2, 0.48]]) wheel(ctx, wx * s, -wr * s, wr * s, st.roll / wr, ink, iw, wood);
  // chassis and body
  ctx.beginPath(); ctx.roundRect(-2.15 * s, -0.98 * s, 4.1 * s, 0.2 * s, 0.05 * s); inkFill(PAL.woodDark);
  ctx.beginPath(); ctx.rect(-2.0 * s, -3.28 * s, 3.85 * s, 2.33 * s); inkFill(body);
  if (valley) {
    // The rear panel stays in shadow so the open stage has visible depth.
    const end = ctx.createLinearGradient(1.85 * s, -3.33 * s, 2.45 * s, -1.18 * s);
    end.addColorStop(0, body); end.addColorStop(1, bodyD);
    ctx.beginPath(); ctx.moveTo(1.85 * s, -3.25 * s); ctx.lineTo(2.35 * s, -3.51 * s);
    ctx.lineTo(2.35 * s, -1.27 * s); ctx.lineTo(1.85 * s, -0.98 * s); ctx.closePath();
    inkFill(end, iw2);
  }
  // the barrel roof and a stove pipe with a curl of smoke
  ctx.beginPath(); ctx.moveTo(-2.2 * s, -3.25 * s); ctx.quadraticCurveTo(-0.1 * s, -3.98 * s, 2.05 * s, -3.25 * s); ctx.closePath(); inkFill(mixHex(PAL.roofRed, PAL.coral, 0.3));
  ctx.beginPath(); ctx.rect(1.0 * s, -3.98 * s, 0.18 * s, 0.45 * s); inkFill(PAL.stoneDark, iw2);
  ctx.fillStyle = alpha(PAL.cream, 0.55); for (let i = 0; i < 3; i++) { const u = ((t * 0.35 + i / 3) % 1); ctx.beginPath(); ctx.arc((1.09 + Math.sin(u * 6 + i) * 0.15) * s, (-4.08 - u * 0.9) * s, (0.1 + u * 0.16) * s, 0, TAU); ctx.globalAlpha = 1 - u; ctx.fill(); } ctx.globalAlpha = 1;
  // inside, revealed as the side drops: a night backdrop with a painted moon and twinkling stars
  const q = st.q, hinge = -0.95 * s, wallTop = -3.15 * s, x0 = -1.88 * s, x1 = 1.72 * s;
  if (q > 0) {
    ctx.beginPath(); ctx.rect(x0, wallTop, x1 - x0, hinge - wallTop);
    const backdrop = hx('#2d2b5a');
    const pool = valley ? ctx.createRadialGradient(-0.15 * s, -2.15 * s, 0, -0.15 * s, -2.15 * s, 1.75 * s) : null;
    if (pool) { pool.addColorStop(0, hx('#62527c')); pool.addColorStop(1, backdrop); }
    ctx.fillStyle = pool || backdrop; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = hx('#f6e7b0'); ctx.beginPath(); ctx.arc(1.05 * s, -2.6 * s, 0.32 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = hx('#2d2b5a'); ctx.beginPath(); ctx.arc(1.18 * s, -2.67 * s, 0.28 * s, 0, TAU); ctx.fill();
    for (let i = 0; i < 9; i++) {
      const sx = (-1.6 + ((i * 0.83) % 3.1)) * s, sy = (-2.95 + ((i * 0.37) % 1.5)) * s;
      if (valley && Math.abs(sx) < 0.82 * s) continue;
      const tw = 0.5 + 0.5 * Math.sin(t * 2.3 + i * 1.7);
      ctx.fillStyle = alpha(PAL.gold, valley ? 0.28 + tw * 0.25 : 0.5 + tw * 0.5);
      sparkle(ctx, sx, sy, (0.05 + tw * 0.05) * s);
    }
    // the spotlight on Lumen: a warm wedge from the awning, stronger on the high note
    const spot = st.reveal * (valley ? 0.13 + st.high * 0.11 : 0.22 + st.high * 0.2);
    if (spot > 0.01) { ctx.fillStyle = alpha(PAL.gold, spot); ctx.beginPath(); ctx.moveTo(-0.35 * s, wallTop); ctx.lineTo(0.15 * s, wallTop); ctx.lineTo(0.75 * s, hinge); ctx.lineTo(-0.95 * s, hinge); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.strokeRect(x0, wallTop, x1 - x0, hinge - wallTop);
  }
  // Lumen herself: behind the curtain until it parts, then a step forward into the light
  const lumen = () => drawLumen(ctx, -0.12 * s, hinge + st.step * 0.06 * s, s * (0.84 + st.step * (valley ? 0.09 : 0.05)), st, t, ink, iw, light, px, py, dir);
  if (st.reveal > 0 && st.c < 0.98) lumen();
  // curtains: velvet panels that slide apart and tie back, under a fringed valance
  if (q > 0.6) {
    const c = st.c, rose = mixHex(PAL.coral, PAL.roofRed, 0.45), roseD = shade(rose, 0.3), wl = 0.3 + (1 - c) * 1.52;
    for (const side of [-1, 1]) {
      const ex = side < 0 ? x0 : x1, inner = ex - side * wl * s;
      ctx.beginPath(); ctx.moveTo(ex, wallTop); ctx.lineTo(inner, wallTop);
      ctx.quadraticCurveTo(inner + side * (c * 0.25) * s, -2.0 * s, inner + side * c * 0.12 * s, hinge); ctx.lineTo(ex, hinge); ctx.closePath();
      inkFill(rose);
      ctx.strokeStyle = roseD; ctx.lineWidth = iw2; for (let k = 1; k < 3; k++) { const fx = lerp(ex, inner, k / 3); ctx.beginPath(); ctx.moveTo(fx, wallTop + 0.1 * s); ctx.lineTo(fx + side * c * 0.05 * s, hinge - 0.05 * s); ctx.stroke(); }
      if (c > 0.9) { ctx.fillStyle = trim; ctx.beginPath(); ctx.arc(lerp(ex, inner, 0.6), -2.0 * s, 0.06 * s, 0, TAU); ctx.fill(); }
    }
    ctx.beginPath(); ctx.moveTo(x0, wallTop); ctx.lineTo(x1, wallTop); ctx.lineTo(x1, wallTop + 0.16 * s);
    for (let k = 8; k >= 0; k--) ctx.quadraticCurveTo(lerp(x0, x1, (k + 0.5) / 8), wallTop + 0.28 * s, lerp(x0, x1, k / 8), wallTop + 0.16 * s);
    ctx.closePath(); inkFill(rose);
    ctx.fillStyle = trim; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.arc(lerp(x0, x1, (k + 0.5) / 8), wallTop + 0.28 * s, 0.035 * s, 0, TAU); ctx.fill(); }
  }
  if (st.reveal > 0 && st.c >= 0.98) lumen();
  // the side wall swings down on its hinge into the stage apron; struts fold out beneath it
  const ang = q * Math.PI / 2, up = Math.cos(ang), dn = Math.sin(ang);
  if (up > 0.02) {
    ctx.beginPath(); ctx.rect(x0, hinge - (hinge - wallTop) * up, x1 - x0, (hinge - wallTop) * up); inkFill(body);
    if (up > 0.35) {   // the painted outside: a gold-framed sign with her crescent and stars, and a round window
      ctx.save(); ctx.translate(0, hinge); ctx.scale(1, up); ctx.translate(0, -hinge);
      ctx.strokeStyle = trim; ctx.lineWidth = iw2 * 1.4; ctx.strokeRect(x0 + 0.14 * s, wallTop + 0.14 * s, x1 - x0 - 0.28 * s, hinge - wallTop - 0.28 * s);
      ctx.fillStyle = trim; ctx.beginPath(); ctx.arc(-0.4 * s, -2.05 * s, 0.5 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(-0.21 * s, -2.17 * s, 0.45 * s, 0, TAU); ctx.fill();
      for (const [sx, sy, r] of [[0.45, -2.6, 0.15], [0.85, -1.7, 0.11], [-1.25, -2.6, 0.1], [-1.3, -1.45, 0.13], [1.25, -2.75, 0.09]]) { ctx.fillStyle = trim; sparkle(ctx, sx * s, sy * s, r * s); }
      ctx.beginPath(); ctx.arc(1.2 * s, -1.85 * s, 0.28 * s, 0, TAU); inkFill(mixHex(PAL.emberHot, PAL.cream, 0.4), iw2);
      ctx.restore();
    }
  }
  if (dn > 0.02) {
    ctx.beginPath(); ctx.rect(x0 - 0.05 * s, hinge, x1 - x0 + 0.1 * s, 0.26 * s * dn); inkFill(mixHex(PAL.wood, PAL.wheat, 0.25));
    ctx.strokeStyle = alpha(ink, 0.5); ctx.lineWidth = iw2; for (let k = 1; k < 6; k++) { const fx = lerp(x0, x1, k / 6); ctx.beginPath(); ctx.moveTo(fx, hinge + 0.03 * s); ctx.lineTo(fx, hinge + 0.24 * s * dn); ctx.stroke(); }
    if (q > 0.85) for (const fx of [x0 + 0.25 * s, x1 - 0.25 * s]) { ctx.strokeStyle = ink; ctx.lineWidth = iw * 1.6; ctx.beginPath(); ctx.moveTo(fx, hinge + 0.26 * s); ctx.lineTo(fx - 0.1 * s, -0.02 * s); ctx.stroke(); ctx.strokeStyle = wood; ctx.lineWidth = iw * 0.8; ctx.stroke(); }
    // footlights
    for (let k = 0; k < 5; k++) { const fx = lerp(x0 + 0.3 * s, x1 - 0.3 * s, k / 4), on = st.lit(k + 1); ctx.beginPath(); ctx.arc(fx, hinge + 0.02 * s, 0.07 * s, Math.PI, 0); inkFill(on > 0.5 ? PAL.emberHot : PAL.stone2, iw2); }
  }
  // the awning lifts on its poles; paper lanterns hang along it and light in a wave
  if (q > 0) {
    const lift = q, aw = -3.25 * s - lift * 0.15 * s, depth = lift * 0.32 * s;
    ctx.beginPath(); ctx.moveTo(-2.15 * s, aw); ctx.lineTo(2.0 * s, aw); ctx.lineTo(2.0 * s, aw + depth);
    for (let k = 10; k >= 0; k--) ctx.quadraticCurveTo(lerp(-2.15 * s, 2.0 * s, (k + 0.5) / 10), aw + depth + 0.18 * s * lift, lerp(-2.15 * s, 2.0 * s, k / 10), aw + depth);
    ctx.closePath(); ctx.fillStyle = PAL.cream; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = body; for (let k = 0; k < 10; k += 2) ctx.fillRect(lerp(-2.15 * s, 2.0 * s, k / 10), aw, 4.15 * s / 10, depth + 0.3 * s); ctx.restore();
    ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.stroke();
    for (let i = 0; i < LANTERNS; i++) {
      // three lanterns either side of the singer, never in front of her; the outer ones hang a little lower
      const side = i < 3 ? -1 : 1, j = i < 3 ? 2 - i : i - 3;
      const lx = -0.12 * s + side * (0.85 + j * 0.42) * s, ly = aw + depth + (0.22 + j * 0.07) * s;
      const on = st.lit(i), sw = Math.sin(t * 1.4 + i) * 0.05;
      ctx.save(); ctx.translate(lx, aw + depth); ctx.rotate(sw); ctx.translate(-lx, -(aw + depth));
      ctx.strokeStyle = ink; ctx.lineWidth = iw2; ctx.beginPath(); ctx.moveTo(lx, aw + depth); ctx.lineTo(lx, ly - 0.16 * s); ctx.stroke();
      const pop = on > 0 && on < 1 ? 1 + Math.sin(on * Math.PI) * 0.35 : 1, col = [PAL.coral, PAL.gold, PAL.rose, PAL.teal][i % 4];
      ctx.beginPath(); ctx.ellipse(lx, ly, 0.15 * s * pop, 0.19 * s * pop, 0, 0, TAU);
      inkFill(on > 0.5 ? mixHex(col, PAL.emberHot, 0.35 + 0.25 * Math.sin(t * 3 + i)) : mixHex(col, PAL.stone2, 0.55), iw2);
      if (on > 0.5) { ctx.fillStyle = alpha(PAL.cream, 0.7); ctx.beginPath(); ctx.ellipse(lx - 0.04 * s, ly - 0.05 * s, 0.05 * s, 0.08 * s, 0, 0, TAU); ctx.fill(); }
      ctx.restore();
      if (on > 0) {
        const halo = on * (0.4 + night * 0.5);
        ctx.fillStyle = alpha(PAL.gold, (valley ? 0.1 : 0.18) * halo); ctx.beginPath(); ctx.arc(lx, ly, 0.42 * s, 0, TAU); ctx.fill();
        if (on < 1) { ctx.fillStyle = alpha(PAL.cream, 1 - on); sparkle(ctx, lx + 0.2 * s, ly - 0.25 * s, 0.16 * s * (1 - on) + 0.03 * s); }
        light(px + lx * dir, py + ly, s * 1.25, PAL.emberHot, (0.16 + night * 0.34) * on);
      }
    }
    // the poles
    ctx.strokeStyle = ink; ctx.lineWidth = iw * 1.5; for (const fx of [-2.12, 1.97]) { ctx.beginPath(); ctx.moveTo(fx * s, aw + depth); ctx.lineTo(fx * s, -0.95 * s); ctx.stroke(); }
    ctx.strokeStyle = wood; ctx.lineWidth = iw * 0.7; for (const fx of [-2.12, 1.97]) { ctx.beginPath(); ctx.moveTo(fx * s, aw + depth); ctx.lineTo(fx * s, -0.95 * s); ctx.stroke(); }
  }
  // the band joins once the stage is down: a lute on the left, a drum on the right
  if (q > 0.95) {
    const bandIn = ease((st.e - T_CURTAIN) / 1.2);
    BAND.forEach((b, i) => {
      const d = b.p; d.skin = d.skin || [PAL.skin2, PAL.skin3][i];
      d.action = st.singing || st.bow ? 'play' : null; d.actT = t * (i ? 0.9 : 0.6);
      d.emote = st.high > 0.4 ? 'joy' : null;
      d.facing = (i ? -1 : 1);
      const bx = b.ox * s, by = hinge;
      if (i === 1 && !(RIG && MODELS.drummer)) { ctx.beginPath(); ctx.ellipse(bx - 0.34 * s, by - 0.28 * s, 0.24 * s, 0.28 * s, 0, 0, TAU); inkFill(PAL.coral, iw2); ctx.beginPath(); ctx.ellipse(bx - 0.34 * s, by - 0.55 * s, 0.24 * s, 0.07 * s, 0, 0, TAU); inkFill(PAL.cream, iw2); }
      const bm = RIG && !OLD && MODELS[i ? 'drummer' : 'bard'];
      if (bm) {   // Living Ink: the rigged players (js/models/bard.js, drummer.js) face the singer and play through the song
        ctx.save(); ctx.globalAlpha = bandIn; ctx.translate(bx, by); ctx.scale(s * BAND_K, s * BAND_K);
        drawRig(ctx, bm, { t: t + i * 0.37, clip: d.action ? 'play' : 'stand' }); ctx.restore();
        return;
      }
      ctx.save(); ctx.globalAlpha = bandIn; d.noShadow = true; A.drawPerson(ctx, bx, by, s * 0.7, d, t); ctx.restore();
    });
  }
  ctx.restore();
  ctx.restore();
}

function wheel(ctx, x, y, r, rot, ink, iw, wood) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = PAL.woodDark; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, TAU); ctx.fillStyle = mixHex(PAL.gold, wood, 0.4); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(0.8, iw * 0.7);
  for (let k = 0; k < 6; k++) { const a = rot + (k * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(x, y, r * 0.16, 0, TAU); ctx.fillStyle = PAL.woodDark; ctx.fill(); ctx.stroke();
}

function drawPony(ctx, s, st, t, ink, iw) {
  // Living Ink: the rigged pony (js/models/pony.js), walking while the wagon rolls, grazing once it stands
  if (RIG && !OLD && MODELS.pony) { ctx.save(); ctx.translate(3.25 * s, 0); ctx.scale(s, s); drawRig(ctx, MODELS.pony, { t, clip: st.moving ? 'walk' : 'graze' }); ctx.restore(); return; }
  const coat = mixHex(PAL.cream, PAL.wheat, 0.4), mane = mixHex(PAL.woodDark, PAL.wood2, 0.3), walk = st.moving ? t * 7 : 0;
  const graze = !st.moving ? Math.max(0, Math.sin(t * 0.35)) ** 3 : 0;
  ctx.save(); ctx.translate(3.25 * s, 0);
  const bob = st.moving ? Math.abs(Math.sin(walk)) * 0.04 * s : 0;
  ctx.translate(0, -bob);
  // legs: a walking trot, or standing square
  ctx.lineCap = 'round';
  for (const [lx, ph, far] of [[-0.5, 0, 1], [-0.32, Math.PI, 0], [0.38, Math.PI, 1], [0.55, 0, 0]]) {
    const sw = st.moving ? Math.sin(walk + ph) * 0.16 : 0;
    ctx.strokeStyle = ink; ctx.lineWidth = s * 0.15; ctx.beginPath(); ctx.moveTo(lx * s, -0.95 * s); ctx.lineTo((lx + sw) * s, -0.06 * s); ctx.stroke();
    ctx.strokeStyle = far ? shade(coat, 0.18) : coat; ctx.lineWidth = s * 0.09; ctx.stroke();
    ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse((lx + sw) * s, -0.05 * s, 0.07 * s, 0.05 * s, 0, 0, TAU); ctx.fill();
  }
  // tail
  ctx.strokeStyle = ink; ctx.lineWidth = s * 0.16; const tw = Math.sin(t * 2.2) * 0.12;
  ctx.beginPath(); ctx.moveTo(-0.62 * s, -1.15 * s); ctx.quadraticCurveTo(-0.9 * s, (-1.0 + tw) * s, -0.82 * s, (-0.55 + tw) * s); ctx.stroke();
  ctx.strokeStyle = mane; ctx.lineWidth = s * 0.1; ctx.stroke();
  // body
  ctx.beginPath(); ctx.ellipse(0, -1.08 * s, 0.68 * s, 0.32 * s, 0, 0, TAU); ctx.fillStyle = coat; ctx.fill();
  ctx.save(); ctx.clip(); ctx.fillStyle = shade(coat, 0.16); ctx.beginPath(); ctx.ellipse(0.1 * s, -0.8 * s, 0.8 * s, 0.22 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = mixHex(coat, PAL.wood2, 0.45); ctx.beginPath(); ctx.arc(-0.25 * s, -1.15 * s, 0.13 * s, 0, TAU); ctx.arc(0.18 * s, -1.0 * s, 0.09 * s, 0, TAU); ctx.fill(); ctx.restore();
  ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.beginPath(); ctx.ellipse(0, -1.08 * s, 0.68 * s, 0.32 * s, 0, 0, TAU); ctx.stroke();
  // harness and saddle blanket
  ctx.beginPath(); ctx.roundRect(-0.25 * s, -1.42 * s, 0.42 * s, 0.32 * s, 0.06 * s); ctx.fillStyle = PAL.lavender; ctx.fill(); ctx.stroke();
  // neck and head, dipping to graze when standing
  const na = -0.95 + graze * 1.35, nx = 0.5 * s, ny = -1.2 * s, hx2 = nx + Math.cos(na) * 0.62 * s, hy = ny + Math.sin(na) * 0.62 * s;
  ctx.strokeStyle = ink; ctx.lineWidth = s * 0.34; ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(hx2, hy); ctx.stroke();
  ctx.strokeStyle = coat; ctx.lineWidth = s * 0.34 - iw * 2; ctx.stroke();
  ctx.strokeStyle = mane; ctx.lineWidth = s * 0.1; ctx.beginPath(); ctx.moveTo(nx - 0.08 * s, ny - 0.08 * s); ctx.lineTo(hx2 - 0.1 * s, hy - 0.08 * s); ctx.stroke();
  ctx.save(); ctx.translate(hx2, hy); ctx.rotate(na + 1.25);
  ctx.beginPath(); ctx.ellipse(0, 0.12 * s, 0.17 * s, 0.3 * s, 0, 0, TAU); ctx.fillStyle = coat; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.stroke();
  ctx.fillStyle = mixHex(coat, PAL.rose, 0.3); ctx.beginPath(); ctx.ellipse(0, 0.32 * s, 0.13 * s, 0.11 * s, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-0.08 * s, -0.12 * s); ctx.lineTo(-0.13 * s, -0.32 * s); ctx.lineTo(0.0, -0.16 * s); ctx.closePath(); ctx.fillStyle = coat; ctx.fill(); ctx.stroke();
  ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(0.07 * s, 0.02 * s, Math.max(0.7, 0.035 * s), 0, TAU); ctx.fill();
  ctx.fillStyle = PAL.rose; ctx.beginPath(); ctx.ellipse(-0.02 * s, -0.3 * s, 0.07 * s, 0.14 * s, -0.4, 0, TAU); ctx.fill();   // a plume between the ears
  ctx.restore();
  ctx.restore();
}

// Lumen, the Lantern Songstress: a crescent-moon headdress, a gown like a paper lantern whose ribs glow as she sings,
// long sleeves that make every gesture big, and a trailing ribbon that floats on the song
function drawLumen(ctx, x, y, s, st, t, ink, iw0, light, px, py, dir) {
  const iw = Math.max(0.8, Math.min(iw0, s * 0.04));   // her own finer line: slender arms must not drown in ink
  const k = clamp((st.e - T_CURTAIN) / 0.6);
  const sing = st.singing ? 0.55 + 0.45 * Math.abs(Math.sin(t * 4.2)) : 0;
  const glow = clamp(0.35 + sing * 0.35 + st.high * 0.5);
  const gown = mixHex(PAL.cream, PAL.gold, 0.25 + glow * 0.35), gownD = mixHex(PAL.gold, PAL.coral, 0.35);
  // moonlight-silver hair, a rose bodice and cream puffed sleeves: every part reads against the night backdrop
  const cloth = mixHex(PAL.rose, PAL.coral, 0.3), sleeve = mixHex(PAL.cream, PAL.lavender, 0.25), skin = PAL.skin2, hair = hx('#e6def2');
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = k;
  const rig = RIG && !OLD && MODELS.lumen;   // the model carries its own sway and bow
  const sway = st.bow || rig ? 0 : Math.sin(t * 1.6) * 0.05 + (st.pose === 'heart' ? 0.04 : 0);
  ctx.rotate(sway);
  if (st.bow && !rig) { ctx.translate(0, -0.9 * s); ctx.rotate(-0.45 * Math.sin(Math.PI * clamp(st.bow * 1.4)) ); ctx.translate(0, 0.9 * s); }
  // Living Ink: the rigged Lumen (js/models/lumen.js). Her staged poses are clips; each phrase eases from the last pose
  const pu = st.singing ? ease(st.phraseU / 0.3) : 1;
  let cx2 = -0.04 * s, cy2 = -1.7 * s - 0.31 * s - 0.42 * s;
  if (WORKSHOP) {
    // Workshop Ink: she is lit as the subject of the stage, so she reads at playing size against the night backdrop:
    // a soft lantern-light halo behind her head and shoulders (her silhouette cuts against it) and a warm pool on the
    // boards at her feet (where she stands), both swelling with the song
    const hy = -1.35 * s, hr = (1.05 + glow * 0.25) * s;
    const hg = ctx.createRadialGradient(0, hy, hr * 0.1, 0, hy, hr);
    hg.addColorStop(0, alpha(mixHex(PAL.cream, PAL.gold, 0.35), 0.5 + glow * 0.2)); hg.addColorStop(0.6, alpha(mixHex(PAL.gold, PAL.lavender, 0.3), 0.18)); hg.addColorStop(1, alpha(PAL.lavender, 0));
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(0, hy, hr * 0.85, hr, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = alpha(mixHex(PAL.gold, PAL.cream, 0.4), 0.28 + glow * 0.18);
    ctx.beginPath(); ctx.ellipse(0, 0, 0.75 * s, 0.14 * s, 0, 0, TAU); ctx.fill();
  }
  if (rig) {
    ctx.save(); ctx.scale(s, s);
    drawRig(ctx, MODELS.lumen, { t, clip: st.pose, from: st.prev, mix: st.bow ? clamp(st.bow * 1.4) : pu, glow: 0.6 + glow * 0.8 });
    ctx.restore();
  } else {
  // the ribbon behind her
  const rw = Math.sin(t * 2.1) * 0.18;
  ctx.strokeStyle = ink; ctx.lineWidth = s * 0.08 + iw * 2; ctx.beginPath(); ctx.moveTo(-0.1 * s, -1.15 * s); ctx.bezierCurveTo(-0.6 * s, (-1.0 + rw) * s, -0.75 * s, (-0.5 - rw) * s, -1.05 * s, (-0.45 + rw) * s); ctx.stroke();
  ctx.strokeStyle = PAL.rose; ctx.lineWidth = s * 0.08; ctx.stroke();
  // lantern gown: a ribbed paper globe, capped top and bottom
  const gx = 0.52 * s;
  ctx.beginPath(); ctx.moveTo(-0.2 * s, -1.02 * s); ctx.bezierCurveTo(-gx * 1.25, -0.85 * s, -gx * 1.2, -0.18 * s, -0.38 * s, -0.08 * s);
  ctx.lineTo(0.38 * s, -0.08 * s); ctx.bezierCurveTo(gx * 1.2, -0.18 * s, gx * 1.25, -0.85 * s, 0.2 * s, -1.02 * s); ctx.closePath();
  ctx.fillStyle = gown; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = alpha(gownD, 0.55); ctx.beginPath(); ctx.ellipse(0.42 * s, -0.5 * s, 0.32 * s, 0.6 * s, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = alpha(mixHex(gownD, PAL.coral, 0.4), 0.9); ctx.lineWidth = Math.max(0.8, s * 0.035);
  for (let r = 1; r < 5; r++) { const yy = lerp(-0.98, -0.12, r / 5) * s, ww = Math.sin(Math.PI * (0.12 + 0.76 * r / 5)) * gx * 1.1; ctx.beginPath(); ctx.moveTo(-ww, yy); ctx.quadraticCurveTo(0, yy + 0.06 * s, ww, yy); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.stroke();
  for (const [yy, w] of [[-1.02, 0.24], [-0.08, 0.42]]) { ctx.beginPath(); ctx.roundRect(-w * s, (yy - 0.05) * s, w * 2 * s, 0.1 * s, 0.04 * s); ctx.fillStyle = hx('#5b3a6e'); ctx.fill(); ctx.stroke(); }
  // a little tassel and two slippers
  ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(-0.14 * s, -0.02 * s, 0.09 * s, 0.05 * s, 0, 0, TAU); ctx.ellipse(0.16 * s, -0.02 * s, 0.09 * s, 0.05 * s, 0, 0, TAU); ctx.fill();
  // bodice
  ctx.beginPath(); ctx.moveTo(-0.16 * s, -1.4 * s); ctx.lineTo(0.16 * s, -1.4 * s); ctx.lineTo(0.2 * s, -1.02 * s); ctx.lineTo(-0.2 * s, -1.02 * s); ctx.closePath(); ctx.fillStyle = cloth; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.stroke();
  // arms: eased between the previous phrase's pose and this one
  const A0 = POSES[st.prev] || POSES.rest, A1 = POSES[st.pose] || POSES.rest;
  const aL = lerp(A0[0], A1[0], pu) + Math.sin(t * 2.4) * 0.06, aR = lerp(A0[1], A1[1], pu) + Math.sin(t * 2.4 + 1) * 0.06;
  const arm = (sx2, a, side) => {
    ctx.save(); ctx.translate(sx2, -1.34 * s); ctx.rotate(side * a);
    ctx.strokeStyle = ink; ctx.lineWidth = s * 0.14 + iw * 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-side * 0.08 * s, 0.25 * s, 0, 0.48 * s); ctx.stroke();
    ctx.strokeStyle = sleeve; ctx.lineWidth = s * 0.14; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0.06 * s, 0.13 * s, 0.11 * s, 0, 0, TAU); ctx.fillStyle = sleeve; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.stroke();   // puffed shoulder
    ctx.beginPath(); ctx.arc(0, 0.52 * s, 0.07 * s, 0, TAU); ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
    ctx.restore();
  };
  arm(-0.17 * s, aL, 1);
  // head: big, round, eyes closed in the song, a mouth that opens with each note; hair in a sleek bob
  const hc = -1.7 * s, r = 0.31 * s;
  ctx.beginPath(); ctx.roundRect(-r * 1.08, hc - r * 0.55, r * 2.16, r * 1.5, r * 0.5); ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.stroke();
  ctx.fillStyle = skin; ctx.fillRect(-0.05 * s, hc + r * 0.7, 0.1 * s, 0.14 * s);
  ctx.beginPath(); ctx.arc(0, hc, r, 0, TAU); ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, hc - r * 0.05, r * 1.04, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(r * 0.2, hc - r * 0.45); ctx.quadraticCurveTo(-r * 0.4, hc - r * 0.2, -r * 1.02, hc - r * 0.1); ctx.closePath(); ctx.fillStyle = hair; ctx.fill(); ctx.stroke();
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(0.9, s * 0.04);
  const eyeY = hc + r * 0.12;
  if (st.singing || st.bow || st.high) for (const ex of [0.38, -0.05]) { ctx.beginPath(); ctx.arc(ex * r * 1.2, eyeY, r * 0.16, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  else { ctx.fillStyle = ink; for (const ex of [0.38, -0.05]) { ctx.beginPath(); ctx.ellipse(ex * r * 1.2, eyeY, r * 0.08, r * 0.13, 0, 0, TAU); ctx.fill(); } }
  ctx.fillStyle = alpha(PAL.coral, 0.5); ctx.beginPath(); ctx.ellipse(r * 0.66, hc + r * 0.38, r * 0.17, r * 0.11, 0, 0, TAU); ctx.fill();
  const mo = st.singing ? 0.05 + sing * 0.14 + st.high * 0.08 : st.bow ? 0 : 0.03;
  ctx.fillStyle = hx('#7b3a3a'); ctx.beginPath(); ctx.ellipse(r * 0.3, hc + r * 0.55, r * 0.13, r * Math.max(0.03, mo), 0, 0, TAU); ctx.fill(); ctx.stroke();
  // the crescent headdress on a slender stalk, and the star at its tip that glints
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, s * 0.06); ctx.beginPath(); ctx.moveTo(0, hc - r); ctx.lineTo(-0.04 * s, hc - r - 0.22 * s); ctx.stroke();
  cx2 = -0.04 * s; cy2 = hc - r - 0.42 * s;
  ctx.beginPath(); ctx.arc(cx2, cy2, 0.2 * s, Math.PI * 0.25, Math.PI * 1.75); ctx.arc(cx2 + 0.08 * s, cy2 - 0.02 * s, 0.15 * s, Math.PI * 1.75, Math.PI * 0.25, true); ctx.closePath();
  ctx.fillStyle = PAL.gold; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.stroke();
  arm(0.17 * s, aR, -1);
  }
  // the high note and the reveal: a glint off the crescent and a shimmer rising from the gown
  const gl = Math.max(st.glint, st.high);
  if (gl > 0.02) {
    const tipX = cx2 + 0.17 * s, tipY = cy2 - 0.12 * s, R = (0.22 + gl * 0.5) * s;
    ctx.fillStyle = alpha(PAL.cream, 0.25 * gl); for (let i = 0; i < 6; i++) { const a = t * 0.6 + (i * TAU) / 6; ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(tipX + Math.cos(a - 0.06) * R * 2.4, tipY + Math.sin(a - 0.06) * R * 2.4); ctx.lineTo(tipX + Math.cos(a + 0.06) * R * 2.4, tipY + Math.sin(a + 0.06) * R * 2.4); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = alpha('#ffffff', 0.95 * gl); sparkle(ctx, tipX, tipY, R);
    ctx.fillStyle = alpha(PAL.gold, gl); sparkle(ctx, tipX, tipY, R * 0.45);
    light(px + (x + tipX) * dir, py + y + tipY, s * 2.2 * gl, PAL.gold, 0.4 * gl);
  }
  if (st.high > 0.02) {
    for (let i = 0; i < 12; i++) {
      const u = (t * 0.55 + i / 12) % 1, a = i * 2.4 + t * 0.4, rr = (0.45 + u * 0.75) * s;
      const sx2 = Math.cos(a) * rr, sy2 = -0.6 * s - u * 1.9 * s + Math.sin(a) * rr * 0.3;
      ctx.fillStyle = alpha([PAL.gold, PAL.cream, PAL.rose, PAL.teal][i % 4], st.high * (1 - u)); sparkle(ctx, sx2, sy2, (0.05 + (1 - u) * 0.08) * s);
    }
  }
  light(px + x * dir, py + y - 0.6 * s, s * (1.4 + glow * 1.2), PAL.emberHot, 0.12 + glow * 0.25);
  ctx.restore();
}

function sparkle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

// ------------------------------------------------------------------ the previous painters, for the Visual Lab's version comparison
// Each draws one troupe member in its model's unit space (feet at y = 0), mid-song, so old and new can be compared live.
const LAB_ST = (t, pose = 'open') => ({ e: T_SING + 2 + t, left: 60, singing: true, bow: 0, pose, prev: pose, phraseU: 0.5, high: pose === 'reach' ? 0.8 : 0, glint: 0,
  moving: true, roll: t * 2, q: 1, c: 1, reveal: 1, step: 1, lit: () => 1, cheer: false });
const noLight = () => {};
const old = (fn) => (g, t, clip) => {   // drawn in pixel space at the frame's scale k (the painters size lines in pixels)
  const tf = g.getTransform(), k = Math.hypot(tf.a, tf.b) || 1;
  OLD = true; g.save(); g.scale(1 / k, 1 / k);
  try { fn(g, t, clip, k); } finally { g.restore(); OLD = false; }
};
export const concertPainters = {
  lumen: old((g, t, clip, k) => drawLumen(g, 0, 0, k, LAB_ST(t, POSES[clip] ? clip : 'open'), t, inkCol(), k * 0.07, noLight, 0, 0, 1)),
  pony: old((g, t, clip, k) => { g.save(); g.translate(-3.25 * k, 0); drawPony(g, k, { ...LAB_ST(t), moving: clip !== 'graze' }, t, inkCol(), Math.max(1, k * 0.07)); g.restore(); }),
  bard: old((g, t, clip, k) => { const d = { ...BAND[0].p, skin: PAL.skin2, action: 'play', actT: t * 0.6, facing: 1, noShadow: true }; A.drawPerson(g, 0, 0, k / BAND_K * 0.7, d, t); }),
  drummer: old((g, t, clip, k) => { const d = { ...BAND[1].p, skin: PAL.skin3, action: 'play', actT: t * 0.9, facing: -1, noShadow: true }; A.drawPerson(g, 0, 0, k / BAND_K * 0.7, d, t); }),
};
