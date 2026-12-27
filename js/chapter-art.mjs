// A shared transparent plane behind the content. No per-section scroll
// handlers or WebGL contexts. Insets are in screen space, anchors in page space.
const scenes=[
  ['#home','violet','#b399ff'],['.fj-garage','racing','#a79bf5'],
  ['#interactives-entry','orbit','#72d9ff'],['#tourbillon','clock','#85d3fc'],
  ['#render-gateway','survey','#ffaf5b'],['#sofra-project','bloom','#ff9fce'],
  ['#about','silver','#dce5ff'],['#roblox-creations','blocks','#dda2ff'],
  ['#services','plans','#94dfec'],['#learning','traces','#83cdff'],
  ['#goals','summit','#e6a3fc'],['#contact','stars','#c1aaff']
];
const tau=Math.PI*2;
const fract=x=>x-Math.floor(x);
const ease=v=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v);};
export function layers(y,anchors){
  if(!anchors.length)return [];
  const i=anchors.findLastIndex(a=>y>=a.start+a.range);
  if(i<0)return [[anchors[0],1]];
  const a=anchors[i],b=anchors[i+1];
  if(!b)return [[a,1]];
  const blend=ease((y-b.start+b.range)/(2*b.range));
  return blend?[[a,1-blend],[b,blend]]:[[a,1]];
}
function mount(canvas){
  const g=canvas.getContext('2d');
  if(!g)return;
  const root=document.body,media=matchMedia('(prefers-reduced-motion: reduce)');
  const items=scenes.map(([selector,kind,ink])=>({el:document.querySelector(selector),kind,ink})).filter(i=>i.el);
  if(!items.length)return;
  const target={x:0,y:0};
  let live=false,w,h,x=0,y=0,t=0,last=0,id=0,dirty=true,away=false;
  function resize(){
    w=innerWidth;h=innerHeight;
    const scale=Math.min(devicePixelRatio,1.3,Math.sqrt(1160000/(w*h)));
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    const origin=scrollY;
    for(const item of items){
      const box=item.el.getBoundingClientRect();
      item.start=box.top+origin;item.range=Math.max(1,Math.min(h*.38,box.height*.42));
    }
    items.sort((a,b)=>a.start-b.start);
    for(let i=1;i<items.length;i++){
      const a=items[i-1],b=items[i],gap=Math.max(1,(b.start-a.start)/2);
      a.range=Math.min(gap,a.range);b.range=Math.min(gap,b.range);
    }
    dirty=false;
  }
  function line(coords,color,weight=1){
    g.beginPath();
    for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);
    g.strokeStyle=color;g.lineWidth=weight;g.stroke();
  }
  function dot(x,y,r,ink){
    g.fillStyle=ink;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
  }
  function glow(x,y,r,ink){
    const gradient=g.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,ink);gradient.addColorStop(1,ink.slice(0,7)+'00');
    g.fillStyle=gradient;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function scene({kind,ink,start},alpha){
    const travel=scrollY-start;
    const r=Math.min(w*.33,h*.54);
    const side=kind==='survey'||kind==='bloom'||kind==='traces';
    g.save();g.globalAlpha=alpha;
    // A ribbon of light changes curvature with the current chapter.
    for(let k=0;k<2;k++){
      const m=k?1:-1;
      const X=k?w:0,Y=h*(k?.65:.33)+y*27+Math.sin(t*.36+k*2-travel*.001)*62;
      glow(X+x*32,Y,r*1.24,ink+(kind==='silver'?'0b':'22'));
      if(['violet','bloom','silver','stars'].includes(kind)){
        const amp=kind==='silver'?30:52;
        for(let i=0;i<14;i++){
          const a=t*.29+i*.078+travel*.0015+k*2;
          g.beginPath();g.moveTo(X+m*22,Y-amp*2+i*6);
          g.bezierCurveTo(X-m*r*.52,Y-amp*2+Math.sin(a)*amp,X-m*r*.19+x*22,Y+Math.cos(a)*amp+i*7,X-m*r*1.16,Y+amp*1.4+i*6);
          g.strokeStyle=ink+(i%5===0?'2d':'14');g.lineWidth=i%5===0?1.1:.75;g.stroke();
        }
      }
    }
    // Instrument rings, a calibrated sweep and moving ticks flank the watch
    // and the projection. Their silhouettes dissolve into the next scene.
    if(['clock','survey','orbit','stars'].includes(kind)){
      for(const sign of [-1,1]){
        const X=sign<0?-r*.21:w+r*.21,Y=h*(sign<0?.38:.68)+y*20-44*Math.sin(travel*.002);
        g.save();g.translate(X+x*28,Y);g.rotate(t*.045*sign+travel*.0006);
        for(let j=0;j<4;j++){
          const R=r*(.59+j*.072);
          g.beginPath();g.ellipse(0,0,R,kind==='orbit'?R*.63:R,.1,j*.3,tau-.08-j*.18);g.strokeStyle=ink+'40';g.lineWidth=1;g.stroke();
          const a=t*(.16+j*.033)*sign+2*j;
          if(kind==='orbit'){
            const px=Math.cos(a)*R,py=Math.sin(a)*R*.63;
            g.save();g.rotate(.1);glow(px,py,16,ink+'78');
            dot(px,py,j===1?4:2.5,ink+'df');g.restore();
          }else{
            dot(Math.cos(a)*R,Math.sin(a)*R,j===1?3:1.6,ink+'ae');
            if(j===1)glow(Math.cos(a)*R,Math.sin(a)*R,20,ink+'75');
          }
        }
        if(kind!=='orbit')for(let j=0;j<100;j++){
          const R=r*.73,q=R+(j%5?5:14),a=j*tau/100;
          line([R*Math.sin(a),R*Math.cos(a),q*Math.sin(a),q*Math.cos(a)],ink+(j%5?'40':'99'));
        }
        g.restore();
      }
    }
    if(['plans','traces','survey','blocks'].includes(kind)){
      // Parallel lines carry a moving signal across each bend.
      for(let k=0;k<2;k++)for(let j=0;j<10;j++){
        const m=k?-1:1,ox=k?w:0,dx=m*(r*.24+j*10),Y=h*(k?.71:.28)+j*19+Math.sin(t*.22+k)*13-travel*.045;
        const rise=kind==='traces'?m*.54*dx:(j%2?1:-1)*dx*m;
        const points=[ox,Y,ox+dx*.46,Y,ox+dx,Y+rise,ox+dx*1.52,Y+rise];
        line(points,ink+(j%3?'25':'44'),1);
        const f=fract(t*.16+j*.27+k*.89+travel*.00018)*3,i=Math.floor(f)*2,u=fract(f);
        const X=points[i]+(points[i+2]-points[i])*u,H=points[i+1]+(points[i+3]-points[i+1])*u;
        dot(X,H,1.65,ink+'bc');
        if(j%3===0)glow(X,H,11,ink+'6a');
        if(kind==='blocks'){
          const a=ox+dx,b=Y+rise;
          line([a,b-16,a+15,b-8,a,b,a-15,b-8,a,b-16],ink+'66');
          line([a-15,b-8,a-15,b+9,a,b+17,a+15,b+9,a+15,b-8],ink+'55');
        }
      }
    }
    // A staggered wireframe landscape grows towards the edges, leaving the
    // text column open. Use the same height function for rows and meridians.
    if(kind==='summit'){
      for(const m of [-1,1]){
        const origin=m===1?0:w;
        const rows=11,columns=24,previous=[];
        for(let j=0;j<=rows;j++){
          const v=j/rows,points=[];
          for(let i=0;i<=columns;i++){
            const u=i/columns;
            const depth=v*1.8+t*.19+travel*.001;
            const ridge=Math.sin(u*6+depth+m)*.45+Math.cos(u*14-depth*2)*.17+Math.sin(u*24+depth)*.08;
            const X=origin+m*r*(u*1.22-v*.18)+x*22*v;
            const Y=h*(m===1?.52:.68)+v*v*r*.37-r*(1-u)*(.48+ridge*.51)+y*34*v;
            points.push(X,Y);
            if(j&&i%2===0)line([...previous[i],X,Y],ink+'19');
            previous[i]=[X,Y];
            if(j===0&&i%5===1)dot(X,Y,1.6,ink+'a4');
          }
          line(points,ink+(j===0?'88':j%3?'27':'42'));
        }
      }
    }
    if(kind==='racing'){
      for(const m of [-1,1]){
        const origin=m===1?0:w;
        const offset=h*(m===1?.61:.39)+y*40;
        for(let i=0;i<5;i++){
          const Y=offset+i*15;
          const X=origin+m*(r*.27+i*8)+x*18;
          const Z=X+m*r*.64;
          line([origin,Y,X,Y,Z,Y-r*.43],ink+'33',.75);
          const q=fract(t*(.16+i*.041)+i*.63+travel*.0007);
          const a=Math.min(q*2,1),b=Math.max(0,q*2-1);
          const px=origin+(X-origin)*a+(Z-X)*b,py=Y-b*r*.43;
          const length=12+9*Math.sin(i);
          const color=i%2?'#ff8ecb':'#a7eaff';
          line([px-m*length,py+(b?length*.67:0),px,py],color+'aa',1.5);
          glow(px,py,12,color+'99');
        }
      }
    }

    const n=w<720?23:57;
    for(let i=0;i<n;i++){
      const z=fract(i*.415)+.25;
      const a=fract(i*.618+.124),b=fract(i*.371-t*.007*z-travel*.00012*z);
      const dx=(a-.5)*w*1.08+w/2+x*z*24,dy=b*(h+50)-25+y*z*14;
      if(side&&a>.2&&a<.8)continue;
      const power=.5+.5*Math.cos(t*.87+i*13);
      g.globalAlpha=alpha*(.18+.4*power);
      if(i%9===1){
        const l=2+power*3;
        line([dx-l,dy,dx+l,dy],ink);line([dx,dy-l,dx,dy+l],ink);
      }else dot(dx,dy,z*1.24,ink);
    }
    g.restore();
  }
  function paint(now){
    id=0;
    if(!dirty&&now-last<(w<720?61:43)){request();return;}
    if(dirty)resize();
    if(last)t+=Math.min(.09,(now-last)*.001);
    last=now;x+=(target.x-x)*.16;y+=(target.y-y)*.16;
    g.clearRect(0,0,w,h);
    for(const [item,weight] of layers(scrollY+h*.5,items))scene(item,weight);
    request();
  }
  function enabled(){return !away&&!media.matches&&!document.hidden&&!root.hasAttribute('data-city-active')&&!document.querySelector('dialog[open]');}
  function request(){if(!id&&live)id=requestAnimationFrame(paint);}
  function sync(){
    cancelAnimationFrame(id);id=0;last=0;live=enabled();canvas.hidden=!live;request();
  }
  function reflow(){dirty=true;request();}
  const size=new ResizeObserver(reflow);
  size.observe(root);items.forEach(i=>size.observe(i.el));
  const modals=new MutationObserver(sync);
  modals.observe(root,{attributes:true,attributeFilter:['data-city-active']});
  document.querySelectorAll('dialog').forEach(d=>modals.observe(d,{attributes:true,attributeFilter:['open']}));
  window.addEventListener('pointermove',e=>{if(w&&h){target.x=e.clientX/w-.5;target.y=e.clientY/h-.5;}},{passive:true});
  window.addEventListener('resize',reflow,{passive:true});
  window.addEventListener('pageshow',()=>{away=false;dirty=true;sync();});
  window.addEventListener('pagehide',e=>{away=true;sync();if(!e.persisted){size.disconnect();modals.disconnect();}});
  media.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
}
if(typeof document!=='undefined'&&window.ResizeObserver&&!navigator.connection?.saveData){
  const canvas=document.querySelector('#chapter-art');
  if(canvas)mount(canvas);
}
