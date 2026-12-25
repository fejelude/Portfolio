import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from '../js/vendor/three-r160.1.mjs';
import { createAtlasAssetKit, SURFACE_LIBRARY } from '../render/atlas/asset-loader.mjs';

const base=new URL('../render/atlas/assets/surfaces/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',base),'utf8'));

test('licensed surface list corresponds to the actual local maps shipped with the game',()=>{
  assert.deepEqual(Object.keys(SURFACE_LIBRARY).sort(),Object.keys(manifest.materials).sort());
  for(const [id,material] of Object.entries(manifest.materials)){
    assert.ok(material.license&&material.licenseURL&&material.source,Object.keys(material).join(','));
    assert.ok(material.spanMeters.every(n=>Number.isFinite(n)&&n>0),id);
    for(const key of ['color','normal','arm']){
      const map=material.maps[key];
      assert.ok(map?.file&&!map.file.includes('/'),id+' '+key+' must have a local filename');
      const content=readFileSync(new URL(map.file,base));
      assert.equal(content.byteLength,map.bytes,id+'/'+map.file+' size');
      assert.equal(createHash('sha256').update(content).digest('hex'),map.sha256,id+'/'+map.file+' revision');
    }
  }
});

test('surface color, normal and linear packed data do not share a transfer function; repeated use shares sources',async()=>{
  const kit=createAtlasAssetKit(THREE), a=kit.maps('pavers'),b=kit.maps('pavers');
  assert.equal(a,b);
  assert.equal(a.color.colorSpace,THREE.SRGBColorSpace);
  assert.equal(a.normal.colorSpace,THREE.NoColorSpace);assert.equal(a.arm.colorSpace,THREE.NoColorSpace);
  const m=kit.material('pavers',{repeat:[2,3]});
  assert.equal(m.roughnessMap,m.metalnessMap);assert.equal(m.map.source,a.color.source);
  assert.deepEqual(m.map.repeat.toArray(),[2,3]);
  await kit.ready;
  kit.dispose();kit.dispose();
  assert.throws(()=>kit.maps('pavers'));
});

test('quality variants preserve identity, bound concurrent image requests and cancel stale regional work',async()=>{
  const oldDoc=globalThis.document,oldImage=globalThis.Image;
  const started=[];
  class FakeImage {
    constructor(){this.width=512;this.height=512;this.onload=null;this.onerror=null;}
    set src(value){this.url=value;if(value){this.width=this.height=value.includes('/levels/256/')?256:value.includes('/levels/512/')?512:1024;started.push(this);}}
    get src(){return this.url;}
  }
  globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>({fillRect(){}})})};
  globalThis.Image=FakeImage;
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  async function drain(kit){
    let seen=0;
    for(let i=0;i<50;i++){
      await tick();
      while(seen<started.length){const img=started[seen++];if(img.onload)img.onload();}
      if(!kit.stats().pending)return;
    }
    assert.fail('image queue did not settle');
  }
  const kit=createAtlasAssetKit(THREE,{concurrentDecodes:2});
  try{
    const p=kit.maps('pavers'),s=kit.storefront('tokyo-market'),source=p.color.source;
    kit.setQuality('low');
    await tick();
    assert.equal(kit.stats().peakConcurrentDecodes,2);
    assert.ok(started.every(img=>img.src.includes('/levels/')));
    const stale=started[0].onload,tex=s.color;
    let disposed=0;tex.addEventListener('dispose',()=>disposed++);
    kit.releaseRegion('shanghai');
    assert.equal(disposed,1);assert.equal(kit.stats().localizedStorefronts,0);
    kit.setQuality('ultra');
    if(stale)stale(); // an older callback may already be queued by the browser
    const other=kit.storefront('shanghai-artcafe');
    await drain(kit);await kit.ready;
    assert.equal(p.color.source,source);assert.equal(kit.maps('pavers'),p);
    assert.ok(!p.color.image.src.includes('/levels/'));
    assert.ok(other.color.image.src.endsWith('/shanghai-artcafe.jpg'));
    assert.equal(kit.stats().pending,0);assert.equal(kit.stats().peakConcurrentDecodes,2);
    let storageReleases=0;p.color.addEventListener('dispose',()=>storageReleases++);
    const mat=kit.material('pavers',{repeat:[2,2]});let cloneReleases=0;mat.map.addEventListener('dispose',()=>cloneReleases++);
    kit.setQuality('low');await drain(kit);await kit.ready;
    assert.ok(storageReleases&&cloneReleases,'size change recreates immutable GPU texture storage');
    assert.equal(p.color.source,source);assert.match(p.color.image.src,/levels\/512/);
    assert.match(p.normal.image.src,/levels\/256/);
    assert.match(other.color.image.src,/levels\/256/);
    kit.releaseRegion('tokyo');
    assert.equal(kit.stats().localizedStorefronts,0);
  }finally{
    kit.dispose();globalThis.document=oldDoc;globalThis.Image=oldImage;
  }
});

test('a stalled optional image expires; the queue recovers and disposal settles readiness',async()=>{
  const oldDoc=globalThis.document,oldImage=globalThis.Image,requests=[],errors=[];
  class PendingImage {
    constructor(){this.width=this.height=256;}
    set src(value){this.url=value;if(value)requests.push(this);}
    get src(){return this.url;}
  }
  globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>({fillRect(){}})})};
  globalThis.Image=PendingImage;
  const kit=createAtlasAssetKit(THREE,{concurrentDecodes:1,decodeTimeoutMs:500,onError:url=>errors.push(url.href)});
  try{
    const map=kit.storefront('tokyo-market'),ready=kit.ready;
    await new Promise(resolve=>setTimeout(resolve,560));
    assert.equal(errors.length,1);assert.equal(requests.length,2);
    requests[1].onload();
    await ready;
    assert.equal(map.color.image.width,1,'stalled artwork retains placeholder');
    assert.equal(map.roughness.image.width,256,'queue was unblocked for packed material map');
    assert.equal(kit.stats().pending,0);
    kit.storefront('seoul-ceramics');const waiting=kit.ready;kit.dispose();
    await waiting;
    assert.equal(kit.stats().pending,0);
  }finally{
    kit.dispose();globalThis.document=oldDoc;globalThis.Image=oldImage;
  }
});
