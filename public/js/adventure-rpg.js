// Living Adventure RPG simulation engine & persistent cross-expedition memory.
// Cleanly decoupled from render.js / world.js circular imports via bindAdvWorld().
import { suggestFocus, setFocusSpot } from './focus.js';
import { clamp, mulberry, PAL, retune } from './util.js';
import { t as tr } from './i18n.js';
import './adventure-text.js';
import './adv-lines.js';

let W = null; // bound { S, toast, earn, note, refreshBonus, sfx, coreX, burst }

export function bindAdvWorld(ctx) {
  W = ctx;
  ensureAdv();
  hydrateLegacyExp();
}

export const HERO_DEFS = [
  { id: 'aerin', role: 'vanguard', weapon: 'sword', skin: PAL.skin, hair: '#8a5a44', skills: ['sunburst', 'aegis'] },
  { id: 'lira', role: 'arcanist', weapon: 'staff', skin: PAL.skin3, hair: '#3e3040', skills: ['comet', 'mend'] },
  { id: 'pip', role: 'ranger', weapon: 'bow', skin: PAL.skin2, hair: '#c9925a', skills: ['volley', 'flare'] },
];

export const ADV_OUTFITS = {
  meadow: { c1: '#5d9b8f', c2: '#e9dcc6', accent: '#d9a45b' },
  harbor: { c1: '#4d789e', c2: '#f3ede1', accent: '#db8269' },
  desert: { c1: '#d98f54', c2: '#f6ebd2', accent: '#68a6a4' },
  astral: { c1: '#7d73a8', c2: '#d5cbe6', accent: '#f3ca7a' },
  royal:  { c1: '#537e89', c2: '#f4e3c3', accent: '#e5b557' },
};

export const ADV_HATS = ['plume', 'wizard', 'straw', 'hood', 'crown'];

