import {buildCity,camera,viewProjection} from './digital-workshop-city-geometry.mjs';
import {trainMesh,shuttleMesh,rotorMesh,trafficAt,modelMatrix} from './digital-workshop-city-traffic.mjs';
const VERT="precision highp float;attribute vec3 aPosition,aNormal,aColor;attribute float aMaterial;uniform mat4 uVP,uModel;varying vec3 vWorld,vNormal,vColor;varying float vMat;void main(){vec4 p=uModel*vec4(aPosition,1.);vWorld=p.xyz;vNormal=mat3(uModel)*aNormal;vColor=aColor;vMat=aMaterial;gl_Position=uVP*p;}",FRAG="precision highp float;\nvarying vec3 vWorld,vNormal,vColor;varying float vMat;\nuniform vec3 uEye;uniform float uTime,uChapter,uWire;\nfloat hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nvoid main(){\n vec3 n=normalize(vNormal),p=vWorld;\n float diffuse=max(0.,dot(n,normalize(vec3(-.6,.9,.45))));\n float rim=pow(1.-abs(dot(n,normalize(uEye-p))),2.);\n vec3 col=vColor*(.80+diffuse*.72)+vec3(.025,.03,.055)*rim;\n if(vMat>.5&&vMat<1.5&&abs(n.y)<.65){\n  float u=abs(n.z)>.65?p.x:p.z;\n  float spacing=2.35+floor(mod(abs(p.x+p.z)*.035,3.))*.32;\n  vec2 grid=vec2(u/spacing,p.y/3.6),cell=floor(grid),f=fract(grid);\n  float h=hash(cell+floor(vec2(p.z,p.x)*.035));\n  float win=step(.19,f.x)*step(f.x,.79)*step(.24,f.y)*step(f.y,.73);\n  float flick=.92+.08*sin(uTime*.31+h*31.);\n  vec3 amber=vec3(.93,.68,.38),ice=vec3(.19,.69,.84),violet=vec3(.68,.38,.87);\n  vec3 lamp=mix(amber,mix(ice,violet,clamp((uChapter-1.)*.5,0.,1.)),step(.55,h));\n  col=mix(col*.72,col*.88,step(.07,f.x)*step(f.x,.95));\n  col+=win*step(.33,h)*lamp*(.38+.46*h)*flick;\n  col+=vec3(.035,.04,.065)*(1.-step(.09,f.y));\n }\n if(vMat>1.5)col=vColor*(.96+.08*sin(uTime*.63+p.y*.06+p.z*.015));\n float fog=1.-exp(-length(uEye-p)*.0028);\n col=mix(col,mix(vec3(.085,.105,.19),vec3(.16,.09,.19),clamp(uChapter/3.,0.,1.)),min(.92,fog));\n if(uWire>.5)col=mix(col,vec3(.40,.83,.92),.7);\n gl_FragColor=vec4(clamp(col,0.,1.),1.);\n}",SKYV="attribute vec2 aPosition;varying mediump vec2 vUV;void main(){vUV=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}",SKYF="precision mediump float;varying mediump vec2 vUV;uniform float uTime,uChapter,uAspect;\nfloat hash(vec2 p){return fract(sin(dot(p,vec2(27.17,83.19)))*15731.743);}\nvoid main(){\n vec2 uv=vUV;float c=clamp(uChapter/3.,0.,1.);\n vec3 horizon=mix(vec3(.17,.19,.30),vec3(.25,.13,.26),c);\n vec3 col=mix(horizon,vec3(.035,.043,.09),smoothstep(.05,1.,uv.y));\n float cloud=sin(uv.x*8.+uv.y*13.+uTime*.008)+sin(uv.x*14.-uv.y*23.)*.45;\n col+=vec3(.06,.045,.09)*smoothstep(.56,.9,cloud)*smoothstep(.25,.68,uv.y)*(1.-smoothstep(.7,1.,uv.y));\n float r=length(vec2((uv.x-.74)*uAspect,uv.y-.82));\n col+=vec3(.16,.13,.10)*exp(-r*8.);\n col=mix(col,vec3(.64,.57,.49),.22*(1.-smoothstep(.043,.047,r)));\n col+=vec3(.16,.19,.25)*step(.997,hash(floor(uv*vec2(310.,180.))))*step(.7,uv.y);\n gl_FragColor=vec4(col,1.);\n}";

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
 {name:'low',scale:.48,cap:640,pixels:300000,interval:64},
 {name:'balanced',scale:.66,cap:1000,pixels:650000,interval:43},
 {name:'high',scale:.83,cap:1440,pixels:1100000,interval:34}
];
export function bufferSize(w,h,dpr,tier){
 const q=TIERS[tier],scale=Math.min(q.scale*Math.min(1.5,dpr||1),q.cap/Math.max(w,h),Math.sqrt(q.pixels/(w*h)));
 return [Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale))];
}
export class CityRenderer{
 constructor(canvas,{prototype='hybrid',tier=1}={}){
  this.canvas=canvas;this.prototype=prototype;this.tier=tier;this.buffers=[];this.programs=[];this.frames=0;this.wire=false;
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:true,stencil:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
  if(!gl)throw Error('WebGL unavailable');this.gl=gl;
  const started=performance.now();
  try{
   const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;
   this.mesh=program(gl,precision?VERT:VERT.replace('highp','mediump'),precision?FRAG:FRAG.replace('highp','mediump'));this.programs.push(this.mesh);
   this.sky=program(gl,SKYV,SKYF);this.programs.push(this.sky);
   this.attr=['aPosition','aNormal','aColor','aMaterial'].map(s=>gl.getAttribLocation(this.mesh,s));
   this.u=Object.fromEntries(['uVP','uModel','uEye','uTime','uChapter','uWire'].map(s=>[s,gl.getUniformLocation(this.mesh,s)]));
   this.su=Object.fromEntries(['uTime','uChapter','uAspect'].map(s=>[s,gl.getUniformLocation(this.sky,s)]));
   this.sa=gl.getAttribLocation(this.sky,'aPosition');
   this.skyBuffer=gl.createBuffer();this.buffers.push(this.skyBuffer);gl.bindBuffer(gl.ARRAY_BUFFER,this.skyBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
   this.static=this.upload(buildCity(tier,prototype));
   this.models={train:this.upload(trainMesh()),shuttle:this.upload(shuttleMesh()),liner:this.upload(shuttleMesh(true)),rotor:this.upload(rotorMesh())};
   this.initMs=performance.now()-started;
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
 render({width,height,dpr=1,chapter=0,px=0,py=0,time=0}){
  const gl=this.gl;if(gl.isContextLost())return false;
  const [w,h]=bufferSize(width,height,dpr,this.tier);
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
  const aspect=width/height,cam=camera(aspect,chapter,px,py),vp=viewProjection(cam,aspect);
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);gl.useProgram(this.sky);gl.bindBuffer(gl.ARRAY_BUFFER,this.skyBuffer);
  gl.enableVertexAttribArray(this.sa);gl.vertexAttribPointer(this.sa,2,gl.FLOAT,false,0,0);
  gl.uniform1f(this.su.uTime,time);gl.uniform1f(this.su.uChapter,chapter);gl.uniform1f(this.su.uAspect,aspect);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.disableVertexAttribArray(this.sa);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
  gl.useProgram(this.mesh);gl.uniformMatrix4fv(this.u.uVP,false,vp);gl.uniform3fv(this.u.uEye,cam.eye);gl.uniform1f(this.u.uTime,time);gl.uniform1f(this.u.uChapter,chapter);gl.uniform1f(this.u.uWire,this.wire?1:0);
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
  }
  for(const a of this.attr)gl.disableVertexAttribArray(a);
  this.canvas.cityDiagnostics={frames:++this.frames,tier:TIERS[this.tier].name,width:w,height:h,triangles,drawCalls:calls,
   staticTriangles:this.static.count/3,bufferBytes:this.static.bytes+Object.values(this.models).reduce((n,v)=>n+v.bytes,0),
   time,chapter,eye:cam.eye,depthTest:gl.isEnabled(gl.DEPTH_TEST),traffic:traffic.map(v=>({mesh:v.mesh,p:v.p,dir:v.dir})),initMs:this.initMs,prototype:this.prototype,wire:this.wire};
  return true;
 }
 dispose(){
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
 const fallback=reason=>{ready=false;paint.removeAttribute('data-city-ready');canvas.dataset.cityState=reason;};
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;renderer=null;fallback('context-lost');},{signal});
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
    slow=budget>32?slow+delta:0;fast=budget<20?fast+delta:0;
    if(slow>1.4&&tier>0){tier--;slow=fast=0;renderer.setTier(tier);force=true;}
    else if(fast>7&&tier<2){tier++;slow=fast=0;renderer.setTier(tier);force=true;}
   }
   if(!force&&now-last<TIERS[tier].interval)return;
   if(renderer.render({...scene,dpr:win.devicePixelRatio||1})){
    last=now;canvas.dataset.cityState=animate?'running':'still';
    if(!ready){ready=true;paint.setAttribute('data-city-ready','');}
   }
  }catch(e){renderer.dispose();renderer=null;failed=true;fallback('fallback');console.warn('Workshop city draw failed',e);}
 }
 function stop(){lastBudget=null;slow=fast=0;if(ready)canvas.dataset.cityState='still';}
 function dispose(){life.abort();renderer?.dispose();renderer=null;fallback('disposed');}
 return {draw,stop,dispose};
}
