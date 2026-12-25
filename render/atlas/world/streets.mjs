// Meter-scale public street infrastructure; streamed parcels keep the same
// roadway centerlines and traffic tracks. Regional hierarchy lives in the
// cross section, planted shoulder, surface material and physical fixtures.
// Photo references inform construction, not copied textures/survey maps:
// Tokyo official Yanaka guide, overhead services and small asphalt lanes:
// https://www.gotokyo.org/book/wp-content/uploads/2026/10/AO2_2610_shitamachi_sightseeing_low_EN.pdf#page=8
// Shanghai municipal Xinhua / Nanchang roads, plane trees and ironwork:
// https://english.shanghai.gov.cn/en-CultureHeritage/20250725/93ec733f2c7348dabd94a45fc394ecc5.html
// https://english.shanghai.gov.cn/en-ExperienceChangning/20240820/6b7839e063ea41e3a6b8aa941a6acc72.html
// Seoul municipal photographs of the Seochon street pattern:
// https://english.seoul.go.kr/seochon-village-in-seoul/seochon-village-in-seoul-4/
import * as T from '../../../js/vendor/three-r160.1.mjs';
const BLOCK=52,HALF=4.55,CURB=.16;
const mod=(v,n)=>((v%n)+n)%n;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const rand=(s,x,z,k=0)=>{let n=s^Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(k,1442695041);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};
export function streetSection(region,axis,line){
 const major=mod(line+(axis?2:0),5)===0,collector=!major&&mod(line+(axis?0:1),4)===0;
 const kind=major?'avenue':collector?'collector':'local',base=region==='tokyo'?1.24:region==='seoul'?1.17:.82;
 const extension=major?0:collector?base*.46:base;
 return {kind,extension,width:2*(HALF-extension),axis,line};
}
// Non-square, tapered bulbouts are deliberately independent of detail level.
// Cars stay inside their existing ±2.06m lane centre + 0.92m half width;
// even the tightest 6.62m carriageway leaves >0.30m wall clearance.
const taper=(s,d)=>Math.min(d,d*clamp((Math.min(s,BLOCK-s)-5.8)/3.60,0,1));
function nodes(section){
 const values=[5.8,7.6,9.4,13,19.5,26,32.5,39,42.6,44.4,46.2];
 return values.map(a=>({a,r:HALF-taper(a,section.extension)}));
}
const sideMap=[
 {axis:0,sgn:1,coord:(a,r)=>[a,r]}, // block north edge, positive z
 {axis:0,sgn:-1,coord:(a,r)=>[a,BLOCK-r]},
 {axis:1,sgn:1,coord:(a,r)=>[r,a]},
 {axis:1,sgn:-1,coord:(a,r)=>[BLOCK-r,a]}
];
export function sectionForEdge(region,ix,iz,edge){
 const {axis,sgn}=sideMap[edge],line=(axis===0?iz:ix)+(sgn<0?1:0);return streetSection(region,axis,line);
}
const triHeight=(u,v,p,q,r)=>{
 const d=(q[1]-r[1])*(p[0]-r[0])+(r[0]-q[0])*(p[1]-r[1]);
 if(Math.abs(d)<1e-9)return null;
 const a=((q[1]-r[1])*(u-r[0])+(r[0]-q[0])*(v-r[1]))/d,b=((r[1]-p[1])*(u-r[0])+(p[0]-r[0])*(v-r[1]))/d,c=1-a-b;
 return a>=-1e-5&&b>=-1e-5&&c>=-1e-5?p[2]*a+q[2]*b+r[2]*c:null;
};
// A precise shared height evaluator of the two rendered triangles. Existing
// roads are not shifted and the art court retains its authored floor.
export function curbHeight(region,ix,iz,lx,lz,base){
 for(let e=0;e<4;e++){
   const {axis,sgn,coord}=sideMap[e],along=axis===0?lx:lz,r=sgn>0?(axis===0?lz:lx):BLOCK-(axis===0?lz:lx);
   if(r>=HALF||r<HALF-1.25||along<5.8||along>46.2)continue;
   const section=sectionForEdge(region,ix,iz,e);if(!section.extension)continue;
   const n=nodes(section);let j=0;while(j+1<n.length&&along>n[j+1].a)j++;
   if(j>=n.length-1)continue;
   const k=n[j],l=n[j+1],u=clamp((along-k.a)/(l.a-k.a),0,1),outer=k.r+(l.r-k.r)*u;
   if(r<outer-1e-5)continue;
   const P=(a,r,inner)=>{const sample=inner?r+.00004:Math.min(r,HALF-.00004),[x,z]=coord(a,sample);return [a,r,base(ix*BLOCK+x,iz*BLOCK+z)+(inner?0:CURB)];};
   const a=P(k.a,k.r,false),b=P(l.a,l.r,false),c=P(l.a,HALF,true),d=P(k.a,HALF,true);
   return triHeight(along,r,a,b,c)??triHeight(along,r,a,c,d)??null;
 }
 return null;
}
const sqr=(x)=>x*x;
// Geometry and collision use these very same data records, including Low.
function utilityEnabled(region,axis,line){
 const type=streetSection(region,axis,line).kind;if(type==='avenue')return false;
 if(region==='tokyo')return axis===0?mod(line+1,6)!==0:mod(line,3)!==2;
 if(region==='seoul')return axis===0||mod(line,2)!==0;
 return axis===0&&mod(line,3)===2;
}
function poleAt(region,seed,axis,line,parcel){
 const n=rand(seed,line,parcel,306+axis),along=parcel*BLOCK+12.05+4.30*n,
   x=axis===0?along:line*BLOCK+5.24,z=axis===0?line*BLOCK+5.24:along;
 return {x,z,w:.30,d:.30,axis,line,parcel,height:(region==='tokyo'?7.7:region==='seoul'?7.25:6.7)+.92*n,kind:'pole',variant:n};
}
export function streetFittings(region,seed,ix,iz,plan,isRiver){
 const ox=ix*BLOCK,oz=iz*BLOCK,items=[];
 if(plan.type==='river')return items;
 const safe=(x,z,w,d,margin=.27)=>{
   const objects=plan.lots.concat(plan.props,items,{x:ox+5.43,z:oz+5.43,w:.28,d:.28},{x:ox+5.7,z:oz+8,w:.28,d:.28},{x:ox+46.4,z:oz+41.4,w:.28,d:.28});
   for(const [tx,tz]of plan.trees)objects.push({x:ox+tx,z:oz+tz,w:.46,d:.46});
   return !objects.some(o=>Math.abs(o.x-x)<(w+o.w)/2+margin&&Math.abs(o.z-z)<(d+o.d)/2+margin);
 };
 for(let axis=0;axis<2;axis++){
   const line=axis===0?iz:ix,parcel=axis===0?ix:iz,section=streetSection(region,axis,line);
   if(utilityEnabled(region,axis,line)){
     const p=poleAt(region,seed,axis,line,parcel);if(safe(p.x,p.z,p.w,p.d)){items.push(p);}
   }
   // Small, physical street objects at the margin, with uninterrupted
   // wheelchair / pedestrian room along the actual shop frontage.
   if(plan.type!=='court'){
     const side=axis===0?0:2,F=sideMap[side],add=(a,r,w,d,kind,variant)=>{
       const [xx,zz]=F.coord(a,r),x=ox+xx,z=oz+zz;
       if(safe(x,z,w,d,.23))items.push({x,z,w,d,kind,axis,variant});
     };
     const n=rand(seed,ix,iz,328+axis);
     if(region==='shanghai'&&axis===0){
       // Taller irregular plane-tree canopy, characteristic of historic
       // tree-lined Shanghai roads; actual trunks block the walk query.
       for(const [j,a] of [12.9,27.5,41.4].entries()){
         const a0=a+(rand(seed,ix,iz,390+j)-.5)*2.1;
         add(a0,5.92,.43,.43,'tree',rand(seed,ix,iz,400+j));
       }
     }else if(n>.36&&section.kind==='local'){
       const vending=region==='tokyo'&&plan.district.kind==='market'&&n>.71||region==='seoul'&&plan.district.kind==='workshop'&&n>.76;
       if(vending)add(30.2+n*7.2,6.15,axis===0?.98:.75,axis===0?.75:.98,'vending',n);
       else add(30.2+n*7.2,5.45,axis===0?.67:.43,axis===0?.43:.67,'cabinet',n);
     }
     if(n<.44&&plan.type!=='city'||(plan.district.kind==='market'&&n>.65)){
       add(20.7+2.7*n,5.72,axis===0?1.24:.55,axis===0?.55:1.24,'bench',n);
     }
     if(section.extension>.6&&n>.28){
       // Corner protectors are outside the swept lane and only 0.65m high.
       for(const along of [9.6,42.4])add(along,HALF-.16,.15,.15,'bollard',n);
     }
   }
 }
 return items;
}
const UP=new T.Vector3(0,1,0),dir=new T.Vector3(),Q=new T.Quaternion(),E=new T.Euler();
function beam(B,a,b,w,h,mat,col){
 dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const len=dir.length();if(len<.001)return;
 Q.setFromUnitVectors(UP,dir.multiplyScalar(1/len));E.setFromQuaternion(Q);
 B.put(mat,'taper',(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,len,h,col,E.x,E.y,E.z);
}
function cable(B,a,b,sag,width,tint,segments){
 let prev=a;
 for(let j=1;j<=segments;j++){const v=j/segments,now=[a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v-4*sag*v*(1-v),a[2]+(b[2]-a[2])*v];
   beam(B,prev,now,width,width,'neutral',tint);prev=now;
 }
}
export function renderStreet(region,seed,ix,iz,plan,B,base,ground,detail,economy,isRiver,tree,vending,nextPlan){
 const ox=ix*BLOCK,oz=iz*BLOCK;
 if(plan.type==='river')return;
 for(let edge=0;edge<4;edge++){
   const {axis,sgn,coord}=sideMap[edge],section=sectionForEdge(region,ix,iz,edge);
   const pos=(a,r,raise=false)=>{const [x,z]=coord(a,r),xx=ox+x,zz=oz+z,
       rs=raise?Math.min(r,HALF-.00004):Math.abs(r-HALF)<.00003?r+.00004:r,[sx,sz]=coord(a,rs);return [xx,base(ox+sx,oz+sz)+(raise?CURB:0),zz];};
   if(section.extension>0){
     const n=nodes(section),mat=plan.district.kind==='market'||plan.district.kind==='arcade'?'settPavers':'sidewalk';
     for(let i=0;i<n.length-1;i++){
       const f=n[i],g=n[i+1],p=pos(f.a,f.r,true),q=pos(g.a,g.r,true),r=pos(g.a,HALF),s=pos(f.a,HALF);
       // quad() sets upward winding for geometry. Curb side is double-faced
       // only through exact opposite winding, no broad paper-thin overlay.
       B.quad(mat,[p,q,r,s],true);
       B.quad('curbStone',[p,q,pos(g.a,g.r),pos(f.a,f.r)],false,true);
     }
   }
   if(detail<2){
     // Flush gully grate with actual road grade, at the lowest utilitarian
     // side of the curb extension, not a raised tray in traffic.
     const a=16.1+rand(seed,ix,iz,640+edge)*5.5,r=HALF-taper(a,section.extension)-.22;
     const plate=(a0,a1,r0,r1,mat,lift)=>B.quad(mat,[
       pos(a0,r0),pos(a1,r0),pos(a1,r1),pos(a0,r1)
     ].map(p=>[p[0],p[1]+lift,p[2]]),true);
     plate(a-.38,a+.38,r-.18,r+.10,'drainIron',.004);
     if(detail===0&&!economy)for(let j=0;j<6;j++){
       const k=a-.305+j*.120;plate(k-.035,k+.035,r-.15,r+.074,'drainVoid',.0065);
     }
     // Quiet roads lose the sterile repeated white center stripe; a thin,
     // broken shoulder marking locates their actual narrowed carriageway.
     if(section.kind==='local'&&edge%2===0){
       for(let j=0;j<4;j++){
         const s=11+j*8.9,w=section.extension;
         plate(s,s+4.3,HALF-w-.10,HALF-w-.035,'paint',.007);
       }
     }
     if((edge===0||edge===2)&&detail===0){
       const t=25.2+rand(seed,ix,iz,681+edge)*10,rr=HALF-section.extension-.75;
       // Irregular repaired asphalt edge: flush, scan-based patch, subtle
       // variation rather than a hard rectangular oversized checker.
       const verts=[[t-.58,rr-.31],[t+.56,rr-.25],[t+.81,rr+.18],[t+.32,rr+.40],[t-.67,rr+.18]].map(([a,r])=>{const p=pos(a,r);p[1]+=.0038;return p;});
       B.poly('roadRepair',verts,true);
     }
   }
 }
 const points=plan.streetDetails||[];
 for(const o of points){
   const {x,z,axis,kind,variant}=o,y=ground(x,z),turn=axis===0?0:Math.PI*.5;
   if(kind==='tree'){
     const grate=(x0,z0,x1,z1,mat,lift)=>B.quad(mat,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(([xx,zz])=>[xx,ground(xx,zz)+lift,zz]),true);
     grate(x-.57,z-.57,x+.57,z+.57,'drainIron',.004);
     grate(x-.36,z-.36,x+.36,z+.36,'drainVoid',.006);
     if(!economy&&detail===0)for(let n=0;n<4;n++){const q=.39+n*.043;grate(x-q-.019,z-.56,x-q+.019,z+.56,'drainVoid',.006);grate(x+q-.019,z-.56,x+q+.019,z+.56,'drainVoid',.006);}
     tree(B,region,x,z,1.18+variant*.52,variant*241,true);continue;
   }
   if(kind==='pole'){
     const r=region==='tokyo'?'#8f9187':region==='seoul'?'#888b81':'#827c68',H=o.height;
     B.put('neutral','taper',x,y+H*.5,z,.27,H,.27,r);
     B.put('curbStone','round',x,y+.105,z,.33,.21,.33,'#b5b0a0');
     if(detail<2){
       const offs=axis===0?[.46,0]:[0,.46];
       B.put('metal','box',x,y+H-.42,z,axis===0?.11:1.24,.11,axis===0?1.24:.11,'#6d766f');
       for(const e of [-1,1]){
         B.put('neutral','round',x+offs[0]*e,y+H-.29,z+offs[1]*e,.112,.18,.112,'#8b8879');
         B.put('neutral','round',x+offs[0]*e,y+H-.23,z+offs[1]*e,.135,.044,.135,'#a3a39a');
       }
       if(!economy&&variant>.49){
         B.put('metal','round',x+(axis===0?0:.36),y+H-1.24,z+(axis===0?.36:0),.48,.77,.48,'#8e9289');
         B.put('metal','round',x+(axis===0?0:.36),y+H-.86,z+(axis===0?.36:0),.53,.082,.53,'#b5b5a6');
         B.put('neutral','box',x,y+1.43,z,.29,.42,.31,'#d0c7a7',0,turn);
         B.put('neutral','box',x,y+1.42,z-(axis===0?.164:0),.19,.24,.025,'#5f665a',0,turn);
       }
     }
     // Longitudinal overhead wires connect actual deterministic poles. No
     // cable over an unsupported river parcel or through the railway.
     const nx=axis===0?o.parcel+1:o.line;
     if(!isRiver(nx)&&!(region==='tokyo'&&axis===1&&mod(o.parcel+1,6)===0)){
       const nz=axis===0?o.line:o.parcel+1,other=nextPlan?.(nx,nz);
       const next=other?.streetDetails?.find(v=>v.kind==='pole'&&v.axis===axis&&v.line===o.line&&v.parcel===o.parcel+1);
       if(!next)continue;const yg=ground(next.x,next.z);
       // Lower density far/Eco is still the same span and actual pole topology.
       const count=economy||detail>1?1:detail===1||!B.focus?2:region==='seoul'?4:3;
       for(let n=0;n<count;n++){
         const side=count===1?0:(n-(count-1)/2)*.22,drop=n*.13;
         cable(B,[x+(axis===1?side:0),y+H-.28-drop,z+(axis===0?side:0)],
           [next.x+(axis===1?side:0),yg+next.height-.28-drop,next.z+(axis===0?side:0)],
           .62+variant*.54+n*.09,n===0?.039:.027,'#414947',economy||detail>1?6:detail===1||!B.focus?9:16);
       }
     }
   }else if(kind==='bollard'){
     B.put('metal','round',x,y+.34,z,.14,.66,.14,'#747d73');
     B.put('neutral','round',x,y+.61,z,.147,.079,.147,'#d1c6a6');
   }else if(kind==='bench'){
     if(B.materials['scan-bench']&&!economy&&detail===0)B.put('scan-bench','scan-bench',x,y,z,.88,.88,.88,'#fff2de',0,turn);
     else{
       B.put('timber','box',x,y+.43,z,axis===0?1.18:.47,.09,axis===0?.47:1.18,'#9f8a70');
       for(const e of [-1,1])B.put('metal','box',x+(axis===0?e*.44:0),y+.21,z+(axis===1?e*.44:0),.11,.42,.11,'#70766b');
       B.put('timber','box',x+(axis===1?.19:0),y+.69,z+(axis===0?.19:0),axis===0?1.18:.09,.44,axis===0?.09:1.18,'#94826c');
     }
   }else if(kind==='vending'&&vending){
     // Face the sidewalk, with only the illuminated interior contributing a
     // tiny actual local fixture. No arbitrary bright sphere in the street.
     const yaw=axis===0?0:Math.PI*.5;vending(B,x,y,z,yaw,region==='tokyo'?'#c8d0c9':'#9daaa5',detail===0&&!economy);
     B.practicals.push({x:x+(axis===1?.57:0),y:y+1.61,z:z+(axis===0?.57:0),color:0xd8e5cf,power:12,range:2.3,alwaysOn:true});
   }else if(kind==='cabinet'){
     if(B.materials['scan-cabinetWide']&&!economy&&detail===0&&B.focus)B.put('scan-cabinetWide','scan-cabinetWide',x,y,z,.80,.80,.80,'#dedfd6',0,turn);
     else{B.put('metal','box',x,y+.46,z,.63,.91,.41,'#969c92');B.put('neutral','box',x,y+.66,z-.218,.51,.25,.028,'#656b63');}
   }
 }
}
