import * as T from './vendor/three-r160.1.mjs';
import {STUDIES,clamp,random,step,segmentOffset,canAnimate,pixelRatio} from './render-study-model.mjs';
const doc=document,root=doc.querySelector('[data-study]');
if(root)mount(root);
function mount(root){
 const id=root.dataset.study,p=STUDIES[id],canvas=root.querySelector('canvas'),stage=root.querySelector('[data-study-stage]'),status=root.querySelector('[data-study-status]'),start=root.querySelector('[data-study-start]'),pause=root.querySelector('[data-study-pause]'),mode=root.querySelector('[data-study-mode]'),aerial=root.querySelector('[data-study-aerial]'),readout=root.querySelector('[data-study-readout]'),motion=matchMedia('(prefers-reduced-motion: reduce)'),life=new AbortController(),{signal}=life;
 if(!p)return;
 let renderer,scene,cam,frame=0,last=0,paused=false,suspended=false,lost=false,consent=false,booted=false,disposed=false,quality=1,average=16.7,time=0,observer,car,rain,rainPositions,lights=[],segments=[],materials=[],textures=[],geometries=[],state={speed:0,travel:0,lane:0,height:p.eye};
 const input={auto:true,aerial:false,forward:false,back:false,left:0,right:0},held=new Map(),keys=new Set();
 const on=(el,e,fn,opts)=>el?.addEventListener(e,fn,{...opts,signal});
 const controls=root.querySelector('[data-study-controls]');
 const allowed=()=>!disposed&&booted&&canAnimate({hidden:doc.hidden,paused,reduced:motion.matches,consent,suspended,lost});
 const setStatus=t=>{status.textContent=t;};
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;}
 function sync(){if(allowed()){if(!frame){last=0;frame=requestAnimationFrame(tick);}}else stop();pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'Resume':'Pause';}
 function release(){keys.clear();held.clear();updateInput();}
 function updateInput(){const has=k=>keys.has(k)||[...held.values()].includes(k);input.left=Number(has('left'));input.right=Number(has('right'));input.forward=has('forward');input.back=has('back');}
 const map={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back'};
 on(window,'keydown',e=>{if(!allowed()||e.altKey||e.ctrlKey||e.metaKey||!stage.contains(e.target)||e.target.closest?.('button,a,input'))return;const k=map[e.code];if(k){e.preventDefault();keys.add(k);updateInput();}});
 on(window,'keyup',e=>{if(map[e.code]){keys.delete(map[e.code]);updateInput();}});
 for(const b of root.querySelectorAll('[data-study-input]')){
  const k=b.dataset.studyInput;
  on(b,'pointerdown',e=>{if(!allowed())return;held.set(e.pointerId,k);b.setPointerCapture(e.pointerId);updateInput();});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])on(b,event,e=>{held.delete(e.pointerId);updateInput();});
  on(b,'keydown',e=>{if(allowed()&&(e.key===' '||e.key==='Enter')){e.preventDefault();keys.add(k);updateInput();}});
  on(b,'keyup',e=>{if(e.key===' '||e.key==='Enter'){keys.delete(k);updateInput();}});
  on(b,'blur',()=>{keys.delete(k);updateInput();});
 }
 on(stage,'blur',release);on(canvas,'pointerdown',()=>stage.focus({preventScroll:true}));
 on(window,'blur',release);on(doc,'visibilitychange',()=>{release();sync();});
 on(motion,'change',()=>{consent=false;paused=motion.matches;release();sync();if(booted&&!lost){status.hidden=!paused;if(paused)setStatus('Motion is paused. Resume when you want.');}});
 on(start,'click',()=>{consent=true;paused=false;boot();sync();});
 on(pause,'click',()=>{paused=!paused;release();if(!paused){consent=true;status.hidden=true;}sync();});
 on(mode,'click',()=>{input.auto=!input.auto;mode.textContent=input.auto?'Autopilot':'Manual';mode.setAttribute('aria-pressed',String(!input.auto));release();});
 on(aerial,'click',()=>{input.aerial=!input.aerial;aerial.textContent=input.aerial?'Street view':'Aerial view';aerial.setAttribute('aria-pressed',String(input.aerial));});
 on(window,'pagehide',e=>{suspended=true;release();sync();if(!e.persisted)dispose();});
 on(window,'pageshow',()=>{suspended=false;sync();});
 on(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;stop();stage.removeAttribute('data-study-live');root.removeAttribute('data-study-ready');controls.hidden=true;release();setStatus('Graphics context lost. Reload to try again.');status.hidden=false;});
 function material(color,emissive=false){const m=emissive?new T.MeshBasicMaterial({color}):new T.MeshLambertMaterial({color});materials.push(m);return m;}
 function box(g,mat,x,y,z,w,h,d,parent){const mesh=new T.Mesh(g,mat);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;}
 function makeSigns(){
  const labels=id==='synthcity'?['NIGHT','SYNC','24 H','MOTOR','DRIFT','FM 88']:['未来','光','夜市','駅','07','ラーメン'];
  return labels.map((word,i)=>{const c=doc.createElement('canvas');c.width=128;c.height=64;const a=c.getContext('2d');a.fillStyle='#132630';a.fillRect(0,0,128,64);a.strokeStyle=i%2?'#ffb96b':'#6be0e1';a.lineWidth=4;a.strokeRect(3,3,122,58);a.fillStyle=i%2?'#ffe1a6':'#b1ffff';a.font='bold 23px monospace';a.textAlign='center';a.textBaseline='middle';a.fillText(word,64,32,115);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.NearestFilter;tex.minFilter=T.LinearFilter;textures.push(tex);const m=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});materials.push(m);return m;});
 }
 function populate(){
  const cube=new T.BoxGeometry(1,1,1),plane=new T.PlaneGeometry(1,1);geometries.push(cube,plane);
  const district=id==='neo-kaido',dark=material(0x142a35),road=material(district?0x293637:0x182b3a),sidewalk=material(district?0x4b4940:0x30464c),carBody=material(0x455d69),glass=material(0x54848b),cyan=material(p.neon,true),warm=material(p.warm,true),line=material(0x99b4b4,true);
  const signs=makeSigns(),dummy=new T.Object3D();
  const buildColors=(district?[0x423c35,0x394749,0x25383a,0x51483c,0x343b45,0x435253]:[0x273f4a,0x344b52,0x1d303c,0x34404a,0x263c46,0x435253]).map(c=>new T.Color(c));
  const windowColors=[0x436971,0x2f4d59,0xe4a75b,0x83d2d6,0x162b36].map(c=>new T.Color(c));
  function batch(list,mat,parent){if(!list.length)return;const mesh=new T.InstancedMesh(cube,mat,list.length);for(let i=0;i<list.length;i++){const q=list[i];dummy.position.set(...q.pos);dummy.scale.set(...q.size);dummy.rotation.set(0,0,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(q.color)mesh.setColorAt(i,q.color);}mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();parent.add(mesh);}
  const buildingsMat=material(0xffffff),windowMat=material(0xffffff,true),reflectionMat=material(0xffffff,true);reflectionMat.transparent=true;reflectionMat.opacity=.18;reflectionMat.depthWrite=false;
  for(let n=0;n<p.depth;n++){
   const group=new T.Group(),rng=random(p.seed+n*97),blocks=[],windows=[],trim=[],glow=[],reflections=[];
   const add=(arr,x,y,z,w,h,d,color)=>arr.push({pos:[x,y,z],size:[w,h,d],color});
   box(cube,road,0,-.18,-p.spacing/2,p.road,.28,p.spacing,group);
   for(const side of [-1,1]){
    box(cube,sidewalk,side*(p.road/2+1.4),.04,-p.spacing/2,2.8,.22,p.spacing,group);
    for(let k=0;k<3;k++){
     const z=-p.spacing*(k+.5)/3,width=9+rng()*11,depth=p.spacing/3-2,h=(id==='synthcity'?15:11)+rng()*(id==='synthcity'?31:24),x=side*(p.road/2+3+width/2);
     add(blocks,x,h/2,z,width,h,depth,buildColors[Math.floor(rng()*buildColors.length)]);
     add(trim,x,h+.2,z,width+.3,.4,depth+.3);
     add(blocks,x+side*width*.09,h+2,z,width*.62,4,depth*.72,buildColors[k%buildColors.length]);
     const face=x-side*width/2,rows=Math.floor(h/3.5),cols=Math.floor(depth/2.6);
     if(!district){const towerH=h+11+rng()*23;add(blocks,x+side*(width*.72+7),towerH/2,z,width*.88,towerH,depth*.82,buildColors[(k+2)%buildColors.length]);add(glow,x+side*(width*.72+7),towerH+.25,z,width*.65,.19,.22,new T.Color(p.neon));}
     else{for(let j=0;j<3;j++){const zz=z+(j-1)*depth*.23;add(trim,face-side*.32,2.05,zz,.38,3.9,.18);add(glow,face-side*.27,2.4,zz+.48,.16,1.55,.08,new T.Color(j%2?p.neon:p.warm));}add(trim,face-side*.85,3.7,z,1.8,.21,depth*.78);add(glow,face-side*1.71,3.59,z,.09,.09,depth*.73,new T.Color(p.warm));}
     for(let r=0;r<rows;r++){const y=2.7+r*3.5;for(let j=0;j<cols;j++){if(rng()<.23)continue;const zz=z-depth/2+1.4+j*2.6;add(windows,face-side*.08,y,zz,.13,1.35,1.2,windowColors[Math.floor(rng()*windowColors.length)]);}
      if(r%3===1)add(trim,face-side*.17,y-1.4,z,.55,.22,depth);
      if(id==='neo-kaido'&&r%3===2)add(trim,face-side*.55,y-1.2,z,.95,.18,depth*.83);
     }
     // storefront, awning, roof antenna and blade sign; all constructed geometry.
     add(trim,face-side*.45,3.2,z,1,.35,depth*.85);
     add(glow,face-side*.65,3.05,z,.16,.12,depth*.78,new T.Color(k%2?p.neon:p.warm));
     if(id==='neo-kaido'){add(blocks,face-side*.13,1.6,z,.22,2.8,depth*.73,new T.Color(0x6c624f));add(trim,face-side*.45,1.4,z+.7,.65,.8,1.3);}
     add(trim,x,h+4.7,z,.12,5,.12);add(glow,x,h+7.15,z,.24,.2,.24,new T.Color(p.warm));
     const sign=new T.Mesh(plane,signs[(n+k+(side>0?2:0))%signs.length]);sign.scale.set(id==='neo-kaido'?4:5.6,2.4,1);sign.rotation.y=-side*Math.PI/2;sign.position.set(face-side*.2,district?5.6+(k%2)*2.5:6.7+(k%2)*3.8,z);group.add(sign);
     if(district&&k%2===0){const blade=new T.Mesh(plane,signs[(n+k+3)%signs.length]);blade.scale.set(2.3,3.8,1);blade.position.set(face-side*1.45,8.3,z+depth*.3);group.add(blade);add(trim,face-side*.72,10.3,z+depth*.3,1.55,.13,.13);add(glow,face-side*1.45,6.34,z+depth*.3,2.25,.10,.12,new T.Color(p.warm));}
     add(glow,face-side*.24,6.9+(k%2)*3,z,.3,.09,3.9,new T.Color(k%2?p.neon:p.warm));
     add(reflections,side*(p.road/2-1.3),.016,z,1.6,.025,depth*.48,new T.Color(k%2?p.neon:p.warm));
     add(reflections,side*(p.road/2-2.8),.016,z+2,.6,.025,depth*.3,new T.Color(k%2?p.neon:p.warm));
    }
    for(let k=0;k<3;k++){let z=-p.spacing*(k+.2)/3;add(trim,side*(p.road/2+.4),2.6,z,.16,5.2,.16);add(glow,side*(p.road/2-.15),5.1,z,1.2,.15,.3,new T.Color(k%2?p.neon:p.warm));}
    for(let k=0;k<6;k++){let z=-p.spacing*(k+.5)/6;add(glow,side*(p.road/2-.2),.025,z,.08,.035,p.spacing/9,new T.Color(p.neon));}
   }
   for(let j=0;j<6;j++)add(glow,0,.012,-p.spacing*(j+.5)/6,.12,.035,2,new T.Color(0x99b4b4));
   if(!district){for(const side of [-1,1]){add(trim,side*(p.road/2+2),9,-p.spacing/2,1.2,.65,p.spacing);add(glow,side*(p.road/2+1.4),8.65,-p.spacing/2,.10,.08,p.spacing,new T.Color(p.neon));}}
   if(n%2===0){const yy=id==='neo-kaido'?12:19;box(cube,dark,0,yy,-p.spacing*.62,p.road+10,.8,4,group);box(cube,cyan,0,yy-.48,-p.spacing*.62,p.road+8,.12,.12,group);}
   if(district){for(let k=0;k<3;k++)add(trim,0,10.2+k*.25,-p.spacing*(.14+k*.28),p.road+9,.055,.055);}
   batch(blocks,buildingsMat,group);batch(windows,windowMat,group);batch(trim,dark,group);batch(glow,windowMat,group);batch(reflections,reflectionMat,group);
   scene.add(group);segments.push(group);
  }
  car=new T.Group();box(cube,carBody,0,.54,0,2.1,.65,3.8,car);box(cube,glass,0,1.04,.13,1.55,.5,1.9,car);box(cube,dark,0,1.31,.13,1.45,.12,1.8,car);box(cube,cyan,0,.38,-1.94,1.8,.12,.08,car);for(const s of [-1,1]){box(cube,warm,s*.72,.55,1.94,.42,.14,.1,car);box(cube,dark,s*1.04,.28,1.16,.19,.43,.7,car);box(cube,dark,s*1.04,.28,-1.16,.19,.43,.7,car);}scene.add(car);
  const rg=random(p.seed+812);
  for(let i=0;i<7;i++){const g=new T.Group();box(cube,carBody,0,.35,0,1.5,.55,2.7,g);box(cube,glass,0,.77,0,1.1,.35,1.4,g);box(cube,i%2?warm:cyan,0,.4,1.39,1.22,.1,.06,g);scene.add(g);lights.push({g,phase:rg()*p.spacing*p.depth,side:i%2?1:-1,rate:3+rg()*5,alt:i%3===0?11+rg()*10:0});}
  if(p.rain){const count=280;rainPositions=new Float32Array(count*6);const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(rainPositions,3));geometries.push(geom);const mat=new T.LineBasicMaterial({color:0x9ddedf,transparent:true,opacity:.31});materials.push(mat);rain=new T.LineSegments(geom,mat);rain.frustumCulled=false;scene.add(rain);}
 }
 function resize(){if(!renderer||disposed)return;const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);renderer.setPixelRatio(pixelRatio(w,h,devicePixelRatio||1)*quality);renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();if(!allowed()&&!lost)draw(0);}
 function draw(dt){
  state=step(state,input,dt,p);time+=dt;
  for(let i=0;i<segments.length;i++)segments[i].position.z=-segmentOffset(i,state.travel,p.spacing,p.depth);
  const lane=state.lane+(input.auto?Math.sin(time*.18)*.5:0);car.position.set(lane,.16,-5.9);car.rotation.y=-(input.right-input.left)*.08;
  cam.position.set(lane*.71,state.height,6.3);cam.lookAt(lane*.95,state.height*.39,-33);
  for(const v of lights){const z=-segmentOffset(0,state.travel+v.phase-time*v.rate,p.spacing,p.depth);v.g.position.set(v.side*p.road*.25,v.alt+.15,z);}
  if(rain){for(let i=0;i<rainPositions.length/6;i++){const x=((i*13.717)%27)-13.5+lane,y=((i*2.37-time*19)%18+18)%18,z=-((i*8.133)%45)+6;const j=i*6;rainPositions[j]=x;rainPositions[j+1]=y;rainPositions[j+2]=z;rainPositions[j+3]=x+.12;rainPositions[j+4]=y-.8;rainPositions[j+5]=z+.15;}rain.geometry.attributes.position.needsUpdate=true;}
  renderer.render(scene,cam);
  const label=(input.auto?'AUTO':'MANUAL')+' / '+Math.round(Math.abs(state.speed)*3.6)+' KM/H';if(readout.textContent!==label)readout.textContent=label;
 }
 function tick(now){frame=0;if(!allowed())return;const dt=last?clamp((now-last)/1000,0,.05):0;const raw=last?now-last:16.7;last=now;average=average*.97+raw*.03;if(average>36&&quality>.65){quality=.65;resize();}draw(dt);frame=requestAnimationFrame(tick);}
 function boot(){
  if(booted||disposed)return;
  setStatus('Starting the city…');start.hidden=true;
  try{
   renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'default'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.23;
   scene=new T.Scene();scene.background=new T.Color(p.sky);scene.fog=new T.FogExp2(p.fog,id==='neo-kaido'?.012:.0075);cam=new T.PerspectiveCamera(63,1,.15,480);
   scene.add(new T.HemisphereLight(0x9ecbd4,0x79513f,2.15));const sun=new T.DirectionalLight(0xffd2a7,1.25);sun.position.set(-12,24,-10);scene.add(sun);
   populate();booted=true;resize();draw(0);stage.setAttribute('data-study-live','');root.setAttribute('data-study-ready','');status.hidden=true;controls.hidden=false;
   if(window.ResizeObserver){observer=new ResizeObserver(resize);observer.observe(stage);}else on(window,'resize',resize,{passive:true});
   sync();
  }catch(e){console.warn('Study renderer unavailable',e);stop();booted=false;lost=true;status.hidden=false;setStatus('WebGL is unavailable here. The artwork is still here.');stage.removeAttribute('data-study-live');renderer?.dispose();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();}
 }
 function dispose(){if(disposed)return;disposed=true;stop();observer?.disconnect();life.abort();scene?.traverse(o=>{if(o.isInstancedMesh)o.dispose();});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();renderer?.dispose();renderer?.forceContextLoss();}
 if(motion.matches){setStatus('Start whenever you are ready.');start.hidden=false;}else boot();
}