export const DESTS = {
  crown: {
    id: 'crown', tier: 1, secret: false, dur: 175,
    sky: ['#ebd0bd', '#f7e6d1'], far: '#c7b0b7', mid: '#a292a1', ground: '#cdb899', water: '#82b5c4',
    scenes: ['village', 'ruins', 'village', 'ruins'],
    eventPool: ['merchant', 'fox'],
    boss: { id: 'sentinel', kind: 'sentinel', maxHp: 340, col: '#8f939e', glow: PAL.gold },
    discoveries: ['mossCrown', 'bakersGuild'],
    unlocksRoute: 'desert',
  },
  wild: {
    id: 'wild', tier: 1, secret: false, dur: 185,
    sky: ['#b7d6cf', '#e9f0dc'], far: '#9bb6a0', mid: '#73987d', ground: '#9eb486', water: '#74b5b8',
    scenes: ['village', 'forest', 'forest', 'ruins'],
    eventPool: ['fox', 'merchant'],
    boss: { id: 'stag', kind: 'stag', maxHp: 380, col: '#698f6d', glow: PAL.blossom || '#f0b6c6' },
    discoveries: ['elderSprout', 'foxLantern'],
    unlocksRoute: 'ocean',
  },
  deep: {
    id: 'deep', tier: 2, secret: false, dur: 195,
    sky: ['#4f4a7c', '#8e7bb0'], far: '#675c90', mid: '#483f76', ground: '#7a6d98', water: '#6ea8ba',
    scenes: ['cavern', 'cavern', 'ruins', 'cavern'],
    eventPool: ['rail', 'merchant'],
    boss: { id: 'golem', kind: 'golem', maxHp: 440, col: '#8b77ad', glow: '#9be7e5' },
    discoveries: ['prismHeart', 'moleBazaar'],
    unlocksRoute: 'forbidden',
  },
  star: {
    id: 'star', tier: 2, secret: false, dur: 205,
    sky: ['#8c8bb8', '#eacacb'], far: '#b3afd0', mid: '#928fb6', ground: '#bebcd0', water: '#9ab9d9',
    scenes: ['peaks', 'peaks', 'ruins', 'peaks'],
    eventPool: ['observatory', 'pirate'],
    boss: { id: 'griffin', kind: 'griffin', maxHp: 470, col: '#c8b8a4', glow: '#f3d487' },
    discoveries: ['skyAlmanac', 'cloudHarbor'],
    unlocksRoute: 'sunken',
  },
  ocean: {
    id: 'ocean', tier: 2, secret: true, dur: 200,
    sky: ['#9ed4df', '#e9f2ea'], far: '#7eb2c9', mid: '#5693b2', ground: '#71a8be', water: '#4d8bad',
    scenes: ['village', 'ocean', 'ocean', 'ocean'],
    eventPool: ['pirate', 'merchant'],
    boss: { id: 'leviathan', kind: 'leviathan', maxHp: 520, col: '#4a8ea6', glow: '#95ede3' },
    discoveries: ['coralChorus', 'barnabyTruce'],
    unlocksRoute: 'desert',
  },
  desert: {
    id: 'desert', tier: 2, secret: true, dur: 200,
    sky: ['#f0c693', '#fbe7c6'], far: '#d8a67b', mid: '#c4895d', ground: '#dfc08c', water: '#6eb4b0',
    scenes: ['desert', 'desert', 'village', 'desert'],
    eventPool: ['oasis', 'merchant'],
    boss: { id: 'sphinx', kind: 'sphinx', maxHp: 540, col: '#cfa35e', glow: '#ffe494' },
    discoveries: ['saffronSpring', 'brassSundial'],
    unlocksRoute: 'forbidden',
  },
  forbidden: {
    id: 'forbidden', tier: 3, secret: true, dur: 220,
    sky: ['#6e485c', '#c68a84'], far: '#5b4054', mid: '#483246', ground: '#6d5563', water: '#7a5968',
    scenes: ['forbidden', 'forbidden', 'ruins', 'forbidden'],
    eventPool: ['shrine', 'rail'],
    boss: { id: 'eclipse', kind: 'eclipse', maxHp: 620, col: '#4f425a', glow: '#eb8376' },
    discoveries: ['emberBell', 'lanternWalk'],
    unlocksRoute: 'sunken',
  },
  sunken: {
    id: 'sunken', tier: 3, secret: true, dur: 230,
    sky: ['#7da6c2', '#e7d7c8'], far: '#9cb0c8', mid: '#7d8db0', ground: '#b2bccb', water: '#78c3cf',
    scenes: ['lostCiv', 'peaks', 'lostCiv', 'lostCiv'],
    eventPool: ['monolith', 'observatory'],
    boss: { id: 'archon', kind: 'archon', maxHp: 680, col: '#9b96be', glow: '#f8d986' },
    discoveries: ['aethelSeed', 'starMosaic'],
    unlocksRoute: 'ocean',
  },
};

// every realm's land, sky and water are tuned as one family: livelier chroma, mid-distance a touch deeper
// so the party and foes read against it, and each realm leans toward its own light
for (const d of Object.values(DESTS)) {
  d.sky = d.sky.map((c, i) => retune(c, { c: 1.16, l: i ? 0.005 : -0.012 }));
  for (const k of ['far', 'mid', 'ground', 'water']) d[k] = retune(d[k], { c: k === 'far' ? 1.12 : 1.18, l: k === 'mid' ? -0.02 : 0 });
}
export const DEST_ORDER = ['crown', 'wild', 'deep', 'star', 'ocean', 'desert', 'forbidden', 'sunken'];

export const DISCOVERIES = DEST_ORDER.flatMap((dest) =>
  DESTS[dest].discoveries.map((id) => ({ id, dest, secret: DESTS[dest].secret }))
);

const EVENTS = {
  merchant: {
    id: 'merchant', npc: 'merchant',
    flagA: 'lanternFriend', flagB: 'hiddenMap',
    modeA: 'wonder', modeB: 'wonder',
  },
  pirate: {
    id: 'pirate', npc: 'pirate',
    flagA: 'pirateAlly', flagB: 'reefRacer',
    modeA: 'wonder', modeB: 'skirmish',
  },
  fox: {
    id: 'fox', npc: 'fox',
    flagA: 'foxBlessing', flagB: 'spriteDuel',
    modeA: 'wonder', modeB: 'skirmish',
  },
  oasis: {
    id: 'oasis', npc: 'caravan',
    flagA: 'zafiraFriend', flagB: 'obeliskWake',
    modeA: 'wonder', modeB: 'skirmish',
  },
  rail: {
    id: 'rail', npc: 'miner',
    flagA: 'prismTuned', flagB: 'gorgeAmbush',
    modeA: 'wonder', modeB: 'skirmish',
  },
  observatory: {
    id: 'observatory', npc: 'astronomer',
    flagA: 'starCharted', flagB: 'harpyClash',
    modeA: 'wonder', modeB: 'skirmish',
  },
  shrine: {
    id: 'shrine', npc: 'wardenNpc',
    flagA: 'lanternVow', flagB: 'honorDuel',
    modeA: 'wonder', modeB: 'skirmish',
  },
  monolith: {
    id: 'monolith', npc: 'monolith',
    flagA: 'coreHarmony', flagB: 'automatonTest',
    modeA: 'wonder', modeB: 'skirmish',
  },
};

