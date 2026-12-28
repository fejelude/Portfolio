import {LANGUAGES,LANGUAGE_SECONDS,TYPING_END,drawLanguage,updateLanguageEditor} from './digital-workshop-languages.mjs';

// Composite just the last frame of the outgoing scene. No second simulation or WebGL context.
function wipe(c,old,time,tone){
 const x=-44+525*(1-(1-time/.58)**3);
 c.save();
 c.beginPath();c.moveTo(x+33,0);c.lineTo(432,0);c.lineTo(432,224);c.lineTo(x-33,224);c.closePath();c.clip();
 c.drawImage(old,0,0,432,224);
 c.beginPath();c.moveTo(x+33,0);c.lineTo(x-33,224);
 c.shadowColor=tone;c.shadowBlur=24;c.strokeStyle=tone;c.lineWidth=3;c.stroke();
 c.strokeStyle='#fff';c.lineWidth=.85;c.stroke();c.restore();
}

export function mountLanguagePlayer(entry,signal,motion,redraw){
 const {el,canvas,ctx}=entry,stage=canvas.parentElement;
 const slider=el.querySelector('[data-lang-param]'),replay=el.querySelector('[data-lang-replay]');
 const inspector=el.querySelector('details'),values=[];
 const old=el.ownerDocument.createElement('canvas');
 let transition=false,aimX=0,aimY=0;
 function pin(){
  if(!entry.demo||entry.manual)return;
  entry.manual=true;
  entry.seconds=entry.demo.last??0;
 }
 // A deliberate interaction skips the typing lead-in. Never make visitors wait to play.
 function finish(){
  pin();
  entry.seconds=motion.matches?LANGUAGE_SECONDS:Math.max(TYPING_END,entry.seconds);
  transition=false;
 }
 replay.hidden=false;
 replay.addEventListener('click',()=>{
  entry.manual=true;entry.restart=true;entry.seconds=0;
  redraw();
 },{signal});
 inspector.addEventListener('toggle',()=>{
  if(inspector.open&&entry.demo){finish();redraw()}
 },{signal});
 for(const node of [slider,stage])node.addEventListener('focus',pin,{signal});
 slider.addEventListener('input',()=>{
  if(!entry.demo)return;
  finish();
  values[entry.index]=entry.demo.value=slider.valueAsNumber;
  redraw();
 },{signal});
 stage.addEventListener('click',()=>{
  const s=entry.demo;if(!s)return;
  finish();
  if(entry.index===5){
   if(!motion.matches&&s.hit!=null&&entry.seconds-s.hit<s.launch*2/9.81/2.25)return;
   s.launch=s.value;
  }
  s.taps++;s.hit=entry.seconds;
  redraw();
 },{signal});
 stage.addEventListener('pointermove',e=>{
  if(motion.matches||!entry.demo)return;
  const b=stage.getBoundingClientRect();
  entry.demo.over=true;
  aimX=(e.clientX-b.left)/b.width*2-1;aimY=(e.clientY-b.top)/b.height*2-1;
 },{signal,passive:true});
 stage.addEventListener('pointerleave',()=>{
  if(entry.demo)entry.demo.over=false;
  aimX=aimY=0;
 },{signal});

 return function paint(index,time,resting,gpu,economy){
  if(entry.restart||entry.demo?.index!==index){
   transition=!!(ctx&&entry.demo&&!resting);
   if(transition){
    if(old.width!==canvas.width){old.width=canvas.width;old.height=canvas.height}
    old.getContext('2d').drawImage(canvas,0,0);
   }
   entry.restart=false;
   entry.demo={index,taps:0,value:values[index]??LANGUAGES[index].control[3],x:0,y:0};
   stage.disabled=!ctx;
   el.querySelector('.dw-param').hidden=!ctx;
  }
  const s=entry.demo;
  s.x=resting?0:s.x+(aimX-s.x)*.16;
  s.y=resting?0:s.y+(aimY-s.y)*.16;
  s.economy=economy;
  updateLanguageEditor(entry,index,time,resting);
  if(!ctx)return;
  ctx.setTransform(2,0,0,2,0,0);
  drawLanguage(ctx,index,time,resting,s,gpu);
  if(resting||time>=.58)transition=false;
  if(transition)wipe(ctx,old,time,LANGUAGES[index].tone);
 };
}
