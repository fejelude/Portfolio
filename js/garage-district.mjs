// Geometry is baked into the existing material batches only when a car changes.
const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
const tau=2*Math.PI;
const night=rgb(0x221b33),steel=rgb(0x746d8b),ice=rgb(0x7ceaff);
const pink=rgb(0xff69b9),gold=rgb(0xffb675),white=rgb(0xffeced);

function arch(batch,x,y,z,rx,ry,width,color,steps=22,start=0,end=tau,material=5) {
  const at=(angle,edge)=>[x+Math.cos(angle)*(rx+edge),y+Math.sin(angle)*(ry+edge),z];
  for(let i=0;i<steps;i++){
    const a=start+(end-start)*i/steps,b=start+(end-start)*(i+1)/steps;
    batch.quad(at(a,0),at(b,0),at(b,width),at(a,width),color,material);
  }
}

export function concourse(batch,car,low) {
  const {box,beam,quad,tri}=batch;
  const accent=rgb(car.neon);
  // Inlaid crossing stripes, chevrons and flush marker lights.
  for(const s of [-1,1]){
    for(let i=0;i<10;i++){
      const z=-9+i*2;
      quad([s*8,.012,z],[s*8.06,.012,z],[s*8.06,.012,z+.9],[s*8,.012,z+.9],accent,1);
    }
    for(let i=0;i<7;i++){
      const x=s*(4.28+i*.43);
      quad([x,.012,.76],[x+.22,.012,.76],[x+.22,.012,2.1],[x,.012,2.1],steel);
    }
    for(let i=0;i<4;i++){
      const z=3.7+i*.29;
      quad([0,.012,z],[s*.54,.012,z+.17],[s*.54,.012,z+.24],[0,.012,z+.07],accent,1);
    }
  }
  // Sofra's little night counter. Pink noren curtains, lanterns, a grinning
  // pixel face and a pitched roof, with a lit service window under the eaves.
  const x=-6,z=-3.4;
  box(x,1.36,z,3.15,2.65,1.48,night);
  box(x,1.57,z+.76,2.84,1.68,.052,rgb(0xa64984),1);
  for(const s of [-1,1]){
    beam([x+s*1.96,2.55,z+.99],[x,3.35,z+.99],.12,pink,5);
    quad([x+s*1.96,2.55,z+1],[x,3.35,z+1],[x,3.35,z-1],[x+s*1.96,2.55,z-1],rgb(0x683854),4);
    box(x+s*1.43,1.34,z+.86,.14,2.66,.14,steel);
    box(x+s*1.72,2.02,z+.84,.28,.64,.29,gold,5);
    for(const h of [1.69,2.35])box(x+s*1.72,h,z+.84,.21,.06,.2,night);
    box(x+s*.32,1.68,z+.83,.104,.225,.045,white,5);
    for(let k=-1;k<2;k++)box(x+s*.59+k*.08,1.44,z+.84,.046,.097,.02,pink,5);
  }
  for(let i=-3;i<=3;i++)box(x+i*.39,2.27,z+.91,.36,.46,.048,i%2?pink:rgb(0xffa4cc),1);
  arch(batch,x,1.45,z+.85,.16,.11,.04,white,9,Math.PI,tau);
  box(x,.83,z+.97,3.03,.13,.6,steel,4);
  box(x,.71,z+1,2.89,.04,.36,pink,5);
  for(const dx of [-.83,.83])box(x+dx,.29,z+1.34,.38,.58,.38,night,4);

  // Workshop assembly gantry, suspended isometric die and three circuit layers.
  for(const s of [-1,1]){
    box(6+s*1.46,1.61,z,.2,3.22,.59,steel,4);
    box(6+s*1.46,1.62,z+.31,.064,2.85,.04,ice,5);
    beam([6+s*1.46,2.53,z],[6+s*.87,3.15,z],.16,night);
  }
  for(let k=0;k<3;k++){
    box(6,.25+k*.25,z,2.68-.26*k,.154,1.75-.18*k,night,4);
    box(6,.3+k*.25,z+.89-.09*k,2.68-.26*k,.045,.036,ice,5);
  }
  box(6,3.17,z,3.3,.18,.67,night);
  box(6,3.07,z,2.62,.04,.49,ice,5);
  for(const s of [-1,1])for(const u of [-1,1]){
    const a=[6+s*.69,1.71,z],b=[6,1.71,z+u*.69];
    tri(a,b,[6,2.49,z],ice,14);
    tri(a,b,[6,1.05,z],accent,14);
  }

  // Ascending steps, broken orbital dial and an eight-point beacon.
  for(let j=0;j<9;j++){
    const h=.18+j*.16;
    box((j-4)*.31,h/2,-8,.295,h,1.1,steel,4);
    box((j-4)*.31,h,-7.43,.285,.04,.045,gold,5);
  }
  arch(batch,0,2.01,-8.4,1.92,1.92,.15,steel,32,-.65,Math.PI*1.21,4);
  arch(batch,0,2.01,-8.36,1.86,1.86,.042,gold,32,-.65,Math.PI*1.21);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,d=i%2?.42:.77;
    tri([-.12*Math.sin(a),2.42+.12*Math.cos(a),-8],[.12*Math.sin(a),2.42-.12*Math.cos(a),-8],[d*Math.cos(a),2.42+d*Math.sin(a),-8],gold,5);
  }
  // Contact relay and illuminated arcade.
  box(7,1.54,4.5,.28,3.08,.29,steel,4);
  for(let i=0;i<3;i++)arch(batch,7,1.78,4.55,.46+.46*i,.46+.46*i,.08,ice,18,.61,2.53);
  box(7,1.83,4.68,.32,.32,.32,white,5);
  for(let i=-1;i<=1;i++){
    const px=-7+i*1.1;
    box(px,1.2,4.5,1.03,2.4,.93,night);
    box(px,1.58,4.98,.85,.77,.05,[pink,ice,gold][i+1],14);
    box(px,1.05,5.07,.99,.13,.38,steel,4);
    box(px,2.35,4.57,1.04,.18,1.11,[pink,ice,gold][i+1],5);
  }
  if(low)return;
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const p=side*(2.41+i*.11);
    quad([p,.012,-3],[p+.045,.012,-3],[p+.045,.012,3],[p,.012,3],steel);
  }
}