const DEFAULT_PARTY = () => [
  { id: 'aerin', role: 'vanguard', outfit: 'meadow', hat: 'plume', xp: 0, bond: 1 },
  { id: 'lira', role: 'arcanist', outfit: 'astral', hat: 'wizard', xp: 0, bond: 1 },
  { id: 'pip', role: 'ranger', outfit: 'meadow', hat: 'straw', xp: 0, bond: 1 },
];

export function ensureAdv(state = W?.S) {
  if (!state) return null;
  if (!state.adv || typeof state.adv !== 'object') state.adv = {};
  const A = state.adv;
  if (!Array.isArray(A.party) || A.party.length !== 3) A.party = DEFAULT_PARTY();
  else {
    A.party = DEFAULT_PARTY().map((def, i) => ({
      ...def,
      ...(A.party[i] || {}),
      outfit: ADV_OUTFITS[A.party[i]?.outfit] ? A.party[i].outfit : def.outfit,
      hat: ADV_HATS.includes(A.party[i]?.hat) ? A.party[i].hat : def.hat,
    }));
  }
  A.routes = { crown: 1, wild: 1, deep: 1, star: 1, ocean: 0, desert: 0, forbidden: 0, sunken: 0, ...(A.routes || {}) };
  for (const k of ['crown', 'wild', 'deep', 'star']) A.routes[k] = 1;
  A.discoveries = A.discoveries && typeof A.discoveries === 'object' ? A.discoveries : {};
  A.flags = A.flags && typeof A.flags === 'object' ? A.flags : {};
  A.history = Array.isArray(A.history) ? A.history.slice(0, 16) : [];
  A.renown = Number(A.renown) || 0;
  A.completed = Number(A.completed) || 0;
  A.aidCd = Math.max(0, Number(A.aidCd) || 0);
  return A;
}

export function routeOpen(destId) {
  const A = ensureAdv();
  return !!(A?.routes?.[destId]);
}

export function discoveryCount() {
  const A = ensureAdv();
  return A ? Object.keys(A.discoveries).length : 0;
}

export function renownBonusPct() {
  return discoveryCount() * 2;
}

export function journeyDuration(destId, expSpeed = 1) {
  const d = DESTS[destId] || DESTS.crown;
  return Math.round(d.dur / Math.max(1, expSpeed));
}

