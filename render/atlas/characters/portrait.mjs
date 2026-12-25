/** A small fitted crop of CC0 MakeHuman anatomy and three CC0 hair grooms;
 * see SOURCES.md. No rig generator, general body mesh or remote dependency. */
import * as T from '../../../js/vendor/three-r160.1.mjs';

const source=name=>new URL(name,import.meta.url).href;
// Keep only immutable source bytes in a tiny fixed-inventory cache. GPU objects
// are per-traveler and released when they leave, even during a slow load.
const downloads=new Map();
function sourceBytes(name){
  if(!downloads.has(name))downloads.set(name,fetch(source(name)).then(r=>{
    if(!r.ok)throw Error('Atlas mesh '+r.status);return r.arrayBuffer();
  }).catch(e=>{downloads.delete(name);throw e;}));
  return downloads.get(name);
}
function geometry(bytes) {
  const v=new DataView(bytes),count=v.getUint32(0,true),n=v.getUint32(4,true);
  if(!count||count>65535||bytes.byteLength!==8+count*13+n*2)throw Error('Invalid traveler mesh');
  let k=8;const pos=new Float32Array(count*3), normal=new Int8Array(bytes.slice(8+count*6,8+count*9)),uv=new Uint16Array(count*2),ix=new Uint16Array(n);
  for(let i=0;i<pos.length;i++,k+=2)pos[i]=v.getInt16(k,true)/30000;
  k+=count*3;for(let i=0;i<uv.length;i++,k+=2)uv[i]=v.getUint16(k,true);
  for(let i=0;i<n;i++,k+=2)ix[i]=v.getUint16(k,true);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
  g.setAttribute('uv',new T.BufferAttribute(uv,2,true));g.setIndex(new T.BufferAttribute(ix,1));g.computeBoundingSphere();return g;
}
/** Return an independently owned fitted geometry, sharing only immutable
 * downloads with the avatar. Caller owns disposal and its materials. */
export async function loadPortraitGeometry(name){
  if(!['face','bob01','bob02','long01','short03','braid01','ponytail01','brows','lashes','hand'].includes(name))throw Error('Unknown portrait mesh');
  return geometry(await sourceBytes(name+'.mesh'));
}
/** Sparse, quantized relative morph displacement. Separate streams preserve
 * the exact fitted asset indices, including split UV vertices at seams. */
