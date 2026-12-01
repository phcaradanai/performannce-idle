// Living Adventure RPG split-screen stage renderer.
// Renders all 9 watercolor biomes, sailing/walking parties with custom outfits/hats,
// interactive choices, combat & magic VFX, named bosses, NPCs, and party support controls.
import { cam } from './cam.js';
import { S, daylight } from './world.js';
import * as A from './art.js';
import { PAL, alpha, mixHex, shade, tint, clamp, lerp, TAU } from './util.js';
import { t as tr } from './i18n.js';
import { drawPaperOverlay, wcSkyWashes, paintScene, keyGrade } from './watercolor.js';
import {
  DESTS, HERO_DEFS, ADV_OUTFITS, ensureAdv, hydrateLegacyExp, currentStage,
} from './adventure-rpg.js';

export const WORLDS = DESTS;
const ADV = { rect: null, pane: null, fade: 0 };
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
  const capH = narrow ? 32 : 24;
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

    // Tappable party members for charming dialogue reactions
    const gy = M.narrow ? M.y + M.H - M.capH - 14 : M.y + (M.H - M.capH) * 0.78;
    const s = clamp(M.H * (M.wide ? 0.19 : 0.16), 12, 42);
    const inCombat = st?.kind === 'boss' || st?.kind === 'skirmish';
    const pxBase = M.x + M.W * (inCombat ? (M.wide ? 0.28 : 0.30) : (M.wide ? 0.40 : 0.42));
    for (let i = 0; i < 3; i++) {
      const hx = pxBase + (1 - i) * s * 1.08;
      hit(hx - s * 0.55, gy - s * 1.65, hx + s * 0.55, gy + 4, 'adventure', 'hero:' + i, tr('adv.hero.' + HERO_DEFS[i].id + '.name'));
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

  if (document.body.classList.contains('idle')) return;
  const w = Math.min(164, W - 16), h = 24, x = top ? Math.max(8, W - w - 8) : W - w - 10, y = top ? H - h - 34 : H - h - 8;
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
  ctx.fillStyle = alpha(PAL.cream, 0.95); ctx.beginPath(); ctx.roundRect(R.x, R.y, R.w, R.h, R.h / 2); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.18); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = PAL.teal; ctx.beginPath(); ctx.arc(R.x + 12, R.y + R.h / 2, 4 + Math.sin(t * 2) * 0.6, 0, TAU); ctx.fill();
  ctx.fillStyle = PAL.ink; ctx.font = '600 11px "Segoe UI", "Leelawadee UI", sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillText(tr('adv.badge', { t: mmss(e) }), R.x + 22, R.y + R.h / 2 + 0.5, R.w - 30);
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

