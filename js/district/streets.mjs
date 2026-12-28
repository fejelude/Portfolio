import * as T from '../vendor/three-r160.1.mjs';
import {batch,random} from './mesh.mjs';
import {district,BOUNDS} from './routes.mjs';

const SWATCHES={
 JPN:[0xff5c99,0x5ceeff,0xab84ff,0xffad77],
 KOR:[0x49e2ff,0x879bff,0x59ffe0,0xfc79ce],
 CHN:[0xff543e,0xffca67,0xff8270,0x4be5e9],
 PHL:[0x71ffce,0x5fb3ff,0xffca82,0xee79b5]
};
const SIGNS=[
 ['カラオケ','KARAOKE'],['ゲーム','ARCADE'],['東京','TOKYO'],['ラーメン','RAMEN'],['レコード','VINYL'],['電気街','ELECTRIC'],['酒場','IZAKAYA'],['本屋','BOOKS'],
 ['노래방','KARAOKE'],['게임','ARCADE'],['서울','SEOUL'],['분식','SNACKS'],['카페','COFFEE'],['서점','BOOKS'],['한강','RIVER'],['사진','PHOTO'],
 ['夜市','NIGHT MARKET'],['茶馆','TEA HOUSE'],['面馆','NOODLES'],['商店','STORE'],['花店','FLOWERS'],['书店','BOOKS'],['电影','CINEMA'],['小吃','SNACKS'],
 ['FEJE','STUDIOS'],['BAY','BAYWALK'],['KAPE','COFFEE'],['SARI','STORE'],['PIXEL','PLAY'],['RIDE','NIGHT SHIFT'],['HALO','ICE'],['OPEN','24 / 7']
];
const amber=0xffc773,light=0xfff1c8,dark=0x191635,steel=0x424170;
function makeSigns(){
 const board=document.createElement('canvas');board.width=1024;board.height=1024;
 const g=board.getContext('2d');
 SIGNS.forEach(([main,small],i)=>{
  const x=i%4*256,y=Math.floor(i/4)*128;
  const c='#'+SWATCHES[['JPN','KOR','CHN','PHL'][i>>3]][i%4].toString(16).padStart(6,'0');
  g.fillStyle='#201931';g.fillRect(x,y,256,128);g.strokeStyle=c;g.lineWidth=6;
  g.strokeRect(x+5,y+5,246,118);g.textAlign='center';g.textBaseline='middle';
  g.fillStyle=c;g.shadowColor=c;g.shadowBlur=6;
  g.font='bold 59px sans-serif';g.fillText(main,x+128,y+53,219);
  g.shadowBlur=0;g.fillStyle='#fff2df';g.font='bold 22px monospace';g.fillText(small,x+128,y+100,222);
 });
 const tex=new T.CanvasTexture(board);tex.colorSpace=T.SRGBColorSpace;
 const boardMaterial=new T.MeshBasicMaterial({map:tex});
 boardMaterial.userData.clock={value:0};
 boardMaterial.onBeforeCompile=shader=>{
  shader.uniforms.clock=boardMaterial.userData.clock;
  shader.fragmentShader='uniform float clock;\n'+shader.fragmentShader.replace('#include <map_fragment>',
   '#include <map_fragment>\nfloat scan=fract(vMapUv.y*8.0-clock*.45); diffuseColor.rgb*=.93+.22*pow(scan,14.);');
 };
 return boardMaterial;
}

function windows(){
 return new T.ShaderMaterial({uniforms:{clock:{value:0}},vertexColors:true,
  vertexShader:`varying vec3 v;varying vec3 tint;void main(){v=position;tint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float clock;varying vec3 v;varying vec3 tint;
   void main(){
    vec2 id=vec2((v.x+v.z)*1.8,v.y*1.24);
    vec2 f=abs(fract(id)-.5);
    float n=fract(sin(dot(floor(id),vec2(14.75,72.63)))*753.4);
    float lit=step(f.x,.35)*step(f.y,.305)*step(.42,n);
    vec3 c=mix(vec3(.074,.063,.17),vec3(.25,.20,.43),min(1.,v.y*.05));
    c+=step(f.y,.47)*.027;
    vec3 lamp=mix(sqrt(tint),vec3(1.,.73,.39),step(.84,n));
    float dim=.8+.2*sin(1.8*clock+65.*n);
    c+=lit*lamp*(.35+n*.53)*dim;
    gl_FragColor=vec4(mix(c,vec3(.30,.19,.42),smoothstep(23.,58.,distance(cameraPosition,v))),1.);
   }`
 });
}

