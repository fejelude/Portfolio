import * as T from '../vendor/three-r160.1.mjs';
import {tau,group} from '../sculpt.mjs';

// Inverse view rotation keeps each volume fixed in space as the model is turned.
// The ray integral is confined to the local box, never the entire viewport.
export function cloud(parent,profile,rand,motion){
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{tick:{value:0},phase:{value:rand()*40}},
  vertexShader:`
   varying vec3 origin,ray;
   void main(){
    origin=position;
    ray=vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 origin,ray;
   uniform float tick,phase;
   float hash(vec3 p){
    p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
   }
   float n(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
     mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);
   }
   float density(vec3 p){
    vec3 q=p+vec3(phase+tick*.074,0.,0.);
    float d=length(p*vec3(.32,.79,.58))-.66;
    return max(0.,.72*n(q*1.37)+.29*n(q*3.4)+.16*n(q*7.6)-d-.51);
   }
   void main(){
    vec3 dir=-normalize(ray),rgb=vec3(0.);
    float tr=1.,delta=7.8/float(SAMPLES);
    for(int i=0;i<SAMPLES;i++){
     vec3 p=origin+dir*(float(i)+.46)*delta;
     if(any(greaterThan(abs(p),vec3(4.,1.8,2.4))))break;
     float d=density(p);
     if(d>.001){
      float lighting=clamp(.45+(d-density(p+vec3(-.23,.46,.31)))*1.8,.0,1.);
      float a=1.-exp(-4.*d*delta);
      rgb+=mix(vec3(.56,.46,.79),vec3(1.,.97,.87),lighting)*tr*a;
      tr*=1.-a;
     }
     if(tr<.025)break;
    }
    if(tr>.998)discard;
    gl_FragColor=vec4(rgb/(1.-tr),1.-tr);
   }`,defines:{SAMPLES:profile.clouds}
 });
 const mesh=new T.Mesh(new T.BoxGeometry(8,3.6,4.8),material);
 parent.add(mesh);motion.push(t=>material.uniforms.tick.value=t);
 return mesh;
}

export function lightWell(parent,x,y,z,height,radius,color){
 const g=new T.CylinderGeometry(.14*radius,radius,height,32,1,true);
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  uniforms:{tone:{value:new T.Color(color)}},
  vertexShader:`varying vec2 coords;varying vec3 N;void main(){N=normalMatrix*normal;coords=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 coords;varying vec3 N;uniform vec3 tone;
    void main(){float v=coords.y;float mask=pow(max(0.,sin(v*3.14159)),.72)*pow(abs(normalize(N).z),1.6);
     gl_FragColor=vec4(tone,.218*mask*v);}`
 });
 const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.raycast=()=>{};parent.add(mesh);return mesh;
}

export function orrery(grid,planet,index,profile,time){
 const r=[.86,1.27,1.8,1.18,2.55][index];
 const sphere=new T.SphereGeometry(r,profile.edge*24+24,profile.edge*16+12);
 const mat=new T.ShaderMaterial({
  uniforms:{t:time,mode:{value:index}},
  vertexShader:`varying vec3 p,N;void main(){p=normal;N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
  varying vec3 p,N;uniform float t;uniform int mode;
  float swirl(vec3 q){return (sin(q.x+2.*cos(q.z))+sin(q.y+2.*cos(q.x))+sin(q.z+2.*cos(q.y)))*.333;}
  float noise(vec3 q){return .58*swirl(q)+.32*swirl(q*2.6)+.19*swirl(q*7.3)+.096*swirl(q*14.);}
  void main(){
   vec3 n=normalize(p),q=normalize(N);
   float f=noise(n*6.5);
   float limb=pow(1.-abs(q.z),2.2);
   vec3 c=mix(vec3(.33,.077,.22),vec3(1.,.62,.43),.5+.91*f);
   if(mode==1){
    c=mix(vec3(.02,.28,.69),vec3(.26,.68,.44)+f*.33,smoothstep(-.04,.02,f));
    c=mix(c,vec3(.91,.95,1.),max(smoothstep(.74,.9,abs(n.y)+f*.16),smoothstep(.15,.59,noise(n*10.+t*.05))));
   }
   if(mode==2||mode==3){
    float y=n.y+f*.058;
    float band=.54+.21*sin(40.*y)+.12*sin(130.*y)+.12*sin(62.*y);
    c=mode==2?mix(vec3(.54,.17,.09),vec3(1.,.95,.67),band):mix(vec3(.085,.29,.68),vec3(.46,.91,1.),band);
   }
   c*=.25+.84*max(0.,dot(q,normalize(vec3(-.7,.86,.54))));
   c+=limb*vec3(.28,.46,.65);
   if(mode==4)c=mix(vec3(1.,.27,.03),vec3(1.,1.,.62),.67+noise(n*12.+t*.16)*.84-limb*.6);
   gl_FragColor=vec4(c,1.);
  }`
 });
 const mesh=new T.Mesh(sphere,mat);
 planet.add(mesh);mesh.castShadow=index!==4;
 if(index===2){
  const dust=new T.RingGeometry(2,2.98,128,36);
  const color=[];
  const p=dust.attributes.position;
  for(let i=0;i<p.count;i++){
   const r=Math.hypot(p.getX(i),p.getY(i));
   color.push(...new T.Color(0xffdbad).multiplyScalar(.69+.28*Math.cos(r*93)).toArray());
  }
  dust.setAttribute('color',new T.Float32BufferAttribute(color,3));
  const rings=new T.Mesh(dust,new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,vertexColors:true,opacity:.74}));
  rings.rotation.set(1.3,.35,0);planet.add(rings);
 }
 return mesh;
}
