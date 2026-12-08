// Visual Lab, in-game half. Loaded only by main.js when the page runs with ?lab=1 (lab-guard.js has sealed every write
// path first). It seeds a sandbox kingdom, exposes window.LAB for lab.html, and draws contact sheets with the real
// production painters. Everything it lists is read from the game's own registries, so new content appears here by itself.
import { VIEWS as TOWN_VIEWS } from './town.js';
import * as W from './world.js';
import { cam, setOverview, setCameraPose, startingPose, minZoom, panByScreenDelta, Pc, LANDMARKS } from './cam.js';
import { PAL, THEMES, applyTheme, themeId, TAU, alpha } from './util.js';
import { setArtMode, artMode } from './watercolor.js';
import * as A from './art.js';
import { GUESTS, GUEST_KEYS, KEEPS, guestDebug, guestFigure } from './guests.js';
import { cameos } from './cameos.js';
import { wonderDebug, cameoPainter, cameoSizeFor } from './wonders.js';
import { drawRig, pivots as rigPivots, touch as rigTouch, flatParts } from './rig.js';
import { MODELS } from './models/index.js';
import { concertPainters } from './iw-concert.js';
import { eggPainters } from './easter-eggs.js';
import { CELEB_KEYS, celebrationDebug, concertFocus, celebFocusX } from './celebrations.js';
import { SPECTACLE_KEYS, SKY_CHARMS, spectacleDebug } from './spectacles.js';
import { MOMENT_KEYS, CREATURE_KEYS, lifeDebug } from './moments.js';
import { skyEventDebug } from './sky-events.js';
import { COMPANIONS, COMPANION_U, AMBIENCE_LIST, drawCompanion } from './living.js';
import { drawBiscuit, BISCUIT_S, WILD_SHEET, drawWildForSheet } from './moments.js';
import { COSMETICS, COSMETIC_GROUPS, equipCosmetic } from './cosmetics.js';
import { PACK_KEYS, LOC_KEYS, travel, summonPack, applyLook, PROP_LIST, drawPropAt } from './rifts.js';
import { MOBS } from './mobs.js';
import { DESTS, DEST_ORDER, HERO_DEFS, ADV_OUTFITS, applyQaAdventure } from './adventure-rpg.js';
import { drawHero, drawNpc, drawBossModel } from './adv-art.js';
import { WORKS, WORK_KEYS, setStyle } from './works.js';
import { ANIMAL_SPECIES, ANIMAL_U, drawAnimal } from './pasture.js';
import { weatheringDebug } from './weathering.js';
import { SCENARIOS, setScenario, tele } from './telemetry.js';
import { vitals } from './vitals.js';
import { FOCUS_SPOTS, focusWorldTarget, allCritters } from './focus.js';
import { CRITTER_ART, drawCritterArt, drawDove, drawFrog, drawDragonfly, drawButterfly, drawKoi, drawLotus } from './workshop-critters.js';
import { WORKSHOP } from './artdir.js';
import { setMode as setUiMode, MODES as UI_MODES } from './scenic.js';
import { setLang } from './i18n.js';
import * as UI from './ui.js';
import { occlusionSnapshot } from './focus-occlusion.js';
import { hits, invalidateStatic } from './render.js';
import { DIR } from './artdir.js';
import * as LA from './lab-assets.js';
import { TRACE, traceReset } from './lab-trace.js';

const STAGES = ['travel', 'choice', 'wonder', 'camp', 'boss', 'discovery'];
const GLASS = ['peek', 'washer', 'plane', 'knock', 'morning', 'night', 'photo'];
const AMBIENT_WONDERS = ['moths', 'kites', 'seeds', 'glassMoth'];
const SKY_EVENT_KEYS = { starryNight: 'starry', parrots: 'parrots', pirateFleet: 'pirates', aurora: 'aurora', sandstorm: 'sandstorm' };
const WEATHER = ['clear', 'clouds', 'breeze', 'rain', 'gale', 'storm'];
const hook = { fitKingdom: null };
const LS = { day: null, calm: true, weather: null };

// ------------------------------------------------------------------ the sandbox kingdom
// 'full' (default): everything built, met, owned and unlocked, so every asset can be shown. 'young': a brand-new kingdom.
export function seed(params) {
  const fixture = params.get('fixture') || 'full';
  if (fixture === 'young') return;
  const all = (keys, v = 1) => Object.fromEntries(keys.map((k) => [k, v]));
  const now = Date.now();
  const save = {
    v: 1, savedAt: now, t: W.S.dayLen * 6 + W.S.dayLen * 2.5, day: 0.45,
    res: { gold: 5e6, wood: 5e5, stone: 5e5 }, total: { gold: 9e6, wood: 9e5, stone: 9e5 }, wave: 40,
    houses: W.S.houses.map(() => 5), towers: W.S.towers.map((_, i) => [i % 2 ? 'mage' : 'archer', 5]),
    econ: { farm: 5, lumber: 5, quarry: 5 }, gate: 5, guards: 5, steward: false, stewardPlus: false,
    stats: { kills: 900, elites: 30, waves: 40, smites: 0, dims: 0, built: 80 }, rank: 7,
    seen: {}, seasonSeen: 1,
    proj: { ...all(W.PROJECTS.map((p) => p.k), 3), keep: 3, spire: 10 },
    expN: 20, relics: {}, profSeen: {},
    celeb: { active: null, counts: all(CELEB_KEYS, 2), total: 16 },
    layout: { roadStyle: 'winding', pos: {}, props: [] }, skyCharm: 'none',
    rifts: { pack: 'gloom', open: all(PACK_KEYS), drift: false, attune: null, lastSn: 1 }, loc: 'vale', locs: all(LOC_KEYS),
    bestiary: {}, follow: false,
    guests: Object.fromEntries(GUEST_KEYS.map((k) => [k, { n: 2, met: now - 3600e3, seen: now - 3600e3 }])),
    keepOff: {}, statues: GUEST_KEYS.slice(0, 6), letters: [], glass: { n: all(GLASS), last: now, knock: now }, banner: {}, realm: 'Lab Vale',
    showpieces: { owned: all(['wreath', 'lantern', 'bloom', 'bells', 'moon', 'rook'], true), recent: [], beacon: false, glassAt: now,
      grand: Object.fromEntries(WORK_KEYS.map((k) => [k, { at: 0, style: 0, on: true, done: true }])), build: null },
    notes: { found: {}, done: {}, seen: {} },
    cosmetics: { owned: Object.fromEntries(COSMETICS.map((c) => [c.key, 1])), eq: {}, sets: {} },
    farm: { crops: ['wheat', 'wheat'], cropsOwned: { wheat: 1 }, barn: 3, upgrades: { scarecrow: 1, hives: 1, trough: 1 },
      animals: ANIMAL_SPECIES.map((sp, i) => ({ id: i + 1, kind: sp.id, nameIdx: i, coat: i % 3, acc: ['ribbon', 'bell', 'flower', 'scarf', 'none'][i % 5],
        x: 14 + i * 1.6, z: -4.2 + (i % 2) * 0.6, tx: 14 + i * 1.6, tz: -4.2, state: 'graze', wait: 3, face: i % 2 ? -1 : 1, phase: i, happy: 0 })) },
  };
  localStorage.setItem('coreDefender.save.v1', JSON.stringify(save));   // the guard keeps this in memory only
}

// ------------------------------------------------------------------ look controls
function repaint() { A.clearSprites(); invalidateStatic(); }
export function look(o = {}) {
  if (o.lang) { setLang(o.lang); W.live.bubbles.length = 0; }
  if (o.art) setArtMode(o.art);
  if (o.pal && THEMES[o.pal]) { UI.setTheme(o.pal); applyLook(); }
  if (o.season != null && o.season !== '') {
    const sn = ((+o.season % 4) + 4) % 4;
    W.S.t = W.S.dayLen * 6 * (sn + 4) + W.S.dayLen * 2.5;   // mid-season, never before the first year
    W.S.seasonSeen = null;   // repaint without a "season turned" notice
  }
  if (o.day != null && o.day !== '') { LS.day = Math.min(1, Math.max(0, +o.day)); W.S.day = LS.day; }
  if (o.freeze === false) LS.day = null;
  if (o.weather) setWeather(o.weather);
  if (o.loc && LOC_KEYS.includes(o.loc)) { (W.S.locs ||= {})[o.loc] = 1; travel(o.loc, true); }
  if (o.pack && PACK_KEYS.includes(o.pack)) summonPack(o.pack, true);
  if (o.glow != null && o.glow !== '') A.setGlow(+o.glow);
  if (o.ui && UI_MODES.includes(o.ui)) setUiMode(o.ui);
  if (o.tele && SCENARIOS[o.tele]) setScenario(o.tele);
  if (o.calm != null) LS.calm = !!o.calm;
  repaint();
  return state();
}
function setWeather(k) {
  const w = W.S.weather;
  if (!WEATHER.includes(k)) return;
  LS.weather = k;
  w.kind = k; w.t = 1e9;
  // jump straight to the settled look instead of easing over a minute
  const wet = k === 'rain' || k === 'storm';
  w.rain = wet ? 1 : 0; w.storm = k === 'storm' ? 1 : 0;
  w.cloud = { clear: 0.2, breeze: 0.35, storm: 0.95, gale: 0.55 }[k] ?? 0.8;
  w.wind = { gale: 1.7, storm: 1.35, breeze: 1, rain: 0.6 }[k] ?? 0.3;
}
export function state() {
  return { dir: DIR, pal: themeId, art: artMode(), day: +W.S.day.toFixed(3), season: W.season(), weather: W.S.weather.kind, loc: W.S.loc,
    pack: W.S.rifts?.pack, calm: LS.calm, frozen: LS.day != null, w: cam.W, h: cam.H, view: cam.view, ks: +cam.ks.toFixed(2) };
}

