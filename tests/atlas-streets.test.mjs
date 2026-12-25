import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/vendor/three-r160.1.mjs';
import {createWorld} from '../render/atlas/world.mjs';
import {streetSection,curbHeight,streetFittings,renderStreet} from '../render/atlas/world/streets.mjs';
import {createVehicleGeometries} from '../render/atlas/vehicles.mjs';

const regions=['tokyo','shanghai','seoul'];
function fixtureTerrain(region,ix,iz,x,z){
  const u=((x%52)+52)%52,v=((z%52)+52)%52;
  const foot=u>4.54999&&u<47.45001&&v>4.54999&&v<47.45001;
  return (region==='seoul'?.049*x+.071*z+.023*Math.sin(x*.42)*Math.cos(z*.26):.004*x-.007*z)+(foot?.16:0);
}
const empty=(kind='market')=>({type:'city',district:{kind},lots:[],props:[],trees:[],streetDetails:[]});
function batch(){
  const quads=[],puts=[];return {quads,puts,materials:{},practicals:[],focus:true,quad(mat,p){quads.push({mat,p});},poly(){},put(...args){puts.push(args);}};
}
const almost=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,`${a} vs ${b}`);

test('tapered curb physics agrees with the exact two rendered triangles across regions and negative blocks',()=>{
  let sampled=0;
  for(const region of regions)for(const [ix,iz] of [[0,1],[-2,-3],[3,7],[-8,2]]){
    const b=batch(),base=(x,z)=>fixtureTerrain(region,ix,iz,x,z);
    renderStreet(region,19255,ix,iz,empty(),b,base,base,2,true,()=>false,()=>{},null,()=>empty());
    for(const {mat,p} of b.quads.filter(q=>q.mat==='settPavers')){
      for(const [a,c,d]of [[p[0],p[1],p[2]],[p[0],p[2],p[3]]]){
        // Interior barycentric witnesses (never ambiguous exact step edge).
        const weights=[.26,.31,.43],x=a[0]*weights[0]+c[0]*weights[1]+d[0]*weights[2],
          y=a[1]*weights[0]+c[1]*weights[1]+d[1]*weights[2],z=a[2]*weights[0]+c[2]*weights[1]+d[2]*weights[2];
        if(Math.abs((c[0]-a[0])*(d[2]-a[2])-(c[2]-a[2])*(d[0]-a[0]))<1e-9)continue;
        const h=curbHeight(region,ix,iz,x-ix*52,z-iz*52,base);
        assert.notEqual(h,null);almost(h,y);sampled++;
      }
    }
  }
  assert.ok(sampled>300);
});
test('every regional local/collector/avenue profile leaves real tire, body and mirror clearance',()=>{
  const g=createVehicleGeometries(T);for(const mesh of Object.values(g)){
    mesh.computeBoundingBox();assert.ok(mesh.boundingBox.min.toArray().every(Number.isFinite));
    assert.ok(mesh.boundingBox.max.toArray().every(Number.isFinite));
    assert.ok(mesh.index.array.every(i=>i<mesh.attributes.position.count));
  }
  const halfBody=g.body.boundingBox.max.x*1.035,outerTire=.815*1.035+.207*.5,outerMirror=(1.003+.025*.5)*1.035;
  for(const region of regions)for(let axis=0;axis<2;axis++)for(let line=-16;line<=16;line++){
    const section=streetSection(region,axis,line);
    assert.ok(section.width>=6.619&&section.width<=9.1);
    assert.ok(section.width*.5-(2.06+Math.max(halfBody,outerTire))>=.29,'body/tire touches new curb');
    assert.ok(section.width*.5-(2.06+outerMirror)>=.19,'mirror touches new curb');
  }
  // Tire circles are genuinely round and low-detail radius stays within skin.
  almost(g.tire.boundingBox.max.x,.50,1e-5);
  for(const mesh of Object.values(g))mesh.dispose();
});
test('overhead lines are rendered only to accepted neighboring street poles',()=>{
  const region='tokyo',seed=19255,ix=0,iz=1,base=()=>0,isRiver=()=>false,plan=empty();
  plan.streetDetails=streetFittings(region,seed,ix,iz,plan,isRiver);
  assert.ok(plan.streetDetails.some(v=>v.kind==='pole'));
  const wires=b=>b.puts.filter(p=>p[0]==='neutral'&&p[1]==='taper'&&(Math.abs(p[5]-.039)<1e-7||Math.abs(p[5]-.027)<1e-7));
  const missing=batch();renderStreet(region,seed,ix,iz,plan,missing,base,base,0,false,isRiver,()=>{},null,()=>empty());
  assert.equal(wires(missing).length,0,'unsupported next pole must not generate a span');
  const actual=batch();renderStreet(region,seed,ix,iz,plan,actual,base,base,0,false,isRiver,()=>{},null,(x,z)=>{
    const p=empty();p.streetDetails=streetFittings(region,seed,x,z,p,isRiver);return p;
  });
  assert.ok(wires(actual).length>12,'accepted neighboring poles should connect');
});
test('distant city scenery restores local parallax and retains continuous long-distance fallback',()=>{
  const m=new T.MeshStandardMaterial(),mats=Object.fromEntries('road sidewalk concrete glass metal wood roof water grass paint windowLit lamp'.split(' ').map(name=>[name,m])),s=new T.Scene(),w=createWorld(s,mats,'tokyo','parallax-check');
  try{
    const h=s.getObjectByName('atlas:distant-geography');assert.ok(h);
    const a=h.position.clone();w.update({x:w.spawn.x+25,z:w.spawn.z+21,y:w.spawn.y},'low',0);
    assert.deepEqual(h.position.toArray(),a.toArray(),'near-world skyline must not follow each player step');
    w.update({x:90,y:0,z:44.5},'low',0);const start=h.position.clone();
    w.update({x:91,y:0,z:44.5},'low',0);assert.ok(h.position.distanceTo(start)<1);
    w.update({x:1200,y:0,z:-1700},'low',0);
    assert.ok(Math.abs(h.position.x-1200)<85&&Math.abs(h.position.z+1700)<85,'bounded horizon residency');
  }finally{w.dispose();m.dispose();}assert.equal(s.children.length,0);
});
