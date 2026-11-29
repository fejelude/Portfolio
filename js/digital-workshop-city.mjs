import {buildCity,camera,viewProjection,unit,sub,cross} from './digital-workshop-city-geometry.mjs';
import {trainMesh,shuttleMesh,rotorMesh,innerRotorMesh,trafficAt,modelMatrix} from './digital-workshop-city-traffic.mjs';
import {cityLighting} from './digital-workshop-city-lighting.mjs';
const VERT="precision highp float;\nattribute vec3 aPosition,aNormal,aColor;attribute float aMaterial;\nuniform mat4 uVP,uModel;uniform vec3 uEye,uLightDir;\nvarying vec3 vWorld,vColor,vNormal;varying float vMat,vFog,vLight,vDistance;\nvoid main(){\n vec4 p=uModel*vec4(aPosition,1.);vWorld=p.xyz;vNormal=normalize(mat3(uModel)*aNormal);vColor=aColor;vMat=aMaterial;\n float d=length(uEye-p.xyz);vDistance=d;\n vFog=1.-1./(1.+d*.0022+d*d*.0000025);\n vLight=max(0.,dot(vNormal,uLightDir));\n gl_Position=uVP*p;\n}",FRAG="precision highp float;\nvarying vec3 vWorld,vColor,vNormal;varying float vMat,vFog,vLight,vDistance;\nuniform float uTime,uChapter,uWire,uDay,uNeon,uPixelAngle;\nuniform vec3 uFog,uAmbient,uKey;\nfloat hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}\nvoid main(){\n vec3 n=vNormal,p=vWorld;\n vec3 col=vColor*(uAmbient+uKey*vLight*.92)*1.32;\n if(vMat>.5&&vMat<1.5&&abs(n.y)<.65){\n  float type=floor((vMat-1.)*10.+.5);\n  float u=abs(n.z)>.65?p.x:p.z;\n  float pitch=type<.5?2.6:type<1.5?4.2:type<2.5?2.0:6.1;\n  float story=type<1.5?3.8:type<2.5?5.5:4.7;\n  vec2 grid=vec2(u/pitch,p.y/story),cell=floor(grid),f=fract(grid);\n  float h=hash(cell+floor(vec2(p.z,p.x)*.035));\n  float edge=type<.5?.20:type<1.5?.12:.27;\n  float roof=type<2.5?.75:.56;\n  float aa=clamp(vDistance*uPixelAngle/min(pitch,story),.017,.43);\n  float win=smoothstep(edge-aa,edge+aa,f.x)*(1.-smoothstep(1.-edge-aa,1.-edge+aa,f.x))*smoothstep(.22-aa,.22+aa,f.y)*(1.-smoothstep(roof-aa,roof+aa,f.y));\n  win=mix(win,(1.-2.*edge)*(roof-.22),smoothstep(.18,.43,aa));\n  float floorBias=.07*sin(floor(p.y/story)*.63+floor(p.x*.018+p.z*.023));\n  float awake=smoothstep(.64-uNeon*.42+floorBias,.78-uNeon*.42+floorBias,h);\n  float flick=.91+.09*smoothstep(.15,.85,fract(uTime*.014+h));\n  vec3 lamp=mix(vec3(.95,.68,.37),mix(vec3(.23,.73,.85),vec3(.66,.39,.89),clamp((uChapter-1.)*.5,0.,1.)),step(.57,h));\n  col=col*(.82+.13*win)+win*awake*lamp*(.32+.50*h)*flick*uNeon;\n  col+=vec3(.043,.048,.070)*(1.-smoothstep(.045,.10+aa,f.y))*(.55+.45*uDay);\n  col+=vec3(.06,.12,.17)*uDay*(.4+.6*abs(n.z))*win;\n }\n if(vMat>1.5&&vMat<4.5){\n  float level=.24+.76*uNeon;\n  col=mix(vColor*(uAmbient+uKey*vLight*.6)*.7,vColor,level);\n  if(vMat>2.5&&vMat<3.5){\n   float beat=fract((p.x*.8+p.y*.63+p.z*.18)*.014-uTime*.055);\n   col*=.77+.23*smoothstep(.64,.84,beat)*level;\n  }\n  if(vMat>3.5)col*=.65+.35*smoothstep(.22,.65,fract(uTime*.48+p.z*.18));\n }\n if(vMat>4.5){\n  col=vColor*(uAmbient+uKey*vLight*.74)*(.82+.18*uDay);\n  float terrainFog=clamp(vFog*.86+step(5.05,vMat)*.11,0.,.95);\n  col=mix(col,uFog,terrainFog);\n }else col=mix(col,uFog,min(.88,vFog));\n if(uWire>.5)col=mix(col,vec3(.40,.83,.92),.7);\n gl_FragColor=vec4(clamp(col,0.,1.),1.);\n}",SKYV="attribute vec2 aPosition;varying mediump vec2 vUV;void main(){vUV=aPosition;gl_Position=vec4(aPosition,1.,1.);}",SKYF="precision mediump float;varying mediump vec2 vUV;\nuniform float uTime,uDay,uSunVisible,uMoonVisible,uAspect,uTanFov;\nuniform vec3 uHorizon,uZenith,uCloud,uDisk,uSun,uMoon,uRight,uUp,uForward;\nfloat hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}\nvoid main(){\n vec3 ray=normalize(uForward+uRight*vUV.x*uAspect*uTanFov+uUp*vUV.y*uTanFov);\n float alt=max(ray.y,0.),fade=smoothstep(0.,.64,alt);\n vec3 col=mix(uHorizon,uZenith,fade);\n float s=clamp(dot(ray,uSun),0.,1.),m=clamp(dot(ray,uMoon),0.,1.);\n col+=uDisk*pow(s,22.)*uSunVisible*.17;\n col=mix(col,uDisk,smoothstep(.9986,.9994,s)*uSunVisible);\n col+=vec3(.18,.24,.37)*pow(m,27.)*uMoonVisible;\n col=mix(col,vec3(.83,.88,.98),smoothstep(.9989,.99955,m)*uMoonVisible);\n vec2 q=vec2(ray.x/max(.2,abs(ray.z)),alt);\n float wind=uTime*.0035;\n float wisps=sin(q.x*11.+q.y*30.+wind)+.50*sin(q.x*23.-q.y*48.+wind*.7)+.25*sin(q.x*49.+q.y*70.);\n float cover=smoothstep(.63,1.25,wisps)*smoothstep(.015,.13,alt)*(1.-smoothstep(.45,.72,alt));\n col=mix(col,uCloud,cover*(.16+.22*uDay));\n vec2 cell=floor(vec2(ray.x,ray.y)*vec2(340.,240.));\n float stars=step(.996,hash(cell))*smoothstep(.12,.43,alt)*(1.-uDay)*(1.-cover);\n col+=vec3(.27,.32,.44)*stars;\n gl_FragColor=vec4(clamp(col,0.,1.),1.);\n}";

