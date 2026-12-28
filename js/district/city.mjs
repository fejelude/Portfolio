import * as T from '../vendor/three-r160.1.mjs';
import {batch,lights,random,signs} from './mesh.mjs';
import {STOPS} from './drive.mjs';

const pink=0xff5798, peach=0xffba76, aqua=0x53e8f9, violet=0x986aff;
const steel=0x514e83, dark=0x211d42, glass=0x273158, milk=0xffedce;

export function town(){
  const city=new T.Group(),solid=batch(),{box:B,line:L,tube:C,ball:F}=solid;
  const atlas=signs(),{label}=atlas;
  const light=lights(),{glow,pool,shade}=light;
  const rnd=random(237),pick=a=>a[Math.floor(rnd()*a.length)];
  const rail=(x,y,z,w,d,color)=>B(x,y,z,w,.07,d,color,1.4);
  function trim(x,y,z,w,d,color){
    for(const s of [-1,1]){
      rail(x,y,z+s*d/2,w,.09,color);
      rail(x+s*w/2,y,z,.09,d,color);
    }
  }
  const block=(x,z,w,d,h,c)=>{B(x,.25+h/2,z,w,h,d,c);shade(x,.262,z,w*1.9,d*1.9);};
  // A cutaway island, with a lit seam all the way round the plinth.
  const base=batch();
  base.box(0,-1.48,0,26.6,1.7,26.6,0x241d43);
  base.box(0,-.99,0,28.05,.22,28.05,0x8353ed,1.35);
  base.box(0,-.51,0,28.4,.9,28.4,0x413067);
  base.box(0,-.13,0,28.2,.26,28.2,0x33365a);
  for(let i=-12;i<=12;i+=1.5){
    const h=.35+rnd()*.97;
    base.box(i,-1.78,13.25,1.32,h,.4,0x574491);
    base.box(13.25,-1.78,i,.4,h,1.32,0x574491);
    if(rnd()>.45)base.box(i,-1.58,13.47,.7,.07,.05,aqua);
    if(rnd()>.45)base.box(13.47,-1.58,i,.05,.07,.7,pink);
  }
  const barriers=batch();
  for(const side of [-1,1]){
    const edge=side*13.8;
    for(const [y,c] of [[.23,steel],[.45,0xbfa8fc]]){
      barriers.box(0,y,edge,27.6,.07,.1,c,1.4);barriers.box(edge,y,0,.1,.07,27.6,c,1.4);
    }
    for(let i=-13;i<=13;i+=2){
      barriers.box(i,.23,edge,.1,.53,.1,dark);barriers.box(edge,.23,i,.1,.53,.1,dark);
    }
    for(let i=-9.5;i<=9.5;i+=1.3){
      for(const lane of [0,11.9*side]){
        if(Math.abs(i)<2)continue;
        barriers.box(i,.018,lane,.64,.025,.09,0xbbbbe5,1);
        barriers.box(lane,.018,i,.09,.025,.64,0xbbbbe5,1);
      }
    }
    for(let i=-1.4;i<1.6;i+=.4){
      barriers.box(i,.018,side*2.45,.2,.026,.87,0xd7cdf7,1);
      barriers.box(side*2.45,.018,i,.87,.026,.2,0xd7cdf7,1);
    }
    for(const off of [-1,1])for(const [x,z] of [[2,9.9],[9.9,2],[9.9,9.9]]){
      const X=x*side,Z=z*off;
      C(X,1.6,Z,.065,3.2,steel);
      B(X,3.24,Z,.22,.33,.22,0xffd89f,1.55);
      B(X,3.48,Z,.39,.1,.39,dark);
      glow(X,3.24,Z,1.9,peach,.55);pool(X,.04,Z,4,4,peach,.36);
    }
  }
  for(const {x,z,color,gate:[u,v]} of STOPS){
    B(x,.102,z,8,.2,8,0x8e85b5);
    B(x,.224,z,7.84,.05,7.84,0x666088);
    pool(u,.05,v,4,4,color,.63);
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12;
      B(u+Math.cos(a)*.84,.041,v+Math.sin(a)*.84,.19,.03,.08,color,1.55,-a-Math.PI/2);
    }
  }
  const petals=batch();
  function leaves(x,z,h=2.1,blossom=true){
    const {line:L,ball:F,tube:C}=petals;
    const leaf=blossom?[0xff90c5,0xe461a0,0xffb5da,0xde5f9f]:[0x2ba49c,0x51c4ac,0x457db3,0x63d7b1];
    C(x,.25+h/2,z,.13,h,0x68456e);shade(x,.274,z,3,3);
    for(const side of [-1,1])L(x,h*.66,z,x+side*.64,h+.28,z-.2,.13,0x68456e);
    for(let i=0;i<17;i++){
      const a=i*2.4,r=Math.sqrt(i/17)*h*.47,size=h*(.24+.16*rnd());
      F(x+Math.cos(a)*r,h+.8-r*.49+rnd()*.3,z+Math.sin(a)*r,size,pick(leaf),0,size*.8);
    }
    for(let i=0;i<8;i++)B(x+(rnd()-.5)*2,.275,z+(rnd()-.5)*2,.13,.03,.08,pick(leaf),1);
  }
  function towerBlock(x,z,w,d,h,trim){
    block(x,z,w,d,h,0x3a3664);
    B(x,h+.28,z,w+.16,.24,d+.16,steel);
    B(x,h+.82,z,.6*w,1.13,.56*d,dark);
    B(x+.4,h+1.9,z,.09,1.85,.1,steel);
    B(x+.4,h+2.86,z,.14,.14,.14,pink,2);
    glow(x+.4,h+2.86,z,1,pink);
    for(const s of [-1,1]){
      rail(x,h+.16,z+s*(d+.2)/2,w+.2,.07,trim);
      rail(x+s*(w+.2)/2,h+.16,z,.07,d+.2,trim);
    }
    for(let y=1;y<h-.2;y+=.72){
      for(let u=.4;u<w-.1;u+=.57){
        const c=pick([trim,0x6870b9,peach,glass,glass,glass]);
        B(x-w/2+u,y,z+d/2,.29,.39,.06,c,1.2);
        B(x+w/2,y,z-d/2+u,.06,.39,.29,c,1.2);
      }
    }
  }
  // The arcade. A physical pixel marquee and a roof full of neon.
  towerBlock(-8.15,-8.15,3.25,3.25,6.6,aqua);
  towerBlock(-4.95,-8.42,2.67,2.67,8.9,violet);
  block(-6,-5.11,6,4.3,3.9,0x983f88);
  B(-6,4.19,-5.11,6.28,.23,4.52,0x6e3376);
  for(const y of [2.52,3.96,4.29])trim(-6,y,-5.11,6.33,4.56,pink);
  B(-6,5.64,-4.52,3.83,2.83,.28,0x50204e);
  B(-6,5.64,-4.32,3.58,2.57,.15,0x291335);
  for(let x=-8.4;x<=-3.45;x+=1.18){
    B(x,1.43,-2.94,1,1.97,.12,0x23153d);
    B(x,1.43,-2.85,.87,1.69,.08,0x794caa,1);
    for(let i=0;i<4;i++)B(x,1.81-i*.29,-2.8,.76,.09,.03,i%2?pink:0xffaf94,1.35);
  }
  B(-6,3.26,-2.89,5.86,1.2,.18,dark);
  label(-6,3.26,-2.783,5.74,1.13,'ARCADE','#ffadd9','#551344');
  label(-2.992,3.25,-5.11,4.21,1,'PLAY','#ffe1ed','#6c205c',Math.PI/2);
  pool(-5.3,.27,-2.31,7,2,pink);glow(-6,3.4,-2.68,5,pink,.23);
  for(const y of [1,1.6,2.2])B(-2.9,y,-5.1,.24,.16,3.8,pink,1.5);
  const alien=['  11111  ',' 1111111 ','111111111','112212211','112212211','111111111','11 111 11'];
  alien.forEach((row,j)=>[...row].forEach((p,i)=>{
    if(p!==' ')B(-6+(i-4)*.325,6.66-j*.325,-4.07,.328,.328,.44,p==='1'?0xff78b1:0x231443,p==='1'?1.04:.72);
  }));
  glow(-6,5.8,-3.64,6,pink,.22);
  leaves(-9.1,-3.23,1.9);leaves(-2.88,-8.39,1.7,false);

  // Broadcast tower. The trusses narrow exponentially towards the beacon.
  towerBlock(3.62,-8.38,2.8,2.8,5.2,violet);
  towerBlock(8.39,-8.26,2.3,2.3,4.1,aqua);
  block(6,-5.45,5.41,5.22,1.88,0x524371);
  trim(6,2.15,-5.45,5.63,5.44,peach);
  C(6,2.2,-5.54,1.69,.16,dark);
  C(6,2.32,-5.54,1.38,.16,0xdd572d,1.3);
  C(6,2.42,-5.54,1.17,.1,0x581e30);
  label(6,1.31,-2.835,4.95,1.17,'RENDER','#ffe4ac','#5d303b');
  label(8.71,1.31,-5.45,4.95,1.17,'RENDER','#ffe4ac','#5d303b',Math.PI/2);
  const tx=6,tz=-5.5;
  const levels=[[2.23,2.32],[3.83,1.57],[5.18,1.13],[6.48,.8],[7.8,.57],[9.06,.36],[10.05,.23]];
  for(let i=1;i<levels.length;i++){
    const [y,r]=levels[i-1],[Y,R]=levels[i];
    for(const xs of [-1,1])for(const zs of [-1,1]){
      const x=tx+r*xs,z=tz+r*zs,X=tx+R*xs,Z=tz+R*zs;
      L(x,y,z,X,Y,Z,.155,0xff5c38,1.65);
      L(x,y,z,tx-R*xs,Y,Z,.074,0xff8744,1.6);
      L(x,y,z,X,Y,tz-R*zs,.074,0xff8744,1.6);
    }
    trim(tx,Y,tz,2*R+.12,2*R+.12,i%2?0xff6c41:milk);
  }
  for(const [y,w] of [[6.4,2.83],[9.88,1.34]]){
    B(tx,y,tz,w,.81,w,0xb94740);B(tx,y+.12,tz,w+.09,.39,w+.09,milk,1.23);
    glow(tx,y,tz+1,6,0xff7234,.45);
  }
  C(tx,11.58,tz,.11,3.3,peach,1.6);
  for(let i=0;i<4;i++)C(tx,10.45+i*.72,tz,.17,.4,0xff4828,1.45);
  F(tx,13.33,tz,.18,0xffede5,2);glow(tx,13.33,tz,2.4,pink,.74);
  leaves(3,-3.45,1.61,false);leaves(9.1,-3.34,1.83);

  // The workshop has ribbed metal, clerestory windows and a rooftop terminal.
  block(-6.6,5.54,5.7,4.86,2.32,0x356192);
  trim(-6.6,2.62,5.54,6,5.2,aqua);
  B(-6.6,2.78,5.54,5.82,.22,5.02,dark);
  for(let i=0;i<8;i++){
    const x=-9+i*.68;
    B(x,1.48,7.985,.56,1.66,.08,0x202053);
    B(x,1.48,8.04,.45,1.39,.08,i<5?0x70d9ff:0xffaf71,1.3);
    B(x,1.16,8.09,.59,.09,.05,steel);
  }
  for(let i=0;i<6;i++)B(-3.7,1.45,3.67+i*.75,.15,1.44,.59,glass);
  label(-3.61,1.47,5.54,4.39,1.03,'STUDIO','#8bffff','#154260',Math.PI/2);
  pool(-6.88,.29,8.54,6,2,aqua);
  B(-6.5,4.24,5.35,4.68,2.58,.62,0x9c8ccc);
  B(-6.5,4.24,5.7,4.39,2.34,.15,dark);
  label(-6.5,4.29,5.795,4.14,2.04,'</>','#84fff8','#172244');
  glow(-6.5,4.24,5.87,5,aqua,.18);
  B(-6.5,3,5.45,5,.14,1.23,steel);
  for(let i=0;i<10;i++)B(-8.46+i*.42,3.12,6.02,.3,.07,.32,aqua,1);
  leaves(-3.12,8.68,1.8,false);
  // Torii, stepped bridge, koi pond and a lantern walk.
  B(6,.29,6,7.42,.1,7.43,0x315c79);
  B(6,.364,6,6.88,.05,6.98,0x2699ac,1);
  for(let i=0;i<53;i++)B(3.11+rnd()*5.9,.41,3.11+rnd()*5.9,rnd()*.62+.13,.016,.068,i%3?0x7edbdb:milk,.95);
  for(let i=-6;i<=6;i++){
    const z=6+i*.56,y=.56+.48*Math.cos(i*.24);
    B(6,y,z,2.17,.16,.52,0xbc455a);
    for(const s of [-1,1]){
      B(6+s,y+.4,z,.09,.8,.1,0x8c3547);
      B(6+s,y+.78,z,.12,.12,.59,0xff744e,1);
    }
  }
  for(const x of [4.6,7.4]){C(x,2,4,.14,3.4,0xff493c,1);C(x,.82,4,.22,.78,dark);}
  B(6,3.66,4,4.49,.32,.38,0xff513d,1);B(6,3.05,4,3.71,.19,.29,0xff6442,1);
  B(6,3.92,4,4.91,.22,.58,0x392341);
  for(const s of [-1,1]){
    L(6+s*2.16,3.92,4,6+s*2.79,4.09,4,.23,dark);
    for(const z of [5.51,8.43]){
      C(6+s*1.37,1.17,z,.07,1.8,dark);C(6+s*1.37,1.91,z,.22,.48,peach,1.48);
      glow(6+s*1.37,1.91,z,1.76,peach,.46);
    }
  }
  leaves(3,4.15,1.39);leaves(8.74,6.26,2.45);leaves(3.13,8.38,2.32);leaves(9,3.2,1.61);
  // Access steps, vending machines and planted verges give the lots a front.
  for(const {gate:[x,z],color} of STOPS){
    const sx=Math.abs(x)===1?Math.sign(x):0,sz=Math.abs(z)===1?Math.sign(z):0;
    B(x+sx*.94,.073,z+sz*.94,sx?.36:1.63,.145,sz?.36:1.63,steel);
    B(x+sx*.84,.15,z+sz*.84,sx?.08:1.56,.024,sz?.08:1.56,color,1.16);
  }
  for(const [x,z,c] of [[-8.9,8.65,0xfb4f6a],[-7.87,8.65,aqua],[3.26,-5.18,peach]]){
    B(x,1.04,z,.92,1.56,.62,c);
    B(x,1.31,z+.325,.76,.75,.051,milk,1);
    B(x,.63,z+.327,.48,.2,.063,dark);
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      B(x+(i-1)*.21,1.06+j*.238,z+.36,.123,.17,.04,pick([pink,aqua,steel]),1);
    }
  }
  for(const [x,z] of [[-8.21,-2.4],[-7.2,-2.4],[6.3,-2.48],[7.21,-2.48],[-2.74,4],[-2.74,3.14]]){
    B(x,.45,z,.89,.44,.72,0x593a62);
    for(let j=-1;j<=1;j++)F(x+j*.29,.73,z,.33,pick([0x39ac9c,0x72ebbb,0x427ead]));
  }
  city.add(solid.finish(),atlas.finish());light.finish(city);
  city.foliage=petals.finish();city.add(city.foliage);
  city.base=base.finish();city.add(city.base);
  city.barriers=barriers.finish();city.add(city.barriers);
  return city;
}

