import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.Path2D = class Path2D {};
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = {
  documentElement: { lang: 'en', style: { setProperty() {} } },
  body: { classList: { toggle() {} } },
  querySelectorAll: () => [],
  getElementById: () => null,
};

const { configure, setCameraPose } = await import('../public/js/cam.js');
const focus = await import('../public/js/focus.js');
await import('../public/js/focus-places.js');

const gradient = { addColorStop() {} };
const canvas = new Proxy({
  getTransform: () => ({ a: 0.1, b: 0 }),
  createRadialGradient: () => gradient,
  createLinearGradient: () => gradient,
}, { get: (ctx, key) => ctx[key] ?? (() => {}) });

function sceneHits(night, view = 'side') {
  configure(view, 1440, 900, 1, false, false, view === 'top' ? 'left' : 'bottom', true);
  setCameraPose({ x: 48, z: 0, y: 1.5, zoom: 1, fx: 0.5 });
  const refs = [];
  const hit = (x0, y0, x1, y1, kind, ref) => refs.push({ kind, ref });
  focus.collectWorldCritters({ add: (x, z, paint) => paint(canvas), hit }, 10, night);
  for (const layer of ['water', 'surface', 'air']) focus.drawLocalEcosystem(canvas, layer, 10, night, hit);
  return refs.map(({ kind, ref }) => {
    assert.equal(kind, 'critter');
    return ref;
  }).sort();
}

test('normal world view has one target per visible critter and building focus does not change the population', () => {
  const state = { day: 0.5 };
  focus.bindFocusWorld({ S: state });
  focus.setFocusSpot(null);
  const world = sceneHits(0);
  for (const ref of [
    'crit:pond.koi', 'crit:pond.dragonfly', 'pond:frog', 'pasture:butterfly',
    'crit:plaza.dove', 'crit:plaza.cat', 'crit:market.parrot', 'crit:gate.pup',
    'crit:keep.gargoyle', 'crit:mine.geode', 'crit:rift.wisp',
  ]) assert.ok(world.includes(ref), ref);
  assert.equal(world.length, new Set(world).size);
  assert.ok(!world.includes('crit:mine.bat'));
  focus.setFocusSpot('mine');
  assert.deepEqual(sceneHits(0), world);
  focus.setFocusSpot(null);
  state.day = 0.8;
  const all = new Set([...world, ...sceneHits(0.3), ...sceneHits(0.65)]);
  const expected = focus.allCritters().map(c => 'crit:' + c.id).concat('pond:frog', 'pasture:butterfly');
  assert.deepEqual([...all].sort(), expected.sort());
});

test('wildlife retains its time and season rules and discoveries keep their existing save ids', () => {
  const world = { S: { day: 0.8, notes: { found: { 'plaza.cat': 123 } } }, winter: () => true };
  focus.bindFocusWorld(world);
  const evening = sceneHits(0.65, 'top');
  assert.ok(evening.includes('crit:meadow.hare'));
  assert.ok(evening.includes('crit:mine.bat'));
  assert.ok(!evening.includes('crit:plaza.cat'));
  assert.ok(!sceneHits(0).includes('crit:pond.dragonfly'));
  assert.ok(focus.interactCritter({ kind: 'critter', ref: 'crit:plaza.cat', at: [19, 0, 0] }));
  assert.equal(world.S.notes.found['plaza.cat'], 123);
  assert.ok(focus.interactCritter({ kind: 'critter', ref: 'crit:mine.geode', at: [44, 5, 0] }));
  assert.ok(world.S.notes.found['mine.geode']);
});
