import {loading as reveal} from '../reveal.mjs';
import {trial,raceStep,ALL,SPARKS,STOPS,count,createRun,step,worldInput,streetInput,cruiseInput} from './drive.mjs';
import {home,distance,REGIONS} from './routes.mjs';
import {atlas,save,saved,radar,visit,navigation} from './travel.mjs';
import {overhead} from './map.mjs';

const $=name=>document.getElementById('fj-'+name);
const stage=$('stage'),view=$('view'),dialog=$('dialog'),play=$('play'),menu=$('menu');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let reduceMotion=motion.matches;
const coarse=matchMedia('(pointer:coarse)');

const directions={arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0],arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1]};
const held=new Set();
let car=createRun(saved(home));
let canvas=$('canvas'),renderer,loading=false,disposed=false,limited=false;
let nearby=false,visible=false,still=reduceMotion,suspended=false,driving=false,paused=false;
let time=0,yaw=.5,goalYaw=.5,drag=null,frame=0,last=0,needsSize=true;
let quality=1,slow=0,miniScale=1,miniSlow=0,previous='',hover=-1,pointer=null,opener=null;
const isMoving=()=>driving && !paused;
const abort=new AbortController();
function on(el,event,fn,opts={}){
  el.addEventListener(event,fn,{...opts,signal:abort.signal});
}
function canDraw(){return renderer&&!suspended&&!document.hidden&&!disposed&&(visible||driving);}
function stop(){cancelAnimationFrame(frame);frame=0;last=0;}
function request(){if(canDraw()&&!frame)frame=requestAnimationFrame(tick);}
function clear(){drag=null;held.clear();car.turn=null;}
function resize(){needsSize=true;request();}
let introLoad,driveLoad;
let flight=0,leaving=false,pitch=.65,tilt=.65,scale=1,magnify=1,lean=0,inspecting=false;
let rect,artIndex=-1,taps=0;
const controls=$('worlds'),picker=$('scene'),detail=$('detail');
on(detail,'change',()=>{
 miniScale=1;miniSlow=0;renderer?.mini?.preset(detail.value);resize();
 try{localStorage.setItem('feje.mini.detail',detail.value)}catch{}
});
const find=document.createElement('output');find.className='fj-finds';find.hidden=true;stage.append(find);
let hideFind,sceneProgress=-1;
function clue(text){
 clearTimeout(hideFind);find.hidden=false;find.textContent=text;
 hideFind=setTimeout(()=>{find.hidden=true},3300);
}
function tapObject(i){
 const m=renderer.mini;
 if(!m||m.busy||driving)return;
 const found=m.tap(i,reduceMotion);
 clue(found||m.label(i)+' · '+m.count+'/7');request();
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function choose(n){
 const m=renderer?.mini;if(!m||driving)return;
 m.choose(n);setHover(-1);taps=0;request();
 clue(m.clue+' · '+m.count+'/7');
}
function magnification(k){
 magnify=clamp(magnify*k,.75,2.5);renderer?.mini?.hold();request();
}
on($('prev'),'click',()=>choose(renderer.mini.wanted-1));
on($('next'),'click',()=>choose(renderer.mini.wanted+1));
on(picker,'change',()=>choose(picker.selectedIndex));
on($('less'),'click',()=>magnification(.84));on($('more'),'click',()=>magnification(1.19));
on($('touch'),'click',()=>{
 const m=renderer.mini;
 if(m.busy)return;
 tapObject(m.action(taps++));
});
on(picker,'pointerdown',()=>{inspecting=true});
on(picker,'change',()=>{inspecting=false});
on(picker,'keydown',e=>{inspecting=e.key!=='Escape'&&e.key!=='Enter'});
on(controls,'focusout',()=>{inspecting=false});
on(view,'wheel',e=>{
 if(driving||limited||document.activeElement!==canvas||e.ctrlKey)return;
 if((magnify>=2.5&&e.deltaY<0)||(magnify<=.75&&e.deltaY>0))return;
 e.preventDefault();magnification(Math.exp(-.001*e.deltaY));
},{passive:false});
on(view,'keydown',e=>{
 if(driving||limited)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')goalYaw+=(e.key==='ArrowLeft'?-1:1)*.26;
 else if(e.key==='ArrowUp'||e.key==='ArrowDown')tilt=clamp(tilt+(e.key==='ArrowUp'?.1:-.1),.26,1.2);
 else if(e.key==='+'||e.key==='=')magnification(1.2);
 else if(e.key==='-')magnification(.82);
 else return;
 e.preventDefault();renderer.mini.hold();request();
});
function setHover(i){
  hover=i;
  $('hint').hidden=i<0;
  $('hint').textContent=i<0?'':STOPS[i]?STOPS[i].label+' ↗':renderer.mini.label(i-STOPS.length);
  canvas.style.cursor=i!==-1?'pointer':'';
}
let street=true,boost=false,sampled=-1,stamp='',notice='',until=0;
const chasing=()=>street&&!limited;
const radarContext=$('radar').getContext('2d');
const routePicker=atlas($,on,(place,route)=>{
  if(route){
    car.race=null;
    car.goal=place;car.leg=null;
    car.cruise=true;
    notice='';
  }else{
    car=createRun(saved(place),place);
    notice='';
  }
  resume();
});

function camera(){
  street=!street;
  if(street)car.heading=car.angle;
  car.turn=null;car.steer=0;
  clear();previous='';sampled=-1;updateHUD();request();
}
function updateHUD(){
  const now=performance.now();
  const route=navigation(car),place=car.outside||car.city;
  if(sampled===-1||now-sampled>63||reduceMotion){
    sampled=now;
    radar(radarContext,car,chasing(),route);
    const speed=Math.round(Math.hypot(car.vx,car.vz)*7.2)+' KM/H';
    const text=speed+'  ·  '+(route?route.bearing+'  '+route.blocks+' BLOCKS':REGIONS[place[1]].toUpperCase());
    if($('speed').textContent!==text)$('speed').textContent=text;
  }
  const race=car.race;
  const label=race?'Stop '+race.clock.toFixed(1)+'s':'Time trial';
  if($('race').textContent!==label)$('race').textContent=label;
  const id=[race?.gate,car.nearby,car.found,place[0],!!car.outside,route&&car.goal[0],car.cruise,now<until?notice:'',chasing(),limited,car.boost].join('-');
  if(id===previous)return;
  previous=id;
  $('camera').hidden=limited;
  $('camera').textContent=chasing()?'Overhead':'Street view';
  $('boost').setAttribute('aria-pressed',String(car.boost));
  $('location').textContent=car.outside?'Near '+place[0]:place[0];
  const stop=STOPS[car.nearby],complete=car.found===ALL;
  $('score').textContent=count(car.found)+' / '+SPARKS.length;
  const tip=car.outside?'World map · Pick a city to start a route':coarse.matches?'Hold ahead to drive · Slide to steer':'WASD or arrows to drive · Shift to boost';
  $('status').textContent=race?'Drive through the rings · '+(race.gate+1)+'/4':route?(car.cruise?'Cruising to ':'Route to ')+car.goal[0]:
    now<until&&notice?notice:stop?stop.tip:complete?'All 12 found · Gold coupe unlocked':tip;
  $('again').hidden=!complete||!!stop||!!route;
  $('visit').hidden=!stop||!!route;
  $('cancel').hidden=!route;
  if(stop){
    $('visit').href=stop.href;
    $('visit').textContent=stop.label+' ↗';
  }else $('visit').removeAttribute('href');
}
function inputs(dt){
  let x=0,y=0;
  if(drag){
    if(chasing()){
      const side=drag.x/drag.rect.width-.5;
      x=Math.sign(side)*Math.min(1,Math.max(0,Math.abs(side)-.08)*2.65);
      y=drag.y/drag.rect.height>.8?1:-1;
    }else{
      const [cx,cy]=renderer.point(car.x,.12,car.z);
      x=drag.x-cx;y=drag.y-cy;
      const length=Math.hypot(x,y);
      if(length<9)return [0,0];
      const factor=Math.max(length,43);
      x/=factor;y/=factor;
    }
  }else for(const code of held){
    if(code==='shift')continue;
    const [dx,dy]=directions[code];x+=dx;y+=dy;
  }
  if(x||y)car.cruise=false;
  car.boost=boost||held.has('shift');
  if(car.cruise&&car.goal)return cruiseInput(car,dt);
  return chasing()?streetInput(car,x,-y,dt):worldInput(x,y,limited?0:yaw);
}
function frameDrive(){
    const w=rect.width/Math.max(1,view.clientWidth),h=rect.height/Math.max(1,view.clientHeight);
    const k=1-flight*flight*(3-2*flight);
    const dx=rect.left+rect.width/2-view.clientWidth/2,dy=rect.top+rect.height/2-view.clientHeight/2;
    // Scale a single live canvas into the dialog. No switch to a poster.
    view.style.transform=k?'translate('+dx*k+'px,'+dy*k+'px) scale('+(1+(w-1)*k)+','+(1+(h-1)*k)+')':'';
    // Feather the edge of the new sky until the moving canvas fills the window.
    const edge=104-43*k;
    view.style.maskImage=flight>0&&flight<1?'radial-gradient(ellipse at center, black '+edge+'%, transparent '+(edge+11)+'%)':'';
    dialog.style.setProperty('--arrival',String(1-k));
}
function tick(now){
  frame=0;
  if(!canDraw())return;
  if(pointer&&!driving&&!needsSize){
    const i=renderer.pick(...pointer);pointer=null;
    if(hover!==i)setHover(i);
  }
  const active=isMoving()&&!leaving&&(limited||flight===1);
  const idleMotion=!driving&&!still;
  const elapsed=last?now-last:16;
  if(!needsSize&&last&&!active&&!drag&&idleMotion&&elapsed<32){request();return;}
  if(needsSize){
    const {clientWidth:w,clientHeight:h}=view;
    if(!w||!h)return;
    renderer.resize(w,h,driving?quality:miniScale);needsSize=false;
  }
  const dt=Math.min(.05,elapsed*.001),travelStep=Math.min(.12,elapsed*.001);last=now;
  if(idleMotion||(driving&&!paused&&!reduceMotion))time+=dt;
  const desired=goalYaw+(reduceMotion?0:lean);
  const speed=reduceMotion?1:1-Math.exp(-dt*10);
  scale+=(magnify-scale)*speed;pitch+=(tilt-pitch)*speed;
  yaw+=(desired-yaw)*(reduceMotion||limited||still?1:1-Math.exp(-dt*9));
  if(active){
    const [dx,dy]=inputs(dt),before=car.found;
    // Bounded substeps keep contact and pickups stable after a slow frame.
    for(let t=dt;t>0;t-=1/90)step(car,dx,dy,Math.min(t,1/90));
    if(car.race){
      // Keep time independently of the physics step cap on slower devices.
      raceStep(car,elapsed*.001);
      if(car.race.gate===4){
        const key='feje.trial.'+car.city[0],clock=car.race.clock;
        let best=clock;
        try{const old=Number(localStorage.getItem(key));if(old>0)best=Math.min(old,clock);localStorage.setItem(key,String(best));}catch{}
        notice='Finished in '+clock.toFixed(1)+'s · Best '+best.toFixed(1)+'s';until=now+6500;car.race=null;
      }
    }
    if(before!==car.found){
      save(car.city,car.found);
      if(!before&&!car.race){notice=car.city[0]+' · First one!';until=now+1400;}
    }
    const grid=Math.round(car.x/6)+','+Math.round(car.z/6);
    if(grid!==stamp&&!car.race){stamp=grid;visit(car);}
    if(car.goal&&distance(car.goal,car.x,car.z)<1.22){
      notice='Arrived in '+car.goal[0];until=now+2100;
      car.goal=null;car.cruise=false;car.leg=null;car.vx=0;car.vz=0;
    }
    updateHUD();
  }
  if(driving){
    if(limited)flight=leaving?0:1;
    else if(reduceMotion)flight=leaving||!renderer.ready()?0:1;
    else if(leaving)flight=Math.max(0,flight-travelStep/1.16);
    else if(renderer.ready())flight=Math.min(1,flight+travelStep/1.74);
    if(flight<1||view.style.transform)frameDrive();
    if(leaving&&flight===0){finishClose();return}
  }
  const m=renderer.mini;
  renderer.draw(car,time,yaw,driving,reduceMotion||(!driving&&still),dt,chasing(),{
    flight,source:driving?rect:null,zoomFactor:scale,pitchAngle:pitch,held:!!drag||inspecting
  });
  if(introLoad){introLoad.ready();introLoad=null}
  if(driveLoad&&(limited||renderer.ready())){driveLoad.ready();driveLoad=null}
  if(m&&m.wanted!==artIndex){
    artIndex=m.wanted;picker.selectedIndex=artIndex;setHover(-1);taps=0;
    canvas.setAttribute('aria-label',picker.options[artIndex].text+' miniature. Use the arrows to turn and + or - to zoom.');
    stage.style.setProperty('--scene-hue',[266,331,201,189,157,48,245][artIndex]);
  }
  if(m&&!driving&&!m.busy){
    const label=m.label(m.action(taps));
    const progress=Math.floor(m.progress*100);
    if(sceneProgress!==progress){sceneProgress=progress;controls.style.setProperty('--remaining',progress+'%')}
    const action=$('touch');
    if(label&&action.title!==label){action.title=label;action.setAttribute('aria-label',label)}
  }
  if(!limited&&idleMotion&&detail.value==='auto'&&!m?.busy&&miniScale>.7){
    // Ignore occasional scene builds. Only back off after sustained missed frames.
    miniSlow=elapsed>54?miniSlow+1:Math.max(0,miniSlow-2);
    if(miniSlow>24){miniScale=Math.max(.7,miniScale-.15);miniSlow=0;needsSize=true;}
  }
  if(!limited&&active&&quality>.62){
    slow=elapsed>35?slow+1:Math.max(0,slow-1);
    if(slow>18){quality=Math.max(.62,quality-.14);needsSize=true;slow=0;}
  }
  if((driving&&(leaving||flight<1||(!active&&!paused)))||(active&&(!reduceMotion||car.race?.started||car.cruise||drag||held.size||Math.hypot(car.vx,car.vz)>.03))||idleMotion||
    pointer||(!driving&&Math.abs(goalYaw-yaw)>.001))request();
  else last=0;
}

function showMenu(title,focus=true){
  for(const a of $('links').children)a.removeAttribute('data-selected');
  paused=true;clear();stop();
  routePicker(car);$('meters').hidden=true;
  $('heading').textContent=title;
  $('resume').textContent=title==='World map'?'Start driving':'Resume drive';
  $('bottom').hidden=true;menu.hidden=false;
  $('pause').textContent='Resume';$('pause').setAttribute('aria-pressed','true');
  if(focus)$('heading').focus({preventScroll:true});
  menu.scrollTop=0;
  request();
}
function resume(){
  paused=false;menu.hidden=true;$('bottom').hidden=false;
  sampled=-1;$('meters').hidden=false;
  $('pause').textContent='Pause';$('pause').setAttribute('aria-pressed','false');
  dialog.focus({preventScroll:true});
  previous='';last=0;updateHUD();request();
}
function open(map=false,selection=-1){
  if(driving||!renderer)return;
  opener=map?$('destinations'):play;
  rect=view.getBoundingClientRect();leaving=false;street=true;flight=limited?1:0;
  clear();stop();pointer=null;setHover(-1);driving=true;find.hidden=true;
  dialog.style.setProperty('--arrival',String(flight));
  document.dispatchEvent(new Event('feje:drive'));
  stage.style.minHeight=stage.offsetHeight+'px';
  $('road').append(view);
  if(!limited&&!map&&!renderer.ready())driveLoad=reveal($('road'),'Getting the car ready ♡');
  renderer.prepare?.();dialog.showModal();
  if(!flight)frameDrive();
  document.body.dataset.cityActive='';
  if(map){
    showMenu('World map');
    if(selection!==-1){
      const link=$('links').children[selection];
      link.dataset.selected='';link.focus();
    }
  }else resume();
  resize();
}
function close(instant=false){
  if(!driving)return;
  if(instant!==true&&!limited&&!reduceMotion&&dialog.open&&!leaving&&flight>0&&!paused){
    leaving=true;clear();request();return;
  }
  finishClose();
}
function finishClose(){
  driveLoad?.cancel();driveLoad=null;
  leaving=false;flight=0;view.style.transform='';view.style.maskImage='';
  driving=false;paused=false;clear();stop();
  stage.prepend(view);stage.style.minHeight='';menu.hidden=true;$('meters').hidden=true;delete document.body.dataset.cityActive;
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
  close(true);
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
for(const event of ['pointerenter','focus','pointerdown'])on(play,event,()=>renderer?.prepare?.());
on(play,'click',()=>open());
on($('destinations'),'click',()=>open(true));
on($('exit'),'click',close);
on($('map'),'click',()=>showMenu('World map'));
on($('resume'),'click',resume);
on($('pause'),'click',()=>paused?resume():showMenu('Paused'));
on($('reset'),'click',()=>{car=createRun(car.found,car.city);notice='';resume();});
on($('cancel'),'click',()=>{car.goal=null;car.cruise=false;car.leg=null;resume();});
on($('camera'),'click',()=>{camera();dialog.focus({preventScroll:true});});
on($('race'),'click',()=>{
  if(car.race)car.race=null;
  else{car=createRun(car.found,car.city);car.race=trial(car.city);stamp='';notice='';}
  clear();dialog.focus({preventScroll:true});updateHUD();request();
});
on($('boost'),'click',()=>{boost=!boost;dialog.focus({preventScroll:true});request();});
on($('again'),'click',()=>{
  car=createRun(0,car.city);save(car.city,0);notice='';
  resume();
});
on(dialog,'keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  const k=e.key.toLowerCase();
  if(e.target.tagName==='SELECT')return;
  if(k==='p'&&!e.repeat){paused?resume():showMenu('Paused');return;}
  if(paused)return;
  if(k==='c'&&!e.repeat&&!limited){camera();return;}
  if(k==='shift'||Object.hasOwn(directions,k)){
    e.preventDefault();held.add(k);request();
  }
  if(k==='enter'&&e.target===dialog&&car.nearby!==-1&&!$('visit').hidden)$('visit').click();
});
on(window,'keyup',e=>{if(held.delete(e.key.toLowerCase()))request();});
const road=$('road');
// The canvas moves and scales during arrival. Read steering in stable screen coordinates.
function beginPointer(e){
  if(e.button!==0||drag||!renderer||paused)return;
  const rect=(driving?road:canvas).getBoundingClientRect();
  pointer=null;
  drag={id:e.pointerId,x:e.clientX-rect.left,y:e.clientY-rect.top,start:e.clientX,startY:e.clientY,origin:goalYaw,angle:tilt,moved:false,rect};
  if(!driving)renderer.mini?.hold();
  (driving?road:canvas).setPointerCapture?.(e.pointerId);request();
}
on(view,'pointerdown',e=>{if(!driving)beginPointer(e)});
on(road,'pointerdown',beginPointer);
on(road,'pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  drag.x=e.clientX-drag.rect.left;drag.y=e.clientY-drag.rect.top;request();
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])on(road,event,e=>{if(e.pointerId===drag?.id)drag=null});
on(view,'pointermove',e=>{
  if(!renderer||driving)return;
  if(!drag){
    if(!driving&&(e.pointerType==='mouse'||e.pointerType==='pen')){
      // Coalesce high-frequency pen and mouse samples into one raycast per frame.
      pointer=[e.offsetX,e.offsetY];lean=(e.offsetX/view.clientWidth-.5)*.14;request();
    }
    return;
  }
  if(drag.id!==e.pointerId)return;
  drag.x=e.clientX-drag.rect.left;drag.y=e.clientY-drag.rect.top;
  const change=e.clientX-drag.start;
  if(Math.hypot(change,e.clientY-drag.startY)>5)drag.moved=true;
  if(!driving&&drag.moved&&!limited){goalYaw=drag.origin-change*.009;tilt=clamp(drag.angle+(e.clientY-drag.startY)*.006,.26,1.22)}
  request();
});
on(view,'pointerleave',()=>{pointer=null;lean=0;if(!driving)setHover(-1);});
on(view,'pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const {x,y,moved}=drag;drag=null;
  if(!driving&&!moved){
    const i=renderer.pick(x,y);
    if(i>=STOPS.length)tapObject(i-STOPS.length);
    else if(i>=0)open(true,i);
  }
});
for(const event of ['pointercancel','lostpointercapture'])on(view,event,e=>{if(e.pointerId===drag?.id)drag=null;});

