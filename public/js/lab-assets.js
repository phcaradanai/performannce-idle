// Visual Lab · the asset catalog. One entry per thing the game draws, found by the name a player knows it by, and
// opened with the game's own painters: a live preview (the real painter on a neutral ground, or the live kingdom frame
// cropped to where the thing stands), its variants (upgrade levels, styles, coats), the conditions that reveal it in the
// playable scene (province, season, hour, weather, a built level) and, for events, the trigger. Entries are generated
// from the game's registries wherever one exists, so new content appears by itself; coverage() checks the rest against
// what the renderer really draws (lab-trace.js) and against every exported painter.
import * as W from './world.js';
import { cam, P, setCameraPose } from './cam.js';
import { PAL, THEMES } from './util.js';
import { t as tr } from './i18n.js';
import * as A from './art.js';
import { drawMillSails, drawBelfryMotion } from './perspective-works.js';
import * as Pa from './pasture.js';
import * as Gu from './guests.js';
import * as Lv from './living.js';
import * as Mo from './moments.js';
import * as Rf from './rifts.js';
import * as Fi from './fire.js';
import * as Wo from './wonders.js';
import * as Sk from './sky.js';
import * as Ae from './adv-art.js';
import * as Ri from './rig.js';
import { cameos } from './cameos.js';
import { MODELS } from './models/index.js';
import { MOBS } from './mobs.js';
import { HERO_DEFS, ADV_OUTFITS, DESTS, DEST_ORDER } from './adventure-rpg.js';
import { COSMETICS } from './cosmetics.js';
import { WORKS } from './works.js';
import { CELEB_KEYS } from './celebrations.js';
import { SPECTACLE_KEYS, SKY_CHARMS } from './spectacles.js';
import { MOMENT_KEYS, CREATURE_KEYS } from './moments.js';
import { TRACE, traceReset } from './lab-trace.js';
import { hits as frameHits, invalidateStatic, POND } from './render.js';
import { focusWorldTarget, sceneToScreen } from './focus.js';

// ------------------------------------------------------------------ categories (the order the Lab lists them in)
export const CATS = ['Buildings', 'Farm', 'Props', 'Vegetation', 'Terrain', 'Sky', 'Weather', 'Effects', 'Characters', 'Creatures',
  'Cameos', 'Events', 'Atelier', 'Grand works', 'Provinces', 'Scenes & tools'];

const label = (k) => String(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_:]/g, ' ').replace(/^./, (c) => c.toUpperCase());
// the game's own name for a thing when it has one (so the Lab speaks the player's words, in either language)
const nm = (keys, fb) => { for (const k of [].concat(keys)) { const s = tr(k); if (s && s !== k) return s; } return label(fb); };
const lv = (n, word = 'Lv') => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: word + ' ' + (i + 1) }));
const withKs = (ks, fn) => { const k0 = cam.ks; cam.ks = ks; try { return fn(); } finally { cam.ks = k0; } };
// a cached sprite drawn at the preview's own scale (the cache is keyed by scale, so close-ups are painted, not blown up)
const spr = (mk, paintParts) => (g, ks, t, o) => withKs(ks, () => {
  const s = mk(o.variant, o);
  if (s) {
    A.blit(g, s, 0, 0, 1);
    paintParts?.(g, ks, s.meta, o);
  }
});
const S = () => W.S;
const repaint = () => { A.clearSprites(); invalidateStatic(); };

const GROUND_KEEPS = new Set(['garland', 'cropCircle', 'lilyLamps']);
// ------------------------------------------------------------------ the entries
let LIST = null, BY = null;
export function entries() { if (!LIST) build(); return LIST; }
export const entry = (id) => (entries(), BY.get(id));

