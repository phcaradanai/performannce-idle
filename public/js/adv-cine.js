// The expedition's director. Every beat of the journey is filmed, not just drawn:
//
//   travel     establishing wide → tracking shot with lead room → rear-following → low angle (rotating by expedition)
//   choice     a two-shot, then the camera follows whoever is speaking (close-up) and listens over their shoulder
//   wonder     a slow crane reveal from the heroes' faces out to the marvel, then quiet two-shots
//   camp       a wide of the fire, a push-in on the flames, close-ups on whoever talks
//   boss       a low-angle reveal from below with letterbox bars, a calm fight wide that leans toward the action,
//              a brief punch-in when a skill is cast, a slow pull-back when the guardian yields
//   discovery  from awestruck faces out to the find, with bars
//
// Direction is a *target* pose recomputed every frame from the story state; the shown pose eases toward it in
// real time (critically damped), so every move is smooth and nothing ever hard-cuts or shakes. Peaceful beats
// ease slowly and hold for ten seconds or more; action eases faster but never switches shots more than every few
// seconds. The pose is shared by drawing and by tap hit-areas, so what you see is what you can touch.
import { clamp, lerp } from './util.js';
import { bossExt } from './adv-art.js';
import { atm } from './atmos.js';

const ease = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
const HH = [1.0, 0.94, 0.84];
const D = { stamp: -1, out: null, pose: null, exp: -1, size: '', key: '', clock: 0, hold: null, cineSeen: null, cineAt: -9, back: false, viewMode: 'side', defeatAt: -1, qaClock: null, cutT: 0 };
const NUM = ['ax', 'ay', 'px', 'py', 'k', 'rot', 'sy', 'bars', 'lo', 'hi'];

// the speaker, if a hero is mid-sentence
function speaker(e) {
  const b = e.bubble;
  let who = -1;
  if (b && b.who != null && b.who >= 0 && b.who <= 2 && b.t > 0.25 && b.life - b.t > 0.5) who = b.who;
  // once the camera has gone to a speaker it stays at least a couple of real seconds, however fast time is hurried
  if (who >= 0) D.hold = { who, until: D.clock + 2.8 };
  else if (D.hold && D.clock < D.hold.until) who = D.hold.who;
  return who;
}

// which entry of a rotating script is playing, and how far through it we are
function script(list, tS, seed) {
  const total = list.reduce((a, [, d]) => a + d, 0);
  let tt = tS % total;
  const start = seed % list.length;
  for (let n = 0; n < list.length; n++) {
    const [name, d] = list[(start + n) % list.length];
    if (tt < d) return { name, u: tt / d, n };
    tt -= d;
  }
  return { name: list[0][0], u: 0, n: 0 };
}

const TRAVEL = [['establish', 10], ['track', 12], ['rear', 9], ['low', 9], ['track', 11], ['establish', 8]];

// keep a group in frame: shrink the zoom if it cannot fit, then slide the framing so neither end is cropped
function fit(T, M, lo, hi) {
  const W = M.W, m = 8;
  T.k = Math.max(1, Math.min(T.k, (W - m * 2) / Math.max(1, hi - lo)));
  T.px = clamp(T.px, ((T.ax - lo) * T.k + m) / W, 1 - ((hi - T.ax) * T.k + m) / W);
  if (T.k <= 1.001) { T.ax = M.x + W / 2; T.px = 0.5; }   // nothing to zoom into: the plain wide frame
}

