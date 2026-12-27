// Reuse the portfolio's violet sky on the archive and lost-page route.
// Integrate only while a pointer or keyboard interaction disturbs the stars.
const host=document.getElementById('liquid-ether-bg');
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
if(host&&ctx){
  host.append(canvas);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const isGallery=document.body.classList.contains('feje-gallery-home');
  const tint=isGallery?'#a78af8':'#ff88a3';
  canvas.style.cssText='width:100%;height:100%;pointer-events:none';
  host.style.pointerEvents='none';
  let points=[],frame=0,until=0,origin=null,w,h;
  function resize(){
    w=host.clientWidth;h=host.clientHeight;
    const ratio=Math.min(devicePixelRatio,1.5,Math.sqrt(1900000/(w*h||1)));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const n=Math.min(200,Math.round(w*h/5600));
    points=Array.from({length:n},(_,i)=>{
      const x=w*((i*.75487766)%1),y=h*((i*.56984029)%1);
      return {x,y,homeX:x,homeY:y,vx:0,vy:0,r:1+i%3*.42};
    });
    paint();
  }
  function paint(){
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle=tint;ctx.strokeStyle=tint;
    for(const p of points){
      if(origin){
        const dx=p.x-origin.x,dy=p.y-origin.y,dist=Math.hypot(dx,dy);
        if(dist<136){
          const t=1-dist/136;
          ctx.globalAlpha=t*.43;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(origin.x,origin.y);ctx.stroke();
          p.vx+=dx*.025*t;p.vy+=dy*.025*t;
        }
      }
      p.vx=(p.vx+(p.homeX-p.x)*.045)*.82;
      p.vy=(p.vy+(p.homeY-p.y)*.045)*.82;
      p.x+=p.vx;p.y+=p.vy;
      ctx.globalAlpha=p.r*.29;ctx.fillRect(p.x,p.y,p.r,p.r);
    }
  }
  function tick(t){
    frame=0;
    if(document.hidden||reduced.matches||document.querySelector('.lightbox.active'))return;
    if(t>until)origin=null;
    paint();
    if(t<until+830)frame=requestAnimationFrame(tick);
  }
  function disturb(x,y){
    if(reduced.matches||document.hidden||document.querySelector('.lightbox.active'))return;
    origin={x,y};until=performance.now()+160;
    if(!frame)frame=requestAnimationFrame(tick);
  }
  function reset(){
    cancelAnimationFrame(frame);frame=0;origin=null;
    if(!document.hidden)resize();
  }
  addEventListener('pointermove',e=>{if(e.pointerType==='mouse')disturb(e.clientX,e.clientY);},{passive:true});
  addEventListener('pointerdown',e=>disturb(e.clientX,e.clientY),{passive:true});
  document.addEventListener('focusin',e=>{
    const b=e.target.getBoundingClientRect();disturb(b.x+b.width*.5,b.y+b.height*.5);
  });
  addEventListener('resize',reset);
  addEventListener('pageshow',reset);
  reduced.addEventListener('change',reset);
  document.addEventListener('visibilitychange',reset);
  resize();
}
