import {loading} from './reveal.mjs';
// Directory cards keep their own media lifecycle. The homepage is a live scene.
export function renderMotionAllowed({visible,hidden,suspended,reduced,paused}){
 return visible&&!hidden&&!suspended&&!reduced&&!paused;
}
export function mountRenderGateway(root,win=root?.ownerDocument?.defaultView){
 if(!root||!win)return ()=>{};
 const doc=root.ownerDocument,card=root.querySelector('.render-card'),stage=root.querySelector('[data-render-stage]');
 const video=root.querySelector('[data-render-video]'),control=root.querySelector('[data-render-motion]');
 const reduced=win.matchMedia('(prefers-reduced-motion: reduce)'),fine=win.matchMedia('(hover: hover) and (pointer: fine)');
 const life=new win.AbortController(),{signal}=life;
 let visible=!win.IntersectionObserver,onStage=!win.IntersectionObserver,suspended=false,paused=false;
 let waiting;
 if(stage?.querySelector?.('.night-line'))import('./night-line.mjs').then(({mountLine})=>{
  if(!signal.aborted)mountLine(stage,signal);
 }).catch(()=>{if(!signal.aborted)loading(stage).fail()});
 let wanted=false,requested=false,failed=false,attempt=0,frame=null,observer=null,rect=null,lastPointer=-Infinity;
 const on=(el,type,fn,opts)=>el?.addEventListener(type,fn,{...opts,signal});
 const active=()=>!signal.aborted&&renderMotionAllowed({visible,hidden:doc.hidden,suspended,reduced:reduced.matches,paused});
 const canPlay=()=>active()&&onStage;
 const hideVideo=()=>{stage?.removeAttribute('data-render-playing');stage?.removeAttribute('data-render-loop-tail');};
 function cancelFrame(){
  if(!frame)return;
  if(frame.kind==='video')video?.cancelVideoFrameCallback?.(frame.id);
  else win.cancelAnimationFrame(frame.id);
  frame=null;
 }
 function queueFrame(){
  if(!video||!wanted||!canPlay()||video.paused||video.readyState<2||!video.videoWidth||!video.videoHeight||stage.hasAttribute('data-render-playing')||frame)return;
  const token=attempt;
  const present=()=>{
   frame=null;
   if(token===attempt&&wanted&&canPlay()&&!video.paused&&video.readyState>=2&&video.videoWidth&&video.videoHeight){stage.setAttribute('data-render-playing','');waiting?.ready();waiting=null;}
  };
  if(typeof video.requestVideoFrameCallback==='function')frame={kind:'video',id:video.requestVideoFrameCallback(present)};
  else frame={kind:'raf',id:win.requestAnimationFrame(present)};
 }
 function stopVideo(showPoster=false){
  waiting?.cancel();waiting=null;wanted=false;++attempt;cancelFrame();video?.pause();
  if(showPoster)hideVideo();
 }
 function sync(){
  const move=active();
  root.toggleAttribute('data-render-active',move);
  if(control){
   control.hidden=reduced.matches;
   control.setAttribute('aria-pressed',String(paused));
   const label=paused?'Resume Render motion':'Pause Render motion';
   control.setAttribute('aria-label',label);control.title=label;
  }
  if(!video)return;
  if(!canPlay()){stopVideo(reduced.matches);return;}
  if(failed)return;
  if(wanted){queueFrame();return;}
  wanted=true;const token=++attempt;
  video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;
  if(!requested){
   if(stage?.ownerDocument&&video.readyState<2)waiting=loading(stage);
   video.src=video.dataset.src;requested=true;
  }
  const reject=()=>{
   if(token===attempt&&wanted){wanted=false;waiting?.cancel();waiting=null;cancelFrame();hideVideo();}
  };
  try{const p=video.play();p?.then(()=>{if(token===attempt)queueFrame();}).catch(reject);}catch{reject();}
 }
 on(video,'playing',()=>{if(!wanted||!canPlay()){video.pause();return;}queueFrame();});
 on(video,'loadeddata',queueFrame);
 on(video,'timeupdate',()=>{
  // The media clock can advance before the browser delivers a preference change.
  if(wanted&&!canPlay()){sync();return;}
  queueFrame();
  // The supplied clip's endpoints have a small camera displacement. Fade to
  // the identical opening still at the tail rather than fade through black.
  const tail=Number.isFinite(video.duration)&&video.duration>1&&video.duration-video.currentTime<.34&&stage.hasAttribute('data-render-playing');
  if(stage.hasAttribute('data-render-loop-tail')!==tail)stage.toggleAttribute('data-render-loop-tail',tail);
 });
 on(video,'emptied',()=>{cancelFrame();hideVideo();});
 on(video,'error',()=>{
  failed=true;stopVideo(true);
  if(stage?.ownerDocument)loading(stage).fail(()=>{failed=false;requested=false;sync()});
 });
 on(win,'online',()=>{if(failed){failed=false;requested=false;sync();}});
 on(control,'click',()=>{paused=!paused;sync();});
 if(win.IntersectionObserver){
  observer=new win.IntersectionObserver(entries=>{
   for(const e of entries){
    if(e.target===root)visible=e.isIntersecting&&e.intersectionRatio>0;
    if(e.target===stage)onStage=e.isIntersecting&&e.intersectionRatio>0;
   }
   sync();
  },{threshold:[0,.01]});
  observer.observe(root);if(stage&&video)observer.observe(stage);
 }
 on(card,'pointerenter',e=>{if(fine.matches&&e.pointerType==='mouse')rect=card.getBoundingClientRect();},{passive:true});
 on(card,'pointermove',e=>{
  if(!active()||!fine.matches||e.pointerType!=='mouse'||e.timeStamp-lastPointer<32)return;
  lastPointer=e.timeStamp;rect=rect||card.getBoundingClientRect();
  const clamp=n=>Math.max(0,Math.min(100,n));
  card.style.setProperty('--render-x',clamp((e.clientX-rect.left)/rect.width*100).toFixed(1)+'%');
  card.style.setProperty('--render-y',clamp((e.clientY-rect.top)/rect.height*100).toFixed(1)+'%');
 },{passive:true});
 on(card,'pointerleave',()=>{rect=null;card.style.removeProperty('--render-x');card.style.removeProperty('--render-y');},{passive:true});
 on(win,'resize',()=>{rect=null;},{passive:true});
 on(win,'scroll',()=>{rect=null;},{passive:true});
 on(doc,'visibilitychange',sync);
 on(reduced,'change',sync);
 on(win,'pagehide',e=>{suspended=true;sync();if(!e.persisted)dispose();});
 on(win,'pageshow',()=>{suspended=false;sync();});
 function dispose(){life.abort();observer?.disconnect();stopVideo(true);root.removeAttribute('data-render-active');if(video&&requested){video.removeAttribute('src');video.load();}if(control)control.hidden=true;}
 sync();return dispose;
}
if(typeof document!=='undefined')for(const root of document.querySelectorAll('[data-render-root]'))mountRenderGateway(root);
