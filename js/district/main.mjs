import {ALL,SPARKS,STOPS,count,createRun,step,worldInput} from './drive.mjs';
import {overhead} from './map.mjs';

const $=name=>document.getElementById('fj-'+name);
const stage=$('stage'),view=$('view'),dialog=$('dialog'),play=$('play'),menu=$('menu');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let reduceMotion=motion.matches;
const coarse=matchMedia('(pointer:coarse)');
const key='feje.district.crystals.v1';
const directions={arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0],arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1]};
const held=new Set();
let saved=0;
try{saved=Number(localStorage.getItem(key));}catch{}
let car=createRun(saved);
let canvas=$('canvas'),renderer,loading=false,disposed=false,limited=false;
let nearby=false,visible=false,still=reduceMotion,suspended=false,driving=false,paused=false;
let time=0,yaw=.5,goalYaw=.5,drag=null,frame=0,last=0,needsSize=true;
let quality=1,slow=0,previous='',hover=-1,pointer=null,opener=null;
const isMoving=()=>driving && !paused;
const hint='Collect 12 crystals · '+(coarse.matches?'Hold the road to steer':'WASD / arrows or hold the road to steer');
const pauseIcon=$('motion').firstElementChild;
const abort=new AbortController();
function on(el,event,fn,opts={}){
  el.addEventListener(event,fn,{...opts,signal:abort.signal});
}
function canDraw(){return renderer&&!suspended&&!document.hidden&&!disposed&&(visible||driving);}
function stop(){cancelAnimationFrame(frame);frame=0;last=0;}
function request(){if(canDraw()&&!frame)frame=requestAnimationFrame(tick);}
function clear(){drag=null;held.clear();}
function resize(){needsSize=true;request();}
function setHover(i){
  hover=i;
  $('hint').textContent=i===-1?(limited?'Pick a block':'Drag to rotate'):STOPS[i].label+' ↗';
  canvas.style.cursor=i!==-1?'pointer':'';
}
function syncMotion(){
  const button=$('motion');
  button.setAttribute('aria-pressed',String(still));
  button.setAttribute('aria-label',still?'Resume city animation':'Pause city animation');
  if(!still && !button.querySelector('svg'))button.replaceChildren(pauseIcon);
  if(still)button.textContent='▶';
  request();
}
function updateHUD(){
  const id=car.nearby+'-'+car.found;
  if(id===previous)return;
  previous=id;
  const stop=STOPS[car.nearby],complete=car.found===ALL;
  $('score').textContent=count(car.found)+' / '+SPARKS.length;
  $('status').textContent=stop?stop.tip:complete?'Gold coupe unlocked! All 12 crystals found.':hint;
  $('again').hidden=!complete||!!stop;
  $('visit').hidden=!stop;
  if(stop){
    $('visit').href=stop.href;
    $('visit').textContent=stop.label+' ↗';
  }else $('visit').removeAttribute('href');
}
function inputs(){
  let x=0,y=0;
  if(drag){
    const [cx,cy]=renderer.point(car.x,.12,car.z);
    x=drag.x-cx;y=drag.y-cy;
    const length=Math.hypot(x,y);
    if(length<9)return [0,0];
    const factor=Math.max(length,43);
    x/=factor;y/=factor;
  }else for(const code of held){
    const [dx,dy]=directions[code];x+=dx;y+=dy;
  }
  return worldInput(x,y,limited?0:yaw);
}
function tick(now){
  frame=0;
  if(!canDraw())return;
  if(pointer&&!driving&&!needsSize){
    const i=renderer.pick(...pointer);pointer=null;
    if(hover!==i)setHover(i);
  }
  const active=isMoving();
  const idleMotion=!driving&&!still;
  const elapsed=last?now-last:16;
  if(!needsSize&&last&&!active&&!drag&&idleMotion&&elapsed<32){request();return;}
  if(needsSize){
    const {clientWidth:w,clientHeight:h}=view;
    if(!w||!h)return;
    renderer.resize(w,h,quality);needsSize=false;
  }
  const dt=Math.min(.05,elapsed*.001);last=now;
  if(idleMotion||(active&&!reduceMotion))time+=dt;
  const desired=driving?0:goalYaw;
  yaw+=(desired-yaw)*(reduceMotion||limited||still?1:1-Math.exp(-dt*9));
  if(active){
    const [dx,dy]=inputs(),before=car.found;
    // Bounded substeps keep contact and pickups stable after a slow frame.
    for(let t=dt;t>0;t-=1/90)step(car,dx,dy,Math.min(t,1/90));
    if(before!==car.found){
      try{localStorage.setItem(key,String(car.found));}catch{}
    }
    updateHUD();
  }
  renderer.draw(car,time,yaw,driving,reduceMotion||(!driving&&still),dt);
  if(!limited&&active&&quality>.62){
    slow=elapsed>35?slow+1:Math.max(0,slow-1);
    if(slow>18){quality=Math.max(.62,quality-.14);needsSize=true;slow=0;}
  }
  if((active&&(!reduceMotion||drag||held.size||Math.hypot(car.vx,car.vz)>.03))||idleMotion||
    pointer||(!driving&&Math.abs(goalYaw-yaw)>.001))request();
  else last=0;
}

