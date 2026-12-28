import * as T from '../vendor/three-r160.1.mjs';
import {clamp,ease,seed,tau,group} from '../sculpt.mjs';

export const levels=[
 {steps:72,grass:7800,leaves:20,shadow:512,clouds:8,texture:64,edge:1},
 {steps:132,grass:31000,leaves:46,shadow:1024,clouds:14,texture:128,edge:2},
 {steps:224,grass:96000,leaves:90,shadow:2048,clouds:24,texture:256,edge:3}
];
const fade=(x,a,b)=>ease((x-a)/(b-a));
const hill=(x,z,r)=>Math.exp(-(x*x+z*z)/(r*r));
const ripple=(x,z)=>.43*Math.cos(x*.79+z*.37)+.32*Math.sin(z*1.18-x*.61)+.21*Math.cos(x*2.9+z*1.92)+.16*Math.sin(z*3.8-.75*x);
const trail=z=>Math.sin((z-5)*.52)*1.64*fade(z,5,9);
const shore=(x,z)=>Math.hypot((x+1.6)*.85,z+1.7)+ripple(x*.52,z*.52)*.84;
const lake=(x,z)=>Math.hypot(x+2,z-.8);
const rim=(x,z)=>fade(Math.max(Math.abs(x),Math.abs(z)),14,11);
const craters=[[-6,8,3.7],[4,-7,4.2],[-10,-4,2.6],[6,7,2.1],[9,2,1.22],[-2,-9,.9],[10,-5,1.71]];
function lunar(x,z){
 let h=.67+.2*ripple(x,z)+.38*ripple(x*.34,z*.39);
 for(const [a,b,r] of craters){
  const d=Math.hypot(x-a,z-b)/r;
  h+=r*(.2*Math.exp(-((d-1)**2)*23)-.134*fade(d,1,.24));
 }
 return Math.max(.07,h);
}
// The mesh, roots, buildings, clumps of flowers and footpaths all sample this surface.
export function elevation(id,x,z){
 const n=ripple(x,z),fringe=rim(x,z);
 if(id===5){
  const banks=4.2*hill(x+8,z+4,6)+3.6*hill(x-8,z+8,6.1)+2.6*hill(x-9,z-5,5.2)
   +1.88*hill(x+7,z-9,4.1)+.71+.73*ripple(x*.35,z*.36)+.134*n;
  const base=fade(Math.abs(x),2.38,5.12);
  const path=fade(Math.abs(x-trail(z)),.73,3)*fade(z,4,7);
  return .035+fringe*Math.max(0,banks)*Math.max(base,path,fade(z,-4,-10));
 }
 if(id===1){
  const steps=fade(Math.abs(x+4),1,3.4);
  return .029+fringe*fade(Math.hypot(x-5,z-4),6.3,8.2)*fade(Math.max(Math.abs(x+5),Math.abs(z+5)),3.92,5.6)
   *steps*Math.max(.08,.56+.22*n+2.12*hill(x-7,z+8,5.4)+1.4*hill(x+11,z-6,4.3));
 }
 if(id===2){
  const drift=fade(Math.abs(z-4),1.5,3);
  return .04+drift*fringe*(.14+.11*n+4.19*hill(x-4,z+5,3.95)+.87*hill(x+8,z+11,3.2));
 }
 if(id===4){
  const sand=fade(shore(x,z),9.4,5.4);
  const ridge=5*hill(x+2,z+5.7,3.6)+2.7*hill(x-1,z+5,2.1);
  const pool=fade(lake(x,z),2.95,4.21);
  return .045+fringe*sand*(1.69+.49*(1-pool)+(.28*n+ridge+.27)*pool);
 }
 if(id===6)return .04+lunar(x,z)*fringe;
 return .015;
}