function scenePane(ctx, t, e, R, M) {
  ctx.textAlign = 'left';
  const cur = currentStage(e);
  if (!cur) return;
  const st = cur.stage, kind = st.kind, biome = st.scene || 'village';
  const destDef = DESTS[e.dest] || DESTS.crown;
  const AState = ensureAdv();
  const { x, y, W, H, narrow, wide, capH } = M;

  const moving = kind === 'travel' || (kind === 'discovery' && cur.localU > 0.65);
  const inCombat = kind === 'skirmish' || kind === 'boss';
  const isCamp = kind === 'camp';
  const sailing = biome === 'ocean';
  const dist = moving ? e.t * 14 : isCamp ? 0 : e.t * 3.5;

  const gy = narrow ? y + H - capH - 14 : y + (H - capH) * 0.78;
  const skyGrad = ctx.createLinearGradient(0, y, 0, y + H);
  skyGrad.addColorStop(0, destDef.sky[0]); skyGrad.addColorStop(1, destDef.sky[1]);
  ctx.fillStyle = skyGrad; ctx.fillRect(x, y, W, H);

  // Authentic watercolor sky washes inside pane
  ctx.save();
  ctx.translate(x, y);
  wcSkyWashes(ctx, W, H, Math.max(20, gy - y), destDef.sky[0], mixHex(mixHex(destDef.sky[0], destDef.sky[1], 0.5), PAL.rose, 0.2), destDef.sky[1], t);
  ctx.restore();

  // Stars for Star/Sunken/Night/Camp
  const dl = daylight();
  if (e.dest === 'star' || e.dest === 'sunken' || isCamp || dl < 0.45) {
    ctx.fillStyle = alpha('#fff9eb', isCamp || e.dest === 'star' ? 0.85 : 0.45);
    for (let i = 0; i < 20; i++) {
      const sx = x + ((i * 57.3) % W), sy = y + 10 + ((i * 31.7) % (H * 0.36));
      const tw = 0.65 + 0.35 * Math.sin(t * 2.1 + i);
      ctx.globalAlpha = tw;
      ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.3, i % 3 === 0 ? 2 : 1.3);
    }
    ctx.globalAlpha = 1;
  }

  // Sun / moon + tranquil drifting watercolor clouds
  const sr = clamp(H * 0.068, 6, 13);
  const sunX = x + W * (wide ? 0.80 : 0.76), sunY = y + H * (isCamp ? 0.25 : 0.32 - dl * 0.12);
  A.drawGlow(ctx, sunX, sunY, sr * 4.2, isCamp || dl < 0.4 ? '#c7d3ff' : PAL.emberHot, 0.45);
  ctx.fillStyle = isCamp || dl < 0.4 ? '#eef1ff' : '#fff5de';
  ctx.beginPath(); ctx.arc(sunX, sunY, sr, 0, TAU); ctx.fill();
  if (!['cavern', 'forbidden'].includes(biome)) {
    for (let i = 0; i < 3; i++) {
      const cxCloud = x + (((i * 0.36 + t * 0.0022) % 1) * (W + 90)) - 45;
      const cyCloud = y + H * (0.14 + i * 0.08);
      ctx.fillStyle = alpha('#fff9ef', 0.48);
      ctx.beginPath();
      ctx.ellipse(cxCloud, cyCloud, sr * 2.5, sr * 0.72, 0, 0, TAU);
      ctx.ellipse(cxCloud + sr * 0.9, cyCloud - sr * 0.32, sr * 1.4, sr * 0.65, 0, 0, TAU);
      ctx.fill();
    }
  }

  // Far & mid watercolor mountain/biome ridges + biome-specific scenery
  drawBiomeLayers(ctx, biome, x, y, W, H, gy, dist, destDef, t, e);

  // Foreground terrain / water deck
  if (sailing) {
    drawOceanWater(ctx, x, y, W, H, gy, capH, destDef, t);
  } else {
    ctx.fillStyle = destDef.ground;
    ctx.fillRect(x, gy, W, H - (gy - y));
    // Soft watercolor path wash
    ctx.fillStyle = alpha('#fff7e6', 0.22);
    ctx.fillRect(x, gy + 2, W, Math.max(4, H * 0.04));
    ctx.fillStyle = alpha(shade(destDef.ground, 0.22), 0.32);
    for (let i = 0; i < 12; i++) {
      const px = x + (((i * 49 - dist) % W) + W) % W;
      ctx.fillRect(px, gy + 5 + (i % 3) * 4, 7, 1.8);
    }
  }

  const s = clamp(H * (wide ? 0.19 : 0.16), 12, 42);
  const partyCenter = x + W * (inCombat ? (wide ? 0.28 : 0.30) : (wide ? 0.40 : 0.42));
  const bossX = x + W * (wide ? 0.74 : 0.72);
  const npcX = x + W * (wide ? 0.68 : 0.66);

  // Stage prop / NPC / Discovery shrine
  const deckY = sailing ? gy + Math.sin(t * 1.6) * 2.5 - s * 0.32 : gy;
  const npcY = sailing ? gy + Math.cos(t * 1.5 + 1) * 2.2 - s * 0.14 : gy;
  drawStageSubject(ctx, kind, st, e, destDef, npcX, bossX, npcY, gy, s, t, sailing);

  // Sailing Caravel Hull under party during Ocean biome!
  if (sailing) drawShipBack(ctx, partyCenter, deckY, s, t);

  // Draw the 3 distinctive adventurers with live outfits, hats, weapons & animation
  const heroesPos = [];
  for (let i = 0; i < 3; i++) {
    const hData = AState.party[i];
    const pDef = HERO_DEFS[i];
    const offX = (1 - i) * s * 1.08;
    const lunge = e.heroFlash[i] > 0.2 ? Math.sin((1 - e.heroFlash[i]) * Math.PI) * s * 0.55 : 0;
    const bounce = kind === 'discovery' ? Math.abs(Math.sin(t * 4.5 + i)) * s * 0.38
      : moving && !sailing ? Math.abs(Math.sin(t * 7 + i * 1.4)) * s * 0.12 : 0;
    const px = partyCenter + offX + lunge;
    const py = deckY + (isCamp ? s * 0.18 : 0) - bounce;
    heroesPos.push({ x: px, y: py });
    drawHero(ctx, px, py, s * (isCamp ? 0.88 : 1), pDef, hData, {
      moving: moving && !sailing,
      sit: isCamp,
      cast: e.heroFlash[i] > 0,
      shielded: i === 0 && (inCombat || e.aidFlash > 0),
    }, t);
  }
  if (sailing) drawShipFront(ctx, partyCenter, deckY, s, t);

  // Active combat foes or Named Boss
  if (kind === 'skirmish' && e.boss.foesHp > 0) {
    drawSkirmishFoes(ctx, bossX, deckY, s, e, destDef, t);
  } else if (kind === 'boss') {
    drawBoss(ctx, bossX, deckY, s, e, destDef, t);
  }

  // Handcrafted watercolor magic/combat VFX & Aid beam
  drawCombatVfx(ctx, e, heroesPos, bossX, deckY, s, x, y, W, H);

  // Foreground silhouettes brushing past bottom edge (non-sailing)
  if (!sailing) fore(ctx, x, W, y + H - capH, dist, e.dest, s);

  // Warm dusk/night camp atmospheric tint + fire glow
  if (isCamp || (dl < 0.55 && !sailing)) {
    ctx.fillStyle = alpha('#342848', isCamp ? 0.26 : (0.55 - dl) * 0.4);
    ctx.fillRect(x, y, W, H);
    if (isCamp) A.drawGlow(ctx, npcX - s * 0.7, gy - s * 0.4, s * 3.8, PAL.emberHot, 0.55);
  }

  // Cold-press watercolor paper finish over the living scene
  keyGrade(ctx, R.x, R.y, R.w, R.h);
  if (!paintScene(ctx, R.x, R.y, R.w, R.h)) drawPaperOverlay(ctx, R.x + R.w, R.y + R.h, 0.11);

  // Interactive HUD overlays (Speech bubble -> Boss HP / Choice Pills -> Caption -> Top Buttons)
  // Floating combat numbers are text, so they sit above the painted scene and stay crisp.
  drawFloatingNumbers(ctx, M, e, heroesPos[1], bossX, deckY, s);
  if (e.bubble) drawSpeechBubble(ctx, e.bubble, heroesPos, npcX, deckY, s, x, y, W, capH, H);
  if (inCombat) drawCombatBar(ctx, M, e, kind);
  if (kind === 'choice' && e.choice?.picked == null) drawChoicePills(ctx, M, e, st);

  drawCaptionStrip(ctx, M, e, cur);
  drawTopControls(ctx, M, AState, e);
}