export function startJourney(destId, totalOverride) {
  if (!W?.S) return null;
  const A = ensureAdv();
  const dest = DESTS[destId] ? destId : 'crown';
  const def = DESTS[dest];
  const n = (W.S.expN || 0) + 1;
  const rng = mulberry(917 + n * 53 + dest.length * 19);
  const evId = def.eventPool[n % def.eventPool.length];
  const ev = EVENTS[evId] || EVENTS.merchant;
  const total = totalOverride || journeyDuration(dest, W.expSpeed?.() || 1);

  // 6 connected story acts weighted gently across total duration
  const weights = [0.16, 0.20, 0.16, 0.14, 0.22, 0.12];
  let acc = 0;
  const stages = [
    { kind: 'travel', scene: def.scenes[0], from: acc, to: (acc += weights[0]) },
    { kind: 'choice', scene: def.scenes[1], evId: ev.id, from: acc, to: (acc += weights[1]) },
    { kind: 'wonder', scene: def.scenes[2], from: acc, to: (acc += weights[2]) },
    { kind: 'camp',   scene: def.scenes[1], from: acc, to: (acc += weights[3]) },
    { kind: 'boss',   scene: def.scenes[3], from: acc, to: (acc += weights[4]) },
    { kind: 'discovery', scene: def.scenes[3], from: acc, to: 1.01 },
  ];

  const discPick = selectNextDiscovery(def, rng);
  const exp = {
    dest,
    t: 0,
    total,
    seed: n,
    stages,
    stageIdx: 0,
    hp: 100,
    maxHp: 100,
    morale: 75,
    emp: 0,
    attackCd: 1.2,
    bossAttackCd: 2.8,
    aidFlash: 0,
    heroFlash: [0, 0, 0],
    choice: { evId: ev.id, picked: null, timer: 14, autoLimit: 14 },
    boss: {
      id: def.boss.id,
      kind: def.boss.kind,
      hp: def.boss.maxHp,
      maxHp: def.boss.maxHp,
      defeated: false,
      hitFlash: 0,
      telegraph: 0,
      foesHp: 120,
      foesMax: 120,
    },
    discoveryId: discPick,
    fx: [],
    floats: [],
    bubble: null,
    chosenFlag: null,
    choiceOutcome: null,
  };
  W.S.exp = exp;
  // Opening story reaction if previous expeditions exist
  const prev = A.history[0];
  if (prev && A.flags.pirateAlly && dest === 'ocean') {
    speakKey(2, 'adv.ev.pirate.oa');
  } else {
    speakQuip(0, 'aerin', rng);
  }
  return exp;
}

function selectNextDiscovery(def, rng) {
  const A = ensureAdv();
  const unfound = def.discoveries.filter((id) => !A.discoveries[id]);
  if (unfound.length) return unfound[Math.floor(rng() * unfound.length)];
  return def.discoveries[Math.floor(rng() * def.discoveries.length)];
}

export function hydrateLegacyExp() {
  if (!W?.S?.exp) return;
  const e = W.S.exp;
  if (Array.isArray(e.stages) && e.boss && e.choice) return;
  const oldT = e.t || 0;
  const oldTotal = e.total || 200;
  const ratio = clamp(oldT / Math.max(1, oldTotal), 0, 0.99);
  const rebuilt = startJourney(e.dest || 'crown', oldTotal);
  if (!rebuilt) return;
  rebuilt.t = oldTotal * ratio;
  syncStageFromTime(rebuilt, true);
}

function syncStageFromTime(e, silent = false) {
  const u = clamp(e.t / Math.max(1, e.total), 0, 0.999);
  let idx = e.stages.findIndex((st) => u >= st.from && u < st.to);
  if (idx < 0) idx = e.stages.length - 1;
  if (idx !== e.stageIdx) {
    const prev = e.stageIdx;
    e.stageIdx = idx;
    const st = e.stages[idx];
    if (!silent) onEnterStage(e, st, prev);
  }
  return idx;
}

function onEnterStage(e, st, prevIdx) {
  // Ensure skipped choice defaults gracefully if time jumped past stage 1
  if (e.stageIdx > 1 && e.choice && e.choice.picked == null) {
    resolveChoice(e, 0, true);
  }
  if (st.kind === 'choice') {
    e.choice.timer = e.choice.autoLimit;
    speakKey(2, `adv.ev.${st.evId}.q`, undefined, 2.6);   // the camera establishes the scene before anyone speaks
  } else if (st.kind === 'skirmish') {
    e.boss.foesHp = e.boss.foesMax;
    speakKey(0, 'adv.skill.sunburst');
  } else if (st.kind === 'wonder') {
    e.hp = Math.min(e.maxHp, e.hp + 15);
    e.morale = Math.min(100, e.morale + 10);
    sayRole(e, 1, 'awe');
  } else if (st.kind === 'camp') {
    e.hp = e.maxHp;
    const idx = (e.seed + Math.floor(e.t)) % 4;
    e.bubble = { who: idx % 3, pool: 'adv.campBanter', poolIdx: idx, t: -2.6, life: 5.5 };
  } else if (st.kind === 'boss') {
    e.boss.defeated = false;
    e.boss.hp = e.boss.maxHp;
    sayRole(e, e.seed % 3, 'bossIntro', 2.8);
  } else if (st.kind === 'discovery') {
    e.boss.defeated = true;
    e.boss.hp = 0;
    spawnSparkles(e, PAL.gold, 14);
    sayRole(e, (e.seed + 1) % 3, 'cheer', 1.6);
  }
}

