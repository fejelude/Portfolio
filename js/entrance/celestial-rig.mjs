import { cubic, mix, seededRandom } from './lilium-shapes.mjs';

export const clamp = t => Math.max(0, Math.min(1, t));
export function ease(t, start, end) {
  const u=clamp((t-start)/(end-start));
  return u*u*(3-2*u);
}
const TAU=Math.PI*2;
export function composition(width,height) {
  const portrait=height>width;
  const x=width*(portrait?.49:.60);
  // Keep the original bloom's scale; reserve space for both wings at the
  // narrowest portrait viewport and at the desktop focal point.
  const scale=Math.min(width*(portrait?.225:.135),height*.155,144);
  return {width,height,scale,x,y:height*(portrait?.53:.40),
    flightSpan:Math.min(1.12,(Math.min(x,width-x)/scale-.86)*.83)};
}
export function starPoint(progress,frame) {
  const {x,y,width,height}=frame;
  return {x:cubic(width*.48,width*.29,x+width*.16,x,progress),
    y:cubic(height*.06,height*.19,y*.74,y,progress)};
}

// Hand-shaped perimeter arcs: pointed forewings and scalloped hindwings.
// The pink design has longer rounded lower lobes; the cool design has
// swept shoulders and sharper tips. Each lobe is a distinct curved surface.
const forms={
  pink:[
    [[.055,-.11],[.21,-.68],[.79,-1.02],[1.03,-.79]],
    [[1.03,-.79],[1.18,-.46],[.79,-.05],[.47,.06]],
    [[.47,.06],[.27,.09],[.14,.03],[.055,-.11]],
    [[.045,.025],[.40,-.04],[.83,.10],[.79,.45]],
    [[.79,.45],[.75,.70],[.49,.68],[.39,.87]],
    [[.39,.87],[.19,.77],[.06,.46],[.045,.025]]
  ],
  blue:[
    [[.055,-.13],[.23,-.67],[.91,-.86],[1.12,-.94]],
    [[1.12,-.94],[1.08,-.47],[.85,-.07],[.49,.035]],
    [[.49,.035],[.28,.13],[.13,.04],[.055,-.13]],
    [[.045,.025],[.38,-.07],[.87,.12],[.84,.38]],
    [[.84,.38],[.79,.64],[.55,.49],[.43,.73]],
    [[.43,.73],[.20,.66],[.07,.41],[.045,.025]]
  ]
};
function boundary(pink,lobe,u) {
  const parts=forms[pink?'pink':'blue'];
  const q=clamp(u)*3;
  const k=Math.min(2,Math.floor(q));
  const points=parts[lobe*3+k];
  const t=q-k;
  return {x:cubic(...points.map(p=>p[0]),t),y:cubic(...points.map(p=>p[1]),t)};
}
export function wingSurface(pink,lobe,u,v) {
  const edge=boundary(pink,lobe,u);
  const rootY=lobe===0?-.11:.025;
  const r=clamp(v);
  return {x:mix(.045,edge.x,r),y:mix(rootY,edge.y,r),
    z:.085*Math.sin(Math.PI*r)*Math.sin(u*TAU)+.045*r*r};
}

export function makeButterfly(pink,count) {
  const rand=seededRandom(pink?0xa451ce:0x8c293f);
  const items=[];
  function add(position,extra={}) {
    const phase=rand()*TAU;
    items.push({...position,...extra,seed:rand(),exit:rand(),phase,
      dx:Math.cos(phase),dy:Math.sin(phase),radius:.65+rand()*1.6,
      size:.43+1.24*rand()**2,u:extra.u??rand()});
  }
  // Deliberate structural paths, not arbitrary triangulation.
  for(const side of [-1,1]) {
    for(let lobe=0;lobe<2;lobe++) {
      const n=lobe===0?70:58;
      for(let k=0;k<n;k++) {
        const u=k/(n-1);
        add(wingSurface(pink,lobe,u,1),{side,lobe,u,role:'rim',lane:side*100+lobe*20,k});
      }
      const rays=lobe===0?[.19,.31,.44,.58,.69]:[.20,.34,.49,.63];
      for(let j=0;j<rays.length;j++) {
        for(let k=0;k<20;k++) {
          const v=.10+.86*k/19;
          const u=rays[j]+.018*Math.sin(v*Math.PI);
          add(wingSurface(pink,lobe,u,v),{side,lobe,u,role:'vein',lane:side*100+lobe*20+j+1,k});
        }
      }
    }
    // A pair of fine, slightly curved antennae.
    for(let k=0;k<22;k++){
      const u=k/21;
      add({x:.025+.17*u+.035*u*u,y:-.39-.28*u,z:.02},{side,lobe:-1,u,role:'antenna',lane:side*100+51,k});
    }
    // Pink has delicate long extensions, blue has shorter luminous tips.
    for(let j=0;j<(pink?3:2);j++) {
      for(let k=0;k<21;k++) {
        const u=k/20;
        const edge=boundary(pink,1,.47+j*.035);
        add({x:edge.x-(.13+j*.034)*u,y:edge.y+(pink?.35:.19)*u,z:.035*u},
          {side,lobe:1,u,role:'tail',lane:side*100+60+j,k});
      }
    }
  }
  for(let k=0;k<110;k++) {
    const u=(k+rand())/110;
    const w=.052*Math.sin(Math.PI*u)**.7;
    add({x:(rand()-.5)*2*w,y:mix(-.39,.47,u),z:(rand()-.5)*w},
      {side:1,lobe:-1,u,role:'body'});
  }
  // Uniform-in-area radial sample with a subtle second membrane layer.
  while(items.length<count) {
    const side=rand()<.5?-1:1;
    const lobe=rand()<.59?0:1;
    const u=rand(),v=Math.sqrt(rand());
    const p=wingSurface(pink,lobe,u,v);
    p.z+=(rand()-.5)*.065;
    const band=Math.abs(v-(pink?.73:.66))<.035;
    add(p,{side,lobe,u,role:band?'constellation':'membrane',radial:v});
  }
  return items.slice(0,count).map((p,id)=>({...p,id}));
}

