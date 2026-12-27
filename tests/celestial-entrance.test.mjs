import assert from 'node:assert/strict';
import test from 'node:test';
import { butterflyPose, composition, makeButterfly, projectButterfly, starPoint, wingSurface } from '../js/entrance/celestial-rig.mjs';
import { flowerSurface, makeParticles } from '../js/entrance/lilium-shapes.mjs';

test('the opening star keeps its original focal point', () => {
  const f=composition(430,739);
  assert.deepEqual(starPoint(1,f),{x:f.x,y:f.y});
  assert.equal(starPoint(0,f).y,f.height*.06);
});

test('butterflies have stable distinct four-wing particle surfaces and structural paths', () => {
  const count=makeParticles().length;
  const rose=makeButterfly(true,count),blue=makeButterfly(false,count);
  assert.equal(rose.length,count);
  assert.deepEqual(rose,makeButterfly(true,count));
  assert.notDeepEqual(rose,blue);
  for(const particles of [rose,blue]){
    assert.equal(new Set(particles.map(p=>p.id)).size,count);
    for(const side of [-1,1])for(const lobe of [0,1]){
      const wing=particles.filter(p=>p.side===side&&p.lobe===lobe);
      assert.ok(wing.some(p=>p.role==='rim'));
      assert.ok(wing.some(p=>p.role==='vein'));
      assert.ok(wing.some(p=>p.role==='membrane'));
    }
    for(const role of ['body','antenna','tail','constellation'])
      assert.ok(particles.some(p=>p.role===role));
  }
  assert.ok(rose.filter(p=>p.role==='tail').length>blue.filter(p=>p.role==='tail').length);
  assert.notDeepEqual(wingSurface(true,0,.35,1),wingSurface(false,0,.35,1));
});

test('flight stays continuous and the butterfly centers converge without teleporting', () => {
  for(const [w,h] of [[320,568],[430,739],[932,430],[1440,900]]){
    const f=composition(w,h);
    for(const pink of [true,false]){
      const particles=makeButterfly(pink,1800);
      let previous=butterflyPose(4.1,f,pink);
      for(let t=4.12;t<13.1;t+=.04){
        const pose=butterflyPose(t,f,pink);
        assert.ok(Math.hypot(pose.x-previous.x,pose.y-previous.y)<.14);
        previous=pose;
        for(const p of particles.filter(p=>p.role==='rim'||p.role==='tail')){
          const q=projectButterfly(p,pose,t);
          assert.ok([q.x,q.y,q.depth].every(Number.isFinite));
          assert.ok(f.x+f.scale*q.x>=-1&&f.x+f.scale*q.x<=w+1);
          assert.ok(f.y+f.scale*q.y>=-1&&f.y+f.scale*q.y<=h+1);
        }
      }
    }
    const distance=t=>{const a=butterflyPose(t,f,true),b=butterflyPose(t,f,false);return Math.hypot(a.x-b.x,a.y-b.y)};
    assert.ok(distance(12.3)<distance(6.5));
    assert.ok(distance(11.8)>distance(11.1));
    assert.equal(distance(12.4),0);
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
