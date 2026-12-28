import * as T from '../vendor/three-r160.1.mjs';
import {kit,group,lights,clamp,seed,free} from '../sculpt.mjs';

const scenes={
 room:()=>import('./bedroom.mjs'),os:()=>import('./bedroom.mjs'),
 universe:()=>import('./cosmos.mjs'),lab:()=>import('./workbench.mjs'),
 tokyo:()=>import('./crossing.mjs'),particles:()=>import('./swarm.mjs')
};
const none=()=>{};
export function device(canvas,preview=false){
 const renderer=new T.WebGLRenderer({canvas,antialias:!preview,powerPreference:preview?'low-power':'default',alpha:false});
 renderer.outputColorSpace=T.SRGBColorSpace;
 return renderer;
}
export async function stage3d(id,api){
 const mod=await scenes[id]();
 const preview=!api,scene=new T.Scene(),root=group(scene);
 const camera=new T.PerspectiveCamera(39,1.6,.035,220),light=lights(scene);
 const tools=kit(root,preview),pick=new T.Raycaster(),cursor=new T.Vector2(),rand=seed(523);
 const state={yaw:.58,pitch:.37,zoom:1,distance:12,target:new T.Vector3(),min:-.5,max:1.28,spin:false,pan:0};
 const aim=state.target.clone(),eye=new T.Vector3();
 let range=state.distance;
 let first=true,heading=0,tilt=0,zoom=1;
 const app=api||{tier:()=>'Low',say:none,discover:none,beep:none,invalidate:none};
 function hot(obj,action){obj.userData.action=action;return obj}
 function set(x,y,z,distance,yaw,pitch){
  state.target.set(x,y,z);Object.assign(state,{distance,yaw,pitch,zoom:1});
 }
 const lifetime=new AbortController();
 const play=mod.build({...tools,id,scene,root,camera,light,hot,state,set,rand,preview,api:app});
 tools.finish();
 const zoomTo=value=>{state.zoom=clamp(value,.58,3.2);sync()};
 let x,y,z;
 function sync(){x?.updateValue(state.yaw*180/Math.PI);y?.updateValue(state.pitch*180/Math.PI);z?.updateValue(state.zoom)}
 function orbit(dx,dy){
  play.stop?.();
  state.yaw+=dx;state.yaw=Math.atan2(Math.sin(state.yaw),Math.cos(state.yaw));
  state.pitch=clamp(state.pitch+dy,state.min,state.max);sync();
 }
 function controls(surface){
  play.controls?.();
  app.controls.addEventListener('change',sync,{signal:lifetime.signal});
  app.controls.addEventListener('click',sync,{signal:lifetime.signal});
  if(!play.customCamera){
   const restore={...state,target:state.target.clone()};
   z=app.range('Zoom',.58,3.2,1,.02,zoomTo);
   x=app.range('Orbit horizontal',-180,180,0,1,v=>{play.stop?.();state.yaw=v*Math.PI/180});
   y=app.range('Orbit vertical',Math.ceil(state.min*57.296),Math.floor(state.max*57.296),0,1,v=>state.pitch=v*Math.PI/180);
   app.button('Reset view',()=>{Object.assign(state,restore,{target:restore.target.clone()});play.reset?.();sync()});
   sync();
   app.drag(surface,(dx,dy,point)=>{if(!point&&play.pan&&dx){play.pan(dx);sync();return}orbit(-5.2*dx/surface.width,3.1*dy/surface.height)},k=>zoomTo(state.zoom*k));
   surface.addEventListener('wheel',e=>{
    if(document.activeElement!==surface||e.ctrlKey)return;
    const next=clamp(state.zoom*Math.exp(-e.deltaY*.001),.58,3.2);
    if(next===state.zoom)return;
    e.preventDefault();zoomTo(next);app.invalidate();
   },{passive:false});
  }
  surface.addEventListener('keydown',e=>{if(play.key?.(e.key)){e.preventDefault();app.invalidate()}});
  let press=null;
  function local(e){
   const r=surface.getBoundingClientRect();
   cursor.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
   pick.setFromCamera(cursor,camera);
  }
  function action(e){
   local(e);
   for(const hit of pick.intersectObjects(root.children,true)){
    let obj=hit.object,fn;
    while(obj){if(!obj.visible){fn=null;break}fn=fn||obj.userData.action;obj=obj.parent}
    if(fn)return fn;
   }
  }
  surface.addEventListener('pointerdown',e=>{
   press=e.isPrimary?[e.clientX,e.clientY]:null;
   local(e);play.point?.(pick.ray,true);app.invalidate();
  });
  let lastHit=0;
  surface.addEventListener('pointermove',e=>{
   if(press&&Math.hypot(e.clientX-press[0],e.clientY-press[1])>5)press=null;
   if(play.point){local(e);play.point(pick.ray,false);app.invalidate()}
   else if(!e.buttons&&e.pointerType==='mouse'&&e.timeStamp-lastHit>48){
    lastHit=e.timeStamp;surface.style.cursor=action(e)?'pointer':'grab';
   }
  });
  surface.addEventListener('pointercancel',()=>{press=null;play.leave?.()});
  surface.addEventListener('pointerleave',()=>play.leave?.());
  surface.addEventListener('pointerup',e=>{
   if(press&&Math.hypot(e.clientX-press[0],e.clientY-press[1])<6){
    const fn=action(e);if(fn){fn();sync();app.invalidate()}
   }
   press=null;
  });
 }
 function render(renderer,t,dt,lean=0){
  play.update?.(dt,t);
  const k=first||!dt||play.nextFrameDelay?1:1-Math.exp(-dt*10);
  heading+=Math.atan2(Math.sin(state.yaw-heading),Math.cos(state.yaw-heading))*k;
  tilt+=(state.pitch-tilt)*k;zoom+=(state.zoom-zoom)*k;
  aim.lerp(state.target,k);
  range+=(state.distance-range)*k;
  const a=heading+lean+(preview?.135*Math.sin(.63*t):0),d=range/zoom;
  eye.set(Math.sin(a)*Math.cos(tilt),Math.sin(tilt),Math.cos(a)*Math.cos(tilt)).multiplyScalar(d);
  camera.position.copy(aim).add(eye);camera.lookAt(aim);
  renderer.render(scene,camera);first=false;
 }
 return {render,controls,play,dispose(){lifetime.abort();play.dispose?.();free(scene)}};
}