// Calm: no random arrivals, so only what the Lab starts is on screen (ambient life, villagers and waves carry on).
function calmTick() {
  if (LS.day != null) W.S.day = LS.day;
  if (LS.weather) W.S.weather.t = 1e9;
  if (!LS.calm) return;
  const hold = (o, k) => { if (o && o[k] < 60) o[k] = 60; };
  if (!guestDebug.V.force) hold(guestDebug.V, 'next');
  hold(guestDebug.G, 'rand');
  const wa = wonderDebug.active; hold(wa, 'smallIn'); hold(wa, 'showIn'); hold(wa, 'glassIn');
  if (!lifeDebug.M.force) hold(lifeDebug.M, 'next');
  if (!lifeDebug.M.cforce) hold(lifeDebug.M, 'cnext');
  const E = skyEventDebug.state;
  hold(E.parrot, 'next'); hold(E.pirates, 'next'); hold(E.aurora, 'next'); hold(E.sand, 'next');
  if (!E.starryNight.force) { E.starryNight.active = false; E.starryNight.dayId = Math.floor(W.S.t / W.S.dayLen); }   // no nightly roll
  if (spectacleDebug.ST && !spectacleDebug.ST.active) hold(spectacleDebug.ST, 'cooldown');
}

// ------------------------------------------------------------------ the catalog: every inspectable thing, from the registries
const label = (k) => String(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
function catalog() {
  const G = (id, name, items, note) => ({ id, name, note, items });
  const it = (id, run, extra = {}) => ({ id, name: extra.name || label(id), run, ...extra });
  const staged = Object.keys(cameos).filter((k) => cameos[k].staged);
  const crossing = Object.keys(cameos).filter((k) => !cameos[k].staged);
  const npcIds = [...new Set(DEST_ORDER.flatMap((d) => DESTS[d].eventPool || []))];
  return [
    G('guests', 'Visitors (guests)', GUEST_KEYS.map((k) => it(k, () => guestDebug.start(k), { tag: GUESTS.find((g) => g.k === k)?.era }))),
    G('cameos', 'Cameos (road and sky lanes)', crossing.map((k) => it(k, () => wonderDebug.start(k, 0), { tag: cameos[k].lane + (cameos[k].rare ? ' · rare' : '') }))),
    G('eggs', 'Easter eggs (staged on the event road)', staged.map((k) => it(k, () => wonderDebug.start(k, 0), { tag: 'staged' }))),
    G('wonders', 'Small wonders and the glass moth', AMBIENT_WONDERS.map((k) => it(k, () => wonderDebug.start(k, 0)))),
    G('glass', 'Moments on the glass', GLASS.map((k) => it(k, () => guestDebug.glass(k)))),
    G('moments', 'Sightings and sky events', MOMENT_KEYS.map((k) => it(k, () => (SKY_EVENT_KEYS[k] ? skyEventDebug.start(SKY_EVENT_KEYS[k]) : lifeDebug.start(k)),
      { tag: k === 'pirateFleet' ? 'coast' : k === 'aurora' ? 'tundra' : k === 'sandstorm' ? 'dune' : k === 'starryNight' ? 'night' : '' }))),
    G('creatures', 'Rare creatures', CREATURE_KEYS.map((k) => it(k, () => lifeDebug.start(k)))),
    G('celebrations', 'Celebrations', [...CELEB_KEYS.map((k) => it(k, () => celebrationDebug.start(k))), it('stop', () => celebrationDebug.stop(), { name: '■ End celebration' })]),
    G('spectacles', 'Spectacles and sky charms', [...SPECTACLE_KEYS.map((k) => it(k, () => spectacleDebug.start(k))),
      ...SKY_CHARMS.map((c) => it('charm:' + c.id, () => spectacleDebug.setCharm(c.id), { name: 'Charm: ' + label(c.id) }))]),
    G('mobs', 'Foes on the road', W.MOB_KINDS().flatMap((k) => [it(k, () => W.debugSpawn(k, 0)), it(k + ':elite', () => W.debugSpawn(k, 2), { name: label(k) + ' (elite)' })])),
    G('expeditions', 'Expedition pane', [...DEST_ORDER.flatMap((d) => STAGES.map((s) => it(d + ':' + s, () => { applyQaAdventure(d, s); hook.fitKingdom?.(true); }, { name: label(d) + ' · ' + s }))),
      it('close', () => { W.S.exp = null; W.S.follow = false; hook.fitKingdom?.(true); }, { name: '■ Close the pane' })], 'npcs: ' + npcIds.join(', ')),
    G('companions', 'Companions', ['none', ...Object.keys(COMPANIONS)].map((k) => it(k, () => equipCosmetic('companion', k)))),
    G('ambience', 'Ambience', ['none', ...AMBIENCE_LIST].map((k) => it(k, () => equipCosmetic('ambience', k)))),
    ...COSMETIC_GROUPS.filter((g) => g.k !== 'living').flatMap((g) => g.slots.map((slot) =>
      G('cos:' + slot, 'Atelier · ' + label(slot), COSMETICS.filter((c) => c.slot === slot).map((c) => it(c.id, () => equipCosmetic(slot, c.id), { tag: c.rare ? 'rare' : '' }))))),
    G('works', 'Grand works (style)', WORKS.flatMap((w) => w.styles.map((_, i) => it(w.k + ':' + i, () => setStyle(w.k, i), { name: label(w.k) + ' · style ' + (i + 1) })))),
    G('weather', 'Weather', [...WEATHER.map((k) => it(k, () => setWeather(k))), it('snowBanks', () => weatheringDebug.build(), { name: 'Build snow banks now' }),
      it('bolt', () => weatheringDebug.bolt(), { name: 'Lightning now' })]),
    G('locations', 'Provinces', LOC_KEYS.map((k) => it(k, () => look({ loc: k })))),
    G('packs', 'Rift packs', PACK_KEYS.map((k) => it(k, () => look({ pack: k })))),
    G('focus', 'Focus places', FOCUS_SPOTS.filter((f) => !String(f.id).startsWith('sug')).map((f) => it(f.id, () => UI.toggleFocusUI(f.id))).concat([it('off', () => UI.toggleFocusUI(false), { name: '■ Leave focus' })])),
    G('telemetry', 'Machine readings (simulated)', Object.keys(SCENARIOS).map((k) => it(k, () => setScenario(k), { name: SCENARIOS[k].name }))),
  ];
}
let CAT = null;
const cat = () => (CAT ||= catalog());
export function run(group, id) {
  const g = cat().find((x) => x.id === group), item = g?.items.find((x) => x.id === id);
  if (!item) return { ok: false, error: 'unknown ' + group + '/' + id };
  window.CD_LAB_SEED?.(7919 + [...(group + id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 0));
  try { item.run(); return { ok: true }; } catch (err) { console.error('[lab]', group, id, err); return { ok: false, error: String(err && err.message || err) }; }
}
const listing = () => cat().map((g) => ({ id: g.id, name: g.name, note: g.note, items: g.items.map(({ id, name, tag }) => ({ id, name, tag })) }));

// ------------------------------------------------------------------ contact sheets: real painters, true relative size
// Everything stands on one ground line at the same world scale (ks px per world unit) beside a reference villager, so
// proportions can be judged against each other. 'silhouette' fills each figure with ink for the squint test.
const REF = { cloth: 'sage', hat: 'straw', tool: null, facing: 1, phase: 0, seed: 3, moving: false, h: 1, role: 'townsfolk' };
const FAMILIES = {
  guests: () => GUEST_KEYS.map((k) => ({ k, w: 3.2, draw: (g, ks, t) => guestFigure(k, g, 0, 0, ks, t) })),
  mobs: () => [...new Set([...Object.keys(MOBS), ...W.MOB_KINDS()])].map((k) => ({ k, w: 2.2, draw: (g, ks, t) => A.drawEnemy(g, 0, 0, ks, mob(k), t) })),
  villagers: () => {
    const seen = new Set(), out = [];
    for (const v of [...W.live.villagers, ...W.live.guards]) {
      const key = (v.role || '') + '|' + (v.prof || v.hat || v.tool || '');
      if (seen.has(key) || out.length >= 26) continue;
      seen.add(key);
      out.push({ k: (v.prof || v.role || 'folk') + (v.tool ? ' · ' + v.tool : ''), w: 1.6, draw: (g, ks, t) => A.drawPerson(g, 0, 0, ks, { ...v, moving: false, action: null, sit: false, greeting: null, back: null, facing: 1 }, t) });
    }
    return out;
  },
  companions: () => [{ k: 'Biscuit (village cat)', w: 2, draw: (g, ks, t) => drawBiscuit(g, t, [0, 0], ks * BISCUIT_S, { face: 1, state: 'sit', x: 0, z: 0 }) },
    ...Object.keys(COMPANIONS).map((k) => ({ k, w: 2, draw: (g, ks, t, top) => { const c = COMPANIONS[k]; g.save(); g.translate(0, -(c.air || 0) * ks); drawCompanion(g, k, ks * c.size * COMPANION_U, t, { moving: false, night: 0, top }); g.restore(); } }))],
  // the small things that live in each place you can focus on (focus-places.js), at the size they are drawn there
  critters: () => {
    const env0 = { t: 1.3, night: 0, day: 0.5, winter: false, top: false };
    // (the koi, the dragonfly and the dove only draw a reaction: their bodies are the pond's and plaza's own, listed after)
    const out = allCritters().filter((c) => !['pond.koi', 'pond.dragonfly', 'plaza.dove'].includes(c.id)).map((c) => ({ k: c.id, w: 1.6, draw: (g, ks, t, top) => {
      const env = { ...env0, t, top, night: c.when && !c.when(env0) ? 1 : 0 };
      const art = WORKSHOP ? CRITTER_ART[c.id] : null, u = ks * (c.size || 1) * (top ? 0.9 : 1) * 1.7 * (art ? art.k : 1);
      if (art) drawCritterArt(art, g, u, t, { react: 0 }, env); else c.draw(g, u, t, { react: 0 }, env);
    } }));
    if (WORKSHOP) out.push(
      { k: 'plaza dove', w: 1, draw: (g, ks, t) => drawDove(g, ks * 1.5, t, 1, 0) },
      { k: 'pond frog', w: 1, draw: (g, ks) => drawFrog(g, ks * 1.3) },
      { k: 'dragonfly', w: 1, draw: (g, ks, t) => drawDragonfly(g, ks * 0.7, 0.3, 0) },
      { k: 'butterfly', w: 1, draw: (g, ks) => { g.translate(0, -ks * 0.3); drawButterfly(g, ks * 1.2, '#e8a4b8', 0.9); } },
      { k: 'koi', w: 1.4, draw: (g, ks) => drawKoi(g, ks * 0.32, 0.1, { col: '#f08a4b', belly: '#fff2e0', spot: '#fff6ee' }) },
      { k: 'pond lotus', w: 1, draw: (g, ks) => drawLotus(g, ks * 0.35, 0.9, '#f7bfd0', PAL.gold, false) });
    return out;
  },
  wildlife: () => WILD_SHEET.map((k) => ({ k, w: k === 'tortoise' ? 7 : 2.6, draw: (g, ks, t) => drawWildForSheet(g, k, ks, t) })),
  animals: () => ANIMAL_SPECIES.map((sp, i) => ({ k: sp.id, w: 2, draw: (g, ks, t, top) => drawAnimal(g, { id: i, kind: sp.id, coat: 0, acc: 'none', state: 'graze', phase: 0, face: 1 }, ks * sp.size * ANIMAL_U, t, { top }) })),
  heroes: () => HERO_DEFS.flatMap((h, i) => Object.keys(ADV_OUTFITS).slice(0, 2).map((o) => ({ k: h.id + ' · ' + o, w: 1.8, draw: (g, ks, t) => drawHero(g, 0, 0, ks, i, h, { hat: ['plume', 'wizard', 'straw'][i] }, ADV_OUTFITS[o], { facing: 1 }, t) }))),
  bosses: () => DEST_ORDER.map((d) => { const b = DESTS[d].boss; return { k: d + ' · ' + b.kind, w: 6, draw: (g, ks, t) => drawBossModel(g, b.kind, ks * 2.2, b.col, b.glow, t, {}) }; }),
  npcs: () => [...new Set(DEST_ORDER.flatMap((d) => DESTS[d].eventPool || []))].map((id) => ({ k: id, w: 3, draw: (g, ks, t) => drawNpc(g, id, 0, 0, ks, t, false, {}) })),
  buildings: () => [
    ['castle', () => A.castleSprite(W.S.gate?.lvl || 1)], ['gate', () => A.gateSprite(5)], ['windmill', () => A.windmillSprite()], ['granary', () => A.granarySprite()],
    ['forge', () => A.forgeSprite()], ['mine', () => A.mineSprite()], ['elder oak', () => A.elderOakSprite()], ['archer 5', () => A.towerSprite('archer', 5)],
    ['mage 5', () => A.towerSprite('mage', 5)], ...W.PROJECTS.filter((p) => p.k !== 'keep' && p.k !== 'spire').map((p) => [p.k, () => A.projectSprite(p.k, 3)]), ['spire 10', () => A.spireSprite(10)],
  ].map(([k, mk]) => ({ k, w: 6, sprite: mk })),
  // province props (coast, dune, tundra): the igloo is the props benchmark (Model Bible, "The igloo lesson")
  props: () => PROP_LIST().map((id) => ({ k: id, w: 3, draw: (g, ks, t) => drawPropAt(g, id.split(':')[1], 0, 0, ks, t, 0) })),
  trees: () => A.TREE_TYPES.map((k) => ({ k, w: 3, draw: (g, ks) => A.blitTree(g, A.trunkSprite(k, 1, 3), A.canopySprite(k, 1, 3), 0, 0, ks / cam.ks) })),
};
function mob(kind) {
  return { kind, size: W.MOB_SIZE(kind) || 1, facing: -1, phase: 1, hit: 0, rank: 0, alt: kind === 'wyrm' ? 1.2 : 0, seed: 3, atk: 0, cd: 1, spawnT: 1, moving: false, auraColor: PAL.gloom, color: kind === 'slime' ? '#9b86b4' : null };
}
// Contact sheet: every item drawn by its production painter, cropped to what it actually paints, laid out in rows on one
// ground line per row. o.view ('side' | 'top') draws the vertical-dock variants; o.ks = px per world unit (gameplay is 8-16).
function withView(view, fn) {
  const previous = { view: cam.view, showcase: cam.showcase, perspective: cam.perspective };
  cam.view = view || cam.view;
  cam.showcase = cam.perspective = false;
  try { return fn(cam.view === 'top'); } finally { Object.assign(cam, previous); }
}
function paintItem(it, ks, t, top, dpr) {
  // draw onto a roomy scratch canvas, then keep only the painted box
  const W0 = Math.ceil(ks * 16 + 60), H0 = Math.ceil(ks * 24 + 60), oy = Math.round(H0 * 0.86);
  const c = document.createElement('canvas'); c.width = Math.ceil(W0 * dpr); c.height = Math.ceil(H0 * dpr);
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(W0 / 2, oy);
  if (it.sprite) A.blit(g, it.sprite(), 0, 0, ks / cam.ks); else it.draw(g, ks, t, top);
  const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, x1 = -1, y0 = c.height, y1 = -1;
  for (let y = 0; y < c.height; y += 1) for (let x = 0; x < c.width; x += 1) if (d[(y * c.width + x) * 4 + 3] > 6) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { c, x0: 0, x1: 1, y0: 0, y1: 1, gx: W0 / 2 * dpr, gy: oy * dpr };
  return { c, x0, x1, y0, y1, gx: (W0 / 2) * dpr, gy: oy * dpr };
}
export function sheet(family, canvas, o = {}) {
  const make = FAMILIES[family];
  if (!make || !canvas) return { ok: false };
  const ks = o.ks || 34, t = o.t ?? 1.3, sil = !!o.silhouette, width = o.width || 1400;
  const dpr = Math.min(2, devicePixelRatio || 1), errors = [];
  const items = [{ k: 'reference villager (1 unit)', ref: true, draw: (gg, k2) => A.drawPerson(gg, 0, 0, k2, { ...REF, skin: PAL.skin, hair: '#6b4a3a' }, t) }, ...make()];
  const cells = withView(o.view, (top) => items.map((it) => {
    let p;
    try { p = paintItem(it, ks, t, top, dpr); } catch (err) { errors.push(it.k + ': ' + (err && err.message)); p = null; }
    const above = p ? (p.gy - p.y0) / dpr : 20, below = p ? Math.max(0, (p.y1 - p.gy) / dpr) : 0;
    const left = p ? (p.gx - p.x0) / dpr : 30, right = p ? (p.x1 - p.gx) / dpr : 30;
    const w = Math.max(96, left + right + 22, String(it.k).length * 6.2 + 10);
    return { it, p, above, below, left, right, w };
  }));
  // flow into rows
  const rows = []; let row = null;
  for (const c of cells) { if (!row || row.w + c.w > width) rows.push(row = { cells: [], w: 0 }); row.cells.push(c); row.w += c.w; }
  for (const r of rows) { r.above = Math.max(ks * 1.2, ...r.cells.map((c) => c.above)) + 14; r.below = Math.max(...r.cells.map((c) => c.below)) + 26; }
  const totalH = rows.reduce((a, r) => a + r.above + r.below, 0), totalW = Math.max(...rows.map((r) => r.w));
  canvas.width = Math.ceil(totalW * dpr); canvas.height = Math.ceil(totalH * dpr);
  canvas.style.width = totalW + 'px'; canvas.style.height = totalH + 'px';
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = o.bg || PAL.grassLight || '#e8eedc'; g.fillRect(0, 0, totalW, totalH);
  let y = 0;
  for (const r of rows) {
    const gy = y + r.above; let x = 0;
    for (const c of r.cells) {
      const cx = x + 11 + c.left;
      g.strokeStyle = alpha(PAL.ink, 0.12); g.lineWidth = 1; g.beginPath(); g.moveTo(x + 4, gy); g.lineTo(x + c.w - 4, gy); g.stroke();
      for (let u = 1; u * ks < r.above - 8; u++) { g.fillStyle = alpha(PAL.ink, 0.18); g.fillRect(x + 2, gy - u * ks, 5, 1); }
      if (c.p) {
        const { p } = c, sw = p.x1 - p.x0 + 1, sh = p.y1 - p.y0 + 1;
        if (sil && !c.it.ref) { const pg = p.c.getContext('2d'); pg.setTransform(1, 0, 0, 1, 0, 0); pg.globalCompositeOperation = 'source-in'; pg.fillStyle = PAL.ink; pg.fillRect(0, 0, p.c.width, p.c.height); }
        g.drawImage(p.c, p.x0, p.y0, sw, sh, cx - (p.gx - p.x0) / dpr, gy - (p.gy - p.y0) / dpr, sw / dpr, sh / dpr);
      } else { g.fillStyle = '#c0392b'; g.font = '11px sans-serif'; g.fillText('draw failed', x + 8, gy - 8); }
      g.fillStyle = PAL.ink; g.font = '11px "Segoe UI", sans-serif'; g.textAlign = 'center';
      g.fillText(String(c.it.k).slice(0, 34), x + c.w / 2, gy + r.below - 9);
      x += c.w;
    }
    y += r.above + r.below;
  }
  return { ok: true, count: items.length - 1, errors, view: o.view || cam.view, ks };
}

// Measured size of every figure, in reference-villager heights (opaque pixels only, so soft shadows and glows do not count)
export function measure(family, ks = 40, view) {
  return withView(view, (top) => measureIn(family, ks, top));
}
function measureIn(family, ks, top) {
  const box = (draw) => {
    const W0 = Math.ceil(ks * 14), H0 = Math.ceil(ks * 22), c = document.createElement('canvas'); c.width = W0; c.height = H0;
    const g = c.getContext('2d'); g.translate(W0 / 2, H0 * 0.9);
    try { draw(g); } catch (_) { return null; }
    const d = g.getImageData(0, 0, W0, H0).data; let x0 = W0, x1 = -1, y0 = H0, y1 = -1;
    for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) if (d[(y * W0 + x) * 4 + 3] > 150) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { w: x1 - x0 + 1, h: y1 - y0 + 1, lift: Math.max(0, H0 * 0.9 - y1 - 1) };
  };
  const ref = box((g) => A.drawPerson(g, 0, 0, ks, { ...REF, skin: PAL.skin, hair: '#6b4a3a', noShadow: true }, 1.3));
  return (FAMILIES[family]?.() || []).map((it) => {
    const b = box((g) => (it.sprite ? A.blit(g, it.sprite(), 0, 0, ks / cam.ks) : it.draw(g, ks, 1.3, top)));
    return b ? [it.k, +(b.h / ref.h).toFixed(2), +(b.w / ref.h).toFixed(2), +(b.lift / ref.h).toFixed(2)] : [it.k, null];
  });
}

// ------------------------------------------------------------------ inventory (for docs/INVENTORY.md)
export function inventory() {
  return Object.fromEntries([
    ...listing().map((g) => [g.id, g.items.map((i) => i.id)]),
    ['keepsakes', Object.entries(KEEPS).map(([g, k]) => g + '→' + k)],
    ['projects', W.PROJECTS.map((p) => p.k)], ['works', WORK_KEYS], ['palettes', Object.keys(THEMES)],
    ['sheets', Object.keys(FAMILIES)], ['trees', A.TREE_TYPES], ['animals', ANIMAL_SPECIES.map((a) => a.id)],
    ['bosses', DEST_ORDER.map((d) => d + ':' + DESTS[d].boss.kind)], ['heroes', HERO_DEFS.map((h) => h.id)],
  ]);
}

// a still of the finished frame (after the watercolor pass and the light map), for storyboards
export function snap(w = 360) {
  const cv = document.getElementById('cv');
  const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * cv.height / cv.width);
  c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}