// A single surface beneath the elevated road grid. Keep the road's wet
// reflection separate so the apparent wave motion only affects open water.
function seaMaterial(){
  return new T.ShaderMaterial({
    uniforms:{clock:{value:0}},
    vertexShader:`
      varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec3 v;
      uniform float clock;
      void main(){
        vec2 p=v.xz;
        float t=clock*.95;
        float n=sin(7.*p.y+2.*t+sin(2.*p.x+t)+.5*cos(3.*p.x+.3*t));
        float a=cos(p.x*3.4+t+sin(p.y*4.-t))*sin(p.y*19.-t*3.);
        float f=n*.37+a*.47+.25*sin(p.x*1.8+t+p.y*3.);
        vec3 base=mix(vec3(.033,.099,.228),vec3(.07,.4,.57),.44+.45*f);
        base+=vec3(.39,.77,.91)*smoothstep(.63,.92,f);
        gl_FragColor=vec4(mix(base,vec3(.28,.21,.43),smoothstep(25.,60.,distance(v,cameraPosition))),1.);
      }
    `
  });
}

function windmill(){
  const rotor=batch();
  rotor.ball(0,0,0,.24,0xc9deff);
  for(let j=0;j<3;j++){
    const a=j*Math.PI*2/3,u=Math.sin(a),v=Math.cos(a);
    rotor.line(0,0,0,1.51*u,1.51*v,0,.185,0xa8b2cc);
    rotor.line(1.5*u,1.5*v,0,2.82*u,2.82*v,0,.123,0xdfe7ff);
    rotor.line(2.8*u,2.8*v,0,3.04*u,3.04*v,0,.112,0xff5274,1.2);
  }
  return rotor.finish();
}
// A group covers four parcels. One city block is twelve scene units across.
function chunk(cx,cz,atlas,facades,ocean,rotor){
 const water=batch(),fans=[];
 const group=new T.Group(),geo=batch(),towers=batch();
 const {box:B,ball:F,tube:C,line:L}=geo;
 const coords=[],uv=[];
 const rnd=random(Math.imul(cx+3055,73856093)^Math.imul(cz+2175,19349663));
 const pick=list=>list[Math.floor(rnd()*list.length)];
 const panel=(x,y,z,w,h,id,axis)=>{
   for(const [a,b] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
     const j=(a-.5)*w;
     coords.push(x+[j,0,-j,0][axis],y+(b-.5)*h,z+[0,-j,0,j][axis]);
     uv.push((id%4+(a?.992:.008))/4,1-((id>>2)+(b?.012:.988))/8);
   }
 };
 function tree(x,z,palms,snow){
   const h=1.1+rnd()*1.45;
   C(x,h*.5,z,.115,h,0x613754);
   if(palms){
     for(let i=0;i<6;i++){
       const a=i*1.047;
       L(x,h,z,x+1.25*Math.sin(a),h+.35-rnd(),z+Math.cos(a)*1.25,.24,i%2?0x2ab78c:0x49d7af);
     }
   }else{
     const colors=snow?[0xabeaff,0xf4fbff,0xaab8ef]:pick([[0xfa70af,0xff98cc,0xffcccc],[0x39a589,0x6cd4a7,0x37a4b7]]);
     for(let j=0;j<5;j++){
       F(x+Math.cos(j*3)*.38,h+1-j*.19,z+Math.sin(j*3)*.43,.61+rnd()*.26,pick(colors));
     }
   }
 }
 function shrine(x,z,layers,c,japan){
   B(x,.44,z,5.2,.68,5.2,steel);
   for(let i=0;i<layers;i++){
     const r=4.7-i*.46,y=i*1.6+.77;
     B(x,y+.62,z,r-.75,1.26,r-.75,japan?0xcd454f:0x9a3946);
     for(const s of [-1,1]){
       B(x,y+.74,z+s*(r-.68)/2,r-.95,.64,.11,amber,1.15);
       B(x+s*(r-.68)/2,y+.74,z,.11,.64,r-.95,amber,1.15);
       for(const side of [-1,1])C(x+s*(r-1)*.5,y+.7,z+side*(r-1)*.5,.12,1.4,0x741938);
     }
     for(let j=0;j<3;j++)B(x,y+1.35+j*.14,z,r+.56-j*.68,.16,r+.56-j*.68,j?dark:c,j?0:1.25);
     for(const s of [-1,1])for(const side of [-1,1]){
       const a=x+s*r*.5,b=z+side*r*.5;
       L(a,y+1.38,b,a+s*.56,y+1.84,b+side*.56,.17,c,1.4);
     }
   }
   C(x,layers*1.6+1.45,z,.09,1.5,amber,1.2);
 }
 function beacon(x,z,code){
   const seoul=code==='KOR',tint=seoul?0x52dfff:0xff5a76;
   for(let s=0;s<3;s++){
     const a=s*Math.PI*2/3;
     L(x+Math.cos(a)*2,.1,z+Math.sin(a)*2,x,8,z,.41,0xa794c9);
   }
   C(x,9,z,.47,17,0xd8cff3);
   if(!seoul){
     for(const y of [5,13]){
       F(x,y,z,1.95,tint,1.34);C(x,y,z,1.95,.4,light,1.26);
     }
   }else for(let n=0;n<6;n++)C(x,12.7+n*.53,z,n===0||n===5?1.94:1.75,.53,n%2?tint:0x453598,n%2?1.14:0);
   C(x,18,z,.13,6,tint,1.5);F(x,21,z,.24,light,2);
 }
 for(let i=0;i<4;i++){
   const x=cx*24+(i%2)*12+6,z=cz*24+(i>>1)*12+6;
   const plaza=Math.abs(x)<12&&Math.abs(z)<12;
   const {place,urban,code,sea,old,palms,snow,desert,central}=district(x,z);
   const colors=SWATCHES[code]||SWATCHES.CHN,accent=pick(colors);
   const rx=x-place[2],rz=z-place[3];
   // Street furniture belongs to the same tile as its corner, even on bridges.
   for(const s of [-1,1]){
     const X=x+4*s,Z=z+4*s;
     B(X,1.21,Z,.085,2.4,.085,steel);
     B(X,2.27,Z,.29,.36,.29,dark);
     for(let j=-3;j<=3;j++){
       B(X+j*.49+2*s,.023,Z,.26,.016,.59,0xbfa8e1);
       B(X,.023,Z+j*.49+2*s,.59,.016,.26,0xbfa8e1);
     }
   }
   if(plaza)continue;
   // Each outward-facing lane ends at a lit rail just past the front bumper.
   for(const side of [-1,1]){
     const edgeX=x-6===BOUNDS[side<0?0:1],edgeZ=z-6===BOUNDS[side<0?2:3];
     if(!edgeX&&!edgeZ)continue;
     for(const axis of [0,1]){
       if(axis?!edgeZ:!edgeX)continue;
       const X=x-6+(axis?0:1.65*side),Z=z-6+(axis?1.65*side:0);
       B(X,.66,Z,axis?4:.15,.44,axis ? .15 : 4,dark);
       for(const k of [-1.68,1.68])B(X+axis*k,.55,Z+(1-axis)*k,.14,1.1,.14,steel);
       for(let k=-1.6;k<=1.61;k+=.8)B(X+axis*k,.66,Z+(1-axis)*k,axis ? .45 : .17,.28,axis ? .17 : .45,amber,1.5);
     }
   }
   if(!sea){
     const p=x-3.7,q=z-3.7;
     C(p,2.62,q,.07,5.24,steel);
     B(p,5,q,1,.1,.11,steel);
     const nextStreet=!district(x,z+12).sea&&!(Math.abs(x)<12&&Math.abs(z+12)<12);
     if(nextStreet)for(const k of [-.35,.35]){
       L(p+k,5,q,p+k,4.55,q+6,.028,dark);
       L(p+k,4.55,q+6,p+k,5,q+12,.028,dark);
     }
     if((cx+cz+i)%2===0){
       B(x+1.8,1,z+3.56,1.03,1.64,.61,0xc9346b);
       B(x+1.8,1.38,z+3.88,.88,.63,.035,0xbdeeff,1.55);
       for(let k=0;k<4;k++)B(x+1.51+k*.19,1.38,z+3.91,.11,.45,.03,k%2?accent:0xff9d54);
       B(x+1.8,.54,z+3.89,.61,.18,.04,dark);
     }
   }
   if(sea){
     water.box(x,-.066,z,8,.16,8,0x224179);
     // Repeating pylons support a continuous span along the two main axes.
     const towerX=Math.abs((x-6)%72)===0,towerZ=Math.abs((z-6)%72)===0;
     for(const s of [-1,1]){
       B(x,.26,z+4*s,8,.07,.1,accent,1.35);
       B(x+4*s,.26,z,.1,.07,8,accent,1.35);
       for(const a of [-3.88,-2,0,2,3.88]){
         B(x+a,.15,z+4*s,.08,.35,.08,steel);
         B(x+4*s,.15,z+a,.08,.35,.08,steel);
       }
       if(towerX||towerZ){
         const elevated=towerZ;
         const X=elevated?x+3.91*s:x,Z=elevated?z:z+3.91*s;
         C(X,4.1,Z,.15,8.2,0xcc4853);
         F(X,8.23,Z,.14,light,2);
         for(const k of [-3.95,-2.73,-1.5,1.5,2.73,3.95]){
           L(X,8-Math.abs(k)*.21,Z,X+(elevated?0:k),.31,Z+(elevated?k:0),.045,amber,1.27);
         }
       }
     }
     if(towerZ||towerX){
       const a=towerZ?4:0,b=towerZ?0:4;
       for(const h of [5.16,7.23])B(x-a*1.5,h,z-b*1.5,a+.3,.24,b+.3,0xe55867);
     }else if(rnd()<.075){
       C(x,2.52,z,.133,5.6,0xd1daff);
       fans.push([x,5.28,z+.16]);
     }
     continue;
   }
   B(x,.104,z,8,.207,8,urban?0x645780:snow?0xccd9fe:desert?0xcd8366:0x22536a);
   B(x,.16,z,8.03,.073,8.03,accent,.87);
   const park=!urban?rnd()<.6:(!central&&rnd()<.085);
   if(park){
     if(rnd()<.45||desert){
       const high=1.8+5*rnd();
       F(x,.2,z,3.7,desert?0xb66b5c:0x434875,0,high,3.5);
       if(snow)F(x,high*.66,z,1.56,0xddefff,0,high*.43,1.6);
     }
     if(!snow&&rnd()<.16){
       C(x,3.42,z,.142,6.84,0xbbcafc);
       fans.push([x,6.85,z+.16]);
     }
     if(!desert)for(let a=0;a<6;a++)tree(x+rnd()*5.9-3,z+rnd()*5.9-3,palms,snow);
     continue;
   }
   if(rx===6&&rz===-18&&(code==='CHN'||code==='KOR')&&!old){
     beacon(x,z,code);continue;
   }
   if((old&&rnd()<.67)||(code==='JPN'&&rx===-6&&rz===-18)||(rnd()<.09&&code!=='PHL')){
     shrine(x,z,2+Math.floor(rnd()*4),accent,code==='JPN');
     tree(x+2.9,z+2.62,false,snow);continue;
   }
   const height=(2.5+rnd()*5.7)*(place[4]*.27+.39);
   const low=old||palms||!urban||rnd()<.21;
   const base=low?2.78:3.78;
   B(x,base/2,z,6.3,base,6.3,pick([0x3d4168,0x504371,0x69395c,0x293566]));
   if(!low&&rnd()<.25){
     const floors=3+Math.floor(rnd()*6);
     for(let n=0;n<floors;n++){
       const y=base+n*1.22;
       B(x,y+.51,z,5.36,1.23,5.45,dark);
       B(x,y+.96,z,6.3,.22,6.3,steel);
       B(x,y+.77,z,6,.06,6,accent,1.35);
     }
   }else if(!low){
     const h=height*(1+rnd()*2);
     towers.box(x,h*.5+base,z,5.77,h,5.77,accent,1.2);
     B(x,base+h,z,6,.14,6,accent,1.26);
     B(x,base+h+.55,z,4.6,1,4.6,dark);
     if(rnd()<.48){
       C(x,base+h+2,z,.08,2.1,steel);F(x,base+h+3,z,.16,0xff5e80,2);
     }
   }
   B(x,base-.19,z,6.75,.13,6.75,accent,1.65);
   B(x,2.25,z,6.55,.17,6.55,dark);
   B(x,1.31,z,6.32,1.57,6.32,pick([0x786bdf,0xe89775,0x519ae5]),.76);
   const offset=code==='KOR'?8:code==='JPN'?0:code==='PHL'?24:16;
   for(let a=0;a<4;a++){
     const dx=[0,1,0,-1][a],dz=[1,0,-1,0][a];
     let index=offset+Math.floor(rnd()*8);
     if((index===2&&place[0]!=='Tokyo')||((index===10||index===14)&&place[0]!=='Seoul'))index--;
     panel(x+dx*3.41,low?2.21:2.94,z+dz*3.41,low?2.05:3.1,low?.94:1.46,index,a);
     for(let j=-2;j<=2;j++){
       B(x+dx*3.177+dz*j,1.28,z+dz*3.177+dx*j,.061,1.77,.061,dark);
     }
     // Give the glass some depth with a recessed door and lit display shelves.
     const front=(side,y,d,w,h,color,lit=0)=>{
       B(x+dx*d+dz*side,y,z+dz*d+dx*side,dx ? .05 : w,h,dz ? .05 : w,color,lit);
     };
     front(.5,1.19,3.18,.88,1.95,dark);
     front(.5,1.38,3.21,.69,1.18,0x453456);
     front(.75,1.12,3.24,.06,.45,light);
     for(const k of [-1.5,1.5]){
       front(k,.83,3.18,.9,.53,steel);
       front(k,1.12,3.21,.9,.05,light,1.18);
       front(k,1.64,3.2,.92,.08,accent,1.2);
     }
     if((a+i)%2===0)for(const sign of [-1,1]){
       const X=x+dx*3.46+dz*sign*2.53,Z=z+dz*3.46+dx*sign*2.53;
       if(code==='CHN'||old){
         C(X,2.21,Z,.266,.56,0xff5039,1.7);
         C(X,1.81,Z,.065,.35,amber,1.3);
       }else B(X,2.46,Z,.29,2.65,.29,accent,1.8);
     }
   }
   if(central||rnd()<.6)tree(x-3.18,z+3.14,palms,snow);

 }
 group.add(geo.finish());
 const waves=water.finish();waves.material.dispose();waves.material=ocean;
 if(waves.geometry.attributes.position.count)group.add(waves);else waves.geometry.dispose();
 group.fans=fans.map(pos=>{
   const fan=rotor.clone();fan.position.set(...pos);group.add(fan);return fan;
 });
 const offices=towers.finish();offices.material.dispose();offices.material=facades;
 if(offices.geometry.attributes.position.count)group.add(offices);else offices.geometry.dispose();
 if(coords.length){
   const panels=new T.BufferGeometry();
   panels.setAttribute('position',new T.Float32BufferAttribute(coords,3));
   panels.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   group.add(new T.Mesh(panels,atlas));
 }
 return group;
}

