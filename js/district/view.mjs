import * as T from '../vendor/three-r160.1.mjs';
import {miniatures} from './miniatures.mjs';
import {ease} from '../sculpt.mjs';
import {traffic} from './traffic.mjs';
import {district,accessible,home} from './routes.mjs';
import {town,coupe} from './city.mjs';
import {random} from './mesh.mjs';
import {SPARKS,STOPS,ALL} from './drive.mjs';

// Two instanced batches for rain and tire smoke, around the active car.
function roadEffects(scene){
  const create=(shape,count,opacity,color)=>{
    const mesh=new T.InstancedMesh(shape,new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false}),count);
    mesh.frustumCulled=false;scene.add(mesh);return mesh;
  };
  const mist=create(new T.IcosahedronGeometry(1,0),20,.19,0xe8dcff);
  const drop=create(new T.BoxGeometry(.012,.34,.012),240,.26,0xbceeff);
  const tmp=new T.Object3D();
  let slip=0;
  return (run,t,active,dt)=>{
    const drift=Math.hypot(run.vx,run.vz)>6&&(Math.abs(run.steer)>.49||run.brake);
    slip=Math.max(0,Math.min(1,slip+dt*(drift?6:-3)));
    mist.visible=active&&slip>.02;
    if(mist.visible){
      const sin=Math.sin(run.heading),cos=Math.cos(run.heading);
      for(let i=0;i<mist.count;i++){
        const age=(t*1.8+i*.143)%1,d=.75+age*2.1,side=(i%2?1:-1)*(.48+age*.4);
        tmp.position.set(run.x-sin*d+cos*side,.15+age*.44,run.z-cos*d-sin*side);
        tmp.rotation.set(age*4,i,0);tmp.scale.setScalar((.12+age*.17)*slip);
        tmp.updateMatrix();mist.setMatrixAt(i,tmp.matrix);
      }
      mist.instanceMatrix.needsUpdate=true;
    }
    drop.visible=active;
    if(drop.visible){
      drop.material.opacity=.22+.13*Math.sin(t*.29);
      tmp.scale.setScalar(1);tmp.rotation.set(-.09,0,.13);
      for(let i=0;i<drop.count;i++){
        const a=i*36.71+t*1.4,b=i*17.39;
        tmp.position.set(a-40*Math.round((a-run.x)/40),12-(t*12+i*7.39)%12,b-40*Math.round((b-run.z)/40));
        tmp.updateMatrix();drop.setMatrixAt(i,tmp.matrix);
      }
      drop.instanceMatrix.needsUpdate=true;
    }
  };
}
export function createView(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'default'});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-20,20,20,-20,.1,145);
  const effects=roadEffects(scene);
  const city=town(),car=coupe(),goldCar=coupe(true),target=new T.Vector3(),coords=new T.Vector3();
  scene.add(city,car,goldCar);
  const descent=new T.PerspectiveCamera(18,1,.06,210);
  let settled=false,framing=0;
  const streetCamera=new T.PerspectiveCamera(62,1,.055,180);
  const mirrorCamera=new T.PerspectiveCamera(),look=new T.Vector3();
  const haze=new T.Fog(0x594071,14,52);
  let sector,loading=false,previousRun,focus=0,activeCamera=camera,invalidated,fail;
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const software=debug&&/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const mini=miniatures(scene,city,renderer,software);
  const load=()=>{
    if(loading||sector)return;
    loading=true;
    Promise.all([import('./streets.mjs'),import('./sky.mjs'),import('./transit.mjs')]).then(([{streets},{sky,boulevard},{transit}])=>{
      if(!invalidated)return;
      const flow=traffic(),blocks=streets(),dome=sky(),road=boulevard(),rail=transit();
      const mirror=!software?new T.WebGLRenderTarget(256,144,{depthBuffer:true}):null;
      scene.add(flow.root,blocks.root,dome,road,rail.root);
      sector={flow,blocks,dome,road,mirror,rail};
      invalidated();
    }).catch(()=>{if(invalidated)fail();});
  };
  const arch=new T.Mesh(new T.TorusGeometry(1.94,.08,6,48),new T.MeshBasicMaterial({color:0x77ffee}));scene.add(arch);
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
    const hero=canvas.closest('#fj-stage'),ultra=hero&&mini.quality===2;
    ratio=Math.min(ultra?Math.max(1.65,window.devicePixelRatio):window.devicePixelRatio||1,ultra?2.75:2,Math.sqrt((ultra?3500000:1550000)/(w*h)))*quality;
    renderer.setSize(Math.max(1,Math.floor(w*ratio)),Math.max(1,Math.floor(h*ratio)),false);
  }
  function draw(run,time,yaw,playing,reduced,dt,chase=false,options={}){
    const {flight=playing?1:0,zoomFactor=1,pitchAngle=.65,held=false}=options;
    const p=ease(flight),flying=playing&&flight<1;
    const source=options.source;
    const frameAspect=flying&&source?T.MathUtils.lerp(source.width,width,p)/T.MathUtils.lerp(source.height,height,p):aspect;
    const amount=mini.update(time,dt,!playing,reduced,held);
    if(mini.busy)invalidated?.();
    if(playing&&!sector&&!loading)load();
    const tour=playing&&!!sector&&p>.001,street=tour&&chase;
    const start=previousRun!==run||activeCamera!==(street?streetCamera:camera);
    previousRun=run;activeCamera=street?streetCamera:camera;
    // Bring the model to the parked vehicle on a distant return. Never fly the
    // camera across kilometres of unstreamed road to get back to the stage.
    const remote=playing&&Math.hypot(run.x,run.z)>12;
    const cx=remote?run.x:0,cz=remote?run.z:0;
    city.position.set(cx,0,cz);
    if(remote){city.scale.y*=1-.999*ease(p/.47);city.visible=city.visible&&p<.47}
    city.barriers.visible=city.base.visible=p<.2;
    if(sector){
      const {blocks,road,dome}=sector;
      sector.flow.root.visible=street;
      blocks.root.visible=road.visible=tour;dome.visible=sector.rail.root.visible=street;
      if(street)sector.rail.update(run,time);
      if(playing){
        const pending=blocks.update(run.x,run.z,time);
        settled=!pending;
        if(pending)invalidated?.();
        blocks.root.scale.y=.001+.999*ease((p-.16)/.68);
        sector.flow.root.visible=sector.rail.root.visible=street&&p>.75;
        road.position.set(run.x,.005,run.z);
        road.material.uniforms.reflecting.value=0;
      }
    }
    scene.fog=street?haze:null;
    haze.near=14+86*(1-p);haze.far=52+90*(1-p);
    const smoothing=first||reduced?1:1-Math.exp(-dt*6);
    first=false;
    zoom+=((playing?1:0)-zoom)*smoothing;
    const follow=playing?1:0;
    const lift=playing?0:[0,.96,1.42,3.32,0,1.33,0][mini.wanted];
    framing+=(lift-framing)*(reduced?1:smoothing);
    target.set(run.x*follow,1.65-zoom*.66+framing,run.z*follow);
    horizon.lerp(target,start?1:smoothing);
    const span=Math.max(33+framing*.93,41.4/frameAspect)/zoomFactor;
    const half=T.MathUtils.lerp(span,Math.max(24,16/aspect),playing?p:0)*.5;
    camera.left=-half*aspect;camera.right=half*aspect;
    camera.top=half;camera.bottom=-half;
    camera.updateProjectionMatrix();
    const pitch=playing&&!chase?pitchAngle+(1.53-pitchAngle)*p:pitchAngle;
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(60).add(horizon);
    camera.lookAt(horizon);
    if(street){
      const diff=run.heading-focus;
      focus+=Math.atan2(Math.sin(diff),Math.cos(diff))*(start||reduced?1:1-Math.exp(-dt*9));
      const dx=Math.sin(focus),dz=Math.cos(focus);
      const boom=aspect<.8?4.65:4.48;
      let behind=boom;
      for(let r=.55;r<boom;r+=.13){
        if(!accessible(run.x-r*dx,run.z-r*dz,2.08)){behind=r-.17;break;}
      }
      sector.arm=start||reduced?behind:Math.min(behind,sector.arm+(behind-sector.arm)*(1-Math.exp(-dt*5)));
      behind=sector.arm;
      const blocked=1-behind/boom;
      const y=1.72+blocked*3.6;
      const cam=streetCamera;
      cam.aspect=aspect;
      cam.fov=(aspect<.8?77:62)+Math.min(9,Math.hypot(run.vx,run.vz)*.39);
      cam.updateProjectionMatrix();
      cam.position.set(run.x-behind*dx,y,run.z-behind*dz);
      look.set(run.x+dx*(2.9-2.75*blocked),1.34-blocked*.69,run.z+dz*(2.9-2.75*blocked));
      cam.lookAt(look);
      const row=Math.round(run.z/6),column=Math.round(run.x/6);
      if(sector.row!==row||sector.column!==column){
        sector.row=row;sector.column=column;sector.area=district(column*6,row*6);
      }
      sector.flow.update(run,time,sector.area.code);
      sector.dome.update(cam.position,time,sector.area);
    }
    if(flying&&chase){
      // The initial frustum subtends exactly the miniature's orthographic height.
      // Narrow the boom in log space to avoid racing through the last few metres.
      const eye=streetCamera.position,angle=street?Math.atan2(eye.x-run.x,eye.z-run.z):yaw;
      const a=yaw+Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw))*p;
      const end=street?Math.max(.2,Math.hypot(eye.x-run.x,eye.z-run.z)):4.48;
      const far=span/(2*Math.tan(.12));
      descent.aspect=frameAspect;descent.far=Math.max(260,far+160);
      descent.fov=T.MathUtils.lerp(.24*180/Math.PI,streetCamera.fov,p);
      const scale=(1-p)*Math.tan(.12)/Math.tan(descent.fov*Math.PI/360);
      const distance=end*p+far*Math.cos(pitchAngle)*scale;
      const height=1.65*(1-p)+(street?eye.y:1.72)*p+far*Math.sin(pitchAngle)*scale;
      descent.position.set(T.MathUtils.lerp(cx,run.x,p)+Math.sin(a)*distance,height,T.MathUtils.lerp(cz,run.z,p)+Math.cos(a)*distance);
      target.set(cx,1.65,cz);if(street)target.lerp(look,p);
      haze.near+=far*scale;haze.far+=far*scale;
      descent.lookAt(target);descent.updateProjectionMatrix();activeCamera=descent;
      if(street)sector.dome.position.copy(descent.position);
    }
    arch.visible=playing&&!!run.race;
    if(arch.visible){
      const [x,z]=run.race.points[run.race.gate];
      arch.position.set(x,.3,z);arch.rotation.set(street?0:Math.PI/2,street&&run.race.gate%2?Math.PI/2:0,0);
    }
    effects(run,time,street&&!reduced&&!software&&ratio>.65,dt);
    const gold=run.found===ALL;
    car.visible=!gold&&amount>.02;goldCar.visible=gold&&amount>.02;
    const vehicle=gold?goldCar:car;
    vehicle.position.set(T.MathUtils.lerp(cx,run.x,p),.03,T.MathUtils.lerp(cz,run.z,p));
    const facing=chase?run.heading:run.angle;
    vehicle.rotation.y=1.95+p*Math.atan2(Math.sin(facing-1.95),Math.cos(facing-1.95));
    vehicle.scale.setScalar(Math.max(.001,amount));
    vehicle.animate(playing?run:null,time);
    vehicle.rotation.z=street&&!reduced?run.steer*Math.min(.05,Math.hypot(run.vx,run.vz)*.004):0;
    vehicle.rotation.x=street&&!reduced?run.pitch||0:0;
    ring.position.set(run.x,.078,run.z);ring.visible=playing&&!street&&!flying;
    ring.material.color.set(run.found===ALL?0xffd864:0xe4e7ff);
    for(let i=0;i<gems.length;i++){
      const item=gems[i];item.visible=amount>.8&&!(run.found&(1<<i));
      item.position.x=SPARKS[i][0]+(playing?T.MathUtils.lerp(cx,run.city[2],p):0);
      item.position.z=SPARKS[i][1]+(playing?T.MathUtils.lerp(cz,run.city[3],p):0);
      item.position.y=.86+.14*Math.sin(time*2+i);item.rotation.y=time*1.8+i;
    }
    for(let i=0;i<markers.length;i++){
      const marker=markers[i];marker.visible=amount>.8&&(!playing||run.city===home);
      marker.rotation.y=-time*1.6;
      marker.position.y=1.45+.2*Math.sin(time*2.4+i);
      marker.scale.setScalar(run.nearby===i?1.5:1);
    }
    if(!start&&picked!==undefined&&run.found>picked&&!reduced){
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
      attr.setXYZ(i,seeds[n]+Math.sin(a)*1.26,15-(seeds[n+1]+time*(gold?2.8:.63))%15,seeds[n+2]+Math.cos(a)*.6);
    }
    attr.needsUpdate=true;
    petals.material.sizeAttenuation=false;fountain.material.sizeAttenuation=false;
    petals.visible=street&&sector.area.code==="JPN";
    petals.position.set(playing?run.x:0,0,playing?run.z:0);
    if(street&&!flying&&sector.mirror&&ratio>.58){
      const {mirror,road,dome}=sector,uniforms=road.material.uniforms;
      const s=Math.min(.38,500/width,380/height);
      mirror.setSize(Math.ceil(width*s),Math.ceil(height*s));
      mirrorCamera.copy(streetCamera);mirrorCamera.position.y*=-1;
      look.y*=-1;mirrorCamera.lookAt(look);dome.position.copy(mirrorCamera.position);
      road.visible=false;renderer.setRenderTarget(mirror);renderer.render(scene,mirrorCamera);
      renderer.setRenderTarget(null);road.visible=true;dome.position.copy(streetCamera.position);
      uniforms.mirror.value=mirror.texture;uniforms.reflecting.value=1;
      uniforms.pixel.value.set(canvas.width,canvas.height);
    }
    renderer.render(scene,activeCamera);
  }
  function point(x,y,z){
    coords.set(x,y,z).project(activeCamera);
    return [(1+coords.x)*width/2,(1-coords.y)*height/2];
  }
  function dispose(){
    invalidated=null;sector?.mirror?.dispose();sector?.blocks.dispose();
    const resources=new Set();
    scene.traverse(o=>{
      if(o.isInstancedMesh)resources.add(o);
      if(o.isLight&&o.shadow)resources.add(o.shadow);
      if(o.material?.normalMap)resources.add(o.material.normalMap);
      if(o.material?.roughnessMap)resources.add(o.material.roughnessMap);
      if(o.geometry&&!o.isSprite)resources.add(o.geometry);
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
    const object=mini.pick(caster);
    if(object>=0)return object+STOPS.length;
    if(!city.visible)return -1;
    const hit=caster.intersectObject(city.children[0],false)[0]?.point;
    return hit?STOPS.findIndex(s=>Math.abs(hit.x-s.x)<4.3 && Math.abs(hit.z-s.z)<4.3):-1;
  }
  return {resize,draw,point,pick,dispose,mini,ready:()=>settled&&mini.ready,connect(fn,onError){invalidated=fn;fail=onError;},prepare:load};
}