// Gallery: everything a player can see, cropped to itself. Each item of a catalog group is triggered after a reset and
// the finished frame (watercolor and lights included) is compared with a still taken just before. The largest region
// that changed (with any other region at least a fifth its size) is kept, at whichever moment shows the most of it
// (cameos cross the screen, so one moment is not enough). The kingdom and the sky's clock are held meanwhile. Things drawn outside the canvas
// (toasts, panels) cannot be caught: those items come back with box null and a whole-frame still instead.
const GRID = 4;   // diff at 1/GRID scale, in tiles of TILE px there
const TILE = 6;
function grab(scale = 1) {
  const cv = document.getElementById('cv');
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(cv.width / scale)); c.height = Math.max(1, Math.round(cv.height / scale));
  c.getContext('2d', { willReadFrequently: true }).drawImage(cv, 0, 0, c.width, c.height);
  return c;
}
// The render check's signal: what draws during the next few rendered frames. Every canvas draw call records the named
// functions that issued it (an inline closure counts by its line), and the renderer's own trace adds its click boxes,
// occlusion items and sprite keys. Stack frames from the Lab and from helpers shared by everything are left out.
const SHARED = /^(lab|lab-assets|lab-trace|util|craft|watercolor|main)$/;
const SETTING_PX = 120;    // a held frame barely moves (a held control changes about 30 px): more is the setting (a door, a lamp)
const EVENT_TILES = 24;     // a live frame does (villagers, smoke, swaying trees); an event that changes this much counts
// What draws now and then with nothing triggered (the sky cache refreshing, the night sky, a foe walking in) is learned
// before the check, by day and by night, and never counts as new.
const NOISE = new Set();
// foes keep walking in with the kingdom live (they are checked as stills); numbered boxes and items are villagers; the
// renderer's own inline closures are kingdom traffic (ore carts, smoke)
const NOT_NEW = /^(render@|mobs\.|art\.(eyes|drawEnemy|glowEye)$|render\.hpBar$|hit:enemy|(item|hit):.*\d)/;
const GENERIC = /^(fn|f|draw|paint|eval|<anonymous>)$/;   // closures called through a property: told apart by their line
async function learnNoise(look) {
  const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000)), { day, loc, calm } = state();
  LS.calm = true; reset();
  // every province by day and by night (each has its own wildlife and sky), then dawn at home
  for (const [l, d] of [...LOC_KEYS.flatMap((l) => [[l, 0.45], [l, 0.95]]), [loc, 0.2]]) {
    look({ loc: l, day: d }); await sleep(0.4);
    for (let i = 0; i < 6; i++) { for (const p of await drawers()) NOISE.add(p); await sleep(0.4); }
  }
  look({ loc, day, calm });
  return [...NOISE];
}
async function drawers(ms = 160) {
  const P = CanvasRenderingContext2D.prototype, names = ['fill', 'stroke', 'drawImage', 'fillRect', 'fillText'], orig = {}, seen = new Set();
  for (const k of names) {
    orig[k] = P[k];
    P[k] = function (...a) {
      const st = new Error().stack.split('\n');
      for (let i = 2; i < Math.min(st.length, 8); i++) {
        const m = /at (?:(?:new )?([\w$.<>]+) \()?[^()]*\/js\/([\w-]+)\.js(?:\?[^:]*)?:(\d+)/.exec(st[i]);
        const fn = m && m[1] && m[1].split('.').pop();
        if (m && !SHARED.test(m[2])) seen.add(m[2] + (fn && !GENERIC.test(fn) ? '.' + fn : '@' + m[3]));
      }
      return orig[k].apply(this, a);
    };
  }
  traceReset(); TRACE.on = true;
  // the game paints on its own timer, not on animation frames: wait long enough for several of its frames
  try { await new Promise((r) => setTimeout(r, ms)); }
  finally {
    for (const k of names) P[k] = orig[k];
    TRACE.on = false;
    for (const k of TRACE.hits) seen.add('hit:' + k);
    for (const k of TRACE.items) seen.add('item:' + k);
  }
  return seen;
}
function changedPixels(a, b) {
  const da = a.getContext('2d').getImageData(0, 0, a.width, a.height).data, db = b.getContext('2d').getImageData(0, 0, b.width, b.height).data;
  let n = 0;
  for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 24) n++;
  return n;
}
function hotTiles(a, b) {
  const w = a.width, h = a.height, cols = Math.ceil(w / TILE), rows = Math.ceil(h / TILE);
  const da = a.getContext('2d').getImageData(0, 0, w, h).data, db = b.getContext('2d').getImageData(0, 0, w, h).data;
  const hot = new Uint8Array(cols * rows), cnt = new Uint16Array(cols * rows);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 54) cnt[((y / TILE) | 0) * cols + ((x / TILE) | 0)]++;
  }
  for (let k = 0; k < hot.length; k++) hot[k] = cnt[k] > TILE * TILE * 0.25 ? 1 : 0;   // a walking villager fills less
  return { hot, cols, rows };
}
// tiles that change on their own while nothing is triggered (villagers, water, drifting clouds), grown by one tile
function noiseMask(a, b) {
  const { hot, cols, rows } = hotTiles(a, b), m = new Uint8Array(hot.length);
  for (let k = 0; k < hot.length; k++) if (hot[k]) {
    const cx = k % cols, cy = (k / cols) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) m[ny * cols + nx] = 1; }
  }
  return m;
}
function changedRegion(a, b, noise, all = false) {
  const { hot, cols, rows } = hotTiles(a, b);
  if (noise) for (let k = 0; k < hot.length; k++) if (noise[k]) hot[k] = 0;
  // connected regions of changed tiles (8-neighbour)
  const seen = new Uint8Array(hot.length), parts = [];
  for (let s = 0; s < hot.length; s++) {
    if (!hot[s] || seen[s]) continue;
    const st = [s]; seen[s] = 1;
    let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    while (st.length) {
      const k = st.pop(), cx = k % cols, cy = (k / cols) | 0; n++;
      x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const q = ny * cols + nx;
        if (hot[q] && !seen[q]) { seen[q] = 1; st.push(q); }
      }
    }
    parts.push({ n, x0, y0, x1, y1 });
  }
  // The largest region, joined by every other region at least a fifth its size: a procession, a fireworks show or a
  // parade is several pieces, while leftover flicker elsewhere stays small and is dropped.
  const top = parts.reduce((m, p) => (p.n > (m?.n || 0) ? p : m), null);
  if (!top || top.n < 3) return null;
  // joined only when it lies within one diagonal of the largest region (three owl wagons, not a cloud across the sky)
  const reach = Math.hypot(top.x1 - top.x0 + 1, top.y1 - top.y0 + 1) + 2;
  const gap = (p) => Math.hypot(Math.max(0, p.x0 - top.x1, top.x0 - p.x1), Math.max(0, p.y0 - top.y1, top.y0 - p.y1));
  const keep = all ? parts.filter((p) => p.n >= 2) : parts.filter((p) => p === top || (p.n >= Math.max(3, top.n * 0.2) && gap(p) <= reach));
  const x0 = Math.min(...keep.map((p) => p.x0)), y0 = Math.min(...keep.map((p) => p.y0));
  const x1 = Math.max(...keep.map((p) => p.x1)), y1 = Math.max(...keep.map((p) => p.y1));
  return { n: keep.reduce((a, p) => a + p.n, 0), parts: keep.length, x: x0 * TILE, y: y0 * TILE, w: (x1 - x0 + 1) * TILE, h: (y1 - y0 + 1) * TILE };
}
// the item alone: only the pixels it changed (grown a little so soft edges and outlines come along), on transparency
function cutOut(before, after, x, y, w, h, grow) {
  const A0 = before.getContext('2d').getImageData(x, y, w, h).data, img = after.getContext('2d').getImageData(x, y, w, h), B0 = img.data;
  let m = new Uint8Array(w * h);
  for (let i = 0, p = 0; p < m.length; p++, i += 4) m[p] = Math.abs(A0[i] - B0[i]) + Math.abs(A0[i + 1] - B0[i + 1]) + Math.abs(A0[i + 2] - B0[i + 2]) > 40 ? 1 : 0;
  // fill small holes, then grow: two box passes (rows, then columns)
  const pass = (src, horiz, r) => {
    const d = new Uint8Array(src.length);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      let on = 0;
      for (let k = -r; k <= r && !on; k++) { const ax = horiz ? xx + k : xx, ay = horiz ? yy : yy + k; if (ax >= 0 && ay >= 0 && ax < w && ay < h && src[ay * w + ax]) on = 1; }
      d[yy * w + xx] = on;
    }
    return d;
  };
  m = pass(pass(m, true, grow), false, grow);
  for (let p = 0; p < m.length; p++) if (!m[p]) B0[p * 4 + 3] = 0;
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}
let galleryBusy = false;
export async function gallery(group, o = {}) {
  const g = cat().find((x) => x.id === group);
  if (!g) return { ok: false, error: 'unknown group ' + group };
  if (galleryBusy) return { ok: false, error: 'a gallery capture is already running' };   // two loops would reset each other
  galleryBusy = true;
  const times = (o.times || [1, 2.5, 4.5, 7]).slice().sort((a, b) => a - b), pad = o.pad ?? 10, only = o.only;
  const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
  const out = [];
  // Runtime only, never saved: the kingdom and the sky's clock stand still while items are captured. Celebrations,
  // spectacles and Easter eggs are staged with villagers walking in: those run with the kingdom live (the sky still
  // held) and come back as the whole area they changed, in context, since a cut-out of a whole-town event says little.
  const staged = o.scene ?? ['celebrations', 'spectacles', 'eggs'].includes(group);
  W.live.labHold = o.hold ?? !staged; W.live.labSky = true;
  try {
  for (const it of g.items) {
    if (only && !only.includes(it.id)) continue;
    let r, best, baseFull;
    // A region over half the frame means the whole scene changed under us (a setting changed mid-capture): try once more.
    for (let tries = 0; tries < 2; tries++) {
      reset(); await sleep(0.35);
      const base = grab(GRID); baseFull = grab(1);
      await sleep(o.watch ?? 1);   // watch the quiet scene first: whatever moves now is not the item
      const noise = noiseMask(base, grab(GRID));
      r = run(group, it.id); best = null;
      let t0 = 0;
      // slow arrivals (a regatta drifting in from the edge) get later looks, only while nothing has appeared yet
      for (const t of [...times, ...(o.late ?? [12, 20]).filter((x) => x > times[times.length - 1])]) {
        if (t > times[times.length - 1] && best) break;
        await sleep(t - t0); t0 = t;
        const box = changedRegion(base, grab(GRID), noise, staged);
        if (box && (!best || box.n > best.box.n)) best = { box, t, full: grab(1) };
      }
      if (!best || best.box.w * best.box.h < base.width * base.height * 0.5) break;
    }
    let url, cut = null, box = null;
    if (best) {
      const k = GRID, f = best.full;
      const x = Math.max(0, best.box.x * k - pad), y = Math.max(0, best.box.y * k - pad);
      const w = Math.min(f.width - x, best.box.w * k + pad * 2), h = Math.min(f.height - y, best.box.h * k + pad * 2);
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(f, x, y, w, h, 0, 0, w, h);
      url = c.toDataURL('image/png'); box = { x, y, w, h, t: best.t };
      if (!staged) cut = cutOut(baseFull, f, x, y, w, h, o.grow ?? 3);
    } else url = snap(Math.min(1600, document.getElementById('cv').width));   // nothing cut out: the whole frame, sharp
    out.push({ id: it.id, name: it.name, ok: r.ok, error: r.error, box, url, cut, scene: staged, dpr: cam.dpr || 1, ks: cam.ks });
    o.onItem?.(out[out.length - 1], out.length, g.items.length);
  }
  } finally { W.live.labHold = W.live.labSky = false; galleryBusy = false; }
  reset();
  return { ok: true, group, items: out };
}
// Smoke test: trigger every catalog item in turn and record anything that throws (in the trigger or while it is drawn).
const SWEEP = { on: false, cur: '', errors: [], done: 0, total: 0 };
addEventListener('error', (e) => { if (SWEEP.on) SWEEP.errors.push(SWEEP.cur + ' · ' + (e.message || e.error)); });
export async function sweep(o = {}) {
  const wait = o.wait ?? 900, only = o.groups;
  const items = cat().filter((g) => !only || only.includes(g.id)).flatMap((g) => g.items.map((i) => [g.id, i.id]));
  Object.assign(SWEEP, { on: true, errors: [], done: 0, total: items.length });
  const ce = console.error;
  console.error = (...a) => { SWEEP.errors.push(SWEEP.cur + ' · ' + a.map(String).join(' ')); ce.apply(console, a); };
  for (const [g, id] of items) {
    SWEEP.cur = g + '/' + id; reset();
    const r = run(g, id);
    if (!r.ok) SWEEP.errors.push(SWEEP.cur + ' · ' + r.error);
    await new Promise((res) => setTimeout(res, wait));
    SWEEP.done++;
  }
  reset(); W.S.exp = null; W.S.follow = false; hook.fitKingdom?.(true);
  console.error = ce; SWEEP.on = false;
  return SWEEP;
}
// clear whatever the last trigger started, so a storyboard row shows one thing at a time
export function reset() {
  guestDebug.V.cur = null; guestDebug.V.force = null; guestDebug.G.m = null;
  const wa = wonderDebug.active; wa.show = null; wa.ambient = null; wa.notice = null;
  const M = lifeDebug.M; M.balloon = M.caravan = M.lanterns = M.whale = M.deer = null; M.force = null; M.cforce = null; M.rainbow = 0;
  for (const k of ['stag', 'foxes', 'tortoise', 'spirit', 'owl', 'dragon']) if (k in M) M[k] = null;
  const E = skyEventDebug.state; E.parrot.flock = null; E.pirates.fleet = null; E.aurora.active = false; E.aurora.fade = 0; E.sand.active = false; E.sand.fade = 0;
  E.starryNight.force = false; E.starryNight.active = false;
  if (spectacleDebug.ST) spectacleDebug.ST.active = null;
  celebrationDebug.stop();
  W.live.enemies.length = 0;
}

