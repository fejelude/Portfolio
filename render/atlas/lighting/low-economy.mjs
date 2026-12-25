// A small, latched safety tier below Low. Require a sustained *distribution*
// of slow frames, not one shader compilation, one screenshot or one tab stall.
// The caller samples only live Low frames; changing preset resets the monitor.
export function lowEconomyMonitor() {
  const window=new Float32Array(12);
  let count=0,cursor=0,warmup=0,active=false;
  function reset(){count=cursor=warmup=0;active=false;window.fill(0);}
  function sample(dt){
    if(active)return true;
    if(!(dt>0)||!Number.isFinite(dt))return false; // still photography is not pressure
    if(warmup<3){warmup++;return false;}
    window[cursor]=Math.min(dt,.50);
    cursor=(cursor+1)%window.length;count=Math.min(count+1,window.length);
    if(count<8)return false;
    let sum=0,slow=0;
    for(let i=0;i<count;i++){sum+=window[i];if(window[i]>.090)slow++;}
    // A GPU can queue several quick submissions then stall; require at least
    // four expensive samples, rather than a majority of consecutively slow RAFs.
    if(slow>=Math.max(4,Math.ceil(count/3))&&sum/count>.105)active=true;
    return active;
  }
  return {sample,reset,get active(){return active;},get samples(){return count;}};
}
