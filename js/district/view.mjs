import * as T from '../vendor/three-r160.1.mjs';
import {town,coupe} from './city.mjs';
import {random} from './mesh.mjs';
import {SPARKS,STOPS,ALL} from './drive.mjs';

export function createView(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-20,20,20,-20,.1,145);
  const city=town(),car=coupe(),goldCar=coupe(true),target=new T.Vector3(),coords=new T.Vector3();
  scene.add(city,car,goldCar);
  const stone=new T.OctahedronGeometry(.4);
  // Shade each face once. The glint moves with the actual crystal rotation.
  const faceted=[];
  for(let i=0;i<stone.attributes.normal.count;i++){
    const n=stone.attributes.normal;
    const color=new T.Color(n.getY(i)>0?(n.getX(i)>0?0xfff6c2:0xffdb49):(n.getZ(i)>0?0xffad37:0xff8029));
    faceted.push(color.r,color.g,color.b);
  }
  stone.setAttribute('color',new T.Float32BufferAttribute(faceted,3));
  const goldMaterial=new T.MeshBasicMaterial({vertexColors:true});
  const gems=SPARKS.map(([x,z])=>{
    const mesh=new T.Mesh(stone,goldMaterial);
    mesh.position.set(x,.86,z);mesh.scale.y=1.51;scene.add(mesh);return mesh;
  });
  const markers=STOPS.map(stop=>{
    const diamond=new T.Mesh(stone,new T.MeshBasicMaterial({color:stop.color}));
    diamond.position.set(stop.gate[0],1.45,stop.gate[1]);
    scene.add(diamond);return diamond;
  });
  const rnd=random(2027),seeds=new Float32Array(144*3);
  for(let i=0;i<seeds.length;i+=3){
    seeds[i]=(rnd()-.5)*39;seeds[i+1]=rnd()*15;seeds[i+2]=(rnd()-.5)*36;
  }
  const sparks=new T.BufferGeometry();
  const attr=new T.BufferAttribute(seeds.slice(),3).setUsage(T.DynamicDrawUsage);
  sparks.setAttribute('position',attr);
  const petals=new T.Points(sparks,new T.PointsMaterial({size:2.1,transparent:true,opacity:.68,color:0xffb8e7,depthWrite:false}));
  scene.add(petals);
  const ring=new T.Mesh(new T.RingGeometry(.93,1.03,40),new T.MeshBasicMaterial({color:0xe4e7ff,side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;scene.add(ring);
  const horizon=new T.Vector3(0,1.65,0);
  const burst=new T.BufferGeometry();
  const spray=new T.BufferAttribute(new Float32Array(3*48),3).setUsage(T.DynamicDrawUsage);
  burst.setAttribute('position',spray);
  const fountain=new T.Points(burst,new T.PointsMaterial({size:4,color:0xffdb74,transparent:true,depthWrite:false}));
  fountain.frustumCulled=false;scene.add(fountain);
  let picked,burstAt=-5,originX=0,originZ=0;
  let width=1,height=1,aspect=1,zoom=0,ratio=1,first=true;
  function resize(w,h,quality){
    width=w;height=h;aspect=w/h;
    ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(1550000/(w*h)))*quality;
    renderer.setSize(Math.max(1,Math.floor(w*ratio)),Math.max(1,Math.floor(h*ratio)),false);
  }
  function draw(run,time,yaw,playing,reduced,dt){
    const ease=first||reduced?1:1-Math.exp(-dt*6);
    first=false;
    zoom+=((playing?1:0)-zoom)*ease;
    const follow=zoom*(reduced?0:Math.min(1,.77+Math.max(0,1-aspect)*.37));
    target.set(run.x*follow,1.65-zoom*.66,run.z*follow);
    horizon.lerp(target,ease);
    const span=Math.max(33,41.4/aspect);
    const half=T.MathUtils.lerp(span,Math.max(21,17/aspect),reduced?0:zoom)*.5;
    camera.left=-half*aspect;camera.right=half*aspect;
    camera.top=half;camera.bottom=-half;
    camera.updateProjectionMatrix();
    // Rise above the skyline on the back street so towers cannot hide the car.
    const rise=T.MathUtils.smoothstep(-run.z,3,10);
    const pitch=.65+zoom*((reduced?1.52:1.04+rise*.46)-.65);
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(60).add(horizon);
    camera.lookAt(horizon);
    const gold=run.found===ALL;
    car.visible=!gold;goldCar.visible=gold;
    const vehicle=gold?goldCar:car;
    vehicle.position.set(run.x,.03,run.z);vehicle.rotation.y=run.angle;
    vehicle.rotation.z=-Math.min(.06,Math.hypot(run.vx,run.vz)*.004)*Math.sin(run.distance*3);
    ring.position.set(run.x,.078,run.z);ring.visible=playing;
    ring.material.color.set(run.found===ALL?0xffd864:0xe4e7ff);
    for(let i=0;i<gems.length;i++){
      const item=gems[i];item.visible=!(run.found&(1<<i));
      item.position.y=.86+.14*Math.sin(time*2+i);item.rotation.y=time*1.8+i;
    }
    for(let i=0;i<markers.length;i++){
      const marker=markers[i];
      marker.rotation.y=-time*1.6;
      marker.position.y=1.45+.2*Math.sin(time*2.4+i);
      marker.scale.setScalar(run.nearby===i?1.5:1);
    }
    if(picked!==undefined&&run.found>picked&&!reduced){
      burstAt=time;originX=run.x;originZ=run.z;
    }
    picked=run.found;
    const age=time-burstAt;
    fountain.visible=age<.86&&!reduced;
    if(fountain.visible){
      for(let i=0;i<spray.count;i++){
        const a=i*2.4,r=(.85+seeds[i+1]*.25)*age*(gold?2.5:1);
        spray.setXYZ(i,originX+Math.sin(a)*r,.5+(5+i%5)*age-6*age*age,originZ+Math.cos(a)*r);
      }
      spray.needsUpdate=true;fountain.material.opacity=1-age/.86;fountain.material.size=ratio*4;
    }
    petals.material.color.set(gold?0xffdf72:0xffb8e7);
    petals.material.size=(gold?3.7:1.9)*ratio;
    for(let i=0;i<attr.count;i++){
      const n=i*3,a=time*.46+i;
      attr.setXYZ(i,seeds[n]+Math.sin(a)*1.26,(seeds[n+1]+time*(gold?2.8:.39))%15,seeds[n+2]+Math.cos(a)*.6);
    }
    attr.needsUpdate=true;
    renderer.render(scene,camera);
  }
  function point(x,y,z){
    coords.set(x,y,z).project(camera);
    return [(1+coords.x)*width/2,(1-coords.y)*height/2];
  }
  function dispose(){
    const resources=new Set();
    scene.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.material){
        resources.add(o.material);
        const map=o.material.map||o.material.uniforms?.falloff?.value;
        if(map)resources.add(map);
      }
    });
    resources.forEach(r=>r.dispose());
    renderer.dispose();
  }
  const caster=new T.Raycaster();
  function pick(x,y){
    caster.setFromCamera({x:x*2/width-1,y:1-y*2/height},camera);
    const hit=caster.intersectObject(city.children[0],false)[0]?.point;
    return hit?STOPS.findIndex(s=>Math.abs(hit.x-s.x)<4.3 && Math.abs(hit.z-s.z)<4.3):-1;
  }
  return {resize,draw,point,pick,dispose};
}