// ------------------------------------------------------------------ watercolor biomes
function drawBiomeLayers(ctx, biome, x, y, W, H, gy, dist, def, t, e) {
  if (biome === 'ocean') {
    // Distant islands + lighthouse
    drawHills(ctx, x, W, gy - H * 0.14, H * 0.24, def.far, dist * 0.15, 0.9, biome);
    const ix = x + (((W * 0.72 - dist * 0.18) % (W + 100)) + W + 100) % (W + 100) - 50;
    ctx.fillStyle = mixHex(def.mid, '#d8d2c6', 0.35);
    ctx.beginPath(); ctx.ellipse(ix, gy, W * 0.12, H * 0.08, 0, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = '#f5ede0'; ctx.fillRect(ix - 3, gy - H * 0.17, 6, H * 0.14);
    ctx.fillStyle = PAL.coral; ctx.fillRect(ix - 4, gy - H * 0.19, 8, 4);
    A.drawGlow(ctx, ix, gy - H * 0.18, 16, PAL.gold, 0.45 + 0.25 * Math.sin(t * 2));
    return;
  }
  if (biome === 'lostCiv') {
    drawHills(ctx, x, W, gy - H * 0.16, H * 0.26, def.far, dist * 0.1, 1.0, biome);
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

  drawHills(ctx, x, W, gy - H * 0.18, H * 0.30, def.far, dist * 0.12, 0.9, biome);
  drawHills(ctx, x, W, gy - H * 0.05, H * 0.20, def.mid, dist * 0.32, 1.6, biome);

  if (biome === 'village') {
    for (let i = 0; i < 3; i++) {
      const hx = x + (((i * (W * 0.36) + 34 - dist * 0.55) % (W + 90)) + W + 90) % (W + 90) - 45;
      const hh = H * 0.14, hw = hh * 1.25;
      ctx.fillStyle = '#f3e7d5'; ctx.fillRect(hx, gy - hh, hw, hh);
      ctx.fillStyle = i % 2 ? PAL.coral : PAL.teal;
      ctx.beginPath(); ctx.moveTo(hx - 4, gy - hh); ctx.lineTo(hx + hw / 2, gy - hh * 1.65); ctx.lineTo(hx + hw + 4, gy - hh); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8d288'; ctx.fillRect(hx + hw * 0.35, gy - hh * 0.6, hw * 0.3, hh * 0.3);
    }
  } else if (biome === 'forest') {
    for (let i = 0; i < 6; i++) {
      const tx = x + (((i * (W * 0.22) + 20 - dist * 0.5) % (W + 80)) + W + 80) % (W + 80) - 40;
      const th = H * (0.20 + (i % 3) * 0.05);
      ctx.fillStyle = alpha('#6e5547', 0.65); ctx.fillRect(tx - 2.5, gy - th * 0.7, 5, th * 0.7);
      ctx.fillStyle = alpha(i % 2 ? def.mid : '#8bb38e', 0.78);
      ctx.beginPath(); ctx.arc(tx, gy - th * 0.78, th * 0.36, 0, TAU); ctx.fill();
    }
  } else if (biome === 'desert') {
    // Sandstone obelisks & date palms
    for (let i = 0; i < 3; i++) {
      const ox = x + (((i * (W * 0.38) + 40 - dist * 0.45) % (W + 80)) + W + 80) % (W + 80) - 40;
      if (i % 2 === 0) {
        ctx.fillStyle = '#b98856';
        ctx.beginPath(); ctx.moveTo(ox - 5, gy); ctx.lineTo(ox - 2, gy - H * 0.22); ctx.lineTo(ox + 2, gy - H * 0.22); ctx.lineTo(ox + 5, gy); ctx.closePath(); ctx.fill();
      } else {
        ctx.strokeStyle = '#7e5a40'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ox, gy); ctx.quadraticCurveTo(ox + 5, gy - H * 0.14, ox + 2, gy - H * 0.24); ctx.stroke();
        ctx.fillStyle = '#6e9a6b';
        for (let a = -1; a <= 1; a++) { ctx.beginPath(); ctx.ellipse(ox + 2 + a * 8, gy - H * 0.24, 9, 3, a * 0.4, 0, TAU); ctx.fill(); }
      }
    }
  } else if (biome === 'cavern') {
    // Hanging stalactites & crystal clusters
    ctx.fillStyle = alpha('#473b56', 0.9);
    ctx.fillRect(x, y, W, H * 0.14);
    for (let i = 0; i < 7; i++) {
      const cx = x + (i / 6) * W;
      ctx.beginPath(); ctx.moveTo(cx - 10, y + H * 0.13); ctx.lineTo(cx, y + H * (0.2 + (i % 2) * 0.08)); ctx.lineTo(cx + 10, y + H * 0.13); ctx.fill();
    }
    for (let i = 0; i < 4; i++) {
      const gx = x + (((i * (W * 0.28) + 30 - dist * 0.5) % (W + 60)) + W + 60) % (W + 60) - 30;
      const ch = H * 0.14;
      ctx.fillStyle = i % 2 ? '#8be8e5' : '#bea3e8';
      ctx.beginPath(); ctx.moveTo(gx - 5, gy); ctx.lineTo(gx, gy - ch); ctx.lineTo(gx + 5, gy); ctx.fill();
    }
  } else if (biome === 'forbidden') {
    // Crimson mist & floating ember lanterns
    for (let i = 0; i < 5; i++) {
      const lx = x + ((i * 0.22 + 0.1) * W);
      const ly = gy - H * (0.24 + (i % 2) * 0.1) + Math.sin(t * 1.4 + i) * 3;
      A.drawGlow(ctx, lx, ly, 16, '#f2957b', 0.45);
      ctx.fillStyle = '#f6b384'; ctx.fillRect(lx - 2.5, ly - 4, 5, 7);
    }
  } else if (biome === 'ruins') {
    for (let i = 0; i < 3; i++) {
      const rx = x + (((i * (W * 0.36) + 28 - dist * 0.52) % (W + 80)) + W + 80) % (W + 80) - 40;
      ctx.fillStyle = alpha('#c9c0ba', 0.78);
      ctx.fillRect(rx, gy - H * 0.20, 6, H * 0.20);
      ctx.fillRect(rx + 18, gy - H * 0.14, 6, H * 0.14);
      ctx.fillRect(rx - 2, gy - H * 0.22, 24, 5);
    }
  }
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

function drawOceanWater(ctx, x, y, W, H, gy, capH, def, t) {
  const g = ctx.createLinearGradient(0, gy - 8, 0, y + H);
  g.addColorStop(0, def.water); g.addColorStop(1, shade(def.water, 0.35));
  ctx.fillStyle = g;
  ctx.fillRect(x, gy - 6, W, H - (gy - 6 - y));
  // Soft undulating wave crests
  for (let row = 0; row < 3; row++) {
    const wy = gy + row * 12;
    ctx.strokeStyle = alpha('#eefbff', 0.42 - row * 0.1);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let ix = 0; ix <= W; ix += 14) {
      const yy = wy + Math.sin(ix * 0.06 + t * 2.2 + row * 1.4) * 2.5;
      if (ix === 0) ctx.moveTo(x + ix, yy); else ctx.lineTo(x + ix, yy);
    }
    ctx.stroke();
  }
}

function drawShipBack(ctx, cx, deckY, s, t) {
  ctx.save();
  ctx.translate(cx, deckY);
  // Mast & billowing cream sail
  ctx.strokeStyle = '#6f503c'; ctx.lineWidth = Math.max(2, s * 0.14);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 2.5); ctx.stroke();
  ctx.fillStyle = '#faf1e1';
  ctx.beginPath();
  ctx.moveTo(0, -s * 2.35);
  ctx.quadraticCurveTo(s * 1.35 + Math.sin(t * 2) * 2, -s * 1.5, 0, -s * 0.65);
  ctx.lineTo(-s * 0.9, -s * 1.4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.25); ctx.lineWidth = 1; ctx.stroke();
  // Coral pennant
  ctx.fillStyle = PAL.coral;
  ctx.beginPath(); ctx.moveTo(0, -s * 2.5); ctx.lineTo(s * 0.65, -s * 2.38 + Math.sin(t * 4) * 1.5); ctx.lineTo(0, -s * 2.22); ctx.fill();
  ctx.restore();
}

