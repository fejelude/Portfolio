import * as T from '../vendor/three-r160.1.mjs';
import {group,tau,clamp} from '../sculpt.mjs';

const places=['Neon Crossing','Midnight Arcade','Skyline Station'];
const signs=[['ゲーム','夜市','24H','喫茶','本屋','東京'],['ARCADE','ラーメン','KARAOKE','音楽','ゲーム','2F'],['新宿','渋谷','LINE 02','駅','東京','METRO']];
const pink=0xff68bf,cyan=0x85eeff,ivory=0xffedbb,ink=0x161936;
export function build({root,api,scene,hot,preview,light,state,set,rand,box:B,orb:O,drum:D,sign,line:L,halo,shadow}){
 set(0,2.6,-4,15,.053,.19);state.min=-.1;state.max=1.1;
 scene.background=new T.Color(0x43265d);scene.fog=new T.FogExp2(0x603774,.043);
 const labels=[],moving=[],windows=[],train=group(root),junction=group(root);
 B(root,0,-.16,0,45,.27,92,ink);
 for(let k=-19;k<19;k++)B(root,0,.002,k*1.7,.095,.018,.82,ivory);
 for(const s of [-1,1]){
  B(root,4.8*s,.13,0,2.38,.26,64,0x475079);
  B(root,3.56*s,.24,0,.085,.08,64,cyan,'shine');
  for(let i=0;i<8;i++){
   const z=12-6*i;
   const shop=group(root,8.5*s,0,z);shop.rotation.y=-s*Math.PI/2;
   const h=8+rand()*12;
   B(shop,0,h/2,0,5.74,h,5.85,0x272045);
   for(let j=0;j<Math.floor(h-4);j++){
    for(let x=-2;x<=2;x++)B(shop,x,j+4.5,2.95,.54,.53,.051,rand()>.7?ivory:rand()>.51?0x644eab:0x295985,'shine');
    if(j%3===0)B(shop,0,j+4,3,5.72,.14,.42,0x483665);
   }
   const color=i%2?cyan:pink;
   B(shop,0,2.9,3.38,5.94,.19,.91,color,'shine');
   B(shop,0,1.47,3,5.7,2.39,.11,i%2?0x526ca1:0x914678);
   for(let x=-2;x<=2;x++)B(shop,x,1.47,3.1,.087,2.6,.14,ink);
   for(let j=0;j<3;j++)B(shop,0,.56+j*.66,3.09,5.56,.08,.08,ivory,'shine');
   for(let j=0;j<4;j++)O(shop,j-1.59,2.49,3.75,.19,i%2?pink:ivory,.28,.19,'shine');
   const ad=group(shop,-2.1,5.29,3.65);ad.rotation.y=s*Math.PI/2;
   B(ad,0,0,0,1.85,3.7,.18,ink);
   for(let j=0;j<6;j++)B(ad,0,j*.54-1.35,s*.13,1.48,.23,.05,color,'shine');
   const row=group(shop,0,3.57,3.19);
   if(!preview||i<5){
    const items=signs.map((district,n)=>{
     const label=sign(row,district[(i+(s===1?0:2))%6],0,0,.01*n,5.21,1.02,i%2?'#89ffff':'#ff93d1');
     label.visible=n===0;return label;
    });
    labels.push(items);
   }
   hot(shop,()=>change((area+1)%3));
   const pole=group(root,4.21*s,0,z-2.5);
   D(pole,0,3.46,0,.095,6.92,ink);B(pole,0,6.57,0,1.62,.093,.09,ink);
   B(pole,-s*.63,6.42,0,.79,.16,.25,ivory,'shine');
   if(i<7)for(const x of [-.42,.42]){
    L(pole,[x,6.5,0],[x,6.13,-3],.035,ink);L(pole,[x,6.13,-3],[x,6.5,-6],.035,ink);
   }
   for(let j=0;j<4;j++){
    const x=rand()*2.95-1.47;
    B(root,s*(1.86+x),.026,z+rand()*3,.08+rand()*.29,.012,rand()*4+.3,i%2?0x244368:0x4c2858);
   }
   windows.push(ad);
   if(!preview||i<4){
    halo(pole,-s*.63,6.27,0,3.7,ivory,.37);
    halo(row,0,.05,.28,4.2,color,.21);
    const awning=group(shop,0,2.48,3.51);
    if(i%3===1){
     for(let n=0;n<10;n++)B(awning,n*.56-2.53,0,.21,.56,.12,.92,n%2?ivory:0xd3386a,'',.37);
    }else{
     const drinks=group(shop,1.82,1.35,3.53);
     B(drinks,0,0,0,1.37,2.43,.79,i%2?0x3465bb:0xc94369);
     B(drinks,0,.31,.4,1.14,1.34,.04,0xc5ffff,'shine');
     for(let r=0;r<3;r++)for(let k=0;k<5;k++)D(drinks,k*.216-.432,r*.417-.11,.46,.086,.23,[0xd4546b,0x35688e,0xc2993b][(k+r)%3]);
     B(drinks,0,-.77,.43,.9,.28,.07,ink);
     hot(drinks,()=>{api.say('Got a melon soda for the ride :)');api.beep()});
    }
   }
  }
  for(let i=0;i<3;i++){
   const car=hot(group(root),()=>{rush=1;api.beep()});
   B(car,0,.62,0,1.44,.65,2.71,i%2?0xffc658:0x807fdc,'metal');
   B(car,0,1.11,-.09,1.17,.53,1.65,0x27385f,'glass');B(car,0,1.4,-.08,1.25,.08,1.63,ivory);
   for(const x of [-.49,.49]){
    B(car,x,.64,1.39,.31,.18,.09,ivory,'shine');B(car,x,.68,-1.38,.41,.21,.09,pink,'shine');
    for(const z of [-.86,.86])D(car,x*1.37,.38,z,.319,.24,0x09091e,'',0,0,1.57);
   }
   shadow(car,0,.05,0,2.6,4.3,0x070516,.94);
   for(const x of [-.49,.49])halo(car,x,.64,1.42,1.8,ivory,.82);
   car.rotation.y=s===1?0:Math.PI;moving.push({car,s,i});
  }
  for(let i=0;i<8;i++)B(root,s*(rand()*6+4),6,-24-i*2,4,10+rand()*19,5,0x473562);
 }
 for(let i=-5;i<=5;i++)B(junction,i*.61,.055,1,.38,.03,2.61,0xaff3ff);
 B(root,0,4.04,-10,23,.63,2.84,0x413953);
 for(const x of [-4.64,4.64])B(root,x,1.98,-10,.68,4,1.72,ink);
 for(let i=-3;i<=3;i++){
  B(train,i*4,5.26,-10,3.91,1.72,2.12,0xacaee5);
  B(train,i*4,4.77,-8.92,3.91,.23,.069,pink,'shine');
  for(let j=-1;j<=1;j++)B(train,i*4+j,5.54,-8.9,.81,.66,.047,ivory,'shine');
 }
 for(const y of [6.67,6.8])B(root,0,y,-10,32,.033,.033,ink);
 const signal=group(root,3.64,0,-1.6),bulbs=[];
 D(signal,0,2.35,0,.099,4.67,ink);B(signal,-.92,4.6,0,2.1,.098,.098,ink);
 B(signal,-1.7,4.41,0,1.58,.62,.38,ink);
 for(let i=0;i<3;i++){
  const g=group(signal,i*.47-2.17,4.42,.24);
  const tone=[0x64ffca,0xffc852,0xff4f77][i];
  O(g,0,0,0,.185,tone,.185,.095,'shine');halo(g,0,0,.09,1.39,tone,.75);bulbs.push(g);
 }
 hot(signal,()=>{traffic=!traffic;trafficBtn?.setAttribute('aria-pressed',traffic);if(trafficBtn)trafficBtn.textContent=traffic?'Traffic on':'Traffic off'});
 hot(train,()=>change(2));
 const drops=new T.InstancedMesh(new T.BoxGeometry(.012,.26,.012),new T.MeshBasicMaterial({transparent:true,opacity:.47,color:cyan}),preview?110:610);
 drops.frustumCulled=false;root.add(drops);
 const flash=new T.InstancedMesh(new T.OctahedronGeometry(.086),new T.MeshBasicMaterial({color:0xffde9a}),84);
 flash.frustumCulled=false;root.add(flash);
 const temp=new T.Object3D();
 // The wet road samples the neon strips in perspective, broken up into puddles.
 const surface=new T.Mesh(new T.PlaneGeometry(7.1,60),new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{time:{value:0},rain:{value:1}},
  vertexShader:'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;uniform float time,rain;
  void main(){
    float noise=fract(sin(dot(floor(v*vec2(18.,81.)),vec2(34.1,9.8)))*4724.);
    float x=v.x+sin(v.y*89.+time)*.13*rain+noise*.2;
    float strip=pow(abs(x)*.25,1.65)+.23*noise;
    vec3 hue=mix(vec3(.12,.64,.98),vec3(1.,.1,.57),.5+.5*sin(v.y*.78+sign(x)*3.+.2*time));
    gl_FragColor=vec4(hue*strip,.22+rain*.43);
  }`
 }));surface.rotation.x=-Math.PI/2;surface.position.y=.04;root.add(surface);
 let festival=false,traffic=true,rush=0,speed=1,weather=65,area=0,t=0,picker;
 function change(i){
  ride=false;rideButton?.setAttribute('aria-pressed',false);area=i;if(picker)picker.value=i;
  for(const set of labels)set.forEach((l,n)=>l.visible=n===i);
  state.distance=15;state.target.set(0,[2.6,2.3,4.3][i],[-4,-.74,-10][i]);state.yaw=[.053,-.32,.19][i];state.pitch=[.19,.084,.29][i];
  api.discover('district-'+i,places[i]+'. '+['Tap a taxi.','Try the fireworks.','Watch for the train.'][i]);
 }
 let taxi,pan,mileage=0,trafficBtn,ride=false,rideButton;
 return {stop(){if(ride)change(area)},reset(){ride=false;rideButton?.setAttribute('aria-pressed',false)},pan(dx){pan.updateValue(+pan.value+dx);state.yaw=pan.value*.007},controls(){
  picker=api.select('Neighborhood',places.map((s,i)=>[i,s]),v=>change(+v));api.button('Discover this district',()=>change(area));
  rideButton=api.button('Ride along',b=>{
   if(ride){change(area);return}
   if(!traffic)trafficBtn.click();
   taxi=moving.slice(0,3).reduce((a,b)=>Math.abs(a.car.position.z)<Math.abs(b.car.position.z)?a:b).car;
   ride=true;b.setAttribute('aria-pressed',true);state.zoom=1;
   api.say('Following the taxi. Tap Ride along to get off.');
  },false);
  api.button('Fireworks',b=>{festival=!festival;b.setAttribute('aria-pressed',festival);state.target.y=festival?5.58:[2.6,2.3,4.3][area]},false);
  api.button('Street view',()=>{change(area);state.zoom=1;state.distance=11;state.pitch=.074});
  api.range('Rain',0,100,65,5,v=>weather=v);
  api.select('Time',[[0,'Midnight'],[1,'Sunrise'],[2,'Blue hour']],v=>{
   scene.background.set([0x43265d,0xffb499,0x3963a6][v]);scene.fog.color.copy(scene.background);light.sun.intensity=[2,4,1.4][v];
  });
  api.select('Neon theme',[[0,'Rose'],[1,'Sunset'],[2,'Mint']],v=>{light.rim.color.set([pink,ivory,cyan][v]);light.sun.color.copy(light.rim.color)});
  trafficBtn=api.button('Traffic on',b=>{traffic=!traffic;b.textContent=traffic?'Traffic on':'Traffic off';b.setAttribute('aria-pressed',traffic)},true);
  api.range('Motion',.25,2,1,.25,v=>speed=v);
  pan=api.range('View pan',-80,80,0,1,v=>state.yaw=v*.007);
 },update(dt){
  t+=dt*speed;rush=clamp(rush-dt);
  const phase=t%11,brake=phase<6?1:phase<7.5?(7.5-phase)/1.5:phase<9.8?0:(phase-9.8)/1.2;
  bulbs.forEach((g,i)=>g.visible=i===(phase<6||phase>9.8?0:phase<7.5?1:2));
  mileage+=traffic?dt*(speed*4.7+rush*7)*brake:0;
  surface.material.uniforms.time.value=t;surface.material.uniforms.rain.value=weather/100;
  train.position.x=20*Math.sin(t*.48);
  windows.forEach((o,i)=>o.scale.y=.82+.18*Math.sin(i+t*3));
  for(const {car,s,i} of moving){car.position.set(s*1.69,.025,s*((mileage+i*14+5)%42-22))}
  if(ride){
   const z=taxi.position.z;
   state.yaw=.09;state.pitch=.22;state.distance=5.9;state.target.set(-1.69,1.25,z-.75);
   if(z>13||z< -16){change(area);state.distance=15;api.say('Back at the crossing.')}
  }
  drops.count=Math.floor((preview?110:api.tier()==='Low'?260:610)*weather/100);
  for(let i=0;i<drops.count;i++){
   temp.position.set(Math.sin(i*82)*4.8,12-(i*22.16+13*t)%12,Math.cos(i*73)*14-2);
   temp.updateMatrix();drops.setMatrixAt(i,temp.matrix);
  }
  drops.instanceMatrix.needsUpdate=true;
  flash.visible=festival;
  if(festival){
   for(let i=0;i<flash.count;i++){
    const j=i%3,r=(t+j*.51)%1.65;
    temp.position.set(j*2-2+Math.cos(i*2.4)*r*2,9+j*.9+Math.sin(i*2.4)*r*2-r*r,-9-j*3);
    temp.updateMatrix();flash.setMatrixAt(i,temp.matrix);
   }
   flash.instanceMatrix.needsUpdate=true;
  }
 }};
}
