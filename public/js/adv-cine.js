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
import { clamp, lerp, alpha, shade, TAU } from './util.js';
import { atm } from './atmos.js';

const ease = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
const HH = [1.0, 0.94, 0.84];
const D = { stamp: -1, out: null, pose: null, exp: -1, size: '', key: '', clock: 0, hold: null, cineSeen: null, cineAt: -9, defeatAt: -1, back: false };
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
  const { x, y, W, H, capH } = M, s = L.s, gy = L.gy;
  const st = cur.stage, kind = st.kind, tS = D.clock;   // the director's own real-time stage clock: shots hold the same time at any game speed
  const P = L.partyCenter, N = L.npcX, B = L.bossX;
  const Hv = H - capH;
  const hx = (i) => P + (1 - i) * s * 1.08;
  const head = (i) => gy - 1.0 * s * 1.2 * HH[i];
  const kClose = clamp(Hv / (s * 1.75), 1.5, 2.5);
  const mid = (a, b, f = 0.5) => a + (b - a) * f;
  const sp = speaker(e);
  const T = { ax: x + W / 2, ay: gy - s * 1.2, px: 0.5, py: 0.5, k: 1, rot: 0, sy: 1, bars: 0, back: false, ots: -1, rate: 1.1, name: 'wide', lo: x, hi: x + W };
  const set = (o) => Object.assign(T, o);
  // what each shot must keep in frame (scene x): the party, or the one person, or the prop being shown, never cropped
  const PL = P - 1.6 * s, PH = P + 1.6 * s, NL = N - 1.25 * s, NH = N + 1.65 * s, FX = N - 0.7 * s, BH = B + 2.0 * s;
  const need = (lo, hi) => { T.lo = lo; T.hi = hi; };
  const one = (who, pad = 0.75) => need(hx(who) - pad * s, hx(who) + pad * s);
  // a tall docked pane has a lot of ground under the cast: seat the action lower in the frame so the sky and scenery get the room
  const tall = Hv > W * 1.45 ? 0.11 : 0;

  if (kind === 'travel') {
    const sc = script(TRAVEL, tS, e.seed + cur.idx * 3), u = ease(sc.u);
    if (sc.name === 'establish') set({ ax: x + W / 2, ay: gy - s * 1.5, k: 1 + 0.05 * sc.u, name: 'establish', rate: 0.9 });
    else if (sc.name === 'track') set({ ax: P + s * 0.7 + W * 0.05 * sc.u, ay: gy - s * 0.95, px: 0.36, py: 0.62, k: 1.22 + 0.05 * sc.u, name: 'track', rate: 0.9 });
    else if (sc.name === 'rear') set({ ax: P + s * 0.3, ay: gy - s * 0.95, px: 0.3, py: 0.63, k: 1.3 + 0.05 * sc.u, back: true, name: 'rear', rate: 0.9 });
    else set({ ax: P + s * 0.5, ay: gy - s * 0.2, px: 0.4, py: 0.8, k: 1.28 + 0.06 * u, sy: 1.09, rot: -0.02 + 0.012 * sc.u, name: 'low', rate: 0.9 });
    if (T.name !== 'establish') { fit(T, M, P - 1.45 * s, P + 1.5 * s); need(PL, PH); }
  } else if (kind === 'choice') {
    if (sp >= 0) { set({ ax: hx(sp) + s * 0.2, ay: head(sp) + s * 0.35, px: 0.42, py: 0.56, k: kClose * 0.92, name: 'closeUp', rate: 1.7 }); one(sp); }
    else if (tS < 3.5) { set({ ax: mid(P, N), ay: gy - s * 1.1, k: 1.1 + 0.05 * ease(tS / 3.5), name: 'twoShot' }); fit(T, M, PL, NH); need(PL, NH); }
    else if (tS % 14 < 6.5) { set({ ax: N + s * 0.2, ay: gy - s * 0.95, px: 0.64, py: 0.56, k: kClose * 0.7, ots: 0, name: 'ots', rate: 1.2 }); need(NL, NH); }
    else { set({ ax: mid(P, N), ay: gy - s * 1.1, k: 1.14 + 0.04 * ease((tS % 14 - 6.5) / 7.5), name: 'twoShot' }); fit(T, M, PL, NH); need(PL, NH); }
  } else if (kind === 'wonder') {
    const u = ease(tS / 8);
    if (tS < 8.5) { set({ ax: lerp(P, mid(P, N), u), ay: lerp(head(1) + s * 0.2, gy - s * 1.35, u), k: lerp(kClose * 0.95, 1.07, u), name: 'crane', rate: 0.9 }); need(lerp(hx(1) - 0.75 * s, PL, u), lerp(hx(1) + 0.75 * s, NH, u)); }
    else if (sp >= 0) { set({ ax: hx(sp) + s * 0.2, ay: head(sp) + s * 0.35, px: 0.42, py: 0.56, k: kClose * 0.92, name: 'closeUp', rate: 1.7 }); one(sp); }
    else if (tS % 16 < 7) { set({ ax: N + s * 0.2, ay: gy - s * 1.0, px: 0.64, py: 0.56, k: kClose * 0.66, ots: 1, name: 'ots', rate: 1.1 }); need(NL, NH); }
    else { set({ ax: mid(P, N), ay: gy - s * 1.2, k: 1.1 + 0.04 * ease((tS % 16 - 7) / 9), name: 'twoShot' }); fit(T, M, PL, NH); need(PL, NH); }
  } else if (kind === 'camp') {
    const fx = N - s * 0.7;
    if (sp >= 0) { set({ ax: hx(sp) + s * 0.2, ay: head(sp) + s * 0.5, px: 0.42, py: 0.58, k: kClose * 0.85, name: 'closeUp', rate: 1.4 }); one(sp); }
    else {
      const sc = script([['wide', 9], ['fire', 8], ['wide', 7]], tS, e.seed);
      if (sc.name === 'fire') { set({ ax: fx, ay: gy - s * 0.6, px: 0.52, py: 0.62, k: 1.38 + 0.12 * sc.u, name: 'fire', rate: 0.9 }); need(fx - 1.2 * s, fx + 1.2 * s); }
      else { set({ ax: mid(P, fx), ay: gy - s * 0.95, k: 1.1 + 0.05 * sc.u, name: 'campWide', rate: 0.9 }); fit(T, M, PL, N + 2.0 * s); need(PL, N + 2.0 * s); }
    }
  } else if (kind === 'boss' || kind === 'skirmish') {
    const boss = kind === 'boss', b = e.boss;
    const focus = b.telegraph > 0 ? 0.62 : b.hitFlash > 0.5 ? 0.55 : 0.36;
    if (boss && b.defeated) {
      // a held beat on the yielding guardian, then a slow pull back out to the wide
      if (D.defeatAt < 0) D.defeatAt = D.clock;
      const dd = D.clock - D.defeatAt, u = ease((dd - 2.4) / 4.5);
      set({ ax: lerp(B, mid(P, B), u), ay: gy - s * lerp(1.3, 1.2, u), k: lerp(1.32, 1.04, u), bars: dd < 7 ? 1 : 0, name: 'bossDefeat', rate: 0.8 });
      fit(T, M, PL, BH); need(PL, BH);
    } else if (boss && tS < 3.6) {
      const u = ease(tS / 3.4);
      set({ ax: B, ay: lerp(gy - s * 1.9, gy - s * 1.3, u), px: lerp(0.62, 0.56, u), py: lerp(0.62, 0.52, u), k: lerp(1.6, 1.12, u), sy: lerp(1.14, 1, u), rot: lerp(-0.03, 0, u), bars: 1, name: 'bossLow', rate: 2.2 });
      need(B - 2.0 * s, BH);
    } else {
      set({ ax: lerp(mid(P, B), B, focus), ay: gy - s * 1.2, k: 1.05 + (b.telegraph > 0 ? 0.05 : 0), name: 'fight', rate: 2.0 });
      fit(T, M, PL, BH); need(PL, BH);
      // a skill being cast: a short punch-in on the caster, then back out
      const c = e.cine;
      if (c && c !== D.cineSeen) { D.cineSeen = c; D.cineAt = D.clock; }
      const dc = D.clock - D.cineAt;
      if (c && dc >= 0 && dc < 1.5) {
        const w = ease(dc / 0.25) * (1 - ease((dc - 0.85) / 0.55));
        set({ ax: lerp(T.ax, hx(c.who) + s * 0.6, w), ay: lerp(T.ay, head(c.who) + s * 0.5, w), k: lerp(T.k, kClose * 0.62, w), rate: 2.8, name: w > 0.4 ? 'cast' : T.name });
        need(lerp(T.lo, hx(c.who) - 0.9 * s, w), lerp(T.hi, hx(c.who) + 1.5 * s, w));
      }
    }
  } else if (kind === 'discovery') {
    const u = ease(tS / 7);
    set({ ax: lerp(P, mid(P, B), u), ay: lerp(head(1) + s * 0.2, gy - s * 1.3, u), k: lerp(kClose * 0.8, 1.08, u), bars: tS < 8 ? 1 : 0, name: 'reveal', rate: 0.9 });
    need(lerp(hx(1) - 0.75 * s, PL, u), lerp(hx(1) + 0.75 * s, B + 1.4 * s, u));
  }
  if (tall && T.name !== 'bossLow') T.py = Math.min(0.7, T.py + tall);
  return T;
}

