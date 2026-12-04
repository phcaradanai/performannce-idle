// Inkwell people: the kingdom's folk redrawn as picture-book characters.
// A big round head (half the figure) carries the face at dock size; a chunky bean body in one flat cloth colour with
// a hard cel shadow; short double-stroke limbs (ink, then colour) so arms, legs and tools read as clear gestures; and
// trade gear drawn as bold shapes, so a smith, a farmer and a guard differ in silhouette before colour.
// Same feet origin and overall height as the classic figure, so seats, carts, doors and close-ups still line up.
import { cam } from './cam.js';
import { PAL, pc, theme, shade, tint, alpha, mixHex, TAU } from './util.js';
import { equipped } from './cosmetics.js';
import { inkCol } from './inkwell.js';
import { fx, personCols, personShadow, drawTool, drawHat, drawStation, heart, note, star5 } from './art.js';

const HEAD_C = -0.9, HEAD_R = 0.25, NECK = -0.64, HIP = -0.24;
const HAT_K = HEAD_R / 0.17;   // classic hats are drawn for a 0.17 H head at -1.0 H: scale them onto the bigger head

function cols(p) {
  if (p._iwg === p._g && p._iwc === p._cl) return;
  p._iwg = p._g; p._iwc = p._cl;
  p._iwSh = mixHex(shade(p._cl, 0.26), theme.shadeCol || PAL.ink, 0.22);
  p._iwLit = tint(p._cl, 0.16);
  p._iwArmSh = mixHex(shade(p._cl, 0.18), theme.shadeCol || PAL.ink, 0.15);
  p._iwHair = p.hair || PAL.wood2;
}

// body outline per shape, units of H, origin at the feet
const SHAPES = {
  tunic: { sw: 0.13, hw: 0.175, hem: -0.2 },
  apron: { sw: 0.13, hw: 0.18, hem: -0.19 },
  coat: { sw: 0.13, hw: 0.2, hem: -0.12 },
  robe: { sw: 0.12, hw: 0.235, hem: -0.035 },
  armor: { sw: 0.18, hw: 0.165, hem: -0.22 },
};
function bodyPath(ctx, H, S, wf, br) {
  const sw = S.sw * H * wf, hw = S.hw * H * wf * br, top = NECK * H, hem = S.hem * H, mid = (top + hem) / 2;
  ctx.beginPath();
  ctx.moveTo(-sw, top + 0.02 * H);
  ctx.bezierCurveTo(-sw * 1.25, mid - 0.04 * H, -hw * 1.06, mid + 0.04 * H, -hw, hem);
  ctx.quadraticCurveTo(0, hem + 0.045 * H, hw, hem);
  ctx.bezierCurveTo(hw * 1.06, mid + 0.04 * H, sw * 1.25, mid - 0.04 * H, sw, top + 0.02 * H);
  ctx.quadraticCurveTo(0, top - 0.04 * H, -sw, top + 0.02 * H);
  ctx.closePath();
}
// a limb drawn as an ink stroke under a colour stroke: reads as a clean outlined shape at any size
function limb(ctx, path, w, col, iw, ink) {
  ctx.strokeStyle = ink; ctx.lineWidth = w + iw * 2; path(); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; path(); ctx.stroke();
}
function inkFill(ctx, col, ink, iw) { ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.stroke(); }

const OUTFITS = {
  artisan: { panel: 'cream', collar: 'coral' }, festival: { collar: 'gold' }, sailor: { collar: 'roofBlue', band: 'cream' },
  scholar: { stripe: 'lavender' }, royal: { collar: 'gold', band: 'gold' }, harvest: { band: 'mustard', collar: 'sage' },
  stargazer: { panel: '#3f3a78', stars: 1 }, guildLivery: { stripe: '#b8604e', collar: 'gold' }, explorer: { panel: 'sage', band: 'gold' },
};

