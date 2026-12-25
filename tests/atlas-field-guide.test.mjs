import test from 'node:test';
import assert from 'node:assert/strict';
import {createFieldGuide,nearestObservation,chartPoint,chartTrail} from '../render/atlas/field-guide.mjs';

test('observations require actual nearby coordinates, preserve stable identity, and ignore malformed data',()=>{
  const p={x:10,z:10};
  const l=[{id:'a',name:'Gate',x:20,z:10},{id:'b',name:'Court',x:14,z:11}];
  const a={points:[{id:'service',name:'Market stall',kind:'market',x:11,z:11},{id:'bad',name:'Bad',x:NaN,z:11}]};
  const q=nearestObservation(p,l,a);
  assert.equal(q.id,'place:service');assert.equal(nearestObservation({x:100,z:100},l,a),null);
});
test('field notes are bounded, isolated by city and seed, persist safely and deduplicate conditions',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const a=createFieldGuide('tokyo',5,storage),p={id:'place:m',name:'Market',kind:'shop',x:2,z:3};
  assert.equal(a.observe(p,{district:{name:'Laneway'}},'rain',17).new,true);
  assert.equal(a.observe(p,null,'rain',18).new,false);
  assert.equal(a.observe(p,null,'clear',18).new,true);
  assert.equal(createFieldGuide('tokyo',5,storage).snapshot().notes.length,2);
  assert.equal(createFieldGuide('shanghai',5,storage).snapshot().notes.length,0);
  assert.equal(createFieldGuide('tokyo',6,storage).snapshot().notes.length,0);
  for(let i=0;i<65;i++)a.observe({...p,id:'place:'+i},null,'fog',9);
  assert.equal(a.snapshot().notes.length,48);
  assert.doesNotThrow(()=>createFieldGuide('tokyo',5,{getItem(){throw Error('blocked')}}));
});
test('field chart uses actual north-up delta; free flight, reset and discontinuity do not make false trails',()=>{
  const g=createFieldGuide('seoul',5),p={x:10,z:20};g.track(p);g.track({x:14,z:20});g.track({x:80,z:100},'free');g.track({x:20,z:20});g.breakTrail();g.track({x:90,z:90});
  const s=g.snapshot();assert.equal(s.travelled,4);assert.equal(s.trail.filter(x=>x.break).length,3);
  assert.equal(chartPoint({x:10,z:0},p).z,-18.8);assert.equal(chartPoint({x:1000,z:1000},p).outside,true);
  assert.match(chartTrail(s.trail,p),/^M0.00 0.00 L3.76 0.00 M/);
});
