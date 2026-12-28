// ATLAS · orchestration only. Do not load WebGL and generation modules until entry.
import { createUI } from './ui.mjs';
import {createFieldGuide,nearestObservation} from './field-guide.mjs';
import {acousticObstruction} from './ambience-control.mjs';

const REGIONS = ['tokyo', 'shanghai', 'seoul'];
const CHARACTERS = ['signature', 'heritage', 'street'];
const QUALITIES = ['low', 'medium', 'high', 'ultra'];
const WEATHERS = ['clear', 'overcast', 'rain', 'snow', 'fog'];
const MODES = ['third', 'first', 'free', 'photo'];
let graphics, world, player, sound, engineModules, animation = 0, generation = 0;
let active = false, paused = true, loading = false, disposed = false;
let guide=null,activity=null,observation=null,qualityRevision=0,qualityPending=false,activityAt=0,activityPosition=null;
let captureURL='',capturePending=false,captureSerial=0,economyShown=false;
let region = 'tokyo', character = 'signature', seed = 20261225;
let qualitySelected=false, weatherSelected=false, timeSelected=false;
const ARRIVALS={tokyo:{hour:17,weather:'clear'},shanghai:{hour:18,weather:'rain'},seoul:{hour:16.25,weather:'clear'}};
let quality = 'high', weather = 'clear', hour = 17, mode = 'third', audio = false, volume = .75, audioRevision = 0;
let dye = 'default', cycle = false, discovered = new Set(), nearest = null, waypoint = null, message = '', noticeUntil = 0;
let lastFrame = 0, lastHUD = 0, lastClock = 0, fps = 0, frameMean = 0, elapsed = 0;
const clamp = (n,a,b) => Math.min(b, Math.max(a,n));
const oneOf = (value,choices,otherwise) => choices.includes(value) ? value : otherwise;
const key = () => 'fejelude-atlas-discovery-v1:' + region + ':' + seed;
function readDiscovery() {
  const ids = new Set(world?.landmarks?.map(l => l.id));
  try {
    const saved = JSON.parse(localStorage.getItem(key()) || '[]');
    return new Set(Array.isArray(saved) ? saved.filter(i => ids.has(i)) : []);
  } catch { return new Set(); }
}
function saveDiscovery() {
  try { localStorage.setItem(key(), JSON.stringify([...discovered])); } catch {}
}
function pos(p) { return p ? {x:p.x,y:p.y,z:p.z} : null; }
function snapshot() {
  const direction=graphics?.camera?.matrixWorld?.elements;
  const cameraHeading=direction ? Math.atan2(-direction[8],direction[10]) : 0;
  return {active,loading,region,character,seed,quality,qualityAuto:!qualitySelected,qualityPending,weather,hour,mode,paused,fps:Math.round(fps),position:pos(player?.position),streamPosition:pos(player?.streamPosition),
    landmarks:world?.landmarks || [], discovered:[...discovered], nearest, waypoint:waypoint?.id || null, waypointTarget:waypoint?{...waypoint}:null, cameraHeading, message, audio, volume, cycle, dye,
    graphics:graphics?.stats(), world:world?.stats(), player:player?.stats(),
    district:activity?.district || null,activity:activity?{...activity}:null, observation, fieldGuide:guide?.snapshot() || {notes:[],trail:[],travelled:0}};
}
Object.defineProperty(window, '__atlasSnapshot', {value:snapshot, configurable:true});
function notify(text) {
  message = text; noticeUntil = elapsed + 5;
  hud();
}
function hud() { ui.update(snapshot()); }
const frameAfter = () => new Promise(resolve => requestAnimationFrame(resolve));
function stopLoop() { if (animation) cancelAnimationFrame(animation); animation = 0; lastFrame = 0; }
function wakeLoop() { if (!animation && active && !disposed && !document.hidden) animation = requestAnimationFrame(frame); }
function setPaused(value) {
  paused = !!value; lastFrame = 0;
  sound?.pause(paused || document.hidden);
  if (active && !document.hidden) { if (paused) {stopLoop();drawStill();if(!qualityPending&&world?.stats().pendingChunks>0)refreshQuality();} else wakeLoop(); }
  hud();
}
function drawStill() {
  if (!graphics || !world || !player) return;
  graphics.resize();
  graphics.update(0, player.streamPosition || player.position);
  graphics.render();
}
function clearCapture() {
  captureSerial++;capturePending=false;
  if(captureURL){URL.revokeObjectURL(captureURL);captureURL='';}
  ui.setCaptureState?.('idle');
}
function disposeWorld() {
  clearCapture();stopLoop();qualityRevision++;qualityPending=false;graphics?.setLightOccluders?.(null); active = false; paused = true;guide=null;activity=null;observation=null;activityAt=0;activityPosition=null;
  try { player?.dispose(); } finally { player = null; }
  try { world?.dispose(); } finally { world = null; }
}
function disposeGraphics() {
  if (graphics) { graphics.dispose(); graphics = null; }
}
function fail(error) {
  console.error('ATLAS:', error);
  disposeWorld(); disposeGraphics();
  loading = false;
  ui.setLoading(false);
  ui.showError('The world could not start on this device. Try again with a WebGL-enabled browser.');
  hud();
}
// Only local capability hints are used, never saved or sent anywhere. Explicit
// choices are retained through subsequent trips.
function initialQuality(g) {
  const gl=g.renderer?.getContext?.();
  try {
    const info=gl?.getExtension('WEBGL_debug_renderer_info');
    const device=info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    if(/swiftshader|llvmpipe|software rasterizer|softpipe/i.test(device)) return 'low';
  } catch {}
  const compact=window.matchMedia?.('(pointer: coarse)').matches;
  const ram=Number(navigator.deviceMemory || 8), cores=Number(navigator.hardwareConcurrency || 8);
  if (ram<=2 || cores<=2 || (gl && !g.renderer.capabilities.isWebGL2)) return 'low';
  if (compact || ram<=4 || cores<=4) return 'medium';
  return 'high';
}
async function enter(nextRegion,nextCharacter,nextSeed) {
  const token = ++generation;
  loading=true; ui.setLoading(true,'Preparing renderer…'); setPaused(true);
  // A new animation frame gives the launch transition time to paint before GPU startup.
  await frameAfter();
  try {
    if (!engineModules) {
      engineModules = await Promise.all([import('./graphics.mjs'), import('./world.mjs'), import('./player.mjs'), import('./ambience.mjs')]);
    }
    if (disposed || token !== generation) return;
    disposeWorld();
    region=oneOf(nextRegion,REGIONS,region);character=oneOf(nextCharacter,CHARACTERS,character);
    if(!weatherSelected)weather=ARRIVALS[region].weather;if(!timeSelected)hour=ARRIVALS[region].hour;
    seed=Number.isFinite(Number(nextSeed)) ? Number(nextSeed)>>>0 : seed;
    if (!graphics) { graphics=engineModules[0].createGraphics(ui.canvas);if(!qualitySelected)quality=initialQuality(graphics); }
    graphics.setRegion(region); graphics.setQuality(quality); graphics.setWeather(weather,{immediate:true}); graphics.setTime(hour);
    ui.setLoading(true,'Assembling the district…');
    world=engineModules[1].createWorld(graphics.scene, graphics.materials, region, seed);
    graphics.setLightOccluders?.(world.lightOccluders||null);world.setConditions?.(hour,weather);
    world.update(world.spawn,quality,0);
    // Assemble the initial neighborhood before revealing the first frame. This
    // prevents a materially incomplete launch view and reduces popping.
    const assembleUntil=performance.now()+8000;
    for(let i=0;i<72 && world.stats().pendingChunks>0 && performance.now()<assembleUntil;i++){
      if(disposed||token!==generation)return;
      world.update(world.spawn,quality,0);
      if(i%3===2)await frameAfter();
    }
    player=engineModules[2].createPlayer(graphics.scene, graphics.camera, world, {region,character});
    ui.setLoading(true,'Loading photographic materials…');
    const waitFor=(value)=>typeof value==='function'?value():value;
    const assetWarmup=Promise.all([waitFor(graphics.ready),waitFor(player.ready),waitFor(world.ready)]);
    let warmupTimer;
    const fullyLoaded=await Promise.race([assetWarmup.then(()=>true),new Promise(resolve=>{warmupTimer=setTimeout(()=>resolve(false),18000);})]).finally(()=>clearTimeout(warmupTimer));
    if(disposed||token!==generation)return;
    player.setMode(mode);player.setDye?.(dye);
    player.update(0,{moveX:0,moveZ:0,lookX:0,lookY:0,jump:false,sprint:false});
    discovered=readDiscovery(); nearest=null;waypoint=null;activity=null;observation=null;
    let store=null;try{store=window.localStorage;}catch{}
    activityAt=0;activityPosition=null;guide=createFieldGuide(region,seed,store);guide.track(player.position,mode);
    message=fullyLoaded?'':'Some optional detail is still loading';noticeUntil=fullyLoaded?0:7;
    if(!fullyLoaded)assetWarmup.then(()=>{if(!disposed&&token===generation&&active)notify('Optional material loading finished');}).catch(()=>{});
    if (sound) sound.setRegion(region);
    active=true; loading=false; economyShown=false;fps=0;frameMean=0; elapsed=0; lastHUD=0; lastClock=0;
    ui.setLoading(false); refreshFieldGuide(); hud();
    await frameAfter();
    if (disposed || token!==generation) return;
    drawStill(); setPaused(false);
  } catch (error) { if (token===generation) fail(error); throw error; }
}
function refreshFieldGuide(force=false){
  if(!active||!world||!player||!guide)return;
  const focus=mode==='free'?(player.streamPosition||player.position):player.position;
  const now=performance.now();
  if(force||!activityPosition||now-activityAt>420||Math.hypot(focus.x-activityPosition.x,focus.z-activityPosition.z)>3.4){
    activity=world.getActivity?.(focus)||null;activityAt=now;activityPosition={x:focus.x,z:focus.z};
    if(activity&&audio&&world.streetState){
      const actors=world.streetState().actors||[],sources={};
      const cameraPos=graphics?.camera?.position;
      const listener=cameraPos&&Number.isFinite(cameraPos.x+cameraPos.y+cameraPos.z)?pos(cameraPos):{x:focus.x,y:world.groundHeight(focus.x,focus.z)+1.65,z:focus.z};
      const boxes=world.lightOccluders?.(focus.x,focus.z,35)||[];
      for(const kind of ['vehicle','pedestrian']){
        const closest=actors.filter(a=>a.kind===kind&&Number.isFinite(a.x+a.z)).map(a=>({a,d:Math.hypot(a.x-focus.x,a.z-focus.z)})).filter(v=>v.d<42).sort((x,y)=>x.d-y.d).slice(0,kind==='vehicle'?2:1);
        for(let i=0;i<closest.length;i++){
          const a=closest[i].a,source={x:a.x,z:a.z,y:world.groundHeight(a.x,a.z),speed:a.speed};
          source.obstruction=acousticObstruction(listener,{...source,y:source.y+1},boxes);
          sources[kind+(i?'Second':'')]=source;
        }
      }
      activity={...activity,soundSources:sources};
    }
  }
  guide.track(player.position,mode);
  observation=mode==='third'||mode==='first'?nearestObservation(player.position,world.landmarks,activity,discovered):null;
}
function observeField(){
  if(!active||paused||!player||!world||!guide||!(mode==='third'||mode==='first'))return;
  refreshFieldGuide(true);
  const result=guide.observe(observation,activity,weather,hour);
  notify(result.message);
}
function updateDiscovery() {
  let closest = null, distance = Infinity, unseen = null, unseenDistance = Infinity;
  for (const landmark of world.landmarks) {
    const focus=mode==='free' ? (player.streamPosition || player.position) : player.position;
    const d = Math.hypot(focus.x-landmark.x,focus.z-landmark.z);
    if (d<distance) { closest=landmark; distance=d; }
    if (mode!=='free' && d<7 && !discovered.has(landmark.id)) {
      discovered.add(landmark.id); saveDiscovery();
      world.found(landmark); notify(discovered.size===world.landmarks.length?'You found all three spots! :3':'Found '+landmark.name+'!');
    }
    if (!discovered.has(landmark.id) && d<unseenDistance) { unseen=landmark;unseenDistance=d; }
  }
  world.guide(player.position,(mode==='first'||mode==='third')?waypoint:null);
  const selected=waypoint || unseen || closest;
  const focus=mode==='free' ? (player.streamPosition || player.position) : player.position;
  nearest=selected ? {...selected,distance:Math.round(Math.hypot(focus.x-selected.x,focus.z-selected.z))} : null;
}
function frame(stamp) {
  animation=0;
  if (!active || paused || disposed || document.hidden) return;
  const previous=lastFrame,raw=previous ? (stamp-previous)/1000 : 1/60; lastFrame=stamp;
  if(previous && raw>0) { frameMean=frameMean ? frameMean*.82+raw*.18 : raw;fps=1/frameMean; }
  const dt=clamp(raw,0,0.1);
  elapsed+=dt;
  try {
    const input={...ui.input,weather}; ui.input.center=false; ui.input.lookX=0; ui.input.lookY=0;
    // Small substeps prevent large input/collision steps when desktop or mobile drops frames.
    const steps=Math.max(1,Math.ceil(dt/(1/40)));
    for(let step=0;step<steps;step++) {
      player.update(dt/steps,{...input,center:step===0&&input.center,lookX:step===0 ? input.lookX : 0,lookY:step===0 ? input.lookY : 0,jump:input.jump});
    }
    const focus=player.streamPosition || player.position;
    world.update(focus,quality,dt);
    if(cycle){hour=(hour+dt/25)%24; if(elapsed-lastClock>.15){graphics.setTime(hour);world.setConditions?.(hour,weather);lastClock=elapsed;}}
    graphics.update(raw,focus);
    world.setEconomy?.(!!graphics.economyActive);
    if(graphics.economyActive&&!economyShown){economyShown=true;notify('Lowered the graphics to keep things smooth');}
    graphics.render();
    if(sound){const motor=player.stats();sound.update(graphics.camera,player.position,weather,motor.grounded ? motor.speed || 0 : 0,dt,world.landmarks,mode,activity,hour,motor.footfallSerial);}
    if(elapsed-lastHUD>.14) {
      lastHUD=elapsed;
      if(message && elapsed>noticeUntil) message='';
      updateDiscovery();refreshFieldGuide();hud();
    }
  } catch(error) { fail(error); return; }
  wakeLoop();
}
// When presets change, wait for replacement chunks and texture tiers even
// when the user resumes immediately. The frame loop owns active streaming;
// A stale promise cannot redraw a different city or a newer preset.
function refreshQuality(){
  const revision=++qualityRevision,token=generation,preset=quality;
  if(!active||!world||!graphics||!player){qualityPending=false;return;}
  qualityPending=true;hud();
  const valid=()=>active&&revision===qualityRevision&&token===generation&&preset===quality&&world&&graphics&&player;
  function complete(){
    if(revision!==qualityRevision||token!==generation)return;
    qualityPending=false;if(valid()&&paused)drawStill();hud();
  }
  function pump(){
    if(!valid()){if(revision===qualityRevision){qualityPending=false;hud();}return;}
    try{
      if(paused)world.update(player.streamPosition||player.position,quality,0);
      // Do not unlock a capture on a timer while the world still has incomplete
      // replacement chunks. An active player streams normally; the paused desk
      // processes a bounded chunk per animation turn until scenery settles.
      if(world.stats().pendingChunks>0){requestAnimationFrame(pump);return;}
      let timer,timedOut=false;
      const waits=Promise.all([graphics.ready,world.ready]);
      Promise.race([waits,new Promise(resolve=>{timer=setTimeout(()=>{timedOut=true;resolve();},6500);})]).then(complete,complete).finally(()=>clearTimeout(timer));
      // Optional texture fallback may settle even after the soft deadline.
      waits.then(()=>{if(timedOut&&valid()&&paused)drawStill();},()=>{});
    }catch(error){if(valid())fail(error);}
  }
  requestAnimationFrame(pump);
}
function capture() {
  if (!active || !graphics || capturePending) return;
  if(qualityPending||world?.stats().pendingChunks>0){if(!qualityPending)refreshQuality();notify('Wait for the surrounding detail before saving a frame');return;}
  clearCapture();capturePending=true;
  const serial=captureSerial,token=generation,city=region;
  ui.setCaptureState?.('saving');
  // Let the saving label paint, then make one deliberate GPU readback.
  // Unlike async toBlob on some browser/driver combinations, toDataURL
  // synchronously returns the completed frame; no pending encoder can leave
  // the save button stuck indefinitely. This never runs in the game loop.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(serial!==captureSerial||token!==generation||!active)return;
    const failed=()=>{if(serial===captureSerial){capturePending=false;ui.setCaptureState?.('idle');notify('Image export unavailable on this device.');}};
    try {
      if(!paused||!graphics.presentLastFrame?.())drawStill();
      const png=ui.canvas.toDataURL('image/png');
      if(!png.startsWith('data:image/png;base64,')){failed();return;}
      const binary=atob(png.slice(png.indexOf(',')+1)),bytes=new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
      if(bytes.length<8||bytes[0]!==137||bytes[1]!==80||bytes[2]!==78||bytes[3]!==71){failed();return;}
      if(serial!==captureSerial||token!==generation||!active)return;
      capturePending=false;captureURL=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));
      const filename='atlas-'+city+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';
      const link=ui.setCaptureState?.('ready',captureURL,filename);
      if(link)link.click();
      else {const a=document.createElement('a');a.href=captureURL;a.download=filename;document.body.append(a);a.click();a.remove();}
      notify('Photograph captured');
    } catch {failed();}
  }));
}
async function setAudio(enabled) {
  const revision=++audioRevision;
  audio=!!enabled;
  if (audio && engineModules) {
    if(!sound) sound=engineModules[3].createAmbience();
    if(sound){
      sound.setRegion(region);sound.setVolume?.(volume);
      try { await sound.enable(true); if(revision===audioRevision){sound.pause(paused||document.hidden);refreshFieldGuide(true);} }
      catch { if(revision===audioRevision){audio=false;notify('Audio is unavailable on this device.');} }
    } else {audio=false;notify('Audio is unavailable on this device.');}
  } else if (sound) await sound.enable(false);
  hud();return audio;
}

