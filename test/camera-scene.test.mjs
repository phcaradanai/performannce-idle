import { test, beforeEach } from 'node:test';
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

const {
  cam, P, Pc, screenToWorld, configure: configureCamera, setCameraPose,
  panByScreenDelta, zoomAtScreen, setOverview, updateCam, setCameraTarget, setCamInsets, WORLD,
} = await import('../public/js/cam.js');
const { siteAt, mineRail } = await import('../public/js/world.js');
// This suite captures the inherited dock and pre-rebuild Lab baseline.
const configure = (view, w, h, dpr, showcase, mirror, edge) =>
  configureCamera(view, w, h, dpr, showcase, mirror, edge, true);


beforeEach(() => {
  cam.inited = false;
  cam.userMoved = false;
  cam.overview = false;
  cam.followActive = false;
  cam.insT = cam.insB = 0;
  cam.shake = cam.sx = cam.sy = 0;
});

test('P and screenToWorld round-trip in side, showcase, top, and mirrored top views', () => {
  for (const [view, W, H, mirror, showcase] of [['side', 1200, 240, false], ['side', 1440, 820, false, true], ['top', 330, 800, false], ['top', 330, 800, true]]) {
    configure(view, W, H, 1, showcase, mirror, showcase ? 'showcase' : mirror ? 'right' : 'bottom');
    setCameraPose({ x: 37.5, z: -1.25, y: view === 'side' ? 1.5 : 0, zoom: 1.45, fx: 0.5 });
    for (const [wx, wz] of [[4, 0.6], [28.4, -3.2], [65, 1.8], [91.5, 0]]) {
      const [sx, sy] = Pc(wx, wz, 0);
      const [rx, rz] = screenToWorld(sx, sy, 0);
      assert.ok(Math.abs(rx - wx) < 1e-6, `${view} rx mismatch: ${rx} vs ${wx}`);
      assert.ok(Math.abs(rz - wz) < 1e-6, `${view} rz mismatch: ${rz} vs ${wz}`);
    }
  }
});

test('same-orientation dock resize keeps zoom, apparent scale, and look-at world point steady', () => {
  configure('side', 1200, 240, 1, false, false, 'bottom');
  setCameraPose({ x: 42.2, z: -0.4, y: 1.6, zoom: 1.85, fx: 0.5 });
  const before = { x: cam.x, z: cam.z, zoom: cam.zoom, ks: cam.ks };

  for (const [w, h] of [[700, 240], [330, 240], [1200, 380]]) {
    configure('side', w, h, 1, false, false, 'bottom');
    assert.equal(cam.x, before.x);
    assert.equal(cam.z, before.z);
    assert.equal(cam.zoom, before.zoom);
    assert.equal(cam.ks, before.ks);
  }

  // Once the user moved/followed, entering fullscreen and returning to dock keeps camera pose steady too
  cam.userMoved = true;
  configure('side', 1440, 900, 1, true, false, 'showcase');
  assert.equal(cam.x, before.x);
  assert.equal(cam.zoom, before.zoom);
  configure('side', 1200, 240, 1, false, false, 'bottom');
  assert.equal(cam.x, before.x);
  assert.equal(cam.zoom, before.zoom);
});

test('zoomAtScreen keeps cursor world point pinned immediately and during eased updates', () => {
  for (const [view, W, H, mirror] of [['side', 1100, 320, false], ['top', 360, 820, false], ['top', 360, 820, true]]) {
    configure(view, W, H, 1, false, mirror, mirror ? 'right' : 'bottom');
    setCameraPose({ x: 35, z: -0.5, y: view === 'side' ? 1.4 : 0, zoom: 1.1, fx: 0.5 });
    const sx = W * 0.68, sy = H * 0.42;
    const [wx, wz] = screenToWorld(sx, sy, 0);

    zoomAtScreen(sx, sy, 1.75, { immediate: true });
    const afterImmediate = Pc(wx, wz, 0);
    assert.ok(Math.hypot(afterImmediate[0] - sx, afterImmediate[1] - sy) < 0.02,
      `${view} immediate pin drift: ${afterImmediate[0] - sx}, ${afterImmediate[1] - sy}`);

    zoomAtScreen(sx, sy, 1.35, { immediate: false });
    for (let i = 0; i < 12; i++) {
      updateCam(0.016, false);
      const mid = Pc(wx, wz, 0);
      assert.ok(Math.hypot(mid[0] - sx, mid[1] - sy) < 0.05,
        `${view} eased pin drift at step ${i}: ${mid[0] - sx}, ${mid[1] - sy}`);
    }
  }
});

