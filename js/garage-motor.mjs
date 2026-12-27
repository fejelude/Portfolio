// A quiet filtered rush of air and tire noise. Created only from a user gesture.
export function garageMotor(){
  let ctx,filter,level;
  let enabled=false;
  async function toggle(){
    if(!ctx){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return false;
      ctx=new Audio();
      const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      const samples=buffer.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      const wind=ctx.createBufferSource();
      wind.buffer=buffer;wind.loop=true;
      filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=160;
      level=ctx.createGain();level.gain.value=0;
      wind.connect(filter).connect(level).connect(ctx.destination);
      wind.start();
    }
    enabled=!enabled;
    if(enabled)await ctx.resume();
    else await ctx.suspend();
    return enabled;
  }
  function update(speed){
    if(!enabled||!ctx)return;
    const amount=Math.abs(speed)/6;
    filter.frequency.setTargetAtTime(170+1050*amount,ctx.currentTime,.09);
    level.gain.setTargetAtTime(.042+amount*.085,ctx.currentTime,.08);
  }
  function stamp(){
    if(!enabled||!ctx)return;
    // Short synthetic switch snap, with no recording or soundtrack.
    const now=ctx.currentTime,source=ctx.createOscillator(),gain=ctx.createGain();
    source.frequency.setValueAtTime(780,now);
    source.frequency.exponentialRampToValueAtTime(110,now+.09);
    gain.gain.setValueAtTime(.065,now);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.1);
    source.connect(gain).connect(ctx.destination);
    source.start();source.stop(now+.11);
  }
  function quiet(){
    if(enabled&&level)level.gain.setTargetAtTime(0,ctx.currentTime,.025);
  }
  function dispose(){
    enabled=false;
    ctx?.close().catch(()=>{});
    ctx=null;
  }
  return {toggle,update,stamp,quiet,dispose};
}