function morphs(bytes,g,limit=4){
  const q=new DataView(bytes),n=q.getUint32(0,true),vertices=q.getUint32(4,true);
  if(n>limit||vertices!==g.attributes.position.count)throw Error('Traveler morph mismatch');
  let p=8;const result=[];
  for(let k=0;k<n;k++){
    const count=q.getUint32(p,true);p+=4;const arr=new Float32Array(vertices*3);
    if(p+count*8>bytes.byteLength)throw Error('Truncated traveler morph');
    for(let i=0;i<count;i++,p+=8){const idx=q.getUint16(p,true)*3;if(idx>=arr.length)throw Error('Traveler morph index');
      for(let c=0;c<3;c++)arr[idx+c]=q.getInt16(p+2+c*2,true)/100000;
    }result.push(new T.Float32BufferAttribute(arr,3));
  }g.morphAttributes.position=result;g.morphTargetsRelative=true;return g;
}
function skinMicrosurface(){
  const w=128,a=new Uint8Array(w*w*4);let seed=0x153421;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const h=new Float32Array(w*w);for(let i=0;i<h.length;i++)h[i]=rand();
  for(let y=0;y<w;y++)for(let x=0;x<w;x++){
    const i=y*w+x,j=i*4;
    const pore=(h[i]>.86),broad=.45+.16*Math.sin(x*.17+y*.35)+.14*Math.sin(y*.23-x*.12);
    a[j]=Math.round(118+(pore?-18:h[i]*15));a[j+1]=Math.round(202+broad*22+(pore?11:0));a[j+2]=128;a[j+3]=255;
  }
  const t=new T.DataTexture(a,w,w);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(8,8);t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
function eyeSurface(){
  const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d');
  x.fillStyle='#d1beb3';x.fillRect(0,0,256,128);
  // Front-facing UVs are at U=.25 (+Z); fitted eyeballs are rotated to face -Z instead.
  const cx=64,cy=64,rx=16,ry=16;x.save();x.translate(cx,cy);x.scale(rx,ry);
  const g=x.createRadialGradient(0,0,.02,0,0,1);g.addColorStop(0,'#251b19');g.addColorStop(.48,'#4d342a');g.addColorStop(.72,'#70513c');g.addColorStop(.95,'#3c302b');g.addColorStop(1,'#302523');x.fillStyle=g;x.beginPath();x.arc(0,0,1,0,Math.PI*2);x.fill();
  for(let i=0;i<84;i++){const a=i*2.399;x.strokeStyle=i%3?'#a87f4c44':'#2b211b77';x.lineWidth=.024;x.beginPath();x.moveTo(Math.cos(a)*.36,Math.sin(a)*.36);x.lineTo(Math.cos(a+.045)*.92,Math.sin(a+.045)*.90);x.stroke();}
  x.fillStyle='#1d191b';x.beginPath();x.arc(0,0,.42,0,Math.PI*2);x.fill();x.restore();
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
// Hair cards supply the volume. A small, independently shaded layer of
// tapered flyaway filaments breaks the outer silhouette and specular streaks.
// Every root is sampled from an opaque point on the fitted groom texture.
function groomFilaments(groom,tex,tint,style){
  if(!tex.image)return null;
  const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
  let data;try{ctx.drawImage(tex.image,0,0,128,128);data=ctx.getImageData(0,0,128,128).data;}catch{return null;}
  const pos=groom.attributes.position,uv=groom.attributes.uv,p=[],ix=[],col=[],color=new T.Color(),origin=new T.Vector3(),normal=new T.Vector3(),flow=new T.Vector3(),across=new T.Vector3(),point=new T.Vector3();
  let seed=style.split('').reduce((a,c)=>Math.imul(a,131)+c.charCodeAt(0),491),random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),count=0,attempt=0;
  while(count<126&&attempt++<pos.count*2){
    const i=Math.floor(random()*pos.count);origin.fromBufferAttribute(pos,i);
    if(origin.y<.075||origin.y>.277||origin.z<-.045&&Math.abs(origin.x)<.056)continue;
    const x=T.MathUtils.clamp(Math.floor(uv.getX(i)*127),0,127),y=T.MathUtils.clamp(Math.floor((1-uv.getY(i))*127),0,127),k=(y*128+x)*4;
    if(data[k+3]<225)continue;
    normal.set(origin.x*1.2,(origin.y-.144)*.79,origin.z-.015).normalize();
    flow.set(origin.x*.38,-1,.19);flow.addScaledVector(normal,-flow.dot(normal)).normalize();
    if(flow.lengthSq()<.01)continue;
    across.crossVectors(flow,normal).normalize();const width=.0008+random()*.00082,len=.027+random()*.057,lift=.0014+random()*.009,drift=(random()-.5)*.008;
    color.setRGB(data[k]/255,data[k+1]/255,data[k+2]/255,T.SRGBColorSpace).multiply(tint).multiplyScalar(.86+random()*.34);
    const base=p.length/3;
    for(let j=0;j<=7;j++){const t=j/7,head=(.001+lift*t*t),bend=.45*Math.sin(t*Math.PI)*lift,rad=width*(.72+.28*Math.sin(Math.PI*t))*(1-t*.88);
      point.copy(origin).addScaledVector(flow,t*len).addScaledVector(normal,head+bend).addScaledVector(across,drift*t*t);
      for(const side of [-1,1]){p.push(point.x+side*across.x*rad,point.y+side*across.y*rad,point.z+side*across.z*rad);col.push(color.r,color.g,color.b);}
      if(j<7){const a=base+j*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}
    }count++;
  }
  if(!p.length)return null;
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(p,3));geom.setAttribute('color',new T.Float32BufferAttribute(col,3));geom.setIndex(ix);geom.computeVertexNormals();return geom;
}
export function dressPortrait({rig,hip,chest,head,faceFallback,arms,legs,coatFallback,shoeFallback,region,look,skin,thread}){
  let disposed=false;const materials=[],maps=[],extras=[],eyes=[],lids=[],loose=[],hands=[],bootFittings=[];const loader=new T.TextureLoader();
  const style=look==='heritage'?'braid01':look==='street'?({tokyo:'short03',shanghai:'bob01',seoul:'bob02'})[region]:({tokyo:'ponytail01',shanghai:'bob02',seoul:'long01'})[region];
  const state={face:false,coat:false},skeletons=[];
  const group=new T.Group();head.add(group);group.name='Fitted portrait and groom';
  const material=(Cls,opt)=>{const m=new Cls(opt);materials.push(m);return m;};
  function add(node,g,m,name){const o=new T.Mesh(g,m);o.name=name;o.castShadow=true;o.receiveShadow=true;node.add(o);return o;}
  async function texture(name,data=false){
    const t=await loader.loadAsync(source(name));if(disposed){t.dispose();throw Error('Traveler released');}
    t.colorSpace=data?T.NoColorSpace:T.SRGBColorSpace;t.anisotropy=4;maps.push(t);return t;
  }
  const handTask=Promise.all([sourceBytes('hand.mesh'),sourceBytes('hand.morph')]).then(([bytes,hb])=>{
    if(disposed)return;const m=material(T.MeshStandardMaterial,{color:region==='shanghai'?'#bf9078':'#c99880',roughness:.6});
    const g=morphs(hb,geometry(bytes),2);
    for(let i=0;i<arms.length;i++){const a=arms[i],o=add(a.hand,i===0?g:g.clone(),m,'Anatomical hand');
      o.scale.x=a.side;o.rotation.y=a.side*.12;o.scale.multiplyScalar(.9);o.updateMorphTargets();hands.push(o);a.palmMesh.visible=false;}
  });
  const faceTask=Promise.all([sourceBytes('face.mesh'),texture('face.webp'),sourceBytes('face.morph'),sourceBytes(style+'.mesh'),texture(style+'.webp')]).then(([fb,tex,delta,hb,strands])=>{
    if(disposed)return;
    const skinTint=look==='heritage'?0xf7ece8:region==='seoul'?0xfff0ed:0xf8efed;
    const surface=skinMicrosurface();maps.push(surface);
    const skinMat=material(T.MeshPhysicalMaterial,{color:skinTint,map:tex,roughness:.68,roughnessMap:surface,bumpMap:surface,bumpScale:.00021,clearcoat:.08,clearcoatRoughness:.54,specularIntensity:.52,sheen:.10,sheenColor:0xd5b399,sheenRoughness:.95,metalness:0});
    const fg=morphs(delta,geometry(fb)),fp=fg.attributes.position;
    // Subtle original jaw and cheek shape. Keep eyelid and mouth loops
    // from the licensed scalp so the fitted morphs and eye sockets align.
    for(let j=0;j<fp.count;j++){const x=fp.getX(j),y=fp.getY(j),z=fp.getZ(j),jaw=(1-T.MathUtils.smoothstep(y,.037,.078)) * T.MathUtils.smoothstep(y,-.017,.02),cheek=T.MathUtils.smoothstep(y,.068,.094)*(1-T.MathUtils.smoothstep(y,.112,.145))*(1-T.MathUtils.smoothstep(z,-.047,-.010));
      fp.setXYZ(j,x*(1-.044*jaw+.021*cheek),y,z-.0022*cheek);}
    const faceMesh=add(group,fg,skinMat,'Fitted face, ears and neck');faceMesh.updateMorphTargets();lids.push(faceMesh);
    group.userData.expression='Independent blink, mouth corners, breathing and brow';

    const hairTint=style==='bob02'?0xf3eee8:look==='street'?0xd5c6bf:region==='shanghai'?0xd8c5b8:0xc5beb9;
    const hairMat=material(T.MeshPhysicalMaterial,{color:hairTint,map:strands,alphaTest:.29,alphaToCoverage:true,side:T.DoubleSide,roughness:.66,specularIntensity:.43,clearcoat:.065,clearcoatRoughness:.69,sheen:.10,sheenColor:0x9b7b63,sheenRoughness:.81});
    const hg=geometry(hb);
    if(look==='street'){
      // A hat compresses hair above its turned-up band. Fit the active copy,
      // not the shared source groom used by bare-headed walkers.
      const pos=hg.attributes.position;
      for(let i=0;i<pos.count;i++){
        let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        const t=T.MathUtils.smoothstep(y,.132,.165),h=Math.max(-1,Math.min(1,(y-.177)/.114));
        const r=Math.sqrt(Math.max(.028,1-h*h)),e=Math.hypot((x-.002)/(.119*r),(z-.003)/(.130*r)),k=1+t*(Math.min(1,.95/Math.max(e,.0001))-1);
        x=.002+(x-.002)*k;z=.003+(z-.003)*k;
        const fringe=(1-T.MathUtils.smoothstep(z,-.12,-.048))*(1-T.MathUtils.smoothstep(y,.126,.166))*T.MathUtils.smoothstep(x,-.031,.034);
        pos.setXYZ(i,x+.015*fringe,y-.007*t+.016*fringe,z+.005*fringe);
      }hg.deleteAttribute('normal');hg.computeVertexNormals();hg.computeBoundingSphere();
    }
    const groom=add(group,hg,hairMat,'Strand groom · '+style);groom.castShadow=true;
    if(look!=='street'){const filaments=groomFilaments(hg,strands,hairMat.color,style);
      if(filaments){const mat=material(T.MeshPhysicalMaterial,{vertexColors:true,roughness:.65,specularIntensity:.38,sheen:.1,sheenColor:0x806c60,side:T.DoubleSide});const strandsMesh=add(group,filaments,mat,'Tapered flyaway strands');strandsMesh.castShadow=false;}}

    // Root silhouette stays fitted to the skull. Two sparse relative targets
    // carry the length of the pony/braid a few centimeters during a stride.
    if(['ponytail01','braid01','long01'].includes(style)){const pos=hg.attributes.position,side=new Float32Array(pos.count*3),lift=new Float32Array(pos.count*3);
      for(let i=0;i<pos.count;i++){const y=pos.getY(i),z=pos.getZ(i),w=(1-T.MathUtils.smoothstep(y,-.19,.148))*T.MathUtils.smoothstep(z,-.010,.082),k=i*3;
        side[k]=w*.035;side[k+1]=w*.003*(z*3);lift[k+1]=w*.021;lift[k+2]=w*.050;}
      hg.morphAttributes.position=[new T.Float32BufferAttribute(side,3),new T.Float32BufferAttribute(lift,3)];hg.morphTargetsRelative=true;groom.updateMorphTargets();loose.push(groom);}
    const mt=eyeSurface();maps.push(mt);
    const em=material(T.MeshPhysicalMaterial,{map:mt,roughness:.26,clearcoat:.55,clearcoatRoughness:.18,metalness:0});
    for(const s of [-1,1]){
      const e=add(group,new T.SphereGeometry(1,20,14),em,'Eye');e.position.set(.03642*s,.12050,-.09033);e.scale.set(.0177,.0165,.0180);e.rotation.y=Math.PI;eyes.push(e);
    }
    faceFallback.visible=false;state.face=true;
    // Headwear is separate from the fallback face, so all nine outfits retain
    // their identifying silhouette when the detailed anatomy is installed.
    for(const o of extras)o.visible=true;
  });
  // Packed low-cost linear-blend skinning on the existing animation joints.
  // Bind in rig-local rest space, not in the current animated posture or spawn.
  const coatTask=Promise.all([sourceBytes('fieldcoat.mesh'),sourceBytes('fieldcoat.weights'),texture('fieldcoat.webp'),texture('fieldcoat-normal.webp',true)]).then(([gb,wb,tx,norm])=>{
    if(disposed)return;const g=geometry(gb),n=g.attributes.position.count;
    if(wb.byteLength!==n*8)throw Error('Invalid traveler weights');
    const bindIndices=new Uint8Array(wb,0,4*n),bindWeights=new Uint8Array(wb,4*n,4*n);
    const cols=new Float32Array(n*3),armInfluence=new Float32Array(n),legInfluence=new Float32Array(n),tone=new T.Color(),coatColor=new T.Color(0xffffff);
    const legTone=new T.Color(look==='heritage'?0x9b9690:look==='signature'?0xc0c9d6:0xd9d8ce);
    const armTone=new T.Color(look==='heritage'?({tokyo:0xd0b7a0,shanghai:0xc7d4c3,seoul:0xc3cddd})[region]:0xdce0e5);
    for(let i=0;i<n;i++){
      const pos=g.attributes.position,y=pos.getY(i)+.850;pos.setY(i,y);
      let leg=0,arm=0;for(let k=0;k<4;k++){const bone=bindIndices[i*4+k],w=bindWeights[i*4+k]/255;if([2,3,6,7].includes(bone))leg+=w;else if([4,5,8,9].includes(bone))arm+=w;}
      armInfluence[i]=arm;legInfluence[i]=leg;
      if(look!=='street'&&y<.31){const x=pos.getX(i),ctr=Math.sign(x)*.089;
        const tuck=.39+.61*T.MathUtils.smoothstep(y,.105,.31);pos.setX(i,ctr+(x-ctr)*tuck);pos.setZ(i,pos.getZ(i)*tuck);}
      if(look==='heritage'&&arm>.36){
        const x=pos.getX(i),side=Math.sign(x),center=side*(.185+.015*T.MathUtils.smoothstep(1.336-y,0,.25));
        const cuff=T.MathUtils.smoothstep(1.275-y,0,.39)*arm,scale=1+(region==='shanghai'?.62:region==='seoul'?.52:.34)*cuff;
        pos.setX(i,center+(x-center)*scale);pos.setZ(i,pos.getZ(i)*scale);
      }
      if(look==='signature'||look==='street'){
        const waist=T.MathUtils.smoothstep(y,.76,.90)*(1-T.MathUtils.smoothstep(y,1.04,1.22))*(1-arm);
        const shoulder=T.MathUtils.smoothstep(y,1.17,1.37)*(1-arm)*.7;
        const tailored=look==='signature'?1:.54,x=pos.getX(i),z=pos.getZ(i);
        const side=Math.sign(x),center=side*(.185+.015*T.MathUtils.smoothstep(1.336-y,0,.25));
        pos.setX(i,x*(1-tailored*(.094*waist+.035*shoulder))+arm*tailored*.073*(center-x));
        pos.setZ(i,z*(1-tailored*(.055*waist+.070*arm)));
      }
      tone.copy(coatColor).lerp(legTone,leg*.74).lerp(armTone,arm*.55);tone.toArray(cols,i*3);
    }
    g.setAttribute('color',new T.BufferAttribute(cols,3));
    g.deleteAttribute('normal');g.computeVertexNormals();

    if(look!=='street'){const kept=[],ix=g.index.array,pos=g.attributes.position;
      for(let j=0;j<ix.length;j+=3){
        const a=ix[j],b=ix[j+1],c=ix[j+2],maxY=Math.max(pos.getY(a),pos.getY(b),pos.getY(c));
        if(maxY<.077)continue;
        if(look==='heritage'){
          // An outer wrap robe hides the jacket fronts and inner collar.
          // Preserve fitted sleeves / trousers, remove the covered tactical
          // pocket shell instead of letting two fabrics fight for visibility.
          const meanArm=(armInfluence[a]+armInfluence[b]+armInfluence[c])/3,meanLeg=(legInfluence[a]+legInfluence[b]+legInfluence[c])/3,
            minY=Math.min(pos.getY(a),pos.getY(b),pos.getY(c)),maxX=Math.max(Math.abs(pos.getX(a)),Math.abs(pos.getX(b)),Math.abs(pos.getX(c)));
          if(minY>.776&&meanLeg<.36&&meanArm<.41&&(maxX<.226||meanArm<.23))continue;
        }kept.push(a,b,c);
      }g.setIndex(kept);}
    g.setAttribute('skinIndex',new T.Uint8BufferAttribute(new Uint8Array(wb,0,4*n),4));
    g.setAttribute('skinWeight',new T.Uint8BufferAttribute(new Uint8Array(wb,4*n,4*n),4,true));
    const bx=[hip,chest],bind=[[0,.88,0],[0,.945,0]];
    for(let i=0;i<2;i++){const side=legs[i].side;
      bx.push(legs[i].thigh,legs[i].shin,arms[i].arm,arms[i].elbow);
      bind.push([side*.089,.850,0],[side*.089,.445,0],[side*.185,1.336,0],[side*.200,1.092,0]);}
    const inv=bind.map(([x,y,z])=>new T.Matrix4().makeTranslation(-x,-y,-z));
    const skeleton=new T.Skeleton(bx,inv);skeletons.push(skeleton);
    const tint=({tokyo:{signature:0xaec5ef,street:0xc6d1e0,heritage:0xbac7bd},shanghai:{signature:0xbbd2bf,street:0xb4c8dc,heritage:0xc6d6ce},seoul:{signature:0xdec0ca,street:0xb8d4d0,heritage:0xbcccdc}})[region][look];
    const m=material(T.MeshStandardMaterial,{color:tint,map:tx,vertexColors:true,normalMap:norm,normalScale:new T.Vector2(.72,.72),roughness:.85,metalness:0,side:T.DoubleSide});
    const coat=new T.SkinnedMesh(g,m);coat.name='Tailor-fitted travel layers';coat.castShadow=true;coat.receiveShadow=true;coat.frustumCulled=false;
    rig.add(coat);coat.bind(skeleton,new T.Matrix4());for(const o of coatFallback)o.visible=false;state.coat=true;
  });
  const shoe=look==='street'?'street-shoe':'riding-boot';
  const shoeTask=Promise.all([sourceBytes(shoe+'.mesh'),texture(shoe+'.webp')]).then(([buf,tx])=>{
    if(disposed)return;const m=material(T.MeshStandardMaterial,{color:0xc9b9ac,map:tx,roughness:look==='street'?.77:.52});
    const g=geometry(buf);
    if(shoe==='street-shoe'){
      // The original CC0 sneaker includes a tall opaque sock. The field
      // trousers already cover the calf, so crop/tuck the hidden sock rise
      // to keep it from emerging as a large rectangular patch at the ankle.
      const p=g.attributes.position,ix=g.index.array,kept=[];
      for(let j=0;j<ix.length;j+=3){
        const a=ix[j],b=ix[j+1],c=ix[j+2];
        if(Math.min(p.getY(a),p.getY(b),p.getY(c))<.061)kept.push(a,b,c);
      }g.setIndex(kept);
      for(let j=0;j<p.count;j++){
        const x=p.getX(j),y=p.getY(j),z=p.getZ(j),t=T.MathUtils.smoothstep(y,.023,.064);
        p.setXYZ(j,x*(1-.38*t),Math.min(y,.063),.018+(z-.018)*(1-.34*t));
      }g.deleteAttribute('normal');g.computeVertexNormals();g.computeBoundingSphere();
    }
    for(let i=0;i<legs.length;i++){
      const side=legs[i].side,o=add(legs[i].shoe,i===0?g:g.clone(),m,'Fitted footwear');o.scale.x=-side;shoeFallback[i].visible=false;
      if(shoe==='riding-boot'){
        const geom=o.geometry,attr=geom.attributes.position,n=attr.count,rest=attr.array.slice(),normal=new Float32Array(n*3),weights=new Float32Array(n);
        const no=geom.attributes.normal;
        for(let j=0;j<n;j++){normal[j*3]=no.getX(j);normal[j*3+1]=no.getY(j);normal[j*3+2]=no.getZ(j);weights[j]=T.MathUtils.smoothstep(rest[j*3+1],.031,.132);}
        geom.setAttribute('normal',new T.BufferAttribute(normal.slice(),3).setUsage(T.DynamicDrawUsage));attr.setUsage(T.DynamicDrawUsage);
        bootFittings.push({o,geom,attr,rest,normal,weights,mirror:-side,shoe:legs[i].shoe});
      }
    }
  });
  const browsTask=faceTask.then(async()=>{
    if(disposed)return;
    for(const name of ['brows','lashes']){const [b,t,delta]=await Promise.all([sourceBytes(name+'.mesh'),texture(name+'.webp'),sourceBytes(name+'.morph')]);if(disposed)return;
      const m=material(T.MeshStandardMaterial,{color:name==='brows'?0xf0d7c4:0xc7b2a6,map:t,alphaTest:name==='brows'?.29:.47,alphaToCoverage:true,side:T.DoubleSide,roughness:.94});const o=add(group,morphs(delta,geometry(b)),m,name);o.castShadow=false;o.updateMorphTargets();lids.push(o);}
  });
  const bootQ=new T.Quaternion(),bootV=new T.Vector3(),bootN=new T.Vector3();
  function flexBoots(){
    for(const f of bootFittings){
      bootQ.copy(f.shoe.quaternion).invert();const norm=f.geom.attributes.normal;
      for(let j=0;j<f.weights.length;j++){
        const w=f.weights[j],k=j*3;if(w<.0001)continue;
        bootV.set(f.rest[k]*f.mirror,f.rest[k+1],f.rest[k+2]).applyQuaternion(bootQ);
        f.attr.setXYZ(j,T.MathUtils.lerp(f.rest[k],bootV.x*f.mirror,w),T.MathUtils.lerp(f.rest[k+1],bootV.y,w),T.MathUtils.lerp(f.rest[k+2],bootV.z,w));
        bootN.set(f.normal[k]*f.mirror,f.normal[k+1],f.normal[k+2]).applyQuaternion(bootQ);
        bootN.set(T.MathUtils.lerp(f.normal[k],bootN.x*f.mirror,w),T.MathUtils.lerp(f.normal[k+1],bootN.y,w),T.MathUtils.lerp(f.normal[k+2],bootN.z,w)).normalize();
        norm.setXYZ(j,bootN.x,bootN.y,bootN.z);
      }f.attr.needsUpdate=true;norm.needsUpdate=true;
    }
  }
  return {state,ready:Promise.allSettled([handTask,faceTask,coatTask,shoeTask,browsTask]),headwear(o){extras.push(o);},
    update(t,moving,running=0,turn=0,grounded=true){
      flexBoots();
      for(const mesh of loose){mesh.morphTargetInfluences[0]=(.15+moving*.65)*Math.sin(t*(2.1+moving*4.6)-.37)+Math.max(-.3,Math.min(.3,turn*.065));mesh.morphTargetInfluences[1]=moving*(.65+.20*Math.sin(t*5.2));}
      // Two natural blink envelopes and an occasional shorter second blink,
      // separate from eyebrow and jaw action. No scaling of the eyeball.
      const clock=t+.72*Math.sin(t*.29),phase=((clock%4.68)+4.68)%4.68;
      const close=(x)=>x>=0&&x<.22?x<.083?x/.083:1-(x-.083)/.137:0;
      const b=Math.max(close(phase),Math.floor(clock/4.68)%3===2?close(phase-.30)*.78:0),blink=b*b*(3-2*b);
      for(const lid of lids){
        const k=lid.morphTargetInfluences;k[0]=blink;
        k[1]=(look==='signature'?.15:.09)*(1-moving)+.07*Math.max(0,Math.sin(t*.47));
        k[2]=(grounded?.017+.102*running:.12)+(.009+.022*running)*(.5+.5*Math.sin(t*(1.75+running*2.8)));
        k[3]=.08+.15*Math.max(0,Math.sin(t*.71+.4))*(1-moving)+.13*running;
      }
      for(const hand of hands){hand.morphTargetInfluences[0]=.46*(1-running);hand.morphTargetInfluences[1]=.52*running+.045*Math.max(0,Math.cos(t*4.8));}
      // Short nonuniform saccades follow the head and the current turn.
      const gaze=.071*Math.sin(t*.57)*(1-moving)+.019*Math.tanh(8*Math.sin(t*1.07))*(1-moving)+Math.max(-.085,Math.min(.085,turn*.022));
      for(const eye of eyes){eye.rotation.y=Math.PI+gaze;eye.rotation.x=.027*Math.sin(t*.8);}
    },
    dispose(){disposed=true;for(const sk of skeletons)sk.dispose();for(const t of maps)t.dispose();for(const m of materials)m.dispose();}
  };
}