function drawShipFront(ctx, cx, deckY, s, t) {
  ctx.save();
  ctx.translate(cx, deckY);
  ctx.fillStyle = '#8d6247';
  ctx.beginPath();
  ctx.moveTo(-s * 2.3, -s * 0.15);
  ctx.lineTo(s * 2.5, -s * 0.22);
  ctx.lineTo(s * 1.85, s * 0.68);
  ctx.lineTo(-s * 1.7, s * 0.68);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5c3f2e'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#d9b575'; ctx.fillRect(-s * 1.8, 0, s * 3.7, Math.max(2, s * 0.1));
  // Foam wake
  ctx.strokeStyle = alpha('#ffffff', 0.65); ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-s * 2.1, s * 0.72);
  ctx.quadraticCurveTo(0, s * 0.85 + Math.sin(t * 3) * 2, s * 2.2, s * 0.72);
  ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ Stage NPCs, Props & Bosses
function drawStageSubject(ctx, kind, st, e, destDef, npcX, bossX, npcY, gy, s, t, sailing) {
  if (kind === 'camp') {
    const fx = npcX - s * 0.7;
    ctx.fillStyle = PAL.wood2; ctx.fillRect(fx - s * 0.45, gy - s * 0.12, s * 0.9, s * 0.12);
    for (const [c, r] of [[PAL.ember, 0.42], [PAL.emberHot, 0.28]]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(fx - s * r, gy - s * 0.1);
      ctx.quadraticCurveTo(fx + Math.sin(t * 8) * s * 0.08, gy - s * (r * 2.5), fx + s * r, gy - s * 0.1);
      ctx.fill();
    }
    // Soup kettle hanging over fire
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(fx - s * 0.45, gy); ctx.lineTo(fx, gy - s * 1.25); ctx.lineTo(fx + s * 0.45, gy); ctx.stroke();
    ctx.fillStyle = '#4e4554'; ctx.beginPath(); ctx.arc(fx, gy - s * 0.62, s * 0.22, 0, TAU); ctx.fill();
    // Tent
    ctx.fillStyle = PAL.coral;
    ctx.beginPath(); ctx.moveTo(npcX + s * 0.4, gy); ctx.lineTo(npcX + s * 1.15, gy - s * 1.2); ctx.lineTo(npcX + s * 1.9, gy); ctx.closePath(); ctx.fill();
  } else if (kind === 'choice') {
    drawNpc(ctx, st.evId, npcX, npcY, s, t, sailing);
  } else if (kind === 'wonder') {
    // Festive shrine / friendly merchant cart blessing
    A.drawGlow(ctx, npcX, npcY - s * 0.9, s * 2.5, PAL.gold, 0.45);
    drawNpc(ctx, e.choice?.evId || 'merchant', npcX, npcY, s, t, sailing);
  } else if (kind === 'discovery') {
    const tx = bossX;
    A.drawGlow(ctx, tx, gy - s * 0.9, s * 3.4, PAL.gold, 0.72);
    // Ancient treasure pedestal + glowing artifact
    ctx.fillStyle = PAL.stone; ctx.fillRect(tx - s * 0.65, gy - s * 0.55, s * 1.3, s * 0.55);
    ctx.fillStyle = PAL.gold; ctx.fillRect(tx - s * 0.72, gy - s * 0.65, s * 1.44, s * 0.12);
    const bob = Math.sin(t * 3) * s * 0.14;
    ctx.fillStyle = PAL.core;
    ctx.beginPath(); ctx.moveTo(tx, gy - s * 1.65 + bob); ctx.lineTo(tx + s * 0.34, gy - s * 1.2 + bob); ctx.lineTo(tx, gy - s * 0.75 + bob); ctx.lineTo(tx - s * 0.34, gy - s * 1.2 + bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 1.5; ctx.stroke();
  }
}

function drawNpc(ctx, evId, nx, gy, s, t, sailing) {
  const bob = Math.sin(t * 2.5) * s * 0.05;
  if (evId === 'fox') {
    // Blossom spirit fox
    ctx.fillStyle = '#fff5ee';
    ctx.beginPath(); ctx.ellipse(nx, gy - s * 0.35 + bob, s * 0.42, s * 0.28, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(nx - s * 0.25, gy - s * 0.65 + bob, s * 0.24, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e890a4';
    ctx.beginPath(); ctx.moveTo(nx - s * 0.36, gy - s * 0.8); ctx.lineTo(nx - s * 0.26, gy - s * 1.08); ctx.lineTo(nx - s * 0.15, gy - s * 0.84); ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = alpha('#f4bac6', 0.85);
      ctx.beginPath(); ctx.ellipse(nx + s * (0.35 + i * 0.14), gy - s * (0.45 + i * 0.12) + Math.sin(t * 3 + i) * 2, s * 0.28, s * 0.14, -0.5 + i * 0.3, 0, TAU); ctx.fill();
    }
    return;
  }
  if (evId === 'monolith') {
    A.drawGlow(ctx, nx, gy - s * 1.2, s * 2.6, '#90ebe8', 0.55);
    ctx.fillStyle = '#c8c4cf';
    ctx.beginPath(); ctx.moveTo(nx - s * 0.35, gy); ctx.lineTo(nx - s * 0.22, gy - s * 1.9); ctx.lineTo(nx + s * 0.22, gy - s * 1.9); ctx.lineTo(nx + s * 0.35, gy); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(nx, gy - s * 1.15 + bob, s * 0.42, 0, TAU); ctx.stroke();
    return;
  }
  // Friendly merchant/pirate/traveler NPC figure
  const col = evId === 'pirate' ? PAL.coral : evId === 'oasis' ? '#d98f54' : evId === 'shrine' ? '#6a5678' : PAL.sage;
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.roundRect(nx - s * 0.24, gy - s * 0.92, s * 0.48, s * 0.65, 3); ctx.fill();
  ctx.fillStyle = PAL.skin2;
  ctx.beginPath(); ctx.arc(nx, gy - s * 1.12, s * 0.22, 0, TAU); ctx.fill();
  ctx.fillStyle = evId === 'pirate' ? '#3d3042' : '#d6b26f';
  ctx.beginPath(); ctx.ellipse(nx, gy - s * 1.30, s * 0.36, s * 0.1, 0, 0, TAU); ctx.fill();
  if (evId === 'merchant' || evId === 'oasis') {
    ctx.fillStyle = '#9c6e4b'; ctx.fillRect(nx + s * 0.34, gy - s * 0.62, s * 0.78, s * 0.6);
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(nx + s * 0.72, gy - s * 0.76, s * 0.14, 0, TAU); ctx.fill();
  }
  // Put a small wooden skiff/dinghy under ocean NPCs & stalls so nothing floats on the sea
  if (sailing) {
    ctx.fillStyle = '#7e553d';
    ctx.beginPath();
    ctx.moveTo(nx - s * 0.85, gy - s * 0.08);
    ctx.lineTo(nx + s * 1.35, gy - s * 0.08);
    ctx.lineTo(nx + s * 1.05, gy + s * 0.38);
    ctx.lineTo(nx - s * 0.55, gy + s * 0.38);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#573a29'; ctx.lineWidth = 1.2; ctx.stroke();
    if (evId === 'pirate') {
      ctx.fillStyle = PAL.coral;
      ctx.beginPath(); ctx.moveTo(nx + s * 0.75, gy - s * 0.08); ctx.lineTo(nx + s * 0.75, gy - s * 1.45); ctx.lineTo(nx + s * 1.25, gy - s * 0.85); ctx.closePath(); ctx.fill();
    }
  }
}

// ------------------------------------------------------------------ Party Characters (Customizable!)
function drawHero(ctx, px, py, s, pDef, hData, st, t) {
  const out = ADV_OUTFITS[hData?.outfit] || ADV_OUTFITS.meadow;
  const hat = hData?.hat || 'plume';
  const step = st.moving ? Math.sin(t * 11 + pDef.id.length) : 0;
  ctx.save();
  ctx.translate(px, py);

  // Soft shadow
  ctx.fillStyle = alpha('#3b2e45', 0.18);
  ctx.beginPath(); ctx.ellipse(0, 1, s * 0.4, s * 0.11, 0, 0, TAU); ctx.fill();

  // Legs
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = Math.max(1.4, s * 0.12);
  ctx.beginPath();
  ctx.moveTo(-s * 0.12, -s * 0.32); ctx.lineTo(-s * 0.12 + step * s * 0.16, 0);
  ctx.moveTo(s * 0.12, -s * 0.32); ctx.lineTo(s * 0.12 - step * s * 0.16, 0);
  ctx.stroke();

  // Cloak / Tunic in chosen outfit colors
  ctx.fillStyle = out.c1;
  ctx.beginPath();
  ctx.moveTo(-s * 0.24, -s * 0.9);
  ctx.lineTo(s * 0.24, -s * 0.9);
  ctx.lineTo(s * 0.30, -s * 0.25);
  ctx.lineTo(-s * 0.30, -s * 0.25);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.55); ctx.lineWidth = 1; ctx.stroke();

  // Accent scarf / sash
  ctx.fillStyle = out.accent;
  ctx.fillRect(-s * 0.22, -s * 0.9, s * 0.44, s * 0.14);

  // Head
  const hy = -s * 1.12;
  ctx.fillStyle = pDef.skin;
  ctx.beginPath(); ctx.arc(0, hy, s * 0.22, 0, TAU); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.45); ctx.stroke();
  // Hair & eyes
  ctx.fillStyle = pDef.hair;
  ctx.beginPath(); ctx.arc(-s * 0.04, hy - s * 0.06, s * 0.21, Math.PI * 0.9, TAU + 0.2); ctx.fill();
  ctx.fillStyle = PAL.ink;
  ctx.beginPath(); ctx.arc(s * 0.09, hy, Math.max(1, s * 0.03), 0, TAU); ctx.fill();

  // Customizable Headgear
  if (hat === 'wizard') {
    ctx.fillStyle = mixHex(out.c1, '#584a75', 0.45);
    ctx.beginPath(); ctx.ellipse(0, hy - s * 0.16, s * 0.36, s * 0.08, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s * 0.2, hy - s * 0.17); ctx.lineTo(-s * 0.04, hy - s * 0.58); ctx.lineTo(s * 0.18, hy - s * 0.17); ctx.closePath(); ctx.fill();
  } else if (hat === 'straw') {
    ctx.fillStyle = '#e8cf86';
    ctx.beginPath(); ctx.ellipse(0, hy - s * 0.17, s * 0.38, s * 0.09, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.coral;
    ctx.fillRect(-s * 0.18, hy - s * 0.26, s * 0.36, s * 0.08);
  } else if (hat === 'plume') {
    ctx.fillStyle = out.accent;
    ctx.beginPath(); ctx.ellipse(-s * 0.08, hy - s * 0.28, s * 0.22, s * 0.09, -0.5, 0, TAU); ctx.fill();
  } else if (hat === 'hood') {
    ctx.fillStyle = shade(out.c1, 0.18);
    ctx.beginPath(); ctx.arc(-s * 0.03, hy, s * 0.25, Math.PI * 0.55, Math.PI * 1.85); ctx.fill();
  } else if (hat === 'crown') {
    ctx.fillStyle = PAL.gold;
    ctx.beginPath(); ctx.moveTo(-s * 0.18, hy - s * 0.17); ctx.lineTo(-s * 0.14, hy - s * 0.36); ctx.lineTo(0, hy - s * 0.24); ctx.lineTo(s * 0.14, hy - s * 0.36); ctx.lineTo(s * 0.18, hy - s * 0.17); ctx.closePath(); ctx.fill();
  }

  // Distinct signature weapons & casting stance
  const armRot = st.cast ? -0.9 : Math.sin(t * 5 + pDef.id.length) * 0.12;
  ctx.save();
  ctx.translate(s * 0.2, -s * 0.72);
  ctx.rotate(armRot);
  if (pDef.weapon === 'sword') {
    ctx.fillStyle = '#f5ecd9'; ctx.fillRect(0, -s * 0.55, s * 0.1, s * 0.55);
    ctx.fillStyle = PAL.gold; ctx.fillRect(-s * 0.08, -s * 0.08, s * 0.26, s * 0.08);
    if (st.shielded) {
      ctx.fillStyle = out.accent;
      ctx.beginPath(); ctx.ellipse(-s * 0.42, s * 0.1, s * 0.16, s * 0.24, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = PAL.cream; ctx.lineWidth = 1.2; ctx.stroke();
    }
  } else if (pDef.weapon === 'staff') {
    ctx.strokeStyle = '#7b5844'; ctx.lineWidth = Math.max(1.5, s * 0.09);
    ctx.beginPath(); ctx.moveTo(0, s * 0.25); ctx.lineTo(s * 0.06, -s * 0.65); ctx.stroke();
    ctx.fillStyle = PAL.core; ctx.beginPath(); ctx.arc(s * 0.06, -s * 0.72, s * 0.12, 0, TAU); ctx.fill();
    A.drawGlow(ctx, s * 0.06, -s * 0.72, s * 0.45, PAL.core, 0.55);
  } else {
    ctx.strokeStyle = '#8b5e3f'; ctx.lineWidth = Math.max(1.5, s * 0.08);
    ctx.beginPath(); ctx.arc(s * 0.08, 0, s * 0.36, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// ------------------------------------------------------------------ Bosses & Foes
function drawSkirmishFoes(ctx, bx, gy, s, e, def, t) {
  for (let i = 0; i < 2; i++) {
    const fx = bx + (i - 0.3) * s * 1.1 + Math.sin(t * 3 + i * 2) * 3;
    const bob = Math.abs(Math.sin(t * 4.5 + i)) * s * 0.25;
    ctx.fillStyle = e.boss.hitFlash > 0.4 ? '#fff6e8' : def.boss.col;
    ctx.beginPath(); ctx.ellipse(fx, gy - s * 0.42 - bob, s * 0.42, s * 0.34, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = alpha(PAL.ink, 0.5); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#ffe29c';
    ctx.beginPath(); ctx.arc(fx - s * 0.15, gy - s * 0.46 - bob, s * 0.06, 0, TAU); ctx.fill();
  }
}

function drawBoss(ctx, bx, gy, s, e, def, t) {
  const b = e.boss;
  if (b.defeated) {
    // Boss bows peacefully in mist after defeat
    ctx.globalAlpha = 0.5;
  }
  const flash = b.hitFlash > 0.35;
  const tele = b.telegraph > 0;
  const bob = Math.sin(t * 2.2) * s * 0.12;
  const bodyCol = flash ? '#fff6e5' : def.boss.col;
  const bs = s * 1.55;

  ctx.save();
  ctx.translate(bx, gy - bs * 0.8 + bob);
  A.drawGlow(ctx, 0, 0, bs * 2.2, tele ? PAL.coral : def.boss.glow, tele ? 0.8 : 0.45);

  const k = b.kind;
  if (k === 'leviathan') {
    // Sea serpent coils emerging from wave spray with coral dorsal fins
    ctx.fillStyle = alpha('#eefbff', 0.72);
    ctx.beginPath(); ctx.ellipse(0, bs * 0.62, bs * 0.9, bs * 0.18, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = bodyCol;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-i * bs * 0.26 + Math.sin(t * 2.5 + i) * 3, bs * 0.42 - i * bs * 0.22, bs * (0.34 - i * 0.04), 0, TAU);
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(-bs * 0.36, -bs * 0.35, bs * 0.28, 0, TAU); ctx.fill();
    ctx.fillStyle = def.boss.glow;
    ctx.beginPath(); ctx.moveTo(-bs * 0.28, -bs * 0.56); ctx.lineTo(-bs * 0.05, -bs * 0.92); ctx.lineTo(-bs * 0.1, -bs * 0.48); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-bs * 0.05, -bs * 0.18); ctx.lineTo(bs * 0.22, -bs * 0.52); ctx.lineTo(bs * 0.14, -bs * 0.08); ctx.fill();
  } else if (k === 'stag') {
    // Graceful antlered woodland guardian anchored on slender legs
    ctx.strokeStyle = shade(bodyCol, 0.28); ctx.lineWidth = Math.max(2, bs * 0.09);
    for (const lx of [-bs * 0.34, -bs * 0.16, bs * 0.18, bs * 0.36]) {
      ctx.beginPath(); ctx.moveTo(lx, bs * 0.22); ctx.lineTo(lx, bs * 0.78); ctx.stroke();
    }
    ctx.fillStyle = bodyCol;
    ctx.beginPath(); ctx.ellipse(0, bs * 0.06, bs * 0.54, bs * 0.34, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-bs * 0.36, -bs * 0.36, bs * 0.24, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#6f4e3d'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-bs * 0.38, -bs * 0.56); ctx.lineTo(-bs * 0.62, -bs * 1.04); ctx.moveTo(-bs * 0.34, -bs * 0.56); ctx.lineTo(-bs * 0.14, -bs * 1.04); ctx.stroke();
    ctx.fillStyle = PAL.blossom || '#f2b8c6';
    ctx.beginPath(); ctx.arc(-bs * 0.62, -bs * 1.04, bs * 0.11, 0, TAU); ctx.arc(-bs * 0.14, -bs * 1.04, bs * 0.11, 0, TAU); ctx.arc(-bs * 0.38, -bs * 0.85, bs * 0.08, 0, TAU); ctx.fill();
  } else if (k === 'sphinx' || k === 'griffin') {
    // Winged guardian silhouette
    ctx.fillStyle = bodyCol;
    ctx.beginPath(); ctx.ellipse(bs * 0.25, -bs * 0.25, bs * 0.55, bs * 0.24, -0.45, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, bs * 0.1, bs * 0.56, bs * 0.42, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-bs * 0.35, -bs * 0.28, bs * 0.28, 0, TAU); ctx.fill();
  } else if (k === 'archon' || k === 'golem') {
    // Floating geometric crystal/celestial guardian with orbiting shards & halo
    ctx.fillStyle = bodyCol;
    ctx.beginPath(); ctx.moveTo(0, -bs * 0.72); ctx.lineTo(bs * 0.48, 0); ctx.lineTo(0, bs * 0.60); ctx.lineTo(-bs * 0.48, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha(def.boss.glow, 0.9); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, bs * 0.78, bs * 0.22, t * 0.7, 0, TAU); ctx.stroke();
    ctx.fillStyle = def.boss.glow;
    for (const sx of [-bs * 0.65, bs * 0.65]) {
      ctx.beginPath(); ctx.arc(sx, Math.sin(t * 2.5 + sx) * bs * 0.2, bs * 0.11, 0, TAU); ctx.fill();
    }
  } else {
    // Sentinel / Eclipse armored guardian
    ctx.fillStyle = bodyCol;
    ctx.beginPath(); ctx.roundRect(-bs * 0.42, -bs * 0.55, bs * 0.84, bs * 1.05, 8); ctx.fill();
    ctx.strokeStyle = def.boss.glow; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(-bs * 0.12, -bs * 0.68, bs * 0.24, 0, TAU); ctx.fill();
  }

  // Glowing guardian eyes
  ctx.fillStyle = tele ? '#ff9d7e' : def.boss.glow;
  ctx.beginPath(); ctx.arc(-bs * 0.25, -bs * 0.25, Math.max(2, bs * 0.08), 0, TAU); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ VFX & Floating Text
function drawCombatVfx(ctx, e, heroesPos, bossX, gy, s, px, py, W, H) {
  if (!Array.isArray(e.fx)) return;
  for (const fx of e.fx) {
    const u = clamp(fx.t / fx.life);
    const fade = 1 - u;
    if (fx.kind === 'aidBeam') {
      const targetX = heroesPos[1]?.x || (px + W * 0.35);
      const gr = ctx.createLinearGradient(targetX - s * 2, py, targetX + s * 2, gy);
      gr.addColorStop(0, alpha(PAL.gold, 0));
      gr.addColorStop(0.5, alpha('#fff0aa', 0.45 * fade));
      gr.addColorStop(1, alpha(PAL.gold, 0));
      ctx.fillStyle = gr;
      ctx.fillRect(targetX - s * 2.2, py, s * 4.4, gy - py);
    } else if (fx.kind === 'slash') {
      ctx.save();
      ctx.strokeStyle = alpha(fx.col, 0.9 * fade);
      ctx.lineWidth = fx.emp ? 5 : 3;
      ctx.beginPath();
      ctx.arc(bossX - s * 0.2, gy - s * 0.9, s * (0.9 + u * 0.9), -Math.PI * 0.7, Math.PI * 0.35);
      ctx.stroke();
      ctx.restore();
    } else if (fx.kind === 'comet') {
      const from = heroesPos[fx.fromIdx || 1] || { x: px + W * 0.3, y: gy };
      const cx = lerp(from.x, bossX, u), cy = lerp(from.y - s, gy - s * 0.9, u) - Math.sin(u * Math.PI) * s * 1.2;
      A.drawGlow(ctx, cx, cy, s * 1.5, fx.col, 0.75 * fade);
      ctx.fillStyle = alpha('#ffffff', 0.9 * fade);
      ctx.beginPath(); ctx.arc(cx, cy, fx.emp ? 6 : 4, 0, TAU); ctx.fill();
    } else if (fx.kind === 'volley') {
      const from = heroesPos[fx.fromIdx || 2] || { x: px + W * 0.25, y: gy };
      ctx.strokeStyle = alpha(fx.col, 0.9 * fade); ctx.lineWidth = 2;
      for (let a = -1; a <= 1; a++) {
        const ax = lerp(from.x, bossX, u), ay = from.y - s * 0.8 + a * 6 - Math.sin(u * Math.PI) * s * 0.5;
        ctx.beginPath(); ctx.moveTo(ax - 10, ay); ctx.lineTo(ax + 6, ay); ctx.stroke();
      }
    } else if (fx.kind === 'shockwave' || fx.kind === 'mend') {
      const cx = fx.kind === 'mend' ? (heroesPos[1]?.x || px + W * 0.3) : bossX - s * 0.5;
      ctx.strokeStyle = alpha(fx.col, 0.75 * fade); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cx, gy - s * 0.6, s * (0.4 + u * 2.2), 0, TAU); ctx.stroke();
    } else if (fx.kind === 'spark') {
      const ang = (fx.idx / (fx.n || 8)) * TAU + u * 2;
      const sx = bossX + Math.cos(ang) * s * (0.4 + u * 1.5);
      const sy = gy - s * 0.9 - u * s * 1.2 + Math.sin(ang) * s * 0.4;
      ctx.fillStyle = alpha(fx.col, fade);
      ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, TAU); ctx.fill();
    }
  }
}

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

function drawSpeechBubble(ctx, bub, heroesPos, npcX, gy, s, x, y, W, capH, H) {
  const txt = resolveBubbleText(bub);
  if (!txt) return;
  const a = Math.min(1, bub.t * 5, (bub.life - bub.t) * 3);
  if (a <= 0.02) return;
  const fs = W < 230 ? 10 : 11;
  ctx.font = `600 ${fs}px "Segoe UI", "Leelawadee UI", sans-serif`;
  const maxW = Math.min(W - 22, 230);
  const lines = wrapLines(ctx, txt, maxW - 16).slice(0, 3);
  if (!lines.length) return;
  const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18;
  const bh = lines.length * (fs + 3) + 10;
  const anchor = heroesPos[clamp(bub.who || 0, 0, 2)] || { x: x + W * 0.4, y: gy };
  const bx = clamp(anchor.x, x + bw / 2 + 6, x + W - bw / 2 - 6);
  const by = clamp(anchor.y - s * 1.65 - bh, y + 34, y + H - capH - bh - 34);

  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = alpha(PAL.cream, 0.96);
  ctx.beginPath(); ctx.roundRect(bx - bw / 2, by, bw, bh, 10); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.22); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = PAL.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, bx, by + 5 + i * (fs + 3)));
  ctx.restore();
}

function drawCombatBar(ctx, M, e, kind) {
  const isBoss = kind === 'boss';
  const hp = isBoss ? e.boss.hp : e.boss.foesHp;
  const max = isBoss ? e.boss.maxHp : e.boss.foesMax;
  const ratio = clamp(hp / Math.max(1, max), 0, 1);
  const bw = Math.min(M.W - 24, 210);
  const bx = M.x + (M.W - bw) / 2, by = M.y + 34;
  ctx.fillStyle = alpha(PAL.parchment, 0.94);
  ctx.beginPath(); ctx.roundRect(bx, by, bw, 22, 8); ctx.fill();
  ctx.strokeStyle = alpha(PAL.ink, 0.2); ctx.lineWidth = 1; ctx.stroke();

  const label = isBoss ? tr('adv.boss.' + e.boss.id) : tr('adv.stageKind.skirmish');
  ctx.fillStyle = PAL.ink; ctx.font = '700 10px "Segoe UI", "Leelawadee UI", sans-serif';
  ctx.textBaseline = 'top'; ctx.fillText(label, bx + 8, by + 3, bw - 16);
  ctx.fillStyle = alpha(PAL.ink, 0.14);
  ctx.fillRect(bx + 8, by + 15, bw - 16, 4);
  ctx.fillStyle = isBoss ? PAL.coral : '#c97a63';
  ctx.fillRect(bx + 8, by + 15, (bw - 16) * ratio, 4);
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

function drawCaptionStrip(ctx, M, e, cur) {
  const { x, y, W, H, narrow, capH } = M;
  const st = cur.stage, kind = st.kind;
  let cap = '';
  if (kind === 'travel') cap = tr('adv.cap.travel.' + e.dest, { place: tr('dest.' + e.dest) });
  else if (kind === 'choice') cap = e.choiceOutcome || (e.bubble ? tr('adv.choiceAuto', { s: Math.max(1, Math.ceil(e.choice?.timer || 0)) }) : tr('adv.ev.' + (st.evId || e.choice.evId) + '.q'));
  else if (kind === 'skirmish') cap = tr('adv.cap.skirmish', { hero: tr('adv.hero.aerin.name') });
  else if (kind === 'wonder') cap = tr('adv.cap.wonder');
  else if (kind === 'camp') cap = tr('adv.cap.camp');
  else if (kind === 'boss') cap = e.boss.defeated ? tr('adv.cap.victory', { boss: tr('adv.boss.' + e.boss.id) }) : tr('adv.cap.boss', { boss: tr('adv.boss.' + e.boss.id) });
  else if (kind === 'discovery') cap = tr('adv.cap.discovery', { disc: tr('adv.disc.' + e.discoveryId) });

  ctx.fillStyle = alpha(PAL.parchment, 0.96);
  ctx.fillRect(x, y + H - capH, W, capH);
  ctx.fillStyle = alpha(PAL.ink, 0.08);
  ctx.fillRect(x, y + H - capH, W, 1);
  ctx.fillStyle = PAL.teal;
  ctx.fillRect(x, y + H - 3, W * clamp(e.t / Math.max(1, e.total)), 3);

  const mm = mmss(e);
  ctx.fillStyle = PAL.ink;
  ctx.font = `600 ${narrow ? 10 : 11}px "Segoe UI", "Leelawadee UI", sans-serif`;
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(mm).width + 14;
  const fit = (str, room) => { let c = str; while (c.length > 4 && ctx.measureText(c).width > room) c = c.slice(0, -2); return c === str ? str : c.trimEnd() + '…'; };

  if (narrow) {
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
