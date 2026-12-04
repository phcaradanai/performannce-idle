// The pre-rebuild Showcase comparison can pan far enough toward the castle end to see the whole castle and the duck pond together,
// from the widest zoom to the closest (cam.js clampPose, LANDMARKS).
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.Path2D = globalThis.Path2D || class Path2D { constructor() {} };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {} };
globalThis.document = globalThis.document || {
  documentElement: { lang: 'en', style: { setProperty: () => {} } },
  body: { classList: { toggle: () => {} } },
  querySelectorAll: () => [], getElementById: () => null, createElement: () => ({ getContext: () => null }),
};
const C = await import('../public/js/cam.js');
const { cam, LANDMARKS } = C;

function landmarkBox() {
  const c = LANDMARKS.castle, p = LANDMARKS.pond;
  const pts = [[c.x0, c.z, 0], [c.x1, c.z, 0], [c.x0, c.z, c.top], [c.x1, c.z, c.top],
    [p.x0, p.z0, 0], [p.x1, p.z0, 0], [p.x0, p.z1, 0], [p.x1, p.z1, 0]].map(([x, z, y]) => C.Pc(x, z, y));
  return { x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])), y0: Math.min(...pts.map((q) => q[1])), y1: Math.max(...pts.map((q) => q[1])) };
}
// pan as a player would: hard toward the castle, then up or down until the pair is in frame (or the pan runs out)
function panToCastleEnd(W, H) {
  for (let i = 0; i < 40; i++) C.panByScreenDelta(600, 0);
  for (let i = 0; i < 60; i++) C.panByScreenDelta(0, -40);
  for (let i = 0; i < 240; i++) {
    C.panByScreenDelta(0, 12); C.panByScreenDelta(4000, 0);
    const b = landmarkBox();
    if (b.x0 >= 0 && b.x1 <= W && b.y0 >= 0 && b.y1 <= H) return b;
  }
  return null;
}

for (const [W, H, name] of [[1440, 820, 'Showcase'], [1280, 720, 'Showcase 720p'], [1920, 1080, 'fullscreen 1080p'], [2560, 1440, 'fullscreen 1440p']]) {
  test(`${name}: castle and pond reachable together from just above the widest zoom to the closest`, () => {
    cam.inited = false; cam.userMoved = false; cam.overview = false; cam.followActive = false;
    C.configure('side', W, H, 1, true, false, 'showcase', true);
    const lo = C.minZoom(), hi = C.maxZoom();
    for (const zoom of [lo * 1.12, (lo + hi) / 2, Math.max(lo * 1.12, 2.4), hi]) {
      C.setCameraPose({ x: 30, z: -1, y: 2.8, zoom, fx: 0.5 });
      const tall = landmarkBox(), need = tall.y1 - tall.y0;
      if (need > H || tall.x1 - tall.x0 > W) continue;   // closer than the pair can fit in this frame: the castle check below covers it
      const b = panToCastleEnd(W, H);
      assert.ok(b, `${W}x${H} at zoom ${zoom.toFixed(2)}: castle and pond never fit together (${JSON.stringify(landmarkBox())})`);
    }
    // at the closest zoom the castle itself can be brought to the middle of the frame
    C.setCameraPose({ x: 30, z: -1, y: 2.8, zoom: hi, fx: 0.5 });
    for (let i = 0; i < 40; i++) C.panByScreenDelta(600, 0);
    const c = C.Pc((LANDMARKS.castle.x0 + LANDMARKS.castle.x1) / 2, LANDMARKS.castle.z, 0);
    assert.ok(c[0] > 0 && c[0] < W * 0.6, `castle centre at ${c[0].toFixed(0)} px`);
  });
}

test('the widest Showcase frame keeps the world edge on every row (the authored framing)', () => {
  cam.inited = false; cam.userMoved = false; cam.overview = false; cam.followActive = false;
  C.configure('side', 1440, 820, 1, true, false, 'showcase', true);
  C.setCameraPose({ x: 30, z: -1, y: 2.8, zoom: C.minZoom(), fx: 0.5 });
  for (let i = 0; i < 40; i++) C.panByScreenDelta(600, 0);
  for (const sy of [0, 820]) assert.ok(C.screenToWorld(0, sy)[0] >= C.WORLD.minX - 0.001);
});