function targetPose(M, L, e, cur) {
  const { x, y, W, H, capH } = M, s = L.s, gy = L.gy, dy = L.deckY ?? gy;
  const st = cur.stage, kind = st.kind, tS = D.clock;   // the director's own real-time stage clock: shots hold the same time at any game speed
  const P = L.partyCenter, N = L.npcX, B = L.bossX;
  const Hv = H - capH;
  const hx = (i) => P + (1 - i) * s * 1.08;
  const head = (i) => dy - 1.0 * s * 1.2 * HH[i];
  const kClose = clamp(Hv / (s * 1.8), 1.45, 2.35);
  const mid = (a, b, f = 0.5) => a + (b - a) * f;
  const sp = speaker(e);
  const T = { ax: x + W / 2, ay: dy - s * 1.15, px: 0.5, py: 0.5, k: 1, rot: 0, sy: 1, bars: 0, back: false, ots: -1, viewMode: 'side', rate: 1.1, name: 'wide', lo: x, hi: x + W };
  const set = (o) => Object.assign(T, o);
  // what each shot must keep in frame (scene x): the party (or ship), NPC/prop, or boss, never cropped
  const PL = P - (L.sailing ? 2.2 : 1.6) * s, PH = P + (L.sailing ? 2.3 : 1.6) * s;
  const NL = N - 1.25 * s, NH = N + (L.sailing ? 1.55 : 1.85) * s;
  const BH = B + (L.sailing ? 1.65 : 2.0) * s;
  const need = (lo, hi) => { T.lo = lo; T.hi = hi; };
  const one = (who, pad = 0.78) => need(hx(who) - pad * s, hx(who) + pad * s);
  // a tall docked pane has a lot of ground under the cast: seat the action lower in the frame so the sky and scenery get the room
  const tall = Hv > W * 1.45 ? 0.11 : 0;

  if (kind === 'travel') {
    const sc = script(TRAVEL, tS, e.seed + cur.idx * 3), u = ease(sc.u);
    if (sc.name === 'establish') set({ ax: x + W / 2, ay: dy - s * 1.4, k: 1 + 0.05 * sc.u, name: 'establish', rate: 0.9 });
    else if (sc.name === 'track') set({ ax: P + s * 0.65 + W * 0.04 * sc.u, ay: dy - s * 0.95, px: 0.38, py: 0.60, k: 1.2 + 0.05 * sc.u, name: 'track', rate: 0.9 });
    else if (sc.name === 'rear') set({ ax: x + W / 2, ay: dy - s * 0.9, px: 0.5, py: 0.62, k: 1.04 + 0.04 * sc.u, back: true, viewMode: 'rear', name: 'rear', rate: 0.9 });
    else set({ ax: P + s * 0.45, ay: dy - s * 0.25, px: 0.42, py: 0.78, k: 1.24 + 0.05 * u, sy: 1.08, rot: -0.018 + 0.01 * sc.u, name: 'low', rate: 0.9 });
    if (T.name === 'track' || T.name === 'low') { fit(T, M, PL, PH); need(PL, PH); }
  } else if (kind === 'choice') {
    const picked = e.choice?.picked != null;
    if (sp >= 0) { set({ ax: hx(sp) + s * 0.15, ay: head(sp) + s * 0.35, px: 0.44, py: picked ? 0.56 : 0.48, k: kClose * (picked ? 0.9 : 0.80), name: 'closeUp', rate: 1.7 }); one(sp); }
    else if (tS < 3.5) { set({ ax: mid(P, N), ay: dy - s * 1.05, k: 1.08 + 0.05 * ease(tS / 3.5), name: 'twoShot' }); fit(T, M, PL, NH); need(PL, NH); }
    else if (tS % 14 < 6.5) { set({ ax: N + s * 0.1, ay: (L.npcY ?? gy) - s * 0.95, px: 0.66, py: 0.55, k: clamp(kClose * 0.68, 1.15, 1.6), ots: 0, viewMode: 'ots', name: 'ots', rate: 1.2 }); need(NL, NH); }
    else { set({ ax: mid(P, N), ay: dy - s * 1.05, k: 1.12 + 0.04 * ease((tS % 14 - 6.5) / 7.5), name: 'twoShot' }); fit(T, M, PL, NH); need(PL, NH); }
  } else if (kind === 'wonder') {
    const u = ease(tS / 8);
    if (tS < 8.5) { set({ ax: lerp(P, mid(P, N), u), ay: lerp(head(1) + s * 0.2, dy - s * 1.3, u), k: lerp(kClose * 0.9, 1.06, u), name: 'crane', rate: 0.9 }); need(lerp(hx(1) - 0.75 * s, PL, u), lerp(hx(1) + 0.75 * s, NH, u)); }
    else if (sp >= 0) { set({ ax: hx(sp) + s * 0.15, ay: head(sp) + s * 0.35, px: 0.44, py: 0.56, k: kClose * 0.9, name: 'closeUp', rate: 1.7 }); one(sp); }
    else if (tS % 16 < 7) { set({ ax: N + s * 0.1, ay: (L.npcY ?? gy) - s * 1.0, px: 0.66, py: 0.55, k: clamp(kClose * 0.64, 1.12, 1.55), ots: 1, viewMode: 'ots', name: 'ots', rate: 1.1 }); need(NL, NH); }
    else { set({ ax: mid(P, N), ay: dy - s * 1.15, k: 1.08 + 0.04 * ease((tS % 16 - 7) / 9), name: 'twoShot' }); fit(T, M, PL, NH); need(PL, NH); }
  } else if (kind === 'camp') {
    const fx = N - s * 0.7;
    if (sp >= 0) { set({ ax: hx(sp) + s * 0.15, ay: head(sp) + s * 0.45, px: 0.44, py: 0.58, k: kClose * 0.82, name: 'closeUp', rate: 1.4 }); one(sp); }
    else {
      const sc = script([['wide', 9], ['fire', 8], ['wide', 7]], tS, e.seed);
      if (sc.name === 'fire') { set({ ax: fx, ay: gy - s * 0.6, px: 0.52, py: 0.62, k: 1.32 + 0.1 * sc.u, name: 'fire', rate: 0.9 }); need(fx - 1.2 * s, fx + 1.2 * s); }
      else { set({ ax: mid(P, fx), ay: gy - s * 0.95, k: 1.08 + 0.04 * sc.u, name: 'campWide', rate: 0.9 }); fit(T, M, PL, N + 2.0 * s); need(PL, N + 2.0 * s); }
    }
  } else if (kind === 'boss' || kind === 'skirmish') {
    const boss = kind === 'boss', b = e.boss;
    const focus = b.telegraph > 0 ? 0.58 : b.hitFlash > 0.5 ? 0.54 : 0.42;
    const by = L.sailing ? (L.waterY ?? gy) - s * 1.15 : gy - s * 1.2;
    // the guardian's true reach decides how wide the frame must be (its height is kept in frame at the end of this function)
    const bsz = s * 1.55, ex = bossExt(b.kind), BL = B + ex[0] * bsz, BR = B + ex[1] * bsz;
    const BHx = Math.max(BH, BR + 0.1 * s);
    if (boss && b.defeated) {
      // a held beat on the yielding guardian, then a slow pull back out to the wide
      if (D.defeatAt < 0) D.defeatAt = D.clock;
      const dd = D.clock - D.defeatAt, u = ease((dd - 2.4) / 4.5);
      set({ ax: lerp(B, mid(P, B), u), ay: lerp(by, dy - s * 1.1, u), k: lerp(1.26, 1.02, u), bars: dd < 7 ? 1 : 0, name: 'bossDefeat', rate: 0.8 });
      fit(T, M, PL, BHx); need(PL, BHx);
    } else if (boss && tS < 3.6) {
      const u = ease((tS - 2.0) / 1.6);
      set({
        ax: lerp(B - s * 0.12, mid(P, B), u),
        ay: lerp(by - s * 0.25, by, u),
        px: lerp(0.56, 0.54, u),
        py: lerp(0.58, 0.52, u),
        k: lerp(1.38, 1.06, u),
        sy: lerp(1.08, 1, u),
        rot: lerp(-0.02, 0, u),
        bars: 1,
        name: 'bossLow',
        rate: 2.0,
      });
      fit(T, M, u > 0.35 ? PL : BL - 0.1 * s, BHx);
      need(u > 0.35 ? PL : BL - 0.1 * s, BHx);
    } else {
      set({ ax: lerp(mid(P, B), B, focus), ay: lerp(dy - s * 1.1, by, 0.45), k: 1.04 + (b.telegraph > 0 ? 0.04 : 0), name: 'fight', rate: 2.0 });
      fit(T, M, PL, BHx); need(PL, BHx);
      // a skill being cast: a short punch-in on the caster, then back out
      const c = e.cine;
      if (c && c !== D.cineSeen) { D.cineSeen = c; D.cineAt = D.clock; }
      const dc = D.clock - D.cineAt;
      if (c && dc >= 0 && dc < 1.5) {
        const w = ease(dc / 0.25) * (1 - ease((dc - 0.85) / 0.55));
        set({ ax: lerp(T.ax, hx(c.who) + s * 0.55, w), ay: lerp(T.ay, head(c.who) + s * 0.45, w), k: lerp(T.k, kClose * 0.58, w), rate: 2.8, name: w > 0.4 ? 'cast' : T.name });
        need(lerp(T.lo, hx(c.who) - 0.9 * s, w), lerp(T.hi, hx(c.who) + 1.5 * s, w));
      }
    }
  } else if (kind === 'discovery') {
    const u = ease(tS / 7);
    set({ ax: lerp(P, mid(P, B), u), ay: lerp(head(1) + s * 0.2, gy - s * 1.25, u), k: lerp(kClose * 0.78, 1.06, u), bars: tS < 8 ? 1 : 0, name: 'reveal', rate: 0.9 });
    need(lerp(hx(1) - 0.75 * s, PL, u), lerp(hx(1) + 0.75 * s, B + 1.4 * s, u));
  }
  if (tall && T.name !== 'bossLow') T.py = Math.min(0.7, T.py + tall);
  if ((kind === 'boss') && !e.boss.defeated && T.viewMode === 'side') {
    // keep the guardian's whole height between the banner plate and the waterline / ground, whatever the pane's shape
    const b = e.boss, bsz = s * 1.55, ex = bossExt(b.kind), aq = L.sailing && b.kind === 'leviathan';
    const oy = aq ? (L.waterY ?? gy) - 0.42 * bsz : gy - 0.78 * bsz, gTop = oy + ex[2] * bsz, gBot = oy + ex[3] * bsz;
    const plateB = M.narrow ? 58 : 66, room = Hv - 4 - plateB, gh = Math.max(1, gBot - gTop);
    T.sy = Math.max(1, Math.min(T.sy, room / gh));   // no vertical squash that would push the guardian under the plate
    const ky = T.sy;
    T.k = Math.max(1, Math.min(T.k, room / (gh * ky)));
    const k = T.k * ky;
    const Cy = H * T.py;
    const lo = gBot - (Hv - 4 - Cy) / k, hi = gTop + (Cy - plateB) / k;   // allowed range of the camera's look-at height
    T.ay = lo <= hi ? clamp(T.ay, lo, hi) : (gTop + gBot) / 2 - (Cy - (plateB + Hv - 4) / 2) / k;
  }
  return T;
}

