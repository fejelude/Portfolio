import assert from 'node:assert/strict';
import test from 'node:test';
import { castPose, composition, placeBinding, rigBindings, starPoint } from '../js/entrance/celestial-rig.mjs';
import { makeParticles } from '../js/entrance/lilium-shapes.mjs';

test('the lily preserves both whorls and their correspondence to straight hair lanes', () => {
  const hair = makeParticles().filter(p => p.kind === 'hair');
  const tepals = new Set(hair.map(p => p.petal));
  const lane = hair.filter(p => p.lane === 30);
  assert.equal(tepals.size, 6);
  assert.ok(lane.at(-1).figure.y - lane[0].figure.y > 1.7);
  assert.ok(Math.abs(lane.at(-1).figure.x - lane[0].figure.x) < .17);
  assert.equal(new Set(lane.map(p => p.petal)).size, 1);
  assert.ok(new Set(makeParticles().filter(p => p.kind === 'contour').map(p => p.petal)).has(6));
});

test('the blue approach has stride, swing and airborne poses before a grounded reciprocal hold', () => {
  for (const [width, height] of [[320, 640], [430, 739], [932, 430], [1440, 900]]) {
    const f = composition(width, height);
    const start = castPose(6, f.runDistance);
    assert.ok(f.x + (start.blue.x + .39) * f.scale < width);
    assert.ok(f.y + 2.18 * f.scale < height);
    const run = Array.from({ length: 60 }, (_, i) => castPose(6.47 + i * .022, f.runDistance));
    assert.ok(run.some(({ blue }) => blue.legs.every(leg => leg[2].y < 2.15)));
    assert.ok(run.some(({ blue }) => blue.legs[0][2].y < blue.legs[1][2].y - .15));
    assert.ok(run.some(({ blue }) => blue.legs[1][2].y < blue.legs[0][2].y - .15));
    const held = castPose(9.3, f.runDistance);
    assert.ok(held.blue.x - held.pink.x < start.blue.x - start.pink.x);
    assert.ok(held.blue.legs.every(leg => leg[2].y === 2.16));
    assert.ok(held.pink.arms.every(arm => held.pink.x + arm[2].x >= held.blue.x));
    assert.ok(held.blue.arms.every(arm => held.blue.x + arm[2].x < held.pink.x + .05));
  }
});

test('the same particle bindings stay continuous at rounded joints throughout the run', () => {
  const original = rigBindings(false);
  assert.deepEqual(original, rigBindings(false));
  const pose = castPose(7.02, 2.3).blue;
  const arm = original.filter(p => p.lane === 130);
  for (let i = 1; i < arm.length; i++) {
    const a = placeBinding(arm[i - 1], pose), b = placeBinding(arm[i], pose);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < .14);
  }
  const frame = composition(430, 739);
  assert.deepEqual(starPoint(1, frame), { x: frame.x, y: frame.y });
  assert.equal(starPoint(0, frame).y, frame.height * .06);
});
