// The mine yard (world.js mineYard / yardFor, layout.js yardClash): one compact loop of rail, tipple and stockpile
// around the mine, clear of the road, the gate, the Bell Tower and every other structure, wherever the mine is put.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.Path2D = globalThis.Path2D || class Path2D { constructor() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {} };
globalThis.document = globalThis.document || {
  documentElement: { lang: 'en', style: { setProperty: () => {} } },
  body: { classList: { toggle: () => {} } },
  querySelectorAll: () => [],
  getElementById: () => null,
  createElement: () => ({ getContext: () => null }),
};

const W = await import('../public/js/world.js');
const L = await import('../public/js/layout.js');
const Rail = await import('../public/js/perspective-mine.js');
const Town = await import('../public/js/town.js');
const { S, live, init, mineYard, siteAt, GATE_X, updateCarts, cartCap } = W;
init();
S.proj = { ...(S.proj || {}), bell: 1 };   // the Bell Tower stands at its spot near the mine
L.ensureLayout();
const BELL = W.projSpot(W.projDef('bell'));

function placeMine(x, z) { S.layout.pos['site:mine'] = { x, z }; S.layout.v = (S.layout.v || 0) + 1; L.bumpLayout?.(); }
function yardSound(y) {
  for (const [x, z] of [...y.pts, y.tipple, [y.pile.x, y.pile.z]]) {
    if (Math.abs(z - L.roadOffset(x)) < 0.95) return `on the road at ${x.toFixed(2)},${z.toFixed(2)}`;
    if (x > GATE_X - 1.2) return `at the gate at ${x.toFixed(2)}`;
    if (Math.hypot(x - BELL.x, (z - BELL.z) * 1.15) < 1.45) return `in the Bell Tower at ${x.toFixed(2)},${z.toFixed(2)}`;
  }
  return null;
}

test('the default mine yard is a compact loop beside the mine, clear of everything', () => {
  delete S.layout.pos['site:mine'];
  const y = mineYard(), m = siteAt('mine');
  assert.equal(y.clear, true, 'default yard should be clear');
  assert.equal(yardSound(y), null);
  assert.ok(y.box.x1 - y.box.x0 < 7.5 && y.box.z1 - y.box.z0 < 4.5, 'yard stays compact');
  assert.ok(Math.hypot(y.mouth[0] - m.x, y.mouth[1] - m.z) < 0.5, 'the loop starts at the mine mouth');
  assert.deepEqual(siteAt('stonepile'), y.pile, 'the stockpile is the yard\'s');
});

test('the mine home is a placement Arrange accepts, and its hill stands clear of the back lane and the lamp beside it', () => {
  // The hill reaches about 3.4 units behind its anchor. Set further back than this home it sits on the back lane, swallows the lamp at
  // (42.4, 9) and meets the cottage-heights stairs; nearer the gatehouse the gate's parapet lies across the rail loop (Art Bible, Mine–Gate).
  delete S.layout.pos['site:mine'];
  const m = siteAt('mine'), y = mineYard();
  assert.equal(L.evaluatePlacement('site:mine', m.x, m.z, { snap: false }).valid, true, 'the default home is a placement Arrange would accept');
  assert.ok(m.x < GATE_X - 2, 'the mine stays on the village side of the gate, a gatehouse apart from it');
  const lane = Town.ROUTES.find((r) => r.id === 'back-lane'), spine = Town.sampleRoute(lane, W.roadZ);
  const lamp = Town.PROPS.find((p) => p.kind === 'lamp' && Math.abs(p.x - 42.4) < 1.5);
  assert.ok(lamp, 'the lamp beside the back lane (x 42.4) is where this test expects it; if it moved, point the check at its new place');
  let gap = Infinity, lampGap = Infinity;
  for (const h of Rail.MINE_HILL_FOOT) {
    for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2; gap = Math.min(gap, Town.distToLine(m.x + h.cx + Math.cos(a) * h.rx, m.z + h.cz + Math.sin(a) * h.rz, spine) - lane.w / 2); }
    lampGap = Math.min(lampGap, (Math.hypot((lamp.x - m.x - h.cx) / h.rx, (lamp.z - m.z - h.cz) / h.rz) - 1) * Math.min(h.rx, h.rz));
  }
  assert.ok(gap >= 0.1, `the hill's rear edge lies ${gap.toFixed(2)} from the back lane's edge; it needs at least 0.1 (the lane runs behind the hill, never into it)`);
  assert.ok(lampGap >= 0.1, `the lamp stands ${lampGap.toFixed(2)} from the hill's footprint; it needs at least 0.1 so the hill does not hide it`);
  assert.ok(y.box.z0 >= 3.5, `the loop's near edge lies ${y.box.z0.toFixed(2)} behind the street; it keeps clear of the gate plaza`);
});

