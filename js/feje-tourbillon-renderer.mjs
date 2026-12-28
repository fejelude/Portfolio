import * as T from './vendor/three-r160.1.mjs';
import {buildWatch} from './feje-tourbillon-model.mjs';
import {movementAt,SATELLITES} from './feje-tourbillon-mechanism.mjs';
import {buildCelestialObservatory} from './feje-tourbillon-celestial.mjs';
import {watchPixelRatio} from './feje-tourbillon-quality.mjs';

const fit=(n,min,max)=>Math.min(max,Math.max(min,n));
const views={
 portrait:{target:[0,.31,0],azimuth:1.84,elevation:.79,distance:9.62},
 globe:{target:SATELLITES.earth,azimuth:-2.8,elevation:.36,distance:2.84,tracking:true,relative:true},
 balance:{target:SATELLITES.regulator,azimuth:-.26,elevation:.47,distance:2.96,tracking:true,relative:true},
 exploded:{target:[0,.35,0],azimuth:1.18,elevation:.26,distance:12.4},
 crown:{target:[2.67,0,0],azimuth:1.22,elevation:.46,distance:1.49},
 winding:{target:[.93,-.54,.42],azimuth:1.13,elevation:-1.31,distance:3.1},
 overview:{target:[-.34,-.02,.43],azimuth:.89,elevation:.55,distance:13.5},
 carrier:{target:[0,.62,0],azimuth:.78,elevation:1.23,distance:6.50},
 tourbillon:{target:[-1.41,1.10,.22],azimuth:.11,elevation:.68,distance:3.20,tracking:true},
 escapement:{target:[-1.37,1.14,.22],azimuth:.28,elevation:1.18,distance:2.67,tracking:true},
 gears:{target:[-.14,.63,.08],azimuth:.13,elevation:1.29,distance:3.02,tracking:true,relative:true},
 dial:{target:[SATELLITES.dial[0],.965,SATELLITES.dial[2]],azimuth:-2.78,elevation:.15,distance:1.80,tracking:true},
 orbit:{target:[.57,1.32,-.8],azimuth:.82,elevation:.62,distance:5.85,tracking:true},
 case:{target:[.26,.29,.82],azimuth:1.37,elevation:.16,distance:7.15},
 back:{target:[0,-.38,0],azimuth:1.28,elevation:-1.13,distance:7.28}
};
const yAxis=new T.Vector3(0,1,0);

export function overviewFraming(aspect){
 const blend=fit((aspect-1)/(16/9-1),0,1);
 return {...views.overview,azimuth:.86+.55*blend,elevation:.62-.12*blend,distance:16.7-3.8*blend};
}

function roomEnvironment(renderer){
 const room=new T.Scene();
 room.background=new T.Color(0x1c2330);
 const panel=new T.PlaneGeometry(1,1);
 const sources=[
  [[-3,6,4],[4.2,1.6],0xffd899,4.9],
  [[4,2,2],[1.5,4.6],0xd6e8ff,2.7],
  [[-1,5,-4],[4.3,1.2],0xdce7ff,3.5],
  [[0,.4,7],[4.1,2],0xffe7c9,1.7],
  [[-6,1,-.5],[.8,3.9],0xf1fff9,2.0],
  [[2,5,6],[.38,5.5],0xffffff,4.3],
  [[-4,2,-4],[.42,4.7],0xd6deff,3.6]
 ];
 for(const [position,size,color,power] of sources){
  const m=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)});
  const o=new T.Mesh(panel,m);
  o.position.set(...position);o.scale.set(...size,1);o.lookAt(0,0,0);room.add(o);
 }
 const pmrem=new T.PMREMGenerator(renderer);
 const texture=pmrem.fromScene(room,.045,.1,25);
 pmrem.dispose();panel.dispose();
 for(const o of room.children)o.material.dispose();
 return texture;
}

function disposeScene(scene){
 const buffers=new Set(),materials=new Set(),textures=new Set();
 scene.traverse(o=>{
  if(o.geometry)buffers.add(o.geometry);
  if(Array.isArray(o.material))o.material.forEach(m=>materials.add(m));
  else if(o.material)materials.add(o.material);
 });
 for(const m of materials){
  for(const value of Object.values(m))if(value?.isTexture)textures.add(value);
  m.dispose();
 }
 for(const g of buffers)g.dispose();
 for(const t of textures)t.dispose();
}

