import * as T from '../vendor/three-r160.1.mjs';
import {group,kit,seed,clamp,ease,tau,lights,free} from '../sculpt.mjs';

export const names=['Tokyo at Night','Kyoto Spring','Seoul Winter','Shanghai','Tropical Island','HOME','Outer Space'];
const colors=[0xd4aaff,0xffb07a,0xb3edff,0x7ceaff,0xffec9a,0xffa8cb,0x9f8aff];
const small=()=>matchMedia('(max-width: 680px)').matches;
const white=0xfff7df,blue=0x4c447d,pink=0xff78b0,wood=0xab5246,gold=0xffc567,ink=0x221c48,mint=0x62ffff;
const sides=[-1,1];
function make(id){
 const root=new T.Group(),rand=seed(396+id),mini=small();
 const {box:B,orb:O,gem:G,drum:D,ring:R,cone:C,line:L,sign,shadow,finish}=kit(root,mini);
 const actions=[],parts=[],motion=[];
 function part(x,z,y=0){
  const obj=group(root,x,y,z);parts.push({obj,y,k:clamp((x+z+26)/50)});return obj;
 }
 function hot(o,label,fn){o.userData.tap=actions.length;actions.push({label,fn});return o}
 function tree(x,z,size=1,snow=false){
  const g=part(x,z);
  D(g,0,1.2,0,.18,2.4,0x533657);
  for(let i=0;i<6;i++){
   const a=i*2.4,u=Math.cos(a),v=Math.sin(a);
   L(g,[0,1,0],[u,2.3,v],.14,wood);
   G(g,u,2.3+rand(),v,.99,snow?0x8fcede:i%2?0xffafd4:pink);
   G(g,u,2.95+rand(),v,.74,snow?white:0xffdbed);
  }
  shadow(g,0,.06,0,5.6,4);g.scale.setScalar(size);return g;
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
  B(g,0,h,0,w+.33,.34,d+.33,cap?white:mint,'shine');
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
 if(!id)grid.visible=false;
 else {
  B(grid,0,-1.3,0,27.7,1,27.7,ink);B(grid,0,-1.47,0,27.9,.16,27.9,colors[id],'shine');
  B(grid,0,-2,0,26.5,.58,26.5,blue);
 }
 if(!id){
  for(const s of sides){
   const a=hot(part(0,0),'Make the car hop',excite);
   B(a,0,.48,0,1.35,.53,2.72,s>0?mint:pink);B(a,0,.94,-.1,1.12,.41,1.54,ink);
   for(const k of sides){B(a,k*.4,.5,1.38,.29,.19,.04,white,'shine');B(a,k*.44,.4,-1.38,.33,.14,.05,pink,'shine')}
   motion.push(t=>{
    const f=(t*3.6+(s+1)*23)%92,n=Math.floor(f/23),u=f%23-11.5;
    a.position.x=[u,11.5,-u,-11.5][n];a.position.z=[-11.5,u,11.5,-u][n];
    a.rotation.y=(1-n)*Math.PI*.5;a.position.y=.02+.42*pulse;
   });
  }
  const panel=hot(part(0,0),'Light up the arcade',excite);
  for(let i=0;i<9;i++)B(panel,-8.4+i*.6,3.82,-2.58,.42,.12,.19,i%2?white:pink,'shine');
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
   const g=part(x,z);
   D(g,0,.72,0,.16,1.39,0x6c767c);D(g,0,1.31,0,.48,.18,0x566575);
   B(g,0,1.68,0,.49,.58,.49,0xffca72,'shine');C(g,0,2.13,0,.75,.54,0x44446b);
   G(g,0,2.51,0,.16,gold);shadow(g,0,.06,0,1.6,1.6);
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
   for(let i=0;i<5;i++)B(temple,0,y+2+i*.14,0,w-i*.56,.19,w-i*.56,i?0x2f475c:wood);
   for(const u of sides)for(const v of sides)L(temple,[u*w*.4,y+2,v*w*.4],[u*w*.56,y+2.55,v*w*.56],.23,blue);
  }
  D(temple,0,11.5,0,.11,2.9,gold);for(let i=0;i<5;i++)D(temple,0,11+i*.34,0,.56-.07*i,.13,gold);
  shadow(temple,0,.08,0,13,13);
  const pool=hot(part(5,4),'Feed the koi',excite);pond(pool,0,.12,0,6);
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
  for(let i=0;i<5;i++)block(i*5-10,-8,4+rand()*7,4,5,blue,true);
  const hill=hot(part(4,-5),'Light the tower',excite);
  G(hill,0,1,0,5,0x7897b8,3);G(hill,0,2,0,4,white,2.6);
  D(hill,0,7,0,.5,9,white);D(hill,0,12,0,.12,5,white);
  for(let j=0;j<5;j++)D(hill,0,10+j*.43,0,j===0||j===4?1.74:1.54,.41,j%2?pink:ink,'shine');
  const beacon=group(hill,0,14.5,0);O(beacon,0,0,0,.3,pink,.3,.3,'shine');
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
  const garland=group(street);
  for(let i=0;i<40;i++)O(garland,i*.6-12,2.67-Math.sin(i*Math.PI/10)**2*.57,-1.35,.105,[gold,mint,pink][i%3],.14,.11,'shine');
  motion.push(t=>garland.position.y=.09*Math.sin(t*2)+pulse*.4);
  const rail=part(0,1);
  B(rail,0,2.6,0,27,.55,2.5,blue);B(rail,0,2.97,0,27,.15,2.6,white);
  for(let x=-12;x<=12;x+=4)D(rail,x,1.3,0,.37,2.6,ink);
  const train=hot(group(rail),'Send the train back',()=>{direction*=-1;excite()});
  let direction=1,phase=0;
  for(let i=-1;i<=1;i++){
   B(train,i*4,3.9,0,3.87,1.55,1.91,white);B(train,i*4,3.41,0,3.86,.31,1.94,0xf35380);
   for(let j=-1;j<=1;j++)B(train,i*4+j,4.1,0,.78,.61,2,gold,'shine');
  }
  motion.push((t,dt)=>{phase+=dt*direction*.52;train.position.x=Math.sin(phase)*7.26});
  for(const x of [-10,-4,3,9])hot(block(x,8,2.6+rand()*3,4.5,5,0x715790,true),'Light the street',excite);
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
  motion.push(t=>tram.position.z=18-(t*9)%32);
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)if(j!==2&&i!==1){
   const g=block(i*6.5-10,j*6-9,3+rand()*8,4.8,4.7,ink);
   if((j+i)%2===0){
    for(const x of [-2.25,2.25])B(g,x,2.67,2.39,.12,5.2,.09,pink,'shine');
   }
   if(j===3)sign(g,['霓虹','虹','上海','星空'][i],0,2.1,2.43,4.5,1.9,'#ff87bb');
  }
  const spire=hot(part(-4,-5),'Spin the hologram',excite);
  for(let i=-1;i<=1;i++)D(spire,i*.81,7,0,.29,14,0xa3bcea);
  for(const y of [4,10.7,14.4]){
   const r=y>12?1:2.15;
   O(spire,0,y,0,r,0xc3348e);for(const h of [-.6,0,.6])R(spire,0,h+y,0,r+.06,white);
  }
  D(spire,0,15,0,.09,5,white);
  const ad=hot(part(4,3),'Spin the hologram',excite);
  D(ad,0,.75,0,2.6,1.5,ink);R(ad,0,1.54,0,2.4,mint);
  const holo=group(ad);sign(holo,'未来',0,5,0,6.2,3.2,'#50ffee');
  motion.push(t=>{holo.rotation.y=.45*t+pulse*tau;holo.position.y=Math.sin(t*2)*.6});
  for(let i=0;i<5;i++){
   const g=hot(part(0,0),'Boost the taxis',excite);
   B(g,0,0,0,2.2,.55,1,white);B(g,0,.39,0,1.2,.47,.86,blue);B(g,-1.7,0,0,1.4,.16,.62,i%2?pink:mint,'shine');
   motion.push(t=>{const a=t*.4+i*1.26-pulse;g.position.set(Math.sin(a)*12,8+i+Math.sin(a*2),Math.cos(a)*12);g.rotation.y=a});
  }
 }

 if(id===4){
  const island=hot(part(-2,-2),'Make a splash',excite);
  for(let i=0;i<3;i++)O(island,0,.22+i*.38,0,10.8-i, i===2?0x80cc58:0xffdc87,1.54,9-i*.7);
  for(let i=0;i<12;i++)G(island,rand()*6-4,2.3+rand()*2,-2-rand()*3,1.8,0x688a87,2+rand()*2);
  pond(island,0,2.48,2.8,3.1);
  for(let i=0;i<9;i++){
   const jet=group(island,i*.29-1.16,0,-.35);
   B(jet,0,4.48,0,.32,4.58,1,i%3?0x74f6fa:white,'glass',-.29);
   O(jet,0,2.85,1.2,.58,white,.44,.75);
   motion.push(t=>jet.position.y=Math.sin(i+t*7)*.19+pulse*.55);
  }
  for(const [x,z] of [[-9,2],[-7,-4],[4,-6],[5,1],[-6,5]]){
   const g=part(x,z);L(g,[0,1,0],[1,6,0],.35,wood);
   const leaves=group(g,1,6,0);
   for(let j=0;j<8;j++){
    const a=j*tau/8;
    G(leaves,Math.sin(a)*1.19,0,Math.cos(a)*1.19,.72,j%2?0x228f74:0x82da43,.28,1.94,'',.15,a);
   }
   motion.push(t=>leaves.rotation.z=.13*Math.sin(t*2+x));
  }
  const beach=part(3,4);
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
  for(let j=0;j<10;j++)B(boat,.16+j*.089,3.45-j*.23,0,.26+.18*j,.24,.1,j<6?white:pink);
  motion.push(t=>{const a=t*.23-pulse;boat.position.set(11.9*Math.sin(a),.18*Math.sin(t*3),11.8*Math.cos(a));boat.rotation.y=a;boat.rotation.z=.11*Math.sin(t*2)});
  for(let i=0;i<30;i++)B(grid,rand()*25-12.5,.21,rand()*26-13,rand()*1.7+.5,.055,.11,0xceffff,'shine');
 }
 if(id===5){
  for(let i=0;i<62;i++){
   const x=rand()*25-12,z=rand()*25-12;
   if(Math.abs(x)<3)continue;
   G(grid,x,.05,z,rand()*1.94+.35,i%2?0x98d64f:0x71ae56,rand()*.9+.45);
   D(grid,x,1,z,.036,1.8,0x44994f);O(grid,x,1.92,z,.23,white);
  }
  const door=hot(part(0,-4),'Open the door',()=>{open=!open;excite()});let open=false;
  for(let i=0;i<10;i++)B(door,0,.16+i*.36,9-i,5,.38,1,0xffeddf);
  for(const s of sides)B(door,2.4*s,7,0,.52,7,.72,white);
  B(door,0,10.5,0,5.3,.56,.72,white);B(door,0,7,-.18,4.3,7,.14,0xfffdee,'shine');
  const slab=group(door,-2.15,3.5,.2);
  B(slab,2.15,3.5,0,4.3,7,.28,0xde6382);D(slab,3.8,3.55,.26,.2,.32,gold,'',Math.PI/2);
  sign(slab,'HOME',2.1,5,.17,3,1.4,'#fff3cc','#a34b67');
  motion.push((t,dt)=>slab.rotation.y+=((open?-1.62:0)-slab.rotation.y)*clamp(dt*6));
  for(let i=0;i<6;i++){
   const cloud=hot(part(i%2?8:-8,i*4-10),'Move the clouds',excite);
   for(let j=0;j<7;j++)O(cloud,rand()*4-2,rand()*1.5,rand()*2-1,1.19,i%2?white:0xffcce6);
   motion.push(t=>cloud.position.y=4+i+Math.cos(i*2+t*.84)+pulse*2);
  }
  for(let i=0;i<4;i++)R(grid,0,.13,6+i*1.9,.51+i*.15,white);
 }
 if(id===6){
  for(let i=0;i<130;i++)G(grid,rand()*27-13.5,.16,rand()*27-13.5,.052+rand()*.09,white,.09,.09,'shine');
  const sun=hot(part(0,0),'Speed up the planets',excite);
  O(sun,0,5,0,2.55,0xffb941,2.55,2.55,'shine');
  for(let i=0;i<4;i++){
   const r=4+i*2.7,g=hot(part(0,0),'Speed up the planets',excite);
   R(grid,0,.15,0,r,0x66589c,Math.PI/2,0,0,.25);
   O(g,0,0,0,[.86,1.27,1.8,1.18][i],[pink,0x4199ff,0xf1a667,mint][i]);
   if(i===2)for(const n of [2.24,2.46,2.63])R(g,0,0,0,n,gold,1.3,.35);
   if(i===1)for(let j=0;j<10;j++)G(g,Math.sin(j)*1.1,Math.cos(j*4)*.7,Math.cos(j)*1.1,.41,0x3dc291);
   motion.push(t=>{const a=t*(.65-i*.155)+i*2-pulse*2;g.position.set(Math.sin(a)*r,4+Math.sin(a+i)*2,Math.cos(a)*r);g.rotation.y=a});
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
  for(const s of sides)for(let i=0;i<4;i++)B(sat,s*(1+i*.75),0,0,.71,.19,2,0x367af7);
  motion.push(t=>{sat.position.y=9+Math.cos(t);sat.rotation.y=t*.52;sat.rotation.z=.46});
 }
 const dust=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:[pink,pink,white,mint,white,0xfffca4,0xd7caff][id]}),mini?55:116);
 dust.frustumCulled=false;root.add(dust);
 const fire=group(root);
 for(let i=0;i<17;i++)G(fire,Math.sin(i*2.4)*3,Math.sin(i*19)*2,Math.cos(i*2.4)*3,.14,i%2?gold:white,.17,.15,'shine');
 finish();
 function tap(n=0,still=false){
  const item=actions[n];if(!item)return;
  item.fn();let o;root.traverse(g=>{if(g.userData.tap===n)o=g});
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
   matrix.position.set(a*4-12,-.32-(1-p)*1.7+(id===4?.16*Math.sin(a+b+t*2):0),b*4-12);
   matrix.updateMatrix();tile.setMatrixAt(i,matrix.matrix);
  }
  tile.instanceMatrix.needsUpdate=true;
  for(const f of motion)f(t,dt);
  for(let i=0;i<dust.count;i++){
   const cycle=(i*78.1+t*(id===2?2.7:1.43)*(1+pulse))%17;
   matrix.position.set(Math.sin(461*i)*12+Math.sin(t+i),id>=3?cycle:17-cycle,Math.cos(i*66)*12);
   matrix.scale.set(.087,id===3?.32:.054,.079);matrix.rotation.set(i,t+i,t*2);matrix.updateMatrix();
   dust.setMatrixAt(i,matrix.matrix);
  }
  dust.instanceMatrix.needsUpdate=true;
  fire.visible=pulse>0;fire.scale.setScalar(.1+1-pulse);fire.rotation.y=t;
 }
 return {root,actions,update,tap,id};
}

