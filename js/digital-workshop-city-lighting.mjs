// Periodic art-directed lighting driven by the Workshop active-viewing clock.
import {unit,TAU} from './digital-workshop-city-geometry.mjs';
export const CYCLE_SECONDS=120;
// Shared first-visible-frame phase for live rendering and offline fallback art.
export const INITIAL_CITY_TIME=0;
export const PHASES=[
 {name:'dawn',horizon:[.68,.40,.46],zenith:[.20,.29,.48],fog:[.48,.36,.44],ambient:[.57,.51,.61],key:[.95,.56,.38],day:.46,neon:.54,cloud:[.75,.49,.49],disk:[1,.83,.57]},
 {name:'daylight',horizon:[.63,.76,.85],zenith:[.13,.37,.64],fog:[.49,.64,.75],ambient:[.68,.78,.91],key:[1,.94,.80],day:1,neon:.13,cloud:[.92,.95,1],disk:[1,.96,.79]},
 {name:'sunset',horizon:[.91,.40,.24],zenith:[.25,.18,.39],fog:[.58,.32,.39],ambient:[.46,.39,.55],key:[1,.47,.20],day:.44,neon:.65,cloud:[.95,.49,.34],disk:[1,.75,.36]},
 {name:'midnight',horizon:[.135,.14,.25],zenith:[.018,.028,.075],fog:[.075,.083,.16],ambient:[.34,.39,.57],key:[.37,.49,.78],day:0,neon:1,cloud:[.21,.23,.36],disk:[.71,.80,.96]}
];
const clamp=x=>Math.max(0,Math.min(1,x)),lerp=(a,b,t)=>a+(b-a)*t;
export function cityLighting(time){
 const seconds=((time%CYCLE_SECONDS)+CYCLE_SECONDS)%CYCLE_SECONDS;
 const f=seconds/(CYCLE_SECONDS/4),i=Math.floor(f),p=PHASES[i],q=PHASES[(i+1)%4];
 const x=f-i,t=x*x*(3-2*x),a=seconds/CYCLE_SECONDS*TAU;
 const out={seconds,phase:p.name};
 for(const k of ['horizon','zenith','fog','ambient','key','cloud','disk'])out[k]=p[k].map((v,j)=>lerp(v,q[k][j],t));
 for(const k of ['day','neon'])out[k]=lerp(p[k],q[k],t);
 out.sun=unit([-.46*Math.cos(a),.10+.65*Math.sin(a),-.95]);
 out.moon=unit([.32*Math.sin(a+.6),.32-.30*Math.sin(a),-.92]);
 out.sunVisible=clamp((out.sun[1]+.025)/.12);
 out.moonVisible=(1-out.day)*(1-out.day)*clamp((out.moon[1]+.02)/.14);
 out.direction=unit(out.sun.map((v,j)=>lerp(out.moon[j],v,out.sunVisible)));
 // Independent periodic circuits. Office occupancy peaks in daylight, homes after work.
 // Navigation and station infrastructure never switch off.
 const pulse=(t,c,w)=>{const d=Math.abs(((t-c+60+120)%120)-60);return 1-clamp(d/w)**2;};
 out.interior=.53+.18*pulse(seconds,28,49)+.18*pulse(seconds,67,39);
 out.transit=.68+.20*pulse(seconds,18,38)+.22*pulse(seconds,65,38);
 out.signage=.52+.42*(1-out.day);
 out.street=.22+.72*(1-out.day);
 out.exterior=.40+.58*(1-out.day);
 return out;
}
