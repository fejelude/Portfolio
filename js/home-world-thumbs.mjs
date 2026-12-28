import {makeBatch} from './home-world-mesh.mjs';
import {buildCar,collectibleAt} from './home-collectibles.mjs';

// Orthographic depth rasterizer. One small on-demand render per button,
// no live WebGL contexts or additional frame loops for the car chooser.
const angles=[.84,-.72,2.31,1.04,-2.28,.93,2.46,-.95,.77,-1.04];
function render(canvas,index,offset=0){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 if(!ctx)return;
 const solid=makeBatch(),lamps=makeBatch(),car=collectibleAt(index);
 buildCar(solid,lamps,index);
 const a=angles[index]+offset,s=Math.sin(a),c=Math.cos(a),v=index===9?.37:.24;
 const k=w/6.55;
 const depth=new Float32Array(w*h).fill(-Infinity),image=ctx.createImageData(w,h);
 const project=(d,i)=>{
  const x=d[i],y=d[i+1],z=d[i+2],f=x*s+z*c;
  return [w/2+k*(x*c-z*s),h*.67+k*(f*v-y),f+y*v];
 };
 for(const batch of [solid,lamps]){
  const d=batch.data;
  for(let i=0;i<d.length;i+=30){
   const [x,y,z]=project(d,i),[X,Y,Z]=project(d,i+10),[U,V,W]=project(d,i+20);
   const det=(X-x)*(V-y)-(Y-y)*(U-x);
   if(Math.abs(det)<.002)continue;
   const nx=d[i+3],ny=d[i+4],nz=d[i+5];
   const lit=batch===lamps?2:.56+.52*Math.max(0,ny-.47*nx+.29*nz);
   const rim=135*Math.pow(Math.max(0,.46*nx*s+.76*ny+.46*nz*c),16);
   const rgb=[0,1,2].map(j=>255*d[i+6+j]*lit+rim+8);
   const r=Math.min(w-1,Math.ceil(Math.max(x,X,U))),b=Math.min(h-1,Math.ceil(Math.max(y,Y,V)));
   const l=Math.max(0,Math.floor(Math.min(x,X,U)));
   for(let py=Math.max(0,Math.floor(Math.min(y,Y,V)));py<=b;py++)for(let px=l;px<=r;px++){
    const u=((px-x)*(V-y)-(py-y)*(U-x))/det;
    const t=((py-y)*(X-x)-(px-x)*(Y-y))/det;
    if(u<0||t<0||u+t>1)continue;
    const at=py*w+px,f=z+u*(Z-z)+t*(W-z);
    if(depth[at]>=f)continue;
    depth[at]=f;
    image.data.set(rgb,at*4);image.data[at*4+3]=255;
   }
  }
 }
 ctx.putImageData(image,0,0);
 canvas.style.setProperty('--paint',car.accent);
 ctx.save();ctx.translate(0,h*1.48);ctx.scale(1,-.91);ctx.globalAlpha=.2;ctx.drawImage(canvas,0,0);ctx.restore();
}
function surface(w){
 const c=document.createElement('canvas');c.width=w;c.height=w*.49;c.setAttribute('aria-hidden','true');return c;
}
export function mountCars(buttons,poster,stage,signal,motion){
 const hero=surface(780);
 const refresh=()=>{
  if(stage.dataset.state==='live'||signal.aborted)return;
  render(hero,+stage.dataset.collectible||0);poster.replaceChildren(hero);
 };
 const observe=new MutationObserver(refresh);
 observe.observe(stage,{attributes:true,attributeFilter:['data-collectible','data-state']});
 signal.addEventListener('abort',()=>observe.disconnect());
 refresh();
 let next=0;
 function drawNext(){
  if(signal.aborted)return;
  const i=next++,b=buttons[i],c=surface(196);
  render(c,i);b.prepend(c);
  let frame,angle;
  function aim(n){
   if(motion.matches||angle===n)return;
   angle=n;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>render(c,i,angle));
  }
  b.addEventListener('pointermove',e=>{const r=b.getBoundingClientRect();aim(Math.round(((e.clientX-r.left)/r.width-.5)*9)/10)},{signal});
  b.addEventListener('pointerleave',()=>aim(0),{signal});
  if(next<buttons.length)requestAnimationFrame(drawNext);
 }
 drawNext();
}