import * as T from '../vendor/three-r160.1.mjs';
import {tau,group} from '../sculpt.mjs';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const offset=(base,a,r,y)=>base.clone().add(v(Math.sin(a)*r,y,Math.cos(a)*r));

// A continuous taper along the curved spine, with a shared vertex ring at every joint.
export function branch(parent,paths,color,steps=5){
 const pos=[],idx=[],uv=[];
 for(const [path,radius,tip] of paths){
  const spline=new T.CatmullRomCurve3(path),n=path.length+2;
  spline.arcLengthDivisions=n*3;
  const frames=spline.computeFrenetFrames(n,false);
  for(let i=0;i<=n;i++){
   const f=i/n,origin=spline.getPointAt(f),r=radius+(tip-radius)*f;
   for(let j=0;j<=steps;j++){
    const a=tau*j/steps;
    const p=origin.clone().addScaledVector(frames.normals[i],r*Math.cos(a)).addScaledVector(frames.binormals[i],r*Math.sin(a));
    const k=pos.length/3;
    pos.push(p.x,p.y,p.z);uv.push(j/steps,f);
    if(i&&j)idx.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1);
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.94,side:T.DoubleSide}));
 mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
 return mesh;
}

function leaves(parent,items,clock,bend,profile){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.48,.16,.42,0,.27,.42,.48,.16,.42,-.33,.11,.77,0,.17,.77,.33,.11,.77,0,-.09,1],3));
 geo.setIndex([0,1,2,0,2,3,1,4,5,1,5,2,2,5,6,2,6,3,4,7,5,5,7,6]);geo.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.81});
 mat.onBeforeCompile=shader=>{
  shader.uniforms.season=clock;shader.uniforms.strength={value:bend};
  shader.vertexShader='uniform float season,strength;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec3 o=instanceMatrix[3].xyz;
   float wave=sin(o.x*2.+season*1.53)+.4*sin(o.z*4.3+season*3.12);
   transformed.y+=wave*position.z*position.z*strength;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.118;');
 };
 const mesh=new T.InstancedMesh(geo,mat,items.length),m=new T.Object3D();
 items.forEach(([p,yaw,pitch,w,d,c,roll],i)=>{
  m.position.copy(p);m.rotation.set(pitch,yaw,roll,'YXZ');m.scale.set(w,d,d);m.updateMatrix();
  mesh.setMatrixAt(i,m.matrix);mesh.setColorAt(i,c);
 });
 mesh.castShadow=profile.edge>1;mesh.receiveShadow=true;
 parent.add(mesh);return mesh;
}
export function tree(g,kind,profile,rand,motion){
 const limb=[],foliage=[],clock={value:0},crown=group(g);
 const bark=kind==='palm'?0xa47041:kind==='pine'?0x4b3848:0x54303e;
 function leaf(p,a,pitch,width,length,tint,roll){
  foliage.push([p,a,pitch,width,length,new T.Color(tint).multiplyScalar(.69+rand()*.47),roll]);
 }
 if(kind==='palm'){
  const top=v(.72,4.41,0);
  limb.push([[v(0,-.2,0),v(.51,1.51,-.32),v(.62,2.74,-.24),top],.25,.117]);
  for(let i=0;i<14;i++){
   const a=i*2.4,r=1.96+rand(),rise=1.14+rand()*.65,arc=1.01+rand()*1.44;
   const get=f=>offset(top,a,r*f,Math.sin(f*2.29)*rise-arc*f*f);
   limb.push([[top,get(.32),get(.65),get(1)],.064,.013]);
   const pairs=7+profile.edge*4;
   for(let j=0;j<pairs;j++)for(const sign of [-1,1]){
    const f=(j+1)/pairs;
    leaf(get(f),a+sign*(1.27-f*.67),.2+.56*f,.201,.15+.89*Math.sin(f*2.8),i%2?0x42ad56:0x68b848,sign*.27);
   }
  }
 }else if(kind==='pine'){
  limb.push([[v(0,-.2,0),v(0,2,0),v(.13,4.3,0)],.17,.024]);
  for(let i=0;i<42;i++){
   const f=i/42,a=i*2.4,root=v(f*.13,1+f*3.08,0),r=1.34*(1-f)+.23;
   const p=offset(root,a,r,-.27+r*.09);
   limb.push([[root,offset(root,a,r*.5,-.24),p],.061,.015]);
   for(let j=0;j<profile.edge*4+5;j++){
    const u=rand();
    leaf(root.clone().lerp(p,u),a+rand()*1.9-.95,-.25-rand()*.35,.21,.32+r*.41,j%3?0xdffaff:0x236077,rand()*.84);
   }
  }
 }else{
  const top=v(rand()*.6-.3,2.24,rand()*.3);
  limb.push([[v(0,-.18,0),v(.081,.64,.05),v(-.13,1.47,-.06),top],.32,.085]);
  for(let i=0;i<6;i++){
   const a=i*2.4+rand()*.35;
   const start=v(0,1.12+i*.13,0),mid=offset(start,a,.42,.63);
   const end=offset(mid,a,.44+rand()*.72,.62+rand()*.65);
   limb.push([[start,mid,offset(end,a,-.27,-.54),end],.139,.043]);
   for(let j=0;j<5;j++){
    const yaw=a+j*1.28,p=offset(end,yaw,.45+rand()*.43,.3+rand()*.7);
    const base=mid.clone().lerp(end,.47+.12*j);
    limb.push([[base,offset(base,yaw,.28,.36),p],.048,.009]);
    const blossom=kind==='sakura',maple=kind==='maple';
    const shades=blossom?[0xffb3d0,0xf372ad,0xffe4e3,0xffa7bd]:maple?[0xfd932b,0xf15536,0xffdb75]:[0x3e904b,0x65ad3d,0x99c94f,0xb6d54c];
    for(let k=0;k<profile.leaves;k++){
     const a=rand()*tau,u=rand()*2-1,r=.89*Math.sqrt(rand()),q=Math.sqrt(1-u*u);
     const point=offset(p,a,r*q,.69*u*r);
     const size=(.26+rand()*.37)*(profile.edge===1?1.36:1);
     leaf(point,a,-u*.84+rand()*.38,size*.86,size,shades[k%shades.length],rand()*2-1);
    }
   }
  }
 }
 branch(crown,limb,bark,profile.edge+4);
 leaves(crown,foliage,clock,kind==='palm'?.26:.19,profile);
 const phase=rand()*tau;
 motion.push(t=>{clock.value=t+phase;crown.rotation.z=.021*Math.sin(t*1.6+phase)+.013*Math.sin(t*.89+phase)});
 return g;
}