// Authored approach, circling and hover. Piecewise smooth curves preserve
// velocity at each key with a Catmull-Rom interpolation, never teleport.
const tracks={
  pink:[[4.1,0,0,-.12],[5.5,-.75,-.18,-.22],[6.5,-.98,-.58,.12],
    [7.7,-.65,-.90,.27],[8.8,.13,-.60,.16],[9.7,.82,-.13,-.15],
    [10.5,.58,.30,-.30],[11.4,-.43,.18,.13],[12.3,-.47,.03,.12],[13,-.45,-.03,.12]],
  blue:[[5.25,1.13,.37,-.22],[6.5,.90,.35,-.20],[7.7,.67,.52,-.30],
    [8.8,-.13,.50,-.13],[9.7,-.82,-.03,.17],[10.5,-.58,-.46,.29],
    [11.4,.43,-.24,-.13],[12.3,.47,-.06,-.12],[13,.45,-.02,-.12]]
};
function track(keys,t) {
  let i=0;
  while(i<keys.length-2&&t>keys[i+1][0])i++;
  const a=keys[i],b=keys[i+1],prev=keys[Math.max(0,i-1)],next=keys[Math.min(keys.length-1,i+2)];
  const q=clamp((t-a[0])/(b[0]-a[0])),dt=b[0]-a[0];
  const h00=2*q**3-3*q*q+1,h10=q**3-2*q*q+q,h01=-2*q**3+3*q*q,h11=q**3-q*q;
  return [1,2,3].map(j=>h00*a[j]+h10*dt*(i===0?0:(b[j]-prev[j])/(b[0]-prev[0]))+
    h01*b[j]+h11*dt*(i===keys.length-2?0:(next[j]-a[j])/(next[0]-a[0])));
}
export function butterflyPose(t,frame,pink) {
  const [x,y,roll]=track(tracks[pink?'pink':'blue'],t);
  const settle=ease(t,10.8,12.1);
  const beat=t*(pink?2.05:2.55)*TAU+.30*Math.sin(t*2.1)+(pink?.3:1.6);
  const flap=.24+.73*(.5+.5*Math.cos(beat))*(1-.59*settle);
  const size=(pink?.85:.83)*mix(.94,1.05,ease(t,8.4,10.7));
  return {x:x*frame.flightSpan,y:y+.035*Math.sin(t*3+(pink?0:1.1))*(1-.7*settle),
    roll,flap,size,yaw:.22*Math.sin(t*1.5+(pink?0:2))*(1-.6*settle)};
}
export function projectButterfly(p,pose,t) {
  const wing=p.lobe>=0;
  const lag=wing?(p.lobe===1?.16:0):0;
  const a=wing?Math.max(.08,pose.flap-lag+p.x*.07*Math.sin(t*3.1)):0;
  const x=p.side*p.x*Math.cos(a);
  const z=p.z+(wing?p.x*Math.sin(a):0);
  const y=p.y+(p.role==='tail'?.04*p.u*Math.sin(t*3.2-p.u*2):0);
  const xx=x*Math.cos(pose.yaw)+z*Math.sin(pose.yaw);
  const zz=z*Math.cos(pose.yaw)-x*Math.sin(pose.yaw);
  const perspective=1/(1-.12*zz);
  const cs=Math.cos(pose.roll),sn=Math.sin(pose.roll);
  return {x:pose.x+(xx*cs-y*sn)*pose.size*perspective,
    y:pose.y+(xx*sn+y*cs)*pose.size*perspective,depth:zz};
}
