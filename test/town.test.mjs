// Lantern Vale's blueprint (public/js/town.js) is data. These checks keep it a connected, reachable plan: every lane ends
// on something it serves, nothing is stood on the player's own buildings or on the kingdom road, every district can be
// panned to, and the harbour, bridges and plazas sit where they claim to.
import test from 'node:test';
import assert from 'node:assert/strict';
const nodeAssert = assert;
import * as T from '../public/js/town.js';
import { groundToView, frameLimits, overviewBounds, seaCeiling } from '../public/js/perspective.js';
import { concertCourt } from '../public/js/perspective.js';

const roadZ = (x) => 0.35 * Math.sin(x * 0.07) - 0.1;      // the road wanders; the plan is built to follow whatever it does
const road = Array.from({ length: 60 }, (_, i) => [4 + i * 1.55, roadZ(4 + i * 1.55)]);
const lines = T.ROUTES.map((r) => ({ r, pts: T.sampleRoute(r, roadZ, 5) }));

test('every route ends on a street, a yard, the road or a stream bank', () => {
  const near = (p, except) => {
    if (T.distToLine(p[0], p[1], road) < 1.7) return true;
    if (T.inYard(p[0], p[1], 0.9)) return true;
    return lines.some((l) => l.r !== except && T.distToLine(p[0], p[1], l.pts) < l.r.w / 2 + 0.9);
  };
  const bad = [];
  for (const { r, pts } of lines) {
    const ends = [pts[0], pts.at(-1)].map((p) => T.resolvePoint(p, roadZ));
    // a dead end is allowed only where the route is a path (a trail that stops at a gate, a stile or a view)
    const open = ends.filter((p) => !near(p, r));
    if (!(open.length === 0 || (r.cls === 'path' && open.length <= 1))) bad.push(`${r.id} ends in the open at ${open.map((p) => p.map((n) => n.toFixed(1)))}`);
  }
  assert.deepEqual(bad, []);
});

test('homes and works keep clear of the player\'s buildings and the kingdom road band', () => {
  for (const h of T.HOMES) {
    assert.ok(Math.abs(h.z) > 6.6 || h.x < 3 || h.x > 97, `${h.id} stands in the road band`);
    for (const [name, x, z, rad] of T.CANON) {
      const d = Math.hypot(h.x - x, (h.z - z) * 1.1);
      assert.ok(d > rad + 1.1, `${h.id} stands on the ${name} at (${x}, ${z})`);
    }
    if (h.t) assert.ok(T.inPoly(h.x, h.z, T.TERRACES.find((t) => t.id === h.t).pts), `${h.id} is not on terrace ${h.t}`);
  }
});