function build() {
  LIST = []; BY = new Map();
  const add = (cat, id, o) => {
    if (BY.has(id)) return BY.get(id);
    const e = { id, cat, name: o.name || label(id), aliases: [], tags: '', w: 3, uses: [], probe: [], ...o };
    e.aliases = [...new Set([id, ...e.aliases].map((a) => String(a).toLowerCase()))];
    LIST.push(e); BY.set(id, e); return e;
  };
  const houses = () => S().houses, firstHouse = (style) => houses().find((h) => h.style === style) || houses()[0];

  // ---------------- Buildings
  add('Buildings', 'castle', { name: nm('lbl.castle', 'castle'), aliases: ['castle', 'keep', 'core', 'crystal', 'palace', 'fortress'], w: 9,
    variants: [0, 1, 2, 3].map((k) => ({ id: String(k), name: k ? 'Keep Lv ' + k : 'Keep not raised' })), def: '3',
    paint: spr((v) => A.castleSprite(1 + +v)), uses: ['art.castleSprite', 'art.drawCore', 'art.drawBanner'], probe: ['hit:castle:castle', 'item:keep'],
    anchor: () => [W.CORE_X, W.coreZ(), 2], hit: (h) => h.kind === 'castle', need: (v) => ({ setup: () => { S().proj.keep = +v; } }) });
  add('Buildings', 'gate', { name: nm('lbl.gate', 'gate'), aliases: ['gate', 'wall', 'gatehouse', 'portcullis', 'drawbridge'], w: 9,
    variants: [...lv(5), ...[1, 3, 5].map((n) => ({ id: n + ':shore', name: 'Lv ' + n + ' · province shore' }))], def: '5',
    paint: spr((v) => A.gateSprite(parseInt(v, 10), /shore/.test(v))), uses: ['art.gateSprite'], probe: ['hit:gate:gate', 'item:gate'],
    anchor: () => [W.GATE_X, 0, 1.5], hit: (h) => h.kind === 'gate',
    need: (v) => ({ loc: /shore/.test(v) ? 'coast' : undefined, setup: () => { S().gate.lvl = parseInt(v, 10); } }) });
  for (const [style, id, al] of [['cottage', 'cottage', ['house', 'home', 'cottage']], ['tall', 'tallHouse', ['tall house', 'townhouse', 'house']],
    ['round', 'roundHouse', ['round house', 'tower house', 'house']], ['thatch', 'thatchHouse', ['thatched cottage', 'thatch', 'house']]]) {
    add('Buildings', id, { name: style === 'cottage' ? nm('lbl.cottage', 'cottage') : label(id), aliases: al, w: 4.5, variants: lv(5), def: '5',
      paint: spr((v) => { const h = firstHouse(style); return A.houseSprite({ ...h, style, lvl: +v }); }), uses: ['art.houseSprite'],
      probe: ['hit:house', 'sprite:house', 'sprite:lhouse', 'sprite:rhouse', 'sprite:thouse'],
      hit: (h) => h.kind === 'house' && h.ref?.style === style, anchor: () => { const h = firstHouse(style); const p = W.houseSpot(h); return [p.x, p.z, 1.6]; },
      need: (v) => ({ setup: () => { firstHouse(style).lvl = +v; } }) });
  }
  add('Buildings', 'plot', { name: nm('lbl.plot', 'plot'), aliases: ['empty plot', 'building plot', 'tower plot', 'lot'], paint: spr(() => A.plotSprite()), uses: ['art.plotSprite'],
    probe: ['sprite:plot'], need: () => ({ setup: () => { houses()[houses().length - 1].lvl = 0; } }),
    hit: (h) => h.kind === 'house' && h.ref?.lvl === 0, anchor: () => { const h = houses()[houses().length - 1]; const p = W.houseSpot(h); return [p.x, p.z, 0.6]; } });
  for (const type of ['archer', 'mage']) {
    add('Buildings', type + 'Tower', { name: nm('lbl.' + type, type + ' tower'), aliases: [type, 'tower', 'defence tower', 'turret'], w: 4, variants: lv(5), def: '5',
      paint: spr((v) => A.towerSprite(type, +v)), uses: ['art.towerSprite'], probe: ['hit:tower', 'sprite:' + type],
      hit: (h) => h.kind === 'tower' && h.ref?.type === type, anchor: () => { const tw = S().towers.find((x) => x.type === type) || S().towers[0]; const p = W.towerSpot(tw); return [p.x, p.z, 3]; },
      need: (v) => ({ setup: () => { const tw = S().towers.find((x) => x.type === type) || S().towers[0]; tw.type = type; tw.lvl = +v; } }) });
  }
  for (const [id, mk, lbl, al, use] of [['windmill', () => A.windmillSprite(), 'lbl.mill', ['mill', 'windmill', 'sails'], 'windmillSprite'],
    ['granary', () => A.granarySprite(), 'lbl.granary', ['granary', 'silo', 'grain store'], 'granarySprite'],
    ['forge', () => A.forgeSprite(), 'lbl.forge', ['forge', 'smithy', 'blacksmith', 'anvil'], 'forgeSprite'],
    ['mine', () => A.mineSprite(), 'lbl.mine', ['mine', 'quarry', 'cave'], 'mineSprite'],
    ['elderOak', () => A.elderOakSprite(), 'lbl.elder', ['elder oak', 'big tree', 'great oak', 'tree house', 'swing'], 'elderOakSprite']]) {
    const site = { windmill: 'mill', elderOak: 'elder' }[id] || id;
    const paintParts = id === 'windmill' ? (g, ks, m, o) => drawMillSails(g, m.hub[0] * ks, m.hub[1] * ks, ks, 0.58, o.top, m.hearthRotor) : null;
    add('Buildings', id, { name: nm(lbl, id), aliases: id === 'mine' ? [...al, 'mine yard', 'ore rail', 'cart loop', 'tipple'] : al, w: 6, paint: spr(mk, paintParts),
      uses: ['art.' + use, ...(id === 'mine' ? ['vitals.drawMineYard'] : id === 'windmill' ? ['perspective-works.drawMillSails'] : [])],
      probe: [{ windmill: 'hit:farm:mill', granary: 'hit:farm:granary', forge: 'hit:info:forge', mine: 'hit:quarry:mine', elderOak: 'hit:info:elder' }[id]],
      hit: (h) => (h.ref === site || (id === 'mine' && h.ref === 'mine')), anchor: () => { const p = W.siteAt(site); return p ? [p.x, p.z, 2] : null; } });
  }
  add('Buildings', 'barn', { name: nm('lbl.barn', 'barn'), aliases: ['barn', 'cozy barn', 'farmyard', 'stable', 'shed', 'farm'], w: 4.5,
    variants: lv(3), def: '1', paint: (g, ks, t, o) => Pa.drawBarn(g, 0, 0, ks, +o.variant, { top: o.top, night: 1 - W.daylight() }), uses: ['pasture.drawBarn'],
    focusId: 'pasture', probe: ['hit:barn:barn', 'item:barn'], hit: (h) => h.kind === 'barn', anchor: () => { const p = W.siteAt('barn'); return [p.x, p.z, 1.4]; },
    need: (v) => ({ setup: () => { S().farm.barn = +v; } }) });
  for (const p of W.PROJECTS) {
    if (p.k === 'keep') continue;
    const spire = p.k === 'spire';
    const paintParts = p.k === 'bell' ? (g, ks, m) => drawBelfryMotion(g, 0, 0, ks, m, S().day, 0) : null;
    add('Buildings', p.k, { name: nm('proj.' + p.k, p.k), aliases: [p.k, 'project', 'wonder', ...({ bell: ['clock tower', 'bell tower', 'clock'], skyharbor: ['sky harbour', 'airship dock', 'harbor'],
      observatory: ['telescope', 'stargazing'], amphitheater: ['theatre', 'stage'], gardens: ['garden', 'hedge'], wards: ['ward stones', 'runes'], market: ['stalls', 'bazaar'],
      conservatory: ['glasshouse', 'greenhouse'], library: ['books'], fountain: ['plaza'], spire: ['tower of floors', 'sky spire'] }[p.k] || [])],
      w: spire ? 4 : 6, variants: spire ? lv(W.SPIRE_FLOORS, 'Floors') : lv(3), def: spire ? String(W.SPIRE_FLOORS) : '3',
      paint: spr((v) => (spire ? A.spireSprite(+v) : A.projectSprite(p.k, +v)), paintParts),
      uses: [spire ? 'art.spireSprite' : 'art.projectSprite', ...(p.k === 'bell' ? ['perspective-works.drawBelfryMotion'] : [])], probe: ['hit:project:' + p.k, 'item:project:' + p.k],
      hit: (h) => h.kind === 'project' && (h.ref === p.k || h.ref?.k === p.k), anchor: () => { const q = W.projSpot(p); return [q.x, q.z, 2]; },
      need: (v) => ({ setup: () => { S().proj[p.k] = +v; } }) });
  }
  add('Buildings', 'construction', { name: 'Construction site', aliases: ['scaffold', 'building site', 'under construction', 'site'], w: 5,
    variants: [{ id: 'site', name: 'Site' }, { id: 'scaffold', name: 'Scaffold' }], def: 'scaffold',
    paint: spr((v) => (v === 'site' ? A.siteSprite() : A.scaffoldSprite(3.4, 4, 1))), uses: ['art.siteSprite', 'art.scaffoldSprite'], probe: ['sprite:site', 'sprite:scaffold'] });
  add('Buildings', 'rift', { name: nm('lbl.rift', 'rift'), aliases: ['rift', 'portal', 'standing stones', 'gateway'], w: 7,
    paint: (g, ks, t, o) => { const s = withKs(ks, () => A.riftFrameSprite()); A.blit(g, s, 0, 0, 1); A.drawRift(g, 0, 0, ks, t, 0.7, o.top, null); },
    uses: ['art.riftFrameSprite', 'art.drawRift'], probe: ['hit:info:rift', 'item:rift', 'sprite:riftframe'], hit: (h) => h.ref === 'rift', anchor: () => [W.RIFT_X, 0, 2] });
  add('Buildings', 'skyIsle', { name: nm('lbl.isle', 'sky isle'), aliases: ['floating island', 'sky island', 'isle'], w: 6, variants: lv(2, 'Isle'), def: '1',
    paint: spr((v) => A.skyIsleSprite(+v)), uses: ['art.skyIsleSprite', 'moments.drawSkyIsles'], probe: ['sprite:isle'] });

  // ---------------- Farm
  for (const [id, fn, al, up, wd] of [['scarecrow', Pa.drawScarecrow, ['scarecrow', 'crow'], 'scarecrow', 1.6], ['hives', Pa.drawHives, ['beehives', 'bees', 'hive', 'honey'], 'hives', 2],
    ['trough', Pa.drawTrough, ['water trough', 'trough'], 'trough', 2]]) {
    add('Farm', id, { name: label(id === 'hives' ? 'beehives' : id), aliases: al, w: wd, paint: (g, ks, t) => fn(g, 0, 0, ks, t), uses: ['pasture.draw' + label(id === 'hives' ? 'Hives' : id).replace(/ /g, '')],
      probe: ['item:' + id], need: () => ({ setup: () => { S().farm.upgrades[up] = 1; if (id === 'trough' && !(S().farm.barn > 0)) S().farm.barn = 1; } }) });
  }
  add('Farm', 'field', { name: nm('lbl.field', 'field'), aliases: ['wheat', 'crops', 'field', 'farm field'], scene: true, probe: ['hit:farm:field'],
    hit: (h) => h.ref === 'field', anchor: () => { const f = W.SITES.field1; return [(f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, 0.5]; } });

  // ---------------- Props
  for (const k of ['well', 'lamp', 'sign', 'logs', 'stones', 'hay', 'crates', 'barrel', 'ruin']) {
    add('Props', 'prop:' + k, { name: nm('lbl.' + (k === 'lamp' ? 'lamp' : k), k), aliases: [k, ...({ lamp: ['street lamp', 'lantern', 'lamp post'], well: ['village well', 'water'], logs: ['log pile', 'wood', 'timber'],
      stones: ['stone pile', 'rocks'], hay: ['hayrick', 'haystack', 'hay bale'], sign: ['signpost', 'sign board'], crates: ['boxes', 'cargo'], barrel: ['cask'], ruin: ['ruined wall', 'old wall'] }[k] || [])],
      paint: spr(() => A.propSprite(k)), uses: ['art.propSprite'], probe: ['sprite:prop:' + k],
      // well, logs, stones and hay are clickable; the others are found where the game's decor list stands them
      hit: ['well', 'logs', 'stones', 'hay'].includes(k) ? (h) => h.ref === k || (k === 'logs' && h.ref === 'lumber') || (k === 'stones' && h.kind === 'quarry' && h.ref === 'stones') : null,
      anchor: () => { const o = W.decor.find((d) => (k === 'lamp' ? d.kind === 'lamp' && d.x > 15 : d.kind === 'prop' && d.p === k)); return o ? [o.x, o.z, 1.2] : null; } });
  }
  for (const k of ['benches', 'gazebo', 'sundial', 'obelisk']) {
    add('Props', 'ornament:' + k, { name: label(k), aliases: [k, 'garden ornament', 'ornament'], paint: spr(() => A.gardenOrnamentSprite(k)), uses: ['art.gardenOrnamentSprite'], probe: ['sprite:ornament:' + k] });
  }
  for (const [g, k] of Object.entries(Gu.KEEPS)) {
    add('Props', 'keep:' + k, { name: nm('k.' + k, k), aliases: [k, 'keepsake', 'souvenir', 'gift', nm('g.' + g, g)], tags: 'keepsake · from ' + nm('g.' + g, g), w: 3, focusId: 'keep:' + k,
      // three keepsakes are laid on the ground in world space (pond lamps, crop circle, a garland on the gatehouse): they open on the scene
      paint: GROUND_KEEPS.has(k) ? null : k === 'tinPup' ? (gg, ks, t) => Gu.guestFigure('tinPup', gg, 0, 0, ks, t) : (gg, ks, t) => Gu.drawKeepsake(k, gg, 0, 0, ks, t, 0, () => {}), scene: true, uses: ['guests.drawKeepsake', 'guests.drawKeepsakeBeacons'], probe: ['hit:keep:' + k, 'item:keep:' + k],
      hit: (h) => h.kind === 'keep' && h.ref === k, anchor: () => { const p = Gu.keepsakeSpot(k); return p ? [p.x, p.z, p.y || 0.7] : null; },
      need: () => ({ setup: () => { delete S().keepOff?.[k]; const r = (S().guests[g] ||= { n: 0, met: 0, seen: 0 }); r.n = Math.max(r.n, 1); } }) });
  }
  add('Props', 'statue', { name: 'Statue', aliases: ['statue', 'statue walk', 'plinth', 'monument'], w: 3, variants: Object.keys(Gu.KEEPS).map((g) => ({ id: g, name: nm('g.' + g, g) })), def: Object.keys(Gu.KEEPS)[0],
    paint: (g, ks, t, o) => { const sp = Gu.statueSprite(o.variant); const k2 = Math.min((1.9 * ks) / sp.c.height, (2.1 * ks) / sp.c.width); g.fillStyle = PAL.stone2; g.fillRect(-0.62 * ks, -0.55 * ks, 1.24 * ks, 0.55 * ks); g.fillStyle = PAL.stone; g.fillRect(-0.7 * ks, -0.68 * ks, 1.4 * ks, 0.16 * ks); g.drawImage(sp.c, -sp.c.width * k2 / 2, -0.66 * ks - sp.c.height * k2, sp.c.width * k2, sp.c.height * k2); },
    uses: ['guests.statueSprite'], probe: ['hit:statue'], hit: (h, v) => h.kind === 'statue' && h.ref === v,
    anchor: (v) => { const [x, z] = Gu.statueSpot(S().statues.indexOf(v)); return [x, z, 1.2]; },
    need: (v) => ({ setup: () => { const st = S().statues; if (!st.includes(v)) st[0] = v; } }) });
  for (const id of Rf.PROP_LIST()) {
    const [loc, k] = id.split(':');
    add('Provinces', 'pprop:' + k, { name: nm('prop.' + k, k), aliases: [k, loc + ' prop', ...({ igloo: ['snow house'], lighthouse: ['beacon'], ship: ['boat'], dock: ['pier', 'jetty'], head: ['stone head', 'statue'], totem: ['totem pole'] }[k] || [])],
      tags: loc, focusId: 'prov:' + k, paint: (g, ks, t) => Rf.drawPropAt(g, k, 0, 0, ks, t, 1 - W.daylight()), anchor: () => { const p = Rf.propSpot(loc, k); return p && [p.x, p.z, 1.4 * p.big]; }, uses: ['rifts.drawPropAt', 'rifts.drawProvince', 'rifts.drawProvinceLive'], probe: ['sprite:province:' + loc, 'item:prov:' + k, ...(k === 'igloo' ? ['hit:province'] : [])],
      need: () => ({ loc }) });
  }

  // ---------------- Vegetation
  for (const k of A.TREE_TYPES) {
    add('Vegetation', 'tree:' + k, { name: label(k) + ' tree', aliases: [k, 'tree'], w: 3, variants: [{ id: '1', name: 'Grown' }, { id: '0.6', name: 'Young' }], def: '1',
      paint: (g, ks, t, o) => { withKs(ks, () => A.blitTree(g, A.trunkSprite(k, +o.variant, 3), A.canopySprite(k, +o.variant, 3), 0, 0)); },
      uses: ['art.trunkSprite', 'art.canopySprite'], probe: ['sprite:trunk', 'sprite:canopy', 'item:tree', 'item:grove'] });
  }
  add('Vegetation', 'bush', { name: 'Bush', aliases: ['shrub', 'hedge', 'bush'], variants: ['moss', 'sage', 'grass2'].map((c) => ({ id: c, name: label(c) })), def: 'moss',
    paint: spr((v) => A.bushSprite(3, v)), uses: ['art.bushSprite'], probe: ['sprite:bush'] });
  add('Vegetation', 'rock', { name: 'Rock', aliases: ['stone', 'boulder', 'rock'], paint: spr(() => A.rockSprite(3, 1)), uses: ['art.rockSprite'], probe: ['sprite:rock'] });
  add('Vegetation', 'flowers', { name: 'Flowers', aliases: ['flower bed', 'flowers', 'blooms'], variants: COSMETICS.filter((c) => c.slot === 'flower').map((c) => ({ id: c.id, name: nm('cos.' + c.key, c.id) })), def: 'default',
    paint: spr((v) => A.flowerSprite(5, v)), uses: ['art.flowerSprite'], probe: ['sprite:flowers'] });

  // ---------------- Characters
  add('Characters', 'villager', { name: 'Villager', aliases: ['villager', 'townsfolk', 'person', 'people', 'citizen', 'worker'], w: 1.6,
    variants: villagerKinds().map((v, i) => ({ id: String(i), name: v.k })), def: '0',
    paint: (g, ks, t, o) => { const v = villagerKinds()[+o.variant]?.v; if (v) A.drawPerson(g, 0, 0, ks, v, t); }, uses: ['art.drawPerson', 'art.drawTool', 'art.drawHat', 'art.drawStation'], probe: ['hit:villager', 'hit:guard', 'item:v'] });
  for (const k of Gu.GUEST_KEYS) {
    add('Characters', 'guest:' + k, { name: nm('g.' + k, k), aliases: [k, 'visitor', 'guest'], tags: 'visitor', w: 3.2, run: ['guests', k],
      paint: (g, ks, t) => Gu.guestFigure(k, g, 0, 0, ks, t), uses: ['guests.drawStoryAccents', 'guests.drawGlass'], probe: [] });
  }
  HERO_DEFS.forEach((h, i) => add('Characters', 'hero:' + h.id, { name: label(h.id), aliases: [h.id, 'hero', 'adventurer', 'expedition'], tags: 'expedition', w: 1.8,
    variants: Object.keys(ADV_OUTFITS).map((o) => ({ id: o, name: label(o) })), def: Object.keys(ADV_OUTFITS)[0],
    paint: (g, ks, t, o) => Ae.drawHero(g, 0, 0, ks, i, h, { hat: ['plume', 'wizard', 'straw'][i] }, ADV_OUTFITS[o.variant], { facing: 1 }, t), uses: ['adv-art.drawHero'] }));
  for (const id of new Set(DEST_ORDER.flatMap((d) => DESTS[d].eventPool || []))) {
    add('Characters', 'npc:' + id, { name: label(id), aliases: [id, 'expedition character', 'npc'], tags: 'expedition', w: 3, paint: (g, ks, t) => Ae.drawNpc(g, id, 0, 0, ks, t, false, {}), uses: ['adv-art.drawNpc'] });
  }
  add('Characters', 'biscuit', { name: nm('lbl.cat', 'biscuit'), aliases: ['cat', 'biscuit', 'village cat', 'kitty'], w: 2, paint: (g, ks, t) => Mo.drawBiscuit(g, t, [0, 0], ks * Mo.BISCUIT_S, { face: 1, state: 'sit', x: 0, z: 0 }),
    uses: ['moments.drawBiscuit'], probe: ['hit:info:cat'], hit: (h) => h.ref === 'cat',
    anchor: () => [Mo.biscuit.x, Mo.biscuit.z, 0.3] });

  // ---------------- Creatures
  for (const sp of Pa.ANIMAL_SPECIES) {
    const animal = () => S().farm?.animals.find((a) => a.kind === sp.id);
    add('Creatures', 'animal:' + sp.id, { name: nm('ani.' + sp.id, sp.id), aliases: [sp.id, 'farm animal', 'animal', 'pasture'], tags: 'farm', w: 2,
      variants: [0, 1, 2].map((c) => ({ id: String(c), name: 'Coat ' + (c + 1) })), def: '0',
      paint: (g, ks, t, o) => Pa.drawAnimal(g, { id: 1, kind: sp.id, coat: +o.variant, acc: 'none', state: 'graze', phase: 0, face: 1 }, ks * sp.size * Pa.ANIMAL_U, t, { top: o.top }),
      uses: ['pasture.drawAnimal'], probe: ['hit:animal', 'item:a'], hit: (h) => h.kind === 'animal' && h.ref?.kind === sp.id,
      anchor: () => { const a = animal(); return a && [a.x, a.z, 0.6]; },
      focusId: () => 'a' + animal()?.id,
      need: (v) => ({ setup: () => {
        const f = S().farm;
        if (!animal()) f.animals.push({ id: 90 + f.animals.length, kind: sp.id, nameIdx: 0, coat: 0, acc: 'none', x: 16, z: -4.2, tx: 16, tz: -4.2, state: 'graze', wait: 3, face: 1, phase: 0, happy: 0 });
        animal().coat = +v;
        if (!(f.barn > 0)) f.barn = 1;
      } }) });
  }
  for (const k of Object.keys(Lv.COMPANIONS)) {
    const c = Lv.COMPANIONS[k];
    add('Creatures', 'companion:' + k, { name: nm('cos.companion.' + k, k), aliases: [k, 'companion', 'pet'], tags: 'companion', w: 2, run: ['companions', k],
      paint: (g, ks, t, o) => { g.save(); g.translate(0, -(c.air || 0) * ks); Lv.drawCompanion(g, k, ks * c.size * Lv.COMPANION_U, t, { moving: false, night: 0, top: o.top }); g.restore(); }, uses: ['living.drawCompanion'] });
  }
  for (const k of [...new Set([...Object.keys(MOBS), ...W.MOB_KINDS()])]) {
    add('Creatures', 'mob:' + k, { name: nm('foe.' + k, k), aliases: [k, 'foe', 'enemy', 'monster', 'mob'], tags: 'foe', w: 2.2, run: ['mobs', k],
      variants: [{ id: '0', name: 'Normal' }, { id: '2', name: 'Elite' }], def: '0', runVariant: (v) => ['mobs', v === '2' ? k + ':elite' : k],
      paint: (g, ks, t, o) => A.drawEnemy(g, 0, 0, ks, mobOf(k, +o.variant), t), uses: ['art.drawEnemy'], probe: ['item:enemy'] });
  }
  for (const d of DEST_ORDER) {
    const b = DESTS[d].boss;
    add('Creatures', 'boss:' + d, { name: label(b.kind) + ' (' + label(d) + ')', aliases: [b.kind, d, 'boss', 'guardian'], tags: 'expedition boss', w: 6, run: ['expeditions', d + ':boss'],
      paint: (g, ks, t) => Ae.drawBossModel(g, b.kind, ks * 2.2, b.col, b.glow, t, {}), uses: ['adv-art.drawBossModel'] });
  }
  for (const k of CREATURE_KEYS) add('Creatures', 'creature:' + k, { name: nm('cr.' + k, k), aliases: [k, 'rare creature', 'wildlife'], tags: 'rare', run: ['creatures', k], scene: true, uses: ['moments.drawNightLife', 'moments.drawAirLife'] });

  // ---------------- Cameos and rigged event characters
  for (const k of Object.keys(cameos)) {
    const c = cameos[k], model = MODELS[k] ? k : null;
    add(c.staged ? 'Events' : 'Cameos', (c.staged ? 'egg:' : 'cameo:') + k, { name: nm(['wonder.' + k, 'cameo.' + k], k), aliases: [k, c.staged ? 'easter egg' : 'cameo', c.lane, c.rare ? 'rare' : ''].filter(Boolean),
      tags: (c.staged ? 'staged' : c.lane) + (c.rare ? ' · rare' : ''), w: 4, model, run: [c.staged ? 'eggs' : 'cameos', k],
      paint: model ? (g, ks, t) => { g.save(); g.scale(ks, ks); Ri.drawRig(g, MODELS[k], { t }); g.restore(); } : (Wo.cameoPainter(k) ? (g, ks, t) => { g.save(); g.scale(ks, ks); Wo.cameoPainter(k)(g, t); g.restore(); } : null),
      uses: ['wonders.drawCameo', 'rig.drawRig'] });
  }
  for (const id of Object.keys(MODELS)) {
    if (cameos[id]) continue;
    const ev = MODELS[id].event;
    add('Characters', 'model:' + id, { name: MODELS[id].name || label(id), aliases: [id, ev || '', 'event character', 'rigged model'].filter(Boolean), tags: 'event · ' + (ev || ''), w: 3, model: id,
      paint: (g, ks, t) => { g.save(); g.scale(ks, ks); Ri.drawRig(g, MODELS[id], { t }); g.restore(); }, uses: ['rig.drawRig'], runModel: id });
  }

  // ---------------- Events (triggered from the existing catalog groups: LAB.run keeps working)
  for (const k of CELEB_KEYS) add('Events', 'celeb:' + k, { name: nm('celeb.' + k, k), aliases: [k, 'celebration', 'festival', 'party'], tags: 'celebration', run: ['celebrations', k], scene: true, uses: ['celebrations.drawCelebrationAir'] });
  for (const k of SPECTACLE_KEYS) add('Events', 'spec:' + k, { name: nm('spec.' + k, k), aliases: [k, 'spectacle', 'parade', 'show'], tags: 'spectacle', run: ['spectacles', k], scene: true, uses: ['spectacles.drawSpectacles'] });
  for (const c of SKY_CHARMS) add('Sky', 'charm:' + c.id, { name: 'Sky charm: ' + label(c.id), aliases: [c.id, 'sky charm', 'charm'], run: ['spectacles', 'charm:' + c.id], scene: true });
  for (const k of MOMENT_KEYS) {
    const sky = { aurora: 'tundra', sandstorm: 'dune', pirateFleet: 'coast', starryNight: 'night' }[k];
    add(sky ? 'Sky' : 'Events', 'moment:' + k, { name: label(k), aliases: [k, 'sighting', 'sky event', 'rare'], tags: sky ? sky + ' · rare' : 'sighting', run: ['moments', k], scene: true,
      uses: k === 'star' ? ['moments.drawNightLife'] : ['sky-events.drawSkyEventNight', 'sky-events.drawSkyEventAir', 'sky-events.drawSkyEventHorizon', 'sky-events.drawSkyEventTopSea', 'sky-events.drawSkyEventWeather', 'aurora.drawAurora', 'moments.drawSkyLife'],
      need: () => ({ loc: sky && sky !== 'night' ? sky : undefined, day: sky === 'night' || k === 'aurora' || k === 'star' ? '0.95' : undefined, weather: k === 'star' ? 'clear' : undefined }) });
  }
  for (const k of ['moths', 'kites', 'seeds', 'glassMoth']) add('Events', 'wonder:' + k, { name: label(k), aliases: [k, 'small wonder', 'wonder'], run: ['wonders', k], scene: true, uses: ['wonders.drawWonders', 'wonders.drawWonderLabels'] });
  for (const k of ['peek', 'washer', 'plane', 'knock', 'morning', 'night', 'photo']) add('Events', 'glass:' + k, { name: 'On the glass: ' + label(k), aliases: [k, 'moment on the glass', 'glass'], run: ['glass', k], scene: true });
  for (const d of DEST_ORDER) for (const s of ['travel', 'choice', 'wonder', 'camp', 'boss', 'discovery']) {
    add('Events', 'exp:' + d + ':' + s, { name: 'Expedition: ' + label(d) + ' · ' + s, aliases: [d, s, 'expedition', 'adventure'], tags: 'expedition pane', run: ['expeditions', d + ':' + s], scene: true,
      uses: ['adv-art.drawFoe', 'adv-art.drawFxScene', 'adv-art.drawFxText', 'adv-art.drawCutIn', 'adv-cine.drawBars', 'adv-scenery.drawBiomeProps', 'adv-scenery.drawRoadside', 'adventure.drawAdventure', 'adventure.drawPane'] });
  }

  // ---------------- Sky, weather, terrain, effects (seen in the scene; each opens on the frame where it shows)
  add('Sky', 'clouds', { name: 'Clouds', aliases: ['cloud', 'clouds', 'sky'], scene: true, run: ['weather', 'clouds'], uses: ['sky.drawSkyClouds', 'sky.drawPaneClouds', 'sky.drawCloudShadows', 'art.drawPuff'], need: () => ({ weather: 'clouds' }) });
  add('Sky', 'sunMoon', { name: 'Sun, moon and stars', aliases: ['sun', 'moon', 'stars', 'night sky'], scene: true, variants: [{ id: '0.5', name: 'Noon' }, { id: '0.8', name: 'Dusk' }, { id: '0.95', name: 'Night' }], def: '0.95', need: (v) => ({ day: v }) });
  add('Sky', 'shafts', { name: 'Light shafts and motes', aliases: ['sunbeams', 'god rays', 'dust motes'], scene: true, uses: ['atmos.drawShafts', 'atmos.drawMotes'], need: () => ({ day: '0.3' }) });
  add('Sky', 'skyLife', { name: 'Birds and sky life', aliases: ['birds', 'flock', 'butterflies'], scene: true, uses: ['moments.drawSkyLife', 'moments.drawAirLife', 'moments.drawNightLife', 'moments.drawGroundShadows'] });
  for (const k of ['clear', 'clouds', 'breeze', 'rain', 'gale', 'storm']) add('Weather', 'weather:' + k, { name: label(k), aliases: [k, 'weather', ...({ rain: ['rainy', 'shower'], storm: ['thunder', 'lightning'], gale: ['wind', 'windy'] }[k] || [])],
    run: ['weather', k], scene: true, need: () => ({ weather: k }), uses: k === 'storm' ? ['weathering.drawStormSky', 'weathering.drawStormLight'] : k === 'gale' ? ['weathering.drawWindStreaks'] : [] });
  add('Weather', 'snow', { name: 'Snow and snow banks', aliases: ['snow', 'winter', 'snowfall', 'snow banks'], run: ['weather', 'snowBanks'], scene: true, need: () => ({ season: '3' }), uses: ['weathering.drawGroundWeather', 'moments.drawWeatherLife'] });
  add('Weather', 'lightning', { name: 'Lightning', aliases: ['bolt', 'thunderbolt', 'lightning'], run: ['weather', 'bolt'], scene: true, need: () => ({ weather: 'storm' }) });
  for (const s of [0, 1, 2, 3]) add('Terrain', 'season:' + s, { name: ['Spring', 'Summer', 'Autumn', 'Winter'][s] + ' landscape', aliases: [['spring', 'summer', 'autumn', 'winter'][s], 'season', 'ground', 'grass', 'hills'], scene: true, need: () => ({ season: String(s) }) });
  add('Terrain', 'pond', { name: nm('lbl.pond', 'pond'), aliases: ['duck pond', 'pond', 'water', 'ducks'], scene: true, probe: ['hit:spot:pond'], hit: (h) => h.ref === 'pond',
    focusId: 'pond', anchor: () => [POND.x, POND.z, 0.3] });
  add('Terrain', 'road', { name: 'Road and trail', aliases: ['road', 'path', 'trail', 'cobbles'], scene: true });
  add('Terrain', 'overlook', { name: 'Near bank and overlook', aliases: ['foreground', 'signpost', 'wheelbarrow', 'ferns', 'lantern post', 'overlook'], scene: true });
  add('Terrain', 'fences', { name: 'Fences', aliases: ['fence', 'hedge', 'wall', 'picket'], scene: true });
  // Lantern Vale (town.js, town-dress.js, town-land.js): the rebuilt fullscreen town's derived scenery. Each piece opens on the scene
  // where the blueprint stands it (Lab · Rebuilt town · blueprint draws the whole plan over the same frame)
  for (const [id, name, al, at] of [
    ['harbour', 'Harbour: piers and boats', ['pier', 'jetty', 'boat', 'sailboat', 'rowboat', 'lake', 'shore'], [24.4, -34]],
    ['court-wall', 'Castle court wall', ['wall', 'stone wall', 'parapet', 'castle court'], [11.6, -2.4]],
    ['farm-fences', 'Farm fences, hedges and fields', ['fence', 'hedge', 'paddock', 'rail', 'farm', 'rows'], [7, -12.5]],
    ['lanes', 'Lanes, yards and plazas', ['lane', 'path', 'plaza', 'market square', 'yard', 'cobbles', 'green'], [27.2, 0.2]],
    ['terraces', 'Terraces, stairs and cottage heights', ['terrace', 'stairs', 'steps', 'garden', 'heights', 'cottages', 'homes'], [30, 12.4]],
    ['brooks', 'Brooks and bridges', ['stream', 'brook', 'bridge', 'waterfall', 'ruin bridge'], [77.3, 0]],
    ['orchard', 'Orchard slopes', ['orchard', 'trees', 'fruit', 'hill'], [30, 27]],
    ['isles', 'Reed isle and pine isle', ['island', 'isle', 'reeds', 'sea'], [60, -53]],
    ['life', 'District life: farmers, porter, recruit and fisher', ['farmer', 'porter', 'fisher', 'recruit', 'villagers', 'work', 'practice yard'], [8.2, -13]],
    ['far-ranges', 'Far ranges and forest', ['mountains', 'hills', 'far land', 'forest', 'pines'], [60, 50]],
  ]) add('Terrain', 'town:' + id, { name, aliases: ['lantern vale', 'rebuilt town', ...al], tags: 'Lantern Vale · fullscreen town', scene: true, fullscreen: true, anchor: () => [at[0], at[1], 1.2] });
  add('Effects', 'fire', { name: 'Fire', aliases: ['flame', 'fire', 'hearth', 'forge fire'], w: 2, paint: (g, ks, t) => { Fi.drawCoals(g, 0, 0, ks * 1.2, { t }); Fi.drawFire(g, 0, 0, ks * 1.2, ks * 1.8, { t }); }, uses: ['fire.drawFire', 'fire.drawCoals'] });
  add('Effects', 'banner', { name: 'Banner', aliases: ['flag', 'pennant', 'banner'], paint: (g, ks, t) => { g.fillStyle = PAL.woodDark; g.fillRect(-0.05 * ks, -2 * ks, 0.1 * ks, 2 * ks); A.drawBanner(g, 0, -2 * ks, ks, t, PAL.coral); }, uses: ['art.drawBanner'] });
  add('Effects', 'glow', { name: 'Glow and lights', aliases: ['light', 'glow', 'lamp light', 'night lights'], scene: true, need: () => ({ day: '0.95' }), uses: ['art.drawGlow', 'art.drawGlowPlain', 'art.drawGlowSignal'] });
  add('Effects', 'vitals', { name: 'Machine readings', aliases: ['vitals', 'cpu', 'gpu', 'ram', 'disk', 'network', 'telemetry'], scene: true, probe: ['hit:vital'] });
  add('Effects', 'battle', { name: 'Arrows and spells', aliases: ['projectile', 'arrow', 'spell', 'battle', 'combat'], run: ['mobs', W.MOB_KINDS()[0]], scene: true, probe: ['item:enemy'] });

  // ---------------- Atelier (cosmetics), grand works, provinces, rift packs, focus places, telemetry
  const SLOT_AT = { roof: 'cottage', door: 'cottage', window: 'cottage', buildingStyle: 'cottage', lamp: 'prop:lamp', fountain: 'prop:well', flower: 'flowers' };
  for (const c of COSMETICS) {
    if (c.slot === 'companion' || c.slot === 'flower') continue;   // listed with creatures / flowers
    const at = SLOT_AT[c.slot];
    add('Atelier', 'cos:' + c.key, { name: nm('cos.' + c.key, c.id), aliases: [c.id, c.slot, 'cosmetic', 'atelier', 'style'], tags: label(c.slot) + (c.rare ? ' · rare' : ''),
      run: c.slot === 'ambience' ? ['ambience', c.id] : ['cos:' + c.slot, c.id], scene: true, at, uses: c.slot === 'ambience' ? ['living.drawAmbience'] : [] });
  }
  for (const w of WORKS) w.styles.forEach((_, i) => add('Grand works', 'work:' + w.k + ':' + i, { name: nm('wk.' + w.k, w.k) + ' · style ' + (i + 1), aliases: [w.k, 'grand work', 'showpiece'], run: ['works', w.k + ':' + i], scene: true }));
  for (const k of Rf.LOC_KEYS) add('Provinces', 'loc:' + k, { name: nm('loc.' + k, k), aliases: [k, 'province', 'location', 'region'], run: ['locations', k], scene: true, need: () => ({ loc: k }) });
  for (const k of Rf.PACK_KEYS) add('Provinces', 'pack:' + k, { name: nm('rp.' + k, k), aliases: [k, 'rift pack', 'foes'], run: ['packs', k], scene: true });
  add('Scenes & tools', 'focus', { name: 'Focus places', aliases: ['focus', 'inspect', 'zoom'], scene: true, run: ['focus', 'pond'] });
  add('Scenes & tools', 'telemetry', { name: 'Machine readings (simulated)', aliases: ['telemetry', 'gaming', 'load'], scene: true, run: ['telemetry', 'gaming'] });

  for (const e of LIST) { if (e.variants && !e.def) e.def = e.variants[0].id; e.kind = e.paint ? (e.run ? 'both' : 'still') : e.run ? 'event' : 'scene'; }
}

// villagers as the game dresses them (one per role and tool), read from the live kingdom
let VK = null;
function villagerKinds() {
  if (VK && VK.length) return VK;
  const seen = new Set(), out = [];
  for (const v of [...(W.live.villagers || []), ...(W.live.guards || [])]) {
    const key = (v.role || '') + '|' + (v.prof || v.hat || v.tool || '');
    if (seen.has(key) || out.length >= 26) continue;
    seen.add(key);
    out.push({ k: (v.prof || v.role || 'folk') + (v.tool ? ' · ' + v.tool : ''), v: { ...v, moving: false, action: null, sit: false, greeting: null, back: null, facing: 1 } });
  }
  return (VK = out);
}
function mobOf(kind, rank = 0) {
  return { kind, size: W.MOB_SIZE(kind) || 1, facing: -1, phase: 1, hit: 0, rank, alt: kind === 'wyrm' ? 1.2 : 0, seed: 3, atk: 0, cd: 1, spawnT: 1, moving: false, auraColor: PAL.gloom, color: kind === 'slime' ? '#9b86b4' : null };
}

// ------------------------------------------------------------------ search (the Lab's search box and the coverage check use this one function)
export function search(q, limit = 60) {
  q = String(q || '').trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/);
  const scored = [];
  for (const e of entries()) {
    const name = e.name.toLowerCase(), hay = [name, ...e.aliases, e.cat.toLowerCase(), (e.tags || '').toLowerCase()];
    let s = 0;
    if (name === q) s = 100;
    else if (e.aliases.includes(q)) s = 90;
    else if (name.startsWith(q)) s = 80;
    else if (e.aliases.some((a) => a.startsWith(q))) s = 70;
    else if (name.split(/[\s·:()-]+/).some((w) => w.startsWith(q))) s = 60;
    else if (name.includes(q)) s = 50;
    else if (e.aliases.some((a) => a.includes(q))) s = 40;
    else if (words.every((w) => hay.some((h) => h.includes(w)))) s = 25;
    else if (e.variants?.some((v) => v.name.toLowerCase().includes(q))) s = 15;
    if (s) scored.push([s - (e.kind === 'event' || e.kind === 'scene' ? 1 : 0) - e.name.length / 1000, e]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(([score, e]) => ({ ...summary(e), score: Math.round(score) }));
}
export function summary(e, variant) {
  return { id: e.id, name: e.name, cat: e.cat, tags: e.tags, aliases: e.aliases, kind: e.kind, model: e.model || e.runModel || null, run: e.run || null,
    variants: e.variants || null, def: e.def || null, still: !!e.paint, scene: !!(e.anchor || e.hit || e.scene || e.run), need: describeNeed(e, variant ?? e.def) };
}
export const listing = () => CATS.map((c) => ({ cat: c, items: entries().filter((e) => e.cat === c).map(summary) })).filter((g) => g.items.length);
function describeNeed(e, v) {
  const n = e.need?.(v ?? e.def) || {}, out = [];
  if (n.loc) out.push('province: ' + n.loc);
  if (n.season != null) out.push('season: ' + ['spring', 'summer', 'autumn', 'winter'][+n.season]);
  if (n.day != null) out.push(+n.day > 0.85 || +n.day < 0.2 ? 'night' : 'hour ' + n.day);
  if (n.weather) out.push('weather: ' + n.weather);
  if (n.setup) out.push('built or unlocked in the sandbox');
  return out;
}

// ------------------------------------------------------------------ preview: the real painter on a neutral ground
// Draws entry `id` into `canvas` (the parent page's), fitted or at a fixed scale. o: { variant, ks, fit, view, t, bg, pixel }.
// pixel > 1 draws at the scene's real scale and enlarges the pixels without smoothing (judge it as players see it).
const BOX = new Map();
export function preview(id, canvas, o = {}) {
  const e = entry(id);
  if (!e?.paint || !canvas) return { ok: false, still: false };
  const v = o.variant ?? e.def, top = (o.view || cam.view) === 'top', t = o.t ?? performance.now() / 1000;
  const dpr = Math.min(2, devicePixelRatio || 1), Wc = canvas.width, Hc = canvas.height;
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
  g.fillStyle = o.bg || PAL.grassLight || '#e8eedc'; g.fillRect(0, 0, Wc, Hc);
  // the painted box at this scale (measured once per entry, variant, view and scale)
  const pixel = Math.max(1, o.pixel || 1), ks0 = o.ks || (o.game ? cam.ks : 40);
  const key = id + '|' + v + '|' + top + '|' + ks0 + '|' + themeKey();
  let bx = BOX.get(key);
  const paintAt = (gg, ks) => withView(top, () => e.paint(gg, ks, t, { variant: v, top }));
  if (!bx) {
    const S0 = Math.ceil(ks0 * (e.w + 10)), c = document.createElement('canvas'); c.width = S0 * 2; c.height = S0 * 2;
    const gg = c.getContext('2d'); gg.translate(S0, S0 * 1.5);
    try { paintAt(gg, ks0); } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
    const d = gg.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
    for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 24) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    bx = n ? { x0: x0 - S0, x1: x1 - S0, y0: y0 - S0 * 1.5, y1: y1 - S0 * 1.5, n: n * 4 } : { x0: -20, x1: 20, y0: -40, y1: 0, n: 0 };
    BOX.set(key, bx); if (BOX.size > 600) BOX.delete(BOX.keys().next().value);
  }
  const bw = bx.x1 - bx.x0 + 8, bh = bx.y1 - bx.y0 + 8;
  let ks = ks0, sc = pixel;
  if (o.fit) sc = Math.min((Wc * 0.86) / bw, (Hc * 0.86) / bh);
  // fitted previews are painted at the fitted scale (sharp), pixel previews at the real scale and then enlarged
  if (o.fit) { ks = ks0 * sc; sc = 1; }
  const ox = Wc / 2 - ((bx.x0 + bx.x1) / 2) * ks / ks0 * sc, oy = Hc / 2 - ((bx.y0 + bx.y1) / 2) * ks / ks0 * sc;
  // ground line and unit ticks
  g.strokeStyle = 'rgba(70,55,79,0.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, oy + 0.5); g.lineTo(Wc, oy + 0.5); g.stroke();
  if (sc > 1) {
    const tmp = scratch(Math.ceil(Wc / sc) + 2, Math.ceil(Hc / sc) + 2), tg = tmp.getContext('2d');
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, tmp.width, tmp.height); tg.translate(ox / sc, oy / sc);
    paintAt(tg, ks);
    g.imageSmoothingEnabled = false; g.drawImage(tmp, 0, 0, tmp.width, tmp.height, 0, 0, tmp.width * sc, tmp.height * sc);
  } else { g.save(); g.translate(ox, oy); paintAt(g, ks); g.restore(); }
  return { ok: true, still: true, ks: +ks.toFixed(1), opaque: bx.n, w: Math.round(bw * ks / ks0), h: Math.round(bh * ks / ks0) };
}
let SCR = null;
const scratch = (w, h) => { if (!SCR) SCR = document.createElement('canvas'); if (SCR.width < w || SCR.height < h) { SCR.width = Math.max(SCR.width, w); SCR.height = Math.max(SCR.height, h); } return SCR; };
const themeKey = () => PAL.grass + PAL.roofRed;
function withView(top, fn) {
  const { view, showcase, perspective } = cam;
  cam.view = top ? 'top' : 'side';
  cam.showcase = cam.perspective = false;
  try { return fn(); } finally { Object.assign(cam, { view, showcase, perspective }); }
}

