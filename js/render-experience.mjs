const root=document.querySelector('#feje-experience');
if(root){
 const doc=document.documentElement,engine=root.dataset.engine,status=root.querySelector('[data-feje-status]'),start=root.querySelector('[data-feje-start]'),retry=root.querySelector('[data-feje-retry]'),menu=root.querySelector('[data-feje-menu]'),controls=root.querySelector('#feje-experience-controls');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let started=false,ready=false,failed=false,paused=false,timeout;
 const upstreamLoader=document.querySelector(engine==='cyber-web-city'?'#loadmsg':'#loader .st');
 const observer=upstreamLoader?new MutationObserver(()=>{if(started&&!ready&&!failed&&upstreamLoader.textContent.trim())status.textContent=upstreamLoader.textContent.trim();}):null;
 observer?.observe(upstreamLoader,{subtree:true,childList:true,characterData:true});
 const send=(type,detail)=>window.dispatchEvent(new CustomEvent(type,{detail}));
 function fail(message){root.removeAttribute('data-feje-starting');failed=true;ready=false;clearTimeout(timeout);observer?.disconnect();doc.removeAttribute('data-feje-ready');doc.setAttribute('data-feje-paused','');root.removeAttribute('data-feje-live');status.textContent=message;retry.hidden=false;start.hidden=true;}
 window.addEventListener('feje-ready',()=>{if(failed)return;root.removeAttribute('data-feje-starting');ready=true;clearTimeout(timeout);observer?.disconnect();root.setAttribute('data-feje-live','');status.textContent='Renderer ready';});
 window.addEventListener('feje-failed',()=>fail('The renderer could not start or lost its graphics device. You can retry or return to Render.'));
 async function boot(){
  if(started)return;started=true;root.setAttribute('data-feje-starting','');start.hidden=true;status.textContent='Loading a little something ♡';
  if(engine==='cyber-web-city'&&!navigator.gpu){fail('This city requires WebGPU. Try a compatible browser or device.');return;}
  timeout=setTimeout(()=>{if(!ready)fail('The city did not finish starting. Retry or return to Render.');},180000);
  try{await import(root.dataset.entry);}catch(e){console.error(e);fail('The rendering module could not load.');}
 }
 function toggleMenu(open){
  controls.hidden=!open;menu.setAttribute('aria-expanded',String(open));
  if(open)controls.scrollTop=0;
 }
 menu.addEventListener('click',()=>toggleMenu(controls.hidden));
 document.addEventListener('keydown',event=>{
  if(controls.hidden||event.key!=='Escape')return;
  event.preventDefault();event.stopPropagation();toggleMenu(false);menu.focus({preventScroll:true});
 },true);
 document.addEventListener('pointerdown',event=>{
  if(!controls.hidden&&!menu.contains(event.target)&&!controls.contains(event.target))toggleMenu(false);
 },true);
 controls.addEventListener('keydown',e=>e.stopPropagation());controls.addEventListener('keyup',e=>e.stopPropagation());
 for(const el of controls.querySelectorAll('[data-feje-mode]'))el.addEventListener('click',()=>{if(ready)send('feje-mode',el.dataset.fejeMode);});
 controls.querySelector('[data-feje-pause]').addEventListener('click',e=>{if(!ready)return;paused=!paused;doc.toggleAttribute('data-feje-paused',paused);e.currentTarget.setAttribute('aria-pressed',String(paused));e.currentTarget.textContent=paused?'Resume':'Pause';});
 const audio=controls.querySelector('[data-feje-audio]');if(audio)audio.addEventListener('click',()=>{if(!ready)return;const enabled=audio.getAttribute('aria-pressed')!=='true';audio.setAttribute('aria-pressed',String(enabled));audio.textContent=enabled?'Mute sound':'Enable sound';send('feje-audio',enabled);});
 const fullscreen=controls.querySelector('[data-feje-fullscreen]');if(!doc.requestFullscreen)fullscreen.hidden=true;else fullscreen.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await doc.requestFullscreen();}catch(e){console.warn(e);}});
 start.addEventListener('click',boot);retry.addEventListener('click',()=>location.reload());
 window.addEventListener('pageshow',e=>{if(e.persisted&&started)location.reload();});
 if(reduced.matches){status.textContent='Reduced motion is enabled. Start the interactive city when you are ready.';start.hidden=false;}else boot();
}
