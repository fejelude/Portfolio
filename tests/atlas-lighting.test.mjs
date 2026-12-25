import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/vendor/three-r160.1.mjs';
import {neighborhoodProfile} from '../render/atlas/lighting/neighborhood.mjs';
import {installSolarPenumbra} from '../render/atlas/lighting/solar-penumbra.mjs';

test('wall bounds close only their actual angular neighborhood and carry authored tint',()=>{
  const wall={x0:3,x1:5,z0:-2,z1:2,ymin:0,ymax:7,tint:'#a06040'};
  const open=neighborhoodProfile(0,1.5,0,[]),p=neighborhoodProfile(0,1.5,0,[wall]);
  assert.equal(p.count,1);assert.ok(p.openness<open.openness);
  const east=p.horizon.length/2,west=0;
  assert.ok(p.horizon[east]>.65);assert.ok(p.horizon[west]<.09);
  assert.ok(p.walls[east*5]>p.walls[east*5+1]&&p.walls[east*5+1]>p.walls[east*5+2]);
  assert.equal(p.walls[east*5+3],-1);
  const above=neighborhoodProfile(0,10,0,[wall]);assert.equal(above.count,0);
  const moved=neighborhoodProfile(8,1.5,0,[wall]);assert.ok(moved.horizon[west]>.6&&moved.horizon[east]<.09);
});

test('solar filtering augments only the PCFSoft branch and restores the original shared chunk',()=>{
  const initial=T.ShaderChunk.shadowmap_pars_fragment,a=installSolarPenumbra(),b=installSolarPenumbra();
  try{
    const patch=T.ShaderChunk.shadowmap_pars_fragment;
    assert.notEqual(initial,patch);assert.match(patch,/atlasSolarShadow/);assert.match(patch,/shadowRadius>1\.1/);
    assert.equal(patch.match(/float atlasSolarShadow/g).length,1);
    a();assert.equal(T.ShaderChunk.shadowmap_pars_fragment,patch);
  } finally {a();b();}
  assert.equal(T.ShaderChunk.shadowmap_pars_fragment,initial);
});

import {bakeStreetIrradiance,createStreetIrradiance,fixtureActivation} from '../render/atlas/lighting/street-irradiance.mjs';
import {shadowDue,mirrorCadence} from '../render/atlas/lighting/frame-budget.mjs';
const lamp=(x=0,z=0,color=0xffb070,opts={})=>({position:{x,y:2.5,z},source:{power:45,range:7,color,...opts}});
test('street bounce follows authored fixture activation, distance, duplicate emitters and height',()=>{
  const data=new Uint8Array(16*16*4),bounds={x:-8,z:-8,y:-12};
  const read=(x,z)=>data.slice((z*16+x)*4,(z*16+x)*4+4);
  assert.equal(fixtureActivation({},1),0);assert.ok(fixtureActivation({alwaysOn:true},1)>0);
  assert.equal(fixtureActivation({enabled:false,alwaysOn:true},0),0);
  bakeStreetIrradiance([lamp()],bounds,data,16,16,1);assert.ok(data.every(v=>v===0));
  bakeStreetIrradiance([lamp(0,0,0xffb070,{alwaysOn:true})],bounds,data,16,16,1);
  const weak=read(8,8);assert.ok(weak[0]>0&&weak[0]>weak[2]);
  bakeStreetIrradiance([lamp()],bounds,data,16,16,0);const strong=read(8,8);
  assert.ok(strong[0]>weak[0]*2);assert.ok(read(0,0)[0]<strong[0]);
  const height=strong[3]/(.2126*strong[0]+.7152*strong[1]+.0722*strong[2])*32-12;
  assert.ok(Math.abs(height)<2.5,'packed weighted height corresponds to the fixture-lit plane');
  bakeStreetIrradiance([lamp(),lamp()],bounds,data,16,16,0);assert.ok(read(8,8)[0]>strong[0]);
});
test('street field attenuates transport across actual solid bounds without extinguishing all bounce',()=>{
  const data=new Uint8Array(16*16*4),bounds={x:-8,z:-8,y:-12},source=lamp(-2,0);
  const index=(8*16+10)*4;
  bakeStreetIrradiance([source],bounds,data,16,16);const open=data[index];
  bakeStreetIrradiance([source],bounds,data,16,16,0,[{x0:-.7,x1:.8,z0:-3,z1:3,ymin:0,ymax:5}]);
  assert.ok(open>0&&data[index]<open*.4&&data[index]>0);
});
test('street shader composition preserves previous material hooks and clears field on tier/region transition',()=>{
  const g=createStreetIrradiance(),scene=new T.Scene(),m=new T.MeshStandardMaterial(),old=shader=>{shader.vertexShader+='\n// original vertex';shader.fragmentShader+='\n// original fragment';};m.onBeforeCompile=old;
  scene.add(new T.Mesh(new T.BoxGeometry(),m));g.prepare(scene,1,'high',true);
  const shader={vertexShader:'#include <common>\n#include <project_vertex>',fragmentShader:'#include <common>\n#include <lights_fragment_end>',uniforms:{}};
  m.onBeforeCompile(shader,null);assert.match(shader.vertexShader,/original vertex/);assert.match(shader.fragmentShader,/original fragment/);assert.ok(shader.uniforms.atlasStreetIrradiance);
  const cam={position:{x:0,y:1.5,z:0}};
  g.update(cam,[lamp()],1,0,'high',false);assert.equal(g.stats().sources,1);const builds=g.stats().rebuilds;
  g.update(cam,[lamp(0,0,0x9999ff,{range:4})],2,0,'high',false);assert.equal(g.stats().rebuilds,builds+1);
  g.update(cam,[lamp()],3,0,'low',true);assert.equal(g.stats().active,false);assert.equal(g.stats().sources,0);
  g.invalidate();g.update(cam,[lamp()],4,0,'high',false);assert.equal(g.stats().active,true);
  m.dispose();assert.equal(m.onBeforeCompile,old);assert.equal(g.stats().patchedMaterials,0);g.dispose();
});
test('expensive pass scheduling uses movement, sun changes, and frame pressure',()=>{
  const base={quality:'high',still:false,elapsed:.1,distance:0,solarDot:1,frameSeconds:.016};
  assert.equal(shadowDue(base),false);assert.equal(shadowDue({...base,still:true}),true);
  assert.equal(shadowDue({...base,elapsed:.2,distance:.6}),true);
  assert.equal(shadowDue({...base,elapsed:.2,distance:.6,frameSeconds:.085}),false);
  assert.equal(shadowDue({...base,elapsed:.42}),true);assert.ok(mirrorCadence('high',.05)>mirrorCadence('high',.016));
});
