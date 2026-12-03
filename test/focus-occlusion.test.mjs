import test from 'node:test';
import assert from 'node:assert/strict';
import { coveredPixels, revealOpacity } from '../public/js/focus-occlusion.js';

const rgba = (...alpha) => Uint8ClampedArray.from(alpha.flatMap(a => [0, 0, 0, a]));

test('only opaque foreground pixels covering the subject count', () => {
  const actor = rgba(0, 255, 180, 50, 255);
  const prop = rgba(255, 32, 245, 255, 0);
  assert.deepEqual([...coveredPixels(actor, prop)], [0, 0, 1, 0, 0]);
  assert.equal(coveredPixels(actor, rgba(255, 0, 0, 255, 0)), null);
});

test('fade eases and recovers without overshoot, with immediate reduced motion', () => {
  const entering = revealOpacity(0, true, 1 / 60, false);
  assert.ok(entering > 0 && entering < 1);
  assert.ok(revealOpacity(entering, false, 1 / 60, false) < entering);
  assert.equal(revealOpacity(0, true, 1 / 60, true), 1);
  assert.equal(revealOpacity(1, false, 1 / 60, true), 0);
});
