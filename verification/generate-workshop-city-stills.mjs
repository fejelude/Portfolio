// Regenerate the stills from the city meshes using Node's built-in PNG compression.
// Run from repository root: node verification/generate-workshop-city-stills.mjs
import {writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
import {rasterStill} from './digital-workshop-city-still.mjs';
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b;};
const crc=arr=>{let c=0xffffffff;for(const v of arr){c^=v;for(let b=0;b<8;b++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
const chunk=(name,data)=>{const body=Buffer.concat([Buffer.from(name),data]);return Buffer.concat([u32(data.length),body,u32(crc(body))]);};
function png(w,h,rgb){
 const stride=w*3,raw=Buffer.alloc((stride+1)*h);
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
 for(let y=0;y<h;y++){
  let best=null,bestScore=Infinity,filter=0;
  for(let f=0;f<5;f++){
   const row=Buffer.alloc(stride);let score=0;
   for(let i=0;i<stride;i++){
    const a=i>=3?rgb[y*stride+i-3]:0,b=y?rgb[(y-1)*stride+i]:0,c=y&&i>=3?rgb[(y-1)*stride+i-3]:0;
    const pred=f===0?0:f===1?a:f===2?b:f===3?(a+b)>>1:paeth(a,b,c),v=(rgb[y*stride+i]-pred)&255;
    row[i]=v;score+=Math.min(v,256-v);
   }
   if(score<bestScore){bestScore=score;best=row;filter=f;}
  }
  raw[y*(stride+1)]=filter;raw.set(best,y*(stride+1)+1);
 }
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',Buffer.concat([u32(w),u32(h),Buffer.from([8,2,0,0,0])])),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
for(const [name,w,h] of [['wide',720,450],['portrait',450,720]])await writeFile(new URL('../assets/digital-workshop/city-32026-'+name+'.png',import.meta.url),png(w,h,rasterStill(w,h)));
