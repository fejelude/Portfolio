import {loading as reveal} from './reveal.mjs';
import { COLLECTION, collectibleAt } from './home-world-catalogue.mjs';
/* Progressive enhancement: native navigation never depends on graphics. */
const stage=document.querySelector('#world-stage');
if(stage){
  const $=id=>document.getElementById(id);
  const district=$('fj-dialog');
  const host=$('world-canvas-host'), launch=$('world-launch'), controls=$('world-controls'), instructions=$('world-instructions');
  const motionQuery=matchMedia('(prefers-reduced-motion: reduce)'), coarse=matchMedia('(pointer: coarse)');
  const exhibitVisibility=matchMedia('(any-pointer: coarse), (width > 900px) and (any-hover: hover) and (any-pointer: fine)');
  const deferLoading=coarse.matches||innerWidth<=900||(navigator.deviceMemory&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||navigator.connection?.saveData;
  let sceneEvents=null,markerNodes=[],renderer=null,canvas=null,api=null,loading=false,visible=!('IntersectionObserver' in window),paused=motionQuery.matches,lights=true,frame=0,last=0,time=0,goal,current,drag,active='arrival',sizeObserver;
  const cleanup=new AbortController(),signal=cleanup.signal;
  let selected=0,queued=0,switchTimer=0,showcase=false;
  const collection=$('world-collection'),choiceButtons=[...collection.querySelectorAll('[data-collectible-choice]')],poster=stage.querySelector('.world-poster');
  const buttons=[...controls.querySelectorAll('[data-world-view]')];
  const listen=(target,event,handler,opts={})=>target.addEventListener(event,handler,{...opts,signal});
  const sceneListen=(target,event,handler)=>target.addEventListener(event,handler,{signal:sceneEvents.signal});
  let motor;
  let run=null,inspecting=false,expanded=false;
  const keys=new Set(),pedals=[...stage.querySelectorAll('[data-pedal]')];
  const viewport=$('world-viewport'),tours=$('garage-tours'),hud=$('garage-hud');
  const held=new Map();
  const sound=$('garage-sound');
  listen(sound,'click',async()=>{
    sound.disabled=true;
    try{
      motor??=api.garageMotor();
      const playing=await motor.toggle();
      sound.textContent=playing?'Sound on':'Sound off';
      sound.setAttribute('aria-pressed',String(playing));
      if(run&&!run.finished&&usable())motor.update(run.speed);
    }catch{motor?.dispose();sound.textContent='Unavailable';}
    finally{sound.disabled=false;}
  });
  function resetInput(){
    keys.clear();held.clear();
    for(const button of pedals)button.classList.remove('held');
  }
  function setExpanded(value){
    expanded=value;
    stage.toggleAttribute('data-expanded',value);
    $('garage-switch').hidden=!value;
    $('garage-expand').setAttribute('aria-pressed',String(value));
    $('garage-expand').setAttribute('aria-label',value?'Collapse garage':'Expand garage');
    request();
  }
  function inspect(mode){
    inspecting=!!mode;
    $('garage-inspection').hidden=!mode;
    $('garage-inspect').textContent=mode?'Done':'Inspect';
    $('garage-inspect').setAttribute('aria-expanded',String(!!mode));
    stage.toggleAttribute('data-inspecting',!!mode);
    if(!mode)return;
    setShowcase(false);
    const [name,description]=api.details[selected];
    const target=api.inspection(selected,mode);
    const delta=target.yaw-current.yaw;
    target.yaw=current.yaw+Math.atan2(Math.sin(delta),Math.cos(delta));
    if(renderer.viewWidth<650){target.radius*=1.24;target.target[1]-=.48;}
    goal=target;
    for(const b of stage.querySelectorAll('[data-lens]'))b.setAttribute('aria-pressed',String(b.dataset.lens===mode));
    $('garage-note').textContent=mode==='detail'?name+' · '+description:mode==='wheels'?
      'Front axle · forged spokes, brake disc and caliper.':collectibleAt(selected).name+' · '+collectibleAt(selected).world;
    request();
  }
  function startRun(){
    if(!renderer)return;
    endSwitch();queued=selected;setShowcase(false);inspect(null);resetInput();
    run=api.createRun(selected);
    renderer.drive=run;
    stage.dataset.driving='';
    hud.hidden=false;tours.hidden=true;
    $('garage-hint').hidden=false;
    $('garage-hint').textContent=coarse.matches?'Hold ↑ to drive. Follow the diamonds.':'Drive through the diamonds · WASD or arrows';
    $('garage-exit').textContent='Stop driving';
    canvas.focus({preventScroll:true});
    if(!expanded)viewport.scrollIntoView({block:'center',behavior:'instant'});
    updateRun(0);request();
  }
  function endRun(){
    if(!run)return;
    motor?.dispose();sound.textContent='Sound off';sound.setAttribute('aria-pressed','false');
    resetInput();run=null;renderer.drive=null;renderer.reflectedView=null;
    delete stage.dataset.driving;hud.hidden=true;tours.hidden=false;
    select('arrival');
    current=api.copyView(goal);request();
  }
  function updateRun(dt){
    if(run.finished)return;
    const gate=run.gate;
    api.advance(run,keys,dt);
    if(gate!==run.gate)motor?.stamp();
    if(run.finished)motor?.quiet();else motor?.update(run.speed);
    const yaw=run.yaw+Math.PI;
    const narrow=renderer.viewWidth<renderer.viewHeight;
    // The camera trails the back axle. Lift over nearby stalls and keep the
    // next few metres of road in frame. Reduced motion uses a fixed north-up view.
    const lift=Math.max(0,(Math.max(Math.abs(run.x),Math.abs(run.z))-5)*.09);
    const lead=paused?0:.64;
    goal={target:[run.x+Math.sin(run.yaw)*lead,.24,run.z+Math.cos(run.yaw)*lead],
      yaw:paused?0:yaw,pitch:paused?1.27:.57+lift,radius:paused?11:narrow?7.7:6.62};
    if(!dt||paused)current=api.copyView(goal);
    if(run.finished){
      if(run.gate!==gate){
        resetInput();
        const record='feje.garage.best.'+selected;
        let best=run.elapsed;
        try{
          const old=Number(localStorage.getItem(record));
          if(old>0&&Number.isFinite(old))best=Math.min(old,best);
          localStorage.setItem(record,String(best));
        }catch{}
        $('garage-stamp').textContent='6/6 · Complete';
        choiceButtons[selected].dataset.completed='';
        choiceButtons[selected].title=collectibleAt(selected).name+' · '+best.toFixed(2)+'s';
        $('garage-hint').hidden=false;
        $('garage-hint').textContent=run.elapsed.toFixed(2)+'s · Personal best '+best.toFixed(2)+'s';
        $('garage-exit').textContent='Finish';
        $('garage-time').textContent=run.elapsed.toFixed(1)+'s';
        $('garage-beacon').hidden=$('garage-compass').hidden=true;
      }
      return;
    }
    const [name,gx,gz]=run.route[run.gate];
    if(gate!==run.gate||!dt)$('garage-stamp').textContent=(run.gate+1)+'/6 · '+name;
    const clock=run.elapsed.toFixed(1)+'s';
    if($('garage-time').textContent!==clock)$('garage-time').textContent=clock;
    if(run.started)$('garage-hint').hidden=true;
    const marker=$('garage-beacon'),compass=$('garage-compass');
    const p=renderer.project([gx,.38,gz]);
    marker.hidden=!p||p[1]<52||p[1]>renderer.viewHeight-75;
    if(!marker.hidden)marker.style.transform='translate('+p[0]+'px,'+p[1]+'px) translate(-50%,-50%)';
    compass.hidden=false;
    const angle=Math.atan2(gx-run.x,gz-run.z);
    compass.style.transform='rotate('+(current.yaw+Math.PI-angle)+'rad)';
  }
  listen($('garage-start'),'click',startRun);
  listen($('garage-back'),'click',()=>changeCollectible(queued-1));
  listen($('garage-forward'),'click',()=>changeCollectible(queued+1));
  listen($('garage-exit'),'click',()=>{endRun();$('garage-start').focus({preventScroll:true});});
  listen($('garage-expand'),'click',()=>setExpanded(!expanded));
  listen($('garage-inspect'),'click',()=>{if(inspecting)select('arrival');else inspect('detail');});
  for(const b of stage.querySelectorAll('[data-lens]'))listen(b,'click',()=>inspect(b.dataset.lens));
  const codes={ArrowUp:'up',ArrowLeft:'left',ArrowDown:'down',ArrowRight:'right',w:'up',a:'left',s:'down',d:'right'};
  function keyInput(e){
    if(e.type==='keydown'&&e.key==='Tab'&&expanded){
      const focusable=[...viewport.querySelectorAll('canvas,button')].filter(el=>el.getClientRects().length);
      if((!e.shiftKey&&e.target===focusable.at(-1))||(e.shiftKey&&e.target===focusable[0])){
        e.preventDefault();focusable[e.shiftKey?focusable.length-1:0].focus();
      }
    }
    if(e.type==='keydown'&&e.key==='Escape'){
      if(run){endRun();canvas.focus({preventScroll:true});}
      else if(inspecting)select('arrival');
      else if(expanded)setExpanded(false);
      return;
    }
    const key=codes[e.key]||codes[e.key.toLowerCase()];
    if(run&&key&&e.type==='keyup')keys.delete(key);
    if(!run||!key||e.altKey||e.metaKey||e.ctrlKey||!viewport.contains(e.target))return;
    e.preventDefault();
    if(e.type==='keydown')keys.add(key);else keys.delete(key);
    request();
  }
  listen(document,'keydown',keyInput);listen(document,'keyup',keyInput);
  listen(window,'blur',()=>{resetInput();motor?.quiet();});
  listen(viewport,'focusout',e=>{if(!viewport.contains(e.relatedTarget))resetInput();});
  for(const b of pedals){
    listen(b,'pointerdown',e=>{
      e.preventDefault();b.setPointerCapture(e.pointerId);
      held.set(e.pointerId,b.dataset.pedal);
      keys.add(b.dataset.pedal);b.classList.add('held');request();
    });
    listen(b,'lostpointercapture',e=>{
      held.delete(e.pointerId);
      if(![...held.values()].includes(b.dataset.pedal)){
        keys.delete(b.dataset.pedal);b.classList.remove('held');
      }
    });
    listen(b,'keydown',e=>{if(e.key===' '||e.key==='Enter'){keys.add(b.dataset.pedal);request();}});
    listen(b,'keyup',()=>keys.delete(b.dataset.pedal));
  }

  function makeMarkers(){
    const layer=$('world-markers');layer.replaceChildren();
    markerNodes=Object.entries(api.STATIONS).map(([key,v])=>{
      const node=document.createElement('span');node.className='world-marker';node.textContent=v.label;node.hidden=true;layer.append(node);return {node,v,key,x:null,y:null};
    });
  }
  function updateMarkers(){
    if(run||inspecting)return;
    for(const m of markerNodes){
      const p=renderer.project(m.v.marker);
      const show=p&&p[0]>59&&p[0]<renderer.viewWidth-59&&p[1]>(expanded?98:64)&&p[1]<renderer.viewHeight-75&&m.key!==active;
      const hidden=!show;
      if(m.node.hidden!==hidden)m.node.hidden=hidden;
      if(hidden)continue;
      const x=Math.round(p[0]),y=Math.round(p[1]);
      if(x!==m.x||y!==m.y){
        // Keep the label centered above the projected point without relayout.
        m.node.style.transform=`translate(${x}px,${y}px) translate(-50%,-100%)`;
        m.x=x;m.y=y;
      }
    }
  }
  const showLaunch=(label='Explore my collectibles XD ↗')=>{launch.textContent=label;launch.hidden=false;};
  const setShowcase=value=>{showcase=Boolean(value)&&!motionQuery.matches;$('world-showcase').setAttribute('aria-pressed',String(showcase));};
  const updateCollection=()=>{
    const car=collectibleAt(selected),n=String(selected+1).padStart(2,'0');
    stage.dataset.collectible=String(selected);stage.style.setProperty('--collection-accent',car.accent);
    $('garage-model').textContent=car.name;
    if(api)$('garage-signature').textContent=api.details[selected][0];
    $('world-collectible-index').textContent='FJ / '+n;
    $('collection-counter').textContent=n+' / '+String(COLLECTION.length).padStart(2,'0');
    $('collection-name').textContent=car.name;$('collection-world').textContent=car.world;
    poster.style.backgroundImage='url("'+car.poster+'")';
    poster.setAttribute('aria-label',car.name+' inspired concept in '+car.world);
    choiceButtons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.collectibleChoice)===selected)));
  };
  const endSwitch=()=>{clearTimeout(switchTimer);switchTimer=0;delete stage.dataset.switching;};
  function changeCollectible(index){
    if(run)endRun();
    queued=(index+COLLECTION.length)%COLLECTION.length;
    clearTimeout(switchTimer);switchTimer=0;
    if(queued===selected){endSwitch();return;}
    const commit=()=>{
      switchTimer=0;selected=queued;setShowcase(false);updateCollection();
      if(renderer){
        try{
          renderer.setCollectible(selected);time=0;
          const reveal=!paused&&!motionQuery.matches&&visible&&!document.hidden;
          current=api.copyView(api.STATIONS.arrival);
          if(reveal){current.yaw-=.58;current.radius+=1.85;current.pitch+=.21;}
          goal=api.copyView(api.STATIONS.arrival);
          select('arrival');renderer.draw(current,lights,time);updateMarkers();
        }catch(error){fallback('Graphics are not available rn. Try again ↗');}
      }
      endSwitch();request();
    };
    if(renderer&&visible&&!document.hidden&&!motionQuery.matches&&!paused){stage.dataset.switching='true';switchTimer=setTimeout(commit,180);}
    else commit();
  }
  const select=key=>{
    if(!api||!api.STATIONS[key])return;
    if(run)endRun();
    if(inspecting)inspect(null);
    if(key!=='arrival')setShowcase(false);
    active=key;const v=api.STATIONS[key];goal=api.copyView(v);
    if(current){const delta=goal.yaw-current.yaw;goal.yaw=current.yaw+Math.atan2(Math.sin(delta),Math.cos(delta));}
    $('world-status').textContent=v.label;$('world-description').textContent=v.description;
    const link=$('world-destination');link.setAttribute('href',v.link);link.textContent=v.action;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.worldView===key)));request();
  };
  const stop=()=>{motor?.quiet();resetInput();if(frame)cancelAnimationFrame(frame);frame=0;last=0;};
  const usable=()=>renderer&&visible&&!document.hidden&&!district?.open&&stage.dataset.state==='live';
  function request(){if(usable()&&!frame)frame=requestAnimationFrame(tick);}
  function tick(now){
    frame=0;if(!usable())return;
    const dt=last?Math.min(.1,(now-last)/1000):1/60;last=now;
    if(showcase&&!paused)goal.yaw+=dt*.30;
    if(run)updateRun(dt);

    const distance=api.blendView(current,goal,dt,paused||motionQuery.matches);
    // Keep prolonged showcase sessions numerically stable without a camera jump.
    if(Math.abs(current.yaw)>Math.PI*32){const turn=Math.trunc(current.yaw/(2*Math.PI))*2*Math.PI;current.yaw-=turn;goal.yaw-=turn;}
    if(!paused)time+=dt;
    renderer.draw(current,lights,time);updateMarkers();
    if(!paused)renderer.observeFrame(dt);
    if(!paused||distance>.002||(run&&!run.finished&&(keys.size||run.started)))request();else last=0;
  }
  function fallback(message){
    if(run)endRun();inspect(null);setExpanded(false);tours.hidden=true;
    endSwitch();selected=queued;updateCollection();setShowcase(false);
    stop();sizeObserver?.disconnect();sceneEvents?.abort();renderer?.dispose();renderer=null;drag=null;markerNodes=[];$('world-markers').replaceChildren();
    canvas?.remove();canvas=null;stage.dataset.state='fallback';controls.hidden=true;instructions.hidden=true;
    showLaunch(message);loading=false;
  }
  // Deep links can land many chapters below the garage. Keep the original
  // idle desktop launch, but don't compile shaders for an unseen exhibit.
  let autoPending=!deferLoading&&!motionQuery.matches, idleQueued=false;
  function warm(){
    if(!autoPending||idleQueued||!visible||document.hidden||motionQuery.matches||signal.aborted)return;
    idleQueued=true;
    const run=()=>{
      idleQueued=false;
      if(autoPending&&visible&&!document.hidden&&!motionQuery.matches&&!signal.aborted)start();
    };
    if('requestIdleCallback' in window)requestIdleCallback(run,{timeout:1200});
    else setTimeout(run,250);
  }
  async function start(){
    if(loading||renderer||signal.aborted)return;
    const veil=reveal(stage);autoPending=false;loading=true;launch.hidden=false;launch.disabled=true;launch.textContent='Loading my collectibles…';
    try{
      api=await import('./home-world-renderer.mjs');
      if(signal.aborted)return;
      sceneEvents=new AbortController();
      canvas=document.createElement('canvas');canvas.tabIndex=0;canvas.setAttribute('aria-label','Hypercar collection scene. Drag or use arrow keys to orbit. Destination buttons below.');
      host.append(canvas);renderer=new api.TerminalRenderer(canvas,deferLoading,selected);
      updateCollection();
      current=api.copyView(api.STATIONS[active]);goal=api.copyView(current);
      renderer.draw(current,lights,time);
      makeMarkers();updateMarkers();stage.dataset.state='live';launch.hidden=true;controls.hidden=false;instructions.hidden=true;tours.hidden=false;select(active);
      if('ResizeObserver' in window){sizeObserver=new ResizeObserver(request);sizeObserver.observe(host);}
      sceneListen(canvas,'webglcontextlost',e=>{e.preventDefault();fallback('Oops, graphics stopped. Try again ↗');});
      sceneListen(canvas,'pointerdown',e=>{if(run||e.button!==0)return;setShowcase(false);drag={x:e.clientX,y:e.clientY,originX:e.clientX,originY:e.clientY,id:e.pointerId,moved:false};canvas.setPointerCapture?.(e.pointerId);});
      sceneListen(canvas,'pointermove',e=>{
        if(!drag||drag.id!==e.pointerId)return;
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(Math.hypot(e.clientX-drag.originX,e.clientY-drag.originY)>5)drag.moved=true;
        if(drag.moved){goal.yaw-=dx*.008;goal.pitch=Math.max(.09,Math.min(.72,goal.pitch+dy*.005));request();}
        drag.x=e.clientX;drag.y=e.clientY;
      });
      sceneListen(canvas,'pointerup',e=>{
        if(!drag||drag.id!==e.pointerId)return;
        if(!drag.moved&&!inspecting){
          const rect=canvas.getBoundingClientRect();let best=null,d=42;
          for(const {key,node,v} of markerNodes){if(node.hidden)continue;const p=renderer.project(v.marker);if(!p)continue;const bounds=node.getBoundingClientRect();if(e.clientX>=bounds.left&&e.clientX<=bounds.right&&e.clientY>=bounds.top&&e.clientY<=bounds.bottom){best=key;break;}const n=Math.hypot(e.clientX-rect.left-p[0],e.clientY-rect.top-p[1]);if(n<d){best=key;d=n;}}
          if(best)select(best);
        }
        drag=null;
      });
      sceneListen(canvas,'pointercancel',()=>{drag=null;});
      sceneListen(canvas,'lostpointercapture',()=>{drag=null;});
      sceneListen(canvas,'keydown',e=>{
        if(run)return;
        const dirs={ArrowLeft:[.18,0],ArrowRight:[-.18,0],ArrowUp:[0,-.08],ArrowDown:[0,.08]};
        if(e.key==='Home'){e.preventDefault();setShowcase(false);select('arrival');return;}
        if(!dirs[e.key])return;e.preventDefault();setShowcase(false);goal.yaw+=dirs[e.key][0];goal.pitch=Math.max(.09,Math.min(.72,goal.pitch+dirs[e.key][1]));request();
      });
      request();
    }catch(error){fallback('Graphics are not available rn. Try again ↗');}
    finally{veil.ready();loading=false;launch.disabled=false;}
  }
  for(const [i,b] of choiceButtons.entries()){
    try{
      const best=Number(localStorage.getItem('feje.garage.best.'+i));
      if(best>0&&Number.isFinite(best)){b.dataset.completed='';b.title=collectibleAt(i).name+' · '+best.toFixed(2)+'s';}
    }catch{}
  }
  collection.hidden=false;updateCollection();
  const previews=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return;
    previews.disconnect();
    import('./home-world-thumbs.mjs').then(({mountCars})=>mountCars(choiceButtons,poster,stage,signal,motionQuery)).catch(()=>{});
  },{rootMargin:'140px'});
  previews.observe(collection);signal.addEventListener('abort',()=>previews.disconnect());
  choiceButtons.forEach(b=>listen(b,'click',()=>changeCollectible(Number(b.dataset.collectibleChoice))));
  listen($('collection-prev'),'click',()=>changeCollectible(queued-1));
  listen($('collection-next'),'click',()=>changeCollectible(queued+1));
  listen($('world-showcase'),'click',()=>{if(motionQuery.matches)return;if(showcase){setShowcase(false);return;}select('arrival');setShowcase(true);paused=false;request();});
  $('world-showcase').disabled=motionQuery.matches;
  // Markers have equivalent keyboard-operable destination buttons.
  buttons.forEach(b=>listen(b,'click',()=>select(b.dataset.worldView)));
  listen($('world-lights'),'click',()=>{lights=!lights;$('world-lights').setAttribute('aria-pressed',String(lights));request();});
  listen(launch,'click',start);
  listen(window,'resize',request);
  listen(document,'feje:drive',stop);
  if(district)listen(district,'close',request);
  listen(document,'visibilitychange',()=>{if(document.hidden)stop();else{warm();request();}});
  listen(motionQuery,'change',e=>{paused=e.matches;if(paused)setShowcase(false);$('world-showcase').disabled=e.matches;warm();request();});
  // The legacy smooth-scroll handler doesn't focus its destination; keep the
  // skip link useful for keyboard users without touching shared main.js.
  listen(document.querySelector('.skip-link'),'click',e=>{
    e.preventDefault();e.stopImmediatePropagation();
    const main=$('main-content');main.focus({preventScroll:true});main.scrollIntoView({behavior:'auto'});
  });
  // Existing page anchors also select a corresponding view without intercepting navigation.
  listen(document,'click',e=>{
    const href=e.target.closest?.('a[href^="#"]')?.getAttribute('href');
    if(!href||!api)return;
    const key=Object.keys(api.STATIONS).find(k=>api.STATIONS[k].link===href);if(key&&key!==active)select(key);
  });
  let observer;
  if('IntersectionObserver' in window){
    observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(visible){warm();request();}else stop();
    });
    // The directory and controls can remain visible well after the
    // exhibit leaves the screen. Stop submitting frames at the exhibit edge.
    const observeExhibit=()=>{
      observer.disconnect();
      observer.observe(exhibitVisibility.matches?host.parentElement:stage);
    };
    observeExhibit();
    listen(exhibitVisibility,'change',observeExhibit);
  }
  listen(window,'pagehide',e=>{stop();if(!e.persisted){motor?.dispose();endSwitch();observer?.disconnect();sizeObserver?.disconnect();sceneEvents?.abort();renderer?.dispose();cleanup.abort();}});
  listen(window,'pageshow',()=>{warm();request();});
  showLaunch();
  // On touch, data saver, lower-end devices and reduced motion, users opt in.
  warm();
}
