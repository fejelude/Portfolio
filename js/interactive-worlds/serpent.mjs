import * as T from '../vendor/three-r160.1.mjs';
import {group,kit,lights,free,tau,clamp,ease} from '../sculpt.mjs';

const v=(...a)=>new T.Vector3(...a);
const sides=[-1,1];
const plum=0x7941bc,lilac=0xb47aef,pearl=0xffdfc1,berry=0xff89b5,ice=0x91faff;
const enamel=(color,metalness=.07,roughness=.34)=>new T.MeshStandardMaterial({color,roughness,metalness});
const glow=color=>new T.MeshBasicMaterial({color});
const pulse=(t,a,b)=>Math.exp(-(((t-a)/b)**2));

// Head to tail, in local space. The head leads, then a damped travelling wave passes down the spine.
export function pose(t,x,y,sleep,play){
 const knots=[[2.87,.64],[2.31,.21],[1.66,-.82],[.45,-1.13],[-.71,-.58],[-1.56,.93],[-2.59,1.27],[-3.61,.61],[-4.03,-.49],[-4.64,-.88],[-5.23,-.43],[-5.04,.19],[-4.65,.17]];
 return knots.map(([a,b],i)=>{
  const f=i/(knots.length-1),phase=t*1.73-7.6*f;
  const sway=(.14+.26*f)*Math.sin(phase)+.12*Math.cos(t*.9-f*5);
  const response=(1-f)**3;
  return v(a+response*x+.14*Math.sin(phase+.6)+sleep*.63*(f-.8),
   b*(1-.59*sleep)+sway*(1-.78*sleep)+response*(y-.41*sleep)+play*Math.sin(f*7+1)*.48,
   .36*Math.sin(f*9+t*.85)+.52*response);
 });
}

