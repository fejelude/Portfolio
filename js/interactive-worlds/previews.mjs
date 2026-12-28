import {device,stage3d} from './studio.mjs';

// One offscreen GPU surface. Copy only the card that needs a new frame.
export function previews(cards,motion){
 const canvas=document.createElement('canvas'),renderer=device(canvas,true);
 const width=innerWidth<760?352:528;
 renderer.setSize(width,width/1.6,false);
 const items=new Map();
 let frame=0,timer=0,suspended=false,disposed=false;
 function wake(){
  clearTimeout(timer);
  if(!frame&&!document.hidden&&!suspended&&!disposed)frame=requestAnimationFrame(tick);
 }
 async function load(item){
  item.pending=true;
  try{
   const world=await stage3d(item.card.dataset.iwCard);
   if(disposed){world.dispose();return}
   item.world=world;wake();
  }catch{item.failed=true}
  finally{item.pending=false}
 }
 function tick(now){
  frame=0;
  if(document.hidden||suspended||disposed||renderer.getContext().isContextLost())return;
  let next,wait=Infinity;
  for(const item of items.values()){
   if(!item.visible||item.failed||item.pending)continue;
   if(!item.world){load(item);continue}
   const due=!item.last?0:motion.matches?Infinity:item.last+(item.hover?35:145)-now;
   if(due<wait){wait=due;next=item}
  }
  if(!next)return;
  if(wait>16){timer=setTimeout(wake,wait-10);return}
  const item=next,dt=motion.matches?0:Math.min(.19,(now-item.last)/1000);
  item.last=now;item.time+=dt;
  item.lean+=(item.target-item.lean)*Math.min(1,dt*9);
  try{
   item.world.render(renderer,item.time,dt,item.lean);
   item.ctx.drawImage(canvas,0,0);
   if(!item.el.isConnected)item.stage.append(item.el);
  }catch{item.failed=true;item.el.remove()}
  wake();
 }
 const observer=new IntersectionObserver(entries=>{
  for(const e of entries)items.get(e.target).visible=e.isIntersecting;
  wake();
 });
 for(const card of cards){
  const stage=card.querySelector('.iw-art-stage'),el=document.createElement('canvas');
  el.width=canvas.width;el.height=canvas.height;el.className='iw-live-preview';el.setAttribute('aria-hidden','true');
  const item={card,stage,el,ctx:el.getContext('2d',{alpha:false}),time:0,last:0,lean:0,target:0};
  items.set(stage,item);observer.observe(stage);
  card.addEventListener('pointermove',e=>{
   if(e.pointerType==='touch'||motion.matches)return;
   item.hover=true;item.target=((e.clientX-card.getBoundingClientRect().left)/card.offsetWidth-.5)*.86;wake();
  });
  card.addEventListener('pointerleave',()=>{item.target=0;item.hover=false;wake()});
 }
 canvas.addEventListener('webglcontextrestored',()=>{for(const item of items.values())item.last=0;wake()});
 document.addEventListener('visibilitychange',wake);
 motion.addEventListener('change',wake);
 window.addEventListener('pageshow',()=>{suspended=false;wake()});
 window.addEventListener('pagehide',e=>{
  suspended=true;cancelAnimationFrame(frame);frame=0;clearTimeout(timer);
  if(e.persisted)return;
  disposed=true;observer.disconnect();
  for(const item of items.values())item.world?.dispose();
  renderer.dispose();
 });
}
