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
