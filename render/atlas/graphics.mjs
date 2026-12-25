/**
 * Atlas lighting rig. Linear-light Standard materials, a small local reflection
 * probe, and camera-relative precipitation; no network, HDRI or post-FX assets.
 * References: threejs.org/manual/pages/color-management.html,
 * google.github.io/filament/main/filament.html (direct/indirect illumination),
 * developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices.
 */
import * as T from '../../js/vendor/three-r160.1.mjs';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (a, b, x) => { const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const REGION = {
  tokyo:    { air: 0xd4c6b2, zenith: 0x477d9f, fog: .0034, wind: 1.2, hills: .065 },
  shanghai: { air: 0xc2ccce, zenith: 0x6c94a7, fog: .0041, wind: 1.8, hills: .012 },
  seoul:    { air: 0xd6c4a7, zenith: 0x5985a2, fog: .0030, wind: 1.0, hills: .122 }
};
const QUALITY = {
  low:    { dpr: .85, pixels: 440000, shadow: 0,    particles: .22, range: 420 },
  medium: { dpr: 1.2, pixels: 1280000,shadow: 512,  particles: .48, range: 510 },
  high:   { dpr: 1.5, pixels: 2073600,shadow: 1024, particles: .77, range: 660 },
  ultra:  { dpr: 2,   pixels: 3300000,shadow: 2048, particles: 1,   range: 800 }
};
const WET = { clear: [0,0,0,0], rain: [1,0,.70,.9], snow: [0,1,.62,.7], fog: [0,0,1,.53] };
const color = (c) => new T.Color(c);
const uniform = (value) => ({value});

// Packed, seamless micro/macro roughness rather than stretching one sidewalk
// texture across an entire block. Linear UNORM, not an sRGB color texture.
function makeSurfaceField() {
  const size=128, data=new Uint8Array(size*size*4);
  let seed=0x51ab9f;
  const rand = () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const lattice = (n) => Float32Array.from({length:n*n},rand);
  const small=lattice(16), broad=lattice(4), fleck=lattice(64);
  function noise(arr,n,x,y) {
    x*=n/size; y*=n/size;
    const i=Math.floor(x), j=Math.floor(y), u=smooth(0,1,x-i), v=smooth(0,1,y-j);
    const a=arr[(j%n)*n+i%n], b=arr[(j%n)*n+(i+1)%n];
    const c=arr[((j+1)%n)*n+i%n], d=arr[((j+1)%n)*n+(i+1)%n];
    return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
  }
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const i=(y*size+x)*4;
    data[i]=255*(.51*rand()+.49*noise(fleck,64,x,y));
    data[i+1]=255*(.8*noise(small,16,x,y)+.2*noise(fleck,64,x,y));
    data[i+2]=255*noise(broad,4,x,y); data[i+3]=255;
  }
  const tex=new T.DataTexture(data,size,size,T.RGBAFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping; tex.generateMipmaps=true;
  tex.magFilter=T.LinearFilter; tex.minFilter=T.LinearMipmapLinearFilter; tex.needsUpdate=true;
  return tex;
}

// A stationary analytic skyline probe for roughness-filtered specular IBL.
// Shadows/primary lighting remain dynamic; this is not an SSR or GI pass.
function makeProbe(renderer) {
  const w=128,h=64, pixels=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const az=x/w*Math.PI*2, elev=(y/h-.5)*Math.PI;
    const horizon=.035+.10*Math.pow(.5+.5*Math.sin(az*11+.4*Math.sin(az*3)),4);
    const sky=Math.max(0,Math.sin(elev)),above=elev>horizon;
    const lit= .5+.5*Math.sin(az*17)**5;
    const r=above ? .59-.29*sky+.12*Math.cos(az) : .095+lit*.10;
    const g=above ? .66-.25*sky+.075*Math.cos(az) : .12+lit*.085;
    const b=above ? .77-.18*sky : .16+lit*.055;
    const i=(y*w+x)*4; pixels[i]=255*r;pixels[i+1]=255*g;pixels[i+2]=255*b;pixels[i+3]=255;
  }
  const tex=new T.DataTexture(pixels,w,h,T.RGBAFormat);
  tex.mapping=T.EquirectangularReflectionMapping; tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.colorSpace=T.LinearSRGBColorSpace;tex.needsUpdate=true;
  const pmrem=new T.PMREMGenerator(renderer);
  try { return pmrem.fromEquirectangular(tex); } finally { tex.dispose();pmrem.dispose(); }
}

const SURFACES={ road:[0x44464a, .93,.025], sidewalk:[0xaaa190,.91,.015],
  concrete:[0xc1bbad,.86,0], glass:[0x6e8991,.22,.58], metal:[0xa6a39b,.40,.72],
  wood:[0xa27852,.82,0], roof:[0x535959,.70,.09], water:[0x427b82,.18,.38],
  grass:[0x889359,.95,0],paint:[0xf3e5c7,.77,.01],windowLit:[0xffe1b3,.35,.10],lamp:[0xffdeaa,.24,.08] };

