// Meridian Atlas • deterministic city generator. Distances are metres; +Y is up.
// Roads constrain parcels; parcel grammar determines architecture. Camera travel changes
// residency, not the seeded layout. Graphics/landmark kits own their shared resources.
import * as T from '../../js/vendor/three-r160.1.mjs';
import {landmarkSpecs, createLandmark} from './art.mjs';

const BLOCK = 52, HALF_ROAD = 4.55, CURB = .16;
const SITES = [[0,0],[1,-1],[-1,-2]];
const REGIONS = {
  tokyo:{tiles:5, river:6, period:15, trees:['#906271','#cc91a5','#dca9b5','#935b79'], facades:['#e4dcc8','#a9bfc3','#e3cfc2','#b8bcae'], body:['#ebdfb4','#aa2237','#306672','#f3ccb1'], labels:['写真室','喫茶','書店','花屋','珈琲','文具'], sub:['CAMERA','KISSA','BOOKS','FLOWERS','COFFEE','PAPER'], sign:['#384b50','#954933','#2f5e61','#aa6375','#7d5d43','#5b6277']},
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
    const relief=(xx,zz)=>2.8*Math.sin(zz/80)+1.32*Math.sin((xx+zz*.37)/75);
    const ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK),v=relief(x,z);
    if(siteId(ix,iz)<0)return v;
    const cx=ix*BLOCK+26,cz=iz*BLOCK+26,d=Math.max(Math.abs(x-cx),Math.abs(z-cz));
    const a=clamp((d-21.5)/4.42,0,1),t=a*a*(3-2*a);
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
  const residential=region==='seoul'?mod(ix+iz,5)===2:region==='shanghai'?mod(ix-iz,4)===1:mod(ix+iz,4)===3;
  if(f(0)<.12 && Math.abs(ix)+Math.abs(iz)>1)return {type:'grove',lots};
  // Two parallel rows open onto a central service lane; subdivided widths leave alleys.
  const n=region==='tokyo'?3:2+(f(2)>.62?1:0), westEast=f(1)>.5;
  const edges=[7.9];for(let i=1;i<n;i++)edges.push(7.9+((BLOCK-15.8)/n)*i+(f(10+i)-.5)*2.6);edges.push(BLOCK-7.9);
  for(let row=0;row<2;row++)for(let i=0;i<n;i++){
    const k=40+row*19+i*5, long=edges[i+1]-edges[i]-1.2-f(k)*1.3;
    const deep=11+f(k+1)*3.5, a=(edges[i]+edges[i+1])*.5, b=row===0?8+deep/2:BLOCK-8-deep/2;
    const range=(region==='shanghai'?20:region==='tokyo'?11:14);
    const skyline=mod(ix-iz,7)===3&&f(k+4)>.25;
    const floors=residential?2+Math.floor(f(k+2)*2):3+Math.floor(f(k+2)*range*(skyline?1:.57));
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
function makeSigns(c){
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
  const m=new T.MeshStandardMaterial({map:t,emissive:0xffeed4,emissiveMap:t,emissiveIntensity:.24,roughness:.74});
  m.userData.release=()=>{t.dispose();m.dispose();};return m;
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
  function faceSign(x,y,z,w,h,dir,id){
    const a=dir*Math.PI/2,dx=Math.cos(a)*w/2,dz=-Math.sin(a)*w/2,verts=signs.v.length/3;
    signs.v.push(x-dx,y-h/2,z-dz,x+dx,y-h/2,z+dz,x+dx,y+h/2,z+dz,x-dx,y+h/2,z-dz);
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
      mesh.computeBoundingSphere();mesh.castShadow=['facade','curtain','brick','concrete','timber','plant','neutral'].includes(mat);mesh.receiveShadow=true;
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
  b(facadeType,x,y+h/2,z,w,h,d,p.shade);
  b('neutral',x,y+h+.12,z,w+.25,.25,d+.25,residential?'#77716a':'#929a98');
  if(detail>1)return;
  const dir=face*Math.PI*.5,sn=Math.sin(dir),cs=Math.cos(dir);
  const fd=(westEast?w:d)/2, front=westEast?d:w;
  const fx=x+sn*(fd+.04),fz=z+cs*(fd+.04);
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
    const a=region==='seoul'?.27:.36,w2=(w+1)*.5;
    for(const s of [-1,1])b('neutral',x+s*w2*.49,y+h+w2*.12,z,w2*1.06,.27,d+1.1,region==='seoul'?'#4a5056':'#76584b',0,0,-a*s);
    b('neutral',x,y+h+w2*.25+.08,z,.21,.25,d+1.25,'#625c55');
  }
  if(h>20&&p.v>.55){
    // A vertical fin rhythm complements the horizontal spandrel strips of curtain wall.
    const n=Math.round(w/3.3);
    for(let i=0;i<=n;i++){const xx=x-w*.48+i*w*.96/n;
      b('neutral',xx,y+h/2,z+d/2+.11,.11,h,.22,'#b1b4a9');
    }
  }
  if(detail===1)return;
  // Recessed shopfront, anodized mullions, fascia, awning and a separate printed sign.
  b('neutral',fx,y+1.72,fz,front*.76,2.9,.14,'#334047',0,dir);
  for(const s of [-1,0,1])b('neutral',fx+cs*front*.31*s+sn*.11,y+1.68,fz-sn*front*.31*s+cs*.11,.09,2.8,.13,'#bcc0b8',0,dir);
  const awc=pick(c.sign,p.v);
  b('neutral',fx+sn*.68,y+3.42,fz+cs*.68,front*.83,.16,1.45,awc,.07*cs,dir,-.07*sn);
  b('neutral',fx+sn*1.35,y+3.26,fz+cs*1.35,front*.83,.22,.14,awc,0,dir);
  batch.faceSign(fx+sn*.14,y+4.44,fz+cs*.14,Math.min(front*.62,5.7),1.25,face,sign);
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
function foliageKit(region,seed){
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
  const material=new T.MeshStandardMaterial({color:0xffffff,map:tex,alphaTest:.39,roughness:.94,side:T.DoubleSide});material.userData.release=()=>{tex.dispose();material.dispose();};
  return {geometry,material};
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
  for(let j=0;j<6;j++){
    const a=j*2.39996+rn(3)*3.6,rr=j===5?.62:1.08+.59*rn(j+9),dx=Math.cos(a)*rr,dz=Math.sin(a)*rr,cy=(j===5?4.72:3.45)+.57*rn(j+16);
    limb(lean,1.63+.12*j,leanZ,dx*.63,cy-.58,dz*.63,.18,trunk);limb(dx*.63,cy-.58,dz*.63,dx,cy+.07,dz,.105,trunk);
    for(let t=0;t<3;t++){
      const phase=a+t*2.39996,ex=dx+.41*Math.cos(phase),ez=dz+.41*Math.sin(phase),sz=.78+.33*rn(j*6+t+30);
      const col=pick(c.trees,rn(j*6+t+62));
      batch.put('leaves','spray',x+ex*scale,y+(cy+.17*t)*scale,z+ez*scale,sz*scale,sz*scale,sz*scale,col,.27*Math.sin(phase),phase,.24*Math.cos(phase));
    }
  }
}
const up=new T.Vector3(0,1,0);
const plazaTrees=[[9,12],[42,15],[10,35],[42,34],[14,43],[38,43]];
const shanghaiTrees=[[6.8,17],[44.9,25],[8,43],[44.8,38]],seoulTrees=[[7.1,10],[45,18],[7,37],[45.4,43]];
const streetTrees=[[6.4,16],[45.6,36]],groveInnerTrees=[[15,15],[26,15],[15,29],[26,29]];
function plantSites(kind,r){
  if(kind==='river')return [];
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
function courtDetail(b,r,ox,oz,detail){
  const h=(x,z)=>elevation(r,x,z)+CURB,stone=r==='tokyo'?'#787a71':r==='shanghai'?'#9d7b65':'#848993';
  const slab=(x,z,w,d,color,y=.025,ht=.045)=>b.put('neutral','box',ox+x,h(ox+x,oz+z)+y,oz+z,w,ht,d,color);
  // A mineral-clad approach, inset rills and planting islands ground the forecourt.
  for(const s of [-1,1]){
    const xx=26+s*5.5;
    for(let t=0;t<7;t++){const z=36+t*1.46;slab(xx,z,.36,1.41,stone,.055,.09);}
    for(const t of [9.0,42.8]){
      const x=26+s*10.4,z=t;
      slab(x,z,8.4,3.58,'#635f52',.09,.19);slab(x,z,8.0,3.18,'#605b46',.18,.1);
      for(let j=0;j<8;j++){
        const q=x-3.2+j*.9,zz=z+Math.sin(j*2.4)*.49;
        b.put('plant','leaf',ox+q,h(ox+q,oz+zz)+.32,oz+zz,.45,.21+.05*Math.sin(j),.44,r==='shanghai'?'#546950':r==='seoul'?'#627755':'#677450',0,j,0);
        if(detail===0)b.put('leaves','spray',ox+q,h(ox+q,oz+zz)+.56,oz+zz,.73,.43,.77,r==='tokyo'?'#be8c95':'#91a16f',.1,j*.61,.3);
      }
    }
    if(detail===0)for(const z of [37.1,44.4]){
      const x=26+s*4.6,y=h(ox+x,oz+z);contact(b,r,ox+x,oz+z,1.37,1.27);
      b.put('neutral','box',ox+x,y+.115,oz+z,.62,.23,.62,stone);
      b.put('neutral','box',ox+x,y+.56,oz+z,.24,.78,.24,'#524e48');
      b.put('glow','box',ox+x,y+1.03,oz+z,.35,.24,.35,'#fce5b2');
      b.put('neutral','box',ox+x,y+1.205,oz+z,.49,.09,.49,'#595a56');
    }
  }
  // Each forecourt is a different neighborhood edge, not the same plaza recolored.
  // Reserved landmark occupies x,z=14..38; these flanks stay outside its footprint.
  for(const sign of [-1,1]){
    const sx=26+sign*16, inward=-sign;
    if(r==='shanghai'){
      // Brick lane wings, recessed doorways and sandstone gate shoulders.
      for(const z of [14.5,28,38.8]){
        const x=ox+sx,zz=oz+z,yy=h(x,zz),len=z===38.8?5.0:7.8;
        b.put('neutral','box',x,yy+.87,zz,.76,1.74,len,'#8f5949');
        b.put('neutral','box',x,yy+1.78,zz,.9,.14,len+.12,'#a88e74');
        b.put('neutral','box',x,yy+.25,zz,.84,.5,len+.08,'#796f64');
        if(detail===0)for(let j=0;j<5;j++){
          b.put('neutral','box',x+inward*.39,yy+.58+j*.24,zz,.04,.028,len-.05,'#bb8b71');
        }
        for(const end of [-1,1]){
          const ez=zz+end*len*.48;
          b.put('neutral','box',x,yy+1.04,ez,1.10,2.08,.82,'#b1a18b');
          b.put('neutral','box',x,yy+2.14,ez,1.24,.19,.96,'#a89782');
        }
      }
      if(detail!==2){const x=ox+sx,zz=oz+22,yy=h(x,zz);
        b.put('neutral','box',x,yy+2.66,zz,.98,.28,4.17,'#766657');
        for(const end of [-1,1])b.put('neutral','box',x,yy+1.34,zz+end*1.85,.58,2.68,.48,'#9e8c73');
        b.put('glow','taper',x+inward*.74,yy+1.98,zz, .58,.79,.58,'#c84f33');
      }
    }else if(r==='seoul'){
      // Stepped volcanic-stone retaining courses, inset greenery, and staggered
      // garden rooms follow the hillside rather than forming a mirrored boulevard.
      for(let j=0;j<3;j++){
        const z=11+j*10+(sign>0?3:0),x=ox+sx+inward*(j%2)*1.05,zz=oz+z,yy=h(x,zz),height=.59+.22*j;
        b.put('neutral','box',x,yy+height/2,zz,3.3,height,7.7,'#646d66');
        b.put('neutral','box',x,yy+height+.07,zz,3.55,.14,7.83,'#95978b');
        b.put('neutral','box',x,yy+height+.16,zz,2.97,.10,7.32,'#667252');
        if(detail<2)for(let t=0;t<5;t++){
          const f=(t%2?1:-1)*.48,z0=zz-2.65+t*1.29;
          b.put('neutral','leaf',x+f,yy+height+.26,z0,.44,.34+.13*(t%2),.73,'#7d8577',.1,t,.18);
          b.put('leaves','spray',x-f,yy+height+.37,z0,.59,.53,.71,'#819164',0,t,.27);
        }
      }
    }else if(detail===0){
      // Temple-edge information pole and illuminated paper-colored notice board,
      // kept outside the ceremonial gate so the red silhouette stays unobstructed.
      const xx=ox+26+sign*12.6,zz=oz+(sign<0?34.6:22.8),yy=h(xx,zz);
      for(const d of [-.59,.59])b.put('neutral','box',xx+d,yy+.94,zz,.12,1.88,.14,'#534538');
      b.put('neutral','box',xx,yy+1.62,zz,1.54,.77,.18,'#634e3c');
      b.faceSign(xx,yy+1.62,zz+.10,1.35,.62,0,sign>0?2:0);
      b.put('neutral','box',xx,yy+2.08,zz,1.85,.13,.55,'#484744');
    }
  }
  if(detail===0){
    if(r==='tokyo')for(let k=0;k<10;k++)for(let j=0;j<3;j++){
      const zz=35.4+k*1.1,xx=23.96+j*2.04,stoneTone=['#989a8e','#a8a99a','#92968c','#a2a498'][(k*7+j*5)%4];
      slab(xx,zz,2.016,1.065,stoneTone,.019,.034);
    }
    if(r==='shanghai')for(let row=0;row<10;row++)for(let col=0;col<5;col++){
      slab(23.2+col*1.35+(row%2)*.48,35.7+row*.99,1.33,.96,(row*9+col*5)%3?'#a58e78':'#968575',.033,.057);
    }
    if(r==='seoul')for(let row=0;row<9;row++)for(let col=0;col<3;col++){
      slab(23.65+col*2.32,35.9+row*1.16,2.27,1.08,(row+col)%3?'#989791':'#b0ada2',.034,.061);
    }
  }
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
function buildBlock(ctx,ix,iz,detail){
  const {region,c,seed,geo,mats}=ctx, plan=planParcels(region,c,seed,ix,iz), group=new T.Group();
  const B=batchBuilder(group,geo,mats),ox=ix*BLOCK,oz=iz*BLOCK,h=(x,z)=>elevation(region,x,z),pave=(x,z)=>h(x,z)+CURB,detailNear=detail===0;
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
    B.surface('sidewalk',ox+a,oz+a,ox+52-a,oz+52-a,pave,4);
    // Express curb faces in one instanced draw, avoiding cracks between adjacent meshes.
    for(const [x,z,w,d] of [[ox+a,zz,.15,52-2*a],[ox+52-a,zz,.15,52-2*a],[xx,oz+a,52-2*a,.15],[xx,oz+52-a,52-2*a,.15]]){
      B.put('neutral','box',x,h(x,z)+.066,z,w,.145,d,'#a79f8e');
    }
    if(plan.type==='court'||plan.type==='grove'){
      if(plan.type==='court')courtDetail(B,region,ox,oz,detail);
      if(plan.type==='grove') B.surface('grass',ox+9,oz+9,ox+43,oz+43,(x,z)=>pave(x,z)+.022,3);
      const trees=plantSites(plan.type,region);
      for(const [sx,sz] of trees){
        if(detail>1)continue;
        drawTree(B,region,c,ox+sx,oz+sz,.85+.27*noise(seed,ix+sx,iz+sz,3),bits(seed,ix+sx,iz+sz,4)%97);
      }
      if(plan.type==='grove')groveInnerTrees.forEach(([x,z],j)=>drawTree(B,region,c,ox+x,oz+z,1.12,j+ix));
      if(detailNear){
        for(const sx of [12.5,39.5]){
          for(const sz of [20,32]){const x=ox+sx,z=oz+sz,yy=pave(x,z);contact(B,region,x,z,1.87,3.04);
            B.put('neutral','box',x,yy+.5,z,.48,.12,2.35,'#936f4e');
            B.put('neutral','box',x+(sx>26?.25:-.25),yy+.78,z,.09,.59,2.35,'#895f43');
            for(const end of [-.76,.76])B.put('neutral','box',x,yy+.24,z+end,.32,.48,.13,'#474b4b');
          }
        }
      }
    }else{
      plan.lots.forEach((p,k)=>drawBuilding(B,p,region,c,detail,k));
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
function makeLife(scene,region,c,seed,geo,mats){
  const max=520, group=new T.Group();group.name='atlas:street-life';scene.add(group);
  const mesh=new T.InstancedMesh(geo.box,mats.neutral,max);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
  mesh.receiveShadow=true;mesh.castShadow=false;group.add(mesh);
  const wheels=new T.InstancedMesh(geo.taper,mats.neutral,160);wheels.instanceMatrix.setUsage(T.DynamicDrawUsage);
  wheels.frustumCulled=false;group.add(wheels);const lamp=new T.InstancedMesh(geo.box,mats.glow,70);lamp.frustumCulled=false;group.add(lamp);
  const pending=[mesh,wheels,lamp];for(const o of pending){o.count=0;o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(o.instanceMatrix.count*3),3);o.instanceColor.setUsage(T.DynamicDrawUsage);}
  const cached=new Map();function color(s){let col=cached.get(s);if(!col){col=new T.Color(s);cached.set(s,col);}return col;}
  function add(o,x,y,z,w,h,d,col,rx=0,ry=0,rz=0){
    const idx=o.count;if(idx>=o.instanceMatrix.count)return;o.setMatrixAt(idx,phasePose(x,y,z,w,h,d,rx,ry,rz));o.setColorAt(idx,color(col));o.count++;
  }
  function frame(t,p,q){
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
      if(!inChannel(c,x,z)){
        const si=Math.sin(ang),co=Math.cos(ang),a=(o,lx,ly,lz,w,h,d,col,rx=0,rz=0)=>add(o,x+co*lx+si*lz,y+ly,z-si*lx+co*lz,w,h,d,col,rx,ang,rz);
        a(mesh,0,.58,0,1.60,.57,3.67,carColor);a(mesh,0,.79,.13,1.51,.22,3.15,carColor);
        a(mesh,0,1.07,-.12,1.35,.53,1.98,'#51636a');a(mesh,0,1.37,-.12,1.39,.1,1.83,carColor);
        a(mesh,0,.47,1.85,1.38,.11,.08,'#737a7b');a(mesh,0,.46,-1.86,1.39,.11,.08,'#747577');
        for(const s of [-1,1]){
          a(mesh,s*.697,1.09,-.1,.068,.50,.1,carColor);
          a(lamp,s*.555,.66,1.84,.38,.13,.04,'#ffeecc');a(lamp,s*.56,.68,-1.85,.3,.11,.04,'#e85744');
          for(const ax of [-1.12,1.13]){
            // Wheels are horizontal-axle solids; hubs are part of the silhouette at distance.
            a(wheels,s*.784,.33,ax,.55,.17,.55,'#34393a',0,Math.PI/2);
          }
        }
      }
      }
      const n=q==='low'?1:2;
      for(let lane=0;lane<n;lane++){
        const a0=f(30+lane)*2*Math.PI,axis=f(33+lane)>.5;
        const along=10+(.5+.5*Math.sin(a0+t*(.061+f(42+lane)*.025)))*32;
        const off=f(36+lane)>.5?6.12:45.88;
        const xx=i*52+(axis?along:off),zz=j*52+(axis?off:along),yy=heightAt(region,c,xx,zz);
        if(inChannel(c,xx,zz))continue;
        const dir=Math.cos(a0+t*(.061+f(42+lane)*.025))>=0?1:-1, facing=axis?dir*Math.PI/2:dir===1?0:Math.PI;
        const swing=Math.sin(t*(3.7+f(40+lane))+a0)*.21,si=Math.sin(facing),co=Math.cos(facing),shirt=pick(c.sign,f(37+lane));
        const b=(lx,ly,lz,w,h,d,col,rx=0)=>add(mesh,xx+co*lx+si*lz,yy+ly,zz-si*lx+co*lz,w,h,d,col,rx*co,facing,-rx*si);
        for(const s of [-1,1]){b(s*.091,.41,s*swing*.35,.115,.69,.14,'#444951',s*swing);b(s*.092,.1,s*swing*.68+.045,.142,.14,.21,'#3c3d3c');}
        b(0,1.06,0,.36,.58,.225,shirt);b(0,1.56,0,.205,.245,.197,'#b28767');b(0,1.69,-.013,.225,.113,.217,'#3e3533');
        for(const s of [-1,1])b(s*.225,1.02,-s*swing*.26,.105,.47,.14,shirt,-s*swing);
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
  return {update:frame,dispose(){for(const o of pending)o.dispose();group.removeFromParent();}};
}
function makeHorizon(region,c,seed,geo,scene,facade){
  const group=new T.Group();group.name='atlas:distant-geography';scene.add(group);
  const mountain=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
  const ridgeRanges=region==='seoul'?[225,285]:region==='tokyo'?[275]:[];
  for(let k=0;k<ridgeRanges.length;k++){
    const radius=ridgeRanges[k],verts=[],colors=[],idx=[],steps=144;
    for(let i=0;i<=steps;i++){
      const a=2*Math.PI*i/steps;
      const wave=Math.max(0,.34+.29*Math.cos(a*3+1.1+k)+.22*Math.sin(a*5.0+1.7*k)+.16*Math.sin(a*11+.8)+.08*Math.sin(a*22));
      const lift=(region==='seoul'?74:46)*(k?.8:1)*wave+5;
      for(const [r,y,col] of [[radius-31,-4,'#6a725d'],[radius-16,lift*.43,'#7a816b'],[radius,lift,'#91a18c']]){
        verts.push(Math.sin(a)*r,y,Math.cos(a)*r);tint.set(col).multiplyScalar(1+.08*Math.sin(9*a+k));colors.push(tint.r,tint.g,tint.b);
      }
      if(i<steps)for(let l=0;l<2;l++){const n=i*3+l;idx.push(n,n+1,n+3,n+3,n+1,n+4);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
    group.add(new T.Mesh(g,mountain));
  }
  // The silhouette is always beyond the high-detail resident ring. Shaped crowns and
  // a broad density gradient preserve an identifiable city horizon without extra textures.
  const count=region==='shanghai'?82:region==='seoul'?49:68;
  const mat=facade;
  const towers=new T.InstancedMesh(geo.box,mat,count*2);
  for(let i=0;i<count;i++){
    const a=(i+noise(seed,i,22,1)*.65)*2*Math.PI/count,rad=196+noise(seed,i,2)*55;
    const x=Math.cos(a)*rad,z=Math.sin(a)*rad,dense=.5+.5*Math.cos(a*2.0+.9),
      h=(region==='shanghai'?20:region==='seoul'?8:10)+dense*(region==='shanghai'?66:region==='tokyo'?51:29)*noise(seed,i,7);
    const w=7+noise(seed,i,4)*12,d=7+noise(seed,i,5)*11;
    towers.setMatrixAt(2*i,phasePose(x,h/2-1,z,w,h,d));towers.setMatrixAt(2*i+1,phasePose(x,h+2.0,z,w*.67,6,d*.66));
    tint.set(pick(c.facades,noise(seed,i,44))).multiplyScalar(.85);towers.setColorAt(2*i,tint);towers.setColorAt(2*i+1,tint);
  }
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
  return {update(p){group.position.set(p.x-3*Math.sin(p.x/120),0,p.z-3*Math.sin(p.z/120));},dispose(){group.traverse(o=>{if(o.geometry&&!o.isInstancedMesh)o.geometry.dispose();});towers.dispose();for(const o of extras)o.dispose();silhouetteMat.dispose();mountain.dispose();group.removeFromParent();}};
}
export function createWorld(scene,materials,regionId,seedInput){
  const region=Object.hasOwn(REGIONS,regionId)?regionId:'tokyo',c=REGIONS[region],seed=seedOf(region+':'+String(seedInput??'meridian'));
  const group=new T.Group();group.name='atlas:district:'+region;scene.add(group);
  const foliage=foliageKit(region,seed);
  const ao=contactKit();
  const geo={decal:new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),spray:foliage.geometry,box:new T.BoxGeometry(1,1,1),taper:new T.CylinderGeometry(.44,.5,1,8,1),leaf:new T.IcosahedronGeometry(1,1)};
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
  const ownGlow=new T.MeshStandardMaterial({color:0xffedc9,emissive:0xe0ad79,emissiveIntensity:.36});
  const facade=facadeMaterial(region,seed),curtain=facadeMaterial(region,seed^0xd138,false,true),brick=facadeMaterial(region,seed^0x4e31,true),sign=makeSigns(c);
  const mats={...materials,ao,leaves:foliage.material,neutral,plant,glow:ownGlow,facade,brick,curtain,sign};
  const landmarks=[],arts=[],landmarkColliders=[];
  const specs=landmarkSpecs(region);
  for(let i=0;i<Math.min(SITES.length,specs.length);i++){
    const [ix,iz]=SITES[i],x=ix*BLOCK+26,z=iz*BLOCK+26,y=heightAt(region,c,x,z);
    const art=createLandmark(region,i,materials);art.group.position.set(x,y,z);group.add(art.group);arts.push(art);
    for(const rect of art.colliders)landmarkColliders.push({x:x+rect.x,z:z+rect.z,w:rect.w,d:rect.d});
    // The journal stamp is in the public forecourt, not inside a landmark collider.
    landmarks.push({...specs[i],x,y:heightAt(region,c,x,z+12.8),z:z+12.8});
  }
  const spawn={x:26,y:heightAt(region,c,26,46.2),z:46.2};
  const life=makeLife(group,region,c,seed,geo,mats),horizon=makeHorizon(region,c,seed,geo,group,facade);
  const under=new T.Mesh(new T.PlaneGeometry(1600,1600),materials.road);under.rotation.x=-Math.PI/2;under.position.y=-4.9;group.add(under);
  const resident=new Map(), plans=new Map(),ctx={region,c,seed,geo,mats};
  const key=(x,z)=>x+','+z;
  let queue=[],lastX=NaN,lastZ=NaN,lastQ='',time=0,lifeTime=0,dead=false;
  function schedule(ix,iz,q){
    const radius=q==='ultra'?3:q==='high'||q==='medium'?2:1,desired=new Map(),jobs=[];
    for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
      const n=Math.max(Math.abs(dx),Math.abs(dz)),x=ix+dx,z=iz+dz,id=key(x,z);
      const detail=n===0?0:n===1?(q==='low'?1:0):n===2&&q==='ultra'?1:2;
      desired.set(id,detail);if(resident.get(id)?.detail!==detail)jobs.push({id,x,z,detail,d:dx*dx+dz*dz,forward:dz});
    }
    for(const [id,b] of resident)if(!desired.has(id)){releaseBlock(b.group);resident.delete(id);}
    for(const id of plans.keys())if(!desired.has(id))plans.delete(id);
    jobs.sort((a,b)=>a.d-b.d||a.forward-b.forward);queue=jobs;lastX=ix;lastZ=iz;lastQ=q;
  }
  function pump(max){
    while(max--&&queue.length){
      const j=queue.shift(),old=resident.get(j.id);if(old)releaseBlock(old.group);
      const g=buildBlock(ctx,j.x,j.z,j.detail);resident.set(j.id,{detail:j.detail,group:g});group.add(g);
    }
  }
  function update(pos=spawn,quality='medium',dt=1/60){
    if(dead)return;const x=Number.isFinite(pos.x)?pos.x:spawn.x,z=Number.isFinite(pos.z)?pos.z:spawn.z,ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK);
    if(ix!==lastX||iz!==lastZ||quality!==lastQ)schedule(ix,iz,quality);pump(1);
    time+=clamp(Number.isFinite(dt)?dt:0,0,.12);horizon.update(pos);under.position.x=x;under.position.z=z;
    lifeTime+=clamp(dt||0,0,.12);if(lifeTime>=1/(quality==='low'?20:30)||time===0){life.update(time,pos,quality);lifeTime=0;}
    for(let i=0;i<arts.length;i++){
      const [bx,bz]=SITES[i];arts[i].group.visible=Math.max(Math.abs(ix-bx),Math.abs(iz-bz))<4;
    }
  }
  function surfaceHeight(x,z){
    const base=nearStreet(x)||nearStreet(z)?pavementSample(region,c,x,z):heightAt(region,c,x,z),ix=Math.floor(x/BLOCK),iz=Math.floor(z/BLOCK),sid=siteId(ix,iz);
    if(sid<0)return base;
    const xx=local(x),zz=local(z);
    let lift=0;
    if(zz>35.1&&zz<46.52&&xx>22.25&&xx<29.80){
      const edge=Math.min((zz-35.1)*5,(46.52-zz)*5,(xx-22.25)*5,(29.8-xx)*5,1);
      lift=(region==='tokyo'?.036:region==='shanghai'?.062:.065)*Math.max(0,edge);
    }
    if(Math.abs(xx-26)<12&&Math.abs(zz-26)<12)lift=Math.max(lift,arts[sid]?.floorHeight?.(xx-26,zz-26)||0);
    return base+lift;
  }
  function blockObstacles(ix,iz,kind){
    const rect=[],ox=ix*BLOCK,oz=iz*BLOCK;
    for(const [x,z] of plantSites(kind,region))rect.push({x:ox+x,z:oz+z,w:.36,d:.36});
    if(kind==='grove')for(const [x,z] of groveInnerTrees)rect.push({x:ox+x,z:oz+z,w:.42,d:.42});
    if(kind==='court'||kind==='grove'){
      for(const sx of [12.5,39.5])for(const sz of [20,32])rect.push({x:ox+sx,z:oz+sz,w:.58,d:2.35});
      if(kind==='court')for(const s of [-1,1]){
        for(const z of [9,42.8])rect.push({x:ox+26+s*10.4,z:oz+z,w:8.4,d:3.58});
        for(const z of [37.1,44.4])rect.push({x:ox+26+s*4.6,z:oz+z,w:.54,d:.54});
        if(region==='shanghai')for(const z of [14.5,28,38.8])rect.push({x:ox+26+s*16,z:oz+z,w:1.04,d:z===38.8?5:7.8});
        if(region==='seoul')for(let j=0;j<3;j++)rect.push({x:ox+26+s*16-s*(j%2)*1.05,z:oz+11+j*10+(s>0?3:0),w:3.53,d:7.82});
      }
    }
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
    for(const g of Object.values(geo))g.dispose();facade.userData.release();curtain.userData.release();brick.userData.release();sign?.userData.release();
    neutral.dispose();ao.userData.release();plant.dispose();foliage.material.userData.release();ownGlow.dispose();group.removeFromParent();
  }
  schedule(0,0,'medium');pump(3);life.update(0,spawn,'medium');horizon.update(spawn);
  return {spawn,landmarks,update,collides,groundHeight:surfaceHeight,stats:()=>({region,seed,loadedChunks:resident.size,pendingChunks:queue.length,activeChunks:resident.size,elapsed:time}),dispose};
}
