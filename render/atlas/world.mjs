// Meridian Atlas • deterministic city generator. Distances are metres; +Y is up.
// Roads constrain parcels; parcel grammar determines architecture. Camera travel changes
// residency, not the seeded layout. Graphics/landmark kits own their shared resources.
import {hangLights} from './lanterns.mjs';
import * as T from '../../js/vendor/three-r160.1.mjs';
import { buildLanes, laneGeometry, laneObstacles, laneOccluders, fittingObstacles, createFrontages } from './world/lanes.mjs';
import {districtInfo,generateDistrict} from './world/districts.mjs';
import {streetSection,sectionForEdge,curbHeight,streetFittings,renderStreet} from './world/streets.mjs';
import {vendingCabinet} from './art/public-life.mjs';
import {signalState,streetVehicles,streetWalks} from './world/mobility.mjs';
import {loadPortraitGeometry} from './characters/portrait.mjs';
import {createVehicleGeometries} from './vehicles.mjs';
import {landmarkSpecs, createLandmark} from './art.mjs';

const BLOCK = 52, HALF_ROAD = 4.55, CURB = .16;
const SITES = [[0,0],[1,-1],[-1,-2]];
const REGIONS = {
  tokyo:{tiles:5, river:6, period:15, trees:['#78815c','#9a9b72','#88946a','#60765a'], facades:['#e4dcc8','#a9bfc3','#e3cfc2','#b8bcae'], body:['#ebdfb4','#aa2237','#306672','#f3ccb1'], labels:['写真室','喫茶','書店','花屋','珈琲','文具'], sub:['CAMERA','KISSA','BOOKS','FLOWERS','COFFEE','PAPER'], sign:['#384b50','#954933','#2f5e61','#aa6375','#7d5d43','#5b6277']},
  shanghai:{tiles:6, river:2, period:14, trees:['#4b603e','#839656','#68824d','#99a064'], facades:['#d5ae91','#c2b9a9','#acc6be','#dfc096'], body:['#554b45','#7c392f','#ad7554','#bfb190'], labels:['书局','茶室','照相馆','花店','面馆','咖啡'], sub:['BOOKROOM','TEAHOUSE','STUDIO','FLORIST','NOODLES','COFFEE'], sign:['#6a392f','#54654e','#5c4c4c','#6b5d42','#8e4a32','#485f59']},
  seoul:{tiles:4, river:-3, period:17, trees:['#544e32','#947b49','#637648','#8a955a'], facades:['#c9c3ae','#d6b9a9','#b8cad2','#c1b4ae'], body:['#404750','#eeac83','#7c7974','#386778'], labels:['서점','다방','사진관','꽃집','공방','카페'], sub:['BOOKS','TEA','PHOTO','FLOWERS','ATELIER','CAFE'], sign:['#425b63','#8a5a49','#755c70','#526447','#8e7049','#526079']}
};
const mod=(a,m)=>((a%m)+m)%m;
function seedOf(s){let n=2166136261;for(const ch of String(s??'meridian'))n=Math.imul(n^ch.charCodeAt(0),16777619);return n>>>0;}
function bits(s,x,z,k=0){let n=s^Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(k,1442695041);n=Math.imul(n^(n>>>13),1274126177);return (n^(n>>>16))>>>0;}
const noise=(s,x,z,k=0)=>bits(s,x,z,k)/4294967296;
const pick=(a,v)=>a[Math.min(a.length-1,Math.floor(v*a.length))];
const local=(c)=>mod(c,BLOCK);
const nearStreet=(v)=>Math.min(local(v),BLOCK-local(v))<HALF_ROAD;
const siteId=(ix,iz)=>SITES.findIndex(([x,z])=>x===ix&&z===iz);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
function elevation(region,x,z){
  if(region==='seoul'){
    const relief=(xx,zz)=>3.25*Math.sin(zz/82)+1.65*Math.sin((xx+zz*.37)/64)+2.8*Math.sin((zz-27)/36)+.68*Math.sin((xx+.32*zz)/25);
    const ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK),v=relief(x,z);
    if(siteId(ix,iz)<0)return v;
    const cx=ix*BLOCK+26,cz=iz*BLOCK+26,d=Math.max(Math.abs(x-cx),Math.abs(z-cz));
    const a=clamp((d-12.10)/12.9,0,1),t=a*a*(3-2*a);
    return relief(cx,cz)*(1-t)+v*t;
  }
  if(region==='tokyo') return .3*Math.sin(x/80)*Math.sin(z/64);
  return .12*Math.sin(z/88);
}
function isRiver(c,ix){return mod(ix-c.river,c.period)===0;}
function isBridge(iz){return mod(iz,2)===0;}
function inChannel(c,x,z){
  if(!isRiver(c,Math.floor(x/BLOCK)))return false;
  const u=local(x);return u>7.8&&u<BLOCK-7.8&&!(nearStreet(z)&&isBridge(Math.round(z/BLOCK)));
}
function heightAt(r,c,x,z){return elevation(r,x,z)+(nearStreet(x)||nearStreet(z)?0:CURB);}
function planParcels(region,c,seed,ix,iz){
 const ox=ix*BLOCK,oz=iz*BLOCK,site=siteId(ix,iz),river=isRiver(c,ix);
 if(site>=0){
   const plan={type:'court',district:districtInfo(region,'court'),lots:[],props:[],points:[],trees:[]};
   plan.streetDetails=streetFittings(region,seed,ix,iz,plan,x=>isRiver(c,x));return plan;
 }
 if(river){
   const points=[];
   for(const q of [6.25,45.75])points.push({id:region+':'+ix+':'+iz+':river:'+q,kind:'view',name:region==='tokyo'?'Canal walk':region==='seoul'?'Stream walk':'Waterfront promenade',x:ox+q,z:oz+26,faceYaw:q<26?Math.PI/2:-Math.PI/2,wait:5});
   const props=noise(seed,ix,iz,71)>.32?[{x:ox+7.08,z:oz+20.2,w:.48,d:1.72,kind:'bench',face:3,solid:true,variant:.65},{x:ox+44.92,z:oz+33.1,w:.48,d:1.54,kind:'bench',face:1,solid:true,variant:.25}]:[];
   const trees=noise(seed,ix,iz,179)>.37?[[6.05,13.2],[45.95,39.4]]:[[6.1,35.7]];
   return {type:'river',district:districtInfo(region,'canal'),lots:[],props,points,trees,streetDetails:[]};
 }
 const plan=generateDistrict(region,c,seed,ix,iz,SITES);
 // Street trees occupy the existing verge, not a randomly selected doorway.
 // Garden trees are limited to non-colliding original pockets.
 const close=(x,z)=>plan.lots.concat(plan.props).some(o=>Math.abs(o.x-ox-x)<o.w/2+1.1&&Math.abs(o.z-oz-z)<o.d/2+1.1);
 const candidates=plan.type==='grove'?[[9.1,11.2],[20.4,19.2],[34.5,10.8],[42.8,24.9],[16.4,34.9],[33.8,36.1]]:
  noise(seed,ix,iz,185)>.41?[[6.45,16.0],[45.6,36.0]]:[[6.45,33.5]];
 plan.trees=candidates.filter(([x,z])=>!close(x,z));
 plan.streetDetails=streetFittings(region,seed,ix,iz,plan,x=>isRiver(c,x));
 return plan;
}
// An original seamless facade atlas. Four floors × four bays, with inset reveals,
// alternating shutters/curtains, mullions, slab edges, painted panels and patina.
// World-space texture frequency avoids the 'one stretched window per tower' effect.
function facadeMaterial(region,seed,annex=false,glazed=false){
  const size=256, color=new Uint8Array(size*size*4), emission=new Uint8Array(color.length), rough=new Uint8Array(color.length);
  const stone=annex?[155,121,103]:region==='shanghai'?[185,174,154]:region==='seoul'?[160,157,151]:[168,170,166];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4,bay=x>>6,floor=y>>6,u=x%64,v=y%64,r=noise(seed,bay,floor,12);
    const xx=annex?12:8, yy=annex?13:10, inside=u>xx&&u<64-xx&&v>yy&&v<51;
    const dust=(noise(seed,x,y,3)-.5)*10+Math.sin(x*.1+y*.03)*1.8+Math.min(4,Math.max(0,20-v)*.4);
    let base=stone,light=[0,0,0],fac=1,rg=192;
    if(glazed){
      const mullion=u<3||u>61||v<3||v===42||v===43;
      const spandrel=v>44&&v<61;
      if(mullion){base=[102,119,119];fac=.76+.1*(u%3);rg=134;}
      else if(spandrel){base=[58,77,82];fac=1+.035*Math.sin(u*.11);rg=90;}
      else if(r>.86){base=[155,143,113];light=[51,37,19];rg=92;}
      else{
        const reflection=.65+.22*r+.12*(u/64)+.14*v/64+.09*Math.sin((x+y*.14)*.047);
        base=[79,125+9*r,137+11*r];fac=reflection;rg=67;
        if(v>31&&r<.42){fac*=.72+.10*(Math.sin(u*.1)+1);}
      }
    }else if(inside){
      const frame=u<xx+3||u>61-xx||v<yy+3||v>48||Math.abs(u-32)<1.25;
      if(frame){base=[55,57,55];rg=152;}
      else if(r>.68){
        const shade=(u<25&&r>.84)||((v%8)<2&&r<.78);
        base=shade?[121,114,99]:[202,176+15*r,143];fac=.8+.15*(v/64);
        light=shade?[11,8,5]:[90,66,39];rg=98;
      } else {
        base=[60+31*r,80+33*r,88+35*r];fac=.81+.24*v/64+.12*Math.sin(u*.08+bay*4)+(v<yy+7?-.17:0);rg=68;
      }
    }else{
      if(v<2||v===53)fac=.7;else if(v===3||v===54)fac=1.13;
      if(annex&&(v%7<1||mod(u+(Math.floor(v/7)%2)*12,24)<1))fac=.77;
      if(u<2)fac*=.91;
    }
    for(let j=0;j<3;j++){color[i+j]=clamp(base[j]*fac+dust,0,255);emission[i+j]=light[j];rough[i+j]=rg;}
    color[i+3]=rough[i+3]=emission[i+3]=255;
  }
  function texture(data,srgb){const t=new T.DataTexture(data,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.needsUpdate=true;return t;}
  const m=new T.MeshStandardMaterial({map:texture(color,true),roughnessMap:texture(rough,false),roughness:1,metalness:glazed?.30:.09,
    emissive:0xffe4c7,emissiveMap:texture(emission,true),emissiveIntensity:1});
  m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    #ifdef USE_INSTANCING
      vec3 ext=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec2 metres=abs(normal.x)>0.5?ext.zy:(abs(normal.y)>0.5?ext.xz:ext.xy);
      vec2 seedOffset=vec2(fract(instanceMatrix[3].x*.141),fract(instanceMatrix[3].z*.173));
      vec2 facadeUv=uv*max(vec2(1.),floor(metres/vec2(2.4,3.1)+.5))*.25+floor(seedOffset*4.)*.25;
      vMapUv=facadeUv;vRoughnessMapUv=facadeUv;vEmissiveMapUv=facadeUv;
    #endif`);};
  m.userData.release=()=>{m.map.dispose();m.roughnessMap.dispose();m.emissiveMap.dispose();m.dispose();};
  return m;
}
function makeSigns(c,region){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  for(let i=0;i<8;i++){
    const x=(i%2)*256,y=Math.floor(i/2)*128,k=i%c.labels.length;
    ctx.fillStyle=c.sign[k];ctx.fillRect(x,y,256,128);
    ctx.strokeStyle='#e1d6bb';ctx.lineWidth=2;ctx.strokeRect(x+6,y+6,244,116);
    ctx.fillStyle='#f7edda';ctx.textAlign='center';ctx.font='bold 42px system-ui, sans-serif';ctx.fillText(c.labels[k],x+128,y+67,222);
    ctx.font='bold 14px ui-monospace, monospace';ctx.fillText(c.sub[k].split('').join(' '),x+128,y+96,217);
    ctx.fillStyle='#bfb39a';ctx.fillRect(x+17,y+19,21,2);
  }
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;
  const m=new T.MeshStandardMaterial({map:t,emissive:0xffeed4,emissiveMap:t,emissiveIntensity:.065,color:0xc0c3b8,roughness:.82});
  // Use pre-rasterized original lettering so a browser without local CJK
  // fonts never substitutes tofu. The painted fallback remains available if
  // the optional local texture fails to decode or the region is switched.
  let live=true,finish; m.userData.ready=new Promise(done=>{finish=done;});const signImg=new T.TextureLoader().load(new URL('./world/signs-'+region+'.webp',import.meta.url).href,img=>{
    if(live){img.colorSpace=T.SRGBColorSpace;img.anisotropy=4;m.map=m.emissiveMap=img;m.needsUpdate=true;}finish();
  },undefined,()=>finish());
  m.userData.release=()=>{live=false;finish();t.dispose();signImg.dispose();m.dispose();};return m;
}
const dummy=new T.Object3D(), tint=new T.Color();
function phasePose(x,y,z,w,h,d,rx=0,ry=0,rz=0){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();return dummy.matrix;
}
function batchBuilder(worldGroup,geo,mats){
  const entries=new Map(), surfaces=new Map(), signs={v:[],uv:[],i:[]},point=new T.Vector3();
  function put(mat,g,x,y,z,w,h,d,col='#ffffff',rx=0,ry=0,rz=0){
    if(g.startsWith('upperGlass-')){
      // One immutable indexed glazing batch per parcel and material. Six
      // distinct UV crops need not be six separate GPU draw calls.
      let b=surfaces.get(mat);if(!b){b={v:[],uv:[],i:[],c:[]};surfaces.set(mat,b);}
      const shape=geo[g],p=shape.attributes.position,uv=shape.attributes.uv,index=shape.index,start=b.v.length/3,m=phasePose(x,y,z,w,h,d,rx,ry,rz);
      tint.set(col);for(let j=0;j<p.count;j++){point.fromBufferAttribute(p,j).applyMatrix4(m);b.v.push(point.x,point.y,point.z);b.uv.push(uv.getX(j),uv.getY(j));b.c.push(tint.r,tint.g,tint.b);}
      for(let j=0;j<index.count;j++)b.i.push(start+index.getX(j));
      return;
    }
    const k=g+':'+mat;let b=entries.get(k);if(!b){b={g,mat,v:[],c:[]};entries.set(k,b);}
    b.v.push(...phasePose(x,y,z,w,h,d,rx,ry,rz).elements);tint.set(col);b.c.push(tint.r,tint.g,tint.b);
  }
  function faceSign(x,y,z,w,h,dir,id,pitch=0,yawOffset=0){
    const a=dir*Math.PI/2+yawOffset,dx=Math.cos(a)*w/2,dz=-Math.sin(a)*w/2,verts=signs.v.length/3,
      vx=Math.sin(a)*Math.sin(pitch)*h/2,vy=Math.cos(pitch)*h/2,vz=Math.cos(a)*Math.sin(pitch)*h/2;
    signs.v.push(x-dx-vx,y-vy,z-dz-vz,x+dx-vx,y-vy,z+dz-vz,x+dx+vx,y+vy,z+dz+vz,x-dx+vx,y+vy,z-dz+vz);
    const u0=(id%2)*.5+.002,u1=u0+.496,v1=1-Math.floor(id/2)*.25-.002,v0=v1-.246;
    signs.uv.push(u0,v0,u1,v0,u1,v1,u0,v1);signs.i.push(verts,verts+1,verts+2,verts,verts+2,verts+3);
  }
  function surface(mat,x0,z0,x1,z1,height,n=2){
    let b=surfaces.get(mat);if(!b){b={v:[],uv:[],i:[]};surfaces.set(mat,b);}
    const start=b.v.length/3;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*j/n;b.v.push(x,height(x,z),z);b.uv.push(x/5,z/5);
      if(j<n&&i<n){const a=start+j*(n+1)+i;b.i.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);}
    }
  }
  function poly(mat,vertices,upward=false,double=false){
    if(vertices.length<3)return;let b=surfaces.get(mat);if(!b){b={v:[],uv:[],i:[]};surfaces.set(mat,b);}
    const first=b.v.length/3,a=vertices[0];let normalY=0;
    // At tapered ends the first fan triangle can be degenerate, while the
    // other is not. Accumulate the polygon's oriented horizontal area.
    for(let j=1;j<vertices.length-1;j++){const q=vertices[j],r=vertices[j+1];normalY+=(q[2]-a[2])*(r[0]-a[0])-(q[0]-a[0])*(r[2]-a[2]);}
    const rev=upward&&normalY<0;
    for(const p of vertices){b.v.push(...p);b.uv.push(p[0]/4.04,p[2]/4.04);}
    for(let j=1;j<vertices.length-1;j++){
      if(rev)b.i.push(first,first+j+1,first+j);else b.i.push(first,first+j,first+j+1);
    }
    if(double)poly(mat,[...vertices].reverse(),false,false);
  }
  function quad(mat,vertices,upward=false,double=false){poly(mat,vertices,upward,double);}
  function finish(){
    for(const {g,mat,v,c} of entries.values()){
      const mesh=new T.InstancedMesh(geo[g],mats[mat],v.length/16);
      mesh.instanceMatrix.array.set(v);mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(c),3);
      mesh.computeBoundingSphere();if(g.startsWith('scan-'))mesh.frustumCulled=false;mesh.castShadow=g.startsWith('scan-')||['facade','curtain','brick','concrete','timber','plant','neutral','plaster','laneBrick','darkBrick','cladTile','smallTile','curbStone','bark','roof','canvasAwning','lampPaper','streetInset0','streetInset1'].includes(mat);mesh.receiveShadow=true;
      worldGroup.add(mesh);
    }
    for(const [mat,b] of surfaces){
      const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(b.v,3));geom.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      geom.setIndex(b.i);if(b.c)geom.setAttribute('color',new T.Float32BufferAttribute(b.c,3));geom.computeVertexNormals();geom.computeBoundingSphere();
      const mesh=new T.Mesh(geom,mats[mat]);mesh.userData.ownedGeometry=true;mesh.receiveShadow=true;worldGroup.add(mesh);
    }
    if(signs.i.length&&mats.sign){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(signs.v,3));g.setAttribute('uv',new T.Float32BufferAttribute(signs.uv,2));g.setIndex(signs.i);g.computeVertexNormals();
      const m=new T.Mesh(g,mats.sign);m.userData.ownedGeometry=true;worldGroup.add(m);
    }
  }
  return {put,surface,quad,poly,faceSign,finish,materials:mats,practicals:[]};
}
function drawBuilding(batch,p,region,c,detail,k){
  const {x,z,w,d,h,row,face,westEast,residential}=p, y=elevation(region,x,z)+CURB-.32, sign=bits(441,x|0,z|0)%6;
  const b=(mat,xx,yy,zz,ww,hh,dd,color,rx=0,ry=0,rz=0)=>batch.put(mat,'box',xx,yy,zz,ww,hh,dd,color,rx,ry,rz);
  const workshop=p.kind==='workshop',pitchRoof=residential||h<10.1&&p.kind==='market'&&((region==='shanghai'&&p.serial%3===2)||(region==='tokyo'&&p.serial%4===1)||(region==='seoul'&&p.serial%4===0)),printed=workshop?'darkBrick':residential?'brick':h>16&&(p.v>.33||p.kind==='towers')?'curtain':'facade';
  const physical=detail===0&&h<19.2,facadeType=physical?(region==='shanghai'?(workshop?'darkBrick':'laneBrick'):
    region==='seoul'?(workshop?'darkBrick':residential?'neutral':'smallTile'):
      (workshop?'cladTile':p.v<.24?'laneBrick':p.v>.86?'cladTile':'smallTile')):printed;
  const shellTint=physical&&facadeType==='cladTile'?'#e9e7df':physical&&region==='shanghai'?'#e4d6c4':p.shade;
  const dir=face*Math.PI*.5,sn=Math.sin(dir),cs=Math.cos(dir);
  const fd=(westEast?w:d)/2, front=westEast?d:w;
  const fx=x+sn*(fd+.04),fz=z+cs*(fd+.04);
  // Solid footing into graded ground, even when a hillside drops a metre
  // across a house. The floor and roofs remain level and attached.
  const base=Math.min(...[-1,1].flatMap(a=>[-1,1].map(q=>elevation(region,x+a*w*.49,z+q*d*.49))))+CURB-.22;
  if(base<y-.09)b(workshop?'darkBrick':'concrete',x,(base+y)*.5,z,w+.035,y-base+.07,d+.035,'#a69e90');
  const floor=Math.min(3.28,h-.15),opening=detail===0&&floor>2.64&&front>4.4&&(!residential||p.v>.58);
  const W=(u,o,v,ww,hh,dd,mat,col)=>b(mat,fx+u*cs+o*sn,y+v,fz-u*sn+o*cs,ww,hh,dd,col,0,dir);
  if(opening){
    const basement=floor,depth=.83;
    b(facadeType,x,y+(h+basement)*.5,z,w,h-basement,d,shellTint);
    b(physical?facadeType:workshop?'darkBrick':region==='shanghai'?'laneBrick':'smallTile',x-sn*depth*.5,y+basement*.5,z-cs*depth*.5,w-(westEast?depth:0),basement,d-(westEast?0:depth),shellTint);
    for(const end of [-1,1])W(end*front*.46,-depth*.50,basement*.5,front*.08,basement,depth,'plaster','#bfb6a6');
  }else b(facadeType,x,y+h/2,z,w,h,d,shellTint);
  b('neutral',x,y+h+.12,z,w+.25,.25,d+.25,residential?'#77716a':'#929a98');
  // The older window atlas included surrounding different-scale bricks and
  // tilework, reading like a stuck-on rectangular photograph. Ordinary walls
  // use continuous masonry or small ceramic cladding, with independent glazed
  // aperture crops, true mullions, cast shadows and weathering details.
  if(physical){
    const storeys=Math.max(0,Math.min(5,Math.floor((h-2.72)/2.82))),band=region==='shanghai'?'#a29b8d':region==='seoul'?'#aaa89c':'#b4b0a5';
    // A narrow, physically sized damp skirting and continuous drip course.
    b(region==='shanghai'?'darkBrick':'cladTile',x,y+.20,z,w+.035,.41,d+.035,'#d4cfc0');
    for(let k=1;k<=storeys;k++){
      const by=Math.min(h-.17,3.10+(k-1)*2.92);
      b('neutral',x,y+by,z,w+.10,.11,d+.10,band);
    }
    for(let side=0;side<4;side++){
      const angle=side*Math.PI/2,ss=Math.sin(angle),cc=Math.cos(angle),normal=side%2?w:d,len=side%2?d:w,xx=x+ss*(normal/2+.009),zz=z+cc*(normal/2+.009);
      const U=(u,l,v,ww,hh,dd,mat,col)=>b(mat,xx+cc*u+ss*l,y+v,zz-ss*u+cc*l,ww,hh,dd,col,0,angle);
      const bays=Math.max(1,Math.min(6,Math.floor((len-.45)/(region==='shanghai'?2.76:2.62)))),bay=(len-.44)/bays;
      for(let k=1;k<=storeys;k++){
        const yy=Math.min(h-.91,3.08+(k-1)*2.92+1.45);
        for(let j=0;j<bays;j++){
          // A believable spacing/width, not the same repeated six-window
          // row. Shops have wider paired windows; party end walls have
          // a narrower stairwell casement and one deliberately solid bay.
          if(len>8&&bays>3&&j===bays-2&&(p.serial+side+k)%5===2)continue;
          const u=-len*.5+.22+(j+.5)*bay,w0=Math.min(bay*.79,region==='shanghai'?1.47:1.68),
            id=(j+2*k+side+p.serial)%6,masonry=region==='shanghai'?'#c5bca7':'#a9a69a',frame=region==='shanghai'?'#746650':'#787a72',
            balcony=!batch.economy&&side!==((face+1)%4)&&(p.serial+j+k+side)%(region==='shanghai'?7:5)===0&&(!batch.focus?(p.serial+j)%2===0:true),
            hh=Math.min(balcony?1.85:1.49,Math.max(.81,h-yy-.16)*2),ww=balcony?Math.min(bay*.84,1.94):w0;
          // Texture crop excludes all exterior masonry, and sits inside
          // a real opening reveal. The backing and shadow edges stay
          // darker than plaster; trim projects by centimetres, not metres.
          U(u,.052,yy,ww+.15,hh+.14,.12,'neutral','#4f514b');
          batch.put('upperInset','upperGlass-'+region+'-'+id,xx+cc*u+ss*.125,y+yy,zz-ss*u+cc*.125,ww-.032,hh-.048,1,'#dcdcd2',0,angle);
          // The recessed dark casing is already a continuous ring;
          // the two lateral jambs and drip edge use low-cost exposed-face
          // strips (one quad-facing solid), not redundant hidden boxes.
          if(!batch.economy)for(const e of [-1,1])U(u+e*(ww*.50+.025),.118,yy,.067,hh+.15,.105,'neutral',frame);
          U(u,.12,yy+hh*.52,ww+.17,.10,.20,'neutral',masonry);
          U(u,.186,yy-hh*.52,ww+.21,.115,.33,'neutral',masonry);
          if(id%3!==2)U(u+ww*.07,.159,yy,.037,hh-.045,.055,'metal','#a2a096');
          if(balcony){
            const v=yy-hh*.54;U(u,.37,v-.095,ww+.33,.16,.71,'neutral','#b2ae9e');U(u,.69,v+.70,ww+.26,.065,.06,'metal','#717971');
            for(let t=0;t<4;t++)U(u-ww*.51+t*ww*.34,.69,v+.35,.040,.66,.052,'metal','#7a7e73');
            for(const e of [-1,1])U(u+e*ww*.53,.43,v+.35,.048,.68,.51,'metal','#777d76');
            if(batch.focus&&(p.serial+j+k)%3===1){
              U(u+ww*.24,.36,v+.15,.48,.23,.30,'neutral','#a98c6e');
              if(batch.materials.leavesFern)batch.put('leavesFern','spray',xx+cc*(u+ww*.24)+ss*.42,y+v+.42,zz-ss*(u+ww*.24)+cc*.42,.43,.41,.42,'#fff7dc',.11,angle+.70,0);
            }
          }
          if(!batch.economy&&id%4===1&&region!=='shanghai'){
            const sv=u+Math.min(bay*.44,ww*.58),ry=yy-.31;U(sv,.19,ry,.49,.35,.28,'metal','#b0b2a6');
            U(sv,.34,ry,.37,.275,.023,'neutral','#747c70');
            for(let g=0;g<3;g++)U(sv,.362,ry-.07+g*.069,.33,.022,.023,'neutral','#a4aaa0');
          }
        }
      }
      // Rainwater downpipe at one party wall helps articulate a long return.
      if(!batch.economy&&len>6){
        const u=len*.5-.16;U(u,.10,h*.51,.064,h*.94,.072,'metal','#8b8b7e');
        U(u,.131,h*.26,.094,.064,.10,'metal','#777d72');U(u,.131,h*.76,.094,.064,.10,'metal','#777d72');
      }
    }
  }
  if(detail<2&&h>18){
    // Setbacks, sunscreens and articulated crowns break the uniform roof datum.
    if(p.v>.58){
      b(facadeType,x-w*.16,y+h+2.45,z,w*.58,4.9,d*.78,p.shade);
      b('neutral',x-w*.16,y+h+4.94,z,w*.6,.17,d*.8,'#868b82');
      for(const si of [-1,1])b('neutral',x+si*(w*.5-.17),y+h*.5,z,.28,h,d+.19,'#a7a99c');
    }else if(p.v<.28&&!residential){
      const cap=Math.min(7,2.7+h*.07);
      b(facadeType,x+w*.1,y+h+cap*.48,z,w*.78,cap,d*.73,p.shade);
      b('neutral',x+w*.1,y+h+cap+.05,z,w*.8,.16,d*.75,'#b7b6aa');
    }
    b(facadeType,x+w*.11,y+h+1.5,z-d*.1,w*.58,3,d*.52,p.shade);
    b('neutral',x-w*.23,y+h+.6,z+d*.23,2.2,1.1,1.5,'#8c9597');
    if(h>28)b('neutral',x-w*.25,y+h+3.6,z+d*.22,.1,7.1,.1,'#5b6263');
  }else if(pitchRoof){
    // Long eaves and paired sloping roof planes; Seoul’s lanes use dark tile,
    // Shanghai’s brick rows use smaller weathered clay pitches.
    const rise=Math.min(w,d)*(region==='seoul'?.17:region==='tokyo'?.13:.235),cw=region==='seoul'?'#676e6b':region==='tokyo'?'#78817c':'#958678';
    b('timber',x,y+h+.035,z,w+.82,.22,d+.76,'#807360');
    batch.put('roof',region==='seoul'?'hipRoof':'gableRoof',x,y+h+.15,z,w+1.15,rise,d+.99,cw);
    b('roof',x,y+h+rise+.17,z,.21,.19,d*(region==='seoul'?.62:1)+.77,cw);
  }
  if(!pitchRoof&&h<19.2&&detail<2){
    // Service roofs have actual parapets and sparse mechanical silhouettes,
    // independently typed by block: not every house wears the same crown.
    const top=y+h+.16,color=region==='shanghai'?'#aa9380':'#898d86';
    for(const e of [-1,1])b('neutral',x+e*(w*.5-.10),top+.19,z,.19,.39,d+.10,color);
    for(const e of [-1,1])b('neutral',x,top+.19,z+e*(d*.5-.10),w+.08,.39,.19,color);
    const tx=x+(p.v-.5)*w*.68,tz=z+(p.serial%2?1:-1)*d*.24;
    if(p.v>.43){
      const cw=Math.min(w*.28,2.35),cd=Math.min(d*.24,2.22),ch=region==='seoul'?1.31:.82;
      b(p.v>.70?'cladTile':'neutral',tx,top+ch*.5,tz,cw,ch,cd,'#b4b2a3');
      b('metal',tx,top+ch+.064,tz,cw+.15,.128,cd+.12,'#a2a59c');
      if(detail===0&&batch.focus&&!batch.economy){
        b('neutral',tx,top+ch*.48,tz+cd*.5+.05,cw*.72,ch*.71,.075,'#747b72');
        const n=5;for(let j=0;j<n;j++)b('metal',tx,top+ch*.23+j*ch*.103,tz+cd*.5+.105,cw*.67,.044,.032,'#adb0a5');
      }
    }else if(region==='seoul'&&p.serial%3===1){
      batch.put('metal','round',tx,top+.52,tz,1.2,1.04,1.2,'#859a94');
      batch.put('metal','taper',tx,top+1.12,tz,1.25,.21,1.25,'#a5b1a9');
    }else if(region==='tokyo'&&p.serial%2===0){
      b('metal',tx,top+.80,tz,.045,1.60,.045,'#7a8580');
      b('metal',tx,top+1.49,tz,.71,.031,.039,'#859089');
      b('metal',tx,top+1.28,tz,.57,.026,.032,'#859089');
    }
  }
  if(detail<2&&h>20&&p.v>.55){
    // A vertical fin rhythm complements the horizontal spandrel strips of curtain wall.
    const n=Math.round(w/3.3);
    for(let i=0;i<=n;i++){const xx=x-w*.48+i*w*.96/n;
      b('neutral',xx,y+h/2,z+d/2+.11,.11,h,.22,'#b1b4a9');
    }
  }
  if(detail>1)return;
  // Back and return façades also serve actual streets. They are not blank
  // plaster panels stretching the full parcel behind the arrival corridor.
  for(let side=0;side<4;side++){
    if(side===face)continue;
    const angle=side*Math.PI/2,ss=Math.sin(angle),cc=Math.cos(angle),normal=side%2?w:d,length=side%2?d:w;
    const xx=x+ss*(normal/2+.011),zz=z+cc*(normal/2+.011);
    const S=(u,l,v,ww,hh,dd,mat,col)=>b(mat,xx+cc*u+ss*l,y+v,zz-ss*u+cc*l,ww,hh,dd,col,0,angle);
    const doorH=Math.min(2.25,h-.52),offset=(p.v-.5)*length*.39;
    const door=(u,doorW=1.06)=>{
      const cx=xx+cc*u+ss*.38,cz=zz-ss*u+cc*.38,base=walkBase(region,c,cx,cz)-y+.022,mat=workshop?'metal':'timber',ink=workshop?'#8c8d80':'#9b856b';
      S(u,.08,base+doorH*.5,doorW+.20,doorH+.14,.15,'neutral','#514d42');
      S(u,.16,base+doorH*.5,doorW-.085,doorH-.09,.077,mat,ink);
      // Two substantial inset lower panels plus a real dark transom.
      for(const v of [.30,.79])S(u,.209,base+v,doorW*.67,.34,.032,'neutral',workshop?'#a4a79c':'#81715b');
      S(u,.22,base+doorH*.76,doorW*.79,doorH*.35,.08,'neutral','#504d44');
      batch.put('upperInset','upperGlass-'+region+'-'+((p.serial+side)%6),xx+cc*u+ss*.274,y+base+doorH*.76,zz-ss*u+cc*.274,doorW*.70,doorH*.31,1,'#d5d3c8',0,angle);
      S(u,.294,base+doorH*.76,.035,doorH*.31,.053,'metal','#a29e8f');
      S(u,.29,base+.055,doorW+.27,.076,.44,'neutral','#b1aa9a');
      S(u+doorW*.31,.265,base+1.08,.068,.22,.08,'metal','#b1b0a0');
      S(u+doorW*.31,.312,base+1.12,.023,.12,.035,'metal','#c2b9a7');
      S(u,.17,base+doorH+.085,doorW+.26,.13,.28,'neutral','#a8a395');
      if(length>5.3){S(u+doorW*.72,.17,base+1.83,.34,.20,.055,'neutral','#62736e');batch.faceSign(xx+cc*(u+doorW*.72)+ss*.204,y+base+1.83,zz-ss*(u+doorW*.72)+cc*.204,.29,.16,side,6+p.serial%2);}
    };
    if(detail===0){
      const isShow=(p.kind==='market'||p.kind==='arcade'||p.kind==='workshop')&&(side===(face+2)%4||p.serial%3===0||length>8.2)&&length>5.2;
      if(isShow){
        const innerW=Math.min(3.58,length*.59),hh=Math.min(2.63,h-.34),i=region==='tokyo'&&((p.serial+side)%2)?1:0;
        const shape=region==='tokyo'?(i?'shopMarket':'shopOld'):region==='shanghai'?'shopStone':'shopHan';
        const key='streetInset'+i;
        batch.put(key,shape,xx+cc*offset+ss*.19,y+hh*.5+.27,zz-ss*offset+cc*.19,innerW,hh,1,'#d1cfc4',0,angle);
        for(const e of [-1,1])S(offset+e*innerW*.5,.19,hh*.5+.26,.13,hh+.17,.30,workshop?'metal':'timber','#958a78');
        S(offset,.23,hh+.31,innerW+.22,.15,.43,'timber','#8f8370');
        S(offset,.16,.275,innerW+.1,.135,.33,'concrete','#b0a99b');
        if(!residential&&h>3.35)batch.put('canvasAwning','canopy',xx+cc*offset+ss*.51,y+hh+.43,zz-ss*offset+cc*.51,.96,1,innerW+.35,pick(c.sign,p.v),0,angle-Math.PI*.5);
        if(h>3.6)batch.faceSign(xx+cc*offset+ss*.3,y+hh+.91,zz-ss*offset+cc*.3,Math.min(innerW,2.14),.49,side,sign);
        if(length>8.2){
          const du=-Math.sign(offset||1)*length*.33;
          door(du,Math.min(1.16,length*.15));
          const winU=du+Math.sign(offset||1)*1.48,ww=Math.min(1.53,length*.15),hh=1.43;
          if(Math.abs(winU-offset)>innerW*.50+ww*.53){
            S(winU,.075,1.72,ww+.18,hh+.15,.15,'neutral','#615d50');
            batch.put('upperInset','upperGlass-'+region+'-'+((p.serial+side+2)%6),xx+cc*winU+ss*.155,y+1.72,zz-ss*winU+cc*.155,ww,hh,1,'#c9c7bc',0,angle);
            S(winU,.20,1.72,.045,hh,.072,'timber','#817767');
            S(winU,.241,1.72-hh*.58,ww+.19,.135,.43,'neutral','#adab9d');
          }
        }
        // Cabinet contents are 1.05–1.45m wide, inside a real shelf case
        // adjacent to this aperture. They are never used as a facade mural.
        if(length>6.25&&p.serial%3===side%3){
          const u=-Math.sign(offset||1)*length*.31,ww=Math.min(1.38,length*.22),hh=1.26,sy=1.32,asset=workshop?'streetSpecial':'streetService';
          if(batch.materials[asset]){
            batch.put(asset,'wallCard',xx+cc*u+ss*.068,y+sy,zz-ss*u+cc*.068,ww,hh,1,'#bcb4a5',0,angle);
            for(const e of [-1,1])S(u+e*ww*.50,.17,sy,.075,hh+.06,.23,'timber','#796b56');
            S(u,.18,sy+hh*.5,ww+.09,.08,.27,'timber','#8d7e68');
            S(u,.18,sy-hh*.5,ww+.10,.10,.30,'timber','#8d7e68');
            S(u,.186,sy-.01,ww,.047,.26,'timber','#807362');
          }
        }
      }else{
        const doorW=Math.min(1.12,length*.28);
        door(offset,doorW);
        const count=Math.max(1,Math.min(3,Math.floor(length/3.4)));
        for(let j=0;j<count;j++){
          let u=-length*.43+(j+.5)*length*.86/count;if(Math.abs(u-offset)<doorW*.85)continue;
          S(u,.082,Math.min(1.87,h*.57),1.15,.97,.126,'neutral','#615d50');
          S(u,.153,Math.min(1.87,h*.57),.99,.83,.03,'glass','#76847f');
          S(u,.19,Math.min(1.87,h*.57),.045,.88,.07,'timber','#8b8170');
          S(u,.22,Math.min(1.87,h*.57)-.52,1.18,.10,.27,'concrete','#a5a397');
        }
        if(p.serial%3===1)S(length*.34,.25,1.25,.42,.64,.20,'metal','#a7a79b');
      }
    }else if(workshop||side===(face+2)%4){
      const len=Math.min(length*.44,2.81);S(offset,.07,doorH*.5+.24,len,doorH,.13,'neutral',workshop?'#7b827f':'#81796b');
      S(offset,.14,doorH+.27,len+.12,.14,.31,'timber','#a69b87');
    }
    // Tall distant architecture retains cheap printed facades; first floor
    // gets two independent real glazed apertures, never an entire poster.
    if(!physical&&detail===0&&h>4.3&&length>4.8){
      const yy=Math.min(h-.83,4.51);
      for(const u of [-length*.24,length*.22]){
        S(u,.092,yy,1.26,1.41,.155,'neutral','#666358');
        batch.put('upperInset','upperGlass-'+region+'-'+((side+p.serial)%6),xx+cc*u+ss*.182,y+yy,zz-ss*u+cc*.182,1.09,1.24,1,'#d0d0c2',0,angle);
        S(u,.24,yy-.77,1.45,.12,.35,'neutral','#aaa79a');
      }
    }
  }
  if(detail===1)return;
  const awc=pick(c.sign,p.v);
  if(opening){
    const ww=Math.min(4.7,front*.53),hh=Math.min(2.75,floor-.42),side=p.v>.67?1:-1,u=side*front*.18;
    const n=region==='tokyo'&&p.v>.61?1:0,g=region==='tokyo'?(n?'shopMarket':'shopOld'):region==='shanghai'?'shopStone':'shopHan';
    batch.put('streetInset'+n,g,fx+cs*u-sn*.40,y+.31+hh*.5,fz-sn*u-cs*.40,ww,hh,1,'#e2ded0',0,dir);
    for(const e of [-1,1])W(u+e*ww*.5,-.21,1.70,.15,2.91,.54,'timber','#a0927d');
    W(u,-.16,hh+.27,ww+.3,.18,.54,'timber','#857a69');
    W(u,-.12,.29,ww+.18,.145,.60,'concrete','#b4a99a');
    // Service door beside the display: distinct pale meter box, frame and pull.
    const service=-side*front*.27;
    if(front>6.2&&batch.materials.streetSpecial&&(workshop||p.serial%3===1)){
      const asset=workshop?'streetSpecial':p.serial%2?'streetService':'streetSpecial',ww=Math.min(front*.24,1.55),hh=1.32,cy=1.52;
      batch.put(asset,'wallCard',fx+cs*service-sn*.738,y+cy,fz-sn*service-cs*.738,ww,hh,1,'#d4cbbb',0,dir);
      for(const e of [-1,1])W(service+e*ww/2,-.51,cy,.085,hh+.07,.43,'timber','#968573');
      W(service,-.503,cy+hh*.51,ww+.15,.085,.45,'timber','#91816a');
      W(service,-.46,cy-hh*.51,ww+.17,.12,.55,'timber','#a39377');
      W(service,-.35,.47,ww+.14,.69,.53,'timber','#98866c');
    }else{W(service,-.48,1.52,1.09,2.29,.23,'timber','#998d7b');
      W(service,-.33,1.53,.91,2.10,.082,'neutral','#666d65');W(service+.30,-.258,1.45,.042,.20,.09,'metal','#9d9d92');}
    if(!residential&&h>3.4)batch.put('canvasAwning','canopy',fx+cs*u+sn*.48,y+3.23,fz-sn*u+cs*.48,.96,1,ww+.49,awc,0,dir-Math.PI*.5);
    if(h>3.9)batch.faceSign(fx+cs*u+sn*.11,y+Math.min(h-.36,hh+.89),fz-sn*u+cs*.11,Math.min(ww*.79,3.41),.57,face,sign);
    if(h>2.9&&!batch.economy){
      W(u,.07,hh+.38,.42,.09,.18,'glow','#d8c6a1');
      if(batch.practicals.length<8)batch.practicals.push({x:fx+cs*u+sn*.62,y:y+hh+.24,z:fz-sn*u+cs*.62,color:0xffcc9d,power:32,range:5.4,alwaysOn:true});
    }
  }else{
    const dh=Math.min(2.23,h-.41),dw=Math.min(1.15,front*.27),u0=front*.12*(p.v>.5?1:-1);
    if(workshop){
      const span=Math.min(front*.67,4.5),hh=Math.min(2.45,h-.4);
      W(0,.055,hh*.5+.28,span,hh,.13,'metal','#879088');
      for(let j=0;j<Math.floor(hh/.18);j++)W(0,.135,.31+j*.18,span-.08,.034,.031,'neutral','#798078');
      W(0,.15,hh+.30,span+.12,.18,.31,'metal','#b3afa2');
    }else{
      W(u0,.075,dh*.5+.19,dw+.19,dh+.10,.15,'timber','#a08b70');
      W(u0,.164,dh*.5+.19,dw-.07,dh-.07,.04,'neutral','#65726a');
      W(u0+dw*.29,.208,1.17,.038,.19,.069,'metal','#a6a396');
      W(u0,.21,.23,dw+.24,.12,.40,'concrete','#a9a69a');
      const n=Math.min(3,Math.max(1,Math.floor(front/2.30)));
      for(let j=0;j<n;j++){
        const u=-front*.42+(j+.5)*front*.84/n;if(Math.abs(u-u0)<dw*.85)continue;
        W(u,.065,1.63,1.24,1.33,.14,'neutral','#645e51');W(u,.146,1.63,1.05,1.16,.04,'glass','#93a49a');
        W(u,.18,1.63,.048,1.22,.064,'timber','#827663');W(u,.21,.92,1.32,.13,.35,'concrete','#b0aea0');
      }
    }
    if(!residential&&!workshop&&h>3.25)batch.put('canvasAwning','canopy',fx+sn*.46,y+Math.min(3.28,h-.09),fz+cs*.46,.95,1,Math.min(front*.73,6.2),awc,0,dir-Math.PI*.5);
    if(h>3.8)batch.faceSign(fx+sn*.12,y+Math.min(3.87,h-.27),fz+cs*.12,Math.min(front*.67,2.35),.52,face,sign);
  }

  // Subtle sill lines, balcony railings, condenser cabinets and downpipes.
  if(p.v>.45){
    const xx=fx+cs*(front*.39),zz=fz-sn*(front*.39);b('neutral',xx+sn*.13,y+Math.min(7,h*.47),zz+cs*.13,.12,Math.min(14,h*.93),.12,'#8c8781',0,dir);
    for(let j=1;j<Math.min(4,Math.floor(h/3.3));j++){
      b('neutral',xx+sn*.32,y+3.1*j+1.6,zz+cs*.32,1.12,.63,.54,'#a9aaa0',0,dir);
      b('neutral',xx+sn*.61,y+3.1*j+1.6,zz+cs*.61,.62,.44,.05,'#646c68',0,dir);
    }
  }
  if(region==='shanghai'&&residential){
    for(const s of [-1,1])b('neutral',fx+cs*s*.85+sn*.18,y+1.48,fz-sn*s*.85+cs*.18,.34,2.96,.3,'#b8b2a3',0,dir);
    b('neutral',fx+sn*.19,y+3.06,fz+cs*.19,2.15,.37,.38,'#d0c6b0',0,dir);
  }else if(region==='tokyo'&&h>18&&p.v>.6){
    b('neutral',fx+cs*(front*.4)+sn*.42,y+7,fz-sn*(front*.4)+cs*.42,.48,5.2,.73,awc,0,dir);
    for(let i=0;i<4;i++)b('glow',fx+cs*(front*.4)+sn*.84,y+5.4+i*1.01,fz-sn*(front*.4)+cs*.84,.24,.36,.04,'#e6c487',0,dir);
  }
}
// Original alpha-tested branch/petal clusters are instanced over an inner branch
// framework. Leaves break up the silhouette without transparent sorting or 1 draw/leaf.
function contactKit(){
  const size=48,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(y*size+x),dx=(x+.5-size*.5)/(size*.5),dy=(y+.5-size*.5)/(size*.5);
    const q=dx*dx+dy*dy,a=Math.min(1,Math.exp(-3.7*q)*Math.max(0,1-q));
    data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(105*a);
  }
  const tex=new T.DataTexture(data,size,size);tex.needsUpdate=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;
  const m=new T.MeshBasicMaterial({map:tex,color:0x2b2928,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,opacity:.82});
  m.userData.release=()=>{tex.dispose();m.dispose();};return m;
}
function contact(b,r,x,z,w,d,above=CURB){
  const y=elevation(r,x,z)+above+.013;
  const gx=(elevation(r,x+.05,z)-elevation(r,x-.05,z))/.1,gz=(elevation(r,x,z+.05)-elevation(r,x,z-.05))/.1;
  b.put('ao','decal',x,y,z,w,1,d,'#ffffff',-Math.atan(gz),0,Math.atan(gx));
}
function foliageKit(region,seed,kit){
  const geometry=new T.BufferGeometry(),vv=[],tt=[],ii=[];
  for(let j=0;j<4;j++){
    const a=j*2.39996,co=Math.cos(a),si=Math.sin(a),dx=.98*co,dz=.98*si,px=-si*.14, pz=co*.14;
    vv.push(-dx+px,-.73,-dz+pz,dx+px,-.73,dz+pz,dx-px,.77,dz-pz,-dx-px,.77,-dz-pz);
    tt.push(0,0,1,0,1,1,0,1);ii.push(j*4,j*4+1,j*4+2,j*4,j*4+2,j*4+3);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(vv,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(tt,2));geometry.setIndex(ii);geometry.computeVertexNormals();
  const n=128,data=new Uint8Array(n*n*4),pink=region==='tokyo';
  // Leaflets follow six diagonal stems. Elliptical coverage is baked once per region;
  // alpha cutout mipmaps make distant foliage cheaper and reduce edge shimmer.
  function ellipse(cx,cy,rx,ry,angle,tone){
    const co=Math.cos(angle),si=Math.sin(angle),pad=Math.ceil(Math.max(rx,ry));
    for(let y=Math.max(0,Math.floor(cy-pad));y<Math.min(n,cy+pad+1);y++)for(let x=Math.max(0,Math.floor(cx-pad));x<Math.min(n,cx+pad+1);x++){
      const dx=x-cx,dy=y-cy,u=(co*dx+si*dy)/rx,v=(-si*dx+co*dy)/ry;
      const radius=u*u+v*v;if(radius>1)continue;const i=(y*n+x)*4;
      const light=.82+.18*v+.15*(1-radius);data[i]=tone*light;data[i+1]=(tone+(pink?-6:2))*light;data[i+2]=(tone+(pink?1:-9))*light;data[i+3]=255;
    }
  }
  for(let j=0;j<12;j++)for(let t=0;t<11;t++){
    const a=j*2.39996+.2*Math.sin(t*.3+j),r=(t+1)*4.2,xx=64+Math.cos(a)*r,yy=64+Math.sin(a)*r*.87;
    for(const side of [-1,1]){
      const k=j*21+t*2+(side>0?1:0),v=noise(seed,k,j,7);
      ellipse(xx-Math.sin(a)*side*(3+v*3),yy+Math.cos(a)*side*(3+v*3),pink?3.8+v*2:4.8+v*2.8,pink?2.8+v:1.9+v*1.2,a+side*.69,157+v*93);
    }
  }
  const tex=new T.DataTexture(data,n,n);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  const material=new T.MeshStandardMaterial({color:0xffffff,map:kit?.foliage?.('broadleaf')||tex,alphaTest:.36,roughness:.94,side:T.DoubleSide});material.userData.release=()=>{tex.dispose();material.dispose();};
  material.userData.photoLeaf=!!kit?.foliage;return {geometry,material};
}
function drawTree(batch,region,c,x,z,scale,k,broad=false,willow=false){
  contact(batch,region,x,z,scale*1.52,scale*1.32);
  const y=walkBase(region,c,x,z),base=bits(59301,Math.floor(x),Math.floor(z),Math.floor(k)),rn=i=>noise(base,i,3),
    trunk=broad?'#a7a291':region==='shanghai'?'#88765f':'#776655',bark=batch.materials.bark?'bark':'neutral';
  const limb=(x0,y0,z0,x1,y1,z1,rad,col)=>{
    const ax=x1-x0,ay=y1-y0,az=z1-z0,len=Math.hypot(ax,ay,az);if(!len)return;
    const q=new T.Quaternion().setFromUnitVectors(up,new T.Vector3(ax/len,ay/len,az/len)),rot=new T.Euler().setFromQuaternion(q);
    batch.put(bark,'taper',x+(x0+x1)*scale/2,y+(y0+y1)*scale/2,z+(z0+z1)*scale/2,rad*scale,len*scale,rad*scale,col,rot.x,rot.y,rot.z);
  };
  const lean=(rn(2)-.5)*.51,leanZ=(rn(7)-.5)*.37,stem=broad?3.23:willow?2.85:2.31;
  limb(0,0,0,lean,stem,leanZ,broad?.40:.36,trunk);
  // Each tree's broad branching and outer silhouette come from its own seed.
  // Willow fronds hang vertically while Shanghai's plane trees make actual
  // overhead canopies; Tokyo and Seoul keep lower streetside shade.
  const leafMat=willow&&batch.materials.leavesWillow?'leavesWillow':'leaves';
  const arms=batch.economy?3:broad?7:willow?5:6;
  for(let j=0;j<arms;j++){
    const a=j*2.39996+rn(3)*3.6,radius=broad?1.53+rn(j+9)*1.17:willow?1.85+rn(j+9)*.66:j===5?.62:1.0+.69*rn(j+9),
      rr=j===arms-1&&!willow?radius*.64:radius,dx=Math.cos(a)*rr,dz=Math.sin(a)*rr,
      cy=(broad?4.4:willow?3.90:3.10)+(j===arms-1?.83:0)+.75*rn(j+16);
    const bend=.61+.09*rn(j+24);limb(lean,stem*.67+.10*j,leanZ,dx*bend,cy-.48,dz*bend,broad?.19:.16,trunk);
    limb(dx*bend,cy-.48,dz*bend,dx,cy+.10,dz,broad?.099:.08,trunk);
    const layers=batch.economy?2:broad?5:willow?4:3;
    for(let t=0;t<layers;t++){
      const phase=a+t*2.39996,spiral=(.39+.26*rn(t+j*6+30))*(broad?1.15:1),ex=dx+spiral*Math.cos(phase),ez=dz+spiral*Math.sin(phase),
        sz=(broad?1.04:willow?.81:.77)+.38*rn(t+j*6+51),height=willow?sz*(1.70+.35*rn(j+65)):sz*(.74+.23*rn(j+73));
      const col=batch.useScannedFoliage?pick(['#e8e1c2','#d9ddb3','#eeead0','#cdd0ac'],rn(j*6+t+62)):pick(c.trees,rn(j*6+t+62));
      batch.put(leafMat,'spray',x+ex*scale,y+(cy+(willow?-.52-t*.22:.12*t))*scale,z+ez*scale,sz*scale,height*scale,sz*scale,col,
        willow?.06:.37*Math.sin(phase),phase,willow?.11:.26*Math.cos(phase));
    }
  }
  if(broad&&batch.materials.leavesFern&&!batch.economy){
    for(let j=0;j<3;j++){
      const t=j*2.40+rn(j+20),off=.50+rn(j+80)*.12,xx=x+Math.cos(t)*off,zz=z+Math.sin(t)*off;
      batch.put('leavesFern','spray',xx,walkBase(region,c,xx,zz)+.24,zz,.45,.37,.43,'#fffdf4',.08,t,0);
    }
  }
}
const up=new T.Vector3(0,1,0);
function drawLamp(batch,r,x,z,direction=1){
  const y=elevation(r,x,z)+CURB;
  batch.put('neutral','box',x,y+2.82,z,.125,5.65,.125,'#5a6566');
  batch.put('neutral','box',x+direction*.48,y+5.62,z,1.10,.10,.13,'#707979');
  batch.put('neutral','box',x+direction*.91,y+5.59,z,.59,.08,.32,'#5b6462');
  batch.put('glow','box',x+direction*.91,y+5.54,z,.48,.03,.24,'#fce2ad');
  if(!batch.economy)batch.practicals.push({x:x+direction*.91,y:y+5.49,z,color:r==='shanghai'?0xffd7a2:r==='seoul'?0xffecc8:0xffdfa9,power:102,range:10.4});
}
// Material and purpose vary by parcel, not by a recoloured identical object.
function districtFittings(B,region,c,plan,ox,oz,detail,economy){
 const h=(x,z)=>walkBase(region,c,x,z),urn=['#8b775c','#9b8b72','#789083','#a9a28d'];
 for(const o of plan.props){
   const {x,z,w,d,kind,face,variant}=o,y=h(x,z),a=face*Math.PI/2,sn=Math.sin(a),cs=Math.cos(a),along=face%2?d:w,deep=face%2?w:d;
   const p=(u,v,l)=>[x+cs*u+sn*l,y+v,z-sn*u+cs*l];
   const box=(mat,u,v,l,ww,hh,dd,col,rot=0)=>B.put(mat,'box',...p(u,v,l),ww,hh,dd,col,0,a+rot);
   const tone=pick(urn,variant);
   if(kind==='stall'||kind==='display'){
     // Fresh crates and wicker baskets under an actual light fabric shelter.
     box('timber',0,.47,0,along,.70,deep,tone);box('timber',0,.87,0,along+.06,.10,deep+.12,'#bcb098');
     if(detail===0){
       const n=Math.max(2,Math.round(along/.42));
       for(let i=0;i<n;i++){
         const u=-along*.5+(i+.5)*along/n;
         box('timber',u,1.02,0,along/n-.035,.20,deep*.81,'#937b5e',0);
         if(B.materials['scan-crate']&&!economy&&B.focus&&i===0&&kind==='stall'){
           B.put('scan-crate','scan-crate',...p(u,.88,0),.20,.22,.20,'#eceae0',0,a);
         }
         if(kind==='stall'&&!economy)for(let j=0;j<5;j++){
           const x1=u+(j%2-.4)*along/n*.28,z1=(j<3?-.1:.12)+.055*Math.sin(j*6.2);
           B.put('neutral','orb',...p(x1,1.13+.02*(j%2),z1),.14,.11,.14,
             region==='shanghai'?'#b9965f':region==='seoul'?'#b57e69':'#8c9d66');
         }
         if(kind==='display')box('neutral',u,1.12,0,along/n*.59,.24,deep*.53,i%2?'#a9a58e':'#7a7662');
       }
     }
   }else if(kind==='service'){
     // Delivery pallet and two rugged cartons, never a pile of cloned lamp posts.
     box('timber',0,.10,0,along,.19,deep,'#8e806a');
     const q=along*.48;
     box('neutral',-along*.245,.42,0,q,.56,deep*.92,'#92806a');
     box('neutral',along*.245,.36,0,q,.45,deep*.90,'#aa987b');
     if(detail===0){box('timber',-along*.245,.735,0,q*.73,.075,deep*.78,'#ac9f82');
       box('neutral',along*.245,.60,.02,q*.58,.045,deep*.83,'#e1d5bd');
       for(const side of [-1,1])box('neutral',side*along*.265,.42,deep*.47,.058,.54,.026,'#555b50');
     }
   }else if(kind==='bicycle'){
     // Lightweight parked cycle silhouette; the same oriented footprint is
     // used for collision, no floating single wheels into house walls.
     for(const u of [-along*.31,along*.31])B.put('neutral','hoop',...p(u,.30,.004),.58,.58,.58,'#4a4f47',0,a);
     const center=p(0,.44,0),steer=p(along*.22,.83,0),back=p(-along*.31,.33,0),front=p(along*.31,.33,0);
     const beam=(p0,p1,tone)=>{const dx=p1[0]-p0[0],dy=p1[1]-p0[1],dz=p1[2]-p0[2],len=Math.hypot(dx,dy,dz),q=new T.Quaternion().setFromUnitVectors(up,new T.Vector3(dx/len,dy/len,dz/len)),e=new T.Euler().setFromQuaternion(q);B.put('neutral','taper',(p0[0]+p1[0])/2,(p0[1]+p1[1])/2,(p0[2]+p1[2])/2,.046,len,.046,tone,e.x,e.y,e.z);};
     beam(back,center,tone);beam(center,steer,tone);beam(steer,front,'#9ea59b');beam(back,steer,tone);
     box('neutral',-along*.13,.80,0,.23,.06,.16,'#545147');
   }else if(kind==='bench'){
     if(B.materials['scan-bench']&&!economy&&detail===0){
       B.put('scan-bench','scan-bench',x,y,z,along/1.31,.83,deep/.56,'#f3e4ca',0,a);continue;
     }
     box('timber',0,.48,0,along,.105,deep,'#aa9476');box('timber',0,.75,-deep*.41,along,.56,.085,'#8f7a5d');
     for(const m of [-1,1])box('metal',m*along*.39,.25,0,.12,.49,deep*.86,'#8a8e7f');
   }else{
     box('metal',0,.49,0,along,.94,deep,'#8f9690');box('neutral',0,.72,deep*.51,along*.71,.11,.022,'#4e5b57');
     box('neutral',0,.10,0,along*.91,.19,deep*.88,'#70766d');
   }
 }
 if(plan.type==='grove'){
   // Irregular planted garden rooms, with paths left visibly open on both axes.
   const b=(x,z,w,d,col)=>B.put('concrete','box',ox+x,h(ox+x,oz+z)+.093,oz+z,w,.19,d,col);
   // Soil patches are thin overlay triangles on the same terrain samples.
   for(const [x,z] of plan.trees){
     const w=3.8+1.0*noise(36,x|0,z|0),d=2.2+.7*noise(82,z|0,x|0);
     B.surface('grass',ox+x-w/2,oz+z-d/2,ox+x+w/2,oz+z+d/2,(a,b)=>h(a,b)+.018,4);
     if(detail===0&&!economy)for(let j=0;j<5;j++){
       const xx=ox+x+(j%3-1)*w*.23,zz=oz+z+Math.cos(j*2.4)*d*.22;
       B.put('plant','grassBlade',xx,h(xx,zz)+.012,zz,.12,.32+.11*(j%3),.22,'#899b75',.18,j*2.4,0);
     }
   }
 }
}
function drawArcade(B,region,plan,detail,economy){
 if(plan.district.kind!=='arcade'||detail>1)return;
 const aisle=plan.axis?1:0,first=plan.lots.filter(p=>p.row===0),last=plan.lots.filter(p=>p.row===1);let count=0;
 for(const a of first)for(const b of last){
   const lo=Math.max((aisle?a.z:a.x)-(aisle?a.d:a.w)/2,(aisle?b.z:b.x)-(aisle?b.d:b.w)/2)+.16,
     hi=Math.min((aisle?a.z:a.x)+(aisle?a.d:a.w)/2,(aisle?b.z:b.x)+(aisle?b.d:b.w)/2)-.20,along=hi-lo;
   const edge0=(aisle?a.x:a.z)+(aisle?a.w:a.d)/2,edge1=(aisle?b.x:b.z)-(aisle?b.w:b.d)/2,span=edge1-edge0;
   if(along<2.8||span<3.8||span>13||count>=2)continue;
   const x=aisle?(edge0+edge1)/2:(lo+hi)*.5,z=aisle?(lo+hi)*.5:(edge0+edge1)/2;
   const base=elevation(region,x,z)+CURB,y=base+Math.min(a.h,b.h,3.75)+.13;
   // Open-sided span is carried by the façades; no unseen support column in
   // the walk path. Interrupted roofs allow daylight between shop groups.
   const half=span*.52,angle=.16;
   for(const e of [-1,1]){
     const center=span*.25*e;
     B.put('roof','box',x+(aisle?center:0),y+.24,z+(aisle?0:center),aisle?half:along,.13,aisle?along:half,'#9ba09a',aisle?0:e*angle,0,aisle?-e*angle:0);
   }
   B.put('neutral','box',x,y+.54,z,aisle?.10:along+.20,.105,aisle?along+.20:.10,'#687775');
   // Four wall-mounted brackets show the structure is anchored.
   for(const e of [-1,1])for(const m of [-1,1]){
     const ex=x+(aisle?span*.48*e:along*.43*m),ez=z+(aisle?along*.43*m:span*.48*e);
     B.put('metal','box',ex,y-.23,ez,aisle?.45:.11,.53,aisle?.11:.45,'#909389');
   }
   count++;
 }
}
function drawSignals(B,r,ox,oz){
 const x=ox+5.43,z=oz+5.43,y=elevation(r,x,z)+CURB;
 B.put('neutral','round',x,y+1.82,z,.125,3.64,.125,'#777e72');
 B.put('neutral','box',x,y+3.46,z-.095,.24,.73,.215,'#454b47');
 B.put('neutral','box',x-.095,y+3.46,z,.215,.73,.24,'#454b47');
 for(let j=0;j<3;j++){
   B.put('neutral','box',x,y+3.24+j*.22,z-.207,.165,.166,.021,'#333936');
   B.put('neutral','box',x-.207,y+3.24+j*.22,z,.021,.166,.165,'#333936');
 }
}
function drawRail(batch,region,ox,oz,near){
  const y=elevation(region,ox+26,oz+1);
  batch.put('concrete','box',ox+26,y+6.4,oz+.8,52,1.22,5.1,'#c4b4a0');
  for(const off of [-2,3.6])batch.put('neutral','box',ox+26,y+7.09,oz+off,52,.42,.18,'#878a84');
  for(const off of [-.01,1.5])batch.put('neutral','box',ox+26,y+7.09,oz+off,52,.14,.17,'#8c8884');
  for(const off of [10,36])for(const z of [-2.8,4.5]){batch.put('concrete','box',ox+off,y+2.95,oz+z,.98,5.9,1.16,'#ae9e89');}
  if(near)for(let j=0;j<13;j++)batch.put('neutral','box',ox+j*4+1,y+7.05,oz+.75,.22,.12,2.9,'#726861');
}
// Exact barycentric interpolation on the same triangles used by surface() keeps
// road paint on the asphalt even where a Seoul lane descends from a terrace.
function pavementSample(r,c,x,z){
  const ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK),ox=ix*BLOCK,oz=iz*BLOCK,xx=x-ox,zz=z-oz,a=HALF_ROAD;
  let l=0,t=0,b=52,rr=52,n=4;
  if(isRiver(c,ix))n=3;
  else if(zz<a)b=a;
  else if(zz>52-a)t=52-a;
  else if(xx<a){rr=a;t=a;b=52-a;}
  else if(xx>52-a){l=52-a;t=a;b=52-a;}
  else return elevation(r,x,z);
  const u=clamp((xx-l)/(rr-l)*n,0,n),v=clamp((zz-t)/(b-t)*n,0,n);
  const i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(v)),du=u-i,dv=v-j;
  const dx=(rr-l)/n,dz=(b-t)/n,x0=ox+l+i*dx,z0=oz+t+j*dz;
  const e=(u,v)=>elevation(r,x0+u*dx,z0+v*dz);
  if(du+dv<1)return (1-du-dv)*e(0,0)+du*e(1,0)+dv*e(0,1);
  return (du+dv-1)*e(1,1)+(1-dv)*e(1,0)+(1-du)*e(0,1);
}
function baseWalk(region,c,x,z){
 const ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK),ox=ix*BLOCK,oz=iz*BLOCK,xx=local(x),zz=local(z);
 if(nearStreet(x)||nearStreet(z))return pavementSample(region,c,x,z);
 let left=HALF_ROAD,right=BLOCK-HALF_ROAD,top=HALF_ROAD,bottom=BLOCK-HALF_ROAD,n=region==='seoul'?(siteId(ix,iz)>=0?16:6):4;
 if(isRiver(c,ix)){
   if(xx<7.95){right=7.95;n=2;}else if(xx>44.05){left=44.05;n=2;}else return elevation(region,x,z);
 }
 const u=clamp((xx-left)/(right-left)*n,0,n),v=clamp((zz-top)/(bottom-top)*n,0,n),
   i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(v)),du=u-i,dv=v-j,
   dx=(right-left)/n,dz=(bottom-top)/n,ax=ox+left+i*dx,az=oz+top+j*dz,
   H=(a,b)=>elevation(region,ax+a*dx,az+b*dz)+CURB;
 if(du+dv<=1)return (1-du-dv)*H(0,0)+du*H(1,0)+dv*H(0,1);
 return (du+dv-1)*H(1,1)+(1-dv)*H(1,0)+(1-du)*H(0,1);
}
function walkBase(region,c,x,z){
 const ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK),base=baseWalk(region,c,x,z);
 // Only the current side's tapered shoulder projects onto the former road.
 // The maintained two driving lanes and unmodified parcel joins stay intact.
 if(!isRiver(c,ix)&&(nearStreet(x)||nearStreet(z))){
   const surface=curbHeight(region,ix,iz,local(x),local(z),(a,b)=>baseWalk(region,c,a,b));
   if(surface!==null)return surface;
 }return base;
}
function buildBlock(ctx,ix,iz,detail,lite=false,economy=false,focus=true){
  const {region,c,seed,mats}=ctx,geo=economy?ctx.geoEco:lite?ctx.geoLite:ctx.geo, plan=planParcels(region,c,seed,ix,iz), group=new T.Group();
  const B=batchBuilder(group,geo,mats),ox=ix*BLOCK,oz=iz*BLOCK,h=(x,z)=>elevation(region,x,z),pave=(x,z)=>h(x,z)+CURB,detailNear=detail===0;
  B.useScannedFoliage=!!mats.leaves.userData.photoLeaf;B.economy=economy;B.focus=focus;
  const a=HALF_ROAD, xx=ox+26,zz=oz+26;
  if(plan.type==='river')B.surface('road',ox,oz,ox+52,oz+52,h,3);
  else{
    // Geometry stops at the curb. A redundant full-size road underneath a
    // differently tessellated hillside plaza can otherwise poke through it.
    B.surface('road',ox,oz,ox+52,oz+a,h,4);
    B.surface('road',ox,oz+52-a,ox+52,oz+52,h,4);
    B.surface('road',ox,oz+a,ox+a,oz+52-a,h,4);
    B.surface('road',ox+52-a,oz+a,ox+52,oz+52-a,h,4);
  }
  if(plan.type==='river'){
    B.surface('sidewalk',ox+a,oz+a,ox+7.95,oz+52-a,pave);
    B.surface('sidewalk',ox+44.05,oz+a,ox+52-a,oz+52-a,pave);
    const z0=oz+(isBridge(iz)?HALF_ROAD:0),z1=oz+52-(isBridge(iz+1)?HALF_ROAD:0);
    B.surface('water',ox+7.9,z0,ox+44.1,z1,(x,z)=>h(x,z)+.07,6);
    for(const sx of [7.72,44.28]){
      B.put('neutral','box',ox+sx,h(ox+sx,zz)+.58,zz,.28,.99,52-2*a,'#867d70');
      if(detailNear){for(let i=9;i<48;i+=6)B.put('neutral','box',ox+sx,pave(ox+sx,oz+i)+.58,oz+i,.41,1.12,.46,'#aa9b85');}
    }
    for(const [edge,id] of [[oz,iz],[oz+52,iz+1]])if(isBridge(id)){
      const sign=edge===oz?1:-1;B.put('neutral','box',xx,h(xx,edge)+.65,edge+sign*(HALF_ROAD-.2),37,.95,.2,'#878e8a');
    }
    districtFittings(B,region,c,plan,ox,oz,detail,economy);
    for(const [i,[sx,sz]] of plan.trees.entries())drawTree(B,region,c,ox+sx,oz+sz,.98+.19*noise(seed,ix,iz,i),bits(seed,ix,iz,i)%79,false,true);
  }else{
    B.surface(plan.district.kind==='market'||plan.district.kind==='arcade'?'settPavers':'sidewalk',ox+a,oz+a,ox+52-a,oz+52-a,pave,region==='seoul'?(plan.type==='court'?16:6):4);
    // Curbs follow grade in three dimensions. One 43 m level box used to
    // float above or disappear below the stepped Seoul street.
    for(const edge of [0,1,2,3]){
      const n=region==='seoul'?16:4,len=(52-2*a)/n;
      for(let i=0;i<n;i++){
        const b=a+(i+.5)*len,x=ox+(edge===0?a:edge===1?52-a:b),z=oz+(edge===2?a:edge===3?52-a:b);
        const cross=edge>=2,dx=cross?len*.5:0,dz=cross?0:len*.5,v=h(x-dx,z-dz),u=h(x+dx,z+dz),grade=Math.atan2(u-v,len);
        B.put('concrete','box',x,(u+v)*.5+.058,z,cross?len+.015:.108,.163,cross?.108:len+.015,'#b2ada5',cross?0:-grade,0,cross?grade:0);
      }
    }
    if(plan.type==='court')group.userData.atlasPracticals=buildLanes(B,region,siteId(ix,iz),ox,oz,detail,elevation,CURB,contact,type=>!!geo['scan-'+type],lite,economy);
    else{
      plan.lots.forEach((p,k)=>drawBuilding(B,p,region,c,economy&&detail===1?2:detail,k));
      // Even a far view preserves the true trunk/fixture silhouette; no
      // invisible garden bench or parked service crate when approaching.
      if(detail<=1)for(const [sx,sz] of plan.trees)drawTree(B,region,c,ox+sx,oz+sz,(plan.type==='grove'?1.0:.67)+.21*noise(seed,ix+sx,iz+sz),bits(seed,ix|0,iz|0,sx|0)%99);
      else for(const [sx,sz] of plan.trees){
        const x=ox+sx,z=oz+sz,y=pave(x,z);B.put('neutral','taper',x,y+1.2,z,.32,2.4,.32,'#746653');
        B.put('leaves','spray',x,y+3.0,z,1.25,1.64,1.25,'#a7ae80',0,1.9);
      }
      districtFittings(B,region,c,plan,ox,oz,detail,economy);drawArcade(B,region,plan,detail,economy);group.userData.atlasPracticals=B.practicals;
    }
    if(region==='tokyo'&&mod(iz+1,6)===0)drawRail(B,region,ox,oz,detailNear);
  }
  if(plan.type!=='river'&&isBridge(iz))drawSignals(B,region,ox,oz);
  if(detail<2){
    // Thin painted faces conform to the actual surface; boxes on changing road
    // grades would float at one end and disappear into the street at the other.
    const paint=(x,z,w,d,mat='paint')=>B.surface(mat,x-w/2,z-d/2,x+w/2,z+d/2,(xx,zz)=>pavementSample(region,c,xx,zz)+.007,2),
      east=streetSection(region,0,iz),north=streetSection(region,1,ix),line=(axis,profile)=>{
        if(profile.kind==='local')return;
        const material=region==='tokyo'?'paint':'markYellow';
        for(let along=10;along<44;along+=profile.kind==='avenue'?8.10:10.3){
          if(!axis){if(plan.type!=='river'||isBridge(iz))paint(ox+along,oz,profile.kind==='avenue'?4.6:3.25,.10,material);}
          else paint(ox,oz+along,.10,profile.kind==='avenue'?4.6:3.25,material);
        }
      };
    line(0,east);line(1,north);
    if(detailNear){
      // Crosswalks remain aligned to the unobstructed intersection opening.
      // The old width is retained only where cars need to turn; narrow
      // local mid-block shoulders elsewhere reduce the asphalt desert.
      const lane=(region==='tokyo'?-1:1)*2.06;
      for(const side of [-1,1]){
        for(let j=0;j<8;j++){
          const v=-3.34+j*.94;
          // Vertical traffic exists on every vertical road, even where the
          // horizontal lane is a pedestrian-only cross-channel connection.
          paint(ox+v,oz+side*5.36,.43,2.24);
          if(isBridge(iz))paint(ox+side*5.36,oz+v,2.24,.43);
        }
        paint(ox+side*lane,oz+side*6.64,2.66,.23);
        if(isBridge(iz))paint(ox+side*6.64,oz-side*lane,.23,2.66);
      }

    }
    drawLamp(B,region,ox+5.7,oz+8,-1);drawLamp(B,region,ox+46.4,oz+41.4,1);
  }
  renderStreet(region,seed,ix,iz,plan,B,(x,z)=>baseWalk(region,c,x,z),(x,z)=>walkBase(region,c,x,z),detail,economy,
    i=>isRiver(c,i),(b,r,x,z,scale,k,broad)=>drawTree(b,r,c,x,z,scale,k,broad,false),vendingCabinet,(i,j)=>planParcels(region,c,seed,i,j));
  group.userData.atlasPracticals=plan.type==='court'?[...(group.userData.atlasPracticals||[]),...B.practicals]:B.practicals;
  B.finish();group.name='atlas:parcel:'+ix+','+iz+':'+detail;
  return group;
}
function releaseBlock(group){
  group.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.userData.ownedGeometry)o.geometry.dispose();});
  group.removeFromParent();
}
// A shared animated instance stream: no mesh allocations during simulation and no
// draw call per window, wheel or pedestrian. Lanes are fixed in world coordinates;
// crossing a cell boundary does not teleport a visible actor to follow the player.
function makeLife(scene,region,c,seed,geo,mats,blocked,getPlan,getAnchors,height){
  const max=900, group=new T.Group();group.name='atlas:street-life';scene.add(group);
  const mesh=new T.InstancedMesh(geo.box,mats.neutral,max);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
  mesh.receiveShadow=true;mesh.castShadow=false;group.add(mesh);
  const vehicle=createVehicleGeometries(T), cityLOD={
    tire:new T.CylinderGeometry(.495,.495,1,10),rim:new T.CylinderGeometry(.357,.357,1,8),
    head:new T.SphereGeometry(.5,7,5),limb:new T.CapsuleGeometry(.5,.52,1,5).scale(1,1/1.52,1)},
    coats={
    body:new T.MeshStandardMaterial({color:0xffffff,roughness:.30,metalness:.48}),
    cabin:new T.MeshStandardMaterial({color:0xffffff,roughness:.10,metalness:.33}),
    trim:new T.MeshStandardMaterial({color:0xffffff,roughness:.76,metalness:.22}),
    head:new T.MeshStandardMaterial({color:0xffffff,roughness:.17,metalness:.32,emissive:0xf4e6ca,emissiveIntensity:.15}),
    tail:new T.MeshStandardMaterial({color:0xffffff,roughness:.21,metalness:.12,emissive:0x9b2120,emissiveIntensity:.12}),
    wheel:new T.MeshStandardMaterial({color:0xffffff,roughness:.96}),
    rim:new T.MeshStandardMaterial({color:0xffffff,roughness:.29,metalness:.83})};
  const crowdGeom={
    umbrella:new T.SphereGeometry(.5,14,5,0,Math.PI*2,0,Math.PI*.5),
    head:new T.SphereGeometry(.5,10,8),
    limb:new T.CapsuleGeometry(.5,.52,3,6).scale(1,1/1.52,1),
    // Shoulder/bust/waist/hem: an actual human clothing silhouette at street distance.
    torso:new T.LatheGeometry([[.38,-.50],[.44,-.38],[.405,-.04],[.51,.27],[.52,.39],[.36,.47],[.22,.50]].map(([x,y])=>new T.Vector2(x,y)),12)};
  const make=(g,mat,n,caster=false)=>{const o=new T.InstancedMesh(g,mat,n);o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    o.frustumCulled=false;o.castShadow=caster;o.receiveShadow=true;group.add(o);return o;};
  const body=make(vehicle.body,coats.body,40,true),cabin=make(vehicle.cabin,coats.cabin,40),roof=make(vehicle.roof,coats.body,40),
    hatch=make(vehicle.hatchCabin,coats.cabin,28),hatchRoof=make(vehicle.hatchRoof,coats.body,28),
    crossover=make(vehicle.crossCabin,coats.cabin,28),crossRoof=make(vehicle.crossRoof,coats.body,28),
    sedTrim=make(vehicle.sedanTrim,coats.trim,40),hatTrim=make(vehicle.hatchTrim,coats.trim,28),crossTrim=make(vehicle.crossTrim,coats.trim,28),
    headlamps=make(vehicle.headlamps,coats.head,40),tailamps=make(vehicle.tailamps,coats.tail,40),
    vanShell=make(vehicle.vanShell,coats.body,18,true),vanGlass=make(vehicle.vanGlass,coats.cabin,18),
    wheels=make(vehicle.tire,coats.wheel,160),hubs=make(vehicle.rim,coats.rim,160),
    farWheels=make(cityLOD.tire,coats.wheel,160),farHubs=make(cityLOD.rim,coats.rim,160),
    lamp=make(geo.box,mats.glow,280),
    skin=make(crowdGeom.head,mats.neutral,100),limb=make(crowdGeom.limb,mats.neutral,360),cloth=make(crowdGeom.torso,mats.neutral,120,true);
  // A specific contact footprint for cars. Its squared, gently rounded
  // core follows the underside rather than hiding entirely under the tyres.
  // No black card: the per-vertex road-conforming surface has an alpha mask
  // with fully transparent exterior, and never writes depth.
  const padCount=148,padSize=64,padBytes=new Uint8Array(padSize*padSize*4);
  for(let j=0;j<padSize;j++)for(let i=0;i<padSize;i++){
    const u=(i+.5)/padSize*2-1,v=(j+.5)/padSize*2-1,q=(Math.abs(u)**4+Math.abs(v)**4)**.25,
      t=clamp((q-.42)/.58,0,1),alpha=.70*(1-t*t*(3-2*t)),k=4*(j*padSize+i);
    padBytes[k]=padBytes[k+1]=padBytes[k+2]=255;padBytes[k+3]=Math.round(alpha*255);
  }
  const padMap=new T.DataTexture(padBytes,padSize,padSize);padMap.needsUpdate=true;padMap.magFilter=T.LinearFilter;padMap.minFilter=T.LinearFilter;
  const padMat=new T.MeshBasicMaterial({map:padMap,color:0x333b36,transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const padGeo=new T.BufferGeometry(),padPos=new Float32Array(padCount*9*3),padUV=new Float32Array(padCount*9*2),padIndices=[];
  for(let p0=0;p0<padCount;p0++){
    const b=p0*9;
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){
      const q=b+j*3+i;padUV[q*2]=i*.5;padUV[q*2+1]=j*.5;
      if(i<2&&j<2)padIndices.push(q,q+3,q+1,q+1,q+3,q+4);
    }
  }
  const padBuffer=new T.BufferAttribute(padPos,3);padBuffer.setUsage(T.DynamicDrawUsage);padGeo.setAttribute('position',padBuffer);padGeo.setAttribute('uv',new T.BufferAttribute(padUV,2));padGeo.setIndex(padIndices);padGeo.setDrawRange(0,0);
  const contactMesh=new T.Mesh(padGeo,padMat);contactMesh.name='Atlas · terrain-following tyre and underbody contact';contactMesh.frustumCulled=false;contactMesh.renderOrder=5;group.add(contactMesh);
  let pads=0;
  // Close walkers receive true facial anatomy rather than blank spheres.
  // The shared CC0 character source is already local; one instanced face and
  // groom serve a maximum of four people (distant crowd retains a cheap LOD).
  let dead=false,portraitOK=false;const nearGeo=[],nearMaps=[];
  const skinMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.64});
  const groomMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.62,alphaTest:.31,side:T.DoubleSide});
  const faceNear=make(crowdGeom.head,skinMat,4),hairNear=make(crowdGeom.head,groomMat,4);
  const ready=typeof document==='undefined'?Promise.resolve():Promise.allSettled((()=>{
    const tex=new T.TextureLoader();
    const m=(file,mat)=>tex.loadAsync(new URL('./characters/'+file+'.webp',import.meta.url).href).then(t=>{
      if(dead){t.dispose();return;}t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;nearMaps.push(t);mat.map=t;mat.needsUpdate=true;
    });
    const g=(id,mesh)=>loadPortraitGeometry(id).then(g=>{if(dead){g.dispose();return;}nearGeo.push(g);mesh.geometry=g;});
    return [m('face',skinMat),m('bob01',groomMat),g('face',faceNear),g('bob01',hairNear)];
  })()).then(status=>{portraitOK=!dead&&status.every(v=>v.status==='fulfilled');});
  const umbrellamat=new T.MeshStandardMaterial({color:0xffffff,roughness:.82,metalness:0,side:T.DoubleSide});
  const umbrella=make(crowdGeom.umbrella,umbrellamat,17,true);
  const pending=[umbrella,faceNear,hairNear,mesh,body,cabin,roof,hatch,hatchRoof,crossover,crossRoof,sedTrim,hatTrim,crossTrim,headlamps,tailamps,vanShell,vanGlass,wheels,hubs,farWheels,farHubs,lamp,skin,limb,cloth];for(const o of pending){o.count=0;o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(o.instanceMatrix.count*3),3);o.instanceColor.setUsage(T.DynamicDrawUsage);}
  const walkers=streetWalks(region,seed,blocked,getPlan,getAnchors),vehicles=[],actors=[];let trafficCount=0,pedestrianCount=0;
  const cached=new Map();function color(s){let col=cached.get(s);if(!col){col=new T.Color(s);cached.set(s,col);}return col;}
  function add(o,x,y,z,w,h,d,col,rx=0,ry=0,rz=0){
    const idx=o.count;if(idx>=o.instanceMatrix.count)return;o.setMatrixAt(idx,phasePose(x,y,z,w,h,d,rx,ry,rz));o.setColorAt(idx,color(col));o.count++;
  }
  const qWheel=new T.Quaternion(),qYaw=new T.Quaternion(),qSpin=new T.Quaternion(),qAxle=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2);
  const tirePose=(o,x,y,z,diameter,width,ang,spin,col)=>{
    const idx=o.count;if(idx>=o.instanceMatrix.count)return;
    qYaw.setFromAxisAngle(up,ang);qSpin.setFromAxisAngle(up,spin);qWheel.copy(qYaw).multiply(qAxle).multiply(qSpin);
    dummy.position.set(x,y,z);dummy.quaternion.copy(qWheel);dummy.scale.set(diameter,width,diameter);dummy.updateMatrix();
    o.setMatrixAt(idx,dummy.matrix);o.setColorAt(idx,color(col));o.count++;
  };
  const shadeCar=(x,z,width,length,ang)=>{
    if(pads>=padCount)return;const si=Math.sin(ang),co=Math.cos(ang),start=pads++*9;
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){
      const lx=(i*.50-.50)*width,lz=(j*.50-.50)*length,xx=x+co*lx+si*lz,zz=z-si*lx+co*lz,q=(start+j*3+i)*3;
      padPos[q]=xx;padPos[q+1]=height(xx,zz)+.008;padPos[q+2]=zz;
    }
  };
  let lastLite;
  function frame(t,p,q,conditions={hour:16,weather:'clear',factor:1}){
    const lite=q==='low';
    if(lite!==lastLite){
      skin.geometry=lite?cityLOD.head:crowdGeom.head;limb.geometry=lite?cityLOD.limb:crowdGeom.limb;lastLite=lite;
    }
    for(const o of pending)o.count=0;
    pads=0;padMat.opacity=conditions.weather==='snow'?.71:conditions.weather==='rain'?.84:.92;
    const ix=Math.floor(p.x/BLOCK),iz=Math.floor(p.z/BLOCK);
    actors.length=0;
    const cars=streetVehicles(region,seed,t,p,q,isBridge,(x,z)=>inChannel(c,x,z),vehicles,conditions);
    trafficCount=cars.length;
    const daylight=conditions.hour>=6.4&&conditions.hour<18.3;
    coats.head.emissiveIntensity=daylight?.13:.71;coats.tail.emissiveIntensity=daylight?.11:.39;
    for(const v of cars){
      const {x,z,yaw:ang,type,variant}=v,speed=v.speed*(conditions.factor||1),si=Math.sin(ang),co=Math.cos(ang),y=height(x,z),
        pitch=Math.atan2(height(x+si*1.8,z+co*1.8)-height(x-si*1.8,z-co*1.8),3.6),
        hatchback=type==='car'&&(region==='tokyo'?variant<.63:region==='seoul'?variant<.27:variant<.19),
        suv=type==='car'&&!hatchback&&(region==='shanghai'?variant>.51:region==='seoul'?variant>.47:variant>.90),
        small=hatchback?.91:1,wide=type==='delivery'?1.015:suv?1.035:small,tall=type==='delivery'?1.035:suv?1.10:1,length=hatchback?.885:suv?1.025:1,
        actualNear=!lite&&(x-p.x)**2+(z-p.z)**2<43**2,
        shades=region==='tokyo'?['#aeb7b5','#cfcdc3','#454c50','#d0c1a2','#747e83','#938c82']:
          region==='shanghai'?['#c9c9bd','#6c7a7e','#555d63','#afada0','#d3d0c6','#383c41']:
          ['#d0cfc9','#707f85','#babdb9','#505d62','#c5b8a6','#364d5b'],
        carColor=type==='delivery'?'#c8c8ba':type==='taxi'?(region==='tokyo'?variant>.61?'#353e41':'#c8b595':region==='shanghai'?'#7f9d9a':'#c3ad83'):pick(shades,variant);
      // World-local pitch follows the centreline, each wheel contacts the
      // exact sampled road at its own patch. Colour and proportions differ
      // by region without changing deterministic traffic timing.
      const a=(o,lx,ly,lz,w,h,d,col,rx=0,rz=0)=>add(o,x+co*lx*wide+si*lz*length,y+ly*tall+lz*length*Math.sin(pitch),z-si*lx*wide+co*lz*length,w*wide,h*tall,d*length,col,rx-pitch*co,ang,rz+pitch*si);
      a(body,0,0,0,1,type==='delivery'?.95:1,1,carColor);
      if(type==='delivery'){
        a(vanShell,0,0,0,1,1,1,carColor);a(vanGlass,0,0,0,1,1,1,'#8c9999');
        if(actualNear){
          for(const s of [-1,1]){a(mesh,s*.857,1.22,-.68,.016,.44,.88,'#a7aeaa');a(mesh,s*.865,1.02,-.63,.033,.049,.25,'#787e77');}
          a(mesh,0,1.15,-1.980,.025,1.04,.029,'#adb0a7');
        }
      }else{
        a(hatchback?hatch:suv?crossover:cabin,0,0,0,1,suv?.92:1,1,'#87969a');
        a(hatchback?hatchRoof:suv?crossRoof:roof,0,0,0,1,suv?.92:1,1,carColor);
        if(actualNear)a(hatchback?hatTrim:suv?crossTrim:sedTrim,0,0,0,1,suv?.92:1,1,'#505650');
        if(type==='taxi'){a(mesh,0,1.54,-.22,.52,.13,.29,'#b1aa8c');a(lamp,0,1.56,-.22,.42,.08,.30,'#fcdd93');}
      }
      a(headlamps,0,0,0,1,1,1,'#e9e9dd');a(tailamps,0,0,0,1,1,1,speed<.28?'#e75947':'#a64439');
      a(mesh,0,.475,-2.026,.42,.14,.029,'#ded8ba');a(mesh,0,.476,2.005,.40,.13,.032,'#d1d0bb');
      shadeCar(x,z,2.40*wide,4.43*length,ang);
      const spin=mod((v.axis===0?x:z)*v.dir/.314,Math.PI*2);
      for(const side of [-1,1]){
        if(actualNear){
          a(mesh,side*.94,.995,.64,.122,.065,.15,carColor);
          a(mesh,side*1.003,.992,.624,.025,.049,.11,'#747d79');
        }
        for(const ax of [-1.17,1.17]){
          const lx=side*.815*wide,lz=ax*length,wx=x+co*lx+si*lz,wz=z-si*lx+co*lz,diameter=hatchback?.604:suv?.65:.63,
            wy=height(wx,wz)+diameter*.5-.004,wh=actualNear?wheels:farWheels,hb=actualNear?hubs:farHubs;
          tirePose(wh,wx,wy,wz,diameter,.207,ang,spin,'#353936');
          tirePose(hb,wx,wy,wz,diameter,.222,ang,spin,actualNear?'#aeb4b0':'#bec2b6');
          shadeCar(wx,wz,.47,.84,ang);
        }
      }
      actors.push({id:v.id,kind:'vehicle',x,z,dx:si*speed,dz:co*speed,speed,activity:v.wait?'signal':'drive'});
    }
    // Two real signal heads on the pole at the junction. The same phase
    // gates vehicle progress and displayed lamps.
    for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){
      if(!isBridge(j)||isRiver(c,i))continue;
      const x=i*BLOCK+5.43,z=j*BLOCK+5.43,y=height(x,z);
      if((x-p.x)**2+(z-p.z)**2>(lite?48:105)**2||inChannel(c,x,z))continue;
      for(let axis=0;axis<2;axis++){
        const signal=signalState(axis,t),idx=signal==='green'?0:signal==='amber'?1:2;
        add(lamp,x-(axis===1?.21:0),y+3.24+idx*.22,z-(axis===0?.21:0),axis===0?.16:.04,.16,axis===0?.04:.16,
          signal==='green'?'#4bd7a0':signal==='amber'?'#f7c276':'#ed530f');
      }
    }
    const people=walkers.frame(t,p,q,conditions);pedestrianCount=people.length;
    for(const v of people){
      const xx=v.x,zz=v.z,yy=height(xx,zz),facing=v.yaw,si=Math.sin(facing),co=Math.cos(facing),variate=v.variant,
        f=k=>noise(seed,Math.floor(variate*32768),Math.floor(variate*511),k),
        moving=clamp(v.speed*(conditions.factor||1)/1.15,0,1),work=['repair','craft','service','produce','supply','meal'].includes(v.role),
        swing=Math.sin(t*(5.0+f(41)*1.25)+variate*22)*.24*moving,
        working=v.wait&&work,openUmbrella=conditions.weather==='rain'&&!v.wait&&variate>.43&&!blocked(xx,zz,.76),stretch=.94+.10*f(81),build=.90+.16*f(82);
      const shirt=pick(working?['#666e64','#63706a','#8c7964']:['#606a68','#706773','#62736e','#887463','#7d7a70','#788192','#555d66'],f(37));
      const b=(o,lx,ly,lz,w,h,d,col,rx=0)=>add(o,xx+co*lx*build+si*lz,yy+ly*stretch,zz-si*lx*build+co*lz,w*build,h*stretch,d,col,rx*co,facing,-rx*si);
      const pant=pick(['#5c5854','#48535c','#5b5d59','#786e5c'],f(6)),tone=pick(['#c6a284','#bc9780','#aa876e','#dab99a'],f(15));
      const near=portraitOK&&faceNear.count<(lite?1:4)&&(xx-p.x)**2+(zz-p.z)**2<(lite?6:14)**2;
      for(const s of [-1,1]){
        b(limb,s*.098,.626,s*swing*.165,.165,.438,.193,pant,s*swing*.8);
        b(limb,s*.103,.286,s*swing*.50,.129,.405,.149,pant,s*swing);
        b(limb,s*.104,.086,s*swing*.72+.051,.150,.129,.254,'#514f46');
      }
      b(cloth,0,1.11,0,.43,.61,.295,shirt);
      b(cloth,0,.878,0,.386,.104,.275,pant);
      b(cloth,0,1.395,0,.18,.069,.153,'#aea295');
      if(f(44)>.53)b(mesh,.024,1.125,.132,.013,.43,.012,'#9b998b');
      if(openUmbrella){
        const tint=pick(['#788986','#68666e','#8c8979','#585f73','#bdb5a1'],f(61));
        b(umbrella,-.19,2.09,.17,1.07,.63,1.07,tint);
        b(mesh,-.19,1.67,.17,.027,1.08,.030,'#77756c');
        b(mesh,-.19,2.28,.17,.031,.20,.031,'#918a7a');
      }else if(working){
        b(mesh,0,1.127,.16,.32,.37,.035,'#8d8872');
        b(mesh,.025,.74,.235,.23,.115,.24,'#777c70');
      }else if(f(51)>.64){
        b(mesh,-.259,.72,.02,.21,.29,.17,'#9e8b6f');
        b(mesh,-.256,.924,.025,.034,.16,.037,'#827663');
      }
      if(near){
        const m=facing+Math.PI,headY=yy+1.448*stretch;
        add(faceNear,xx,headY,zz,stretch,stretch,stretch,'#f1d2b6',0,m);
        add(hairNear,xx,headY,zz,stretch,stretch,stretch,'#74716a',0,m);
        for(const s of [-1,1]){b(skin,s*.0364,1.568,.0903,.034,.030,.034,'#ccc1b4');b(skin,s*.0364,1.568,.104,.018,.018,.010,'#3e342d');}
      }else{
        b(skin,0,1.535,0,.216,.277,.204,tone);b(skin,0,1.633,-.025,.220,.143,.211,'#51443a');b(skin,0,1.531,.103,.048,.077,.061,tone);
        for(const s of [-1,1])b(skin,s*.045,1.557,.093,.025,.010,.016,'#514239');
      }
      for(const s of [-1,1]){
        if(openUmbrella&&s<0){
          b(limb,-.224,1.226,.048,.127,.32,.143,shirt,-.28);
          b(limb,-.214,1.054,.145,.103,.27,.119,shirt,-.93);
          b(skin,-.19,1.12,.17,.084,.12,.089,tone);continue;
        }
        const bend=working?.18+.08*Math.sin(t*2.8+variate*7+s):0;
        b(limb,s*.218,1.204,-s*swing*.13+.08*bend,.127,.318,.143,shirt,-s*swing*.58-bend);
        b(limb,s*.233,1.008,-s*swing*.34+.51*bend,.098,.245,.119,shirt,-.15-s*swing*.64-bend*.8);
        b(skin,s*.235,.871,.016-s*swing*.50+bend*.95,.082,.136,.085,tone);
      }
      actors.push({id:v.id,kind:'pedestrian',x:xx,z:zz,dx:si*v.speed*conditions.factor,dz:co*v.speed*conditions.factor,speed:v.speed*conditions.factor,activity:openUmbrella?'umbrella':v.role});
    }
    // Elevated commuter crossing: cars, window ribbon and doors read as one continuous consist.
    if(region==='tokyo'){
      const railZ=(Math.round((iz+1)/6)*6-1)*BLOCK+.76;
      if(Math.abs(railZ-p.z)<116){
        const centre=Math.floor(p.x/312)*312;
        for(let off=-1;off<=1;off++){
          const lead=centre+off*312+mod(t*7.9,312);
          if(Math.abs(lead-p.x)>134)continue;
          for(let car=0;car<3;car++){
            const xx=lead-car*10.7,yy=elevation(region,xx,railZ)+7.64;
            add(mesh,xx,yy+1.35,railZ,10.36,2.7,2.59,'#bfc6c1');
            for(const s of [-1,1]){
              add(mesh,xx,yy+.94,railZ+s*1.31,10.25,.21,.05,'#b9793e');
              for(let k=0;k<6;k++)add(mesh,xx-3.96+k*1.58,yy+1.74,railZ+s*1.31,1.23,.76,.055,'#40565b');
            }
          }
        }
      }
    }
    padGeo.setDrawRange(0,pads*24);padBuffer.needsUpdate=true;
    for(const o of pending){o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true;}
  }
  return {update:frame,ready,setEconomy(on){group.visible=!on;if(on){actors.length=0;trafficCount=pedestrianCount=0;}},snapshot(){return {traffic:trafficCount,pedestrians:pedestrianCount,actors};},dispose(){dead=true;walkers.dispose();actors.length=0;padGeo.dispose();padMat.dispose();padMap.dispose();for(const o of pending)o.dispose();for(const g of [...nearGeo,...Object.values(vehicle),...Object.values(crowdGeom),...Object.values(cityLOD)])g.dispose();for(const m of [skinMat,groomMat,umbrellamat,...Object.values(coats)])m.dispose();for(const t of nearMaps)t.dispose();group.removeFromParent();}};
}
function makeHorizon(region,c,seed,geo,scene,facade,curtain){
  const group=new T.Group();group.name='atlas:distant-geography';scene.add(group);
  // Aerial perspective is strongest on the mountain contours, not on the
  // near buildings. Use progressively bluer, overlapping ridges and fine
  // angular samples: a few flat, bright sawtooth triangles destroy scale.
  const mountain=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:true});
  const ridgeLOD=[];
  const ridgeRanges=region==='seoul'?[205,251,312]:region==='tokyo'?[267,329]:[];
  for(let k=0;k<ridgeRanges.length;k++){
    const radius=ridgeRanges[k],verts=[],colors=[],idx=[],steps=576,strips=12;
    const base=region==='seoul'?[55,76,62][k]:[30,46][k],ridges=[.3,1.69,2.96,3.7,4.56,5.4];
    function ridge(a){
      let sum=.045;
      for(let b=0;b<ridges.length;b++){
        const da=Math.atan2(Math.sin(a-ridges[b]-k*.13),Math.cos(a-ridges[b]-k*.13));
        const wid=.13+.12*noise(seed,b,k,28);sum+=(.29+noise(seed,b,k,31)*.75)*Math.exp(-(da*da)/(wid*wid*2));
      }
      const phase=noise(seed,k,70)*6.28;
      return sum*(.84+.12*Math.sin(a*19+phase)+.052*Math.sin(a*39+2.1*phase)+.028*Math.sin(a*71+phase)+.011*Math.sin(a*173+3.3*phase));
    }
    const low=new T.Color(['#536963','#6c8187','#8e9ca4'][k]),peak=new T.Color(['#7a8e7e','#82989a','#a1afba'][k]);
    for(let i=0;i<=steps;i++){
      const a=2*Math.PI*i/steps,lift=base*ridge(a),sideSlope=(ridge(a+.004)-ridge(a-.004))*.5/.004;
      for(let l=0;l<=strips;l++){
        const t=l/strips,spur=Math.cos(a*18+k*.7)*.52+Math.sin(a*31.7+1)*.31,
          sl=a+Math.sin(a*7+.3*k)*(1-t)*.035,rr=radius-(1-t)*(38+6*spur),
          terrace=Math.sin(Math.PI*t)*(.54*Math.sin(a*28+t*5.8+2.4*k)+.31*Math.sin(a*51-t*7.1))*Math.min(4.4,lift*.10),
          yy=-4+(lift+4)*Math.pow(t,.80+.13*spur)+terrace;
        verts.push(Math.sin(sl)*rr,yy,Math.cos(sl)*rr);
        // Coherent slope shade: side derivative of the same terrain that
        // creates the geometry. Aerial-perspective layers lose contrast
        // with distance. No flat uniformly coloured triangular silhouette.
        const light=clamp(sideSlope*.47,-1,1),strength=[.14,.09,.045][k];
        tint.copy(low).lerp(peak,t*.64+.18).multiplyScalar(1+strength*(light+.45*spur)*Math.sin(Math.PI*t*.75)+.025*Math.sin(a*52+t*4.3));
        colors.push(tint.r,tint.g,tint.b);
      }
      if(i<steps)for(let l=0;l<strips;l++){const n=i*(strips+1)+l;idx.push(n,n+1,n+strips+1,n+strips+1,n+1,n+strips+2);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);
    const o=new T.Mesh(g,mountain);group.add(o);
    // Low reuses the same contour and color buffers; only the grid index
    // changes (every third azimuth and every second radial contour).
    const reduced=new T.BufferGeometry();reduced.setAttribute('position',g.attributes.position);reduced.setAttribute('color',g.attributes.color);const li=[];for(let i=0;i<steps;i+=3)for(let j=0;j<strips;j+=4){
      const n=i*(strips+1)+j,f=n+3*(strips+1);li.push(n,n+4,f,f,n+4,f+4);
    }reduced.setIndex(li);ridgeLOD.push({o,g,low:reduced});
  }
  // The silhouette is always beyond the high-detail resident ring. Shaped crowns and
  // a broad density gradient preserve an identifiable city horizon without extra textures.
  // Nonuniform density, separate skyline bands, varying rooflines and
  // cluster heights. Streets in the historic districts retain breathable gaps
  // through which mountains or a quite different modern city can appear.
  const count=region==='shanghai'?69:region==='seoul'?34:49, silhouette=[],glassline=[];
  const bands=region==='shanghai'?[.11,1.40,3.87,5.23]:region==='seoul'?[.68,2.54,4.46]:[.24,2.31,4.84];
  for(let i=0;i<count;i++){
    const c0=i%bands.length, within=(noise(seed,i,22)-.5),a=bands[c0]+within*(region==='shanghai'?1.28:1.19);
    const rad=196+noise(seed,i,2)*70, x=Math.cos(a)*rad,z=Math.sin(a)*rad;
    const cluster=Math.exp(-within*within*13),r=noise(seed,i,7),
      h=(region==='shanghai'?13:region==='seoul'?8:10)+cluster*(region==='shanghai'?67:region==='tokyo'?44:32)*(.23+.77*r);
    const w=6.4+noise(seed,i,4)*13,d=6.9+noise(seed,i,5)*13,style=bits(seed,i,8)%5,angle=Math.floor(noise(seed,i,11)*4)*.14;
    const modern=region==='shanghai'?r>.32:region==='tokyo'?r>.65:r>.76,
      shade=modern?pick(['#b3c3c0','#a7b8c0','#91aaa8','#c6bfac'],noise(seed,i,44)):pick(c.facades,noise(seed,i,44));
    const push=(xx,yy,zz,ww,hh,dd,col=shade)=>(modern?glassline:silhouette).push([xx,yy,zz,ww,hh,dd,col,angle]);
    push(x,h*.5-1,z,w,h,d);
    if(style===0){push(x+w*.14,h+2.4,z,w*.70,6.8,d*.79);push(x+w*.18,h+6.2,z,w*.38,2.9,d*.54);}
    if(style===1){push(x-w*.44,h*.4,z-d*.24,w*.48,h*.81,d*.82);push(x+w*.09,h+.52,z,w*.85,3.1,d*.84);}
    if(style===2){push(x+w*.22,h*.49,z+d*.53,w*.48,h*.96,d*.25);push(x,h+2.1,z+d*.12,w*.49,6.0,d*.6);}
    if(style===3){push(x-w*.44,h*.55,z,w*.21,h*1.10,d*.60);push(x+w*.30,h*.53,z,w*.16,h*1.07,d*.91);}
    if(style===4&&r>.43){push(x+w*.15,h*.68,z,w*.56,h*1.38,d*.68);push(x+w*.20,h*1.43,z,w*.13,7.3,d*.19);}
  }
  const towers=[];
  for(const [rows,mat] of [[silhouette,facade],[glassline,curtain||facade]]){
    if(!rows.length)continue;const tower=new T.InstancedMesh(geo.box,mat,rows.length);
    rows.forEach(([x,y,z,w,h,d,col,ang],i)=>{tower.setMatrixAt(i,phasePose(x,y,z,w,h,d,0,ang));tower.setColorAt(i,tint.set(col).multiplyScalar(.88));});
    tower.computeBoundingSphere();group.add(tower);towers.push(tower);
  }
  // Shanghai: a receding chain of faceted setback towers marks the fictional river bank.
  // Seoul: a slim observation spine breaks the lower ridge. Tokyo: a red/white broadcast
  // lattice is a finer skyline accent than adding another dense ring of office blocks.
  const silhouetteMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.57,metalness:.14});
  const extras=[];
  function skylineInstances(g,list,mat=silhouetteMat){
    const o=new T.InstancedMesh(g,mat,list.length);
    list.forEach(([x,y,z,w,h,d,col,rx=0,ry=0,rz=0],i)=>{o.setMatrixAt(i,phasePose(x,y,z,w,h,d,rx,ry,rz));o.setColorAt(i,tint.set(col));});
    o.computeBoundingSphere();extras.push(o);group.add(o);
  }
  if(region==='shanghai'){
    const ring=[],belt=[];
    for(let j=0;j<5;j++){
      const x=61+j*24,z=-205+7*Math.sin(j),height=[86,66,111,77,91][j],steps=7;
      for(let n=0;n<steps;n++){
        const r=15.4*(1-.055*n)+1.6*Math.sin(n*.61+j);
        ring.push([x+.48*n,height/steps*(n+.5)-2,z,r,height/steps+.12,r*.83,'#718c96',0,.07*n,0]);
        belt.push([x+.48*n,height/steps*(n+1)-2.4,z,r+.2,.55,r*.86,'#a3acab',0,.07*n,0]);
      }
      ring.push([x+2.5,height+3,z,.4,11,.4,'#939792']);
    }
    skylineInstances(geo.taper,ring);skylineInstances(geo.taper,belt);
  }else if(region==='seoul'){
    skylineInstances(geo.taper,[[38,47,-210,3,48,3,'#b5b7ac'],[38,72,-210,9,5,9,'#9aa3a3'],[38,79,-210,1.4,12,1.4,'#aeaca4'],[38,87,-210,.35,6,.35,'#9a8880']]);
  }else{
    const mast=[];for(const sx of [-1,1])for(const sz of [-1,1]){
      mast.push([-49+sx*3.3,17,-207+sz*3.3,.92,35,.92,'#ab756c',sz*-.155,0,sx*.155]);
    }
    for(let j=0;j<9;j++)mast.push([-49,36+j*3.9,-207,1.3-.09*j,4.15,1.3-.09*j,j%2?'#c3beb1':'#b3776e']);
    mast.push([-49,34,-207,6.5,2.4,6.5,'#777f81']);skylineInstances(geo.box,mast);
  }
  // Real silhouettes in the easterly sightline as well as the original
  // northerly axis. Each arrangement is original, not a literal trademark
  // tower reproduction or interchangeable barcode of grey slabs.
  if(region==='shanghai'){
    const shafts=[],trims=[],glazed=[];
    for(const [j,x,z,H,W] of [[0,226,-25,87,17],[1,255,12,104,19],[2,224,58,66,15]]){
      const n=j===1?9:7;
      for(let k=0;k<n;k++){
        const f=k/n,ww=W*(1-(j===1?.37:.21)*f),yaw=j===1?.14*k:0;
        shafts.push([x+(j===0?.39*k:0),H*(k+.5)/n-1,z,ww,H/n+.14,ww*(j===0?.74:.91),j===1?'#7d9da7':'#95a6ab',0,yaw,0]);
        trims.push([x+(j===0?.39*k:0),H*(k+1)/n+.01,z,ww+.22,.42,ww*(j===0?.74:.91)+.32,'#a6b4b3',0,yaw,0]);
      }
      trims.push([x+.25,H+3.6,z,.24,7.5,.24,'#bbc0b8']);
    }
    glazed.push([241,21,94,13.7,44,11.7,'#a1afa9',0,.21,0],[241,47,94,10.6,8.6,9.8,'#859d9e']);
    skylineInstances(geo.taper,shafts,curtain||silhouetteMat);skylineInstances(geo.taper,trims,silhouetteMat);skylineInstances(geo.box,glazed,curtain||silhouetteMat);
  }else if(region==='tokyo'){
    const blocks=[],details=[];
    for(const [x,z,H,W] of [[225,-52,53,15],[246,-16,66,12.5],[213,45,36,23],[270,61,61,13.8]]){
      blocks.push([x,H*.5-1,z,W,H,W*.90,'#aeb8b9',0,.09,0],[x+W*.10,H+2.5,z,W*.63,6.2,W*.58,'#c6cbd0']);
      for(const e of [-1,1])details.push([x+e*W*.34,H/2,z+W*.46,.54,H+.45,1.10,'#8b9696']);
      details.push([x,H+8.0,z,.28,9,.28,'#98a4a2']);
    }
    skylineInstances(geo.box,blocks,curtain||silhouetteMat);skylineInstances(geo.box,details,silhouetteMat);
  }else{
    const buildings=[[226,16,-43,18,32,15,'#a9aca5'],[253,22,-10,14,44,13,'#95a8aa'],[220,12,42,22,24,17,'#b3b8b0'],[260,20,74,17,40,15,'#b1b9b6']];
    skylineInstances(geo.box,buildings,curtain||silhouetteMat);
    skylineInstances(geo.taper,[[248,39,32,3.1,68,3.1,'#9aabac'],[248,70,32,9.4,4.1,9.4,'#9eacae'],[248,78,32,1.05,13,1.05,'#bac0b8'],[248,85.2,32,.29,4.2,.29,'#a58d84']]);
  }
  // A fixed near-world origin restores real skyline parallax over normal
  // 20–100m walks. Beyond that region, a smooth bounded lag retains the
  // infinite streaming horizon without a hard cell-to-cell pop or ghost
  // buildings too near the camera. derivative=0 at the transition.
  const follow=v=>{const extra=Math.max(0,Math.abs(v)-61);return Math.sign(v)*(extra-19*(1-Math.exp(-extra/19)));};
  return {update(p,q){group.position.set(26+follow(p.x-26),0,44.5+follow(p.z-44.5));
    for(const r of ridgeLOD)r.o.geometry=q==='low'?r.low:r.g;
    const air=scene.parent?.fog?.color;if(air){const lum=air.r*.22+air.g*.70+air.b*.08;mountain.color.setScalar(.16+.84*Math.min(1,lum*2.0));}
  },dispose(){for(const r of ridgeLOD){r.low.dispose();r.g.dispose();}for(const o of towers)o.dispose();for(const o of extras)o.dispose();silhouetteMat.dispose();mountain.dispose();group.removeFromParent();}};
}
export function createWorld(scene,materials,regionId,seedInput){
  const region=Object.hasOwn(REGIONS,regionId)?regionId:'tokyo',c=REGIONS[region],seed=seedOf(region+':'+String(seedInput??'meridian'));
  const group=new T.Group();group.name='atlas:district:'+region;scene.add(group);
  const foliage=foliageKit(region,seed,materials.assetKit);
  const leafVariants={};for(const [key,mat] of [['willow','leavesWillow'],['fern','leavesFern']]){
    let tex=null;try{tex=materials.assetKit?.foliage?.(key);}catch{}
    if(tex)leafVariants[mat]=new T.MeshStandardMaterial({color:0xffffff,map:tex,alphaTest:.36,roughness:.94,side:T.DoubleSide});
  }
  let barkMaps;try{barkMaps=materials.assetKit?.maps?.('bark');}catch{}
  const bark=new T.MeshStandardMaterial({color:0xffffff,roughness:.96,metalness:0,...(barkMaps?{map:barkMaps.color,normalMap:barkMaps.normal,normalScale:new T.Vector2(.72,.72),roughnessMap:barkMaps.roughness}:{} )});
  const ao=contactKit();
  const fronts=createFrontages(region,materials.assetKit);
  const geo={...laneGeometry(),decal:new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),spray:foliage.geometry,orb:new T.SphereGeometry(.5,8,6),box:new T.BoxGeometry(1,1,1),taper:new T.CylinderGeometry(.44,.5,1,8,1),leaf:new T.IcosahedronGeometry(1,1)};
  const neutral=new T.MeshStandardMaterial({color:0xffffff,roughness:.73,metalness:.075});
  neutral.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSurfaceWorld;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        #ifdef USE_INSTANCING
          vSurfaceWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        #else
          vSurfaceWorld=(modelMatrix*vec4(transformed,1.)).xyz;
        #endif`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSurfaceWorld;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 v=vSurfaceWorld;
        float footprint=max(length(dFdx(v)),length(dFdy(v)));
        vec3 hashCell=floor(v*24.);
        vec3 h=fract(hashCell*.1031);h+=dot(h,h.yzx+33.33);
        float grain=fract((h.x+h.y)*h.z)-.5;
        float patina=sin(v.x*1.9+sin(v.z*2.1))*.014+sin(v.y*.81+v.z*1.33)*.016;
        diffuseColor.rgb*=1.+grain*.13*(1.-smoothstep(.012,.065,footprint))+patina;`);
  };
  const smallTile=new T.MeshStandardMaterial({color:0xffffff,roughness:.87,metalness:0});
  smallTile.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 atlasTilePos;varying vec3 atlasTileNormal;')
      .replace('#include <project_vertex>',`#include <project_vertex>
      #ifdef USE_INSTANCING
        atlasTilePos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
        atlasTilePos=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif
      atlasTileNormal=inverseTransformDirection(normalize(transformedNormal),viewMatrix);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 atlasTilePos;varying vec3 atlasTileNormal;')
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 meters=abs(atlasTileNormal.x)>abs(atlasTileNormal.z)?atlasTilePos.zy:atlasTilePos.xy;
      // Approximately 18 x 9.5 cm ceramic-faced concrete panels, anti-aliased
      // grout, individually varied fired tone, slow weathering (never a repeated blot).
      vec2 uv=meters/vec2(.18,.095);
      vec2 cell=floor(uv);vec2 edge=min(fract(uv),1.-fract(uv));
      vec2 aa=max(fwidth(uv),vec2(.002));
      float grout=1.-smoothstep(.017,.017+aa.x,edge.x)*smoothstep(.033,.033+aa.y,edge.y);
      float rnd=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
      float patina=.965+.025*sin(meters.x*.41+meters.y*.32)+.012*sin(meters.x*2.13-meters.y*.94);
      diffuseColor.rgb*=patina*(.91+.14*rnd)*(1.-grout*.15);`);
  };
  smallTile.customProgramCacheKey=()=> 'atlas-physical-ceramic-panels-v1';
  const streetAsphalt=materials.assetKit?.maps?.('asphalt');
  const roadRepair=new T.MeshStandardMaterial({color:0x898982,roughness:.94,metalness:.015,...(streetAsphalt?{map:streetAsphalt.color,normalMap:streetAsphalt.normal,normalScale:new T.Vector2(.62,.62),roughnessMap:streetAsphalt.roughness}:{} )});
  const drainIron=new T.MeshStandardMaterial({color:0x656d67,roughness:.71,metalness:.50}),drainVoid=new T.MeshStandardMaterial({color:0x303b34,roughness:1,metalness:0});
  const markYellow=new T.MeshStandardMaterial({color:0xd3b056,roughness:.75,metalness:0});
  const plant=new T.MeshStandardMaterial({color:0xffffff,roughness:.94});
  const ownGlow=new T.MeshStandardMaterial({color:0xe9d7b6,emissive:0xd5a66b,emissiveIntensity:.18});
  const facade=facadeMaterial(region,seed),curtain=facadeMaterial(region,seed^0xd138,false,true),brick=facadeMaterial(region,seed^0x4e31,true),sign=makeSigns(c,region);
  fronts.materials.upperInset.vertexColors=true;
  const mats={...materials, ...fronts.materials,...leafVariants,bark, laneBrick:materials.brick||materials.concrete,cladTile:materials.facade||materials.concrete,curbStone:materials.stone||materials.concrete,drainIron,drainVoid,roadRepair,markYellow,smallTile,darkBrick:materials.darkBrick||materials.brick||materials.concrete,settPavers:materials.settPavers||materials.sidewalk,plaster:materials.plaster||materials.concrete,timber:materials.timber||materials.wood,ao,leaves:foliage.material,neutral,plant,glow:ownGlow,facade,brick,curtain,sign};
  const scanned=new Set();
  if(materials.assetKit?.prop)for(const type of ['planter','cabinet','bench','cabinetWide','crate']){
    let prop;try{prop=materials.assetKit.prop(type);}catch{continue;}if(!prop?.geometry||!prop.material)continue;
    const key='scan-'+type;geo[key]=prop.geometry;mats[key]=prop.material;scanned.add(key);
  }
  const landmarks=[],arts=[],landmarkColliders=[];
  const specs=landmarkSpecs(region);
  for(let i=0;i<Math.min(SITES.length,specs.length);i++){
    const [ix,iz]=SITES[i],x=ix*BLOCK+26,z=iz*BLOCK+26,y=heightAt(region,c,x,z);
    const art=createLandmark(region,i,materials);art.group.position.set(x,y,z);group.add(art.group);arts.push(art);
    for(const rect of art.colliders)landmarkColliders.push({x:x+rect.x,z:z+rect.z,w:rect.w,d:rect.d});
    // The journal stamp is in the public forecourt, not inside a landmark collider.
    landmarks.push({...specs[i],x,y:walkBase(region,c,x,z+12.8),z:z+12.8});
  }
  // A visitor enters a lane, not a square aligned to a temple's symmetry
  // axis. Each genuine reset view begins at a different edge and bearing.
  const lines=hangLights(group,region,landmarks);
  const arrival=region==='tokyo'?[24.45,44.9,.18]:region==='shanghai'?[27.65,45.27,-.19]:[24.15,44.8,.24];
  const spawn={x:arrival[0],z:arrival[1],yaw:arrival[2],y:walkBase(region,c,arrival[0],arrival[1])};
  const life=makeLife(group,region,c,seed,geo,mats,collides,getPlan,getAnchors,surfaceHeight),horizon=makeHorizon(region,c,seed,geo,group,facade,curtain);
  const under=new T.Mesh(new T.PlaneGeometry(1600,1600),materials.road);under.rotation.x=-Math.PI/2;under.position.y=-4.9;group.add(under);
  // Material/physical layout parity, cheaper ONLY on the Low preset.
  // In a recorded view cylinders/tire lathes dominated the triangle count.
  const liteShapes={round:new T.CylinderGeometry(.5,.5,1,8),taper:new T.CylinderGeometry(.44,.5,1,6),
    hoop:new T.TorusGeometry(.5,.027,4,16)};
  const geoLite={...geo,...liteShapes,hipRoof:geo.hipRoofLite,gableRoof:geo.gableRoofLite};
  const economyShapes={taper:new T.CylinderGeometry(.44,.5,1,4),round:new T.CylinderGeometry(.5,.5,1,6)};
  const geoEco={...geoLite,...economyShapes,canopy:geo.canopyEco,shopOld:geo.shopOldEco,shopMarket:geo.shopMarketEco,shopStone:geo.shopStoneEco,shopHan:geo.shopHanEco};
  const resident=new Map(), plans=new Map(),ctx={region,c,seed,geo,geoLite,geoEco,mats};
  const key=(x,z)=>x+','+z;
  let queue=[],lastX=NaN,lastZ=NaN,lastQ='',time=0,mobilityTime=0,lifeTime=0,conditions={hour:16,weather:'clear',factor:1},dead=false,economyRequested=false,economyActive=false;
  function schedule(ix,iz,q){
    const radius=q==='ultra'?3:q==='high'||q==='medium'?2:1,desired=new Map(),jobs=[];
    for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
      const n=Math.max(Math.abs(dx),Math.abs(dz)),x=ix+dx,z=iz+dz,id=key(x,z);
      const detail=n===0?0:n===1?(q==='low'?1:0):n===2&&q==='ultra'?1:2;
      const lite=q==='low',economy=lite&&economyRequested,focus=n===0;desired.set(id,detail);const prior=resident.get(id);
      if(prior?.detail!==detail||prior.lite!==lite||prior.economy!==economy||prior.focus!==focus)jobs.push({id,x,z,detail,lite,economy,focus,d:dx*dx+dz*dz,forward:dz});
    }
    for(const [id,b] of resident)if(!desired.has(id)){releaseBlock(b.group);resident.delete(id);}
    for(const id of plans.keys())if(!desired.has(id))plans.delete(id);
    jobs.sort((a,b)=>a.d-b.d||a.forward-b.forward);queue=jobs;lastX=ix;lastZ=iz;lastQ=q;
  }
  function pump(max){
    while(max--&&queue.length){
      const j=queue.shift(),old=resident.get(j.id);if(old)releaseBlock(old.group);
      const g=buildBlock(ctx,j.x,j.z,j.detail,j.lite,j.economy,j.focus);resident.set(j.id,{detail:j.detail,lite:j.lite,economy:j.economy,focus:j.focus,group:g});group.add(g);
    }
  }
  function update(pos=spawn,quality='medium',dt=1/60){
    if(dead)return;const x=Number.isFinite(pos.x)?pos.x:spawn.x,z=Number.isFinite(pos.z)?pos.z:spawn.z,ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK);
    const nextEconomy=quality==='low'&&economyRequested,economyChanged=nextEconomy!==economyActive;
    economyActive=nextEconomy;
    if(economyChanged){life.setEconomy(economyActive);for(const a of arts)a.setEconomy?.(economyActive);}
    if(ix!==lastX||iz!==lastZ||quality!==lastQ||economyChanged)schedule(ix,iz,quality);pump(1);
    const step=clamp(Number.isFinite(dt)?dt:0,0,.12);time+=step;mobilityTime+=step*conditions.factor;horizon.update(pos,quality);
    lines.update(time,step,pos,conditions.hour,quality==="low");under.position.x=x;under.position.z=z;
    lifeTime+=clamp(dt||0,0,.12);if(!economyActive&&(economyChanged||lifeTime>=1/(quality==='low'?20:30)||time===0)){life.update(mobilityTime,pos,quality,conditions);lifeTime=0;}
    for(let i=0;i<arts.length;i++){
      const [bx,bz]=SITES[i];const near=(x-bx*BLOCK-26)**2+(z-bz*BLOCK-26)**2<76**2;
      // Distant landmark sculpture/ornament is visual-only LOD; discovery
      // positions, floor geometry in reach, and collision never change.
      arts[i].group.visible=Math.max(Math.abs(ix-bx),Math.abs(iz-bz))<4&&(!economyActive||near);
      if(economyChanged&&economyActive)for(const o of arts[i].group.children){
        const hide=o.name==='Atlas · contact';if(hide)o.visible=false;
      }else if(economyChanged)for(const o of arts[i].group.children)if(o.name==='Atlas · contact')o.visible=true;
    }
  }
  function surfaceHeight(x,z){
    const base=walkBase(region,c,x,z),ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK),sid=siteId(ix,iz);
    if(sid<0)return base;
    const xx=local(x),zz=local(z);
    let lift=0;
    if(Math.abs(xx-26)<12&&Math.abs(zz-26)<12)lift=Math.max(lift,arts[sid]?.floorHeight?.(xx-26,zz-26)||0);
    return base+lift;
  }
  function blockObstacles(ix,iz,plan){
    const kind=plan.type;
    const rect=[],ox=ix*BLOCK,oz=iz*BLOCK;
    for(const [x,z] of plan.trees)rect.push({x:ox+x,z:oz+z,w:.36,d:.36});
    for(const p of plan.props)if(p.solid)rect.push({x:p.x,z:p.z,w:p.w,d:p.d});
    for(const p of plan.streetDetails||[])rect.push({x:p.x,z:p.z,w:p.w,d:p.d});
    if(kind==='court')rect.push(...laneObstacles(region,siteId(ix,iz),ox,oz),...fittingObstacles(region,ox,oz));
    if(kind!=='river'){rect.push({x:ox+5.7,z:oz+8,w:.25,d:.25},{x:ox+46.4,z:oz+41.4,w:.25,d:.25});if(isBridge(iz))rect.push({x:ox+5.43,z:oz+5.43,w:.22,d:.22});}
    if(region==='tokyo'&&mod(iz+1,6)===0)for(const s of [10,36])for(const q of [-2.8,4.5])rect.push({x:ox+s,z:oz+q,w:1,d:1.17});
    return rect;
  }
  function getPlan(ix,iz){
    const id=key(ix,iz);let plan=plans.get(id);
    if(!plan){plan=planParcels(region,c,seed,ix,iz);if(plans.size>=64)plans.delete(plans.keys().next().value);plan.obstacles=blockObstacles(ix,iz,plan);plans.set(id,plan);}
    return plan;
  }
  function getAnchors(ix,iz){
    const plan=getPlan(ix,iz),sid=siteId(ix,iz);if(sid<0)return plan.points;
    const x=ix*BLOCK+26,z=iz*BLOCK+26,art=arts[sid],spec=landmarks[sid],out=[];
    const fallback={id:spec.id+':arrival',kind:'view',name:spec.name,x:spec.x,z:spec.z,faceYaw:Math.PI,wait:4.5};
    for(const [j,p] of (art?.activities||[]).entries()){
      const ax=x+p.x,az=z+p.z;if(!Number.isFinite(ax+az)||collides(ax,az,.32))continue;
      out.push({id:spec.id+':'+p.kind+':'+j,kind:p.kind||'view',name:p.name||p.label||spec.name,x:ax,z:az,faceYaw:p.faceYaw,wait:p.wait});
    }
    out.push(fallback);return out;
  }
  function getActivity(position=spawn){
    const x=Number.isFinite(position.x)?position.x:spawn.x,z=Number.isFinite(position.z)?position.z:spawn.z,ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK),district=getPlan(ix,iz).district;
    const rows=[];
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const p of getAnchors(ix+dx,iz+dz)){
      const distance=Math.hypot(p.x-x,p.z-z);if(distance<=64&&!collides(p.x,p.z,.20))rows.push({...p,y:surfaceHeight(p.x,p.z),distance});
    }rows.sort((a,b)=>a.distance-b.distance);
    const live=life.snapshot();return {district,traffic:live.actors.filter(v=>v.kind==='vehicle'&&Math.hypot(v.x-x,v.z-z)<42).length,pedestrians:live.actors.filter(v=>v.kind==='pedestrian'&&Math.hypot(v.x-x,v.z-z)<35).length,points:rows.slice(0,12)};
  }
  let lightKey='',lightRows=[];
  function lightOccluders(x,z,range=35){
    if(!Number.isFinite(x+z))return [];const radius=clamp(range,8,65),cx=Math.round(x/5)*5,cz=Math.round(z/5)*5,k=cx+','+cz+','+radius;
    if(k===lightKey)return lightRows;lightKey=k;const rows=[];
    for(let i=Math.floor((cx-radius)/BLOCK);i<=Math.floor((cx+radius)/BLOCK);i++)for(let j=Math.floor((cz-radius)/BLOCK);j<=Math.floor((cz+radius)/BLOCK);j++){
      const plan=getPlan(i,j);
      const lots=plan.type==='court'?laneOccluders(region,siteId(i,j),i*BLOCK,j*BLOCK):plan.lots;
      for(const b of lots){
        const dx=Math.max(0,Math.abs(b.x-cx)-b.w/2),dz=Math.max(0,Math.abs(b.z-cz)-b.d/2);if(dx*dx+dz*dz>radius*radius)continue;
        const ymin=elevation(region,b.x,b.z)+CURB-.32;
        rows.push({x0:b.x-b.w/2,x1:b.x+b.w/2,z0:b.z-b.d/2,z1:b.z+b.d/2,ymin,ymax:ymin+b.h,tint:b.shade||'#b5aea1'});
      }
    }
    return lightRows=rows;
  }
  function collides(x,z,r=.32){
    if(!Number.isFinite(x)||!Number.isFinite(z))return true;r=clamp(Number.isFinite(r)?r:.32,0,3);
    if(inChannel(c,x,z)||inChannel(c,x+r,z)||inChannel(c,x-r,z)||inChannel(c,x,z+r)||inChannel(c,x,z-r))return true;
    const circleHits=(o)=>{const dx=Math.max(0,Math.abs(x-o.x)-o.w/2),dz=Math.max(0,Math.abs(z-o.z)-o.d/2);return dx*dx+dz*dz<(r||.0001)**2;};
    if(landmarkColliders.some(circleHits))return true;
    const ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK),plan=getPlan(ix,iz);
    if(plan.lots.some(circleHits)||plan.obstacles.some(circleHits))return true;
    // Some elevated rail piers and corner furniture straddle parcel joins.
    // Query neighbouring owners too, using a bounded seam margin; ordinary
    // interior route queries stay constant time.
    const margin=r+3.5,fx=local(x),fz=local(z),xs=fx<margin?[-1,0]:fx>BLOCK-margin?[0,1]:[0],zs=fz<margin?[-1,0]:fz>BLOCK-margin?[0,1]:[0];
    for(const dx of xs)for(const dz of zs)if(dx||dz){const p=getPlan(ix+dx,iz+dz);if(p.lots.some(circleHits)||p.obstacles.some(circleHits))return true;}
    return false;
  }
  function dispose(){
    if(dead)return;dead=true;queue.length=0;for(const b of resident.values())releaseBlock(b.group);resident.clear();plans.clear();
    lines.dispose();life.dispose();horizon.dispose();for(const a of arts)a.dispose();under.geometry.dispose();
    for(const [k,g] of Object.entries(geo))if(!scanned.has(k))g.dispose();for(const g of [...Object.values(liteShapes),...Object.values(economyShapes)])g.dispose();facade.userData.release();curtain.userData.release();brick.userData.release();sign?.userData.release();
    fronts.dispose();smallTile.dispose();roadRepair.dispose();drainIron.dispose();drainVoid.dispose();markYellow.dispose();neutral.dispose();bark.dispose();for(const m of Object.values(leafVariants))m.dispose();ao.userData.release();plant.dispose();foliage.material.userData.release();ownGlow.dispose();group.removeFromParent();
  }
  schedule(0,0,'medium');pump(3);life.update(0,spawn,'medium');horizon.update(spawn);
  return {spawn,landmarks,found:lines.found,guide:(pos,goal)=>lines.guide(pos,goal,collides,surfaceHeight),update,setConditions(hour,weather){if(dead)return;
    const beforeWeather=conditions.weather,beforeHour=Math.floor(conditions.hour*4);
    if(Number.isFinite(hour))conditions.hour=mod(hour,24);
    if(['clear','overcast','rain','fog','snow'].includes(weather)){conditions.weather=weather;conditions.factor=weather==='rain'?.83:weather==='snow'?.72:1;}
    // A paused weather/time change should update visible umbrellas and activity
    // state at the same world time, without advancing actor movement.
    if(beforeWeather!==conditions.weather||beforeHour!==Math.floor(conditions.hour*4))lifeTime=Math.max(lifeTime,1);
  },getActivity,lightOccluders,streetState:()=>{const s=life.snapshot();return {traffic:s.traffic,pedestrians:s.pedestrians,actors:s.actors.map(v=>({...v}))};},setEconomy(enabled){if(!dead)economyRequested=!!enabled;},collides,groundHeight:surfaceHeight,get ready(){return Promise.all([sign?.userData.ready,fronts.ready,materials.assetKit?.ready,life.ready]);},stats:()=>({region,seed,loadedChunks:resident.size,pendingChunks:queue.length,activeChunks:resident.size,elapsed:time,economyActive}),dispose};
}