// The horizon is composed in layers. Every car has its own landmark that
// reads from the low front three-quarter camera as well as the reverse view.
export function skyline(batch,shuttle,car,low,sign){
  const {box,quad,beam,tri}=batch;
  const accent=rgb(car.neon),trim=rgb(car.trim),fog=rgb(car.fog);
  const n=low?12:20;
  if(car.index===0||car.index===8){
    // Thin rain streaks move in the vertex pass, batched with the skyline.
    for(let i=1;i<(low?62:173);i++){
      const x=Math.round(94*Math.sin(i*1.72))*.125,z=11*Math.cos(i*5.2),y=9.8+Math.sin(i)*.45;
      tri([x,y,z],[x+.009,y,z],[x,y-.14,z+.018],i%3?steel:accent,16);
    }
  }
  switch(car.index){
    case 0:{
      // A raised commuter line crosses in front of the tower canyon.
      box(0,3.86,-14.2,57,.68,2.6,steel,4);
      box(0,4.12,-12.86,57,.09,.09,ice,5);
      box(0,3.48,-12.92,57,.075,.09,pink,5);
      for(let i=-3;i<=3;i++){
        box(i*7,0,-14.2,.78,7.2,1.4,steel);
        beam([i*7,1,-14.2],[i*7+2.5,3.66,-14.2],.48,steel);
      }
      for(const s of [-1,1]){
        const x=s*14;
        box(x,2,-6,3.4,10,5,night,6);
        sign(x,3.14,-3.32,3.45,1.24,[0,1],s<0?'ゲーム':'ネオン',s<0?pink:ice,false);
        sign(x-s*1.82,4.5,-4.4,1.52,5.2,[-s,0],s<0?'夜光':'電気',s<0?gold:pink);
        for(let i=0;i<3;i++)box(x,1.4+i*2.64,-6,3.67,.12,5.25,i===0?gold:steel,i===0?5:4);
      }
      for(let i=-1;i<=1;i++){
        const x=i*6.12;
        shuttle.box(x,0,0,6,1.47,1.64,rgb(0xb7bfd8),4);
        shuttle.box(x,-.35,.84,6,.16,.02,pink,5);
        for(let k=-3;k<=3;k++)shuttle.box(x+k*.78,.19,.84,.64,.54,.02,k%3?gold:ice,1);
      }
      break;
    }
    case 1: // A faceted glacial crown and its cold survey lights.
      for(let i=0;i<n;i++){
        const x=(i/n-.5)*48,h=4+12*Math.sin(4*i)**2;
        const a=[x-3,-2,-18],b=[x+3,-2,-18],c=[x+.6,h,-22],d=[x,1,-15];
        tri(a,c,d,ice,4);tri(b,c,d,rgb(0x678cac),4);beam(d,c,.05,ice,5);
      }break;
    case 2: // Heliostat field with a radiant particle collector.
      for(let i=0;i<4;i++)arch(batch,-10,5,-19-i*2,5+i,5+i,.16, i%2?trim:gold,n*2,0,tau,i%2?4:5);
      for(let i=-5;i<6;i++)beam([i*3,0,-15],[i*3-1,2,-18],.31,steel);
      break;
    case 3: // Greenhouse ribs, trailing vines and folded leaves.
      for(let i=-3;i<=3;i++){
        const x=i*4.2,h=6+Math.sin(i*6.9)*2;
        arch(batch,x,h,-16,2.05,2.65,.17,accent,12,0,Math.PI);
        beam([x-2,0,-16],[x-2,h,-16],.2,steel);
        for(let j=0;j<6;j++){
          const y=h-j*.7;
          tri([x-2,y,-16],[x-2,y-.92,-16],[x-2+Math.sin(j*7)*1.85,y+.6,-15],j%2?ice:accent,4);
        }
      }break;
    case 4: // A shoal of luminous origami rays above the pressure tunnels.
      for(let i=0;i<n;i++){
        const x=15*Math.sin(i*4),y=4+(i*17%9)*.64,z=-13-i*.32;
        for(const s of [-1,1])tri([x,y,z+.88],[x,y-.2,z-.74],[x+s*1.13,y+.29,z],s>0?ice:accent,14);
        beam([x,y,z],[x+.28,y-.3,z-1.5],.036,accent,5);
      }break;
    case 5: // Steel trusses frame the molten heart of the foundry.
      for(const z of [-14,15]){
        box(0,6,z,34,.34,1.3,trim,4);
        for(let i=-7;i<=7;i++){
          beam([i*2,6,z],[i*2+1,7.66,z],.23,steel,4);
          beam([i*2+1,7.66,z],[i*2+2,6,z],.16,trim,4);
          box(i*2,2.6,z,.13,6.5,.14,i%2?gold:accent,14);
        }
      }break;
    case 6: // An astronomical clock over the colonnade.
      for(let i=0;i<3;i++)arch(batch,-7,6,-17,4.65+i*.58,4.65+i*.58,.13,accent,n*2,.05,tau);
      for(let j=0;j<36;j++){
        const a=j*tau/36;
        const hand=r=>[-7+Math.cos(a)*r,6+Math.sin(a)*r,-16.91];
        beam(hand(4.4),hand(j%3?4.74:5.26),.065,gold,5);
      }break;
    case 7: // Suspended transit hubs with luminous suspension cables.
      for(const s of [-1,1]){
        for(let k=0;k<3;k++)box(s*11,5+k*2,-15,5-k,.5,6-k,steel,4);
        for(let i=0;i<=10;i++)beam([s*i,3,-15],[s*11,10,-15+i*.19],.075,accent,5);
      }
      box(0,2.95,-15,32,.32,2.1,trim,4);break;
    case 8: // A bank of turbine rotors beyond the circuit.
      for(let i=-2;i<=2;i++){
        const x=i*7;
        box(x,3.4,-16,.22,7,.29,steel);
        for(let j=0;j<3;j++){
          const a=tau*j/3+i*.66;
          tri([x-.18,6.83,-16],[x+.18,7.17,-16],[x+3.35*Math.cos(a),7+3.35*Math.sin(a),-16],accent,15);
        }
        box(x,7,-16,.47,.47,.47,accent,5);
      }break;
    case 9: // Pressurised lunar habitat shells with lit geodesic seams.
      for(const x of [-10,8])for(let i=0;i<5;i++){
        arch(batch,x,0,-14-i,5-i*.35,5-i*.35,.15,i===0?ice:steel,n,0,Math.PI,i===0?5:4);
        if(i<4)for(let j=0;j<8;j++){
          const pt=(k,offset)=>[x+(5-(i+offset)*.35)*Math.cos(k*Math.PI/8),(5-(i+offset)*.35)*Math.sin(k*Math.PI/8),-14-i-offset];
          quad(pt(j,0),pt(j+1,0),pt(j+1,1),pt(j,1),j%2?fog:steel,4);
        }
      }break;
  }
}