test('panByScreenDelta shifts projected world coordinates 1:1 in side and top views', () => {
  for (const [view, W, H, mirror] of [['side', 1000, 300, false], ['top', 340, 800, false], ['top', 340, 800, true]]) {
    configure(view, W, H, 1, false, mirror, mirror ? 'right' : 'bottom');
    setCameraPose({ x: 40, z: 0, y: view === 'side' ? 1.5 : 0, zoom: 1.5, fx: 0.5 });
    const before = Pc(42, 0.2, 0);
    const dx = 37, dy = -21;
    panByScreenDelta(dx, dy);
    const after = Pc(42, 0.2, 0);
    assert.ok(Math.abs((after[0] - before[0]) - dx) < 0.02, `${view} pan dx mismatch`);
    assert.ok(Math.abs((after[1] - before[1]) - dy) < 0.02, `${view} pan dy mismatch`);
  }
});

test('orientation switch preserves world look-at landmark and world anchors remain identical', () => {
  configure('side', 1200, 240, 1, false, false, 'bottom');
  const target = siteAt('mine');
  const railSide = { ...mineRail() };
  const wellSide = { ...siteAt('well') };
  setCameraPose({ x: target.x, z: target.z, y: 1.2, zoom: 1.8, fx: 0.5 });
  cam.followActive = true;

  configure('top', 330, 800, 1, false, false, 'left');
  assert.ok(Math.abs(cam.x - target.x) < 1e-6);
  assert.ok(Math.abs(cam.z - target.z) < 1e-6);
  assert.equal(cam.zoom, 1.8);
  assert.deepEqual(mineRail(), railSide);
  assert.deepEqual({ ...siteAt('well') }, wellSide);

  configure('side', 1200, 240, 1, false, false, 'bottom');
  assert.ok(Math.abs(cam.x - target.x) < 1e-6);
  assert.ok(Math.abs(cam.z - target.z) < 1e-6);
  assert.equal(cam.y, 1.2);
  assert.equal(cam.zoom, 1.8);
});

test('setOverview fits full kingdom road from castle to Rift inside viewport', () => {
  for (const [view, W, H] of [['side', 330, 240], ['side', 1200, 240], ['top', 330, 800]]) {
    configure(view, W, H, 1, false, false, view === 'top' ? 'left' : 'bottom');
    setOverview(true);
    const castle = Pc(4, 0.6, 0);
    const rift = Pc(96, 0, 0);
    if (view === 'side') {
      assert.ok(castle[0] >= -2 && castle[0] <= W + 2, `castle X out of overview: ${castle[0]} in ${W}`);
      assert.ok(rift[0] >= -2 && rift[0] <= W + 2, `rift X out of overview: ${rift[0]} in ${W}`);
    } else {
      assert.ok(castle[1] >= -4 && castle[1] <= H + 4, `castle Y out of top overview: ${castle[1]} in ${H}`);
      assert.ok(rift[1] >= -4 && rift[1] <= H + 4, `rift Y out of top overview: ${rift[1]} in ${H}`);
    }
  }
});

test('panning, zooming and following constrain the visible road footprint', () => {
  for (const [view, W, H, showcase, mirror] of [
    ['side', 1200, 240, false, false], ['side', 1440, 820, true, false],
    ['top', 330, 800, false, false], ['top', 330, 800, false, true],
  ]) {
    configure(view, W, H, 1, showcase, mirror);
    setCamInsets(64, 18);
    // Showcase is sheared: its far (top) row may pass the world's edge as far as the castle end needs to be seen whole
    // (cam.js LANDMARKS); every other edge, and every edge of the other views, holds
    const limits = () => {
      const corners = (showcase ? [[0, H], [W, 0], [W, H]] : [[0, 0], [0, H], [W, 0], [W, H]]).map(([x, y]) => screenToWorld(x, y)[0]);
      if (showcase) assert.ok(screenToWorld(0, 0)[0] >= WORLD.minX - 8, 'Showcase far row stays near the world');
      return [Math.min(...corners), Math.max(...corners)];
    };
    const inside = () => {
      const [left, right] = limits();
      assert.ok(left >= WORLD.minX - 1e-6, `${view} near edge: ${left}`);
      assert.ok(right <= WORLD.maxX + 1e-6, `${view} far edge: ${right}`);
    };
    setCameraPose({ x: 50, z: 0, y: 1.2, zoom: 2, fx: 0.62 });
    panByScreenDelta(-9999, 9999);
    inside();
    assert.ok(Math.abs(limits()[1] - WORLD.maxX) < 1e-6, 'the far edge stays reachable');
    zoomAtScreen(W * 0.92, H * 0.13, 0.82);
    for (let i = 0; i < 45; i++) { updateCam(1 / 60); inside(); }
    setCameraTarget(-20, 0, 1.2, 3.5, { fx: 0.3 });
    for (let i = 0; i < 60; i++) { updateCam(1 / 60); inside(); }
    assert.ok(Math.min(...[[0, 0], [0, H]].map(([x, y]) => screenToWorld(x, y)[0])) < WORLD.minX + 1, 'follow can reach the near edge');
  }
});

