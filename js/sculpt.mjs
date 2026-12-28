import * as T from './vendor/three-r160.1.mjs';

export const tau=Math.PI*2;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const ease=x=>clamp(x)**2*(3-2*clamp(x));
export function seed(i=41){return ()=>((i=Math.imul(i,1664525)+1013904223>>>0)/4294967296)}
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
export function free(root){
 const items=new Set();
 root.traverse(o=>{
  if(o.isInstancedMesh)items.add(o);
  if(o.geometry&&!o.isSprite)items.add(o.geometry);
  if(o.material){items.add(o.material);for(const k of ['map','normalMap','roughnessMap'])if(o.material[k])items.add(o.material[k])}
 });
 items.forEach(o=>o.dispose());root.removeFromParent();
}
// Pack fixed pieces by parent and finish. Hinges keep their own local axes.
function softened(detail){
 const g=new T.BoxGeometry(1,1,1,detail+1,detail+1,detail+1);
 const p=g.attributes.position,n=g.attributes.normal,point=new T.Vector3(),core=new T.Vector3(),dir=new T.Vector3();
 for(let i=0;i<p.count;i++){
  point.fromBufferAttribute(p,i);core.copy(point).clampScalar(-.466,.466);
  dir.copy(point).sub(core).normalize();point.copy(core).addScaledVector(dir,.034);
  p.setXYZ(i,...point.toArray());n.setXYZ(i,...dir.toArray());
 }
 return g;
}
export function kit(root,small=false,detail=0){
 const mats=new Map(),shapes=new Map(),batches=new Map(),pivot=new T.Object3D();
 const primitives={
  box:()=>new T.BoxGeometry(),edge:()=>softened(detail),ball:()=>new T.SphereGeometry(1,detail?detail*12+12:small?12:24,detail?detail*7+7:small?8:16),
  gem:()=>new T.IcosahedronGeometry(1,0),rock:()=>new T.IcosahedronGeometry(1,detail+1),cone:()=>new T.ConeGeometry(1,1,detail?12*detail+8:10),
  drum:()=>new T.CylinderGeometry(1,1,1,small?16:36),
  rim:()=>new T.TorusGeometry(1,.024,6,small?40:80)
 };
 function piece(g,type,x,y,z,w,h,d,color,finish='',rx=0,ry=0,rz=0){
  if(detail&&type==='box'&&Math.min(w,h,d)>.2&&Math.max(w,h,d)>1&&finish!=='shine')type='edge';
  if(detail&&type==='gem'&&w>.28&&finish!=='shine')type='rock';
  const key=g.id+'-'+type+finish;
  if(!batches.has(key))batches.set(key,{g,type,finish,list:[]});
  pivot.position.set(x,y,z);pivot.scale.set(w,h,d);pivot.rotation.set(rx,ry,rz);pivot.updateMatrix();
  batches.get(key).list.push([pivot.matrix.clone(),new T.Color(color)]);
 }
 const box=(g,x,y,z,w,h,d,c,...a)=>piece(g,'box',x,y,z,w,h,d,c,...a);
 const orb=(g,x,y,z,r,c,h=r,d=r,...a)=>piece(g,'ball',x,y,z,r,h,d,c,...a);
 const gem=(g,x,y,z,r,c,h=r,d=r,...a)=>piece(g,'gem',x,y,z,r,h,d,c,...a);
 const drum=(g,x,y,z,r,h,c,...a)=>piece(g,'drum',x,y,z,r,h,r,c,...a);
 const cone=(g,x,y,z,r,h,c,...a)=>piece(g,'cone',x,y,z,r,h,r,c,...a);
 const ring=(g,x,y,z,r,c,rx=Math.PI/2,ry=0,rz=0,s=1)=>piece(g,'rim',x,y,z,r,r,r*s,c,'shine',rx,ry,rz);
 function line(g,a,b,w,c,finish=''){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A);
  const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize());
  const e=new T.Euler().setFromQuaternion(q);
  box(g,...A.lerp(B,.5).toArray(),w,v.length(),w,c,finish,e.x,e.y,e.z);
 }
 function sign(g,text,x,y,z,w,h,ink,bg='#151431',yaw=0){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96;
  const c=canvas.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,256,96);
  c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(4,4,248,88);
  c.textAlign='center';c.textBaseline='middle';c.shadowColor=c.fillStyle=ink;c.shadowBlur=9;
  c.font='bold 57px sans-serif';c.fillText(text,128,52,227);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
  g.add(mesh);mesh.position.set(x,y,z);mesh.rotation.y=yaw;
  return mesh;
 }
 function shadow(parent,x,y,z,w,d,color=0x140f32,opacity=.7){
  const plane=new T.Mesh(new T.PlaneGeometry(w,d),new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{ink:{value:new T.Color(color)},alpha:{value:opacity}},
   vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v;uniform vec3 ink;uniform float alpha;void main(){gl_FragColor=vec4(ink,alpha*(1.-smoothstep(.04,.5,length(v))));\n#include <colorspace_fragment>\n}'
  }));
  plane.position.set(x,y,z);plane.rotation.x=-Math.PI/2;parent.add(plane);return plane;
 }
 let glowMap;
 // Share one tiny falloff across light sources in this model. No post-process pass.
 function halo(parent,x,y,z,size,color,strength=.7){
  if(!glowMap){
   const data=new Uint8Array(64*64*4);
   for(let i=0;i<4096;i++){
    const r=((i%64-31.5)**2+(Math.floor(i/64)-31.5)**2)/1024;
    data.set([255,255,255,Math.round(255*Math.max(0,.8*Math.exp(-6*r)+.2*Math.exp(-28*r)-.002))],i*4);
   }
   glowMap=new T.DataTexture(data,64,64);glowMap.magFilter=T.LinearFilter;glowMap.needsUpdate=true;
  }
  const sprite=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,opacity:strength,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false}));
  sprite.position.set(x,y,z);sprite.scale.setScalar(size);sprite.raycast=()=>{};parent.add(sprite);return sprite;
 }
 function finish(){
  for(const {g,type,finish:f,list} of batches.values()){
   if(!shapes.has(type))shapes.set(type,primitives[type]());
   if(!mats.has(f))mats.set(f,f==='shine'?new T.MeshBasicMaterial():
    detail?new T.MeshStandardMaterial({roughness:f==='metal'?.27:f==='glass'?.14:.73,metalness:f==='metal'?.48:f==='glass'?.24:.055}):
    f==='metal'?new T.MeshStandardMaterial({roughness:.26,metalness:.58}):
    new T.MeshPhongMaterial({shininess:f==='glass'?90:12,specular:f==='glass'?0x90b4ff:0x27233c,flatShading:type==='gem'}));
   const m=new T.InstancedMesh(shapes.get(type),mats.get(f),list.length);
   list.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,c)});
   if(detail&&f!=='shine'){m.castShadow=m.receiveShadow=true}
   g.add(m);
  }
  batches.clear();
 }
 return {root,box,orb,gem,drum,cone,ring,line,sign,shadow,halo,finish};
}

export function lights(scene){
 const ambient=new T.HemisphereLight(0xffedff,0x9678c3,1.62);
 const sun=new T.DirectionalLight(0xffedce,2.05),rim=new T.DirectionalLight(0xb8caff,1.6);
 sun.position.set(-6,10,5);rim.position.set(3,4,-7);scene.add(sun,rim,ambient);
 return {sun,ambient,rim};
}
