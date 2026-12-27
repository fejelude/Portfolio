import {accessible,home,lane,BOUNDS} from './routes.mjs';
// Coordinates are shared by the meshes, navigation beacons and the overhead view.
// The original crossroads sit on a continuous grid connecting the entire region.
export const BLOCK = 6;
export const HALF = 4;

export const STOPS = [
  { x:-6, z:-6, gate:[-5,-1], label:'Game gallery', name:'Arcade', href:'/Gallery', color:'#ff88d7', tip:'See the games I keep coming back to.' },
  { x:6, z:-6, gate:[1,-5], label:'Render', name:'Tower', href:'/render', color:'#ffb474', tip:'Explore my real-time cities and Atlas.' },
  { x:6, z:6, gate:[5,1], label:'Interactives', name:'Garden', href:'/interactives', color:'#c8abff', tip:'Play in six little worlds I made.' },
  { x:-6, z:6, gate:[-1,5], label:'Workshop', name:'Studio', href:'#learning', color:'#71f1ec', tip:'Peek inside my tools and code.' }
];
export const SPARKS = [
  [0,-6], [0,-12], [9,-12], [12,-5], [12,2], [12,11],
  [3,12], [-6,12], [-12,9], [-12,0], [-12,-10], [-6,0]
];
export const ALL = (1 << SPARKS.length) - 1;
export const count = mask => (mask & ALL).toString(2).split('1').length - 1;
export function createRun(found=0,city=home) {
  return {x:city[2],z:city[3],city,vx:0,vz:0,angle:Math.PI,heading:Math.PI,steer:0,boost:false,found:Number.isInteger(found) && found>=0 && found<=ALL?found:0, nearby:-1, distance:0};
}
export const driveable=accessible;
// Directional throttle with velocity damping, independent of camera yaw.
// Resolve one axis at a time so the car slides along a kerb instead of sticking.
export function step(car, dx, dz, dt) {
  const length=Math.max(1,Math.hypot(dx,dz));
  const t=Math.min(.05,Math.max(0,dt)), k=1-Math.exp(-t*(dx||dz?9:14));
  car.vx+=(dx/length*(car.boost?23:9.8)-car.vx)*k;
  car.vz+=(dz/length*(car.boost?23:9.8)-car.vz)*k;
  const x=Math.max(BOUNDS[0],Math.min(BOUNDS[1],car.x+car.vx*t));
  const z=Math.max(BOUNDS[2],Math.min(BOUNDS[3],car.z+car.vz*t));
  const oldX=car.x,oldZ=car.z;
  if(driveable(x,car.z))car.x=x;else car.vx=0;
  if(driveable(car.x,z))car.z=z;else car.vz=0;
  const dist=Math.hypot(car.x-oldX,car.z-oldZ);
  car.distance+=dist;
  if(dist>.002){
    const turn=Math.atan2(car.x-oldX,car.z-oldZ)-car.angle;
    car.angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-t*17));
  }
  car.nearby=car.city!==home?-1:STOPS.findIndex(s=>Math.hypot(car.x-s.gate[0],car.z-s.gate[1])<2.45);
  for(let i=0;i<SPARKS.length;i++){
    if((car.found & (1<<i))===0 && Math.hypot(car.x-car.city[2]-SPARKS[i][0],car.z-car.city[3]-SPARKS[i][1])<1.65)car.found|=1<<i;
  }
}
export function worldInput(x,y,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return [x*c+y*s,y*c-x*s];
}

// Street controls use a damped turn rate. A side key alone turns onto
// the cross street, then holds the new bearing until the key is released.
export function streetInput(car,side,gas,dt){
  if(!gas&&side){
    if(car.turn==null){
      car.turn=Math.round(car.heading/(Math.PI/2))*(Math.PI/2)-Math.sign(side)*Math.PI/2;
    }
    // Zero radians is also a valid destination.
    car.heading=car.turn;
    car.steer=0;gas=1;
  }else{
    car.turn=null;
    car.steer+=(-side-car.steer)*(1-Math.exp(-dt*13));
    car.heading+=car.steer*dt*(car.boost?1.9:2.85)*(gas<0?-1:1);
    if(!side){
      const snap=Math.round(car.heading/(Math.PI/2))*(Math.PI/2)-car.heading;
      if(Math.abs(snap)<.44)car.heading+=snap*(1-Math.exp(-dt*9));
    }
  }
  let x=Math.sin(car.heading)*gas,z=Math.cos(car.heading)*gas;
  // Follow the kerb when the driver releases steering partway through a turn.
  if(!side&&gas){
    const wallX=Math.abs(lane(car.z))>1.34&&Math.abs(lane(car.x))>1.16&&x*lane(car.x)>0;
    const wallZ=Math.abs(lane(car.x))>1.34&&Math.abs(lane(car.z))>1.16&&z*lane(car.z)>0;
    if(wallX||wallZ){
      if(wallX)x=0;else z=0;
      const diff=Math.atan2(x*gas,z*gas)-car.heading;
      car.heading+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*9));
    }
    if(Math.abs(x)<.04&&Math.abs(lane(car.x))<1.35)x-=lane(car.x)*.25;
    if(Math.abs(z)<.04&&Math.abs(lane(car.z))<1.35)z-=lane(car.z)*.25;
  }
  return [x,z];
}

export function firstLeg(car,goal){
  const dx=goal[2]-car.x,dz=goal[3]-car.z;
  const across=Math.abs(lane(car.z))<=1.34&&(Math.abs(lane(car.x))>1.34||Math.abs(dx)>Math.abs(dz));
  return across?'x':'z';
}

// Route over one bend, retaining the selected axis until the next turn.
// Slow on approach so a boosted car cannot skip a turn between frames.
export function cruiseInput(car,dt){
  const dx=car.goal[2]-car.x,dz=car.goal[3]-car.z;
  if(!car.leg)car.leg=firstLeg(car,car.goal);
  if(Math.abs(car.leg==='x'?dx:dz)<.46){
    car.leg=car.leg==='x'?'z':'x';
  }
  const east=car.leg==='x',d=east?dx:dz;
  const angle=Math.atan2(east?Math.sign(d):0,east?0:Math.sign(d));
  const diff=angle-car.heading;
  car.heading+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-13*dt));
  const throttle=Math.max(-1,Math.min(1,d/(car.boost?5.8:2.46)));
  const center=-lane(east?car.z:car.x)*.18;
  return east?[throttle,center]:[center,throttle];
}
