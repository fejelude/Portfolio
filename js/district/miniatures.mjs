import * as T from '../vendor/three-r160.1.mjs';
import {pavement,winterShop,glassTower,railDetail} from './streetscape.mjs';
import {dream,pagoda,observatory,lagoon} from './craft.mjs';
import {landscape,levels} from './terrain.mjs';
import {tree as grow} from './botany.mjs';
import {orrery,cloud as vapor,lightWell} from './air.mjs';
import {doorway,sea} from './elements.mjs';
import {group,kit,seed,clamp,ease,tau,lights,free} from '../sculpt.mjs';

export const names=['Tokyo at Night','Kyoto Spring','Seoul Winter','Shanghai','Tropical Island','HOME','Outer Space'];
const colors=[0xd4aaff,0xffb07a,0xb3edff,0x7ceaff,0xffec9a,0xffdeb2,0x9f8aff];
const small=()=>matchMedia('(max-width: 680px)').matches;
const white=0xfff7df,blue=0x4c447d,pink=0xff78b0,wood=0xab5246,gold=0xffc567,ink=0x221c48,mint=0x62ffff;
const sides=[-1,1];

const finds=['Say hi','Feed the koi','Wake the snowman','Boost the taxis','Sail past the island','Open the door','Do a flip'];
const clues=['Wave to someone','Feed the koi','Wake the snowman','Tap a flying taxi','Find the sailboat','Open the door','Tap the astronaut'];
const key='feje.miniatures.v1';
let unlocked=0;
try{unlocked=(Number(localStorage.getItem(key))||0)&127}catch{}
function reward(scene){
 const cat=group(scene),{box:B,orb:O,gem:G,ring:R,halo,finish}=kit(cat,true);
 const fur=0x9f7adb;
 O(cat,0,.39,0,.69,fur,.51,.55);
 for(const s of sides){
  G(cat,s*.45,.83,0,.26,fur,.46,.26);
  B(cat,s*.24,.44,.48,.095,.21,.067,ink);
  B(cat,s*.39,.27,.42,.15,.069,.069,pink);
  B(cat,s*.28,-.09,.28,.22,.21,.26,white);
 }
 B(cat,0,.32,.56,.091,.067,.043,white);
 G(cat,0,-.25,0,1.2,blue,.32,1.2);R(cat,0,-.27,0,1.17,mint);
 halo(cat,0,-.59,0,3.8,0x788aff,.92);
 finish();
 return cat;
}
function make(id,profile){
 const root=new T.Group(),rand=seed(396+id),mini=profile===levels[0];
 const tools=kit(root,mini,profile.edge);
 const {box:B,orb:O,gem:G,drum:D,ring:R,cone:C,line:L,sign,shadow,halo,finish}=tools;
 const actions=[],parts=[],motion=[];
 const height=landscape(id,profile,seed(583+id),root,motion,tools);
 function part(x,z,y=0){
  const obj=group(root,x,y,z);parts.push({obj,y,k:clamp((x+z+26)/50)});return obj;
 }
 function hot(o,label,fn){o.userData.tap=actions.length;actions.push({label,fn,o});return o}
 function tree(x,z,size=1,kind='sakura'){
  const g=part(x,z,height(x,z));g.scale.setScalar(size);
  return grow(g,kind===true?'pine':kind,profile,rand,motion);
 }
 function block(x,z,h,w,d,night,cap=false){
  const g=part(x,z);
  B(g,0,h/2,0,w,h,d,night);
  for(let y=1;y<h-.5;y+=1.42){
   for(const side of sides){
    for(let j=-1;j<=1;j++){
     B(g,j*w*.27,y,side*d*.502,w*.14,.57,.056,rand()<.49?gold:0x7194da,'shine');
     B(g,side*w*.502,y,j*d*.27,.055,.56,d*.14,rand()<.45?white:0x4d699c,'shine');
    }
   }
   B(g,0,y-.43,0,w+.13,.12,d+.13,blue);
  }
  B(g,0,h,0,w+.33,.24,d+.33,cap?0xd2e3ff:0x444978,'metal');
  if(!cap)B(g,0,h-.18,0,w+.16,.071,d+.16,x<0?pink:mint,'shine');
  for(const s of sides){
   for(const j of sides)B(g,w*.47*j,h*.5,d*.51*s,.112,h,.096,cap?0x777498:0x497095,'metal');
   B(g,s*w*.42,h+.24,0,.1,.26,d*.9,cap?0xd2ecff:blue);
   for(let i=0;i<4;i++)B(g,1.28*s,h+.22,-.366+i*.23,.51,.13,.14,ink,'metal');
  }
  B(g,0,h+.4,0,1.42,.76,1.7,night);if(cap)B(g,0,h+.83,0,1.55,.13,1.81,white);
  shadow(g,0,.06,0,w*2,d*2);return g;
 }
 function pond(g,x,y,z,r){
  D(g,x,y,z,r,.15,0x3aa9bc,'glass');R(g,x,y+.12,z,r,0xaffeeb);
  for(let n=0;n<15;n++){
   const a=n*tau/15;
   G(g,x+Math.sin(a)*r,y,z+Math.cos(a)*r,.48+rand()*.44,0x658479,.5);
  }
 }
 let pulse=0;
 const excite=()=>{pulse=1};
 const board=[0x353458,0x8abc74,0xc8e5ff,0x272046,0x109bb3,0x85c26e,0x282158][id];
 // A wave moves across 49 independent, double-sided blocks.
 const grid=group(root),tile=new T.InstancedMesh(new T.BoxGeometry(4.01,.64,4.01),new T.MeshPhongMaterial({shininess:25}),49);
 const matrix=new T.Object3D();grid.add(tile);tile.frustumCulled=false;
 for(let i=0;i<49;i++)tile.setColorAt(i,new T.Color(board).multiplyScalar(.88+rand()*.17));
 if(!id)tile.visible=false;
 else {
  B(grid,0,-1.08,0,27.94,1.1,27.94,ink);B(grid,0,-1.19,0,28.04,.109,28.04,colors[id],'shine');
  B(grid,0,-1.75,0,26.5,.54,26.5,blue);
  for(const s of sides)for(let i=-12;i<=12;i+=1.5){
   B(grid,13.48*s,-1.79,i,.24,.39,1.33,blue);B(grid,i,-1.79,13.48*s,1.33,.39,.24,blue);
  }
 }
 if(id===0||id===3)pavement(id,grid,profile,tools,motion);
 if(!id){
  for(const [x,z,s,k] of [[-9.1,-3.23,.73],[-2.88,-8.39,.69,'green'],[3,-3.45,.58,'green'],[9.1,-3.34,.71],[-3.12,8.68,.75,'green'],[3,4.15,.51],[8.74,6.26,.94],[3.13,8.38,.79],[9,3.2,.56]]){
   const g=tree(x,z,s,k);g.position.y=.25;
  }
  for(const s of sides){
   const a=hot(part(0,0),'Make the car hop',excite);
   halo(a,0,.46,1.4,2.6,mint,.58);
   for(const side of sides)for(const axle of [-.86,.86])D(a,side*.68,.26,axle,.28,.14,ink,'',0,0,1.57);
   B(a,0,.48,0,1.35,.53,2.72,s>0?mint:pink);B(a,0,.94,-.1,1.12,.41,1.54,ink);
   for(const k of sides){B(a,k*.4,.5,1.38,.29,.19,.04,white,'shine');B(a,k*.44,.4,-1.38,.33,.14,.05,pink,'shine')}
   motion.push(t=>{
    const f=(t*3.6+(s+1)*23)%92,n=Math.floor(f/23),u=f%23-11.5;
    a.position.x=[u,11.5,-u,-11.5][n];a.position.z=[-11.5,u,11.5,-u][n];
    a.rotation.y=(1-n)*Math.PI*.5;a.position.y=.02+.42*pulse;
   });
  }
  // A pair of little visitors crossing in front of the arcade.
  for(let i=0;i<3;i++){
   const g=hot(part(0,0),'Say hi',excite);
   O(g,0,1.08,0,.27,0xffca94);G(g,0,1.21,-.043,.31,ink,.22,.31);
   B(g,0,.62,0,.49,.56,.38,[mint,gold,pink][i]);
   const arm=group(g,.28,.78,0);
   D(arm,.08,-.18,0,.073,.49,white);
   for(const s of sides)B(g,s*.124,.18,0,.15,.36,.18,ink);
   shadow(g,0,.04,0,1.1,.89);
   motion.push(t=>{
    const phase=t*.52+i;
    g.position.set(Math.sin(phase)*4.3,.026+Math.abs(Math.sin(phase*15))*.1,-1.82+i*.39);
    g.rotation.y=Math.cos(phase)*1.6;arm.rotation.z=pulse*3+.35*Math.sin(t*11);
   });
  }
  const panel=hot(part(0,0),'Light up the arcade',excite);
  for(let i=0;i<9;i++)B(panel,-8.4+i*.6,3.82,-2.58,.42,.12,.19,i%2?white:pink,'shine');
  halo(panel,-6,4.2,-2.38,7,pink,.47);
  motion.push(t=>panel.visible=Math.sin(t*4)>-.75||pulse>.2);
 }
 if(id===1){
  // The path crosses the garden under the gate, past stone lanterns and reeds.
  const entrance=hot(part(-4,9),'Scatter petals',excite);
  for(const side of sides){
   D(entrance,side*1.87,2.32,0,.21,4.64,0xd64c34);
   D(entrance,side*1.87,.4,0,.27,.79,ink);
  }
  B(entrance,0,3.62,0,5.51,.27,.26,wood);B(entrance,0,4.51,0,5.87,.48,.47,0xe45134);
  B(entrance,0,4.86,0,6.29,.27,.65,ink);B(entrance,0,4,0,.48,.88,.42,gold);
  for(const x of [-6.19,-1.72])for(const z of [1.9,5.3,12]){
   const g=part(x,z,height(x,z));
   D(g,0,.72,0,.16,1.39,0x6c767c);D(g,0,1.31,0,.48,.18,0x566575);
   B(g,0,1.68,0,.49,.58,.49,0xffca72,'shine');C(g,0,2.13,0,.75,.54,0x44446b);
   halo(g,0,1.66,.15,2.7,gold,.66);G(g,0,2.51,0,.16,gold);shadow(g,0,.06,0,1.6,1.6);
  }
  const garden=part(7,-10);
  for(let i=0;i<24;i++){
   const x=rand()*9-4,h=rand()*3+1.5,z=rand()*2-1;
   D(garden,x,h/2,z,.073,h,0x41744c);
   for(let j=0;j<3;j++)G(garden,x+Math.sin(j*4)*.38,h-j*.55,z,.64,0x61a956,.15,.27,'',0,j,Math.sin(j*4)*.6);
  }
  const bell=group(entrance,0,3.36,0);
  D(bell,0,-.42,0,.066,.84,ink);D(bell,0,-.81,0,.38,.45,gold);D(bell,0,-1.05,0,.42,.09,wood);
  motion.push(t=>bell.rotation.z=pulse*Math.sin(t*14)*.87);
  const temple=hot(part(-5,-5),'Ring the temple bell',excite);
  B(temple,0,.42,0,8,.8,8,0xd7b590);
  for(let f=0;f<4;f++){
   const w=7.5-f*1.18,y=.82+f*2.4;
   B(temple,0,y+1,0,w*.62,2,w*.62,0xffd390);
   for(const i of sides)for(let j=-2;j<=2;j++){
    B(temple,j*w*.15,y+1,i*w*.324,.18,2,.22,wood);
    B(temple,i*w*.324,y+1,j*w*.15,.22,2,.18,wood);
   }
   pagoda(temple,w,y,tools,profile);
  }
  D(temple,0,11.5,0,.11,2.9,gold);for(let i=0;i<5;i++)D(temple,0,11+i*.34,0,.56-.07*i,.13,gold);
  shadow(temple,0,.08,0,13,13);
  const pool=hot(part(5,4),'Feed the koi',excite);pond(pool,0,.12,0,6);
  for(let j=0;j<24;j++){
   const a=j*2.41,r=4.21+.97*Math.sin(j),x=r*Math.sin(a),z=r*Math.cos(a);
   if(x<-1.92)continue;
   D(pool,x,.241,z,.34+.17*Math.sin(j*3),.033,0x6eb651);
   if(j%3===0)for(let k=0;k<7;k++)G(pool,x+.115*Math.sin(k),.346,z+.115*Math.cos(k),.104,pink,.14,.14,'',-.51,k);
  }
  const rings=[];
  for(let i=0;i<3;i++){
   const g=group(pool);
   R(g,0,0,0,1,0xc7ffff,Math.PI*.5,0,0,.5);rings.push(g);
  }
  motion.push(t=>rings.forEach((g,i)=>{
   const r=(t*.8+i*.8)%2.4;g.position.set(.83,.234,.77);
   g.scale.setScalar((r+.042)*(1+pulse));g.visible=r<2.21;
  }));
  for(let i=0;i<6;i++){
   const fish=group(pool);
   O(fish,0,0,0,.56,i%2?white:0xfc5727,.18,.24);O(fish,.17,.12,0,.21,0xf4502e,.1,.18);G(fish,-.59,0,0,.23,gold,.12,.28);
   motion.push(t=>{const a=t*(.49+i*.023)+i*1.65,r=(2+i*.49)*(1-pulse*.62);fish.position.set(Math.sin(a)*r,.31+pulse*.3,Math.cos(a)*r);fish.rotation.y=a});
  }
  const bridge=part(1,4);
  for(let j=-8;j<=8;j++){
   const h=1.8-.021*j*j;B(bridge,0,h,j*.6,2.5,.22,.58,wood);
   for(const s of sides){B(bridge,1.14*s,h+.85,j*.6,.14,.18,.65,0xeb4233);if(!(j%2))D(bridge,s*1.14,h+.37,j*.6,.1,1,wood)}
  }
  for(let i=0;i<14;i++)D(part(-4+Math.sin(i)*.69,1+i*.87),0,.12,0,.7,.24,0xffedbe);
  for(const [x,z] of [[-10,9],[-9,4],[-11,-1],[5,-8],[10,-4],[10,10],[-10,-10]])hot(tree(x,z,.85+rand()*.6),'Shake the blossoms',excite);
 }
 if(id===2){
  for(let i=0;i<5;i++){
   const h=[5.4,9,6.15,4.6,8][i],x=i*5-10;
   const g=block(x,-9.6,h,3.96,3.87,[0x455b89,0x644971,0x605b94,0x994d73,blue][i],true);
   for(let j=1;j<h-.5;j+=2.84){
    B(g,0,j-.37,2.29,3.94,.14,.85,0xe0eeff);
    for(let k=-5;k<=5;k++)B(g,k*.37,j-.12,2.66,.048,.44,.046,ink);
    B(g,0,j+.11,2.66,3.91,.068,.075,ink);
   }
  }
  const hill=hot(part(4,-5),'Light the tower',excite);
  for(let k=0;k<7;k++)tree(4+Math.sin(k*2.4)*3.4,-5+Math.cos(k*2.4)*2.9,.42,true);
  D(hill,0,7,0,.5,9,white);D(hill,0,12,0,.12,5,white);
  for(let j=0;j<5;j++)D(hill,0,10+j*.43,0,j===0||j===4?1.74:1.54,.41,j%2?pink:ink,'shine');
  const beacon=group(hill,0,14.5,0);O(beacon,0,0,0,.3,pink,.3,.3,'shine');
  halo(beacon,0,0,0,2.2,pink,.8);
  motion.push(t=>beacon.scale.setScalar(1+2*pulse+.35*Math.sin(t*6)));
  const street=part(0,4);
  B(street,0,.039,0,28,.1,2.58,0x52557a);
  for(let i=-10;i<12;i+=2)B(street,i,.11,0,1,.02,.067,white,'shine');
  for(let j=0;j<6;j++)B(street,-1,.11,j*.41-1,.96,.02,.18,white,'shine');
  for(let i=-2;i<=2;i++){
   const pole=group(street,i*6,.1,-1.32);
   D(pole,0,1.18,0,.074,2.36,ink);O(pole,0,2.6,0,.23,gold,.46,.23,'shine');
   B(pole,0,3.12,0,.61,.13,.64,ink);
  }
  const gift=hot(part(11.2,7.2,height(11.2,7.2)),'Wake the snowman',excite);
  for(const [y,r] of [[.76,.95],[1.87,.71]])O(gift,0,y,0,r,white);
  for(const s of sides)O(gift,.26*s,2.03,.62,.087,ink);
  C(gift,0,1.83,.83,.097,.42,0xff9652,'',Math.PI/2);
  D(gift,0,1.33,0,.73,.24,pink);D(gift,0,2.5,0,.81,.12,ink);D(gift,0,2.83,0,.54,.61,blue);
  motion.push(t=>{gift.rotation.z=pulse*.3*Math.sin(t*9);gift.position.y=height(11.2,7.2)+pulse*Math.abs(Math.sin(t*5))});
  const garland=group(street);
  for(let i=0;i<40;i++)O(garland,i*.6-12,2.67-Math.sin(i*Math.PI/10)**2*.57,-1.35,.105,[gold,mint,pink][i%3],.14,.11,'shine');
  motion.push(t=>garland.position.y=.09*Math.sin(t*2)+pulse*.4);
  const rail=part(0,1);
  B(rail,0,2.6,0,27,.55,2.5,blue);B(rail,0,2.97,0,27,.15,2.6,white);
  for(let x=-12;x<=12;x+=4)D(rail,x,1.3,0,.37,2.6,ink);
  const train=hot(group(rail),'Send the train back',()=>{direction*=-1;excite()});
  let direction=1,phase=0;
  railDetail(rail,train,tools);
  for(let i=-1;i<=1;i++){
   B(train,i*4,3.9,0,3.87,1.55,1.91,white);B(train,i*4,3.41,0,3.86,.31,1.94,0xf35380);
   for(let j=-1;j<=1;j++)B(train,i*4+j,4.1,0,.78,.61,2,gold,'shine');
  }
  motion.push((t,dt)=>{phase+=dt*direction*.52;train.position.x=Math.sin(phase)*7.26});
  for(const [i,x] of [-10.6,-4.98,1.33,7.1].entries()){
   const house=hot(part(x,8),'Light the street',excite);
   winterShop(house,i,tools);
   const glow=lightWell(house,0,1.48,2.83,2.96,2.36,gold);
   motion.push(()=>glow.scale.setScalar(1+pulse));
  }
  for(let i=0;i<7;i++)tree(-11+i*3.7,12,.56,true);
 }
 if(id===3){
  const avenue=part(0,0);
  for(let i=-6;i<=6;i++){
   B(avenue,-3.5,.08,i*2,.075,.08,1.02,white,'shine');
   B(avenue,i*2,.08,3,1.02,.08,.074,pink,'shine');
  }
  for(const x of [-5.36,-1.71])B(avenue,x,.086,0,.11,.14,28,mint,'shine');
  for(const z of [1.46,4.47])B(avenue,0,.086,z,28,.14,.085,0x916dff,'shine');
  const tram=group(avenue);
  for(let i=0;i<9;i++)B(tram,-2.59,.29,-i*.66,.28-i*.024,.14,.55,i<2?white:mint,'shine');
  motion.push(t=>{tram.position.z=13.42-(t*9)%27;tram.visible=tram.position.z>-8.13});
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)if(j!==2&&i!==1){
   const x=i*6.5-10,z=j*6-9;
   if((i===0&&j===0)||(i===3&&j===0)||(i===2&&j===1)){
    glassTower(part(x,z),i===2?8.5:12.3,i===0?2:1,tools,profile);continue;
   }
   const h=j===3?3.4+i*.29:4.5+rand()*4;
   const g=block(x,z,h,4.8,4.7,i===2?0x382960:ink);
   if(j!==3&&(i+j)%3===0){
    for(let l=0;l<5;l++)B(g,0,h+1.04+l*.47,0,3.7-l*.53,.49,3.71-l*.53,l===2?mint:blue,l===2?'shine':'');
    D(g,0,h+4,0,.065,2.2,white);halo(g,0,h+5.15,0,1.9,pink);
   }else if(i===3&&j!==3){
    sign(g,'上海',0,h+1.52,0,4.69,2.28,'#65ffff');
   }
   if((j+i)%2===0){
    for(const x of [-2.25,2.25])B(g,x,2.67,2.39,.12,5.2,.09,pink,'shine');
   }
   if(j===3)sign(g,['霓虹','虹','上海','星空'][i],0,2.1,2.43,4.5,1.9,'#ff87bb');
  }
  const spire=hot(part(-3.55,-6),'Spin the hologram',excite);
  for(let i=-1;i<=1;i++)D(spire,i*.81,7,0,.29,14,0xa3bcea);
  for(const y of [4,9.15,12.4]){
   const r=y>12?1:2.15;
   O(spire,0,y,0,r,0xc3348e);for(const h of [-.6,0,.6])R(spire,0,h+y,0,r+.06,white);
  }
  D(spire,0,13,0,.09,4.3,white);
  for(let i=0;i<3;i++)L(spire,[2.79*Math.sin(i*tau/3),0,2.79*Math.cos(i*tau/3)],[0,4,0],.37,0xa3bcea,'metal');
  const ad=hot(part(4,3),'Spin the hologram',excite);
  D(ad,0,.75,0,2.6,1.5,ink);R(ad,0,1.54,0,2.4,mint);
  const beams=group(ad,0,1.8,0);
  for(let j=0;j<6;j++)R(beams,0,.26*j,0,.67+j*.22,j%2?pink:mint);
  halo(beams,0,.46,0,6,mint,.65);
  lightWell(ad,0,3.49,0,4.25,2.68,mint).rotation.z=Math.PI;
  motion.push(t=>beams.scale.y=1.12+.55*Math.sin(t*2));
  const holo=group(ad);sign(holo,'未来',0,5,0,6.2,3.2,'#50ffee');
  motion.push(t=>{holo.rotation.y=.45*t+pulse*tau;holo.position.y=Math.sin(t*2)*.6});
  for(let i=0;i<5;i++){
   const g=hot(part(0,0),'Boost the taxis',excite);
   B(g,0,0,0,2.2,.55,1,white);B(g,0,.39,0,1.2,.47,.86,blue);B(g,-1.7,0,0,1.4,.16,.62,i%2?pink:mint,'shine');
   motion.push(t=>{const a=t*.4+i*1.26-pulse;g.position.set(Math.sin(a)*12,8+i+Math.sin(a*2),Math.cos(a)*12);g.rotation.y=a});
  }
 }

 if(id===4){
  const ocean=sea(mini);grid.add(ocean);
  motion.push((t,dt,v=1)=>{ocean.visible=v>.88;ocean.tick(t,pulse)});
  for(let i=0;i<3;i++){
   const bird=part(0,0),wings=sides.map(s=>{
    const w=group(bird);L(w,[0,0,0],[0,.09,s*.76],.1,white);return w;
   });
   motion.push(t=>{
    const a=t*.38+i*.54;
    bird.position.set(Math.sin(a)*10,7.8+i*.74+Math.cos(a*2),Math.cos(a)*10);
    bird.rotation.y=a;wings.forEach((w,j)=>w.rotation.x=sides[j]*.5*Math.sin(t*6+i));
   });
  }
  const island=hot(part(-2,-2),'Make a splash',excite);
  const beachHit=new T.Mesh(new T.CircleGeometry(7.34,32),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide}));
  beachHit.rotation.x=-Math.PI/2;beachHit.position.y=2.12;island.add(beachHit);
  pond(island,0,2.48,2.8,3.1);
  for(const [x,z] of [[-9,2],[-7,-4],[4,-6],[5,1],[-6,5]]){
   tree(x,z,.86+.25*rand(),'palm');
  }
  const beach=part(3,4,height(3,4)-2.06);
  D(beach,0,3.09,0,.08,2.43,wood);
  for(let i=0;i<10;i++){
   const a=i*tau/10;
   G(beach,Math.sin(a)*.86,4.11,Math.cos(a)*.86,.69,i%2?white:0xff5843,.19,1.05,'',.28,a);
  }
  for(const s of sides){
   B(beach,1.54*s,2.13,0,1.1,.18,2.34,white);
   for(let j=0;j<3;j++)B(beach,1.54*s,2.25,j*.57-.56,1.12,.08,.28,0xf5637d);
  }
  const boat=hot(part(0,0),'Sail past the island',excite);
  O(boat,0,.48,0,1.68,wood,.57,.76);D(boat,0,2,0,.06,3.2,ink);
  lagoon(island,boat,profile,tools,motion);
  motion.push(t=>{const a=t*.23-pulse;boat.position.set(11.9*Math.sin(a),.18*Math.sin(t*3),11.8*Math.cos(a));boat.rotation.y=a;boat.rotation.z=.11*Math.sin(t*2)});
  halo(boat,0,3.61,0,2.4,gold,.61);
 }
 if(id===5){
  for(const [x,z,s,k] of [[-8,-4,1.49,'green'],[8,-9,1.28,'green'],[10,6,.89,'maple'],[-10,9,.76,'green']])tree(x,z,s,k);
  const kite=hot(part(-4,4),'Pull the kite string',excite);
  const silk=group(kite);
  B(silk,0,0,0,2.01,2.01,.12,pink,'',0,0,.785);
  B(silk,0,0,.1,.075,2.84,.09,white);B(silk,0,0,.1,2.84,.075,.09,white);
  for(let j=0;j<8;j++)G(silk,Math.sin(j*.81)*.4,-1.6-j*.4,0,.26,j%2?mint:pink,.19,.17);
  motion.push(t=>{silk.position.y=7+Math.sin(t)+pulse*2;silk.rotation.z=Math.sin(t*1.7)*.29;silk.rotation.y=.64});
  const door=hot(part(0,-4),'Open the door',()=>{open=!open;excite()});let open=false;
  for(let i=0;i<10;i++)B(door,0,.16+i*.36,9-i,5,.38,1,0xffeddf);
  for(const s of sides)B(door,2.4*s,7,0,.52,7,.72,white);
  B(door,0,10.5,0,5.3,.56,.72,white);B(door,0,7,-.18,4.3,7,.14,0xfffdee,'shine');
  const portal=doorway();door.add(portal);
  const bloom=halo(door,0,7,.1,9,0xfea5ff,.4);
  motion.push(t=>{portal.tick(t,pulse);bloom.visible=open});
  const slab=group(door,-2.15,3.5,.2);
  B(slab,2.15,3.5,0,4.3,7,.28,0xde6382);D(slab,3.8,3.55,.26,.2,.32,gold,'',Math.PI/2);
  sign(slab,'HOME',2.15,6.28,.19,1.75,.69,'#fff3cc','#873958');
  dream(door,slab,tools,profile,part,height);
  motion.push((t,dt)=>slab.rotation.y+=((open?-1.62:0)-slab.rotation.y)*clamp(dt*6));
  for(let i=0;i<5;i++){
   const cloud=hot(part(i%2?8:-8,i*5-11),'Move the clouds',excite);
   vapor(cloud,profile,rand,motion).scale.setScalar(i<2?1.46:1);
   motion.push(t=>{cloud.position.y=10-i*.66+Math.cos(i*2+t*.43)+pulse*2;cloud.position.x=(i%2?9:-9)+Math.sin(t*.18+i)*1.74});
  }
  lightWell(door,0,5,1,10,3.41,0xc5b6ff).rotation.x=-.27;
 }
 if(id===6){
  const clock={value:0};motion.push(t=>clock.value=t);
  for(let i=0;i<130;i++){const x=rand()*27-13.5,z=rand()*27-13.5;G(grid,x,height(x,z)+.06,z,.052+rand()*.09,white,.09,.09,'shine')}
  const sun=hot(part(0,0),'Speed up the planets',excite);
  orrery(grid,sun,4,profile,clock).position.y=5;
  for(let i=0;i<4;i++){
   const r=4+i*2.7,g=hot(part(0,0),'Speed up the planets',excite);
   R(grid,0,1.76,0,r,0x66589c,Math.PI/2,0,0,.25);
   orrery(grid,g,i,profile,clock);
   motion.push(t=>{const a=t*(.65-i*.155)+i*2-pulse*2;g.position.set(Math.sin(a)*r,5+Math.sin(a+i)*1.61,Math.cos(a)*r);g.rotation.y=a});
  }
  const flare=halo(sun,0,5,.3,16,0xff9b32,.94);
  const comet=hot(part(0,0),'Launch the comet',excite);
  for(let i=0;i<26;i++){
   const g=group(comet);
   G(g,0,0,0,.53-i*.018,i<4?white:0x64cdff,.36-i*.011,.36-i*.011,'shine');
   motion.push(t=>{
    const a=t*.65-i*.04+2*(1-pulse);
    g.position.set(11*Math.sin(a),7+Math.cos(a)*5,11*Math.cos(a));
    flare.material.opacity=.86+.13*Math.sin(t*3);
   });
  }
  const belt=group(grid);
  for(let i=0;i<82;i++){
   const a=i*2.4,r=10.56+rand()*1.24;
   G(belt,r*Math.cos(a),rand()*.7+1.32,r*Math.sin(a),.07+rand()*.22,i%5?0xa58cda:gold,.17,.16);
  }
  motion.push(t=>belt.rotation.y=t*.13+pulse*.5);
  const astro=hot(part(-6,6),'Do a flip',excite);
  O(astro,0,1.7,0,1.13,white);O(astro,0,1.7,.48,.99,ink,.84,.83,'glass');
  B(astro,0,0,0,1.61,1.93,1.2,white);B(astro,0,0,.65,.81,.59,.21,blue);
  for(const s of sides){B(astro,s*.49,-1.54,0,.69,1.2,.81,white);B(astro,s*1.28,.19,0,.59,1.6,.85,white,'',0,0,s*.96)}
  motion.push(t=>{astro.position.y=6+Math.sin(t);astro.rotation.z=pulse*tau+.18*Math.sin(t)});
  const sat=part(6,-5);D(sat,0,0,0,.91,2,gold);
  observatory(astro,sat,tools);
  motion.push(t=>{sat.position.y=9+Math.cos(t);sat.rotation.y=t*.52;sat.rotation.z=.46});
 }
 const dust=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:[pink,pink,white,mint,white,0xfffca4,0xd7caff][id]}),mini?55:116);
 dust.frustumCulled=false;root.add(dust);
 const fire=group(root);
 for(let i=0;i<17;i++)G(fire,Math.sin(i*2.4)*3,Math.sin(i*19)*2,Math.cos(i*2.4)*3,.14,i%2?gold:white,.17,.15,'shine');
 finish();
 function tap(n=0,still=false){
  const item=actions[n];if(!item)return;
  item.fn();const o=item.o;
  o.getWorldPosition(fire.position);root.worldToLocal(fire.position);fire.position.y+=3;
  if(still){pulse=.42;motion.forEach(f=>f(0,1))}
 }
 function update(t,dt,v){
  pulse=Math.max(0,pulse-dt*.46);
  for(const {obj,k} of parts){
   const p=ease((v-k*.32)/.68);
   obj.scale.y=Math.max(.001,p)*obj.scale.x;obj.visible=p>.01;
  }
  grid.position.y=-(1-v)*1.4;
  matrix.scale.setScalar(1);
  if(id)for(let i=0;i<49;i++){
   const a=i%7,b=Math.floor(i/7),p=ease((v-(a+b)*.033)/.6);
   matrix.rotation.set((1-p)*Math.PI*.98,0,0);
   matrix.position.set(a*4-12,-.32-(1-p)*1.7,b*4-12);
   matrix.updateMatrix();tile.setMatrixAt(i,matrix.matrix);
  }
  tile.instanceMatrix.needsUpdate=true;
  for(const f of motion)f(t,dt,v);
  for(let i=0;i<dust.count;i++){
   const cycle=(17+i*78.1+t*(id===2?2.7:1.43)-pulse*2)%17;
   matrix.position.set(Math.sin(461*i)*12+Math.sin(t+i),id>=3?cycle:17-cycle,Math.cos(i*66)*12);
   matrix.scale.set(.087,id===3?.32:.054,.079);matrix.rotation.set(i,t+i,t*2);matrix.updateMatrix();
   dust.setMatrixAt(i,matrix.matrix);
  }
  dust.instanceMatrix.needsUpdate=true;
  fire.visible=pulse>0;fire.scale.setScalar(.1+1-pulse);fire.rotation.y=t;
 }
 const unique=actions.map((a,i)=>i).filter(i=>actions.findIndex(a=>a.label===actions[i].label)===i);
 return {root,actions,unique,update,tap,id,targets:actions.map(a=>a.o)};
}

