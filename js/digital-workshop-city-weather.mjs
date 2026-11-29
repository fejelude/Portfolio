// Weather is deliberately independent of the 120-second sun cycle.
export const WEATHER_SECONDS=174;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function cityWeather(time){
 const t=((time%WEATHER_SECONDS)+WEATHER_SECONDS)%WEATHER_SECONDS;
 const cloud=smooth((t-17)/22)*(1-smooth((t-135)/35));
 const rain=smooth((t-43)/21)*(1-smooth((t-109)/22));
 const wetness=smooth((t-48)/30)*(1-smooth((t-125)/47));
 return {time:t,cloud,rain,wetness,mist:.12*cloud+.35*rain};
}
export function rainSeeds(count=1800){
 let state=32026;const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const v=new Float32Array(count*8);
 for(let i=0;i<count;i++){const a=[random(),random(),random()];v.set([...a,0,...a,1],i*8);}
 return v;
}