// ------------------------------------------------------------------ reveal it in the playable scene
// Apply what the entry needs to be on screen (province, season, hour, weather, a built level) in this sandbox frame.
export function reveal(id, variant, look) {
  const e = entry(id); if (!e) return { ok: false };
  const v = variant ?? e.def, n = e.need?.(v) || {};
  const o = {};
  if (n.loc) o.loc = n.loc; if (n.season != null) o.season = n.season; if (n.day != null) o.day = n.day; if (n.weather) o.weather = n.weather;
  if (Object.keys(o).length) look(o);
  try { n.setup?.(); } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
  repaint();
  return { ok: true, applied: describeNeed(e, v), look: o };
}
// where the entry is on screen right now: [x0, y0, x1, y1] in the frame's CSS pixels, from the renderer's own click boxes
// (so it is exactly what was drawn), or from its world anchor
export function screenBox(id, variant) {
  // scene coordinates to the screen (through the focus camera when it is close up)
  const b = sceneBox(id, variant); if (!b) return null;
  const p = sceneToScreen(b[0], b[1]), q = sceneToScreen(b[2], b[3]);
  return [p[0], p[1], q[0], q[1]];
}
function sceneBox(id, variant) {
  const e = entry(id); if (!e) return null;
  const v = variant ?? e.def;
  if (e.hit) {
    const h = frameHits.filter((x) => { try { return e.hit(x, v); } catch { return false; } }).pop();
    if (h) return [h.x0, h.y0, h.x1, h.y1];
  }
  const at = e.at && entry(e.at);
  if (at && at !== e) return sceneBox(at.id);
  const a = e.anchor?.(v);
  if (a) { const p = P(a[0], a[1], 0); { const r = cam.ks * 2.4; return [p[0] - r, p[1] - r * (a[2] || 1) * 0.9, p[0] + r, p[1] + r * 0.3]; } }
  return null;
}
// the close-up: the game's own focus camera on the entry's anchor
export function focus(id, variant, zoom = 2.2) {
  const e = entry(id); if (!e) return false;
  const a = e.anchor?.(variant ?? e.def) || (e.at && entry(e.at)?.anchor?.());
  if (!a) return false;
  // the game's own focus id where the thing has one: whatever stands in front of it then fades, as it does for players
  const focusId = typeof e.focusId === 'function' ? e.focusId() : e.focusId;
  focusWorldTarget({ id: focusId || 'lab:' + id, anchor: () => e.anchor?.(variant ?? e.def) || a, label: e.name, zoom });
  return true;
}
export const unfocus = () => focusWorldTarget(null);

