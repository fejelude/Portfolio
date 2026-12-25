import test from 'node:test';import assert from 'node:assert/strict';
import {soundProfile,acousticObstruction} from '../render/atlas/ambience-control.mjs';
test('simulated activity points drive local non-musical ambience without requiring real location',()=>{
  const pos={x:1,y:0,z:2},street={district:{kind:'market'},traffic:9,pedestrians:18,points:[{kind:'crossing',name:'Road',x:4,z:2},{kind:'shop',name:'Stall',x:8,z:2}]};
  const market=soundProfile('tokyo','clear',14,pos,street),quiet=soundProfile('tokyo','snow',2,pos,{district:{kind:'garden'},traffic:0,pedestrians:0,points:[]});
  assert.equal(market.traffic.point.name,'Road');assert.equal(market.crowd.point.name,'Stall');assert.ok(market.traffic.gain>quiet.traffic.gain);assert.ok(market.crowd.gain>quiet.crowd.gain);
  assert.equal(market.rain.gain,0);assert.ok(soundProfile('shanghai','rain',18,pos).rain.gain>quiet.rain.gain);
  assert.ok(quiet.breeze.gain>market.breeze.gain);assert.ok(Number.isFinite(soundProfile('unknown','fog',NaN,null).foot.freq));
});

test('building obstruction attenuates moving street sources and preserves open or elevated paths',()=>{
  const listener={x:0,y:1.7,z:0},source={x:12,y:1,z:0};
  const wall={x0:4,x1:7,z0:-2,z1:2,ymin:0,ymax:6};
  const oc=acousticObstruction(listener,source,[wall]);assert.ok(oc>0&&oc<1);
  assert.equal(acousticObstruction(listener,{...source,z:15},[wall]),0);
  assert.equal(acousticObstruction({...listener,y:8},{...source,y:8},[wall]),0);
  const a={district:{kind:'market'},traffic:4,pedestrians:4,points:[],soundSources:{vehicle:{...source,speed:9},vehicleSecond:{x:16,y:1,z:6,speed:4}}};
  const clear=soundProfile('tokyo','rain',18,listener,a);
  const blocked=soundProfile('tokyo','rain',18,listener,{...a,soundSources:{...a.soundSources,vehicle:{...a.soundSources.vehicle,obstruction:oc}}});
  assert.ok(blocked.traffic.gain<clear.traffic.gain);assert.ok(blocked.traffic.frequency<clear.traffic.frequency);
  assert.ok(clear.trafficSecond.gain>0);assert.equal(soundProfile('tokyo','clear',18,listener,null).trafficSecond.gain,0);
  assert.ok(clear.rain.close>0&&clear.foot.grit>0);
});
