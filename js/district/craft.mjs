import * as T from '../vendor/three-r160.1.mjs';
import {group,seed,tau} from '../sculpt.mjs';
import {relief} from './terrain.mjs';

const ivory=0xfff0da,brass=0xe9ac51,iron=0x3b304c;
const sides=[-1,1];

// Sample both edges of a surface, so adjacent panels share a seam even at lower detail.
function skin(parent,cols,rows,at,material){
 const xyz=[],uv=[],index=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const u=i/cols,v=j/rows,k=j*(cols+1)+i;
  xyz.push(...at(u,v));uv.push(u,v);
  if(i&&j)index.push(k-cols-2,k-cols-1,k,k,k-1,k-cols-2);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(index);geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,material);
 mesh.castShadow=mesh.receiveShadow=true;
 parent.add(mesh);
 return mesh;
}

export function dream(door,slab,tools,profile,part,height){
 const {box:B,drum:D,line:L,orb:O,gem:G,halo}=tools;
 const rand=seed(2018);
 // Recessed panels, brass fittings and a cornice on a door with no house.
 for(const x of [1.14,3.16])for(const [y,h] of [[1.72,2.45],[4.54,2.46]]){
  B(slab,x,y,.151,1.54,h,.07,0xa2436e);
  B(slab,x,y,.199,1.35,h-.21,.08,0xe77a97);
  for(const s of sides){
   B(slab,x+.786*s,y,.23,.08,h+.08,.12,0xff9ba9);
   B(slab,x,y+h*.5*s,.23,1.58,.099,.12,0xff9ba9);
  }
 }
 B(slab,3.8,3.34,.21,.29,.84,.11,brass,'metal');
 O(slab,3.8,3.52,.46,.163,brass,.166,.153,'metal');
 D(slab,3.8,3.12,.278,.05,.05,iron,'',Math.PI/2);
 for(const s of sides){
  for(const x of [2.3,2.5])D(door,x*s,7,.39,.075,7,ivory);
  B(door,2.4*s,3.78,0,.79,.54,1,ivory);
  B(door,2.4*s,10.14,0,.79,.26,1,ivory);
  for(let i=0;i<10;i++){
   B(door,s*2.42,.381+i*.36,9-i,.13,.055,1,brass,'metal');
   if(i%3===0){
    D(door,2.46*s,1.16+i*.36,9-i,.06,1.73,brass,'metal');
    O(door,2.46*s,2.06+i*.36,9-i,.127,ivory,.127,.127,'shine');
   }
  }
  L(door,[2.46*s,1.85,9],[2.46*s,5.09,0],.074,brass,'metal');
 }
 B(door,0,10.89,0,5.84,.24,1.1,ivory);
 B(door,0,10.7,0,5.61,.11,.93,brass,'metal');

 // An aqueduct disappears into the hill. Openings are cut through the masonry.
 const ruin=part(-4,-10.77),shape=new T.Shape();
 shape.moveTo(-2,0);shape.lineTo(-2,8);shape.lineTo(2,8);shape.lineTo(2,0);
 shape.lineTo(1.58,0);shape.absarc(0,5.76,1.58,0,Math.PI,false);shape.lineTo(-1.58,0);shape.closePath();
 const stone=new T.ExtrudeGeometry(shape,{depth:.73,bevelThickness:.047,bevelSize:.048,bevelSegments:profile.edge,curveSegments:profile.edge*7});
 const lime=new T.MeshStandardMaterial({color:0xffdec5,roughness:.93,...relief(profile.texture,.014,rand)});
 for(let j=-1;j<=1;j++){
  const x=j*4.1,mesh=new T.Mesh(stone,lime);
  mesh.position.set(x,0,0);mesh.castShadow=mesh.receiveShadow=true;ruin.add(mesh);
  B(ruin,x,8.12,.38,4.16,.22,1.22,ivory);
  for(let i=0;i<15;i++){
   const a=(i+.5)*Math.PI/15;
   B(ruin,x+Math.cos(a)*1.73,5.76+Math.sin(a)*1.73,.82,.33,i===7?.57:.34,.14,ivory,'',0,0,a-Math.PI/2);
  }
  for(let i=0;i<10;i++){
   const dx=x+rand()*3.88-1.94,len=rand()**2*19;
   for(let k=0;k<len;k++){
    const a=Math.sin(k*1.9+i);
    G(ruin,dx+.11*a,8.28-.153*k,1.05,.155,k%4?0x5eae4b:0xb3d75c,.21,.046,'',.26,.23,a);
   }
  }
 }
 for(let j=0;j<4;j++)B(ruin,j*4.1-6.15,5.7,.37,1.24,.32,1.21,ivory);
 // A familiar roadside detail receding at an impossible scale.
 let prev;
 for(let i=0;i<4;i++){
  const x=5.9+.45*i,z=9-i*6.6,y=height(x,z),span=6-i*.64,top=y+span;
  const g=part(x,z,y);
  D(g,0,span*.5,0,.108,span,0x735142);
  B(g,0,span-.29,0,2.09,.12,.14,0x624339);
  for(const s of [-.88,0,.88]){
   D(g,s,span-.12,0,.094,.29,iron);D(g,s,span,0,.116,.11,ivory);
   if(!prev)continue;
   const pos=u=>[prev.x+(x-prev.x)*u+s,prev.y+(top-prev.y)*u-3.1*u*(1-u),prev.z+(z+4-prev.z)*u];
   for(let j=0;j<14;j++)L(door,pos(j/14),pos((j+1)/14),.027,iron);
  }
  prev={x,y:top,z:z+4};
 }
 halo(ruin,4,7,-.4,13,0xffcc8e,.75);
}

