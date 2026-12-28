import * as T from '../vendor/three-r160.1.mjs';
import {group,seed,tau} from '../sculpt.mjs';
import {relief} from './terrain.mjs';

const sides=[-1,1],snow=0xe9f6ff,slate=0x3b4069,ink=0x1f1a38,honey=0xffc677,cyan=0x55ecff,pink=0xff6ca9;

// Break up reflected sign colours with the same surface relief that scatters the key light.
export function pavement(id,root,profile,tools,motion){
 const asphalt=new T.MeshStandardMaterial({
  color:0x302f54,metalness:.39,roughness:.37,...relief(profile.texture,6,seed(127))
 });
 const t={value:0};
 asphalt.normalScale.setScalar(.24);
 asphalt.onBeforeCompile=s=>{
  s.uniforms.t=t;
  s.vertexShader='varying vec2 road;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n road=position.xy;');
  s.fragmentShader='varying vec2 road;uniform float t;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   vec2 q=road+(texture2D(normalMap,vNormalMapUv).xy-.5)*1.42;
   float strips=pow(.5+.5*cos(q.x*1.04),6.)+pow(.5+.5*sin(q.y*1.56),8.);
   float pools=sin(q.x*.5+q.y*.4+.32*cos(t*2.))*.5+.5;
   float ripples=.62+.19*cos(q.y*22.+q.x*2.)+.15*cos(q.y*41.-t);
   vec3 neon=mix(vec3(.23,.009,.14),vec3(.005,.18,.26),pools);
   totalEmissiveRadiance+=neon*strips*ripples;
  `);
 };
 const road=new T.Mesh(new T.PlaneGeometry(27.94,27.94),asphalt);
 road.rotation.x=-Math.PI/2;road.position.y=.012;road.receiveShadow=true;root.add(road);
 motion.push((time,dt,v=1)=>{t.value=time;road.visible=v>.93});
 const {drum:D,box:B,line:L,halo,sign}=tools;
 if(id===0){
  // The shopping street behind the arcade is visible when the model turns.
  for(const s of sides){
   for(let j=0;j<3;j++){
    const x=s*(2.15+j*3.88);
    D(root,x,2.46,-10,.066,4.92,ink);
    B(root,x,4.53,-10,.16,.121,1.39,slate);
    if(j===2)continue;
    for(let k=0;k<3;k++){
     const point=u=>[x+s*3.88*u,4.65-u*(1-u)*1.8,-10+k*.5-.5];
     for(let i=0;i<10;i++)L(root,point(i/10),point((i+1)/10),.035,ink);
    }
   }
   for(let i=0;i<6;i++){
    const x=s*(3+i*1.12);
    B(root,x,.95,-9.93,1.06,1.52,.2,slate);
    B(root,x,1.16,-10.05,.89,.73,.062,i%2?pink:honey,'shine');
    B(root,x,1.89,-10.04,1.11,.09,.87,i%2?0xa62255:0xf8ddaf,'',.31);
    D(root,x,1.44,-10.36,.166,.38,i%2?0xff4758:honey,'shine');
   }
   sign(root,s<0?'ラーメン':'東京',s*5.8,2.56,-10.1,3.7,.96,'#ffd58c','#502141',Math.PI);
   halo(root,s*5.8,1.6,-10.63,5,pink,.58);
   for(let i=0;i<7;i++){
    B(root,s*(3+i),.026,10.14,.93,.045,.22,slate);
    for(let j=0;j<5;j++)B(root,s*(2.69+i+j*.15),.056,10.14,.064,.016,.18,ink);
   }
  }
 }
}

export function glassTower(parent,h,variant,tools,profile){
 const {line:L,ring:R,drum:D,halo}=tools;
 const n=variant===1?8:12,levels=Math.ceil(h*1.5);
 // A tapered, twisting curtain wall. The mullions follow the actual floor contours.
 const point=(i,j)=>{
  const f=j/levels,a=i*tau/n+f*(variant===1?1.37:-.69);
  const r=(2.43-.96*f+.17*Math.sin(f*7))*(1+.093*Math.cos(i*tau/n*3));
  return [r*Math.sin(a),f*h,r*Math.cos(a)];
 };
 const vertices=[],color=[],indices=[];
 for(let j=0;j<=levels;j++){
  for(let i=0;i<n;i++){
   const p=point(i,j);
   vertices.push(...p);
   const shade=new T.Color([0x214572,0x494491,0x19799e,0x242951][(j+i*4)%4]);
   shade.multiplyScalar(.64+.48*Math.sin(i*1.4+j*.3)).toArray(color,color.length);
   if(j===levels)continue;
   const a=i+j*n,b=(i+1)%n+j*n;
   indices.push(a,b,a+n,b,b+n,a+n);
   L(parent,p,point(i,j+1),.069,i%3?slate:variant===1?cyan:pink,i%3?'metal':'shine');
   L(parent,p,point(i+1,j),.065,j%5===0?cyan:slate,j%5===0?'shine':'metal');
   if((j*7+i*3)%11<4)L(parent,point(i+.17,j+.2),point(i+.61,j+.2),.081,j%2?honey:snow,'shine');
  }
 }
 const glass=new T.BufferGeometry();
 glass.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 glass.setAttribute('color',new T.Float32BufferAttribute(color,3));glass.setIndex(indices);glass.computeVertexNormals();
 const mesh=new T.Mesh(glass,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,metalness:.39,roughness:.18,...relief(profile.texture,.012,seed(910))}));
 mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
 D(parent,0,h,0,1.72,.35,slate,'metal');R(parent,0,h+.15,0,1.61,cyan);
 D(parent,0,h+.49,0,.74,.83,ink);D(parent,0,h+1.4,0,.075,2.4,slate);
 halo(parent,0,h+2.58,0,2.6,pink);
}

export function winterShop(g,i,tools){
 const {box:B,line:L,drum:D,sign,halo}=tools;
 const timber=[0x924150,0x573c59,0x8b5744,0x505689][i];
 B(g,0,1.32,0,4.24,2.64,4.3,timber);
 for(const s of sides){
  for(let j=-2;j<=2;j++){
   B(g,j*.74,1.41,s*2.17,.64,1.69,.067,j%2?honey:0xffdc9d,'shine');
   B(g,j*.74,1.41,s*2.22,.051,1.71,.064,timber);
   B(g,s*2.14,1.61,j*.71,.061,.93,.51,honey,'shine');
  }
  for(let j=0;j<3;j++)B(g,0,1.15+j*.44,s*2.21,4.18,.06,.061,timber);
  D(g,s*1.97,1.42,2.36,.118,2.83,ink);
  B(g,s*1.18,3.29,0,2.86,.23,5.19,slate,'',0,0,-s*.49);
  B(g,s*1.18,3.47,0,2.86,.25,5.22,snow,'',0,0,-s*.49);
  for(let j=-6;j<=6;j++){
   L(g,[0,3.91,j*.4],[s*2.51,2.67,j*.4],.11,ink);
   D(g,s*2.39,2.65,j*.4,.097,.14*(2+Math.cos(j*7)),snow);
  }
  halo(g,0,1.21,2.46*s,5.2,0xff993d,.53);
 }
 for(let j=-9;j<=9;j++)B(g,j*.212,2.61,0,.21,2.42-Math.abs(j)*.232,4.33,timber);
 sign(g,['분식','카페','서점','꽃집'][i],0,2.59,2.34,2.42,.84,'#ffe9be','#3b2439');
 B(g,-1.38,3.95,-.69,.66,1.56,.72,0x955960);
 B(g,-1.38,4.8,-.69,.82,.18,.92,snow);
}

export function railDetail(rail,train,tools){
 const {box:B,drum:D,line:L,halo}=tools;
 for(let i=-13;i<=13;i++)B(rail,i,3.06,0,.21,.09,1.71,0x776689);
 for(const s of sides){
  B(rail,0,3.16,s*.66,26.9,.123,.092,slate,'metal');
  B(rail,0,2.42,s*1.23,26.9,.137,.117,0xbf6079);
  for(let j=-1;j<=1;j++){
   const x=j*4;
   B(train,x,4.73,0,2.52,.16,1,slate);
   for(const k of sides){
    B(train,x+k*1.62,3.94,s*.99,.38,1.13,.055,0x90abce);
    D(train,x+k*1.21,3.29,s*.83,.21,.32,ink,'',Math.PI/2);
   }
  }
  B(train,s*5.96,4.04,0,.06,.74,1.63,slate,'glass');
  halo(train,6.04,3.68,s*.64,1.46,honey);
 }
 for(let x=-12;x<=12;x+=6){
  D(rail,x,4.36,-1.13,.073,3.59,ink);
  B(rail,x,5.94,-.36,.122,.14,1.63,slate);
  L(rail,[x,5.36,-1.09],[x,5.94,0],.079,slate);
  if(x<12)L(rail,[x,5.82,0],[x+6,5.82,0],.046,ink);
 }
}
