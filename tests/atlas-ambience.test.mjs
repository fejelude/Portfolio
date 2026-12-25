import test from 'node:test';import assert from 'node:assert/strict';
import {soundProfile} from '../render/atlas/ambience-control.mjs';
test('simulated activity points drive local non-musical ambience without requiring real location',()=>{
  const pos={x:1,y:0,z:2},street={district:{kind:'market'},traffic:9,pedestrians:18,points:[{kind:'crossing',name:'Road',x:4,z:2},{kind:'shop',name:'Stall',x:8,z:2}]};
  const market=soundProfile('tokyo','clear',14,pos,street),quiet=soundProfile('tokyo','snow',2,pos,{district:{kind:'garden'},traffic:0,pedestrians:0,points:[]});
  assert.equal(market.traffic.point.name,'Road');assert.equal(market.crowd.point.name,'Stall');assert.ok(market.traffic.gain>quiet.traffic.gain);assert.ok(market.crowd.gain>quiet.crowd.gain);
  assert.equal(market.rain.gain,0);assert.ok(soundProfile('shanghai','rain',18,pos).rain.gain>quiet.rain.gain);
  assert.ok(quiet.breeze.gain>market.breeze.gain);assert.ok(Number.isFinite(soundProfile('unknown','fog',NaN,null).foot.freq));
});