export function coupe(gold=false){
  const group=new T.Group(),mesh=batch(),{box:B, wheel:W,line:L}=mesh;
  const light=lights(),paint=gold?0xffb52c:0xeadffd;
  B(0,.33,0,1.17,.34,2.25,paint);
  B(0,.47,-.02,1.21,.23,2.09,paint);
  B(0,.65,-.12,.98,.33,1.29,0x291e5f);
  B(0,.84,-.16,.95,.1,.82,paint);
  B(0,.9,-.16,.19,.025,.87,gold?0xa55218:0x7545e8,1.3);
  B(0,.6,.89,.19,.05,.41,gold?0xa55218:0x7545e8,1.3);
  B(0,.36,1.13,1.02,.18,.05,dark);
  B(0,.88,-1.02,1.33,.064,.25,0x543fa0);
  B(0,.92,-1.02,1.33,.025,.25,paint);
  for(const side of [-1,1]){
    L(side*.44,.88,.29,side*.5,.53,.69,.055,paint);
    B(side*.44,.72,-1,.071,.32,.1,dark);
    B(side*.4,.44,1.165,.3,.16,.08,0xb0fcff,2);
    B(side*.4,.44,-1.145,.38,.18,.09,0x120d21);
    for(let j=0;j<4;j++)B(side*(.277+j*.079),.44,-1.199,.055,.104,.03,0xff3055,1.74);
    B(side*.41,.545,-1.151,.355,.021,.024,0xff908a,1.5);
    light.glow(side*.4,.42,1.29,1.35,aqua,.91);light.glow(side*.4,.42,-1.23,1.04,0xff214f,.64);
    light.pool(side*.4,.057,1.49,1.15,3,aqua,.74);

  }
  B(0,.36,-1.13,1.12,.24,.05,dark);
  for(let j=-2;j<=2;j++)B(j*.08,.184,-1.19,.025,.156,.175,0x594f86);
  B(0,.27,-1.17,1.21,.04,.066,paint);
  B(0,.705,-.798,.76,.032,.027,0xff3064,1.5);
  B(0,.43,-1.17,.4,.1,.024,0xffdca5,1);
  B(0,.17,-1.08,1.25,.12,.18,0x100b28);
  B(0,.63,-.79,.97,.1,.15,paint);
  for(const side of [-1,1]){
    B(side*.5,.8,-1.03,.065,.19,.27,0x5c4c91);
    B(side*.39,.22,-1.2,.18,.08,.12,0x131631);
    B(side*.39,.22,-1.268,.11,.042,.04,0x6affef,1);
    B(side*.61,.2,0,.05,.11,1,0x6c4dbd,1.3);
    B(side*.63,.61,.41,.22,.13,.16,paint);
    B(side*.41,.67,-.78,.06,.32,.12,paint);
    L(side*.46,.84,-.55,side*.52,.54,-.92,.074,paint);
  }
  light.shade(0,.052,0,2.7,4.3,1);
  light.pool(0,.054,0,3.3,3.7,0x935aff,.57);
  const wheels=[];
  for(const side of [-1,1])for(const z of [-.72,.73]){
    const w=batch();
    w.wheel(0,0,0,.244,.19,0x151128);
    w.wheel(side*.1,0,0,.17,.04,0x494372);
    for(let i=0;i<3;i++){
      const y=.14*Math.cos(i*Math.PI/3),dz=.14*Math.sin(i*Math.PI/3);
      w.line(side*.13,y,dz,side*.13,-y,-dz,.027,0xdcdcff,1.35);
    }
    const tire=w.finish();tire.position.set(side*.56,.235,z);
    wheels.push(tire);group.add(tire);
  }
  const brake=new T.Mesh(new T.BoxGeometry(.78,.057,.034),new T.MeshBasicMaterial({color:0xff3555}));
  brake.position.set(0,.71,-.81);group.add(brake);
  const jets=[-1,1].map(side=>{
    const flame=new T.Mesh(new T.ConeGeometry(.075,1,7),new T.MeshBasicMaterial({color:0x83f7ff}));
    flame.rotation.x=-Math.PI/2;flame.position.set(side*.39,.22,-1.27);group.add(flame);
    return flame;
  });
  group.animate=(run,time)=>{
    brake.visible=!!run?.brake;
    for(const tire of wheels){
      tire.rotation.order='YXZ';
      tire.rotation.x=(run?.roll||0)/.244;
      tire.rotation.y=tire.position.z>0?(run?.steer||0)*.33:0;
    }
    for(const jet of jets){
      jet.visible=!!run?.boost&&Math.hypot(run.vx,run.vz)>6;
      jet.scale.y=.36+.16*Math.sin(time*38);jet.position.z=-1.27-jet.scale.y/2;
    }
  };
  const plate=signs(1);plate.label(0,.43,-1.189,.388,.092,'FEJE','#170f2c','#fdf3bc',Math.PI);
  group.add(mesh.finish(),plate.finish());light.finish(group);
  return group;
}
