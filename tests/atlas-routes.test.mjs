import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../js/vendor/three-r160.1.mjs';
import {createWorld} from '../render/atlas/world.mjs';

const cities=['tokyo','shanghai','seoul'];
const keys='road sidewalk concrete glass metal wood roof water grass paint windowLit lamp'.split(' ');
function fixture(city,seed){
  const scene=new THREE.Scene(), material=new THREE.MeshStandardMaterial();
  const world=createWorld(scene,Object.fromEntries(keys.map(k=>[k,material])),city,seed);
  return {world,scene,dispose(){world.dispose();material.dispose();}};
}

// Query the production walking surface and collision oracle, including
// unloaded blocks. This is not a designed connectivity claim based solely
// on landmark endpoints. A playable controller is checked separately.
function reachable(world,targets){
  const minX=-104,maxX=156,minZ=-156,maxZ=104,width=maxX-minX+1,height=maxZ-minZ+1;
  const id=(x,z)=>(z-minZ)*width+x-minX;
  const inside=(x,z)=>x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ;
  const field=new Uint8Array(width*height), seen=new Uint8Array(field.length);
  function point(x,z){
    const k=id(x,z);
    if(!field[k])field[k]=!world.collides(x,z,.34)&&Number.isFinite(world.groundHeight(x,z))?1:2;
    return field[k]===1;
  }
  function edge(a,b){
    let y=world.groundHeight(a.x,a.z);
    for(let i=1;i<=4;i++){
      const t=i/4,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,yy=world.groundHeight(x,z);
      if(!Number.isFinite(yy)||world.collides(x,z,.34)||yy-y>.39)return false;
      y=yy;
    }
    return true;
  }
  const spawn=world.spawn,start={x:Math.round(spawn.x),z:Math.round(spawn.z)};
  assert.ok(inside(start.x,start.z)&&point(start.x,start.z)&&edge(spawn,start),'spawn joins walkable grid');
  const pending=targets.map(t=>({...t,cell:{x:Math.round(t.x),z:Math.round(t.z)}}));
  const todo=[id(start.x,start.z)];seen[todo[0]]=1;
  for(let i=0;i<todo.length&&pending.length;i++){
    const k=todo[i], x=k%width+minX,z=Math.floor(k/width)+minZ;
    for(let t=pending.length-1;t>=0;t--){
      if(pending[t].cell.x===x&&pending[t].cell.z===z&&edge({x,z},pending[t]))pending.splice(t,1);
    }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const u=x+dx,v=z+dz;if(!inside(u,v)||seen[id(u,v)]||!point(u,v))continue;
      if(!edge({x,z},{x:u,z:v}))continue;
      seen[id(u,v)]=1;todo.push(id(u,v));
    }
  }
  return {unreachable:pending.map(t=>t.name),visited:todo.length};
}
for(const city of cities)test(city+' landmark observations connect to traversable streets beyond spawn in two seeds',()=>{
  for(const seed of [20261225,7249511]){
    const f=fixture(city,seed);
    try{
      const targets=[...f.world.landmarks,{name:'South district road',x:40,z:54},{name:'Eastern junction',x:52,z:52}];
      const {unreachable,visited}=reachable(f.world,targets);
      assert.deepEqual(unreachable,[],city+' seed '+seed+' explored '+visited+' reachable cells');
      assert.ok(visited>300);
      // Streaming and Economy LOD must not create physical barriers on the
      // very road we will observe from actual gameplay.
      const signature=targets.map(t=>[f.world.collides(t.x,t.z,.34),f.world.groundHeight(t.x,t.z)]);
      f.world.setEconomy?.(true);
      for(let i=0;i<20;i++)f.world.update({x:40,y:0,z:54},'low',1/60);
      assert.deepEqual(targets.map(t=>[f.world.collides(t.x,t.z,.34),f.world.groundHeight(t.x,t.z)]),signature);
    }finally{f.dispose();}
    assert.equal(f.scene.children.length,0);
  }
});

test('streamed tile-owned geometry and instanced buffers retire during long excursions, not only page close',()=>{
  const f=fixture('tokyo',20261225);
  const w=f.world;assert.ok(w);
  function resident(){
    const groups=new Map();
    f.scene.traverse(o=>{if(o.name?.startsWith('atlas:parcel:'))groups.set(o.name,o);});
    return groups;
  }
  function drain(x,z,q='low'){for(let i=0;i<56;i++)w.update({x,y:0,z},q,1/60);}
  try {
    drain(26,46);const first=resident();
    assert.ok(first.size>0);
    const watched=new Set(),disposed=new Set();
    for(const group of first.values())group.traverse(o=>{
      if(o.userData?.ownedGeometry&&o.geometry)watched.add(o.geometry);
      if(o.isInstancedMesh)watched.add(o);
    });
    assert.ok(watched.size>4,'tracked actual per-chunk resources');
    for(const o of watched)o.addEventListener('dispose',()=>disposed.add(o));
    drain(520,572);const next=resident();
    assert.ok(next.size>0&&next.size<=9);
    assert.ok([...first.keys()].every(key=>!next.has(key)));
    assert.equal(disposed.size,watched.size,'stale tile-owned GPU resources must release');
    drain(-520,-572);assert.ok(resident().size<=9);
    drain(26,46);assert.deepEqual([...resident().keys()].sort(),[...first.keys()].sort());
  }finally{f.dispose();}
  assert.equal(f.scene.children.length,0);
});