// A reusable ring mesh with a continuous local frame. Only its buffers change on each frame.
function sweep(root,material,n,m,radius){
 const geometry=new T.BufferGeometry(),idx=[],uv=[];
 const pos=new T.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3).setUsage(T.DynamicDrawUsage);
 const normal=pos.clone(),p=v(),d=v(),up=v(),side=v(),vector=v(),axis=v(0,0,1);
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  uv.push(i/n,j/m);
  const k=i*(m+1)+j;
  if(i&&j)idx.push(k-m-2,k,k-m-1,k,k-m-2,k-1);
 }
 geometry.setIndex(idx);geometry.setAttribute('position',pos);geometry.setAttribute('normal',normal);
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;root.add(mesh);
 const curve=new T.CatmullRomCurve3();
 return (points,onRing)=>{
  curve.points=points;
  for(let i=0;i<=n;i++){
   const f=i/n,r=radius(f);
   curve.getPoint(f,p);curve.getTangent(f,d);
   up.crossVectors(d,axis).normalize();side.crossVectors(up,d).normalize();
   onRing?.(i,p,d,up,r);
   for(let j=0;j<=m;j++){
    const a=j*tau/m,k=i*(m+1)+j;
    vector.copy(up).multiplyScalar(Math.cos(a)).addScaledVector(side,Math.sin(a));
    pos.setXYZ(k,p.x+r*vector.x,p.y+r*vector.y,p.z+r*vector.z);
    normal.setXYZ(k,vector.x,vector.y,vector.z);
   }
  }
  pos.needsUpdate=normal.needsUpdate=true;
 };
}
function scales(){
 const mat=enamel(0xffffff,.19,.39);
 mat.side=T.DoubleSide;
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 scaleUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n scaleUV=uv;');
  shader.fragmentShader='varying vec2 scaleUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 q=scaleUV*vec2(44.,16.);
   q.x+=.5*mod(floor(q.y),2.);
   float belly=smoothstep(.263,.3,scaleUV.y)*(1.-smoothstep(.7,.74,scaleUV.y));
   float wave=fract(q.x+.94*pow(fract(q.y)-.5,2.));
   float line=smoothstep(.79,.99,wave);
   vec3 amethyst=mix(vec3(.15,.035,.39),vec3(.55,.21,.86),.5+.5*cos(scaleUV.y*6.283));
   amethyst*=.82+.18*wave;
   amethyst+=vec3(.14,.11,.22)*line;
   float plate=smoothstep(.83,.99,fract(scaleUV.x*25.));
   diffuseColor.rgb=mix(amethyst,vec3(.99,.34,.57)*(.99-.32*plate),belly);
  `);
 };
 return mat;
}

function makeDragon(scene){
 const root=group(scene),head=group(root),{halo}=kit(root);
 const ball=new T.SphereGeometry(1,40,26),paints=new Map();
 function oval(g,color,x,y,z,w,h=w,d=w){
  if(!paints.has(color))paints.set(color,typeof color==='number'?enamel(color):color);
  const o=new T.Mesh(ball,paints.get(color));
  g.add(o);o.position.set(x,y,z);o.scale.set(w,h,d);return o;
 }
 function curl(g,ink,points,r){
  const draw=sweep(g,ink,24,10,u=>r*(1-u**1.35)+.004);
  draw(points.map(a=>v(...a)));
  return draw;
 }
 const eyeParts=[],feelers=[],earParts=[];
 const bone=enamel(pearl,.21),whisker=glow(ice),mane=enamel(0x9557da),tuft=enamel(0xe59be2),shine=glow(0xfffefb);
 const hide=sweep(root,scales(),120,28,f=>.023+(.471+.049*Math.sin(8*f))*(1-f**1.64));
 const crest=new T.InstancedMesh(new T.ConeGeometry(1,1,14),enamel(0xa0edff,.28),27);
 root.add(crest);crest.frustumCulled=false;
 const dummy=new T.Object3D(),vertical=v(0,1,0);
 oval(head,lilac,0,.06,0,1.17,1.01,1);
 oval(head,0xffbdd6,0,-.41,.32,1.01,.58,.78);
 const jaw=group(head,0,-.63,.8);
 oval(jaw,0xffbdd6,0,0,.33,.57,.236,.47);
 oval(jaw,0x5f244f,0,.1,.41,.5,.119,.42);
 oval(jaw,berry,0,.105,.65,.27,.094,.24);
 oval(head,0xe2a3f8,0,-.264,1.026,.702,.378,.526);
 const gem=oval(head,ice,0,.76,.718,.128,.212,.075);
 halo(head,0,.75,.81,.86,ice,.5);
 for(const s of sides){
  const ear=group(head,.81*s,.58,-.25);earParts.push(ear);
  curl(ear,mane,[[0,0,0],[.32*s,.33,-.1],[.66*s,.78,-.24]],.321);
  curl(ear,tuft,[[0,0,.184],[.31*s,.33,.055],[.51*s,.63,-.08]],.174);
  curl(head,bone,[[.49*s,.74,-.16],[.61*s,1.23,-.31],[.46*s,1.46,-.5],[.63*s,1.87,-.65]],.168);
  curl(head,bone,[[.61*s,1.19,-.3],[.89*s,1.42,-.48],[.91*s,1.63,-.61]],.091);
  for(let i=0;i<4;i++){
   const y=.34-i*.31;
   curl(head,i%2?tuft:mane,[[s*.85,y,-.17],[s*1.15,y-.18,-.38],[s*(1.64-i*.086),y+.16,-.91]],.28);
  }
  const eye=group(head,s*.612,.172,.78);
  eye.rotation.y=s*.36;
  oval(eye,0x251338,0,0,0,.357,.443,.203);
  const pupil=group(eye);
  oval(pupil,0x4ccef3,0,-.009,.103,.281,.36,.169);
  oval(pupil,0x30204e,0,.025,.183,.235,.307,.123);
  oval(pupil,0x100b27,0,.035,.249,.177,.267,.086);
  oval(pupil,shine,-.089,.139,.329,.075);
  oval(pupil,shine,.091,-.091,.326,.034);
  oval(pupil,whisker,.016,-.239,.232,.076,.032,.04);
  const lid=group(head,s*.62,.142,.98);
  curl(lid,enamel(0x37154a),[[-.25,0,0],[0,-.09,.037],[.29,.02,0]],.049);
  eyeParts.push({eye,pupil,lid});
  oval(head,berry,s*.809,-.29,.832,.203,.098,.069);
  oval(head,0x743989,s*.28,-.19,1.506,.064,.043,.04);
  for(let i=0;i<3;i++)oval(head,pearl,s*(.83+i*.087),.53-i*.087,.67-i*.105,.045-i*.006);
  feelers.push(sweep(head,whisker,34,9,u=>.035*(1-u*.88)));
 }
 for(let j=0;j<3;j++)curl(head,mane,[[(j-1)*.22,.81,.33],[.09,1.07+j*.05,.1],[.08,1.16+j*.09,-.51]],.186);
 const crown=group(head,0,1.19,.18);
 const circlet=new T.Mesh(new T.TorusGeometry(.482,.078,12,40),enamel(0xffbf46,.54));
 circlet.rotation.x=Math.PI/2;crown.add(circlet);
 for(let i=0;i<6;i++){
  const a=tau*i/6;
  oval(crown,0xffcc59,.46*Math.sin(a),.14,.46*Math.cos(a),.117,.25,.116);
  oval(crown,shine,.46*Math.sin(a),.38,.46*Math.cos(a),.055);
 }
 const snack=group(root);
 oval(snack,0xff4168,0,0,0,.227,.27,.226);
 for(let i=0;i<5;i++){
  const a=i*tau/5;
  oval(snack,0x72ee9d,.125*Math.sin(a),.228,.125*Math.cos(a),.09,.053,.18).rotation.y=a;
  oval(snack,pearl,.13*Math.cos(a),.13*Math.sin(a),.2,.021);
 }
 const particles=Array.from({length:30},(_,i)=>{
  const g=group(root),mat=i%2?shine:whisker;
  oval(g,mat,0,0,0,.019,.125,.021);oval(g,mat,0,0,0,.084,.019,.019);
  if(i%3===0)halo(g,0,0,0,.92,i%2?berry:ice,.54);
  return g;
 });
 const tail=halo(root,0,0,0,1.4,ice,.67);
 const ribbon=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:60},()=>v())),new T.LineBasicMaterial({color:0xd9a2ff,opacity:.45,transparent:true}));
 root.add(ribbon);ribbon.frustumCulled=false;
 const tailPath=ribbon.geometry.attributes.position;
 let filled=false;
 return (t,x,y,age,treats,sleep,play)=>{
  const bite=pulse(age,.69,.18),happy=pulse(age,1.1,.39);
  const points=pose(t,x*.58,y*.36-.59*bite+happy*.29,sleep,play);
  head.position.copy(points[0]);
  head.rotation.set(.12-y*.28+bite*.29,.42+.47*x-.32*bite,.07*Math.sin(t*1.79)+.18*happy-.31*sleep+.19*play);
  const blink=Math.max(pulse(t%4.68,1.77,.079),pulse(t%6.3,3.92,.084),sleep,happy);
  jaw.position.y=-.63-.267*pulse(age,.52,.16)-.063*happy*Math.abs(Math.sin(age*17));
  gem.scale.y=.204+.024*Math.sin(t*2.64);
  crown.visible=document.body.hasAttribute('data-complete');
  crown.position.y=1.22+.052*Math.sin(t*3);
  eyeParts.forEach(({eye,lid,pupil},i)=>{
   lid.visible=blink>.82;eye.visible=!lid.visible;eye.scale.y=Math.max(.04,1-blink);
   pupil.position.set(.078*x,.066*y-.045*bite,0);
   const s=sides[i];
   earParts[i].rotation.z=s*(.14*Math.sin(t*2.47+i)-.31*happy-.46*sleep);
   feelers[i]([v(.47*s,-.36,1.26),v(.89*s,-.47,1.36),v(1.44*s,-.81+.221*Math.sin(t*2.9),1.02),v(1.84*s,-.51+.24*Math.sin(t*2.9-1),.81)]);
  });
  snack.visible=age<.76;
  snack.position.copy(head.position).add(v(.45+1.01*(1-ease(age/.68)),-.57-3.36*(1-ease(age/.62))+.7*Math.sin(Math.PI*ease(age/.63)),1.57));
  snack.rotation.z=age*6;snack.scale.setScalar(1-ease((age-.58)/.18));
  hide(points,(i,p,d,up,r)=>{
   if(i<8||i>112||i%4)return;
   dummy.position.copy(p).addScaledVector(up,r*1.26);
   dummy.quaternion.setFromUnitVectors(vertical,up);dummy.rotateZ(.42);
   dummy.scale.set(r*.42,r*.94,r*.29);dummy.updateMatrix();crest.setMatrixAt((i-8)/4,dummy.matrix);
  });
  crest.instanceMatrix.needsUpdate=true;
  tail.position.copy(points.at(-1));
  if(!filled){for(let i=0;i<tailPath.count;i++)tailPath.setXYZ(i,...tail.position.toArray());filled=true}
  tailPath.array.copyWithin(3,0,-3);tailPath.setXYZ(0,...tail.position.toArray());tailPath.needsUpdate=true;
  for(let i=0;i<particles.length;i++){
   const g=particles[i],a=i*2.4+t*.4;
   if(i<17&&age<2.14&&treats){
    const f=ease((age-.66)/1.18),gold=treats%3===0;
    const u=tau*i/17;
    g.position.copy(head.position).add(v(gold?1.9*Math.sin(u)**3:Math.sin(a)*2, gold?1.64*Math.cos(u)-.59*Math.cos(2*u)-.24*Math.cos(3*u):Math.cos(a)*2,1.8).multiplyScalar(f));
    g.scale.setScalar(1.18*Math.sin(Math.PI*f));
   }else{
    g.position.set(Math.sin(i*31.9)*5+.33*Math.cos(a),Math.cos(i*5.1)*2.49+.31*Math.sin(a),-1);
    g.scale.setScalar(.46+.39*Math.sin(i*6.5+t*2.36));
   }
   g.rotation.z=t*.47+i;
  }
 };
}

// Reuse the same pose and feeding timeline on devices without a 3D context.
function inkDragon(ctx){
 return (t,x,y,age,treats,sleep,play)=>{
  const bite=pulse(age,.69,.18),happy=pulse(age,1.1,.39);
  const points=pose(t,x*.58,y*.36-.59*bite+happy*.29,sleep,play);
  const {width:w,height:h}=ctx.canvas;
  ctx.setTransform(w/12,0,0,-h/7,w/2,h/2);ctx.clearRect(-6,-3.5,12,7);
  const curve=new T.CatmullRomCurve3(points).getPoints(92);
  const oval=(x,y,a,b,c,angle=0)=>{
   ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,a,b,angle,0,tau);ctx.fill();
  };
  for(let i=curve.length-1;i>=0;i--){
   const p=curve[i],r=.045+.39*(1-i/curve.length)**.7;
   if(i%7===0)oval(p.x,p.y+r,r*.35,r*.69,'#a5e6fa',.46);
   oval(p.x,p.y,r,r,'#9856d3');oval(p.x,p.y-r*.49,r*.94,r*.47,'#ffa8da');
   if(i%4===1)oval(p.x,p.y+r*.45,r*.18,r*.14,'#d3a3ff');
  }
  const head=points[0];ctx.translate(head.x,head.y);
  for(const s of [-1,1]){
   oval(s*.53,.78,.13,.57,'#ffddaf',s*.36);
   oval(s*.84,.44,.18,.49,'#d184f9',s*.74);
  }
  oval(0,0,.94,.87,'#b67af4');
  for(const s of [-1,1]){
   const eye=Math.max(.05,1-sleep-happy-pulse(t%4,.1,.09));
   oval(s*.41,.14,.236,.31*eye,'#27143e');
   if(eye>.6)oval(s*.41+.06*x,.21+.07*y,.09,.1,'#ecfcff');
   oval(s*.62,-.23,.16,.089,'#ff90ba');
  }
  oval(.09,-.42,.57,.21+.21*bite,'#602767');oval(.09,-.31,.59,.25,'#ffb5e7');
  for(const s of [-1,1])oval(.09+.17*s,-.27,.042,.057,'#823a91');
  if(age<.8)oval(.27,-.64-2*(1-ease(age/.69)),.21,.21,'#ff9b65');
  if(treats&&age<2.12)for(let i=0;i<9;i++)oval(1.45*Math.cos(i*.7),1.3*Math.sin(i*.7),.05,.098,'#ffdc8c',t+i);
  if(document.body.hasAttribute('data-complete')){
   ctx.fillStyle='#ffdc8c';ctx.fill(new Path2D('M-.36 .81L-.5 1.35L-.19 1.09L0 1.53L.19 1.09L.5 1.35L.36 .81Z'));
  }
 };
}

export function mountSerpent(canvas){
 const host=canvas.parentElement,button=document.createElement('button');
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,3.5,-3.5,.1,70);
 camera.position.set(0,0,18);
 const context=canvas.getContext("webgl2",{alpha:true,antialias:true,preserveDrawingBuffer:true});
 const renderer=context?new T.WebGLRenderer({canvas,context,alpha:true}):null;
 const {sun,rim,ambient}=lights(scene);
 sun.intensity=2.65;sun.position.set(-5,9,7);
 rim.intensity=3.8;rim.color.setHex(0x72d9ff);ambient.intensity=1.65;
 const blush=new T.PointLight(0xff81bc,22,12);blush.position.set(1,-2,3);scene.add(blush);
 const update=renderer?makeDragon(scene):inkDragon(canvas.getContext("2d"));
 let running=false,frame=0,last=0,t=0,age=10,aimX=0,aimY=0,x=0,y=0,vx=0,vy=0,treats=0,touched=0,pet=-5,idleAt=6,idle=0;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 function draw(dt){
  const w=Math.max(360,Math.min(1280,Math.round(host.clientWidth*Math.min(2,devicePixelRatio||1))));
  if(canvas.width!==w){
   if(renderer)renderer.setSize(w,Math.round(w*7/12),false);
   else {canvas.width=w;canvas.height=Math.round(w*7/12)}
  }
  t+=dt;age+=dt;
  if(t>idleAt){idle=1+Math.floor(Math.random()*3);idleAt=t+7+Math.random()*6}
  const sleep=idle===1&&t-touched>5?pulse(t,idleAt-4,1.74):0;
  const play=pulse(t,pet+.31,.29)+(idle===2?pulse(t,idleAt-5,.8):0);
  vx=(vx+((aimX-.48*play)-x)*dt*80)*Math.exp(-dt*13);
  vy=(vy+(aimY-y)*dt*80)*Math.exp(-dt*13);
  x+=vx*dt;y+=vy*dt;
  update(t,x,y,age,treats,sleep,play);
  renderer?.render(scene,camera);
  canvas.hidden=false;
 }
 function tick(now){
  frame=requestAnimationFrame(tick);
  if(last&&now-last<31)return;
  draw(last?Math.min(.044,(now-last)*.001):0);last=now;
 }
 button.type='button';button.className='iw-feed';button.textContent='Give a snack ♡';
 host.removeAttribute('aria-hidden');host.append(button);
 host.addEventListener('pointermove',e=>{
  const r=host.getBoundingClientRect();touched=t;
  aimX=clamp(((e.clientX-r.left)/r.width-.7)*2.4,-1,1);
  aimY=clamp((.37-(e.clientY-r.top)/r.height)*2.6,-1,1);
 });
 host.addEventListener('pointerleave',()=>{aimX=aimY=0});
 canvas.addEventListener('click',()=>{pet=t;touched=t;if(!running){pet=t-.31;draw(0)}});
 button.addEventListener('click',()=>{
  treats++;age=running?0:1.04;touched=t;idle=0;
  button.textContent=treats%3?'Again? ♡':'hehe :3';
  if(!running)draw(0);
 });
 const resize=new ResizeObserver(()=>{if(!running)draw(0)});resize.observe(host);
 const badges=new MutationObserver(()=>{if(!running)draw(0)});
 badges.observe(document.body,{attributes:true,attributeFilter:['data-complete']});
 addEventListener('pagehide',e=>{
  if(e.persisted)return;
  cancelAnimationFrame(frame);resize.disconnect();badges.disconnect();free(scene);renderer?.dispose();
 });
 draw(0);
 return active=>{
  running=active&&!motion.matches;
  if(running&&!frame)frame=requestAnimationFrame(tick);
  if(!running&&frame){cancelAnimationFrame(frame);frame=last=0;draw(0)}
 };
}
