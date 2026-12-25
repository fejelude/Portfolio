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
