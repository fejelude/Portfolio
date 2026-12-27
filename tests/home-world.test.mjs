import { advance,createRun,inspection } from '../js/garage-run.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld, STATIONS, copyView, blendView, COLLECTION, collectibleAt, worldBufferSize, TerminalRenderer } from '../js/home-world-renderer.mjs';
test('procedural geometry is deterministic, finite and bounded',()=>{
  const a=buildWorld(false),b=buildWorld(false),low=buildWorld(true);
  assert.equal(a.length,3);
  for(let i=0;i<a.length;i++){
    assert.ok(a[i].length>0&&a[i].length%30===0);
    assert.ok(a[i].every(Number.isFinite));
    assert.deepEqual(a[i],b[i]);
  }
  assert.ok(low[0].length<a[0].length);
  assert.ok(a.reduce((n,x)=>n+x.byteLength,0)<12*1024*1024);
});
test('camera interpolation converges without modifying presets',()=>{
  const a=copyView(STATIONS.arrival),b=copyView(STATIONS.roadmap),before=JSON.stringify(STATIONS);
  let d;
  for(let i=0;i<180;i++)d=blendView(a,b,1/60);
  assert.ok(d<.001);
  blendView(a,STATIONS.gallery,1/60,true);
  assert.deepEqual(a,copyView(STATIONS.gallery));
  assert.equal(JSON.stringify(STATIONS),before);
});
test('direct destinations are defined and unique',()=>{
  assert.equal(Object.keys(STATIONS).length,6);
  assert.equal(new Set(Object.values(STATIONS).map(v=>v.link)).size,6);
  for(const s of Object.values(STATIONS))assert.ok(s.radius>0&&s.marker.length===3&&s.target.length===3);
});

test('both tiers have actual neon signage, facade material and detailed car surfaces',()=>{
  for(const low of [true,false]){
    const [solid,lamps,shuttle]=buildWorld(low),count=new Map();
    for(let i=9;i<solid.length;i+=10)count.set(solid[i]%32,(count.get(solid[i]%32)||0)+1);
    for(const id of [0,2,4,5,6,7,8])assert.ok(count.get(id)>0,'missing material '+id);
    assert.ok(count.get(5)>1000,'neon glyphs and trim missing');
    assert.ok(lamps.length>0&&shuttle.length>0);
  }
});

test('all ten collectibles have unique models, palettes and world geometry in both tiers',()=>{
  assert.equal(COLLECTION.length,10);
  for(const key of ['id','name','world','accent','feature','poster'])assert.equal(new Set(COLLECTION.map(c=>c[key])).size,10);
  assert.equal(collectibleAt(-1),COLLECTION[0]);assert.equal(collectibleAt(10),COLLECTION[0]);
  const signatures=new Set();
  for(const c of COLLECTION){
    const hi=buildWorld(false,c.index),lo=buildWorld(true,c.index),again=buildWorld(false,c.index);
    assert.equal(hi.length,3);assert.equal(lo.length,3);
    for(let n=0;n<3;n++){
      assert.ok(hi[n].length&&lo[n].length&&hi[n].length%30===0&&lo[n].length%30===0);
      assert.ok(hi[n].every(Number.isFinite)&&lo[n].every(Number.isFinite));
      assert.deepEqual(hi[n],again[n]);
    }
    const bytes=arr=>arr.reduce((total,b)=>total+b.byteLength,0);
    assert.ok(bytes(hi)<3*1024*1024);assert.ok(bytes(lo)<bytes(hi));
    // Geometry signature deliberately ignores colors/material IDs.
    let hash=2166136261;
    for(const batch of hi)for(let i=0;i<batch.length;i+=10)for(let k=0;k<3;k++)hash=Math.imul(hash^Math.round(batch[i+k]*1000),16777619);
    signatures.add(hash>>>0);
  }
  assert.equal(signatures.size,10);
});

