import * as T from '../vendor/three-r160.1.mjs';

// The sky and the mirrored road share the same dusk palette. Sky shading
// uses viewing directions, so both the moon and ridgelines stay at infinity.
export function sky(){
  const material=new T.ShaderMaterial({
    uniforms:{time:{value:0},blue:{value:0},ember:{value:0}},
    depthWrite:false,side:T.BackSide,
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    uniform float time,blue,ember;
    varying vec3 v;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.54);}
    void main(){
      vec3 ray=normalize(v);
      float h=ray.y;
      vec2 p=ray.xz;
      float a=atan(p.y,p.x);
      vec3 horizon=mix(vec3(.91,.34,.51),vec3(.19,.65,.84),blue);
      horizon=mix(horizon,vec3(1.,.55,.25),ember);
      vec3 night=mix(vec3(.115,.045,.285),vec3(.025,.115,.28),blue);
      vec3 c=mix(horizon,night,smoothstep(-.02,.48,h));
      c=mix(c,vec3(.028,.015,.092),smoothstep(.38,1.,h));
      vec2 uv=vec2(a,h);
      vec2 f=uv*140.;
      float r=hash(floor(f));
      float dotStar=max(0.,1.-length(fract(f)-.5)*4.);
      c+=step(.965,r)*dotStar*(.65+.35*sin(time*2.+r*300.))*smoothstep(.02,.25,h);
      float d=length(ray-normalize(vec3(-.054,.367,-1.)));
      c+=vec3(.73,.37,.25)*exp(-d*9.);
      c=mix(c,vec3(1.,.95,.79),1.-smoothstep(.064,.067,d));
      float sparkle=mod(time*.11,4.);
      float dash=a+1.86-sparkle;
      float star=abs(h-.43+(a+1.86)*.31);
      c+=vec3(.59,.95,1.)*smoothstep(-.16,0.,dash)*step(dash,.0)*exp(-star*585.);
      float line=.076+.051*abs(sin(13.*a))+.019*sin(a*28.)+.011*cos(53.*a);
      c=mix(c,mix(vec3(.32,.175,.44),vec3(.135,.27,.44),blue),1.-smoothstep(line-.004,line,h));
      line=.038+.035*sin(a*19.)+.013*cos(57.*a);
      c=mix(c,night,1.-smoothstep(line-.003,line,h));
      gl_FragColor=vec4(c,1.);
    }`
  });
  const dome=new T.Mesh(new T.SphereGeometry(142,32,18),material);
  dome.renderOrder=-20;dome.frustumCulled=false;
  dome.update=(eye,time,area)=>{
    dome.position.copy(eye);material.uniforms.time.value=time;
    material.uniforms.blue.value=Number(area.code==='KOR'||area.snow||area.palms);
    material.uniforms.ember.value=Number(area.code==='CHN'||area.desert);
  };
  return dome;
}

export function boulevard(){
  const material=new T.ShaderMaterial({uniforms:{mirror:{value:null},reflecting:{value:0},pixel:{value:new T.Vector2(1,1)}},
    vertexShader:`varying vec3 v; void main(){vec4 p=modelMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`
    varying vec3 v;
    uniform vec2 pixel;
    uniform float reflecting;
    uniform sampler2D mirror;
    float h(vec2 v){return fract(sin(dot(v,vec2(12.99,78.23)))*4375.54);}
    void main(){
      vec2 p=v.xz;
      vec2 road=abs(mod(p+6.,12.)-6.);
      float edge=min(road.x,road.y),along=max(road.x,road.y);
      float dist=distance(cameraPosition,v);
      vec2 st=gl_FragCoord.xy/pixel;
      float grain=h(floor(p*vec2(44.,97.)));
      float puddle=.6+.4*sin(p.x*2.+sin(p.y*5.))*sin(p.y*3.+sin(p.x*3.));
      vec3 surface=vec3(.105,.096,.19)+.028*grain;
      if(reflecting>.5){
        vec2 uv=vec2(st.x,1.-st.y)+vec2(grain-.5,h(floor(p*51.))-.5)*vec2(.005,.036);
        vec3 image=texture2D(mirror,uv).rgb;
        surface+=sqrt(max(image,vec3(0.)))*(.19+.32*puddle);
      }
      surface+=.10*exp(-abs(edge-1.92)*6.)*vec3(.5,.42,1.);
      if(edge<.037&&mod(along,1.55)>.65&&along>2.7)surface=mix(surface,vec3(.8,.77,1.),.61);
      if(edge>1.76&&edge<1.81)surface+=vec3(.27,.29,.47);
      if(along>2.18&&along<2.74&&edge<1.62&&mod(edge+.1,.40)<.22)surface+=vec3(.49,.46,.54);
      gl_FragColor=vec4(mix(surface,vec3(.29,.21,.43),smoothstep(32.,73.,dist)),1.);
    }`
  });
  const plane=new T.Mesh(new T.PlaneGeometry(180,180),material);
  plane.rotation.x=-Math.PI/2;
  return plane;
}
