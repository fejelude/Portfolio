// Procedural non-musical environmental soundscape. No downloads, no music, starts only on opt-in.
export function createAmbience() {
  const Context=window.AudioContext || window.webkitAudioContext;
  if(!Context)return null;
  let ctx;
  try {ctx=new Context();}catch{return null;}
  const master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
  let enabled=false,paused=true,region='tokyo',closed=false,stepClock=0,suspendTimer=0;
  const rate=ctx.sampleRate,n=rate*3,buffer=ctx.createBuffer(1,n,rate),samples=buffer.getChannelData(0);
  let previous=0,random=93231;
  const rand=()=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return random/4294967296;};
  for(let i=0;i<n;i++){previous=previous*.68+(rand()*2-1)*.32;samples[i]=previous;}
  const layers=[];
  function layer(type,freq,gain,point) {
    const src=ctx.createBufferSource();src.buffer=buffer;src.loop=true;
    const filter=ctx.createBiquadFilter();filter.type=type;filter.frequency.value=freq;
    const g=ctx.createGain();g.gain.value=gain;src.connect(filter).connect(g);
    let p;
    if(point){
      p=ctx.createPanner();p.panningModel='equalpower';p.distanceModel='inverse';p.refDistance=8;p.maxDistance=110;p.rolloffFactor=.85;
      g.connect(p).connect(master);
    }else g.connect(master);
    src.start(0,rand()*2.5);layers.push(src);return {filter,g,p};
  }
  const traffic=layer('lowpass',260,.18,true), breeze=layer('bandpass',740,.11,false);
  const rain=layer('highpass',2000,0,false), water=layer('bandpass',470,0,true);
  const foot=layer('bandpass',190,0,false);foot.filter.Q.value=1.4;
  const targets=new WeakMap();
  function smooth(param,value,seconds=.15){if(targets.get(param)===value)return;targets.set(param,value);param.setTargetAtTime(value,ctx.currentTime,seconds);}
  function spatial(p,x,y,z) {if(!p)return; if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z;}else p.setPosition(x,y,z);}
  function refresh(){if(closed)return;clearTimeout(suspendTimer);const play=enabled&&!paused;if(play)ctx.resume().catch(()=>{});smooth(master.gain,play?.45:0,.1);if(!play)suspendTimer=setTimeout(()=>{if(!closed&&(!enabled||paused))ctx.suspend().catch(()=>{});},550);}
  const names={tokyo:[.26,330,.10],shanghai:[.23,205,.105],seoul:[.20,290,.145]};
  function setRegion(value){region=value;const config=names[region]||names.tokyo;smooth(traffic.g.gain,config[0]);smooth(traffic.filter.frequency,config[1]);smooth(breeze.g.gain,config[2]);}
  function update(cam,p,weather,speed,dt,landmarks,mode){
    if(!enabled||paused||closed)return;
    const l=ctx.listener,d=cam.position;spatial(l,d.x,d.y,d.z);
    // Forward basis from the camera matrix, with independent listener up vector.
    const e=cam.matrixWorld.elements;
    if(l.forwardX){l.forwardX.value=-e[8];l.forwardY.value=-e[9];l.forwardZ.value=-e[10];l.upX.value=e[4];l.upY.value=e[5];l.upZ.value=e[6];}
    else l.setOrientation(-e[8],-e[9],-e[10],e[4],e[5],e[6]);
    spatial(traffic.p,Math.round(p.x/48)*48,1,Math.round(p.z/48)*48);
    const target=landmarks?.[1];
    if(target){spatial(water.p,target.x,1,target.z);smooth(water.g.gain,region==='shanghai'||region==='seoul'?.16:0);}
    smooth(rain.g.gain,weather==='rain'?.27:weather==='snow'?.025:0,.5);
    if(speed>.5 && mode!=='free'&&mode!=='photo'){
      stepClock+=speed*dt;
      if(stepClock>.9){stepClock%=.9;const t=ctx.currentTime;foot.g.gain.cancelScheduledValues(t);foot.g.gain.setValueAtTime(.16+rand()*.04,t);foot.g.gain.exponentialRampToValueAtTime(.001,t+.13);}
    } else stepClock=0;
  }
  return {setRegion,update,async enable(value){enabled=!!value;if(enabled)await ctx.resume();refresh();},pause(value){paused=!!value;refresh();},dispose(){closed=true;clearTimeout(suspendTimer);for(const src of layers)try{src.stop();}catch{}ctx.close().catch(()=>{});}};
}
