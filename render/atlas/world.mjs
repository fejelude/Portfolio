// Meridian Atlas • deterministic city generator. Distances are metres; +Y is up.
// Roads constrain parcels; parcel grammar determines architecture. Camera travel changes
// residency, not the seeded layout. Graphics/landmark kits own their shared resources.
import * as T from '../../js/vendor/three-r160.1.mjs';
import { buildLanes, laneGeometry, laneObstacles, fittingObstacles, createFrontages } from './world/lanes.mjs';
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
  const ox=ix*BLOCK,oz=iz*BLOCK, site=siteId(ix,iz);
  if(site>=0 || isRiver(c,ix))return {type:site>=0?'court':'river',lots:[]};
  const f=(k)=>noise(seed,ix,iz,k), lots=[];
  // Old districts do not abruptly put seven 10-storey office slabs behind
  // a one-storey courtyard. Preserve the sightline over the local roofscape
  // before the taller city emerges in designated commercial clusters.
  const historic=SITES.some(([x,z])=>Math.abs(ix-x)<=1&&Math.abs(iz-z)<=1);
  const residential=historic?(region!=='tokyo'||f(7)<.65):
    region==='seoul'?mod(ix+iz,5)===2:region==='shanghai'?mod(ix-iz,4)===1:mod(ix+iz,4)===3;
  if(f(0)<.12 && Math.abs(ix)+Math.abs(iz)>1)return {type:'grove',lots};
  // Two parallel rows open onto a central service lane; subdivided widths leave alleys.
  const n=region==='tokyo'?3:2+(f(2)>.62?1:0), westEast=f(1)>.5;
  const edges=[7.9];for(let i=1;i<n;i++)edges.push(7.9+((BLOCK-15.8)/n)*i+(f(10+i)-.5)*2.6);edges.push(BLOCK-7.9);
  for(let row=0;row<2;row++)for(let i=0;i<n;i++){
    const k=40+row*19+i*5, long=edges[i+1]-edges[i]-1.2-f(k)*1.3;
    const deep=11+f(k+1)*3.5, a=(edges[i]+edges[i+1])*.5, b=row===0?8+deep/2:BLOCK-8-deep/2;
    const range=(region==='shanghai'?20:region==='tokyo'?11:14);
    const skyline=mod(ix-iz,7)===3&&f(k+4)>.25;
    const floors=historic?(region==='seoul'?1+Math.floor(f(k+2)*2):2+Math.floor(f(k+2)*(region==='shanghai'?2:3))):
      residential?2+Math.floor(f(k+2)*2):3+Math.floor(f(k+2)*range*(skyline?1:.57));
    const h=floors*(region==='shanghai'?3.35:3.05);
    lots.push({x:ox+(westEast?b:a),z:oz+(westEast?a:b),w:westEast?deep:long,d:westEast?long:deep,h,
      v:f(k),shade:pick(c.facades,f(k+3)),row,westEast,residential,face:westEast?(row?1:3):(row?0:2)});
  }
  return {type:residential?'lane':'city',lots};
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
  const entries=new Map(), surfaces=new Map(), signs={v:[],uv:[],i:[]};
  function put(mat,g,x,y,z,w,h,d,col='#ffffff',rx=0,ry=0,rz=0){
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
  function finish(){
    for(const {g,mat,v,c} of entries.values()){
      const mesh=new T.InstancedMesh(geo[g],mats[mat],v.length/16);
      mesh.instanceMatrix.array.set(v);mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(c),3);
      mesh.computeBoundingSphere();if(g.startsWith('scan-'))mesh.frustumCulled=false;mesh.castShadow=g.startsWith('scan-')||['facade','curtain','brick','concrete','timber','plant','neutral','plaster','laneBrick','roof','canvasAwning','lampPaper','streetInset0','streetInset1'].includes(mat);mesh.receiveShadow=true;
      worldGroup.add(mesh);
    }
    for(const [mat,b] of surfaces){
      const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(b.v,3));geom.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      geom.setIndex(b.i);geom.computeVertexNormals();geom.computeBoundingSphere();
      const mesh=new T.Mesh(geom,mats[mat]);mesh.userData.ownedGeometry=true;mesh.receiveShadow=true;worldGroup.add(mesh);
    }
    if(signs.i.length&&mats.sign){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(signs.v,3));g.setAttribute('uv',new T.Float32BufferAttribute(signs.uv,2));g.setIndex(signs.i);g.computeVertexNormals();
      const m=new T.Mesh(g,mats.sign);m.userData.ownedGeometry=true;worldGroup.add(m);
    }
  }
  return {put,surface,faceSign,finish};
}
function drawBuilding(batch,p,region,c,detail,k){
  const {x,z,w,d,h,row,face,westEast,residential}=p, y=elevation(region,x,z)+CURB-.32, sign=bits(441,x|0,z|0)%6;
  const b=(mat,xx,yy,zz,ww,hh,dd,color,rx=0,ry=0,rz=0)=>batch.put(mat,'box',xx,yy,zz,ww,hh,dd,color,rx,ry,rz);
  const facadeType=residential?'brick':h>16&&p.v>.41?'curtain':'facade';
  const dir=face*Math.PI*.5,sn=Math.sin(dir),cs=Math.cos(dir);
  const fd=(westEast?w:d)/2, front=westEast?d:w;
  const fx=x+sn*(fd+.04),fz=z+cs*(fd+.04);
  const opening=detail===0&&p.v>.31&&front>7.1&&h>3.3;
  const W=(u,o,v,ww,hh,dd,mat,col)=>b(mat,fx+u*cs+o*sn,y+v,fz-u*sn+o*cs,ww,hh,dd,col,0,dir);
  if(opening){
    const basement=3.15,depth=.86;
    b(facadeType,x,y+(h+basement)*.5,z,w,h-basement,d,p.shade);
    b(region==='shanghai'?'laneBrick':'plaster',x-sn*depth*.5,y+basement*.5,z-cs*depth*.5,w-(westEast?depth:0),basement,d-(westEast?0:depth),p.shade);
    for(const end of [-1,1])W(end*front*.46,-depth*.50,basement*.5,front*.08,basement,depth,'plaster','#bfb6a6');
  }else b(facadeType,x,y+h/2,z,w,h,d,p.shade);
  b('neutral',x,y+h+.12,z,w+.25,.25,d+.25,residential?'#77716a':'#929a98');
  if(detail>1)return;
  // A real scale upper-floor elevation on primary street facades. A modern
  // glass inlet spans three floors, never a single repeated pane per tower.
  const plateStories=region==='tokyo'&&facadeType!=='curtain'?2:3,plateH=3.04*plateStories;
  if(detail===0&&h>=plateH+3.28&&front>6.7){
    const plane=facadeType==='curtain'?'towerInset':'upperInset';
    const width=Math.min(front-.45,plateH*(plane==='towerInset'?1.11:1.25)),rowCount=Math.min(2,Math.floor((h-3.12)/plateH));
    for(let k=0;k<rowCount;k++)
      batch.put(plane,'wallCard',fx+sn*.048,y+3.10+plateH*(k+.5),fz+cs*.048,width,plateH-.04,1,'#d7d6d0',0,dir);
  }
  if(h>18){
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
  }else if(residential){
    // Long eaves and paired sloping roof planes; Seoul’s lanes use dark tile,
    // Shanghai’s brick rows use smaller weathered clay pitches.
    const rise=Math.min(w,d)*(region==='seoul'?.17:.24),cw=region==='seoul'?'#676e6b':'#958678';
    batch.put('roof',region==='seoul'?'hipRoof':'gableRoof',x,y+h+.14,z,w+1.25,rise,d+1.15,cw);
    b('roof',x,y+h+rise+.17,z,.21,.19,d*(region==='seoul'?.62:1)+.77,cw);
  }
  if(h>20&&p.v>.55){
    // A vertical fin rhythm complements the horizontal spandrel strips of curtain wall.
    const n=Math.round(w/3.3);
    for(let i=0;i<=n;i++){const xx=x-w*.48+i*w*.96/n;
      b('neutral',xx,y+h/2,z+d/2+.11,.11,h,.22,'#b1b4a9');
    }
  }
  if(detail===1)return;
  const awc=pick(c.sign,p.v);
  if(opening){
    const ww=Math.min(4.7,front*.44),hh=2.75,side=p.v>.67?1:-1,u=side*front*.18;
    const n=region==='tokyo'&&p.v>.61?1:0,g=region==='tokyo'?(n?'shopMarket':'shopOld'):region==='shanghai'?'shopStone':'shopHan';
    batch.put('streetInset'+n,g,fx+cs*u-sn*.40,y+.31+hh*.5,fz-sn*u-cs*.40,ww,hh,1,'#e2ded0',0,dir);
    for(const e of [-1,1])W(u+e*ww*.5,-.21,1.70,.15,2.91,.54,'timber','#a0927d');
    W(u,-.16,3.02,ww+.3,.18,.54,'timber','#857a69');
    W(u,-.12,.29,ww+.18,.145,.60,'concrete','#b4a99a');
    // Service door beside the display: distinct pale meter box, frame and pull.
    const service=-side*front*.26;W(service,-.48,1.52,1.09,2.29,.23,'timber','#998d7b');
    W(service,-.33,1.53,.91,2.10,.082,'neutral','#666d65');W(service+.30,-.258,1.45,.042,.20,.09,'metal','#9d9d92');
    if(!residential)batch.put('canvasAwning','canopy',fx+cs*u+sn*.48,y+3.23,fz-sn*u+cs*.48,.96,1,ww+.49,awc,0,dir-Math.PI*.5);
    batch.faceSign(fx+cs*u+sn*.11,y+3.72,fz-sn*u+cs*.11,Math.min(ww*.79,3.41),.57,face,sign);
  }else{
    W(0,.01,1.66,front*.67,2.7,.13,'neutral','#46524f');
    for(const m of [-1,0,1])W(m*front*.24,.12,1.66,.083,2.63,.12,'metal','#9a9c8f');
    const span=Math.min(front*.73,6.2);
    batch.put('canvasAwning','canopy',fx+sn*.46,y+3.28,fz+cs*.46,.95,1,span,awc,0,dir-Math.PI*.5);
    batch.faceSign(fx+sn*.12,y+3.87,fz+cs*.12,span*.8,.68,face,sign);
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
function drawTree(batch,region,c,x,z,scale,k){
  contact(batch,region,x,z,scale*5.75,scale*4.35);
  const y=elevation(region,x,z)+CURB,base=bits(59301,Math.floor(x),Math.floor(z),Math.floor(k)),rn=i=>noise(base,i,3);
  const trunk=region==='shanghai'?'#816e54':'#6a554b';
  const limb=(x0,y0,z0,x1,y1,z1,rad,col)=>{
    const ax=x1-x0,ay=y1-y0,az=z1-z0,len=Math.hypot(ax,ay,az);if(!len)return;
    const q=new T.Quaternion().setFromUnitVectors(up,new T.Vector3(ax/len,ay/len,az/len)),rot=new T.Euler().setFromQuaternion(q);
    batch.put('neutral','taper',x+(x0+x1)*scale/2,y+(y0+y1)*scale/2,z+(z0+z1)*scale/2,rad*scale,len*scale,rad*scale,col,rot.x,rot.y,rot.z);
  };
  const lean=(rn(2)-.5)*.38,leanZ=(rn(7)-.5)*.35;
  limb(0,0,0,lean,2.35,leanZ,.39,trunk);
  for(let j=0;j<(batch.economy?3:6);j++){
    const a=j*2.39996+rn(3)*3.6,rr=j===5?.62:1.08+.59*rn(j+9),dx=Math.cos(a)*rr,dz=Math.sin(a)*rr,cy=(j===5?4.72:3.45)+.57*rn(j+16);
    limb(lean,1.63+.12*j,leanZ,dx*.63,cy-.58,dz*.63,.18,trunk);limb(dx*.63,cy-.58,dz*.63,dx,cy+.07,dz,.105,trunk);
    for(let t=0;t<(batch.economy?2:3);t++){
      const phase=a+t*2.39996,ex=dx+.41*Math.cos(phase),ez=dz+.41*Math.sin(phase),sz=.78+.33*rn(j*6+t+30);
      const col=batch.useScannedFoliage?pick(['#e3e1b4','#cacc9a','#ece7bf','#d1d2ae'],rn(j*6+t+62)):pick(c.trees,rn(j*6+t+62));
      batch.put('leaves','spray',x+ex*scale,y+(cy+.17*t)*scale,z+ez*scale,sz*scale,sz*scale,sz*scale,col,.27*Math.sin(phase),phase,.24*Math.cos(phase));
    }
  }
}
const up=new T.Vector3(0,1,0);
const plazaTrees=[[9,12],[42,15],[10,35],[42,34],[14,43],[38,43]];
const shanghaiTrees=[[6.8,17],[44.9,25],[8,43],[44.8,38]],seoulTrees=[[7.1,10],[45,18],[7,37],[45.4,43]];
const streetTrees=[[6.4,16],[45.6,36]],groveInnerTrees=[[15,15],[26,15],[15,29],[26,29]];
function plantSites(kind,r){
  if(kind==='river'||kind==='court')return [];
  if(kind==='grove')return plazaTrees;
  if(kind!=='court')return streetTrees;
  return r==='shanghai'?shanghaiTrees:r==='seoul'?seoulTrees:plazaTrees;
}
function drawLamp(batch,r,x,z,direction=1){
  const y=elevation(r,x,z)+CURB;
  batch.put('neutral','box',x,y+2.82,z,.125,5.65,.125,'#5a6566');
  batch.put('neutral','box',x+direction*.48,y+5.62,z,1.10,.10,.13,'#707979');
  batch.put('neutral','box',x+direction*.91,y+5.59,z,.59,.08,.32,'#5b6462');
  batch.put('glow','box',x+direction*.91,y+5.54,z,.48,.03,.24,'#fce2ad');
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
function buildBlock(ctx,ix,iz,detail,lite=false,economy=false){
  const {region,c,seed,mats}=ctx,geo=economy?ctx.geoEco:lite?ctx.geoLite:ctx.geo, plan=planParcels(region,c,seed,ix,iz), group=new T.Group();
  const B=batchBuilder(group,geo,mats),ox=ix*BLOCK,oz=iz*BLOCK,h=(x,z)=>elevation(region,x,z),pave=(x,z)=>h(x,z)+CURB,detailNear=detail===0;
  B.useScannedFoliage=!!mats.leaves.userData.photoLeaf;B.economy=economy;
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
  }else{
    B.surface('sidewalk',ox+a,oz+a,ox+52-a,oz+52-a,pave,region==='seoul'?(plan.type==='court'?16:6):4);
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
    if(plan.type==='court'||plan.type==='grove'){
      if(plan.type==='court')group.userData.atlasPracticals=buildLanes(B,region,siteId(ix,iz),ox,oz,detail,elevation,CURB,contact,type=>!!geo['scan-'+type],lite,economy);
      if(plan.type==='grove') B.surface('grass',ox+9,oz+9,ox+43,oz+43,(x,z)=>pave(x,z)+.022,3);
      const trees=plantSites(plan.type,region);
      for(const [sx,sz] of trees){
        if(detail>1)continue;
        drawTree(B,region,c,ox+sx,oz+sz,.85+.27*noise(seed,ix+sx,iz+sz,3),bits(seed,ix+sx,iz+sz,4)%97);
      }
      if(plan.type==='grove')groveInnerTrees.forEach(([x,z],j)=>drawTree(B,region,c,ox+x,oz+z,1.12,j+ix));
      if(detailNear&&plan.type==='grove'){
        for(const sx of [12.5,39.5]){
          for(const sz of [20,32]){const x=ox+sx,z=oz+sz,yy=pave(x,z);contact(B,region,x,z,1.87,3.04);
            B.put('neutral','box',x,yy+.5,z,.48,.12,2.35,'#936f4e');
            B.put('neutral','box',x+(sx>26?.25:-.25),yy+.78,z,.09,.59,2.35,'#895f43');
            for(const end of [-.76,.76])B.put('neutral','box',x,yy+.24,z+end,.32,.48,.13,'#474b4b');
          }
        }
      }
    }else{
      plan.lots.forEach((p,k)=>drawBuilding(B,p,region,c,economy&&detail===1?2:detail,k));
      if(detail<2)for(const [sx,sz] of plantSites(plan.type,region))drawTree(B,region,c,ox+sx,oz+sz,.67+.18*noise(seed,ix,iz),ix+iz+sx);
    }
    if(region==='tokyo'&&mod(iz+1,6)===0)drawRail(B,region,ox,oz,detailNear);
  }
  if(detail<2){
    // Thin painted faces conform to the actual surface; boxes on changing road
    // grades would float at one end and disappear into the street at the other.
    const paint=(x,z,w,d)=>B.surface('paint',x-w/2,z-d/2,x+w/2,z+d/2,(xx,zz)=>pavementSample(region,c,xx,zz)+.008,2);
    for(let j=10;j<47;j+=8.4){
      if(plan.type!=='river'||isBridge(iz))paint(ox+j,oz,3.65,.12);
      paint(ox,oz+j,.12,3.65);
    }
    if(detailNear)for(let j=0;j<8;j++){
      const v=-3.6+j*.98;
      paint(ox+v,oz+6.65,.48,2.27);
      paint(ox+6.65,oz+v,2.27,.48);
    }
    drawLamp(B,region,ox+5.7,oz+8,-1);drawLamp(B,region,ox+46.4,oz+41.4,1);
  }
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
function makeLife(scene,region,c,seed,geo,mats,blocked){
  const max=520, group=new T.Group();group.name='atlas:street-life';scene.add(group);
  const mesh=new T.InstancedMesh(geo.box,mats.neutral,max);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
  mesh.receiveShadow=true;mesh.castShadow=false;group.add(mesh);
  const vehicle=createVehicleGeometries(T), cityLOD={
    tire:new T.CylinderGeometry(.495,.495,1,10),rim:new T.CylinderGeometry(.357,.357,1,8),
    head:new T.SphereGeometry(.5,7,5),limb:new T.CapsuleGeometry(.5,.52,1,5).scale(1,1/1.52,1)},
    coats={
    body:new T.MeshStandardMaterial({color:0xffffff,roughness:.30,metalness:.48}),
    cabin:new T.MeshStandardMaterial({color:0xffffff,roughness:.14,metalness:.42}),
    wheel:new T.MeshStandardMaterial({color:0xffffff,roughness:.96}),
    rim:new T.MeshStandardMaterial({color:0xffffff,roughness:.29,metalness:.83})};
  const crowdGeom={
    head:new T.SphereGeometry(.5,10,8),
    limb:new T.CapsuleGeometry(.5,.52,3,6).scale(1,1/1.52,1),
    // Shoulder/bust/waist/hem: an actual human clothing silhouette at street distance.
    torso:new T.LatheGeometry([[.38,-.50],[.44,-.38],[.405,-.04],[.51,.27],[.52,.39],[.36,.47],[.22,.50]].map(([x,y])=>new T.Vector2(x,y)),12)};
  const make=(g,mat,n,caster=false)=>{const o=new T.InstancedMesh(g,mat,n);o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    o.frustumCulled=false;o.castShadow=caster;o.receiveShadow=true;group.add(o);return o;};
  const body=make(vehicle.body,coats.body,40,true),cabin=make(vehicle.cabin,coats.cabin,40),roof=make(vehicle.roof,coats.body,40),
    wheels=make(vehicle.tire,coats.wheel,160),hubs=make(vehicle.rim,coats.rim,160),lamp=make(geo.box,mats.glow,125),
    skin=make(crowdGeom.head,mats.neutral,100),limb=make(crowdGeom.limb,mats.neutral,360),cloth=make(crowdGeom.torso,mats.neutral,120,true);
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
  const pending=[faceNear,hairNear,mesh,body,cabin,roof,wheels,hubs,lamp,skin,limb,cloth];for(const o of pending){o.count=0;o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(o.instanceMatrix.count*3),3);o.instanceColor.setUsage(T.DynamicDrawUsage);}
  const cached=new Map();function color(s){let col=cached.get(s);if(!col){col=new T.Color(s);cached.set(s,col);}return col;}
  function add(o,x,y,z,w,h,d,col,rx=0,ry=0,rz=0){
    const idx=o.count;if(idx>=o.instanceMatrix.count)return;o.setMatrixAt(idx,phasePose(x,y,z,w,h,d,rx,ry,rz));o.setColorAt(idx,color(col));o.count++;
  }
  // Plan walkers around architecture, rather than rotate them through a
  // freshly streamed wall or teleport away if the traveler comes close.
  const walks=new Map();
  function courtWalk(ix,iz,lane){
    const key=ix+','+iz+':'+lane;if(walks.has(key))return walks.get(key);
    let best=null;const threshold=5.4,ox=ix*52,oz=iz*52;
    const candidates=lane?[[true,7.1],[false,41.0],[true,32.1]]:
      [[true,34.8],[true,36.1],[true,31.7],[false,17.3]];
    for(const [alongX,fixed] of candidates){
      let start=NaN;
      for(let a=13;a<=39.5;a+=.5){
        const x=ox+(alongX?a:fixed),z=oz+(alongX?fixed:a);
        if(a<39.5&&!blocked(x,z,.37)){if(!Number.isFinite(start))start=a;continue;}
        if(Number.isFinite(start)&&a-start>threshold){
          const width=a-start-.93,span={alongX,fixed,start:start+.43,width};
          if(!best||width>best.width)best=span;
        }start=NaN;
      }if(best&&best.width>6.5)break;
    }
    if(!best)best={alongX:false,fixed:5.39,start:13,width:23};
    if(walks.size>40)walks.delete(walks.keys().next().value);walks.set(key,best);return best;
  }
  let lastLite;
  function frame(t,p,q){
    const lite=q==='low';
    if(lite!==lastLite){
      wheels.geometry=lite?cityLOD.tire:vehicle.tire;hubs.geometry=lite?cityLOD.rim:vehicle.rim;
      skin.geometry=lite?cityLOD.head:crowdGeom.head;limb.geometry=lite?cityLOD.limb:crowdGeom.limb;lastLite=lite;
    }
    for(const o of pending)o.count=0;
    const ix=Math.floor(p.x/BLOCK),iz=Math.floor(p.z/BLOCK);
    for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){
      const f=k=>noise(seed,i,j,k);
      // Active vehicle indices are derived from world position and elapsed travel;
      // the same vehicle remains on its lane when the camera crosses a parcel.
      for(let axis=0;axis<2;axis++){
      const east=axis===0,line=east?j:i;if(east&&!isBridge(j))continue;
      const sgn=(mod(line+(east?0:1),2)?1:-1),speed=4.1+noise(seed,line,axis,31)*1.65,
        spacing=77,travel=sgn*t*speed,which=Math.floor(((east?p.x:p.z)-travel)/spacing)+(east?i-ix:j-iz),
        lead=which*spacing+travel+noise(seed,line,axis,8)*24,
        along=lead-1.7*Math.sin(lead/BLOCK*2*Math.PI),
        side=(region==='tokyo'?1:-1)*sgn*2.06;
      const x=east?along:i*BLOCK+side,z=east?j*BLOCK-side:along;
      const y=elevation(region,x,z),ang=east?sgn*Math.PI/2:sgn===1?0:Math.PI;
      const carColor=pick(c.body,noise(seed,which,line,axis+33));
      if(!inChannel(c,x,z)&&(!lite||(x-p.x)**2+(z-p.z)**2<52**2)){
        const si=Math.sin(ang),co=Math.cos(ang),a=(o,lx,ly,lz,w,h,d,col,rx=0,rz=0)=>add(o,x+co*lx+si*lz,y+ly,z-si*lx+co*lz,w,h,d,col,rx,ang,rz);
        a(body,0,0,0,1,1,1,carColor);a(cabin,0,0,0,1,1,1,'#6e858b');a(roof,0,0,0,1,1,1,carColor);
        a(mesh,0,.476,2.005,.78,.105,.052,'#404749');a(mesh,0,.475,-2.026,.42,.14,.029,'#c1b7a4');
        for(const s of [-1,1]){
          a(mesh,s*.744,1.10,-.11,.049,.52,.077,'#3f4647');
          a(lamp,s*.574,.667,1.955,.46,.095,.066,'#e0d5b4');a(lamp,s*.645,.692,-1.979,.35,.11,.042,'#b75237');
          a(mesh,s*.94,.995,.64,.135,.085,.13,carColor);
          for(const ax of [-1.17,1.17]){
            a(wheels,s*.806,.317,ax,.63,.216,.63,'#3b3c39',0,Math.PI/2);
            a(hubs,s*.806,.317,ax,.63,.228,.63,'#c6c5bd',0,Math.PI/2);
          }
        }
      }
      }
      const court=siteId(i,j)>=0,n=q==='low'?1:2;
      for(let lane=0;lane<n;lane++){
        const route=court?courtWalk(i,j,lane):null;const a0=f(30+lane)*2*Math.PI,axis=route?route.alongX:f(33+lane)>.5;
        const along=(route?route.start:10)+(.5+.5*Math.sin(a0+t*(.061+f(42+lane)*.025)))*(route?route.width:32);
        const off=route?route.fixed:(f(36+lane)>.5?6.12:45.88);
        const xx=i*52+(axis?along:off),zz=j*52+(axis?off:along),yy=heightAt(region,c,xx,zz);
        if(inChannel(c,xx,zz)||lite&&(xx-p.x)**2+(zz-p.z)**2>40**2)continue;
        const dir=Math.cos(a0+t*(.061+f(42+lane)*.025))>=0?1:-1, facing=axis?dir*Math.PI/2:dir===1?0:Math.PI;
        const swing=Math.sin(t*(3.7+f(40+lane))+a0)*.21,si=Math.sin(facing),co=Math.cos(facing),shirt=pick(['#606a68','#706773','#62736e','#887463','#7d7a70','#788192'],f(37+lane));
        const b=(o,lx,ly,lz,w,h,d,col,rx=0)=>add(o,xx+co*lx+si*lz,yy+ly,zz-si*lx+co*lz,w,h,d,col,rx*co,facing,-rx*si);
        const pant=pick(['#5c5854','#48535c','#5b5d59','#786e5c'],f(6+lane)),tone=pick(['#c6a284','#bc9780','#aa876e','#dab99a'],f(15+lane));
        const near=portraitOK&&faceNear.count<(lite?1:4)&&(xx-p.x)**2+(zz-p.z)**2<(lite?6:14)**2;
        for(const s of [-1,1]){
          b(limb,s*.098,.626,s*swing*.165,.165,.438,.193,pant,s*swing*.8);
          b(limb,s*.103,.286,s*swing*.50,.129,.405,.149,pant,s*swing);
          b(limb,s*.104,.086,s*swing*.72+.051,.150,.129,.254,'#514f46');
        }
        b(cloth,0,1.11,0,.43,.61,.295,shirt);
        b(cloth,0,.878,0,.386,.104,.275,pant);
        b(cloth,0,1.395,0,.18,.069,.153,'#aea295');
        b(mesh,.024,1.125,.132,.013,.43,.012,'#9b998b');
        if(near){
          const m=facing+Math.PI,headY=yy+1.448;
          add(faceNear,xx,headY,zz,1.0,1.0,1.0,'#f1d2b6',0,m);
          add(hairNear,xx,headY,zz,1.0,1.0,1.0,'#74716a',0,m);
          for(const s of [-1,1]){
            b(skin,s*.0364,1.568,.0903,.034,.030,.034,'#ccc1b4');
            b(skin,s*.0364,1.568,.104,.018,.018,.010,'#3e342d');
          }
        }else{
          b(skin,0,1.535,0,.216,.277,.204,tone);b(skin,0,1.633,-.025,.220,.143,.211,'#51443a');
          b(skin,0,1.531,.103,.048,.077,.061,tone);
          for(const s of [-1,1])b(skin,s*.045,1.557,.093,.025,.010,.016,'#514239');
        }
        for(const s of [-1,1]){
          b(limb,s*.218,1.204,-s*swing*.13,.127,.318,.143,shirt,-s*swing*.58);
          b(limb,s*.233,1.008,-s*swing*.34,.098,.245,.119,shirt,-.15-s*swing*.64);
          b(skin,s*.235,.871,.016-s*swing*.50,.082,.136,.085,tone);
        }

      }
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
    for(const o of pending){o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true;}
  }
  return {update:frame,ready,setEconomy(on){group.visible=!on;},dispose(){dead=true;for(const o of pending)o.dispose();for(const g of [...nearGeo,...Object.values(vehicle),...Object.values(crowdGeom),...Object.values(cityLOD)])g.dispose();for(const m of [skinMat,groomMat,...Object.values(coats)])m.dispose();for(const t of nearMaps)t.dispose();group.removeFromParent();}};
}
function makeHorizon(region,c,seed,geo,scene,facade){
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
  const count=region==='shanghai'?69:region==='seoul'?32:47, silhouette=[];
  const bands=region==='shanghai'?[.11,1.40,3.87,5.23]:region==='seoul'?[.68,2.54,4.46]:[.24,2.31,4.84];
  for(let i=0;i<count;i++){
    const c0=i%bands.length, within=(noise(seed,i,22)-.5),a=bands[c0]+within*(region==='shanghai'?1.28:1.19);
    const rad=196+noise(seed,i,2)*70, x=Math.cos(a)*rad,z=Math.sin(a)*rad;
    const cluster=Math.exp(-within*within*13),r=noise(seed,i,7),
      h=(region==='shanghai'?13:region==='seoul'?8:10)+cluster*(region==='shanghai'?67:region==='tokyo'?44:32)*(.23+.77*r);
    const w=6.4+noise(seed,i,4)*13,d=6.9+noise(seed,i,5)*13,style=bits(seed,i,8)%5,angle=Math.floor(noise(seed,i,11)*4)*.14;
    const shade=pick(c.facades,noise(seed,i,44));
    const push=(xx,yy,zz,ww,hh,dd,col=shade)=>silhouette.push([xx,yy,zz,ww,hh,dd,col,angle]);
    push(x,h*.5-1,z,w,h,d);
    if(style===0){push(x+w*.14,h+2.4,z,w*.70,6.8,d*.79);push(x+w*.18,h+6.2,z,w*.38,2.9,d*.54);}
    if(style===1){push(x-w*.44,h*.4,z-d*.24,w*.48,h*.81,d*.82);push(x+w*.09,h+.52,z,w*.85,3.1,d*.84);}
    if(style===2){push(x+w*.22,h*.49,z+d*.53,w*.48,h*.96,d*.25);push(x,h+2.1,z+d*.12,w*.49,6.0,d*.6);}
    if(style===3){push(x-w*.44,h*.55,z,w*.21,h*1.10,d*.60);push(x+w*.30,h*.53,z,w*.16,h*1.07,d*.91);}
    if(style===4&&r>.43){push(x+w*.15,h*.68,z,w*.56,h*1.38,d*.68);push(x+w*.20,h*1.43,z,w*.13,7.3,d*.19);}
  }
  const towers=new T.InstancedMesh(geo.box,facade,silhouette.length);
  silhouette.forEach(([x,y,z,w,h,d,col,ang],i)=>{towers.setMatrixAt(i,phasePose(x,y,z,w,h,d,0,ang));towers.setColorAt(i,tint.set(col).multiplyScalar(.83));});
  group.add(towers);
  // Shanghai: a receding chain of faceted setback towers marks the fictional river bank.
  // Seoul: a slim observation spine breaks the lower ridge. Tokyo: a red/white broadcast
  // lattice is a finer skyline accent than adding another dense ring of office blocks.
  const silhouetteMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.57,metalness:.14});
  const extras=[];
  function skylineInstances(g,list){
    const o=new T.InstancedMesh(g,silhouetteMat,list.length);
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
  return {update(p,q){group.position.set(p.x-3*Math.sin(p.x/120),0,p.z-3*Math.sin(p.z/120));
    for(const r of ridgeLOD)r.o.geometry=q==='low'?r.low:r.g;
    const air=scene.parent?.fog?.color;if(air){const lum=air.r*.22+air.g*.70+air.b*.08;mountain.color.setScalar(.16+.84*Math.min(1,lum*2.0));}
  },dispose(){for(const r of ridgeLOD){r.low.dispose();r.g.dispose();}towers.dispose();for(const o of extras)o.dispose();silhouetteMat.dispose();mountain.dispose();group.removeFromParent();}};
}
export function createWorld(scene,materials,regionId,seedInput){
  const region=Object.hasOwn(REGIONS,regionId)?regionId:'tokyo',c=REGIONS[region],seed=seedOf(region+':'+String(seedInput??'meridian'));
  const group=new T.Group();group.name='atlas:district:'+region;scene.add(group);
  const foliage=foliageKit(region,seed,materials.assetKit);
  const ao=contactKit();
  const fronts=createFrontages(region,materials.assetKit);
  const geo={...laneGeometry(),decal:new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),spray:foliage.geometry,box:new T.BoxGeometry(1,1,1),taper:new T.CylinderGeometry(.44,.5,1,8,1),leaf:new T.IcosahedronGeometry(1,1)};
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
  const plant=new T.MeshStandardMaterial({color:0xffffff,roughness:.94});
  const ownGlow=new T.MeshStandardMaterial({color:0xe9d7b6,emissive:0xd5a66b,emissiveIntensity:.18});
  const facade=facadeMaterial(region,seed),curtain=facadeMaterial(region,seed^0xd138,false,true),brick=facadeMaterial(region,seed^0x4e31,true),sign=makeSigns(c,region);
  const mats={...materials, ...fronts.materials, laneBrick:materials.brick||materials.concrete,plaster:materials.plaster||materials.concrete,timber:materials.timber||materials.wood,ao,leaves:foliage.material,neutral,plant,glow:ownGlow,facade,brick,curtain,sign};
  const scanned=new Set();
  if(materials.assetKit?.prop)for(const type of ['planter','cabinet']){
    const prop=materials.assetKit.prop(type);if(!prop?.geometry||!prop.material)continue;
    const key='scan-'+type;geo[key]=prop.geometry;mats[key]=prop.material;scanned.add(key);
  }
  const landmarks=[],arts=[],landmarkColliders=[];
  const specs=landmarkSpecs(region);
  for(let i=0;i<Math.min(SITES.length,specs.length);i++){
    const [ix,iz]=SITES[i],x=ix*BLOCK+26,z=iz*BLOCK+26,y=heightAt(region,c,x,z);
    const art=createLandmark(region,i,materials);art.group.position.set(x,y,z);group.add(art.group);arts.push(art);
    for(const rect of art.colliders)landmarkColliders.push({x:x+rect.x,z:z+rect.z,w:rect.w,d:rect.d});
    // The journal stamp is in the public forecourt, not inside a landmark collider.
    landmarks.push({...specs[i],x,y:heightAt(region,c,x,z+12.8),z:z+12.8});
  }
  // A visitor enters a lane, not a square aligned to a temple's symmetry
  // axis. Each genuine reset view begins at a different edge and bearing.
  const arrival=region==='tokyo'?[24.45,44.9,.18]:region==='shanghai'?[27.65,45.27,-.19]:[24.15,44.8,.24];
  const spawn={x:arrival[0],z:arrival[1],yaw:arrival[2],y:heightAt(region,c,arrival[0],arrival[1])};
  const life=makeLife(group,region,c,seed,geo,mats,collides),horizon=makeHorizon(region,c,seed,geo,group,facade);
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
  let queue=[],lastX=NaN,lastZ=NaN,lastQ='',time=0,lifeTime=0,dead=false,economyRequested=false,economyActive=false;
  function schedule(ix,iz,q){
    const radius=q==='ultra'?3:q==='high'||q==='medium'?2:1,desired=new Map(),jobs=[];
    for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
      const n=Math.max(Math.abs(dx),Math.abs(dz)),x=ix+dx,z=iz+dz,id=key(x,z);
      const detail=n===0?0:n===1?(q==='low'?1:0):n===2&&q==='ultra'?1:2;
      const lite=q==='low',economy=lite&&economyRequested;desired.set(id,detail);const prior=resident.get(id);if(prior?.detail!==detail||prior.lite!==lite||prior.economy!==economy)jobs.push({id,x,z,detail,lite,economy,d:dx*dx+dz*dz,forward:dz});
    }
    for(const [id,b] of resident)if(!desired.has(id)){releaseBlock(b.group);resident.delete(id);}
    for(const id of plans.keys())if(!desired.has(id))plans.delete(id);
    jobs.sort((a,b)=>a.d-b.d||a.forward-b.forward);queue=jobs;lastX=ix;lastZ=iz;lastQ=q;
  }
  function pump(max){
    while(max--&&queue.length){
      const j=queue.shift(),old=resident.get(j.id);if(old)releaseBlock(old.group);
      const g=buildBlock(ctx,j.x,j.z,j.detail,j.lite,j.economy);resident.set(j.id,{detail:j.detail,lite:j.lite,economy:j.economy,group:g});group.add(g);
    }
  }
  function update(pos=spawn,quality='medium',dt=1/60){
    if(dead)return;const x=Number.isFinite(pos.x)?pos.x:spawn.x,z=Number.isFinite(pos.z)?pos.z:spawn.z,ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK);
    const nextEconomy=quality==='low'&&economyRequested,economyChanged=nextEconomy!==economyActive;
    economyActive=nextEconomy;
    if(economyChanged){life.setEconomy(economyActive);for(const a of arts)a.setEconomy?.(economyActive);}
    if(ix!==lastX||iz!==lastZ||quality!==lastQ||economyChanged)schedule(ix,iz,quality);pump(1);
    time+=clamp(Number.isFinite(dt)?dt:0,0,.12);horizon.update(pos,quality);under.position.x=x;under.position.z=z;
    lifeTime+=clamp(dt||0,0,.12);if(!economyActive&&(economyChanged||lifeTime>=1/(quality==='low'?20:30)||time===0)){life.update(time,pos,quality);lifeTime=0;}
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
    const base=nearStreet(x)||nearStreet(z)?pavementSample(region,c,x,z):heightAt(region,c,x,z),ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK),sid=siteId(ix,iz);
    if(sid<0)return base;
    const xx=local(x),zz=local(z);
    let lift=0;
    if(Math.abs(xx-26)<12&&Math.abs(zz-26)<12)lift=Math.max(lift,arts[sid]?.floorHeight?.(xx-26,zz-26)||0);
    return base+lift;
  }
  function blockObstacles(ix,iz,kind){
    const rect=[],ox=ix*BLOCK,oz=iz*BLOCK;
    for(const [x,z] of plantSites(kind,region))rect.push({x:ox+x,z:oz+z,w:.36,d:.36});
    if(kind==='grove')for(const [x,z] of groveInnerTrees)rect.push({x:ox+x,z:oz+z,w:.42,d:.42});
    if(kind==='grove')for(const sx of [12.5,39.5])for(const sz of [20,32])rect.push({x:ox+sx,z:oz+sz,w:.58,d:2.35});
    if(kind==='court')rect.push(...laneObstacles(region,siteId(ix,iz),ox,oz),...fittingObstacles(region,ox,oz));
    if(kind!=='river'){rect.push({x:ox+5.7,z:oz+8,w:.25,d:.25},{x:ox+46.4,z:oz+41.4,w:.25,d:.25});}
    if(region==='tokyo'&&mod(iz+1,6)===0)for(const s of [10,36])for(const q of [-2.8,4.5])rect.push({x:ox+s,z:oz+q,w:1,d:1.17});
    return rect;
  }
  function collides(x,z,r=.32){
    if(!Number.isFinite(x)||!Number.isFinite(z))return true;r=clamp(Number.isFinite(r)?r:.32,0,3);
    if(inChannel(c,x,z)||inChannel(c,x+r,z)||inChannel(c,x-r,z)||inChannel(c,x,z+r)||inChannel(c,x,z-r))return true;
    const circleHits=(o)=>{const dx=Math.max(0,Math.abs(x-o.x)-o.w/2),dz=Math.max(0,Math.abs(z-o.z)-o.d/2);return dx*dx+dz*dz<(r||.0001)**2;};
    if(landmarkColliders.some(circleHits))return true;
    const ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK),id=key(ix,iz);
    let plan=plans.get(id);if(!plan){plan=planParcels(region,c,seed,ix,iz);if(plans.size>64)plans.delete(plans.keys().next().value);plan.obstacles=blockObstacles(ix,iz,plan.type);plans.set(id,plan);}
    return plan.lots.some(circleHits)||plan.obstacles.some(circleHits);
  }
  function dispose(){
    if(dead)return;dead=true;queue.length=0;for(const b of resident.values())releaseBlock(b.group);resident.clear();plans.clear();
    life.dispose();horizon.dispose();for(const a of arts)a.dispose();under.geometry.dispose();
    for(const [k,g] of Object.entries(geo))if(!scanned.has(k))g.dispose();for(const g of [...Object.values(liteShapes),...Object.values(economyShapes)])g.dispose();facade.userData.release();curtain.userData.release();brick.userData.release();sign?.userData.release();
    fronts.dispose();neutral.dispose();ao.userData.release();plant.dispose();foliage.material.userData.release();ownGlow.dispose();group.removeFromParent();
  }
  schedule(0,0,'medium');pump(3);life.update(0,spawn,'medium');horizon.update(spawn);
  return {spawn,landmarks,update,setEconomy(enabled){if(!dead)economyRequested=!!enabled;},collides,groundHeight:surfaceHeight,get ready(){return Promise.all([sign?.userData.ready,fronts.ready,materials.assetKit?.ready,life.ready]);},stats:()=>({region,seed,loadedChunks:resident.size,pendingChunks:queue.length,activeChunks:resident.size,elapsed:time,economyActive}),dispose};
}
