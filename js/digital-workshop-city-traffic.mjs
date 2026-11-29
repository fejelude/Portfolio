import {batch,C,TAU,RAIL,onRoute,arcTable,unit,sub,cross,add,mul} from './digital-workshop-city-geometry.mjs';
// All vehicles are volumetric local-space meshes. Local +Z is the nose.
export function trainMesh(){
 const b=batch();
 b.tower(0,0,[[0,2.2,6.1],[.3,2.8,7],[2.1,2.8,7],[2.6,2.3,6.2]],C.white);
 b.box(0,.53,0,2.85,.32,6.8,C.metal);
 for(const s of [-1,1]){
  for(let i=0;i<5;i++)b.box(s*1.43,1.58,-2.6+i*1.28,.075,.85,.93,i%3===0?C.gold:0x7cd9e9,2);
  b.box(s*1.44,1.05,0,.08,.13,6.1,C.roof);
  b.box(s*1.44,.9,0,.08,.18,6.2,C.cyan,2);
 }
 b.box(0,1.6,3.53,1.6,.8,.08,C.glass);b.box(0,.67,3.54,1.9,.2,.1,C.gold,2);
 b.box(0,2.61,0,1.2,.16,4.7,C.metal);
 b.box(0,.18,0,1.6,.25,7.42,C.metal);
 return b.finish();
}
export function shuttleMesh(large=false){
 const b=batch(),w=large?5.8:3.4,l=large?13:8;
 // Faceted hull, broad shoulders, raised cabin and slender lateral nacelles.
 b.loft([b.section(0,-.65,0,w*.8,l*.78,.65),b.section(0,0,0,w,l,.85),b.section(0,.65,.25,w*.8,l*.75,.8),b.section(0,1.15,.75,w*.36,l*.38,.8)],large?C.metal:C.white);
 b.tower(0,.9,[[.63,w*.5,l*.49],[1.5,w*.36,l*.32]],C.glass);
 b.box(0,1.48,1.05,w*.32,.12,l*.22,0x80b7d2,2);
 for(const s of [-1,1]){
  b.beam([s*w*.33,.1,1],[s*w*.95,-.2,-1.6],1.2,.48,C.metal);
  b.tower(s*w*.84,-1.4,[[-.6,1.05,l*.42],[.45,1.2,l*.48],[.7,.75,l*.4]],C.metal);
  b.box(s*w*.84,-.14,-1.4,1.24,.14,l*.42,s<0?C.rose:C.cyan,4);
  b.box(s*w*.84,-.15,-1.4-l*.25,.7,.35,.12,C.amber,2);
  if(large){for(let k=0;k<4;k++)b.box(s*w*.37,.62,-3+k*1.75,.09,.24,1.15,C.gold,2);}
 }
 b.box(0,-.65,-1.8,w*.5,.15,l*.38,C.cyan,2);
 return b.finish();
}
const routes=[
 {period:28,offset:.12,fn:t=>[120*Math.cos(t*TAU),43+28*Math.pow(Math.abs(Math.cos(t*TAU)),2),-12+18*Math.sin(t*TAU)]},
 {period:43,offset:.6,fn:t=>[-145*Math.cos(t*TAU),83+54*Math.pow(Math.abs(Math.cos(t*TAU)),2),-76+15*Math.sin(t*TAU)]},
 {period:65,offset:.22,fn:t=>[170*Math.cos(t*TAU),156+7*Math.sin(t*TAU*2),-205+44*Math.sin(t*TAU)]},
 {period:35,offset:.82,fn:t=>[-100*Math.cos(t*TAU),34+23*Math.pow(Math.abs(Math.cos(t*TAU)),2),35+12*Math.sin(t*TAU)]}
].map(v=>({...v,route:arcTable(v.fn)}));
export function trafficAt(time,quality){
 const vehicles=[];
 for(let i=0;i<4;i++){const a=onRoute(RAIL,time*12+RAIL.total*.18-i*7.65);vehicles.push({...a,p:add(a.p,[0,.25,0]),mesh:'train'});}
 for(const i of quality===0?[0,2]:[0,1,2,3]){const v=routes[i],a=onRoute(v.route,(time/v.period+v.offset)*v.route.total);vehicles.push({...a,mesh:i===2?'liner':'shuttle'});}
 return vehicles;
}
export function modelMatrix(p,dir){
 const z=unit(dir),x=unit(cross([0,1,0],z)),y=cross(z,x);
 return new Float32Array([x[0],x[1],x[2],0,y[0],y[1],y[2],0,z[0],z[1],z[2],0,...p,1]);
}
export function rotorMesh(){
 const b=batch();b.hoop([0,0,0],33,1.4,1.1,C.metal,0,'z',64);
 for(let i=0;i<12;i++){const a=i*TAU/12;
  b.beam([Math.cos(a)*32,Math.sin(a)*32,0],[Math.cos(a)*34,Math.sin(a)*34,0],1.7,1.2,i%3?C.cyan:C.gold,3);}
 return b.finish();
}

export function innerRotorMesh(){
 const b=batch();b.hoop([0,0,0],25,.8,1.4,C.roof,0,'z',48);
 for(let i=0;i<6;i++){const a=i*TAU/6,c=Math.cos(a),s=Math.sin(a);
  b.beam([c*21,s*21,0],[c*28,s*28,0],1.7,1.4,C.metal);
  b.box(c*26,s*26,1,2.2,1.2,.4,i%2?C.gold:C.violet,3);
 }return b.finish();
}

// A shared civilian shuttle mesh for street traffic. Real ground coordinates and lights.
export function groundCarMesh(){
 const b=batch();
 b.loft([b.section(0,.18,0,2.6,5.6,.6),b.section(0,.6,0,2.7,5.8,.6),b.section(0,1.1,.15,2.45,5.1,.55)],0x647484);
 b.loft([b.section(0,.95,-.25,2.2,3.3,.55),b.section(0,1.75,-.4,1.75,2.3,.6)],0x263d50,1.3);
 for(const s of [-1,1]){
  b.box(s*.88,.69,2.84,.55,.22,.12,0xe0e9ec,4.1);
  b.box(s*.88,.63,-2.83,.66,.19,.12,0xf45b66,4.1);
  b.box(s*1.2,.3,1.65,.36,.6,.9,0x222b38);
  b.box(s*1.2,.3,-1.65,.36,.6,.9,0x222b38);
 }
 return b.finish();
}
// Rounded, lane-aligned loop; all coordinates stay on the avenue or cross-street.
const groundRoute=arcTable(t=>{
 const a=t*TAU,c=Math.cos(a),s=Math.sin(a),x=7.5*Math.sign(c)*Math.pow(Math.abs(c),.27),z=-8.5+56.5*Math.sign(s)*Math.pow(Math.abs(s),.27);
 return [x,.08,z];
},480);
export function groundTrafficAt(time,quality){
 return Array.from({length:[2,3,5][quality]},(_,i)=>{
  const v=onRoute(groundRoute,time*6.3+i*groundRoute.total/[2,3,5][quality]);
  return {...v,mesh:'car'};
 });
}
