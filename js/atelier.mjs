import * as T from './vendor/three-r160.1.mjs';
import {kit,group,free,tau,ease,seed,clamp,lights} from './sculpt.mjs';
import {buildCar} from './home-collectibles.mjs';
import {tree} from './district/botany.mjs';
import {levels} from './district/terrain.mjs';
import {makeBatch} from './home-world-mesh.mjs';

const ivory=0xfff2df,steel=0xa9b7d6,ink=0x222645,brass=0xffb058,glass=0x326294;
const pbr=(color,metalness=.45,roughness=.31)=>new T.MeshStandardMaterial({color,metalness,roughness});
const pair=[-1,1];
function mesh(g,shape,material,x=0,y=0,z=0){
 const m=new T.Mesh(shape,material);m.position.set(x,y,z);g.add(m);return m;
}
// Soft boxes and two continuous strip lights, reflected in enamel and metal.
function studio(){
 const w=256,h=128,data=new Float32Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=i/w*tau,b=j/h,l=.06+.5*b+2.6*Math.exp(-(((b-.67)/.042)**2))+.22*Math.cos(a*4)**8;
  const strip=5*Math.cos(3*a+.28)**60*Math.exp(-(((b-.57)/.23)**2));
  data.set([l*.81+strip,l*.87+strip*.86,l*1.23+strip*.77,1],(j*w+i)*4);
 }
 const env=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
 env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;return env;
}
function car({root,part,B,L,D,halo}){
 const paint=makeBatch(),lamps=makeBatch(),wheels=[];
 buildCar(paint,lamps,2,(side,z)=>{
  const w=makeBatch();wheels.push([w,side,z]);return w;
 });
 // Preserve every triangle and paint channel of the collectible. The shell,
 // canopy, aero trim, lights and four wheel assemblies travel on separate axes.
 function panel(data,g,light=false,smooth=false){
  if(!data.length)return;
  const pos=[],rgb=[],c=new T.Color();
  for(let i=0;i<data.length;i+=10){
   pos.push(data[i],data[i+1],data[i+2]);
   c.setRGB(data[i+6],data[i+7],data[i+8]).convertSRGBToLinear().toArray(rgb,rgb.length);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
  // Weld normals only along the shell. Keep the panel gaps and brake discs crisp.
  if(smooth){
   const normal=geo.attributes.normal,groups=new Map(),v=new T.Vector3();
   for(let i=0;i<normal.count;i++){
    const k=pos.slice(i*3,i*3+3).map(x=>Math.round(x*5000)).join(',');
    if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i);
   }
   for(const faces of groups.values()){
    if(faces.length<2)continue;
    v.set(0,0,0);for(const i of faces)v.add(new T.Vector3().fromBufferAttribute(normal,i));
    v.normalize();for(const i of faces)normal.setXYZ(i,v.x,v.y,v.z);
   }
  }
  mesh(g,geo,light?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}):
    new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,metalness:.48,roughness:.23,clearcoat:.64,clearcoatRoughness:.18}));
 }
 const bins=[[],[],[],[]],a=paint.data;
 for(let i=0;i<a.length;i+=30){
  const b=a[i+9]===7?1:a[i+9]===9?0:a[i+2]<0?2:3;
  for(let j=i;j<i+30;j++)bins[b].push(a[j]);
 }
 panel(bins[0],part(0,1.36,0,.27),false,true);
 panel(bins[1],part(0,2.54,-.51,.56),false,true);
 for(const s of pair){
  panel(bins[s===1?3:2],part(0,.29,s*1.36,.36));
  L(root,[s*.86,.23,1.52],[s*.86,.23,-1.52],.14,ink,'metal');
  for(let j=0;j<8;j++)B(root,s*.35,.45,-1.86+j*.132,.61,.29,.073,steel,'metal',0,0,s*.41);
  halo(root,s*.76,.51,2.78,1.23,0xffb876,.56);
 }
 for(const [w,s,z] of wheels){
  panel(w.data,part(s*1.46,.17,0,.1+(z>0?.06:0)));
  D(root,0,.45,z,.094,2.09,steel,'metal',0,0,Math.PI/2);
  L(root,[s*.87,.23,z],[s*.23,.62,z-.38],.082,brass,'metal');
 }
 panel(lamps.data,part(0,.34,.9,.66),true);
}