export function currentStage(e = W?.S?.exp) {
  if (!e || !Array.isArray(e.stages)) return null;
  const idx = clamp(e.stageIdx || 0, 0, e.stages.length - 1);
  const st = e.stages[idx];
  const u = clamp(e.t / Math.max(1, e.total), 0, 1);
  const localU = clamp((u - st.from) / Math.max(0.01, st.to - st.from), 0, 1);
  return { idx, stage: st, u, localU };
}

export function tickAdventure(dt) {
  if (!W?.S) return;
  const A = ensureAdv();
  if (A.aidCd > 0) A.aidCd = Math.max(0, A.aidCd - dt);
  const e = W.S.exp;
  if (!e) return;
  hydrateLegacyExp();
  syncStageFromTime(e, false);

  const cur = currentStage(e);
  if (!cur) return;
  const st = cur.stage;

  // Decay visual flashes, bubbles, floating numbers, combat VFX
  if (e.aidFlash > 0) e.aidFlash = Math.max(0, e.aidFlash - dt * 1.4);
  if (e.boss.hitFlash > 0) e.boss.hitFlash = Math.max(0, e.boss.hitFlash - dt * 3.5);
  const prevTele = e.boss.telegraph || 0;
  if (e.boss.telegraph > 0) e.boss.telegraph = Math.max(0, e.boss.telegraph - dt);
  if (prevTele > 0 && e.boss.telegraph <= 0 && e.boss.pendingHit > 0) {
    const hit = e.boss.pendingHit;
    e.boss.pendingHit = 0;
    if ((st.kind === 'boss' && !e.boss.defeated) || (st.kind === 'skirmish' && e.boss.foesHp > 0)) {
      e.hp = Math.max(24, e.hp - hit);
      e.fx.push({ kind: 'shockwave', col: PAL.coral, t: 0, life: 0.72 });
      e.floats.push({ text: `-${hit}`, side: 'party', col: '#f29a8f', t: 0, y: 0, life: 0.9 });
      // Cozy heroic rally when party HP runs low
      if (e.hp <= 30) {
        e.hp = Math.min(e.maxHp, e.hp + 28);
        e.fx.push({ kind: 'mend', col: '#9ee8c8', t: 0, life: 0.85 });
        e.floats.push({ text: '+28', sub: tr('adv.skill.mend'), side: 'party', col: '#a8f2cf', t: 0, y: 0, life: 1.0 });
      }
    }
  }
  for (let i = 0; i < 3; i++) if (e.heroFlash[i] > 0) e.heroFlash[i] = Math.max(0, e.heroFlash[i] - dt * 2.2);

  if (e.bubble) {
    e.bubble.t += dt;
    if (e.bubble.t >= e.bubble.life) e.bubble = null;
  }
  for (let i = e.floats.length - 1; i >= 0; i--) {
    const fl = e.floats[i];
    fl.t += dt;
    fl.y += dt * 18;
    if (fl.t >= fl.life) e.floats.splice(i, 1);
  }
  for (let i = e.fx.length - 1; i >= 0; i--) {
    const fx = e.fx[i];
    fx.t += dt;
    if (fx.t >= fx.life) e.fx.splice(i, 1);
  }

  // Choice countdown (never blocks idle progression)
  if (st.kind === 'choice' && e.choice && e.choice.picked == null) {
    e.choice.timer -= dt;
    if (e.choice.timer <= 0) resolveChoice(e, 0, true);
  }

  // Skirmish & Boss live combat choreography
  if (st.kind === 'skirmish' && e.boss.foesHp > 0) {
    tickCombat(e, dt, false, cur.localU);
  } else if (st.kind === 'boss' && !e.boss.defeated) {
    tickCombat(e, dt, true, cur.localU);
  }
}

