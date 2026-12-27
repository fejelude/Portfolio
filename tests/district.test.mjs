import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRun,driveable,worldInput,step,SPARKS,STOPS,count,ALL,LIMIT} from '../js/district/drive.mjs';

test('a normal lap can claim all twelve crystals with no shortcuts through a lot',()=>{
  const car=createRun();
  for(const [dx,dz,seconds] of [[0,-1,1.4],[1,0,1.55],[0,1,2.85],[-1,0,2.85],[0,-1,2.85],[0,1,1.35],[1,0,1.38]]){
    for(let i=0;i<seconds*120;i++){
      step(car,dx,dz,1/120);
      assert.ok(driveable(car.x,car.z));
    }
    for(let i=0;i<58;i++)step(car,0,0,1/120);
  }
  assert.equal(car.found,ALL);
  assert.equal(count(car.found),SPARKS.length);
  assert.equal(createRun(car.found).found,ALL);
});
test('collision boundaries, diagonal speed, corner sliding and corrupt storage',()=>{
  assert.equal(createRun(-1).found,0);
  assert.equal(createRun(ALL+1).found,0);
  const car=createRun();
  for(let i=0;i<280;i++)step(car,1,1,1/60);
  assert.ok(Math.abs(car.x)===LIMIT||Math.abs(car.z)===LIMIT);
  assert.ok(Math.hypot(car.vx,car.vz)<=9.801);
  assert.equal(driveable(car.x,car.z),true);
  const [x,y]=worldInput(0,-1,Math.PI/2);
  assert.ok(x<-.99&&Math.abs(y)<.01);
});
test('every landmark has a reachable gate and a valid native destination',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  for(const [i,stop] of STOPS.entries()){
    const [x,z]=stop.gate;
    assert.equal(driveable(x,z),true);
    const car={...createRun(),x,z};
    step(car,0,0,.016);assert.equal(car.nearby,i);
    if(stop.href.startsWith('#'))assert.ok(html.includes('id="'+stop.href.slice(1)+'"'));
    else assert.ok(readFileSync(new URL('..'+stop.href+'.html',import.meta.url),'utf8').includes('<title>'));
  }
});
test('throttle and damping retain comparable travel over different frame intervals',()=>{
  const distances=[30,60,90,120].map(fps=>{
    const car=createRun();
    for(let i=0;i<fps;i++)step(car,0,-1,1/fps);
    return car.distance;
  });
  assert.ok(Math.max(...distances)-Math.min(...distances)<.12);
});
