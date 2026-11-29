import {STUDIES,drawStudy} from './digital-workshop-art.mjs';

export const STUDY_SECONDS=4.8;
export const PALETTES=['#263763','#164b76','#403678','#62406d'];
const clamp=n=>Math.min(1,Math.max(0,n));
const smooth=n=>{const x=clamp(n);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
const rgba=hex=>hex.slice(1).match(/../g).map(n=>parseInt(n,16));
const paletteChannels=PALETTES.map(rgba);
const wrap=(n,max)=>((n%max)+max)%max;

export function chapterColor(line,anchors){
  const next=anchors.findIndex(anchor=>anchor>line);
  if(next===0)return PALETTES[0];
  if(next<0)return PALETTES.at(-1);
  const t=smooth((line-anchors[next-1])/Math.max(1,anchors[next]-anchors[next-1]));
  return 'rgb('+paletteChannels[next-1].map((channel,index)=>Math.round(mix(channel,paletteChannels[next][index],t))).join(',')+')';
}

export function studyFrame(seconds,length){
  return {index:Math.floor(seconds/STUDY_SECONDS)%length,time:seconds%STUDY_SECONDS};
}

const vehicleShapes=[
  '<path d="M4 33h66l22-4-13 9H8Z" fill="#2caecd" opacity=".27"/><path d="m62 25 16-4 15-10 28-1 15 9 23 3 12 7-17 5-46 2-16 8-20-2 9-10-29 1Z" fill="#223752" stroke="#80bad5"/><path d="m96 21 12-8 18 1 9 6-11 3Z" fill="#99eaff"/><path d="m57 28 16 4 77-3 12 1-11 4-70 4-14-4Z" fill="#75829d"/><path d="M143 26h17m-68 9h11m6-10h21" stroke="#fbd8af" stroke-width="2"/><path d="M70 32H33" stroke="#8cdfff" stroke-width="2"/>',
  '<path d="m42 25 37-4 17-12 31 6 25 14-15 8-31 1-18 5-19-4 5-6-33-3Z" fill="#b88480" stroke="#f3b89c"/><path d="m93 20 11-8 17 4 9 9-21-1Z" fill="#324963"/><path d="m64 33 22 2 16-3 40 3-11 5H80Z" fill="#304257"/><path d="M143 28h10m-57 5h15" stroke="#fff5d0" stroke-width="2"/><path d="M59 29H12" stroke="#e694a2" opacity=".58"/>',
  '<path d="m28 32 41-7 17-9 31-6 33 4 34 14-17 7-70 4-25 6-25-1 20-11Z" fill="#435877" stroke="#a9b8c9"/><path d="m107 20 16-8 25 3 21 10-24-3Z" fill="#283650"/><path d="M88 31h63" stroke="#b5e5f2" stroke-width="2" stroke-dasharray="4 3"/><path d="m158 29 18-1m-102 7h18" stroke="#ffe2aa" stroke-width="2"/>',
  '<path d="M3 25h139l24 5 16 15H4Z" fill="#42748e" stroke="#a4d8dc" stroke-width="2"/><path d="M9 30h126l16 7H9Z" fill="#163759"/><path d="M17 34h111m-96 9h120" stroke="#8bedff" stroke-width="3" stroke-dasharray="12 5"/><path d="M158 41h13" stroke="#fff4c4" stroke-width="3"/>'
];
const lanes=[
  {period:23,offset:.18,start:.02,end:.87,y:.36,curve:.13,scale:.70,occlusion:[.03,.96]},
  {period:31,offset:.68,start:1.05,end:-.16,y:.40,curve:-.24,scale:.94,occlusion:[.16,.91]},
  {period:41,offset:.47,start:.19,end:.83,y:.24,curve:.18,scale:.57,occlusion:[.09,.84]}
];
const rails={
  wide:[[.14,.697],[.31,.650],[.43,.619],[.59,.592],[.63,.573],[.60,.558]],
  portrait:[[.17,.93],[.10,.85],[.13,.77],[.29,.718],[.49,.681],[.55,.65],[.46,.622]]
};
const railTrack=Object.fromEntries(Object.entries(rails).map(([name,points])=>{
  const cumulative=[0];
  for(let i=1;i<points.length;i++){
    cumulative.push(cumulative[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  }
  return [name,{points,cumulative}];
}));
function railway(track,p){
  const {points,cumulative}=track;
  const length=p*cumulative.at(-1);
  const next=Math.max(1,cumulative.findIndex(distance=>distance>=length));
  const fraction=(length-cumulative[next-1])/(cumulative[next]-cumulative[next-1]);
  const [a,b]=[points[next-1],points[next]];
  return [mix(a[0],b[0],fraction),mix(a[1],b[1],fraction),Math.atan2(b[1]-a[1],b[0]-a[0])];
}
function trafficMarkup(){
  return vehicleShapes.map((shape,i)=>'<svg class="'+(i===3?'dw-train':'dw-aircraft')+
    '" viewBox="0 0 188 48" focusable="false" aria-hidden="true">'+shape+'</svg>').join('');
}
function positionTraffic(vehicles,time,w,h,art,pan,portrait){
  const ratio=art.naturalWidth?art.naturalWidth/art.naturalHeight:1.5;
  const artW=Math.max(w,h*ratio),artH=artW/ratio;
  const left=(w-artW*1.055)/2+pan.x,top=(h-artH)*.45-artH*.0275+pan.y;
  const sceneHeight=artH*1.055,sceneWidth=artW*1.055;
  lanes.forEach((lane,i)=>{
    const t=wrap(time/lane.period+lane.offset,1);
    const u=mix(lane.start,lane.end,t),v=lane.y+Math.sin(t*Math.PI)*lane.curve+(portrait?-.018:0);
    const x=w*u,y=h*v;
    const alpha=smooth((t-lane.occlusion[0])/.14)*smooth((lane.occlusion[1]-t)/.15);
    // Forward decks on the near edges occlude the traffic as it passes into them.
    const towers=smooth((u-.10)/.12)*smooth((.93-u)/.13);
    const depth=mix(.56,1.21,smooth(t))*lane.scale;
    const direction=lane.start<lane.end?1:-1;
    vehicles[i].style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-50%) scale('+depth*direction+','+depth+') rotate('+(-Math.cos(t*Math.PI)*lane.curve*35)+'deg)';
    vehicles[i].style.opacity=(alpha*towers*.9).toFixed(3);
  });
  const pass=wrap(time/19+.22,1);
  const [rx,ry,angle]=railway(railTrack[portrait?'portrait':'wide'],pass);
  const vehicle=vehicles[3],size=mix(.68,.18,pass)*(portrait?.92:1);
  vehicle.style.transform='translate('+(left+rx*sceneWidth).toFixed(1)+'px,'+(top+ry*sceneHeight).toFixed(1)+'px) translate(-50%,-50%) rotate('+angle+'rad) scale('+size+')';
  vehicle.style.opacity=(smooth(pass/.16)*smooth((1-pass)/.26)*.84).toFixed(3);
}

export function mountWorkshop(section){
  const doc=section.ownerDocument,win=doc.defaultView;
  const sky=section.querySelector('.dw-city'),art=sky.querySelector('img');
  const backdrop=sky.querySelector('.dw-city-paint');
  const flight=sky.querySelector('[data-dw-flight]'),motion=section.querySelector('.dw-motion');
  const entrance=section.querySelector('.dw-entrance');
  const motionPreference=win.matchMedia('(prefers-reduced-motion: reduce)');
  const pointerPreference=win.matchMedia('(hover: hover) and (pointer: fine)');
  const life=new win.AbortController(),{signal}=life;
  const entries=[...section.querySelectorAll('[data-dw-exhibit]')].map(el=>{
    const canvas=el.querySelector('canvas'),ctx=canvas.getContext('2d');
    return {el,canvas,ctx,buttons:[...el.querySelectorAll('.dw-choices button')],
      caption:el.querySelector('[data-dw-caption]'),count:el.querySelector('[data-dw-count]'),
      key:el.dataset.dwExhibit,index:-1,seconds:0,manual:false};
  });
  const pointer={x:0,y:0},pan={x:0,y:0};
  let visible=false,paused=false,departing=false,frame=0,previous=null,drawAt=-Infinity;
  let budget=16.7,slowFor=0,fastFor=0,economy=false;
  let time=0,scene=null,vehicles=null,needsMeasure=true,intersection,resize;
  function draw(entry,index,time,resting){
    if(!entry.ctx)return;
    if(entry.index!==index){
      entry.index=index;
      entry.buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
      entry.caption.textContent=STUDIES[entry.key][index][0];
      entry.count.textContent=String(index+1).padStart(2,'0')+' / '+String(entry.buttons.length).padStart(2,'0');
    }
    drawStudy(entry.ctx,entry.key,index,time,resting);
    entry.canvas.hidden=false;
  }
  function refreshMotion(){
    motion.hidden=motionPreference.matches;
    motion.setAttribute('aria-pressed',String(paused));
    motion.textContent=paused?'Resume workshop motion':'Pause workshop motion';
    previous=null;drawAt=-Infinity;
    request();
  }
  function measure(){
    const viewport=win.innerHeight;
    const {top,bottom}=section.getBoundingClientRect();
    const box=sky.getBoundingClientRect();
    const anchors=[entrance,...entries.map(({el})=>el)].map(el=>{
      const b=el.getBoundingClientRect();
      return b.top+b.height*.5;
    });
    let nearest=null,distance=Infinity;
    for(const [i,entry] of entries.entries()){
      const bounds=entry.el.getBoundingClientRect();
      if(bounds.bottom<=0||bounds.top>=viewport){entry.manual=false;continue;}
      const stage=entry.canvas.parentElement.getBoundingClientRect();
      if(stage.bottom<=0||stage.top>=viewport)continue;
      const gap=Math.abs(anchors[i+1]-viewport*.53);
      if(gap<distance){nearest=entry;distance=gap;}
    }
    scene={nearest,top,viewport,width:box.width,height:box.height,portrait:box.width<=650&&viewport>box.width};
    sky.style.setProperty('--dw-tint',chapterColor(viewport*.53,anchors));
    const entry=Math.max(0,Math.round(top-box.top+100));
    const exit=Math.max(0,Math.round(box.bottom-bottom+180));
    // Mask only one viewport-sized layer near the boundaries. Middle scenes
    // need no mask, avoiding a section-height compositing surface.
    backdrop.style.maskImage=entry||exit
      ? 'linear-gradient('+ (entry?'transparent':'#000') +',#000 '+entry+'px,#000 calc(100% - '+exit+'px),'+(exit?'transparent':'#000')+')'
      : 'none';
    section.dataset.dwEnhanced='';
    needsMeasure=false;
  }
  function stop(){
    if(frame)win.cancelAnimationFrame(frame);
    frame=0;previous=null;
    delete section.dataset.dwRunning;
  }
  function request(){
    if(!frame&&visible&&!doc.hidden&&!departing&&!signal.aborted)frame=win.requestAnimationFrame(tick);
  }
  function invalidate(){needsMeasure=true;request();}
  function tick(now){
    frame=0;
    if(needsMeasure)measure();
    if(!vehicles){
      flight.innerHTML=trafficMarkup();
      vehicles=[...flight.children];
    }
    const animate=!paused&&!motionPreference.matches;
    const dt=previous===null?0:Math.min(.5,(now-previous)/1000);
    previous=now;
    const entry=scene.nearest;
    if(animate){
      time+=dt;
      if(entry)entry.seconds+=dt;
      section.dataset.dwRunning='';
      if(dt>0){
        budget=mix(budget,Math.min(75,dt*1000),.08);
        slowFor=budget>27?slowFor+dt:0;
        fastFor=budget<20?fastFor+dt:0;
        if(!economy&&slowFor>.5)economy=true;
        if(economy&&fastFor>4)economy=false;
      }
    }else{
      delete section.dataset.dwRunning;
    }
    // Keep the art sharp on any display. Constrain work by paint cadence.
    const interval=economy?58:scene.width<=650?39:32;
    if(!animate||now-drawAt>=interval){
      drawAt=now;
      const gain=.19;
      const scroll=clamp((-scene.top+scene.viewport)/scene.viewport/2)-.5;
      if(motionPreference.matches||economy){pan.x=0;pan.y=0;}
      else if(animate){pan.x=mix(pan.x,pointer.x,gain);pan.y=mix(pan.y,pointer.y+scroll*15,gain);}
      for(const [axis,value] of Object.entries(pan)){
        const property='--dw-pan-'+axis,pixels=value.toFixed(1)+'px';
        if(sky.style.getPropertyValue(property)!==pixels)sky.style.setProperty(property,pixels);
      }
      positionTraffic(vehicles,time,scene.width,scene.height,art,pan,scene.portrait);
      if(entry && (animate||entry.index<0)){
        const count=entry.buttons.length;
        const current=entry.manual?{index:entry.index,time:Math.min(3.6,entry.seconds)}:studyFrame(entry.seconds,count);
        draw(entry,current.index,animate?current.time:3.2,!animate);
        const fade=animate&&!entry.manual
          ? .42+.58*smooth(Math.min(current.time,STUDY_SECONDS-current.time)/.24) : 1;
        entry.canvas.style.opacity=fade.toFixed(3);
      }
    }
    if(animate)request();
  }
  for(const entry of entries){
    if(!entry.ctx)continue;
    entry.buttons.forEach((button,index)=>{
      button.disabled=false;
      button.addEventListener('click',()=>{
        entry.manual=true;
        const play=scene?.nearest===entry&&!paused&&!motionPreference.matches;
        entry.seconds=play ? .3 : 3.2;
        draw(entry,index,entry.seconds,!play);
        entry.canvas.style.opacity='1';
      },{signal});
    });
  }
  motion.addEventListener('click',()=>{paused=!paused;refreshMotion();},{signal});
  if(win.IntersectionObserver){
    intersection=new win.IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(visible)invalidate();
      else stop();
    });
    intersection.observe(section);
  }else visible=true;
  if(win.ResizeObserver){
    resize=new win.ResizeObserver(invalidate);
    resize.observe(section);
    entries.forEach(({el})=>resize.observe(el));
  }
  section.addEventListener('pointermove',event=>{
    if(!pointerPreference.matches||event.pointerType!=='mouse')return;
    pointer.x=(event.clientX/win.innerWidth-.5)*21;
    pointer.y=(event.clientY/win.innerHeight-.5)*12;
  },{passive:true,signal});
  section.addEventListener('pointerleave',()=>{pointer.x=pointer.y=0;},{signal});
  art.addEventListener('load',invalidate,{signal});
  win.addEventListener('scroll',invalidate,{passive:true,signal});
  win.addEventListener('resize',invalidate,{passive:true,signal});
  win.visualViewport?.addEventListener('resize',invalidate,{passive:true,signal});
  doc.addEventListener('visibilitychange',()=>doc.hidden?stop():invalidate(),{signal});
  win.addEventListener('pagehide',event=>{
    departing=true;stop();
    if(!event.persisted)dispose();
  },{signal});
  win.addEventListener('pageshow',()=>{departing=false;invalidate();},{signal});
  motionPreference.addEventListener('change',refreshMotion,{signal});
  function dispose(){
    life.abort();stop();intersection?.disconnect();resize?.disconnect();flight.replaceChildren();
    delete section.dataset.dwEnhanced;
    backdrop.style.removeProperty('mask-image');
  }
  refreshMotion();
  return dispose;
}
if(typeof document!=='undefined'){
  const workshop=document.querySelector('.dw-workshop');
  if(workshop)mountWorkshop(workshop);
}