export function miniatures(scene,town,renderer,software){
 const {sun,rim,ambient}=lights(scene),tint=new T.Color();
 const auto=software||small()||navigator.hardwareConcurrency<=4?0:1;
 let level=auto,dirty=true,shadows=false;
 try{const saved=['balanced','high','ultra'].indexOf(localStorage.getItem('feje.mini.detail'));if(saved>=0)level=saved}catch{}
 sun.position.set(-14,24,13);rim.position.set(9,10,-14);
 Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:.1,far:78});sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.bias=-.00038;sun.shadow.normalBias=.032;sun.shadow.radius=2;
 renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 town.children[0].castShadow=true;
 function preset(value){
  const next=value==='auto'?auto:['balanced','high','ultra'].indexOf(value);
  if(next===level||next<0)return;
  level=next;
  for(const model of cache.values())free(model.root);
  cache.clear();swap(desired);amount=1;idle=0;dirty=true;
 }
 const cache=new Map();
 let cat;
 let current,desired=0,amount=1,idle=0,running=0;
 const choose=id=>{desired=(id+names.length)%names.length;idle=0};
 function swap(id){
  if(current)current.root.visible=false;
  dirty=true;
  if(!cache.has(id)){
   if(cache.size>=(level===2?2:3)){const old=cache.keys().next().value;free(cache.get(old).root);cache.delete(old)}
   const next=make(id,levels[level]);cache.set(id,next);scene.add(next.root);
  }
  current=cache.get(id);current.root.visible=true;
 }
 swap(0);
 function update(t,dt,active,still,held){
  if(active&&!still&&!held){
   idle+=dt;
   if(idle>=17.5)choose(current.id+1);
  }
  const target=active?desired:0;
  if(still){if(current.id!==target)swap(target);amount=1}
  else if(current.id!==target){
   amount=clamp(amount-dt*1.55);
   if(amount===0)swap(target);
  }else amount=clamp(amount+dt*1.12);
  const id=current.id;
  current.root.visible=active||id!==0||amount<1;
  town.foliage.visible=!active&&id===0&&amount===1;
  if(current.root.visible)current.update(t,still?0:dt,amount);
  const city=id===0;
  town.visible=city&&amount>0;town.scale.y=Math.max(.001,ease(amount));
  const fade=still?1:1-Math.exp(-dt*5);
  sun.color.lerp(tint.set(id===2?0xd3e4ff:colors[id]),fade);rim.color.lerp(tint.set(id===5?0xa5daff:colors[(id+3)%7]),fade);
  const daylight=id===1||id===4||id===5;
  sun.intensity=1+amount*(daylight?2.04:1.44);
  ambient.intensity=daylight?1.03:1.34;rim.intensity=daylight?1.17:1.61;
  const cast=active&&(!software||level>0);
  if(shadows!==cast){renderer.shadowMap.enabled=sun.castShadow=shadows=cast;dirty=true}
  if(cast){
   const size=levels[level].shadow;
   if(sun.shadow.mapSize.x!==size){
    sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(size,size);dirty=true;
   }
   if(dirty||running||amount<1||(!still&&level>0&&Math.floor(t*8)!==Math.floor((t-dt)*8))){
    renderer.shadowMap.needsUpdate=true;dirty=false;
   }
  }
  if(unlocked===127){
   cat??=reward(scene);cat.visible=active&&amount>.2;
   cat.scale.setScalar(amount*1.41);
   cat.position.set(12*Math.sin(t*.48),7+Math.sin(t*1.9),12*Math.cos(t*.48));
   cat.rotation.set(.08*Math.sin(t*4),.46+.61*Math.sin(t),Math.sin(t*1.6)*.14);
  }
  running=id!==target||amount<1;
  return city?amount:0;
 }
 return {update,choose,preset,get quality(){return level},get wanted(){return desired},get ready(){return !running&&current.id===0},
  get busy(){return running},hold(){idle=0},
  tap(i,still){
   if(running||current.id!==desired)return;
   current.tap(i,still);idle=0;dirty=true;
   const {id,actions}=current;
   if(actions[i]?.label!==finds[id]||(unlocked&(1<<id)))return;
   unlocked|=1<<id;try{localStorage.setItem(key,String(unlocked))}catch{}
   return unlocked===127?'All seven! You’ve got a little co-pilot :3':this.count+' of 7 found. Try another world :)';
  },
  get count(){return unlocked.toString(2).split('1').length-1},
  get clue(){return unlocked&(1<<desired)?'Found!':clues[desired]},
  get progress(){return idle/17.5},
  action(n){return current.unique[n%current.unique.length]},
  label(i){return current.actions[i]?.label},
  pick(caster){
   if(running)return -1;
   for(const hit of caster.intersectObjects(current.targets,true)){
    let node=hit.object;
    while(node){if(node.userData.tap!==undefined)return node.userData.tap;node=node.parent}
   }
   return -1;
  }};
}