const ID=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function compile(gl,type,source){
 const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const why=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(why);}
 return shader;
}
function program(gl,v,f){
 let a,b,p;
 try{a=compile(gl,gl.VERTEX_SHADER,v);b=compile(gl,gl.FRAGMENT_SHADER,f);p=gl.createProgram();gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
 }catch(e){if(p)gl.deleteProgram(p);throw e;}finally{if(a)gl.deleteShader(a);if(b)gl.deleteShader(b);}
}
export const TIERS=[
 {name:'low',scale:.38,cap:512,pixels:170000,interval:92},
 {name:'balanced',scale:.57,cap:864,pixels:420000,interval:58},
 {name:'high',scale:.76,cap:1280,pixels:850000,interval:43}
];
// Desktop has an independent clarity budget; mobile retains existing caps.
export const DESKTOP_TIERS=[
 {...TIERS[0],scale:.48,cap:640,pixels:230000},
 {...TIERS[1],scale:.75,cap:1152,pixels:650000},
 {...TIERS[2],scale:1,cap:1920,pixels:1500000}
];
export function qualityProfile(w,h,tier,desktop=w>=1000&&w/h>=1.15){return (desktop?DESKTOP_TIERS:TIERS)[tier];}
export function bufferSize(w,h,dpr,tier,desktop=w>=1000&&w/h>=1.15){
 const q=qualityProfile(w,h,tier,desktop),scale=Math.min(q.scale*Math.min(desktop?1.25:1.5,dpr||1),q.cap/Math.max(w,h),Math.sqrt(q.pixels/(w*h)));
 return [Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale))];
}
export class CityRenderer{
 constructor(canvas,{prototype='hybrid',tier=1}={}){
  this.canvas=canvas;this.prototype=prototype;this.tier=tier;this.buffers=[];this.programs=[];this.frames=0;this.wire=false;this.pendingCapture=null;
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)throw Error('WebGL unavailable');this.gl=gl;
  const started=performance.now();
  try{
   const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;
   this.mesh=program(gl,precision?VERT:VERT.replace('highp','mediump'),precision?FRAG:FRAG.replace('highp','mediump'));this.programs.push(this.mesh);
   this.sky=program(gl,SKYV,SKYF);this.programs.push(this.sky);
   this.attr=['aPosition','aNormal','aColor','aMaterial'].map(s=>gl.getAttribLocation(this.mesh,s));
   this.u=Object.fromEntries(['uVP','uModel','uEye','uTime','uChapter','uWire','uDay','uNeon','uPixelAngle','uFog','uAmbient','uKey','uLightDir'].map(s=>[s,gl.getUniformLocation(this.mesh,s)]));
   this.su=Object.fromEntries(['uTime','uDay','uSunVisible','uMoonVisible','uAspect','uTanFov','uHorizon','uZenith','uCloud','uDisk','uSun','uMoon','uRight','uUp','uForward'].map(s=>[s,gl.getUniformLocation(this.sky,s)]));
   this.sa=gl.getAttribLocation(this.sky,'aPosition');
   this.skyBuffer=gl.createBuffer();this.buffers.push(this.skyBuffer);gl.bindBuffer(gl.ARRAY_BUFFER,this.skyBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
   this.static=this.upload(buildCity(tier,prototype));
   this.models={train:this.upload(trainMesh()),shuttle:this.upload(shuttleMesh()),liner:this.upload(shuttleMesh(true)),rotor:this.upload(rotorMesh()),innerRotor:this.upload(innerRotorMesh())};
   this.initMs=performance.now()-started;
   // Evidence readback occurs only on explicit localhost requests, in the drawing turn.
   if(/^(127\.0\.0\.1|localhost)$/.test(canvas.ownerDocument?.location?.hostname||''))canvas.cityCapture=()=>new Promise(resolve=>{this.pendingCapture?.(null);this.pendingCapture=resolve;});
  }catch(e){this.dispose();throw e;}
 }
 upload(data){
  const gl=this.gl,b=gl.createBuffer();this.buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  return {b,count:data.length/10,bytes:data.byteLength};
 }
 setTier(tier){
  if(tier===this.tier)return;const old=this.static;
  this.static=this.upload(buildCity(tier,this.prototype));this.tier=tier;
  this.gl.deleteBuffer(old.b);this.buffers=this.buffers.filter(b=>b!==old.b);
  this.clearWire();
 }
 clearWire(){if(this.wireBatch){this.gl.deleteBuffer(this.wireBatch.b);this.buffers=this.buffers.filter(b=>b!==this.wireBatch.b);this.wireBatch=null;}}
 wireGeometry(){
  if(this.wireBatch)return this.wireBatch;
  const src=buildCity(this.tier,this.prototype),lines=new Float32Array(src.length*2);
  for(let i=0,o=0;i<src.length;i+=30)for(const j of [0,10,10,20,20,0]){lines.set(src.subarray(i+j,i+j+10),o);o+=10;}
  return this.wireBatch=this.upload(lines);
 }
 render({width,height,dpr=1,chapter=0,px=0,py=0,time=0,desktop=width>=1000&&width/height>=1.15,phaseOffset=0}){
  const gl=this.gl;if(gl.isContextLost())return false;
  const [w,h]=bufferSize(width,height,dpr,this.tier,desktop);
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
  const aspect=width/height,cam=camera(aspect,chapter,px,py),vp=viewProjection(cam,aspect);
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const light=cityLighting(time+phaseOffset),forward=unit(sub(cam.target,cam.eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
  gl.useProgram(this.mesh);gl.uniformMatrix4fv(this.u.uVP,false,vp);gl.uniform3fv(this.u.uEye,cam.eye);gl.uniform1f(this.u.uTime,time);gl.uniform1f(this.u.uChapter,chapter);gl.uniform1f(this.u.uWire,this.wire?1:0);
  gl.uniform1f(this.u.uDay,light.day);gl.uniform1f(this.u.uNeon,light.neon);gl.uniform1f(this.u.uPixelAngle,2*Math.tan(cam.fov*Math.PI/360)/h);
  gl.uniform3fv(this.u.uFog,light.fog);gl.uniform3fv(this.u.uAmbient,light.ambient);gl.uniform3fv(this.u.uKey,light.key);gl.uniform3fv(this.u.uLightDir,light.direction);
  let calls=1,triangles=1;
  const draw=(mesh,model=ID,mode=gl.TRIANGLES)=>{
   gl.bindBuffer(gl.ARRAY_BUFFER,mesh.b);
   for(let i=0;i<this.attr.length;i++){const a=this.attr[i];gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===3?1:3,gl.FLOAT,false,40,i*12);}
   gl.uniformMatrix4fv(this.u.uModel,false,model);gl.drawArrays(mode,0,mesh.count);
   calls++;if(mode===gl.TRIANGLES)triangles+=mesh.count/3;
  };
  if(this.wire)draw(this.wireGeometry(),ID,gl.LINES);else draw(this.static);
  const traffic=trafficAt(time,this.tier);
  for(const v of traffic)draw(this.models[v.mesh],modelMatrix(v.p,v.dir));
  if(this.prototype!=='metropolis'){
   const a=time*.042,c=Math.cos(a),s=Math.sin(a);
   draw(this.models.rotor,new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,9,108,-124.3,1]));
   if(this.tier>0){const a2=-time*.026,c2=Math.cos(a2),s2=Math.sin(a2);draw(this.models.innerRotor,new Float32Array([c2,s2,0,0,-s2,c2,0,0,0,0,1,0,9,108,-123,1]));}
  }
  for(const a of this.attr)gl.disableVertexAttribArray(a);
  // Sky at far depth avoids shading pixels already occupied by the city.
  gl.depthMask(false);gl.useProgram(this.sky);gl.bindBuffer(gl.ARRAY_BUFFER,this.skyBuffer);
  gl.enableVertexAttribArray(this.sa);gl.vertexAttribPointer(this.sa,2,gl.FLOAT,false,0,0);
  for(const [key,value] of Object.entries({uTime:time,uDay:light.day,uSunVisible:light.sunVisible,uMoonVisible:light.moonVisible,uAspect:aspect,uTanFov:Math.tan(cam.fov*Math.PI/360)}))gl.uniform1f(this.su[key],value);
  for(const [key,value] of Object.entries({uHorizon:light.horizon,uZenith:light.zenith,uCloud:light.cloud,uDisk:light.disk,uSun:light.sun,uMoon:light.moon,uRight:right,uUp:up,uForward:forward}))gl.uniform3fv(this.su[key],value);
  gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(this.sa);gl.depthMask(true);
  this.canvas.cityDiagnostics={frames:++this.frames,tier:TIERS[this.tier].name,width:w,height:h,triangles,drawCalls:calls,
   staticTriangles:this.static.count/3,bufferBytes:this.static.bytes+Object.values(this.models).reduce((n,v)=>n+v.bytes,0),
   time,chapter,cycleTime:light.seconds,phase:light.phase,daylight:light.day,neon:light.neon,desktop,eye:cam.eye,depthTest:true,traffic:traffic.map(v=>({mesh:v.mesh,p:v.p,dir:v.dir})),initMs:this.initMs,prototype:this.prototype,wire:this.wire};
  if(this.pendingCapture){const done=this.pendingCapture;this.pendingCapture=null;done(this.canvas.toDataURL('image/png'));}
  return true;
 }
 dispose(){
  this.pendingCapture?.(null);this.pendingCapture=null;delete this.canvas.cityCapture;
  for(const b of this.buffers)this.gl.deleteBuffer(b);for(const p of this.programs)this.gl.deleteProgram(p);
  this.buffers=[];this.programs=[];
 }
}
// The owning Workshop scheduler calls draw; no second animation loop.
export function mountCity(sky,win,invalidate){
 const canvas=sky.querySelector('.dw-city-canvas'),paint=sky.querySelector('.dw-city-paint');
 if(!canvas)return null;
 const life=new win.AbortController(),{signal}=life;
 const local=/^(127\.0\.0\.1|localhost)$/.test(win.location.hostname);
 const params=local?new URLSearchParams(win.location.search):new URLSearchParams();
 const prototype=['metropolis','megastructure','hybrid'].includes(params.get('cityPrototype'))?params.get('cityPrototype'):'hybrid';
 const forced=['0','1','2'].includes(params.get('cityTier'))?Number(params.get('cityTier')):null;
 let renderer=null,failed=false,lost=false,last=-Infinity,slow=0,fast=0,tier=forced??1,ready=false,lastBudget=null;
 const phaseOffset=local&&params.has('cityPhase')?Math.max(0,Math.min(119.99,Number(params.get('cityPhase'))||0)):0;
 const desktopPointer=win.matchMedia('(hover: hover) and (pointer: fine)');
 const fallback=reason=>{ready=false;paint.removeAttribute('data-city-ready');canvas.dataset.cityState=reason;};
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;renderer?.pendingCapture?.(null);delete canvas.cityCapture;renderer=null;fallback('context-lost');},{signal});
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;failed=false;last=-Infinity;invalidate();},{signal});
 function draw(now,scene,animate,budget,force=false){
  if(lost||failed||!scene.width||!scene.height)return;
  if(!renderer){
   try{renderer=new CityRenderer(canvas,{prototype,tier});renderer.wire=params.get('cityWire')==='1';}
   catch(e){failed=true;fallback('fallback');console.warn('Workshop 3D unavailable',e);return;}
  }
  const delta=lastBudget===null?0:Math.min(.2,(now-lastBudget)/1000);lastBudget=now;
  try{
   if(animate&&forced===null){
    slow=budget>23?slow+delta:0;fast=budget<18&&!scene.scrolling?fast+delta:0;
    if(slow>1.1&&tier>0&&!scene.scrolling){tier--;slow=fast=0;renderer.setTier(tier);force=true;}
    else if(fast>12&&tier<2){tier++;slow=fast=0;renderer.setTier(tier);force=true;}
   }
   const interval=Math.max(TIERS[tier].interval,scene.scrolling?100:0,budget>55?125:0);
   if(!force&&now-last<interval)return;
   const desktop=desktopPointer.matches&&scene.width>=1000&&scene.width/scene.height>=1.15;
   if(renderer.render({...scene,dpr:win.devicePixelRatio||1,desktop,phaseOffset})){
    last=now;canvas.dataset.cityState=animate?'running':'still';
    if(!ready){ready=true;paint.setAttribute('data-city-ready','');}
   }
  }catch(e){renderer.dispose();renderer=null;failed=true;fallback('fallback');console.warn('Workshop city draw failed',e);}
 }
 function stop(){lastBudget=null;slow=fast=0;if(ready)canvas.dataset.cityState='still';}
 function dispose(){life.abort();renderer?.dispose();renderer=null;fallback('disposed');}
 return {draw,stop,dispose};
}
