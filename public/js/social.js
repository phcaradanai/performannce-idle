// Small acknowledgements between the kingdom's residents, so it reads as one place instead of separate animations:
// townsfolk turn toward a visitor, a child runs over to see, grazing animals lift their heads when someone walks by,
// neighbours who meet stop to chat, and the pasture notices a pet. Nothing here is saved and nothing changes the economy;
// it only nudges facing, pauses and a few bubbles that already exist, a few times a second.
import { S, live, say, chatterFor, pathTo, roadZ } from './world.js';
import { currentGuest } from './guests.js';
import { biscuit, currentCaravan } from './moments.js';
import { activeCelebration, celebFocusX } from './celebrations.js';
import { ensureFarm, ALERT } from './pasture.js';
import { clamp, rand } from './util.js';

const SG = { acc: 0, chatAt: 12, gatherAt: 6, catCool: 0, pend: [], guest: null, drawn: new WeakSet(), watched: new WeakMap(), cool: new WeakMap() };

// someone who is just living their day (the working crew and the farmers keep to their trade)
const free = (v) => v.visible !== false && !v.dead && !v.job && v.role === 'townsfolk' && !(v.emerge > 0);
const faceX = (v, x) => { if (Math.abs(x - v.x) > 0.05) v.facing = x > v.x ? 1 : -1; };

function visitor(g, step) {
  if (SG.guest !== g) { SG.guest = g; SG.drawn = new WeakSet(); SG.watched = new WeakMap(); }
  for (const v of live.villagers) {
    if (!free(v)) continue;
    const dx = g.x - v.x, d = Math.hypot(dx, (g.z - v.z) * 0.7);
    // a few seconds of looking is natural; after that, life goes on
    const seen = SG.watched.get(v) || 0;
    if (v.state === 'idle' && d < 7.5 && seen < 6) { faceX(v, g.x); v.wait = Math.max(v.wait, 2.2); SG.watched.set(v, seen + step); }
    // a child cannot resist: up to two run over to have a look
    else if (v.child && (v.state === 'idle' || v.state === 'walk') && d > 2.4 && d < 13 && !SG.drawn.has(v) && SG.drawn.size < 2) {
      SG.drawn.add(v);
      pathTo(v, g.x + (v.x < g.x ? -1.5 : 1.5), clamp(g.z + 0.7, -2.4, 3));
      v.state = 'walk';
    }
  }
}

function animals(g, now) {
  const f = ensureFarm();
  const walkers = live.villagers.filter((v) => free(v) && v.moving);
  const petted = f.animals.filter((a) => a.state === 'hop' && a.happy > 1.6);
  for (const a of f.animals) {
    let al = Math.max(0, (ALERT.get(a) || 0) - 0.3);
    if (a.state === 'sleep') { ALERT.set(a, 0); continue; }
    let who = null;
    if (g && Math.hypot(g.x - a.x, g.z - a.z) < 3.4) who = g;
    else for (const v of walkers) if (Math.hypot(v.x - a.x, v.z - a.z) < 1.8) { who = v; break; }
    if (!who) for (const p of petted) if (p !== a && Math.hypot(p.x - a.x, p.z - a.z) < 3.4) { who = p; break; }
    if (who) {
      al = 1.8;
      if (a.state !== 'walk' && a.state !== 'hop' && Math.abs(who.x - a.x) > 0.05) a.face = who.x >= a.x ? 1 : -1;
      // a child or a visitor makes a friend: a little cheer, no more than once in a while per animal
      if ((who === g || who.child) && a.state !== 'hop' && now - (SG.cool.get(a) || 0) > 25000) {
        SG.cool.set(a, now); a.happy = Math.max(a.happy || 0, 1.4);
        live.texts.push({ text: '♥', x: a.x, z: a.z, y: 1.1, kind: 'gold', t: 0, life: 1.1 });
      }
    }
    ALERT.set(a, al);
  }
  // people nearby notice a pet being made a fuss of
  for (const p of petted) for (const v of live.villagers) if (free(v) && v.state === 'idle' && Math.hypot(v.x - p.x, v.z - p.z) < 5.5) { faceX(v, p.x); v.wait = Math.max(v.wait, 2); }
}

