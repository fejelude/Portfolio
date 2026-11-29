// Verification-only engine experiments. Never imported by index.html or production modules.
import {buildCity,camera,viewProjection} from '../js/digital-workshop-city-geometry.mjs';
import {cityLighting} from '../js/digital-workshop-city-lighting.mjs';

function attachCanvas(){
 const paint=document.querySelector('.dw-city-paint'),old=paint.querySelector('.dw-city-canvas');
 const rect=paint.getBoundingClientRect(),canvas=document.createElement('canvas');
 old.style.visibility='hidden';canvas.className='dw-city-canvas';canvas.style.opacity='1';
 const scale=Math.min(1,Math.sqrt(650000/(rect.width*rect.height)));
 canvas.width=Math.max(1,Math.round(rect.width*scale));canvas.height=Math.max(1,Math.round(rect.height*scale));
 paint.append(canvas);return {canvas,old,rect};
}
function phaseCamera(canvas){const aspect=canvas.width/canvas.height;return {cam:camera(aspect,1.5),aspect};}
function elapsed(samples){const sorted=samples.slice().sort((a,b)=>a-b);return {samples:sorted.length,median:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)]};}
async function measure(draw,frames=24){
 const samples=[];let last=performance.now();
 for(let i=0;i<frames;i++){await new Promise(resolve=>requestAnimationFrame(resolve));draw(i);const n=performance.now();if(i>1)samples.push(n-last);last=n;}
 return elapsed(samples);
}
// B: real Three.js WebGL2 physically based scene. Groups use the same original
// geometry, camera and time-of-day data; procedural emissive window mask is original.
export async function threePrototype(){
 const started=performance.now(),T=await import('/node_modules/three/build/three.module.js');
 const {canvas,old}=attachCanvas(),{cam,aspect}=phaseCamera(canvas),light=cityLighting(90);
 let renderer,scene,geometry,materials=[];
 try{
  renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'low-power'});
  renderer.setSize(canvas.width,canvas.height,false);renderer.setPixelRatio(1);
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
  scene=new T.Scene();scene.background=new T.Color(...light.horizon);scene.fog=new T.FogExp2(new T.Color(...light.fog),.0027);
  const c=new T.PerspectiveCamera(cam.fov,aspect,cam.near,cam.far);
  c.position.fromArray(cam.eye);c.lookAt(...cam.target);
  const source=buildCity(1),buckets=new Map();
  for(let i=0;i<source.length;i+=30){const key=source[i+9].toFixed(1);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(i);}
  const pos=[],norm=[],color=[],groups=[];
  for(const [key,indices] of buckets){
   const begin=pos.length/3,m=Number(key);
   for(const i of indices)for(let j=i;j<i+30;j+=10){pos.push(...source.subarray(j,j+3));norm.push(...source.subarray(j+3,j+6));color.push(...source.subarray(j+6,j+9));}
   const isWindow=m>.5&&m<1.5,isEmissive=m>1.5&&m<4.5;
   const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:m>=6?.21:isWindow?.35:.63,metalness:m>=6?.18:isWindow?.42:.18,emissive:new T.Color(isEmissive?0x75aac9:0),emissiveIntensity:isEmissive?1.1:0});
   if(isWindow){
    mat.onBeforeCompile=shader=>{
     shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCity;varying vec3 vCityNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCity=position;vCityNormal=normal;');
     shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCity;varying vec3 vCityNormal;').replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      if(abs(vCityNormal.y)<.65){
       vec2 q=vec2(abs(vCityNormal.z)>.65?vCity.x:vCity.z,vCity.y)/vec2(3.2,4.);
       vec2 f=fract(q);float h=fract(sin(dot(floor(q),vec2(12.9898,78.233)))*43758.5453);
       float win=smoothstep(.16,.23,f.x)*(1.-smoothstep(.77,.84,f.x))*smoothstep(.19,.25,f.y)*(1.-smoothstep(.71,.78,f.y));
       totalEmissiveRadiance+=win*step(.28,h)*mix(vec3(1.,.51,.19),vec3(.22,.65,1.),step(.52,h))*.75;
      }`);
    };mat.customProgramCacheKey=()=>'city-window-prototype';
   }
   groups.push([begin,pos.length/3-begin,materials.length]);materials.push(mat);
  }
  geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(norm,3));geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
  for(const group of groups)geometry.addGroup(...group);
  scene.add(new T.Mesh(geometry,materials));
  scene.add(new T.HemisphereLight(0x8fa7e2,0x3c2633,1.4));
  const sun=new T.DirectionalLight(0x7b9bff,1.9);sun.position.set(...light.direction.map(v=>v*100));scene.add(sun);
  for(const s of [-1,1]){const lamp=new T.PointLight(s<0?0x5bcaff:0xff9b6c,130,35,1.5);lamp.position.set(s*13,7,32);scene.add(lamp);}
  const initMs=performance.now()-started;
  const timing=await measure(()=>renderer.render(scene,c));
  renderer.render(scene,c);
  return {engine:'Three.js WebGL2',initMs,width:canvas.width,height:canvas.height,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,timing,capability:'rendered',cleanup:()=>{geometry.dispose();for(const m of materials)m.dispose();renderer.dispose();canvas.remove();old.style.visibility='';}};
 }catch(e){geometry?.dispose();for(const m of materials)m.dispose();renderer?.dispose();canvas.remove();old.style.visibility='';throw e;}
}
const SHADER=`
struct U { vp:mat4x4f, eye:vec4f, light:vec4f };
@group(0) @binding(0) var<uniform> u:U;
struct V { @builtin(position) pos:vec4f,@location(0) world:vec3f,@location(1) normal:vec3f,@location(2) color:vec3f,@location(3) material:f32 };
@vertex fn vs(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) c:vec3f,@location(3) m:f32)->V{
 var o:V;o.pos=u.vp*vec4f(p,1);o.world=p;o.normal=n;o.color=c;o.material=m;return o;
}
fn hash(p:vec2f)->f32{return fract(sin(dot(p,vec2f(12.9898,78.233)))*43758.5453);}
@fragment fn fs(v:V)->@location(0) vec4f{
 let n=normalize(v.normal);
 var c=v.color*(.65+.6*max(dot(n,u.light.xyz),0.));
 if(v.material>.5&&v.material<1.5&&abs(n.y)<.65){
  let q=vec2f(select(v.world.z,v.world.x,abs(n.z)>.65),v.world.y)/vec2f(3.2,4);
  let f=fract(q);let w=smoothstep(.15,.22,f.x)*(1.-smoothstep(.78,.85,f.x))*smoothstep(.18,.25,f.y)*(1.-smoothstep(.72,.79,f.y));
  let h=hash(floor(q));c=c*.62+w*step(.28,h)*mix(vec3f(1,.54,.25),vec3f(.31,.72,1),step(.52,h))*.8;
 }
 if(v.material>1.5&&v.material<4.5){c=v.color*1.25;}
 let dist=length(u.eye.xyz-v.world);c=mix(c,vec3f(.08,.10,.17),1.-1./(1.+dist*.0025+dist*dist*.000002));
 c=c*(1.+c*.2)/(1.+c*.65);return vec4f(clamp(c,vec3f(0),vec3f(1)),1);
}
`;
const CULL=`
struct Params { planes:array<vec4f,6>, count:u32 };
struct Chunk { center:vec4f, first:u32, count:u32, pad:vec2u };
struct Command { count:u32, instances:u32, first:u32, instance:u32 };
@group(0) @binding(0) var<uniform> p:Params;
@group(0) @binding(1) var<storage,read> chunks:array<Chunk>;
@group(0) @binding(2) var<storage,read_write> commands:array<Command>;
@compute @workgroup_size(64) fn cull(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;if(i>=p.count){return;}let s=chunks[i];var visible=true;
 for(var j=0u;j<6u;j++){let f=p.planes[j];if(dot(f.xyz,s.center.xyz)+f.w < -s.center.w){visible=false;}}
 commands[i]=Command(s.count,select(0u,1u,visible),s.first,0u);
}
`;
// C: raw WebGPU representative GPU-driven chunk culling and indirect render
// bundle. This isolates the high-level technique rather than importing the
// upstream project's entire renderer. Full production effects are not ported.
export async function webgpuPrototype(){
 if(!navigator.gpu)return {engine:'raw WebGPU',capability:'unavailable'};
 const started=performance.now(),adapter=await navigator.gpu.requestAdapter();
 if(!adapter)return {engine:'raw WebGPU',capability:'no adapter'};
 const device=await adapter.requestDevice(),{canvas,old}=attachCanvas(),{cam,aspect}=phaseCamera(canvas),buffers=[];
 let depth,ctx;
 function buffer(data,usage){const b=device.createBuffer({size:Math.ceil(data.byteLength/4)*4,usage:usage|GPUBufferUsage.COPY_DST,mappedAtCreation:true});new Uint8Array(b.getMappedRange()).set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));b.unmap();buffers.push(b);return b;}
 const cleanup=()=>{for(const b of buffers)b.destroy();depth?.destroy();ctx?.unconfigure();device.destroy();canvas.remove();old.style.visibility='';};
 try{
  ctx=canvas.getContext('webgpu');if(!ctx)throw Error('WebGPU context unavailable');
  const format=navigator.gpu.getPreferredCanvasFormat();ctx.configure({device,format,alphaMode:'opaque'});
  depth=device.createTexture({size:[canvas.width,canvas.height],format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT});
  // OpenGL clip depth [-1,1] -> WebGPU [0,1].
  const vp=viewProjection(cam,aspect);for(let i=2;i<16;i+=4)vp[i]=(vp[i]+vp[i+1])*.5;
  const scene=buildCity(1),vb=buffer(scene,GPUBufferUsage.VERTEX),chunks=[];
  for(let i=0;i<scene.length;i+=256*30){
   const end=Math.min(scene.length,i+256*30),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
   for(let j=i;j<end;j+=10)for(let k=0;k<3;k++){min[k]=Math.min(min[k],scene[j+k]);max[k]=Math.max(max[k],scene[j+k]);}
   const center=min.map((x,k)=>(x+max[k])*.5),radius=Math.hypot(...max.map((x,k)=>x-center[k]));
   chunks.push({center,radius,first:i/10,count:(end-i)/10});
  }
  const raw=new ArrayBuffer(chunks.length*32),float=new Float32Array(raw),ints=new Uint32Array(raw);
  for(const [i,c] of chunks.entries()){float.set([...c.center,c.radius],i*8);ints[i*8+4]=c.first;ints[i*8+5]=c.count;}
  const cb=buffer(new Uint8Array(raw),GPUBufferUsage.STORAGE),ib=buffer(new Uint32Array(chunks.length*4),GPUBufferUsage.STORAGE|GPUBufferUsage.INDIRECT);
  const planes=[],row=i=>[vp[i],vp[4+i],vp[8+i],vp[12+i]],r0=row(0),r1=row(1),r2=row(2),r3=row(3);
  for(const p of [r3.map((x,i)=>x+r0[i]),r3.map((x,i)=>x-r0[i]),r3.map((x,i)=>x+r1[i]),r3.map((x,i)=>x-r1[i]),r2,r3.map((x,i)=>x-r2[i])]){
   const l=Math.hypot(p[0],p[1],p[2])||1;planes.push(...p.map(x=>x/l));
  }
  const params=new ArrayBuffer(112);new Float32Array(params).set(planes);new Uint32Array(params)[24]=chunks.length;
  const pb=buffer(new Uint8Array(params),GPUBufferUsage.UNIFORM);
  const sun=cityLighting(90).direction,uniform=buffer(new Float32Array([...vp,...cam.eye,1,...sun,0]),GPUBufferUsage.UNIFORM);
  const sm=device.createShaderModule({code:SHADER}),cm=device.createShaderModule({code:CULL});
  for(const module of [sm,cm]){const info=await module.getCompilationInfo();const errors=info.messages.filter(m=>m.type==='error');if(errors.length)throw Error(errors.map(e=>e.message).join('; '));}
  const cp=await device.createComputePipelineAsync({layout:'auto',compute:{module:cm,entryPoint:'cull'}});
  const cg=device.createBindGroup({layout:cp.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:pb}},{binding:1,resource:{buffer:cb}},{binding:2,resource:{buffer:ib}}]});
  const rp=await device.createRenderPipelineAsync({layout:'auto',vertex:{module:sm,entryPoint:'vs',buffers:[{arrayStride:40,attributes:[{shaderLocation:0,offset:0,format:'float32x3'},{shaderLocation:1,offset:12,format:'float32x3'},{shaderLocation:2,offset:24,format:'float32x3'},{shaderLocation:3,offset:36,format:'float32'}]}]},fragment:{module:sm,entryPoint:'fs',targets:[{format}]},primitive:{topology:'triangle-list',cullMode:'none'},depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}});
  const rg=device.createBindGroup({layout:rp.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:uniform}}]});
  const re=device.createRenderBundleEncoder({colorFormats:[format],depthStencilFormat:'depth24plus'});re.setPipeline(rp);re.setBindGroup(0,rg);re.setVertexBuffer(0,vb);for(let i=0;i<chunks.length;i++)re.drawIndirect(ib,i*16);const bundle=re.finish();
  const draw=()=>{
   const encoder=device.createCommandEncoder(),compute=encoder.beginComputePass();compute.setPipeline(cp);compute.setBindGroup(0,cg);compute.dispatchWorkgroups(Math.ceil(chunks.length/64));compute.end();
   const pass=encoder.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:{r:.035,g:.045,b:.085,a:1}}],depthStencilAttachment:{view:depth.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}});
   pass.executeBundles([bundle]);pass.end();device.queue.submit([encoder.finish()]);
  };
  const initMs=performance.now()-started;
  const timing=await measure(draw);draw();await device.queue.onSubmittedWorkDone();
  return {engine:'raw WebGPU',capability:'rendered',initMs,width:canvas.width,height:canvas.height,indirectCommands:chunks.length,submittedGeometryTriangles:scene.length/30,timing,cleanup};
 }catch(e){cleanup();throw e;}
}
