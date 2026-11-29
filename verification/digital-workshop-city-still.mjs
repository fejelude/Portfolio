import {buildCity,camera,viewProjection,unit,dot,sub,mix,cross} from '../js/digital-workshop-city-geometry.mjs';
import {trainMesh,shuttleMesh,trafficAt,modelMatrix,rotorMesh,innerRotorMesh,groundTrafficAt,groundCarMesh} from '../js/digital-workshop-city-traffic.mjs';

import {cityLighting,INITIAL_CITY_TIME} from '../js/digital-workshop-city-lighting.mjs';

// Offline depth-buffered still renderer for the identical city geometry.
// Deliberately approximates the GPU lighting without relying on WebGL.
export function rasterStill(width,height,prototype='hybrid',chapter=0,time=INITIAL_CITY_TIME){
 const light=cityLighting(time);
 const aspect=width/height,cam=camera(aspect,chapter),vp=viewProjection(cam,aspect);
 const rgb=new Uint8Array(width*height*3),depth=new Float32Array(width*height);depth.fill(Infinity);
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
 const hash=(x,y)=>{const f=v=>v-Math.floor(v),a=[f(x*.1031),f(y*.1031),f(x*.1031)];const d=a[0]*(a[1]+33.33)+a[1]*(a[2]+33.33)+a[2]*(a[0]+33.33);return f((a[0]+a[1]+2*d)*(a[2]+d));};
 const fogColor=light.fog;
 // Match the live sky's camera rays, celestial lighting and tone curve at startup.
 const forward=unit(sub(cam.target,cam.eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward),tan=Math.tan(cam.fov*Math.PI/360);
 const ss=(a,b,v)=>smooth((v-a)/(b-a)),finish=v=>clamp(v*(1+v*.20)/(1+v*.65));
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=(x+.5)/width*2-1,v=1-(y+.5)/height*2;
  const ray=unit(forward.map((n,k)=>n+right[k]*u*aspect*tan+up[k]*v*tan));
  const alt=Math.max(0,ray[1]),fade=ss(0,.64,alt),s=clamp(dot(ray,light.sun)),m=clamp(dot(ray,light.moon));
  const q=ray[0]/Math.max(.2,Math.abs(ray[2])),wind=time*.0035;
  const wisps=Math.sin(q*11+alt*30+wind)+.5*Math.sin(q*23-alt*48+wind*.7)+.25*Math.sin(q*49+alt*70);
  const cover=ss(.63,1.25,wisps)*ss(.015,.13,alt)*(1-ss(.45,.72,alt));
  for(let k=0;k<3;k++){
   let c=mix(light.horizon[k],light.zenith[k],fade)+light.disk[k]*s**22*light.sunVisible*.17;
   c=mix(c,light.disk[k],ss(.9986,.9994,s)*light.sunVisible);
   c+=[.18,.24,.37][k]*m**27*light.moonVisible;
   c=mix(c,[.83,.88,.98][k],ss(.9989,.99955,m)*light.moonVisible);
   c=mix(c,light.cloud[k],cover*(.16+.22*light.day));
   rgb[(y*width+x)*3+k]=Math.round(finish(c)*255);
  }
 }
 const project=p=>{
  const c=[0,1,2,3].map(i=>vp[i]*p[0]+vp[4+i]*p[1]+vp[8+i]*p[2]+vp[12+i]);
  return {p,c};
 };
 const screen=v=>{const [x,y,z,w]=v.c;return {x:(x/w*.5+.5)*width,y:(.5-y/w*.5)*height,z:z/w,iw:1/w,p:v.p};};
 const edge=(a,b,x,y)=>(x-a.x)*(b.y-a.y)-(y-a.y)*(b.x-a.x);
 function triangle(a,b,c,n,col,m){
  const A=screen(a),B=screen(b),D=screen(c),area=edge(A,B,D.x,D.y);
  if(Math.abs(area)<.01)return;
  const xmin=Math.max(0,Math.floor(Math.min(A.x,B.x,D.x))),xmax=Math.min(width-1,Math.ceil(Math.max(A.x,B.x,D.x)));
  const ymin=Math.max(0,Math.floor(Math.min(A.y,B.y,D.y))),ymax=Math.min(height-1,Math.ceil(Math.max(A.y,B.y,D.y)));
  if(xmin>xmax||ymin>ymax)return;
  const diff=Math.max(0,dot(n,light.direction));
  for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
   const a=edge(B,D,x+.5,y+.5)/area,b=edge(D,A,x+.5,y+.5)/area,c=1-a-b;
   if(a<0||b<0||c<0)continue;
   const z=a*A.z+b*B.z+c*D.z,i=y*width+x;
   if(z>=depth[i]||z>1)continue;
   depth[i]=z;
   const inv=a*A.iw+b*B.iw+c*D.iw;
   const p=[0,1,2].map(k=>(a*A.p[k]*A.iw+b*B.p[k]*B.iw+c*D.p[k]*D.iw)/inv);
   const contact=.52+.48*smooth(p[1]/17),base=col.map((v,k)=>v*(light.ambient[k]*(.58+.42*Math.max(n[1],0))*contact+light.key[k]*diff*.92)*1.35);
   let v=base;
   if(m>.5&&m<1.5&&Math.abs(n[1])<.65){
    const type=Math.round((m-1)*10),u=Math.abs(n[2])>.65?p[0]:p[2],spacing=[2.6,4.2,2,6.1][type]||2.6,story=[3.8,3.8,5.5,4.7][type]||3.8;
    const gx=u/spacing,gy=p[1]/story,fx=gx-Math.floor(gx),fy=gy-Math.floor(gy);
    const h=hash(Math.floor(gx)+Math.floor(p[2]*.035),Math.floor(gy)+Math.floor(p[0]*.035));
    const lamp=h<.57?[.95,.68,.37]:[.23,.73,.85],edge=type===0?.20:type===1?.12:.27,on=fx>edge&&fx<1-edge&&fy>.22&&fy<(type<3?.75:.56)&&h<.46+.39*light.neon;
    v=base.map((v,k)=>v*.8+(on?lamp[k]*(.49+.76*light.neon)*.72:0));
   }
   if(m>1.5&&m<4.5)v=col.map(k=>k*(m===3?.78:1)*(.49+.93*light.neon));
   if(m>4.5&&m<5.5)v=col.map((k,i)=>k*(light.ambient[i]+light.key[i]*diff*.74)*(.82+.18*light.day));
   if(m>5.5){const grain=hash(Math.floor(p[0]*2),Math.floor(p[2]*2));v=base.map(k=>k*(.71+grain*.33));}
   const distance=Math.hypot(...sub(cam.eye,p)),fog=clamp((1-1/(1+distance*.0022+distance*distance*.0000025))*(m>4.5&&m<5.5?.86:1)+(m>5.05&&m<5.5?.11:0),0,.91);
   for(let k=0;k<3;k++)rgb[i*3+k]=Math.round(finish(mix(v[k],fogColor[k],fog))*255);
  }
 }
 function draw(data,model=null){
  for(let i=0;i<data.length;i+=30){
   const trans=(p,vec=false)=>model?[0,1,2].map(k=>model[k]*p[0]+model[4+k]*p[1]+model[8+k]*p[2]+(vec?0:model[12+k])):p;
   const n=trans(Array.from(data.subarray(i+3,i+6)),true),col=Array.from(data.subarray(i+6,i+9)),m=data[i+9];
   const vs=[0,10,20].map(j=>project(trans(Array.from(data.subarray(i+j,i+j+3)))));
   // Clip against the near eye plane before perspective division.
   const poly=[];for(let k=0;k<vs.length;k++){
    const a=vs[k],b=vs[(k+1)%vs.length],inside=a.c[3]>.8,next=b.c[3]>.8;
    if(inside)poly.push(a);
    if(inside!==next){const f=(.8-a.c[3])/(b.c[3]-a.c[3]);poly.push({p:a.p.map((v,j)=>mix(v,b.p[j],f)),c:a.c.map((v,j)=>mix(v,b.c[j],f))});}
   }
   for(let k=1;k<poly.length-1;k++)triangle(poly[0],poly[k],poly[k+1],n,col,m);
  }
 }
 draw(buildCity(1,prototype));const models={train:trainMesh(),shuttle:shuttleMesh(),liner:shuttleMesh(true),car:groundCarMesh()};
 for(const v of [...trafficAt(time,1),...groundTrafficAt(time,1)])draw(models[v.mesh],modelMatrix(v.p,v.dir));
 if(prototype!=='metropolis'){draw(rotorMesh(),modelMatrix([9,108,-124.3],[0,0,1]));draw(innerRotorMesh(),modelMatrix([9,108,-123],[0,0,1]));}
 return rgb;
}