function makeMaterials(field, env) {
  const out={};
  for(const [name,[base,roughness,metalness]] of Object.entries(SURFACES)) {
    const m=new T.MeshStandardMaterial({color:base,roughness,metalness});
    m.name=`Atlas · ${name}`;
    if(name==='windowLit'||name==='lamp') {
      m.emissive.set(name==='lamp'?0xffce9d:0xffbb75);m.emissiveIntensity=name==='lamp'?1:.45;
    }
    // Keep window/glass/metal reflective but opaque: a whole city of sorted
    // translucent windows would overdraw every pane behind the nearest one.
    if(['road','water','sidewalk','wood','concrete','roof','grass'].includes(name)) {
      m.customProgramCacheKey=()=>`atlas-surface-${name}`;
      m.onBeforeCompile=(s)=>{
        Object.assign(s.uniforms,{atlasField:uniform(field),atlasWet:env.wet,atlasSnow:env.snow,atlasClock:env.time});
        s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAtlasP;')
        .replace('#include <project_vertex>',`vec4 atlasW = vec4(transformed,1.0);
          #ifdef USE_INSTANCING
          atlasW = instanceMatrix * atlasW;
          #endif
          vAtlasP=(modelMatrix * atlasW).xyz;
          #include <project_vertex>`);
        s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
          varying vec3 vAtlasP; uniform sampler2D atlasField; uniform float atlasWet,atlasSnow,atlasClock;`);
        if(name==='water') {
          Object.assign(s.uniforms,{atlasRiver:env.riverTexture, atlasRiverVP:env.riverVP, atlasRiverGain:env.riverGain});
          s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
            uniform sampler2D atlasRiver; uniform mat4 atlasRiverVP; uniform float atlasRiverGain;`);
          s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`if(atlasRiverGain>.003){
            vec4 clip=atlasRiverVP*vec4(vAtlasP,1.); vec2 uv=clip.xy/max(.001,clip.w)*.5+.5;
            uv+=vec2(waveB,waveA)*vec2(.003,.007);
            float edge=clamp(min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))*14.,0.,1.);
            float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
            float fresnel=.12+.65*pow(1.-facing,3.);
            outgoingLight=mix(outgoingLight,texture2D(atlasRiver,clamp(uv,0.,1.)).rgb,
              atlasRiverGain*edge*step(.01,clip.w)*fresnel);
          }
          #include <opaque_fragment>`);
        }
        const flat=['road','water','sidewalk','grass','roof'].includes(name);
        let colorMod=''; let roughMod=''; let normalMod='';
        if(name==='road') {
          colorMod=`float puddle = smoothstep(.37,.68,grain.b*.68+detail.g*.32)*atlasWet;
            diffuseColor.rgb *= (0.71+.42*grain.r+.14*detail.g)*(1.-.35*puddle);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60,.63,.64), atlasSnow*smoothstep(.51,.85,grain.b)*.48);`;
          roughMod='roughnessFactor = mix(roughnessFactor*(.83+.16*detail.g),.11,puddle*.91);';
        } else if(name==='water') {
          colorMod=`float waveA=sin(vAtlasP.x*.48 + vAtlasP.z*.34 + atlasClock*1.4);
            float waveB=sin(vAtlasP.x*1.9-vAtlasP.z*.66 + atlasClock*2.1+waveA*.5);
            diffuseColor.rgb *= .91+.07*waveA+.035*waveB;`;
          roughMod='roughnessFactor = clamp(.15+(detail.g-.5)*.07+atlasWet*.08,.075,.34);';
          normalMod=`normal=normalize(normal+mat3(viewMatrix)*vec3(.085*waveA+.042*waveB,0.,.08*cos(vAtlasP.z*.63+atlasClock)+.035*waveB));`;
        } else if(name==='sidewalk') {
          colorMod=`vec2 tile=vAtlasP.xz/vec2(.94,.55);tile.x+=.5*mod(floor(tile.y),2.);
            vec2 slab=floor(tile);
            vec2 luv=fract(tile);
            // Explicit arithmetic tile hash: an implicit-LOD texture lookup
            // at discontinuous floor() coordinates produced invalid samples
            // in some WebKit/ANGLE drivers. Keep derivatives on smooth UVs.
            vec2 tileSeed=mod(slab,vec2(127.,113.));
            float id=fract(dot(tileSeed,vec2(.3183099,.4142136))+tileSeed.x*tileSeed.y*.013271);
            float pits=smoothstep(.72,.95,detail.r)*(1.-smoothstep(1.,25.,length(vViewPosition)));
            float damp=smoothstep(.26,.81,grain.b*.60+grain.g*.24+id*.16);
            float rim=1.-smoothstep(.01,.028,min(min(luv.x,1.-luv.x),min(luv.y,1.-luv.y)));
            float salts=smoothstep(.50,.85,grain.g)*rim;
            vec2 edge=(.5-abs(fract(tile)-.5))/max(fwidth(vAtlasP.xz/vec2(.94,.55)),vec2(.0001));
            float seam= smoothstep(.1,1.5,min(edge.x,edge.y));
            diffuseColor.rgb *= (.74+.19*grain.g+.12*detail.r+.15*id-.09*pits)*mix(.58,1.,seam);
            diffuseColor.rgb *= mix(vec3(1.026,.994,.944),vec3(.973,1.,1.038),id);
            diffuseColor.rgb *= 1.+.08*salts-atlasWet*(.13+.24*damp);
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.57,.61,.64),atlasSnow*(.16+.46*damp));`;
          roughMod='roughnessFactor = mix(roughnessFactor*(.79+.19*id),.24,atlasWet*damp);';
          // Do not differentiate a relief function containing fwidth():
          // second-and mixed-order derivatives are undefined in GLSL.
          normalMod='';
        } else if(name==='wood'){
          colorMod=`float fibres=.5+.5*sin((vAtlasP.y+.22*vAtlasP.z)*43.+grain.g*12.);
            float fade=1.-smoothstep(12.,35.,length(vViewPosition)); diffuseColor.rgb*=.86+.17*grain.g+.09*fibres*fade;`;
        } else {
          colorMod=`diffuseColor.rgb*=.83+.23*grain.g+.10*detail.r;
            diffuseColor.rgb*=1.-.10*atlasWet;`;
        }
        s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          vec2 atlasUV=${flat?'vAtlasP.xz':'vec2(vAtlasP.x*.8+vAtlasP.z*.6, vAtlasP.y+(vAtlasP.x+vAtlasP.z)*.15)'};
          vec3 grain=texture2D(atlasField,atlasUV*.125).rgb;vec3 detail=texture2D(atlasField,atlasUV*.81).rgb;
          ${colorMod}`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\n${roughMod}`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n${normalMod}`);
      };
      m.extensions={derivatives:true};
    }
    out[name]=m;
  }
  return out;
}

const skyVert=`varying vec3 atlasRay; void main(){ atlasRay=position;
  vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=clip.xyww; }`;
const skyFrag=`varying vec3 atlasRay; uniform vec3 topTint,airTint,sunVec;
  uniform float clock,overcast,daylight,hills,fidelity;
  float hash21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z); }
  float nv(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);}
  void main(){ vec3 d=normalize(atlasRay);float e=max(d.y,0.);
    float s=max(0.,dot(d,sunVec)); float sunset=1.-smoothstep(.02,.42,abs(sunVec.y));
    vec3 sky=mix(airTint,topTint,pow(e,.52));
    sky+=vec3(.34,.17,.075)*pow(s,9.)*(.25+.75*sunset)*daylight;
    // A high cirrostratus deck, then a nearer broken bank: angular projection
    // fixes clouds in the world rather than painting them on the view plane.
    if(e>.014){
      vec2 p=d.xz/(e+.14)*2.8+vec2(clock*.0031,clock*.0011);
      float a=nv(p),b=nv(p*2.04+6.1),c=fidelity>.6?nv(p*4.1-2.7):b;
      float f=.56*a+.29*b+.15*c;
      if(fidelity>.6) f+=.073*(nv(p*8.2)-.5);
      float clouds=smoothstep(.56-overcast*.16,.70-overcast*.18,f)*smoothstep(.015,.16,e);
      float edgeLight=fidelity>.6?clamp(.55+(f-nv(p+sunVec.xz*.23))*.97,0.,1.):.62;
      vec3 cloud=mix(mix(airTint,topTint,.32)*.92,airTint*(1.18+.35*sunset),edgeLight);
      cloud*=1.-overcast*.18;
      sky=mix(sky,cloud,clouds*(.5+.38*overcast));
    }
    float disc=smoothstep(.99979,.99997,s); float halo=pow(s,150.);
    sky+=vec3(4.6,3.6,2.4)*(disc+.045*halo)*smoothstep(-.04,.02,sunVec.y)*(1.-overcast*.91);
    vec3 moonDir=normalize(-sunVec+vec3(.04,.04,-.09));float moonDot=dot(d,moonDir);
    sky+=vec3(.6,.75,.9)*smoothstep(.99978,.99991,moonDot)*(1.-daylight)*(1.-overcast);
    // Distant ridges are angular silhouettes only, behind all playable terrain.
    float theta=atan(d.z,d.x);float r=hills*(.35+.21*sin(theta*3.0+.3)+.19*sin(theta*7.-.4)+.08*sin(theta*17.0));
    float ridge=(1.-smoothstep(r-.002,r+.002,d.y))*smoothstep(-.10,.01,d.y);
    sky=mix(sky,airTint*.65,ridge*(1.-overcast*.64));
    gl_FragColor=vec4(max(sky,0.),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
function makeSky(env) {
  const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthFunc:T.LessEqualDepth,
    uniforms:env,vertexShader:skyVert,fragmentShader:skyFrag});
  const mesh=new T.Mesh(new T.SphereGeometry(1,24,12),mat);
  mesh.frustumCulled=false; mesh.renderOrder=1000;mesh.name='Atlas atmosphere';return mesh;
}