function movement({root,part,B,D,R,O,animate}){
 const chassis=group(root,0,1.52,0);chassis.rotation.x=.49;
 const finish=pbr(0xe6a753,.81,.21);
 const bases=part(0,-1.44,0,.04,chassis);
 D(bases,0,0,0,1.64,.24,ink,'metal');R(bases,0,.135,0,1.58,brass);
 for(let i=0;i<60;i++){
  const a=i*tau/60;
  B(bases,1.46*Math.sin(a),.15,1.46*Math.cos(a),.024,.032,i%5?.078:.171,ivory,'shine',0,a);
 }
 // All wheels share a pitch. Meshed neighbours counter-rotate by tooth count.
 const gears=[[-.47,.02,28,1],[.73,.02,12,-1],[.73,-.818,16,1],[-.47,1.16,10,-1]];
 gears.forEach(([x,z,n,sign],j)=>{
  const pivot=part(0,1+j*.46,0,.1+j*.11,chassis);
  const g=group(pivot,x,.19,z),r=n*.03,shape=new T.Shape();
  for(let k=0;k<n*4;k++){
   const a=tau*k/(n*4),d=r+(k%4<2?.039:-.039);
   if(!k)shape.moveTo(0,d);else shape.lineTo(d*Math.sin(a),d*Math.cos(a));
  }
  shape.closePath();
  for(let k=0;k<6;k++){
   const hole=new T.Path(),a=tau*k/6;
   hole.absarc(Math.cos(a)*r*.58,Math.sin(a)*r*.58,r*.205,0,tau,true);shape.holes.push(hole);
  }
  const geo=new T.ExtrudeGeometry(shape,{depth:.087,bevelThickness:.012,bevelSize:.01,bevelSegments:2,curveSegments:8});
  mesh(g,geo,j%2?pbr(steel,.76):finish).rotation.x=-Math.PI/2;
  D(g,0,.097,0,.112,.17,steel,'metal');O(g,0,.19,0,.058,0xf14173,.032,.058);
  B(g,0,.198,0,.17,.017,.019,ink);
  animate.push(t=>g.rotation.y=sign*t*6/n+(j%2?Math.PI/n:0));
 });
 const surround=part(0,1.7,0,.52,chassis);
 mesh(surround,new T.TorusGeometry(1.64,.082,16,100),finish,0,.32).rotation.x=Math.PI/2;
 const center=part(0,2.73,0,.62,chassis);
 for(const [speed,length,c] of [[.28,.94,brass],[1.2,1.33,ivory]]){
  const hand=group(center);
  B(hand,0,.55,-length*.36,.065,.044,length,c,'metal');
  animate.push(t=>hand.rotation.y=-speed*t-length*6);
 }
 D(center,0,.54,0,.12,.21,brass,'metal');
 D(chassis,1.83,.16,0,.21,.27,brass,'metal',0,0,Math.PI/2);
}

function towers({root,part,B,L,D,O,animate}){
 for(const [x,z,n] of [[-1.52,-.43,8],[.19,-.65,12],[1.42,.72,6]]){
  const h=n*.276;
  B(root,x,h*.5,z,.53,h,.62,glass,'glass');
  for(let j=0;j<n;j++){
   const g=part(x*.66,1.7+(j%3)*.29,z*1.8,j*.051),floor=group(g,x,.24+j*.276,z);
   floor.rotation.y=j*.047;
   B(floor,0,0,0,1.22,.067,1.31,steel,'metal');
   B(floor,0,.14,0,1.08,.224,1.1,0x204b6d,'glass');
   for(const s of pair){
    for(let k=-2;k<=2;k++){
     B(floor,k*.21,.14,s*.564,.034,.23,.031,ivory);
     B(floor,s*.566,.14,k*.21,.033,.23,.032,ivory);
     if((j+k*s)%3===0)B(floor,.082+k*.21,.14,s*.558,.125,.139,.019,brass,'shine');
    }
   }
  }
  const top=part(0,1.65,0,.66);
  B(top,x,h+.21,z,1.35,.12,1.35,ink);D(top,x,h+.54,z,.024,.86,steel);
  O(top,x,h+.99,z,.051,brass,.051,.051,'shine');
 }
 for(const s of pair){
  L(root,[-1.62,1.26,s*.19-.52],[1.42,1.26,s*.19+.6],.049,ivory);
  for(let i=0;i<9;i++)B(root,i*.38-1.57,1.16,s*.19-.52+i*.14,.042,.26,.05,brass);
 }
 const lift=group(root,.26,0,.12);
 B(lift,0,0,0,.36,.34,.28,brass,'metal');
 animate.push(t=>lift.position.y=1.73+1.31*Math.sin(t*1.45));
}

