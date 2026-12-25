// Roughness and normal scans are non-color data; albedo is decoded by Three.
// Every textured face is projected in metres, not stretched to fit each mesh.
import * as T from '../../../js/vendor/three-r160.1.mjs';
const surf={
  road:['asphalt',3.6,0xffffff,.99,.0,.75],sidewalk:['pavers',2.8,0xefede8,1,.0,.84],settPavers:['settPavers',2.4,0xffffff,.96,0,.84],
  concrete:['plaster',2.25,0xf0eeeb,.95,0,.64],plaster:['plaster',2.25,0xffffff,.96,0,.70],
  brick:['brick',2.5,0xffffff,.97,0,.86],darkBrick:['darkBrick',1.05,0xffffff,.99,0,.86],stone:['stone',.528,0xffffff,.94,0,.72],wood:['wood',2.0,0xffffff,.94,0,.70],
  timber:['wood',2.0,0xffffff,.94,0,.70],roof:['roof',2.35,0xdddcd9,.80,.1,.5],facade:['facade',3.1,0xffffff,.94,0,.72],
  grass:[null,1,0x84965b,.96,0,0],glass:[null,1,0xc3d0ce,.12,0,0],metal:[null,1,0xb9b4a6,.38,.83,0],
  water:[null,1,0x3f514b,.205,0,0],paint:[null,1,0xf3e4cc,.66,.01,0],
  windowLit:[null,1,0xffddad,.3,.08,0],lamp:[null,1,0xffe4bb,.24,.04,0]
};
export function createSurfaces(kit,field,env){
  const result={};
  for(const [name,[key,metres,tint,roughness,metalness,strength]] of Object.entries(surf)){
    const maps=key?kit.maps(key):null,ground=['road','sidewalk','settPavers'].includes(name),water=name==='water';
    const glass=name==='glass',Ctor=glass?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
    const m=new Ctor({color:tint,roughness,metalness,
      ...(glass?{clearcoat:.66,clearcoatRoughness:.17,ior:1.51}:{}),
      ...(maps?{map:maps.color,normalMap:maps.normal,roughnessMap:maps.roughness,aoMap:maps.roughness,aoMapIntensity:.65,normalScale:new T.Vector2(strength,strength)}:{})});
    m.name='ATLAS · '+name;
    if(name==='lamp'||name==='windowLit'){m.emissive.set(name==='lamp'?0xffc080:0xffb978);m.emissiveIntensity=.6;}
    if(maps||water||glass||name==='grass'){
      m.customProgramCacheKey=()=>'atlas-physical-'+name;
      m.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,{atlasField:{value:field},atlasWet:env.wet,atlasSnow:env.snow,atlasClock:env.time,atlasNight:env.night});
        const glassV=glass?'varying vec3 atlasPaneN;varying vec2 atlasPaneUv;varying float atlasRoomId;':'';
        const surfaceV=maps?'varying float atlasUp;':'';
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAtlasP;'+glassV+surfaceV)
        .replace('#include <project_vertex>',`vec4 ap=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            ap=instanceMatrix*ap;
          #endif
          vAtlasP=(modelMatrix*ap).xyz;
          ${glass?`atlasPaneN=inverseTransformDirection(normalize(transformedNormal),viewMatrix);atlasPaneUv=uv;
          #ifdef USE_INSTANCING
          atlasRoomId=fract(sin(dot(instanceMatrix[3].xz,vec2(.778,1.643)))*135.135);
          #else
          atlasRoomId=fract(sin(dot(modelMatrix[3].xz,vec2(.778,1.643))+.71*modelMatrix[3].y)*135.135);
          #endif`:''}
          ${maps?`vec3 wn=inverseTransformDirection(normalize(transformedNormal),viewMatrix);
          atlasUp=max(0.,wn.y);vec3 side=abs(wn);vec2 proj;
          if(side.y>=max(side.x,side.z))proj=vec2(vAtlasP.x,-vAtlasP.z);
          else if(side.x>side.z)proj=vec2(-sign(wn.x)*vAtlasP.z,vAtlasP.y);
          else proj=vec2(sign(wn.z)*vAtlasP.x,vAtlasP.y);
          vMapUv=proj/${(maps.span?.[0]||metres).toFixed(3)};vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;vAoMapUv=vMapUv;`:''}
          #include <project_vertex>`);
        const reflect=ground||water;
        if(reflect)Object.assign(shader.uniforms,{atlasMirror:env.riverTexture,atlasVP:env.riverVP,atlasGain:env.riverGain,atlasPlane:env.mirrorPlane});
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
          uniform sampler2D atlasField;uniform float atlasWet,atlasSnow,atlasClock,atlasNight;varying vec3 vAtlasP;
          ${glassV}${surfaceV}
          ${reflect?'uniform sampler2D atlasMirror;uniform mat4 atlasVP;uniform float atlasGain;uniform vec4 atlasPlane;':''}`);
        if(glass){
          // Front glass is one opaque, reflective drawable. Sample a shallow
          // virtual room behind the pane by ray/box intersection instead of
          // sorting thousands of blended windows or reflecting whole streets.
          shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
            vec3 N=normalize(atlasPaneN),V=normalize(cameraPosition-vAtlasP);
            vec3 Tn=cross(vec3(0.,1.,0.),N);Tn=length(Tn)<.01?vec3(1.,0.,0.):normalize(Tn);
            vec3 Bn=cross(N,Tn),d=vec3(-dot(Tn,V)*.50,-dot(Bn,V)*.46,max(.07,abs(dot(N,V))));
            vec2 R=clamp(atlasPaneUv,.001,.999),sides=mix(vec2(0.),vec2(1.),step(vec2(0.),d.xy));
            vec2 ts=(sides-R)/(sign(d.xy+vec2(.00001))*max(abs(d.xy),vec2(.0001)));
            float back=.65/d.z,hit=max(0.,min(back,min(ts.x,ts.y)));
            vec2 ruv=R+d.xy*hit;float room=atlasRoomId,depth=hit*d.z/.65;
            vec3 plaster=mix(vec3(.095,.102,.101),vec3(.22,.145,.079),room*.78);
            float wall=hit>=back-.003?1.:(ts.x<ts.y?.65:.81);
            float inset=.70+.30*smoothstep(.0,.13,min(ruv.y,1.-ruv.y));
            vec3 inside=plaster*wall*inset*(1.-.39*depth);
            // A curtain sits forward of the rear wall. Its open width varies
            // by pane, and horizontal parallax is independent of the far wall.
            float along=R.x+d.x*.17/d.z,curtain=1.-smoothstep(.00,.027,along-room*.54+.03);
            float folds=.68+.32*(.5+.5*cos(along*88.+room*6.28));
            inside=mix(inside,vec3(.28,.24,.18)*folds,curtain*.82);
            float lampOn=smoothstep(.58,.78,room)*atlasNight;
            float paneDust=texture2D(atlasField,vec2(vAtlasP.x+vAtlasP.z*.72,vAtlasP.y*.075)*.45).g;
            diffuseColor.rgb*=inside*(.89+.20*paneDust);
            totalEmissiveRadiance+=vec3(.32,.17,.065)*lampOn*(.32+.68*wall)*(1.-.45*curtain);`)
          .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.30,smoothstep(.52,.89,paneDust)*.46);');
        }else if(ground){
          shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
            vec4 blot=texture2D(atlasField,vAtlasP.xz*.062);
            float repair=0.;
            ${name==='road'?`vec3 pavementMacro=texture2D(atlasField,vAtlasP.xz*.019+vec2(.37,.19)).rgb;
            repair=smoothstep(.48,.74,pavementMacro.b*.72+blot.g*.28);`:''}
            float pores=0.;if(atlasWet>.01||atlasSnow>.01)pores=1.-texture2D(roughnessMap,vRoughnessMapUv).r;
            float hollow=smoothstep(.27,.75,blot.b*.56+blot.g*.32+pores*.12);
            // Porous material darkens before standing water appears. Pools
            // occupy depressions and sheltered microstructure, not every tile.
            float dampness=smoothstep(.025,.74,atlasWet);
            float film=smoothstep(.18,.95,atlasWet)*smoothstep(.33,.79,hollow);
            vec2 rip=vec2(0.);
            if(film>.002){
              vec2 cell=floor(vAtlasP.xz*1.6);
              float tid=fract(dot(mod(cell,vec2(127.,109.)),vec2(.31831,.14142))+mod(cell.x,127.)*mod(cell.y,109.)*.01291);
              vec2 drop=fract(vAtlasP.xz*1.6)-(.30+.4*vec2(tid,fract(tid*17.73)));
              float radius=length(drop),pulse=fract(atlasClock*.72+tid*9.63);
              float sw=sin(70.*(radius-.34*pulse))*exp(-110.*abs(radius-.34*pulse))*(1.-pulse)*film;
              rip=sw*drop/max(.024,radius);
            }
            diffuseColor.rgb*=(.91+blot.g*.15)*(1.-repair*.18)*(1.-dampness*(.18+.11*hollow))*(1.-film*.13);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.58,.65),atlasSnow*smoothstep(.25,.84,hollow)*.75);`)
          .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            roughnessFactor=mix(clamp(roughnessFactor,.22,1.),max(.28,roughnessFactor*.58),dampness*.64);
            roughnessFactor=mix(roughnessFactor,roughnessFactor*.82,repair*.42);
            roughnessFactor=mix(roughnessFactor,.105,film*.94);`)
          .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
            normal=normalize(mix(normal,nonPerturbedNormal,film*.78)+mat3(viewMatrix)*vec3(rip.x*.056,0.,rip.y*.056));
            vec3 dx=dFdx(normal),dy=dFdy(normal);
            float variance=min(.11,.30*(dot(dx,dx)+dot(dy,dy)));
            roughnessFactor=clamp(sqrt(roughnessFactor*roughnessFactor+variance),.06,1.);`);
        }else if(water){
          shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
            vec2 p=vAtlasP.xz;
            // Filter subpixel capillary waves at grazing angles. Their
            // energy moves into roughness rather than aliasing as striping.
            float footprint=max(length(dFdx(p)),length(dFdy(p)));
            float capillary=1.-smoothstep(.035,.125,footprint),midWave=1.-smoothstep(.18,.66,footprint);
            float windA=dot(p,vec2(.66,.39))+atlasClock*.72;
            float windB=dot(p,vec2(2.7,-1.2))+atlasClock*1.65+sin(windA)*.52;
            float windC=dot(p,vec2(12.7,6.1))+atlasClock*3.15+sin(windB)*.86;
            float waveA=sin(windA),waveB=sin(windB),waveC=sin(windC);
            vec3 sediment=texture2D(atlasField,p*.052).rgb;
            float shallows=smoothstep(.20,.81,sediment.g*.8+sediment.b*.2);
            // Opaque shallow-water approximation: riverbed absorption and
            // broken capillary waves, not a uniformly blue perfect mirror.
            diffuseColor.rgb*=.72+.35*shallows+.018*waveB;
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.14,1.06,.77),shallows*.35);`)
          .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
            normal=normalize(normal+mat3(viewMatrix)*vec3(.042*cos(windA)+.031*cos(windB)*midWave+.018*cos(windC)*capillary,0.,.032*cos(windA)-.024*cos(windB)*midWave+.010*cos(windC)*capillary));`)
          .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            roughnessFactor=clamp(roughnessFactor+.10*shallows+.045*atlasWet+.075*(1.-capillary)+.04*(1.-midWave),.14,.52);`);
        }else if(name==='grass'){
          shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
            vec3 a=texture2D(atlasField,vAtlasP.xz*.085).rgb;
            diffuseColor.rgb*=.67+.56*a.g+.20*a.r;
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.68,.71),atlasSnow*smoothstep(.26,.68,a.g)*.80);`);
        }else if(maps){
          shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
            vec2 drift=vec2(vAtlasP.x+vAtlasP.z*.73,vAtlasP.y*.105);
            vec3 stains=texture2D(atlasField,vAtlasP.xz*.067+vAtlasP.yy*.039).rgb;
            float streak=.5;if(atlasWet>.01)streak=texture2D(atlasField,drift*.28).g;
            float rainDark=atlasWet*(.06+.075*smoothstep(.42,.77,streak));
            diffuseColor.rgb*=(.88+.17*stains.g+.055*stains.b)*(1.-rainDark);
            float frost=atlasSnow*smoothstep(.42,.86,atlasUp)*smoothstep(.14,.75,stains.g);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.68,.71),frost*.84);`)
          .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            roughnessFactor=mix(roughnessFactor,max(.28,roughnessFactor*.74),atlasWet*.36);
            roughnessFactor=mix(roughnessFactor,.92,frost);`);
        }
        if(maps){
          // Packed photographic AO already attenuates indirect light. A
          // bounded micro-shadow aperture also protects mortar/tile crevices
          // from a grazing sun; do not darken nighttime practical pools.
          shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
            #if defined(USE_AOMAP) && NUM_DIR_LIGHTS > 0
              float atlasNL=max(0.,dot(normal,directionalLights[0].direction));
              float aperture=inversesqrt(max(.012,1.-ambientOcclusion));
              float micro=saturate(atlasNL*aperture);micro*=micro;
              reflectedLight.directDiffuse*=mix(1.,micro,.26*(1.-atlasNight));
              reflectedLight.directSpecular*=mix(1.,micro,.16*(1.-atlasNight));
            #endif`);
        }
        if(reflect){
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            if(atlasGain>.001 && ${water?'true':'film>.015'}){
              vec4 clip=atlasVP*vec4(vAtlasP,1.);vec2 uv=clip.xy/max(.001,clip.w)*.5+.5;
              uv+=${water?'vec2(waveB*.0025*midWave+waveC*.0008*capillary,waveA*.0038+waveC*.0011*capillary)':'(normal.xy-nonPerturbedNormal.xy)*.003'};
              float border=clamp(16.*min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)),0.,1.);
              float f=.02+.98*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),5.);
              float gain=atlasGain*border*step(.01,clip.w)*(1.-smoothstep(.1,.55,abs(dot(vec4(vAtlasP,1.),atlasPlane))));
              gain*=${water?'(.08+.68*f)':'film*(.035+.62*f)'};
              vec2 blur=vec2(.0024,.0043)*(.75+2.2*roughnessFactor);
              vec3 spec=texture2D(atlasMirror,clamp(uv,.001,.999)).rgb*.40;
              spec+=texture2D(atlasMirror,clamp(uv+blur,.001,.999)).rgb*.20;
              spec+=texture2D(atlasMirror,clamp(uv-blur,.001,.999)).rgb*.20;
              spec+=texture2D(atlasMirror,clamp(uv+vec2(blur.x,-blur.y),.001,.999)).rgb*.10;
              spec+=texture2D(atlasMirror,clamp(uv+vec2(-blur.x,blur.y),.001,.999)).rgb*.10;
              outgoingLight=mix(outgoingLight,spec,gain);
            }
            #include <opaque_fragment>`);
        }
      };
    }
    result[name]=m;
  }
  Object.defineProperty(result,'assetKit',{value:kit});return result;
}