export async function mount3d(id,api,existing){
 const canvas=existing||api.canvas(800,500);
 const renderer=device(canvas);
 let world;
 try{world=await stage3d(id,api);if(canvas.isConnected)world.controls(canvas)}
 catch(e){renderer.dispose();world?.dispose();throw e}
 canvas.className='iw-3d';
 const context=renderer.getContext();
 let lastTime=0,dead=false,backup,previous;
 const resize=()=>{
  const w={Low:480,Medium:880,High:1600}[api.tier()]||880;
  renderer.setSize(w,Math.round(w/1.6),false);
 };
 // Preserve a usable surface while the browser rebuilds GPU resources.
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();if(dead)return;
  backup=document.createElement('canvas');backup.width=canvas.width;backup.height=canvas.height;
  const c=backup.getContext('2d');c.fillStyle='#191327';c.fillRect(0,0,backup.width,backup.height);
  c.fillStyle='#dfcbff';c.font='18px sans-serif';c.fillText('Reconnecting to 3D…',28,48);
  canvas.replaceWith(backup);api.invalidate();
 });
 canvas.addEventListener('webglcontextrestored',()=>{
  if(dead)return;backup?.replaceWith(canvas);backup=null;resize();api.invalidate();
 });
 function draw(dt,t){
  lastTime=t;
  if(dead||backup||context.isContextLost())return;
  if(canvas.hidden)world.play.update?.(dt,t);
  else world.render(renderer,t,dt);
 }
 world.play.capture=()=>{draw(0,lastTime);return canvas.toDataURL('image/png')};
 return {draw,resize,nextFrameDelay:world.play.nextFrameDelay,dispose(){
  dead=true;world.dispose();renderer.dispose();renderer.forceContextLoss();
 }};
}
