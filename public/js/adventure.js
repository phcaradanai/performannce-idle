// Living Adventure RPG split-screen stage renderer.
// Renders all 9 watercolor biomes, sailing/walking parties with custom outfits/hats,
// interactive choices, combat & magic VFX, named bosses, NPCs, and party support controls.
import { cam } from './cam.js';
import { S, daylight } from './world.js';
import * as A from './art.js';
import * as A2 from './adv-art.js';
import { ridge, drawBiomeProps, drawRoadside } from './adv-scenery.js';
import { drawPaneClouds } from './sky.js';
import { directCamera, project, acting, drawBars } from './adv-cine.js';
import { atm } from './atmos.js';
import { scenic } from './scenic.js';
import { equipped } from './cosmetics.js';
import { drawCompanion } from './living.js';
import { PAL, alpha, mixHex, shade, tint, clamp, lerp, TAU, H as harm } from './util.js';
import { t as tr } from './i18n.js';
import { drawPaperOverlay, wcSkyWashes, paintScene, keyGrade } from './watercolor.js';
import {
  DESTS, HERO_DEFS, ADV_OUTFITS, ensureAdv, hydrateLegacyExp, currentStage,
} from './adventure-rpg.js';

export const WORLDS = DESTS;
const ADV = { rect: null, pane: null, fade: 0 };
const SEA = { stamp: -1, impact: 0, impactVel: 0, lastShock: null };
export const adventureRect = () => ADV.rect;

// Divided split-screen geometry so the kingdom and the living adventure never overlap.
export function splitFor(W, H, vertical, isShowcase) {
  if (!S.exp || !S.follow) return null;
  if (isShowcase) {
    if (W < 760) return null;
    const pw = Math.round(clamp(W * 0.34, 340, 480));
    return { kw: W - pw, kh: H, pane: { x: W - pw, y: 0, w: pw, h: H, v: false } };
  }
  if (vertical) {
    const ph = Math.round(clamp(Math.max(W * 0.92, 165), 148, H * 0.38));
    return { kw: W, kh: H - ph, pane: { x: 0, y: H - ph, w: W, h: ph, v: true } };
  }
  const pw = Math.round(W < 1000 ? W * 0.42 : clamp(W * 0.33, 350, 620));
  return { kw: W - pw, kh: H, pane: { x: W - pw, y: 0, w: pw, h: H, v: false } };
}
export function setPane(p) { if (!p) ADV.fade = 0; ADV.pane = p; }
export function toggleFollow(on) { S.follow = on ?? !S.follow; }

export function phaseNow() {
  const cur = currentStage(S.exp);
  if (!cur) return null;
  return { kind: cur.stage.kind, u: cur.u, k: cur.localU, idx: cur.idx, stage: cur.stage };
}

function layoutMetrics(R) {
  const x = R.x + (R.v ? 0 : 4), y = R.y + (R.v ? 4 : 0), W = R.w - (R.v ? 0 : 4), H = R.h - (R.v ? 4 : 0);
  const mode = R.v ? (W < 230 ? 'narrow' : 'card') : 'wide';
  const narrow = mode === 'narrow', wide = mode === 'wide';
  // the narrator's box takes two lines in any docked pane, so a choice's question or a Thai sentence is read whole instead of trailing off
  const capH = narrow || R.v || W < 460 ? 32 : 24;
  return { x, y, W, H, mode, narrow, wide, capH };
}

function topButtons(M) {
  const y = M.y + 16;
  const closeX = M.x + M.W - 14;
  const jourX = closeX - 24;
  const aidW = M.narrow ? 28 : 66;
  const aidX = jourX - 16 - aidW;
  return {
    close: { x: closeX - 10, y: y - 10, w: 20, h: 20, cx: closeX, cy: y },
    journal: { x: jourX - 10, y: y - 10, w: 20, h: 20, cx: jourX, cy: y },
    aid: { x: aidX, y: y - 10, w: aidW, h: 20, cy: y },
  };
}

function choiceRects(M, e) {
  const btns = [];
  const gap = 8;
  const bottomY = M.y + M.H - M.capH - 6;
  if (M.narrow || M.W < 290) {
    const bw = M.W - 16, bh = 22;
    btns.push({ x: M.x + 8, y: bottomY - bh * 2 - 4, w: bw, h: bh, idx: 0 });
    btns.push({ x: M.x + 8, y: bottomY - bh, w: bw, h: bh, idx: 1 });
  } else {
    const bw = Math.min(200, Math.floor((M.W - 24 - gap) / 2)), bh = 24;
    const x0 = M.x + Math.floor((M.W - bw * 2 - gap) / 2);
    btns.push({ x: x0, y: bottomY - bh, w: bw, h: bh, idx: 0 });
    btns.push({ x: x0 + bw + gap, y: bottomY - bh, w: bw, h: bh, idx: 1 });
  }
  return btns;
}

export function collectAdventure({ hit }) {
  ADV.rect = null;
  if (!S.exp) return;
  hydrateLegacyExp();
  const W = cam.W, H = cam.H, top = cam.view === 'top';
  if (S.follow) {
    const P = ADV.pane;
    if (!P) return;
    const M = layoutMetrics(P);
    const tb = topButtons(M);
    const cur = currentStage(S.exp);
    const st = cur?.stage;

    hit(P.x, P.y, P.x + P.w, P.y + P.h, 'adventure', 'pane', tr('adv.pane'));

    // Tappable party members for charming dialogue reactions: the same layout and camera the scene is drawn with
    if (!cur) return;
    const kind = st?.kind, sailing = st?.scene === 'ocean';
    const L = stageLayout(M, kind, sailing), cm = directCamera(M, L, S.exp, cur), s = L.s;
    const moving = kind === 'travel' || (kind === 'discovery' && cur.localU > 0.65);
    const ship = shipState(L, S.exp, kind, sailing, moving, atm.t);
    const placed = partyPlacements(M, L, cm, S.exp, kind, sailing, moving, kind === 'camp', atm.t, ship);
    for (const h of placed.heroes) {
      const [hx, gyz] = project(cm, h.x, h.y), sz = s * h.scale * cm.k;
      hit(hx - sz * 0.55, gyz - sz * 1.65, hx + sz * 0.55, gyz + 4, 'adventure', 'hero:' + h.i, tr('adv.hero.' + HERO_DEFS[h.i].id + '.name'));
    }
    if (placed.otsHero) {
      const o = placed.otsHero, [hx, gyz] = project(cm, o.x, o.y), sz = s * o.scale * cm.k;
      hit(hx - sz * 0.65, gyz - sz * 1.75, hx + sz * 0.65, gyz + 4, 'adventure', 'hero:' + o.i, tr('adv.hero.' + HERO_DEFS[o.i].id + '.name'));
    }

    // Choice pills during 'choice' stage
    if (st?.kind === 'choice' && S.exp.choice?.picked == null) {
      const evId = st.evId || S.exp.choice.evId;
      for (const b of choiceRects(M, S.exp)) {
        const lbl = tr(`adv.ev.${evId}.${b.idx === 0 ? 'a' : 'b'}`);
        hit(b.x, b.y, b.x + b.w, b.y + b.h, 'adventure', 'choice:' + b.idx, lbl);
      }
    }

    // Top control buttons (Aid, Journal, Close) registered last so they win priority
    hit(tb.aid.x, tb.aid.y, tb.aid.x + tb.aid.w, tb.aid.y + tb.aid.h, 'adventure', 'aid', tr('adv.aidTip'));
    hit(tb.journal.x, tb.journal.y, tb.journal.x + tb.journal.w, tb.journal.y + tb.journal.h, 'adventure', 'journal', tr('adv.journalTip'));
    hit(tb.close.x, tb.close.y, tb.close.x + tb.close.w, tb.close.y + tb.close.h, 'adventure', 'close', tr('adv.hide'));
    return;
  }

  if (document.body.classList.contains('idle') || scenic.on) return;
  // collapsed: a tiny pill on the lower-left edge (the notices keep the right), just a pulse and the time left; its tooltip says the rest
  const w = Math.min(54, W - 16), h = 20, x = 8, y = top ? H - h - 34 : H - h - 8;
  ADV.rect = { x, y, w, h, badge: true };
  hit(x, y, x + w, y + h, 'adventure', 'open', tr('adv.watch'));
}

const mmss = (e) => {
  const left = Math.max(0, Math.ceil((e.total || 0) - (e.t || 0)));
  return Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
};

export function drawAdventure(ctx, t) {
  const R = ADV.rect, e = S.exp;
  if (!R || !e || !R.badge) return;
  ctx.textAlign = 'left';
  ctx.fillStyle = alpha(PAL.cream, 0.78); ctx.beginPath(); ctx.roundRect(R.x, R.y, R.w, R.h, R.h / 2); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.14); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = PAL.teal; ctx.beginPath(); ctx.arc(R.x + 10, R.y + R.h / 2, 3.2 + Math.sin(t * 2) * 0.5, 0, TAU); ctx.fill();
  ctx.fillStyle = alpha(PAL.ink, 0.85); ctx.font = '600 10px "Segoe UI", "Leelawadee UI", sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillText(mmss(e), R.x + 18, R.y + R.h / 2 + 0.5, R.w - 22);
  ctx.textBaseline = 'alphabetic';
}

export function drawPane(ctx, t, dt) {
  const P = ADV.pane, e = S.exp;
  if (!P || !e) return;
  hydrateLegacyExp();
  ADV.fade = Math.min(1, ADV.fade + (dt || 0.1) * 2.5);
  const M = layoutMetrics(P);
  ctx.save();
  ctx.beginPath(); ctx.rect(P.x, P.y, P.w, P.h); ctx.clip();
  ctx.globalAlpha = 0.35 + ADV.fade * 0.65;
  scenePane(ctx, t, e, P, M);
  ctx.restore();

  // Warm parchment divider rule + subtle drop shadow along kingdom border
  ctx.save();
  if (P.v) {
    const g = ctx.createLinearGradient(0, P.y - 10, 0, P.y);
    g.addColorStop(0, alpha(PAL.ink, 0)); g.addColorStop(1, alpha(PAL.ink, 0.22));
    ctx.fillStyle = g; ctx.fillRect(P.x, P.y - 10, P.w, 10);
    ctx.fillStyle = PAL.parchment; ctx.fillRect(P.x, P.y, P.w, 3);
    ctx.fillStyle = alpha(PAL.ink, 0.35); ctx.fillRect(P.x, P.y + 3, P.w, 1);
  } else {
    const g = ctx.createLinearGradient(P.x - 12, 0, P.x, 0);
    g.addColorStop(0, alpha(PAL.ink, 0)); g.addColorStop(1, alpha(PAL.ink, 0.22));
    ctx.fillStyle = g; ctx.fillRect(P.x - 12, P.y, 12, P.h);
    ctx.fillStyle = PAL.parchment; ctx.fillRect(P.x, P.y, 3, P.h);
    ctx.fillStyle = alpha(PAL.ink, 0.35); ctx.fillRect(P.x + 3, P.y, 1, P.h);
  }
  ctx.restore();
}

