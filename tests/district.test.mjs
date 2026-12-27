import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRun,driveable,worldInput,step,SPARKS,STOPS,count,ALL,streetInput,cruiseInput} from '../js/district/drive.mjs';

import {PLACES,home,findCity,closest,distance,district,BOUNDS,REGIONS} from '../js/district/routes.mjs';
import {visit,save,saved} from '../js/district/travel.mjs';

test('a normal lap can claim all twelve crystals with no shortcuts through a lot',()=>{
  const car=createRun();
  for(const [x,z] of [[0,-12],[12,-12],[12,12],[-12,12],[-12,-12],[-12,0],[0,0]]){
    const dx=Math.round((x-car.x)/12),dz=Math.round((z-car.z)/12);
    for(let i=0;i<400&&Math.hypot(x-car.x,z-car.z)>.68;i++){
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
  assert.ok(car.distance>20);
  assert.ok(!driveable(6,6));
  assert.ok(!driveable(BOUNDS[0]-1,0));
  assert.ok(!driveable(0,BOUNDS[3]+1));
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

test('the regional grid connects every arrival point and every crystal in its local circuit',()=>{
  assert.equal(PLACES.length,562);
  assert.equal(new Set(PLACES.map(p=>p[0])).size,PLACES.length);
  for(const p of PLACES){
    const [name,code,x,z]=p;
    assert.ok(REGIONS[code],name);
    assert.equal(closest(x,z),p);
    assert.equal(district(x,z).urban,true);
    assert.ok(driveable(x,0)&&driveable(x,z));
    for(const [dx,dz] of SPARKS){
      assert.ok(driveable(x+dx,z+dz),name);
      assert.equal(closest(x+dx,z+dz),p);
    }
  }
});
test('a boosted auto drive crosses land and open water from Tokyo to Seoul',()=>{
  const car=createRun();
  car.goal=findCity('Seoul');
  car.boost=true;
  let sea=false;
  for(let i=0;i<10000&&distance(car.goal,car.x,car.z)>1.22;i++){
    const [dx,dz]=cruiseInput(car,1/60);
    step(car,dx,dz,1/60);
    if(i%15===0){
      visit(car);
      if(district(Math.round(car.x),Math.round(car.z)).sea)sea=true;
    }
    assert.ok(driveable(car.x,car.z));
  }
  assert.equal(car.city,car.goal);
  assert.equal(sea,true);
  assert.ok(car.distance>2800);
  assert.ok(distance(car.goal,car.x,car.z)<=1.22);
});
test('an assisted left turn reaches the arcade and city stamps are independent',()=>{
  const car=createRun();
  for(let i=0;i<40;i++)step(car,...streetInput(car,-1,0,1/60),1/60);
  assert.equal(car.nearby,0);
  save(home,2);
  save(findCity('Seoul'),17);
  assert.equal(saved(home),2);
  assert.equal(saved(findCity('Seoul')),17);
  save(home,0);
  assert.equal(saved(home),0);
  save(findCity('Seoul'),0);
});
