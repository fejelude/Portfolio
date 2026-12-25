// The renderer's sole shadow atlas is an orthographic sun/moon map. This
// bounded contact-hardening filter is inspired by Fernando's PCSS (2005):
// search nearby blockers, estimate penumbra from blocker/receiver separation,
// then filter. Orthographic depth is linear and no perspective division of
// the blocker distance is needed. It does not implement the full PCSS method.
// A shared Three shader chunk is used only while ATLAS owns a renderer; the
// other presets still take the engine's original PCFSoft path.
import * as T from '../../../js/vendor/three-r160.1.mjs';
let users=0,original=null,patched=null;
const helper=`
  float atlasDepth(highp sampler2D tex,vec2 uv){return unpackRGBAToDepth(texture2D(tex,clamp(uv,vec2(.00001),vec2(.99999))));}
  float atlasSolarShadow(highp sampler2D tex,vec2 size,vec3 coord,float softness){
    vec2 pixel=1./size;
    // Four diagonals + center; an all-clear search short-circuits wide areas.
    // A regular deterministic footprint avoids crawling random noise.
    vec2 d=pixel*2.35;
    float z0=atlasDepth(tex,coord.xy),z1=atlasDepth(tex,coord.xy+d),z2=atlasDepth(tex,coord.xy-d),
      z3=atlasDepth(tex,coord.xy+vec2(d.x,-d.y)),z4=atlasDepth(tex,coord.xy+vec2(-d.x,d.y));
    vec4 Z=vec4(z1,z2,z3,z4),hit=1.-step(vec4(coord.z),Z);
    float h0=1.-step(coord.z,z0),count=h0+dot(hit,vec4(1.));
    if(count<.5)return 1.;
    float blocker=(z0*h0+dot(hit,Z))/count;
    // 150m axial map / 64..78m lateral coverage, finite angular source.
    float radius=clamp(.84+max(0.,coord.z-blocker)*size.x*softness*.006, .84,6.8);
    if(count>4.5&&radius<2.)return 0.;
    vec2 b=pixel*radius;float receiver=coord.z;
    float visibility=step(receiver,z0);
    visibility+=.75*step(receiver,atlasDepth(tex,coord.xy+b*vec2(.92,.28)));
    visibility+=.75*step(receiver,atlasDepth(tex,coord.xy+b*vec2(-.92,-.28)));
    visibility+=.75*step(receiver,atlasDepth(tex,coord.xy+b*vec2(-.28,.92)));
    visibility+=.75*step(receiver,atlasDepth(tex,coord.xy+b*vec2(.28,-.92)));
    visibility+=step(receiver,atlasDepth(tex,coord.xy+b*vec2(.42,.30)));
    visibility+=step(receiver,atlasDepth(tex,coord.xy+b*vec2(-.42,-.30)));
    visibility+=step(receiver,atlasDepth(tex,coord.xy+b*vec2(-.30,.42)));
    visibility+=step(receiver,atlasDepth(tex,coord.xy+b*vec2(.30,-.42)));
    return visibility*.125;
  }
`;
export function installSolarPenumbra(){
  if(users++===0){
    original=T.ShaderChunk.shadowmap_pars_fragment;
    const signature='float getShadow( sampler2D shadowMap';
    patched=original.replace(signature,helper+'\n\t'+signature)
      .replace('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;\n\t\t\tfloat dx = texelSize.x;',`if(shadowRadius>1.1){
          shadow=atlasSolarShadow(shadowMap,shadowMapSize,shadowCoord.xyz,shadowRadius);
          float margin=min(min(shadowCoord.x,shadowCoord.y),min(1.-shadowCoord.x,1.-shadowCoord.y));
          return mix(1.,shadow,smoothstep(0.,.055,margin));
        }\n\t\t\tvec2 texelSize = vec2( 1.0 ) / shadowMapSize;\n\t\t\tfloat dx = texelSize.x;`);
    T.ShaderChunk.shadowmap_pars_fragment=patched;
  }
  let released=false;return ()=>{if(released)return;released=true;if(--users===0&&T.ShaderChunk.shadowmap_pars_fragment===patched){T.ShaderChunk.shadowmap_pars_fragment=original;patched=original=null;}};
}