export function pagoda(temple,w,y,tools,profile){
 const {line:L,box:B,drum:D,halo}=tools;
 const tile=new T.MeshStandardMaterial({color:0x344459,roughness:.51,metalness:.24,side:T.DoubleSide});
 const roof=(u,v)=>{
  const d=w*(.526-.315*v),x=u*2-1;
  return [x*d,y+1.81+.91*v*v+.49*x**4*(1-v)**2,d];
 };
 for(let s=0;s<4;s++){
  const side=group(temple);side.rotation.y=s*tau/4;
  skin(side,profile.edge*10,profile.edge*5,roof,tile);
  for(let i=0;i<=24;i++){
   const u=i/24,a=roof(u,0);
   if(i<24){
    L(side,a,roof(u+1/24,0),.109,0x456178);
    L(side,[a[0],a[1]-.11,a[2]],roof(u+1/24,0).map((v,k)=>k===1?v-.11:v),.087,0xb44230);
   }
   for(let k=0;k<5;k++)L(side,roof(u,k*.2),roof(u,(k+1)*.2),i?.033:.106,i?0x658499:brass);
  }
  B(side,0,y+.33,w*.375,w*.77,.093,.11,0xed6230);
  B(side,0,y+.065,w*.36,w*.8,.21,.53,0x9b3624);
  for(let j=-5;j<=5;j++)B(side,j*w*.072,y+.2,w*.375,.062,.49,.064,0x9f3026);
  for(let j=-3;j<=3;j++)B(side,j*w*.093,y+1.43,w*.39,.14,.61,.83,0xa74730,'',-.55);
  const edge=w*.517;
  D(side,edge,y+1.95,edge,.025,.64,brass);
  D(side,edge,y+1.64,edge,.106,.18,brass,'metal');
  if(s===0)halo(side,0,y+.89,w*.4,w*.82,0xffa24f,.56);
 }
}

