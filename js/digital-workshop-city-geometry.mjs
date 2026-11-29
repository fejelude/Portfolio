import {appendUrban} from './digital-workshop-city-urban.mjs';
// 32026: original procedural architecture, shared by live and still renderers.
// World units: x across districts, y altitude, z depth. No imported geometry.
export const TAU=Math.PI*2;
export const add=(a,b)=>a.map((v,i)=>v+b[i]);
export const sub=(a,b)=>a.map((v,i)=>v-b[i]);
export const mul=(a,n)=>a.map(v=>v*n);
export const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const unit=a=>mul(a,1/(Math.hypot(...a)||1));
export const mix=(a,b,t)=>a+(b-a)*t;
export const color=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];
export const seeded=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
export const C={base:0x161a2e,metal:0x31354b,glass:0x222b42,roof:0x43445c,cyan:0x17c9eb,rose:0xe54c9f,violet:0x9453e8,gold:0xe7d7ae,amber:0xe7b56c,white:0xdce5e8};
export function batch(){
 const data=[];
 function tri(a,b,c,h,m=0){
  const n=unit(cross(sub(b,a),sub(c,a))),rgb=color(h);
  if(Math.hypot(...n)<.1)return;
  for(const p of [a,b,c])data.push(...p,...n,...rgb,m);
 }
 function quad(a,b,c,d,h,m=0){tri(a,b,c,h,m);tri(a,c,d,h,m);}
 // horizontal ring cross-section, clockwise when viewed from above
 function loft(rings,h,m=0,caps=true){
  const k=rings[0].length;
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<k;j++){const l=(j+1)%k;quad(rings[i][j],rings[i+1][j],rings[i+1][l],rings[i][l],h,m);}
  if(caps)for(let j=1;j<k-1;j++){tri(rings[0][0],rings[0][j],rings[0][j+1],h,m===1?0:m);tri(rings.at(-1)[0],rings.at(-1)[j+1],rings.at(-1)[j],h,m===1?0:m);}
 }
 function section(x,y,z,w,d,bevel=.12,angle=0){
  const a=w/2,b=d/2,k=Math.min(a,b)*bevel,co=Math.cos(angle),si=Math.sin(angle);
  return [[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]].map(([u,v])=>[x+u*co-v*si,y,z+u*si+v*co]);
 }
 function tower(x,z,levels,h,m=0,angle=0){loft(levels.map(([y,w,d,dx=0,dz=0])=>section(x+dx,y,z+dz,w,d,.2,angle)),h,m);}
 function box(x,y,z,w,h,d,c,m=0,angle=0){tower(x,z,[[y-h/2,w,d],[y+h/2,w,d]],c,m,angle);}
 function beam(a,b,width,depth,h,m=0){
  const v=unit(sub(b,a)),u=unit(cross(Math.abs(v[1])>.95?[0,0,1]:[0,1,0],v)),n=cross(v,u);
  const ring=p=>[add(add(p,mul(u,-width/2)),mul(n,-depth/2)),add(add(p,mul(u,width/2)),mul(n,-depth/2)),add(add(p,mul(u,width/2)),mul(n,depth/2)),add(add(p,mul(u,-width/2)),mul(n,depth/2))];
  loft([ring(a),ring(b)],h,m);
 }
 function hoop(center,r,t,d,h,m=0,axis='z',segments=72){
  const p=(a,offset,side)=>{const u=(r+offset)*Math.cos(a),v=(r+offset)*Math.sin(a);return add(center,axis==='y'?[u,side,v]:[u,v,side]);};
  for(let i=0;i<segments;i++){
   const a=i*TAU/segments,b=(i+1)*TAU/segments,k=t/2,s=d/2;
   const A=p(a,-k,-s),B=p(b,-k,-s),C1=p(b,k,-s),D=p(a,k,-s),E=p(a,-k,s),F=p(b,-k,s),G=p(b,k,s),H=p(a,k,s);
   quad(A,B,C1,D,h,m);quad(H,G,F,E,h,m);quad(A,E,F,B,h,m);quad(D,C1,G,H,h,m);
  }
 }
 return {data,tri,quad,loft,section,tower,box,beam,hoop,finish:()=>new Float32Array(data)};
}
// Closed, smooth physical route. Arc-length table ensures uniform carriage spacing.
export function railPoint(t){
 const a=t*TAU;return [82*Math.cos(a)+8*Math.sin(a*2),26+3*Math.sin(a),-66+57*Math.sin(a)];
}
export function arcTable(fn,n=320){
 const pts=Array.from({length:n+1},(_,i)=>fn(i/n)),lengths=[0];
 for(let i=1;i<=n;i++)lengths.push(lengths.at(-1)+Math.hypot(...sub(pts[i],pts[i-1])));
 return {pts,lengths,total:lengths.at(-1)};
}
export function onRoute(route,d){
 d=((d%route.total)+route.total)%route.total;
 let lo=0,hi=route.lengths.length-1;
 while(hi-lo>1){const m=(lo+hi)>>1;if(route.lengths[m]<=d)lo=m;else hi=m;}
 const t=(d-route.lengths[lo])/(route.lengths[hi]-route.lengths[lo]||1);
 const p=route.pts[lo].map((v,i)=>mix(v,route.pts[hi][i],t));
 return {p,dir:unit(sub(route.pts[hi],route.pts[lo]))};
}
export const RAIL=arcTable(railPoint);
// Two actual depth-varying, low-poly terrain ribbons with a Fuji-inspired summit.
// Generated once per tier rebuild, never per frame or per lighting change.
export function appendMountains(b,quality=1){
 const n=[24,36,48][quality],rows=[5,7,9][quality];
 const noise=x=>Math.sin(x*.031)*.55+Math.sin(x*.083+2)*.28+Math.sin(x*.17+1)*.17;
 for(let layer=0;layer<2;layer++){
  const ridge=x=>{
   const foothills=layer===0?59:76;
   const peak=layer===0?Math.pow(Math.max(0,1-Math.abs((x+34)/183)),1.55)*177:Math.pow(Math.max(0,1-Math.abs((x-180)/215)),1.75)*107;
   return foothills+peak+(layer===0?20:32)*noise(x+layer*117);
  };
  const points=Array.from({length:rows+1},(_,j)=>Array.from({length:n+1},(_,i)=>{
   const x=-680+i*1360/n,t=j/rows,shape=Math.pow(Math.sin(Math.PI*t),layer===0?.78:1.05);
   return [x,5+ridge(x)*shape+(j===0||j===rows?0:5*noise(x+j*53)), -385-layer*132-t*122+7*Math.sin(x*.018+layer)];
  }));
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
   const a=points[j][i],c=points[j+1][i+1],d=points[j+1][i],e=points[j][i+1];
   const h=(a[1]+c[1]+d[1]+e[1])*.25,snow=layer===0&&h>174+13*noise(a[0]);
   const col=snow?(i%3===0?0xc9ced4:0xa4bacd):layer===0?(i%3===0?0x48566e:0x59697c):(i%3===0?0x657287:0x727d90);
   b.quad(a,e,c,d,col,5+layer*.1);
  }
 }
}

