import * as T from './vendor/three-r160.1.mjs';
import {kit,free,lights,group,tau,ease} from './sculpt.mjs';

const sides=[-1,1],mint=0x8feeff,night=0x231942,iris=0x955ffc,rose=0xff9aca,cream=0xffeedf;
function sculpt(type){
 const scene=new T.Scene(),rig=group(scene),{box:B,orb:O,cone:C,line:L,drum:D,ring:R,halo,finish}=kit(scene,false,2);
 const light=lights(scene);light.sun.intensity=2.8;light.rim.color.setHex(mint);
 const pulses=[];
 if(type==='web'){
  for(let j=0;j<3;j++){
   const page=group(rig,(j-1)*1.11,0,.64-Math.abs(j-1)*.72);
   page.rotation.y=(1-j)*.54;
   B(page,0,0,0,1.96,2.34,.22,night,'metal');
   B(page,0,.85,.13,1.84,.46,.052,[iris,rose,mint][j]);
   for(let i=0;i<3;i++)O(page,-.68+.18*i,.84,.17,.047,cream,.047,.047,'shine');
   B(page,0,.2,.13,1.64,.51,.068,0x554da5);
   for(let i=0;i<3;i++)B(page,-.1*i,-.24-i*.244,.14,1.52-i*.2,.066,.076,i%2?rose:mint,'shine');
   pulses.push(t=>page.position.y=.13*Math.sin(t*2+j));
  }
 }else if(type==='game'){
  for(const s of sides){
   O(rig,s*.95,-.14,0,.58,iris,1.01,.61); // body and palm grips
   for(let i=0;i<2;i++)B(rig,s*.82,-.01,.61,i?.19:.65,i?.65:.19,.13,night,'metal');
  }
  O(rig,0,.21,0,1.54,iris,.74,.62);
  for(let i=0;i<4;i++)O(rig,.88+.246*Math.sin(i*1.57),.09+.246*Math.cos(i*1.57),.694,.139,[rose,mint,cream,0xffb44c][i]);
  for(const s of sides)D(rig,.37*s,-.31,.52,.206,.3,night,'',Math.PI/2);
  R(rig,0,1.29,0,.31,mint,0);
 }else if(type==='model'){
  const metal=new T.MeshStandardMaterial({color:0x83bdff,metalness:.31,roughness:.23});
  const knot=new T.Mesh(new T.TorusKnotGeometry(.86,.29,160,24,2,3),metal);rig.add(knot);
  const cage=new T.LineSegments(new T.EdgesGeometry(new T.IcosahedronGeometry(1.76,0)),new T.LineBasicMaterial({color:0xcaa5ff}));
  rig.add(cage);pulses.push(t=>{knot.rotation.x=t*.63;cage.rotation.y=-t*.45});
 }else{
  const faces=[],hands=[],forms=Array.from({length:6},()=>group(rig));
  const wizard=type==='wizard';
  const hair=0x39234e;
  // Headset, swept hair, embroidered hood, and a tiny laptop.
  O(rig,0,.41,-.096,1.095,hair,1.04,.98);
  O(rig,0,.296,.08,.968,0xffbfab,.871,.976);
  O(rig,0,-.88,0,.768,iris,.72,.62);
  for(let j=0;j<7;j++){
   const x=j*.26-.79;
   O(rig,x,.97+.13*Math.sin(j*2),.658-.3*x*x,.29,hair,.31+(j===0||j===6?.31:.03),.288,'',.14,-.24,-.35);
  }
  for(const s of sides){
   const eye=group(rig,s*.382,.284,1.002);faces.push(eye);
   O(eye,0,0,0,.116,night,.177,.067);O(eye,-.027,.065,.049,.039,cream,.039,.039,'shine');
   O(rig,.563*s,.046,.888,.137,rose,.062,.07);
   O(rig,s*1.02,.313,-.02,.234,iris,.429,.48);
   D(rig,s*1.232,.31,0,.29,.08,mint,'metal',0,0,Math.PI/2);
   B(rig,s*.22,-.78,.64,.043,.48,.05,cream);
   const hand=group(rig,.61*s,-.69,.018);hands.push(hand);
   O(hand,.24*s,-.12,.19,.286,iris,.422,.35);
   O(hand,.29*s,-.25,.461,.202,0xffbbaa);
   // Accessories swap at the midpoint of a turn.
   C(forms[1],s*.68,1.35,-.05,.428,.891,night,'',0,0,-s*.27);
   C(forms[1],s*.68,1.36,.119,.304,.613,rose,'',0,0,-s*.27);
   L(forms[2],[s*.54,1.19,0],[s*.77,1.69,0],.085,0xa3b5d2);
   O(forms[2],s*.77,1.69,0,.162,mint,.162,.162,'shine');
   C(forms[3],s*.64,1.36,0,.269,.94,cream,'',-.34,0,-s*.24);
   for(let j=0;j<3;j++)O(forms[3],s*1.029,.48-j*.35,-.12,.67,0xa464c9,.159,.34,'',0,0,s*.49);
   D(forms[5],s*1.16,.324,0,.51,.355,cream,'metal',0,0,Math.PI/2);
   O(forms[5],s*.69,1.08,0,.65,cream,.6,.81);
  }
  O(rig,0,.032,1.037,.087,night,.049,.033);
  R(rig,0,.39,.01,1.084,0xc093ff,0);
  B(forms[0],0,-1.09,1.04,1.83,1.01,.176,night,'metal',.14);
  B(forms[0],0,-1.57,.65,2.11,.115,1.13,0x76719d,'metal');
  O(forms[0],0,-1.04,1.162,.124,mint,.124,.056,'shine');
  B(forms[4],0,-.94,1,2.05,1.31,.34,iris);B(forms[4],0,-.94,1.19,1.82,1.094,.1,night);
  for(let i=0;i<3;i++)B(forms[4],-.15*i,-.69-i*.26,1.254,1.38-.3*i,.079,.028,i===1?rose:mint,'shine');
  O(forms[5],0,1.38,0,.89,cream,.46,.76);
  if(wizard){
   const hat=group(rig,0,1.176,0);hat.rotation.z=.14;
   O(hat,0,0,0,1.44,iris,.18,1.35);
   C(hat,0,.57,0,.967,1.62,0x5535a5);D(hat,0,.221,0,.866,.18,0xf9b660,'metal');
   O(hat,-.04,1.452,0,.16,0xffce64,.16,.16,'shine');
   L(rig,[1,-.93,.49],[1.73,.76,.61],.097,0xffc788,'metal');
   for(let j=0;j<4;j++)B(rig,1.75,.8,.63,.091,.79,.097,cream,'shine',0,0,j*tau/8);
   halo(rig,1.75,.8,.63,1.99,rose);rig.scale.setScalar(.79);rig.position.y=-.33;
  }
  pulses.push((t,p)=>{
   const step=type==='passenger'?Number(p.parent.dataset.passengerRow||0)+1:t/4.8+p.count;
   forms.forEach((g,i)=>g.visible=!wizard&&Math.floor(step)%6===i);
   for(const g of faces)g.scale.y=1-.969*Math.exp(-(((t%3.32-2.42)/.071)**2));
   const gesture=Number(p.parent.dataset.passengerCel||0);
   const wave=gesture>=2&&gesture<=4?1:p.wave;
   if(type==='passenger')rig.rotation.y+=Math.max(0,gesture-4)*tau/4;
   hands[1].rotation.z=wave*(1.63+.41*Math.sin(t*16));
   if(!wizard)rig.rotation.y+=tau*ease(((step%1)-.413)/.174);
   rig.position.y=(wizard?-.33:0)+.085*Math.sin(t*2.17)+wave*.138;
  });
 }
 for(let j=0;j<3;j++){
  const spark=group(scene,j===1?1.43:-1.45,1.23-j*.86,.047);
  O(spark,0,0,0,.18,j?mint:rose,.043,.043,'shine');O(spark,0,0,0,.041,j?mint:rose,.209,.043,'shine');
  pulses.push(t=>spark.scale.setScalar(.69+.31*Math.cos(j*1.73+t*3.73)));
 }
 finish();
 return {scene,draw(t,p){
  rig.rotation.set(.076-.16*p.y,.27*Math.sin(t*.96)+.61*p.x,.064*Math.sin(t*1.83));
  for(const f of pulses)f(t,p);
 }};
}