function showMenu(title,focus=true){
  for(const a of $('links').children)a.removeAttribute('data-selected');
  paused=true;clear();stop();
  $('heading').textContent=title;
  $('resume').textContent=title==='City map'?'Start driving':'Resume drive';
  $('bottom').hidden=true;menu.hidden=false;
  $('pause').textContent='Resume';$('pause').setAttribute('aria-pressed','true');
  if(focus)$('resume').focus({preventScroll:true});
  request();
}
function resume(){
  paused=false;menu.hidden=true;$('bottom').hidden=false;
  $('pause').textContent='Pause';$('pause').setAttribute('aria-pressed','false');
  dialog.focus({preventScroll:true});
  previous='';last=0;updateHUD();request();
}
function open(map=false,selection=-1){
  if(driving||!renderer)return;
  opener=map?$('destinations'):play;
  clear();stop();pointer=null;setHover(-1);driving=true;
  document.dispatchEvent(new Event('feje:drive'));
  $('road').append(view);
  dialog.showModal();
  document.body.dataset.cityActive='';
  if(map){
    showMenu('City map');
    if(selection!==-1){
      const link=$('links').children[selection];
      link.dataset.selected='';link.focus();
    }
  }else resume();
  resize();
}
function close(){
  if(!driving)return;
  driving=false;paused=false;clear();stop();
  stage.prepend(view);menu.hidden=true;delete document.body.dataset.cityActive;
  if(dialog.open)dialog.close();
  opener?.focus({preventScroll:true});opener=null;
  resize();
}
for(const {color,label,href} of STOPS){
  const link=document.createElement('a');
  link.href=href;link.style.setProperty('--gate',color);link.textContent=label;$('links').append(link);
}
on(dialog,'click',e=>{
  const link=e.target.closest('a');
  if(!link||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||e.defaultPrevented)return;
  const fragment=link.getAttribute('href');
  close();
  // Restore the document scrollport before positioning a same-page stop.
  // Keep native fragment history and move keyboard focus out of the city.
  if(fragment?.startsWith('#'))requestAnimationFrame(()=>{
    if(driving||location.hash!==fragment)return;
    const destination=document.getElementById(fragment.slice(1));
    destination?.focus({preventScroll:true});
    destination?.scrollIntoView({behavior:'instant',block:'start'});
  });
});
on(dialog,'cancel',e=>{e.preventDefault();close();});
on(dialog,'close',()=>{if(!dialog.open)close();});
on(play,'click',()=>open());
on($('destinations'),'click',()=>open(true));
on($('motion'),'click',()=>{still=!still;syncMotion();});
on($('exit'),'click',close);
on($('map'),'click',()=>showMenu('City map'));
on($('resume'),'click',resume);
on($('pause'),'click',()=>paused?resume():showMenu('Paused'));
on($('reset'),'click',()=>{car=createRun(car.found);resume();});
on($('again'),'click',()=>{
  car=createRun();try{localStorage.removeItem(key);}catch{}
  resume();
});
on(dialog,'keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  const k=e.key.toLowerCase();
  if(k==='p'&&!e.repeat){paused?resume():showMenu('Paused');return;}
  if(paused)return;
  if(Object.hasOwn(directions,k)){
    e.preventDefault();held.add(k);request();
  }
  if(k==='enter'&&e.target===dialog&&car.nearby!==-1)$('visit').click();
});
on(window,'keyup',e=>held.delete(e.key.toLowerCase()));
on(view,'pointerdown',e=>{
  if(e.button!==0||drag||!renderer||paused)return;
  const rect=canvas.getBoundingClientRect();
  pointer=null;
  drag={id:e.pointerId,x:e.clientX-rect.left,y:e.clientY-rect.top,start:e.clientX,startY:e.clientY,origin:goalYaw,moved:false,rect};
  canvas.setPointerCapture?.(e.pointerId);request();
});
on(view,'pointermove',e=>{
  if(!renderer)return;
  if(!drag){
    if(!driving&&(e.pointerType==='mouse'||e.pointerType==='pen')){
      // Coalesce high-frequency pen and mouse samples into one raycast per frame.
      pointer=[e.offsetX,e.offsetY];request();
    }
    return;
  }
  if(drag.id!==e.pointerId)return;
  drag.x=e.clientX-drag.rect.left;drag.y=e.clientY-drag.rect.top;
  const change=e.clientX-drag.start;
  if(Math.hypot(change,e.clientY-drag.startY)>5)drag.moved=true;
  if(!driving&&drag.moved&&!limited)goalYaw=drag.origin-change*.009;
  request();
});
on(view,'pointerleave',()=>{pointer=null;if(!driving)setHover(-1);});
on(view,'pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const {x,y,moved}=drag;drag=null;
  if(!driving&&!moved){
    const i=renderer.pick(x,y);
    if(i>=0)open(true,i);
  }
});
for(const event of ['pointercancel','lostpointercapture'])on(view,event,e=>{if(e.pointerId===drag?.id)drag=null;});

