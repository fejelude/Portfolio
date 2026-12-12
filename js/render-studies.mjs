import {STUDIES,clamp,canAnimate,paintCity,canvasPainter} from './render-study-engine.mjs';
const media=matchMedia('(prefers-reduced-motion: reduce)');
const fine=matchMedia('(hover:hover) and (pointer:fine)');
const states=[];
let frame=0,previous=0,suspended=false;
const globalPaused=()=>document.body.hasAttribute('data-city-still')&&!media.matches;
const allowed=s=>canAnimate({visible:s.visible,hidden:document.hidden,reduced:media.matches,paused:s.paused,suspended,globalPaused:!s.full&&globalPaused()});
function draw(s){
 if(!s.ctx)return;
 const c=s.canvas,scale=c.width/640;
 s.ctx.setTransform(scale,0,0,scale,0,0);
 paintCity(s.painter,s.id,s.travel,s.time,s.look,s.high,s.rain);
 s.ctx.globalAlpha=1;s.root.setAttribute('data-study-ready','');
}
function sync(){
 for(const s of states){
  const active=allowed(s);s.root.toggleAttribute('data-study-active',active);
  if(!active){s.target=0;if(media.matches){s.look=0;s.travel=0;s.time=0;draw(s);}}
  if(s.pause){s.pause.disabled=media.matches;s.pause.setAttribute('aria-pressed',String(s.paused||media.matches));s.pause.textContent=media.matches?'Motion off':s.paused?'Resume':'Pause';}
 }
 if(states.some(allowed)){if(!frame){previous=0;frame=requestAnimationFrame(tick);}}
 else if(frame){cancelAnimationFrame(frame);frame=0;previous=0;}
}
function tick(now){
 frame=0;if(!states.some(allowed))return;
 if(!previous)previous=now;
 const elapsed=now-previous;
 if(elapsed>=32){const dt=Math.min(.08,elapsed/1000);previous=now;
  for(const s of states)if(allowed(s)){s.time+=dt;s.travel+=dt*STUDIES[s.id].speed*s.speed;s.look+=(s.target-s.look)*Math.min(1,dt*5);draw(s);}
 }
 frame=requestAnimationFrame(tick);
}
for(const root of document.querySelectorAll('[data-study]')){
 const id=root.dataset.study;if(!STUDIES[id])continue;
 const canvas=root.querySelector('canvas');let ctx=null;try{ctx=canvas.getContext('2d',{alpha:false});}catch{}
 if(!ctx)continue;
 const full=root.hasAttribute('data-study-full'),stage=root.querySelector('[data-study-stage]'),pause=root.querySelector('[data-study-pause]');
 const s={id,root,canvas,ctx,painter:canvasPainter(ctx),full,stage,pause,visible:!('IntersectionObserver' in window),paused:false,travel:0,time:0,look:0,target:0,speed:1,high:false,rain:true};
 states.push(s);
 function resize(){const w=stage.clientWidth;const cap=full?960:640;const width=Math.max(320,Math.min(cap,Math.round(w/32)*32));if(canvas.width!==width){canvas.width=width;canvas.height=Math.round(width*9/16);}draw(s);}
 resize();if('ResizeObserver' in window)new ResizeObserver(resize).observe(stage);else addEventListener('resize',resize);
 if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{s.visible=e.isIntersecting&&e.intersectionRatio>0;sync();},{threshold:[0,.01]}).observe(stage);
 stage.addEventListener('pointermove',e=>{if(!allowed(s)||e.pointerType==='mouse'&&!fine.matches)return;if(e.pointerType==='touch'&&!full)return;const box=stage.getBoundingClientRect();s.target=clamp((e.clientX-box.left)/box.width*2-1,-1,1);},{passive:true});
 stage.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||!allowed(s))return;const box=stage.getBoundingClientRect();s.target=clamp((e.clientX-box.left)/box.width*2-1,-1,1);},{passive:true});
 const reset=()=>s.target=0;
 for(const event of ['pointerleave','pointerup','pointercancel'])stage.addEventListener(event,reset,{passive:true});
 pause?.addEventListener('click',()=>{s.paused=!s.paused;sync();});
 if(full){
  for(const btn of root.querySelectorAll('[data-study-speed]'))btn.addEventListener('click',()=>{s.speed=Number(btn.dataset.studySpeed);for(const other of root.querySelectorAll('[data-study-speed]'))other.setAttribute('aria-pressed',String(other===btn));});
  root.querySelector('[data-study-view]')?.addEventListener('click',e=>{s.high=!s.high;e.currentTarget.setAttribute('aria-pressed',String(s.high));draw(s);});
  root.querySelector('[data-study-rain]')?.addEventListener('click',e=>{s.rain=!s.rain;e.currentTarget.setAttribute('aria-pressed',String(s.rain));draw(s);});
  for(const btn of root.querySelectorAll('[data-study-look]'))btn.addEventListener('click',()=>{s.target=clamp(s.target+Number(btn.dataset.studyLook),-1,1);if(!allowed(s)){s.look=s.target;draw(s);}});
  stage.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;e.preventDefault();s.target=e.key==='Home'?0:clamp(s.target+(e.key==='ArrowLeft'?-.3:.3),-1,1);if(!allowed(s)){s.look=s.target;draw(s);}});
 }
}
document.addEventListener('visibilitychange',sync);media.addEventListener('change',sync);
addEventListener('pagehide',()=>{suspended=true;sync();});addEventListener('pageshow',()=>{suspended=false;sync();});
new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-city-still']});
sync();
