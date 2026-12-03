// Visual Lab, in-game half. Loaded only by main.js when the page runs with ?lab=1 (lab-guard.js has sealed every write
// path first). It seeds a sandbox kingdom, exposes window.LAB for lab.html, and draws contact sheets with the real
// production painters. Everything it lists is read from the game's own registries, so new content appears here by itself.
import * as W from './world.js';
import { cam } from './cam.js';
import { PAL, THEMES, applyTheme, themeId, TAU, alpha } from './util.js';
import { setArtMode, artMode } from './watercolor.js';
import * as A from './art.js';
import { GUESTS, GUEST_KEYS, KEEPS, guestDebug, guestFigure } from './guests.js';
import { cameos } from './cameos.js';
import { wonderDebug } from './wonders.js';
import { CELEB_KEYS, celebrationDebug } from './celebrations.js';
import { SPECTACLE_KEYS, SKY_CHARMS, spectacleDebug } from './spectacles.js';
import { MOMENT_KEYS, CREATURE_KEYS, lifeDebug } from './moments.js';
import { skyEventDebug } from './sky-events.js';
import { COMPANIONS, COMPANION_U, AMBIENCE_LIST, drawCompanion } from './living.js';
import { drawBiscuit, BISCUIT_S } from './moments.js';
import { COSMETICS, COSMETIC_GROUPS, equipCosmetic } from './cosmetics.js';
import { PACK_KEYS, LOC_KEYS, travel, summonPack, applyLook } from './rifts.js';
import { MOBS } from './mobs.js';
import { DESTS, DEST_ORDER, HERO_DEFS, ADV_OUTFITS, applyQaAdventure } from './adventure-rpg.js';
import { drawHero, drawNpc, drawBossModel } from './adv-art.js';
import { WORKS, WORK_KEYS, setStyle } from './works.js';
import { ANIMAL_SPECIES, ANIMAL_U, drawAnimal } from './pasture.js';
import { weatheringDebug } from './weathering.js';
import { SCENARIOS, setScenario } from './telemetry.js';
import { FOCUS_SPOTS } from './focus.js';
import { setMode as setUiMode, MODES as UI_MODES } from './scenic.js';
import { setLang } from './i18n.js';
import * as UI from './ui.js';
import { invalidateStatic } from './render.js';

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
  return { pal: themeId, art: artMode(), day: +W.S.day.toFixed(3), season: W.season(), weather: W.S.weather.kind, loc: W.S.loc,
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
    ...Object.keys(COMPANIONS).map((k) => ({ k, w: 2, draw: (g, ks, t) => { const c = COMPANIONS[k]; g.save(); g.translate(0, -(c.air || 0) * ks); drawCompanion(g, k, ks * c.size * COMPANION_U, t, { moving: false, night: 0 }); g.restore(); } }))],
  animals: () => ANIMAL_SPECIES.map((sp, i) => ({ k: sp.id, w: 2, draw: (g, ks, t) => drawAnimal(g, { id: i, kind: sp.id, coat: 0, acc: 'none', state: 'graze', phase: 0, face: 1 }, ks * sp.size * ANIMAL_U, t) })),
  heroes: () => HERO_DEFS.flatMap((h, i) => Object.keys(ADV_OUTFITS).slice(0, 2).map((o) => ({ k: h.id + ' · ' + o, w: 1.8, draw: (g, ks, t) => drawHero(g, 0, 0, ks, i, h, { hat: ['plume', 'wizard', 'straw'][i] }, ADV_OUTFITS[o], { facing: 1 }, t) }))),
  bosses: () => DEST_ORDER.map((d) => { const b = DESTS[d].boss; return { k: d + ' · ' + b.kind, w: 6, draw: (g, ks, t) => drawBossModel(g, b.kind, ks * 2.2, b.col, b.glow, t, {}) }; }),
  npcs: () => [...new Set(DEST_ORDER.flatMap((d) => DESTS[d].eventPool || []))].map((id) => ({ k: id, w: 3, draw: (g, ks, t) => drawNpc(g, id, 0, 0, ks, t, false, {}) })),
  buildings: () => [
    ['castle', () => A.castleSprite(W.S.gate?.lvl || 1)], ['gate', () => A.gateSprite(5)], ['windmill', () => A.windmillSprite()], ['granary', () => A.granarySprite()],
    ['forge', () => A.forgeSprite()], ['mine', () => A.mineSprite()], ['elder oak', () => A.elderOakSprite()], ['archer 5', () => A.towerSprite('archer', 5)],
    ['mage 5', () => A.towerSprite('mage', 5)], ...W.PROJECTS.filter((p) => p.k !== 'keep' && p.k !== 'spire').map((p) => [p.k, () => A.projectSprite(p.k, 3)]), ['spire 10', () => A.spireSprite(10)],
  ].map(([k, mk]) => ({ k, w: 6, sprite: mk })),
  trees: () => A.TREE_TYPES.map((k) => ({ k, w: 3, draw: (g, ks) => { const sc = ks / cam.ks; A.blit(g, A.trunkSprite(k, 1, 3), 0, 0, sc); A.blit(g, A.canopySprite(k, 1, 3), 0, 0, sc); } })),
};
function mob(kind) {
  return { kind, size: W.MOB_SIZE(kind) || 1, facing: -1, phase: 1, hit: 0, rank: 0, alt: kind === 'wyrm' ? 1.2 : 0, seed: 3, atk: 0, cd: 1, spawnT: 1, moving: false, auraColor: PAL.gloom, color: kind === 'slime' ? '#9b86b4' : null };
}
export function sheet(family, canvas, o = {}) {
  const make = FAMILIES[family];
  if (!make || !canvas) return { ok: false };
  const ks = o.ks || 34, t = o.t ?? 1.3, sil = !!o.silhouette;
  const items = make();
  const cellW = Math.max(120, Math.max(...items.map((i) => i.w), 1.6) * ks * 0.62 + 18), cellH = ks * (family === 'buildings' ? 9 : family === 'bosses' ? 6 : 4.4) + 24;
  const cols = o.cols || Math.max(3, Math.floor((o.width || 1400) / cellW));
  const rows = Math.ceil((items.length + 1) / cols);
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.ceil(cols * cellW * dpr); canvas.height = Math.ceil(rows * cellH * dpr);
  canvas.style.width = cols * cellW + 'px'; canvas.style.height = rows * cellH + 'px';
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = o.bg || PAL.grassLight || '#e8eedc'; g.fillRect(0, 0, cols * cellW, rows * cellH);
  const errors = [];
  const cells = [{ k: 'reference villager (1 unit)', ref: true, draw: (gg, k2) => A.drawPerson(gg, 0, 0, k2, { ...REF, skin: PAL.skin, hair: '#6b4a3a' }, t) }, ...items];
  cells.forEach((it, i) => {
    const cx = (i % cols) * cellW + cellW / 2, gy = Math.floor(i / cols) * cellH + cellH - 22;
    g.strokeStyle = alpha(PAL.ink, 0.12); g.lineWidth = 1;
    g.beginPath(); g.moveTo(cx - cellW / 2 + 6, gy); g.lineTo(cx + cellW / 2 - 6, gy); g.stroke();
    for (let u = 1; u <= (family === 'buildings' ? 7 : 3); u++) { g.fillStyle = alpha(PAL.ink, 0.18); g.fillRect(cx - cellW / 2 + 4, gy - u * ks, 5, 1); }
    const off = document.createElement('canvas'); off.width = Math.ceil(cellW * dpr); off.height = Math.ceil(cellH * dpr);
    const og = off.getContext('2d'); og.setTransform(dpr, 0, 0, dpr, 0, 0); og.translate(cellW / 2, cellH - 22);
    try {
      if (it.sprite) { const s = it.sprite(); A.blit(og, s, 0, 0, ks / cam.ks); }
      else it.draw(og, ks, t);
    } catch (err) { errors.push(it.k + ': ' + (err && err.message)); og.setTransform(dpr, 0, 0, dpr, 0, 0); og.fillStyle = '#c0392b'; og.font = '11px sans-serif'; og.fillText('draw failed', 6, 16); }
    if (sil && !it.ref) { og.setTransform(1, 0, 0, 1, 0, 0); og.globalCompositeOperation = 'source-in'; og.fillStyle = PAL.ink; og.fillRect(0, 0, off.width, off.height); }
    g.drawImage(off, cx - cellW / 2, gy - cellH + 22, cellW, cellH);
    g.fillStyle = PAL.ink; g.font = '11px "Segoe UI", sans-serif'; g.textAlign = 'center';
    g.fillText(String(it.k).slice(0, 30), cx, gy + 15);
  });
  return { ok: true, count: items.length, errors };
}

// Measured size of every figure, in reference-villager heights (opaque pixels only, so soft shadows and glows do not count)
export function measure(family, ks = 40) {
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
    const b = box((g) => (it.sprite ? A.blit(g, it.sprite(), 0, 0, ks / cam.ks) : it.draw(g, ks, 1.3)));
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

export function install(ctx) {
  hook.fitKingdom = ctx.fitKingdom;
  setInterval(calmTick, 100);
  const p = ctx.params;
  look({ art: p.get('art') || undefined, pal: p.get('pal') || undefined, season: p.get('season') ?? undefined, day: p.get('day') ?? undefined,
    weather: p.get('weather') || undefined, loc: p.get('loc') || undefined, ui: p.get('ui') || undefined, calm: p.get('calm') !== '0' });
  if (p.get('freeze') === '0') LS.day = null;
  window.LAB = { look, state, run, catalog: listing, sheet, families: () => Object.keys(FAMILIES), inventory, measure, snap, reset, sweep, sweepState: () => ({ ...SWEEP }), W, cam };
  document.documentElement.dataset.lab = 'ready';
  window.parent?.postMessage?.({ lab: 'ready' }, location.origin);
}
