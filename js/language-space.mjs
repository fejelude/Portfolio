import * as T from './vendor/three-r160.1.mjs';
import {group,kit,lights,free,tau,ease,seed} from './sculpt.mjs';
import {LANGUAGES} from './digital-workshop-languages.mjs';

function pagoda(){
 const scene=new T.Scene(),world=group(scene),base=group(world),trees=group(world);
 const camera=new T.OrthographicCamera(-6,6,3,-3,.1,90);
 const {sun,rim,ambient}=lights(scene);
 sun.position.set(-5,8,3);rim.color.setHex(0xff9bbc);rim.intensity=3;
 const {drum,orb,box,line,ring,halo,shadow,finish}=kit(scene,false,2);
 const ink=0x173049,slate=0x436578,vermillion=0xcc3943,brass=0xffba65,warm=0xffdfa2;
 const floors=[],lamps=[],windows=[],rand=seed(177);
 // Sample swept roof tiles with eaves that curve back up at the corners.
 function canopy(g,width){
  const points=[],indices=[];
  for(let side=0;side<4;side++){
   const a=side*tau/4,s=Math.sin(a),c=Math.cos(a);
   for(let j=0;j<7;j++){
    let last;
    for(let i=0;i<=24;i++){
     const u=i/12-1,v=j/6,r=width*(.17+.83*v);
     const y=.68+.52*(1-v)**2+.17*u**4*v*v;
     const p=[(c*u+s)*r,y,(c-s*u)*r],id=points.length/3;
     points.push(...p);
     if(i&&j)indices.push(id-26,id-1,id,id-26,id,id-25);
     if(last&&j===6)line(g,last,p,.042,brass,'metal');
     if(j&&i%3===0)line(g,points.slice((id-25)*3,(id-25)*3+3),p,.019,slate,'metal');
     last=p;
    }
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals();
  const roof=new T.Mesh(geo,new T.MeshStandardMaterial({color:ink,side:T.DoubleSide,metalness:.31,roughness:.41}));
  g.add(roof);
 }
 function lantern(parent,x,y,z,size){
  const g=group(parent,x,y,z);g.scale.setScalar(size);
  drum(g,0,0,0,.13,.35,warm,'shine');
  for(const side of [-1,1])drum(g,0,side*.184,0,.16,.058,vermillion);
  lamps.push(halo(g,0,0,.04,1.52,0xff8938));
 }
 for(let i=0;i<5;i++){
  const g=group(world,0,0,-.48),w=1-i*.084;
  floors.push(g);
  box(g,0,.32,0,1.7*w,.73,1.7*w,vermillion);
  box(g,0,.06,0,2.18*w,.14,2.18*w,ink);
  box(g,0,.59,0,2.06*w,.13,2.06*w,vermillion);
  const lights=group(g);windows.push(lights);
  for(let j=0;j<4;j++){
   const face=group(g),paper=group(lights);
   face.rotation.y=paper.rotation.y=j*tau/4;
   box(paper,0,.33,.863*w,1.53*w,.4,.016,warm,'shine');
   for(let k=-4;k<=4;k++)box(face,k*.208*w,.33,.89*w,k%2?.027:.069,.46,.062,0x752535);
   for(let k=-2;k<=2;k++)box(face,k*.435*w,.63,1.02*w,.09,.105,.34,brass,'metal');
   box(face,0,.37,.917*w,1.7*w,.028,.034,vermillion);
  }
  canopy(g,1.35*w);
  for(const s of [-1,1])lantern(g,s*1.07*w,.505,1.04*w,.55);
 }
 const spire=group(world,0,0,-.48);
 drum(spire,0,.28,0,.033,.87,brass,'metal');
 for(let i=0;i<6;i++)drum(spire,0,i*.083,0,.174-i*.019,.043,brass,'metal');
 orb(spire,0,.72,0,.082,warm);halo(spire,0,.72,0,.67,0xffcf8d);
 // Three terraces, entrance steps and stepping stones.
 for(let j=0;j<3;j++)drum(base,0,-.37+j*.137,-.27,2.51-j*.21,.155,j===2?0x417674:ink);
 for(let i=0;i<9;i++)box(base,0,-.023-i*.05,1.02+i*.231,1.15,.091,.28,i%2?slate:0x66818d);
 for(let i=0;i<27;i++){
  const a=tau*i/27;
  orb(base,Math.cos(a)*2.45,-.37,Math.sin(a)*2.45-.27,.34,rand()>.5?slate:0x365161,.125+rand()*.24,.34);
 }
 shadow(base,0,-.008,-.48,3.7,3.7);
 for(const s of [-1,1]){
  for(let i=0;i<4;i++){
   const z=.63+i*.68;
   drum(base,s*.87,.06-i*.095,z,.044,.62,vermillion);
   lantern(base,s*.87,.44-i*.095,z,.83);
  }
  const tree=group(trees,s*2.52,-.52,s*.73-.55);
  drum(tree,0,-.1,0,1.09,.37,slate);
  drum(tree,0,.08,0,1.03,.1,0x548175);
  const trunk=[.16*s,1.02,0];
  line(tree,[0,0,0],trunk,.19,0x633644);
  for(let branch=0;branch<13;branch++){
   const b=branch*2.4,r=.32+rand()*.68;
   const tip=[Math.cos(b)*r+.45*s,1.38+rand()*.89,Math.sin(b)*r];
   line(tree,trunk,tip,.076,0x742c4a);
   for(let n=0;n<17;n++){
    const dx=rand()-.5,dz=rand()-.5;
    orb(tree,tip[0]+dx,tip[1]+rand()*.45-.61*dx*dx,tip[2]+dz,.11+rand()*.19,
      [0xff8eb6,0xffc2c5,0xffdfd6,0xce5290][n%4],.116,.16);
   }
  }
  for(let i=0;i<5;i++)orb(tree,s*(rand()-.5),.17,rand()-.5,.32,0x487d6c,.29,.31);
 }
 const pond=group(world,0,-.65,0);
 drum(pond,0,-.14,0,3.94,.28,0x23406a,'glass');
 ring(pond,0,.02,0,3.93,0x75daeb);
 const ripples=[];
 for(const s of [-1,1]){
  const g=group(pond,s*1.75,.025,2.37);ring(g,0,0,0,.49,0x6be4f3);ring(g,0,0,0,.29,0x68a6eb);ripples.push(g);
 }
 const dust=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0xffbbd3}),88);
 scene.add(dust);dust.frustumCulled=false;
 const dummy=new T.Object3D();finish();
 let height=3,day=0;
 return {scene,camera,draw({t,dt,cue,value,x,y,taps,still}){
  const a=still||!dt?1:1-Math.exp(-dt*7);
  height+=(value-height)*a;day+=(taps%2-day)*a;
  sun.intensity=1.85+day*2.14;ambient.intensity=1.21+day*1.1;
  rim.intensity=2.89-day;sun.color.setRGB(1,.73+day*.26,.71+day*.24);
  const h=6.65+.69*(height-2)+Math.max(0,-y)*.72,target=.06+height*.39;
  camera.top=h/2;camera.bottom=-h/2;camera.left=-h*216/224;camera.right=-camera.left;camera.updateProjectionMatrix();
  camera.position.set(4+x*5,5.2+height*.43-y*2,12);camera.lookAt(0,target,0);
  world.rotation.y=-.24+.13*Math.sin(t*.56);
  const grow=cue(2,1.6);base.scale.setScalar(.01+.99*grow);
  pond.scale.setScalar(.82+.18*grow);
  ripples.forEach((g,i)=>g.scale.setScalar(.8+.21*Math.sin(3*t+i)));
  const rise=cue(4,5);
  floors.forEach((g,i)=>{
   const p=ease(rise*height-i);
   g.visible=p>.001;g.scale.set(.78+.22*p,p,.78+.22*p);g.position.y=i*.89*p;
   windows[i].visible=cue(9+i*.45,2.5)>.34&&day<.65;
  });
  spire.scale.setScalar(cue(7,2));spire.position.y=(height-1)*.89+1.16;
  trees.scale.y=.01+.99*cue(8,2.5);trees.rotation.z=.012*Math.sin(t*2.1);
  lamps.forEach((g,i)=>g.material.opacity=cue(10,3)*(1-.95*day)*(.71+.15*Math.sin(t*4+i)));
  for(let i=0;i<dust.count;i++){
   dummy.position.set(5*Math.sin(5.14*i)+.66*Math.sin(t+i),4.8-(i*.48+t*.55)%5.74,3*Math.sin(i*.98));
   dummy.scale.set(.055,.013,.028);dummy.rotation.set(t+i,t*.84+i,i*.3+t);
   dummy.updateMatrix();dust.setMatrixAt(i,dummy.matrix);
  }
  dust.instanceMatrix.needsUpdate=true;dust.visible=cue(8,2)>.3;
  return day;
 }};
}