// scene → screen, matching the canvas transform the scene is drawn with
export function project(cm, px, py, shx = 0, shy = 0) {
  const dx = (px - cm.cx) * cm.k, dy = (py - cm.cy) * cm.k * cm.sy, c = Math.cos(cm.rot), s = Math.sin(cm.rot);
  return [cm.Cx + shx + dx * c - dy * s, cm.Cy + shy + dx * s + dy * c];
}

export function directCamera(M, L, e, cur) {
  const size = M.W + 'x' + M.H + ':' + L.s.toFixed(1);
  if (D.stamp === atm.t && D.out && D.size === size && D.qaClock == null) return D.out;
  // the stage clock runs on real time and restarts with every new beat of the story
  const key = e.seed + ':' + cur.idx;
  if (D.key !== key) { D.key = key; D.clock = 0; D.hold = null; D.defeatAt = -1; D.cineSeen = e.cine || null; D.cineAt = -9; D.viewMode = 'side'; D.back = false; D.cutT = 0; }
  else {
    const dt = Math.min(0.25, atm.dt);
    D.clock += dt;
    if (D.cutT > 0) D.cutT = Math.max(0, D.cutT - dt);
  }
  if (D.qaClock != null) D.clock = D.qaClock;
  const T = targetPose(M, L, e, cur);
  const tS = D.clock;
  const modeCut = !!D.pose && T.viewMode !== D.viewMode;
  const cut = !D.pose || D.exp !== e.seed || D.size !== size || modeCut;
  if (cut) {
    if (modeCut) D.cutT = 0.34;
    D.pose = { ...T };
    D.viewMode = T.viewMode;
    D.back = T.back;
  } else {
    const r = 1 - Math.exp(-Math.min(0.25, atm.dt) * T.rate);
    for (const k of NUM) D.pose[k] += (T[k] - D.pose[k]) * r;
    D.back = T.back;
  }
  D.exp = e.seed; D.size = size; D.stamp = atm.t;
  Object.assign(D.pose, { back: D.back, ots: T.ots, viewMode: D.viewMode, name: T.name });
  const p = D.pose, { x, y, W, H } = M;
  let k = Math.max(p.k, 1 + Math.abs(p.rot) * 1.6);
  // shot discipline: whatever this shot is about stays inside the frame, even mid-move (the needed range eases with the pose)
  const m = 10;
  if (p.hi - p.lo > 1) k = Math.max(1, Math.min(k, (W - m * 2) / (p.hi - p.lo)));
  let px = p.px;
  if (p.hi - p.lo > 1) {
    const cxA = clamp(p.ax, x - 30 + (x + W * px - x) / k, x + W + 30 - (x + W - (x + W * px)) / k);
    const lo = (cxA - p.lo) * k + m, hi = W - ((p.hi - cxA) * k + m);   // allowed px range, in pane fractions
    const a = lo / W, b = hi / W;
    px = a <= b ? clamp(px, a, b) : (a + b) / 2;
  }
  const Cx = x + W * px, Cy = y + H * p.py, ky = k * p.sy;
  const tol = 30;
  const cx = clamp(p.ax, x - tol + (Cx - x) / k, x + W + tol - (x + W - Cx) / k);
  const cy = clamp(p.ay, y - tol + (Cy - y) / ky, y + H + tol - (y + H - Cy) / ky);
  const stageBlend = Math.max(0, 1 - tS / 0.42);
  const cutBlend = D.cutT > 0 ? clamp(D.cutT / 0.34) : 0;
  D.out = { k, sy: p.sy, rot: p.rot, cx, cy, Cx, Cy, bars: p.bars, ots: p.ots, back: p.back, viewMode: D.viewMode, name: p.name, tS, stageBlend, cutBlend };
  // the lower bound can exceed the upper one at k ≈ 1: centre the framing then
  if (x - tol + (Cx - x) / k > x + W + tol - (x + W - Cx) / k) D.out.cx = p.ax;
  return D.out;
}

