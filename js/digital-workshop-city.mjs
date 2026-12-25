import {buildCity,camera,viewProjection,unit,sub,cross} from './digital-workshop-city-geometry.mjs';
import {trainMesh,shuttleMesh,rotorMesh,innerRotorMesh,trafficAt,modelMatrix,groundCarMesh,groundTrafficAt} from './digital-workshop-city-traffic.mjs';
import {cityLighting,INITIAL_CITY_TIME} from './digital-workshop-city-lighting.mjs';
import {cityWeather,rainSeeds} from './digital-workshop-city-weather.mjs';
import {CityPipeline,CityGpuTimer,mirrorProjection,pipelineConfig} from './digital-workshop-city-pipeline.mjs';
import {SURFACE_GLSL,RAIN_VERTEX,RAIN_FRAGMENT} from './digital-workshop-city-surface.mjs';
const VERT="precision highp float;\nattribute vec3 aPosition,aNormal,aColor;attribute float aMaterial;\nuniform mat4 uVP,uModel;uniform vec3 uEye,uLightDir;\nvarying vec3 vWorld,vColor,vNormal;varying float vMat,vFog,vLight,vDistance;\nvoid main(){\n vec4 p=uModel*vec4(aPosition,1.);vWorld=p.xyz;vNormal=normalize(mat3(uModel)*aNormal);vColor=aColor;vMat=aMaterial;\n float d=length(uEye-p.xyz);vDistance=d;\n vFog=1.-1./(1.+d*.0022+d*d*.0000025);\n vLight=max(0.,dot(vNormal,uLightDir));\n gl_Position=uVP*p;\n}",FRAG="precision highp float;\nvarying vec3 vWorld,vColor,vNormal;varying float vMat,vFog,vLight,vDistance;\nuniform float uTime,uChapter,uWire,uDay,uNeon,uPixelAngle,uRain,uWet,uCloud,uReflect,uReflectionPass,uPost,uInterior,uTransit,uSigns,uStreet,uExterior,uDetail;\nuniform vec3 uFog,uAmbient,uKey,uEye,uLightDir,uCarA,uCarB,uCarDirA,uCarDirB;\nuniform vec2 uResolution;uniform sampler2D uReflection;\nfloat hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}\nfloat noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}\n__SURFACE__\nvoid main(){\n vec3 n=normalize(vNormal),p=vWorld;\n /* MIRROR_CLIP */\n vec3 V=normalize(uEye-p),H=normalize(V+uLightDir);\n float facing=max(dot(n,V),0.),fres=pow(1.-facing,5.);\n float contact=.52+.48*smoothstep(0.,17.,p.y);\n vec3 base=vColor*(uAmbient*(.58+.42*max(n.y,0.))*contact+uKey*vLight*.92*(1.-.63*uCloud))*1.35;\n float spec=uDetail>.4?pow(max(dot(n,H),0.),20.)*(.11+.18*uWet)*(1.-.65*uCloud):0.;\n vec3 col=base+uKey*spec;float emit=0.;\n if(vMat>.5&&vMat<1.5&&abs(n.y)<.65){\n  float type=floor((vMat-1.)*10.+.5);\n  vec3 tangent=normalize(cross(vec3(0.,1.,0.),n));\n  float u=dot(p,tangent),pitch=type<.5?2.6:type<1.5?4.2:type<2.5?2.:6.1,story=type<1.5?3.8:type<2.5?5.5:4.7;\n  vec2 grid=vec2(u/pitch,p.y/story),cell=floor(grid),f=fract(grid);\n  float h=hash(cell+floor(p.xz*.035));\n  float edge=type<.5?.15:type<1.5?.23:.27,roof=type<2.5?.82:.71;\n  vec2 footprint=vec2(vDistance*uPixelAngle/max(.22,facing));\n  float detail=facadeDetail(vec2(pitch,story),footprint)*uDetail;\n  vec2 aa=max(vec2(.013),footprint/vec2(pitch,story));\n  float frame=aaBox(f.x,edge-.045,1.-edge+.045,aa.x)*aaBox(f.y,.15,roof+.045,aa.y);\n  float win=aaBox(f.x,edge,1.-edge,aa.x)*aaBox(f.y,.21,roof,aa.y);\n  win=mix((1.-2.*edge)*(roof-.21),win,detail);\n  float seam=aaBox(f.y,.02,.055,aa.y)+aaBox(f.x,.01,.035,aa.x);\n  float roughness=type<.5?.18:type<1.5?.54:type<2.5?.35:.67;\n  float micro=uDetail>.4&&detail>.15?noise(vec2(u,p.y)*1.7):.5;\n  vec3 panel=base*(.83+micro*detail*.24)+vec3(.035,.045,.055)*(1.-roughness);\n  panel*=1.-min(.5,seam*.40);\n  panel=mix(panel,panel*.40,frame*.83);\n  float wall=1.,blinds=0.,furniture=0.;\n  if(uDetail>.4&&detail>.12){\n  vec2 room=vec2((f.x-edge)/(1.-2.*edge),(f.y-.21)/(roof-.21));\n  vec2 ray=vec2(dot(V,tangent),V.y)/max(.17,facing),back=room-ray*vec2(.24,.31);\n  wall=step(0.,back.x)*step(back.x,1.)*step(0.,back.y)*step(back.y,1.);\n  blinds=step(.73,h)*(.50+.50*aaBox(fract(room.y*7.),.18,.42,max(.04,aa.y*7.)));\n  furniture=step(.45,h)*aaBox(back.y,.04,.25,aa.y)*aaBox(back.x,.16,.74,aa.x);\n  }\n  float floorBias=.11*sin(cell.y*.63+floor(p.x*.018+p.z*.023));\n  float activity=uInterior+floorBias+(type<.5?.13*uDay:.06*(1.-uDay));\n  float awake=1.-smoothstep(activity-.12,activity+.12,h);\n  float warm=type<.5?.28:type<1.5?.73:type<2.5?.52:.30;\n  vec3 lamp=mix(vec3(1.,.72,.43),mix(vec3(.46,.82,1.),vec3(.72,.53,.96),clamp((uChapter-1.)*.42,0.,1.)*step(.86,h)),step(warm,h));\n  vec3 roomColor=lamp*awake*(.45+.63*uInterior+.27*(1.-uDay))*(.75+.25*wall)*(1.-detail*(.55*furniture+.47*blinds));\n  roomColor+=vec3(.027,.040,.055)*(1.-awake);\n  vec3 glass=mix(roomColor,vec3(.23,.38,.53)*(.24+.76*uDay),.14+.48*fres)+uKey*spec*(1.-roughness);\n  col=mix(panel,glass,win);emit=win*awake*(.16+.47*uNeon);\n  // Occupied street podiums cast a restrained colored bounce into their own cladding.\n  float arcade=exp(-abs(abs(p.x)-14.3)*.24)*exp(-abs(p.y-4.)*.25);\n  col+=mix(vec3(.07,.23,.29),vec3(.25,.09,.20),step(0.,p.x))*arcade*uSigns*.30;\n  if(type>1.5&&type<2.5)col*=1.-.22*aaBox(fract(f.y*5.),.02,.20,aa.y*5.)*detail*(1.-win);\n  if(type>2.5)col+=vec3(.10,.21,.30)*aaBox(f.x,.44,.49,aa.x)*(.4+.6*uNeon);\n }\n if(vMat>1.5&&vMat<4.5){\n  float level=vMat>3.5?.60+.65*uTransit:vMat>2.5?.40+.89*uExterior:abs(vMat-2.2)<.04?.38+uSigns:.40+.80*uTransit;\n  col=vColor*level+base*.18;\n  if(vMat>2.5&&vMat<3.5){float beat=fract((p.x*.8+p.y*.63+p.z*.18)*.014-uTime*.055);col*=.79+.21*smoothstep(.64,.84,beat);}\n  if(vMat>3.5)col*=.83+.17*smoothstep(.22,.65,fract(uTime*.48+p.z*.18));\n  if(abs(vMat-2.2)<.04){\n   vec2 signUV=vec2(abs(n.x)>.7?p.z:p.x,p.y);\n   float cell=fract(signUV.x*.42),row=fract(signUV.y*.7);\n   float glyph=aaBox(cell,.10,.18,.035)+aaBox(cell,.58,.70,.035)+aaBox(row,.18,.26,.035)*aaBox(cell,.20,.60,.035);\n   col*=.40+.60*clamp(glyph,0.,1.);emit=max(emit,.5);\n  }\n  emit=.35+.55*max(uExterior,uSigns);\n }\n if(vMat>5.5){\n  float grain=uDetail>.4?noise(p.xz*2.1):hash(floor(p.xz*1.4));\n  float wetPatch=uDetail>.4?noise(p.xz*.13):.5+.5*sin(p.x*.13+p.z*.17),puddle=smoothstep(.44,.69,wetPatch)*uWet;\n  vec2 cell=floor(p.xz*.75),local=fract(p.xz*.75)-vec2(hash(cell),hash(cell+7.));\n  float ph=fract(uTime*.72+hash(cell+3.)),ring=length(local)-ph*.83;\n  float wave=uDetail>.4?sin(ring*35.)*(1.-smoothstep(.012,.10,abs(ring)))*(1.-ph)*uRain:0.;\n  vec2 rip=local/max(.08,length(local))*wave*.003;\n  float asphalt=1.-step(6.05,vMat);\n  col=base*(.71+grain*.33)*(1.-.40*uWet-.18*puddle);\n  float lightSide=exp(-abs(abs(p.x)-9.2)*.23);\n  float lightAlong=.4+.6*pow(.5+.5*cos((p.z+56.)*6.28318/24.),5.);\n  col+=vec3(.30,.23,.16)*lightSide*lightAlong*uStreet;\n  // Approximate directional headlamp spill, using actual car positions and heading.\n  vec3 da=p-uCarA,db=p-uCarB;\n  float headA=max(0.,dot(normalize(da+vec3(.001)),uCarDirA)),headB=max(0.,dot(normalize(db+vec3(.001)),uCarDirB));\n  float spill=pow(headA,4.)*exp(-dot(da,da)*.013)+pow(headB,4.)*exp(-dot(db,db)*.013);\n  col+=vec3(.43,.53,.64)*spill*(.25+.75*uStreet);\n  vec2 uv=gl_FragCoord.xy/uResolution;\n  if(uReflect>.5&&n.y>.5){\n   vec2 d=vec2((grain-.5)*.004,(wetPatch-.5)*.014)*(1.-puddle)+rip;\n   vec3 ref=texture2D(uReflection,uv+d).rgb*.56;\n   ref+=(texture2D(uReflection,uv+d+vec2(0.,.006*(1.-puddle))).rgb+texture2D(uReflection,uv+d-vec2(0.,.006*(1.-puddle))).rgb)*.22;\n   float reflectivity=(.075+.925*pow(1.-max(V.y,0.),3.))*(.22+.78*uWet)*(.66+.34*puddle)*(.50+.50*asphalt);\n   col=mix(col,ref,clamp(reflectivity,0.,.86));\n  }else col+=vec3(.12,.18,.25)*fres*uWet*(.24+.76*wetPatch);\n  col+=uKey*spec*(.25+1.2*puddle);\n  if(vMat>6.05&&vMat<6.15)col*=.88+.12*aaBox(fract(p.x*.5),.025,.97,.03)*aaBox(fract(p.z*.5),.025,.97,.03);\n }\n float mist=1.-exp(-vDistance*(.0005+.0026*uRain+.0008*uCloud)*(.35+.65*exp(-max(p.y,0.)*.025)));\n float fog=clamp(vFog*.78+mist*.38,0.,.92);\n if(vMat>4.5&&vMat<5.5){col=vColor*(uAmbient+uKey*vLight*.74)*(.82+.18*uDay);fog=min(.95,fog+.08);}\n col=mix(col,uFog,fog);emit*=1.-fog;\n if(uWire>.5){col=mix(col,vec3(.40,.83,.92),.7);emit=0.;}\n if(uPost<.5)col=finishColor(col);\n gl_FragColor=vec4(max(col,vec3(0.)),clamp(emit,0.,1.));\n}".replace('__SURFACE__',SURFACE_GLSL),SKYV="attribute vec2 aPosition;varying mediump vec2 vUV;void main(){vUV=aPosition;gl_Position=vec4(aPosition,1.,1.);}",SKYF="precision mediump float;varying mediump vec2 vUV;\nuniform float uTime,uDay,uSunVisible,uMoonVisible,uAspect,uTanFov,uWeatherCloud,uWeatherRain,uPost;\nuniform vec3 uHorizon,uZenith,uCloud,uDisk,uSun,uMoon,uRight,uUp,uForward;\nfloat hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}\nvoid main(){\n vec3 ray=normalize(uForward+uRight*vUV.x*uAspect*uTanFov+uUp*vUV.y*uTanFov);\n float alt=max(ray.y,0.),fade=smoothstep(0.,.64,alt);\n vec3 col=mix(uHorizon,uZenith,fade);\n float s=clamp(dot(ray,uSun),0.,1.),m=clamp(dot(ray,uMoon),0.,1.);\n col+=uDisk*pow(s,22.)*uSunVisible*.17;\n col=mix(col,uDisk,smoothstep(.9986,.9994,s)*uSunVisible);\n col+=vec3(.18,.24,.37)*pow(m,27.)*uMoonVisible;\n col=mix(col,vec3(.83,.88,.98),smoothstep(.9989,.99955,m)*uMoonVisible);\n vec2 q=vec2(ray.x/max(.2,abs(ray.z)),alt);\n float wind=uTime*.0035;\n float wisps=sin(q.x*11.+q.y*30.+wind)+.50*sin(q.x*23.-q.y*48.+wind*.7)+.25*sin(q.x*49.+q.y*70.);\n float cover=smoothstep(.63-uWeatherCloud*.72,1.25-uWeatherCloud*.35,wisps)*smoothstep(.015,.13,alt)*(1.-smoothstep(.45,.72,alt));\n col=mix(col,uCloud,cover*(.16+.22*uDay+.34*uWeatherCloud));\n vec2 cell=floor(vec2(ray.x,ray.y)*vec2(340.,240.));\n float stars=step(.996,hash(cell))*smoothstep(.12,.43,alt)*(1.-uDay)*(1.-cover)*(1.-uWeatherCloud);\n col+=vec3(.27,.32,.44)*stars;\n col=mix(col,vec3(dot(col,vec3(.25,.60,.15)))*vec3(.78,.87,1.),uWeatherCloud*.36);col*=1.-uWeatherRain*.28;\n if(uPost<.5)col=clamp(col*(1.+col*.20)/(1.+col*.65),0.,1.);\n gl_FragColor=vec4(max(col,vec3(0.)),0.);\n}";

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
   this.u=Object.fromEntries(['uVP','uModel','uEye','uTime','uChapter','uWire','uDay','uNeon','uPixelAngle','uFog','uAmbient','uKey','uLightDir','uRain','uWet','uCloud','uReflect','uReflectionPass','uPost','uResolution','uReflection','uInterior','uTransit','uSigns','uStreet','uExterior','uCarA','uCarB','uCarDirA','uCarDirB','uDetail'].map(s=>[s,gl.getUniformLocation(this.mesh,s)]));
   // Separate reflected shader so the normal scene does not contain discard;
   // opaque fragments can benefit from early depth testing.
   this.reflectionMesh=null;this.reflectAttr=null;this.reflectU=null;
   try{
    const rv=precision?VERT:VERT.replace('highp','mediump'),rf=FRAG.replace('/* MIRROR_CLIP */','if(p.y<.03||vMat>5.5)discard;');
    this.reflectionMesh=program(gl,rv,precision?rf:rf.replace('highp','mediump'));this.programs.push(this.reflectionMesh);
    this.reflectAttr=['aPosition','aNormal','aColor','aMaterial'].map(s=>gl.getAttribLocation(this.reflectionMesh,s));
    this.reflectU=Object.fromEntries(Object.keys(this.u).map(s=>[s,gl.getUniformLocation(this.reflectionMesh,s)]));
   }catch(error){console.warn('Workshop reflection shader unavailable',error);}
   this.su=Object.fromEntries(['uTime','uDay','uSunVisible','uMoonVisible','uAspect','uTanFov','uHorizon','uZenith','uCloud','uDisk','uSun','uMoon','uRight','uUp','uForward','uWeatherCloud','uWeatherRain','uPost'].map(s=>[s,gl.getUniformLocation(this.sky,s)]));
   this.sa=gl.getAttribLocation(this.sky,'aPosition');
   this.skyBuffer=gl.createBuffer();this.buffers.push(this.skyBuffer);gl.bindBuffer(gl.ARRAY_BUFFER,this.skyBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
   // Stable buffer layouts can be recorded once; WebGL 1 drivers without the
   // extension still use the same interleaved mesh and draw order.
   this.vao=gl.getExtension('OES_vertex_array_object');
   this.meshLayouts=new Map();
   this.static=this.upload(buildCity(tier,prototype));
   this.models={train:this.upload(trainMesh()),shuttle:this.upload(shuttleMesh()),liner:this.upload(shuttleMesh(true)),rotor:this.upload(rotorMesh()),innerRotor:this.upload(innerRotorMesh()),car:this.upload(groundCarMesh())};
   this.pipeline=null;
   try{this.pipeline=new CityPipeline(gl,program);}catch(error){console.warn('Workshop optional post pipeline unavailable',error);}
   this.timer=new CityGpuTimer(gl);
   this.rain=program(gl,RAIN_VERTEX,RAIN_FRAGMENT);this.programs.push(this.rain);
   this.ra=gl.getAttribLocation(this.rain,'aSeed');this.ru=Object.fromEntries(['uVP','uTime','uIntensity','uEye','uTint'].map(s=>[s,gl.getUniformLocation(this.rain,s)]));
   this.rainBuffer=gl.createBuffer();this.buffers.push(this.rainBuffer);gl.bindBuffer(gl.ARRAY_BUFFER,this.rainBuffer);gl.bufferData(gl.ARRAY_BUFFER,rainSeeds(),gl.STATIC_DRAW);
   this.initMs=performance.now()-started;
   // Evidence readback occurs only on explicit localhost requests, in the drawing turn.
   if(/^(127\.0\.0\.1|localhost)$/.test(canvas.ownerDocument?.location?.hostname||''))canvas.cityCapture=()=>new Promise(resolve=>{this.pendingCapture?.(null);this.pendingCapture=resolve;});
  }catch(e){this.dispose();throw e;}
 }
 upload(data){
  const gl=this.gl,b=gl.createBuffer();this.buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  return {b,count:data.length/10,bytes:data.byteLength};
 }
 bindMesh(mesh,attributes){
  const gl=this.gl;
  if(this.vao){
   let byProgram=this.meshLayouts.get(mesh.b);
   if(!byProgram){byProgram=new Map();this.meshLayouts.set(mesh.b,byProgram);}
   if(byProgram.has(attributes)){
    const cached=byProgram.get(attributes);
    this.vao.bindVertexArrayOES(cached);
    if(cached)return;
   }else{
    const vao=this.vao.createVertexArrayOES();
    byProgram.set(attributes,vao);this.vao.bindVertexArrayOES(vao);
   }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.b);
  for(let i=0;i<attributes.length;i++){
   const a=attributes[i];if(a<0)continue;
   gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===3?1:3,gl.FLOAT,false,40,i*12);
  }
 }
 releaseLayouts(buffer){
  const byProgram=this.meshLayouts?.get(buffer);
  if(!byProgram)return;
  for(const vao of byProgram.values())if(vao)this.vao.deleteVertexArrayOES(vao);
  this.meshLayouts.delete(buffer);
 }
 setTier(tier){
  if(tier===this.tier)return;const old=this.static;
  this.static=this.upload(buildCity(tier,this.prototype));this.tier=tier;
  this.releaseLayouts(old.b);this.gl.deleteBuffer(old.b);this.buffers=this.buffers.filter(b=>b!==old.b);
  this.clearWire();
 }
 clearWire(){if(this.wireBatch){this.releaseLayouts(this.wireBatch.b);this.gl.deleteBuffer(this.wireBatch.b);this.buffers=this.buffers.filter(b=>b!==this.wireBatch.b);this.wireBatch=null;}}
 wireGeometry(){
  if(this.wireBatch)return this.wireBatch;
  const src=buildCity(this.tier,this.prototype),lines=new Float32Array(src.length*2);
  for(let i=0,o=0;i<src.length;i+=30)for(const j of [0,10,10,20,20,0]){lines.set(src.subarray(i+j,i+j+10),o);o+=10;}
  return this.wireBatch=this.upload(lines);
 }
 render({width,height,dpr=1,chapter=0,px=0,py=0,time=INITIAL_CITY_TIME,desktop=width>=1000&&width/height>=1.15,phaseOffset=0,weatherOffset=0,pipelineMode='auto'}){
  const gl=this.gl;if(gl.isContextLost())return false;
  const [w,h]=bufferSize(width,height,dpr,this.tier,desktop);
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
  const aspect=width/height,cam=camera(aspect,chapter,px,py),vp=viewProjection(cam,aspect);
  const light=cityLighting(time+phaseOffset),weather=cityWeather(time+weatherOffset),forward=unit(sub(cam.target,cam.eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
  const config=pipelineConfig(this.tier,desktop);
  if(!this.reflectionMesh)config.reflection=0;
  if(pipelineMode==='direct'||this.wire){config.post=false;config.reflection=0;}
  if(pipelineMode==='post'){config.reflection=0;}
  const targets=this.pipeline?.prepare(w,h,config,weather.wetness)||{};
  const {reflection,scene,glow}=targets;
  const ground=groundTrafficAt(time,this.tier),traffic=[...trafficAt(time,this.tier),...ground];
  // Reflections reuse the exact same vehicle poses as the main camera.
  const trafficTransforms=traffic.map(v=>modelMatrix(v.p,v.dir));
  this.timer?.begin();
  const haze=light.fog.map((v,i)=>v*(1-weather.cloud*.13)+[.11,.15,.22][i]*weather.cloud*.13);
  let calls=0,triangles=0,rainLines=0,meshAttr=this.attr,meshU=this.u,boundMesh=null;
  const draw=(mesh,model=ID,mode=gl.TRIANGLES)=>{
   if(boundMesh!==mesh){this.bindMesh(mesh,meshAttr);boundMesh=mesh;}
   gl.uniformMatrix4fv(meshU.uModel,false,model);gl.drawArrays(mode,0,mesh.count);
   calls++;if(mode===gl.TRIANGLES)triangles+=mesh.count/3;
  };
  const pass=(target,mirrored)=>{
   const pw=target?.w||w,ph=target?.h||h,passVP=mirrored?mirrorProjection(vp):vp,eye=mirrored?[cam.eye[0],-cam.eye[1],cam.eye[2]]:cam.eye;
   gl.bindFramebuffer(gl.FRAMEBUFFER,target?.fbo||null);gl.viewport(0,0,pw,ph);
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
   boundMesh=null;
   meshAttr=mirrored?this.reflectAttr:this.attr;meshU=mirrored?this.reflectU:this.u;
   gl.useProgram(mirrored?this.reflectionMesh:this.mesh);gl.uniformMatrix4fv(meshU.uVP,false,passVP);gl.uniform3fv(meshU.uEye,eye);
   const scalars={uTime:time,uChapter:chapter,uWire:this.wire?1:0,uDay:light.day,uNeon:light.neon,uPixelAngle:2*Math.tan(cam.fov*Math.PI/360)/ph,uRain:weather.rain,uWet:weather.wetness,uCloud:weather.cloud,uReflect:reflection&&!mirrored?1:0,uReflectionPass:mirrored?1:0,uPost:target?1:0,uInterior:light.interior,uTransit:light.transit,uSigns:light.signage,uStreet:light.street,uExterior:light.exterior,uDetail:mirrored?0:[0,.58,1][this.tier]};
   for(const [key,value] of Object.entries(scalars))gl.uniform1f(meshU[key],value);
   for(const [key,value] of Object.entries({uFog:haze,uAmbient:light.ambient,uKey:light.key,uLightDir:light.direction,uCarA:ground[0].p,uCarB:ground[1].p,uCarDirA:ground[0].dir,uCarDirB:ground[1].dir}))gl.uniform3fv(meshU[key],value);
   gl.uniform2f(meshU.uResolution,pw,ph);gl.activeTexture(gl.TEXTURE0);
   // Never sample the same texture that is attached to the active framebuffer.
   gl.bindTexture(gl.TEXTURE_2D,reflection&&!mirrored?reflection.tex:this.pipeline?.black||null);
   gl.uniform1i(meshU.uReflection,0);
   if(this.wire)draw(this.wireGeometry(),ID,gl.LINES);else draw(this.static);
   for(let i=0;i<traffic.length;i++)draw(this.models[traffic[i].mesh],trafficTransforms[i]);
   if(this.prototype!=='metropolis'){
    const a=time*.042,c=Math.cos(a),s=Math.sin(a);
    draw(this.models.rotor,new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,9,108,-124.3,1]));
    if(this.tier>0){const a2=-time*.026,c2=Math.cos(a2),s2=Math.sin(a2);draw(this.models.innerRotor,new Float32Array([c2,s2,0,0,-s2,c2,0,0,0,0,1,0,9,108,-123,1]));}
   }
   // Use the default layout for the sky, rain and post-processing. This
   // also leaves its attribute arrays clean on the no-VAO fallback path.
   this.vao?.bindVertexArrayOES(null);
   for(const a of meshAttr)if(a>=0)gl.disableVertexAttribArray(a);
   gl.bindTexture(gl.TEXTURE_2D,null);
   gl.depthMask(false);gl.useProgram(this.sky);gl.bindBuffer(gl.ARRAY_BUFFER,this.skyBuffer);
   gl.enableVertexAttribArray(this.sa);gl.vertexAttribPointer(this.sa,2,gl.FLOAT,false,0,0);
   for(const [key,value] of Object.entries({uTime:time,uDay:light.day,uSunVisible:light.sunVisible,uMoonVisible:light.moonVisible,uAspect:aspect,uTanFov:Math.tan(cam.fov*Math.PI/360),uWeatherCloud:weather.cloud,uWeatherRain:weather.rain,uPost:target?1:0}))gl.uniform1f(this.su[key],value);
   const flip=v=>mirrored?[v[0],-v[1],v[2]]:v;
   for(const [key,value] of Object.entries({uHorizon:light.horizon,uZenith:light.zenith,uCloud:light.cloud,uDisk:light.disk,uSun:light.sun,uMoon:light.moon,uRight:flip(right),uUp:flip(up),uForward:flip(forward)}))gl.uniform3fv(this.su[key],value);
   gl.drawArrays(gl.TRIANGLES,0,3);calls++;triangles++;gl.disableVertexAttribArray(this.sa);
   if(!mirrored&&weather.rain>.02&&!this.wire){
    gl.useProgram(this.rain);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.rainBuffer);gl.enableVertexAttribArray(this.ra);gl.vertexAttribPointer(this.ra,4,gl.FLOAT,false,0,0);
    gl.uniformMatrix4fv(this.ru.uVP,false,vp);gl.uniform1f(this.ru.uTime,time);gl.uniform1f(this.ru.uIntensity,weather.rain);gl.uniform3fv(this.ru.uEye,cam.eye);
    gl.uniform3fv(this.ru.uTint,light.day>.6?[.61,.70,.79]:[.39,.61,.77]);
    rainLines=Math.round([380,950,1800][this.tier]*weather.rain);
    gl.drawArrays(gl.LINES,0,rainLines*2);calls++;gl.disableVertexAttribArray(this.ra);gl.disable(gl.BLEND);
   }
   gl.depthMask(true);
  };
  if(reflection)pass(reflection,true);
  pass(scene,false);
  if(scene){const n=this.pipeline.present(scene,glow,this.skyBuffer,config.bloom);calls+=n;triangles+=n;}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  this.timer?.end();
  this.canvas.cityDiagnostics={frames:++this.frames,tier:TIERS[this.tier].name,width:w,height:h,triangles,drawCalls:calls,
   staticTriangles:this.static.count/3,bufferBytes:this.static.bytes+Object.values(this.models).reduce((n,v)=>n+v.bytes,0),
   gpuMs:this.timer?.last??null,targetBytes:this.pipeline?.bytes||0,reflection:reflection?{width:reflection.w,height:reflection.h}:null,hdr:!!scene?.hdr,post:!!scene,rainLines,weather,
   time,chapter,cycleTime:light.seconds,phase:light.phase,daylight:light.day,neon:light.neon,desktop,eye:cam.eye,depthTest:true,traffic:traffic.map(v=>({mesh:v.mesh,p:v.p,dir:v.dir})),initMs:this.initMs,prototype:this.prototype,wire:this.wire};
  if(this.pendingCapture){const done=this.pendingCapture;this.pendingCapture=null;done(this.canvas.toDataURL('image/png'));}
  return true;
 }
 dispose(){
  this.pendingCapture?.(null);this.pendingCapture=null;delete this.canvas.cityCapture;
  this.timer?.dispose();this.timer=null;
  this.pipeline?.dispose();this.pipeline=null;
  for(const b of this.buffers){this.releaseLayouts(b);this.gl.deleteBuffer(b);}
  for(const p of this.programs)this.gl.deleteProgram(p);
  this.buffers=[];this.programs=[];
 }
}
// The city clock begins only when its first complete frame has been presented.
// Module loading, shader compilation, paused and offscreen intervals do not
// contribute to the first pose or to elapsed active-viewing time.
export function createCityClock(initial=INITIAL_CITY_TIME){
 let time=initial,last=null,started=false;
 return {
  sample(now,animate){
   if(started&&animate&&last!==null)time+=Math.min(.5,Math.max(0,(now-last)/1000));
   last=started&&animate?Math.max(last??now,now):null;
   return time;
  },
  presented(now,animate){if(!started){started=true;last=animate?now:null;}},
  stop(){last=null;}
 };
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
 const clock=createCityClock();
 const phaseOffset=local&&params.has('cityPhase')?Math.max(0,Math.min(119.99,Number(params.get('cityPhase'))||0)):0;
 const weatherOffset=local&&params.has('cityWeather')?Math.max(0,Math.min(173.99,Number(params.get('cityWeather'))||0)):0;
 const pipelineMode=local&&['direct','post','auto'].includes(params.get('cityPipeline'))?params.get('cityPipeline'):'auto';
 const desktopPointer=win.matchMedia('(hover: hover) and (pointer: fine)');
 const fallback=reason=>{ready=false;paint.removeAttribute('data-city-ready');canvas.dataset.cityState=reason;};
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;clock.stop();renderer?.pendingCapture?.(null);delete canvas.cityCapture;renderer=null;fallback('context-lost');},{signal});
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;failed=false;last=-Infinity;invalidate();},{signal});
 function draw(now,scene,animate,budget,force=false){
  if(lost||failed||!scene.width||!scene.height)return;
  const time=clock.sample(now,animate);
  if(!renderer){
   try{renderer=new CityRenderer(canvas,{prototype,tier});renderer.wire=params.get('cityWire')==='1';}
   catch(e){failed=true;fallback('fallback');console.warn('Workshop 3D unavailable',e);return;}
  }
  const delta=lastBudget===null?0:Math.min(.2,(now-lastBudget)/1000);lastBudget=now;
  try{
   if(animate&&forced===null){
    slow=budget>23?slow+delta:0;fast=budget<18&&!scene.scrolling?fast+delta:0;
    if(slow>(budget>55?.4:1.1)&&tier>0&&!scene.scrolling){tier--;slow=fast=0;renderer.setTier(tier);force=true;}
    else if(fast>12&&tier<2){tier++;slow=fast=0;renderer.setTier(tier);force=true;}
   }
   const interval=Math.max(TIERS[tier].interval,scene.scrolling?100:0,budget>55?125:0);
   if(!force&&now-last<interval)return;
   const desktop=desktopPointer.matches&&scene.width>=1000&&scene.width/scene.height>=1.15;
   if(renderer.render({...scene,time,dpr:win.devicePixelRatio||1,desktop,phaseOffset,weatherOffset,pipelineMode})){
    last=now;canvas.dataset.cityState=animate?'running':'still';
    if(!ready){
     // Publish readiness only after both geometry/sky passes and post-composite.
     clock.presented(win.performance.now(),animate);
     ready=true;paint.setAttribute('data-city-ready','');
    }
   }
  }catch(e){renderer.dispose();renderer=null;failed=true;fallback('fallback');console.warn('Workshop city draw failed',e);}
 }
 function stop(){clock.stop();lastBudget=null;slow=fast=0;if(ready)canvas.dataset.cityState='still';}
 function dispose(){life.abort();renderer?.dispose();renderer=null;fallback('disposed');}
 return {draw,stop,dispose};
}
