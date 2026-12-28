import {loading} from './reveal.mjs';
import {mountBoard} from './workshop-board.mjs';
import {STUDIES,drawStudy,interactStudy} from './digital-workshop-art.mjs';
import {LANGUAGES,LANGUAGE_SECONDS} from './digital-workshop-languages.mjs';
import {mountLanguagePlayer} from './language-player.mjs';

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
  const sky=section.querySelector('.dw-field');
  const backdrop=sky.querySelector('.dw-ground');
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
  let visible=false,departing=false,frame=0,previous=null,drawAt=-Infinity;
  let budget=16.7,slowFor=0,fastFor=0,economy=false,maskValue='';
  let scene=null,needsMeasure=true,intersection,resize;
  let boardTime=0,atelier,pending,unavailable=false,languageGPU,languagePending;
  function prepare(entry){
    if(entry)entry.veil??=loading(entry.canvas.parentElement);
    if(pending)return;
    const fallback=()=>{unavailable=true;for(const e of entries)if(e.veil){e.veil.cancel();e.veil=null;draw(e,e.index,3.2,true)}invalidate()};
    pending=import('./atelier.mjs').then(({createAtelier})=>{
      if(signal.aborted)return;
      atelier=createAtelier();
      for(const e of entries)if(e.veil){draw(e,e.index,e.seconds,motionPreference.matches)}
      invalidate();
    }).catch(fallback);
  }
  function prepareLanguage(entry){
    if(languagePending||unavailable||!entry.ctx)return;
    if(!pending)prepare();
    const veil=loading(entry.canvas.parentElement);
    const cancel=()=>veil.cancel();
    signal.addEventListener('abort',cancel,{once:true});
    languagePending=Promise.all([pending,import('./language-space.mjs')]).then(([,module])=>{
      if(!signal.aborted&&atelier)languageGPU=module.languageSpace(atelier.renderer);
    }).catch(()=>{/* Keep the interactive canvas projections if the graphics module fails. */})
      .finally(()=>{
        signal.removeEventListener('abort',cancel);
        if(signal.aborted)return;
        if(languageGPU&&(entry.index===0||entry.index===7)){
          draw(entry,entry.index,entry.demo.last,motionPreference.matches);
        }
        veil.ready();
      });
  }
  const board=mountBoard(section.querySelector('.dw-board'),signal,request);
  function draw(entry,index,time,resting){
    if(!entry.ctx&&entry.key!=='languages')return;
    if(entry.index!==index){
      entry.index=index;
      if(entry.spring){
        const tone=STUDIES[entry.key][index][1];
        entry.tint=tone;entry.spring.open=false;entry.spring.turn=0;
        entry.el.style.setProperty('--dw-accent',tone);
        section.style.setProperty('--tool-hue',tone);
        entry.spring.energy=1;
      }
      entry.buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
      entry.caption.textContent=entry.key==='languages'?LANGUAGES[index].title:STUDIES[entry.key][index][0];
      entry.count.textContent=String(index+1).padStart(2,'0')+' / '+String(entry.buttons.length).padStart(2,'0');
    }
    if(entry.key==='languages'){
      if(index===0||index===7)prepareLanguage(entry);
      entry.paint(index,time,resting,languageGPU,economy);
    }else if(!atelier&&!unavailable){prepare(entry);return}
    if(entry.spring&&!resting){
      const m=entry.spring,now=performance.now(),h=Math.min(.045,(now-(m.last||now-16))*.001);
      m.last=now;m.clock=(m.clock||0)+h;
      m.vx=(m.vx+(m.u-m.x)*h*150)*Math.exp(-14*h);m.x+=m.vx*h;
      m.vy=(m.vy+(m.v-m.y)*h*150)*Math.exp(-14*h);m.y+=m.vy*h;
      m.energy*=Math.exp(-h*2.1);
    }
    if(entry.spring){
      if(atelier&&!unavailable){
        try{atelier.paint(entry,index,time,resting);entry.veil?.ready();entry.veil=null}
        catch{unavailable=true;languageGPU?.dispose();languageGPU=null;for(const e of entries){e.veil?.cancel();e.veil=null}atelier.dispose();atelier=null}
      }
      if(unavailable){
        if(entry.canvas.width!==864){entry.canvas.width=864;entry.canvas.height=448;entry.ctx.scale(4,4)}
        drawStudy(entry.ctx,entry.key,index,time,resting);
        if(!resting)interactStudy(entry.ctx,entry.key,index,entry.spring,entry.spring.clock,entry.tint);
      }
    }
    if(entry.ctx)entry.canvas.hidden=false;
  }
  function refreshMotion(){
    for(const item of entries)item.lastTime=-1;
    previous=null;drawAt=-Infinity;request();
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
      if(entry.index<0&&!entry.manual)draw(entry,0,entry.spring?3.2:0,!!entry.spring||motionPreference.matches);
      const gap=Math.abs((entry.spring?anchors[i+1]:(stage.top+stage.bottom)*.5)-viewport*.53);
      if(gap<distance){nearest=entry;distance=gap;}
    }
    const header=entrance.getBoundingClientRect();
    scene={nearest,choiceNearest,width:box.width,board:header.bottom>0&&header.top<viewport};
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
    delete section.dataset.dwRunning;
  }
  function request(){
    if(!frame&&visible&&!doc.hidden&&!departing&&!signal.aborted)frame=win.requestAnimationFrame(tick);
  }
  function invalidate(){needsMeasure=true;request();}
  function tick(now){
    frame=0;
    const measured=needsMeasure;
    if(measured)measure();
    const animate=!motionPreference.matches;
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
    // Keep the foreground art sharp on any display. Constrain work by paint cadence.
    const interval=economy?58:scene.width<=650?39:32;
    if(!animate||now-drawAt>=interval){
      drawAt=now;
      if(scene.board){
        pan.x=mix(pan.x,pointer.x*.095,.16);pan.y=mix(pan.y,pointer.y*.12,.16);
        board(Math.min(.09,(now-boardTime)*.001),pan,animate);boardTime=now;
      }
      if(entry && (animate||entry.index<0||(entry.key==='languages'&&entry.lastTime!==LANGUAGE_SECONDS))){
        const count=entry.buttons.length;
        const language=entry.key==='languages',duration=language?LANGUAGE_SECONDS:STUDY_SECONDS;
        const current=entry.manual?{index:entry.index,time:language?entry.seconds:Math.min(3.6,entry.seconds)}:studyFrame(entry.seconds,count,duration);
        draw(entry,current.index,animate?current.time:(language?duration:3.2),!animate);
        entry.lastTime=animate?current.time:duration;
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
      entry.paint=mountLanguagePlayer(entry,signal,motionPreference,()=>{
        draw(entry,Math.max(0,entry.index),entry.seconds,motionPreference.matches||!entry.ctx);
        request();
      });
    }else{
      const stage=entry.canvas.parentElement;
      const m=entry.spring={x:108,y:56,u:108,v:56,vx:0,vy:0,energy:0};
      stage.removeAttribute('aria-hidden');stage.tabIndex=0;stage.setAttribute('role','button');
      stage.setAttribute('aria-label','Turn the model with the arrow keys. Press Enter to take it apart or put it back together.');
      const interact=()=>{entry.manual=true;entry.seconds=3.6;draw(entry,entry.index,3.6,motionPreference.matches);request()};
      let point;
      stage.addEventListener('pointerdown',e=>{if(entry.index<0)return;point={x:e.clientX,turn:m.turn||0,moved:false};stage.setPointerCapture(e.pointerId)},{signal});
      stage.addEventListener('pointerup',()=>{if(point&&!point.moved){m.open=!m.open;interact()}point=null},{signal});
      stage.addEventListener('pointercancel',()=>{point=null},{signal});
      stage.addEventListener('keydown',e=>{
        if(entry.index<0||!['ArrowLeft','ArrowRight','Enter',' '].includes(e.key))return;
        e.preventDefault();if(e.key.startsWith('Arrow'))m.turn+=(e.key==='ArrowLeft'?-1:1)*.42;else m.open=!m.open;interact();
      },{signal});
      const move=e=>{
        if(point&&Math.abs(e.clientX-point.x)>4){point.moved=true;m.turn=point.turn+(e.clientX-point.x)*.013;entry.manual=true;if(motionPreference.matches)interact()}
        if(motionPreference.matches)return;
        const r=stage.getBoundingClientRect();
        m.u=216*(e.clientX-r.left)/r.width;m.v=112*(e.clientY-r.top)/r.height;
        m.energy=Math.max(m.energy,e.type==='pointerdown'?1:.22);
        request();
      };
      stage.addEventListener('pointermove',move,{signal,passive:true});
      stage.addEventListener('pointerdown',move,{signal,passive:true});
      stage.addEventListener('pointerleave',()=>{m.u=108;m.v=56},{signal});
    }
    entry.buttons.forEach((button,index)=>{
      button.disabled=false;
      button.addEventListener('click',()=>{
        if(entry.spring){
          Object.assign(entry.spring,{energy:1,vx:(index%2?1:-1)*185,vy:-120});
          section.style.setProperty('--tool-hue',STUDIES[entry.key][index][1]);
        }
        entry.manual=true;
        if(language){entry.restart=true;section.style.setProperty('--tool-hue',LANGUAGES[index].tone)}
        const play=(language||scene?.nearest===entry)&&!motionPreference.matches&&!!entry.ctx;
        entry.seconds=play ? (language?0:.3) : (language?LANGUAGE_SECONDS:3.2);
        entry.lastTime=-1;
        draw(entry,index,entry.seconds,!play);
        request();
        entry.canvas.style.opacity='1';
        if(language&&entry.canvas.getBoundingClientRect().top<74){
          entry.canvas.parentElement.scrollIntoView({block:'center',behavior:motionPreference.matches?'instant':'smooth'});
        }
      },{signal});
    });
  }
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
  win.addEventListener('scroll',()=>{invalidate();},{passive:true,signal});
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
    life.abort();languageGPU?.dispose();atelier?.dispose();stop();intersection?.disconnect();resize?.disconnect();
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