function useMap(){
  limited=true;pointer=null;
  stop();clear();
  renderer?.dispose();
  const replacement=canvas.cloneNode(false);
  canvas.replaceWith(replacement);canvas=replacement;
  renderer=overhead(canvas);yaw=0;view.dataset.projection='map';setHover(-1);resize();
}
async function start(){
  if(loading||renderer||disposed||!nearby||document.hidden)return;
  loading=true;
  try{
    if(navigator.connection?.saveData)useMap();
    else{
      const {createView}=await import('./view.mjs');
      if(disposed)return;
      renderer=createView(canvas);
      view.dataset.projection='3d';
      on(canvas,'webglcontextlost',e=>{e.preventDefault();useMap();},{once:true});
    }
  }catch{useMap();}
  play.hidden=false;$('strip').hidden=false;
  syncMotion();resize();
}
const observer=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(visible){request();}else if(!driving)stop();
});
// The play control can be visible above the scene in landscape. Mount when
// either enters, while restricting live frames to the actual exhibit.
const intro=new IntersectionObserver(([entry])=>{
  nearby=entry.isIntersecting;
  if(nearby)start();
});
intro.observe(stage.closest('.fj-intro'));
observer.observe(stage);
const sizes=new ResizeObserver(resize);sizes.observe(view);
on(window,'resize',resize);
on(window,'blur',()=>{clear();if(isMoving())showMenu('Paused',false);});
on(document,'visibilitychange',()=>{
  if(document.hidden){clear();if(isMoving())showMenu('Paused',false);stop();}
  else{start();request();}
});
on(motion,'change',e=>{reduceMotion=e.matches;still=reduceMotion;syncMotion();});
on(window,'pageshow',()=>{suspended=false;start();resize();});
on(window,'pagehide',e=>{
  suspended=true;clear();stop();
  if(!e.persisted){disposed=true;intro.disconnect();observer.disconnect();sizes.disconnect();renderer?.dispose();abort.abort();}
});
