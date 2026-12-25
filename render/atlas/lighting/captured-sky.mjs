// Compact photographic daylight, shared by the visible sky and reflection probe.
// Radiance source, encoding, daylight assumptions and attribution: SOURCES.md.
import * as T from '../../../js/vendor/three-r160.1.mjs';

const PI=Math.PI, TAU=2*PI;
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const decode=Array.from({length:256},(_,n)=>(2**(n*6/255)-1)/8);
const HALF=[47.988/90,4.21875/90];
const luma=[.2126,.7152,.0722];

export const skyVert=`varying vec3 atlasRay;void main(){atlasRay=position;
  vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=clip.xyww;}`;
export const skyFrag=`varying vec3 atlasRay;
uniform sampler2D photoDay,photoDusk,photoNight;
uniform vec3 topTint,airTint,sunVec;
uniform float overcast,daylight,hills,photoReady;
vec3 readPlate(sampler2D tex,float u,float h,float elevation,float source){
  float t=h<elevation ? source*h/elevation : source+(1.-source)*(h-elevation)/(1.-elevation);
  return (exp2(texture2D(tex,vec2(fract(u),clamp(t,.002,.998))).rgb*6.)-1.)*.125;
}
void main(){
  vec3 d=normalize(atlasRay);
  float sunElev=clamp(asin(clamp(sunVec.y,-1.,1.))*.63661977,.035,.93);
  float h=asin(clamp(d.y,0.,1.))*.63661977;
  float u=(atan(d.z,d.x)-atan(sunVec.z,sunVec.x))*.15915494+.5;
  float dayMix=smoothstep(.045,.44,sunElev);
  vec3 daylightSky=mix(readPlate(photoDusk,u,h,sunElev,.046875),readPlate(photoDay,u,h,sunElev,.53320),dayMix);
  daylightSky=mix(mix(airTint*1.45,topTint*1.9,pow(max(d.y,0.),.44)),daylightSky,photoReady);
  float v=dot(daylightSky,vec3(.2126,.7152,.0722));
  vec3 cloudSky=mix(daylightSky,vec3(.77,.84,.93)*(.26+.74*v),.84);
  vec3 sky=mix(daylightSky,cloudSky,overcast*.85);
  vec3 night=mix(vec3(.024,.034,.059),vec3(.003,.008,.020),sqrt(clamp(d.y,0.,1.)))*(.55+.45*min(v,1.));
  // City skyglow obscures stars near the horizon. Only retain the faint
  // measured night radiance higher up, never a galaxy composited on the city.
  vec3 stars=(exp2(texture2D(photoNight,vec2(fract(atan(d.z,d.x)*.15915494+.5),clamp(h,.002,.998))).rgb*6.)-1.)*.125;
  night+=stars*vec3(.011,.018,.030)*(.2+.8*smoothstep(.06,.42,h))*photoReady*(1.-.82*overcast);
  sky=mix(night,sky,daylight);
  float mu=max(0.,dot(d,sunVec)),occlusion=1.-overcast*.96;
  float disc=smoothstep(.999979,.999994,mu);
  sky+=vec3(8.,5.6,3.4)*(disc+.028*pow(mu,380.))*daylight*occlusion;
  float moon=dot(d,normalize(-sunVec+vec3(.02,.01,-.05)));
  sky+=vec3(.54,.67,.90)*smoothstep(.999972,.999994,moon)*(1.-daylight)*occlusion;
  float az=atan(d.z,d.x), ridge=hills*(.38+.24*sin(3.*az+.3)+.16*sin(7.*az-.4)+.06*sin(17.*az)+.017*sin(46.*az));
  sky=mix(sky,airTint*.62,(1.-smoothstep(ridge-.001,ridge+.001,d.y))*(1.-overcast*.45));
  gl_FragColor=vec4(max(sky,0.),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Derive roughness-filtered illumination from the *same* sky that is visible.
// Sunlight is supplied by a shadow-casting light: only the capped circumsolar
// glow is included here. Lower hemisphere estimates local street/ground bounce.
export function capturedSky(renderer,scene,u,floatRT) {
  const diffuseSH=new T.SphericalHarmonics3(),shBasis=new Float32Array(9),shDir=new T.Vector3(),shRGB=new T.Vector3();
  let dead=false,plates=null,prefilter=null,target=null,oldKey=-1,probeKey=-1,pending=true,numPlates=0,probeFailed=false;
  const a=new Uint8Array([0,0,0,255]),stub=new T.DataTexture(a,1,1);stub.needsUpdate=true;
  Object.assign(u,{photoDay:{value:stub},photoDusk:{value:stub},photoNight:{value:stub},photoReady:{value:0}});
  const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthFunc:T.LessEqualDepth,uniforms:u,vertexShader:skyVert,fragmentShader:skyFrag});
  const mesh=new T.Mesh(new T.SphereGeometry(1,20,10),mat);mesh.frustumCulled=false;mesh.renderOrder=1000;mesh.name='ATLAS · captured atmosphere';
  const textures=[];
  function load(key){
    return new Promise((resolve,reject)=>{
      const image=new Image();image.decoding='async';
      image.onload=()=>{
        if(dead)return resolve(null);
        const t=new T.Texture(image);t.wrapS=T.RepeatWrapping;t.generateMipmaps=true;
        t.colorSpace=T.NoColorSpace;t.needsUpdate=true;textures.push(t);
        const c=document.createElement('canvas');c.width=256;c.height=64;
        const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)return reject(new Error('no 2D sampling'));
        ctx.drawImage(image,0,0,256,64);resolve({t,p:ctx.getImageData(0,0,256,64).data});
      };
      image.onerror=()=>reject(new Error('sky plate unavailable'));
      image.src=new URL('./'+key+'-radiance.webp',import.meta.url).href;
    });
  }
  const ready=Promise.all(['day','dusk','night'].map(k=>load(k).catch(()=>null))).then(rows=>{
    if(dead)return;numPlates=rows.filter(Boolean).length;
    if(!rows[0]&&!rows[1])return;
    // One failed request should not discard the other daylight capture.
    const black={t:stub,p:new Uint8ClampedArray(256*64*4)};
    plates=[rows[0]||rows[1],rows[1]||rows[0],rows[2]||black];
    u.photoDay.value=plates[0].t;u.photoDusk.value=plates[1].t;u.photoNight.value=plates[2].t;u.photoReady.value=1;
  }).catch(()=>{}).finally(()=>{pending=false;});
  function sync(specular=true) {
    if(dead||!plates)return false;
    const sf=u.sunVec.value,e=Math.min(.93,Math.max(.035,Math.asin(sf.y)*2/PI)),day=u.daylight.value,cloud=u.overcast.value;
    const az=Math.atan2(sf.z,sf.x);
    // Do not convolve a cubemap per RAF. A changing clock/weather only
    // recaptures at perceptible thresholds; the visible sky remains continuous.
    const key=(((8+Math.round(az/.52))*8+Math.round(e*5))*4+Math.round(day*3))*4+Math.round(cloud*2);
    const updateSH=key!==oldKey,updateProbe=specular&&floatRT&&!probeFailed&&key!==probeKey;
    if(!updateSH&&!updateProbe)return true;
    oldKey=key;
    if(updateSH)diffuseSH.zero();
    const w=256,h=128,bytes=updateProbe?new Uint16Array(w*h*4):null,weight=smooth(.045,.44,e);
    // Cache column geometry outside the row loop: a reflection update does
    // not allocate arrays or evaluate a skyline of transcendental functions
    // per pixel. All this work occurs only when a threshold above is crossed.
    const sourceX=new Uint16Array(w),skyline=new Float32Array(w),facade=new Float32Array(w);
    const rgb=new Float32Array(3),skyWet=[.77,.84,.93],nightFloor=[.017,.024,.049];
    for(let x=0;x<w;x++){
      const theta=(x+.5)/w*TAU-PI,block=Math.floor((theta+PI)*11.25);
      sourceX[x]=((Math.floor(w*((theta-az)/TAU+.5))%w)+w)%w;
      skyline[x]=.055+.13*(.5+.5*Math.sin(block*76.78))+.045*(.5+.5*Math.sin(block*22.13+3));
      facade[x]=.5+.5*Math.sin(block*19.673);
    }
    for(let y=0;y<h;y++){
      const elev=(y+.5)/h*2-1,sy=Math.sin(elev*PI/2);
      const yIdx=HALF.map(value=>Math.min(63,Math.max(0,Math.floor(64*(1-(elev<e?value*elev/e:value+(1-value)*(elev-e)/(1-e))))))*w);
      const nightRow=Math.min(63,Math.max(0,Math.floor((1-elev)*64)))*w;
      const starGain=.016*(1-.82*cloud)*smooth(.06,.42,elev);
      for(let x=0;x<w;x++){
        const quadrature=y%8===4&&x%8===4;
        // Economy needs the same hemispherical irradiance, at only its 512
        // quadrature points. No radiance-map allocation or GPU convolution.
        if(!bytes&&!quadrature)continue;
        const q=(y*w+x)*4;
        if(skyline[x]>sy){
          const V=(.027+.028*facade[x]+.012*Math.max(0,sy))*(.23+.77*day);
          rgb[0]=V*1.13;rgb[1]=V*1.01;rgb[2]=V*.91;
        }else{
          const px=(yIdx[0]+sourceX[x])*4,dx=(yIdx[1]+sourceX[x])*4,nx=(nightRow+x)*4;
          for(let c=0;c<3;c++){
            const A=decode[plates[0].p[px+c]],B=decode[plates[1].p[dx+c]];
            rgb[c]=B+(A-B)*weight;
          }
          const L=rgb[0]*luma[0]+rgb[1]*luma[1]+rgb[2]*luma[2];
          for(let c=0;c<3;c++){
            const star=starGain*decode[plates[2].p[nx+c]];
            const clear=rgb[c]*(1-.72*cloud)+(.26+.74*L)*skyWet[c]*(.72*cloud);
            rgb[c]=(1-day)*(nightFloor[c]+star)+day*clear;
          }
        }
        // Solid-angle quadrature on a 32×16 stratified sphere. Each RGB SH
        // coefficient stores incident radiance; Three applies the cosine-lobe
        // irradiance convolution when evaluating a diffuse surface.
        if(updateSH&&quadrature){
          const theta=(x+.5)/w*TAU-PI,cosElev=Math.cos(elev*PI*.5);
          shDir.set(Math.cos(theta)*cosElev,sy,Math.sin(theta)*cosElev);
          T.SphericalHarmonics3.getBasisAt(shDir,shBasis);shRGB.fromArray(rgb);
          const omega=cosElev*TAU*PI*64/(w*h);
          for(let k=0;k<9;k++)diffuseSH.coefficients[k].addScaledVector(shRGB,shBasis[k]*omega);
        }
        if(bytes){for(let c=0;c<3;c++)bytes[q+c]=T.DataUtils.toHalfFloat(rgb[c]);bytes[q+3]=15360;}
      }
    }
    if(!bytes)return true;
    const tex=new T.DataTexture(bytes,w,h,T.RGBAFormat,T.HalfFloatType);
    tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.LinearSRGBColorSpace;
    tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
    try {prefilter||=new T.PMREMGenerator(renderer);target=prefilter.fromEquirectangular(tex,target||undefined);probeKey=key;}
    catch {probeFailed=true;scene.environment=null;return false;} // Retain sky and hemisphere illumination if this target cannot be allocated.
    finally {tex.dispose();}
    return true;
  }
  return {mesh,sync,ready,diffuseSH,get texture(){return target?.texture||null;},get loaded(){return u.photoReady.value===1;},get count(){return numPlates;},get pending(){return pending;},
    dispose(){dead=true;scene.environment=null;mesh.geometry.dispose();mat.dispose();target?.dispose();prefilter?.dispose();textures.forEach(t=>t.dispose());stub.dispose();}};
}
