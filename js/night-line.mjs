import {loading} from './reveal.mjs';

// One clock for the scenery, the passing train and direct manipulation.
export function journey(time,start,resting){
 return resting?(start==null?-1:.61):start==null?((time+11)%21)/3:(time-start)/3;
}

export function mountLine(stage,signal){
 const canvas=stage.querySelector('canvas');
 const card=stage.closest('.render-card');
 const stops=card.querySelector('.line-stops'),buttons=[...stops.querySelectorAll('button')];
 const caption=stage.querySelector('figcaption'),send=stage.querySelector('.line-train');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let visible=false,hidden=false,frame=0,last=0,draw,loadingLine,veil,index=0,time=0,train=null;
 let x=0,y=0,aimX=0,aimY=0,drag=null,velocity=0,transition,version=0;
 let route;
 const running=()=>visible&&!document.hidden&&!hidden&&!signal.aborted;
 const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal});
 function render(){
  if(!draw||!running())return;
  draw(index,time,x,y,journey(time,train,reduced.matches));
 }
 function request(){
  if(!frame&&draw&&running()&&!reduced.matches)frame=requestAnimationFrame(tick);
 }
 function tick(now){
  frame=0;
  if(!running()||reduced.matches)return;
  const elapsed=last?(now-last)*.001:1/30;
  if(elapsed>=.031){
   last=now;
   const dt=Math.min(.085,elapsed);
   if(!drag){
    time=Math.max(0,time+dt*(1+velocity));
    velocity*=Math.exp(-dt*3.2);
   }
   const ease=1-Math.exp(-dt*6);
   x+=(aimX-x)*ease;y+=(aimY-y)*ease;
   if(train!=null&&time-train>3.2)train=null;
   render();
  }
  request();
 }
 function select(i){
  index=i;time=0;train=null;velocity=0;
  const p=route[index];
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  caption.firstElementChild.textContent=p.local;caption.firstElementChild.lang=p.lang;
  caption.lastElementChild.textContent=p.name;
  canvas.setAttribute('aria-label','The '+p.name+' skyline from the train');
  card.style.setProperty('--station',p.neon);
  if(reduced.matches)send.setAttribute('aria-pressed','false');
  render();
 }
 function switchCity(i){
  const token=++version;
  transition?.cancel();
  if(reduced.matches||!canvas.animate){select(i);return}
  // Change all layers behind a single passing tunnel wall.
  const wipe=stage.querySelector('.line-tunnel');
  transition=wipe.animate([{transform:'translateX(105%)'},{transform:'translateX(0)'}],
    {duration:290,easing:'cubic-bezier(.35,0,.55,1)',fill:'forwards'});
  transition.finished.then(()=>{
   if(token!==version||signal.aborted)return;
   select(i);
   transition.cancel();
   transition=wipe.animate([{transform:'translateX(0)'},{transform:'translateX(-105%)'}],
    {duration:430,easing:'cubic-bezier(.27,.65,.28,1)'});
  },()=>{});
 }
 function sync(){
  cancelAnimationFrame(frame);frame=0;last=0;
  stage.toggleAttribute('data-line-running',running()&&!reduced.matches);
  if(!running()){velocity=0;drag=null;return}
  if(draw){render();request();return}
  if(loadingLine)return;
  veil=loading(stage);
  loadingLine=import('./harbour.mjs').then(({harbour,stops:places})=>{
   if(signal.aborted)return;
   route=places;draw=harbour(canvas);
   select(0);request();
   caption.hidden=stops.hidden=send.hidden=false;
   canvas.tabIndex=0;stage.dataset.lineReady='';
   veil.ready();
  }).catch(()=>{
   if(signal.aborted)return;
   loadingLine=null;draw=null;veil.fail(sync);
  });
 }
 buttons.forEach((b,i)=>listen(b,'click',()=>switchCity(i)));
 listen(send,'click',()=>{
  train=reduced.matches&&train!=null?null:time;
  if(reduced.matches)send.setAttribute('aria-pressed',String(train!=null));
  render();
 });
 listen(canvas,'pointerdown',e=>{
  if(e.button!==0||!draw)return;
  drag={id:e.pointerId,x:e.clientX,stamp:e.timeStamp};velocity=0;
  canvas.setPointerCapture(e.pointerId);
 });
 listen(canvas,'pointermove',e=>{
  const rect=canvas.getBoundingClientRect();
  aimX=2*(e.clientX-rect.left)/rect.width-1;aimY=2*(e.clientY-rect.top)/rect.height-1;
  if(drag?.id!==e.pointerId)return;
  const step=(drag.x-e.clientX)*6/rect.width;
  time=Math.max(0,time+step);
  velocity=Math.max(-6,Math.min(6,1000*step/Math.max(10,e.timeStamp-drag.stamp)));
  drag.x=e.clientX;drag.stamp=e.timeStamp;
  if(reduced.matches)render();
 });
 listen(canvas,'lostpointercapture',()=>{drag=null});
 listen(canvas,'pointerleave',()=>{aimX=aimY=0});
 listen(canvas,'keydown',e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();time=Math.max(0,time+(e.key==='ArrowRight'?1:-1));render();
 });
 const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()});
 if(observer)observer.observe(stage);else{visible=true;sync()}
 listen(document,'visibilitychange',sync);
 listen(reduced,'change',()=>{
  if(reduced.matches){version++;transition?.cancel();x=y=velocity=0}
  if(reduced.matches)send.setAttribute('aria-pressed','false');else send.removeAttribute('aria-pressed');
  train=null;sync();
 });
 listen(window,'pagehide',()=>{hidden=true;sync()});
 listen(window,'pageshow',()=>{hidden=false;sync()});
 signal.addEventListener('abort',()=>{
  observer?.disconnect();cancelAnimationFrame(frame);transition?.cancel();veil?.cancel();
 },{once:true});
}
