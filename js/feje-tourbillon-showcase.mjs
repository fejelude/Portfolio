import { loading } from './reveal.mjs';
import { mountAstrolabe, SKY_PERIOD } from './feje-tourbillon-astrolabe.mjs';
import { manilaParts, movementSeconds } from './feje-tourbillon-time.mjs';

function mountShowcase(root) {
  const stage=root.querySelector('[data-ft-stage]');
  const canvas=stage.querySelector('canvas');
  const wind=root.querySelector('[data-wind]');
  const time=root.querySelector('#ft-time');
  const astro=mountAstrolabe(root.querySelector('[data-ft-astro]'),root.querySelector('[data-ft-astro-status]'));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const alwaysVisible=!('IntersectionObserver' in window);
  let visible=alwaysVisible, onStage=alwaysVisible, suspended=false;
  let dial, pending=false, failed=false, resized=true;
  let frame=0, timer=0, last=null, lastAstro=-Infinity;
  const live=()=>visible && !document.hidden && !suspended;
  const state={elapsed:0, winding:0, power:0, x:0, y:0};
  const pointer={x:0,y:0};

  let wallSecond,parts;
  function clock() {
    const now=Date.now();
    const next=Math.floor(now/1000);
    if(next!==wallSecond) {
      wallSecond=next;
      const date=new Date(now);
      parts=manilaParts(date);
      time.textContent=[parts.hour,parts.minute,parts.second].map(v=>String(v).padStart(2,'0')).join(':');
      time.dateTime=date.toISOString();
    }
    parts.millisecond=now%1000;
    return {now,parts};
  }

  function paint() {
    const {now,parts}=clock();
    if(reduced.matches || state.elapsed-lastAstro>=.1 || !onStage) {
      astro(parts,state.elapsed%SKY_PERIOD);
      lastAstro=state.elapsed;
    }
    if(!dial || !onStage) return;
    if(resized) { dial.resize(); resized=false; }
    // Only the mechanism and sky respond to winding. Hands always sample wall time.
    dial.draw({...state,now,seconds:movementSeconds(parts)});
  }

  function tick() {
    paint();
    timer=setTimeout(tick,1000-Date.now()%1000);
  }

  function animate(now) {
    frame=requestAnimationFrame(animate);
    const dt=last===null?0:(now-last)/1000;
    if(last!==null && dt<.032) return;
    last=now;
    const step=Math.min(dt,.085);
    const follow=1-Math.exp(-5*step);
    state.x+=(pointer.x-state.x)*follow;
    state.y+=(pointer.y-state.y)*follow;
    state.elapsed+=step;
    const remaining=state.power*Math.exp(-1.42*step);
    state.winding+=state.power-remaining;
    state.power=remaining;
    paint();
  }

  async function start() {
    pending=true;
    const veil=loading(stage);
    try {
      const {createDial}=await import('./feje-tourbillon-dial.mjs');
      if(!live() || !onStage) { veil.cancel(); return; }
      dial=createDial(canvas);
      canvas.hidden=false;
      paint();
      stage.setAttribute('data-ft-painted','');
      wind.hidden=false;
      veil.ready();
    } catch(error) {
      console.warn('Watch face unavailable',error);
      dial=null;
      failed=true;
      canvas.hidden=true;
      veil.fail(()=>{ failed=false; sync(); });
    } finally {
      pending=false;
      sync();
    }
  }

  function sync() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    last=null;
    lastAstro=-Infinity;
    const active=live() && !reduced.matches;
    root.toggleAttribute('data-ft-card-motion',active);
    stage.toggleAttribute('data-running',active && onStage && !!dial);
    if(!live()) return;
    if(onStage && !dial && !pending && !failed) start();
    if(active && onStage && dial) frame=requestAnimationFrame(animate);
    else tick();
  }

  function windCrown() {
    if(!dial) return;
    if(reduced.matches) {
      state.winding+=.25;
      paint();
    } else {
      state.power=Math.min(1,state.power+.9);
    }
    wind.querySelector('svg').animate?.(
      reduced.matches?[{opacity:.25},{opacity:1}]:[{transform:'rotate(-20deg)'},{transform:'rotate(340deg)'}],
      {duration:reduced.matches?200:950,easing:'cubic-bezier(.14,.64,.27,1)'}
    );
  }
  wind.addEventListener('click',windCrown);
  canvas.addEventListener('click',windCrown);
  canvas.addEventListener('pointermove',e=>{
    if(reduced.matches || e.pointerType==='touch') return;
    pointer.x=2*e.offsetX/canvas.clientWidth-1;
    pointer.y=2*e.offsetY/canvas.clientHeight-1;
  });
  canvas.addEventListener('pointerleave',()=>{pointer.x=pointer.y=0;});

  if(!alwaysVisible) {
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries) {
        if(entry.target===root) visible=entry.isIntersecting;
        else onStage=entry.isIntersecting;
      }
      sync();
    });
    observer.observe(root);
    observer.observe(stage);
  }
  function resize() {
    resized=true;
    if(live() && onStage && reduced.matches) paint();
  }
  if('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  else window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',()=>{
    state.power=state.x=state.y=pointer.x=pointer.y=0;
    sync();
  });
  window.addEventListener('pagehide',()=>{ suspended=true; sync(); });
  window.addEventListener('pageshow',()=>{ suspended=false; sync(); });
  clock();
  sync();
}

mountShowcase(document.getElementById('tourbillon'));