export function buildCity(quality=1,prototype='hybrid'){
 const b=batch(),r=seeded(32026),{box,tower,beam,hoop}=b;
 appendMountains(b,quality);
 const dense=prototype!=='megastructure',mega=prototype!=='metropolis';
 const far=6,columns=9;
 box(0,-8,-130,550,8,610,C.base);
 // Gridded distant district, with an open transit basin through the middle.
 for(let row=0;row<far;row++)for(let col=0;col<columns;col++){
  const cell=seeded(32026+row*991+col*139),x=(col-(columns-1)/2)*35+(cell()-.5)*8,z=-106-row*43+(cell()-.5)*10;
  const w=13+cell()*12,d=15+cell()*13,h=35+cell()*94+row*5,accent=[C.cyan,C.violet,C.amber,C.rose][(col+row)%4];
  if(quality===0&&(row>=4||col===0||col===8))continue;
  if(row===0&&Math.abs(x)<37)continue;
  if(row===0&&RAIL.pts.some(p=>Math.hypot(p[0]-x,p[2]-z)<Math.hypot(w,d)*.5+5))continue;
  const type=(row+col)%4,material=1+type*.1;
  if(type===0)tower(x,z,[[0,w,d],[h*.7,w,d],[h*.8,w*.65,d*.75],[h,w*.65,d*.75],[h+5,w*.35,d*.4]],C.glass,material);
  else if(type===1)tower(x,z,[[0,w,d],[h*.2,w*1.18,d],[h*.25,w,d],[h,w,d],[h+6,w*.48,d*.48]],C.metal,material);
  else if(type===2)tower(x,z,[[0,w,d],[h*.45,w,d],[h*.48,w*1.3,d],[h*.53,w*1.3,d],[h*.55,w*.75,d],[h,w*.75,d*.75]],C.glass,material);
  else tower(x,z,[[0,w,d],[h*.6,w,d],[h,w*.54,d*.62,2,0]],C.metal,material,.13);
  if(row<3){box(x,h*.42,z,w*1.08,.65,d*1.08,accent,2);box(x,h*.78,z,w*.8,.45,d*.8,accent,2);
   for(const side of [-1,1]){
    box(x+side*w*.32,h*.25,z+d*.51,.65,h*.42,.45,C.roof);
    if(row===0){box(x+side*w*.26,h*.63,z+d*.51,2.1,h*.12,.42,C.roof);box(x+side*w*.26,h*.63,z+d*.55,.28,h*.105,.2,accent,2);}
   }
  }
  if(row<2||quality===2){beam([x,h,z],[x,h+13,z],.7,.7,C.roof);box(x,h+12,z,1.5,.5,1.5,accent,4);}
  if(row<2&&type===2){tower(x,z,[[h,w*.47,d*.48],[h+4,w*.47,d*.48],[h+10,w*.22,d*.30]],C.roof);box(x,h+4,z,w*.49,.35,d*.5,accent,3);}
 }
 // Four intentionally placed civic landmarks flank the transit basin.
 const landmarks=[[-51,-37,86,22,18,C.cyan],[51,-48,111,25,24,C.rose],[-87,-95,132,28,27,C.violet],[94,-114,118,27,24,C.gold]];
 for(const [x,z,h,w,d,a] of landmarks){
  tower(x,z,[[0,w*1.4,d*1.4],[13,w*1.4,d*1.4],[18,w,d],[h*.62,w,d],[h*.68,w*.68,d*.8],[h,w*.68,d*.8],[h+11,w*.25,d*.3]],C.glass,a===C.cyan?1.1:a===C.rose?1.2:1.3);
  for(const k of [.18,.37,.6,.68,.86]){
   const y=h*k;box(x,y,z,w*1.03,1.5,d*1.03,C.roof);box(x,y+.85,z,w*1.035,.34,d*1.035,a,3);
  }
  for(const s of [-1,1]){
   beam([x+s*w*.43,12,z+d*.53],[x+s*w*.31,h*.9,z+d*.42],1.4,1.4,C.metal);
   beam([x+s*w*.43,15,z+d*.59],[x+s*w*.31,h*.89,z+d*.48],.27,.27,a,2);
   box(x+s*w*.67,h*.37,z,w*.38,6,d*.76,C.metal,1);
  }
  beam([x,h+5,z],[x,h+22,z],1,1,C.roof);box(x,h+22,z,2,.8,2,a,4);
  for(const s of [-1,1]){beam([x+s*w*.24,h*.71,z+d*.27],[x+s*w*.35,h*.93,z+d*.29],1.1,1.1,C.roof);box(x+s*w*.34,h*.94,z+d*.30,.5,2.7,.65,a,3);}
  if(quality>0){
   // Landmark-specific framed transit / civic information panels, not imported ads.
   const signX=x-Math.sign(x)*w*.29,signZ=z+d*.51;
   box(signX,h*.48,signZ,3.7,13,.7,C.base);
   box(signX,h*.48,signZ+.39,2.8,11.8,.18,a,2.2);
   for(const k of [0,1,2])box(x+w*.30,h*.13+k*1.8,signZ,3.1,.45,.65,C.roof);
   if(quality===2){for(const k of [-1,1]){box(x+k*w*.17,h+1,z,2.8,3.2,3.6,C.metal);box(x+k*w*.17,h+2.7,z,2.5,.22,3,C.gold,2.2);}}
  }
  // Floating exchange platforms, underside trusses and docking lights.
  if(dense){const px=x+Math.sign(x)*13,y=h*.42;
   tower(px,z,[[y-7,8,9],[y-3,21,19],[y,25,22],[y+2,25,22]],C.metal);
   box(px,y+2.2,z,24,.5,20,a,2);
   box(px,y+4,z,13,4,12,C.glass,1);
   beam([x, y-4,z],[px,y-7,z],2,2,C.metal);
  }
 }
 // Near district frames the view, but leaves a broad central negative-space channel.
 if(dense)for(const s of [-1,1])for(let i=0;i<3;i++){
  const x=s*(65+i*22),z=23-i*16,h=36+i*13;
  tower(x,z,[[0,24,27],[h*.4,24,27],[h*.5,18,21],[h,18,21]],C.base,1);
  box(x,h*.46,z,26,1,29,C.metal);box(x,h*.48,z,26,.3,29,i===1?C.amber:C.cyan,2);
 }
 // Layered civic plazas and a canal-like illuminated central boulevard.
 for(const s of [-1,1]){
  const x=s*24;
  tower(x,-13,[[0,17,74],[4,20,80],[5,22,82]],C.metal);
  box(x,5.4,-13,19,.35,79,C.roof);
  beam([x-s*9,5.7,25],[x-s*9,5.7,-53],.45,.26,s===1?C.rose:C.cyan,2);
  for(let k=0;k<6;k++){
   const z=21-k*14;box(x,6.1,z,9,1.2,5,C.glass);box(x,6.8,z,7,.23,3,C.amber,2);
   if(k%2===0){box(x+s*6,10,z,3.2,9,3.2,C.metal);box(x+s*6,14.7,z,3.5,.5,3.5,C.gold,2);}
  }
 }
 appendUrban(b,quality);
 // Elevated rail deck and true parallel rails. Every segment uses the same curve
 // as the train. Support columns terminate exactly below the deck.
 const segments=[80,112,160][quality];
 for(let i=0;i<segments;i++){
  const a=railPoint(i/segments),v=railPoint((i+1)/segments),side=unit(cross([0,1,0],sub(v,a)));
  beam(add(a,[0,-1.3,0]),add(v,[0,-1.3,0]),6.1,1.5,C.metal);
  for(const s of [-1,1]){
   const A=add(a,mul(side,s*1.45)),B=add(v,mul(side,s*1.45));
   beam(A,B,.38,.26,C.white);
   beam(add(a,mul(side,s*2.88)),add(v,mul(side,s*2.88)),.24,.28,C.cyan,3);
  }
  if(i%(segments/16)===0){box(a[0],(a[1]-2)/2,a[2],2.6,a[1]-2,2.6,C.metal);box(a[0],a[1]-3,a[2],7.3,2,4,C.roof);}
 }
 // Covered transit exchange: a real platform beside the rail, and a roof high enough for the cars.
 for(const s of [-1,1]){
  box(0,27,-9+s*5.4,27,.9,3.9,C.metal);
  box(0,27.6,-9+s*5.4,26,.18,3.7,C.gold,2);
  for(const x of [-12,-4,4,12])beam([x,27,-9+s*7],[x,35,-9+s*6.5],.75,.8,C.roof);
 }
 tower(0,-9,[[34.8,29,14],[36.2,27,12],[37.1,23,8]],C.metal);
 for(const s of [-1,1]){
  beam([-13,35.3,-9+s*7],[13,35.3,-9+s*7],.3,.32,C.cyan,3);
  for(const x of [-10,0,10]){box(x,31.5,-9+s*7,.8,2.8,.6,C.metal);box(x,32.8,-9+s*7.4,1.7,.65,.18,C.gold,2);}
 }
 // Two elevated skybridges connect the civic landmarks at fixed floor heights.
 for(const [a,b,hue] of [[[-51,49,-37],[-87,49,-95],C.gold],[[51,61,-48],[94,61,-114],C.violet]]){
  beam(a,b,5,3.2,C.metal);const side=unit(cross([0,1,0],sub(b,a)));
  for(const s of [-1,1]){
   const u=add(add(a,[0,1.7,0]),mul(side,s*2.45)),v=add(add(b,[0,1.7,0]),mul(side,s*2.45));
   beam(u,v,.38,.36,hue,2);
   for(let k=1;k<7;k++){const p=a.map((v,i)=>mix(v,b[i],k/7));beam(add(add(p,mul(side,s*2.4)),[0,-1.5,0]),add(add(p,mul(side,s*2.4)),[0,1.65,0]),.38,.38,C.roof);}
  }
 }
 if(mega){
  // Helix Gate: enormous suspended annulus and structural pylon system.
  const center=[9,108,-128];
  hoop(center,37,5,6,C.metal,0,'z',80);hoop(add(center,[0,0,3.2]),36,1.1,.45,C.gold,2,'z',80);
  hoop(center,30,1.1,2,C.violet,3,'z',quality===0?48:72);
  hoop(add(center,[0,0,-4]),40,.72,.8,C.cyan,3,'z',quality===0?48:80);
  for(let k=0;k<24;k++){const a=k*TAU/24;const p=add(center,[Math.cos(a)*37,Math.sin(a)*37,3.4]);box(p[0],p[1],p[2],1.35,1.35,.32,k%3===0?C.gold:C.rose,3);}
  for(let k=0;k<8;k++){const a=k*TAU/8;
   beam(add(center,[Math.cos(a)*31,Math.sin(a)*31,0]),add(center,[Math.cos(a)*43,Math.sin(a)*43,0]),3,3,C.roof);
   box(center[0]+Math.cos(a)*42,center[1]+Math.sin(a)*42,center[2],5,5,7,C.metal);
   const p=add(center,[Math.cos(a)*43,Math.sin(a)*43,2.8]);box(p[0],p[1],p[2],2.5,1.2,1.2,C.gold,3);
  }
  for(const s of [-1,1]){beam([center[0]+s*50,0,center[2]-9],[center[0]+s*29,center[1]-20,center[2]],7,7,C.metal);beam([center[0]+s*50,4,center[2]-5],[center[0]+s*29,center[1]-20,center[2]+4],.45,.45,C.gold,3);}
  // A second horizontal habitat, held by three tapered structural legs.
  const hab=[-44,74,-187];
  hoop(hab,24,7,4,C.metal,0,'y',64);hoop(add(hab,[0,2.2,0]),26,.65,.5,C.rose,2,'y',64);
  for(let i=0;i<8;i++){const a=i*TAU/8,x=hab[0]+Math.cos(a)*20,z=hab[2]+Math.sin(a)*20;
   tower(x,z,[[74,8,8],[85,8,8],[90,5,5]],C.glass,1);
   if(i%3===0)beam([x,0,z],[x,73,z],4,4,C.metal);
  }
 }
 return b.finish();
}
// Camera is deliberately framed for portrait rather than cropping the wide view.
export function camera(aspect,chapter=0,px=0,py=0){
 const portrait=aspect<.8,wide=aspect>1.8;
 // The middle exhibits descend into the civic avenue, exposing road reflections,
 // storefronts and underside of the rail exchange. Entrance/exit retain the gate skyline.
 const descent=Math.pow(Math.max(0,Math.sin(Math.PI*Math.min(3,Math.max(0,chapter))/3)),.8);
 const eye=[(portrait?-3:4)*(1-descent)+chapter*1.35+px*1.5,(portrait?48:54)-descent*(portrait?38:48)+chapter*1.6+py*.5,(portrait?153:wide?118:125)-descent*(portrait?62:66)];
 const target=[(portrait?4:10)*(1-descent)+chapter*1.3,(portrait?56:48)-descent*23+chapter*1.5,-100-chapter*10];
 return {eye,target,fov:(portrait?61:48)+descent*(portrait?5:10),near:.65,far:1050};
}
export function viewProjection(cam,aspect){
 const z=unit(sub(cam.eye,cam.target)),x=unit(cross([0,1,0],z)),y=cross(z,x);
 const v=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,cam.eye),-dot(y,cam.eye),-dot(z,cam.eye),1];
 const f=1/Math.tan(cam.fov*Math.PI/360),n=cam.near,F=cam.far;
 const p=[f/aspect,0,0,0,0,f,0,0,0,0,(F+n)/(n-F),-1,0,0,2*F*n/(n-F),0],o=new Float32Array(16);
 for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=p[k*4+r]*v[c*4+k];
 return o;
}