function noticeBiscuit(now) {
  if (!biscuit || (S.weather?.rain || 0) > 0.55) return;
  for (const v of live.villagers) {
    if (!free(v) || v.state !== 'idle') continue;
    const d = Math.hypot(v.x - biscuit.x, (v.z - biscuit.z) * 0.8);
    if (d < 2.2) {
      faceX(v, biscuit.x);
      v.wait = Math.max(v.wait, 2.4);
      if (biscuit.state !== 'walk') {
        biscuit.face = v.x >= biscuit.x ? 1 : -1;
        if (biscuit.state === 'nap' && v.child) { biscuit.state = 'sit'; biscuit.t = Math.max(biscuit.t || 0, 5); }
      }
      if (now - SG.catCool > 24000) {
        SG.catCool = now;
        live.texts.push({ text: '♥', x: biscuit.x, z: biscuit.z, y: 0.75, kind: 'gold', t: 0, life: 1.0 });
      }
      return;
    }
  }
}

function noticeGuards(g, c) {
  if (live.enemies.some((e) => e.hp > 0)) return;
  const target = c || g;
  if (!target) return;
  for (const v of live.villagers) {
    if (v.visible === false || v.dead || v.role !== 'guard' || v.moving) continue;
    const tz = target.z ?? roadZ(target.x);
    if (Math.hypot(v.x - target.x, (tz - v.z) * 0.6) < 6.5) faceX(v, target.x);
  }
}

function gatherings(now, c) {
  const cel = activeCelebration();
  if (!cel && c?.state !== 'stop') return;
  const fx = cel ? celebFocusX() : c.x;
  const fz = cel ? clamp(roadZ(fx) - 0.9, -2.2, 1.8) : clamp(roadZ(fx) + (Math.random() < 0.5 ? -1.1 : 1.1), -2.4, 2.4);
  const idle = live.villagers.filter((v) => free(v) && v.state === 'idle' && v.visible);
  let invited = 0;
  for (const v of idle) {
    const d = Math.hypot(v.x - fx, v.z - fz);
    if (d < 5.2) {
      faceX(v, fx);
      if (cel && now - (SG.cool.get(v) || 0) > 26000 && Math.random() < 0.35) {
        SG.cool.set(v, now);
        live.texts.push({ text: '♪', x: v.x, z: v.z, y: 1.5, kind: 'gold', t: 0, life: 1.1 });
      }
    } else if (d < 16 && invited < 2 && Math.random() < 0.45) {
      invited++;
      pathTo(v, fx + rand(-2.4, 2.4), clamp(fz + rand(-0.8, 0.8), -2.5, 2.5));
      v.state = 'walk';
    }
  }
}

function chat() {
  const idle = live.villagers.filter((v) => free(v) && v.state === 'idle' && v.visible);
  for (let i = 0; i < idle.length; i++) for (let j = i + 1; j < idle.length; j++) {
    const a = idle[i], b = idle[j];
    if (Math.abs(a.x - b.x) > 1.9 || Math.abs(a.z - b.z) > 1.2) continue;
    faceX(a, b.x); faceX(b, a.x);
    a.wait = Math.max(a.wait, 6.5); b.wait = Math.max(b.wait, 6.5);
    say(a, chatterFor(a));
    SG.pend.push({ t: 2.6, v: b });   // the other answers a moment later
    return;
  }
}

export function updateSocial(dt) {
  SG.acc += dt;
  if (SG.acc < 0.3) return;
  const step = SG.acc; SG.acc = 0;
  const now = performance.now(), g = currentGuest(), c = currentCaravan();
  if (g) visitor(g, step); else SG.guest = null;
  animals(g, now);
  noticeBiscuit(now);
  noticeGuards(g, c);
  for (let i = SG.pend.length - 1; i >= 0; i--) {
    const p = SG.pend[i];
    p.t -= step;
    if (p.t <= 0) { SG.pend.splice(i, 1); if (free(p.v)) say(p.v, chatterFor(p.v)); }
  }
  SG.gatherAt -= step;
  if (SG.gatherAt <= 0) { SG.gatherAt = rand(8, 14); gatherings(now, c); }
  SG.chatAt -= step;
  if (SG.chatAt <= 0) { SG.chatAt = rand(16, 32); if (!g) chat(); }
}
