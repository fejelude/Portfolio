import { cubic, mix, seededRandom } from './lilium-shapes.mjs';

export const clamp = t => Math.max(0, Math.min(1, t));
export function ease(t, start, end) {
  const u=clamp((t-start)/(end-start));
  return u*u*(3-2*u);
}
const TAU=Math.PI*2;
export function composition(width,height) {
  const portrait=height>width;
  const x=width*(portrait?.50:.65);
  // Keep the original bloom's scale; reserve space for both wings at the
  // narrowest portrait viewport and at the desktop focal point.
  const scale=Math.min(width*(portrait?.21:.142),height*(portrait?.13:.165),158);
  return {width,height,scale,x,y:height*(portrait?.696:.46),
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
export const impact = 12.4;
const tracks={
  pink:[[4.1,0,0,-.12],[5.5,-.73,-.18,-.26],[6.5,-.96,-.62,.16],
    [7.55,-.58,-.97,.42],[8.6,.17,-.64,.24],[9.5,.91,-.04,-.18],
    [10.28,.51,.62,-.43],[11.12,-.53,.38,-.15],[11.8,-.91,.03,.42],[impact,0,0,1.12]],
  blue:[[5.25,1.04,.47,-.24],[6.5,.92,.24,-.26],[7.55,.69,.67,-.42],
    [8.6,-.13,.63,-.26],[9.5,-.91,-.04,.24],[10.28,-.54,-.64,.38],
    [11.12,.57,-.46,.06],[11.8,.91,-.03,-.46],[impact,0,0,-1.12]]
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
  const gather=ease(t,11.6,impact);
  const hover=ease(t,10.3,11.48)*(1-gather);
  const beat=t*(pink?1.68:1.93)*TAU+.56*Math.sin(t*2.1)+(pink?.3:1.6)-hover*1.8;
  // A cupped upstroke, a faster opening stroke and a short glide before contact.
  const stroke=beat+.34*Math.sin(beat);
  const pulse=Math.sin(stroke);
  const flap=mix(.10+1.12*(.5+.5*Math.cos(stroke)),1.3,gather);
  const size=(pink?.89:.87)*(1+.065*Math.sin(t*2.5))*(1-.93*ease(t,12.04,impact));
  const bob=(.06*Math.sin(t*3+(pink?0:1.1))+.025*pulse)*(1-gather);
  return {x:x*frame.flightSpan,y:y+bob,roll,flap,size,
    yaw:.33*Math.sin(t*1.5+(pink?0:2))*(1-gather),
    flex:pulse*(1-gather),tilt:Math.sin(beat*.45)*.15*(1-gather)};
}
export function projectButterfly(p,pose,t) {
  const wing=p.lobe>=0;
  const bend=wing?pose.flex*p.x:0;
  const a=wing?pose.flap+bend*.21+(p.lobe===1?.13*pose.flex:0)+p.side*pose.tilt:0;
  const x=p.side*p.x*Math.cos(a);
  const z=p.z+(wing?p.x*Math.sin(a)+bend*(1-p.x)*.38:0);
  const y=p.y+bend*p.x*.09+(p.role==='tail'?.062*p.u*Math.sin(t*6.2-p.u*2):0);

  const xx=x*Math.cos(pose.yaw)+z*Math.sin(pose.yaw);
  const zz=z*Math.cos(pose.yaw)-x*Math.sin(pose.yaw);
  const perspective=1/(1-.12*zz);
  const cs=Math.cos(pose.roll),sn=Math.sin(pose.roll);
  return {x:pose.x+(xx*cs-y*sn)*pose.size*perspective,
    y:pose.y+(xx*sn+y*cs)*pose.size*perspective,depth:zz};
}
