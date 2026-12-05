import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../public/js/cam.js';
import { groundToView, frameLimits, landSpan, overviewBounds } from '../public/js/perspective.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} ≠ ${b}`);

for (const [w, h] of [[1440, 900], [900, 900], [720, 1000], [2560, 720]]) {
  test(`${w}×${h}: district, inverse projection, pan and whole-world Overview`, () => {
    C.cam.inited = C.cam.userMoved = C.cam.overview = false;
    C.configure('side', w, h, 1, true, false, 'showcase');
    assert.equal(C.cam.perspective, true);
    const [mx, my] = C.Pc(26, 0);
    assert.ok(mx > w * 0.23 && mx < w * 0.8 && my > h * 0.2 && my < h * 0.8);
    const road = C.Pc(36, 0);
    assert.ok(road[0] > mx && road[1] > my + C.cam.ks * 1);   // the street runs east and toward the viewer (a low, front-biased camera drops it gently)
    for (const point of [[5, -4.6], [26, 2], [96, 0]]) {
      const inverse = C.screenToWorld(...C.Pc(...point, 1.8), 1.8);
      close(inverse[0], point[0]); close(inverse[1], point[1]);
    }
    for (const [dx, dy] of [[10000, 10000], [-10000, -10000]]) {
      C.panByScreenDelta(dx, dy);
      for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) {
        const [u, v] = groundToView(...C.screenToWorld(x, y));
        assert.ok(u >= frameLimits.left - 1e-5 && u <= frameLimits.right + 1e-5);
        assert.ok(v >= frameLimits.top - 1e-5 && v <= frameLimits.bottom + 1e-5);
      }
    }
    // Hard pan applied along the display axes, as a drag does, with the
    // vertical starting point chosen for the castle and pond together.
    C.setCameraPose({ ...C.startingPose(), x: 5, z: 0, y: 4 });
    C.panByScreenDelta(1e5, 0);
    for (const p of [[-0.6, 0, 0], [8.4, 0.6, 0], [4.4, 5.6, 14], [2.2, -6, 0], [8.5, -3.2, 0]]) {
      const [x, y] = C.Pc(...p);
      assert.ok(x > 10 && x < w - 10 && y > 10 && y < h - 10, `west edge cropped: ${p}`);
    }
    C.zoomAtScreen(w / 2, h / 2, 0.001, { immediate: true });
    close(C.cam.zoom, C.minZoom());
    C.setOverview(true);
    // the rebuilt town is finished land 192 × 128 projected units wide. Windows up to that shape show the whole kingdom at
    // Overview; a stranger window stops at the land's edge instead (it never shows an unfinished border), so only the road
    // corridor is required there.
    const fits = w / (C.cam.ks) <= landSpan.w + 1e-6 && h / (C.cam.ks) <= landSpan.h + 1e-6;
    assert.ok(fits, `Overview looks wider than the land: ${w / C.cam.ks} × ${h / C.cam.ks}`);
    // a window shows the whole kingdom when the land-height limit does not force it closer than the Overview scale
    const whole = w / C.cam.ks >= overviewBounds.right - overviewBounds.left - 1e-6;
    for (const p of whole ? [[-2, 0.6, 16], [5, -6.2, 0], [97, 0, 0], [69, 0, 11]] : [[26, 0, 0], [46, 0, 0], [66, 0, 0]]) {
      const [x, y] = C.Pc(...p);
      assert.ok(x >= 0 && x <= w && y >= 0 && y <= h, `landmark outside overview: ${p}`);
    }
  });
}

test('wheel zoom pins the ground point between frames', () => {
  C.configure('side', 1440, 900, 1, true, false, 'showcase');
  C.setCameraPose({ ...C.startingPose(), x: 42, z: 0 });
  const cursor = [495, 320], ground = C.screenToWorld(...cursor);
  C.zoomAtScreen(...cursor, 1.2);
  for (let i = 0; i < 90; i++) {
    C.updateCam(1 / 60);
    const [x, y] = C.Pc(...ground);
    close(x, cursor[0]); close(y, cursor[1]);
  }
});

test('entering fullscreen frames the town and returning restores a panned dock', () => {
  C.cam.inited = C.cam.overview = C.cam.followActive = C.cam.userMoved = false;
  C.configure('side', 1200, 240, 1);
  C.panByScreenDelta(-150, 23);
  const before = [C.cam.x, C.cam.z, C.cam.y, C.cam.zoom];
  C.configure('side', 1440, 900, 1, true, false, 'showcase');
  close(C.cam.x, 25);
  C.panByScreenDelta(-240, 35);
  C.configure('side', 1200, 240, 1);
  assert.deepEqual([C.cam.x, C.cam.z, C.cam.y, C.cam.zoom], before);
});