const ui=createUI({
  onStart:enter,onRegion:enter,
  onQuality(preset){qualitySelected=preset!=='auto';quality=qualitySelected?oneOf(preset,QUALITIES,quality):(graphics?initialQuality(graphics):'high');graphics?.setQuality(quality);world?.setEconomy?.(false);economyShown=false;if(active){if(paused){world.update(player.streamPosition||player.position,quality,0);drawStill();}refreshQuality();}else{qualityRevision++;qualityPending=false;}hud(); },
  onWeather(value){weatherSelected=true;weather=oneOf(value,WEATHERS,weather);graphics?.setWeather(weather,{immediate:paused});world?.setConditions?.(hour,weather);if(active&&paused){world.update(player.streamPosition||player.position,quality,0);refreshFieldGuide(true);drawStill();}hud();},
  onTime(value){if(Number.isFinite(Number(value))) {timeSelected=true; hour=clamp(Number(value),0,24)%24;graphics?.setTime(hour);world?.setConditions?.(hour,weather);if(active&&paused){world.update(player.streamPosition||player.position,quality,0);refreshFieldGuide(true);drawStill();}hud();}},
  onCycle(value){cycle=!!value;if(cycle)timeSelected=true;hud();},
  onDye(value){dye=oneOf(value,['default','amber','jade','plum'],dye);player?.setDye?.(dye);if(active&&paused)drawStill();hud();},
  onMode(value){mode=oneOf(value,MODES,mode);guide?.breakTrail();player?.setMode(mode);if(active&&paused){player.update(0,{});drawStill();}refreshFieldGuide();hud();},
  onPause:setPaused,
  onReset(){if(active){guide?.breakTrail();player.reset(world,region,character);player.setMode(mode);world.update(player.position,quality,0);drawStill();refreshFieldGuide(true);notify('Back at the start');}},
  onWaypoint(id){
    waypoint=null;
    if(typeof id==='string'&&id.startsWith('place:')){
      const p=activity?.points?.find(x=>'place:'+x.id===id);
      if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z))waypoint={...p,id};
    }else waypoint=world?.landmarks.find(l=>l.id===id)||null;
    if(active)updateDiscovery();hud();
  },
  onCapture:capture,onAudio:setAudio,onVolume(value){volume=clamp(Number(value)||0,0,1);sound?.setVolume?.(volume);hud();},onObserve:observeField
});
function resize(){if(active)drawStill();}
const resizeObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{if(active&&paused)resize();else graphics?.resize();}):null;
resizeObserver?.observe(ui.canvas);
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stopLoop();sound?.pause(true);}
  else if(active){sound?.pause(paused);if(paused)drawStill();else wakeLoop();}
});
ui.canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  ++generation;fail(new Error('WebGL context lost'));
});
window.addEventListener('pagehide',event=>{
  if(event.persisted){stopLoop();sound?.pause(true);return;}
  disposed=true;++generation;disposeWorld();disposeGraphics();sound?.dispose();resizeObserver?.disconnect();ui.destroy();
});
window.addEventListener('pageshow',event=>{if(event.persisted&&active){sound?.pause(paused);if(!paused)wakeLoop();else drawStill();}});
hud();
