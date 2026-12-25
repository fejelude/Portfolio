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