// Hold: the kingdom, its events and the sky's clock stand still (runtime only, never saved). Version frames start held, so every
// version begins from the same seeded state; the Lab releases and re-holds them together for matched timing.
export function hold(on = true) { W.live.labHold = W.live.labSky = W.live.labFreeze = !!on; return !!on; }
// Advance a held frame by exactly `secs` of kingdom time in fixed steps (identical in every compared frame).
export function advance(secs = 1) {
  // the same seed from the same state; render-paced accumulators (carts, birds, sparks, the mill) start level too, since
  // each frame's renderer has fed them at its own rate
  for (const k of Object.keys(W.live)) if (/Acc$/.test(k) && typeof W.live[k] === 'number') W.live[k] = 0;
  if (typeof W.live.millAngle === 'number') W.live.millAngle = 0;
  window.CD_LAB_SEED?.(4242 + Math.round(W.S.t * 10));
  hook.advance?.(secs);
  return state();
}

// ---------------------------------------------------------------- the model workspace (lab.html "Models")
// lab.html draws into its own canvases with these painters, and edits the very model objects this frame's game draws,
// so a change shows in the viewport, at game size and in the running scene on the next frame.
// event characters: the previous painters (same unit space as each model: feet at y = 0) and the model unit at game scale
const EVENT_OLD = { ...concertPainters, ...eggPainters };
const oldPainter = (id) => cameoPainter(id) || EVENT_OLD[id] || null;
const RIG_API = {
  models: MODELS,
  list: () => Object.keys(MODELS).map((id) => ({ id, name: MODELS[id].name || id, kind: cameos[id] ? 'cameo' : 'event', event: MODELS[id].event || null, old: !!oldPainter(id) })),
  // the model a catalog item opens: its own, or the first character of that event (the concert opens Lumen)
  modelFor: (id) => (MODELS[id] ? id : Object.keys(MODELS).find((k) => MODELS[k].event === id) || null),
  draw(ctx, id, o = {}) { if (MODELS[id]) drawRig(ctx, MODELS[id], o); },
  // the previous painter (the flat illustration) in the same unit space, for side-by-side comparison
  drawOld(ctx, id, t, clip) { const fn = oldPainter(id); if (!fn) return false; fn(ctx, t, clip); return true; },
  pivots: (id, o) => (MODELS[id] ? rigPivots(MODELS[id], o) : []),
  // every part as drawn (kit instances expanded to '<instance>.<part>')
  parts: (id) => (MODELS[id] ? flatParts(MODELS[id]) : []),
  touch: (id) => MODELS[id] && rigTouch(MODELS[id]),
  // pixels per model unit when this frame shows the cameo (its real size at this dock)
  gameSize: (id) => (cameos[id] ? cameoSizeFor(id) : cam.ks * (MODELS[id]?.gameScale ?? 1.4)),
  // run the cameo (or the model's event) in this frame's kingdom from `age` seconds in, held there (the event-scene preview)
  scene(id, age = 0, play = false) {
    if (cameos[id]) { wonderDebug.start(id, age); hold(!play); return true; }
    const ev = MODELS[id]?.event;
    if (ev && CELEB_KEYS.includes(ev)) {
      celebrationDebug.start(ev);
      const a = W.S.celeb?.active, back = (MODELS[id].sceneAt ?? 0) + age;
      if (a) { a.start -= back; a.until -= back; }
      if (ev === 'concert') focusWorldTarget({ id: 'celeb:concert', ...concertFocus() });   // the show's own staged camera
      hold(!play); return true;
    }
    if (ev) { wonderDebug.start(ev, (MODELS[id].sceneAt ?? 0) + age); hold(!play); return true; }
    return false;
  },
  replace(id, data) { if (!MODELS[id]) return; for (const k of Object.keys(MODELS[id])) delete MODELS[id][k]; Object.assign(MODELS[id], JSON.parse(JSON.stringify(data))); rigTouch(MODELS[id]); },
  palette: () => ({ pal: themeId, PAL: { ...PAL } }),
  // an inspection sheet: three camera angles, a motion strip and the squint silhouette at game size, the old painting
  turntable(cv, id, t = 1) {
    const g = cv.getContext('2d'), W = cv.width, Hh = cv.height, gs = Math.round(RIG_API.gameSize(id));
    g.fillStyle = '#dde9e6'; g.fillRect(0, 0, W, Hh);
    const at = (x, y, s, fn) => { g.save(); g.translate(x, y); g.scale(s, s); fn(); g.restore(); };
    at(W * 0.5, Hh * 0.32, W * 0.14, () => drawRig(g, MODELS[id], { t }));
    at(W * 0.2, Hh * 0.72, W * 0.07, () => drawRig(g, MODELS[id], { t: t + 0.4, yaw: 1.25 }));
    at(W * 0.78, Hh * 0.72, W * 0.07, () => drawRig(g, MODELS[id], { t: t + 0.8, yaw: -0.6, pitch: 0.5 }));
    for (let i = 0; i < 4; i++) at(W * (0.08 + i * 0.13), Hh * 0.94, gs, () => drawRig(g, MODELS[id], { t: t + i * 0.37 }));
    at(W * 0.68, Hh * 0.94, gs, () => cameoPainter(id)?.(g, t));
    at(W * 0.88, Hh * 0.94, gs, () => drawRig(g, MODELS[id], { t, flat: '#46374f' }));
    g.fillStyle = '#46374f'; g.font = '12px Segoe UI'; g.fillText(`${id} · game size ${gs} px/unit · motion strip | previous | silhouette`, 8, 16);
    return gs;
  },
};