test('district field observations come from navigable positions and survive LOD eviction/return',()=>{
  for(const city of cities){
    const f=fixture(city,20261225),w=f.world;
    try{
      const anchor={x:40,y:w.groundHeight(40,54),z:54};
      const a=w.getActivity(anchor);
      assert.ok(a.district.name&&a.district.kind!=='court',city);
      assert.ok(a.points.length>0&&a.points.length<=12);
      assert.equal(new Set(a.points.map(p=>p.id)).size,a.points.length);
      for(const point of a.points){
        assert.ok(point.name&&Number.isFinite(point.y));
        assert.ok(Math.abs(point.distance-Math.hypot(point.x-anchor.x,point.z-anchor.z))<1e-6);
        // Metadata may target a doorway or bench approach but must not guide
        // players into the footprint of a solid object or open water.
        assert.equal(w.collides(point.x,point.z,.20),false,point.name);
      }
      const stable=a.points.map(({id,x,z})=>({id,x,z}));
      for(const [x,z] of [[300,300],[-300,-300],[40,54]]){
        for(let i=0;i<30;i++)w.update({x,y:0,z},'low',1/60);
      }
      assert.deepEqual(w.getActivity(anchor).points.map(({id,x,z})=>({id,x,z})),stable);
      const boxes=w.lightOccluders(anchor.x,anchor.z,35);
      assert.ok(boxes.length>0&&boxes.every(b=>b.x1>b.x0&&b.z1>b.z0&&b.ymax>b.ymin&&Number.isFinite(b.ymin+b.ymax)));
    }finally{f.dispose();}
  }
});

test('ordinary streamed street traffic follows unobstructed local paths without sampled actor-center conflicts',()=>{
  for(const city of cities){
    const f=fixture(city,20261225),w=f.world;let pedestrians=0,vehicles=0;
    try{
      for(const at of [w.spawn,{x:52,z:52},{x:-26,z:-52},{x:40,z:54}]){
        for(let j=0;j<240;j++){
          w.update({...at,y:w.groundHeight(at.x,at.z)},'high',.05);
          if(j%4!==0)continue;
          const actors=w.streetState().actors.filter(a=>Math.hypot(at.x-a.x,at.z-a.z)<35);
          for(let i=0;i<actors.length;i++){
            const a=actors[i],ped=a.kind==='pedestrian';if(ped)pedestrians++;else vehicles++;
            assert.ok([a.x,a.z,a.speed].every(Number.isFinite),city+' '+a.id);
            assert.equal(w.collides(a.x,a.z,ped?.15:.5),false,city+' '+a.id+' static obstacle');
            for(let k=i+1;k<actors.length;k++){
              const b=actors[k],d=Math.hypot(a.x-b.x,a.z-b.z);
              const limit=a.kind!==b.kind?.8:ped?.24:1.6;
              assert.ok(d>=limit,city+' '+a.id+' / '+b.id+' center conflict '+d);
            }
          }
        }
      }
      assert.ok(pedestrians>25&&vehicles>10,'must sample both live pedestrians and vehicles');
    }finally{f.dispose();}
  }
});

test('survey waypoints behind the authored court connect continuously across two streamed road boundaries',()=>{
  for(const city of cities){
    const f=fixture(city,20261225),w=f.world;
    try{
      const route=[w.spawn,{x:26,z:54},{x:40,z:54},{x:52,z:52},{x:52,z:78},{x:52,z:106}];
      for(let i=1;i<route.length;i++){
        const a=route[i-1],b=route[i],segments=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.25));
        let y=w.groundHeight(a.x,a.z);
        for(let j=0;j<=segments;j++){
          const t=j/segments,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,h=w.groundHeight(x,z);
          assert.ok(Number.isFinite(h),city+' actual ground');
          assert.ok(h-y<.39,city+' sudden step across route '+JSON.stringify({x,z,h,y}));
          assert.equal(w.collides(x,z,.40),false,city+' road collision '+JSON.stringify({x,z}));y=h;
        }
      }
    }finally{f.dispose();}
  }
});

test('paused real weather refresh changes umbrellas without displacing the same street actors or advancing world time',()=>{
  for(const city of cities){
    const f=fixture(city,20261225),w=f.world;
    try{
      const at={x:36,z:70,y:w.groundHeight(36,70)};
      for(let i=0;i<240;i++)w.update(at,'high',.05);
      const before=w.streetState().actors,elapsed=w.stats().elapsed;
      assert.ok(before.length>8);
      assert.ok(before.every(v=>v.activity!=='umbrella'));
      w.setConditions(18,'rain');w.update(at,'high',0);
      const rain=w.streetState().actors;
      assert.equal(w.stats().elapsed,elapsed,'paused condition changes are instantaneous not a simulation step');
      const umbrellas=rain.filter(v=>v.activity==='umbrella');
      assert.ok(umbrellas.length>=1,city+' rain has an actual umbrella role in this seeded district');
      let shared=0;
      for(const actor of rain){
        const old=before.find(v=>v.id===actor.id);if(!old)continue;shared++;
        assert.ok(Math.hypot(old.x-actor.x,old.z-actor.z)<.03,city+' paused weather teleported actor '+actor.id);
      }
      assert.ok(shared>6,'not just a respawned set of pedestrians');
      w.setConditions(18,'snow');w.update(at,'high',0);
      assert.equal(w.stats().elapsed,elapsed);
      assert.ok(w.streetState().actors.every(v=>v.activity!=='umbrella'),'rain-only umbrella prop absent in snow');
    }finally{f.dispose();}
  }
});
