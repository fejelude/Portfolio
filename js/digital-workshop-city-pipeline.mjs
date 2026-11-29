// Bounded WebGL1 render targets; the original renderer remains the owner of GL.
import {POST_VERTEX,EXTRACT_FRAGMENT,COMPOSITE_FRAGMENT} from './digital-workshop-city-surface.mjs';
export function mirrorProjection(vp){
 const out=new Float32Array(vp);for(let i=4;i<8;i++)out[i]=-out[i];return out;
}
export function pipelineConfig(tier,desktop){
 return {reflection:tier===2?(desktop?.45:.25):tier===1&&desktop?.28:0,post:tier===2||tier===1&&desktop,bloom:tier===2?.36:.20,hdr:tier===2&&desktop};
}
export class CityPipeline{
 constructor(gl,program){
  this.gl=gl;this.targets={};this.programs=[];
  this.half=gl.getExtension('OES_texture_half_float');
  this.hdr=!!(this.half&&gl.getExtension('OES_texture_half_float_linear')&&gl.getExtension('EXT_color_buffer_half_float'));
  try{
   this.extract=program(gl,POST_VERTEX,EXTRACT_FRAGMENT);this.programs.push(this.extract);
   this.composite=program(gl,POST_VERTEX,COMPOSITE_FRAGMENT);this.programs.push(this.composite);
   this.locations=new Map(this.programs.map(p=>[p,{attr:gl.getAttribLocation(p,'aPosition'),u:Object.fromEntries(['uScene','uGlow','uTexel','uGlowTexel','uBloom','uHDR'].map(k=>[k,gl.getUniformLocation(p,k)]))}]));
   this.black=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.black);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  }catch(e){this.dispose();throw e;}
 }
 release(k){
  const t=this.targets[k];if(!t)return;const g=this.gl;
  g.deleteFramebuffer(t.fbo);g.deleteTexture(t.tex);if(t.depth)g.deleteRenderbuffer(t.depth);delete this.targets[k];
 }
 target(k,w,h,depth,hdr=false){
  const g=this.gl,t=this.targets[k];if(t&&t.w===w&&t.h===h&&t.hdr===hdr)return t;
  this.release(k);
  const fbo=g.createFramebuffer(),tex=g.createTexture(),rb=depth?g.createRenderbuffer():null;
  g.bindTexture(g.TEXTURE_2D,tex);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,hdr?this.half.HALF_FLOAT_OES:g.UNSIGNED_BYTE,null);
  g.bindFramebuffer(g.FRAMEBUFFER,fbo);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);
  if(rb){g.bindRenderbuffer(g.RENDERBUFFER,rb);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,w,h);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,rb);}
  const complete=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindTexture(g.TEXTURE_2D,null);g.bindRenderbuffer(g.RENDERBUFFER,null);
  if(!complete){g.deleteFramebuffer(fbo);g.deleteTexture(tex);if(rb)g.deleteRenderbuffer(rb);if(hdr){this.hdr=false;return this.target(k,w,h,depth,false);}return null;}
  return this.targets[k]={fbo,tex,depth:rb,w,h,hdr,bytes:w*h*((hdr?8:4)+(depth?2:0))};
 }
 prepare(w,h,config,wet){
  let reflection=null,scene=null,glow=null;
  if(config.reflection&&wet>.035)reflection=this.target('reflection',Math.max(1,Math.round(w*config.reflection)),Math.max(1,Math.round(h*config.reflection)),true);
  else this.release('reflection');
  if(config.post){
   scene=this.target('scene',w,h,true,config.hdr&&this.hdr);
   if(scene)glow=this.target('glow',Math.max(1,w>>2),Math.max(1,h>>2),false,scene.hdr);
  }else{this.release('scene');this.release('glow');}
  if(!scene)this.release('glow');
  return {reflection,scene,glow};
 }
 screen(p,buffer,source,glow,w,h,bloom){
  const g=this.gl,{attr,u}=this.locations.get(p);g.useProgram(p);g.bindBuffer(g.ARRAY_BUFFER,buffer);
  g.enableVertexAttribArray(attr);g.vertexAttribPointer(attr,2,g.FLOAT,false,0,0);
  g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,source.tex);g.uniform1i(u.uScene,0);
  g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,glow?.tex||this.black);g.uniform1i(u.uGlow,1);
  g.uniform2f(u.uTexel,1/source.w,1/source.h);g.uniform2f(u.uGlowTexel,1/(glow?.w||1),1/(glow?.h||1));g.uniform1f(u.uBloom,bloom);g.uniform1f(u.uHDR,source.hdr?1:0);
  g.drawArrays(g.TRIANGLES,0,3);g.disableVertexAttribArray(attr);
  g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,null);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,null);
 }
 present(scene,glow,buffer,bloom){
  const g=this.gl;g.disable(g.DEPTH_TEST);g.disable(g.BLEND);
  if(glow){g.bindFramebuffer(g.FRAMEBUFFER,glow.fbo);g.viewport(0,0,glow.w,glow.h);this.screen(this.extract,buffer,scene,null,glow.w,glow.h,0);}
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,scene.w,scene.h);this.screen(this.composite,buffer,scene,glow,scene.w,scene.h,glow?bloom:0);
  return glow?2:1;
 }
 get bytes(){return Object.values(this.targets).reduce((n,t)=>n+t.bytes,0);}
 dispose(){for(const k of Object.keys(this.targets))this.release(k);for(const p of this.programs)this.gl.deleteProgram(p);if(this.black)this.gl.deleteTexture(this.black);this.programs=[];}
}

// GPU elapsed query, asynchronous and optional. Never wait for a result.
// Sample every eighth render; one outstanding query max; skip disjoint measurements.
export class CityGpuTimer{
 constructor(gl){this.gl=gl;this.ext=gl.getExtension('EXT_disjoint_timer_query');this.query=null;this.running=false;this.frame=0;this.last=null;}
 begin(){
  const e=this.ext,g=this.gl;if(!e)return;
  if(this.query){
   if(!e.getQueryObjectEXT(this.query,e.QUERY_RESULT_AVAILABLE_EXT))return;
   const disjoint=g.getParameter(e.GPU_DISJOINT_EXT);
   this.last=disjoint?null:e.getQueryObjectEXT(this.query,e.QUERY_RESULT_EXT)/1e6;
   e.deleteQueryEXT(this.query);this.query=null;
  }
  if(++this.frame%8)return;
  this.query=e.createQueryEXT();if(!this.query)return;
  e.beginQueryEXT(e.TIME_ELAPSED_EXT,this.query);this.running=true;
 }
 end(){if(this.running){this.ext.endQueryEXT(this.ext.TIME_ELAPSED_EXT);this.running=false;}}
 dispose(){this.end();if(this.query)this.ext.deleteQueryEXT(this.query);this.query=null;}
}