// ---------------------------------------------------------------- the asset catalog (lab-assets.js): find, open, preview, reveal
const PAINTER_MODULES = ['adv-art', 'adv-cine', 'adv-scenery', 'adventure', 'art', 'atmos', 'aurora', 'celebrations', 'easter-eggs', 'fire', 'focus', 'guests',
  'iw-build', 'layout', 'living', 'moments', 'pasture', 'rifts', 'rig', 'sky-events', 'sky', 'spectacles', 'watercolor', 'weathering', 'wonders'];
const ASSETS = {
  cats: LA.CATS, listing: LA.listing, search: LA.search, get: (id, variant) => { const e = LA.entry(id); return e ? LA.summary(e, variant) : null; },
  preview: LA.preview, screenBox: LA.screenBox, unfocus: LA.unfocus,
  // put the entry on screen in this frame: its conditions, its sandbox state and its trigger; o.close adds the close-up camera
  show(id, o = {}) {
    const e = LA.entry(id); if (!e) return { ok: false, error: 'unknown asset ' + id };
    const v = o.variant ?? e.def;
    if (o.fresh !== false) reset();
    const r = LA.reveal(id, v, look);
    let ran = null;
    if (o.trigger !== false) {
      if (e.runModel) ran = { ok: RIG_API.scene(e.runModel, 0, true) };
      else if (e.run) ran = run(...(e.runVariant ? e.runVariant(v) : e.run));
    }
    if (o.close && id === 'celeb:concert' && ran?.ok) {
      focusWorldTarget({ id, label: e.name, ...concertFocus() });
    } else if (o.close) LA.focus(id, v, o.zoom || 2.2);
    else { LA.unfocus(); LA.revealInFrame(id, v); }
    return { ...r, ran, ok: r.ok && (!ran || ran.ok !== false) };
  },
  close: (id, variant, zoom) => LA.focus(id, variant, zoom),
  // Does it really draw? Measured in the frame itself, in one of two ways:
  //  - an event (a visitor, a cameo, a sky event, a spectacle) needs the kingdom live, since its systems run it. It counts
  //    when something new draws after the trigger: a painter (drawAurora, a guest's figure, an inline closure), a click
  //    box or an occlusion item that neither the calm frames before it nor the learned background drew; or, within two
  //    seconds, a change over EVENT_TILES tiles outside the tiles that moved anyway.
  //  - a setting or a condition (a cosmetic, a weather, a sky charm, a season, an hour, a province) is compared on a held
  //    frame, where nothing else moves: it counts when any tile changes. It is first set to another value of its kind,
  //    so one already on still shows a change.
  // id null is the control: nothing is triggered, and nothing may count.
  async rendered(id, mode = 'event') {
    const e = id ? LA.entry(id) : { need: () => ({}), def: null };
    if (!e) return { ok: false, error: 'unknown asset' };
    const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
    const n = e.need?.(e.def) || {};
    const st0 = state(), held0 = [W.live.labHold, W.live.labSky, W.live.labFreeze], S0 = JSON.stringify(W.S);
    reset(); LA.unfocus(); LS.calm = true;   // no random arrivals: a passing caravan is not the entry
    if (W.S.exp) { W.S.exp = null; W.S.follow = false; hook.fitKingdom?.(true); }   // each check starts without the expedition pane
    let apply, setting = mode === 'condition' || mode === 'setting';
    if (mode === 'condition') {
      look({ loc: n.loc ? (n.loc === 'vale' ? 'coast' : 'vale') : undefined, season: n.season != null ? (+n.season + 2) % 4 : undefined,
        day: n.day != null ? (+n.day > 0.7 || +n.day < 0.2 ? 0.45 : 0.95) : undefined, weather: n.weather ? (n.weather === 'clear' ? 'storm' : 'clear') : undefined });
      apply = () => { look({ loc: n.loc, season: n.season, day: n.day, weather: n.weather }); return { ok: true }; };
    } else if (!id) apply = () => ({ ok: true });
    else {
      LA.reveal(id, e.def, look);   // what it needs to appear comes first, so it is not mistaken for the entry
      const [g, item = ''] = e.run || [];
      const kind = item.includes(':') ? item.split(':')[0] + ':' : null;
      setting = !!g && (g.startsWith('cos:') || item === 'charm:none' || ['ambience', 'works', 'locations', 'packs', 'telemetry', 'focus', 'companions'].includes(g) || (g === 'weather' && WEATHER.includes(item)));
      if (setting) {
        const other = cat().find((x) => x.id === g)?.items.find((x) => x.id !== item && !/^(stop|close|off)$/.test(x.id) && (!kind || x.id.startsWith(kind)));
        if (other) run(g, other.id);
      }
      apply = () => (e.runModel ? { ok: RIG_API.scene(e.runModel, 0, true) } : run(g, item));
    }
    if (setting) hold(true);
    // the hour is pinned: with the kingdom live, dusk falling mid-check would bring the night sky's own painters
    let day0 = W.S.day; const pin = setInterval(() => { W.S.day = day0; }, 30);
    try {
      await sleep(0.5);
      const calm = new Set();
      for (let i = 0; i < 3; i++) { for (const p of await drawers()) calm.add(p); await sleep(0.25); }
      const sc = setting ? 1 : GRID, base = grab(sc); await sleep(0.4);
      const noise = noiseMask(base, grab(sc));
      const r = apply(); if (r && r.ok === false) return { ok: false, error: r.error };
      day0 = W.S.day;   // a condition may set the hour
      let t0 = 0;
      for (const t of setting ? [0.4, 1.2] : [0.4, 1.2, 3, 6, 10]) {
        await sleep(t - t0); t0 = t;
        if (!setting) {
          // something new, or one of the entry's own painters (it may already have been drawing: a sky event on its own schedule)
          const drew = [...await drawers()].filter((d) => !NOISE.has(d) && !NOT_NEW.test(d));
          const fresh = drew.filter((d) => !calm.has(d)), own = drew.filter((d) => e.uses?.includes(d));
          if (own.length) return { ok: true, at: t, by: 'its painter', drew: own.slice(0, 6) };
          if (fresh.length) return { ok: true, at: t, by: 'new drawing', drew: fresh.slice(0, 6) };
        }
        if (setting) { const px = changedPixels(base, grab(1)); if (px >= SETTING_PX) return { ok: true, at: t, by: 'pixels', px }; }
        else if (t < 2) { const box = changedRegion(base, grab(GRID), noise, true); if (box && box.n >= EVENT_TILES) return { ok: true, at: t, by: 'pixels', tiles: box.n }; }
      }
      return { ok: false, error: setting ? 'the held frame did not change' : 'nothing new drew within 10 s' };
    } finally {
      clearInterval(pin); reset();
      [W.live.labHold, W.live.labSky, W.live.labFreeze] = held0;
      const s = JSON.parse(S0); for (const k of Object.keys(W.S)) if (!(k in s)) delete W.S[k]; Object.assign(W.S, s);   // cosmetics, levels, unlocks back as they were
      look({ loc: st0.loc, season: st0.season, day: st0.day, weather: st0.weather, calm: st0.calm });
    }
  },
  learnNoise: () => learnNoise(look),
  async coverage(o = {}) {
    const modules = {};
    for (const m of PAINTER_MODULES) modules[m] = await import('./' + m + '.js');
    // the sandbox kingdom is put back as it was afterwards (reveals raise levels and place things)
    const before = JSON.stringify(W.S), st = state();
    const restore = () => { const s = JSON.parse(before); for (const k of Object.keys(W.S)) if (!(k in s)) delete W.S[k]; Object.assign(W.S, s); look({ loc: st.loc, season: st.season, day: st.day }); repaint(); };
    try {
      if (o.render !== false) await learnNoise(look);
      return await LA.coverage(look, { modules, run: o.run === false ? null : run, reset, restore, show: o.scene === false ? null : ASSETS.show, rendered: o.render === false ? null : ASSETS.rendered, skipRender: o.render === false, renderOnly: o.renderOnly, trace: o.trace });
    } finally { restore(); }
  },
};
// ------------------------------------------------------------------ readings held at a level, and staged camera shots
// A machine reading held at low, medium or high at once (no easing in), everything else at rest, so frames compare the
// same moment: the forge's hearth and smoke (GPU), the mine yard's carts (storage), and the rest.
const LEVELS = ['low', 'medium', 'high'];
const VITAL_AT = { gpu: [0.06, 0.47, 0.93], disk: [0.05, 0.45, 0.88], cpu: [0.06, 0.47, 0.93], net: [0.06, 0.6, 0.95], ram: [0.4, 0.72, 0.93] };
export function vital(key, level) {
  const i = typeof level === 'number' ? level : LEVELS.indexOf(level);
  if (!VITAL_AT[key] || i < 0 || i > 2) return { ok: false, error: 'vital(key, low|medium|high)' };
  const v = VITAL_AT[key][i];
  tele.wantLive = false; tele.mode = 'sim';
  setScenario('custom');
  Object.assign(tele.custom, SCENARIOS.idle, { [key]: v });
  tele.raw[key] = tele.s[key] = tele.slow[key] = v;
  vitals[key] = key === 'disk' ? Math.min(1, v * 1.15) : v;
  vitals.tier[key] = i;
  if (key === 'disk') { W.live.carts.length = 0; W.live.cartAcc = 0; }   // the yard fills to its new traffic from the mine mouth
  return { ok: true, key, level: LEVELS[i], value: v };
}
// Camera shots at playing size (the Showcase's own zoom, not a close-up): the forge, the mine yard, the castle end panned
// to as a player would, and an event's place
export function shot(name, arg) {
  setOverview(true); focusWorldTarget(null);
  const p = startingPose(cam.view, cam.W, cam.H, cam.showcase);
  const at = (x, z, zoom = p.zoom) => { setCameraPose({ ...p, x, z: z ?? p.z, zoom }); cam.userMoved = true; cam.overview = false; };
  const near = Math.max(p.zoom * 1.35, 2.1);   // the size a full Showcase shows a building at, a step closer
  // (z: the building's own depth, lifted so its chimney and smoke sit in the middle of the frame)
  if (name === 'forge') { const f = W.siteAt('forge'); at(f.x + 0.8, cam.view === 'top' ? f.z : f.z - 1.2, near); return true; }
  if (name === 'mine') {
    // the game's own focus on the mine, so whatever stands in front of the yard (the gate, a cottage) fades, as it does
    // for a player who follows a cart
    const y = W.mineYard();
    focusWorldTarget({ id: 'mine', anchor: () => { const b = W.mineYard().box; return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 1.2]; }, label: 'mine yard', zoom: near, half: [(y.box.x1 - y.box.x0) / 2 + 0.6, (y.box.z1 - y.box.z0) / 2 + 0.4], rise: 3 });
    return true;
  }
  if (name === 'market' || name === 'hidden') { at(25, -0.9); return true; }
  // the approved example: the mine, a lane tower and a cottage in one frame (the standard's first place)
  if (name === 'triad') { at(46.6, 3.9, near * 1.12); return true; }
  // the stage: the same frame with the mine yard busy, so a cart rides the loop while the cottage, mine, tower and gate stand around it
  if (name === 'stage') { vital('disk', 'medium'); W.live.cartAcc = 99; at(46.6, 3.9, near * 1.12); return true; }
  // the Mine–Gate district at ordinary play zoom (the Showcase's own, not a step closer): the frame the look is judged on first
  if (name === 'minegate') { vital('disk', 'medium'); W.live.cartAcc = 99; at(46.6, 2.4, p.zoom); return true; }
  // every other district of the rebuilt town at the same ordinary play zoom, centred where the blueprint says it is (tools/minegate-audit.mjs --district=…)
  if (name.startsWith('d-') && TOWN_VIEWS[name.slice(2)]) { const v = TOWN_VIEWS[name.slice(2)]; vital('disk', 'medium'); W.live.cartAcc = 99; at(v.x, v.z, p.zoom); return true; }
  if (name === 'event') { at(arg ?? 26, cam.perspective ? -1.5 : undefined); return true; }
  // the rebuilt town's other districts, framed where its blueprint says they are (town.js VIEWS)
  if (cam.perspective && ['farm', 'gate', 'towers', 'jetty', 'practice', 'orchard', 'wilds'].includes(name)) { const v = TOWN_VIEWS[name]; at(v.x, v.z, near); return true; }
  if (cam.perspective && (name === 'castle' || name === 'rift')) {
    const west = name === 'castle';
    setCameraPose({ ...p, x: west ? 5 : W.RIFT_X, z: 0, y: west ? 4 : 2.6 });
    panByScreenDelta(west ? 1e5 : -1e5, 0);
    return true;
  }
  if (name === 'castle') {
    // pan toward the castle end as far as the camera allows, then up or down until castle and pond are both in frame
    at(30, undefined, Math.max(minZoom() * 1.25, p.zoom * 0.85));
    const fits = () => {
      const c = LANDMARKS.castle, q = LANDMARKS.pond;
      const pts = [[c.x0, c.z, 0], [c.x1, c.z, c.top], [q.x0, q.z0, 0], [q.x1, q.z0, 0], [q.x0, q.z1, 0]].map(([x, z, y]) => Pc(x, z, y));
      return pts.every(([x, y]) => x >= 0 && x <= cam.W && y >= 0 && y <= cam.H);
    };
    for (let i = 0; i < 40; i++) panByScreenDelta(600, 0);
    for (let i = 0; i < 60 && !fits(); i++) { panByScreenDelta(0, 12); panByScreenDelta(4000, 0); }
    for (let i = 0; i < 120 && !fits(); i++) { panByScreenDelta(0, -12); panByScreenDelta(4000, 0); }
    return fits();
  }
  return false;
}
// an event at playing size: started, run to its readable moment, and framed by the ordinary Showcase camera
export function playEvent(group, id, age = 16) {
  const r = run(group, id);
  if (!r?.ok) return r;
  const a = W.S.celeb?.active;
  if (a && age) { if (a.start == null) a.start = W.S.t; a.start -= age; a.until -= age; }
  shot('event', W.S.celeb?.active ? celebFocusX() : 26);
  return r;
}

