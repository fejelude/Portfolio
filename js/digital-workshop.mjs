import {STUDIES,drawStudy} from './digital-workshop-art.mjs';
import {LANGUAGES,LANGUAGE_SECONDS,drawLanguage,updateLanguageEditor} from './digital-workshop-languages.mjs';

export const STUDY_SECONDS=4.8;
export const PALETTES=['#263763','#164b76','#403678','#62406d'];
const clamp=n=>Math.min(1,Math.max(0,n));
const smooth=n=>{const x=clamp(n);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
const rgba=hex=>hex.slice(1).match(/../g).map(n=>parseInt(n,16));
const paletteChannels=PALETTES.map(rgba);

export function chapterColor(line,anchors){
  const next=anchors.findIndex(anchor=>anchor>line);
  if(next===0)return PALETTES[0];
  if(next<0)return PALETTES.at(-1);
  const t=smooth((line-anchors[next-1])/Math.max(1,anchors[next]-anchors[next-1]));
  const channels=anchors.length===5?[...paletteChannels.slice(0,3),paletteChannels[2].map((v,i)=>mix(v,paletteChannels[3][i],.5)),paletteChannels[3]]:paletteChannels;
  const a=channels[Math.min(next-1,channels.length-1)],b=channels[Math.min(next,channels.length-1)];
  return 'rgb('+a.map((channel,index)=>Math.round(mix(channel,b[index],t))).join(',')+')';
}

export function studyFrame(seconds,length,duration=STUDY_SECONDS){
  return {index:Math.floor(seconds/duration)%length,time:seconds%duration};
}

export function chapterProgress(line,anchors){
  const next=anchors.findIndex(a=>a>line);
  if(next===0)return 0;
  if(next<0)return anchors.length-1;
  return next-1+smooth((line-anchors[next-1])/Math.max(1,anchors[next]-anchors[next-1]));
}

export function mountWorkshop(section){
  const doc=section.ownerDocument,win=doc.defaultView;
  const sky=section.querySelector('.dw-city');
  const backdrop=sky.querySelector('.dw-city-paint');
  const motion=section.querySelector('.dw-motion');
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
  let budget=16.7,slowFor=0,fastFor=0,economy=false,lastScroll=-Infinity,maskValue='';
  let scene=null,needsMeasure=true,intersection,resize;
  let city=null,cityLoading=false,cityFailed=false,cityView=null,cityDirty=true;
  function draw(entry,index,time,resting){
    if(!entry.ctx&&entry.key!=='languages')return;
    if(entry.index!==index){
      entry.index=index;
      entry.buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
      entry.caption.textContent=entry.key==='languages'?LANGUAGES[index].title:STUDIES[entry.key][index][0];
      entry.count.textContent=String(index+1).padStart(2,'0')+' / '+String(entry.buttons.length).padStart(2,'0');
    }
    if(entry.key==='languages'){
      updateLanguageEditor(entry,index,time,resting);
      if(entry.ctx)drawLanguage(entry.ctx,index,time,resting);
    }else drawStudy(entry.ctx,entry.key,index,time,resting);
    if(entry.ctx)entry.canvas.hidden=false;
  }
  function refreshMotion(){
    motion.hidden=motionPreference.matches;
    motion.setAttribute('aria-pressed',String(paused));
    motion.title=paused?'Resume workshop motion':'Pause workshop motion';
    previous=null;drawAt=-Infinity;
    cityDirty=true;
    if(motionPreference.matches){cityView=null;}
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
    let nearest=null,distance=Infinity,choiceNearest=null,choiceDistance=Infinity;
    for(const [i,entry] of entries.entries()){
      const bounds=entry.el.getBoundingClientRect();
      if(bounds.bottom<=0||bounds.top>=viewport){if(entry.key!=='languages')entry.manual=false;continue;}
      const choices=entry.el.querySelector('.dw-choices').getBoundingClientRect();
      if(choices.bottom>0&&choices.top<viewport){const gap=Math.abs((choices.top+choices.bottom)*.5-viewport*.53);if(gap<choiceDistance){choiceNearest=entry;choiceDistance=gap;}}
      const stage=(entry.key==='languages'?entry.el.querySelector('.dw-display'):entry.canvas.parentElement).getBoundingClientRect();
      if(stage.bottom<=0||stage.top>=viewport)continue;
      const gap=Math.abs(anchors[i+1]-viewport*.53);
      if(gap<distance){nearest=entry;distance=gap;}
    }
    const progress=chapterProgress(viewport*.53,anchors);
    // Preserve the existing city domain [0,3].
    const chapter=entries.some(e=>e.key==='languages')&&progress>2?2+(progress-2)*.5:progress;
    scene={nearest,choiceNearest,top,viewport,width:box.width,height:box.height,chapter};
    const entry=Math.max(0,Math.round(top-box.top+100));
    const exit=Math.max(0,Math.round(box.bottom-bottom+180));
    // Mask only one viewport-sized layer near the boundaries. Middle scenes
    // need no mask, avoiding a section-height compositing surface.
    const mask=entry||exit
      ? 'linear-gradient('+ (entry?'transparent':'#000') +',#000 '+entry+'px,#000 calc(100% - '+exit+'px),'+(exit?'transparent':'#000')+')'
      : 'none';
    if(mask!==maskValue){backdrop.style.maskImage=mask;maskValue=mask;}
    if(!section.hasAttribute('data-dw-enhanced'))section.dataset.dwEnhanced='';
    needsMeasure=false;
  }
  function stop(){
    for(const entry of entries)entry.el.removeAttribute('data-dw-active');
    if(frame)win.cancelAnimationFrame(frame);
    frame=0;previous=null;
    delete section.dataset.dwRunning;city?.stop();
  }
  function request(){
    if(!frame&&visible&&!doc.hidden&&!departing&&!signal.aborted)frame=win.requestAnimationFrame(tick);
  }
  function invalidate(){needsMeasure=true;request();}
  function tick(now){
    frame=0;
    const measured=needsMeasure;
    if(measured)measure();
    if(!city&&!cityLoading&&!cityFailed){
      cityLoading=true;
      import('./digital-workshop-city.mjs').then(({mountCity})=>{
        if(signal.aborted)return;
        city=mountCity(sky,win,()=>{cityDirty=true;invalidate();});cityDirty=true;request();
      }).catch(error=>{cityFailed=true;console.warn('Workshop city module unavailable',error);});
    }
    const animate=!paused&&!motionPreference.matches;
    const dt=previous===null?0:Math.min(.5,(now-previous)/1000);
    previous=now;
    const entry=scene.nearest;
    for(const item of entries){const active=animate&&item===(scene.choiceNearest||entry);if(item.el.hasAttribute('data-dw-active')!==active)item.el.toggleAttribute('data-dw-active',active);}
    if(animate){
      if(entry)entry.seconds+=dt;
      if(!section.hasAttribute('data-dw-running'))section.dataset.dwRunning='';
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
    // City and foreground share the owning scheduler but retain independent paint budgets.
    if(!cityView)cityView={chapter:scene.chapter,px:0,py:0,width:0,height:0};
    if(animate){
      pan.x=mix(pan.x,pointer.x*.095,.12);pan.y=mix(pan.y,pointer.y*.12,.12);
      cityView.chapter=scene.chapter;cityView.px=pan.x;cityView.py=pan.y;
    }
    const resized=cityView.width!==scene.width||cityView.height!==scene.height;
    cityView.width=scene.width;cityView.height=scene.height;
    if(city&&(animate||cityDirty||resized)){
      city.draw(now,{...cityView,scrolling:now-lastScroll<180},animate,budget,cityDirty||resized);cityDirty=false;
    }
    if(!animate)city?.stop();
    // Keep the foreground art sharp on any display. Constrain work by paint cadence.
    const interval=economy?58:scene.width<=650?39:32;
    if(!animate||now-drawAt>=interval){
      drawAt=now;
      if(entry && (animate||entry.index<0||(entry.key==='languages'&&entry.lastTime!==LANGUAGE_SECONDS))){
        const count=entry.buttons.length;
        const language=entry.key==='languages',duration=language?LANGUAGE_SECONDS:STUDY_SECONDS;
        const current=entry.manual?{index:entry.index,time:Math.min(language?duration:3.6,entry.seconds)}:studyFrame(entry.seconds,count,duration);
        if(!language||!entry.manual||current.time<duration||entry.lastTime!==current.time||!animate){
          draw(entry,current.index,animate?current.time:(language?duration:3.2),!animate);
          entry.lastTime=animate?current.time:duration;
        }
        const fade=animate&&!entry.manual&&!language
          ? .42+.58*smooth(Math.min(current.time,STUDY_SECONDS-current.time)/.24) : 1;
        entry.canvas.style.opacity=fade.toFixed(3);
      }
    }
    if(animate)request();
  }
  for(const entry of entries){
    const language=entry.key==='languages';
    if(!entry.ctx&&!language)continue;
    if(language){
      draw(entry,0,LANGUAGE_SECONDS,true);
      const replay=entry.el.querySelector('[data-lang-replay]');replay.hidden=false;
      replay.addEventListener('click',()=>{entry.manual=true;entry.seconds=0;entry.lastTime=-1;draw(entry,entry.index,0,paused||motionPreference.matches||!entry.ctx);request();},{signal});
      const inspector=entry.el.querySelector('details');
      inspector.addEventListener('toggle',()=>{if(inspector.open){entry.manual=true;entry.seconds=LANGUAGE_SECONDS;entry.lastTime=-1;draw(entry,entry.index,LANGUAGE_SECONDS,true);}invalidate();},{signal});
    }
    entry.buttons.forEach((button,index)=>{
      button.disabled=false;
      button.addEventListener('click',()=>{
        entry.manual=true;
        const play=scene?.nearest===entry&&!paused&&!motionPreference.matches&&!!entry.ctx;
        entry.seconds=play ? (language?0:.3) : (language?LANGUAGE_SECONDS:3.2);
        entry.lastTime=-1;
        draw(entry,index,entry.seconds,!play);
        request();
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
  win.addEventListener('scroll',()=>{lastScroll=win.performance.now();invalidate();},{passive:true,signal});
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
    life.abort();stop();intersection?.disconnect();resize?.disconnect();city?.dispose();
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