// Shared ocean wave & buoyancy model driven by real-time atmosphere clock
function seaWave(wx, at, chop = 1) {
  const y = (Math.sin(wx * 0.032 + at * 1.65) * 2.4 + Math.cos(wx * 0.058 - at * 1.15) * 1.2) * chop;
  const slope = (Math.cos(wx * 0.032 + at * 1.65) * 0.077 - Math.sin(wx * 0.058 - at * 1.15) * 0.07) * chop;
  return { y, slope };
}
function updateSea(e, kind, sailing, at, dt) {
  if (!sailing) { SEA.impact = 0; SEA.impactVel = 0; SEA.lastShock = null; return; }
  if (SEA.stamp === at) return;
  SEA.stamp = at;
  const d = Math.min(0.1, dt || 0.033);
  const shock = e?.fx?.find((f) => f.kind === 'shockwave');
  if (shock && shock !== SEA.lastShock && shock.t / Math.max(0.1, shock.life) >= 0.42) {
    SEA.lastShock = shock;
    SEA.impactVel = -5.5;
    SEA.impact = -0.35;
  }
  // Damped spring heave/pitch response when a wave or combat surge strikes the hull
  SEA.impactVel += (-SEA.impact * 28 - SEA.impactVel * 5.2) * d;
  SEA.impact = clamp(SEA.impact + SEA.impactVel * d, -1.6, 1.6);
}
function shipState(L, e, kind, sailing, moving, at) {
  if (!sailing) return { x: L.partyCenter, y: L.gy, deckY: L.gy, pitch: 0, roll: 0, chop: 1, scale: 1 };
  const inCombat = kind === 'skirmish' || kind === 'boss';
  const chop = inCombat ? (e?.boss?.telegraph > 0 ? 1.55 : 1.25) : kind === 'camp' ? 0.65 : 1.0;
  const shipX = kind === 'camp' ? L.partyCenter - L.s * 1.1 : L.partyCenter;
  const shipScale = kind === 'camp' ? 0.66 : 1;
  const bow = seaWave(shipX + L.s * 1.6, at, chop), stern = seaWave(shipX - L.s * 1.6, at, chop);
  const mid = seaWave(shipX, at, chop);
  const baseSlope = clamp((bow.y - stern.y) / Math.max(12, L.s * 3.2), -0.14, 0.14);
  const pitch = clamp(baseSlope + SEA.impact * 0.075, -0.18, 0.18);
  const heave = mid.y + SEA.impact * L.s * 0.12;
  const waterLineY = kind === 'camp' ? L.gy - L.s * 0.04 + mid.y * 0.45 : L.waterY + heave;
  const deckY = waterLineY - L.s * 0.56 * shipScale;
  return { x: shipX, y: waterLineY, deckY, pitch, roll: Math.sin(at * 1.3) * 0.025 * chop, chop, scale: shipScale };
}

// One layout for both drawing and tapping, so what you see is what you can touch.
function stageLayout(M, kind, sailing = false) {
  const { x, y, W, H, narrow, wide, capH } = M;
  const inCombat = kind === 'skirmish' || kind === 'boss' || kind === 'camp';   // camp: the party sits to one side so the fire is not hidden behind them
  const tall = H > W * 1.45;   // a tall docked pane: bring the action up to the middle and make the cast bigger
  const gy = narrow ? y + H - capH - 14 : y + (H - capH) * (tall ? 0.72 : 0.78);
  const rawS = tall ? clamp(Math.min(H * 0.19, W * 0.15), 12, 54) : clamp(H * (wide ? 0.19 : 0.16), 12, 42);
  let s = Math.max(12, Math.min(rawS, W / (sailing && inCombat ? 8.8 : inCombat ? 8.0 : 7.4)));
  // the sea guardian rears tall: the layout shrinks the whole cast just enough that it stands entirely between the banner plate and the water
  if (sailing && kind === 'boss') s = Math.max(12, Math.min(s, (H - capH - 4 - (narrow ? 58 : 66)) / 2.62));
  const waterY = gy + s * 0.14;
  const deckY = sailing && kind !== 'camp' ? waterY - s * 0.56 : gy;
  const npcY = sailing && kind !== 'camp' ? waterY : gy;
  return {
    gy, waterY, deckY, npcY, s, sailing,
    partyCenter: x + W * (inCombat ? (sailing ? 0.27 : (wide ? 0.28 : 0.30)) : (wide ? 0.40 : 0.42)),
    bossX: x + W * (sailing ? 0.77 : (wide ? 0.74 : 0.72)),
    npcX: x + W * (wide ? 0.68 : 0.66),
  };
}

// Shared party placements for both rendering and tap hit-testing across Side, Rear, and OTS perspectives.
function partyPlacements(M, L, cm, e, kind, sailing, moving, isCamp, at, ship) {
  const s = L.s, inCombat = kind === 'skirmish' || kind === 'boss';
  const shock = e.fx.find((f) => f.kind === 'shockwave');
  const hurtU = shock ? Math.max(0, 1 - shock.t / 0.45) : 0;
  const viewMode = cm.viewMode || 'side';
  const heroes = [];
  let otsHero = null;

  if (viewMode === 'rear') {
    // All 3 adventurers seen from behind walking down the road or sailing on the quarterdeck
    const base = sailing ? ship.deckY : L.gy;
    const cx = sailing ? ship.x : L.partyCenter;
    const slots = sailing
      ? [{ dx: s * 0.78, dy: -s * 0.18, sc: 0.92 }, { dx: -s * 0.04, dy: -s * 0.02, sc: 1.0 }, { dx: -s * 0.88, dy: s * 0.14, sc: 1.06 }]
      : [{ dx: s * 1.04, dy: -s * 0.16, sc: 0.92 }, { dx: 0, dy: 0, sc: 1.0 }, { dx: -s * 1.08, dy: s * 0.18, sc: 1.07 }];
    for (let i = 0; i < 3; i++) {
      const sl = slots[i];
      const bounce = moving && !sailing ? Math.abs(Math.sin(at * 7 + i * 1.4)) * s * 0.1 : 0;
      heroes.push({
        i, x: cx + sl.dx, y: base + sl.dy, scale: sl.sc, view: 'rear', facing: 1,
        sit: false, bounce, lunge: 0, hurt: 0, cast: 0, shielded: false, fireLit: false,
      });
    }
    return { viewMode, heroes, otsHero };
  }

  if (viewMode === 'ots') {
    const otsIdx = clamp(cm.ots ?? 0, 0, 2);
    // In Wonder OTS (over Lira's shoulder), Aerin stays visible ahead in midground looking at the wonder;
    // in Choice OTS (over Aerin's shoulder), Lira & Pip are behind the camera so zero duplicates appear.
    if (otsIdx === 1) {
      heroes.push({
        i: 0, x: L.partyCenter + s * 0.45, y: sailing ? ship.deckY : L.gy, scale: 0.96,
        view: 'rear', facing: 1, sit: false, bounce: 0, lunge: 0, hurt: 0, cast: 0, shielded: false, fireLit: false,
      });
    }
    const visH = M.H - M.capH;
    const otsSz = clamp(Math.min(M.W * 0.32, visH * 0.34), s * 1.4, s * 2.45);
    const scale = otsSz / (s * cm.k);
    const scrX = M.x + M.W * 0.16;
    const scrY = M.y + visH + otsSz * 0.16;
    const ox = cm.cx + (scrX - cm.Cx) / cm.k;
    const oy = cm.cy + (scrY - cm.Cy) / (cm.k * cm.sy);
    otsHero = { i: otsIdx, x: ox, y: oy, scale, view: 'ots', facing: 1 };
    return { viewMode, heroes, otsHero };
  }

  // Standard side view (on ship deck or on land)
  const deckBase = sailing && !isCamp ? ship.deckY : L.gy;
  const cx = sailing && !isCamp ? ship.x : L.partyCenter;
  const onDeck = sailing && !isCamp;
  for (let i = 0; i < 3; i++) {
    const offX = (1 - i) * s * 1.08;
    const flash = e.heroFlash[i];
    const lunge = flash > 0.2 ? Math.sin((1 - flash) * Math.PI) * s * 0.55 : 0;
    const bounce = kind === 'discovery' ? Math.abs(Math.sin(at * 4.5 + i)) * s * 0.32
      : moving && !sailing ? Math.abs(Math.sin(at * 7 + i * 1.4)) * s * 0.12 : 0;
    let hx = cx + offX + lunge;
    let hy = deckBase + (isCamp ? s * 0.14 : 0);
    if (onDeck) {
      const dx = hx - ship.x, dy = -s * 0.56;
      const c = Math.cos(ship.pitch), sn = Math.sin(ship.pitch);
      hx = ship.x + dx * c - dy * sn;
      hy = ship.y + dx * sn + dy * c;
    }
    heroes.push({
      i, x: hx, y: hy, scale: isCamp ? 0.9 : 1, view: 'side', facing: 1,
      sit: isCamp, bounce, lunge, hurt: inCombat ? hurtU * (i === 0 ? 1 : 0.6) : 0,
      cast: flash > 0.15 ? flash : 0, shielded: i === 0 && (inCombat || e.aidFlash > 0),
      fireLit: isCamp, localX: offX + lunge, localY: -s * 0.56,
    });
  }
  return { viewMode, heroes, otsHero };
}