function stageMarket(hidden) {
  hold(true);
  advance(0.1);  // populate ambient workers before placing them at their normal stations
  lifeDebug.start('caravan');
  advance(0.2);
  if (lifeDebug.M.caravan) Object.assign(lifeDebug.M.caravan, { x: 31.4, state: 'stop', wait: 28 });
  const market = W.projSpot(W.projDef('market')), forge = W.siteAt('forge'), well = W.siteAt('well');
  const place = (person, x, z, pose = {}) => {
    if (person) Object.assign(person, { x, z, tx: x, tz: z, moving: false, emerge: 0, visible: true, action: null, carry: null, ...pose });
    return person;
  };
  const farmers = W.live.villagers.filter(v => v.role === 'farmer');
  const townsfolk = W.live.villagers.filter(v => v.role === 'townsfolk');
  const wood = W.live.villagers.filter(v => v.role === 'woodcutter');
  const smith = W.live.villagers.find(v => v.role === 'smith');
  place(smith, forge.x + 1.8, forge.z - 0.8, { action: 'hammer', actT: 0.83, facing: -1 });
  place(farmers[0], 12.8, -3.0, { action: 'hoe', actT: 0.92 });
  place(farmers[1], 31.3, -4.6, { action: 'hoe', actT: 0.28 });
  place(farmers[2], market.x - 1.0, market.z - 0.86, { hat: 'straw', carry: 'sack' });
  place(farmers[3], market.x + 2.0, market.z - 0.96, { carry: 'sack', facing: -1 });
  place(farmers[4], 20.0, -9.7, { hat: 'straw', carry: 'sack' });
  place(wood[0], 23.6, -2.0, { carry: 'log' });
  place(townsfolk[0], market.x + 0.64, market.z - 1.15, { cloth: 'rose' });
  place(townsfolk[1], well.x + 0.9, well.z - 0.82, { cloth: 'lavender', facing: -1 });
  place(townsfolk[2], 15.1, -11.4, { cloth: 'teal' });
  place(townsfolk[3], 12.4, 9.1, { cloth: 'mustard' });
  W.live.bubbles.length = 0;
  if (hidden) {
    const behind = place(townsfolk[4] || wood[1], forge.x + 0.48, forge.z + 1.34,
      { cloth: 'coral', hat: 'cap', carry: 'log', facing: -1 });
    return behind?.id;
  }
  return null;
}

