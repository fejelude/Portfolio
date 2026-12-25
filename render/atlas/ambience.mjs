// Procedural non-musical environmental sound, with locally simulated source
// position and activity. Nothing is downloaded or recorded; starts on opt-in.
import {soundProfile} from './ambience-control.mjs';
export function createAmbience() {
  const Context=window.AudioContext || window.webkitAudioContext;
  if(!Context)return null;
  let ctx;try{ctx=new Context();}catch{return null;}
  const master=ctx.createGain();master.gain.value=0;
  const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=18;limiter.ratio.value=3;limiter.attack.value=.012;limiter.release.value=.21;
  master.connect(limiter).connect(ctx.destination);
  let enabled=false,paused=true,volume=.75,region='tokyo',closed=false,stepClock=0,suspendTimer=0,mixClock=1,lastContact=null,profile=null,pulseClock=0;
  let random=93231;
  const rand=()=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return random/4294967296;};
  function noise(duration,colour){
    const n=Math.ceil(ctx.sampleRate*duration),buffer=ctx.createBuffer(1,n,ctx.sampleRate),samples=buffer.getChannelData(0);let slow=0,mid=0;
    for(let i=0;i<n;i++){const w=rand()*2-1;slow=slow*.985+w*.015;mid=mid*.65+w*.35;samples[i]=colour==='dense'?.60*mid+.35*w:.70*slow+.32*mid;}
    // Join the loop smoothly over the short final fade.
    const fade=Math.min(Math.floor(ctx.sampleRate*.035),n>>2);
    for(let i=0;i<fade;i++){const t=i/(fade-1||1);samples[n-fade+i]=samples[n-fade+i]*(1-t)+samples[i]*t;}
    return buffer;
  }
  const earth=noise(7,'rumble'),detail=noise(5.3,'dense');
  const layers=[];
  function layer(type,freq,gain,point,buffer=earth) {
    const src=ctx.createBufferSource();src.buffer=buffer;src.loop=true;src.loopStart=.035;
    const filter=ctx.createBiquadFilter();filter.type=type;filter.frequency.value=freq;
    const g=ctx.createGain();g.gain.value=gain;src.connect(filter).connect(g);
    let p;
    if(point){p=ctx.createPanner();p.panningModel='equalpower';p.distanceModel='inverse';p.refDistance=8;p.maxDistance=100;p.rolloffFactor=.8;g.connect(p).connect(master);}
    else g.connect(master);
    src.start(0,.04+rand()*Math.min(2.5,buffer.duration-.05));layers.push(src);return {filter,g,p};
  }
  const traffic=layer('lowpass',260,0,true), trafficSecond=layer('lowpass',340,0,true), breeze=layer('bandpass',740,0,false);
  const rain=layer('highpass',1900,0,false,detail),rainClose=layer('bandpass',1700,0,false,detail),water=layer('bandpass',540,0,true,detail);
  const crowd=layer('bandpass',840,0,true,detail),rail=layer('lowpass',155,0,true);
  crowd.filter.Q.value=.45;water.filter.Q.value=.4;
  const foot=layer('bandpass',190,0,false,detail),grit=layer('highpass',1800,0,false,detail);foot.filter.Q.value=1.1;rainClose.filter.Q.value=.75;
  const targets=new WeakMap();
  function smooth(param,value,seconds=.15){if(!param||!Number.isFinite(value)||Math.abs((targets.get(param)??Infinity)-value)<.0008)return;targets.set(param,value);param.setTargetAtTime(value,ctx.currentTime,seconds);}
  function spatial(p,x,y,z,interpolate=false){
    if(!p||![x,y,z].every(Number.isFinite))return;
    if(p.positionX){if(interpolate){smooth(p.positionX,x,.22);smooth(p.positionY,y,.22);smooth(p.positionZ,z,.22);}
      else{p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z;}}
    else p.setPosition(x,y,z);
  }
  function at(layer,point,p){if(point)spatial(layer.p,point.x,(Number.isFinite(point.y)?point.y:p.y)+1,point.z,true);}
  function refresh(){if(closed)return;clearTimeout(suspendTimer);const play=enabled&&!paused;if(play)ctx.resume().catch(()=>{});smooth(master.gain,play?.76*volume:0,.13);if(!play){lastContact=null;stepClock=0;suspendTimer=setTimeout(()=>{if(!closed&&(!enabled||paused))ctx.suspend().catch(()=>{});},600);}}
  function setRegion(value){region=value;mixClock=1;lastContact=null;stepClock=0;profile=null;}
  function setVolume(value){volume=Math.max(0,Math.min(1,Number(value)||0));smooth(master.gain,enabled&&!paused?.76*volume:0,.12);}
  function update(cam,p,weather,speed,dt,landmarks,mode,activity,hour=17,contact=null){
    if(!enabled||paused||closed||!p||!cam)return;
    const l=ctx.listener,d=cam.position;spatial(l,d.x,d.y,d.z);const e=cam.matrixWorld.elements;
    if(l.forwardX){l.forwardX.value=-e[8];l.forwardY.value=-e[9];l.forwardZ.value=-e[10];l.upX.value=e[4];l.upY.value=e[5];l.upZ.value=e[6];}
    else l.setOrientation(-e[8],-e[9],-e[10],e[4],e[5],e[6]);
    const step=Math.max(0,Math.min(.1,Number(dt)||0));mixClock+=step; pulseClock+=step;
    if(mixClock>=.22||!profile){
      mixClock=0;profile=soundProfile(region,weather,hour,p,activity);
      const wav=.85+.15*Math.sin(pulseClock*.31+1.8), railWave=Math.pow(Math.max(0,Math.sin(pulseClock*.19+1.2)),5);
      at(traffic,profile.traffic.point,p);at(trafficSecond,profile.trafficSecond.point,p);at(crowd,profile.crowd.point,p);at(water,profile.water.point,p);at(rail,profile.rail.point,p);
      smooth(traffic.filter.frequency,profile.traffic.frequency,.25);smooth(traffic.g.gain,profile.traffic.gain*wav,.4);
      smooth(trafficSecond.filter.frequency,profile.trafficSecond.frequency,.25);smooth(trafficSecond.g.gain,profile.trafficSecond.gain*(.9+.1*Math.sin(pulseClock*.59)),.38);
      smooth(crowd.filter.frequency,profile.crowd.frequency,.25);
      smooth(breeze.g.gain,profile.breeze.gain*(.8+.2*Math.sin(pulseClock*.7)),.35);
      smooth(crowd.g.gain,profile.crowd.gain*(.85+.15*Math.sin(pulseClock*.47)),.36);
      smooth(rain.g.gain,profile.rain.gain,.5);smooth(rainClose.g.gain,profile.rain.close*(.85+.15*Math.sin(pulseClock*1.27)),.5);smooth(water.g.gain,profile.water.gain,.45);smooth(rail.g.gain,profile.rail.gain*railWave,.35);
      smooth(foot.filter.frequency,profile.foot.freq,.12);
    }
    const validContact=Number.isFinite(contact),edge=validContact&&lastContact!==null&&contact!==lastContact;
    if(validContact)lastContact=contact;else lastContact=null;
    if(speed>.5&&mode!=='free'&&mode!=='photo'){
      stepClock+=speed*step;
      const stride=speed>3.5?1.06:.82;
      if(edge||(!validContact&&stepClock>=stride)){
        stepClock%=stride;const t=ctx.currentTime,g=foot.g.gain;
        g.cancelScheduledValues(t);g.setValueAtTime(Math.max(.001,profile.foot.gain*(.80+.27*rand())),t);
        g.exponentialRampToValueAtTime(.001,t+(weather==='snow'?.20:weather==='rain'?.17:.12));
        // Short high-frequency sole/pavement attack layered over the body impact.
        const h=grit.g.gain;h.cancelScheduledValues(t);h.setValueAtTime(Math.max(.001,profile.foot.gain*profile.foot.grit*(.77+.32*rand())),t);h.exponentialRampToValueAtTime(.001,t+(weather==='rain'?.095:.045));
      }
    }else stepClock=0;
  }
  return {setRegion,setVolume,update,async enable(value){enabled=!!value;if(enabled)await ctx.resume();refresh();},pause(value){paused=!!value;refresh();},dispose(){closed=true;clearTimeout(suspendTimer);for(const src of layers)try{src.stop();}catch{}ctx.close().catch(()=>{});}};
}
