// Full-resolution linear beauty, half-resolution horizon/contact occlusion,
// then a depth-aware reconstruction. No second geometry pass or normal G-buffer.
// Inspired by practical horizon occlusion (Jimenez et al., 2016/2019), but
// this bounded disk approximation does not implement GTAO's analytic integral.
import * as T from '../../../js/vendor/three-r160.1.mjs';
const U=value=>({value});
const vertexShader=`varying vec2 atlasUv;void main(){atlasUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const reconstruction=`varying vec2 atlasUv;
  uniform highp sampler2D radiance,depthBuff;uniform vec2 viewport,frustum,nearFar;
  float linearDepth(float d){return (nearFar.x*nearFar.y)/(nearFar.y+d*(nearFar.x-nearFar.y));}
  vec3 fromDepth(vec2 uv,float d){float z=linearDepth(d);return vec3((2.*uv-1.)*frustum*z,-z);}
  ivec2 depthPixel(vec2 uv){return ivec2(clamp(floor(uv*viewport),vec2(0.),viewport-1.));}
  // Depth is a discrete sample. Reconstruct from its actual texel center,
  // not the requested fractional UV (which introduces false surface normals
  // at pixel ties and repeated horizontal AO bands on planar water).
  float depthAt(vec2 uv){return texelFetch(depthBuff,depthPixel(uv),0).r;}
  vec3 pointAt(vec2 uv){ivec2 i=depthPixel(uv);return fromDepth((vec2(i)+.5)/viewport,texelFetch(depthBuff,i,0).r);}
  float luminance(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
  float guide(vec3 c){float y=luminance(c);return y/(1.+y);}
`;
const occlusion=`${reconstruction}
  uniform vec2 aoSize;
  float horizon(vec3 p,vec3 n,vec2 uv,float radius){
    vec3 delta=pointAt(uv)-p;float d2=dot(delta,delta);
    float angular=max(dot(n,delta)*inversesqrt(max(d2,1.e-6))-.07,0.);
    return angular*max(0.,1.-d2/(radius*radius));
  }
  void main(){
    vec2 uv=gl_FragCoord.xy/aoSize,px=2./viewport;
    float d=depthAt(uv);vec3 p=pointAt(uv);float visibility=1.;
    if(d<.999999 && -p.z<110.){
      // Choose the closer depth-continuous tangent on each axis. Derivatives
      // alone create false normal directions along foreground silhouettes.
      vec3 xr=pointAt(uv+vec2(px.x,0.))-p,xl=p-pointAt(uv-vec2(px.x,0.));
      vec3 yu=pointAt(uv+vec2(0.,px.y))-p,yd=p-pointAt(uv-vec2(0.,px.y));
      vec3 n=cross(abs(xr.z)<abs(xl.z)?xr:xl,abs(yu.z)<abs(yd.z)?yu:yd);
      n*=inversesqrt(max(dot(n,n),1.e-16));
      float radius=1.45;
      // A small contact radius and a wider horizon radius in the same loop.
      // At half res these 16 depth fetches cost four per output pixel.
      float reach=min(52.,viewport.y*radius/(2.*frustum.y*max(.3,-p.z)));
      float angle=mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*3.,8.)*.09817477;
      float total=0.;
      for(int i=0;i<4;i++){
        float a=angle+float(i)*.78539816;vec2 D=vec2(cos(a),sin(a))*reach/viewport;
        float nearL=horizon(p,n,uv-D*.20,.45),nearR=horizon(p,n,uv+D*.20,.45);
        float farL=horizon(p,n,uv-D*.78,radius),farR=horizon(p,n,uv+D*.78,radius);
        total+=max(nearL,farL*.88)+max(nearR,farR*.88);
      }
      visibility=1.-clamp(total*.205,0.,.58)*(1.-smoothstep(48.,110.,-p.z));
    }
    // Store a bounded luminance-only lens response beside AO. Its broad,
    // low-amplitude shoulder supports light sources without an overblown halo.
    vec3 src=texture2D(radiance,uv).rgb;
    vec3 highlight=max(src-vec3(1.10),0.);
    highlight=highlight/(1.+highlight);
    gl_FragColor=vec4(visibility,highlight);
  }`;
const composite=`${reconstruction}
  uniform highp sampler2D indirect;uniform vec2 aoSize;
  uniform mat4 viewToWorld;uniform vec3 keyDirection,keyTint,airTint,airToward;
  uniform float airDensity,heightFalloff,daylight,cloud,exposure;
  float depthWeight(float a,float b){return 1./(1.+80.*abs(a-b)/max(.5,a));}
  vec3 decodedGlare(vec4 s){return s.gba/max(vec3(.055),1.-s.gba);}
  void main(){
    vec2 uv=gl_FragCoord.xy/viewport,px=1./viewport;
    vec3 base=texture2D(radiance,uv).rgb;
    vec3 A=texture2D(radiance,uv-vec2(px.x,0.)).rgb,B=texture2D(radiance,uv+vec2(px.x,0.)).rgb;
    vec3 C=texture2D(radiance,uv-vec2(0.,px.y)).rgb,D=texture2D(radiance,uv+vec2(0.,px.y)).rgb;
    float g=guide(base),ga=guide(A),gb=guide(B),gc=guide(C),gd=guide(D);
    float curvature=abs(g-.25*(ga+gb+gc+gd));
    float spread=max(max(ga,gb),max(gc,gd))-min(min(ga,gb),min(gc,gd));
    if(spread>.16&&curvature>.048){
      vec2 direction=vec2(gc-gd,gb-ga);
      direction/=max(max(abs(direction.x),abs(direction.y)),.0001);
      base=mix(base,.5*(texture2D(radiance,uv-px*direction*.45).rgb+texture2D(radiance,uv+px*direction*.45).rgb),.60);
    }
    float depth=depthAt(uv),z=linearDepth(depth);
    // Bilateral upscale: reconstruct low-res visibility from the nearest
    // depth-compatible samples. Far silhouettes must not collect halos.
    if(depth<.999999){
      vec2 coord=uv*aoSize-.5,corner=floor(coord),frac=fract(coord);
      float accum=0.,sum=0.;
      for(int j=0;j<2;j++)for(int i=0;i<2;i++){
        vec2 o=vec2(float(i),float(j));vec2 q=(corner+o+.5)/aoSize;
        q=clamp(q,.5/aoSize,1.-.5/aoSize);
        float sampleZ=linearDepth(depthAt(q));
        vec2 bilinear=mix(1.-frac,frac,o);
        float w=bilinear.x*bilinear.y*pow(depthWeight(z,sampleZ),2.);
        accum+=texture2D(indirect,q).r*w;sum+=w;
      }
      float vis=sum>.002?accum/sum:1.;
      // No G-buffer means direct/indirect aren't independently resolved here.
      // Preserve strong direct/emissive peaks and approximate diffuse bounce
      // to avoid charcoal-black cavities on bright materials.
      float influence=mix(.91,.39,smoothstep(.16,1.75,luminance(base)));
      vec3 bounce=clamp(base/(base+vec3(.48)),0.,1.)*(1.-vis)*.31;
      base*=mix(vec3(1.),vec3(vis)+bounce,influence);
      vec3 p=pointAt(uv),worldP=(viewToWorld*vec4(p,1.)).xyz;
      vec3 ray=mat3(viewToWorld)*normalize(p);
      float a=max(0.,viewToWorld[3].y),b=max(0.,worldP.y);
      float delta=(b-a)*heightFalloff;
      // Analytical integral of exp(-height/H) along this finite segment.
      // Handle coincident heights separately to avoid a 0/0 horizon band.
      float integrated=abs(delta)<.001?exp(-a*heightFalloff):
        (exp(-a*heightFalloff)-exp(-b*heightFalloff))/delta;
      float distanceToEye=max(0.,length(p)-2.);
      float optical=distanceToEye*airDensity*max(.0001,integrated)+distanceToEye*airDensity*.15;
      float transmittance=exp(-optical);
      // Aerosol and broad Rayleigh approximation use the radiance of the real
      // photographed horizon. Forward Mie-like lobe is strongest sunward.
      float mu=clamp(dot(ray,keyDirection),-1.,1.);
      float forward=pow(max(mu,0.),5.5)*(1.-cloud*.72)*daylight;
      vec3 air=mix(airTint,airToward,.45+.55*max(mu,0.));
      air+=keyTint*(.12*forward);
      base=base*transmittance+air*(1.-transmittance);
    }
    // Restrained optical glare, radiance-linear before tone mapping.
    vec2 off=1.45/aoSize;
    vec3 halo=decodedGlare(texture2D(indirect,uv+vec2(off.x,0.)))+decodedGlare(texture2D(indirect,uv-vec2(off.x,0.)))+
      decodedGlare(texture2D(indirect,uv+vec2(0.,off.y)))+decodedGlare(texture2D(indirect,uv-vec2(0.,off.y)));
    base+=halo*.010;
    gl_FragColor=vec4(max(base,0.),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
export function createRadianceResolve(){
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,stencilBuffer:false});
  target.texture.name='Atlas linear scene radiance';
  target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);target.depthTexture.format=T.DepthFormat;
  const indirect=new T.WebGLRenderTarget(1,1,{format:T.RGBAFormat,type:T.UnsignedByteType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false,stencilBuffer:false});
  indirect.texture.name='Atlas half-resolution indirect visibility + highlights';
  const uniforms={radiance:U(target.texture),depthBuff:U(target.depthTexture),indirect:U(indirect.texture),viewport:U(new T.Vector2(1,1)),aoSize:U(new T.Vector2(1,1)),frustum:U(new T.Vector2()),nearFar:U(new T.Vector2()),viewToWorld:U(new T.Matrix4()),
    keyDirection:U(new T.Vector3()),keyTint:U(new T.Color()),airTint:U(new T.Color()),airToward:U(new T.Color()),airDensity:U(0),heightFalloff:U(.075),daylight:U(1),cloud:U(0),exposure:U(1)};
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const camera=new T.Camera(),scene=new T.Scene(),aoScene=new T.Scene();
  const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader,fragmentShader:composite});
  const aoMaterial=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader,fragmentShader:occlusion,toneMapped:false});
  const mesh=new T.Mesh(geometry,material),aoMesh=new T.Mesh(geometry,aoMaterial);
  mesh.frustumCulled=aoMesh.frustumCulled=false;scene.add(mesh);aoScene.add(aoMesh);
  function setSize(w,h){
    const aw=Math.max(1,Math.ceil(w/2)),ah=Math.max(1,Math.ceil(h/2));
    if(target.width!==w||target.height!==h)target.setSize(w,h);
    if(indirect.width!==aw||indirect.height!==ah)indirect.setSize(aw,ah);
    uniforms.viewport.value.set(w,h);uniforms.aoSize.value.set(aw,ah);
  }
  function sample(renderer){const prev=renderer.getRenderTarget();try{renderer.setRenderTarget(indirect);renderer.render(aoScene,camera);}finally{renderer.setRenderTarget(prev);}}
  function present(renderer){renderer.render(scene,camera);}
  return {target,indirect,uniforms,setSize,sample,present,dispose(){target.dispose();indirect.dispose();geometry.dispose();material.dispose();aoMaterial.dispose();}};
}