function useMap(){
  if(!navigator.connection?.saveData&&!$('retry')){
    const again=document.createElement('button');again.type='button';again.id='fj-retry';again.textContent='Retry 3D';
    again.addEventListener('click',()=>location.reload());$('strip').prepend(again);
  }
  limited=true;detail.hidden=true;controls.hidden=true;pointer=null;
  stop();clear();
  renderer?.dispose();
  const replacement=canvas.cloneNode(false);
  canvas.replaceWith(replacement);canvas=replacement;
  renderer=overhead(canvas);if(isMoving())updateHUD();yaw=0;view.dataset.projection='map';setHover(-1);resize();
}
async function start(){
  if(loading||renderer||disposed||!nearby||document.hidden)return;
  loading=true;introLoad=reveal(view);
  try{
    if(navigator.connection?.saveData)useMap();
    else{
      const [{createView},{names}]=await Promise.all([import('./view.mjs'),import('./miniatures.mjs')]);
      picker.replaceChildren(...names.map(n=>new Option(n,n)));
      if(disposed)return;
      renderer=createView(canvas);renderer.connect(request,useMap);
      try{const value=localStorage.getItem('feje.mini.detail');if(['balanced','high','ultra'].includes(value)){detail.value=value;renderer.mini.preset(value)}}catch{}
      detail.hidden=false;
      view.dataset.projection='3d';controls.hidden=false;
      on(canvas,'webglcontextlost',e=>{e.preventDefault();useMap();},{once:true});
    }
  }catch{useMap();}
  play.hidden=false;$('strip').hidden=false;
  resize();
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
on(motion,'change',e=>{reduceMotion=e.matches;still=reduceMotion;request();});
on(window,'pageshow',()=>{suspended=false;start();resize();});
on(window,'pagehide',e=>{
  suspended=true;clear();stop();
  if(!e.persisted){disposed=true;intro.disconnect();observer.disconnect();sizes.disconnect();renderer?.dispose();abort.abort();}
});