// GPU wraps a seeded field around the camera: no JS particle loop, no buffer
// re-upload, and particles remain in world space when the camera turns/moves.
function makeWeather(kind, env) {
  const rain=kind==='rain', count=rain?1500:1150, n=rain?2:1;
  let seed=rain?3571:4889;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const arr=new Float32Array(count*n*3), phase=new Float32Array(count*n), ends=new Float32Array(count*n);
  for(let i=0;i<count;i++) {
    const x=rand(),y=rand(),z=rand(),p=rand();
    for(let j=0;j<n;j++) {const k=i*n+j;arr.set([x,y,z],k*3);phase[k]=p;ends[k]=j;}
  }
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(arr,3));
  geom.setAttribute('phase',new T.BufferAttribute(phase,1));geom.setAttribute('endTip',new T.BufferAttribute(ends,1));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{clock:env.clock, level:rain?env.rain:env.snow, wind:env.wind, pixelScale:env.pixelScale},
    vertexShader:`attribute float phase,endTip; uniform float clock,level,wind,pixelScale;varying float visibility;
      void main(){const vec3 span=vec3(38.,22.,38.);vec3 p=position*span;
        ${rain?'p+=vec3(wind*.8,-12.-phase*5.,.25)*clock;':`p+=vec3(wind*.50,-.72-phase*.6,.11)*clock;p.x+=sin(phase*43.+clock*.8)*.47;p.z+=cos(phase*17.+clock*.6)*.22;`}
        vec3 q=mod(p-cameraPosition+span*.5,span)-span*.5;
        p=q+cameraPosition;${rain?'p+=endTip*vec3(-.055*wind,.31+phase*.19,0.);':''}
        vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        ${!rain?'gl_PointSize=clamp(pixelScale*(18.+phase*12.)/max(1.,-mv.z),1.0,4.5);':''}
        visibility=level*(1.-smoothstep(.32,.50,max(abs(q.x/span.x),abs(q.z/span.z))))*smoothstep(.5,1.7,-mv.z); }`,
    fragmentShader:`varying float visibility;void main(){float a=visibility*${rain?'.37':'.70'};
      ${!rain?'a*=1.-smoothstep(.22,.5,length(gl_PointCoord-.5));':''}
      gl_FragColor=vec4(${rain?'vec3(.73,.81,.83)':'vec3(.88,.91,.97)'},a);
      #include <colorspace_fragment>
    }`});
  const obj=rain?new T.LineSegments(geom,mat):new T.Points(geom,mat);
  obj.name='Atlas '+kind;obj.frustumCulled=false;obj.renderOrder=1100;obj.visible=false;
  obj.userData.count=count*n;return obj;
}

