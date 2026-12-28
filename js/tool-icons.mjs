import * as T from './vendor/three-r160.1.mjs';
import {group,kit,lights,tau,free} from './sculpt.mjs';

function model(id){
 const scene=new T.Scene(),rig=group(scene),arm=group(rig),{box,orb,drum,ring,line,halo,finish}=kit(scene,false,3);
 const {sun,rim}=lights(scene);
 sun.position.set(3,6,5);rim.color.setHex(0xcba2ff);rim.intensity=4.6;
 const ice=0xfff4ec,navy=0x262045,gold=0xffba77,rose=0xff7cc5,mint=0x4ef3df;
 const surface=(path,color,z,depth=.22)=>{
  const geo=new T.ExtrudeGeometry(path,{depth,bevelThickness:.055,bevelSize:.048,bevelSegments:5,curveSegments:32});
  const m=new T.Mesh(geo,new T.MeshPhysicalMaterial({color,roughness:.23,metalness:.19,clearcoat:.65}));
  m.position.z=z;rig.add(m);return m;
 };
 const round=(w,h,r)=>{
  const s=new T.Shape();s.moveTo(-w+r,-h);s.lineTo(w-r,-h);s.quadraticCurveTo(w,-h,w,-h+r);s.lineTo(w,h-r);s.quadraticCurveTo(w,h,w-r,h);s.lineTo(-w+r,h);s.quadraticCurveTo(-w,h,-w,h-r);s.lineTo(-w,-h+r);s.quadraticCurveTo(-w,-h,-w+r,-h);return s;
 };
 const play=(z,color)=>{
  const s=new T.Shape();s.moveTo(-.25,.39);s.lineTo(.42,0);s.lineTo(-.25,-.39);s.closePath();surface(s,color,z,.09);
 };
 let move=t=>arm.rotation.z=.22*Math.sin(t*1.32);
 if(id==='chess'){
  // Outline of a carved knight with a split, fin-like mane.
  const horse=new T.Shape();horse.moveTo(-.77,-.86);horse.bezierCurveTo(-.78,.29,-.25,.35,.1,.52);
  horse.lineTo(-.07,.98);horse.lineTo(.38,.77);horse.lineTo(.51,1.12);horse.lineTo(.63,.61);
  horse.lineTo(1.06,.06);horse.quadraticCurveTo(1.11,-.27,.82,-.25);
  horse.lineTo(.39,-.04);horse.bezierCurveTo(-.04,-.38,.65,-.53,.67,-.86);horse.closePath();
  surface(horse,0xd4b7ff,-.24,.48);
  for(let j=0;j<5;j++){
   const y=.55-j*.245;
   const fin=new T.Shape();fin.moveTo(-.05-j*.14,y+.18);fin.lineTo(-.69-j*.11,y-.08);fin.lineTo(-.44-j*.1,y-.19);fin.closePath();
   surface(fin,j%2?0xaa75f2:0x7754cd,-.1);
  }
  for(const d of [-1,1]){
   orb(rig,.49,.38,d*.29,.091,navy);orb(rig,.51,.414,d*.36,.033,ice);
   orb(rig,.943,-.054,d*.28,.034,navy);
  }
  for(const [i,y] of [-.85,-1,-1.14].entries())drum(rig,0,y,0,.8+.072*i,.14,i===1?gold:0x7445c3,'metal');
  ring(arm,0,.09,-.71,1.24,gold,0);orb(arm,0,1.33,-.71,.091,ice);
 }else if(id==='youtube'){
  surface(round(1.3,.9,.39),0xe92d56,-.36,.58);play(.31,ice);
  for(let j=0;j<9;j++)box(arm,-1.04+j*.26,-1.09,.06,.13,.1+j%3*.126,.12,j%2?rose:ice,'shine');
  move=t=>arm.children.forEach(c=>c.scale.y=1+.18*Math.cos(3*t));
 }else if(id==='tiktok'){
  const note=new T.Shape();note.moveTo(-.07,-.25);note.lineTo(-.07,1.09);note.lineTo(.4,1.09);
  note.quadraticCurveTo(.51,.52,1.04,.44);note.lineTo(1.04,-.03);note.quadraticCurveTo(.58,.01,.4,.22);
  note.lineTo(.4,-.56);note.bezierCurveTo(.3,-1.52,-1.18,-1.42,-1.11,-.46);
  note.quadraticCurveTo(-1.03,.17,-.3,.21);note.lineTo(-.3,-.28);
  note.bezierCurveTo(-.85,-.33,-.69,-.97,-.23,-.73);note.quadraticCurveTo(-.07,-.66,-.07,-.25);
  surface(note,0xff3267,-.36).position.x=.14;surface(note,mint,-.13).position.x=-.14;surface(note,ice,.1);
  for(const s of [-1,1])ring(arm,0,-.12,-.4,1.41,s===1?mint:rose,1.26,.11,s*.39);
 }else{
  const story=id==='stories';
  surface(round(1.07,1.07,.53),story?0xb84fc5:0xfb6567,-.41,.6);
  const lens=group(rig);
  for(const [i,c] of [ice,navy,0x7954ae,0x332358].entries())drum(lens,0,0,.28+i*.094,.66-i*.089,.137,c,'metal',Math.PI/2);
  orb(lens,-.13,.16,.643,.118,0xcbb3ff,.074,.035,'shine');
  orb(rig,.71,.71,.267,.129,gold);
  if(story){
   for(let j=0;j<4;j++){
    const arc=new T.Mesh(new T.TorusGeometry(1.39,.044,12,38,1.4),new T.MeshBasicMaterial({color:[rose,gold,ice,0x8e80fc][j]}));
    arm.add(arc);arc.rotation.z=j*tau/4;
   }
   move=t=>{arm.rotation.z=t*.43;lens.scale.setScalar(.96+.08*Math.sin(2*t))};
  }else{
   play(.71,ice);box(arm,0,.85,.34,1.16,.12,.125,navy);
   for(let j=0;j<4;j++)line(arm,[-.5+.28*j,.79,.424],[-.35+.28*j,.92,.424],.072,ice);
  }
 }
 halo(scene,0,0,-1.7,4.4,0xc686ff,.25);finish();
 return {scene,rig,move};
}
export function icons(){
 const gpu=new T.WebGLRenderer({alpha:true,antialias:true});
 gpu.setSize(384,320,false);
 const camera=new T.OrthographicCamera(-2.06,2.06,1.72,-1.72,.1,24);camera.position.z=8;
 const still=matchMedia('(prefers-reduced-motion: reduce)'),items=new Map();
 let timer,raf,closed=false;
 function wake(){clearTimeout(timer);if(!raf&&!closed&&!document.hidden)raf=requestAnimationFrame(draw)}
 function draw(now){
  raf=0;let live=false;
  for(const [host,p] of items){
   if(!p.visible||!host.clientHeight)continue;
   live=true;
   if(still.matches&&!p.dirty)continue;
   if(!p.dirty&&now-p.last<(p.hot?32:92))continue;
   p.dirty=false;p.last=now;
   p.model??=model(host.dataset.icon);
   const {scene,rig,move}=p.model,t=still.matches?0:now*.001+p.phase;
   rig.rotation.y+=((-.36+.21*Math.sin(t)+p.x)-rig.rotation.y)*.26;
   rig.rotation.x=.11+.077*Math.sin(t*1.17)+p.y;
   rig.position.y=.062*Math.sin(t*1.77);
   move(t);gpu.render(scene,camera);
   p.ctx.clearRect(0,0,384,320);p.ctx.drawImage(gpu.domElement,0,0);
   if(!p.ctx.canvas.isConnected)host.replaceChildren(p.ctx.canvas);
  }
  if(live&&!still.matches)timer=setTimeout(wake,30);
 }
 const observer=new IntersectionObserver(es=>{for(const e of es){const p=items.get(e.target);p.visible=e.isIntersecting;p.dirty=true}wake()});
 for(const host of document.querySelectorAll('[data-icon]')){
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=320;
  const p={ctx:canvas.getContext('2d'),phase:items.size*1.6,x:0,y:0};
  items.set(host,p);observer.observe(host);
  const tile=host.parentElement;
  tile.onpointermove=e=>{
   if(still.matches)return;
   const b=tile.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
   tile.style.setProperty('--x',100*x+'%');tile.style.setProperty('--y',100*y+'%');
   p.hot=true;p.x=(x-.5)*1.84;p.y=(y-.5)*.81;
  };
  tile.onpointerleave=()=>{p.hot=false;p.x=p.y=0};
 }
 document.addEventListener('visibilitychange',wake);still.addEventListener('change',wake);
 window.addEventListener('pageshow',wake);
 window.addEventListener('pagehide',e=>{
  clearTimeout(timer);cancelAnimationFrame(raf);raf=0;
  if(!e.persisted){closed=true;observer.disconnect();for(const p of items.values())if(p.model)free(p.model.scene);gpu.dispose()}
 });
}
