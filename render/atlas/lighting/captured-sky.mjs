// Compact photographic daylight, shared by the visible sky and reflection probe.
// Radiance source, encoding, daylight assumptions and attribution: SOURCES.md.
import * as T from '../../../js/vendor/three-r160.1.mjs';

const PI=Math.PI, TAU=2*PI;
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const decode=Array.from({length:256},(_,n)=>(2**(n*6/255)-1)/8);
const SUN_RADIANS=[47.988*PI/180,4.21875*PI/180];
const luma=[.2126,.7152,.0722];

export const skyVert=`varying vec3 atlasRay;void main(){atlasRay=position;
  vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=clip.xyww;}`;
export const skyFrag=`varying vec3 atlasRay;
uniform sampler2D photoDay,photoDusk,photoNight;
uniform vec3 topTint,airTint,sunVec,cityGlow;
uniform float overcast,daylight,solar,hills,photoReady;
vec3 readPlate(sampler2D tex,vec3 ray,float az,float elevation,float source){
  float c=cos(az),s=sin(az);vec3 q=vec3(c*ray.x+s*ray.z,ray.y,-s*ray.x+c*ray.z);
  float t=source-elevation,ct=cos(t),st=sin(t);
  // Rotate an angular sky, instead of stretching one horizon row over
  // a large elevation range. Cloud shapes and their angular sizes survive.
  q.xy=vec2(ct*q.x-st*q.y,st*q.x+ct*q.y);
  float u=atan(q.z,q.x)*.15915494+.5,h=asin(clamp(q.y,0.,1.))*.63661977;
  return (exp2(texture2D(tex,vec2(fract(u),clamp(h,.002,.998))).rgb*6.)-1.)*.125;
}
void main(){
  vec3 d=normalize(atlasRay);
  float elev=clamp(asin(clamp(sunVec.y,-1.,1.)),.035,1.46);
  float h=asin(clamp(d.y,0.,1.))*.63661977,az=atan(sunVec.z,sunVec.x);
  float dayMix=smoothstep(.071,.70,elev);
  vec3 daylightSky=mix(readPlate(photoDusk,d,az,elev,.07363),readPlate(photoDay,d,az,elev,.83755),dayMix);
  daylightSky=mix(mix(airTint*1.45,topTint*1.9,pow(max(d.y,0.),.44)),daylightSky,photoReady);
  float v=dot(daylightSky,vec3(.2126,.7152,.0722));
  vec3 cloudSky=mix(daylightSky,vec3(.77,.84,.93)*(.26+.74*v),.84);
  vec3 sky=mix(daylightSky,cloudSky,overcast*.85);
  // Real urban skyglow is concentrated toward the horizon and reflected
  // back by low cloud; city color is weak, not a painted neon dome.
  float glowHorizon=pow(1.-clamp(d.y,0.,1.),1.6);
  vec3 night=(vec3(.006,.011,.024)+cityGlow*(.18+.82*glowHorizon))*(1.+overcast*.85);
  // City skyglow obscures stars near the horizon. Only retain the faint
  // measured night radiance higher up, never a galaxy composited on the city.
  vec3 stars=(exp2(texture2D(photoNight,vec2(fract(atan(d.z,d.x)*.15915494+.5),clamp(h,.002,.998))).rgb*6.)-1.)*.125;
  night+=stars*vec3(.011,.018,.030)*(.2+.8*smoothstep(.06,.42,h))*photoReady*(1.-.82*overcast);
  sky=mix(night,sky,daylight);
  float mu=max(0.,dot(d,sunVec)),occlusion=1.-overcast*.96;
  float disc=smoothstep(.999979,.999994,mu);
  sky+=vec3(8.,5.6,3.4)*(disc+.028*pow(mu,380.))*solar*occlusion;
  float moon=dot(d,normalize(-sunVec+vec3(.02,.01,-.05)));
  sky+=vec3(.54,.67,.90)*smoothstep(.999972,.999994,moon)*(1.-daylight)*occlusion;
  // Physical terrain has its own silhouette. Do not paint a repeating
  // synthetic mountain ridge in the photographic sky or create a second horizon.
  sky=mix(sky*.55,sky,smoothstep(-.105,.008,d.y));
  gl_FragColor=vec4(max(sky,0.),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Derive roughness-filtered illumination from the *same* sky that is visible.
// Sunlight is supplied by a shadow-casting light: only the capped circumsolar
// glow is included here. Lower hemisphere estimates local street/ground bounce.
export function capturedSky(renderer,scene,u,floatRT) {
  const diffuseSH=new T.SphericalHarmonics3(),shBasis=new Float32Array(9),shDir=new T.Vector3(),shRGB=new T.Vector3();
  let dead=false,plates=null,prefilter=null,target=null,oldKey=-1,probeKey=-1,pending=true,numPlates=0,probeFailed=false,neighborhood=null,neighborhoodVersion=0,captureCount=0;
  const horizonAway=new T.Color(.44,.49,.55),horizonToward=new T.Color(.66,.62,.57);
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
        const t=new T.Texture(image);t.wrapS=T.RepeatWrapping;
        // Angular azimuth wraps over a single pixel at the seam. Implicit mip
        // gradients across atan's branch cut caused a thin vertical sky line.
        // This small 1024x256 plate is normally magnified, so bilinear base
        // sampling is stable and avoids both the seam and mip upload work.
        t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;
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
  function setNeighborhood(profile){neighborhood=profile;neighborhoodVersion++;}
  function invalidate(){oldKey=probeKey=-1;}
  function sync(specular=true,local=false) {
    if(dead||!plates)return false;
    const sf=u.sunVec.value,e=Math.min(1.46,Math.max(.035,Math.asin(sf.y))),day=u.daylight.value,cloud=u.overcast.value;
    const az=Math.atan2(sf.z,sf.x);
    // Do not convolve a cubemap per RAF. A changing clock/weather only
    // recaptures at perceptible thresholds; the visible sky remains continuous.
    const skyKey=(((8+Math.round(az/.52))*12+Math.round(e*6))*4+Math.round(day*3))*4+Math.round(cloud*3);
    const profile=local&&neighborhood?.count?neighborhood:null;
    const key=skyKey+(profile?neighborhoodVersion*100000:0);
    const updateSH=key!==oldKey,updateProbe=specular&&floatRT&&!probeFailed&&key!==probeKey;
    if(!updateSH&&!updateProbe)return true;
    oldKey=key;
    if(updateSH)diffuseSH.zero();
    const w=256,h=128,bytes=updateProbe?new Uint16Array(w*h*4):null,weight=smooth(.071,.70,e);
    // Plate rotations are constant for one photometric capture. Precompute
    // direction cosines and neighborhood visibility outside the texel loop.
    const skyWet=[.77,.84,.93],nightFloor=[.006,.011,.024],cityGlow=u.cityGlow.value.toArray(),rot=SUN_RADIANS.map(v=>[Math.cos(v-e),Math.sin(v-e)]);
    const azCos=Math.cos(az),azSin=Math.sin(az),columns=Array.from({length:w},(_,x)=>{
      const theta=(x+.5)/w*TAU-PI,cs=Math.cos(theta),sn=Math.sin(theta),block=Math.floor((theta+PI)*11.25);
      const idx=profile?Math.min(profile.horizon.length-1,Math.floor((x+.5)/w*profile.horizon.length)):0;
      const base=.055+.13*(.5+.5*Math.sin(block*76.78))+.045*(.5+.5*Math.sin(block*22.13+3));
      const mask=profile?base*.24+profile.horizon[idx]*.76:base;
      const tint=profile?profile.walls.subarray(idx*5,idx*5+5):null;
      return {cs,sn,localX:cs*azCos+sn*azSin,localZ:-cs*azSin+sn*azCos,mask,tint,facade:.5+.5*Math.sin(block*19.673)};
    });
    const rgb=new Float32Array(3),clearRgb=new Float32Array(3),toward=[0,0,0],away=[0,0,0];let tw=0,aw=0;
    function plateIndex(x,y,z,c,s){
      const rx=c*x-s*y,ry=s*x+c*y;
      const u=Math.atan2(z,rx)/TAU+.5,v=Math.asin(Math.min(1,Math.max(0,ry)))*2/PI;
      return (Math.min(63,Math.max(0,Math.floor(64*(1-v))))*w+Math.floor(w*u)%w)*4;
    }
    function photograph(col,sy,cosElev,elev,nightRow,x){
      const cx=col.localX*cosElev,cz=col.localZ*cosElev;
      const a=plateIndex(cx,sy,cz,rot[0][0],rot[0][1]),b=plateIndex(cx,sy,cz,rot[1][0],rot[1][1]);
      const n=(nightRow+x)*4,starGain=.016*(1-.82*cloud)*smooth(.06,.42,elev),glowHorizon=(1-Math.max(0,sy))**1.6;
      for(let c=0;c<3;c++){const A=decode[plates[0].p[a+c]],B=decode[plates[1].p[b+c]];clearRgb[c]=B+(A-B)*weight;}
      const L=clearRgb[0]*luma[0]+clearRgb[1]*luma[1]+clearRgb[2]*luma[2];
      for(let c=0;c<3;c++){
        const star=starGain*decode[plates[2].p[n+c]],clear=clearRgb[c]*(1-.72*cloud)+(.26+.74*L)*skyWet[c]*(.72*cloud);
        const urban=(nightFloor[c]+cityGlow[c]*(.18+.82*glowHorizon))*(1+cloud*.85);
        clearRgb[c]=(1-day)*(urban+star)+day*clear;
      }
    }
    // Photograph-directed horizon colours for geometry's aerial perspective.
    // Do not include nearby opaque facade masks in the atmospheric radiance.
    for(let x=4;x<w;x+=8){
      const col=columns[x];photograph(col,.045,Math.sqrt(1-.045*.045),.02865,62*w,x);
      const weight=.5+.5*col.localX;tw+=weight;aw+=1-weight;
      for(let c=0;c<3;c++){toward[c]+=clearRgb[c]*weight;away[c]+=clearRgb[c]*(1-weight);}
    }
    horizonToward.setRGB(...toward.map(v=>v/Math.max(1,tw)));horizonAway.setRGB(...away.map(v=>v/Math.max(1,aw)));
    for(let y=0;y<h;y++){
      const elev=(y+.5)/h*2-1,sy=Math.sin(elev*PI/2),cosElev=Math.cos(elev*PI/2),nightRow=Math.min(63,Math.max(0,Math.floor((1-elev)*64)))*w;
      for(let x=0;x<w;x++){
        const quadrature=y%8===4&&x%8===4;
        if(!bytes&&!quadrature)continue;
        const q=(y*w+x)*4,col=columns[x];
        if(col.mask>sy){
          if(col.tint&&sy>-.025){
            const NdotL=Math.max(0,col.tint[3]*sf.x+col.tint[4]*sf.z);
            const irradiance=.14+.34*day+.77*day*(1-cloud)*NdotL+.085*(1-day)*cloud;
            // Directional diffuse second bounce from actual adjacent wall
            // colors. Floor avoids black mirror walls in overcast conditions.
            for(let c=0;c<3;c++)rgb[c]=.015+col.tint[c]*irradiance;
          }else{
            const V=(.033+.034*col.facade+.014*Math.max(0,sy))*(.28+.72*day+.10*(1-day)*cloud);
            rgb[0]=V*1.10;rgb[1]=V*1.02;rgb[2]=V*.94;
          }
        }else{
          photograph(col,sy,cosElev,elev,nightRow,x);rgb.set(clearRgb);
        }
        if(updateSH&&quadrature){
          shDir.set(col.cs*cosElev,sy,col.sn*cosElev);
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
    try {prefilter||=new T.PMREMGenerator(renderer);target=prefilter.fromEquirectangular(tex,target||undefined);probeKey=key;captureCount++;}
    catch {probeFailed=true;scene.environment=null;return false;} // Retain sky and hemisphere illumination if this target cannot be allocated.
    finally {tex.dispose();}
    return true;
  }
  return {mesh,sync,setNeighborhood,invalidate,ready,diffuseSH,horizonAway,horizonToward,get texture(){return target?.texture||null;},get loaded(){return u.photoReady.value===1;},get count(){return numPlates;},get captures(){return captureCount;},get pending(){return pending;},
    dispose(){dead=true;scene.environment=null;mesh.geometry.dispose();mat.dispose();target?.dispose();prefilter?.dispose();textures.forEach(t=>t.dispose());stub.dispose();}};
}
