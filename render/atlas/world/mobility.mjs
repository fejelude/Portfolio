// Deterministic time-sampled street activity. Paths and traffic phases live in
// world coordinates; streaming a block or changing render presets does not
// reset clocks, teleport an actor to the camera, or mutate walkable collision.
const B=52,TAU=Math.PI*2;
const mod=(a,m)=>((a%m)+m)%m;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const hash=(s,x,z,k=0)=>{let n=s^Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(k,1442695041);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};
const mixAngle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
// Trapezoidal velocity at a stop: differentiable acceleration + deceleration.
// t=0 and t=1 are exact endpoints, so identity is stable across a phase change.
function ramp(t,edge=.16){
 t=clamp(t,0,1);const norm=1-edge;
 if(t<edge)return [t*t/(2*edge*norm),t/(edge*norm)];
 if(t>1-edge){const q=1-t;return [1-q*q/(2*edge*norm),q/(edge*norm)];}
 return [(t-edge*.5)/norm,1/norm];
}
const CYCLE=26,GREEN=11.8,START=[0,13];
export function signalState(axis,time){
 const p=mod(time+6.4,CYCLE)-START[axis];return p>=0&&p<GREEN-.55?'green':p>=GREEN-.55&&p<GREEN?'amber':'red';
}
export function streetVehicles(region,seed,time,position,preset,isBridge,inWater,out=[],conditions={hour:16,weather:'clear'}){
 out.length=0;const t=time+6.4,night=conditions.hour<5.3||conditions.hour>23.2,cycle=Math.floor(t/CYCLE),phase=mod(t,CYCLE);
 const reach=preset==='low'?47:92,loX=Math.floor((position.x-reach)/B),hiX=Math.ceil((position.x+reach)/B),loZ=Math.floor((position.z-reach)/B),hiZ=Math.ceil((position.z+reach)/B);
 for(let axis=0;axis<2;axis++){
   const east=axis===0,a0=east?loX:loZ,a1=east?hiX:hiZ,l0=east?loZ:loX,l1=east?hiZ:hiX;
   for(let line=l0;line<=l1;line++){
     if(east&&!isBridge(line))continue; // odd cross-channel roads are pedestrian access
     for(const dir of [-1,1])for(let cell=a0;cell<=a1;cell++){
       const origin=cell-dir*cycle,choice=hash(seed,line,origin,axis*4+dir+29);
       if(choice<(preset==='low'?.69:.54)+(night?.10:0))continue;
       // All same-axis streams cross safely in a single green window. A
       // modest per-vehicle departure offset staggers accelerations; cars
       // reach the next stop line before the conflicting cross phase.
       const delay=hash(seed,origin,line,axis+61)*.45,u=clamp((phase-START[axis]-delay)/(GREEN-delay-.17),0,1),[f,v]=ramp(u,.135);
       // The vehicle nose stops behind the physical zebra/stop bar at 6.64m.
       const along=cell*B+dir*(-8.86+B*f),lane=(region==='tokyo'?-1:1)*dir*2.06;
       const x=east?along:line*B-lane,z=east?line*B+lane:along;
       if((x-position.x)**2+(z-position.z)**2>reach*reach||inWater(x,z))continue;
       const speed=v*B/(GREEN-delay-.17),type=choice>.93?'delivery':choice>.80&&region!=='seoul'?'taxi':'car';
       out.push({id:'v:'+axis+':'+line+':'+dir+':'+origin,x,z,axis,dir,yaw:east?dir*Math.PI/2:dir===1?0:Math.PI,
         speed,wait:speed<.18,type,variant:hash(seed,line,origin,axis+95)});
     }
   }
 }
 out.sort((a,b)=>(a.x-position.x)**2+(a.z-position.z)**2-((b.x-position.x)**2+(b.z-position.z)**2));
 out.length=Math.min(out.length,preset==='low'?9:28);return out;
}
// Clear segment using the world collision query with clearance on all samples.
// The graph is local but the collider query is valid even for unloaded chunks.
function clear(a,b,blocked){
 const dx=b.x-a.x,dz=b.z-a.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.24));
 for(let i=0;i<=n;i++)if(blocked(a.x+dx*i/n,a.z+dz*i/n,.47))return false;
 return true;
}
function makeGrid(ix,iz,blocked){
 const N=21,start=5.80,step=2.02,ox=B*ix,oz=B*iz,open=new Uint8Array(N*N),nodes=[];
 for(let i=0;i<open.length;i++){
   const x=ox+start+i%N*step,z=oz+start+Math.floor(i/N)*step;
   nodes.push({x,z,i});open[i]=!blocked(x,z,.47);
 }
 const neighbours=[];
 for(let i=0;i<open.length;i++){
   const links=[];neighbours.push(links);if(!open[i])continue;
   const x=i%N,z=Math.floor(i/N);
   for(const [dx,dz]of [[-1,0],[0,-1],[1,0],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]){
     if(x+dx<0||z+dz<0||x+dx>=N||z+dz>=N)continue;const j=i+dx+dz*N;
     if(open[j]&&clear(nodes[i],nodes[j],blocked))links.push(j);
   }
 }
 // Largest connected pedestrian component; a small closed porch cannot
 // accidentally seed a walker on the other side of a wall.
 const visited=new Uint8Array(nodes.length);let main=[];
 for(let i=0;i<open.length;i++){
   if(!open[i]||visited[i])continue;const Q=[i];visited[i]=1;
   for(let k=0;k<Q.length;k++)for(const j of neighbours[Q[k]])if(!visited[j]){visited[j]=1;Q.push(j);}
   if(Q.length>main.length)main=Q;
 }
 const mask=new Uint8Array(nodes.length);for(const i of main)mask[i]=1;
 function nearest(x,z){
   let best=null,d=Infinity;
   for(const i of main){const r=(nodes[i].x-x)**2+(nodes[i].z-z)**2;if(r<d){d=r;best=nodes[i];}}
   return best;
 }
 function path(a,b){
   if(!a||!b||!mask[a.i]||!mask[b.i])return [];
   const prev=new Int16Array(nodes.length);prev.fill(-1);prev[a.i]=a.i;const Q=[a.i];
   for(let k=0;k<Q.length&&prev[b.i]<0;k++)for(const j of neighbours[Q[k]])if(prev[j]<0){prev[j]=Q[k];Q.push(j);}
   if(prev[b.i]<0)return [];
   const line=[];let k=b.i;while(k!==a.i){line.unshift(nodes[k]);k=prev[k];}line.unshift(a);
   // String pulling: skip the axis/diagonal lattice wherever a wider
   // diagonal shortcut is genuinely clear, preventing robotic grid turns.
   const route=[line[0]];for(let i=0;i<line.length-1;){
     let j=line.length-1;while(j>i+1&&!clear(line[i],line[j],blocked))j--;
     route.push(line[j]);i=j;
   }return route;
 }
 return {main,nearest,path,nodes};
}
function buildRoutes(region,seed,ix,iz,plan,anchors,blocked){
 const grid=makeGrid(ix,iz,blocked),ox=ix*B,oz=iz*B;
 if(grid.main.length<9)return [];
 const choices=[],seen=new Set();
 const add=(p)=>{
   const n=grid.nearest(p.x,p.z);if(!n||seen.has(n.i)||Math.hypot(n.x-p.x,n.z-p.z)>5)return;
   seen.add(n.i);const direct=!blocked(p.x,p.z,.47)&&clear(n,p,blocked);
   choices.push({grid:n,point:direct?{x:p.x,z:p.z}:n,kind:p.kind||'walk',wait:p.wait??1.5,faceYaw:p.faceYaw});
 };
 // The real district businesses and landmark work stations are route goals;
 // ordinary pavement corners and crossings connect them, not random wandering.
 for(const a of anchors)add(a);
 for(const p of [[6.3,7.1],[45.7,7.3],[44.8,45.6],[6.4,45.2],[26,26],[25.6,6.2],[26.5,45.3],[8.7,27.2],[43.6,25.5]]){
   add({x:ox+p[0],z:oz+p[1],kind:'walk',wait:hash(seed,ix,iz,choices.length+171)*1.3});
 }
 const n=plan.district.kind==='market'||plan.district.kind==='arcade'?4:plan.district.kind==='court'?3:plan.district.kind==='workshop'?3:2;
 if(choices.length<3)return [];
 const routes=[];
 for(let i=0;i<n;i++){
   const goals=[],num=choices.length,start=Math.floor(hash(seed,ix,iz,244+i)*num);
   // Every individual gets a different initial stop, direction and subset;
   // route loops are long enough that identical walking tracks are rare.
   for(let j=0;j<Math.min(4,num);j++){
     let k=(start+(i%2?-1:1)*j*(1+(i%3)))%num;k=mod(k,num);
     if(!goals.includes(choices[k]))goals.push(choices[k]);
   }
   if(goals.length<2)continue;
   const segments=[],speed=.90+hash(seed,ix,iz,321+i)*.60;
   function segment(a,b,wait=0,kind='walk',faceYaw){
     const d=Math.hypot(a.x-b.x,a.z-b.z),head=d>.001?Math.atan2(b.x-a.x,b.z-a.z):0;
     segments.push({a,b,time:wait||Math.max(.55,d/speed),wait:!!wait,kind,head,faceYaw});
   }
   for(let k=0;k<goals.length;k++){
     const cur=goals[k],next=goals[(k+1)%goals.length],path=grid.path(cur.grid,next.grid);if(path.length<2)continue;
     if(Math.hypot(cur.point.x-cur.grid.x,cur.point.z-cur.grid.z)>.03)segment(cur.point,cur.grid);
     for(let j=0;j<path.length-1;j++)segment(path[j],path[j+1]);
     if(Math.hypot(next.point.x-next.grid.x,next.point.z-next.grid.z)>.03)segment(next.grid,next.point);
     const wait=next.kind==='walk'?.5+next.wait:next.wait+hash(seed,ix,iz,567+k+i)*1.4;
     segment(next.point,next.point,wait,next.kind,next.faceYaw);
   }
   const total=segments.reduce((v,s)=>v+s.time,0);
   if(total>6)routes.push({segments,total,speed,district:plan.district.kind,id:region+':p:'+ix+':'+iz+':'+i,phase:hash(seed,ix,iz,460+i)*total,variant:hash(seed,ix,iz,190+i)});
 }
 return routes;
}
function sample(route,time){
 let t=mod(time+route.phase,route.total),i=0;
 for(;i<route.segments.length-1;i++){
   if(t<route.segments[i].time)break;t-=route.segments[i].time;
 }
 const seg=route.segments[i],a=seg.a,b=seg.b,u=t/seg.time;
 const previous=route.segments[mod(i-1,route.segments.length)],next=route.segments[(i+1)%route.segments.length];
 if(seg.wait){
   const target=Number.isFinite(seg.faceYaw)?seg.faceYaw:next.head;
   const yaw=u<.29?mixAngle(previous.head,target,u/.29):u>.76?mixAngle(target,next.head,(u-.76)/.24):target;
   return {x:a.x,z:a.z,yaw,speed:0,wait:true,role:seg.kind,step:0};
 }
 const [p,v]=ramp(u,.085),edge=.18;
 let yaw=seg.head;
 if(previous.wait&&u<edge)yaw=mixAngle(previous.faceYaw??seg.head,seg.head,u/edge);
 else if(!previous.wait&&u<edge)yaw=mixAngle(previous.head,seg.head,.5+.5*u/edge);
 if(next.wait&&u>1-edge&&Number.isFinite(next.faceYaw))yaw=mixAngle(seg.head,next.faceYaw,(u-(1-edge))/edge*.24);
 return {x:a.x+(b.x-a.x)*p,z:a.z+(b.z-a.z)*p,yaw,speed:Math.hypot(b.x-a.x,b.z-a.z)*v/seg.time,wait:false,role:'walk'};
}
export function streetWalks(region,seed,blocked,getPlan,getAnchors){
 const cache=new Map(),out=[];
 function frame(time,position,preset,conditions={hour:16,weather:'clear'}){
   out.length=0;const reach=preset==='low'?35:62,ix=Math.floor(position.x/B),iz=Math.floor(position.z/B);
   for(let x=ix-1;x<=ix+1;x++)for(let z=iz-1;z<=iz+1;z++){
     const lx=clamp(position.x,x*B,(x+1)*B),lz=clamp(position.z,z*B,(z+1)*B);
     if((lx-position.x)**2+(lz-position.z)**2>reach*reach)continue;
     const id=x+','+z;if(!cache.has(id)){const plan=getPlan(x,z);cache.set(id,buildRoutes(region,seed,x,z,plan,getAnchors(x,z),blocked));if(cache.size>24)cache.delete(cache.keys().next().value);}
     for(const route of cache.get(id)||[]){
       const market=['market','arcade','workshop'].includes(route.district),late=conditions.hour<5.8||conditions.hour>23.3,
         evening=conditions.hour>=17&&conditions.hour<23.3,quiet=['garden','residential','canal'].includes(route.district);
       const threshold=late?(market?.53:.68):evening&&quiet?.24:conditions.weather==='rain'&&quiet?.15:0;
       if(route.variant<threshold)continue;
       const s=sample(route,time);if((s.x-position.x)**2+(s.z-position.z)**2>reach*reach)continue;
       if(!s.wait){
         // Same traffic-side social convention for foot traffic is subtle,
         // with a collision-validated lateral clearance (not a rigid queue).
         const bias=(region==='tokyo'?-1:1)*.16,x=s.x-Math.cos(s.yaw)*bias,z=s.z+Math.sin(s.yaw)*bias;
         if(!blocked(x,z,.33)){s.x=x;s.z=z;}
       }
       if(blocked(s.x,s.z,.29))continue; // defensive against terrain/collider revisions
       // Two people reaching a destination simultaneously wait on distinct
       // sides of the public apron rather than overlapping exact positions.
       if(out.some(v=>Math.hypot(v.x-s.x,v.z-s.z)<.54)){
         for(const off of [.46,-.46,.72,-.72]){
           const xx=s.x-Math.cos(s.yaw)*off,zz=s.z+Math.sin(s.yaw)*off;
           if(!blocked(xx,zz,.36)&&out.every(v=>Math.hypot(v.x-xx,v.z-zz)>.50)){s.x=xx;s.z=zz;break;}
         }
       }
       out.push({...s,id:route.id,variant:route.variant});
     }
   }
   out.sort((a,b)=>(a.x-position.x)**2+(a.z-position.z)**2-((b.x-position.x)**2+(b.z-position.z)**2));
   out.length=Math.min(out.length,preset==='low'?7:17);return out;
 }
 return {frame,dispose(){cache.clear();out.length=0;},count:()=>out.length};
}
