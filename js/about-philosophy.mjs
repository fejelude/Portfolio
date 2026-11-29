// One visibility gate; native SVG/CSS does the finite artwork motion.
export function mountAboutPhilosophy(root,win=root?.ownerDocument?.defaultView){
  if(!root||!win?.IntersectionObserver)return ()=>{};
  const doc=root.ownerDocument,rows=[...root.querySelectorAll('[data-philosophy-art]')];
  const media=win.matchMedia('(prefers-reduced-motion: reduce)');
  const life=new win.AbortController(),{signal}=life,visible=new Set();
  let suspended=false;
  const canMove=row=>!signal.aborted&&!doc.hidden&&!suspended&&!media.matches&&visible.has(row);
  function resetTilt(row){row.style.removeProperty('--philosophy-x');row.style.removeProperty('--philosophy-y');}
  function sync(){
    for(const row of rows){
      const active=canMove(row);
      row.toggleAttribute('data-philosophy-active',active);
      if(!active)resetTilt(row);
    }
  }
  const observer=new win.IntersectionObserver(entries=>{
    for(const e of entries){if(e.isIntersecting&&e.intersectionRatio>=.35)visible.add(e.target);else visible.delete(e.target);}
    sync();
  },{threshold:.35});
  const replay=row=>{
    if(!canMove(row))return;
    for(const a of row.querySelector('.philosophy-art').getAnimations({subtree:true})){
      if(a.animationName?.startsWith('philosophy-')){a.currentTime=0;a.play();}
    }
  };
  for(const row of rows){
    observer.observe(row);
    let down=null;
    row.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')replay(row);},{passive:true,signal});
    row.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||!canMove(row))return;
      const r=row.getBoundingClientRect(),clamp=v=>Math.max(-1,Math.min(1,v));
      row.style.setProperty('--philosophy-x',clamp((e.clientX-r.left)/r.width*2-1)*2.5+'px');
      row.style.setProperty('--philosophy-y',clamp((e.clientY-r.top)/r.height*2-1)*2+'px');
    },{passive:true,signal});
    row.addEventListener('pointerleave',()=>{resetTilt(row);down=null;},{passive:true,signal});
    row.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.pointerType==='pen')down=[e.pointerId,e.clientX,e.clientY];},{passive:true,signal});
    row.addEventListener('pointercancel',()=>{down=null;},{passive:true,signal});
    row.addEventListener('pointerup',e=>{if(down&&down[0]===e.pointerId&&Math.hypot(e.clientX-down[1],e.clientY-down[2])<10)replay(row);down=null;},{passive:true,signal});
  }
  function dispose(){life.abort();observer.disconnect();visible.clear();sync();}
  doc.addEventListener('visibilitychange',sync,{signal});
  media.addEventListener('change',sync,{signal});
  win.addEventListener('pagehide',e=>{if(!e.persisted)return dispose();suspended=true;sync();},{signal});
  win.addEventListener('pageshow',()=>{suspended=false;sync();},{signal});
  sync();return dispose;
}
if(typeof document!=='undefined')mountAboutPhilosophy(document.querySelector('[data-about-philosophy]'));