function harbour({root,part,D,B,C,O,L,halo,animate}){
 const rand=seed(221),green=seed(203);
 const surface=new T.CircleGeometry(2.59,96);
 mesh(root,surface,pbr(0x268baf,.23,.16),0,.21).rotation.x=-Math.PI/2;
 D(root,0,.092,0,2.61,.19,glass,'metal');
 for(let i=0;i<29;i++){
  const a=i*2.4,r=Math.sqrt(rand())*1.65,x=Math.sin(a)*r,z=Math.cos(a)*r;
  O(root,x,.2,z,.64,0x536d76,.41,.69);O(root,x,.44,z,.54,0x478768,.24,.67);
  for(let j=0;j<9;j++){
   const f=j*.69+i;L(root,[x,.64,z],[x+.09*Math.sin(f),.75+green()*.16,z+.08*Math.cos(f)],.026,0x81c875);
  }
  if(r<.87||i%2)continue;
  const pine=part(x*1.5,1.26,z*1.5,(i%9)*.057);
  const trunk=group(pine,x,.57,z);trunk.scale.setScalar(.21+green()*.11);
  tree(trunk,i%4?'pine':'green',levels[0],green,animate);
 }
 const tower=part(0,2.52,0,.38);
 for(let j=0;j<6;j++)D(tower,0,.77+j*.3,0,.49-j*.035,.317,j%2?ivory:0xff595f);
 D(tower,0,2.51,0,.52,.097,ink);D(tower,0,2.78,0,.303,.41,brass,'shine');
 C(tower,0,3.13,0,.55,.35,ink);
 for(let i=0;i<8;i++)D(tower,.34*Math.sin(i*tau/8),2.76,.34*Math.cos(i*tau/8),.027,.48,ink);
 for(let i=0;i<16;i++){
  const a=i*tau/16,b=(i+1)*tau/16;
  L(tower,[Math.sin(a)*.55,2.66,Math.cos(a)*.55],[Math.sin(b)*.55,2.66,Math.cos(b)*.55],.026,ink);
  D(tower,.55*Math.sin(a),2.59,.55*Math.cos(a),.013,.21,ink);
 }
 for(let i=0;i<4;i++)B(tower,0,1.06+i*.36,.485-i*.03,.116,.188,.087,glass,'glass');
 const lamp=halo(tower,0,2.78,.39,2.34,0xffcd83);
 const boat=group(root);
 O(boat,0,.27,0,.39,0xee6a44,.16,.17);L(boat,[0,.27,0],[0,1.09,0],.026,ivory);
 const sail=new T.Shape();sail.moveTo(0,.45);sail.lineTo(0,1.04);sail.quadraticCurveTo(.15,.68,.33,.48);sail.closePath();
 mesh(boat,new T.ShapeGeometry(sail),new T.MeshStandardMaterial({color:ivory,side:T.DoubleSide}));
 animate.push(t=>{lamp.material.opacity=.58+.36*Math.sin(t*4);boat.rotation.y=t*.66;boat.position.set(2.29*Math.sin(t*.66),.047*Math.sin(t*5),2.29*Math.cos(t*.66))});
}

function pavilion({root,part,B,D,R,animate}){
 for(let j=0;j<32;j++){
  const a=tau*j/32,s=Math.sin(a),c=Math.cos(a);
  const layer=part(s*2,.72+1.02*Math.cos(a),c*2,.61*j/32);
  const rib=group(layer,1.76*s,.19,1.76*c);
  rib.rotation.y=a;
  B(rib,0,1.1,0,.145,2.24,.36,j%2?brass:ivory,'metal');
  B(rib,0,2.17,-.92,.144,.18,2.18,ivory,'metal');
  B(rib,0,1.33,-.16,.32,1.61,.042,glass,'glass');
  animate.push(t=>{rib.rotation.z=.26*Math.sin(2*a+t);rib.scale.y=1+.315*Math.sin(3*a+t)});
 }
 D(root,0,.11,0,2.34,.21,ink,'metal');R(root,0,.22,0,2.26,brass);
}

