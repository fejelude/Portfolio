import assert from 'node:assert/strict';
import test from 'node:test';
import { castPose, composition, placeBinding, rigBindings, starPoint, hairPoint, headPoint } from '../js/entrance/celestial-rig.mjs';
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

test('stable volumetric bindings and finite articulated positions across the timeline', () => {
  const particles = rigBindings(false);
  assert.deepEqual(particles, rigBindings(false));
  assert.ok(particles.length > 2000);
  assert.ok(particles.some(p => p.z < -.5));
  assert.ok(particles.some(p => p.z > .5));
  assert.ok(particles.every(p => !p.filament));
  for (let t = 5.5; t < 11; t += .13) {
    const cast = castPose(t, 2.3);
    for (const p of particles) {
      const q = placeBinding(p, cast.blue);
      assert.ok([q.x, q.y, q.depth].every(Number.isFinite));
    }
  }
  const frame = composition(430, 739);
  assert.deepEqual(starPoint(1, frame), { x: frame.x, y: frame.y });
  assert.equal(starPoint(0, frame).y, frame.height * .06);
});

test('hair roots remain attached to the posed cranial surface and strands reach the waist', () => {
  for (const t of [5,7.5,8.9,10.5]) {
    const rig = castPose(t, 2.3).pink;
    for (let lane=0;lane<78;lane++) {
      const strand=(Math.floor(lane/3)+.5)/26;
      const layer=(lane%3)/2;
      const p={strand,layer,lengthOffset:.075*Math.sin(lane*2.39),u:0};
      const theta=-1.33+2.66*strand;
      const polar=.23+layer*.77+.17*Math.abs(strand*2-1);
      const expected=headPoint(rig,Math.sin(polar)*Math.sin(theta),-Math.cos(polar),-Math.sin(polar)*Math.cos(theta));
      const root=hairPoint(p,rig,t);
      assert.ok(Math.hypot(root.x-expected.x,root.y-expected.y,root.depth-expected.depth)<1e-9);
      const tip=hairPoint({...p,u:1},rig,t);
      assert.ok(tip.y>.55 && tip.y<1.25);
      assert.ok(Math.abs(tip.x-root.x)<.65);
    }
  }
});