const ease = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
function scenePane(ctx, t, e, R, M) {
  ctx.textAlign = 'left';
  const cur = currentStage(e);
  if (!cur) return;
  const st = cur.stage, kind = st.kind, biome = st.scene || 'village';
  const destDef = DESTS[e.dest] || DESTS.crown;
  const AState = ensureAdv();
  const { x, y, W, H, narrow, wide, capH } = M;
  const at = atm.t;

  const moving = kind === 'travel' || (kind === 'discovery' && cur.localU > 0.65);
  const inCombat = kind === 'skirmish' || kind === 'boss';
  const isCamp = kind === 'camp';
  const sailing = biome === 'ocean';
  const dist = moving ? e.t * 14 : isCamp ? 0 : e.t * 3.5;
  updateSea(e, kind, sailing, at, atm.dt);
  const L = stageLayout(M, kind, sailing), { gy, waterY, s, partyCenter, bossX, npcX } = L;
  const ship = shipState(L, e, kind, sailing, moving, at);
  const cm = directCamera(M, L, e, cur);
  const placed = partyPlacements(M, L, cm, e, kind, sailing, moving, isCamp, at, ship);
  // a little shake sells a hit or a looming strike
  // a heavy blow or a looming strike gives one soft shudder, not a rattle (and never during peaceful beats)
  const sh = (e.boss.hitFlash > 0.88 ? 0.9 : 0) + (e.boss.telegraph > 0.5 ? 0.8 : 0);
  const shx = sh ? Math.sin(at * 38) * sh * (s / 42) : 0, shy = sh ? Math.cos(at * 31) * sh * (s / 56) : 0;
  const Zp = (px, py) => project(cm, px, py, shx, shy);

  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, W, H); ctx.clip();
  ctx.translate(cm.Cx + shx, cm.Cy + shy); ctx.rotate(cm.rot); ctx.scale(cm.k, cm.k * cm.sy); ctx.translate(-cm.cx, -cm.cy);

  const skyGrad = ctx.createLinearGradient(0, y, 0, y + H);
  skyGrad.addColorStop(0, destDef.sky[0]); skyGrad.addColorStop(1, destDef.sky[1]);
  ctx.fillStyle = skyGrad; ctx.fillRect(x - 40, y - 40, W + 80, H + 80);

  // Authentic watercolor sky washes inside pane
  ctx.save();
  ctx.translate(x, y);
  wcSkyWashes(ctx, W, H, Math.max(20, gy - y), destDef.sky[0], mixHex(mixHex(destDef.sky[0], destDef.sky[1], 0.5), PAL.rose, 0.2), destDef.sky[1], at);
  ctx.restore();

  // Stars for Star/Sunken/Night/Camp
  const dl = daylight();
  if (e.dest === 'star' || e.dest === 'sunken' || isCamp || dl < 0.45) {
    ctx.fillStyle = alpha('#fff9eb', isCamp || e.dest === 'star' ? 0.85 : 0.45);
    for (let i = 0; i < 20; i++) {
      const sx = x + ((i * 57.3) % W), sy = y + 10 + ((i * 31.7) % (H * 0.36));
      const tw = 0.65 + 0.35 * Math.sin(at * 2.1 + i);
      ctx.globalAlpha = tw;
      ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.3, i % 3 === 0 ? 2 : 1.3);
    }
    ctx.globalAlpha = 1;
  }

  // Sun / moon + tranquil drifting watercolor clouds
  const sr = clamp(H * 0.068, 6, 13);
  const sunX = x + W * (wide ? 0.80 : 0.76), sunY = y + H * (isCamp ? 0.25 : 0.32 - dl * 0.12);
  A.drawGlow(ctx, sunX, sunY, sr * 3.0, isCamp || dl < 0.4 ? '#c7d3ff' : PAL.emberHot, 0.32);
  ctx.fillStyle = isCamp || dl < 0.4 ? '#eef1ff' : '#fff5de';
  ctx.beginPath(); ctx.arc(sunX, sunY, sr, 0, TAU); ctx.fill();
  if (!['cavern', 'forbidden'].includes(biome)) {
    drawPaneClouds(ctx, x, y, W, H, sr * 2.1);
  }

  // Far & mid watercolor mountain/biome ridges + biome-specific scenery
  drawBiomeLayers(ctx, biome, x, y, W, H, gy, dist, destDef, at, e);

  // Foreground terrain / layered ocean backdrop
  const seaTop = gy - 4;
  if (sailing) {
    drawOceanBack(ctx, x, y, W, H, seaTop, destDef, at, ship.chop, dl, sunX);
    // Submerged silhouettes beneath the water surface
    if (placed.viewMode !== 'ots') drawShipUnderwater(ctx, ship.x, ship.y, s * (ship.scale || 1), destDef.water, placed.viewMode === 'rear', isCamp);
    if (kind === 'boss' && e.boss.kind === 'leviathan') {
      const bw = seaWave(bossX, at, ship.chop);
      drawBoss(ctx, bossX, waterY + bw.y, s, e, destDef, t, { sailing: true, pass: 'under', waterCol: destDef.water });
    }
    drawOceanMidWaves(ctx, x, y, W, H, seaTop, destDef, at, ship.chop);
    // Moored caravel in cove water behind the sandy shore during ocean camp
    if (isCamp) {
      drawShipBack(ctx, ship.x, ship.y - s * 0.56 * ship.scale, s * ship.scale, at, dl);
      drawShipFront(ctx, ship.x, ship.y - s * 0.56 * ship.scale, s * ship.scale, at, destDef.water, false, dl);
    }
  } else {
    ctx.fillStyle = destDef.ground;
    ctx.fillRect(x - 40, gy, W + 80, H - (gy - y) + 40);
    if (placed.viewMode === 'rear') {
      // Perspective-tapered road receding forward into the landscape
      ctx.fillStyle = alpha('#fff7e6', 0.28);
      ctx.beginPath();
      ctx.moveTo(x + W * 0.14, y + H + 20);
      ctx.lineTo(x + W * 0.44, gy);
      ctx.lineTo(x + W * 0.56, gy);
      ctx.lineTo(x + W * 0.86, y + H + 20);
      ctx.closePath(); ctx.fill();
    } else {
      // a worn path wash with pebbles: the stage the party walks on
      ctx.fillStyle = alpha('#fff7e6', 0.24);
      ctx.beginPath(); ctx.moveTo(x - 40, gy + 1); ctx.lineTo(x + W + 40, gy + 1); ctx.lineTo(x + W + 40, gy + Math.max(7, H * 0.06)); ctx.quadraticCurveTo(x + W * 0.5, gy + Math.max(10, H * 0.085), x - 40, gy + Math.max(7, H * 0.06)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = alpha(shade(destDef.ground, 0.22), 0.34);
      for (let i = 0; i < 14; i++) {
        const px = x + (((i * 49 - dist) % W) + W) % W;
        ctx.beginPath(); ctx.ellipse(px, gy + 5 + (i % 3) * 4, 4 + (i % 3), 1.2, 0, 0, TAU); ctx.fill();
      }
    }
    drawRoadside(ctx, x, W, gy, H, dist, t, equipped('flower'), biome, s);
  }

  // light rays behind a discovery or a victory
  const reveal = kind === 'discovery' || (kind === 'boss' && e.boss.defeated);
  if (reveal) A2.speedLines(ctx, bossX, gy - s * 1.1, s * 0.5, Math.max(W, H) * 0.9, 18, '#fff3c0', 0.14 + 0.05 * Math.sin(at * 2), at * 0.1, 0);

  // Stage prop / NPC / Discovery shrine (including ocean cove islet for camp & coral rock for discovery)
  const npcWave = seaWave(npcX, at, ship.chop);
  const npcY = sailing && !isCamp ? waterY + npcWave.y : gy;
  A2.npcAct.talk = kind === 'choice' && e.choice?.picked == null && cm.tS % 7 < 2.8;
  A2.npcAct.emote = kind === 'wonder' ? 'joy' : undefined;
  drawStageSubject(ctx, kind, st, e, destDef, npcX, bossX, npcY, gy, waterY, s, at, t, sailing, npcWave.slope, partyCenter);

  // Camp log seat behind/under seated heroes (both land camp and sandy cove ocean camp)
  if (isCamp) {
    ctx.fillStyle = alpha('#3b2e45', 0.22);
    ctx.beginPath(); ctx.ellipse(partyCenter, gy + s * 0.16, s * 1.65, s * 0.14, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.wood2;
    ctx.beginPath(); ctx.roundRect(partyCenter - s * 1.5, gy - s * 0.04, s * 3.0, s * 0.2, s * 0.08); ctx.fill();
    ctx.strokeStyle = alpha(PAL.woodDark, 0.7); ctx.lineWidth = 1; ctx.stroke();
  }

  // Draw Ship & Party (in rear, side, or OTS midground)
  const heroesPos = [{ x: partyCenter + s, y: ship.deckY }, { x: partyCenter, y: ship.deckY }, { x: partyCenter - s, y: ship.deckY }];
  const comp = equipped('companion');
  const showComp = comp !== 'none' && (kind === 'travel' || kind === 'wonder' || kind === 'camp' || kind === 'discovery') && placed.viewMode !== 'ots';
  const heroState = (h) => ({
    moving: moving && (!sailing || placed.viewMode === 'rear' ? moving && !sailing : false),
    sit: h.sit,
    bounce: h.bounce,
    cast: h.cast,
    shielded: h.shielded,
    hurt: h.hurt,
    combat: inCombat,
    fireLit: h.fireLit,
    view: h.view,
    facing: h.facing,
    glance: kind === 'choice' || kind === 'wonder' ? 1 : undefined,
    ...acting(kind, h.i, e, cm),
    back: h.view === 'rear',
  });

  if (placed.viewMode === 'rear') {
    if (sailing) {
      drawShipRear(ctx, ship, s, destDef.water, dl, at, moving, () => {
        for (const h of placed.heroes) {
          const hd = AState.party[h.i], out = ADV_OUTFITS[hd?.outfit] || ADV_OUTFITS.meadow;
          heroesPos[h.i] = { x: h.x, y: h.y - h.bounce };
          A2.drawHero(ctx, h.x, h.y, s * h.scale, h.i, HERO_DEFS[h.i], hd, out, heroState(h), t);
        }
        if (showComp) {
          const ca = comp === 'paperCrane' ? s * 2.2 : comp === 'lanternSprite' ? s * 1.1 : 0;
          ctx.save(); ctx.translate(ship.x + s * 1.35, ship.deckY - s * 0.1 - ca + Math.sin(at * 1.3) * (ca ? s * 0.1 : 0));
          drawCompanion(ctx, comp, s * 0.85, at, { moving: false, night: 1 - dl, hopping: false });
          ctx.restore();
        }
      });
    } else {
      for (const h of placed.heroes) {
        const hd = AState.party[h.i], out = ADV_OUTFITS[hd?.outfit] || ADV_OUTFITS.meadow;
        heroesPos[h.i] = { x: h.x, y: h.y - h.bounce };
        if (moving) drawStepDust(ctx, h.x, h.y, s * h.scale, destDef.ground, at, h.i);
        A2.drawHero(ctx, h.x, h.y, s * h.scale, h.i, HERO_DEFS[h.i], hd, out, heroState(h), t);
      }
      if (showComp) {
        const ca = comp === 'paperCrane' ? s * 2.5 : comp === 'lanternSprite' ? s * 1.3 : 0;
        ctx.save(); ctx.translate(L.partyCenter + s * 1.85, L.gy - s * 0.25 - ca + Math.sin(at * 1.3) * (ca ? s * 0.12 : 0));
        drawCompanion(ctx, comp, s * 0.88, at, { moving, night: 1 - dl, hopping: comp === 'parrot' && moving });
        ctx.restore();
      }
    }
  } else if (sailing && !isCamp && placed.viewMode === 'side') {
    // Unified rotating deck coordinate frame so heroes stand solidly on the pitching caravel
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.pitch);
    drawShipBack(ctx, 0, -s * 0.56, s, at, dl);
    for (const h of placed.heroes) {
      const hd = AState.party[h.i], out = ADV_OUTFITS[hd?.outfit] || ADV_OUTFITS.meadow;
      heroesPos[h.i] = { x: h.x, y: h.y };
      A2.drawHero(ctx, h.localX, h.localY, s * h.scale, h.i, HERO_DEFS[h.i], hd, out, heroState(h), t);
    }
    if (showComp) {
      const ca = comp === 'paperCrane' ? s * 2.5 : comp === 'lanternSprite' ? s * 1.25 : 0;
      ctx.save(); ctx.translate(s * 1.85, -s * 0.56 - ca + Math.sin(at * 1.3) * (ca ? s * 0.1 : 0));
      drawCompanion(ctx, comp, s * 0.9, at, { moving: false, night: 1 - dl, hopping: false });
      ctx.restore();
    }
    drawShipFront(ctx, 0, -s * 0.56, s, at, destDef.water, moving, dl);
    ctx.restore();
  } else {
    // Land (side or OTS midground) or Ocean cove beach camp
    for (const h of placed.heroes) {
      const hd = AState.party[h.i], out = ADV_OUTFITS[hd?.outfit] || ADV_OUTFITS.meadow;
      heroesPos[h.i] = { x: h.x, y: h.y - h.bounce };
      if (moving && !sailing) drawStepDust(ctx, h.x, h.y, s * h.scale, destDef.ground, at, h.i);
      A2.drawHero(ctx, h.x, h.y, s * h.scale, h.i, HERO_DEFS[h.i], hd, out, heroState(h), t);
    }
    if (showComp) {
      const ca = comp === 'paperCrane' ? s * 2.6 : comp === 'lanternSprite' ? s * 1.3 : 0;
      const compDx = isCamp ? s * 1.55 : kind === 'wonder' ? -s * 1.95 : s * 2.1;
      ctx.save(); ctx.translate(partyCenter + compDx, gy + (isCamp ? s * 0.14 : 0) - ca + Math.sin(at * 1.3) * (ca ? s * 0.12 : 0));
      drawCompanion(ctx, comp, s * 0.95, at, { moving: moving && !sailing, night: 1 - dl, hopping: comp === 'parrot' && moving });
      ctx.restore();
    }
  }

  // Active combat foes or Named Boss
  const bossWave = seaWave(bossX, at, ship.chop);
  const bossBaseY = sailing ? waterY + bossWave.y : gy;
  if (kind === 'skirmish' && e.boss.foesHp > 0) {
    drawSkirmishFoes(ctx, bossX, bossBaseY, s, e, e.dest, t, { sailing, waterCol: destDef.water, tilt: bossWave.slope, chop: ship.chop, at });
  } else if (kind === 'boss') {
    drawBoss(ctx, bossX, bossBaseY, s, e, destDef, t, { sailing, pass: 'over', waterCol: destDef.water });
  }

  // Foreground translucent waves passing across lower ship hull & creature waterlines
  if (sailing) drawOceanForeWaves(ctx, x, y, W, H, seaTop, destDef, at, ship.chop, isCamp, s);

  // Handcrafted watercolor magic/combat VFX & Aid beam
  const targetY = sailing && kind === 'boss' ? bossBaseY - s * 1.0 : bossBaseY - s * 0.95;
  A2.drawFxScene(ctx, e, heroesPos, bossX, bossBaseY, s, x, y, W, H, {
    sailing, waterCol: destDef.water, waterY: bossBaseY, deckY: sailing ? ship.deckY : gy, targetY,
  });

  // Foreground silhouettes brushing past bottom edge (side-view land shots only)
  if (!sailing && placed.viewMode === 'side') fore(ctx, x, W, y + H - capH, dist, e.dest, s);

  // Warm dusk/night atmospheric tint + fire / lantern glow (applies across both land and ocean)
  if (isCamp || dl < 0.55) {
    ctx.fillStyle = alpha('#342848', isCamp ? 0.25 : (0.55 - dl) * 0.42);
    ctx.fillRect(x - 40, y - 40, W + 80, H + 80);
    if (isCamp) A.drawGlow(ctx, npcX - s * 0.7, gy - s * 0.4, s * 2.8, PAL.emberHot, 0.42);
  }

  // Real foreground adventurer in Over-the-Shoulder (OTS) shots: drawn inside the painted scene pass, never duplicated
  if (placed.otsHero) {
    const o = placed.otsHero, hd = AState.party[o.i], out = ADV_OUTFITS[hd?.outfit] || ADV_OUTFITS.meadow;
    heroesPos[o.i] = { x: o.x, y: o.y };
    A2.drawHero(ctx, o.x, o.y, s * o.scale, o.i, HERO_DEFS[o.i], hd, out, {
      view: 'ots', facing: 1, noGround: true, talk: acting(kind, o.i, e, cm).talk,
    }, t);
  }
  ctx.restore();

  // Cold-press watercolor paper finish over the living scene
  keyGrade(ctx, R.x, R.y, R.w, R.h);
  if (!paintScene(ctx, R.x, R.y, R.w, R.h)) drawPaperOverlay(ctx, R.x + R.w, R.y + R.h, 0.11);

  // Subtle chapter & camera angle transition breath
  const viewBlend = Math.max(cm.stageBlend || 0, (cm.cutBlend || 0) * 0.72);
  if (viewBlend > 0.02) {
    ctx.fillStyle = alpha(PAL.parchment, viewBlend * 0.18);
    ctx.fillRect(x, y, W, H - capH);
  }

  // The comic page: the panel's inked border, a soft vignette, a danger flash, then every piece of lettering.
  // All of it is drawn after the painted pass so type stays crisp.
  const zb = Zp(bossX, bossBaseY), zs = s * cm.k;
  if (kind === 'boss') {   // where the guardian really is on screen (also read by the QA probe through bossFrame())
    const bsz = s * 1.55, ex = A2.bossExt(e.boss.kind), o = Zp(bossX, bossBaseY - (sailing && e.boss.kind === 'leviathan' ? 0.42 : 0.78) * bsz), ky = cm.k * cm.sy;
    BOSS_FRAME.box = [o[0] + ex[0] * bsz * cm.k, o[1] + ex[2] * bsz * ky, o[0] + ex[1] * bsz * cm.k, o[1] + ex[3] * bsz * ky];
    BOSS_FRAME.pane = [x, y, x + W, y + H - capH]; BOSS_FRAME.shot = cm.name; BOSS_FRAME.k = +cm.k.toFixed(2);
  } else BOSS_FRAME.box = null;
  const zHeroes = heroesPos.map((h) => { const q = Zp(h.x, h.y); return { x: q[0], y: q[1] }; });
  drawBars(ctx, M, cm.bars);
  drawPanelFrame(ctx, M, e, kind, t);
  drawFloatingNumbers(ctx, M, e, zHeroes[1], zb[0], zb[1], zs);
  A2.drawFxText(ctx, e, zb[0], zb[1], zs, M);
  if (kind === 'boss' && e.boss.telegraph > 0 && !e.boss.defeated) {   // "!" over the guardian's head: brace yourselves
    const q = Zp(bossX, bossBaseY - s * (sailing ? 2.6 : 3.0)), pop = 1 + Math.sin(at * 40) * 0.06;
    A2.impactStar(ctx, q[0], q[1], zs * 0.5 * pop, PAL.coral, 0.2, 0.2);
    ctx.font = `900 ${Math.round(clamp(zs * 0.62, 12, 26))}px "Segoe UI", "Leelawadee UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#3b2e45'; ctx.fillText('!', q[0], q[1] + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  const hasChoice = kind === 'choice' && e.choice?.picked == null;
  let cardOut = cm.tS <= (M.narrow ? 2.0 : 2.5) && M.H >= 150 && !(M.narrow && e.bubble);
  if (cardOut && kind === 'boss' && BOSS_FRAME.box) {   // the chapter ribbon never covers the guardian it announces: the banner plate already names it
    const cy0 = M.y + (M.narrow ? 60 : 64) + (M.narrow ? 0 : 2), b = BOSS_FRAME.box;
    if (b[0] < M.x + 8 + Math.min(M.W - 20, 170) && b[2] > M.x + 8 && b[1] < cy0 + (M.narrow ? 22 : 34) && b[3] > cy0) cardOut = false;
  }
  if (e.bubble) drawSpeechBubble(ctx, e.bubble, zHeroes, Zp(npcX, npcY)[0], zb[1], zs, x, y, W, capH, H, inCombat, hasChoice, cardOut, M.narrow);
  if (inCombat) drawCombatBar(ctx, M, e, kind);
  if (hasChoice) drawChoicePills(ctx, M, e, st);
  if (cm.tS > 3.8 || kind === 'travel' || kind === 'choice') A2.drawCutIn(ctx, e, M, AState, ADV_OUTFITS, HERO_DEFS, t);
  if (cardOut) drawChapterCard(ctx, M, e, cur, cm.tS, inCombat);

  drawCaptionStrip(ctx, M, e, cur);
  drawTopControls(ctx, M, AState, e);
}

// The panel's border and print finish: inked frame, vignette, a corner of halftone dots, and a red flash when the foe strikes.
function drawPanelFrame(ctx, M, e, kind, t) {
  const { x, y, W, H, capH } = M, bh = H - capH;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, W, bh); ctx.clip();
  const vg = ctx.createRadialGradient(x + W / 2, y + bh * 0.55, Math.min(W, bh) * 0.35, x + W / 2, y + bh * 0.55, Math.max(W, bh) * 0.78);
  const dark = kind === 'camp' ? 0.34 : kind === 'boss' ? 0.26 : 0.18;
  vg.addColorStop(0, 'rgba(59,46,69,0)'); vg.addColorStop(1, `rgba(59,46,69,${dark})`);
  ctx.fillStyle = vg; ctx.fillRect(x, y, W, bh);
  // halftone dots fading out of the lower-left corner, like a printed shadow
  ctx.fillStyle = 'rgba(59,46,69,0.14)';
  for (let r = 0; r < 5; r++) for (let c = 0; c < 8 - r; c++) { ctx.beginPath(); ctx.arc(x + 7 + c * 6 + (r % 2) * 3, y + bh - 7 - r * 5.2, 1.5 - r * 0.2 - c * 0.07, 0, TAU); ctx.fill(); }
  const shock = e.fx.find((f) => f.kind === 'shockwave');
  if (shock && shock.t < 0.3) { ctx.fillStyle = `rgba(235,110,95,${0.2 * (1 - shock.t / 0.3)})`; ctx.fillRect(x, y, W, bh); }
  if (kind === 'boss' && e.boss.telegraph > 0) { ctx.strokeStyle = `rgba(235,110,95,${0.35 + 0.15 * Math.sin(t * 24)})`; ctx.lineWidth = 6; ctx.strokeRect(x + 3, y + 3, W - 6, bh - 6); }
  ctx.restore();
  // the ink border and a thin paper line inside it
  ctx.save(); ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(59,46,69,0.82)'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, W - 3, bh - 3);
  ctx.strokeStyle = 'rgba(255,248,232,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(x + 4.5, y + 4.5, W - 9, bh - 9);
  ctx.restore();
}

// "Chapter 3 · Guardian": a ribbon that slides in when a new beat of the story begins.
function drawChapterCard(ctx, M, e, cur, tS, inCombat) {
  const life = M.narrow ? 2.0 : 2.5;
  if (tS > life || M.H < 150) return;
  const slide = ease(tS / 0.45) * (tS > life - 0.5 ? ease((life - tS) / 0.5) : 1);
  if (slide <= 0.01) return;
  const kind = cur.stage.kind;
  const name = kind === 'boss' ? tr('adv.boss.' + e.boss.id) : tr('adv.stageKind.' + kind);
  const small = tr('adv.chapter', { n: cur.idx + 1 });
  ctx.save();
  ctx.font = '800 italic 12px Georgia, "Leelawadee UI", serif';
  const w1 = ctx.measureText(name).width;
  ctx.font = '700 9px "Segoe UI", "Leelawadee UI", sans-serif';
  const w2 = ctx.measureText(small.toUpperCase()).width + 2;
  const cw = Math.min(M.W - 20, Math.max(w1, w2) + 26), ch = M.narrow ? 22 : 34;
  const x = M.x + 8 - (1 - slide) * (cw + 16), y = M.y + (M.narrow ? (inCombat ? 60 : 30) : (inCombat ? 64 : 36)) + (M.narrow ? 0 : 2);
  ctx.translate(x, y); ctx.rotate(-0.02);
  ctx.fillStyle = 'rgba(59,46,69,0.25)'; ctx.beginPath(); ctx.moveTo(3, 4); ctx.lineTo(cw + 3, 4); ctx.lineTo(cw - 7 + 3, ch / 2 + 4); ctx.lineTo(cw + 3, ch + 4); ctx.lineTo(3, ch + 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fbf0d2'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cw, 0); ctx.lineTo(cw - 7, ch / 2); ctx.lineTo(cw, ch); ctx.lineTo(0, ch); ctx.closePath(); ctx.fill();
  ctx.lineJoin = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = '#3b2e45'; ctx.stroke();
  ctx.fillStyle = PAL.coral; ctx.fillRect(0, 0, 5, ch);
  ctx.textBaseline = 'middle'; ctx.fillStyle = '#7a5c52';
  if (M.narrow) { ctx.font = '800 italic 11px Georgia, "Leelawadee UI", serif'; ctx.fillStyle = '#3b2e45'; ctx.fillText(name, 12, ch / 2 + 0.5, cw - 20); }
  else {
    ctx.font = '700 9px "Segoe UI", "Leelawadee UI", sans-serif'; ctx.fillText(small.toUpperCase(), 13, 10, cw - 20);
    ctx.font = '800 italic 12px Georgia, "Leelawadee UI", serif'; ctx.fillStyle = '#3b2e45'; ctx.fillText(name, 13, 23, cw - 20);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ watercolor biomes
function drawBiomeLayers(ctx, biome, x, y, W, H, gy, dist, def, t, e) {
  if (biome === 'ocean') {
    const dl = daylight(), foam = mixHex(def.water, PAL.cream, 0.65);
    // Distant islands + lighthouse with shoreline surf & dusk/night sweeping beam
    ridge(ctx, x, W, gy - H * 0.14, H * 0.24, def.far, dist * 0.15, 0.9, biome, def.sky[1], 0.4);
    const ix = x + (((W * 0.72 - dist * 0.18) % (W + 100)) + W + 100) % (W + 100) - 50;
    const hillTop = gy - H * 0.068;
    ctx.fillStyle = mixHex(def.mid, harm('#9e9a8e'), 0.28);
    ctx.beginPath(); ctx.ellipse(ix, gy, W * 0.12, H * 0.08, 0, Math.PI, TAU); ctx.fill();
    ctx.strokeStyle = alpha(foam, 0.45); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(ix - W * 0.12, gy); ctx.lineTo(ix + W * 0.12, gy); ctx.stroke();
    ctx.fillStyle = alpha('#3b2e45', 0.18);
    ctx.beginPath(); ctx.ellipse(ix, hillTop, 5.5, 2.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = harm('#f5ede0'); ctx.fillRect(ix - 3, gy - H * 0.18, 6, H * 0.114);
    ctx.fillStyle = alpha('#3b2e45', 0.14); ctx.fillRect(ix, gy - H * 0.18, 3, H * 0.114);
    ctx.fillStyle = PAL.coral; ctx.fillRect(ix - 4, gy - H * 0.196, 8, 4);
    if (dl < 0.65) {
      const ang = Math.sin(t * 0.6) * 0.35;
      ctx.save(); ctx.translate(ix, gy - H * 0.186); ctx.rotate(ang);
      const bg = ctx.createLinearGradient(0, 0, -W * 0.35, 0);
      bg.addColorStop(0, alpha('#fff0aa', 0.35 * (0.75 - dl))); bg.addColorStop(1, alpha('#fff0aa', 0));
      ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(-W * 0.35, -18); ctx.lineTo(-W * 0.35, 18); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    A.drawGlow(ctx, ix, gy - H * 0.186, 16, PAL.gold, 0.45 + 0.25 * Math.sin(t * 2));
    return;
  }
  if (biome === 'lostCiv') {
    ridge(ctx, x, W, gy - H * 0.16, H * 0.26, def.far, dist * 0.1, 1.0, biome, def.sky[1], 0.4);
    // Floating monoliths & celestial ring in the sky
    const rx = x + W * 0.56, ry = y + H * 0.28;
    ctx.save(); ctx.translate(rx, ry); ctx.rotate(t * 0.15);
    ctx.strokeStyle = alpha('#f4dc98', 0.65); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 0, H * 0.15, H * 0.06, 0.3, 0, TAU); ctx.stroke();
    ctx.restore();
    for (let i = 0; i < 4; i++) {
      const mx = x + W * (0.18 + i * 0.21);
      const my = y + H * (0.28 + (i % 2) * 0.08) + Math.sin(t * 1.1 + i * 2) * 4;
      const mw = 10 + (i % 2) * 6, mh = 18 + (i % 3) * 8;
      ctx.fillStyle = mixHex(def.mid, '#ebe6dc', 0.38);
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + mw, my + 4); ctx.lineTo(mx + mw * 0.6, my + mh); ctx.lineTo(mx + mw * 0.2, my + mh * 0.8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = alpha('#88e7e4', 0.35);
      ctx.fillRect(mx + mw * 0.4, my + mh, 2, Math.max(8, gy - my - mh));
    }
    return;
  }

  const night = 1 - daylight();
  // three ridges, each paler and bluer than the one before it: the far land melts into the sky
  ridge(ctx, x, W, gy - H * 0.2, H * 0.3, def.far, dist * 0.12, 0.9, biome, def.sky[1], 0.45);
  ridge(ctx, x, W, gy - H * 0.07, H * 0.21, def.mid, dist * 0.32, 1.6, biome, def.sky[1], 0.2);
  drawBiomeProps(ctx, biome, x, y, W, H, gy, dist, def, t, night);
}

function drawHills(ctx, x, W, base, h, col, off, f, biome) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(x, base + h);
  for (let i = 0; i <= 24; i++) {
    const u = i / 24, wx = u * W + off;
    let yy = base - Math.abs(Math.sin(wx * 0.02 * f) * 0.6 + Math.sin(wx * 0.047 * f) * 0.4) * h * 0.72;
    if (biome === 'desert') yy = base - Math.pow(0.5 + 0.5 * Math.sin(wx * 0.015 * f), 1.4) * h * 0.65;
    if (biome === 'peaks') yy = base - Math.abs(((wx * 0.015 * f) % 2) - 1) * h * 0.95;
    if (biome === 'cavern') yy = base - h * 0.25 - Math.abs(Math.sin(wx * 0.04)) * h * 0.28;
    ctx.lineTo(x + u * W, yy);
  }
  ctx.lineTo(x + W, base + h); ctx.closePath(); ctx.fill();
}

function drawOceanBack(ctx, x, y, W, H, seaTop, def, at, chop, dl, sunX) {
  const g = ctx.createLinearGradient(0, seaTop, 0, y + H + 40);
  g.addColorStop(0, tint(def.water, 0.12));
  g.addColorStop(0.4, def.water);
  g.addColorStop(1, shade(def.water, 0.38));
  ctx.fillStyle = g;
  ctx.fillRect(x - 40, seaTop, W + 80, H - (seaTop - y) + 48);

  // Subtle horizon line & sun/moon shimmer column on the sea
  const shimCol = dl < 0.45 ? '#dce6ff' : '#fff4d4';
  for (let i = 0; i < 6; i++) {
    const sy = seaTop + 4 + i * 7;
    const sw = (16 - i * 1.5) * (0.7 + 0.3 * Math.sin(at * 1.8 + i));
    ctx.fillStyle = alpha(shimCol, 0.22 - i * 0.028);
    ctx.beginPath(); ctx.ellipse(sunX + Math.sin(at * 1.3 + i) * 4, sy, sw, 1.8, 0, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = alpha(tint(def.water, 0.35), 0.35); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - 40, seaTop); ctx.lineTo(x + W + 40, seaTop); ctx.stroke();
}

function drawShipUnderwater(ctx, sx, sy, s, waterCol, isRear, isCamp) {
  const subCol = shade(waterCol, 0.42);
  ctx.save();
  ctx.fillStyle = alpha(subCol, 0.44);
  if (isRear) {
    ctx.beginPath(); ctx.ellipse(sx, sy + s * 0.14, s * 1.65, s * 0.36, 0, 0, TAU); ctx.fill();
  } else {
    const k = isCamp ? 0.88 : 1;
    ctx.beginPath(); ctx.ellipse(sx + s * 0.1 * k, sy + s * 0.18 * k, s * 1.85 * k, s * 0.24 * k, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawOceanMidWaves(ctx, x, y, W, H, seaTop, def, at, chop) {
  const crest = mixHex(def.water, PAL.cream, 0.42);
  for (let row = 0; row < 3; row++) {
    const wy = seaTop + 8 + row * 11;
    ctx.strokeStyle = alpha(crest, 0.36 - row * 0.08);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let ix = -20; ix <= W + 20; ix += 14) {
      const w = seaWave(x + ix + row * 31, at, chop);
      const yy = wy + w.y * 0.65;
      if (ix === -20) ctx.moveTo(x + ix, yy); else ctx.lineTo(x + ix, yy);
    }
    ctx.stroke();
  }
}

function drawOceanForeWaves(ctx, x, y, W, H, seaTop, def, at, chop, isCamp = false, s = 20) {
  const crest = mixHex(def.water, PAL.cream, 0.62);
  const body = shade(def.water, 0.15);
  const campShift = isCamp ? s * 0.65 : 0;
  for (let row = 0; row < 2; row++) {
    const wy = seaTop + 26 + campShift + row * 16;
    ctx.strokeStyle = alpha(crest, 0.44 - row * 0.12);
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let ix = -20; ix <= W + 20; ix += 14) {
      const w = seaWave(x + ix + 19 + row * 47, at, chop);
      const yy = wy + w.y * 0.85;
      if (ix === -20) ctx.moveTo(x + ix, yy); else ctx.lineTo(x + ix, yy);
    }
    ctx.stroke();
    ctx.fillStyle = alpha(body, 0.12);
    ctx.lineTo(x + W + 20, y + H + 30); ctx.lineTo(x - 20, y + H + 30); ctx.closePath(); ctx.fill();
  }
}

function drawStepDust(ctx, px, py, s, groundCol, at, i) {
  const ph = (at * 3.2 + i * 0.37) % 1;
  const col = mixHex(groundCol, PAL.cream, 0.45);
  ctx.fillStyle = alpha(col, 0.34 * (1 - ph));
  ctx.beginPath(); ctx.ellipse(px - s * (0.25 + ph * 0.55), py - ph * s * 0.18, s * (0.14 + ph * 0.12), s * 0.06, 0, 0, TAU); ctx.fill();
}

function drawShipBack(ctx, cx, deckY, s, at, dl) {
  ctx.save();
  ctx.translate(cx, deckY);
  // Mast & billowing cream sail with sunlit fold & shaded underside
  ctx.strokeStyle = harm('#6f503c'); ctx.lineWidth = Math.max(2, s * 0.14); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, s * 0.08); ctx.lineTo(0, -s * 2.55); ctx.stroke();
  ctx.strokeStyle = harm('#7e5b44'); ctx.lineWidth = Math.max(1.5, s * 0.09);
  ctx.beginPath(); ctx.moveTo(-s * 0.75, -s * 2.15); ctx.lineTo(s * 0.95, -s * 2.25); ctx.stroke();
  const billow = Math.sin(at * 1.9) * s * 0.07;
  ctx.fillStyle = harm('#faf1e1');
  ctx.beginPath();
  ctx.moveTo(0, -s * 2.35);
  ctx.quadraticCurveTo(s * 1.35 + billow, -s * 1.5, 0, -s * 0.65);
  ctx.lineTo(-s * 0.92, -s * 1.4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = alpha(shade(harm('#faf1e1'), 0.22), 0.35);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.65); ctx.quadraticCurveTo(s * 0.75 + billow * 0.5, -s * 1.25, 0, -s * 1.75); ctx.lineTo(-s * 0.75, -s * 1.35); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.25); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, -s * 2.35); ctx.quadraticCurveTo(s * 1.35 + billow, -s * 1.5, 0, -s * 0.65); ctx.lineTo(-s * 0.92, -s * 1.4); ctx.closePath(); ctx.stroke();
  // Coral pennant streaming in sea breeze
  ctx.fillStyle = PAL.coral;
  ctx.beginPath(); ctx.moveTo(0, -s * 2.55); ctx.lineTo(s * 0.68, -s * 2.42 + Math.sin(at * 4.2) * s * 0.06); ctx.lineTo(0, -s * 2.26); ctx.fill();
  ctx.restore();
}

function drawShipFront(ctx, cx, deckY, s, at, waterCol, moving, dl) {
  const foam = mixHex(waterCol, PAL.cream, 0.74);
  ctx.save();
  ctx.translate(cx, deckY);
  // Clip hull cleanly at the local waterline so the caravel sits IN the sea
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-s * 2.7, -s * 0.8);
  ctx.lineTo(s * 2.8, -s * 0.8);
  ctx.lineTo(s * 2.8, s * 0.64);
  for (let ix = s * 2.8; ix >= -s * 2.7; ix -= s * 0.35) {
    ctx.lineTo(ix, s * 0.56 + Math.sin(ix * 0.1 + at * 2.5) * s * 0.025);
  }
  ctx.closePath();
  ctx.clip();

  const hg = ctx.createLinearGradient(0, -s * 0.25, 0, s * 0.72);
  hg.addColorStop(0, harm('#9a6c4e'));
  hg.addColorStop(1, harm('#6d4834'));
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(-s * 2.32, -s * 0.2);
  ctx.quadraticCurveTo(0, s * 0.02, s * 2.52, -s * 0.26);
  ctx.lineTo(s * 1.92, s * 0.76);
  ctx.lineTo(-s * 1.72, s * 0.76);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = harm('#5c3f2e'); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = harm('#d9b575'); ctx.fillRect(-s * 1.88, 0, s * 3.92, Math.max(2, s * 0.1));
  ctx.fillStyle = harm('#764f38'); ctx.fillRect(-s * 2.15, -s * 0.22, s * 4.5, Math.max(2, s * 0.09));
  ctx.restore();

  // Warm bow lantern (glows warmly at dusk/night)
  const lx = s * 2.28, ly = -s * 0.22;
  ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(lx - s * 0.1, ly); ctx.lineTo(lx + s * 0.06, ly - s * 0.16); ctx.lineTo(lx + s * 0.06, ly - s * 0.04); ctx.stroke();
  A.drawGlow(ctx, lx + s * 0.06, ly, s * (dl < 0.55 ? 1.15 : 0.55), PAL.emberHot, dl < 0.55 ? 0.65 : 0.35);
  ctx.fillStyle = PAL.emberHot; ctx.beginPath(); ctx.arc(lx + s * 0.06, ly, Math.max(1.8, s * 0.07), 0, TAU); ctx.fill();

  // Displaced waterline foam, trailing stern wake, and bow wave
  const wakeAmp = moving ? 1.15 : 0.7;
  ctx.strokeStyle = alpha(foam, 0.72); ctx.lineWidth = Math.max(1.4, s * 0.05); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 2.2 * wakeAmp, s * 0.57);
  ctx.quadraticCurveTo(0, s * 0.64 + Math.sin(at * 3) * s * 0.025, s * 2.12, s * 0.56);
  ctx.stroke();
  ctx.strokeStyle = alpha(foam, 0.38); ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-s * 2.6 * wakeAmp, s * 0.66);
  ctx.quadraticCurveTo(-s * 1.1, s * 0.72 + Math.cos(at * 2.4) * s * 0.02, -s * 0.2, s * 0.67);
  ctx.stroke();
  if (moving) {
    for (let i = 0; i < 4; i++) {
      const u = (at * 0.9 + i * 0.25) % 1;
      ctx.fillStyle = alpha(foam, 0.75 * (1 - u));
      ctx.beginPath(); ctx.arc(s * (2.05 + u * 0.4), s * (0.54 - Math.sin(u * Math.PI) * 0.16), Math.max(1, s * 0.04 * (1 - u * 0.4)), 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

// 3/4-rear stern/quarter caravel view when the camera tracks from behind at sea
function drawShipRear(ctx, ship, s, waterCol, dl, at, moving, drawDeckCrew) {
  const foam = mixHex(waterCol, PAL.cream, 0.74);
  const cx = ship.x, wy = ship.y;
  ctx.save();
  ctx.translate(cx, wy);
  ctx.rotate(ship.roll);

  // Far mast & billowing sail ahead of the party
  ctx.strokeStyle = harm('#6f503c'); ctx.lineWidth = Math.max(2, s * 0.14); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -s * 0.68); ctx.lineTo(0, -s * 2.85); ctx.stroke();
  const billow = Math.sin(at * 2.1) * s * 0.08;
  ctx.fillStyle = harm('#faf1e1');
  ctx.beginPath();
  ctx.moveTo(-s * 1.15, -s * 2.55);
  ctx.quadraticCurveTo(0, -s * 2.75 - billow, s * 1.22, -s * 2.52);
  ctx.quadraticCurveTo(s * 1.05 + billow, -s * 1.6, s * 1.15, -s * 1.05);
  ctx.quadraticCurveTo(0, -s * 1.22, -s * 1.08, -s * 1.08);
  ctx.quadraticCurveTo(-s * 0.95, -s * 1.65, -s * 1.15, -s * 2.55);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = alpha(shade(harm('#faf1e1'), 0.2), 0.28);
  ctx.beginPath(); ctx.moveTo(0, -s * 2.65); ctx.lineTo(s * 1.2, -s * 2.52); ctx.lineTo(s * 1.12, -s * 1.06); ctx.lineTo(0, -s * 1.18); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.24); ctx.lineWidth = 1; ctx.stroke();
  // Coral pennant flying ahead
  ctx.fillStyle = PAL.coral;
  ctx.beginPath(); ctx.moveTo(0, -s * 2.85); ctx.lineTo(s * 0.58, -s * 2.72 + Math.sin(at * 4) * s * 0.06); ctx.lineTo(0, -s * 2.58); ctx.fill();

  // Deck plank floor tapering forward
  ctx.fillStyle = harm('#b99068');
  ctx.beginPath();
  ctx.moveTo(-s * 1.65, -s * 0.2);
  ctx.lineTo(-s * 1.25, -s * 0.85);
  ctx.lineTo(s * 1.25, -s * 0.85);
  ctx.lineTo(s * 1.65, -s * 0.2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = alpha('#6e4e38', 0.45); ctx.lineWidth = 1;
  for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * s * 0.52, -s * 0.2); ctx.lineTo(k * s * 0.4, -s * 0.85); ctx.stroke(); }

  // Crew standing on the deck (drawn in scene coords via restore/save around callback)
  ctx.restore();
  drawDeckCrew();
  ctx.save();
  ctx.translate(cx, wy);
  ctx.rotate(ship.roll);

  // Near stern transom & railing clipped at waterline
  ctx.save();
  ctx.beginPath(); ctx.rect(-s * 2.2, -s * 0.65, s * 4.4, s * 0.72); ctx.clip();
  const hg = ctx.createLinearGradient(0, -s * 0.45, 0, s * 0.2);
  hg.addColorStop(0, harm('#94674a')); hg.addColorStop(1, harm('#64402d'));
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(-s * 1.78, -s * 0.36);
  ctx.quadraticCurveTo(0, -s * 0.22, s * 1.78, -s * 0.36);
  ctx.lineTo(s * 1.45, s * 0.22);
  ctx.lineTo(-s * 1.45, s * 0.22);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = harm('#5c3f2e'); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = harm('#d9b575'); ctx.fillRect(-s * 1.55, -s * 0.24, s * 3.1, Math.max(2, s * 0.08));
  // Stern lantern
  A.drawGlow(ctx, s * 1.38, -s * 0.52, s * (dl < 0.55 ? 1.1 : 0.55), PAL.emberHot, dl < 0.55 ? 0.65 : 0.35);
  ctx.fillStyle = PAL.emberHot; ctx.beginPath(); ctx.arc(s * 1.38, -s * 0.52, Math.max(1.8, s * 0.07), 0, TAU); ctx.fill();
  ctx.restore();

  // Stern wake trailing toward the camera
  ctx.strokeStyle = alpha(foam, 0.7); ctx.lineWidth = Math.max(1.5, s * 0.05); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 1.6, s * 0.06); ctx.quadraticCurveTo(0, s * 0.14 + Math.sin(at * 3) * s * 0.02, s * 1.6, s * 0.06); ctx.stroke();
  if (moving) {
    for (let r = 1; r <= 2; r++) {
      const u = (at * 0.7 + r * 0.45) % 1;
      ctx.strokeStyle = alpha(foam, 0.5 * (1 - u)); ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.ellipse(0, s * (0.08 + u * 0.32), s * (1.2 + u * 0.7), s * 0.08, 0, 0.1, Math.PI - 0.1); ctx.stroke();
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ Stage NPCs, Props & Bosses
function drawStageSubject(ctx, kind, st, e, destDef, npcX, bossX, npcY, gy, waterY, s, at, t, sailing, npcSlope = 0, partyCenter = npcX - s * 2.5) {
  if (kind === 'camp') {
    const fx = npcX - s * 0.7;
    if (sailing) {
      // Cozy sandy cove islet rising organically from the sea under the seated party, campfire, and tent
      const foam = mixHex(destDef.water, PAL.cream, 0.72);
      const leftX = Math.min(fx - s * 1.45, partyCenter - s * 2.0);
      const rightX = npcX + s * 2.35;
      const midX = (leftX + rightX) * 0.5;
      const shoreY = waterY + s * 0.36;
      const sg = ctx.createLinearGradient(0, gy - s * 0.2, 0, shoreY + s * 0.15);
      sg.addColorStop(0, harm('#ebd3a7')); sg.addColorStop(0.68, harm('#dfbe88')); sg.addColorStop(1, harm('#c3a16e'));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(leftX, shoreY);
      ctx.quadraticCurveTo(leftX + s * 0.85, gy - s * 0.18, midX, gy - s * 0.16);
      ctx.quadraticCurveTo(rightX - s * 0.75, gy - s * 0.14, rightX, shoreY);
      ctx.quadraticCurveTo(midX, shoreY + s * 0.12, leftX, shoreY);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = alpha(mixHex(destDef.water, harm('#e8cfa0'), 0.55), 0.55); ctx.lineWidth = Math.max(2, s * 0.09);
      ctx.beginPath(); ctx.moveTo(leftX - s * 0.08, shoreY + s * 0.03); ctx.quadraticCurveTo(midX, shoreY + s * 0.15 + Math.sin(at * 2.2) * s * 0.02, rightX + s * 0.08, shoreY + s * 0.03); ctx.stroke();
      ctx.strokeStyle = alpha(foam, 0.75); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(leftX - s * 0.12, shoreY + s * 0.06); ctx.quadraticCurveTo(midX, shoreY + s * 0.18 + Math.sin(at * 2.2) * s * 0.03, rightX + s * 0.12, shoreY + s * 0.06); ctx.stroke();
    }
    // log seats around the fire, a hanging kettle, a patched tent
    ctx.fillStyle = PAL.wood2; ctx.beginPath(); ctx.roundRect(fx - s * 1.15, gy - s * 0.16, s * 0.6, s * 0.16, s * 0.06); ctx.fill(); ctx.beginPath(); ctx.roundRect(fx + s * 0.5, gy - s * 0.16, s * 0.6, s * 0.16, s * 0.06); ctx.fill();
    ctx.fillStyle = PAL.woodDark; ctx.beginPath(); ctx.roundRect(fx - s * 0.45, gy - s * 0.1, s * 0.9, s * 0.1, s * 0.04); ctx.fill();
    for (const [c, r, k] of [[PAL.ember, 0.42, 1], [PAL.emberHot, 0.3, 1.3], ['#fff0b0', 0.16, 1.6]]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(fx - s * r, gy - s * 0.08);
      ctx.quadraticCurveTo(fx - s * r * 0.4 + Math.sin(at * 8 * k) * s * 0.06, gy - s * (r * 1.6), fx + Math.sin(at * 9 * k) * s * 0.08, gy - s * (r * 2.7 + Math.sin(at * 7 + k) * 0.1));
      ctx.quadraticCurveTo(fx + s * r * 0.4, gy - s * (r * 1.4), fx + s * r, gy - s * 0.08);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) { const u = (at * 0.5 + i * 0.2) % 1; ctx.fillStyle = alpha('#ffd27a', 1 - u); ctx.fillRect(fx + Math.sin(i * 7 + at) * s * 0.25 + (u * 6 - 3), gy - s * (0.4 + u * 1.6), 1.6, 1.6); }
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(fx - s * 0.5, gy); ctx.lineTo(fx - s * 0.04, gy - s * 1.25); ctx.moveTo(fx + s * 0.5, gy); ctx.lineTo(fx + s * 0.04, gy - s * 1.25); ctx.moveTo(fx - s * 0.04, gy - s * 1.25); ctx.lineTo(fx + s * 0.04, gy - s * 1.25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx, gy - s * 1.25); ctx.lineTo(fx, gy - s * 0.84); ctx.stroke();
    ctx.fillStyle = harm('#4e4554'); ctx.beginPath(); ctx.arc(fx, gy - s * 0.68, s * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = alpha('#fff', 0.5); for (let i = 0; i < 3; i++) { const u = (at * 0.4 + i / 3) % 1; ctx.beginPath(); ctx.arc(fx + Math.sin(at * 2 + i) * s * 0.06, gy - s * (0.95 + u * 0.7), s * 0.05 * (1 - u) + 1, 0, TAU); ctx.fill(); }
    ctx.fillStyle = alpha('#3b2e45', 0.2); ctx.beginPath(); ctx.ellipse(npcX + s * 1.15, gy + s * 0.03, s * 0.85, s * 0.1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.coral;
    ctx.beginPath(); ctx.moveTo(npcX + s * 0.4, gy); ctx.lineTo(npcX + s * 1.15, gy - s * 1.2); ctx.lineTo(npcX + s * 1.9, gy); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha(PAL.ink, 0.5); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.moveTo(npcX + s * 1.15, gy - s * 1.2); ctx.lineTo(npcX + s * 0.95, gy); ctx.lineTo(npcX + s * 1.35, gy); ctx.closePath(); ctx.fill();   // the open flap
    ctx.fillStyle = alpha('#3b2e45', 0.85); ctx.beginPath(); ctx.moveTo(npcX + s * 1.15, gy - s * 0.9); ctx.lineTo(npcX + s * 1.02, gy); ctx.lineTo(npcX + s * 1.28, gy); ctx.closePath(); ctx.fill();
  } else if (kind === 'choice') {
    A2.drawNpc(ctx, st.evId, npcX, npcY, s, t, sailing, { tilt: npcSlope, waterCol: destDef.water });
  } else if (kind === 'wonder') {
    // Festive shrine / friendly merchant cart blessing
    A.drawGlow(ctx, npcX, npcY - s * 0.9, s * 1.85, PAL.gold, 0.34);
    A2.drawNpc(ctx, e.choice?.evId || 'merchant', npcX, npcY, s, t, sailing, { tilt: npcSlope, waterCol: destDef.water });
    for (let i = 0; i < 6; i++) { const u = (at * 0.3 + i / 6) % 1; A2.impactStar(ctx, npcX + Math.sin(i * 2.3 + at) * s * 1.1, npcY - u * s * 2.2, s * 0.07, '#fff3c0', 0.6); }
  } else if (kind === 'discovery') {
    const tx = bossX;
    if (sailing) {
      // Coral sea-rock islet rising from the waves to anchor the relic pedestal
      const foam = mixHex(destDef.water, PAL.cream, 0.72);
      ctx.fillStyle = harm('#968b96');
      ctx.beginPath(); ctx.moveTo(tx - s * 1.25, waterY + s * 0.14); ctx.quadraticCurveTo(tx - s * 0.6, gy - s * 0.14, tx, gy - s * 0.1); ctx.quadraticCurveTo(tx + s * 0.8, gy - s * 0.12, tx + s * 1.3, waterY + s * 0.14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = alpha(PAL.moss, 0.6); ctx.beginPath(); ctx.ellipse(tx - s * 0.4, gy - s * 0.04, s * 0.45, s * 0.08, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = alpha(foam, 0.72); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(tx, waterY + s * 0.12, s * 1.32, s * 0.1, 0, 0.05, Math.PI - 0.05); ctx.stroke();
    } else {
      ctx.fillStyle = alpha('#3b2e45', 0.22); ctx.beginPath(); ctx.ellipse(tx, gy + s * 0.03, s * 0.95, s * 0.12, 0, 0, TAU); ctx.fill();
    }
    A.drawGlow(ctx, tx, gy - s * 0.9, s * 2.4, PAL.gold, 0.46);
    // an ancient pedestal with carved steps, and the glowing find hovering above it
    ctx.fillStyle = PAL.stone; ctx.beginPath(); ctx.roundRect(tx - s * 0.85, gy - s * 0.2, s * 1.7, s * 0.2, s * 0.04); ctx.fill(); ctx.beginPath(); ctx.roundRect(tx - s * 0.65, gy - s * 0.55, s * 1.3, s * 0.36, s * 0.04); ctx.fill();
    ctx.strokeStyle = alpha(PAL.stoneDark, 0.7); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = PAL.gold; ctx.fillRect(tx - s * 0.72, gy - s * 0.66, s * 1.44, s * 0.12);
    ctx.fillStyle = PAL.stone2; for (const k of [-0.4, 0, 0.4]) ctx.fillRect(tx + k * s - s * 0.04, gy - s * 0.5, s * 0.08, s * 0.28);
    const bob = Math.sin(at * 3) * s * 0.14;
    ctx.save(); ctx.translate(tx, gy - s * 1.25 + bob); ctx.rotate(Math.sin(at * 1.5) * 0.1);
    ctx.fillStyle = PAL.core;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.45); ctx.lineTo(s * 0.34, 0); ctx.lineTo(0, s * 0.45); ctx.lineTo(-s * 0.34, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = alpha('#ffffff', 0.55); ctx.beginPath(); ctx.moveTo(0, -s * 0.45); ctx.lineTo(-s * 0.34, 0); ctx.lineTo(0, s * 0.1); ctx.closePath(); ctx.fill();
    ctx.restore();
    for (let i = 0; i < 4; i++) { const a = at * 1.3 + i * 1.57; A2.impactStar(ctx, tx + Math.cos(a) * s * 0.7, gy - s * 1.25 + bob + Math.sin(a) * s * 0.3, s * 0.06, '#fff3c0', 0.5); }
  }
}

// ------------------------------------------------------------------ Bosses & Foes
const MINIONS = ['slime', 'imp'];
function drawSkirmishFoes(ctx, bx, gy, s, e, dest, t, opts = {}) {
  const kinds = A2.foeKinds(dest);
  const tele = e.boss.telegraph > 0 ? e.boss.telegraph / 0.7 : 0;
  const wind = e.bossAttackCd > 0 && e.bossAttackCd < 0.45;
  for (let i = 0; i < 2; i++) {
    const fx = bx + (i - 0.3) * s * 1.25 + (opts.sailing ? Math.sin(t * 2 + i * 2) * s * 0.08 : Math.sin(t * 3 + i * 2) * 2);
    const fw = opts.sailing ? seaWave(fx, opts.at || t, opts.chop || 1) : { y: 0, slope: 0 };
    A2.drawFoe(ctx, i, kinds[i % kinds.length] || MINIONS[i], fx, gy + fw.y, s * (i ? 0.9 : 1.05), t, {
      hit: e.boss.hitFlash > 0.4 ? e.boss.hitFlash : 0, atk: tele, cd: e.bossAttackCd, wind,
      sailing: opts.sailing, waterCol: opts.waterCol, tilt: fw.slope,
    });
  }
}

function drawBoss(ctx, bx, gy, s, e, def, t, opts = {}) {
  const b = e.boss;
  const flash = b.hitFlash > 0.35;
  const tele = b.telegraph > 0;
  const bs = s * 1.55;
  const col = A2.contrastWith(def.boss.col, [def.mid, def.ground, def.far]);
  const hovering = b.kind === 'archon';
  const isAquatic = opts.sailing && b.kind === 'leviathan';
  const pass = opts.pass || 'over';

  if (isAquatic) {
    const waterY = bs * 0.42;
    ctx.save();
    ctx.translate(bx, gy - waterY);
    if (pass === 'over') {
      (tele ? A.drawGlowSignal : A.drawGlow)(ctx, 0, -bs * 0.2, bs * 1.6, tele ? PAL.coral : def.boss.glow, tele ? 0.52 : 0.30);
    }
    A2.drawBossModel(ctx, b.kind, bs, col, def.boss.glow, t, {
      flash, tele, defeated: b.defeated, pass, waterCol: opts.waterCol, waterY,
    });
    ctx.restore();
    return;
  }

  const bob = hovering ? Math.sin(t * 2.2) * s * 0.12 : 0;
  const squash = flash ? 1 - b.hitFlash * 0.05 : 1;
  const rec = flash ? b.hitFlash * bs * 0.05 : 0;
  ctx.save();
  ctx.translate(bx + rec, gy - bs * 0.78 + bob);
  ctx.scale(2 - squash, squash);
  // a soft palette-tinted ground shadow anchors the guardian on gy; coral rim when telegraphing
  const shScale = hovering ? clamp(1 - bob / (s * 0.4), 0.7, 1.05) : 1;
  ctx.fillStyle = tele ? 'rgba(235,110,95,0.34)' : 'rgba(59,46,69,0.24)';
  ctx.beginPath(); ctx.ellipse(0, bs * 0.78 - bob, bs * 0.78 * shScale, bs * 0.12 * shScale, 0, 0, TAU); ctx.fill();
  (tele ? A.drawGlowSignal : A.drawGlow)(ctx, 0, 0, bs * 1.6, tele ? PAL.coral : def.boss.glow, tele ? 0.52 : 0.30);
  A2.drawBossModel(ctx, b.kind, bs, col, def.boss.glow, t, { flash, tele, defeated: b.defeated });
  ctx.restore();
}

// ------------------------------------------------------------------ Floating Text
function drawFloatingNumbers(ctx, M, e, heroPos, bossX, gy, s) {
  if (!Array.isArray(e.floats)) return;
  ctx.textAlign = 'center';
  for (const fl of e.floats) {
    const a = 1 - clamp(fl.t / fl.life);
    const rawX = fl.side === 'boss' ? bossX : (heroPos?.x || bossX - s * 3);
    const fx = clamp(rawX, M.x + 36, M.x + M.W - 44);
    const fy = clamp(gy - s * 1.55 - fl.y, M.y + 72, gy - s * 0.7);
    ctx.globalAlpha = a;
    ctx.font = '700 13px "Segoe UI", "Leelawadee UI", sans-serif';
    ctx.lineWidth = 3; ctx.strokeStyle = alpha(PAL.ink, 0.65);
    ctx.strokeText(fl.text, fx, fy);
    ctx.fillStyle = fl.col || PAL.cream;
    ctx.fillText(fl.text, fx, fy);
    if (fl.sub) {
      ctx.font = '600 10px "Segoe UI", "Leelawadee UI", sans-serif';
      ctx.strokeText(fl.sub, fx, fy - 14);
      ctx.fillStyle = '#fff5dc';
      ctx.fillText(fl.sub, fx, fy - 14);
    }
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// ------------------------------------------------------------------ Interactive Overlays
function wrapLines(ctx, text, maxW) {
  const segs = typeof Intl !== 'undefined' && Intl.Segmenter
    ? [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)].map((s) => s.segment)
    : text.split(/(?=\s)/);
  const lines = [];
  let line = '';
  for (const seg of segs) {
    if (!line || ctx.measureText(line + seg).width <= maxW) line += seg;
    else {
      lines.push(line.trimEnd());
      line = seg.trimStart();
    }
  }
  if (line.trim()) lines.push(line.trimEnd());
  if (lines.length === 1 && ctx.measureText(lines[0]).width > maxW) {
    // Fallback glyph split for long unsegmented words
    const out = []; let cur = '';
    for (const ch of text) {
      if (ctx.measureText(cur + ch).width <= maxW) cur += ch;
      else { out.push(cur); cur = ch; }
    }
    if (cur) out.push(cur);
    return out;
  }
  return lines;
}

function resolveBubbleText(bub) {
  if (!bub) return '';
  if (bub.pool) {
    const arr = tr(bub.pool);
    if (Array.isArray(arr) && arr.length) return arr[(bub.poolIdx || 0) % arr.length];
  }
  if (bub.key) {
    const vars = bub.vars ? { ...bub.vars } : {};
    if (vars.bossKey) vars.boss = tr(vars.bossKey);
    if (vars.discKey) vars.disc = tr(vars.discKey);
    if (vars.nameKey) vars.name = tr(vars.nameKey);
    if (vars.styleKey) vars.style = tr(vars.styleKey);
    return tr(bub.key, vars);
  }
  return bub.text || '';
}

function drawSpeechBubble(ctx, bub, heroesPos, npcX, gy, s, x, y, W, capH, H, inCombat = false, hasChoice = false, cardOut = false, narrow = false) {
  const txt = resolveBubbleText(bub);
  if (!txt) return;
  const a = Math.min(1, bub.t * 5, (bub.life - bub.t) * 3);
  if (a <= 0.02) return;
  const thought = bub.pool === 'adv.campBanter';
  const fs = W < 230 ? 9.5 : 11;
  ctx.font = `600 ${fs}px "Segoe UI", "Leelawadee UI", sans-serif`;
  const maxW = Math.min(W - 18, 230);
  const maxLines = (narrow || W < 240) && (hasChoice || inCombat) ? 2 : 3;
  const lines = wrapLines(ctx, txt, maxW - 16).slice(0, maxLines);
  if (!lines.length) return;
  const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16;
  const bh = lines.length * (fs + 3) + 9;
  const anchor = heroesPos[clamp(bub.who || 0, 0, 2)] || { x: x + W * 0.4, y: gy };
  const bx = clamp(anchor.x, x + bw / 2 + 8, x + W - bw / 2 - 8);
  const choiceH = hasChoice ? (narrow || W < 290 ? 58 : 34) : 10;
  const topPad = inCombat ? (narrow ? 60 : 66) : (cardOut ? 76 : 34);
  const botPad = capH + choiceH + 10;
  const minBy = y + topPad, maxBy = Math.max(minBy, y + H - bh - botPad);
  const by = clamp(anchor.y - s * 1.95 - bh, minBy, maxBy);
  const tipX = clamp(anchor.x + s * 0.1, bx - bw / 2 + 10, bx + bw / 2 - 10), tipY = Math.min(anchor.y - s * 1.55, by + bh + 18);

  ctx.save();
  ctx.globalAlpha = a;
  const pop = 1 + Math.max(0, 0.18 - bub.t) * 1.2;
  ctx.translate(bx, by + bh); ctx.scale(pop, pop); ctx.translate(-bx, -(by + bh));
  ctx.lineJoin = 'round';
  // soft drop shadow, then the balloon with a hand-inked outline
  ctx.fillStyle = 'rgba(59,46,69,0.18)';
  ctx.beginPath(); ctx.roundRect(bx - bw / 2 + 2, by + 3, bw, bh, 10); ctx.fill();
  ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = 'rgba(59,46,69,0.82)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(bx - bw / 2, by, bw, bh, 10); ctx.fill(); ctx.stroke();
  if (thought) {   // a thought: a trail of little circles instead of a tail
    for (let i = 0; i < 3; i++) { const u = (i + 1) / 4, cx = lerp(bx, tipX, u), cy = lerp(by + bh + 3, tipY, u), r = 4 - i; ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.2, r), 0, TAU); ctx.fill(); ctx.stroke(); }
  } else {         // speech: a pointed tail toward the speaker's head
    const t0 = clamp(tipX, bx - bw / 2 + 12, bx + bw / 2 - 12);
    ctx.beginPath(); ctx.moveTo(t0 - 6, by + bh - 0.5); ctx.lineTo(tipX, tipY); ctx.lineTo(t0 + 6, by + bh - 0.5); ctx.closePath();
    ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = 'rgba(59,46,69,0.82)'; ctx.stroke();
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(t0 - 5, by + bh - 2, 10, 3);
  }
  ctx.fillStyle = PAL.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, bx, by + 5 + i * (fs + 3)));
  ctx.restore();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

function drawCombatBar(ctx, M, e, kind) {
  const isBoss = kind === 'boss';
  const hp = isBoss ? e.boss.hp : e.boss.foesHp;
  const max = isBoss ? e.boss.maxHp : e.boss.foesMax;
  const ratio = clamp(hp / Math.max(1, max), 0, 1);
  const tele = isBoss && e.boss.telegraph > 0 && !e.boss.defeated;
  const bw = Math.min(M.W - 20, 214);
  const bx = M.x + (M.W - bw) / 2, by = M.y + (M.narrow ? 28 : 32);
  const bh = M.narrow ? 27 : 30;
  const label = isBoss ? tr('adv.boss.' + e.boss.id) : tr('adv.stageKind.skirmish');
  ctx.save(); ctx.lineJoin = 'round';
  // a banner plate: name on top, the foe's health below, and the party's health as a thin green line under it
  ctx.fillStyle = 'rgba(59,46,69,0.22)'; ctx.beginPath(); ctx.roundRect(bx + 2, by + 3, bw, bh, 8); ctx.fill();
  ctx.fillStyle = tele ? '#fff0e6' : '#fbf0d2'; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.fill();
  ctx.lineWidth = tele ? 2.1 : 1.8; ctx.strokeStyle = tele ? PAL.coral : 'rgba(59,46,69,0.85)'; ctx.stroke();
  let tagW = 0;
  if (tele) {
    const tag = tr('adv.telegraph');
    ctx.font = '700 9px "Segoe UI", "Leelawadee UI", sans-serif';
    tagW = Math.min(bw * 0.42, ctx.measureText(tag).width + 10);
    ctx.fillStyle = PAL.coral;
    ctx.beginPath(); ctx.roundRect(bx + bw - tagW - 7, by + 2.5, tagW, 11, 5); ctx.fill();
    ctx.fillStyle = '#fffaf0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(tag, bx + bw - tagW / 2 - 7, by + 8.5, tagW - 4);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = PAL.ink; ctx.font = '800 italic 10px Georgia, "Leelawadee UI", serif';
  ctx.textBaseline = 'top'; ctx.fillText(label, bx + 9, by + 3, bw - 18 - (tagW ? tagW + 6 : 0));
  ctx.fillStyle = 'rgba(59,46,69,0.2)'; ctx.beginPath(); ctx.roundRect(bx + 8, by + 14.5, bw - 16, 5.5, 3); ctx.fill();
  const g = ctx.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, isBoss ? '#e07a64' : '#d78d72'); g.addColorStop(1, isBoss ? '#f0a070' : '#e8b080');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(bx + 8, by + 14.5, Math.max(4, (bw - 16) * ratio), 5.5, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(bx + 10, by + 15.5, Math.max(0, (bw - 16) * ratio - 4), 1.5);
  const pr = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
  const py = by + (M.narrow ? 21.5 : 24);
  ctx.fillStyle = 'rgba(59,46,69,0.16)'; ctx.beginPath(); ctx.roundRect(bx + 8, py, bw - 16, 3, 1.5); ctx.fill();
  ctx.fillStyle = pr > 0.35 ? '#6fc4a3' : '#e07a64'; ctx.beginPath(); ctx.roundRect(bx + 8, py, Math.max(3, (bw - 16) * pr), 3, 1.5); ctx.fill();
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function drawChoicePills(ctx, M, e, st) {
  const evId = st.evId || e.choice.evId;
  const btns = choiceRects(M, e);
  const autoRatio = clamp((e.choice.timer || 0) / Math.max(1, e.choice.autoLimit || 14), 0, 1);
  ctx.font = `600 ${M.narrow ? 10 : 11}px "Segoe UI", "Leelawadee UI", sans-serif`;
  ctx.textBaseline = 'middle';
  for (const b of btns) {
    const lbl = tr(`adv.ev.${evId}.${b.idx === 0 ? 'a' : 'b'}`);
    ctx.fillStyle = b.idx === 0 ? alpha('#fff8eb', 0.97) : alpha('#f2f6f9', 0.96);
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 8); ctx.fill();
    ctx.strokeStyle = b.idx === 0 ? PAL.gold : PAL.teal; ctx.lineWidth = 1.4; ctx.stroke();
    if (b.idx === 0) {
      ctx.fillStyle = alpha(PAL.gold, 0.35);
      ctx.fillRect(b.x + 6, b.y + b.h - 3, (b.w - 12) * autoRatio, 2);
    }
    ctx.fillStyle = PAL.ink;
    ctx.textAlign = 'center';
    ctx.fillText(lbl, b.x + b.w / 2, b.y + b.h / 2 - (b.idx === 0 ? 1 : 0), b.w - 12);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

export const BOSS_FRAME = { box: null, pane: null, shot: '', k: 1 };
export const bossFrame = () => ({ ...BOSS_FRAME });
const TRAVEL_OWN = new Set(['crown', 'deep', 'star', 'desert', 'forbidden', 'sunken']);   // wild and ocean start in a village: their own lines describe a later scene
function drawCaptionStrip(ctx, M, e, cur) {
  const { x, y, W, H, narrow, capH } = M;
  const st = cur.stage, kind = st.kind;
  let cap = '';
  if (kind === 'travel') {
    // the line describes the scenery actually on screen: the destination's own caption only where its travel scene is that place
    const own = TRAVEL_OWN.has(e.dest) && DESTS[e.dest]?.scenes?.[0] === st.scene;
    cap = tr(own ? 'adv.cap.travel.' + e.dest : 'adv.cap.travelIn.' + (st.scene || 'village'), { place: tr('dest.' + e.dest) });
  }
  else if (kind === 'choice') cap = e.choiceOutcome || (e.bubble ? tr('adv.choiceAuto', { s: Math.max(1, Math.ceil(e.choice?.timer || 0)) }) : tr('adv.ev.' + (st.evId || e.choice.evId) + '.q'));
  else if (kind === 'skirmish') cap = tr('adv.cap.skirmish', { hero: tr('adv.hero.aerin.name') });
  else if (kind === 'wonder') cap = tr('adv.cap.wonder');
  else if (kind === 'camp') cap = tr('adv.cap.camp');
  else if (kind === 'boss') cap = e.boss.defeated ? tr('adv.cap.victory', { boss: tr('adv.boss.' + e.boss.id) }) : tr('adv.cap.boss', { boss: tr('adv.boss.' + e.boss.id) });
  else if (kind === 'discovery') cap = tr('adv.cap.discovery', { disc: tr('adv.disc.' + e.discoveryId) });

  // the narrator's caption box, as on a storybook page: warm paper, an inked rule above, and a progress line below
  ctx.fillStyle = '#f7ebc6';
  ctx.fillRect(x, y + H - capH, W, capH);
  ctx.fillStyle = 'rgba(59,46,69,0.82)';
  ctx.fillRect(x, y + H - capH, W, 2.5);
  ctx.fillStyle = 'rgba(255,250,236,0.6)';
  ctx.fillRect(x, y + H - capH + 2.5, W, 1);
  ctx.fillStyle = 'rgba(59,46,69,0.16)'; ctx.fillRect(x, y + H - 3, W, 3);
  ctx.fillStyle = PAL.coral;
  ctx.fillRect(x, y + H - 3, W * clamp(e.t / Math.max(1, e.total)), 3);

  const mm = mmss(e);
  ctx.fillStyle = PAL.ink;
  const two = capH >= 32;
  ctx.font = `italic 600 ${two ? (W < 260 ? 10 : 10.5) : 11.5}px Georgia, "Leelawadee UI", "Segoe UI", serif`;
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(mm).width + 14;
  const fit = (str, room) => { let c = str; while (c.length > 4 && ctx.measureText(c).width > room) c = c.slice(0, -2); return c === str ? str : c.trimEnd() + '…'; };

  if (two) {
    const lines = wrapLines(ctx, cap, W - 14);
    ctx.fillText(fit(lines[0] || cap, W - 14), x + 7, y + H - capH + 9);
    if (lines[1]) ctx.fillText(fit(lines[1], W - 14 - tw), x + 7, y + H - capH + 22);
    ctx.textAlign = 'right'; ctx.fillStyle = alpha(PAL.ink, 0.65);
    ctx.fillText(mm, x + W - 7, y + H - capH + 22);
  } else {
    ctx.fillText(fit(cap, W - 16 - tw), x + 8, y + H - capH / 2 - 1);
    ctx.textAlign = 'right'; ctx.fillStyle = alpha(PAL.ink, 0.65);
    ctx.fillText(mm, x + W - 8, y + H - capH / 2 - 1);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawTopControls(ctx, M, AState, e) {
  const tb = topButtons(M);
  const { x, narrow } = M;
  const fs = narrow ? 10 : 11;
  ctx.font = `600 ${fs}px "Segoe UI", "Leelawadee UI", sans-serif`;
  ctx.textBaseline = 'middle';

  // Left destination pill
  const cur = currentStage(e);
  const dn = tr('dest.' + e.dest);
  const stageTag = narrow ? '' : ` · ${cur.idx + 1}/${e.stages.length}`;
  const label = '✦ ' + dn + stageTag;
  const room = Math.max(54, tb.aid.x - x - 12);
  const dw = Math.min(room, ctx.measureText(label).width + 16);
  const dh = fs + 8;
  ctx.fillStyle = alpha(PAL.parchment, 0.93);
  ctx.beginPath(); ctx.roundRect(x + 6, tb.close.cy - dh / 2, dw, dh, dh / 2); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.14); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = PAL.ink;
  ctx.fillText(label, x + 13, tb.close.cy + 0.5, dw - 14);

  // Aid button (glows warm gold when ready, shows seconds when cooling)
  const ready = (AState.aidCd || 0) <= 0.1;
  ctx.fillStyle = ready ? alpha('#fff3d4', 0.96) : alpha(PAL.parchment, 0.85);
  ctx.beginPath(); ctx.roundRect(tb.aid.x, tb.aid.y, tb.aid.w, tb.aid.h, 10); ctx.fill();
  ctx.strokeStyle = ready ? PAL.gold : alpha(PAL.ink, 0.2); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = ready ? '#755022' : alpha(PAL.ink, 0.55);
  ctx.textAlign = 'center';
  const aidLabel = ready ? (narrow ? '✦' : tr('adv.aidReady')) : tr('adv.aidCd', { s: Math.ceil(AState.aidCd) });
  ctx.fillText(aidLabel, tb.aid.x + tb.aid.w / 2, tb.aid.cy + 0.5, tb.aid.w - 6);

  // Journal button
  ctx.fillStyle = alpha(PAL.parchment, 0.94);
  ctx.beginPath(); ctx.arc(tb.journal.cx, tb.journal.cy, 9.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.18); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = PAL.ink; ctx.fillText('☰', tb.journal.cx, tb.journal.cy + 0.5);

  // Close button
  ctx.fillStyle = alpha(PAL.parchment, 0.94);
  ctx.beginPath(); ctx.arc(tb.close.cx, tb.close.cy, 9.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.18); ctx.lineWidth = 1; ctx.stroke();
  ctx.strokeStyle = alpha(PAL.ink, 0.7); ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tb.close.cx - 3, tb.close.cy - 3); ctx.lineTo(tb.close.cx + 3, tb.close.cy + 3);
  ctx.moveTo(tb.close.cx + 3, tb.close.cy - 3); ctx.lineTo(tb.close.cx - 3, tb.close.cy + 3);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function fore(ctx, x, W, bottom, dist, dest, s) {
  for (let i = 0; i < 4; i++) {
    const r = ((i * 0.618) % 1), span = W + 140;
    const px = x + ((((i * 157 + r * 90) - dist * 1.4) % span) + span) % span - 70;
    const k = 0.6 + r * 0.7;
    ctx.fillStyle = alpha('#3b2e45', 0.2);
    if (dest === 'crown' || dest === 'desert') {
      ctx.beginPath(); ctx.ellipse(px, bottom + 2, s * 0.6 * k, s * 0.28 * k, 0, Math.PI, 0); ctx.fill();
    } else if (dest === 'deep' || dest === 'forbidden') {
      ctx.beginPath(); ctx.moveTo(px - s * 0.35 * k, bottom + 2); ctx.lineTo(px, bottom - s * k); ctx.lineTo(px + s * 0.35 * k, bottom + 2); ctx.fill();
    } else {
      for (let j = 0; j < 3; j++) {
        ctx.beginPath(); ctx.ellipse(px + (j - 1) * s * 0.28, bottom - s * 0.22, s * 0.24, s * 0.34, 0, 0, TAU); ctx.fill();
      }
    }
  }
}