// Full-screen local obscurance on Ultra. Reconstruct view-space positions
// from the same depth buffer instead of rendering a normal G-buffer. Inspired
// by McGuire et al., Scalable Ambient Obscurance (2012), not an SAO port.
// The horizon test and radius cutoff reject geometry behind open silhouettes.
function makeObscurance() {
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,format:T.RGBAFormat,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,stencilBuffer:false});
  target.texture.name='Atlas linear scene radiance';
  target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);target.depthTexture.format=T.DepthFormat;
  const scene=new T.Scene(),camera=new T.Camera(), uniforms={radiance:uniform(target.texture),depthBuff:uniform(target.depthTexture),
    viewport:uniform(new T.Vector2(1,1)),frustum:uniform(new T.Vector2()),nearFar:uniform(new T.Vector2())};
  const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 atlasUv;void main(){atlasUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 atlasUv;uniform sampler2D radiance,depthBuff;uniform vec2 viewport,frustum,nearFar;
      vec3 fromDepth(vec2 uv,float d){
        float z=(nearFar.x*nearFar.y)/(nearFar.y+d*(nearFar.x-nearFar.y));
        return vec3((2.*uv-1.)*frustum*z,-z);
      }
      void main(){
        vec2 uv=atlasUv;vec3 base=texture2D(radiance,uv).rgb;
        float depth=texture2D(depthBuff,uv).r;
        vec3 p=fromDepth(uv,depth);
        vec3 nn=cross(dFdx(p),dFdy(p));vec3 n=nn*inversesqrt(max(dot(nn,nn),1.e-16));
        if(depth<.99999 && -p.z<85.){
          // Small, fixed rotated spiral. Screen-space reach is bounded on
          // near-camera cloth/foliage and world reach is bounded on buildings.
          float r=.76;float pr=min(24.,viewport.y*r/(2.*frustum.y*max(.30,-p.z)));
          float occ=0.;
          for(int i=0;i<8;i++){
            float f=(float(i)+.5)/8.,a=float(i)*2.3999632+.37;
            vec2 suv=clamp(uv+vec2(cos(a),sin(a))*sqrt(f)*pr/viewport,0.,1.);
            vec3 d=fromDepth(suv,texture2D(depthBuff,suv).r)-p;float d2=dot(d,d);
            float horizon=max(0., dot(n,d)*inversesqrt(max(d2,.0001))-.105);
            occ+=horizon*max(0.,1.-d2/(r*r));
          }
          float visibility=1.-clamp(occ/8.*1.48,0.,.36)*(1.-smoothstep(38.,85.,-p.z));
          base*=visibility;
        }
        gl_FragColor=vec4(base,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const quad=new T.Mesh(geom,mat);quad.frustumCulled=false;scene.add(quad);
  return {target,scene,camera,uniforms,dispose(){target.dispose();geom.dispose();mat.dispose();}};
}

export function createGraphics(canvas) {
  if(!canvas||typeof canvas.getContext!=='function') throw new TypeError('Atlas requires a canvas.');
  // No preserveDrawingBuffer. Photography renders immediately before capture.
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance',stencil:false});
  if(!renderer.capabilities.isWebGL2&&(!renderer.extensions.has('ANGLE_instanced_arrays')||!renderer.extensions.has('OES_standard_derivatives'))){renderer.dispose();throw new Error('ATLAS needs instancing and shader derivatives (WebGL 2 or compatible WebGL 1).');}
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  // One nearby atlas reused by all surfaces; shadow refresh can be slower
  // than character animation instead of redrawing the entire city every RAF.
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(61,1,.12,660);
  scene.fog=new T.FogExp2(0xc2bbc0,.0034);
  const field=makeSurfaceField();
  const anisotropy=renderer.capabilities.getMaxAnisotropy(); field.anisotropy=Math.min(4,anisotropy);
  let probe=null;
  // Half-float color output is optional on WebGL 1 and WebGL 2.
  const floatRT=renderer.capabilities.isWebGL2?renderer.extensions.has('EXT_color_buffer_float'):
    (renderer.extensions.has('OES_texture_half_float')&&renderer.extensions.has('EXT_color_buffer_half_float'));
  if(floatRT) { probe=makeProbe(renderer);scene.environment=probe.texture; }
  const clock=uniform(0), skyU={clock,topTint:uniform(color(0x6284a2)),airTint:uniform(color(0xbfb7a1)),
    sunVec:uniform(new T.Vector3(.6,.32,.73).normalize()),overcast:uniform(0),daylight:uniform(1),hills:uniform(.07),fidelity:uniform(1)};
  const fxU={clock, time:clock, rain:uniform(0),wet:uniform(0),snow:uniform(0),wind:uniform(1),pixelScale:uniform(1),
    riverTexture:uniform(null),riverVP:uniform(new T.Matrix4()),riverGain:uniform(0)};
  const sky=makeSky(skyU), rain=makeWeather('rain',fxU), snow=makeWeather('snow',fxU);
  const materials=makeMaterials(field,fxU);
  const hemi=new T.HemisphereLight(0xe4eefa,0x997b68,1.4),sun=new T.DirectionalLight(0xffdfbc,2.4);
  sun.name='Atlas sun / moon'; hemi.name='Atlas bounced skylight';
  const sc=sun.shadow.camera;sc.left=sc.bottom=-30;sc.right=sc.top=30;sc.near=.25;sc.far=150;sc.updateProjectionMatrix();
  sun.shadow.bias=-.0003;sun.shadow.normalBias=.065;
  scene.add(sky,rain,snow,hemi,sun,sun.target);
  let region='tokyo', quality='medium', weather='clear', hour=17,disposed=false;
  let age=0,rainRate=0,snowRate=0,haze=0,cover=0,wetness=0,frameAvg=1/60,stable=0,autoScale=1,externalScale=false;
  let width=0,height=0,bufferRatio=-1,frames=0,envTick=1,lastShadow=-1;
  const baseSky=color(0xffffff), baseAir=color(0xffffff), fogTint=color(0xffffff), sunTone=color(0xffffff), hemiTone=color(0xffffff);
  const dayBlue=color(0xaac9ed),gold=color(0xffab71), ivory=color(0xfff5de), moon=color(0x9cb3e4),
    twilight=color(0xcfa88a), nightTop=color(0x172844), nightAir=color(0x43536a), cloudGrey=color(0x9daab2),
    duskTop=color(0x536d88), greyBlue=color(0x8993a0),groundDay=color(0x84776e),groundNight=color(0x596070);
  const shadowUp=new T.Vector3(0,1,0), lightRight=new T.Vector3(),lightUp=new T.Vector3(),follow=new T.Vector3();

  function resize(w=canvas.clientWidth||canvas.parentElement?.clientWidth||1,h=canvas.clientHeight||canvas.parentElement?.clientHeight||1) {
    if(disposed) return;
    const cfg=QUALITY[quality]; w=clamp(Math.round(w)||1,1,16384);h=clamp(Math.round(h)||1,1,16384);
    const dpr=clamp(Math.min(globalThis.devicePixelRatio||1,cfg.dpr,Math.sqrt(cfg.pixels/(w*h)))*autoScale,.32,2);
    if(width===w&&height===h&&Math.abs(dpr-bufferRatio)<.008) return;
    width=w;height=h;bufferRatio=dpr;renderer.setDrawingBufferSize(w,h,dpr);
    camera.aspect=w/h;camera.updateProjectionMatrix();fxU.pixelScale.value=dpr;
  }
  function setQuality(value) {
    if(!Object.hasOwn(QUALITY,value)||disposed) return;
    quality=value;
    // Trilinear cubeUV roughness lookups are expensive on integrated and
    // software GPUs. Low retains the same authored surfaces, direct light
    // and hemisphere bounce, without sampling the filtered city probe.
    scene.environment=value==='low'?null:probe?.texture||null;envTick=1;
    if(value!=='ultra'&&ao){ao.dispose();ao=null;aoActive=false;}
    if(value!=='ultra'&&rt){fxU.riverTexture.value=null;fxU.riverGain.value=0;rt.dispose();rt=null;}
    const cfg=QUALITY[value], size=Math.min(cfg.shadow,renderer.capabilities.maxTextureSize);
    renderer.shadowMap.enabled=!!size;renderer.shadowMap.needsUpdate=!!size;lastShadow=-1;sun.castShadow=!!size;
    if(sun.shadow.map && (!size||sun.shadow.map.width!==size)) {sun.shadow.map.dispose();sun.shadow.map=null;}
    if(size) sun.shadow.mapSize.set(size,size);
    skyU.fidelity.value=value==='low'?0:1;
    for(const obj of [rain,snow]) {
      const n=Math.floor(cfg.particles*obj.userData.count);obj.geometry.setDrawRange(0,obj===rain?n-n%2:n);
    }
    camera.far=cfg.range;camera.updateProjectionMatrix();autoScale=1;externalScale=false;stable=0;frameAvg=1/60;resize();
  }
  function setResolutionScale(value) {
    if(!Number.isFinite(value)) return;
    externalScale=true;autoScale=clamp(value,.45,1);resize();
  }
  function setRegion(value) {
    if(Object.hasOwn(REGION,value)){region=value;envTick=1;surveyAt=-1;fxU.riverGain.value=0;}
  }
  function setTime(h) {if(Number.isFinite(h)){hour=((h%24)+24)%24;envTick=1;}}
  function setWeather(w,{immediate=false}={}) {
    if(!Object.hasOwn(WET,w))return;
    weather=w;
    if(immediate){
      [rainRate,snowRate,haze,cover]=WET[w];wetness=rainRate+snowRate*.18;
      envTick=1;
    }
  }
  function relight() {
    const rg=REGION[region];const a=(hour-6)*Math.PI/12, elev=Math.sin(a), sf=skyU.sunVec.value;
    const daylight=smooth(-.15,.19,elev), high=smooth(-.01,.50,elev),evening=1-high;
    // Sweeps from east to west. Diagonal orientation throws legible shadows
    // across the street grid, not parallel to every facade.
    sf.set(Math.cos(a)*.82+Math.sin(a)*.18,elev*1.06,-Math.cos(a)*.54+Math.sin(a)*.34).normalize();
    const darkness=1-daylight;
    baseSky.setHex(rg.zenith).lerp(duskTop,evening*.56).lerp(nightTop,darkness).lerp(greyBlue,cover*.63*daylight);
    baseAir.setHex(rg.air).lerp(twilight,evening*.66).lerp(nightAir,darkness).lerp(cloudGrey,cover*.70*daylight);
    skyU.topTint.value.copy(baseSky); skyU.airTint.value.copy(baseAir);skyU.hills.value=rg.hills;
    skyU.daylight.value=daylight;skyU.overcast.value=cover;
    scene.fog.color.copy(fogTint.copy(baseAir).lerp(baseSky,.12));
    scene.fog.density=rg.fog*(1.0+haze*4.2+(1-daylight)*.31);
    // Moon bounce preserves silhouettes and ground readability in full night.
    hemiTone.copy(dayBlue).lerp(nightAir,darkness*.72).lerp(cloudGrey,cover*.29);
    hemi.color.copy(hemiTone);hemi.groundColor.copy(groundDay).lerp(groundNight,darkness);
    hemi.intensity=(.64+.42*high)*daylight+.48*darkness+cover*.34+(quality==='low'?.27:0);
    sun.color.copy(sunTone.copy(gold).lerp(ivory,high).lerp(moon,darkness));
    sun.intensity=(1.82+1.98*high)*daylight*(1.-cover*.76)+.47*darkness;
    renderer.toneMappingExposure=.99+evening*.10+darkness*.10;
    materials.lamp.emissiveIntensity=.60+1.0*darkness+cover*.2;
    materials.windowLit.emissiveIntensity=.24+.94*darkness+cover*.1;
    for(const m of Object.values(materials)) m.envMapIntensity= .54-.31*darkness-.10*cover;
    fxU.wind.value=rg.wind*(1+rainRate*.9+snowRate*.3);
    renderer.setClearColor(scene.fog.color);
  }
  function update(dt, playerPosition) {
    if(disposed) return;
    const raw=Number.isFinite(dt)?clamp(dt,0,1):0;
    const step=Math.min(.12,raw);age+=step;fxU.clock.value=age;
    if(sun.castShadow && (step===0||age-lastShadow>(quality==='ultra'?.065:quality==='high'?.095:.15))){
      renderer.shadowMap.needsUpdate=true;lastShadow=age;
    }
    const trg=WET[weather], f=1-Math.exp(-step*.91), g=1-Math.exp(-step*(weather==='rain'?.7:.18));
    rainRate+=(trg[0]-rainRate)*f;snowRate+=(trg[1]-snowRate)*f;haze+=(trg[2]-haze)*f;cover+=(trg[3]-cover)*f;
    wetness+=((trg[0]+trg[1]*.18)-wetness)*g;
    fxU.wet.value=wetness;fxU.snow.value=snowRate;fxU.rain.value=rainRate;
    rain.visible=rainRate>.012;snow.visible=snowRate>.012;
    envTick+=step;if(envTick>=.12){relight();envTick=0;}
    // Snap the shadow focus in *light space* rather than world axes to keep
    // stationary geometry from crawling across shadow texels during movement.
    const focus=playerPosition||camera.position;
    follow.set(Number.isFinite(focus.x)?focus.x:0,Number.isFinite(focus.y)?focus.y:0,Number.isFinite(focus.z)?focus.z:0);
    const l=skyU.sunVec.value;lightRight.crossVectors(shadowUp,l).normalize();lightUp.crossVectors(l,lightRight).normalize();
    const grid=60/Math.max(1,sun.shadow.mapSize.x), r=follow.dot(lightRight),u=follow.dot(lightUp);
    follow.addScaledVector(lightRight,Math.round(r/grid)*grid-r).addScaledVector(lightUp,Math.round(u/grid)*grid-u);
    sun.target.position.copy(follow);
    // At night the lighting key follows the moon, on the opposite hemisphere.
    sun.position.copy(follow).addScaledVector(l,l.y<-.025?-75:75);sun.position.y=Math.max(sun.position.y,follow.y+6);
    // Hysteresis: ignore initialization stalls and dropped/background frames;
    // lower drawing resolution before destabilizing simulation or world LOD.
    if(raw>0 && frames>2){frameAvg+=(raw-frameAvg)*.065;stable+=Math.min(raw,.25);}
    if(!externalScale&&frames>12&&stable>2.1&&frameAvg>1/34&&autoScale>(quality==='low'?.53:.66)){autoScale=Math.max(quality==='low'?.53:.66,autoScale-.095);stable=0;resize();}
    else if(!externalScale&&stable>8&&frameAvg<1/56&&autoScale<1){autoScale=Math.min(1,autoScale+.04);stable=0;resize();}
  }
  // Local waterfront reflections, not a full-screen post effect. Skip the
  // second view outdoors away from the water, in lower presets, and on an
  // over-budget frame. Find the closest *actual loaded water patch* so the
  // pass does not depend on a duplicated generation seed or cell layout.
  const mirrorCam=new T.PerspectiveCamera(), look=new T.Vector3(), wb=new T.Vector3(), plane=new T.Plane();
  const ce=new T.Vector4(), corner=new T.Vector4(), invProj=new T.Matrix4(), bounds=new T.Box3();
  let ao=null, aoActive=false, mainCalls=0, mainTris=0, rt=null, mirrorY=null, surveyAt=-1, mirrorAt=-1, reflectionDraws=0;
  function mirrorPass() {
    reflectionDraws=0;
    if(quality!=='ultra'||region!=='shanghai'||frameAvg>1/38||camera.position.y<.3) {
      fxU.riverGain.value=0;surveyAt=-1;return;
    }
    if(age-surveyAt>.28||surveyAt<0) {
      surveyAt=age;mirrorY=null;let nearest=46*46;
      scene.traverseVisible(obj=>{
        if(!obj.isMesh||obj.material!==materials.water||!obj.geometry.attributes.position) return;
        const g=obj.geometry;if(!g.boundingBox) g.computeBoundingBox();
        bounds.copy(g.boundingBox).applyMatrix4(obj.matrixWorld);
        const pt=camera.position, dx=Math.max(bounds.min.x-pt.x,pt.x-bounds.max.x,0), dz=Math.max(bounds.min.z-pt.z,pt.z-bounds.max.z,0);
        const dist=dx*dx+dz*dz;if(dist<nearest){nearest=dist;mirrorY=bounds.getCenter(wb).y;}
      });
    }
    if(mirrorY==null||camera.position.y-mirrorY<.15){fxU.riverGain.value=0;return;}
    if(rt&&age-mirrorAt<.14&&fxU.riverGain.value>0)return;
    if(!rt){rt=new T.WebGLRenderTarget(384,224,{type:floatRT?T.HalfFloatType:T.UnsignedByteType,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,stencilBuffer:false});
      rt.texture.name='Atlas local river reflection';}
    mirrorAt=age;camera.updateMatrixWorld();camera.getWorldDirection(look);look.y*=-1;
    mirrorCam.position.copy(camera.position);mirrorCam.position.y=2*mirrorY-camera.position.y;
    mirrorCam.up.set(0,1,0).applyQuaternion(camera.quaternion);mirrorCam.up.y*=-1;
    mirrorCam.lookAt(look.add(mirrorCam.position));mirrorCam.updateMatrixWorld();
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    // Lengyel's oblique near plane: reject geometry below the reflective
    // surface without changing material defines for the normal scene pass.
    plane.normal.set(0,1,0);plane.constant=-mirrorY-.015;
    plane.applyMatrix4(mirrorCam.matrixWorldInverse);
    ce.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    invProj.copy(mirrorCam.projectionMatrix).invert();
    corner.set(Math.sign(ce.x),Math.sign(ce.y),1,1).applyMatrix4(invProj);
    const denom=ce.dot(corner);if(Math.abs(denom)<1e-5){fxU.riverGain.value=0;return;}
    ce.multiplyScalar(2/denom);
    const e=mirrorCam.projectionMatrix.elements;
    e[2]=ce.x;e[6]=ce.y;e[10]=ce.z+1;e[14]=ce.w;
    mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();
    fxU.riverVP.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
    const prev=renderer.getRenderTarget(),shadowAuto=renderer.shadowMap.autoUpdate,shadowUpdate=renderer.shadowMap.needsUpdate;
    const waterVisible=materials.water.visible, showRain=rain.visible, showSnow=snow.visible;
    // Never sample an active render target. Mirror has its own depth buffer
    // but reuses the main light's shadow atlas, not a second shadow pass.
    fxU.riverTexture.value=null;fxU.riverGain.value=0;materials.water.visible=false;
    rain.visible=false;snow.visible=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
    try {
      renderer.setRenderTarget(rt);renderer.render(scene,mirrorCam);reflectionDraws=renderer.info.render.calls;
    } finally {
      renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=shadowAuto;renderer.shadowMap.needsUpdate=shadowUpdate;
      materials.water.visible=waterVisible;rain.visible=showRain;snow.visible=showSnow;
    }
    fxU.riverTexture.value=rt.texture;fxU.riverGain.value=1;
  }
  function render(){
    if(disposed)return;
    mirrorPass();
    // Hysteresis avoids reallocating/switching paths every other frame. The
    // depth-LDR fallback is the single-pass lit scene, not a blank stage.
    aoActive=quality==='ultra'&&floatRT&&renderer.capabilities.isWebGL2&&
      frameAvg<(aoActive?1/31:1/48)&&canvas.width*canvas.height<=2400000;
    if(aoActive){
      if(!ao)ao=makeObscurance();
      const w=canvas.width,h=canvas.height;
      if(ao.target.width!==w||ao.target.height!==h)ao.target.setSize(w,h);
      ao.uniforms.viewport.value.set(w,h);
      ao.uniforms.frustum.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
      ao.uniforms.nearFar.value.set(camera.near,camera.far);
      const dest=renderer.getRenderTarget();
      try {renderer.setRenderTarget(ao.target);renderer.render(scene,camera);
        mainCalls=renderer.info.render.calls;mainTris=renderer.info.render.triangles;
      } finally {renderer.setRenderTarget(dest);}
      renderer.render(ao.scene,ao.camera);mainCalls+=renderer.info.render.calls;
    } else {renderer.render(scene,camera);mainCalls=renderer.info.render.calls;mainTris=renderer.info.render.triangles;}
    frames++;
  }
  function stats(){return {quality,region,weather,hour,frames,drawCalls:mainCalls+reflectionDraws,obscurance:aoActive,reflectionActive:fxU.riverGain.value>0,reflectionDraws,triangles:mainTris,
    textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,frameMs:Math.round(frameAvg*10000)/10,
    pixelRatio:bufferRatio,bufferWidth:canvas.width,bufferHeight:canvas.height,webgl2:renderer.capabilities.isWebGL2,
    probe:!!scene.environment,shadowSize:sun.castShadow?sun.shadow.mapSize.x:0,wetness};}
  function dispose(){
    if(disposed)return;disposed=true;
    for(const obj of [sky,rain,snow]){obj.geometry.dispose();obj.material.dispose();scene.remove(obj);}
    scene.remove(hemi,sun,sun.target);scene.environment=null;fxU.riverTexture.value=null;ao?.dispose();rt?.dispose();probe?.dispose();field.dispose();
    for(const m of Object.values(materials))m.dispose();sun.shadow.dispose();renderer.dispose();
  }
  setQuality('high');relight();update(0,camera.position);
  return {scene,camera,renderer,materials,setRegion,setQuality,setResolutionScale,setWeather,setTime,update,render,resize,dispose,stats};
}
