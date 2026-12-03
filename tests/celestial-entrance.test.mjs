import assert from 'node:assert/strict';
import test from 'node:test';
import { castPose, composition, placeBinding, rigBindings, starPoint, hairPoint, headPoint } from '../js/entrance/celestial-rig.mjs';
import { flowerSurface, makeParticles } from '../js/entrance/lilium-shapes.mjs';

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

test('all six tepals retain independent floral lanes, curled tips and stable morph IDs', () => {
  const particles=makeParticles();
  assert.deepEqual(particles,makeParticles());
  const petals=particles.filter(p=>p.flowerKind==='tepal');
  for(let index=0;index<6;index++) {
    const samples=petals.filter(p=>p.petal===index);
    assert.equal(new Set(samples.filter(p=>p.flowerFilament).map(p=>p.lane)).size,3);
    const base=flowerSurface('tepal',index,.02,0,1);
    const middle=flowerSurface('tepal',index,.55,0,1);
    const tip=flowerSurface('tepal',index,1,0,1);
    assert.ok(Math.hypot(base.x,base.y)<.08);
    assert.ok(Math.hypot(tip.x,tip.y)>1.1);
    assert.ok(middle.z>tip.z+.2);
    const left=flowerSurface('tepal',index,.5,-1,1);
    const right=flowerSurface('tepal',index,.5,1,1);
    assert.ok(Math.hypot(left.x-right.x,left.y-right.y)>.48);
  }
  for(const p of particles) {
    assert.deepEqual(flowerSurface(p.flowerKind,p.petal,p.u,p.v,0),p.closed);
    assert.deepEqual(flowerSurface(p.flowerKind,p.petal,p.u,p.v,1),p.flower);
    for(const open of [.2,.5,.8]) {
      const q=flowerSurface(p.flowerKind,p.petal,p.u,p.v,open);
      assert.ok([q.x,q.y,q.z].every(Number.isFinite));
    }
  }
});

test('the lily has six distinct terminal anthers and one taller central pistil', () => {
  const centers=makeParticles().filter(p=>p.flowerKind==='center');
  assert.equal(new Set(centers.map(p=>p.petal)).size,7);
  for(let i=0;i<6;i++){
    const a=flowerSurface('center',i,.78,0,1);
    const b=flowerSurface('center',i,1,0,1);
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>.15);
    const pistil=flowerSurface('center',6,.78,0,1);
    assert.ok(pistil.z>a.z);
  }
});
