// Only redraw the reflected strip and the petals over the original banner.
function garden(root){
  const photo=root.querySelector('img'),canvas=root.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  let visible=false,away=false,id=0,last=0,t=0,width=0,height=0,wind=0;
  const waves=[];
  function resize(){
    const ratio=Math.min(devicePixelRatio||1,1.6,1280/root.clientWidth);
    width=canvas.width=Math.max(1,Math.round(root.clientWidth*ratio));
    height=canvas.height=Math.max(1,Math.round(root.clientHeight*ratio));
  }
  function draw(now){
    if(now-last<39){id=requestAnimationFrame(draw);return;}
    t+=Math.min(.08,(now-last)*.001);last=now;wind*=.94;
    ctx.clearRect(0,0,width,height);
    const iw=photo.naturalWidth,ih=photo.naturalHeight;
    if(iw&&ih){
      const s=Math.max(width/iw,height/ih),x=(iw-width/s)/2,y=(ih-height/s)/2;
      const line=Math.round((ih*.746-y)*s);
      for(let j=line;j<height;j+=2){
        const a=(j-line)/(height-line);
        const drift=a*(Math.sin(j*.37+t*1.7)*1.8+Math.sin(j*.13-t)*2+wind*6);
        ctx.drawImage(photo,x,y+j/s,width/s,2/s,drift,j,width,2);
      }
    }
    for(let i=waves.length-1;i>=0;i--){
      const wave=waves[i],age=(t-wave.start)/1.6;
      if(age>=1){waves.splice(i,1);continue;}
      ctx.strokeStyle='rgba(255,245,255,'+(1-age)*.94+')';ctx.lineWidth=1.8;
      ctx.beginPath();ctx.ellipse(wave.x*width,wave.y*height,age*width*.16,age*width*.034,0,0,2*Math.PI);ctx.stroke();
    }
    const size=Math.min(7,width/95);
    for(let i=0;i<32;i++){
      const a=t*(.48+(i%5)*.055)+i*17;
      const x=((i*.618+t*.034)%1)*width+Math.sin(a)*16+wind*12;
      const y=((i*.351+t*(.077+.008*(i%4)))%1)*height;
      ctx.save();ctx.translate(x,y);ctx.rotate(a*1.8);
      ctx.fillStyle=i%2?'#ffe6f7':'#ff86c7';
      ctx.fillRect(-size,-size*.45,size*1.6,Math.max(1,Math.abs(Math.cos(a))*size));
      ctx.fillStyle='#fff';ctx.fillRect(0,-size*.55,size*.54,size*.54);ctx.restore();
    }
    id=requestAnimationFrame(draw);
  }
  function sync(){
    cancelAnimationFrame(id);last=0;
    if(visible&&!media.matches&&!away&&!document.hidden)id=requestAnimationFrame(draw);
    else ctx.clearRect(0,0,width,height);
  }
  function ripple(event){
    if(media.matches)return;
    const rect=root.getBoundingClientRect();
    const x=(event.clientX-rect.left)/rect.width,y=(event.clientY-rect.top)/rect.height;
    wind=x-.5;
    if(event.type==='pointermove'&&(y<.62||t-(waves.at(-1)?.start??-1)<.17))return;
    waves.push({x,y:Math.max(.8,y),start:t});
    if(waves.length>9)waves.shift();
  }
  root.addEventListener('pointermove',ripple,{passive:true});
  root.addEventListener('pointerdown',ripple,{passive:true});
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
  const size=new ResizeObserver(resize);
  size.observe(root);observer.observe(root);
  media.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',e=>{away=true;sync();if(!e.persisted){size.disconnect();observer.disconnect();}});
  window.addEventListener('pageshow',()=>{away=false;sync();});
}
if(typeof document!=='undefined'&&window.IntersectionObserver&&window.ResizeObserver){
  document.querySelectorAll('.sf-garden').forEach(garden);
}