// The function in the editor is also the distance field compiled by the GPU.
// Only its first declaration becomes a uniform so the slider never recompiles it.
const flower=LANGUAGES[7].code.slice(LANGUAGES[7].code.indexOf('float flower'));
const fragmentShader=`
varying vec2 vUv;
uniform float petals, uTime, uOpen, shift;
uniform vec2 pointer;
${flower}
mat2 spin(float a) {
  return mat2(cos(a), -sin(a), sin(a), cos(a));
}
float field(vec3 p) {
  p.xz *= spin(.27*uTime + pointer.x);
  float s = .17 + .83*uOpen;
  p /= s;
  float d = flower(p);
  p.xz *= spin(3.14159 / petals);
  p.y -= .23*length(p.xz);
  d = min(d, .73*flower(p/.73));
  return min(s*d,length(p-vec3(0.,.21*s,0.))-.157*s);
}
vec3 normal(vec3 p){
  vec2 e=vec2(.003,0.);
  return normalize(vec3(
    field(p+e.xyy)-field(p-e.xyy),
    field(p+e.yxy)-field(p-e.yxy),
    field(p+e.yyx)-field(p-e.yyx)));
}
float hash(vec2 p) {return fract(sin(dot(p,vec2(33.81,83.73)))*5334.18);}
vec3 sky(vec2 uv) {
  float d=length(uv-vec2(.47,.18));
  vec3 col=mix(vec3(.11,.09,.32),vec3(.94,.39,.62),exp(-5.*abs(uv.y+.04)));
  col+=vec3(.78,.27,.12)*exp(-d*6.);
  col+=vec3(.76,.63,.31)*(1.-smoothstep(.116,.12,d));
  col+=.21*vec3(.9,.56,.38)*(1.-smoothstep(.001,.004,abs(d-.16)));
  vec2 star=uv*42.;
  col+=.85*step(.89,hash(floor(star)))*(1.-smoothstep(0.,.08,length(fract(star)-.5)));
  for(int i=0;i<3;i++){
    float f=float(i),u=uv.x+f*2.3+.027*pointer.x;
    float mountain=-.065-.035*f+.05*sin(19.*u)+.021*sin(45.*u)+.007*cos(94.*u);
    col=mix(col,vec3(.42,.19,.46)-.095*f,1.-smoothstep(mountain,mountain+.009,uv.y));
  }
  return col;
}
void main(){
  vec2 uv=(vUv-.5)*vec2(1.92857,1.);
  float t=uTime;
  float water=1.-smoothstep(-.145,-.139,uv.y);
  vec2 ref=vec2(uv.x,abs(uv.y+.14)-.14);
  float line=sin(310.*uv.y+sin(61.*uv.y+t)+t*2.);
  ref.x+=water*(.018*sin(185.*uv.y+t)+.009*line);
  vec3 color=sky(ref)*(1.-.31*water);
  color+=water*(.12+.12*line)*exp(-6.*abs(uv.x-.45));
  float angle=.34+.18*pointer.y+.035*cos(t*.56);
  vec3 ro=vec3(-.47, .24+3.24*sin(angle),3.24*cos(angle));
  vec3 target=vec3(.35,.26,0.);
  vec3 front=normalize(target-ro);
  vec3 side=normalize(cross(front,vec3(0,1,0)));
  vec3 up=cross(side,front);
  vec3 rd=normalize(front+ref.x*side+ref.y*up);
  vec3 backdrop=color;
  float total=1.74,glow=0.;
  bool hit=false;
  for(int i=0;i<59;i++){
    vec3 p=ro+rd*total;
    float d=field(p);
    if(d<.003){hit=true;break;}
    if(total>4.68)break;
    glow+=.0017/(.018+d);
    total+=max(.002,d*.46);
  }
  vec3 p=ro+rd*total;
  if(hit){
    vec3 n=normal(p),light=normalize(vec3(.54,.89,.58));
    float rim=pow(max(0.,1.-abs(dot(n,-rd))),2.4);
    float spec=pow(max(0.,dot(reflect(rd,n),light)),24.);
    float r=length(p.xz);
    vec3 silk=.54+.44*cos(vec3(3.,1.,.3)+r*4.7+n.y*2.+sin(13.*r+.5*t)*.16);
    color=silk*(.55+.46*dot(n,light))+.26*vec3(.41,.28,.73);
    color+=vec3(.54,.85,1.)*(.75*rim+.42*spec)+.06*sin(98.*r);
    color+=vec3(1.,.58,.26)*exp(-6.*r);
  }
  color+=vec3(.41,.28,.53)*min(.5,glow)*uOpen;
  if(hit)color=1.19*(1.-exp(-1.33*max(color,vec3(0.))));
  color=mix(color,backdrop,water*(.61+.14*line));
  color=mix(color,color.bgr,shift*.88);
  gl_FragColor=vec4(color,1.);
}`;

