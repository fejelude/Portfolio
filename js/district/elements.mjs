import * as T from '../vendor/three-r160.1.mjs';

function surface(geometry,vertex,fragment){
 const mat=new T.ShaderMaterial({
  uniforms:{clock:{value:0},touch:{value:0}},
  vertexShader:'varying vec2 p;uniform float clock,touch;void main(){p=position.xy;vec3 v=position;'+vertex+'gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);}',
  fragmentShader:'varying vec2 p;uniform float clock,touch;void main(){'+fragment+'}',
  side:T.DoubleSide
 });
 const mesh=new T.Mesh(geometry,mat);
 mesh.tick=(t,amount)=>{mat.uniforms.clock.value=t;mat.uniforms.touch.value=amount};
 return mesh;
}

// The same travelling waves displace the vertices and break up the highlights.
export function sea(low){
 const n=low?26:58;
 const mesh=surface(new T.PlaneGeometry(27.98,27.98,n,n),`
  float d=length(p+vec2(2.,-2.));
  v.z=.092*sin(1.48*d-clock*2.2)+.052*sin(p.y*2.4+clock)+touch*.102*cos(d*2.-clock*6.);
 `,`
  float t=clock*.7;
  vec2 q=(p+vec2(2.,-2.))*vec2(.84,1.);
  float d=length(q);
  float noise=sin(q.x*2.7-t)*sin(q.y*2.+t)+.4*sin(q.x*7.+t*3.+sin(q.y*2.));
  float shallow=1.-smoothstep(6.,14.,d+.42*noise);
  float ridges=sin(d*3.5-clock*2.1+noise);
  vec3 rgb=mix(vec3(.05,.33,.63),vec3(.1,.89,.81),shallow);
  float foam=smoothstep(.77,1.,ridges)*(1.-smoothstep(8.,13.,d));
  rgb+=vec3(.22,.16,.08)*smoothstep(.5,1.,noise)+vec3(.59,.65,.83)*foam;
  rgb+=.42*pow(max(0.,sin(q.x*7.+noise*4.+clock*2.)),14.)*smoothstep(-.6,.86,noise);
  gl_FragColor=vec4(rgb,1.);
 `);
 mesh.rotation.x=-Math.PI/2;mesh.position.y=.322;
 return mesh;
}

export function doorway(){
 const mesh=surface(new T.PlaneGeometry(4.26,6.97),'',`
  vec2 q=p*vec2(1.,.66);
  float d=length(q),a=atan(q.y,q.x)+.52*clock;
  float depth=1.4/(d+.29);
  float band=sin(depth*6.+a*3.-clock*2.);
  float stars=pow(max(0.,sin(a*27.+depth*4.)),18.)*pow(max(0.,cos(depth*9.-clock)),10.);
  vec3 c=mix(vec3(.1,.025,.28),vec3(.41,.24,.81),.5+.5*band);
  c+=vec3(.73,.42,.56)*pow(max(0.,band),6.)+.89*stars;
  gl_FragColor=vec4(c+vec3(.31,.62,.75)*exp(-d*d*4.)+.19*touch,1.);
 `);
 mesh.position.set(0,7,-.081);return mesh;
}