function tech({root,part,B,D,R,O,L,animate},key,index,tint){
 const engine=key==='engines';
 if(engine&&index===0){
  const frame=group(root,0,1.87,0);frame.rotation.z=-.28;
  for(let i=0;i<4;i++){
   const pivot=group(frame);pivot.rotation.z=i*tau/4;
   const piece=part(1,1,0,i*.14,pivot);
   B(piece,.49,.97,0,1.97,1.01,.69,0x44baff,'metal');
   B(piece,.53,.97,.353,1.71,.88,.032,0x2785f9,'glass');
   for(let j=-2;j<=2;j++)B(piece,.52+j*.31,.97,.38,.21,.02,.026,tint,'shine');
  }
  return;
 }
 if(engine&&index===1){
  for(let i=-8;i<=8;i++)for(let j=-7;j<=7;j++){
   const d=Math.hypot(i-2,j-2),h=.21+2.47*Math.exp(-d*d*.031)+.33*Math.sin(i*.68)*Math.cos(j*.61);
   const g=part(.15*i,2.1,.14*j,.033*d);
   B(g,i*.23,h*.5,j*.23,.224,Math.max(.12,h),.223,h>2.19?ivory:h>1.28?0x689f91:glass,'metal');
   animate.push(t=>g.position.y+=.116*Math.cos(.61*d-t*2.5));
  }
  return;
 }
 if(engine){
  const body=part(0,1.8,0,.2);
  B(body,0,1.37,0,2.07,1.34,1.08,ink,'metal');
  for(const s of pair){D(body,.54*s,2.48,0,.59,.47,steel,'metal',Math.PI/2);R(body,.54*s,2.48,.26,.45,tint,0)}
  for(let i=0;i<4;i++)D(part(1.73,0,0,i*.19),1+i*.22,1.4,0,.39+i*.068,.27,i%2?steel:glass,'metal',0,0,Math.PI/2);
  for(let i=-1;i<=1;i++)L(root,[0,.84,0],[i*.89,.02,i?.63:-.94],.071,steel);
  return;
 }
 if([0,2,4].includes(index)){
  for(let j=0;j<3;j++){
   const panel=group(part(0,2-j*.53,1,.18*j),1.47*(j-1),1.59,.44*Math.abs(j-1));
   panel.rotation.y=(1-j)*.46;
   B(panel,0,0,0,1.48,2.11,.114,ink,'metal');B(panel,0,.82,.061,1.37,.22,.03,tint,'shine');
   for(let k=0;k<10;k++){
    const w=.31+Math.abs(Math.sin(k*14+j))*.85;
    B(panel,-.58+w/2,.51-k*.135,.07,w,.036,.04,(k+j)%3?steel:tint,'shine');
   }
   animate.push(t=>panel.position.y=1.65+.16*Math.sin(t*2+j));
  }
 }else if(index===1){
  for(let j=-1;j<=1;j++)for(let i=0;i<6;i++){
   const x=Math.sin(i*Math.PI/6)*j*1.44,y=i*.51+.37;
   const g=part(j*1.21,1.28,0,i*.093);
   L(g,[x,y,0],[Math.sin((i+1)*Math.PI/6)*j*1.44,y+.51,0],.062,tint);
   O(g,x,y,0,.146,j===0?steel:brass);
  }
 }else{
  const mid=group(root,0,1.77,0);
  const shape=[new T.OctahedronGeometry(1.45,1),new T.TorusKnotGeometry(.84,.26,116,12,2,3),new T.TorusKnotGeometry(.94,.233,152,14,3,7),new T.IcosahedronGeometry(1.47,1)];
  const geo=shape[[3,5,6,7].indexOf(index)];
  shape.forEach(s=>{if(s!==geo)s.dispose()});
  const body=mesh(mid,geo,pbr(tint));
  const line=new T.LineSegments(new T.WireframeGeometry(geo),new T.LineBasicMaterial({color:ivory,transparent:true,opacity:.41}));
  mid.add(line);line.scale.setScalar(1.009);
  for(let i=0;i<3;i++)R(part(0,i-1,0,.17*i),0,1.77,0,1.96,tint,i*.86,i*.72);
  animate.push(t=>{mid.rotation.set(t*.24,t*.51,0);body.scale.setScalar(.92+.073*Math.sin(t*2))});
 }
}

