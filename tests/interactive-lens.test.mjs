import test from 'node:test';
import assert from 'node:assert/strict';
import { lensSample, dampLens, lensPose } from '../js/interactive-worlds/lens.mjs';

const rect = { left: 10, top: 20, width: 200, height: 100 };
const still = { x: 0, y: 0, depth: 0 };

test('display lens maps the pointer into bounded artwork-local coordinates', () => {
  assert.deepEqual(lensSample(110, 70, rect), { x: 0, y: 0, depth: 1 });
  assert.deepEqual(lensSample(10, 20, rect), { x: -1, y: -1, depth: 1 });
  assert.deepEqual(lensSample(210, 120, rect), { x: 1, y: 1, depth: 1 });
  assert.deepEqual(lensSample(-999, 999, rect), { x: -1, y: 1, depth: 1 });
  assert.deepEqual(lensSample(0, 0, { ...rect, width: 0 }), still);
  assert.deepEqual(lensSample(NaN, 0, rect), still);
});

test('damped cursor response is refresh-rate independent and settles exactly', () => {
  const target = { x: .91, y: -.55, depth: 1 };
  const step = (hz, duration) => {
    let state = still;
    for (let i = 0; i < Math.round(hz * duration / 1000); i++) state = dampLens(state, target, 1000 / hz);
    return state;
  };
  const fast = step(120, 100);
  const slow = step(30, 100);
  for (const k of ['x', 'y', 'depth']) assert.ok(Math.abs(slow[k] - fast[k]) < .000001, k);
  let atRest = step(60, 400);
  assert.deepEqual(atRest, target);
  for (let i = 0; i < 100; i++) atRest = dampLens(atRest, still, 1000 / 60);
  assert.deepEqual(atRest, still);
  assert.deepEqual(dampLens(still, target, -10), still);
});

test('parallax remains inside its miniature frame and has distinct world profiles', () => {
  const peak = { x: 1, y: -1, depth: 1 };
  for (const id of ['room', 'universe', 'lab', 'os', 'tokyo', 'particles']) {
    const pose = lensPose(peak, id);
    assert.ok(Object.values(pose).every(Number.isFinite));
    assert.ok(Math.abs(pose.panX) < 2 && Math.abs(pose.panY) < 2);
    assert.ok(Math.abs(pose.rotateX) <= 1.6 && Math.abs(pose.rotateY) <= 1.6);
    assert.ok(pose.scale <= 1.06 && pose.scale > 1);
    assert.ok(pose.panX < 0 && pose.panY > 0);
    assert.deepEqual(lensPose(still, id), { panX: -0, panY: -0, rotateX: 0, rotateY: -0,
      scale: 1, glassX: 0, glassY: 0, opacity: 0 });
  }
  assert.ok(lensPose(peak, 'os').scale < lensPose(peak, 'room').scale);
  assert.ok(lensPose(peak, 'universe').opacity > lensPose(peak, 'os').opacity);
});
