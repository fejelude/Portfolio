// Short routes through the same five landmarks. X and Z are in deck units.
const stops = [
  ['Sofra', -5.9,-.84], ['Workshop',6,-1.15], ['My Goals',0,-5.9],
  ['Contact',6.85,6.65], ['Gallery',-7,6.76], ['Garage',0,0]
];
const routes = ['20143','12043','43021','41203','31024','41302','04213','31402','02143','24130'];
export function routeFor(index){
  return [...routes[index]+'5'].map(n=>stops[n]);
}
const solids = [
  [-6,-3.4,2.02,1.55],[6,-3.4,1.7,1.02],[0,-8,2.04,.72],
  [7,4.5,.62,.54],[-7,4.5,1.7,.76]
];
export function createRun(index){
  return {x:0,z:0,scale:.42,spin:0,yaw:Math.PI,speed:0,elapsed:0,
    started:false,gate:0,route:routeFor(index),finished:false};
}
export function advance(run,keys,seconds){
  if(run.finished)return;
  const throttle=Number(keys.has('up'))-Number(keys.has('down'));
  const turn=Number(keys.has('left'))-Number(keys.has('right'));
  if(!turn&&!throttle&&!run.started)return;
  run.started=true;
  // Bound substeps so a late graphics frame can't skip a stamp or wall.
  const steps=Math.ceil(seconds*90);
  for(let i=0;i<steps;i++){
    const dt=seconds/steps;
    run.elapsed+=dt;
    run.speed+=((throttle>0?5.8:3.1)*throttle-run.speed)*(1-Math.exp(-dt*(throttle?3.6:5)));
    run.yaw+=turn*dt*(2.7-.12*Math.abs(run.speed))*(run.speed<-.15?-1:1);
    const distance=run.speed*dt;
    const x=run.x+Math.sin(run.yaw)*distance,z=run.z+Math.cos(run.yaw)*distance;
    const blocked=(x,z)=>Math.abs(x)>8.65||z>9.4||z< -10||
      solids.some(([cx,cz,w,h])=>Math.abs(x-cx)<w+.61&&Math.abs(z-cz)<h+.61);
    const previousX=run.x,previousZ=run.z;
    if(!blocked(x,run.z))run.x=x;
    if(!blocked(run.x,z))run.z=z;
    const moved=Math.hypot(run.x-previousX,run.z-previousZ);
    run.spin=(run.spin+Math.sign(run.speed)*moved/(.435*run.scale))%(2*Math.PI);
    if(moved<.000001)run.speed=0;
    const [,gx,gz]=run.route[run.gate];
    if(Math.hypot(run.x-gx,run.z-gz)<1.38){
      run.gate++;
      if(run.gate===run.route.length){run.finished=true;run.speed=0;break;}
    }
  }
}

export const details=[
  ['Blade nose','Follow the razor-thin headlights down to the central intake.',.35],
  ['Horseshoe grille','A silver arch frames the grille between the paired light clusters.',-.19],
  ['Split airfoil','Two swept blades sit high above the rear diffuser.',3.72],
  ['Venturi tunnels','Look under the doors for the open channels running along the floor.',1.62],
  ['Rear tunnels','Twin illuminated loops trace the openings through the tail.',2.93],
  ['Black visor','A dark band connects the headlights across the nose.',.24],
  ['Quad exhaust','Four polished outlets sit together in the middle of the tail.',3.39],
  ['Long tail','Look along the rear shoulder to see the low, extended wing.',2.35],
  ['Split wing','The rear wing floats above a pair of red light blades.',3.86],
  ['Tandem canopy','The narrow cockpit flows into a long central spine.',1.99]
];
export function inspection(index,mode){
  const angle=details[index][2],rear=angle>2.15;
  if(mode==='wheels')return {yaw:1.26,radius:3.5,pitch:.16,target:[1,.5,1.54]};
  if(mode==='profile')return {yaw:1.57,radius:8.3,pitch:.1,target:[0,.72,0]};
  return {yaw:angle,radius:4.76,pitch:index===9?.57:.195,
    target:[0,index===2?1.12:.66,index===9||index===3?0:rear?-1.64:1.62]};
}