export function install(ctx) {
  hook.fitKingdom = ctx.fitKingdom; hook.advance = ctx.advance;
  setInterval(calmTick, 100);
  const p = ctx.params;
  look({ art: p.get('art') || undefined, pal: p.get('pal') || undefined, season: p.get('season') ?? undefined, day: p.get('day') ?? undefined,
    weather: p.get('weather') || undefined, loc: p.get('loc') || undefined, ui: p.get('ui') || undefined, calm: p.get('calm') !== '0' });
  if (p.get('freeze') === '0') LS.day = null;
  const shotId = p.get('shot');
  if (p.get('hold') === '1' || shotId === 'market' || shotId === 'hidden') hold(true);
  if (p.get('shot') === 'overview') setOverview(true);
  if (p.get('shot') === 'overlook') setCameraPose({ ...cam, x: 32, y: 2, z: -6.8, zoom: 2.45 });
  // direct views: &vital=gpu:high · &shot=forge|mine|castle · &play=concert (an event at playing size)
  if (p.get('vital')) { const [k, l] = p.get('vital').split(':'); vital(k, l); }
  // (applied again once the frame has its final size)
  if (['forge', 'mine', 'castle', 'rift', 'market', 'hidden', 'farm', 'gate', 'towers', 'jetty', 'practice', 'orchard', 'wilds', 'triad', 'stage', 'minegate'].includes(shotId) || /^d-(market|forge|castle|farm|gate|towers|rift|jetty|practice|orchard|wilds)$/.test(shotId)) {
    let subject = null;
    setTimeout(() => {
      shot(shotId);
      if (shotId === 'market' || shotId === 'hidden') subject = stageMarket(shotId === 'hidden');
      document.documentElement.dataset.labShot = shotId;
      if (subject != null) document.documentElement.dataset.labSubject = 'v' + subject;
    }, 300);
    if (shotId === 'hidden' && p.get('inspect') !== '0') setTimeout(() => {
      const h = hits.find(h => h.inspect?.id === 'v' + subject);
      if (h) UI.inspectWorld(h);
    }, 480);
  }
  if (p.get('play')) setTimeout(() => {
    playEvent('celebrations', p.get('play'));
    if (p.get('hold') === '1') { advance(1.35); hold(true); }
    document.documentElement.dataset.labShot = p.get('play');
  }, 620);
  window.LAB = { rig: RIG_API, look, state, hold, advance, run, vital, shot, playEvent, catalog: listing, sheet, families: () => Object.keys(FAMILIES), inventory, measure, snap, gallery, reset, sweep, sweepState: () => ({ ...SWEEP }), assets: ASSETS, W, cam, occlusion: occlusionSnapshot };
  document.documentElement.dataset.lab = 'ready';
  window.parent?.postMessage?.({ lab: 'ready' }, location.origin);
}
