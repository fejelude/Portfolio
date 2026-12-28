import {earn,getProgress,deviceStorage,IDS,getDiscoveries,saveDiscoveries} from './progress.mjs';
const world=document.body.dataset.world,stage=document.getElementById('iw-stage'),controls=document.getElementById('iw-controls'),consoleEl=document.getElementById('iw-console');
const pause=document.getElementById('iw-pause'),full=document.getElementById('iw-full'),quality=document.getElementById('iw-quality'),sound=document.getElementById('iw-sound'),reset=document.getElementById('iw-reset');
const message=document.getElementById('iw-message'),discovery=document.getElementById('iw-discovery'),badge=document.getElementById('iw-world-badge');
const loaders={room:()=>import('./room.mjs'),universe:()=>import('./universe.mjs'),lab:()=>import('./lab.mjs'),os:()=>import('./os.mjs'),tokyo:()=>import('./tokyo.mjs'),particles:()=>import('./particles.mjs')};
import {goals,setupConsole} from './collection.mjs';
const storage=deviceStorage(),motion=matchMedia('(prefers-reduced-motion: reduce)');
const refreshSteps=setupConsole(world,storage);
let paused=motion.matches,manualPause=null,suspended=false,visible=true,raf=0,last=0,elapsed=0,dirty=true,simulation=null,module=null,soundOn=false,audio=null,found=new Set(),generation=0;
let autoTier=innerWidth<650?'Low':(navigator.hardwareConcurrency>=8?'High':'Medium'),samples=0,slow=0;
function tier(){return quality.value==='Auto'?autoTier:quality.value}
let wakeTimer=0;const fallbackInert=new Map();
function active(){return !!simulation&&!paused&&!suspended&&visible&&!document.hidden}
function stopFrames(){
 cancelAnimationFrame(raf);raf=0;clearTimeout(wakeTimer);wakeTimer=0;last=0;
}
function invalidate(){dirty=true;schedule()}
function schedule(){if(!raf&&simulation&&visible&&!suspended&&!document.hidden&&(active()||dirty))raf=requestAnimationFrame(frame)}
function frame(now){
 raf=0;const dt=last?Math.min(.05,(now-last)/1000):0;
 if(active()&&last&&!simulation.nextFrameDelay&&quality.value==='Auto'&&samples<120){samples++;if(now-last>27)slow++;if(samples===120&&slow>40&&autoTier!=='Low'){autoTier='Low';simulation?.resize?.();}}
 last=active()?now:0;
 if(active())elapsed+=dt;
 if(simulation&&(active()||dirty)){dirty=false;simulation.draw?.(active()?dt:0,elapsed);}
 if(active()){
  if(simulation.nextFrameDelay){
   clearTimeout(wakeTimer);
   wakeTimer=setTimeout(invalidate,simulation.nextFrameDelay());
  }else schedule();
 }
}
function sync(){stopFrames();pause.textContent=paused?'Play':'Pause';pause.setAttribute('aria-pressed',String(paused));last=0;invalidate()}
function say(text){if(message.textContent!==text)message.textContent=text}
function beep(){
 if(!soundOn||!audio)return;
 try{const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(350+IDS.indexOf(world)*90,audio.currentTime);o.frequency.exponentialRampToValueAtTime(880,audio.currentTime+.12);g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.17);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.18)}catch{}
}
function refreshBadge(){refreshSteps();const earned=getProgress(storage).includes(world);badge.toggleAttribute('data-earned',earned);discovery.textContent=found.size+' / '+goals[world]+' discovered'+(earned?' · badge collected!':'')}
function celebrate(){
 const toast=document.createElement('div');toast.className='iw-unlock';toast.setAttribute('aria-hidden','true');
 const art=badge.querySelector('svg')?.cloneNode(true);if(art)toast.append(art);
 toast.append('Badge collected!');stage.append(toast);setTimeout(()=>toast.remove(),2500);
}
function discover(id,text){if(!found.has(id)){found.add(id);saveDiscoveries(world,found,storage);if(found.size>=goals[world]){earn(world,storage);celebrate();if(!motion.matches)badge.animate([{scale:1},{scale:1.24,filter:'brightness(1.8)'},{scale:1}],{duration:650});say('Badge collected! '+text)}else say(text);if(storage.temporary)say(message.textContent+' Device storage is unavailable. Progress is temporary.');beep();refreshBadge()}else say(text)}
function button(label,action,pressed){const el=document.createElement('button');el.type='button';el.textContent=label;if(pressed!==undefined)el.setAttribute('aria-pressed',String(pressed));el.addEventListener('click',()=>{action(el);invalidate()});controls.append(el);return el}
function range(label,min,max,value,step,action){const wrap=document.createElement('label'),el=document.createElement('input'),out=document.createElement('output');wrap.className='iw-range';wrap.append(document.createTextNode(label+' '));el.type='range';el.min=min;el.max=max;el.step=step;el.value=value;el.setAttribute('aria-label',label);out.setAttribute('aria-hidden','true');out.textContent=el.value;el.addEventListener('input',()=>{out.textContent=el.value;action(Number(el.value));invalidate()});wrap.append(el,out);controls.append(wrap);el.updateValue=v=>{el.value=v;const shown=el.value;if(out.textContent!==shown)out.textContent=shown};return el}
function select(label,options,action){const wrap=document.createElement('label'),el=document.createElement('select');wrap.className='iw-range';wrap.append(document.createTextNode(label+' '));el.setAttribute('aria-label',label);for(const item of options){const o=document.createElement('option');o.value=typeof item==='string'?item:item[0];o.textContent=typeof item==='string'?item:item[1];el.append(o)}el.addEventListener('change',()=>{action(el.value);invalidate()});wrap.append(el);controls.append(wrap);return el}
function canvas(w,h,pixel=false){const c=document.createElement('canvas');c.width=w;c.height=h;c.tabIndex=0;c.setAttribute('aria-label','Interactive '+world+' scene. Controls are also available below.');if(document.getElementById('iw-controls-guide'))c.setAttribute('aria-describedby','iw-controls-guide');if(pixel)c.className='iw-pixel';stage.replaceChildren(c);return c}
function point(c,e){const r=c.getBoundingClientRect();return {x:(e.clientX-r.left)/Math.max(1,r.width)*c.width,y:(e.clientY-r.top)/Math.max(1,r.height)*c.height}}
function drag(c,move,pinch){
 const points=new Map();
 const distance=()=>{const [a,b]=[...points.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 c.addEventListener('pointerdown',e=>{if(e.button>0||points.size>=2)return;points.set(e.pointerId,point(c,e));try{c.setPointerCapture(e.pointerId)}catch{}});
 c.addEventListener('pointermove',e=>{if(!points.has(e.pointerId))return;const prev=points.get(e.pointerId),p=point(c,e),oldDistance=distance();points.set(e.pointerId,p);
  if(points.size===1)move(p.x-prev.x,p.y-prev.y,p);
  else if(pinch&&oldDistance>1)pinch(distance()/oldDistance);
  invalidate();
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(event,e=>points.delete(e.pointerId));
 c.addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey)return;const map={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]};if(map[e.key]){e.preventDefault();move(...map[e.key]);invalidate()}else if(pinch&&(e.key==='+'||e.key==='='||e.key==='-')){e.preventDefault();pinch(e.key==='-'?.9:1.1);invalidate()}})
}
const api={stage,controls,canvas,button,range,select,point,drag,invalidate,say,discover,tier,beep};
const loading=stage.firstElementChild.cloneNode(true);
async function mount(resetWorld=false){
 const id=++generation;
 stopFrames();simulation?.dispose?.();simulation=null;
 stage.replaceChildren(loading.cloneNode(true));stage.setAttribute('aria-busy','true');
 controls.replaceChildren();
 if(resetWorld)saveDiscoveries(world,new Set(),storage);
 found=new Set(getDiscoveries(world,storage));elapsed=0;last=0;say(({room:'Try the drawer after catching three stars.',universe:'Pick a view or move the moon.',os:'Try opening Paint on my computer :)',tokyo:'Try the fireworks at midnight.',particles:'Try two magnets and hit Scatter.',lab:'Tap a part to take a closer look.'})[world]);refreshBadge();
 try{
  let result;
  if(!navigator.connection?.saveData){
   try{
    const {mount3d}=await import('./studio.mjs');
    if(id!==generation)return;
    result=await mount3d(world,api);
   }catch(error){console.warn('3D unavailable',error)}
  }
  if(id!==generation){result?.dispose?.();return}
  if(!result){
   controls.replaceChildren();
   module=module||await loaders[world]();if(id!==generation)return;
   result=module.mount(api);
  }
  simulation=result;simulation.resize?.();stage.setAttribute('aria-busy','false');invalidate();
 }
 catch(error){if(id!==generation)return;stage.replaceChildren();stage.setAttribute('aria-busy','false');const p=document.createElement('p');p.className='iw-message';p.textContent='This graphics experience could not start on this device. Try Reset world or choose another world.';stage.append(p);say('World initialization failed.');console.warn('World initialization failed',error);invalidate()}
}
function updateFullscreen(){
 const on=document.fullscreenElement===consoleEl||consoleEl.classList.contains('iw-expanded');
 full.setAttribute('aria-pressed',String(on));
 full.textContent=on?'Exit fullscreen':'Fullscreen';
}
function expandFallback(expanded){
 consoleEl.classList.toggle('iw-expanded',expanded);
 document.body.classList.toggle('iw-fullscreen-fallback',expanded);
 if(expanded){
  // Keep both the surrounding page and body-level skip links outside the
  // fallback scene's tab sequence. Preserve inert state owned by other UI.
  for(let node=consoleEl;node!==document.body&&node.parentElement;node=node.parentElement){
   for(const sibling of node.parentElement.children){
    if(sibling===node||sibling.matches('script,style,link,template')||fallbackInert.has(sibling))continue;
    fallbackInert.set(sibling,sibling.inert);sibling.inert=true;
   }
  }
 }else{for(const [element,wasInert] of fallbackInert)element.inert=wasInert;fallbackInert.clear();}
 full.focus({preventScroll:true});
}
full.addEventListener('click',async()=>{
 try{
  if(document.fullscreenElement===consoleEl)await document.exitFullscreen();
  else if(consoleEl.classList.contains('iw-expanded'))expandFallback(false);
  else if(consoleEl.requestFullscreen){
   try{await consoleEl.requestFullscreen()}catch{expandFallback(true)}
  }else expandFallback(true);
 }catch{say('Fullscreen could not be changed.')}
 updateFullscreen();invalidate();
});
document.addEventListener('fullscreenchange',updateFullscreen);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&consoleEl.classList.contains('iw-expanded')){
  e.preventDefault();expandFallback(false);updateFullscreen();
 }
});
pause.addEventListener('click',()=>{paused=!paused;manualPause=paused;sync()});motion.addEventListener('change',()=>{paused=motion.matches||manualPause===true;sync()});
quality.addEventListener('change',()=>{simulation?.resize?.();say('Graphics quality: '+tier());invalidate()});reset.addEventListener('click',()=>mount(true));
sound.addEventListener('click',async()=>{if(!soundOn){try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('audio unavailable');audio=audio||new Audio();await audio.resume();soundOn=true}catch{say('Audio is not available on this device.');return}}else{soundOn=false;audio?.suspend?.().catch(()=>{})}sound.setAttribute('aria-pressed',String(soundOn));sound.textContent=soundOn?'Sound on':'Sound off';beep()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopFrames();}else invalidate()});
window.addEventListener('pagehide',e=>{suspended=true;stopFrames();if(!e.persisted){generation++;simulation?.dispose?.();simulation=null;audio?.close?.().catch(()=>{})}});
function restoreProgress(){
 found=new Set(getDiscoveries(world,storage));
 refreshBadge();
}
window.addEventListener('storage',restoreProgress);
window.addEventListener('pageshow',()=>{suspended=false;restoreProgress();invalidate()});
if('IntersectionObserver' in window){new IntersectionObserver(items=>{visible=items[0].isIntersecting;stopFrames();if(visible)invalidate()},{threshold:.05}).observe(stage)}
if(IDS.includes(world)){[pause,full,quality,sound,reset].forEach(el=>el.disabled=false);sync();mount()}
