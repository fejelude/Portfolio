import * as T from '../vendor/three-r160.1.mjs';
import {models} from './lab.mjs';
import {buildCar,COLLECTION} from '../home-collectibles.mjs';
import {makeBatch} from '../home-world-mesh.mjs';
import {clamp,group,free,tau} from '../sculpt.mjs';

function geometry(position,colors){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
 if(colors)geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.computeVertexNormals();return geo;
}
function vehicle(index,add){
 const shell=makeBatch(),glass=makeBatch(),wheels=[];
 buildCar(shell,glass,index,(s,z)=>{
  const batch=makeBatch();wheels.push([batch,(z>0?'Front':'Rear')+(s>0?' right':' left')+' wheel',[s*1.3,0,0]]);
  return batch;
 });
 for(const [batch,name,axis] of [[shell,'Body',[0,1,0]],[glass,'Lights',[0,1.45,.21]],...wheels]){
  const pos=[],rgb=[],v=batch.data;
  for(let i=0;i<v.length;i+=10){
   pos.push(v[i],v[i+1],v[i+2]);
   rgb.push(...new T.Color(v[i+6],v[i+7],v[i+8]).convertSRGBToLinear().toArray());
  }
  add(geometry(pos,rgb),name,axis,0xffffff,true);
 }
}
export function build({scene,preview,api,root,set,hot,state,light,box:B,drum:D,ring:R,shadow}){
 scene.background=new T.Color(0x0a1a30);scene.fog=new T.FogExp2(0x112641,.049);
 set(0,.88,0,9.5,1.01,.29);state.min=-.09;
 light.sun.intensity=3.4;light.rim.intensity=3.1;
 const pod=group(root);
 D(root,0,-.32,0,4.53,.61,0x273852,'metal');D(root,0,-.006,0,4.13,.039,0x38475f);
 for(const r of [3.58,4.21])R(root,0,.023,0,r,0x78ddee,Math.PI/2,0,0,.24);
 shadow(root,0,.046,0,5.1,8.6,0x050819,.98);
 for(let i=0;i<72;i++){
  const a=i*tau/72;
  B(root,Math.sin(a)*3.9,.03,Math.cos(a)*3.9,.03,.025,i%6?.097:.46,0x89eeff,'shine',0,a);
 }
 for(let j=0;j<12;j++){
  const a=j*tau/12;
  const g=group(root,Math.sin(a)*9.5,0,Math.cos(a)*9.5);g.rotation.y=a;
  B(g,0,2.2,0,4.81,9,.5,0x152b42);
  B(g,-2,2,-.3,.14,7,.1,0x80bfff,'shine');
  for(let i=1;i<5;i++)B(g,1,i*.61,-.3,1.55,.06,.07,0x68bda9,'shine');
 }
 R(root,0,5.2,0,5.9,0xe8fdff);
 // A continuous studio strip on the environment reflects across the body as the camera moves.
 const tex=document.createElement('canvas');tex.width=256;tex.height=128;
 const c=tex.getContext('2d');c.fillStyle='#456696';c.fillRect(0,0,256,128);c.fillStyle='#122034';c.fillRect(0,65,256,63);
 for(let i=0;i<6;i++){c.fillStyle=i%2?'#cce8ff':'white';c.fillRect(i*43,13,32,18);c.fillRect(i*43,56,40,4)}
 const env=new T.CanvasTexture(tex);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
 scene.environment=env;
 let index=preview?3:0,wire=false,spin=true,lift=0,amount=0,selected='',choices,toggle,exploder;
 function highlight(name){
  selected=name;if(choices)choices.value=name;
  for(const part of pod.children)part.material.emissive.set(part.name===name?0x386680:0);
  if(name)api.say(name+'. Tap again to put it back.');
 }
 function add(geo,name,axis,color,vertexColors=false){
  const mat=new T.MeshStandardMaterial({color,vertexColors,side:T.DoubleSide,metalness:.52,roughness:.25,wireframe:wire});
  const part=new T.Mesh(geo,mat);part.name=name;part.userData.axis=new T.Vector3(...axis);
  pod.add(part);hot(part,()=>{
   stop();highlight(selected===name?'':name);
   lift=selected?.89:0;exploder?.updateValue(lift);
  });
 }
 function load(i){
  index=i;selected='';for(const m of [...pod.children])free(m);
  pod.scale.setScalar(i===1?1.36:i===2?1.19:1);
  pod.position.y=i>=3?.04:i===0?.64:1.43;
  pod.rotation.y=i>=3?0:-.87;
  if(i>=3)vehicle(i-3,add);
  else for(const p of models[i].parts){
   const pos=[];
   for(const {indices:v} of p.faces)for(let k=1;k<v.length-1;k++)pos.push(...p.vertices[v[0]],...p.vertices[v[k]],...p.vertices[v[k+1]]);
   add(geometry(pos),p.name,p.axis,p.color);
  }
  if(choices)choices.replaceChildren(new Option('All components',''),...[...new Set(pod.children.map(m=>m.name))].map(n=>new Option(n,n)));
 }
 load(index);
 const stop=()=>{spin=false;toggle?.setAttribute('aria-pressed','false')};
 function choose(i){
  load(i);
  if(i<3)api.discover('model-'+i,models[i].desc);
  else api.say(COLLECTION[i-3].name+'. Try taking a wheel off.');
 }
 return {stop,dispose:()=>env.dispose(),
  controls(){
   api.select('Invention',[...models,...COLLECTION].map((m,i)=>[i,m.name]),v=>choose(+v));
   api.button('Inspect invention',()=>choose(index));
   choices=api.select('Highlight part',[],highlight);load(index);
   exploder=api.range('Exploded view',0,1.15,0,.05,v=>{highlight('');lift=v});
   api.button('Wireframe',b=>{wire=!wire;for(const p of pod.children)p.material.wireframe=wire;b.setAttribute('aria-pressed',wire)},false);
   toggle=api.button('Auto rotate',b=>{spin=!spin;b.setAttribute('aria-pressed',spin)},true);
  },
  update(dt){
   amount+=(lift-amount)*(dt?clamp(dt*9):1);
   if(spin)pod.rotation.y+=dt*.23;
   for(const p of pod.children){
    p.position.copy(p.userData.axis).multiplyScalar(!selected||p.name===selected?amount:0);
   }
  }
 };
}