export function revealInFrame(id, variant) {
  const e = entry(id);
  const a = e?.anchor?.(variant ?? e.def) || (e?.at && entry(e.at)?.anchor?.());
  if (!a) return;
  const [x, z, y = 0] = a;
  const [sx, sy] = P(x, z, y * 0.55);
  const padding = Math.min(32, cam.W * 0.1, cam.H * 0.12);
  if (sx > padding && sx < cam.W - padding && sy > padding && sy < cam.H - padding) return;
  setCameraPose({ x, z, y: cam.view === 'top' ? 0 : Math.min(2, y * 0.55), zoom: cam.zoom });
  cam.overview = false;
}

// ------------------------------------------------------------------ coverage: can every drawn thing be found, opened and rendered?
// Painter exports that are not assets of their own (helpers, overlays, whole-layer passes) and why.
// Scene layers drawn on every frame, with no condition or trigger that adds or removes them, so no before/after exists to
// prove them by: they are checked by eye in the showcase and listed (not counted as verified) in the coverage report.
export const ALWAYS_ON = {
  road: 'the road and trail are part of the ground layer, drawn on every frame',
  overlook: 'the near bank (signpost, lantern post, wheelbarrow, ferns) is drawn on every frame',
  fences: 'fences are part of the ground layer, drawn on every frame (their styles are verified as Atelier entries)',
  skyLife: 'birds and butterflies drift through every daytime frame',
};
export const NOT_ASSETS = {
  'art.clearSprite': 'cache helper', 'art.clampSprite': 'math helper', 'art.drawPuff': 'cloud and smoke helper (Clouds)',
  'easter-eggs.drawStagedLabels': 'labels over staged eggs', 'easter-eggs.drawStagedRoad': 'event road under staged eggs (Events · eggs)',
  'easter-eggs.drawStagedOverlay': 'overlay for staged eggs (Events · eggs)', 'focus.drawLocalEcosystem': 'pond wildlife and close-up ambience',
  'focus.drawFocusOverlay': 'focus-mode frame', 'layout.drawArrangeOverlay': 'Arrange-mode editing overlay', 'watercolor.drawPaperOverlay': 'Watercolor paper pass',
  'watercolor.watercolorizeSprite': 'Watercolor sprite pass', 'iw-build.iwHouseSprite': 'Inkwell cottage painter (Buildings · cottages, version Inkwell+)',
  'guests.drawEmblem': 'banner emblem on the castle flags (Castle)', 'art.perspectiveBarnSprite': 'fullscreen barn: the Barn entry opens the same building in the live scene', 'moments.drawWildForSheet': 'contact-sheet helper for the Town critters sheet', 'wonders.drawWonderLabels': 'labels for small wonders',
};
// renderer trace names (scene items and click kinds) that are parts of an entry rather than assets, and why
export const TRACE_PARTS = { 'item:object': 'anonymous depth-sorted helpers', 'item:plaza': 'the well (Props · well)', 'item:lamp': 'street lamps (Props · lamp)', 'item:prop': 'village props (Props)',
  'item:mill': 'windmill', 'item:granary': 'granary', 'item:forge': 'forge', 'item:mine': 'mine', 'item:elder': 'Elder Oak', 'item:statue': 'statue walk (Props · statue)', 'item:project': 'grand projects (Buildings)',
  'item:bush': 'bush (Vegetation)', 'item:flowers': 'flowers (Vegetation)', 'item:rock': 'rocks (Vegetation)',
  'item:cart': 'mine carts (Mine and Machine readings)', 'hit:cart': 'mine cart focus (Mine and Machine readings)', 'item:wall': 'outer wall (Kingdom gate)',
  'hit:lumber:lumber': 'log pile (Props · logs)', 'hit:quarry:stones': 'stone pile (Props · stones)', 'hit:farm:hay': 'hayrick (Props · hay)', 'hit:info:well': 'well (Props · well)',
  'hit:keep': 'castle keepsake (Props)', 'item:fence': 'fences (Terrain · fences)', 'item:pond': 'pond (Terrain · pond)', 'item:event': 'staged event props (Events)',
  'item:guest': 'visitors (Characters)', 'item:a': 'animals (Creatures)', 'item:v': 'villagers (Characters)', 'hit:villager': 'villagers', 'hit:guard': 'gate guards (Characters · villager)', 'hit:animal': 'animals',
  'item:fixed': 'arranged decor (Props)', 'hit:spot:pond': 'pond', 'item:keep': 'castle keep',
  'hit:critter': 'individual Field Notes discoveries (Town critters contact sheet)' };
