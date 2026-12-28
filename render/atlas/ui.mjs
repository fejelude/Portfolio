// UI owns input and presentation only. The engine is never imported here.
import {chartPoint,chartTrail} from "./field-guide.mjs";
export const REGIONS = {
  tokyo: {name:'Tokyo', local:'東京', lang:'ja', place:'JAPAN · JP', plate:'01',
    copy:'Follow the elevated tracks past blossom trees and painted gates.',
    art:'An illustrated field plate: an elevated train crosses behind a vermilion gate.',
    travelers:['Aoi','Edo retainer','Night courier']},
  shanghai: {name:'Shanghai', local:'上海', lang:'zh-Hans', place:'CHINA · CN', plate:'02',
    copy:'Trace a river bend between courtyard lanes and a skyline of glass.',
    art:'An illustrated field plate: a river quay faces a stepped skyline and brick arcades.',
    travelers:['River walker','Hanfu scholar','Bund cyclist']},
  seoul: {name:'Seoul', local:'서울', lang:'ko', place:'SOUTH KOREA · KR', plate:'03',
    copy:'Walk from tiled courtyards toward the mountain ridge beyond the city.',
    art:'An illustrated field plate: layered tiled roofs beneath a hilltop observation mast.',
    travelers:['Studio runner','Joseon traveler','Café messenger']}
};
const MODES={third:'Third person',first:'First person',free:'Free camera',photo:'Photography'};
const TRAVELERS=['signature','heritage','street'];
const KEYS=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight','Space','KeyC','PageDown','KeyJ','KeyL','KeyI','KeyK']);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const timeText=h=>{const n=((Math.round((Number(h)||0)*60)%1440)+1440)%1440;return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};

