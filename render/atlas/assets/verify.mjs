// From the repository root: node render/atlas/assets/verify.mjs
// Static integrity/geometry audit, no browser or network dependencies.
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {SURFACE_LIBRARY} from '../asset-loader.mjs';
import {LEVELS} from './levels.mjs';
const file=path=>readFile(new URL(path,import.meta.url));
const json=async path=>JSON.parse(await file(path));
let count=0,bytes=0;
async function verify(path,{sha256,bytes:length}){
  const data=await file(path);assert.equal(createHash('sha256').update(data).digest('hex'),sha256,path+' digest');
  if(length!==undefined)assert.equal(data.length,length,path+' size');count++;bytes+=data.length;return data;
}
const {files}=await json('./integrity.json');
const master=files.filter(f=>!f.source),variants=files.filter(f=>f.source),byPath=new Map(files.map(f=>[f.path,f]));
assert.equal(byPath.size,files.length);
for(const entry of files){const data=await file('./'+entry.path);assert.equal(createHash('sha256').update(data).digest('hex'),entry.sha256,entry.path+' master digest');assert.equal(data.length,entry.bytes,entry.path+' master size');}
const {materials}=await json('./surfaces/manifest.json');
assert.deepEqual(Object.keys(SURFACE_LIBRARY).sort(),Object.keys(materials).sort());
for(const [key,s] of Object.entries(materials)){
  assert.equal(s.license,'CC0-1.0');assert.equal(s.spanMeters[0],SURFACE_LIBRARY[key].span);
  for(const m of Object.values(s.maps)) await verify('./surfaces/'+m.file,m);
}
for(const [key,s] of Object.entries((await json('./props/manifest.json')).props)){
  assert.equal(s.license,'CC0-1.0');
  for(const [name,m] of Object.entries(s.outputs)){
    const data=await verify('./props/'+name,m);if(!name.endsWith('.mesh'))continue;
    assert.equal(data.toString('ascii',0,4),'ATG1');
    const v=data.readUInt32LE(4),n=data.readUInt32LE(8),o=12+32*v;assert.equal(n/3,s.triangles);
    assert.equal(v,s.vertices);assert.equal(data.length,o+2*n);
    let minY=Infinity,maxY=-Infinity;
    for(let i=12;i<o;i+=32){
      const a=Array.from({length:8},(_,k)=>data.readFloatLE(i+k*4));assert.ok(a.every(Number.isFinite),key+' non-finite geometry');const len=Math.hypot(...a.slice(3,6));assert.ok(len>.96&&len<1.04,key+' normal length');minY=Math.min(minY,a[1]);maxY=Math.max(maxY,a[1]);
    }
    assert.ok(Math.abs(minY)<.00001&&Math.abs(maxY-1)<.00001,key+' normalization');
    for(let i=o;i<data.length;i+=2)assert.ok(data.readUInt16LE(i)<v,key+' index bounds');
  }
}
const broadleaf=await json('./foliage/broadleaf-source.json');await verify('./foliage/'+broadleaf.asset,broadleaf);
await verify('./foliage/blossom.webp',{sha256:'2c3e9ec2fc1e14de36edd072fb15dfa7ff42237ca14ab25a6f6a5cfd1b1e5e93'});
const fern=await json('./foliage/fern-source.json');assert.equal(fern.license,'CC0-1.0');await verify('./foliage/'+fern.asset,fern);
const garden=await json('./foliage/garden-cards-provenance.json');
for(const f of Object.values(garden.outputs)){await verify('./foliage/'+f.path,f);assert.ok(f.coverageAlphaTest036>.04&&f.coverageAlphaTest036<.85,'porous shrub card');}
// Elevations are original project art; see storefronts/PROVENANCE.md.
const elevations=(await readdir(new URL('./storefronts/',import.meta.url))).filter(n=>n.endsWith('.jpg'));
for(const n of elevations){const jpg=await file('./storefronts/'+n),mask=await file('./storefronts/'+n.replace('.jpg','-orm.png'));
  assert.equal(jpg.readUInt16BE(),0xffd8,n+' JPEG signature');assert.equal(mask.toString('ascii',1,4),'PNG',n+' mask signature');
  count+=2;bytes+=jpg.length+mask.length;
}
assert.equal(elevations.length,12);assert.equal(count,master.length);
const insets=await json('./storefronts/inset-provenance.json');
for(const group of Object.values(insets.outputs))for(const [name,hash] of Object.entries(group))
  assert.equal(byPath.get('storefronts/'+name).sha256,hash);
for(const v of variants){
  const src=byPath.get(v.source);assert.ok(src&&!src.source);
  assert.equal(v.sourceSHA256,src.sha256);assert.ok(v.sizePx.every((n,i)=>n<=src.sizePx[i]));
  assert.ok(Object.values(LEVELS[v.source]).includes(v.path));await verify('./'+v.path,v);
}
for(const [src,levels] of Object.entries(LEVELS))for(const [name,path] of Object.entries(levels)){
  const v=byPath.get(path);assert.equal(v.source,src);const data=/-normal\.|-arm\.|-orm\./.test(src),cap=name==='low'&&(data||src.startsWith('storefronts/'))?256:512;assert.ok(v.sizePx.every(n=>n<=cap));
}
assert.equal(count,files.length);
for(const level of ['low','medium','high']){
  const chosen=master.map(m=>byPath.get(LEVELS[m.path]?.[level]||m.path));
  const total=chosen.reduce((sum,m)=>sum+m.bytes,0),est=chosen.reduce((sum,m)=>sum+(m.sizePx?Math.ceil(m.sizePx[0]*m.sizePx[1]*4*4/3):0),0);
  console.log(level+': all-assets encoded '+total.toLocaleString('en-US')+' bytes; estimated RGBA mip chain '+(est/2**20).toFixed(2)+' MiB');
}
console.log('ATLAS: verified '+count+' local runtime files ('+bytes.toLocaleString('en-US')+' bytes); '+Object.keys(materials).length+ ' PBR sets, '+Object.keys((await json('./props/manifest.json')).props).length+' props, '+(3+Object.keys(garden.outputs).length)+' foliage cards, '+elevations.length+' elevation/inset artworks, '+variants.length+' offline mip-source variants.');
