import * as T from '../vendor/three-r160.1.mjs';
import {batch,signs,lights} from './mesh.mjs';
import {distance} from './routes.mjs';

const palette={
  JPN:[0xff95d1,0xc73857,'#ffcaed'],KOR:[0x63ecff,0x3567b8,'#90fbff'],
  PHL:[0x64ffd5,0x14888f,'#9bffca'],CHN:[0xffb355,0xb32c3c,'#ffe699']
};
const locals={
  Tokyo:'東京',Seoul:'서울',Kyoto:'京都',Osaka:'大阪',Beijing:'北京',Shanghai:'上海',
  Sapporo:'札幌',Nara:'奈良',Busan:'부산',Chengdu:'成都',Taipei:'臺北','Hong Kong':'香港',
  Nagoya:'名古屋',Yokohama:'横浜',Naha:'那覇',Manila:'MAYNILA',Macau:'澳門'
};
const graphite=0x242242,concrete=0x68658c,cream=0xffefcc;

function rail(){
  const m=batch(),{box:B}=m;
  B(0,3.93,0,108,.34,1.97,graphite);
  for(const s of [-1,1]){
    B(0,4.19,s*.93,108,.31,.115,concrete);
    B(0,4.26,s*.996,108,.044,.054,0x94dcff,1.3);
    for(let x=-54;x<=54;x+=12){
      B(x,2,s*1.96,.43,4,.3,graphite);
      B(x,2.21,s*2.12,.19,2.74,.05,0x8595d2);
      B(x,3.88,0,.71,.35,4.53,concrete);
      B(x,3.79,s*2.26,.61,.12,.08,cream,1.54);
    }
  }
  return m.finish();
}
function express(){
  const m=batch(),{box:B,wheel:W}=m;
  for(let n=-2;n<=2;n++){
    const x=n*5.76;
    B(x,.84,0,5.61,1.18,1.46,0xdbd9ed);
    B(x,1.48,0,5.53,.15,1.32,0xa497bc);
    B(x,1.59,0,2.1,.12,.81,graphite);
    B(x,.6,0,5.62,.138,1.485,0xf14c78,1.14);
    B(x,.975,0,5.65,.51,1.484,graphite);
    for(const sign of [-1,1]){
      B(x+sign*1.94,.27,0,.85,.37,1.31,graphite);
      for(let j=-4;j<=4;j++){
        const a=x+j*.578;
        B(a,1,sign*.744,.457,.337,.05,(j+n)%4?cream:0x64cffb,1.32);
        if(Math.abs(j)===3)B(a,.42,sign*.742,.44,.32,.046,concrete);
      }
      if(n===sign*2){
        for(const z of [-.49,.49])W(x+sign*2.84,.62,z,.122,.066,sign>0?0x82eeff:0xff5461,2);
      }
    }
  }
  return m.finish();
}

// The station sign is authored on one reusable sheet. Never rasterize a
// whole background or stream third-party map tiles as the car crosses a city.
function arrival(place){
  const group=new T.Group(),m=batch(),{box:B,tube:C,line:L,ball:F}=m;
  const [name,code]=place,colors=palette[code]||palette.CHN;
  const [gold,paint,ink]=colors,atlas=signs(1),lighting=lights();
  const temple=code==='JPN'||code==='CHN'||code==='TWN';
  const traditional=code==='CHN'||code==='TWN'||name==='Kyoto'||name==='Nara';
  const width=2.29;
  for(const s of [-1,1]){
    const x=s*width;
    C(x,1.94,0,.116,3.88,paint,1.1);C(x,.42,0,.165,.84,graphite);
    C(x,3.94,0,.16,.35,gold,1.3);
    B(x,2.83,0,.245,.7,.245,paint);
    L(x,2.74,0,x-s*.78,3.53,0,.09,gold,1.25);
    if(temple){
      L(x,4.1,0,x+s*.72,4.28,0,.15,graphite);
      L(x,4.2,0,x+s*.72,4.38,0,.052,gold,1.5);
    }
    for(let k=0;k<3;k++){
      const u=s*(1.64+.34*k);
      const y=3.27-.084*k;
      C(u,3.59,0,.02,.81,paint);
      F(u,y,0,.165,traditional?0xff5532:gold,1.75,.246,.168);
      C(u,y-.238,0,.077,.078,graphite);
      C(u,y-.34,0,.023,.158,gold,1);
      lighting.glow(u,y,.18,.92,traditional?0xff7939:gold,.52);
    }
  }
  B(0,3.59,0,5.47,.17,.23,paint);
  B(0,3.93,0,5.23,.34,.34,paint);
  B(0,4.14,0,5.34,.146,.39,graphite);
  B(0,4.22,0,5.37,.045,.43,gold,1.36);
  B(0,3.756,0,3.16,.822,.45,gold,1.36);
  B(0,3.756,0,3.1,.775,.47,graphite);
  const text=locals[name]?locals[name]+'   '+name.toUpperCase():name.toUpperCase();
  for(const s of [-1,1]){
    atlas.label(0,3.76,s*.242,2.96,.67,text,ink,'#191330',s===1?0:Math.PI);
  }
  group.add(m.finish(),atlas.finish());lighting.finish(group);
  group.position.set(place[2],0,place[3]-5.4);
  return group;
}
function disposeGate(group){
  const maps=new Set();
  group.traverse(node=>{
    if(node.material?.map)maps.add(node.material.map);
    if(node.material?.uniforms?.falloff)maps.add(node.material.uniforms.falloff.value);
    node.geometry?.dispose();node.material?.dispose();
  });
  for(const map of maps)map.dispose();
}

export function transit(){
  const root=new T.Group(),track=rail(),train=express();
  root.add(track,train);
  let previous,entry;
  function update(run,time){
    const p=run.city;
    if(previous!==p){
      if(entry){root.remove(entry);disposeGate(entry);}
      previous=p;entry=arrival(p);root.add(entry);
      track.position.set(p[2],0,p[3]-12);
    }
    const near=distance(p,run.x,run.z);
    entry.visible=near<53;
    const row=p[3]-12+Math.round((run.z-p[3]+12)/72)*72;
    track.position.set(Math.round(run.x/12)*12,0,row);
    const modern=near>36||p[4]>=2&&!['Kyoto','Nara'].includes(p[0]);
    train.visible=track.visible=modern&&Math.abs(row-run.z)<36;
    if(train.visible){
      const x=time*8.6+Math.round((run.x-time*8.6)/96)*96;
      train.position.set(x,4.08,row);
    }
  }
  return {root,update};
}