export function streets(){
 const root=new T.Group(),tiles=new Map(),atlas=makeSigns(),facades=windows(),ocean=seaMaterial(),rotor=windmill();
 let last='',queue=[];
 function update(x,z,time){
   atlas.userData.clock.value=facades.uniforms.clock.value=ocean.uniforms.clock.value=time;
   const X=Math.floor(x/24),Z=Math.floor(z/24),key=X+':'+Z;
   if(last!==key){
     last=key;queue=[];
     const wanted=new Set();
     for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
       const u=X+dx,v=Z+dz,id=u+':'+v;
       wanted.add(id);
       if(!tiles.has(id))queue.push({u,v,id,d:Math.hypot(u*24+12-x,v*24+12-z)});
     }
     queue.sort((a,b)=>a.d-b.d);
     for(const [id,tile] of tiles){
       if(wanted.has(id))continue;
       root.remove(tile);tiles.delete(id);
       for(const m of tile.children){
         if(m.geometry===rotor.geometry)continue;
         m.geometry.dispose();
         if(m.material!==atlas&&m.material!==facades&&m.material!==ocean)m.material.dispose();
       }
     }
   }
   // Build the nearest streets first and amortize the skyline over frames.
   for(let i=0;queue.length&&(i<2||queue[0].d<28);i++){
     const {u,v,id}=queue.shift(),tile=chunk(u,v,atlas,facades,ocean,rotor);
     tiles.set(id,tile);root.add(tile);
   }
   for(const tile of tiles.values())for(const fan of tile.fans)fan.rotation.z=time*.91+fan.position.x;
   return queue.length;
 }
 return {root,update,dispose(){rotor.geometry.dispose();rotor.material.dispose();ocean.dispose();atlas.map.dispose();atlas.dispose();facades.dispose();}};
}
