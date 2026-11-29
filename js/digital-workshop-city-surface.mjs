// See design/metropolis-upstream-notices.md for MIT source provenance.
// aaBox and facadeDetail are GLSL adaptations of Cyber Web City's aa_box/detail.
export const SURFACE_GLSL = `
float aaBox(float x,float a,float b,float w){
 float ww=max(w,1e-4);
 return clamp((min(x+ww*.5,b)-max(x-ww*.5,a))/ww,0.,1.);
}
float facadeDetail(vec2 cellMeters,vec2 fw){
 float px=min(cellMeters.x/max(fw.x,1e-5),cellMeters.y/max(fw.y,1e-5));
 return smoothstep(2.,6.,px);
}
vec3 finishColor(vec3 c){
 c=max(c,vec3(0.));
 return clamp(c*(1.+c*.20)/(1.+c*.65),0.,1.);
}
`;
export const POST_VERTEX=`attribute vec2 aPosition;varying vec2 uv;void main(){uv=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}`;
export const EXTRACT_FRAGMENT=`
precision mediump float;varying vec2 uv;uniform sampler2D uScene;uniform vec2 uTexel;
void main(){
 vec4 a=texture2D(uScene,uv+uTexel*vec2(-.6,-.6));
 vec4 b=texture2D(uScene,uv+uTexel*vec2(.6,-.6));
 vec4 c=texture2D(uScene,uv+uTexel*vec2(-.6,.6));
 vec4 d=texture2D(uScene,uv+uTexel*vec2(.6,.6));
 gl_FragColor=vec4((a.rgb*a.a+b.rgb*b.a+c.rgb*c.a+d.rgb*d.a)*.25,1.);
}`;
export const COMPOSITE_FRAGMENT=`
precision mediump float;varying vec2 uv;uniform sampler2D uScene,uGlow;uniform vec2 uTexel,uGlowTexel;uniform float uBloom,uHDR;
void main(){
 vec3 c=texture2D(uScene,uv).rgb;
 vec3 n=texture2D(uScene,uv+vec2(0.,uTexel.y)).rgb,s=texture2D(uScene,uv-vec2(0.,uTexel.y)).rgb;
 vec3 e=texture2D(uScene,uv+vec2(uTexel.x,0.)).rgb,w=texture2D(uScene,uv-vec2(uTexel.x,0.)).rgb;
 vec3 l=vec3(.2126,.7152,.0722);
 float edge=max(abs(dot(n-s,l)),abs(dot(e-w,l)));
 c=mix(c,(n+s+e+w)*.25,smoothstep(.12,.7,edge)*.16);
 if(uBloom>.0){
  vec3 g=texture2D(uGlow,uv).rgb*.24;
  for(int i=-2;i<=2;i++){float j=float(i);if(i!=0){float k=abs(j)<1.5?.13:.06;
   g+=(texture2D(uGlow,uv+vec2(j*uGlowTexel.x,0.)).rgb+texture2D(uGlow,uv+vec2(0.,j*uGlowTexel.y)).rgb)*k;
  }}
  c+=g*uBloom;
 }
 c=max(c,vec3(0.));
 c=c*(1.+c*.20)/(1.+c*.65);
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;
export const RAIN_VERTEX=`
precision highp float;attribute vec4 aSeed;uniform mat4 uVP;uniform float uTime,uIntensity;uniform vec3 uEye;
varying float vAlpha;
void main(){
 vec3 p=vec3((aSeed.x-.5)*155.,fract(aSeed.y-uTime*(.34+.17*aSeed.z))*95.,(aSeed.z-.5)*155.);
 p.x+=uEye.x+sin(aSeed.z*8.+uTime*.4)*2.;p.z+=uEye.z-65.;
 p+=aSeed.w*vec3(.12,-1.65-.9*aSeed.x,.18);
 vAlpha=uIntensity*(.14+.27*aSeed.x)*smoothstep(0.,9.,p.y);
 gl_Position=uVP*vec4(p,1.);
}`;
export const RAIN_FRAGMENT=`
precision mediump float;varying float vAlpha;uniform vec3 uTint;
void main(){gl_FragColor=vec4(uTint,vAlpha);}
`;