export function lagoon(island,boat,profile,tools,motion){
 const {line:L,box:B,orb:O,gem:G}=tools,rand=seed(807);
 const water=new T.ShaderMaterial({
  uniforms:{t:{value:0}},side:T.DoubleSide,
  vertexShader:`
    uniform float t;varying vec2 coords;
    void main(){
     vec3 p=position;coords=uv;
     p.z+=.055*sin(p.x*21.+p.y*4.+t*6.);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
  fragmentShader:`
    varying vec2 coords;uniform float t;
    void main(){
     float y=coords.y,x=coords.x+.005*sin(y*8.+t);
     float stream=.55+.22*sin(87.*x+sin(t+y*11.))+.16*sin(x*165.+cos(y*5.-t));
     float foam=smoothstep(.61,1.,y)+.48*pow(max(0.,sin(y*26.-t*13.+x*3.+stream*6.)),4.);
     gl_FragColor=vec4(mix(vec3(.037,.63,.83),vec3(.91,1.,1.),stream*.69+foam),1.);
    }`
 });
 const curtain=skin(island,profile.edge*16,profile.edge*9,(u,v)=>[
  (u-.5)*(2.24+.54*v),7.19-4.57*v*v+.048*Math.sin(u*20.),-2.23+4.21*v-.44*v*v+.24*Math.sin(u*4.)
 ],water);
 curtain.castShadow=false;
 const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({color:0xddffff}),profile.edge*41);
 spray.frustumCulled=false;island.add(spray);
 const dot=new T.Object3D();
 motion.push(t=>{
  water.uniforms.t.value=t;
  for(let i=0;i<spray.count;i++){
   const a=(i*1.745+t*1.59)%1;
   dot.position.set(Math.sin(i*3.1)*1.39+a*Math.cos(i)*.43,2.7+(3.2+Math.sin(i))*a*(1-a),1.46+1.35*a);
   dot.scale.setScalar(.09*(1-a));dot.updateMatrix();spray.setMatrixAt(i,dot.matrix);
  }
  spray.instanceMatrix.needsUpdate=true;
 });
 for(let i=0;i<22;i++)O(island,rand()*2.86-1.39,2.65,1.12+rand()*.87,.28,0xb8f7ff,.136+rand()*.29,.345,'shine');
 for(let i=0;i<38;i++){
  const x=(i%2?1:-1)*(1.52+rand()*1.76),z=-1.86+rand()*2.36;
  const h=3.11+rand()*2.9-Math.max(0,Math.abs(x)-2);
  G(island,x,h*.5,z,.46+rand()*.47,i%4?0x677272:0x536555,h*.57,.78,'',.11,rand(),-.03);
 }
 for(const s of sides){
  const canvas=new T.MeshStandardMaterial({color:s>0?0xff6965:ivory,roughness:.87,side:T.DoubleSide});
  skin(boat,10,12,(u,v)=>[s*(.083+u*(1-v)*(s>0?1.51:1.24)),1.11+v*(s>0?2.4:2.14)+u*.16,.32*Math.sin(Math.PI*u)*(1-v)],canvas);
  L(boat,[0,3.47,0],[1.55*s,.79,0],.029,iron);
  B(boat,0,.79,s*.48,2.24,.075,.14,ivory);
 }
 O(boat,0,.82,0,1.39,ivory,.14,.64);
 B(boat,.29,3.58,0,.52,.24,.043,0xfe4842);
}

export function observatory(astro,sat,tools){
 const {line:L,drum:D,box:B,ring:R,orb:O,halo}=tools;
 B(astro,0,.07,-.82,1.58,1.86,.61,0x8588b0);
 for(const s of sides){
  D(astro,s*1.06,1.63,0,.34,.25,brass,'metal',0,0,Math.PI/2);
  D(astro,s*.49,-1.31,0,.452,.2,0x8185bf,'metal');
  B(astro,s*.49,-2.11,.15,.82,.37,1.17,0x50527a);
  O(astro,s*1.98,-.25,0,.38,ivory,.34,.45);
  B(astro,s*.45,.91,.41,.13,.58,.33,0xff894a);
  D(astro,s*.52,.42,-1.19,.26,1.45,ivory);
  for(let i=0;i<4;i++){
   const x=s*(1.44+i*.79);
   B(sat,x,0,0,.78,.12,2.16,0x2249a0,'glass');
   for(let j=-3;j<=3;j++)B(sat,x,0,j*.34,.76,.14,.026,0x7dcfff,'shine');
   for(let j=-1;j<=1;j++)B(sat,x+j*.38,0,0,.024,.13,2.17,ivory);
  }
  B(sat,s*2.37,0,0,3.24,.085,.11,brass);
 }
 D(astro,0,.87,0,.91,.23,0x56558f,'metal');
 for(let j=0;j<4;j++)B(astro,j*.16-.23,.03,.772,.095,.136,.032,[brass,0xee6176,0x79feff,ivory][j],'shine');
 L(astro,[.63,.84,-1],[.63,2.74,-1],.056,iron);
 halo(astro,.63,2.75,-1,1.14,0xff696c);
 for(let j=-2;j<=2;j++)R(sat,0,j*.46,0,.953,j%2?ivory:brass);
 const dish=group(sat,0,1.09,0);dish.rotation.z=.41;
 skin(dish,32,7,(u,v)=>[v*Math.sin(u*tau),v*v*.5,v*Math.cos(u*tau)],new T.MeshStandardMaterial({side:T.DoubleSide,color:ivory,metalness:.36,roughness:.36}));
 D(dish,0,.48,0,.052,.96,iron);O(dish,0,1,0,.126,brass);
}