function tickCombat(e, dt, isBoss, localU) {
  const A = ensureAdv();
  e.attackCd -= dt;
  if (e.attackCd <= 0) {
    e.attackCd = isBoss ? 1.35 : 1.15;
    const hIdx = (Math.floor(e.t * 2) + e.seed) % 3;
    const empowered = e.emp > 0;
    if (empowered) e.emp--;
    const bondBoost = 1 + ((A.party[hIdx]?.bond || 1) - 1) * 0.1;
    const dmg = Math.round((isBoss ? 24 : 26) * (empowered ? 1.65 : 1) * bondBoost + (e.t % 7));
    e.heroFlash[hIdx] = 1;
    e.castN = (e.castN || 0) + 1;
    if (empowered || e.castN % 3 === 0) e.cine = { who: hIdx, at: e.t };   // the director punches in on the caster now and then, never on every swing
    const hero = HERO_DEFS[hIdx];
    const skillId = empowered ? hero.skills[1] : hero.skills[0];

    e.fx.push({
      kind: ['slash', 'comet', 'volley'][hIdx],
      col: hIdx === 0 ? PAL.gold : hIdx === 1 ? '#b29ce8' : '#73c4a6',
      fromIdx: hIdx,
      t: 0,
      life: 0.72,
      emp: empowered,
    });
    e.floats.push({
      text: `-${dmg}`,
      sub: empowered ? tr('adv.skill.' + skillId) : '',
      side: 'boss',
      col: empowered ? PAL.gold : PAL.cream,
      t: 0, y: 0, life: 1.05,
    });

    if (isBoss) {
      e.boss.hp = Math.max(0, e.boss.hp - dmg);
      e.boss.hitFlash = 1;
      // Guarantee smooth victory by the end of the boss stage so story never desyncs
      if (localU > 0.84) e.boss.hp = Math.min(e.boss.hp, Math.round(e.boss.maxHp * (1 - (localU - 0.84) / 0.14)));
      if (e.boss.hp <= 0) {
        e.boss.defeated = true;
        spawnSparkles(e, PAL.gold, 16);
        sayRole(e, (e.seed + 2) % 3, 'victory');
      }
    } else {
      e.boss.foesHp = Math.max(0, e.boss.foesHp - dmg);
      e.boss.hitFlash = 0.85;
      if (localU > 0.8) e.boss.foesHp = 0;
    }

    if (empowered && !e.bubble) speakKey(hIdx, 'adv.skill.' + skillId);
  }

  // Boss/foe counterattack telegraph: wind up with "!" first, then release shockwave & impact
  e.bossAttackCd -= dt;
  if (e.bossAttackCd <= 0 && (!isBoss || e.boss.hp > 0)) {
    e.bossAttackCd = isBoss ? 3.4 : 2.9;
    e.boss.telegraph = 0.72;
    e.boss.pendingHit = isBoss ? 8 : 5;
  }
}

function spawnSparkles(e, col, n) {
  for (let i = 0; i < n; i++) {
    e.fx.push({ kind: 'spark', col, idx: i, n, t: 0, life: 0.9 + (i % 4) * 0.18 });
  }
}

export function resolveChoice(e, idx, silent = false) {
  if (!e || !e.choice || e.choice.picked != null) return false;
  const A = ensureAdv();
  const ev = EVENTS[e.choice.evId] || EVENTS.merchant;
  const isB = idx === 1;
  e.choice.picked = isB ? 1 : 0;
  e.chosenFlag = isB ? ev.flagB : ev.flagA;
  e.choiceOutcome = tr(`adv.ev.${ev.id}.${isB ? 'ob' : 'oa'}`);
  A.flags[e.chosenFlag] = 1;

  // Choice dynamically shapes Stage 2 into Wonder or Skirmish
  const nextKind = isB ? ev.modeB : ev.modeA;
  if (e.stages[2]) e.stages[2].kind = nextKind;

  if (nextKind === 'wonder') {
    e.morale = Math.min(100, e.morale + 14);
    e.hp = Math.min(e.maxHp, e.hp + 15);
    e.emp = Math.max(e.emp, 2);
    spawnSparkles(e, PAL.gold, 8);
  } else {
    e.morale = Math.min(100, e.morale + 10);
    e.fx.push({ kind: 'slash', col: PAL.coral, fromIdx: 0, t: 0, life: 0.65, emp: true });
  }
  if (!silent) {
    speakKey(isB ? 2 : 1, `adv.ev.${ev.id}.${isB ? 'ob' : 'oa'}`);
    W?.sfx?.('coin');
  }
  return true;
}

export function pickChoice(idx) {
  const e = W?.S?.exp;
  if (!e) return false;
  return resolveChoice(e, idx, false);
}