export function createWatchRenderer(canvas,{mobile=false}={}){
 const antialias=true;
 const context=canvas.getContext('webgl2',{alpha:true,antialias,depth:true,powerPreference:'low-power'});
 if(!context)return null;
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias});
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.03;
 renderer.setClearColor(0x000000,0);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.10,110);
 let reflection,pendingFrame;
 const rebuildReflections=()=>{
  pendingFrame=null;
  reflection?.dispose();
  reflection=roomEnvironment(renderer);
  scene.environment=reflection.texture;
 };
 const areaLight=(color,power,x,y,z)=>{
  const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
 };
 areaLight(0xffe2ce,2.05,-3,6,4);
 areaLight(0xa8ecff,1.83,3,4,-4);
 areaLight(0xfff5e5,.65,3,1,4);
 scene.add(new T.HemisphereLight(0xd9edf7,0x665044,1.04));
 const observatory=buildCelestialObservatory(scene);
 const watch=buildWatch(scene);
 rebuildReflections();

 const {overview}=views;
 let spread=0,rotation=0,preview=false,tilt=0,lift=0;
 const rim=new T.DirectionalLight(0xffcd87,.82);scene.add(rim);
 const key=new T.SpotLight(0xffdeb0,68,16,.5,.94,2);
 scene.add(key);
 let overviewPose=overviewFraming(4/3);
 const target=new T.Vector3(...overviewPose.target),desiredTarget=target.clone();
 const current={...overviewPose},goal={...overviewPose};
 let width=0,height=0,bufferDirty=true;
 const deviceDpr=typeof devicePixelRatio==='number'?devicePixelRatio:1;
 const maxRenderSize=context.getParameter(context.MAX_RENDERBUFFER_SIZE)||8192;
 // CPU rasterizers otherwise supersample millions of pixels for 90 frames
 // before the adaptive budget can react. Keep the complete mesh on screen.
 const debug=context.getExtension('WEBGL_debug_renderer_info');
 const software=!!debug&&/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(context.getParameter(debug.UNMASKED_RENDERER_WEBGL));
 const params=()=>({dpr:deviceDpr,mobile,width,height,maxRenderSize});
 let scale=1,economy=software,focusDetail=false,activeView=overview;
 let pixelRatio=watchPixelRatio(params());
 let samples=0,cost=0,slowFrames=0,headroom=0;
 const stats={frames:0,triangles:0,drawCalls:0,pixelRatio,economy};
 function applyResolution(){
  const ceiling=software?Math.min(1,Math.sqrt(360000/Math.max(1,width*height))):Infinity;
  pixelRatio=Math.min(ceiling,watchPixelRatio(params()),preview?1.35:Infinity)*scale;
  stats.pixelRatio=pixelRatio;
  bufferDirty=true;
  observatory.setPixelRatio(pixelRatio);
 }
 function resize(w,h){
  if(w<1||h<1||w===width&&h===height)return;
  width=w;height=h;
  camera.aspect=w/h;
  const next=overviewFraming(camera.aspect);
  if(activeView===overview){
   for(const key of ['azimuth','elevation','distance'])goal[key]+=next[key]-overviewPose[key];
   if(!stats.frames)Object.assign(current,goal);
  }
  overviewPose=next;
  camera.fov=2*Math.atan(Math.tan(38*Math.PI/360)/Math.min(1,camera.aspect))*180/Math.PI;
  camera.updateProjectionMatrix();
  applyResolution();
 }
 function focus(name){
  focusDetail=Object.hasOwn(views,name)&&name!=='overview';
  const oldFrame=activeView.relative?watch.carrier.rotation.y:0;
  activeView=views[name]??overview;
  const newFrame=activeView.relative?watch.carrier.rotation.y:0;
  current.azimuth+=oldFrame-newFrame;
  const pose=activeView===overview?overviewPose:activeView;
  desiredTarget.set(...pose.target);
  const turn=pose.azimuth-current.azimuth;
  Object.assign(goal,pose,{azimuth:current.azimuth+Math.atan2(Math.sin(turn),Math.cos(turn))});
 }
 function settleCamera(delta,immediate){
  const weight=immediate?1:1-Math.exp(-Math.max(.005,delta)*(preview?4.25:7.5));
  target.lerp(desiredTarget,weight);
  let moving=target.distanceToSquared(desiredTarget)>.000001;
  for(const key of ['azimuth','elevation','distance']){
   current[key]+=(goal[key]-current[key])*weight;
   moving ||= Math.abs(goal[key]-current[key])>.001;
  }
  const e=fit(current.elevation+lift,-1.44,1.5),a=current.azimuth+tilt+(activeView.relative?watch.carrier.rotation.y:0),d=current.distance;
  camera.position.set(target.x+d*Math.cos(e)*Math.sin(a),target.y+d*Math.sin(e),target.z+d*Math.cos(e)*Math.cos(a));
  camera.lookAt(target);
  return moving;
 }
 return {
  preview(value){
   if(preview===value)return;
   preview=value;
   samples=cost=slowFrames=headroom=0;
   if(!preview)scale=1;
   applyResolution();
  },
  wind(by){rotation+=by;},
  resize,focus,stats,rebuildReflections,
  canDraw(){
   if(!pendingFrame)return true;
   if(context.clientWaitSync(pendingFrame,0,0)===context.TIMEOUT_EXPIRED)return false;
   context.deleteSync(pendingFrame);pendingFrame=null;
   return true;
  },
  orbit(dx,dy){
   goal.azimuth+=dx;
   goal.elevation=fit(goal.elevation+dy,-1.40,1.49);
  },
  zoom(factor){goal.distance=fit(goal.distance*factor,focusDetail?.74:1.65,21)},
  draw(seconds,delta,immediate=false,skySeconds=seconds,paintInterval=delta,hour=12,look={x:0,y:0}){
   const start=performance.now();
   if(bufferDirty&&width>0&&height>0){
    // Resize and draw in one task so a compositor never receives a cleared
    // backing buffer while the stage changes aspect or settles on screen.
    renderer.setDrawingBufferSize(width,height,pixelRatio);
    bufferDirty=false;
   }
   watch.update(movementAt(seconds));
   const goalSpread=Number(activeView===views.exploded);
   spread+=(goalSpread-spread)*(immediate?1:1-Math.exp(-delta*5));
   watch.split(spread);watch.wind(rotation);watch.hour(hour);
   const sun=Math.max(0,Math.cos((hour-12)*Math.PI/12));
   rim.intensity=.45+.56*sun;rim.position.set(5*Math.cos(skySeconds*.09),3,5*Math.sin(skySeconds*.09));
   if(activeView.tracking)desiredTarget.set(...activeView.target).applyAxisAngle(yAxis,watch.carrier.rotation.y);
   observatory.update(skySeconds,{economy,focus:focusDetail&&activeView!==views.portrait,sun,hour});
   const sway=preview&&!immediate,weight=immediate?1:1-Math.exp(-delta*5);
   key.position.set(-2.8+2.4*Math.sin(skySeconds*Math.PI/10),5.7,2.3);
   tilt+=((sway ? .28*look.x+.09*Math.sin(skySeconds*Math.PI/10):0)-tilt)*weight;
   lift+=((sway ? -.15*look.y+.034*Math.cos(skySeconds*Math.PI/10):0)-lift)*weight;
   const settling=settleCamera(delta,immediate)||Math.abs(goalSpread-spread)>.001;
   renderer.render(scene,camera);
   if(pendingFrame)context.deleteSync(pendingFrame);
   pendingFrame=context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE,0);
   context.flush();
   stats.frames++;stats.triangles=renderer.info.render.triangles;stats.drawCalls=renderer.info.render.calls;
   samples++;cost+=performance.now()-start;
   if(paintInterval>.066&&paintInterval<.8)slowFrames++;
   if(samples===90){
    if(cost/samples>26||slowFrames>63){
     headroom=0;
     if(!economy)economy=true;
     else if(scale>.76){scale=Math.max(.76,scale-.08);applyResolution();}
    }else if(cost/samples<11&&slowFrames<5){
     if(++headroom===3){
      if(scale<1){scale=Math.min(1,scale+.08);applyResolution();}
      else economy=false;
      headroom=0;
     }
    }else headroom=0;
    stats.economy=economy;
    samples=0;cost=0;slowFrames=0;
   }
   return settling;
  },
  dispose(){
   if(pendingFrame)context.deleteSync(pendingFrame);
   observatory.dispose();reflection?.dispose();disposeScene(scene);renderer.dispose();renderer.forceContextLoss();
  }
 };
}