const norm = (tok) => tok.replace(/^(item|hit):([a-zA-Z]+?)\d+$/, '$1:$2').replace(/^(item:project:[a-zA-Z]+):.*$/, '$1').replace(/^(item:(?:statue|cart|wall)):.*$/, '$1').replace(/^(hit:(?:statue|critter)):.*$/, '$1');
function claimed() {
  const set = new Set();
  for (const e of entries()) for (const p of e.probe || []) set.add(p);
  return set;
}
// Which tokens the renderer produced, under the given look: sprites by family, items and click kinds
async function traceUnder(look, o, frames = 3) {
  look(o); repaint();
  traceReset(); TRACE.on = true;
  // at least `frames` frames and 300 ms, and until the renderer has really drawn (an idle or headless page may skip frames)
  const t0 = performance.now();
  await new Promise((r) => { let n = 0; const f = () => (++n >= frames && performance.now() - t0 > 300 && TRACE.hits.size ? r() : n > 240 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  TRACE.on = false;
  const out = new Set();
  for (const k of TRACE.items) out.add(norm('item:' + k));
  for (const k of TRACE.hits) out.add(norm('hit:' + k));
  for (const k of TRACE.sprites) { const fam = spriteFamily(k); if (fam) out.add('sprite:' + fam); }
  return out;
}
// sprite cache keys reduced to the family a catalog entry claims (version prefixes cf/iw/lv dropped, levels and seeds dropped)
function spriteFamily(k) {
  const parts = k.split(':');
  let a = parts[0].replace(/^(cf|iw|lv)/, '');
  if (/^(prop|ornament|province)$/.test(a)) return a + ':' + parts[1];
  if (a === 'perspective') return 'persp:' + parts[1];     // the fullscreen buildings: perspective:house, :market, :keep, :gate ...
  if (/^(proj)$/.test(a)) return 'proj';
  if (a === 'cfprop' || parts[0] === 'cfprop') return 'prop:' + parts[1];
  if (/^(bell|spire|castle|gate|granary|mill|mine|forge|elderoak|riftframe|archer|mage|house|lhouse|rhouse|thouse|plot|isle|trunk|canopy|bush|rock|flowers|site|scaffold|whale|cloud|statue)$/.test(a)) return a;
  return a;
}
const SPRITE_CLAIM = { barn: 'barn', bell: 'bell', spire: 'spire', castle: 'castle', gate: 'gate', gateTop: 'gate', granary: 'granary', mill: 'windmill', mine: 'mine', forge: 'forge', elderoak: 'elderOak', riftframe: 'rift',
  archer: 'archerTower', mage: 'mageTower', house: 'cottage', lhouse: 'tallHouse', rhouse: 'roundHouse', thouse: 'thatchHouse', plot: 'plot', isle: 'skyIsle', trunk: 'tree', canopy: 'tree',
  bush: 'bush', rock: 'rock', flowers: 'flowers', site: 'construction', scaffold: 'construction', proj: 'project', whale: 'cameo:fireflyWhale', cloud: 'clouds', puff: 'clouds', glow: 'glow',
  'persp:barn': 'barn', 'persp:granary': 'granary', 'persp:forge': 'forge', 'persp:cottage': 'cottage', 'persp:tall': 'tallHouse', 'persp:round': 'roundHouse', 'persp:thatch': 'thatchHouse', 'persp:market': 'market', 'persp:keep': 'castle', 'persp:gate': 'gate',
  'persp:mill': 'windmill', 'persp:bell': 'bell', 'persp:mine': 'mine', 'persp:archer': 'archerTower', 'persp:mage': 'mageTower' };

export async function coverage(look, o = {}) {
  const t0 = performance.now(), list = entries(), report = { view: cam.view, entries: list.length, variants: 0, problems: [], allowlisted: [], byCat: {} };
  // how each entry was proven to render: still (its painter), scene (drawn in the live frame), event (the frame changed
  // when it was triggered), condition (the frame changed when its province, season, hour or weather was applied)
  const ver = new Map(), stillBad = new Set();
  const bad = (id, why) => report.problems.push(id + ': ' + why);
  // 1. found: the entry's own name, and each alias, find it through the Lab's search
  for (const e of list) {
    const hitName = search(e.name, 8).some((r) => r.id === e.id);
    if (!hitName) bad(e.id, 'not found by searching its name "' + e.name + '"');
    report.byCat[e.cat] = (report.byCat[e.cat] || 0) + 1;
  }
  // 2. opened and rendered: every variant of every still paints visible pixels in this view without an error
  const cv = document.createElement('canvas'); cv.width = 240; cv.height = 200;
  for (const e of list) {
    if (!e.paint) { if (!e.run && !e.anchor && !e.hit && !e.scene) bad(e.id, 'no preview, no trigger and no place in the scene'); continue; }
    for (const v of (e.variants || [{ id: e.def }]).map((x) => x.id)) {
      report.variants++;
      BOX.clear();
      let r;
      try { r = preview(e.id, cv, { variant: v, ks: 30, fit: true }); } catch (err) { r = { ok: false, error: String(err && err.message || err) }; }
      if (!r.ok) { stillBad.add(e.id); bad(e.id + (v != null ? '#' + v : ''), 'preview failed: ' + (r.error || 'no painter')); }
      else if (r.opaque < 40) { stillBad.add(e.id); bad(e.id + (v != null ? '#' + v : ''), 'preview draws almost nothing (' + r.opaque + ' px)'); }
    }
    if (!stillBad.has(e.id)) ver.set(e.id, 'still');
  }
  // 3. triggers: every event entry maps to a real catalog item (LAB.run validates it)
  if (o.run) for (const e of list) if (e.run) { const r = o.run(...e.run); if (!r.ok) bad(e.id, 'trigger failed: ' + r.error); o.reset?.(); }
  // 3b. in the scene: an entry the renderer marks with a click box must be on screen once revealed (every variant)
  if (o.show) {
    const frames = (n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    for (const e of list) {
      if (!e.hit) {
        // located by a world anchor: it must project inside this frame once revealed
        if (!e.anchor) continue;
        // Lantern Vale's derived scenery is drawn in fullscreen only: the docks skip it and the showcase frame proves it
        if (e.fullscreen && !(cam.showcase && cam.perspective)) { (report.fullscreenOnly ||= []).push(e.id); continue; }
        o.show(e.id, { trigger: false });
        // some things stand only in one view (the lighthouse is seen from above only)
        if (!e.anchor(e.def)) { report.otherView = (report.otherView || 0) + 1; continue; }
        const b = screenBox(e.id);
        if (!b || b[2] < 0 || b[0] > cam.W || b[3] < 0 || b[1] > cam.H) {
          if (e.fullscreen) bad(e.id, 'its place in the scene is outside the fullscreen view');
          else (report.offScreen ||= []).push(e.id);   // a narrow dock may crop it: the CLI fails it only when no dock shows it
        }
        else { report.inScene = (report.inScene || 0) + 1; if (!ver.has(e.id)) ver.set(e.id, 'scene'); }
        continue;
      }
      let all = true;
      for (const v of (e.variants || [{ id: e.def }]).map((x) => x.id)) {
        const r = o.show(e.id, { variant: v, trigger: false });
        if (!r.ok) { bad(e.id + '#' + v, 'reveal failed: ' + (r.error || '')); continue; }
        // the renderer may skip frames when idle: wait up to ~20 frames for the thing to be drawn
        let h = false;
        for (let i = 0; i < 20 && !h; i++) { await frames(1); h = frameHits.some((x) => { try { return e.hit(x, v); } catch { return false; } }); }
        if (!h) { all = false; bad(e.id + (v != null ? '#' + v : ''), 'revealed, but the renderer drew no ' + e.name + ' on screen'); }
        else report.inScene = (report.inScene || 0) + 1;
      }
      if (all && !ver.has(e.id)) ver.set(e.id, 'scene');
    }
    o.reset?.(); o.restore?.();
  }
  // 4. painters: every exported painter of the game is used by some entry, or listed as not an asset with a reason
  const used = new Set(list.flatMap((e) => e.uses || []));
  for (const [mod, ns] of Object.entries(o.modules || {})) for (const [k, f] of Object.entries(ns)) {
    if (typeof f !== 'function' || !/^draw[A-Z]|Sprite$/.test(k)) continue;
    const name = mod + '.' + k;
    if (used.has(name)) continue;
    if (NOT_ASSETS[name]) { report.allowlisted.push(name + ' — ' + NOT_ASSETS[name]); continue; }
    bad(name, 'exported painter with no Lab entry');
  }
  // 5. the scene: under every province, winter and summer, day and night, what the renderer drew must belong to an entry
  if (o.trace !== false) {
    const cl = claimed(), seen = new Map(), state0 = { loc: W.S.loc, season: W.season(), day: W.S.day };
    for (const loc of Rf.LOC_KEYS) for (const season of ['1', '3']) for (const day of ['0.45', '0.95']) {
      for (const tok of await traceUnder(look, { loc, season, day })) if (!seen.has(tok)) seen.set(tok, loc + ' ' + season + ' ' + day);
    }
    look({ loc: state0.loc, season: state0.season, day: state0.day }); repaint();
    report.traced = seen.size;
    // an entry whose own probe was traced was drawn in the scene
    for (const e of list) if (!ver.has(e.id) && (e.probe || []).some((p) => seen.has(p) || [...seen.keys()].some((k) => k.startsWith(p + ':')))) ver.set(e.id, 'scene');
    if (!seen.size) bad('scene trace', 'the renderer drew nothing while traced (the frame did not render)');
    for (const [tok, where] of seen) {
      // a probe also claims its sub-ids (hit:vital claims hit:vital:cpu)
      if (cl.has(tok) || TRACE_PARTS[tok] || [...cl].some((p) => tok.startsWith(p + ':'))) continue;
      if (tok.startsWith('sprite:')) {
        const fam = tok.slice(7), id = SPRITE_CLAIM[fam] || (fam.startsWith('prop:') ? 'prop:' + fam.slice(5) : fam.startsWith('ornament:') ? fam : fam.startsWith('province:') ? 'province' : null);
        if (id === 'project' || id === 'tree' || id === 'province' || (id && entry(id))) continue;
        bad(tok, 'drawn in the scene (' + where + ') but no Lab entry claims it');
        continue;
      }
      bad(tok, 'drawn in the scene (' + where + ') but no Lab entry claims it');
    }
  }
  // 6. rendered: whatever is not proven yet is triggered (or its conditions applied) in the live frame, which must change
  report.alwaysOn = []; report.unchecked = []; report.renderFailed = [];
  for (const e of list) {
    if (ver.has(e.id) || stillBad.has(e.id) || report.fullscreenOnly?.includes(e.id)) continue;
    if (ALWAYS_ON[e.id]) { report.alwaysOn.push(e.id + ' — ' + ALWAYS_ON[e.id]); continue; }
    const n = e.need?.(e.def) || {}, cond = n.loc || n.season != null || n.day != null || n.weather;
    const mode = e.run || e.runModel ? 'event' : cond ? 'condition' : null;
    if (!mode) { bad(e.id, 'nothing proves it renders: no painter, no place in the scene, no trigger and no condition'); continue; }
    if (!o.rendered) { if (!o.skipRender) report.unchecked.push(e.id); continue; }
    if (o.renderOnly && !o.renderOnly.includes(e.id)) continue;   // a second dock re-checks only what the first could not show
    globalThis.__labProgress = { step: 'render', id: e.id, done: ver.size, of: list.length, problems: report.problems.length };
    globalThis.__labReport = report;
    const r = await o.rendered(e.id, mode);
    if (r.ok) ver.set(e.id, mode);
    else { report.renderFailed.push(e.id); bad(e.id, (mode === 'event' ? 'triggered' : 'its conditions applied') + ', but nothing changed on screen' + (r.error ? ' (' + r.error + ')' : '')); }
  }
  o.restore?.();
  report.verified = {};
  for (const k of ver.values()) report.verified[k] = (report.verified[k] || 0) + 1;
  report.verifiedTotal = ver.size;
  report.ms = Math.round(performance.now() - t0);
  report.ok = report.problems.length === 0 && !report.unchecked.length;
  return report;
}
