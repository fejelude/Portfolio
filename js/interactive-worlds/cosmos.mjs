import * as T from '../vendor/three-r160.1.mjs';
import {group,tau} from '../sculpt.mjs';

const noise=`
float hash(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float field(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);
}
float cloud(vec3 p){return field(p)*.57+field(p*2.13)*.28+field(p*4.5)*.15;}
`;
function glow(g,geo,uniforms,fragment,props={}){
 const mat=new T.ShaderMaterial({uniforms,vertexShader:`
 varying vec3 v;varying vec3 eye;
 void main(){v=position;eye=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 v;varying vec3 eye;uniform float time,lens,mode,quality;`+noise+'void main(){'+fragment+'}',...props});
 const m=new T.Mesh(geo,mat);g.add(m);return m;
}
export function build({root,scene,state,preview,hot,api,rand,set,halo,orb:O,ring:R,gem:G}){
 const names=['Black hole','Ringed gas giant','Nebula'];
 const u={time:{value:0},lens:{value:1},mode:{value:0},quality:{value:0}};
 set(0,0,0,10,.27,.29);state.min=-1.2;
 const sky=glow(root,new T.SphereGeometry(85,30,16),u,`
 vec3 d=normalize(eye);float k=dot(normalize(-cameraPosition),d);
 float angle=max(.001,1.-k);
 // Bend sampling rays toward the foreground mass.
 if(mode<.5)d=normalize(d+normalize(cameraPosition)*.012*lens/angle);
 vec3 p=d*3.;p.y+=.32*sin(2.*p.x+time*.05);
 float n=cloud(p+time*.017);float c=pow(n,3.);
 vec3 rgb=vec3(.021,.019,.072)+c*mix(vec3(.42,.09,.71),vec3(.13,.46,.81),n);
 if(mode>1.5){
  vec3 pos=p*1.4;pos.y*=1.55;
  for(int i=0;i<8;i++){
   if(float(i)>2.+quality*2.5)break;
   pos+=d*.23;pos.x+=time*.004;
   float fog=smoothstep(.36,.93,cloud(pos+time*.01));
   rgb+=mix(vec3(.48,.13,.25),vec3(.04,.32,.55),.5+.5*sin(pos.y*1.4))*fog*fog*.53;
  }
 }
 vec3 stars=d*245.;float s=hash(floor(stars));
 rgb+=step(.985,s)*max(0.,1.-length(fract(stars)-.5)*2.7)*1.8;
 gl_FragColor=vec4(rgb,1.);
 `,{side:T.BackSide,depthWrite:false});sky.renderOrder=-20;
 const black=group(root),planet=group(root),clouds=group(root);
 const disk=glow(black,new T.RingGeometry(.94,4.63,128,5),u,`
 float r=length(v.xy);float a=atan(v.y,v.x)-time*1.6/sqrt(r);
 float b=field(vec3(cos(a)*3.,sin(a)*3.,r*14.));
 float f=pow(max(0.,1.-(r-.94)/3.69),1.45);
 vec3 c=mix(vec3(.52,.15,.97),vec3(1.,.59,.31),f);
 float lines=.7+.19*sin(85.*r+7.*b)+.4*b;
 gl_FragColor=vec4(c+f*f*.58,lines*f);
 `,{side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 disk.rotation.x=-Math.PI/2;
 glow(black,new T.SphereGeometry(1.57,80,52),u,`
 float f=abs(dot(normalize(v),normalize(-eye)));
 float h=smoothstep(.46,.51,f*lens*.12+f);
 float rim=exp(-abs(f-.45)*22.);
 vec3 c=vec3(1.,.68,.41)*rim*1.9+vec3(.64,.31,.8)*pow(1.-f,2.);
 gl_FragColor=vec4(c,mix(.13,1.,max(h,rim)));
 `,{transparent:true});
 O(black,0,0,0,1.24,0x010105,1.24,1.24,'shine');
 // A second, lensed band bends the back of the disk over the shadow.
 const arc=glow(black,new T.TorusGeometry(1.62,.21,18,128,Math.PI),u,`
 float a=atan(v.y,v.x);
 float filaments=field(vec3(v.xy*11.,time*2.));
 float f=abs(length(v.xy)-1.62);
 vec3 glow=mix(vec3(.52,.24,.95),vec3(1.,.73,.34),.5+.5*cos(a-time));
 gl_FragColor=vec4(glow,(1.-smoothstep(.01,.21,f))*(.35+.64*filaments));
 `,{transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 arc.rotation.z=.14;arc.rotation.x=-.08;
 const streams=group(black);
 for(let i=0;i<(preview?60:270);i++){
  const a=rand()*tau,r=1.6+rand()*2.47;
  G(streams,Math.sin(a)*r,rand()*.12,Math.cos(a)*r,rand()*.027+.006,i%2?0xffccaa:0xc7b4ff,.016,.031,'shine');
 }
 glow(planet,new T.SphereGeometry(1.94,72,48),u,`
 vec3 n=normalize(v);
 float band=sin(n.y*24.+cloud(v*3.+time*.031)*4.);
 float light=.15+.85*max(0.,dot(n,normalize(vec3(-.76,.61,.65))));
 vec3 ink=mix(vec3(.39,.13,.47),vec3(1.,.74,.48),.5+.44*band);
 ink+=vec3(.26,.47,.68)*pow(1.-abs(dot(n,normalize(eye))),3.);
 gl_FragColor=vec4(ink*light+.18*field(v*18.),1.);
 `);
 const hoops=group(planet);hoops.rotation.z=.28;
 for(let i=0;i<17;i++)R(hoops,0,0,0,2.34+i*.085,i%4?0xe6b89a:0x695e99,Math.PI/2,0,0,.36);
 const dust=group(hoops);
 for(let i=0;i<(preview?60:480);i++){
  const r=2.19+rand()*1.7,a=i*2.4;
  G(dust,r*Math.sin(a),rand()*.11,r*Math.cos(a),.012+rand()*.025,i%2?0xffe0a0:0x9f89bd);
 }
 const moon=group(planet);O(moon,0,0,0,.34,0xdabfd1);
 for(let i=0;i<72;i++){
  const a=i*2.4,r=rand()*4;
  G(clouds,Math.cos(a)*r,Math.sin(a)*r,rand()*4-2,rand()*.056+.012,i%2?0xffdbab:0xa9fcff,.031,.036,'shine');
 }
 const nodes=[];
 const orbiters=group(clouds);
 for(let i=0;i<65;i++){
  const theta=i*.485,r=1+rand()*1.5;
  G(orbiters,Math.cos(theta)*r,Math.sin(theta)*r,Math.sin(3*theta)*.44,rand()*.025+.012,0xaceaff);
 }
 for(let i=0;i<3;i++){
  const g=group(clouds,Math.sin(i*tau/3)*2.21,Math.cos(i*tau/3)*1.6,0);nodes.push(g);
  const color=[0xffd291,0x94c7ff,0xf8ecff][i];
  halo(g,0,0,.2,2.07,color,.86);
  if(i===0){const binary=group(g);O(binary,.52,0,0,.12,0xff83ae,.12,.12,'shine');halo(binary,.52,0,0,.95,0xff82b1);g.userData.pair=binary}
  O(g,0,0,0,.19,color,.19,.19,'shine');R(g,0,0,0,.38,0xd8d1ff,0);
  hot(g,()=>{state.target.copy(g.position);state.zoom=2;api.say(['A pair of stars','A blue giant','A tiny white dwarf'][i])});
 }
 for(let i=0;i<3;i++){
  const a=nodes[i],b=nodes[(i+1)%3];
  const geo=new T.BufferGeometry().setFromPoints([a.position,b.position]);
  clouds.add(new T.Line(geo,new T.LineDashedMaterial({color:0xbfb0ff,transparent:true,opacity:.44,dashSize:.08,gapSize:.09})).computeLineDistances());
 }
 let tracking=false,follow;
 let mode=0,speed=1,angle=0,manual=false,select,orbit;
 function visit(i){
  tracking=false;follow?.setAttribute('aria-pressed',false);mode=i;state.target.set(0,0,0);state.zoom=1;if(select)select.value=i;
  api.discover('view-'+i,['Try changing the lensing.','Move the moon in front of the planet.','Tap one of the three stars.'][i]);
 }
 function track(){
  if(mode!==1)visit(1);
  tracking=!tracking;follow?.setAttribute('aria-pressed',tracking);
  if(!tracking){state.zoom=1;state.target.set(0,0,0)}
  else api.say('Following the moon. Move the orbit slider to line up an eclipse.');
 }
 hot(black,()=>visit(1));hot(planet,()=>visit(2));hot(moon,track);
 return {
  controls(){
   select=api.select('Celestial view',names.map((n,i)=>[i,n]),v=>visit(+v));
   api.button('Discover this view',()=>visit(mode));
   follow=api.button('Follow moon',track,false);
   api.button('Let it orbit',()=>{if(mode!==1)visit(1);manual=false});
   orbit=api.range('Moon orbit',0,360,0,1,v=>{if(mode!==1)visit(1);manual=true;angle=v*Math.PI/180});
   api.range('Lensing',.3,1.6,1,.1,v=>u.lens.value=v);
   api.range('Speed',0,2,1,.1,v=>speed=v);
  },
  reset(){manual=false;tracking=false;follow?.setAttribute('aria-pressed',false)},
  update(dt){
   const t=u.time.value+=dt*speed;
   u.quality.value=preview?0:['Low','Medium','High'].indexOf(api.tier());
   u.mode.value=mode;black.visible=!mode;planet.visible=mode===1;clouds.visible=mode===2;
   streams.rotation.y=t*.4;dust.rotation.y=t*.061;orbiters.rotation.z=t*.04;
   nodes[0].userData.pair.rotation.z=t*1.45;arc.scale.setScalar(.97+u.lens.value*.052);
   if(!manual)angle=t*.46;
   moon.position.set(3.8*Math.sin(angle),.88*Math.cos(angle),3.8*Math.cos(angle));
   if(tracking){state.target.copy(moon.position);state.zoom=2.8}
   if(mode===1&&!manual)orbit?.updateValue((angle*180/Math.PI)%360);
   nodes.forEach((g,i)=>g.scale.setScalar(.88+.17*Math.sin(t+i)));
  }
 };
}