export function miniatures(scene,town){
 const {sun,rim}=lights(scene),tint=new T.Color();
 const cache=new Map();
 let current,desired=0,amount=1,idle=0,running=0;
 const choose=id=>{desired=(id+names.length)%names.length;idle=0};
 function swap(id){
  if(current)current.root.visible=false;
  if(!cache.has(id)){
   if(cache.size>=3){const old=cache.keys().next().value;free(cache.get(old).root);cache.delete(old)}
   const next=make(id);cache.set(id,next);scene.add(next.root);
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
  if(current.root.visible)current.update(t,still?0:dt,amount);
  const city=id===0;
  town.visible=city&&amount>0;town.scale.y=Math.max(.001,ease(amount));
  const fade=still?1:1-Math.exp(-dt*5);
  sun.color.lerp(tint.set(colors[id]),fade);rim.color.lerp(tint.set(colors[(id+3)%7]),fade);
  sun.intensity=1+amount*1.42;
  running=id!==target||amount<1;
  return city?amount:0;
 }
 return {update,choose,get wanted(){return desired},get ready(){return !running&&current.id===0},
  get busy(){return running},hold(){idle=0},
  tap(i,still){current.tap(i,still);idle=0},
  label(i){return current.actions[i]?.label},
  pick(caster){
   if(running)return -1;
   for(const hit of caster.intersectObject(current.root,true)){
    let node=hit.object;
    while(node){if(node.userData.tap!==undefined)return node.userData.tap;node=node.parent}
   }
   return -1;
  }};
}
