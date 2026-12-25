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
  if(!['face','bob01','braid01','ponytail01','brows','lashes','hand'].includes(name))throw Error('Unknown portrait mesh');
  return geometry(await sourceBytes(name+'.mesh'));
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
export function dressPortrait({rig,hip,chest,head,faceFallback,arms,legs,coatFallback,shoeFallback,region,look,skin,thread}){
  let disposed=false;const materials=[],maps=[],extras=[],eyes=[],lids=[],loose=[];const loader=new T.TextureLoader();
  const style=look==='heritage'?'braid01':look==='street'?'bob01':({tokyo:'ponytail01',shanghai:'bob01',seoul:'braid01'})[region];
  const state={face:false,coat:false},skeletons=[];
  const group=new T.Group();head.add(group);group.name='Fitted portrait and groom';
  const material=(Cls,opt)=>{const m=new Cls(opt);materials.push(m);return m;};
  function add(node,g,m,name){const o=new T.Mesh(g,m);o.name=name;o.castShadow=true;o.receiveShadow=true;node.add(o);return o;}
  async function texture(name,data=false){
    const t=await loader.loadAsync(source(name));if(disposed){t.dispose();throw Error('Traveler released');}
    t.colorSpace=data?T.NoColorSpace:T.SRGBColorSpace;t.anisotropy=4;maps.push(t);return t;
  }
  // Author a tiny, GPU-evaluated eyelid motion on the fitted skin (and lash
  // strip), rather than scaling the entire eyeball or painting a closed eye.
  function eyelids(mesh){
    const g=mesh.geometry,p=g.attributes.position,m=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){const x=Math.abs(p.getX(i))-.0364,y=p.getY(i)-.1205,z=p.getZ(i);
      if(Math.abs(x)>.0215||y<-.0130||y>.030||z>-.087)continue;
      const side=1-T.MathUtils.smoothstep(Math.abs(x),.012,.022),front=1-T.MathUtils.smoothstep(z,-.096,-.087);
      let leader=0;if(y>=-.0005)leader=(1-T.MathUtils.smoothstep(y,.008,.027))*.0113;
      else leader=-(1-T.MathUtils.smoothstep(-y,.007,.013))*.0026;
      m[i*3+1]=-leader*side*front;m[i*3+2]=-.0037*side*front*(1-T.MathUtils.smoothstep(Math.abs(y),.012,.029));
    }
    g.morphAttributes.position=[new T.Float32BufferAttribute(m,3)];g.morphTargetsRelative=true;mesh.updateMorphTargets();lids.push(mesh);
  }
  const handTask=sourceBytes('hand.mesh').then(bytes=>{
    if(disposed)return;const m=material(T.MeshStandardMaterial,{color:region==='shanghai'?'#bf9078':'#c99880',roughness:.6});
    const g=geometry(bytes);
    for(let i=0;i<arms.length;i++){const a=arms[i],o=add(a.hand,i===0?g:g.clone(),m,'Anatomical hand');
      o.scale.x=a.side;o.rotation.y=a.side*.12;o.scale.multiplyScalar(.9);a.palmMesh.visible=false;}
  });
  const faceTask=Promise.all([sourceBytes('face.mesh'),texture('face.webp'),sourceBytes(style+'.mesh'),texture(style+'.webp')]).then(([fb,tex,hb,strands])=>{
    if(disposed)return;
    const skinTint=look==='heritage'?0xf7ece8:region==='seoul'?0xfff0ed:0xf8efed;
    const skinMat=material(T.MeshStandardMaterial,{color:skinTint,map:tex,roughness:.62,metalness:0});
    eyelids(add(group,geometry(fb),skinMat,'Fitted face, ears and neck'));
    const hairMat=material(T.MeshStandardMaterial,{color:look==='street'?0x786a71:region==='shanghai'?0x8c7a73:0x77747c,map:strands,alphaTest:.29,side:T.DoubleSide,roughness:.76});
    const hg=geometry(hb);
    if(look==='street'&&style==='bob01'){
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
    // Root silhouette stays fitted to the skull. Two sparse relative targets
    // carry the length of the pony/braid a few centimeters during a stride.
    if(style!=='bob01'){const pos=hg.attributes.position,side=new Float32Array(pos.count*3),lift=new Float32Array(pos.count*3);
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
    for(let i=0;i<n;i++){
      const pos=g.attributes.position,y=pos.getY(i)+.850;pos.setY(i,y);
      if(look!=='street'&&y<.31){const x=pos.getX(i),ctr=Math.sign(x)*.089;
        const tuck=.57+.43*T.MathUtils.smoothstep(y,.16,.31);pos.setX(i,ctr+(x-ctr)*tuck);pos.setZ(i,pos.getZ(i)*tuck);}
    }
    if(look!=='street'){const kept=[],ix=g.index.array,pos=g.attributes.position;
      for(let j=0;j<ix.length;j+=3){if(Math.max(pos.getY(ix[j]),pos.getY(ix[j+1]),pos.getY(ix[j+2]))>=.176)kept.push(ix[j],ix[j+1],ix[j+2]);}g.setIndex(kept);}
    g.setAttribute('skinIndex',new T.Uint8BufferAttribute(new Uint8Array(wb,0,4*n),4));
    g.setAttribute('skinWeight',new T.Uint8BufferAttribute(new Uint8Array(wb,4*n,4*n),4,true));
    const bx=[hip,chest],bind=[[0,.88,0],[0,.945,0]];
    for(let i=0;i<2;i++){const side=legs[i].side;
      bx.push(legs[i].thigh,legs[i].shin,arms[i].arm,arms[i].elbow);
      bind.push([side*.089,.850,0],[side*.089,.445,0],[side*.185,1.336,0],[side*.200,1.092,0]);}
    const inv=bind.map(([x,y,z])=>new T.Matrix4().makeTranslation(-x,-y,-z));
    const skeleton=new T.Skeleton(bx,inv);skeletons.push(skeleton);
    const tint=({tokyo:{signature:0xa4b8da,street:0xbbc8d4,heritage:0xa2aea6},shanghai:{signature:0xa9c2af,street:0xa8bace,heritage:0xabbeb6},seoul:{signature:0xc5a5ae,street:0xa9c2bf,heritage:0xa8b7c2}})[region][look];
    const m=material(T.MeshStandardMaterial,{color:tint,map:tx,normalMap:norm,normalScale:new T.Vector2(.61,.61),roughness:.78,metalness:0,side:T.DoubleSide});
    const coat=new T.SkinnedMesh(g,m);coat.name='Tailor-fitted travel layers';coat.castShadow=true;coat.receiveShadow=true;coat.frustumCulled=false;
    rig.add(coat);coat.bind(skeleton,new T.Matrix4());for(const o of coatFallback)o.visible=false;state.coat=true;
  });
  const shoe=look==='street'?'street-shoe':'riding-boot';
  const shoeTask=Promise.all([sourceBytes(shoe+'.mesh'),texture(shoe+'.webp')]).then(([buf,tx])=>{
    if(disposed)return;const m=material(T.MeshStandardMaterial,{color:0xc9b9ac,map:tx,roughness:look==='street'?.77:.52});
    const g=geometry(buf);for(let i=0;i<legs.length;i++){const side=legs[i].side,o=add(legs[i].shoe,i===0?g:g.clone(),m,'Fitted footwear');o.scale.x=-side;shoeFallback[i].visible=false;}
  });
  const browsTask=faceTask.then(async()=>{
    if(disposed)return;
    for(const name of ['brows','lashes']){const [b,t]=await Promise.all([sourceBytes(name+'.mesh'),texture(name+'.webp')]);if(disposed)return;
      const m=material(T.MeshStandardMaterial,{color:name==='brows'?0xbbada8:0xae9990,map:t,alphaTest:name==='brows'?.32:.40,side:T.DoubleSide,roughness:.94});const o=add(group,geometry(b),m,name);o.castShadow=false;if(name==='lashes')eyelids(o);}
  });
  return {state,ready:Promise.allSettled([handTask,faceTask,coatTask,shoeTask,browsTask]),headwear(o){extras.push(o);},
    update(t,moving){
      for(const mesh of loose){mesh.morphTargetInfluences[0]=(.15+moving*.65)*Math.sin(t*(2.1+moving*4.6)-.37);mesh.morphTargetInfluences[1]=moving*(.65+.20*Math.sin(t*5.2));}
      const phase=(t+.38*Math.sin(t*.31))%4.87,blink=phase<.095?phase/.095:phase<.215?1-(phase-.095)/.12:0;
      for(const lid of lids)lid.morphTargetInfluences[0]=blink*blink*(3-2*blink);
      const gaze=.072*Math.sin(t*.57)*(1-moving)+.019*Math.tanh(8*Math.sin(t*1.07))*(1-moving);
      for(const eye of eyes){eye.rotation.y=Math.PI+gaze;eye.rotation.x=.027*Math.sin(t*.8);}
    },
    dispose(){disposed=true;for(const sk of skeletons)sk.dispose();for(const t of maps)t.dispose();for(const m of materials)m.dispose();}
  };
}