// One repeatable height sample gives the roughness and the tangent-space microrelief.
export function relief(n,repeat,rand){
 const heights=new Float32Array(n*n);
 const data=new Uint8Array(n*n*4),grain=new Uint8Array(data.length);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const u=i*tau/n,v=j*tau/n;
  heights[j*n+i]=rand()*.35+.18*Math.sin(u*7+3*Math.sin(v*2))+.16*Math.cos(v*16+u*3)+.12*Math.sin(v*27+u*11);
 }
 const get=(i,j)=>heights[((j+n)%n)*n+(i+n)%n];
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=(j*n+i)*4,h=get(i,j);
  data[k]=128+102*(get(i-1,j)-get(i+1,j));data[k+1]=128+102*(get(i,j-1)-get(i,j+1));
  data[k+2]=249;data[k+3]=255;
  grain[k]=grain[k+1]=grain[k+2]=Math.min(255,165+102*h);grain[k+3]=255;
 }
 const pack=a=>{
  const tex=new T.DataTexture(a,n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(repeat,repeat);tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
 };
 return {normalMap:pack(data),roughnessMap:pack(grain)};
}

const bases=[0x282746,0x599942,0xe6ecff,0x202045,0x68a349,0x73af39,0x433655];
function groundColor(id,x,z,h){
 const base=new T.Color(bases[id]);
 if(id===4)base.lerp(new T.Color(0xf3cf8c),Math.max(fade(shore(x,z),5,7.5),fade(lake(x,z),4.6,3.4)));
 if(id===5){
  base.lerp(new T.Color(0xc6985e),fade(z,4,6)*fade(Math.abs(x-trail(z)),1.46,.49));
  base.lerp(new T.Color(0xd7ca74),.28*fade(h,.6,3));
 }
 return base.multiplyScalar(Math.max(.34,.91+.093*ripple(x*2,z*2)+.13*ripple(x*.58,z*.62)));
}
function floor(root,id,profile,rand){
 const n=profile.steps,geo=new T.PlaneGeometry(28,28,n,n);geo.rotateX(-Math.PI/2);
 const a=geo.attributes.position,c=new Float32Array(a.count*3);
 for(let i=0;i<a.count;i++)a.setY(i,elevation(id,a.getX(i),a.getZ(i)));
 const step=Math.max(1,Math.round(.76*n/28));
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),z=a.getZ(i),h=a.getY(i),col=i%(n+1);
  // Approximate nearby sky occlusion from the height field, including the crater lips.
  let obstruction=0;
  if(col>=step)obstruction+=Math.max(0,a.getY(i-step)-h);
  if(col+step<=n)obstruction+=Math.max(0,a.getY(i+step)-h);
  if(i>=step*(n+1))obstruction+=Math.max(0,a.getY(i-step*(n+1))-h);
  if(i+step*(n+1)<a.count)obstruction+=Math.max(0,a.getY(i+step*(n+1))-h);
  groundColor(id,x,z,h).multiplyScalar(1/(1+.35*obstruction)).toArray(c,i*3);
 }
 geo.setAttribute('color',new T.BufferAttribute(c,3));geo.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({...relief(profile.texture,9,rand),vertexColors:true,roughness:.96,metalness:id===6?.21:0});
 mat.normalScale.setScalar(id===2?.21:.64);
 const surface=new T.Mesh(geo,mat);surface.receiveShadow=true;root.add(surface);
 return surface;
}

