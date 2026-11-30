// Original FEJELUDE studies, inspired by the concepts of SynthCity and NEO-KAIDŌ.
// No source code, shaders, geometry, textures, or audio copied from either.
export const STUDIES=Object.freeze({
 synthcity:{speed:22,road:17,spacing:48,depth:8,seed:302,sky:0x101d33,fog:0x203c50,neon:0x61e4f1,warm:0xff8350,eye:5,rain:false},
 'neo-kaido':{speed:9,road:10,spacing:34,depth:9,seed:704,sky:0x0b202b,fog:0x294d57,neon:0x64dedb,warm:0xffb358,eye:3.8,rain:true}
});
export const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export const mod=(v,n)=>((v%n)+n)%n;
export function random(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
export function step(s,input,dt,profile){
 dt=clamp(dt,0,.05);
 const target=input.auto?profile.speed:input.forward?profile.speed*1.3:input.back?-profile.speed*.4:0;
 const ease=1-Math.exp(-dt*4);
 const speed=s.speed+(target-s.speed)*ease;
 return {speed,travel:s.travel+speed*dt,lane:clamp(s.lane+(input.right-input.left)*dt*7,-profile.road*.32,profile.road*.32),height:s.height+(input.aerial?profile.eye+15-s.height:profile.eye-s.height)*ease};
}
export function segmentOffset(i,travel,spacing,count){const cycle=spacing*count;return mod(i*spacing-travel+spacing,cycle)-spacing;}
export function canAnimate({hidden=false,paused=false,reduced=false,consent=false,suspended=false,lost=false}){return !hidden&&!paused&&(!reduced||consent)&&!suspended&&!lost;}
export function pixelRatio(w,h,dpr){return Math.max(.45,Math.min(dpr,1.5,Math.sqrt(1350000/Math.max(w*h,1))));}