function exhibit(key,index,tint){
 const root=new T.Group(),rig=group(root),{box:B,drum:D,orb:O,line:L,cone:C,ring:R,halo,shadow,finish}=kit(root,false,2);
 const animate=[],parts=[];
 const part=(x,y,z,delay,parent=rig)=>{
  const g=group(parent);
  parts.push({g,x,y,z,delay});return g;
 };
 const params={root:rig,part,animate,B,D,R,L,C,O,halo};
 if(key==='experiments')[car,movement,towers,harbour,pavilion][index](params);
 else tech(params,key,index,tint);
 D(root,0,-.15,0,3.3,.24,0x171a2e);R(root,0,-.012,0,3.13,tint);
 D(root,0,-.38,0,3.21,.21,ink);
 for(let i=0;i<96;i++){
  const a=i*tau/96;
  B(root,Math.sin(a)*2.94,.004,Math.cos(a)*2.94,.019,.023,i%4?.058:.19,i%4?steel:tint,'shine',0,a);
 }
 shadow(root,0,.033,0,5.2,5.2,0x000012,.94);
 finish();
 const isCar=key==='experiments'&&!index,isWatch=key==='experiments'&&index===1;
 const yaw=isCar?-1.03:isWatch?.19:.52;
 return {root,center:isCar?.79:isWatch?1.56:key==='experiments'&&index===2?1.97:1.56,
  draw(t,progress,spread,lean,turn){
   for(const {g,x,y,z,delay} of parts){
    const f=(1-ease((progress-delay)*3))*.94+spread;
    g.position.set(x*f,y*f,z*f);g.rotation.y=f*.13;
   }
   for(const fn of animate)fn(t);
   rig.rotation.y=yaw+turn+lean*(isCar?.78:1.2)+(key==='experiments'&&index===3?t*.19:.13*Math.sin(t*.72));
  }};
}

export function createAtelier(){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 const width=innerWidth<700?700:1024,height=Math.round(width*112/216);
 renderer.setSize(width,height,false);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(29,width/height,.05,76);
 const env=studio();scene.environment=env;
 const {sun,rim,ambient}=lights(scene);sun.intensity=1.92;rim.intensity=2.15;ambient.intensity=1.07;
 const accent=new T.PointLight(0xf7eaff,32,13);scene.add(accent);
 let current,id,time=0,previous=0,spread=0;
 function paint(entry,index,elapsed,resting){
  const key=entry.key+index,now=performance.now();
  const dt=resting?0:Math.min(.064,(now-previous)*.001);
  previous=now;
  if(key!==id){
   if(current)free(current.root);
   current=exhibit(entry.key,index,entry.tint);scene.add(current.root);
   id=key;time=spread=0;accent.color.set(entry.tint);
  }
  time+=dt;
  const p=resting?1:clamp(elapsed/2.16);
  const m=entry.spring;
  spread+=((m.open ? .72 : 0)-spread)*(resting?1:1-Math.exp(-dt*7));
  const lean=resting?0:(m.x-108)/108,tilt=resting?0:(m.y-56)/56;
  current.draw(resting?0:time,p,spread,lean,m.turn||0);
  const h=current.center,back=1-ease(p);
  cam.position.set(.75*back,h+2.72-tilt*1.35+back*1.2,(entry.key==='experiments'?[8.61,9.04,10.78,9.88,9.52][index]:9.62)+back*1.73+spread*2.98);
  cam.lookAt(0,h+back*.54+spread*.53,0);
  accent.position.set(4*Math.sin(time*.65+.6),3.52,3.51);
  if(renderer.domElement.width!==width)renderer.setSize(width,height,false);
  renderer.render(scene,cam);
  const c=entry.ctx,canvas=c.canvas;
  if(canvas.width!==width){canvas.width=width;canvas.height=height}
  c.clearRect(0,0,width,height);c.drawImage(renderer.domElement,0,0);
 }
 return {renderer,paint,dispose(){free(scene);env.dispose();renderer.dispose()}};
}