test('backing buffers preserve device pixels inside the area and hardware limits',()=>{
  assert.deepEqual(worldBufferSize(390,290,3,8192),[1170,870]);
  assert.deepEqual(worldBufferSize(960,540,2,8192),[1920,1080]);
  assert.deepEqual(worldBufferSize(1000,500,2,1024),[1024,512]);
  const [width,height]=worldBufferSize(4000,2000,3,8192);
  assert.ok(width*height<=2200000);
  assert.ok(Math.abs(width/height-2)<.004);
});
test('sustained pressure reduces reflections before scene resolution, with recovery',()=>{
  const renderer=Object.assign(Object.create(TerminalRenderer.prototype),{scale:1,reflectionTier:0,frameWindow:[],steadyWindows:0});
  const run=(n,seconds)=>{for(let i=0;i<n*90;i++)renderer.observeFrame(seconds);};
  run(1,.044);assert.equal(renderer.reflectionTier,1);assert.equal(renderer.scale,1);
  run(1,.044);assert.equal(renderer.reflectionTier,2);assert.equal(renderer.scale,1);
  run(6,.044);assert.equal(renderer.scale,.78);
  run(18,.016);assert.equal(renderer.scale,1);assert.equal(renderer.reflectionTier,0);
});

test('poster choices share their exact catalogue with the optional WebGL scene',async()=>{
  const poster=await import('../js/home-world-catalogue.mjs');
  assert.equal(poster.COLLECTION,COLLECTION);
  for(const car of COLLECTION)assert.equal(poster.collectibleAt(car.index),collectibleAt(car.index));
});

test('projected markers use CSS pixels from the same draw, without querying layout',()=>{
  const renderer=Object.assign(Object.create(TerminalRenderer.prototype),{
    lastMatrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
    viewWidth:320,viewHeight:180,
    canvas:{get clientWidth(){throw Error('layout read');},get clientHeight(){throw Error('layout read');}}
  });
  assert.deepEqual(renderer.project([0,0,0]),[160,90]);
  assert.deepEqual(renderer.project([.5,-.5,0]),[240,135]);
  assert.equal(renderer.project([1.1,0,0]),null);
  renderer.viewWidth=180;renderer.viewHeight=320;
  assert.deepEqual(renderer.project([.5,-.5,0]),[135,240]);
});

test('each car has a distinct inspection shot and a complete circuit back to the garage',()=>{
  const circuits=new Set(),shots=new Set();
  for(const index of COLLECTION.keys()){
    const run=createRun(index);
    const names=run.route.map(([name])=>name);
    circuits.add(names.join('/'));
    assert.equal(names.length,6);
    assert.equal(new Set(names).size,6);
    assert.equal(names.at(-1),'Garage');
    for(const lens of ['detail','profile','wheels']){
      const {yaw,pitch,radius,target}=inspection(index,lens);
      assert.ok([yaw,pitch,radius,...target].every(Number.isFinite));
      if(lens==='detail')shots.add(yaw);
    }
    advance(run,new Set(),.1);
    assert.equal(run.elapsed,0);
    for(const [gate,[,x,z]] of run.route.entries()){
      Object.assign(run,{x,z});
      advance(run,new Set(['up']),1/60);
      assert.equal(run.gate,gate+1);
    }
    assert.ok(run.finished);
    const finish={...run};
    advance(run,new Set(['down']),.1);
    assert.deepEqual(run,finish);
  }
  assert.equal(circuits.size,10);
  assert.equal(shots.size,10);
});

test('a straight drive stamps My Goals once, stops at the arch and can reverse',()=>{
  const run=createRun(0);
  const drive=direction=>advance(run,new Set([direction]),.1);
  for(let i=0;i<30;i++)drive('up');
  assert.equal(run.gate,1);
  assert.ok(run.z < -6.5 && run.z >= -6.67);
  assert.equal(run.speed,0);
  for(let i=0;i<12;i++)drive('down');
  assert.ok(run.z > -4);
  assert.equal(run.gate,1);
});
