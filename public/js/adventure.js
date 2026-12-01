// Living Adventure RPG split-screen stage renderer.
// Renders all 9 watercolor biomes, sailing/walking parties with custom outfits/hats,
// interactive choices, combat & magic VFX, named bosses, NPCs, and party support controls.
import { cam } from './cam.js';
import { S, daylight } from './world.js';
import * as A from './art.js';
import * as A2 from './adv-art.js';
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

    // Tappable party members for charming dialogue reactions: the same layout and camera the scene is drawn with
    if (!cur) return;
    const L = stageLayout(M, st?.kind), cm = cameraFor(M, L, S.exp, cur), s = L.s;
    for (let i = 0; i < 3; i++) {
      const hx = cm.fx + (L.partyCenter + (1 - i) * s * 1.08 - cm.fx) * cm.k;
      const gyz = cm.fy + (L.gy - cm.fy) * cm.k, sz = s * cm.k;
      hit(hx - sz * 0.55, gyz - sz * 1.65, hx + sz * 0.55, gyz + 4, 'adventure', 'hero:' + i, tr('adv.hero.' + HERO_DEFS[i].id + '.name'));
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

// One layout for both drawing and tapping, so what you see is what you can touch.
function stageLayout(M, kind) {
  const { x, y, W, H, narrow, wide, capH } = M;
  const inCombat = kind === 'skirmish' || kind === 'boss';
  const tall = H > W * 1.45;   // a tall docked pane: bring the action up to the middle and make the cast bigger
  const gy = narrow ? y + H - capH - 14 : y + (H - capH) * (tall ? 0.72 : 0.78);
  const s = tall ? clamp(Math.min(H * 0.19, W * 0.15), 12, 54) : clamp(H * (wide ? 0.19 : 0.16), 12, 42);
  return {
    gy, s,
    partyCenter: x + W * (inCombat ? (wide ? 0.28 : 0.30) : (wide ? 0.40 : 0.42)),
    bossX: x + W * (wide ? 0.74 : 0.72),
    npcX: x + W * (wide ? 0.68 : 0.66),
  };
}
const ease = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
// The "camera": each beat of the story frames the action differently, like panels on a comic page.
function cameraFor(M, L, e, cur) {
  const st = cur.stage, kind = st.kind, tS = Math.max(0, (cur.u - st.from) * e.total);
  let k = 1, fx = L.partyCenter, fy = L.gy - L.s;
  const mid = (a, b) => (a + b) / 2;
  if (kind === 'travel') { k = 1 + 0.04 * ease(tS / 9); }
  else if (kind === 'choice') { k = 1 + 0.17 * ease(tS / 2.4); fx = mid(L.partyCenter, L.npcX); }
  else if (kind === 'wonder') { k = 1.1 + 0.04 * ease(tS / 6); fx = mid(L.partyCenter, L.npcX); }
  else if (kind === 'camp') { k = 1.1 + 0.04 * ease(tS / 5); fx = mid(L.partyCenter, L.npcX - L.s * 0.7); fy = L.gy - L.s * 0.6; }
  else if (kind === 'skirmish') { k = 1 + 0.14 * (1 - ease(tS / 1.8)) + 0.025 * Math.max(0, e.boss.hitFlash - 0.5); fx = mid(L.partyCenter, L.bossX); }
  else if (kind === 'boss') {
    const intro = 1 - ease(tS / 2.6);
    k = 1 + 0.15 * intro + 0.03 * Math.max(0, e.boss.hitFlash - 0.5) + (e.boss.telegraph > 0 ? 0.035 : 0) + (e.boss.defeated ? 0.1 : 0);
    fx = e.boss.defeated ? L.bossX : lerp(mid(L.partyCenter, L.bossX), L.bossX, 0.7 * intro); fy = L.gy - L.s * 1.1;
  } else if (kind === 'discovery') { k = 1 + 0.15 * ease(tS / 2.6); fx = mid(L.partyCenter, L.bossX); }
  return { k, fx, fy, tS };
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
  const L = stageLayout(M, kind), { gy, s, partyCenter, bossX, npcX } = L;
  const cm = cameraFor(M, L, e, cur);
  // a little shake sells a hit or a looming strike
  const sh = (e.boss.hitFlash > 0.6 ? 1.6 : 0) + (e.boss.telegraph > 0 ? 1.3 : 0);
  const shx = sh ? Math.sin(t * 61) * sh * (s / 30) : 0, shy = sh ? Math.cos(t * 53) * sh * (s / 40) : 0;
  const Zp = (px, py) => [cm.fx + (px - cm.fx) * cm.k + shx, cm.fy + (py - cm.fy) * cm.k + shy];

  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, W, H); ctx.clip();
  ctx.translate(cm.fx + shx, cm.fy + shy); ctx.scale(cm.k, cm.k); ctx.translate(-cm.fx, -cm.fy);

  const skyGrad = ctx.createLinearGradient(0, y, 0, y + H);
  skyGrad.addColorStop(0, destDef.sky[0]); skyGrad.addColorStop(1, destDef.sky[1]);
  ctx.fillStyle = skyGrad; ctx.fillRect(x - 40, y - 40, W + 80, H + 80);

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
    ctx.fillRect(x - 40, gy, W + 80, H - (gy - y) + 40);
    // a worn path wash with pebbles: the stage the party walks on
    ctx.fillStyle = alpha('#fff7e6', 0.24);
    ctx.beginPath(); ctx.moveTo(x - 40, gy + 1); ctx.lineTo(x + W + 40, gy + 1); ctx.lineTo(x + W + 40, gy + Math.max(7, H * 0.06)); ctx.quadraticCurveTo(x + W * 0.5, gy + Math.max(10, H * 0.085), x - 40, gy + Math.max(7, H * 0.06)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = alpha(shade(destDef.ground, 0.22), 0.34);
    for (let i = 0; i < 14; i++) {
      const px = x + (((i * 49 - dist) % W) + W) % W;
      ctx.beginPath(); ctx.ellipse(px, gy + 5 + (i % 3) * 4, 4 + (i % 3), 1.2, 0, 0, TAU); ctx.fill();
    }
  }

  // light rays behind a discovery or a victory
  const reveal = kind === 'discovery' || (kind === 'boss' && e.boss.defeated);
  if (reveal) A2.speedLines(ctx, bossX, gy - s * 1.1, s * 0.5, Math.max(W, H) * 0.9, 18, '#fff3c0', 0.14 + 0.05 * Math.sin(t * 2), t * 0.1, 0);

  // Stage prop / NPC / Discovery shrine
  const deckY = sailing ? gy + Math.sin(t * 1.6) * 2.5 - s * 0.32 : gy;
  const npcY = sailing ? gy + Math.cos(t * 1.5 + 1) * 2.2 - s * 0.14 : gy;
  drawStageSubject(ctx, kind, st, e, destDef, npcX, bossX, npcY, gy, s, t, sailing);

  // Sailing Caravel Hull under party during Ocean biome!
  if (sailing) drawShipBack(ctx, partyCenter, deckY, s, t);

  // the three adventurers: a hurt recoil when the guardian strikes, a hop for joy, a seat by the fire
  const shock = e.fx.find((f) => f.kind === 'shockwave');
  const hurtU = shock ? Math.max(0, 1 - shock.t / 0.45) : 0;
  const heroesPos = [];
  for (let i = 0; i < 3; i++) {
    const hData = AState.party[i];
    const pDef = HERO_DEFS[i];
    const out = ADV_OUTFITS[hData?.outfit] || ADV_OUTFITS.meadow;
    const offX = (1 - i) * s * 1.08;
    const flash = e.heroFlash[i];
    const lunge = flash > 0.2 ? Math.sin((1 - flash) * Math.PI) * s * 0.55 : 0;
    const bounce = kind === 'discovery' ? Math.abs(Math.sin(t * 4.5 + i)) * s * 0.38
      : moving && !sailing ? Math.abs(Math.sin(t * 7 + i * 1.4)) * s * 0.12 : 0;
    const px = partyCenter + offX + lunge;
    const py = deckY + (isCamp ? s * 0.18 : 0) - bounce;
    heroesPos.push({ x: px, y: py });
    A2.drawHero(ctx, px, py, s * (isCamp ? 0.9 : 1), i, pDef, hData, out, {
      moving: moving && !sailing,
      sit: isCamp,
      cast: flash > 0.15 ? flash : 0,
      shielded: i === 0 && (inCombat || e.aidFlash > 0),
      hurt: inCombat ? hurtU * (i === 0 ? 1 : 0.6) : 0,
      glance: kind === 'choice' || kind === 'wonder' ? 1 : undefined,
    }, t);
  }
  if (sailing) drawShipFront(ctx, partyCenter, deckY, s, t);

  // Active combat foes or Named Boss
  if (kind === 'skirmish' && e.boss.foesHp > 0) {
    drawSkirmishFoes(ctx, bossX, deckY, s, e, e.dest, t);
  } else if (kind === 'boss') {
    drawBoss(ctx, bossX, deckY, s, e, destDef, t);
  }

  // Handcrafted watercolor magic/combat VFX & Aid beam
  A2.drawFxScene(ctx, e, heroesPos, bossX, deckY, s, x, y, W, H);

  // Foreground silhouettes brushing past bottom edge (non-sailing)
  if (!sailing) fore(ctx, x, W, y + H - capH, dist, e.dest, s);

  // Warm dusk/night camp atmospheric tint + fire glow
  if (isCamp || (dl < 0.55 && !sailing)) {
    ctx.fillStyle = alpha('#342848', isCamp ? 0.26 : (0.55 - dl) * 0.4);
    ctx.fillRect(x - 40, y - 40, W + 80, H + 80);
    if (isCamp) A.drawGlow(ctx, npcX - s * 0.7, gy - s * 0.4, s * 3.8, PAL.emberHot, 0.55);
  }
  ctx.restore();

  // Cold-press watercolor paper finish over the living scene
  keyGrade(ctx, R.x, R.y, R.w, R.h);
  if (!paintScene(ctx, R.x, R.y, R.w, R.h)) drawPaperOverlay(ctx, R.x + R.w, R.y + R.h, 0.11);

  // The comic page: the panel's inked border, a soft vignette, a danger flash, then every piece of lettering.
  // All of it is drawn after the painted pass so type stays crisp.
  const zb = Zp(bossX, deckY), zs = s * cm.k;
  const zHeroes = heroesPos.map((h) => { const q = Zp(h.x, h.y); return { x: q[0], y: q[1] }; });
  drawPanelFrame(ctx, M, e, kind, t);
  drawFloatingNumbers(ctx, M, e, zHeroes[1], zb[0], zb[1], zs);
  A2.drawFxText(ctx, e, zb[0], zb[1], zs, M);
  if (kind === 'boss' && e.boss.telegraph > 0 && !e.boss.defeated) {   // "!" over the guardian's head: brace yourselves
    const q = Zp(bossX, gy - s * 3.1), pop = 1 + Math.sin(t * 40) * 0.06;
    A2.impactStar(ctx, q[0], q[1], zs * 0.5 * pop, PAL.coral, 0.2, 0.2);
    ctx.font = `900 ${Math.round(clamp(zs * 0.62, 12, 26))}px "Segoe UI", "Leelawadee UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#3b2e45'; ctx.fillText('!', q[0], q[1] + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  if (e.bubble) drawSpeechBubble(ctx, e.bubble, zHeroes, Zp(npcX, gy)[0], zb[1], zs, x, y, W, capH, H);
  if (inCombat) drawCombatBar(ctx, M, e, kind);
  if (kind === 'choice' && e.choice?.picked == null) drawChoicePills(ctx, M, e, st);
  if (cm.tS > 3.8 || kind === 'travel' || kind === 'choice') A2.drawCutIn(ctx, e, M, AState, ADV_OUTFITS, HERO_DEFS, t);
  drawChapterCard(ctx, M, e, cur, cm.tS, inCombat);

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
  const life = 3.6;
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
  const cw = Math.min(M.W - 20, Math.max(w1, w2) + 26), ch = M.narrow ? 24 : 34;
  const x = M.x + 8 - (1 - slide) * (cw + 16), y = M.y + (inCombat ? 62 : 36) + (M.narrow ? 0 : 2);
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
    // log seats around the fire, a hanging kettle, a patched tent
    ctx.fillStyle = PAL.wood2; ctx.beginPath(); ctx.roundRect(fx - s * 1.15, gy - s * 0.16, s * 0.6, s * 0.16, s * 0.06); ctx.fill(); ctx.beginPath(); ctx.roundRect(fx + s * 0.5, gy - s * 0.16, s * 0.6, s * 0.16, s * 0.06); ctx.fill();
    ctx.fillStyle = PAL.woodDark; ctx.beginPath(); ctx.roundRect(fx - s * 0.45, gy - s * 0.1, s * 0.9, s * 0.1, s * 0.04); ctx.fill();
    for (const [c, r, k] of [[PAL.ember, 0.42, 1], [PAL.emberHot, 0.3, 1.3], ['#fff0b0', 0.16, 1.6]]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(fx - s * r, gy - s * 0.08);
      ctx.quadraticCurveTo(fx - s * r * 0.4 + Math.sin(t * 8 * k) * s * 0.06, gy - s * (r * 1.6), fx + Math.sin(t * 9 * k) * s * 0.08, gy - s * (r * 2.7 + Math.sin(t * 7 + k) * 0.1));
      ctx.quadraticCurveTo(fx + s * r * 0.4, gy - s * (r * 1.4), fx + s * r, gy - s * 0.08);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) { const u = (t * 0.5 + i * 0.2) % 1; ctx.fillStyle = alpha('#ffd27a', 1 - u); ctx.fillRect(fx + Math.sin(i * 7 + t) * s * 0.25 + (u * 6 - 3), gy - s * (0.4 + u * 1.6), 1.6, 1.6); }
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(fx - s * 0.5, gy); ctx.lineTo(fx - s * 0.04, gy - s * 1.25); ctx.moveTo(fx + s * 0.5, gy); ctx.lineTo(fx + s * 0.04, gy - s * 1.25); ctx.moveTo(fx - s * 0.04, gy - s * 1.25); ctx.lineTo(fx + s * 0.04, gy - s * 1.25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx, gy - s * 1.25); ctx.lineTo(fx, gy - s * 0.84); ctx.stroke();
    ctx.fillStyle = '#4e4554'; ctx.beginPath(); ctx.arc(fx, gy - s * 0.68, s * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = alpha('#fff', 0.5); for (let i = 0; i < 3; i++) { const u = (t * 0.4 + i / 3) % 1; ctx.beginPath(); ctx.arc(fx + Math.sin(t * 2 + i) * s * 0.06, gy - s * (0.95 + u * 0.7), s * 0.05 * (1 - u) + 1, 0, TAU); ctx.fill(); }
    ctx.fillStyle = PAL.coral;
    ctx.beginPath(); ctx.moveTo(npcX + s * 0.4, gy); ctx.lineTo(npcX + s * 1.15, gy - s * 1.2); ctx.lineTo(npcX + s * 1.9, gy); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alpha(PAL.ink, 0.5); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.moveTo(npcX + s * 1.15, gy - s * 1.2); ctx.lineTo(npcX + s * 0.95, gy); ctx.lineTo(npcX + s * 1.35, gy); ctx.closePath(); ctx.fill();   // the open flap
    ctx.fillStyle = alpha('#3b2e45', 0.85); ctx.beginPath(); ctx.moveTo(npcX + s * 1.15, gy - s * 0.9); ctx.lineTo(npcX + s * 1.02, gy); ctx.lineTo(npcX + s * 1.28, gy); ctx.closePath(); ctx.fill();
  } else if (kind === 'choice') {
    A2.drawNpc(ctx, st.evId, npcX, npcY, s, t, sailing);
  } else if (kind === 'wonder') {
    // Festive shrine / friendly merchant cart blessing
    A.drawGlow(ctx, npcX, npcY - s * 0.9, s * 2.5, PAL.gold, 0.45);
    A2.drawNpc(ctx, e.choice?.evId || 'merchant', npcX, npcY, s, t, sailing);
    for (let i = 0; i < 6; i++) { const u = (t * 0.3 + i / 6) % 1; A2.impactStar(ctx, npcX + Math.sin(i * 2.3 + t) * s * 1.1, npcY - u * s * 2.2, s * 0.07, '#fff3c0', 0.6); }
  } else if (kind === 'discovery') {
    const tx = bossX;
    A.drawGlow(ctx, tx, gy - s * 0.9, s * 3.4, PAL.gold, 0.72);
    // an ancient pedestal with carved steps, and the glowing find hovering above it
    ctx.fillStyle = PAL.stone; ctx.beginPath(); ctx.roundRect(tx - s * 0.85, gy - s * 0.2, s * 1.7, s * 0.2, s * 0.04); ctx.fill(); ctx.beginPath(); ctx.roundRect(tx - s * 0.65, gy - s * 0.55, s * 1.3, s * 0.36, s * 0.04); ctx.fill();
    ctx.strokeStyle = alpha(PAL.stoneDark, 0.7); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = PAL.gold; ctx.fillRect(tx - s * 0.72, gy - s * 0.66, s * 1.44, s * 0.12);
    ctx.fillStyle = PAL.stone2; for (const k of [-0.4, 0, 0.4]) ctx.fillRect(tx + k * s - s * 0.04, gy - s * 0.5, s * 0.08, s * 0.28);
    const bob = Math.sin(t * 3) * s * 0.14;
    ctx.save(); ctx.translate(tx, gy - s * 1.25 + bob); ctx.rotate(Math.sin(t * 1.5) * 0.1);
    ctx.fillStyle = PAL.core;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.45); ctx.lineTo(s * 0.34, 0); ctx.lineTo(0, s * 0.45); ctx.lineTo(-s * 0.34, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = alpha('#ffffff', 0.55); ctx.beginPath(); ctx.moveTo(0, -s * 0.45); ctx.lineTo(-s * 0.34, 0); ctx.lineTo(0, s * 0.1); ctx.closePath(); ctx.fill();
    ctx.restore();
    for (let i = 0; i < 4; i++) { const a = t * 1.3 + i * 1.57; A2.impactStar(ctx, tx + Math.cos(a) * s * 0.7, gy - s * 1.25 + bob + Math.sin(a) * s * 0.3, s * 0.06, '#fff3c0', 0.5); }
  }
}

// ------------------------------------------------------------------ Bosses & Foes
const MINIONS = ['slime', 'imp'];
function drawSkirmishFoes(ctx, bx, gy, s, e, dest, t) {
  const kinds = A2.foeKinds(dest);
  const tele = e.boss.telegraph > 0 ? e.boss.telegraph / 0.7 : 0;
  const wind = e.bossAttackCd > 0 && e.bossAttackCd < 0.45;
  for (let i = 0; i < 2; i++) {
    const fx = bx + (i - 0.3) * s * 1.25 + Math.sin(t * 3 + i * 2) * 2;
    A2.drawFoe(ctx, i, kinds[i % kinds.length] || MINIONS[i], fx, gy, s * (i ? 0.9 : 1.05), t, { hit: e.boss.hitFlash > 0.4 ? e.boss.hitFlash : 0, atk: tele, cd: e.bossAttackCd, wind });
  }
}

function drawBoss(ctx, bx, gy, s, e, def, t) {
  const b = e.boss;
  const flash = b.hitFlash > 0.35;
  const tele = b.telegraph > 0;
  const bob = Math.sin(t * 2.2) * s * 0.12;
  const bs = s * 1.55;
  ctx.save();
  if (b.defeated) ctx.globalAlpha = 0.55;   // the guardian yields in a soft mist
  const sink = b.defeated ? bs * 0.08 : 0, squash = flash ? 1 - b.hitFlash * 0.05 : 1;
  ctx.translate(bx, gy - bs * 0.8 + bob + sink);
  ctx.scale(2 - squash, squash);
  // a dark ground oval anchors the guardian; red when it is about to strike
  ctx.fillStyle = tele ? 'rgba(235,110,95,0.35)' : 'rgba(59,46,69,0.22)';
  ctx.beginPath(); ctx.ellipse(0, bs * 0.8 - bob - sink, bs * 0.8, bs * 0.12, 0, 0, TAU); ctx.fill();
  A.drawGlow(ctx, 0, 0, bs * 2.2, tele ? PAL.coral : def.boss.glow, tele ? 0.8 : 0.45);
  A2.drawBossModel(ctx, b.kind, bs, A2.contrastWith(def.boss.col, [def.mid, def.ground, def.far]), def.boss.glow, t, { flash, tele });
  ctx.restore();
  ctx.globalAlpha = 1;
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

function drawSpeechBubble(ctx, bub, heroesPos, npcX, gy, s, x, y, W, capH, H) {
  const txt = resolveBubbleText(bub);
  if (!txt) return;
  const a = Math.min(1, bub.t * 5, (bub.life - bub.t) * 3);
  if (a <= 0.02) return;
  const thought = bub.pool === 'adv.campBanter';
  const fs = W < 230 ? 10 : 11;
  ctx.font = `600 ${fs}px "Segoe UI", "Leelawadee UI", sans-serif`;
  const maxW = Math.min(W - 22, 230);
  const lines = wrapLines(ctx, txt, maxW - 16).slice(0, 3);
  if (!lines.length) return;
  const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18;
  const bh = lines.length * (fs + 3) + 10;
  const anchor = heroesPos[clamp(bub.who || 0, 0, 2)] || { x: x + W * 0.4, y: gy };
  const bx = clamp(anchor.x, x + bw / 2 + 8, x + W - bw / 2 - 8);
  const by = clamp(anchor.y - s * 1.95 - bh, y + 34, y + H - capH - bh - 34);
  const tipX = clamp(anchor.x + s * 0.1, bx - bw / 2 + 10, bx + bw / 2 - 10), tipY = Math.min(anchor.y - s * 1.6, by + bh + 22);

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
  const bw = Math.min(M.W - 24, 214);
  const bx = M.x + (M.W - bw) / 2, by = M.y + 32;
  const label = isBoss ? tr('adv.boss.' + e.boss.id) : tr('adv.stageKind.skirmish');
  ctx.save(); ctx.lineJoin = 'round';
  // a banner plate: name on top, the foe's health below, and the party's health as a thin green line under it
  ctx.fillStyle = 'rgba(59,46,69,0.22)'; ctx.beginPath(); ctx.roundRect(bx + 2, by + 3, bw, 30, 8); ctx.fill();
  ctx.fillStyle = '#fbf0d2'; ctx.beginPath(); ctx.roundRect(bx, by, bw, 30, 8); ctx.fill();
  ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(59,46,69,0.85)'; ctx.stroke();
  ctx.fillStyle = PAL.ink; ctx.font = '800 italic 10px Georgia, "Leelawadee UI", serif';
  ctx.textBaseline = 'top'; ctx.fillText(label, bx + 9, by + 3, bw - 18);
  ctx.fillStyle = 'rgba(59,46,69,0.2)'; ctx.beginPath(); ctx.roundRect(bx + 8, by + 15, bw - 16, 6, 3); ctx.fill();
  const g = ctx.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, isBoss ? '#e07a64' : '#d78d72'); g.addColorStop(1, isBoss ? '#f0a070' : '#e8b080');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(bx + 8, by + 15, Math.max(4, (bw - 16) * ratio), 6, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(bx + 10, by + 16, Math.max(0, (bw - 16) * ratio - 4), 1.5);
  const pr = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
  ctx.fillStyle = 'rgba(59,46,69,0.16)'; ctx.beginPath(); ctx.roundRect(bx + 8, by + 24, bw - 16, 3, 1.5); ctx.fill();
  ctx.fillStyle = pr > 0.35 ? '#6fc4a3' : '#e07a64'; ctx.beginPath(); ctx.roundRect(bx + 8, by + 24, Math.max(3, (bw - 16) * pr), 3, 1.5); ctx.fill();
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
  ctx.font = `italic 600 ${narrow ? 10 : 11.5}px Georgia, "Leelawadee UI", "Segoe UI", serif`;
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