function patch(id,x,z,h){
 if(id===5)return (z<5.46&&z>-5.1&&Math.abs(x)<2.57)?0:fade(Math.abs(x-trail(z)),.95,1.56);
 if(id===1)return h>.06&&Math.hypot(x-5,z-4)>6.33?1:0;
 if(id===4)return fade(shore(x,z),6.7,5.4)*fade(lake(x,z),3.61,4.2)*fade(h,4.6,2.9);
 return 0;
}
function meadow(root,id,profile,rand,clock){
 const limit=id===4?.22:id===1?.57:1,n=Math.floor(profile.grass*limit);
 const blade=new T.BufferGeometry(),points=[],uv=[],indices=[],segments=profile.edge+1;
 for(let j=0;j<=segments;j++){
  const t=j/segments,w=(1-t*t)*.5;
  points.push(-w,t,t*t*.24,w,t,t*t*.24);uv.push(0,t,1,t);
  if(j){const i=j*2;indices.push(i-2,i-1,i,i-1,i+1,i)}
 }
 blade.setAttribute('position',new T.Float32BufferAttribute(points,3));
 blade.setAttribute('uv',new T.Float32BufferAttribute(uv,2));blade.setIndex(indices);blade.computeVertexNormals();
 const grass=new T.InstancedMesh(blade,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.96}),n);
 const base=new T.Object3D(),color=new T.Color();
 let count=0;
 for(let j=0;j<n*8&&count<n;j++){
  const x=(rand()-.5)*27.83,z=(rand()-.5)*27.83,h=elevation(id,x,z);
  const area=patch(id,x,z,h);
  if(area<.12)continue;
  const size=(.28+rand()*.42+.15*ripple(x*.9,z*.9))*area;
  base.position.set(x,h-.048,z);
  base.rotation.set(.44*rand()-.22,tau*rand(),.61*rand()-.3);
  base.scale.set((.052+rand()*.079)*(profile.edge===1?1.64:1),size,size);
  base.updateMatrix();grass.setMatrixAt(count,base.matrix);
  color.setHSL(.227+.041*ripple(x*.35,z*.37)+.036*rand(),.49+.24*rand(),.33+.21*rand());
  grass.setColorAt(count++,color);
 }
 grass.count=count;grass.frustumCulled=false;grass.receiveShadow=true;grass.raycast=()=>{};
 grass.material.onBeforeCompile=shader=>{
  shader.uniforms.gust=clock;
  shader.vertexShader='uniform float gust;varying float tip;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    tip=position.y;
    vec2 o=instanceMatrix[3].xz;
    float breeze=sin(gust*1.87+o.x*.67+sin(o.y*.48))+sin(gust*3.12-o.y*.85+o.x*1.1)*.41;
    transformed.z+=tip*tip*breeze*.31;
  `);
  shader.fragmentShader='varying float tip;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    diffuseColor.rgb*=mix(vec3(.18,.23,.14),vec3(1.25,1.16,.85),tip);
  `).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.19*tip;');
 };
 root.add(grass);
}
export function landscape(id,profile,rand,root,motion,tools){
 const h=(x,z)=>elevation(id,x,z);
 if(![1,2,4,5,6].includes(id))return h;
 const land=group(root),clock={value:0};
 floor(land,id,profile,rand);
 const {gem:G,drum:D,orb:O}=tools;
 if([1,4,5].includes(id)){
  meadow(land,id,profile,rand,clock);
  const flowers=group(land),colors=[0xfff8d9,0xffb96c,0xff84b0,0xd5bfff];
  for(let i=0;i<profile.edge*145;i++){
   const x=rand()*26-13,z=rand()*26-13,y=h(x,z);
   if(patch(id,x,z,y)<.7)continue;
   const size=.08+rand()*.094,top=.34+rand()*.46,ink=colors[i%4];
   D(flowers,x,y+top*.5,z,.014,top,0x517c32);
   for(let j=0;j<5;j++){
    const a=j*tau/5;
    G(flowers,x+Math.sin(a)*size*.65,y+top,z+Math.cos(a)*size*.65,size*.44,ink,.044,size*.65,'',-.25,a);
   }
   G(flowers,x,y+top+.023,z,.065,0xffbe39,.052,.065,'shine');
  }
 }
 for(let i=0;i<profile.edge*48;i++){
  const x=rand()*26-13,z=rand()*26-13,y=h(x,z);
  if(y<.13||id===4&&lake(x,z)<3.56||id===5&&Math.abs(x-trail(z))<2.8)continue;
  const r=rand()**3*.52+.07;
  G(land,x,y,z,r,id===2?0xf4faff:id===6?0x594f77:0x8e8c74,.58*r,r*1.4,'',rand()*.4,rand()*5);
 }
 motion.push((t,dt,v=1)=>{clock.value=t;land.scale.y=Math.max(.001,ease((v-.26)/.66));land.visible=v>.26});
 return h;
}