test('hedges, fences and walls stay off the lanes except where they cross at a gap', () => {
  const bad = [];
  const assert = { ok: (c, m) => { if (!c) bad.push(m); } };
  for (const line of T.LINES) {
    for (let i = 0; i < line.pts.length - 1; i++) {
      const [a, b] = [line.pts[i], line.pts[i + 1]];
      for (let s = 0.15; s < 0.9; s += 0.15) {
        const x = a[0] + (b[0] - a[0]) * s, z = a[1] + (b[1] - a[1]) * s;
        for (const l of lines) assert.ok(T.distToLine(x, z, l.pts) > l.r.w / 2 + 0.2, `${line.id} runs onto ${l.r.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
        assert.ok(T.distToLine(x, z, road) > 1.7 || x < 3 || x > 97, `${line.id} touches the kingdom road`);
      }
    }
  }
  nodeAssert.deepEqual([...new Set(bad)], []);
});

test('every district can be reached: it projects inside the camera\'s pan envelope', () => {
  for (const d of T.DISTRICTS) {
    for (const [x, z] of [[d.x0, d.z0], [d.x1, d.z0], [d.x1, d.z1], [d.x0, d.z1]]) {
      const [u, v] = groundToView(x, z);
      assert.ok(u >= frameLimits.left && u <= frameLimits.right && v >= frameLimits.top && v <= frameLimits.bottom, `${d.id} corner (${x}, ${z}) is outside the pan envelope`);
    }
  }
  // the camera's named views too, and the overview holds the kingdom's core
  for (const [name, p] of Object.entries(T.VIEWS)) {
    const [u, v] = groundToView(p.x, p.z);
    assert.ok(u >= frameLimits.left && u <= frameLimits.right && v >= frameLimits.top && v <= frameLimits.bottom, `view ${name} is outside the pan envelope`);
  }
  for (const [x, z] of [[4, 0], [96, 0], [25, -3.6], [46.5, 0.5]]) {
    const [u, v] = groundToView(x, z);
    assert.ok(u >= overviewBounds.left && u <= overviewBounds.right && v >= overviewBounds.top && v <= overviewBounds.bottom, `(${x}, ${z}) is outside the overview`);
  }
});

test('the sea ceiling keeps the town on screen without hiding any district, view or the harbour', () => {
  // the camera's centre may pass the front shore by a few units (seaCeiling) but not drift into open water
  for (const [name, p] of Object.entries(T.VIEWS)) {
    const [u, v] = groundToView(p.x, p.z);
    assert.ok(v <= seaCeiling(u), `view ${name} lies beyond the sea ceiling (v ${v.toFixed(1)} > ${seaCeiling(u).toFixed(1)})`);
  }
  for (const d of T.DISTRICTS) for (const [x, z] of [[d.x0, d.z0], [d.x1, d.z0], [d.x1, d.z1], [d.x0, d.z1]]) {
    const [u, v] = groundToView(x, z);
    assert.ok(v <= seaCeiling(u), `${d.id} corner (${x}, ${z}) lies beyond the sea ceiling`);
  }
  for (const pier of T.PIERS) for (const [x, z] of [pier.a, pier.b]) {
    const [u, v] = groundToView(x, z);
    assert.ok(v <= seaCeiling(u, 9), `pier ${pier.id} end (${x}, ${z}) cannot be framed with land beside it`);
  }
  // and it actually bites: a point far out in the water is past the ceiling
  const [uf, vf] = groundToView(30, -60);
  assert.ok(vf > seaCeiling(uf), 'open water far past the shore is still reachable');
});

test('Arrange keeps its room: the village band holds no derived trees, cottages, fields or lakes, and only landmark scenery', () => {
  // Arrange lets the player place buildings and props inside x 4.2–90, z −6.2…6.4 (layout.js evaluatePlacement). The vale may paint lanes and yards
  // across it, but its solid scenery stays out, except what belongs to a landmark that already stands there (the court wall, the Rift's walls and
  // stones, the market crates); small props also step aside from the player's placements at draw time (town-dress.js).
  const inBand = (x, z) => x >= 4.2 && x <= 90 && z >= -6.2 && z <= 6.4;
  assert.deepEqual(T.planTrees(roadZ).filter((t) => inBand(t.x, t.z)).map((t) => [t.x, t.z]), [], 'a planned tree stands in the village band');
  assert.deepEqual(T.HOMES.filter((h) => inBand(h.x, h.z)).map((h) => h.id), [], 'a cottage stands in the village band');
  assert.deepEqual(T.FIELDS.filter((f) => inBand(f.x, f.z) || inBand(f.x - f.w / 2, f.z) || inBand(f.x + f.w / 2, f.z)).map((f) => f.id), [], 'a field lies in the village band');
  assert.deepEqual(T.LAKES.filter((l) => inBand(l.x, l.z)).map((l) => l.id), [], 'a lake lies in the village band');
  const landmarkLines = new Set(['court-wall', 'rift-wall-a', 'rift-wall-b']);
  assert.deepEqual(T.LINES.filter((l) => !landmarkLines.has(l.id) && l.pts.some(([x, z]) => inBand(x, z))).map((l) => l.id), [], 'a hedge, fence or wall crosses the village band');
  const landmarkProps = (p) => (p.kind === 'crates' && Math.abs(p.x - 35.2) < 0.5) || (p.kind === 'crates' && Math.abs(p.x - 20.2) < 0.5) || (p.kind === 'stones' && p.x > 80);
  assert.deepEqual(T.PROPS.filter((p) => inBand(p.x, p.z) && !landmarkProps(p)).map((p) => `${p.kind}@${p.x},${p.z}`), [], 'a prop stands in the village band');
});

test('bridges carry a lane or the road over a stream', () => {
  for (const b of T.BRIDGES) {
    const s = T.STREAMS.map((st) => T.distToLine(b.x, b.z, T.sampleRoute(st, roadZ, 6)));
    assert.ok(Math.min(...s) < 1.4, `${b.id} is not over a stream (${Math.min(...s).toFixed(2)} away)`);
    // the deck runs across the stream (along the route it carries), so its length must exceed the stream's width
    assert.ok(b.len > Math.max(...T.STREAMS.map((st) => st.w)) + 1, `${b.id} is too short for its stream`);
  }
});

test('the main bridge follows the painted road through its deck for every road style', () => {
  const styles = [
    () => 0,
    (x) => 0.55 * Math.sin(x * 0.085),
    (x) => 0.85 * Math.sin(x * 0.065) + 0.25 * Math.cos(x * 0.14),
  ];
  for (const route of styles) {
    const b = T.bridgeSpans(route).find(span => span.road);
    assert.ok(Math.abs(b.z - route(b.x)) < 1e-6);
    for (const dx of [-1.2, 1.2]) {
      const sideways = (route(b.x + dx) - b.z) * Math.cos(b.ang) - dx * Math.sin(b.ang);
      assert.ok(Math.abs(sideways) < 0.04, 'road centre drifts at bridge approach');
    }
  }
});

test('terraces and homes agree about height; the stairs stand on a terrace front', () => {
  for (const st of T.STAIRS) assert.ok(T.TERRACES.some((t) => T.inPoly(st.x, st.z + 1.2, t.pts)), `stairs at (${st.x}, ${st.z}) lead nowhere`);
  for (const h of T.HOMES) assert.equal(T.heightAt(h.x, h.z) > 0, Boolean(h.t), `${h.id} height and terrace disagree`);
});

test('the west ring reaches the raised castle walk through stairs on its route', () => {
  const ring = lines.find(l => l.r.id === 'west-ring').pts;
  const entry = T.STAIRS.find(stair =>
    T.terraceAt(stair.x, stair.z + 1.2)?.id === 'castle-gardens' &&
    T.distToLine(stair.x, stair.z, ring) <= 0.4);
  assert.ok(entry, 'the west ring meets the terrace wall without an entrance');
});

test('the concert court stays open: nothing is stood in the stage footprint', () => {
  const bad = [];
  const assert = { ok: (c, m) => { if (!c) bad.push(m); } };
  for (const p of T.PROPS) assert.ok(Math.hypot(p.x - concertCourt.x, (p.z - concertCourt.z) * 1.6) > 4.4, `${p.kind} at (${p.x}, ${p.z}) is on the concert court`);
  const green = T.YARDS.find((y) => y.id === 'lantern-green');
  const inGreen = (x, z, pad) => ((x - green.x) / (green.rx + pad)) ** 2 + ((z - green.z) / (green.rz + pad)) ** 2 < 1;
  for (const h of T.HOMES) assert.ok(!inGreen(h.x, h.z, 1.0), `${h.id} stands on the concert green`);
  for (const f of T.FIELDS) for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]]) assert.ok(!inGreen(f.x + dx * f.w / 2, f.z + dz * f.d / 2, 0.2), `${f.id} reaches the concert green`);
  assert.ok(T.YARDS.some((y) => y.id === 'lantern-green' && Math.hypot(y.x - concertCourt.x, y.z - concertCourt.z) < 1), 'the lantern green is the concert court');
  nodeAssert.deepEqual(bad, []);
});

test('the harbour: piers start on the shore and run into water; boats float', () => {
  for (const pier of T.PIERS) {
    const landing = T.pierPoint(pier, 0);
    assert.ok(!T.overWater(landing.x, landing.z) && landing.y === 0, `${pier.id} does not start flush with the bank`);
    assert.ok(lines.some(({ pts }) => T.distToLine(landing.x, landing.z, pts) < 0.05), `${pier.id} has no path to the landing`);
    for (const side of [-1, 1]) {
      const pile = T.pierPoint(pier, 1, side * pier.w / 2);
      assert.ok(T.overWater(pile.x, pile.z) && pile.y === pier.h, `${pier.id} does not have a level end over water`);
    }
  }
  for (const b of T.BOATS) for (const t of [-1, 0, 1]) {
    assert.ok(T.overWater(b.x + (b.dx || 0) * t, b.z + (b.dz || 0) * t), `${b.id} is aground`);
  }
  // On the southwestern bend the painted lake reaches beyond its nominal ellipse.
  assert.ok(T.inLake(47.0068, -24.4829), 'the painted inlet must reserve the submerged tree site');
});

test('the plan\'s trees are deterministic, clear of lanes, water and plazas', () => {
  T.setProvince('vale');
  const a = T.planTrees(roadZ), b = T.planTrees(roadZ);
  assert.equal(a, b, 'cached');
  assert.ok(a.length > 150, 'the vale is wooded');
  for (const t of a) {
    assert.ok(!T.inLake(t.x, t.z, 0), 'tree in a lake');
    assert.ok(!T.inYard(t.x, t.z, 0), 'tree in a plaza');
    for (const l of lines) assert.ok(T.distToLine(t.x, t.z, l.pts) > l.r.w / 2 + 0.2, `tree on ${l.r.id}`);
    assert.ok(Math.abs(t.z) > 6.4 || t.x < 3 || t.x > 97, 'tree in the road band');
  }
  // other provinces keep the lowland only: no raised ground, nothing behind the road
  T.setProvince('coast');
  for (const t of T.planTrees(roadZ)) assert.ok(t.z < 7 && t.y === 0, 'coast tree off the lowland');
  assert.equal(T.terraceAt(30, 15), null);
  T.setProvince('vale');
  assert.ok(T.terraceAt(30, 15), 'the vale has its terraces back');
});

test('footpaths and lanes run between the fields, not through them', () => {
  const bad = [];
  for (const { r, pts } of lines) {
    pts.forEach(([x, z], i) => {
      if (i === 0 || i === pts.length - 1) return;
      for (const f of T.FIELDS) {
        if (f.kind === 'orchard') continue;     // a lane through the orchard rows is how pickers get in
        const c = Math.cos(-f.rot), s = Math.sin(-f.rot), dx = x - f.x, dz = z - f.z;
        const lx = dx * c - dz * s, lz = dx * s + dz * c;
        if (Math.abs(lx) < f.w / 2 - 0.1 && Math.abs(lz) < f.d / 2 - 0.1) bad.push(`${r.id} crosses ${f.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    });
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('lanes and fields leave the cottages standing clear', () => {
  const bad = [];
  for (const { r, pts } of lines) for (const [x, z] of pts) for (const h of T.HOMES) {
    if (Math.abs(x - h.x) < 1.5 && Math.abs(z - h.z) < 1.15) bad.push(`${r.id} runs through ${h.id}`);
  }
  for (const f of T.FIELDS) for (const h of T.HOMES) {
    if (f.kind === 'orchard') continue;        // the orchard farmhouses stand among their own trees
    if (Math.abs(f.x - h.x) < f.w / 2 + 1.3 && Math.abs(f.z - h.z) < f.d / 2 + 1.0) bad.push(`${f.id} overlaps ${h.id}`);
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('wherever a lane or the road meets a brook there is a bridge', () => {
  const bad = [];
  const brooks = T.STREAMS.map((s) => T.sampleRoute(s, roadZ, 6));
  const spans = [...lines.map(({ r, pts }) => [r.id, pts]), ['kingdom-road', road]];
  for (const [id, pts] of spans) {
    for (let i = 0; i < pts.length - 1; i++) for (const b of brooks) for (let j = 0; j < b.length - 1; j++) {
      const [p, q, r, s] = [pts[i], pts[i + 1], b[j], b[j + 1]];
      const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
      if (Math.abs(d) < 1e-9) continue;
      const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d, u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t;
      if (!T.BRIDGES.some((bg) => Math.hypot(bg.x - x, bg.z - z) < bg.len / 2 + 0.4)) bad.push(`${id} wades the brook at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('raised ground never buries a lake, and the critters\' meadows stay free of trees', () => {
  const bad = [];
  for (const l of T.LAKES) for (const t of T.TERRACES) for (let a = 0; a < 6.28; a += 0.2) {
    for (const r of [0.5, 0.9]) if (T.inPoly(l.x + Math.cos(a) * l.rx * r, l.z + Math.sin(a) * l.rz * r, t.pts)) bad.push(`${t.id} covers the ${l.id}`);
  }
  T.setProvince('vale');
  for (const tr of T.planTrees(roadZ)) for (const c of T.CLEARINGS) if (Math.hypot(tr.x - c.x, (tr.z - c.z) * 1.2) < c.r) bad.push(`a tree stands in the clearing at ${c.x}, ${c.z}`);
  for (const h of T.HOMES) if (T.inLake(h.x, h.z, -1.2)) bad.push(`${h.id} stands in a lake`);
  assert.deepEqual([...new Set(bad)], []);
});