export function castSupportAid() {
  const A = ensureAdv();
  const e = W?.S?.exp;
  if (!e || A.aidCd > 0) return false;
  A.aidCd = 9;
  e.aidFlash = 1;
  e.hp = Math.min(e.maxHp, e.hp + 30);
  e.emp = Math.min(4, (e.emp || 0) + 2);
  e.morale = Math.min(100, e.morale + 15);
  e.fx.push({ kind: 'aidBeam', col: PAL.gold, t: 0, life: 1.0 });
  e.floats.push({ text: '+30 ♥', sub: tr('adv.skill.aid'), side: 'party', col: '#ffe89e', t: 0, y: 0, life: 1.15 });

  // Also damages active boss or skirmish foes
  const cur = currentStage(e);
  if (cur?.stage?.kind === 'boss' && !e.boss.defeated) {
    const bonusDmg = 45;
    e.boss.hp = Math.max(0, e.boss.hp - bonusDmg);
    e.boss.hitFlash = 1;
    e.floats.push({ text: `-${bonusDmg} ✦`, side: 'boss', col: PAL.gold, t: 0, y: 0, life: 1.15 });
    if (e.boss.hp <= 0) e.boss.defeated = true;
  } else if (cur?.stage?.kind === 'skirmish' && e.boss.foesHp > 0) {
    e.boss.foesHp = Math.max(0, e.boss.foesHp - 40);
    e.floats.push({ text: '-40 ✦', side: 'boss', col: PAL.gold, t: 0, y: 0, life: 1.15 });
  }
  const i = Math.floor(e.t) % 3;
  e.bubble = { who: i, pool: 'adv.aidThanks', poolIdx: i, t: 0, life: 5.2 };
  W?.sfx?.('build');
  return true;
}

export function tapHero(idx) {
  const e = W?.S?.exp;
  if (!e || idx < 0 || idx > 2) return false;
  e.heroFlash[idx] = 1;
  const id = HERO_DEFS[idx].id;
  e.bubble = { who: idx, pool: 'adv.tap.' + id, poolIdx: Math.floor((e.t + idx) * 2), t: 0, life: 5.2 };
  return true;
}

export function customizeHero(idx, field, val) {
  const A = ensureAdv();
  const h = A?.party?.[idx];
  if (!h) return false;
  if (field === 'outfit' && ADV_OUTFITS[val]) h.outfit = val;
  else if (field === 'hat' && ADV_HATS.includes(val)) h.hat = val;
  else return false;
  if (W?.S?.exp) {
    W.S.exp.heroFlash[idx] = 1;
    const styleKey = field === 'outfit' ? 'adv.outfit.' + val : 'adv.hat.' + val;
    speakKey(idx, 'adv.customSaved', { nameKey: 'adv.hero.' + h.id + '.name', styleKey });
  }
  return true;
}

// a hero reacts to a big beat in their own voice (see adv-lines.js)
function sayRole(e, who, beat, delay = 0) {
  e.bubble = { who, pool: `adv.say.${beat}.${HERO_DEFS[who].id}`, poolIdx: e.seed + who, t: -delay, life: 5.6 };   // a delay lets the camera finish its reveal first
}
function speakKey(who, key, vars, delay = 0) {
  if (!W?.S?.exp) return;
  W.S.exp.bubble = { who, key, vars, t: -delay, life: 5.2 };
}

function speakQuip(who, heroId, rng) {
  if (!W?.S?.exp) return;
  W.S.exp.bubble = { who, pool: 'adv.tap.' + heroId, poolIdx: Math.floor(rng() * 10), t: 0, life: 5.2 };
}