function lotus(){
 const scene=new T.Scene(),camera=new T.Camera();
 const uniforms={petals:{value:6},uTime:{value:0},uOpen:{value:1},shift:{value:0},pointer:{value:new T.Vector2()}};
 const material=new T.ShaderMaterial({uniforms,fragmentShader,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'});
 const screen=new T.Mesh(new T.PlaneGeometry(2,2),material);scene.add(screen);screen.frustumCulled=false;
 return {scene,camera,draw({t,dt,x,y,taps,cue,value,still}){
  uniforms.petals.value=value;uniforms.uTime.value=t;
  uniforms.uOpen.value=cue(3,8);uniforms.pointer.value.set(x,y);
  uniforms.shift.value+=(taps%2-uniforms.shift.value)*(still||!dt?1:1-Math.exp(-dt*6));
 }};
}

function behind(c,t,day){
 function layer(a,b){
  const g=c.createLinearGradient(0,0,0,224);
  g.addColorStop(0,a);g.addColorStop(.62,b);g.addColorStop(1,'#19284f');
  c.fillStyle=g;c.fillRect(0,0,432,224);
 }
 layer('#111539','#735189');
 c.save();c.globalAlpha=day;layer('#5588ca','#ffdba4');c.restore();
 const g=c.createRadialGradient(321,49,0,321,49,52);
 g.addColorStop(0,'#ffedb6');g.addColorStop(.38,'#ffebb5');g.addColorStop(.415,'#ffd3af54');g.addColorStop(1,'#ffd3af00');
 c.fillStyle=g;c.fillRect(264,0,122,120);
 for(let j=0;j<3;j++){
  c.beginPath();c.moveTo(0,224);
  for(let x=0;x<=434;x+=3)c.lineTo(x,105+j*27+14*Math.sin(.04*x+j*3+.06*t)+7*Math.sin(x*.12+j)+2*Math.sin(x*.44));
  c.lineTo(432,224);c.fillStyle=['#48367361','#31255488','#162749a4'][j];c.fill();
 }
}

// Borrow the workshop renderer, including its existing graphics context.
export function languageSpace(renderer){
 const studies=new Map();
 return {
  paint(c,i,input){
   if(i!==0&&i!==7||renderer.getContext().isContextLost())return false;
   if(!studies.has(i))studies.set(i,i===0?pagoda():lotus());
   const model=studies.get(i),day=model.draw(input);
   if(i===0)behind(c,input.t,day);
   const slow=input.state.economy;
   const width=slow?432:innerWidth<650?594:i===7?702:864;
   if(renderer.domElement.width!==width)renderer.setSize(width,Math.round(width*112/216),false);
   renderer.render(model.scene,model.camera);
   c.drawImage(renderer.domElement,0,0,432,224);
   return true;
  },
  dispose(){for(const model of studies.values())free(model.scene);studies.clear()}
 };
}