test('the dock road has balanced margins when the viewport exceeds its length', () => {
  configure('side', 1600, 230, 1, false, false, 'bottom');
  setCameraPose({ x: 46, z: 0, y: 1, zoom: 0.62, fx: 0.65 });
  panByScreenDelta(-900, 0);
  const [left] = screenToWorld(0, 0);
  const [right] = screenToWorld(cam.W, cam.H);
  assert.ok(Math.abs(WORLD.minX - left - (right - WORLD.maxX)) < 1e-6);
});

test('Showcase Overview and wheel zoom share a readable widest frame on every aspect ratio', () => {
  for (const [w, h] of [[1920, 720], [1600, 900], [700, 1000], [3200, 700]]) {
    configure('side', w, h, 1, true, false, 'showcase');
    zoomAtScreen(w / 2, h / 2, 0.001, { immediate: true });
    const widest = cam.zoom;
    assert.ok(cam.ks >= h / 36.001, `${w}×${h} shrinks the town into a strip`);
    setOverview(true);
    assert.equal(cam.zoom, widest);
    for (const [dx, dy] of [[-5000, -5000], [5000, 5000], [5000, -5000], [-5000, 5000]]) {
      panByScreenDelta(dx, dy);
      for (const [sx, sy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
        const [x, z] = screenToWorld(sx, sy);
        assert.ok(x >= WORLD.minX - 0.001 && x <= WORLD.maxX + 0.001);
        assert.ok(z * cam.depthF >= -14.001 && z * cam.depthF <= 22.001);
      }
    }
  }
});

test('resizing and switching into Showcase constrain both the shown and outstanding zoom', () => {
  configure('side', 1150, 280, 1, false, false, 'bottom');
  setCameraPose({ x: 28, z: -0.4, y: 2, zoom: 0.8 });
  cam.userMoved = true;
  zoomAtScreen(470, 150, 0.42);
  for (const [w, h] of [[740, 1000], [1890, 740], [840, 1120]]) {
    configure('side', w, h, 1, true, false, 'showcase');
    assert.ok(cam.ks >= h / 36.001);
    for (let i = 0; i < 3; i++) {
      zoomAtScreen(w * 0.51, h * 0.57, 1.23);
      for (let tick = 0; tick < 15; tick++) updateCam(1 / 60);
      zoomAtScreen(w * 0.51, h * 0.57, 0.3);
      for (let tick = 0; tick < 15; tick++) {
        updateCam(1 / 60);
        assert.ok(cam.ks >= h / 36.001);
      }
    }
  }
});

test('resizing after Showcase Overview keeps the chosen view when it still fits', () => {
  configure('side', 1600, 900, 1, true, false, 'showcase');
  setCameraPose({ x: 45, z: 1.81, y: 2.8, zoom: 2.2 });
  panByScreenDelta(0, 0);
  setOverview(true);
  const before = { x: cam.x, z: cam.z, y: cam.y, zoom: cam.zoom };
  configure('side', 1200, 675, 1, true, false, 'showcase');
  assert.deepEqual({ x: cam.x, z: cam.z, y: cam.y, zoom: cam.zoom }, before);
  configure('top', 330, 720, 1, false, false, 'left');
  configure('side', 1200, 675, 1, true, false, 'showcase');
  assert.deepEqual({ x: cam.x, z: cam.z, y: cam.y, zoom: cam.zoom }, before);
});