test('both cart axles follow the rail curves at the actual painted wheel gauge', () => {
  delete S.layout.pos['site:mine'];
  const yard = mineYard();
  const side = (direction, i) => {
    const steps = 360, u = i / steps;
    const [x, z] = yard.at(u);
    const a = yard.at(u - 1 / steps), b = yard.at(u + 1 / steps);
    const dx = b[0] - a[0], dz = b[1] - a[1], norm = Math.hypot(dx, dz);
    const offset = direction * Rail.MINE_GAUGE / 2;
    return [x - dz / norm * offset, z + dx / norm * offset];
  };
  const rails = [-1, 1].map(direction => Array.from({ length: 360 }, (_, i) => side(direction, i)));
  for (let i = 0; i < 80; i++) {
    const axles = Rail.oreCartAxles(yard, yard.perim * i / 80);
    assert.equal(axles.length, 2);
    for (const { x, z, ux, uz } of axles) for (const [j, direction] of [-1, 1].entries()) {
      const wx = x - uz * direction * Rail.MINE_GAUGE / 2, wz = z + ux * direction * Rail.MINE_GAUGE / 2;
      const error = Math.min(...rails[j].map(([rx, rz]) => Math.hypot(wx - rx, wz - rz)));
      assert.ok(error < 0.025, `wheel is ${error.toFixed(3)} units from its rail`);
    }
  }
});

test('every mine drop Arrange accepts has a sound yard, next to the Bell Tower included', () => {
  let accepted = 0;
  for (let x = 12; x <= 44; x += 0.75) for (let z = -5; z <= 5.8; z += 0.5) {
    const ev = L.evaluatePlacement('site:mine', x, z, { snap: false });
    if (!ev.valid) continue;
    accepted++;
    placeMine(ev.x, ev.z);
    const y = mineYard();
    assert.equal(y.clear, true, `yard for mine at ${ev.x},${ev.z} is not clear`);
    assert.equal(yardSound(y), null, `mine at ${ev.x},${ev.z}: ${yardSound(y)}`);
  }
  assert.ok(accepted > 20, `only ${accepted} spots accepted`);
  // right beside the Bell Tower: either Arrange refuses the drop or the yard swings clear of it
  for (const [dx, dz] of [[-3.2, 0], [-2.6, -0.4], [3.0, 0]]) {
    const ev = L.evaluatePlacement('site:mine', BELL.x + dx, BELL.z + dz, { snap: false });
    if (!ev.valid) continue;
    placeMine(ev.x, ev.z);
    assert.equal(yardSound(mineYard()), null);
  }
  delete S.layout.pos['site:mine'];
});

test('a loaded layout with the mine where no yard fits draws it at the nearest spot that does, save untouched', () => {
  let squeezed = 0, home = 0;
  for (let x = 12; x <= 44; x += 0.5) for (let z = -5; z <= 5.8; z += 0.5) {
    delete S.layout.pos['site:mine'];
    const ev = L.evaluatePlacement('site:mine', x, z, { snap: false });
    if (ev.valid || ev.reason !== 'mine_rail') continue;   // only spots the old straight-rail rule would have let a save keep
    squeezed++;
    placeMine(ev.x, ev.z);
    const m = siteAt('mine'), y = mineYard();
    assert.equal(y.clear, true, `no clear yard near a mine saved at ${ev.x},${ev.z}`);
    assert.equal(yardSound(y), null, `mine saved at ${ev.x},${ev.z}: ${yardSound(y)}`);
    const moved = Math.hypot(m.x - ev.x, m.z - ev.z);
    if (moved > 6.5) home++;
    assert.deepEqual(S.layout.pos['site:mine'], { x: ev.x, z: ev.z }, 'the save keeps the spot the player chose');
  }
  assert.ok(squeezed > 0);
  console.log(`  ${squeezed} squeezed spots; ${home} fell back to the home spot`);
  delete S.layout.pos['site:mine'];
});

for (const spot of [null, [19, 5], [30, 4.5], [40, -3]]) test(`carts stay on the loop, spaced, and busier storage means more and quicker carts (${spot ? spot.join(', ') : 'home'})`, () => {
  if (spot) placeMine(...spot); else delete S.layout.pos['site:mine'];
  const y = mineYard();
  const run = (disk, secs) => { for (let t = 0; t < secs; t += 1 / 30) updateCarts(1 / 30, disk); };
  const lap = (disk) => {
    live.carts.length = 0;
    run(disk, 40);
    const n = live.carts.length, sp = live.carts[0].speed;
    for (const c of live.carts) {
      const d = Math.min(...y.pts.map((p) => Math.hypot(p[0] - c.x, p[1] - c.z)));
      assert.ok(d < 0.25, `cart off the rail by ${d}`);
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = live.carts[i].s, b = live.carts[j].s, g = Math.min(Math.abs(a - b), y.perim - Math.abs(a - b));
      assert.ok(g >= 1.55, `carts ${g.toFixed(2)} apart`);
    }
    return { n, sp };
  };
  const lo = lap(0.05), md = lap(0.45), hi = lap(0.9);
  assert.equal(lo.n, 1);
  assert.ok(md.n >= 2 && hi.n >= md.n, `cart counts ${lo.n}/${md.n}/${hi.n}`);
  assert.equal(hi.n, cartCap(y.perim), `the loop (${y.perim.toFixed(2)} long) runs every cart it can hold at full load`);
  assert.ok(lo.sp < md.sp && md.sp < hi.sp);
  console.log(`  loop ${y.perim.toFixed(2)}: carts ${lo.n}/${md.n}/${hi.n}`);
  live.carts.length = 0;
  delete S.layout.pos['site:mine'];
});
