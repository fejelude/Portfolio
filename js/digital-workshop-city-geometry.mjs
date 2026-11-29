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
export function buildCity(quality=1,prototype='hybrid'){
 const b=batch(),r=seeded(32026),{box,tower,beam,hoop}=b;
 const dense=prototype!=='megastructure',mega=prototype!=='metropolis';
 const far=quality===0?4:6,columns=quality===0?7:9;
 box(0,-8,-130,550,8,610,C.base);
 // Gridded distant district, with an open transit basin through the middle.
 for(let row=0;row<far;row++)for(let col=0;col<columns;col++){
  const x=(col-(columns-1)/2)*35+(r()-.5)*8,z=-106-row*43+(r()-.5)*10;
  if(row===0&&Math.abs(x)<37)continue;
  const w=13+r()*12,d=15+r()*13,h=35+r()*94+row*5,accent=[C.cyan,C.violet,C.amber,C.rose][(col+row)%4];
  const type=(row+col)%4;
  if(type===0)tower(x,z,[[0,w,d],[h*.7,w,d],[h*.8,w*.65,d*.75],[h,w*.65,d*.75],[h+5,w*.35,d*.4]],C.glass,1);
  else if(type===1)tower(x,z,[[0,w,d],[h*.2,w*1.18,d],[h*.25,w,d],[h,w,d],[h+6,w*.48,d*.48]],C.metal,1);
  else if(type===2)tower(x,z,[[0,w,d],[h*.45,w,d],[h*.48,w*1.3,d],[h*.53,w*1.3,d],[h*.55,w*.75,d],[h,w*.75,d*.75]],C.glass,1);
  else tower(x,z,[[0,w,d],[h*.6,w,d],[h,w*.54,d*.62,2,0]],C.metal,1,.13);
  if(row<3){box(x,h*.42,z,w*1.08,.65,d*1.08,accent,2);box(x,h*.78,z,w*.8,.45,d*.8,accent,2);}
  if(row<2||quality===2){beam([x,h,z],[x,h+13,z],.7,.7,C.roof);box(x,h+12,z,1.5,.5,1.5,accent,2);}
 }
 // Four intentionally placed civic landmarks flank the transit basin.
 const landmarks=[[-51,-37,86,22,18,C.cyan],[51,-48,111,25,24,C.rose],[-87,-95,132,28,27,C.violet],[94,-114,118,27,24,C.gold]];
 for(const [x,z,h,w,d,a] of landmarks){
  tower(x,z,[[0,w*1.4,d*1.4],[13,w*1.4,d*1.4],[18,w,d],[h*.62,w,d],[h*.68,w*.68,d*.8],[h,w*.68,d*.8],[h+11,w*.25,d*.3]],C.glass,1);
  for(const k of [.18,.37,.6,.68,.86]){
   const y=h*k;box(x,y,z,w*1.03,1.5,d*1.03,C.roof);box(x,y+.85,z,w*1.035,.34,d*1.035,a,2);
  }
  for(const s of [-1,1]){
   beam([x+s*w*.43,12,z+d*.53],[x+s*w*.31,h*.9,z+d*.42],1.4,1.4,C.metal);
   beam([x+s*w*.43,15,z+d*.59],[x+s*w*.31,h*.89,z+d*.48],.27,.27,a,2);
   box(x+s*w*.67,h*.37,z,w*.38,6,d*.76,C.metal,1);
  }
  beam([x,h+5,z],[x,h+22,z],1,1,C.roof);box(x,h+22,z,2,.8,2,a,2);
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
 // Elevated rail deck and true parallel rails. Every segment uses the same curve
 // as the train. Support columns terminate exactly below the deck.
 for(let i=0;i<160;i++){
  const a=railPoint(i/160),v=railPoint((i+1)/160),side=unit(cross([0,1,0],sub(v,a)));
  beam(add(a,[0,-1.3,0]),add(v,[0,-1.3,0]),6.1,1.5,C.metal);
  for(const s of [-1,1]){
   const A=add(a,mul(side,s*1.45)),B=add(v,mul(side,s*1.45));
   beam(A,B,.38,.26,C.white);
   beam(add(a,mul(side,s*2.88)),add(v,mul(side,s*2.88)),.24,.28,C.cyan,2);
  }
  if(i%10===0){box(a[0],(a[1]-2)/2,a[2],2.6,a[1]-2,2.6,C.metal);box(a[0],a[1]-3,a[2],7.3,2,4,C.roof);}
 }
 // Two skybridges between named civic structures, not random lines in the sky.
 for(const [a,z,h] of [[-1,-91,49],[1,-109,61]]){
  beam([a*48,h,z],[a*96,h+1,z-5],5,4,C.metal);
  beam([a*48,h+2,z],[a*96,h+3,z-5],.48,.45,a<0?C.gold:C.violet,2);
  for(let k=0;k<5;k++){const x=a*(51+k*10);box(x,h+2,z-k,1.2,5,5,C.roof);}
 }
 if(mega){
  // Helix Gate: enormous suspended annulus and structural pylon system.
  const center=[32,92,-158];
  hoop(center,37,5,6,C.metal,0,'z',80);hoop(add(center,[0,0,3.2]),36,1.1,.45,C.gold,2,'z',80);
  hoop(center,30,1.1,2,C.violet,2,'z',72);
  for(let k=0;k<8;k++){const a=k*TAU/8;
   beam(add(center,[Math.cos(a)*31,Math.sin(a)*31,0]),add(center,[Math.cos(a)*43,Math.sin(a)*43,0]),3,3,C.roof);
   box(center[0]+Math.cos(a)*42,center[1]+Math.sin(a)*42,center[2],5,5,7,C.metal);
  }
  for(const s of [-1,1])beam([center[0]+s*50,0,center[2]-9],[center[0]+s*29,center[1]-20,center[2]],7,7,C.metal);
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
 const eye=[(portrait?-3:4)+chapter*3.2+px*2.6,portrait?48+chapter*2+py:54+chapter*2+py,portrait?153:wide?118:125];
 const target=[portrait?4:10+chapter*2,portrait?56+chapter*2:48+chapter*2,-100-chapter*13];
 return {eye,target,fov:portrait?61:wide?48:48,near:.8,far:720};
}
export function viewProjection(cam,aspect){
 const z=unit(sub(cam.eye,cam.target)),x=unit(cross([0,1,0],z)),y=cross(z,x);
 const v=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,cam.eye),-dot(y,cam.eye),-dot(z,cam.eye),1];
 const f=1/Math.tan(cam.fov*Math.PI/360),n=cam.near,F=cam.far;
 const p=[f/aspect,0,0,0,0,f,0,0,0,0,(F+n)/(n-F),-1,0,0,2*F*n/(n-F),0],o=new Float32Array(16);
 for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=p[k*4+r]*v[c*4+k];
 return o;
}
