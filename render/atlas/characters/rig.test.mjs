/** Offline structural regression checks. No renderer, Internet, or source models required. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';

const root=new URL('./',import.meta.url);
test('local traveler meshes have finite-sized vertex streams, valid indices and material pairs',async()=>{
 const filenames=await readdir(root),meshes=filenames.filter(n=>n.endsWith('.mesh'));assert.ok(meshes.length>=10);
 let vertices=0,triangles=0;
 for(const name of meshes){
   const bytes=await readFile(new URL(name,root)),n=bytes.readUInt32LE(0),indices=bytes.readUInt32LE(4),start=8+n*13;
   assert.ok(n>0&&n<65536,name);assert.equal(indices%3,0,name);assert.equal(bytes.length,start+indices*2,name);
   for(let i=0;i<indices;i++)assert.ok(bytes.readUInt16LE(start+i*2)<n,name+' index outside vertex stream');
   for(let i=0;i<n;i++){
     const off=8+n*6+i*3,nn=Math.hypot(bytes.readInt8(off),bytes.readInt8(off+1),bytes.readInt8(off+2));
     assert.ok(nn<129&&nn>=0,name+' malformed normal');
   }
   if(name!=='hand.mesh')assert.ok((await stat(new URL(name.replace('.mesh','.webp'),root))).size>300,name+' local material');
   vertices+=n;triangles+=indices/3;
 }
 assert.ok(vertices>18000&&triangles>30000);
});
test('fitted clothing binds only to ten articulated joints and every vertex conserves influence',async()=>{
 const mesh=await readFile(new URL('fieldcoat.mesh',root)),n=mesh.readUInt32LE(0),w=await readFile(new URL('fieldcoat.weights',root));
 assert.equal(w.length,n*8);
 let blended=0;for(let i=0;i<n;i++){
  const ix=w.subarray(i*4,i*4+4),v=w.subarray(n*4+i*4,n*4+i*4+4);assert.ok(ix.every(x=>x<10));assert.equal(v.reduce((a,b)=>a+b,0),255);
  if(v.filter(x=>x>0).length>1)blended++;
 }assert.ok(blended>500,'articulated garment is not rigid joint pieces');
});

test('sparse face/hands expression targets match the shipped geometry exactly',async()=>{
 for(const name of ['face','brows','lashes','hand']){
  const buf=await readFile(new URL(name+'.morph',root)),mesh=await readFile(new URL(name+'.mesh',root)),n=mesh.readUInt32LE(0);
  const targets=buf.readUInt32LE(0);assert.equal(targets,name==='hand'?2:4);assert.equal(buf.readUInt32LE(4),n);
  let p=8;for(let k=0;k<targets;k++){
   const count=buf.readUInt32LE(p);p+=4;assert.ok(count<=n);
   for(let j=0;j<count;j++,p+=8){assert.ok(buf.readUInt16LE(p)<n);assert.ok(buf.readInt16LE(p+2)||buf.readInt16LE(p+4)||buf.readInt16LE(p+6));}
  }assert.equal(p,buf.length);
 }
});
test('captured idle, walk and run curves loop and remain finite at every phase',async()=>{
 const {capturePose,MOTION_CHANNELS}=await import('./capture-curves.mjs');
 for(const mode of ['idle','walk','run']){
  const a=new Float32Array(MOTION_CHANNELS),b=new Float32Array(MOTION_CHANNELS);
  capturePose(mode,0,a);capturePose(mode,1,b);assert.deepEqual([...a],[...b]);
  let peak=0;for(let i=0;i<240;i++){
   capturePose(mode,i/240,a);assert.ok(a.every(Number.isFinite));
   capturePose(mode,(i+1)/240,b);
   peak=Math.max(peak,Math.abs(a[10]-b[10]),Math.abs(a[12]-b[12]));
  }assert.ok(peak<.45,mode+' key discontinuity '+peak);
 }
});

test('distance-driven world-space contact keeps a planted traveler foot nearly stationary',async()=>{
 const T=await import('../../../js/vendor/three-r160.1.mjs'),{createLocomotion}=await import('./locomotion.mjs');
 const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;};
 const actor=new T.Group(),hip=group(actor,0,.88,0),chest=group(hip,0,.065,0),head=group(chest,0,.545,-.012),legs=[],arms=[];
 for(const side of [-1,1]){
  const thigh=group(hip,side*.089,-.03,0),shin=group(thigh,0,-.405,0),shoe=group(shin,0,-.376,0);legs.push({side,thigh,shin,shoe});
  const arm=group(chest,side*.185,.391,0),elbow=group(arm,side*.015,-.244,0),hand=group(elbow,0,-.230,0);arms.push({side,arm,elbow,hand});
 }
 const model={hip,chest,head,legs,arms},world={groundHeight:()=>0,collides:()=>false},gait=createLocomotion(),previous=legs.map(()=>new T.Vector3());
 let footfalls=0;
 for(let k=0;k<2;k++){
  const speed=k===0?2.55:5.8;let sum=0,near=0;
  for(let i=0;i<220;i++){
   actor.position.z-=speed/60;
   gait.step(1/60,speed,0,0,true,world,actor,model,1+(k*220+i)/60);
   for(let j=0;j<2;j++){
    const pos=legs[j].shoe.localToWorld(new T.Vector3(0,-.069,-.04));
    assert.ok(pos.toArray().every(Number.isFinite));
    if(i>95&&previous[j].y<.045&&pos.y<.045){sum+=Math.hypot(pos.x-previous[j].x,pos.z-previous[j].z)*60;near++;}
    previous[j].copy(pos);
   }
  }
  assert.ok(near>55);assert.ok(sum/near<.60,'floor-relative near-contact motion at '+speed+': '+sum/near);
  assert.ok(gait.footfallSerial>footfalls);footfalls=gait.footfallSerial;
  assert.ok(gait.stats().lockMiss/gait.stats().contacts<.055);const saved=gait.footfallSerial;
  gait.reset();assert.equal(gait.footfallSerial,saved);
 }
});

test('neckline-gore mantle wraps the shoulders and expands to a bounded asymmetric hem',async()=>{
 const {cutCloth}=await import('./tailoring.mjs');
 for(const city of ['tokyo','shanghai','seoul'])for(const look of ['signature','heritage','street']){
  const neck=cutCloth(0,0,city,look),center=cutCloth(.5,0,city,look),shoulder=cutCloth(0,.16,city,look),hem=cutCloth(0,1,city,look);
  assert.ok(Math.abs(neck[0])<.108&&neck[2]<0,'collar is an actual curved opening');
  assert.ok(center[2]>.085&&Math.abs(shoulder[0])>.214&&Math.abs(hem[0])>Math.abs(shoulder[0]));
  assert.ok(hem[1]>.27&&hem[1]<.87,'hem clearance');
  for(let i=0;i<=18;i++)for(let j=0;j<=18;j++){
   const p=cutCloth(i/18,j/18,city,look);assert.ok(p.every(Number.isFinite));assert.ok(Math.abs(p[0])<.45&&p[2]>-.09&&p[2]<.41);
  }
 }
});
