import test from 'node:test';
import assert from 'node:assert/strict';
import {elevation,levels,relief} from '../js/district/terrain.mjs';
import {seed} from '../js/sculpt.mjs';

test('All miniature landscapes meet the base and leave room for their landmarks',()=>{
 for(let id=0;id<7;id++)for(let i=-14;i<=14;i++){
  for(const [x,z] of [[i,14],[i,-14],[-14,i],[14,i]]){
   const y=elevation(id,x,z);
   assert.ok(y>=0&&y<.05);
  }
 }
 assert.ok(elevation(5,-8,-4)>3);
 assert.ok(elevation(5,0,5)<.1);
 assert.ok(elevation(1,5,4)<.12);
 assert.ok(elevation(2,4,-5)>3);
 assert.ok(elevation(4,-2,-6)>6);
 assert.ok(elevation(4,-2,.8)<2.48);
});

test('Quality increases mesh, foliage, cloud and texture detail independently of world position',()=>{
 for(const key of ['steps','grass','leaves','clouds','texture','shadow']){
  assert.ok(levels[0][key]<levels[1][key]&&levels[1][key]<levels[2][key],key);
 }
});

test('Reloading a miniature reproduces its normal and roughness maps',()=>{
 const a=relief(32,6,seed(127)),b=relief(32,6,seed(127));
 for(const key of ['normalMap','roughnessMap']){
  assert.deepEqual(a[key].image.data,b[key].image.data);
  assert.ok(new Set(a[key].image.data).size>50);
  a[key].dispose();b[key].dispose();
 }
});
