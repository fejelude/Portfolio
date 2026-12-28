import * as T from '../vendor/three-r160.1.mjs';
import {clamp,tau} from '../sculpt.mjs';

const palettes={Aurora:[0x7effd4,0x99e7ff,0x797eff,0xe9b0ff],Sunset:[0xff92bc,0xffc47d,0xff6077,0xf995fc],Cosmic:[0x9384ff,0x5a9afd,0xff9cdd,0x83fff3],Rainbow:[0xff647a,0xffcb63,0x88fda2,0x65bdff,0xbc82ff]};
export function build({scene,root,camera,state,set,rand,api,preview}){
 scene.background=new T.Color(0x050718);set(0,0,0,11,0,.2);
 const max=preview?610:2400,v=new Float32Array(max*3),p=new Float32Array(v.length),last=new Float32Array(v.length*2);
 const color=new Float32Array(v.length),lineColors=new Float32Array(last.length);
 const geom=new T.BufferGeometry(),lines=new T.BufferGeometry();
 function attach(g,id,a){g.setAttribute(id,new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage))}
 attach(geom,'position',p);attach(geom,'ink',color);attach(lines,'position',last);attach(lines,'color',lineColors);
 const dots=new T.Points(geom,new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`attribute vec3 ink;varying vec3 rgb;uniform float size;void main(){
    rgb=ink;vec4 pos=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*pos;gl_PointSize=clamp(size/max(1.,-pos.z),2.,26.);
  }`,uniforms:{size:{value:preview?96:118}},
  fragmentShader:`varying vec3 rgb;void main(){
    float r=length(gl_PointCoord-.5);
    gl_FragColor=vec4(rgb,.72*exp(-r*r*29.)+.15*exp(-r*r*12.));
  }`
 }));
 const tails=new T.LineSegments(lines,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.37,depthWrite:false,blending:T.AdditiveBlending}));
 dots.frustumCulled=tails.frustumCulled=false;root.add(dots,tails);
 const well=new T.Vector3(),plane=new T.Plane(),normal=new T.Vector3();
 let form='Free',burst=0,twist=.22;
 const rest=new Float32Array(v.length);
 let twin=false,manual=false,density=1700,mode='Attraction',power=1.2,speed=1,time=0;
 function palette(name){
  const shades=palettes[name].map(n=>new T.Color(n).convertLinearToSRGB());
  for(let j=0;j<max;j++){
   const c=shades[j%shades.length];c.toArray(color,3*j);c.toArray(lineColors,6*j);
  }
  geom.attributes.ink.needsUpdate=lines.attributes.color.needsUpdate=true;
 }
 palette('Cosmic');
 function spawn(i){
  const r=.42+rand()*4.19,a=rand()*tau;
  p[i]=r*Math.sin(a);p[i+1]=r*Math.cos(a)*.57+.37*Math.sin(r*4);p[i+2]=2*(rand()-.5)*r*.52;
  v[i]=Math.cos(a)*1.68;v[i+1]=-Math.sin(a)*1.68;v[i+2]=rand()-.5;
 }
 for(let i=0;i<v.length;i+=3)spawn(i);
 function sculpt(name){
  form=name;
  for(let i=0;i<max;i++){
   const a=tau*((i*.61803398875)%1),j=i*3,s=i%2?1:-1;
   const fuzz=()=>.105*(rand()-.5);
   if(name==='Heart'){
    rest[j]=3.18*Math.sin(a)**3;rest[j+1]=.19*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))+.32;
    rest[j+2]=.37*Math.sin(17*a);
   }else if(name==='Double helix'){
    const r=i%6<2?rand():1;
    rest[j]=1.35*(a-Math.PI);rest[j+1]=s*1.39*Math.sin(3*a)*r;rest[j+2]=s*1.39*Math.cos(3*a)*r;
   }else{
    rest[j]=(2.1+.87*Math.cos(3*a))*Math.cos(2*a);rest[j+1]=(2.1+.87*Math.cos(3*a))*Math.sin(2*a);rest[j+2]=1.47*Math.sin(3*a);
   }
   for(let k=j;k<j+3;k++)rest[k]+=fuzz();
  }
 }
 if(preview){sculpt('Knot');p.set(rest);v.fill(0)}
 const discover=()=>api.discover(mode,mode+' is on. Try moving your cursor.');
 const count=()=>Math.min(max,density,{Low:725,Medium:1700,High:2400}[api.tier()]);
 return {
  customCamera:true,
  key(k){
   const step={ArrowUp:[0,.3],ArrowDown:[0,-.3],ArrowLeft:[-.3,0],ArrowRight:[.3,0]}[k];
   if(!step)return false;
   manual=true;well.set(clamp(well.x+step[0],-5,5),clamp(well.y+step[1],-3,3),0);return true;
  },
  point(ray,down){
   if(down)discover();manual=true;camera.getWorldDirection(normal);
   plane.setFromNormalAndCoplanarPoint(normal,new T.Vector3());
   ray.intersectPlane(plane,well);
  },
  leave(){manual=false},
  controls(){
   api.select('Force',['Attraction','Repulsion','Vortex'],v=>{mode=v;discover()});
   api.button('Discover this force',discover);
   api.select('Shape',['Free','Knot','Double helix','Heart'],name=>{sculpt(name);api.say(name==='Free'?'Try two magnets.':'Try a burst and watch the shape come back.')});
   api.select('Palette',Object.keys(palettes),palette).value='Cosmic';
   api.button('Two magnets',b=>{twin=!twin;b.setAttribute('aria-pressed',twin)},false);
   api.button('Scatter',()=>{for(let i=0;i<v.length;i++)v[i]=p[i]*2.61;api.beep()});
   api.button('Burst',()=>{burst=.74;for(let i=0;i<v.length;i++)v[i]+=9*(rand()-.5);api.say('Particle burst!');api.beep()});
   api.range('Gravity',.2,3,power,.1,n=>power=n);
   api.range('Speed',.25,2,1,.25,n=>speed=n);
   api.range('Particles',250,2400,density,50,n=>density=n);
   api.range('Camera angle',-180,180,0,1,n=>state.yaw=n*Math.PI/180);
   api.button('Trails on',b=>{tails.visible=!tails.visible;b.textContent=tails.visible?'Trails on':'Trails off';b.setAttribute('aria-pressed',tails.visible)},true);
   api.button('Save PNG',()=>{const a=document.createElement('a');a.href=this.capture();a.download='feje-particle-art.png';a.click()});
  },
  update(dt){
   time+=dt*speed;burst=Math.max(0,burst-dt);twist+=dt*speed*.32;
   const turn=form==='Heart'?.23*Math.sin(time):twist,cs=Math.cos(turn),sn=Math.sin(turn);
   if(!manual)well.set(Math.sin(time*.62)*1.52,.8*Math.cos(time*.85),1.26*Math.sin(time*.35));
   const n=count(),h=Math.min(.046,dt*speed);
   geom.setDrawRange(0,n);lines.setDrawRange(0,n*2);
   dots.material.uniforms.size.value=preview?96:api.tier()==='High'?181:api.tier()==='Low'?84:122;
   for(let i=0;i<n*3;i+=3){
    const sign=twin&&i%2?-1:1;
    const x=well.x*sign-p[i],y=well.y*sign-p[i+1],z=well.z*sign-p[i+2];
    const k=h*power*5/(.55+x*x+y*y+z*z),s=mode==='Repulsion'?-1:mode==='Vortex'?.33:1;
    v[i]+=k*(x*s-(mode==='Vortex'?y:0));v[i+1]+=k*(y*s+(mode==='Vortex'?x:0));v[i+2]+=k*z;
    if(form!=='Free'&&burst<=0){
     const x0=rest[i],z0=rest[i+2],damp=Math.exp(-h*4.2);
     for(let j=i;j<i+3;j++){
      const target=j===i?x0*cs-z0*sn:j===i+2?z0*cs+x0*sn:rest[j];
      if(dt===0){p[j]=target;v[j]=0}
      else v[j]=damp*v[j]+h*16*(target-p[j]);
     }
    }
    for(let j=i;j<i+3;j++){
     v[j]-=(v[j]*.15+p[j]*.14)*h;p[j]+=v[j]*h;
     last[i+j]=p[j];last[i+3+j]=p[j]-v[j]*.14;
    }
    if(p[i]**2+p[i+1]**2+p[i+2]**2>(form==='Free'?37:95))spawn(i);
   }
   geom.attributes.position.needsUpdate=lines.attributes.position.needsUpdate=true;
  }
 };
}