export function createUI(callbacks={}){
  const $=id=>document.getElementById(id), canvas=$('view'), consolePanel=$('console'), form=$('pass');
  const lifetime=new AbortController(), on=(el,type,listener,options={})=>el.addEventListener(type,listener,{...options,signal:lifetime.signal});
  const call=(name,...args)=>callbacks[name]?.(...args);
  const text=(node,value)=>{const s=String(value);if(node.textContent!==s)node.textContent=s;};
  let phase='desk', started=false, region='tokyo', character='signature', seed=20261225, activeMode='third', lastMode='third', audio=false, loading=false;
  let waypoint=null,journalSignature='',observationSignature='',placeSignature='', noticeSignature='', selectedRegion='tokyo', paused=false, pad=null, drag=null, boost=false;
  let chartOpen=false,lookSpeed=1,lastState={},captureStatus='idle',audioBusy=false,photoCompose=false;
  let mx=0,mz=0,dx=0,dy=0,frameX=performance.now(),frameY=frameX;
  let jumpHeld=false,jumpQueued=false;
  const keys=new Set(), input={moveX:0,moveZ:0,sprint:false,down:false};
  // A quick tap can begin and end between two slow GPU frames. Keep its rising edge.
  Object.defineProperty(input,'jump',{enumerable:true,
    get(){const value=jumpHeld||jumpQueued;jumpQueued=false;return value;},
    set(v){jumpHeld=!!v;if(jumpHeld)jumpQueued=true;}
  });
  // Delta consumption is owned by main.mjs; keyboard look remains frame-rate independent.
  for(const [axis,neg,pos] of [['X','KeyJ','KeyL'],['Y','KeyI','KeyK']])Object.defineProperty(input,'look'+axis,{
    enumerable:true,
    get(){const now=performance.now(),dt=clamp((now-(axis==='X'?frameX:frameY))/1000,0,1/15);
      return ((axis==='X'?dx:dy)+(Number(keys.has(pos))-Number(keys.has(neg)))*dt*260)*lookSpeed;},
    set(v){if(axis==='X'){dx=Number(v)||0;frameX=performance.now();}else{dy=Number(v)||0;frameY=performance.now();}}
  });
  const active=()=>phase==='field'&&!loading&&!consolePanel.open&&!document.hidden&&!paused;
  function axes(){
    let x=mx+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
    let z=mz+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
    const length=Math.max(1,Math.hypot(x,z));input.moveX=x/length;input.moveZ=z/length;
    if(x||z)$('walk-help').hidden=true;
    input.sprint=boost||keys.has('ShiftLeft')||keys.has('ShiftRight');input.down=keys.has('KeyC')||keys.has('PageDown')||heldDown;
  }
  let heldDown=false;
  const announce=s=>{if(s&&s!==noticeSignature){noticeSignature=s;text($('announcement'),s);}};
  function clear(){
    keys.clear();input.center=false;mx=mz=dx=dy=0;pad=drag=null;boost=heldDown=false;jumpHeld=jumpQueued=false;axes();frameX=frameY=performance.now();
    $('stick').style.removeProperty('--sx');$('stick').style.removeProperty('--sy');$('boost').setAttribute('aria-pressed','false');
  }
  function unlockLook(){if(document.pointerLockElement===canvas)document.exitPointerLock?.();}
  function setPaused(value){paused=!!value;if(paused)unlockLook();clear();call('onPause',paused);}
  function setLoading(value,label){if(label)text($('loading-label'),label);loading=!!value;$('loading').hidden=!loading;$('launch').disabled=loading;form.setAttribute('aria-busy',String(loading));}
  function lockDesk(disabled){for(const el of form.elements)el.disabled=disabled;}
  function selectCity(id,traveler=TRAVELERS[0]){
    const reg=REGIONS[id];if(!reg)return;
    selectedRegion=id;document.body.dataset.region=id;
    form.elements.region.value=id;
    text($('plate-no'),reg.plate+' / 03');text($('plate-name'),reg.local);$('plate-name').lang=reg.lang;
    text($('plate-location'),reg.name);text($('plate-sub'),reg.place);text($('description'),reg.copy);
    const image=$('illustration');image.alt=reg.art;const src='/render/atlas/plates/'+id+'.svg';if(image.getAttribute('src')!==src)image.src=src;
    $('traveler').replaceChildren(...reg.travelers.map((label,i)=>new Option(label,TRAVELERS[i])));$('traveler').value=TRAVELERS.includes(traveler)?traveler:TRAVELERS[0];
    text($('launch').querySelector('span'),(started?'Travel to ':'Enter ')+reg.name);
  }
  function modeView(mode){
    if(!MODES[mode])return;
    activeMode=mode;if(mode!=='photo'){photoCompose=false;$('hud').classList.remove('photo-compose');$('photo-compose').setAttribute('aria-pressed','false');text($('photo-compose'),'Reposition');}$('mode').value=mode;$('hud').classList.toggle('is-photo',mode==='photo');$('field-chart').hidden=!chartOpen||mode==='photo';$('photo-bar').hidden=mode!=='photo';
    $('descend').hidden=mode!=='free';text($('jump'),mode==='free'?'Rise':'Jump');text($('mode-readout'),MODES[mode].toUpperCase());
  }
  const setMode=mode=>{if(mode==='photo'&&activeMode!=='photo')lastMode=activeMode;modeView(mode);call('onMode',mode);};
  function field(){
    phase='field';$('field').removeAttribute('data-assembling');$('departure').hidden=true;$('field').hidden=false;$('hud').hidden=false;$('notice').hidden=true;
    document.body.dataset.region=region;text($('city-label'),REGIONS[region].name);setPaused(false);canvas.focus({preventScroll:true});
  }
  function openDesk(){
    phase='desk';setPaused(true);$('field').hidden=true;$('hud').hidden=true;$('departure').hidden=false;$('cancel-travel').hidden=!started;
    selectCity(region,character);$('seed').value=String(seed);setLoading(false);window.scrollTo(0,0);form.querySelector('input:checked')?.focus({preventScroll:true});
  }
  function menu(){
    if(phase!=='field'||consolePanel.open)return;
    setPaused(true);consolePanel.showModal();$('resume').focus({preventScroll:true});
  }
  function showError(message){
    clear();phase='error';$('field').removeAttribute('data-assembling');setLoading(false);lockDesk(false);if(consolePanel.open)consolePanel.close();
    $('hud').hidden=true;$('field').hidden=true;$('departure').hidden=false;$('departure').inert=true;
    $('notice').hidden=false;text($('error-text'),message||'This device could not start the renderer. Try a WebGL-capable browser.');$('retry').focus();call('onPause',true);
  }
  on($('retry'),'click',()=>location.reload());
  on(form,'change',e=>{if(e.target.name==='region')selectCity(e.target.value);else if(e.target.id==='arrival-quality')call('onQuality',e.target.value);});
  on(form,'submit',async e=>{
    e.preventDefault();if(loading||phase!=='desk'||!form.reportValidity())return;
    const id=selectedRegion, person=$('traveler').value, n=Number($('seed').value);if(!Number.isInteger(n)||n<0||n>4294967295)return;
    phase='launching';lockDesk(true);setLoading(true);$('field').setAttribute('data-assembling','');text($('launch').querySelector('span'),'Preparing '+REGIONS[id].name+'…');
    // The renderer must initialize against a measurable, visible canvas (not display:none).
    $('field').hidden=false;$('hud').hidden=true;
    try{
      await call(started?'onRegion':'onStart',id,person,n);
      if(phase==='error'||lifetime.signal.aborted)return;
      started=true;region=id;character=person;seed=n;setLoading(false);lockDesk(false);field();
      announce('Arrived in '+REGIONS[id].name+'. Open the Field desk for controls.');
    }catch(error){if(phase!=='error')showError(error?.message||'The district could not be loaded.');}
  });
  on($('cancel-travel'),'click',field);
  function toggleChart(){chartOpen=!chartOpen;$('map-toggle').setAttribute('aria-pressed',String(chartOpen));$('field-chart').hidden=!chartOpen||activeMode==='photo';if(chartOpen)drawChart(lastState);canvas.focus({preventScroll:true});}
  on($('field-menu'),'click',menu);
  on($('map-toggle'),'click',toggleChart);
  on($('observe'),'click',()=>{call('onObserve');canvas.focus({preventScroll:true});});
  on($('look-speed'),'change',e=>{lookSpeed=clamp(Number(e.target.value)||1,.5,2);});
  if(!canvas.requestPointerLock)$('mouse-look').hidden=true;
  on($('mouse-look'),'click',async()=>{
    if(document.pointerLockElement===canvas){unlockLook();return;}
    try{canvas.focus({preventScroll:true});await canvas.requestPointerLock?.();}
    catch{announce('Captured mouse look is unavailable; drag to look.');}
  });
  on(document,'pointerlockchange',()=>{const locked=document.pointerLockElement===canvas;if(active())canvas.focus({preventScroll:true});$('mouse-look').setAttribute('aria-pressed',String(locked));text($('mouse-look'),locked?'Release mouse':'Mouse look');drag=null;dx=dy=0;});
  on(document,'pointerlockerror',()=>announce('Captured mouse look unavailable; drag to look.'));
  on(window,'mousemove',e=>{if(document.pointerLockElement===canvas&&active()){dx+=clamp(Number(e.movementX)||0,-150,150);dy+=clamp(Number(e.movementY)||0,-150,150);}});

  on(consolePanel,'close',()=>{
    if(phase==='field'){setPaused(false);canvas.focus({preventScroll:true});}
  });
  on($('street-places'),'click',e=>{const b=e.target.closest('button[data-place]');if(b)call('onWaypoint',waypoint===b.dataset.place?null:b.dataset.place);});
  on($('journal'),'click',e=>{
    const button=e.target.closest('button[data-waypoint]');if(!button)return;
    call('onWaypoint',waypoint===button.dataset.waypoint?null:button.dataset.waypoint);
  });
  on($('switch-city'),'click',()=>{phase='desk';consolePanel.close();openDesk();});
  on($('mode'),'change',e=>{setMode(e.target.value);consolePanel.close();});
  on($('cycle'),'change',e=>call('onCycle',e.target.value==='on'));on($('dye'),'change',e=>call('onDye',e.target.value));
  on($('weather'),'change',e=>call('onWeather',e.target.value));on($('quality'),'change',e=>call('onQuality',e.target.value));
  on($('hour'),'input',e=>{const n=Number(e.target.value);text($('hour-value'),timeText(n));call('onTime',n);});
  on($('reset'),'click',()=>{call('onReset');consolePanel.close();});on($('capture'),'click',()=>call('onCapture'));
  on($('photo-save'),'click',e=>{call('onCapture');if(e.detail>0)canvas.focus({preventScroll:true});});on($('photo-compose'),'click',()=>{if(activeMode!=='photo')return;photoCompose=!photoCompose;$('hud').classList.toggle('photo-compose',photoCompose);$('photo-compose').setAttribute('aria-pressed',String(photoCompose));text($('photo-compose'),photoCompose?'Hide controls':'Reposition');clear();canvas.focus({preventScroll:true});});on($('photo-exit'),'click',()=>{setMode(lastMode);canvas.focus();});
  on($('audio'),'click',async()=>{if(audioBusy)return;audioBusy=true;$('audio').disabled=true;const next=!audio;try{const result=await call('onAudio',next);audio=typeof result==='boolean'?result:next;text($('audio'),audio?'Mute ambience':'Enable ambience');$('audio').setAttribute('aria-pressed',String(audio));}catch{announce('Audio is unavailable on this device.');}finally{audioBusy=false;$('audio').disabled=false;}});
  on($('ambience-volume'),'input',e=>{const n=clamp(Number(e.target.value)||0,0,1);text($('volume-value'),Math.round(n*100)+'%');call('onVolume',n);});
  on(window,'keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
    if(e.code==='Escape'&&document.pointerLockElement===canvas){e.preventDefault();unlockLook();return;}
    if(e.code==='Escape'&&phase==='field'&&!consolePanel.open){e.preventDefault();if(activeMode==='photo'){setMode(lastMode);canvas.focus();}else menu();return;}
    if(!active()||e.target?.closest?.('a,select,input,summary,textarea'))return; if(e.target?.closest?.('button')&&(e.code==='Space'||e.code==='Enter'))return; if(e.code==='KeyR'&&activeMode!=='free'){input.center=true;return;}
    if(e.code==='KeyM'){e.preventDefault();if(!e.repeat)toggleChart();return;}
    if(e.code==='KeyE'){e.preventDefault();if(!e.repeat&&(activeMode==='third'||activeMode==='first'))call('onObserve');return;}
    if(e.code==='KeyP'){e.preventDefault();if(!e.repeat)setMode(activeMode==='photo'?lastMode:'photo');return;}
    if(!KEYS.has(e.code))return;e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)input.jump=true;axes();
  });
  on(window,'keyup',e=>{if(keys.delete(e.code)){if(e.code==='Space')input.jump=false;axes();}});
  on(window,'blur',()=>{unlockLook();clear();});on(document,'visibilitychange',()=>{if(document.hidden)clear();});
  // A pointer may already have been cancelled when capture is attempted on a busy frame.
  const capturePointer=(el,id)=>{try{el.setPointerCapture(id);}catch{/* retain native in-element input */}};
  on(canvas,'pointerdown',e=>{if(!active()||drag||e.button!==0||document.pointerLockElement===canvas)return;canvas.focus({preventScroll:true});drag={id:e.pointerId,x:e.clientX,y:e.clientY};capturePointer(canvas,e.pointerId);});
  on(canvas,'pointermove',e=>{if(!drag||drag.id!==e.pointerId||!active())return;dx+=clamp(e.clientX-drag.x,-150,150);dy+=clamp(e.clientY-drag.y,-150,150);drag.x=e.clientX;drag.y=e.clientY;});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])on(canvas,event,e=>{if(drag?.id===e.pointerId)drag=null;});
  const stick=$('stick');
  function moveStick(e){
    if(pad!==e.pointerId)return;const rect=stick.getBoundingClientRect(),r=Math.max(1,rect.width*.35);
    let x=(e.clientX-rect.left-rect.width/2)/r,z=(rect.top+rect.height/2-e.clientY)/r,l=Math.max(1,Math.hypot(x,z));
    const amount=Math.max(0,(Math.hypot(x,z)/l-.12)/.88),gain=amount/Math.max(.001,Math.hypot(x,z)); mx=x*gain;mz=z*gain;stick.style.setProperty('--sx',(mx*r)+'px');stick.style.setProperty('--sy',(-mz*r)+'px');axes();
  }
  on(stick,'pointerdown',e=>{if(!active()||pad!==null)return;pad=e.pointerId;capturePointer(stick,pad);moveStick(e);});
  on(stick,'pointermove',moveStick);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])on(stick,event,e=>{if(pad!==e.pointerId)return;pad=null;mx=mz=0;axes();stick.style.removeProperty('--sx');stick.style.removeProperty('--sy');});
  const action=(id,start,end)=>{
    const el=$(id);on(el,'pointerdown',e=>{if(!active()||e.button!==0)return;capturePointer(el,e.pointerId);start();});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])on(el,event,end);
    on(el,'keydown',e=>{if(active()&&(e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();start();}});on(el,'keyup',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();end();}});
  };
  action('jump',()=>{input.jump=true;},()=>{input.jump=false;});
  action('descend',()=>{heldDown=true;axes();},()=>{heldDown=false;axes();});
  on($('boost'),'click',()=>{boost=!boost;axes();$('boost').setAttribute('aria-pressed',String(boost));});
  const svgNS='http://www.w3.org/2000/svg';
  function svg(tag,attrs={}){const el=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;}
  let chartSignature='';
  function drawChart(state){
    const p=(state.mode==='free'&&state.streamPosition)||state.position;
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return;
    const trail=state.fieldGuide?.trail||[],near=state.activity?.points||[],sites=state.landmarks||[];
    const sig=[Math.round(p.x*2),Math.round(p.z*2),trail.length,state.region,state.seed,state.waypoint,Array.from(state.discovered||[]).join(','),near.map(x=>x.id).join(','),sites.map(x=>x.id).join(',')].join('|');
    if(sig!==chartSignature){chartSignature=sig;
      $('chart-trail').setAttribute('d',chartTrail(trail,p));
      const pins=[];
      for(const item of near.slice(0,12)){const q=chartPoint(item,p);if(!q||q.outside)continue;pins.push(svg('rect',{x:q.x-1.45,y:q.z-1.45,width:2.9,height:2.9,transform:'rotate(45 '+q.x+' '+q.z+')',fill:'#cfad82',stroke:'#162720','stroke-width':.45}));}
      if(state.waypointTarget&&String(state.waypoint).startsWith('place:')){
        const q=chartPoint(state.waypointTarget,p);
        if(q)pins.push(svg('rect',{x:q.x-2,y:q.z-2,width:4,height:4,transform:'rotate(45 '+q.x+' '+q.z+')',fill:'#f9cf8b',stroke:'#162720','stroke-width':.55}));
      }
      const recorded=new Set(state.discovered||[]);
      for(const l of sites){const q=chartPoint(l,p);if(!q||q.outside&&l.id!==state.waypoint)continue;
        pins.push(svg('circle',{cx:q.x,cy:q.z,r:l.id===state.waypoint?3.4:2.3,fill:recorded.has(l.id)?'#ddecaf':'#263731',stroke:l.id===state.waypoint?'#f9cf8b':'#ddecaf','stroke-width':.65}));}
      $('chart-points').replaceChildren(...pins);
    }
    const heading=Number(state.cameraHeading)||0;$('chart-heading').setAttribute('transform','rotate('+(heading*180/Math.PI).toFixed(1)+')');
    text($('chart-status'),'50 m radius · North up · '+(state.fieldGuide?.travelled||0)+' m charted');
  }
  function update(state={}){
    if(phase==='error'||lifetime.signal.aborted)return;lastState=state;
    if(state.mode&&state.mode!==activeMode)modeView(state.mode);
    if(typeof state.cycle==='boolean')$('cycle').value=state.cycle?'on':'off';
    if(state.dye&&$('dye').value!==state.dye)$('dye').value=state.dye;
    if(state.quality){const value=state.qualityAuto?'auto':state.quality;if($('quality').value!==value)$('quality').value=value;}
    if(state.quality&&typeof state.qualityAuto==='boolean')$('arrival-quality').value=state.qualityAuto?'auto':state.quality;
    if(state.weather&&$('weather').value!==state.weather)$('weather').value=state.weather;
    if(Number.isFinite(state.volume)){text($('volume-value'),Math.round(state.volume*100)+'%');if(document.activeElement!==$('ambience-volume'))$('ambience-volume').value=String(state.volume);}
    if(Number.isFinite(state.hour)){
      const t=timeText(state.hour);text($('hour-readout'),t);text($('hour-value'),t);
      if(document.activeElement!==$('hour')){const v=Number(state.hour).toFixed(2);if(Math.abs(Number($('hour').value)-Number(v))>.125)$('hour').value=v;}
    }
    const sites=Array.isArray(state.landmarks)?state.landmarks:[];
    const discovered=state.discovered instanceof Set?state.discovered:new Set(Array.isArray(state.discovered)?state.discovered:[]);
    waypoint=state.waypoint||null;
    const signature=(state.region||region)+'|'+waypoint+'|'+sites.map(s=>s.id+':'+Number(discovered.has(s.id))).join(',');
    if(signature!==journalSignature){
      journalSignature=signature;const count=sites.filter(s=>discovered.has(s.id)).length;
      text($('landmark-readout'),'PLACES  '+count+' / '+sites.length);text($('progress'),count+' found');
      const focusId=document.activeElement?.dataset?.waypoint;
      $('journal').replaceChildren(...sites.map(s=>{
        const li=document.createElement('li'),recorded=discovered.has(s.id);
        li.classList.toggle('recorded',recorded);const label=document.createElement('span');
        label.textContent=(s.name||'Landmark')+(recorded?' · found':'');if(recorded&&s.description){const n=document.createElement('small');n.textContent=s.description;label.append(n);}
        const button=document.createElement('button'),selected=waypoint===s.id;button.type='button';button.dataset.waypoint=s.id;button.textContent=selected?'Tracking':'Track';button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-label','Track '+(s.name||'landmark'));li.append(label,button);return li;
      }));
      if(focusId)Array.from($('journal').querySelectorAll('button')).find(b=>b.dataset.waypoint===focusId)?.focus({preventScroll:true});
    }
    const near=state.nearest, dist=Number(near?.distance??near?.dist);
    const pos=(state.mode==='free'&&state.streamPosition)||state.position;let bearing='';
    if(pos&&near&&dist>=7&&[near.x,near.z,pos.x,pos.z].every(Number.isFinite)){
      const angle=Math.atan2(near.x-pos.x,pos.z-near.z);
      const octant=Math.round(angle*4/Math.PI);
      bearing=['N','NE','E','SE','S','SW','W','NW'][(octant+8)%8]+' ';
      if(Number.isFinite(state.cameraHeading)){
        const relative=Math.atan2(Math.sin(angle-state.cameraHeading),Math.cos(angle-state.cameraHeading));
        $('needle').hidden=false;$('needle').style.transform='rotate('+relative.toFixed(3)+'rad)';
        const heading=['ahead','ahead right','right','back right','behind','back left','left','ahead left'][(Math.round(relative*4/Math.PI)+8)%8];
        bearing=heading+' · '+bearing;
      }else $('needle').hidden=true;
    }else $('needle').hidden=true;
    text($('nearest'),near?.name?near.name+(Number.isFinite(dist)?' · '+bearing+Math.round(dist)+' m':''):'Look around :)');
    const district=state.district?.name;
    $('district-readout').hidden=!district;
    if(district)text($('district-readout'),district+(state.activity?.pedestrians>0?' · people nearby':''));
    const observation=state.observation;
    $('observe').hidden=!(observation&&state.active&&(activeMode==='third'||activeMode==='first'));
    if(observation)text($('observe-label'),'Observe · '+observation.name);
    const points=(state.activity?.points||[]).filter(p=>p?.id&&p.name&&Number.isFinite(p.x)&&Number.isFinite(p.z)).slice().sort((a,b)=>(a.distance??0)-(b.distance??0)).slice(0,4);
    $('street-places-wrap').hidden=!points.length;
    const pSig=(state.region||region)+'|'+waypoint+'|'+points.map(p=>p.id+':'+Math.round(Number(p.distance)||0)).join(',');
    if(pSig!==placeSignature){placeSignature=pSig;const focused=document.activeElement?.dataset?.place;
      $('street-places').replaceChildren(...points.map(p=>{const li=document.createElement('li'),label=document.createElement('span'),b=document.createElement('button'),id='place:'+p.id;
        label.textContent=p.name+(Number.isFinite(p.distance)?' · '+Math.round(p.distance)+' m':'');
        b.type='button';b.dataset.place=id;b.textContent=waypoint===id?'Tracking':'Track';b.setAttribute('aria-pressed',String(waypoint===id));b.setAttribute('aria-label','Track '+p.name);li.append(label,b);return li;}));
      if(focused)Array.from($('street-places').querySelectorAll('button')).find(b=>b.dataset.place===focused)?.focus({preventScroll:true});
    }
    const notes=state.fieldGuide?.notes||[];
    const obsSig=(state.region||region)+'|'+notes.map(n=>n.id+'@'+n.weather+':'+n.hour).join(',');
    if(obsSig!==observationSignature){observationSignature=obsSig;text($('observation-progress'),notes.length+' notes');
      $('observations').replaceChildren(...notes.slice().reverse().map(n=>{const li=document.createElement('li'),head=document.createElement('strong'),sub=document.createElement('small');
        head.textContent=n.name;sub.textContent=n.caption+' · '+timeText(n.hour);li.append(head,sub);return li;}));
    }
    if(chartOpen&&activeMode!=='photo')drawChart(state);
    $('field-note').hidden=!state.message; if(state.message)text($('field-note'),state.message);
    for(const id of ['capture','photo-save'])$(id).disabled=captureStatus==='saving'||!!state.qualityPending;
    if(Number.isFinite(state.fps))text($('frame-readout'),'FRAME RATE  '+Math.round(state.fps)+' FPS'+(state.graphics?.economyActive?' · LOW / ECONOMY':'')+(state.qualityPending?' · DETAIL LOADING':'') );
    if(state.message){announce(state.message);}
  }
  function setCaptureState(status,url='',filename=''){
    captureStatus=status;
    for(const id of ['capture','photo-save']){
      const button=$(id);button.disabled=status==='saving'||!!lastState.qualityPending;text(button,status==='saving'?'Preparing PNG…':'Save frame');
    }
    for(const id of ['capture-download','photo-download']){
      const link=$(id);link.hidden=!url;if(url){link.href=url;link.download=filename;}else{link.removeAttribute('href');link.removeAttribute('download');}
    }
    if(status==='saving')announce('Preparing PNG.');
    if(status==='ready')announce('PNG ready. Use the Download PNG link to save again.');
    return consolePanel.open?$('capture-download'):$('photo-download');
  }
  const arrival=new URLSearchParams(window.location.search).get('city');
  selectCity(Object.hasOwn(REGIONS,arrival)?arrival:region);modeView('third');setLoading(false);
  return {canvas,input,update,showError,setLoading,setCaptureState,destroy(){unlockLook();lifetime.abort();clear();if(consolePanel.open)consolePanel.close();}};
}
