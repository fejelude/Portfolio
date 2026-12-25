// Bounded 2.5D diffuse irradiance field from the city's actual fixtures.
// This is an inexpensive local bounce proxy, not ray-traced GI or an opaque
// glow decal; its contribution is multiplied by the PBR diffuse reflectance
// and faded by plausible street-level height. One coherent texture read for
// the nighttime forward shaders, regardless of how many lamps are in scene.
import * as T from '../../../js/vendor/three-r160.1.mjs';
const SIZE=64,SPAN=96,HEIGHT_RANGE=32;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const U=value=>({value});
export function fixtureActivation(source,day){
  if(source?.enabled===false||source?.active===false||(Number.isFinite(source?.power)&&source.power<=0))return 0;
  const dark=1-clamp(day,0,1),t=clamp((dark-.035)/.72,0,1),night=t*t*(3-2*t);
  return source?.alwaysOn===true?.16+.84*night:night;
}
function blockedPath(p,tx,tz,bounceY,b){
  const dx=tx-p.x,dz=tz-p.z;
  let near=.13,far=.88; // don't reject the mounting wall or receiver itself
  if(Math.abs(dx)<1e-7){if(p.x<b.x0||p.x>b.x1)return false;}
  else {const a=(b.x0-p.x)/dx,c=(b.x1-p.x)/dx;near=Math.max(near,Math.min(a,c));far=Math.min(far,Math.max(a,c));}
  if(Math.abs(dz)<1e-7){if(p.z<b.z0||p.z>b.z1)return false;}
  else {const a=(b.z0-p.z)/dz,c=(b.z1-p.z)/dz;near=Math.max(near,Math.min(a,c));far=Math.min(far,Math.max(a,c));}
  if(far-near<.014)return false;
  const y=p.y+(bounceY-p.y)*(near+far)*.5;
  return y>b.ymin+.06&&y<b.ymax-.10;
}
export function bakeStreetIrradiance(sources,{x,z,y},data,size=SIZE,span=SPAN,day=0,occluders=[]){
  const rgb=new Float32Array(size*size*3),heights=new Float32Array(size*size),weights=new Float32Array(size*size);
  const color=new T.Color(),step=span/size;
  let retained=0;
  for(const item of sources){
    const p=item.position,s=item.source;
    if(!p||!s||![p.x,p.y,p.z].every(Number.isFinite))continue;
    const activation=fixtureActivation(s,day);if(activation<.002)continue;
    const radius=clamp((s.range||7)*1.22,3.6,11.5),power=clamp(s.power||42,6,105)*activation;
    if(p.x+radius<x||p.x-radius>x+span||p.z+radius<z||p.z-radius>z+span)continue;
    retained++;color.set(s.color||0xffc28d);
    const minX=clamp(Math.floor((p.x-radius-x)/step),0,size-1),maxX=clamp(Math.ceil((p.x+radius-x)/step),0,size-1);
    const minZ=clamp(Math.floor((p.z-radius-z)/step),0,size-1),maxZ=clamp(Math.ceil((p.z+radius-z)/step),0,size-1);
    // Shielded fixtures primarily illuminate a nearby horizontal/vertical
    // surface; a small fraction is redistributed by diffuse reflection.
    const bounceY=p.y-clamp(radius*.29,1.45,2.85),r2=radius*radius;
    const walls=occluders.filter(b=>[b.x0,b.x1,b.z0,b.z1,b.ymin,b.ymax].every(Number.isFinite)&&b.x1>=p.x-radius&&b.x0<=p.x+radius&&b.z1>=p.z-radius&&b.z0<=p.z+radius);
    for(let j=minZ;j<=maxZ;j++)for(let i=minX;i<=maxX;i++){
      const tx=x+(i+.5)*step,tz=z+(j+.5)*step,dx=tx-p.x,dz=tz-p.z,d2=dx*dx+dz*dz;
      if(d2>=r2)continue;
      const edge=1-d2/r2;
      let energy=power*.052*edge*edge/(4.5+d2);
      // A coarse actual footprint attenuates transport across a building.
      // A small residual allows unmodelled around-corner diffuse bounce.
      if(walls.some(b=>blockedPath(p,tx,tz,bounceY,b)))energy*=.14;
      const a=j*size+i,k=a*3;rgb[k]+=color.r*energy;rgb[k+1]+=color.g*energy;rgb[k+2]+=color.b*energy;
      heights[a]+=bounceY*energy;weights[a]+=energy;
    }
  }
  for(let i=0;i<size*size;i++){
    const k=i*4,r=i*3;data[k]=Math.round(255*clamp(rgb[r],0,.95));data[k+1]=Math.round(255*clamp(rgb[r+1],0,.95));data[k+2]=Math.round(255*clamp(rgb[r+2],0,.95));
    // Store height weighted by the emitted RGB luminance. Bilinear
    // interpolation at a light's falloff now blends weighted moments rather
    // than dragging the height toward zero as an adjacent texel goes dark.
    const luminance=(.2126*data[k]+.7152*data[k+1]+.0722*data[k+2])/255;
    data[k+3]=weights[i]?Math.round(255*luminance*clamp((heights[i]/weights[i]-y)/HEIGHT_RANGE,0,1)):0;
  }
  return retained;
}
export function createStreetIrradiance(){
  const data=new Uint8Array(SIZE*SIZE*4),texture=new T.DataTexture(data,SIZE,SIZE,T.RGBAFormat);
  texture.name='Atlas · localized diffuse street irradiance';texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=false;texture.colorSpace=T.NoColorSpace;texture.needsUpdate=true;
  const origin=U(new T.Vector4(0,0,0,SPAN)),gain=U(0);
  const uniforms={atlasStreetIrradiance:U(texture),atlasStreetOrigin:origin,atlasStreetGain:gain};
  const attached=new WeakMap(),patches=new Set();
  let key='',rebuilds=0,sourceCount=0,lastScan=-Infinity,force=true,active=false,disposed=false;
  let sourceRevision=-1,sourceSignature='',sourceAltitude=0,sourceDayEligible=false;
  function patch(m){
    if(!m?.isMeshStandardMaterial||attached.has(m))return;
    const previous=m.onBeforeCompile,previousKey=m.customProgramCacheKey,baseKey=String(m.customProgramCacheKey());
    const wrapper=function(shader,renderer){
      previous.call(this,shader,renderer);
      if(!shader.vertexShader.includes('#include <project_vertex>')||!shader.fragmentShader.includes('#include <lights_fragment_end>'))return;
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAtlasStreetP;')
        .replace('#include <project_vertex>',`vec4 atlasStreetWp=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            atlasStreetWp=instanceMatrix*atlasStreetWp;
          #endif
          vAtlasStreetP=(modelMatrix*atlasStreetWp).xyz;
          #include <project_vertex>`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
        varying vec3 vAtlasStreetP;uniform sampler2D atlasStreetIrradiance;
        uniform vec4 atlasStreetOrigin;uniform float atlasStreetGain;`)
        .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
          if(atlasStreetGain>.01){
            vec2 atlasStreetUV=(vAtlasStreetP.xz-atlasStreetOrigin.xz)/atlasStreetOrigin.w;
            if(all(greaterThanEqual(atlasStreetUV,vec2(0.)))&&all(lessThanEqual(atlasStreetUV,vec2(1.)))){
              vec4 street=texture2D(atlasStreetIrradiance,atlasStreetUV);
              float streetWeight=dot(street.rgb,vec3(.2126,.7152,.0722));
              float streetY=atlasStreetOrigin.y+clamp(street.a/max(streetWeight,.004),0.,1.)*32.;
              float boundary=min(min(atlasStreetUV.x,atlasStreetUV.y),min(1.-atlasStreetUV.x,1.-atlasStreetUV.y));
              float streetRange=(1.-smoothstep(1.35,5.75,abs(vAtlasStreetP.y-streetY)))*smoothstep(0.,.035,boundary);
              vec3 streetNormal=inverseTransformDirection(normal,viewMatrix);
              float streetDiffuse=.62+.38*(1.-max(streetNormal.y,0.));
              reflectedLight.indirectDiffuse+=material.diffuseColor*street.rgb*(streetRange*streetDiffuse*atlasStreetGain);
            }
          }`);
    };
    const keyWrapper=function(){return baseKey+'|atlas-street-irradiance-v2'+(previousKey===T.Material.prototype.customProgramCacheKey?'':'|'+previousKey.call(this));};
    m.onBeforeCompile=wrapper;m.customProgramCacheKey=keyWrapper;m.needsUpdate=true;
    const record={m,previous,previousKey,wrapper,keyWrapper,detach:null};
    record.detach=()=>{m.removeEventListener('dispose',record.detach);patches.delete(record);attached.delete(m);if(m.onBeforeCompile===wrapper)m.onBeforeCompile=previous;if(m.customProgramCacheKey===keyWrapper)m.customProgramCacheKey=previousKey;};
    m.addEventListener('dispose',record.detach);attached.set(m,record);patches.add(record);
  }
  function prepare(scene,time,quality,still){
    if(disposed||quality==='low')return;
    if(!force&&!still&&time-lastScan<1.2)return;
    force=false;lastScan=time;
    scene.traverseVisible(o=>{const materials=Array.isArray(o.material)?o.material:[o.material];for(const m of materials)patch(m);});
  }
  function invalidate(){force=true;key='';lastScan=-Infinity;sourceRevision=-1;sourceSignature='';sourceDayEligible=false;gain.value=0;active=false;sourceCount=0;}
  function update(camera,sources,revision,day,quality,economy,occluderQuery){
    if(disposed)return;
    // Daylight never turns on a road lamp just because it is cloudy. Only
    // authored always-on shop/awning fixtures contribute before dusk.
    if(economy||quality==='low'){gain.value=0;active=false;sourceCount=0;key='';return;}
    if(sourceRevision!==revision){
      sourceRevision=revision;let y=0,n=0;const items=[];sourceDayEligible=false;
      for(const {position:p,source:s} of sources){if(!p||!s)continue;
        items.push([Math.round(p.x*100),Math.round(p.y*100),Math.round(p.z*100),s.power??42,s.range??7,String(s.color?.isColor?s.color.getHex():s.color??0xffc28d),s.alwaysOn===true,s.active!==false,s.enabled!==false].join('/'));
        y+=p.y-2.1;n++;if(s.alwaysOn===true&&s.active!==false&&s.enabled!==false)sourceDayEligible=true;
      }
      // Keep duplicate coincident emitters as explicit rows. Sorted stable
      // signature cannot cancel a lamp or miss color/range/power changes.
      sourceSignature=items.sort().join(';');sourceAltitude=n?y/n:camera.position.y;
    }
    const quantizedDay=Math.round(clamp(day,0,1)*16)/16;
    if(!sourceSignature||(quantizedDay>=1&&!sourceDayEligible)){gain.value=0;active=false;sourceCount=0;key='';return;}
    const x=Math.round(camera.position.x/8)*8-SPAN/2,z=Math.round(camera.position.z/8)*8-SPAN/2;
    const y=Math.floor(sourceAltitude/4)*4-12,signature=[x,y,z,quantizedDay,sourceSignature].join(',');
    if(signature!==key){
      let walls=[];if(typeof occluderQuery==='function'){try{const found=occluderQuery(camera.position.x,camera.position.z,58);if(Array.isArray(found))walls=found;}catch{}}
      sourceCount=bakeStreetIrradiance(sources,{x,y,z},data,SIZE,SPAN,quantizedDay,walls);
      texture.needsUpdate=true;origin.value.set(x,y,z,SPAN);key=signature;rebuilds++;
    }
    active=sourceCount>0;gain.value=active?1:0;
  }
  function dispose(){if(disposed)return;disposed=true;texture.dispose();for(const r of patches)r.detach();patches.clear();}
  return {prepare,update,invalidate,dispose,uniforms,stats:()=>({active,sources:sourceCount,rebuilds,patchedMaterials:patches.size})};
}