// scene → screen, matching the canvas transform the scene is drawn with
export function project(cm, px, py, shx = 0, shy = 0) {
  const dx = (px - cm.cx) * cm.k, dy = (py - cm.cy) * cm.k * cm.sy, c = Math.cos(cm.rot), s = Math.sin(cm.rot);
  return [cm.Cx + shx + dx * c - dy * s, cm.Cy + shy + dx * s + dy * c];
}

export function directCamera(M, L, e, cur) {
  const size = M.W + 'x' + M.H + ':' + L.s.toFixed(1);
  if (D.stamp === atm.t && D.out && D.size === size) return D.out;
  const st = cur.stage;
  // the stage clock runs on real time and restarts with every new beat of the story
  const key = e.seed + ':' + cur.idx;
  if (D.key !== key) { D.key = key; D.clock = 0; D.hold = null; D.defeatAt = -1; D.cineSeen = e.cine || null; D.cineAt = -9; }
  else D.clock += Math.min(0.25, atm.dt);
  const T = targetPose(M, L, e, cur);
  const tS = D.clock;
  if (!D.pose || D.exp !== e.seed || D.size !== size) D.pose = { ...T };
  else {
    const r = 1 - Math.exp(-Math.min(0.25, atm.dt) * T.rate);
    for (const k of NUM) D.pose[k] += (T[k] - D.pose[k]) * r;
  }
  D.exp = e.seed; D.size = size; D.stamp = atm.t;
  // the heroes turn their backs on us only once the camera has nearly arrived, so faces never swap mid-move
  if (T.back === D.back || (Math.abs(D.pose.k - T.k) < 0.08 && Math.abs(D.pose.ax - T.ax) < L.s * 0.7)) D.back = T.back;
  Object.assign(D.pose, { back: D.back, ots: T.ots, name: T.name });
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
  D.out = { k, sy: p.sy, rot: p.rot, cx, cy, Cx, Cy, bars: p.bars, ots: p.ots, back: p.back, name: p.name, tS };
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

// ------------------------------------------------------------------ over-the-shoulder foreground
// a dark, rim-lit silhouette of the listening hero at the edge of the frame
export function drawOts(ctx, M, idx, def, out, hat, a) {
  if (idx < 0 || a <= 0.02) return;
  const { x, y, W, H, capH } = M, base = y + H - capH + 2;
  const sz = Math.min(W * 0.46, (H - capH) * 0.52);
  const cx = x + W * 0.13, hy = base - sz * 0.82;
  const body = shade(out.c1 || '#7a8aa8', 0.6), skin = shade(def.skin || '#f0c8a8', 0.55), hair = shade(def.hair || '#5a4140', 0.5);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, W, H - capH); ctx.clip(); ctx.globalAlpha = a * 0.96;
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(cx, base + sz * 0.02, sz * 0.7, sz * 0.46, 0, Math.PI, TAU); ctx.lineTo(cx + sz * 0.7, base + 8); ctx.lineTo(cx - sz * 0.7, base + 8); ctx.fill();
  ctx.fillStyle = skin; ctx.fillRect(cx - sz * 0.07, hy + sz * 0.22, sz * 0.18, sz * 0.2);
  ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(cx + sz * 0.04, hy, sz * 0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(cx + sz * 0.2, hy + sz * 0.1, sz * 0.09, sz * 0.14, 0.2, 0, TAU); ctx.fill();   // the cheek turning toward the scene
  // a hint of the hat that makes each hero recognisable
  ctx.fillStyle = hair;
  if (hat === 'wizard') { ctx.beginPath(); ctx.moveTo(cx - sz * 0.34, hy - sz * 0.15); ctx.lineTo(cx + sz * 0.02, hy - sz * 0.75); ctx.lineTo(cx + sz * 0.34, hy - sz * 0.15); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx, hy - sz * 0.15, sz * 0.44, sz * 0.07, 0, 0, TAU); ctx.fill(); }
  else if (hat === 'straw') { ctx.beginPath(); ctx.ellipse(cx, hy - sz * 0.2, sz * 0.5, sz * 0.09, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx, hy - sz * 0.28, sz * 0.26, sz * 0.17, 0, Math.PI, TAU); ctx.fill(); }
  else if (hat === 'crown') { ctx.beginPath(); ctx.moveTo(cx - sz * 0.25, hy - sz * 0.22); for (let i = 0; i < 5; i++) ctx.lineTo(cx - sz * 0.25 + i * sz * 0.125 + sz * 0.06, hy - sz * (i % 2 ? 0.4 : 0.52)); ctx.lineTo(cx + sz * 0.25, hy - sz * 0.22); ctx.fill(); }
  else if (hat === 'hood') { ctx.beginPath(); ctx.arc(cx, hy, sz * 0.4, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); }
  else { ctx.beginPath(); ctx.moveTo(cx - sz * 0.1, hy - sz * 0.25); ctx.quadraticCurveTo(cx - sz * 0.3, hy - sz * 0.7, cx + sz * 0.1, hy - sz * 0.62); ctx.quadraticCurveTo(cx - sz * 0.05, hy - sz * 0.5, cx + sz * 0.12, hy - sz * 0.25); ctx.fill(); }
  // the warm rim of the light coming from the scene
  ctx.strokeStyle = alpha('#fff0cc', 0.55); ctx.lineWidth = Math.max(1.5, sz * 0.025); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx + sz * 0.04, hy, sz * 0.3, -1.1, 0.5); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, base + sz * 0.02, sz * 0.7, sz * 0.46, 0, Math.PI * 1.5, Math.PI * 1.95); ctx.stroke();
  ctx.restore();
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

// development handle: the shot currently on screen
export const cineDebug = () => D.out && { name: D.out.name, k: +D.out.k.toFixed(2), clock: +D.clock.toFixed(1) };