export function portraits(hosts){
 const gpu=new T.WebGLRenderer({antialias:true,alpha:true});
 gpu.setSize(256,256,false);
 const camera=new T.OrthographicCamera(-2,2,2,-2,.1,18);
 camera.position.set(0,0,8);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),state=new Map();
 let frame,timer,off=false;
 function wake(){
  clearTimeout(timer);
  if(!off&&!document.hidden&&!frame)frame=requestAnimationFrame(tick);
 }
 function tick(now){
  frame=0;if(off||document.hidden)return;
  let active=false;
  for(const [host,p] of state){
   if(!p.visible)continue;
   active=true;
   if(reduced.matches&&!p.dirty)continue;
   p.dirty=false;
   const dt=Math.min(.09,(now-p.last)/1000);p.last=now;
   if(!reduced.matches){p.t+=dt;p.wave=Math.max(0,p.wave-dt*.85);p.x+=(p.u-p.x)*.23;p.y+=(p.v-p.y)*.23}
   p.model??=sculpt(host.dataset.figure);p.model.draw(p.t,p);
   gpu.render(p.model.scene,camera);
   p.ctx.clearRect(0,0,256,256);p.ctx.drawImage(gpu.domElement,0,0);
   if(!p.ctx.canvas.isConnected)host.replaceChildren(p.ctx.canvas);
  }
  if(active&&!reduced.matches)timer=setTimeout(wake,42);
 }
 const watch=new IntersectionObserver(entries=>{
  for(const e of entries){const p=state.get(e.target);p.visible=e.isIntersecting;p.dirty=true}
  wake();
 });
 for(const host of hosts){
  const c=document.createElement('canvas');c.width=c.height=256;
  const p={parent:host.parentElement,ctx:c.getContext('2d'),last:0,t:0,x:0,y:0,u:0,v:0,count:0,wave:0};
  state.set(host,p);watch.observe(host);
  host.addEventListener('pointermove',e=>{
   const r=host.getBoundingClientRect();p.u=(e.clientX-r.left)/r.width-.5;p.v=(e.clientY-r.top)/r.height-.5;
  });
  host.addEventListener('pointerleave',()=>{p.u=p.v=0});
  host.addEventListener('click',()=>{p.count++;p.wave=1;p.dirty=true;wake()});
 }
 addEventListener('pagehide',e=>{
  off=true;clearTimeout(timer);cancelAnimationFrame(frame);frame=0;
  if(!e.persisted){watch.disconnect();for(const p of state.values())if(p.model)free(p.model.scene);gpu.dispose()}
 });
 addEventListener('pageshow',()=>{off=false;wake()});
 document.addEventListener('visibilitychange',wake);reduced.addEventListener('change',wake);
}
