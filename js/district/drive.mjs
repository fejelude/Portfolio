// Coordinates are shared by the meshes, navigation beacons and the overhead view.
// Four square lots leave a continuous perimeter road and a central junction.
export const BLOCK = 6;
export const HALF = 4;
export const LIMIT = 13.2;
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
const clamp = (v,limit) => Math.max(-limit, Math.min(limit,v));
export function createRun(found=0) {
  return {x:0,z:0,vx:0,vz:0,angle:1.95,found:Number.isInteger(found) && found>=0 && found<=ALL?found:0, nearby:-1, distance:0};
}
export function driveable(x,z) {
  const a=Math.abs(x),b=Math.abs(z);
  if(Math.max(a,b)>LIMIT)return false;
  return !(a>1.34 && a<10.66 && b>1.34 && b<10.66);
}
// Directional throttle with velocity damping, independent of camera yaw.
// Resolve one axis at a time so the car slides along a kerb instead of sticking.
export function step(car, dx, dz, dt) {
  const length=Math.max(1,Math.hypot(dx,dz));
  const t=Math.min(.05,Math.max(0,dt)), k=1-Math.exp(-t*(dx||dz?9:14));
  car.vx+=(dx/length*9.8-car.vx)*k;
  car.vz+=(dz/length*9.8-car.vz)*k;
  const x=clamp(car.x+car.vx*t,LIMIT), z=clamp(car.z+car.vz*t,LIMIT);
  const oldX=car.x,oldZ=car.z;
  if(driveable(x,car.z))car.x=x;else car.vx=0;
  if(driveable(car.x,z))car.z=z;else car.vz=0;
  const dist=Math.hypot(car.x-oldX,car.z-oldZ);
  car.distance+=dist;
  if(dist>.002){
    const turn=Math.atan2(car.x-oldX,car.z-oldZ)-car.angle;
    car.angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-t*17));
  }
  car.nearby=STOPS.findIndex(s=>Math.hypot(car.x-s.gate[0],car.z-s.gate[1])<2.45);
  for(let i=0;i<SPARKS.length;i++){
    if((car.found & (1<<i))===0 && Math.hypot(car.x-SPARKS[i][0],car.z-SPARKS[i][1])<1.65)car.found|=1<<i;
  }
}
export function worldInput(x,y,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return [x*c+y*s,y*c-x*s];
}