export function iwDrawPerson(ctx, sx, sy, s, p, t) {
  personCols(p); cols(p);
  const ink = inkCol();
  const G = p._gear, shape = G.shape || (G.apron ? 'apron' : 'tunic'), S = SHAPES[shape] || SHAPES.tunic;
  const back = p.back, isBack = !!back, isOts = back === 'ots';
  const walk = p.moving ? Math.sin(p.phase) : 0;
  const idle = !p.moving && !p.action && !p.sit;
  const seed = p.seed || 0;
  const f = p.facing || 1;
  // picture-book folk stand a little taller than the classic ones at dock size, so a face and a gesture carry; close-ups keep their framing
  const H0 = (p.h || 1) * s, H = p.sit ? H0 : H0 * (H0 < 16 ? 1.3 : H0 < 32 ? 1.3 - ((H0 - 16) / 16) * 0.3 : 1);
  const wf = p._wf * (p.role === 'child' ? 1.1 : 1);
  const big = H >= 9, fine = H > 22;
  const iw = Math.max(0.75, 0.034 * H);
  const braced = p.action === 'pick' || p.action === 'chop' || p.action === 'hammer';
  const overhead = (p.top ?? (cam.view === 'top' && p.role !== 'hero')) && !p.sit;
  ctx.save();
  ctx.translate(sx, sy);
  if (!p.noShadow) personShadow(ctx, H, braced, overhead);
  if (p.station && !p.moving && H > 9) drawStation(ctx, p, H, f);
  // a springy step: up on the pass, squashed on the plant; a little hop of joy
  const bob = p.sit ? 0 : p.moving ? Math.abs(Math.cos(p.phase)) * 0.07 : Math.sin(t * 1.6 + seed) * 0.012;
  const hop = p.emote === 'joy' || p.cheer ? Math.abs(Math.sin(t * 7 + seed)) * 0.1 : 0;
  ctx.translate(0, -(bob + hop) * H);
  const act = p.action ? Math.sin(p.actT * 9) : 0;
  let tilt = 0;
  if (p.action === 'pick') tilt = f * (0.16 + Math.max(0, act) * 0.13);
  else if (p.action === 'hoe') tilt = f * 0.18;
  else if (p.action === 'chop') tilt = f * (0.05 + act * 0.12);
  else if (p.action === 'hammer') tilt = f * (0.1 + Math.max(0, act) * 0.1);
  else if (p.carry && p.moving) tilt = f * 0.1;
  if (p.moving) ctx.rotate(isBack ? walk * 0.025 : f * 0.06 + walk * 0.035 + tilt);
  else if (tilt) ctx.rotate(tilt);
  if (fx.lean) ctx.rotate(fx.lean * (p.moving ? 1 : 0.7) + Math.sin(t * 5 + seed) * fx.lean * 0.18);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const wave = p.greeting ?? (idle && p.role === 'townsfolk' ? Math.max(0, Math.sin(t * 0.37 + seed * 2.3) - 0.93) * 14 : 0);
  const armA = p.sit ? 0.1 + Math.sin(t * 1.5 + seed) * 0.04
    : p.action === 'pick' ? -1.75 + act * 1.35
    : p.action === 'chop' ? -1.55 + act * 1.25
    : p.action === 'hammer' ? -1.65 + act * 1.3
    : p.action === 'hoe' ? -0.62 + act * 0.6
    : p.action ? -1.25 + act * 1.05
    : p.moving ? walk * 0.6
    : p.carry ? -0.4
    : 0.18 - wave * (2.4 + Math.sin(t * 14) * 0.35);
  const aw = Math.max(1.1, 0.1 * H), sh = NECK * H + 0.06 * H, sx0 = S.sw * H * wf * 0.92;
  const arm = (ax, ay, rot, flip, col, tool) => {
    ctx.save(); ctx.translate(ax, ay); ctx.scale(flip, 1); ctx.rotate(rot);
    limb(ctx, () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(0.03 * H, 0.13 * H, 0, 0.24 * H); }, aw, col, iw, ink);
    if (tool) { const ts = H < 26 ? 1.35 : 1.15; ctx.save(); ctx.translate(0, 0.26 * H); ctx.scale(ts, ts); ctx.translate(0, -0.29 * H); drawTool(ctx, tool, H); ctx.restore(); }
    ctx.beginPath(); ctx.arc(0, 0.27 * H, Math.max(0.9, 0.062 * H), 0, TAU); inkFill(ctx, p.skin, ink, iw * 0.8);
    ctx.restore();
  };
  // the far arm swings behind the body (both hands on a two-handed tool)
  const farA = braced || p.action === 'hoe' ? armA * 0.92 + 0.12 : p.moving ? -walk * 0.6 : p.sit ? 0.15 : 0.1 + Math.sin(t * 1.3 + seed) * 0.03;
  if (!isBack) arm(-f * sx0 * 0.55, sh, farA, f, p._iwArmSh, null);
  else arm(f * sx0, sh, armA * 0.6 - 0.18, f, p._iwArmSh, null);
  // behind the body: cape, pack, and what is carried on the back
  if (!isBack && G.cape && big) {
    const sw = walk * 0.08 * H + Math.sin(t * 2.4 + seed) * 0.02 * H + (fx.lean || 0) * 0.4 * H;
    ctx.beginPath(); ctx.moveTo(-f * 0.06 * H, NECK * H + 0.02 * H);
    ctx.quadraticCurveTo(-f * (0.32 * H + sw), -0.42 * H, -f * (0.34 * H + sw * 1.6), -0.08 * H);
    ctx.lineTo(-f * (0.14 * H + sw * 0.6), -0.14 * H); ctx.lineTo(-f * 0.04 * H, -0.3 * H); ctx.closePath();
    inkFill(ctx, G.cape === 'hero' ? p._cape : mixHex(p._cape, PAL.gold, 0.25), ink, iw);
  }
  if (!isBack && G.pack && big) {
    ctx.beginPath(); ctx.roundRect(-f * 0.2 * H - 0.13 * H, -0.62 * H, 0.26 * H, 0.32 * H, 0.07 * H); inkFill(ctx, p._leather, ink, iw);
    ctx.beginPath(); ctx.ellipse(-f * 0.2 * H, -0.65 * H, 0.15 * H, 0.055 * H, 0, 0, TAU); inkFill(ctx, PAL.cream, ink, iw);
  }
  if (p.carry === 'log') {
    ctx.save(); ctx.translate(-f * 0.04 * H, -0.68 * H); ctx.rotate(-0.25 * f);
    ctx.beginPath(); ctx.roundRect(-0.46 * H, -0.09 * H, 0.92 * H, 0.18 * H, 0.09 * H); inkFill(ctx, PAL.wood, ink, iw);
    ctx.beginPath(); ctx.ellipse(0.45 * H * f, 0, 0.06 * H, 0.085 * H, 0, 0, TAU); inkFill(ctx, PAL.road, ink, iw * 0.8);
    ctx.restore();
  } else if (p.carry === 'sack') {
    ctx.beginPath(); ctx.ellipse(-f * 0.18 * H, -0.66 * H, 0.2 * H, 0.24 * H, 0.3 * f, 0, TAU); inkFill(ctx, PAL.plaster2, ink, iw);
    ctx.fillStyle = p._leather; ctx.fillRect(-f * 0.18 * H - 0.07 * H, -0.9 * H, 0.14 * H, 0.05 * H);
  } else if (p.carry === 'ore') {
    ctx.save(); ctx.translate(-f * 0.22 * H, -0.66 * H); ctx.rotate(0.22 * f);
    ctx.beginPath(); ctx.roundRect(-0.15 * H, -0.18 * H, 0.3 * H, 0.32 * H, 0.05 * H); inkFill(ctx, PAL.wood2, ink, iw);
    ctx.beginPath(); ctx.arc(-0.05 * H, -0.2 * H, 0.085 * H, 0, TAU); ctx.arc(0.06 * H, -0.19 * H, 0.075 * H, 0, TAU); inkFill(ctx, PAL.stone, ink, iw * 0.8);
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(0, -0.27 * H, 0.05 * H, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // legs and boots: short and sturdy, a clear scissor when walking
  const lw = Math.max(1.2, 0.105 * H), bw = Math.max(1.1, 0.085 * H), bh = Math.max(0.8, (overhead ? 0.07 : 0.05) * H);
  const boot = (x, y) => { ctx.beginPath(); ctx.ellipse(x, y, bw, bh, 0, 0, TAU); inkFill(ctx, p._boot, ink, iw * 0.8); };
  if (p.sit) {
    if (shape !== 'robe') for (const k of [0, 0.08]) limb(ctx, () => { ctx.beginPath(); ctx.moveTo((k - 0.06) * H, HIP * H); ctx.quadraticCurveTo(f * (0.1 + k) * H, -0.2 * H, f * (0.17 + k) * H, -0.05 * H); }, lw, p._leg, iw, ink);
    boot(f * 0.2 * H, -0.03 * H); boot(f * 0.28 * H, -0.03 * H);
  } else {
    const spread = braced ? 0.14 * H : isBack ? walk * 0.05 * H : walk * 0.13 * H;
    const legs = [[-0.065 * H, braced ? -0.05 * H : spread, true], [0.065 * H, braced ? 0.07 * H : -spread, false]];
    for (const [hip, stride, far] of legs) {
      const lift = (isBack ? Math.max(0, far ? walk : -walk) * 0.05 : 0) + (overhead && far ? 0.05 : 0);
      const fx2 = hip + (isBack ? 0 : stride) + (isBack ? 0 : f * 0.02 * H), fy = -(0.04 + lift) * H;
      if (shape !== 'robe') limb(ctx, () => { ctx.beginPath(); ctx.moveTo(hip, HIP * H); ctx.lineTo(fx2, fy); }, lw, far ? shade(p._leg, 0.15) : p._leg, iw, ink);
      boot(fx2 + (isBack ? 0 : f * 0.025 * H), fy + 0.01 * H);
    }
  }
  // the body: one flat cloth shape, a hard cel shadow on the side away from the sun, a lit edge, an ink contour
  const br = idle ? 1 + Math.sin(t * 2.1 + seed) * 0.02 : 1;
  bodyPath(ctx, H, S, wf, br);
  ctx.fillStyle = p._cl; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = p._iwSh;
  ctx.beginPath(); ctx.ellipse(0.24 * H, -0.3 * H, 0.2 * H, 0.5 * H, 0.15, 0, TAU); ctx.fill();
  ctx.fillStyle = p._iwLit; ctx.fillRect(-0.4 * H, NECK * H, 0.12 * H + (0.4 - S.hw * wf) * H * 0.5, 0.6 * H);
  ctx.restore();
  bodyPath(ctx, H, S, wf, br); ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.stroke();
  const hem = S.hem;
  // trade gear on the body
  if (!isBack && big) {
    if (G.apron) {
      const a = G.apron === 'leather' ? p._leather : G.apron === 'smock' ? PAL.cream : G.apron === 'green' ? mixHex(PAL.moss, PAL.cream, 0.35) : PAL.plaster2;
      ctx.beginPath(); ctx.moveTo(-0.1 * H, -0.54 * H); ctx.lineTo(0.1 * H, -0.54 * H); ctx.quadraticCurveTo(0.16 * H, -0.36 * H, 0.15 * H, (hem + 0.01) * H); ctx.lineTo(-0.15 * H, (hem + 0.01) * H); ctx.quadraticCurveTo(-0.16 * H, -0.36 * H, -0.1 * H, -0.54 * H); ctx.closePath();
      inkFill(ctx, a, ink, iw * 0.8);
      ctx.beginPath(); ctx.roundRect(-0.07 * H, -0.42 * H, 0.14 * H, 0.08 * H, 0.02 * H); ctx.strokeStyle = alpha(ink, 0.6); ctx.lineWidth = iw * 0.7; ctx.stroke();   // the pocket
      if (G.apron === 'smock') for (const [x, y, c] of [[-0.05, -0.32, PAL.coral], [0.07, -0.26, PAL.teal], [0.02, -0.46, PAL.gold]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * H, y * H, 0.035 * H, 0, TAU); ctx.fill(); }
    }
    if (G.tabard) {
      const tc = G.tabard === 'gold' ? PAL.gold : PAL.cream;
      ctx.beginPath(); ctx.moveTo(-0.08 * H, NECK * H + 0.02 * H); ctx.lineTo(0.08 * H, NECK * H + 0.02 * H); ctx.lineTo(0.09 * H, (hem + 0.03) * H); ctx.lineTo(0, (hem + 0.08) * H); ctx.lineTo(-0.09 * H, (hem + 0.03) * H); ctx.closePath();
      inkFill(ctx, tc, ink, iw * 0.8);
      ctx.fillStyle = p._cl; ctx.beginPath(); ctx.moveTo(0, -0.52 * H); ctx.lineTo(0.045 * H, -0.43 * H); ctx.lineTo(0, -0.34 * H); ctx.lineTo(-0.045 * H, -0.43 * H); ctx.closePath(); ctx.fill();
    }
    if (G.satchel) {
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, 0.05 * H) + iw; ctx.beginPath(); ctx.moveTo(f * 0.12 * H, NECK * H + 0.02 * H); ctx.lineTo(-f * 0.14 * H, -0.3 * H); ctx.stroke();
      ctx.strokeStyle = p._leather; ctx.lineWidth = Math.max(0.8, 0.04 * H); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-f * 0.22 * H - 0.08 * H, -0.34 * H, 0.16 * H, 0.14 * H, 0.03 * H); inkFill(ctx, p._leather, ink, iw * 0.8);
    }
    if (G.chain) { ctx.strokeStyle = PAL.gold; ctx.lineWidth = Math.max(1, 0.04 * H); ctx.beginPath(); ctx.moveTo(-0.11 * H, NECK * H + 0.02 * H); ctx.quadraticCurveTo(0, -0.42 * H, 0.11 * H, NECK * H + 0.02 * H); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -0.47 * H, 0.045 * H, 0, TAU); inkFill(ctx, PAL.gold, ink, iw * 0.7); }
    if (G.pauldrons) for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(k * 0.17 * H * wf, NECK * H + 0.05 * H, 0.1 * H, 0.075 * H, k * 0.4, 0, TAU); inkFill(ctx, PAL.stone2, ink, iw * 0.8); }
    if (G.mantle) { ctx.beginPath(); ctx.ellipse(0, NECK * H + 0.02 * H, 0.22 * H, 0.06 * H, 0, 0, TAU); inkFill(ctx, PAL.gold, ink, iw * 0.8); }
    if (G.scroll && !p.moving) { ctx.beginPath(); ctx.roundRect(-0.07 * H, -0.4 * H, 0.14 * H, 0.09 * H, 0.04 * H); inkFill(ctx, PAL.cream, ink, iw * 0.7); }
    // belt or sash
    if (!G.apron && shape !== 'robe') {
      ctx.fillStyle = shape === 'armor' ? PAL.stoneDark : p._leather; ctx.fillRect(-0.2 * H * wf, -0.37 * H, 0.4 * H * wf, 0.05 * H);
      ctx.fillStyle = PAL.gold; ctx.fillRect(-0.025 * H, -0.375 * H, 0.05 * H, 0.06 * H);
    } else if (shape === 'robe') { ctx.fillStyle = p._trim; ctx.fillRect(-0.18 * H, -0.38 * H, 0.36 * H, 0.045 * H); }
    if (p._cb && H > 14 && !G.tabard && !G.apron) { ctx.fillStyle = p._cb; ctx.fillRect(-S.hw * H * wf, (hem - 0.05) * H, 2 * S.hw * H * wf, 0.05 * H); }
    // the player's cosmetic outfit, as a bold overlay
    const folkRole = p.role && !['guard', 'builder', 'visitor'].includes(p.role);
    const o = folkRole && H > 12 ? OUTFITS[equipped('outfit')] : null;
    if (o) {
      if (o.panel) { ctx.beginPath(); ctx.moveTo(-0.1 * H, NECK * H + 0.03 * H); ctx.lineTo(0.1 * H, NECK * H + 0.03 * H); ctx.lineTo(0.13 * H, (hem + 0.02) * H); ctx.lineTo(-0.13 * H, (hem + 0.02) * H); ctx.closePath(); inkFill(ctx, pc(o.panel), ink, iw * 0.7); if (o.stars) { ctx.fillStyle = '#f4d878'; for (const [x, y] of [[-0.05, -0.5], [0.05, -0.38], [-0.02, -0.28]]) star5(ctx, x * H, y * H, Math.max(0.9, 0.035 * H)); } }
      if (o.stripe) { ctx.fillStyle = pc(o.stripe); ctx.fillRect(-0.06 * H, NECK * H + 0.03 * H, 0.12 * H, (hem - NECK - 0.03) * H); }
      if (o.band) { ctx.fillStyle = pc(o.band); ctx.fillRect(-0.19 * H * wf, -0.39 * H, 0.38 * H * wf, 0.06 * H); }
      if (o.collar) { ctx.beginPath(); ctx.moveTo(-0.13 * H, NECK * H + 0.02 * H); ctx.lineTo(0.13 * H, NECK * H + 0.02 * H); ctx.lineTo(0, -0.5 * H); ctx.closePath(); inkFill(ctx, pc(o.collar), ink, iw * 0.7); }
    }
    if (p.shield) {
      const sc = pc(p.shield), sw = G.bigShield ? 1.2 : 1;
      ctx.beginPath(); ctx.moveTo(-f * 0.32 * H * sw, -0.58 * H); ctx.lineTo(-f * 0.04 * H, -0.58 * H); ctx.lineTo(-f * 0.06 * H, -0.3 * H); ctx.lineTo(-f * 0.18 * H, -0.18 * H); ctx.lineTo(-f * 0.32 * H * sw, -0.3 * H); ctx.closePath();
      inkFill(ctx, sc, ink, iw);
      ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.moveTo(-f * 0.18 * H, -0.53 * H); ctx.lineTo(-f * 0.12 * H, -0.42 * H); ctx.lineTo(-f * 0.18 * H, -0.3 * H); ctx.lineTo(-f * 0.25 * H * sw, -0.42 * H); ctx.closePath(); ctx.fill();
    }
  }
  if (isBack && big) {
    if (G.cape) {
      const sw = walk * 0.06 * H + Math.sin(t * 2.2 + seed) * 0.015 * H;
      ctx.beginPath(); ctx.moveTo(-0.17 * H * wf, NECK * H + 0.02 * H); ctx.lineTo(0.17 * H * wf, NECK * H + 0.02 * H);
      ctx.quadraticCurveTo(0.25 * H * wf + sw, -0.4 * H, 0.23 * H * wf + sw * 1.4, -0.1 * H);
      ctx.quadraticCurveTo(sw * 0.6, -0.06 * H, -0.23 * H * wf + sw * 1.2, -0.12 * H);
      ctx.quadraticCurveTo(-0.25 * H * wf + sw * 0.5, -0.4 * H, -0.17 * H * wf, NECK * H + 0.02 * H); ctx.closePath();
      inkFill(ctx, G.cape === 'hero' ? p._cape : mixHex(p._cape, PAL.gold, 0.25), ink, iw);
    }
    if (G.pack) { ctx.beginPath(); ctx.roundRect(-0.15 * H, -0.6 * H, 0.3 * H, 0.32 * H, 0.07 * H); inkFill(ctx, p._leather, ink, iw); ctx.beginPath(); ctx.ellipse(0, -0.63 * H, 0.16 * H, 0.055 * H, 0, 0, TAU); inkFill(ctx, PAL.cream, ink, iw * 0.8); }
    if (G.pauldrons) for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(k * 0.16 * H * wf, NECK * H + 0.05 * H, 0.1 * H, 0.075 * H, k * 0.35, 0, TAU); inkFill(ctx, PAL.stone2, ink, iw * 0.8); }
  }
  // scarf: a band at the neck and a tail that streams with the walk and the wind
  if (G.scarf && big) {
    const fl = Math.sin(t * 5 + seed) * 0.03 * H + (p.moving ? 0.06 * H : 0) + (fx.lean || 0) * 0.3 * H;
    ctx.beginPath(); ctx.ellipse(0, NECK * H + 0.03 * H, 0.15 * H * wf, 0.05 * H, 0, 0, TAU); inkFill(ctx, PAL.coral, ink, iw * 0.8);
    limb(ctx, () => { ctx.beginPath(); ctx.moveTo(-f * 0.06 * H, NECK * H + 0.04 * H); ctx.quadraticCurveTo(-f * 0.18 * H, NECK * H + 0.06 * H, -f * (0.26 * H + fl), NECK * H + 0.16 * H - fl * 0.5); }, Math.max(1.1, 0.065 * H), PAL.coral, iw * 0.8, ink);
  }
  // the near arm and what it holds
  if (!isBack) arm(f * sx0, sh, armA, f, p._arm, p.tool);
  // the head: big, round, inked; it tilts about the neck while idle, as if looking about
  const tiltH = isBack ? (p.moving ? walk * 0.02 : 0) : (p.glance != null ? p.glance * 0.12 : idle ? Math.sin(t * 0.6 + seed * 1.7) * 0.1 : p.moving ? walk * 0.03 : 0);
  const hc = HEAD_C * H, r = HEAD_R * H, hs = p.role === 'child' ? 0 : p._hs, hair = p._iwHair;
  ctx.save();
  ctx.translate(0, NECK * H); ctx.rotate(tiltH); ctx.translate(0, -NECK * H);
  if (big && !isBack && (hs === 1 || hs === 3)) {   // long hair or a bob falls behind the head
    ctx.beginPath(); ctx.roundRect(-r * 1.06, hc - r * 0.5, r * 2.12, r * (hs === 1 ? 2.0 : 1.45), r * 0.6); inkFill(ctx, hair, ink, iw);
  }
  if (big && hs === 2) { ctx.beginPath(); ctx.arc(-f * r * 0.35, hc - r * 1.0, r * 0.42, 0, TAU); inkFill(ctx, hair, ink, iw); }
  ctx.beginPath(); ctx.arc(0, hc, r, 0, TAU);
  inkFill(ctx, isBack && !isOts ? hair : p.skin, ink, iw);
  if (!isBack) {   // a soft cel shade under the jaw on the far side
    ctx.save(); ctx.beginPath(); ctx.arc(0, hc, Math.max(0, r - iw * 0.5), 0, TAU); ctx.clip();
    ctx.fillStyle = p._skShade; ctx.beginPath(); ctx.arc(-f * r * 0.15 + r * 0.55, hc + r * 0.25, r * 0.85, 0, TAU); ctx.fill();
    ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(f * r * 0.1, hc - r * 0.05, r * 0.82, 0, TAU); ctx.fill();
    ctx.restore();
  } else if (isOts) {
    ctx.save(); ctx.beginPath(); ctx.arc(0, hc, Math.max(0, r - iw * 0.5), 0, TAU); ctx.clip();
    ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(-f * r * 0.35, hc - r * 0.1, r * 1.05, 0, TAU); ctx.fill(); ctx.restore();
  }
  // hats, fringes and the cosmetic hairstyles are shared with the classic figure, scaled onto the bigger head
  ctx.save(); ctx.translate(0, hc); ctx.scale(HAT_K, HAT_K); ctx.translate(0, H); drawHat(ctx, p, H, -H, f); ctx.restore();
  const bare = !p.hat || p.hat === 'none';
  if (!isBack && bare) {   // the fringe line in ink, and a cowlick for the spiky ones
    ctx.strokeStyle = ink; ctx.lineWidth = iw; ctx.beginPath(); ctx.arc(0, hc - 0.02 * H * HAT_K, r * 1.02, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.95, hc - r * 0.35); ctx.quadraticCurveTo(f * r * 0.1, hc - r * 0.15, r * 0.95, hc - r * 0.4); ctx.stroke();
    if (hs === 4 && big) { ctx.beginPath(); ctx.moveTo(-f * r * 0.1, hc - r * 0.95); ctx.lineTo(-f * r * 0.05, hc - r * 1.45); ctx.lineTo(f * r * 0.25, hc - r * 0.98); ctx.closePath(); inkFill(ctx, hair, ink, iw * 0.8); }
  }
  if (!isBack && H >= 6.5) face(ctx, p, H, hc, r, f, t, seed, idle, ink, iw, fine);
  ctx.restore();
  // how the working citizen feels: a bead of sweat when the app strains, a drifting z when it rests
  if (p.mood && H > 12) {
    if (p.mood === 'busy') {
      const ph = (t * 1.3 + seed) % 1;
      ctx.fillStyle = 'rgba(160,200,224,' + (0.9 * (1 - ph)).toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(-f * 0.3 * H, hc - 0.05 * H + ph * 0.3 * H, 0.035 * H, 0.055 * H, 0, 0, TAU); ctx.fill();
    } else if (idle) {
      const ph = (t * 0.4 + seed) % 1;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.7;
      ctx.fillStyle = ink; ctx.font = `600 ${Math.round(0.3 * H)}px Georgia, serif`;
      ctx.fillText('z', f * 0.24 * H + ph * 0.18 * H, hc - 0.3 * H - ph * 0.3 * H);
      ctx.globalAlpha = 1;
    }
  }
  if (idle && p.glance == null && H > 10 && p.role === 'townsfolk') {
    const ph = (t * 0.07 + seed * 0.618) % 1;
    if (ph < 0.045) {
      const u = ph / 0.045;
      ctx.globalAlpha = Math.min(1, (1 - u) * 2.5);
      const ey = hc - 0.4 * H - u * 0.35 * H, rr = Math.max(1.6, 0.09 * H);
      if ((seed | 0) % 2) { ctx.fillStyle = PAL.rose; heart(ctx, f * 0.12 * H, ey, rr); }
      else { ctx.fillStyle = PAL.lavender; note(ctx, f * 0.12 * H, ey, rr); }
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

// the face: dot eyes that blink and glance, rosy cheeks, a mouth that acts. Placed toward the facing side (3/4 view)
function face(ctx, p, H, hc, r, f, t, seed, idle, ink, iw, fine) {
  const emo = p.emote, awe = emo === 'awe';
  const blink = ((t + seed * 1.37) % 4.3) < 0.13;
  const look = p.glance != null ? p.glance * 0.06 * r : idle ? Math.round(Math.sin(t * 0.45 + seed) * 1.2) * 0.07 * r : 0;
  const ex1 = f * r * 0.42 + look, ex2 = -f * r * 0.12 + look, ey = hc + r * 0.02;
  const erx = Math.max(0.55, r * 0.11) * (awe ? 1.25 : 1), ery = Math.max(0.85, r * 0.17) * (awe ? 1.3 : 1);
  const two = H >= 11;
  ctx.fillStyle = ink; ctx.strokeStyle = ink;
  if (emo === 'joy') {
    ctx.lineWidth = Math.max(0.9, r * 0.09);
    for (const x of two ? [ex1, ex2] : [ex1]) { ctx.beginPath(); ctx.arc(x, ey + ery * 0.5, erx * 1.5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
  } else if (blink) {
    ctx.lineWidth = Math.max(0.8, r * 0.07);
    for (const x of two ? [ex1, ex2] : [ex1]) { ctx.beginPath(); ctx.moveTo(x - erx * 1.2, ey); ctx.lineTo(x + erx * 1.2, ey); ctx.stroke(); }
  } else {
    for (const x of two ? [ex1, ex2] : [ex1]) { ctx.beginPath(); ctx.ellipse(x, ey, erx, ery, 0, 0, TAU); ctx.fill(); }
    if (H > 26) { ctx.fillStyle = '#fffaf0'; for (const x of [ex1, ex2]) { ctx.beginPath(); ctx.arc(x - erx * 0.3, ey - ery * 0.4, erx * 0.4, 0, TAU); ctx.fill(); } }
  }
  if (H >= 8.5) { ctx.fillStyle = alpha(PAL.coral, 0.45); ctx.beginPath(); ctx.ellipse(f * r * 0.62, hc + r * 0.36, r * 0.17, r * 0.11, 0, 0, TAU); ctx.fill(); }
  if (H >= 13) {
    const mx = f * r * 0.22 + look * 0.5, my = hc + r * 0.48;
    ctx.lineWidth = Math.max(0.8, r * 0.075); ctx.strokeStyle = ink;
    if (p.speaking || emo === 'shout') { ctx.fillStyle = '#7b3a3a'; ctx.beginPath(); ctx.ellipse(mx, my, r * 0.13, r * (emo === 'shout' ? 0.2 : 0.05 + Math.abs(Math.sin(t * 11 + seed)) * 0.13), 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    else if (awe) { ctx.fillStyle = '#7b3a3a'; ctx.beginPath(); ctx.ellipse(mx, my + r * 0.04, r * 0.09, r * 0.13, 0, 0, TAU); ctx.fill(); }
    else if (emo === 'joy') { ctx.fillStyle = '#7b3a3a'; ctx.beginPath(); ctx.arc(mx, my - r * 0.06, r * 0.2, 0.15, Math.PI - 0.15); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (emo === 'worry') { ctx.beginPath(); ctx.moveTo(mx - r * 0.13, my + r * 0.04); ctx.quadraticCurveTo(mx, my - r * 0.08, mx + r * 0.13, my + r * 0.04); ctx.stroke(); }
    else if (emo === 'determined') { ctx.beginPath(); ctx.moveTo(mx - r * 0.12, my); ctx.lineTo(mx + r * 0.12, my); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(mx - r * 0.14, my - r * 0.02); ctx.quadraticCurveTo(mx, my + (p.mood === 'busy' ? -0.02 : 0.1) * r, mx + r * 0.14, my - r * 0.03); ctx.stroke(); }
  }
  if (fine) {   // brows and a nose tick
    const bIn = emo === 'worry' ? -0.14 : emo === 'determined' || emo === 'shout' ? 0.1 : awe ? -0.12 : 0;
    ctx.strokeStyle = alpha(ink, 0.85); ctx.lineWidth = Math.max(0.9, r * 0.07);
    for (const [x, d] of [[ex1, 1], [ex2, -1]]) { ctx.beginPath(); ctx.moveTo(x - d * f * erx * 1.4, ey - ery * 1.6 + bIn * r * (d > 0 ? 1 : 1)); ctx.lineTo(x + d * f * erx * 1.4, ey - ery * 1.75 - bIn * r * 0.3); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(f * r * 0.62, hc + r * 0.1); ctx.quadraticCurveTo(f * r * 0.78, hc + r * 0.22, f * r * 0.6, hc + r * 0.28); ctx.stroke();
  }
  if (p._beard && H > 16) {
    ctx.fillStyle = p._beardC;
    if (p._beard === 2) { ctx.beginPath(); ctx.moveTo(-r * 0.9, hc + r * 0.15); ctx.quadraticCurveTo(-r * 0.8, hc + r * 1.35, f * r * 0.2, hc + r * 1.3); ctx.quadraticCurveTo(r * 0.9, hc + r * 1.1, r * 0.92, hc + r * 0.15); ctx.quadraticCurveTo(f * r * 0.2, hc + r * 0.62, -r * 0.9, hc + r * 0.15); ctx.closePath(); inkFill(ctx, p._beardC, ink, iw * 0.8); }
    else { ctx.beginPath(); ctx.ellipse(f * r * 0.25, hc + r * 0.36, r * 0.3, r * 0.1, 0, 0, TAU); inkFill(ctx, p._beardC, ink, iw * 0.6); }
  }
}
