/** ATLAS — physically based forward renderer. The sky, surface scans, and their
 * fallbacks are local, lazily fetched after world entry. No runtime CDN. */
import * as T from '../../js/vendor/three-r160.1.mjs';
import {localPracticals} from './lighting/practicals.mjs';
import {capturedSky} from './lighting/captured-sky.mjs';
import {createSurfaces} from './lighting/surfaces.mjs';
import {lowEconomyMonitor} from './lighting/low-economy.mjs';
import {createAtlasAssetKit} from './asset-loader.mjs';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (a, b, x) => { const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const REGION = {
  tokyo:    { air: 0xd4c6b2, zenith: 0x477d9f, fog: .0034, wind: 1.2, aspect: .22, hills: .065 },
  shanghai: { air: 0xc2ccce, zenith: 0x6c94a7, fog: .0041, wind: 1.8, aspect: -.10, hills: .012 },
  seoul:    { air: 0xd6c4a7, zenith: 0x5985a2, fog: .0030, wind: 1.0, aspect: .14, hills: .122 }
};
const QUALITY = {
  low:    { dpr: .85, pixels: 580000, shadow: 512,    particles: .22, range: 420 },
  medium: { dpr: 1.2, pixels: 1280000,shadow: 1024,  particles: .48, range: 510 },
  high:   { dpr: 1.5, pixels: 2073600,shadow: 1536, particles: .77, range: 660 },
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
        p=q+cameraPosition;${rain?'p+=endTip*vec3(-.026*wind,.10+phase*.13,0.);':''}
        vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        ${!rain?'gl_PointSize=clamp(pixelScale*(18.+phase*12.)/max(1.,-mv.z),1.0,4.5);':''}
        visibility=level*(1.-smoothstep(.32,.50,max(abs(q.x/span.x),abs(q.z/span.z))))*smoothstep(1.10,2.80,-mv.z); }`,
    fragmentShader:`varying float visibility;void main(){float a=visibility*${rain?'.21':'.70'};
      ${!rain?'a*=1.-smoothstep(.22,.5,length(gl_PointCoord-.5));':''}
      gl_FragColor=vec4(${rain?'vec3(.73,.81,.83)':'vec3(.88,.91,.97)'},a);
      #include <colorspace_fragment>
    }`});
  const obj=rain?new T.LineSegments(geom,mat):new T.Points(geom,mat);
  obj.name='Atlas '+kind;obj.frustumCulled=false;obj.renderOrder=1100;obj.visible=false;
  obj.userData.count=count*n;return obj;
}

// High/Ultra radiance resolve: contact occlusion, a low altitude aerosol layer,
// and contrast-adaptive edge coverage. Reconstruct view-space positions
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
  Object.assign(uniforms,{viewToWorld:uniform(new T.Matrix4()),keyDirection:uniform(new T.Vector3()),keyTint:uniform(color(0xffffff)),airDensity:uniform(0)});
  const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 atlasUv;void main(){atlasUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 atlasUv;/* Explicit sampler precision: mediump depth caused visible angular bands
      on WebKit/WPE after perspective reconstruction. */
      uniform highp sampler2D radiance,depthBuff;uniform vec2 viewport,frustum,nearFar;
      uniform mat4 viewToWorld;uniform vec3 keyDirection,keyTint;uniform float airDensity;
      float guide(vec3 rgb){float y=dot(rgb,vec3(.2126,.7152,.0722));return y/(1.+y);}
      vec3 fromDepth(vec2 uv,float d){
        float z=(nearFar.x*nearFar.y)/(nearFar.y+d*(nearFar.x-nearFar.y));
        return vec3((2.*uv-1.)*frustum*z,-z);
      }
      void main(){
        vec2 uv=atlasUv;vec3 base=texture2D(radiance,uv).rgb;
        // Offscreen HDR does not inherit the canvas antialias flag. Estimate
        // subpixel coverage only along high-contrast edges; leave texture
        // detail alone. Relative luminance is compressed for the edge test.
        vec2 px=1./viewport;
        vec3 A=texture2D(radiance,uv-vec2(px.x,0.)).rgb,B=texture2D(radiance,uv+vec2(px.x,0.)).rgb;
        vec3 C=texture2D(radiance,uv-vec2(0.,px.y)).rgb,D=texture2D(radiance,uv+vec2(0.,px.y)).rgb;
        float g=guide(base),ga=guide(A),gb=guide(B),gc=guide(C),gd=guide(D);
        float curvature=abs(g-.25*(ga+gb+gc+gd));
        float spread=max(max(ga,gb),max(gc,gd))-min(min(ga,gb),min(gc,gd));
        if(spread>.16&&curvature>.048){
          // Follow the brighter edge only by a subpixel. Never apply a full
          // box filter, which would erase lettering and thin geometry.
          vec2 direction=vec2(gc-gd,gb-ga);
          direction/=max(max(abs(direction.x),abs(direction.y)),.0001);
          vec3 a=texture2D(radiance,uv-px*direction*.42).rgb;
          vec3 b=texture2D(radiance,uv+px*direction*.42).rgb;
          base=mix(base,.5*(a+b),.60);
        }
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
        if(depth<.99999){
          vec3 ray=mat3(viewToWorld)*normalize(p);
          float altitude=max(0.,(viewToWorld[3].y+(viewToWorld*vec4(p,1.)).y)*.5);
          float rayDist=length(p);float forward=pow(max(dot(ray,keyDirection),0.),5.);
          // Exponential near-ground aerosol. Primarily forward-scattered;
          // density falls off with height and is negligible at arm's length.
          float trans=1.-exp(-airDensity*max(rayDist-4.,0.)*exp(-altitude*.071));
          base+=keyTint*trans*(.05+.76*forward);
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
  // Half-float color output is optional on WebGL 1 and WebGL 2.
  const floatRT=renderer.capabilities.isWebGL2?renderer.extensions.has('EXT_color_buffer_float'):
    (renderer.extensions.has('OES_texture_half_float')&&renderer.extensions.has('EXT_color_buffer_half_float'));
  const clock=uniform(0), skyU={clock,topTint:uniform(color(0x6284a2)),airTint:uniform(color(0xbfb7a1)),
    sunVec:uniform(new T.Vector3(.6,.32,.73).normalize()),overcast:uniform(0),daylight:uniform(1),hills:uniform(.07)};
  const fxU={clock, time:clock,night:uniform(0), rain:uniform(0),wet:uniform(0),snow:uniform(0),wind:uniform(1),pixelScale:uniform(1),
    mirrorPlane:uniform(new T.Vector4(0,1,0,0)),riverTexture:uniform(null),riverVP:uniform(new T.Matrix4()),riverGain:uniform(0)};
  const skyRig=capturedSky(renderer,scene,skyU,floatRT),sky=skyRig.mesh, rain=makeWeather('rain',fxU), snow=makeWeather('snow',fxU);
  const practicals=localPracticals(scene),kit=createAtlasAssetKit(T,{anisotropy:Math.min(6,anisotropy)}),materials=createSurfaces(kit,field,fxU);
  const shLight=new T.LightProbe(skyRig.diffuseSH,1);
  shLight.name='ATLAS · low-tier incident sky radiance';scene.add(shLight);shLight.visible=false;
  const reflective=[materials.water,materials.glass,materials.metal,materials.road,materials.sidewalk,materials.windowLit];
  const economy=lowEconomyMonitor();
  let envPolicy=null,prevProbe=undefined;
  function applyEnvironment(){
    skyRig.sync(!economy.active);const tex=skyRig.texture;
    const compact=quality==='low'||!tex;
    shLight.visible=compact&&skyRig.loaded;
    const policy=economy.active?'economy':compact?'compact':'full';
    if(prevProbe===tex&&envPolicy===policy)return;
    envPolicy=policy;prevProbe=tex;scene.environment=compact?null:tex;
    for(const m of reflective){
      const explicit=compact&&!economy.active?tex:null;
      if(m.envMap!==explicit){m.envMap=explicit;m.needsUpdate=true;}
    }
  }
  const hemi=new T.HemisphereLight(0xe4eefa,0x997b68,1.4),sun=new T.DirectionalLight(0xffdfbc,2.4);
  sun.name='Atlas sun / moon'; hemi.name='Atlas bounced skylight';
  const sc=sun.shadow.camera;sc.left=sc.bottom=-30;sc.right=sc.top=30;sc.near=.25;sc.far=150;sc.updateProjectionMatrix();
  sun.shadow.bias=-.00017;sun.shadow.normalBias=.027;
  scene.add(sky,rain,snow,hemi,sun,sun.target);
  let region='tokyo', quality='medium', weather='clear', hour=17,disposed=false;
  let age=0,rainRate=0,snowRate=0,haze=0,cover=0,wetness=0,frameAvg=1/60,stable=0,autoScale=1,externalScale=false;
  let width=0,height=0,bufferRatio=-1,frames=0,envTick=1,lastShadow=-1,stillFrame=true,replay=false;
  const baseSky=color(0xffffff), baseAir=color(0xffffff), fogTint=color(0xffffff), sunTone=color(0xffffff), hemiTone=color(0xffffff);
  const dayBlue=color(0xaac9ed),gold=color(0xffab71), ivory=color(0xfff5de), moon=color(0x9cb3e4),
    twilight=color(0xcfa88a), nightTop=color(0x172844), nightAir=color(0x43536a), cloudGrey=color(0x9daab2),
    duskTop=color(0x536d88), greyBlue=color(0x8993a0),groundDay=color(0x84776e),groundNight=color(0x596070);
  const shadowUp=new T.Vector3(0,1,0), lightRight=new T.Vector3(),lightUp=new T.Vector3(),follow=new T.Vector3();

  function resize(w=canvas.clientWidth||canvas.parentElement?.clientWidth||1,h=canvas.clientHeight||canvas.parentElement?.clientHeight||1) {
    if(disposed) return;
    const cfg=QUALITY[quality]; w=clamp(Math.round(w)||1,1,16384);h=clamp(Math.round(h)||1,1,16384);
    const usual=Math.min(globalThis.devicePixelRatio||1,cfg.dpr,Math.sqrt(cfg.pixels/(w*h)))*autoScale;
    const dpr=economy.active?clamp(Math.min(usual,.60,Math.sqrt(145000/(w*h))),.22,.60):clamp(usual,.32,2);
    if(width===w&&height===h&&Math.abs(dpr-bufferRatio)<.008) return;
    replay=false;width=w;height=h;bufferRatio=dpr;renderer.setDrawingBufferSize(w,h,dpr);
    camera.aspect=w/h;camera.updateProjectionMatrix();fxU.pixelScale.value=dpr;
  }
  function setQuality(value) {
    if(!Object.hasOwn(QUALITY,value)||disposed) return;
    quality=value;replay=false;economy.reset();practicals.setEnabled(true);
    materials.metal.metalness=.83;
    // Even Low keeps local contact shadows and a roughness-filtered light probe.
    // Reduce refresh frequency and footprint instead of erasing material identity.
    envTick=1;
    if(!['high','ultra'].includes(value)&&ao){ao.dispose();ao=null;aoActive=false;}
    if(!['high','ultra'].includes(value)&&rt){fxU.riverTexture.value=null;fxU.riverGain.value=0;rt.dispose();rt=null;}
    const cfg=QUALITY[value], size=Math.min(cfg.shadow,renderer.capabilities.maxTextureSize);
    renderer.shadowMap.enabled=!!size;renderer.shadowMap.needsUpdate=!!size;lastShadow=-1;sun.castShadow=!!size;
    if(sun.shadow.map && (!size||sun.shadow.map.width!==size)) {sun.shadow.map.dispose();sun.shadow.map=null;}
    if(size) sun.shadow.mapSize.set(size,size);
    const reach=value==='low'?16:value==='medium'?24:32;
    sc.left=sc.bottom=-reach;sc.right=sc.top=reach;sc.updateProjectionMatrix();
    for(const obj of [rain,snow]) {
      const n=Math.floor(cfg.particles*obj.userData.count);obj.geometry.setDrawRange(0,obj===rain?n-n%2:n);
    }
    camera.far=cfg.range;camera.updateProjectionMatrix();autoScale=1;externalScale=false;stable=0;frameAvg=1/60;resize();
  }
  function enterEconomy(){
    // Low can still overload a software GPU. Preserve the photographic
    // surfaces, static/procedural contact cues and sky irradiance; remove
    // extra scene traversals and per-fragment lighting/shadow work instead.
    renderer.shadowMap.enabled=false;renderer.shadowMap.needsUpdate=false;
    sun.castShadow=false;lastShadow=-1;
    if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
    practicals.setEnabled(false);
    materials.metal.metalness=.38; // retain readable metal without specular IBL
    for(const obj of [rain,snow]){
      const n=Math.floor(.035*obj.userData.count);obj.geometry.setDrawRange(0,obj===rain?n-n%2:n);
    }
    envTick=1;replay=false;resize();
  }
  function setResolutionScale(value) {
    if(!Number.isFinite(value)) return;
    externalScale=true;autoScale=clamp(value,.45,1);resize();
  }
  function setRegion(value) {
    if(Object.hasOwn(REGION,value)){replay=false;region=value;envTick=1;surveyAt=-1;fxU.riverGain.value=0;}
  }
  function setTime(h) {if(Number.isFinite(h)){replay=false;hour=((h%24)+24)%24;envTick=1;}}
  function setWeather(w,{immediate=false}={}) {
    if(!Object.hasOwn(WET,w))return;
    replay=false;weather=w;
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
    sf.applyAxisAngle(shadowUp,rg.aspect); // Lane orientation relative to local solar azimuth.
    const darkness=1-daylight;fxU.night.value=darkness;
    baseSky.setHex(rg.zenith).lerp(duskTop,evening*.56).lerp(nightTop,darkness).lerp(greyBlue,cover*.63*daylight);
    baseAir.setHex(rg.air).lerp(twilight,evening*.66).lerp(nightAir,darkness).lerp(cloudGrey,cover*.70*daylight);
    skyU.topTint.value.copy(baseSky); skyU.airTint.value.copy(baseAir);skyU.hills.value=rg.hills;
    skyU.daylight.value=daylight;skyU.overcast.value=cover;
    scene.fog.color.copy(fogTint.copy(baseAir).lerp(baseSky,.12));
    scene.fog.density=rg.fog*(1.0+haze*4.2+(1-daylight)*.31);
    // Moon bounce preserves silhouettes and ground readability in full night.
    hemiTone.copy(dayBlue).lerp(nightAir,darkness*.72).lerp(cloudGrey,cover*.29);
    hemi.color.copy(hemiTone);hemi.groundColor.copy(groundDay).lerp(groundNight,darkness);
    const skyFill=(skyRig.loaded&&floatRT) ? .12 : .46;
    hemi.intensity=(.28+.24*high)*daylight+.13*darkness+cover*.18+skyFill;
    sun.color.copy(sunTone.copy(gold).lerp(ivory,high).lerp(moon,darkness));
    sun.intensity=(2.85+2.05*high)*daylight*(1.-cover*.89)+.20*darkness;
    if(economy.active){
      // Without the shadow map, do not pour a full direct sun into occluded
      // awnings. Scanned AO and authored contact meshes remain intact.
      sun.intensity*=.55;hemi.intensity+=.12*daylight;
    }
    renderer.toneMappingExposure=.98+evening*.085+darkness*.39;
    materials.lamp.emissiveIntensity=.68+2.65*darkness+cover*.36;
    materials.windowLit.emissiveIntensity=.38+1.66*darkness+cover*.15;
    fxU.wind.value=rg.wind*(1+rainRate*.9+snowRate*.3);
    renderer.setClearColor(scene.fog.color);
  }
  function update(dt, playerPosition) {
    if(disposed) return;
    const raw=Number.isFinite(dt)?clamp(dt,0,1):0;
    if(quality==='low'&&!economy.active&&economy.sample(raw))enterEconomy();
    replay=false;stillFrame=raw===0;const step=Math.min(.12,raw);age+=step;fxU.clock.value=age;
    if(sun.castShadow && (step===0||age-lastShadow>(quality==='ultra'?.065:quality==='high'?.095:quality==='low'?.31:.16))){
      renderer.shadowMap.needsUpdate=true;lastShadow=age;
    }
    const trg=WET[weather], f=1-Math.exp(-step*.91), g=1-Math.exp(-step*(weather==='rain'?.7:.18));
    rainRate+=(trg[0]-rainRate)*f;snowRate+=(trg[1]-snowRate)*f;haze+=(trg[2]-haze)*f;cover+=(trg[3]-cover)*f;
    wetness+=((trg[0]+trg[1]*.18)-wetness)*g;
    fxU.wet.value=wetness;fxU.snow.value=snowRate;fxU.rain.value=rainRate;
    rain.visible=rainRate>.012;snow.visible=snowRate>.012;
    envTick+=step;if(envTick>=.12){relight();envTick=0;}
    practicals.update(age,step,camera,skyU.daylight.value,cover);
    // Snap the shadow focus in *light space* rather than world axes to keep
    // stationary geometry from crawling across shadow texels during movement.
    const focus=playerPosition||camera.position;
    follow.set(Number.isFinite(focus.x)?focus.x:0,Number.isFinite(focus.y)?focus.y:0,Number.isFinite(focus.z)?focus.z:0);
    const l=skyU.sunVec.value;lightRight.crossVectors(shadowUp,l).normalize();lightUp.crossVectors(l,lightRight).normalize();
    const grid=(sc.right-sc.left)/Math.max(1,sun.shadow.mapSize.x), r=follow.dot(lightRight),u=follow.dot(lightUp);
    follow.addScaledVector(lightRight,Math.round(r/grid)*grid-r).addScaledVector(lightUp,Math.round(u/grid)*grid-u);
    sun.target.position.copy(follow);
    // At night the lighting key follows the moon, on the opposite hemisphere.
    sun.position.copy(follow).addScaledVector(l,l.y<-.025?-75:75);sun.position.y=Math.max(sun.position.y,follow.y+6);
    // Hysteresis: ignore initialization stalls and dropped/background frames;
    // lower drawing resolution before destabilizing simulation or world LOD.
    if(raw>0 && frames>2){frameAvg+=(raw-frameAvg)*.065;stable+=Math.min(raw,.25);}
    if(!economy.active&&!externalScale&&frames>12&&stable>2.1&&frameAvg>1/34&&autoScale>(quality==='low'?.53:.66)){autoScale=Math.max(quality==='low'?.53:.66,autoScale-.095);stable=0;resize();}
    else if(!economy.active&&!externalScale&&stable>8&&frameAvg<1/56&&autoScale<1){autoScale=Math.min(1,autoScale+.04);stable=0;resize();}
  }
  // Local river/wet-pavement reflections, not a full-screen post effect. Skip the
  // second view outdoors away from a wet plane, in lower presets, and on an
  // over-budget frame. Find the closest *actual loaded water patch* so the
  // pass does not depend on a duplicated generation seed or cell layout.
  const lastPhotoView=new T.Matrix4(),lastPhotoProjection=new T.Matrix4();
  const lastRefPos=new T.Vector3(Infinity,0,0),lastRefAim=new T.Quaternion();
  const mirrorCam=new T.PerspectiveCamera(),look=new T.Vector3(),plane=new T.Plane(),surfacePlane=new T.Plane();
  const downRay=new T.Raycaster(),hits=[],point=new T.Vector3(),faceNormal=new T.Vector3(),normalMat=new T.Matrix3();
  downRay.ray.direction.set(0,-1,0);
  const ce=new T.Vector4(), corner=new T.Vector4(), invProj=new T.Matrix4(), bounds=new T.Box3();
  let ao=null, aoActive=false, mainCalls=0, mainTris=0, rt=null, hasPlane=false, surveyAt=-1, mirrorAt=-1, reflectionDraws=0;
  function mirrorPass() {
    reflectionDraws=0;
    if((quality!=='ultra'&&quality!=='high')||(region!=='shanghai'&&wetness<.15)||(!stillFrame&&frameAvg>(fxU.riverGain.value>0?1/23:1/32))||camera.position.y<.3) {
      fxU.riverGain.value=0;surveyAt=-1;return;
    }
    if(age-surveyAt>.28||surveyAt<0) {
      surveyAt=age;hasPlane=false;let nearest=46*46;
      scene.traverseVisible(obj=>{
        if(!obj.isMesh||!obj.geometry.attributes.position)return;
        const water=obj.material===materials.water;
        if(!water&&!(wetness>.15&&!obj.isInstancedMesh&&(obj.material===materials.road||obj.material===materials.sidewalk)))return;
        const g=obj.geometry;if(!g.boundingBox) g.computeBoundingBox();
        obj.updateWorldMatrix(true,false);bounds.copy(g.boundingBox).applyMatrix4(obj.matrixWorld);
        // The district has a distant world-fill plane; it must never become
        // the reflecting street beneath the player. Prefer actual local faces.
        if(bounds.max.x-bounds.min.x>180||bounds.max.z-bounds.min.z>180)return;
        const pt=camera.position,dx=Math.max(bounds.min.x-pt.x,pt.x-bounds.max.x,0),dz=Math.max(bounds.min.z-pt.z,pt.z-bounds.max.z,0);
        const horizontal=dx*dx+dz*dz;if(horizontal>nearest||(!water&&horizontal>15*15))return;
        const sx=clamp(pt.x,bounds.min.x+.001,bounds.max.x-.001),sz=clamp(pt.z,bounds.min.z+.001,bounds.max.z-.001);
        downRay.ray.origin.set(sx,Math.max(pt.y+1,bounds.max.y+1),sz);
        hits.length=0;downRay.intersectObject(obj,false,hits);const hit=hits[0];if(!hit||!hit.face)return;
        faceNormal.copy(hit.face.normal).applyNormalMatrix(normalMat.getNormalMatrix(obj.matrixWorld));if(faceNormal.y<.74)return;
        const score=horizontal+.09*Math.abs(pt.y-hit.point.y-1.7)+(water?0:.035);
        if(score<nearest){
          nearest=score;hasPlane=true;point.copy(hit.point);
          surfacePlane.setFromNormalAndCoplanarPoint(faceNormal,point);
        }
      });
    }
    if(!hasPlane||surfacePlane.distanceToPoint(camera.position)<.15){fxU.riverGain.value=0;return;}
    const interval=frameAvg>1/42?.23:.14;
    const moved=lastRefPos.distanceToSquared(camera.position)>.45||Math.abs(lastRefAim.dot(camera.quaternion))<.993;
    if(rt&&!stillFrame&&!moved&&age-mirrorAt<interval&&fxU.riverGain.value>0)return;
    if(!rt){rt=new T.WebGLRenderTarget(384,224,{type:floatRT?T.HalfFloatType:T.UnsignedByteType,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,stencilBuffer:false});
      rt.texture.name='Atlas local river reflection';}
    mirrorAt=age;lastRefPos.copy(camera.position);lastRefAim.copy(camera.quaternion);camera.updateMatrixWorld();
    const n=surfacePlane.normal;
    fxU.mirrorPlane.value.set(n.x,n.y,n.z,surfacePlane.constant);
    camera.getWorldDirection(look).reflect(n);
    mirrorCam.position.copy(camera.position).addScaledVector(n,-2*surfacePlane.distanceToPoint(camera.position));
    mirrorCam.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(n);
    mirrorCam.lookAt(look.add(mirrorCam.position));mirrorCam.updateMatrixWorld();
    // Limit the *reflected* district's depth budget. Mirror UV projection is
    // unchanged; the horizon is supplied by the roughness-filtered sky.
    mirrorCam.fov=camera.fov;mirrorCam.aspect=camera.aspect;mirrorCam.zoom=camera.zoom;
    mirrorCam.near=camera.near;mirrorCam.far=Math.min(camera.far,wetness>.15?115:200);mirrorCam.updateProjectionMatrix();
    // Lengyel's oblique near plane: reject geometry below the reflective
    // surface without changing material defines for the normal scene pass.
    plane.copy(surfacePlane);plane.constant-=.015;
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
    replay=false;applyEnvironment();
    mirrorPass();
    // Hysteresis avoids reallocating/switching paths every other frame. The
    // depth-LDR fallback is the single-pass lit scene, not a blank stage.
    aoActive=(quality==='ultra'||quality==='high')&&floatRT&&renderer.capabilities.isWebGL2&&
      (stillFrame||frameAvg<(aoActive?1/31:1/48))&&canvas.width*canvas.height<=2400000;
    if(aoActive){
      if(!ao)ao=makeObscurance();
      const w=canvas.width,h=canvas.height;
      if(ao.target.width!==w||ao.target.height!==h)ao.target.setSize(w,h);
      ao.uniforms.viewport.value.set(w,h);
      ao.uniforms.frustum.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
      ao.uniforms.nearFar.value.set(camera.near,camera.far);
      camera.updateMatrixWorld();ao.uniforms.viewToWorld.value.copy(camera.matrixWorld);
      ao.uniforms.keyDirection.value.copy(skyU.sunVec.value);
      ao.uniforms.keyTint.value.copy(sun.color).multiplyScalar(skyU.daylight.value*(1.-cover*.79));
      ao.uniforms.airDensity.value=.0025*(1.+2.1*haze);
      const dest=renderer.getRenderTarget();
      try {renderer.setRenderTarget(ao.target);renderer.render(scene,camera);
        mainCalls=renderer.info.render.calls;mainTris=renderer.info.render.triangles;
      } finally {renderer.setRenderTarget(dest);}
      renderer.render(ao.scene,ao.camera);mainCalls+=renderer.info.render.calls;lastPhotoView.copy(camera.matrixWorld);lastPhotoProjection.copy(camera.projectionMatrix);replay=true;
    } else {renderer.render(scene,camera);mainCalls=renderer.info.render.calls;mainTris=renderer.info.render.triangles;}
    frames++;
  }
  // Browsers discard the onscreen WebGL drawing buffer between tasks. In
  // paused High/Ultra photo mode the last full-res linear beauty and depth
  // are still owned by us. Re-present those exact pixels in one draw rather
  // than repeating hundreds of scene/reflection calls to export a PNG.
  function presentLastFrame(){
    if(disposed||!replay||!aoActive||!ao||ao.target.width!==canvas.width||ao.target.height!==canvas.height)return false;
    camera.updateMatrixWorld();
    if(!lastPhotoView.equals(camera.matrixWorld)||!lastPhotoProjection.equals(camera.projectionMatrix))return false;
    renderer.render(ao.scene,ao.camera);return true;
  }
  function stats(){return {photographicSky:skyRig.loaded,skyCaptures:skyRig.count,practicals:practicals.count,quality,region,weather,hour,frames,drawCalls:mainCalls+reflectionDraws,obscurance:aoActive,reflectionActive:fxU.riverGain.value>0,reflectionDraws,triangles:mainTris,
    textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,frameMs:Math.round(frameAvg*10000)/10,
    pixelRatio:bufferRatio,bufferWidth:canvas.width,bufferHeight:canvas.height,webgl2:renderer.capabilities.isWebGL2,
    probe:!economy.active&&!!skyRig.texture,irradianceMode:shLight.visible?(economy.active?'SH9 / diffuse economy':'SH9 / selective specular'):'full material IBL',shadowSize:sun.castShadow?sun.shadow.mapSize.x:0,wetness,
    economyActive:economy.active,economySamples:economy.samples};}
  function dispose(){
    if(disposed)return;disposed=true;
    for(const obj of [rain,snow]){obj.geometry.dispose();obj.material.dispose();scene.remove(obj);}
    scene.remove(sky,shLight,hemi,sun,sun.target);skyRig.dispose();practicals.dispose();kit.dispose();scene.environment=null;fxU.riverTexture.value=null;ao?.dispose();rt?.dispose();field.dispose();
    for(const m of Object.values(materials))m.dispose();sun.shadow.dispose();renderer.dispose();
  }
  setQuality('high');relight();update(0,camera.position);
  return {scene,camera,renderer,materials,get economyActive(){return economy.active;},get ready(){return Promise.all([skyRig.ready,kit.ready]);},setRegion,setQuality,setResolutionScale,setWeather,setTime,update,render,presentLastFrame,resize,dispose,stats};
}
