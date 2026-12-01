// Render directory only: original prepainted pixel layers plus one low-resolution
// 2D weather pass. No renderer engine, scroll interception, sensors or dependencies.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const wrap=(n,m)=>((n%m)+m)%m;
export function normalizePointer(x,y,w,h){return {x:clamp(x/Math.max(w,1)*2-1,-1,1),y:clamp(y/Math.max(h,1)*2-1,-1,1)};}
export function parallaxTarget(pointer,scroll,depth){return {x:clamp(pointer.x,-1,1)*depth*12,y:clamp(pointer.y,-1,1)*depth*8+clamp(scroll,0,1)*depth*9};}
export function motionAllowed({hidden=false,paused=false,reduced=false,suspended=false,visible=true}){return visible&&!hidden&&!paused&&!reduced&&!suspended;}
export function weatherSize(w,h){const scale=Math.min(.5,Math.sqrt(170000/Math.max(1,w*h)));return {w:Math.max(1,Math.round(w*scale)),h:Math.max(1,Math.round(h*scale))};}
export function approach(current,target,dt){return current+(target-current)*(1-Math.exp(-Math.max(0,Math.min(dt,.1))*7));}
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function particles(){const rand=rng(81829);return Array.from({length:112},(_,i)=>({x:rand(),y:rand(),v:45+rand()*82,z:i%3,phase:rand()*6.28}));}
const rain=particles();
// Sign and pavement coordinates reference the original SVG composition;
// portrait values are recomposed rather than cropping all the street lights.
const desktopLights=[[23,147,'#ff844d'],[113,136,'#ffc978'],[452,120,'#70dce8'],[407,130,'#ffc978'],[365,129,'#72dee2']];
const portraitLights=[[166,136,'#ffc978'],[184,107,'#61d9e5'],[290,129,'#ff984c'],[312,129,'#79e5ea']];
export function mountCityAtmosphere(root,win=root?.ownerDocument?.defaultView){
 if(!root||!win)return ()=>{};
 const doc=root.ownerDocument,body=doc.body,canvas=root.querySelector('[data-city-weather]'),button=doc.querySelector('[data-city-pause]'),layers=Array.from(root.querySelectorAll('[data-city-depth]'));
 const ctx=canvas?.getContext('2d',{alpha:true}),media=win.matchMedia('(prefers-reduced-motion: reduce)'),fine=win.matchMedia('(hover: hover) and (pointer: fine)'),life=new win.AbortController(),{signal}=life;
 let frame=0,last=0,time=0,paintAt=0,paused=false,suspended=false,visible=true,dirty=true,pointer={x:0,y:0},current={x:0,y:0},scroll=0,width=1,height=1,quality=112,average=16.7,resizeObserver,observer,paintCount=0;
 const allowed=()=>!signal.aborted&&motionAllowed({hidden:doc.hidden,paused,reduced:media.matches,suspended,visible});
 const on=(el,event,fn,opts)=>el?.addEventListener(event,fn,{...opts,signal});
 const updateScroll=()=>{scroll=clamp(win.scrollY/Math.max(1,doc.documentElement.scrollHeight-height),0,1);};
 function resize(){width=Math.max(1,root.clientWidth);height=Math.max(1,root.clientHeight);updateScroll();if(ctx){const size=weatherSize(width,height);if(canvas.width!==size.w||canvas.height!==size.h){canvas.width=size.w;canvas.height=size.h;}ctx.imageSmoothingEnabled=false;}dirty=true;}
 function updateLayers(still=false){for(const layer of layers){const p=parallaxTarget(still?{x:0,y:0}:current,still?0:scroll,Number(layer.dataset.cityDepth));layer.style.setProperty('--alley-x',p.x.toFixed(2)+'px');layer.style.setProperty('--alley-y',p.y.toFixed(2)+'px');}}
 function paint(t,staticOnly=false){
  if(!ctx)return;
  const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);ctx.imageSmoothingEnabled=false;
  const portrait=width/height<=.8,viewW=portrait?152:480,viewX=portrait?164:0;
  const scale=Math.max(w*1.06/viewW,h*1.06/270),offsetX=(w-viewW*scale)/2,offsetY=(h-270*scale)/2;
  const pos=(x,y)=>[Math.round((x-viewX)*scale+offsetX),Math.round(y*scale+offsetY)];
  const pixel=Math.max(1,Math.round(scale));
  // Soft low-amplitude light spill, integer-aligned hot cores, and a few wet
  // pavement ripples underneath their corresponding architectural signs.
  for(const [i,[sx,sy,col]] of (portrait?portraitLights:desktopLights).entries()){
   const [x,y]=pos(sx,sy),pulse=staticOnly?.65:.65+.2*Math.sin(t*.65+i*1.8),radius=Math.max(8,Math.round(19*scale));
   if(x<-radius||x>w+radius)continue;
   ctx.globalAlpha=.14*pulse;const glow=ctx.createRadialGradient(x,y,0,x,y,radius);glow.addColorStop(0,col);glow.addColorStop(1,col+'00');ctx.fillStyle=glow;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
   const [rx,ry]=pos(240+(sx-240)*.77,220+(i%3)*11);
   ctx.globalAlpha=.26*pulse;ctx.fillStyle=col;
   for(let j=0;j<5;j++){const shift=staticOnly?0:Math.sin(t*1.5+j*1.3+i)*pixel*2;ctx.fillRect(Math.round(rx+shift+j*pixel),ry+j*pixel*3,Math.max(pixel,Math.round((6-j)*pixel*1.3)),pixel);}
  }
  // Faint traveling transit pulse on the distant overhead structure.
  const [tx,ty]=pos(205+(staticOnly?35:wrap(t*5,70)),113);
  ctx.globalAlpha=.38;ctx.fillStyle='#8bdee2';ctx.fillRect(tx,ty,pixel*5,pixel);
  ctx.globalAlpha=.16;ctx.fillRect(tx-pixel*2,ty+pixel,pixel*9,pixel);
  // Tiny distant vehicle and asynchronously breathing windows; no strobe.
  const [vx,vy]=pos(222+(staticOnly?16:wrap(t*3.5,35)),150);
  ctx.globalAlpha=.75;ctx.fillStyle='#496b71';ctx.fillRect(vx,vy,pixel*5,pixel*2);ctx.fillStyle='#ffcc78';ctx.fillRect(vx,vy+pixel,pixel,pixel);ctx.fillStyle='#73dfe7';ctx.fillRect(vx+pixel*4,vy+pixel,pixel,pixel);
  for(let i=0;i<8;i++){const [x,y]=pos(200+(i%4)*23,79+Math.floor(i/4)*18);ctx.globalAlpha=.2+.17*(staticOnly?.5:Math.sin(t*.45+i*2.1)+1)/2;ctx.fillStyle=i%3?'#85d8d7':'#ffcf82';ctx.fillRect(x,y,pixel,pixel*2);}
  if(!staticOnly){
   // Three rain depths in one bounded batch, responsive quality based on rAF
   // intervals. A low-resolution raster keeps work proportional to the viewport.
   for(let i=0;i<quality;i++){const p=rain[i],z=p.z,speed=p.v*(.4+z*.38),x=wrap(p.x*w-t*(5+z*3)+current.x*z*2,w),y=wrap(p.y*h+t*speed,h+10)-5;
    ctx.globalAlpha=.13+z*.10;ctx.fillStyle=x<w*.43?'#e1b37e':'#91dfe5';const length=2+z*2;for(let k=0;k<length;k++)ctx.fillRect(Math.round(x-Math.floor(k/3)),Math.round(y+k),1,1);
    if(z===2&&y>h*.83&&Math.sin(t*2+p.phase)>.85){ctx.globalAlpha=.25;ctx.fillRect(Math.round(x)-2,Math.round(y),5,1);}
   }
  }
  ctx.globalAlpha=1;paintCount++;
 }
 function tick(now){frame=0;if(!allowed())return;const dt=last?clamp((now-last)/1000,0,.1):0;last=now;time+=dt;if(dt>0)average=average*.96+dt*1000*.04;
  if(average>30)quality=56;else if(average<21)quality=width<600?76:112;
  current.x=approach(current.x,pointer.x,dt);current.y=approach(current.y,pointer.y,dt);
  updateLayers();
  if(dirty||now-paintAt>=32){paint(time);paintAt=now;dirty=false;}
  frame=win.requestAnimationFrame(tick);
 }
 function stop(){if(frame)win.cancelAnimationFrame(frame);frame=0;last=0;current={x:0,y:0};updateLayers(true);if(!doc.hidden)paint(time,true);}
 function sync(){body.toggleAttribute('data-city-still',!allowed());if(button){button.hidden=media.matches;button.setAttribute('aria-pressed',String(paused));const label=paused?'Resume city atmosphere':'Pause city atmosphere';button.title=label;button.setAttribute('aria-label',label);}
  if(allowed()){if(!frame){last=0;frame=win.requestAnimationFrame(tick);}}else stop();
 }
 on(win,'pointermove',e=>{if(!allowed())return;if(e.pointerType==='mouse'&&fine.matches||e.pointerType==='touch')pointer=normalizePointer(e.clientX,e.clientY,width,height);},{passive:true});
 const reset=()=>{pointer={x:0,y:0};};
 on(doc,'pointerleave',reset,{passive:true});on(win,'pointerup',e=>{if(e.pointerType!=='mouse')reset();},{passive:true});on(win,'pointercancel',reset,{passive:true});on(win,'blur',reset,{passive:true});
 on(win,'scroll',updateScroll,{passive:true});on(win,'resize',()=>{resize();if(!allowed())paint(time,true);},{passive:true});
 on(win.visualViewport,'resize',()=>{resize();if(!allowed())paint(time,true);},{passive:true});
 on(button,'click',()=>{paused=!paused;sync();});
 on(media,'change',sync);on(doc,'visibilitychange',sync);
 on(win,'pagehide',e=>{suspended=true;sync();if(!e.persisted)dispose();});
 on(win,'pageshow',()=>{suspended=false;resize();sync();});
 if(win.ResizeObserver){resizeObserver=new win.ResizeObserver(()=>{resize();if(!allowed())paint(time,true);});resizeObserver.observe(root);}
 if(win.IntersectionObserver){observer=new win.IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});observer.observe(root);}
 function dispose(){life.abort();stop();resizeObserver?.disconnect();observer?.disconnect();body.removeAttribute('data-city-still');if(button)button.hidden=true;}
 resize();paint(0,true);sync();return dispose;
}
if(typeof document!=='undefined'){const root=document.querySelector('[data-city-atmosphere]');if(root)mountCityAtmosphere(root);}