// what each hero is feeling and doing in this beat
export function acting(kind, i, e, cm) {
  const sp = speaker(e), tS = cm.tS, o = { talk: sp === i && e.bubble?.pool !== 'adv.campBanter' };
  if (cm.back) o.back = true;
  if (kind === 'wonder') o.emote = tS < 6 ? 'awe' : 'joy';
  else if (kind === 'discovery') o.emote = tS < 4.5 ? 'awe' : 'joy';
  else if (kind === 'camp') o.emote = sp === i ? 'joy' : undefined;
  else if (kind === 'boss' || kind === 'skirmish') {
    if (e.boss.defeated) o.emote = 'joy';
    else if (e.heroFlash[i] > 0.3) o.emote = 'shout';
    else if (kind === 'boss' && tS < 4) o.emote = i === 0 ? 'determined' : 'worry';
    else o.emote = e.boss.telegraph > 0 ? 'worry' : 'determined';
  }
  return o;
}

// letterbox bars for the big moments: they ease in and out with the shot
export function drawBars(ctx, M, amt) {
  const { x, y, W, H, capH } = M;
  if (amt < 0.02 || H < 170 || W < 220) return;
  const bh = Math.min((H - capH) * 0.085, 24) * ease(amt);
  ctx.fillStyle = 'rgba(30, 22, 36, 0.93)';
  ctx.fillRect(x, y, W, bh);
  ctx.fillRect(x, y + H - capH - bh, W, bh);
}

// development handle: the shot currently on screen (plus QA clock override)
export const cineDebug = () => D.out && { name: D.out.name, viewMode: D.out.viewMode, k: +D.out.k.toFixed(2), clock: +D.clock.toFixed(1), cx: Math.round(D.out.cx), cy: Math.round(D.out.cy), Cx: Math.round(D.out.Cx), Cy: Math.round(D.out.Cy), ay: D.pose && Math.round(D.pose.ay), py: D.pose && +D.pose.py.toFixed(2) };
export const setCineClock = (sec) => { D.qaClock = sec == null ? null : Math.max(0, sec); D.hold = null; D.stamp = -1; };