export function completeJourney(exp) {
  const A = ensureAdv();
  if (!exp || !A) return null;
  hydrateLegacyExp();
  suggestFocus({ id: 'journey', spot: 'gate', label: () => tr('focus.sg.journey'), sub: () => tr('focus.sg.journey.sub'), pri: 2 });
  const destId = DESTS[exp.dest] ? exp.dest : 'crown';
  const def = DESTS[destId];
  const discId = exp.discoveryId || def.discoveries[0];

  // Record discovery + party XP & bond growth
  const firstDisc = !A.discoveries[discId];
  A.discoveries[discId] = {
    count: (A.discoveries[discId]?.count || 0) + 1,
    firstAt: A.discoveries[discId]?.firstAt || Date.now(),
  };
  A.completed += 1;
  A.renown += def.tier * 25 + (firstDisc ? 30 : 10);
  for (const h of A.party) {
    h.xp = (h.xp || 0) + 35 + def.tier * 15;
    h.bond = Math.min(10, 1 + Math.floor(h.xp / 90));
  }

  // Unlock secret destination map organically
  let unlockedRoute = null;
  const candidate = def.unlocksRoute;
  if (candidate && !A.routes[candidate]) {
    A.routes[candidate] = 1;
    unlockedRoute = candidate;
  } else {
    const anyLocked = DEST_ORDER.find((k) => !A.routes[k]);
    if (anyLocked && (A.completed >= 3 || firstDisc)) {
      A.routes[anyLocked] = 1;
      unlockedRoute = anyLocked;
    }
  }

  // Write chronicle story entry
  const ev = EVENTS[exp.choice?.evId || 'merchant'];
  const pickedB = exp.choice?.picked === 1;
  const choiceLabel = tr(`adv.ev.${ev.id}.${pickedB ? 'b' : 'a'}`);
  A.history.unshift({
    dest: destId,
    at: Date.now(),
    choice: choiceLabel,
    boss: exp.boss?.id || def.boss.id,
    disc: discId,
  });
  if (A.history.length > 16) A.history.length = 16;

  // Reward gold / timber / stone scaled by destination tier
  if (W?.earn) {
    const goldR = 260 + def.tier * 180 + (exp.morale >= 85 ? 120 : 0);
    const matR = 45 + def.tier * 35;
    W.earn('gold', goldR, (W.coreX || 18) + 2, 0, 5);
    W.earn(destId === 'wild' || destId === 'ocean' ? 'wood' : 'stone', matR, (W.coreX || 18) + 3, 0, 4);
  }
  const goGate = () => setFocusSpot('gate');
  if (unlockedRoute && W?.toast) {
    W.toast(tr('adv.routeUnlocked', { place: tr('dest.' + unlockedRoute) }), 'elite', tr('adv.routeUnlocked.sub'), goGate);
  } else if (firstDisc && W?.toast) {
    W.toast(tr('adv.cap.discovery', { disc: tr('adv.disc.' + discId) }), 'win', tr('adv.disc.' + discId + '.d'), goGate);
  }
  W?.refreshBonus?.();
  return { discId, firstDisc, unlockedRoute };
}

// Deterministic QA helper via ?qa=exp:ocean,stage:boss
export function applyQaAdventure(destArg, stageArg) {
  if (!W?.S) return;
  const A = ensureAdv();
  const dest = DESTS[destArg] ? destArg : 'ocean';
  A.routes[dest] = 1;
  const exp = startJourney(dest, 200);
  if (!exp) return;
  if (stageArg != null) {
    let idx = Number.isFinite(+stageArg) ? +stageArg : exp.stages.findIndex((s) => s.kind === stageArg);
    if (stageArg === 'skirmish') {
      resolveChoice(exp, 1, true);
      idx = 2;
    }
    if (idx >= 0 && idx < exp.stages.length) {
      const st = exp.stages[idx];
      exp.t = exp.total * ((st.from + st.to) * 0.45 + st.from * 0.1);
      exp.stageIdx = idx;
      if (st.kind === 'choice') {
        exp.choice.picked = null;
        exp.choice.timer = 12;
        speakKey(2, `adv.ev.${st.evId}.q`);
      } else {
        onEnterStage(exp, st, 0);
      }
      if (st.kind === 'boss') {
        exp.boss.hp = Math.round(exp.boss.maxHp * 0.52);
        exp.emp = 2;
        exp.fx.push({ kind: 'comet', col: '#b29ce8', fromIdx: 1, t: 0.18, life: 0.72, emp: true });
        exp.fx.push({ kind: 'slash', col: PAL.gold, fromIdx: 0, t: 0.1, life: 0.72, emp: true });
        exp.floats.push({ text: '-42', sub: tr('adv.skill.comet'), side: 'boss', col: PAL.gold, t: 0.1, y: 4, life: 1.1 });
      }
    }
  }
  W.S.follow = true;
}
