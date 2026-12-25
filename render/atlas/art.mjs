/**
 * Atlas / original regional architecture. Small, walkable interpretations, not surveyed
 * reconstructions. All silhouettes, geometry, lettering and surface dressing are local.
 *
 * Research: GO TOKYO, Kanda Myojin and mAAch ecute Kanda Manseibashi; Shanghai Municipal
 * Administration of Culture and Tourism, "Shikumen a lasting symbol of Shanghai's
 * cultural heritage"; Seoul Metropolitan Government, Bukchon, Cheonggyecheon and Namsan
 * Seoul Tower. No imagery or geometry from these sources is embedded.
 * https://www.gotokyo.org/en/spot/275/index.html
 * https://www.gotokyo.org/en/spot/17/
 * https://www.meet-in-shanghai.net/en/guide/ishikumen-ia-lasting-symbol-of-shanghais-cultural-heritage-538808/
 * https://www.meet-in-shanghai.net/en/food/huxin-pavilion-in-shanghai-yuyuan-garden-949270/
 * https://english.seoul.go.kr/bukchon-hanok-village-2/
 * https://english.seoul.go.kr/cheonggyecheon-stream-2/
 * https://english.seoul.go.kr/namsan-seoul-tower/
 */
import * as T from '../../js/vendor/three-r160.1.mjs';
import {dressPrecinct} from './art/precincts.mjs';
import {dressPublicLife,vendingCabinet} from './art/public-life.mjs';
import {dressDetails} from './art/details.mjs';
import {SURFACE_LIBRARY} from './asset-loader.mjs';

const sites = {
  tokyo: [
    ['tsubame', 'Tsubame Shrine Court', 'Vermilion crossbeams frame a quiet hand-bell hall beneath the blossom canopy.'],
    ['brick-arches', 'Brick Arch Market', 'Three railway arches cradle the glowing windows of a neighborhood market.'],
    ['radio-alley', 'Radio Alley', 'Climb the street with your eyes: stacked signboards, rooftop antennas and coils of cable.']
  ],
  shanghai: [
    ['stone-gate', 'Stone-Gate Lane', 'A carved stone portal opens onto a lilong lane of brick houses and shuttered upper rooms.'],
    ['riverglass', 'Riverglass Exchange', 'Folded fins catch the changing river light on this tapering waterfront tower.'],
    ['nine-turns', 'Nine Turns Garden', 'A zigzag boardwalk links a moon gate with a lantern-lit garden pavilion.']
  ],
  seoul: [
    ['tilemaker', "Tilemaker’s Court", 'Dark giwa eaves rise over a timber courtyard, a wooden maru and rows of earthenware jars.'],
    ['stream-steps', 'Stream Steps', 'Stepping stones, willows and planted banks form a quiet crossing in the city.'],
    ['signal-overlook', 'Signal Overlook', 'A slim broadcast mast rises above the pines; its observation ring catches the last light.']
  ]
};
export function landmarkSpecs(regionId) {
  if (!sites[regionId]) throw new Error('Unknown Atlas region: ' + regionId);
  return sites[regionId].map(([kind,name,description])=>({id:regionId+'-'+kind,kind,name,description}));
}

const C={stone:'#b0aaa0',shadow:'#484448',joint:'#6e645b',stucco:'#e2d6ba',jade:'#386859',brass:'#ac8756',
  wood:'#73452f',darkWood:'#493631',ink:'#34363b',slate:'#4c5358',tile:'#293d43',vermilion:'#a43c2e',
  warm:'#ffdba0',pale:'#e9e1c9',ochre:'#9b6e49',brick:'#9b5f49',glass:'#507577',water:'#63898b'};
const V=new T.Vector3(), V2=new T.Vector3(), A=new T.Vector3(), B=new T.Vector3(), S=new T.Vector3(), P=new T.Vector3();
const Q=new T.Quaternion(), E=new T.Euler(), M=new T.Matrix4(), N=new T.Matrix3(), col=new T.Color();
const unit={lanternRib:new T.TorusGeometry(1,.017,4,22).rotateX(-Math.PI/2),box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(1,1,1,12),round:new T.CylinderGeometry(1,1,1,24),wire:new T.CylinderGeometry(1,1,1,5),sliver:new T.CylinderGeometry(1,1,1,4,1,true),twig:new T.CylinderGeometry(.68,1,1,9),twiglet:new T.CylinderGeometry(.51,1,1,5,1,true),
  ball:new T.SphereGeometry(1,12,8), leaf:new T.IcosahedronGeometry(1,1),stone:new T.IcosahedronGeometry(1,0),card:new T.PlaneGeometry(1,1)};
// Severe-pressure LOD also reduces the high-frequency topology of circular
// fasteners, lamp ribs and vessels. Each coarse primitive uses matching
// vertices of the same detailed primitive (no independent placement or UV
// offset). High/Ultra geometry and CPU-side collision are unchanged.
function primitiveEconomy(high,coarse){
  const map=new Map(),hp=high.attributes.position,hn=high.attributes.normal,hu=high.attributes.uv,lp=coarse.attributes.position,ln=coarse.attributes.normal,lu=coarse.attributes.uv;
  const key=(p,n,i)=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)].map(x=>Math.round(x*100000)).join('/');
  for(let i=0;i<hp.count;i++){const k=key(hp,hn,i),list=map.get(k)||[];list.push(i);map.set(k,list);}
  const reindex=[];
  for(let i=0;i<lp.count;i++){
    const list=map.get(key(lp,ln,i));if(!list){coarse.dispose();return;}
    let pick=list[0],near=Infinity;for(const v of list){const d=(hu.getX(v)-lu.getX(i))**2+(hu.getY(v)-lu.getY(i))**2;if(d<near){pick=v;near=d;}}
    reindex.push(pick);
  }
  high.userData.economyIndex=Array.from(coarse.index.array,i=>reindex[i]);coarse.dispose();
}
primitiveEconomy(unit.cyl,new T.CylinderGeometry(1,1,1,6));
primitiveEconomy(unit.round,new T.CylinderGeometry(1,1,1,12));
primitiveEconomy(unit.ball,new T.SphereGeometry(1,6,4));
primitiveEconomy(unit.lanternRib,new T.TorusGeometry(1,.017,4,11).rotateX(-Math.PI/2));
const axisY=new T.Vector3(0,1,0);
const materials={bronze:{roughness:.58,metalness:.72},lanternPaper:{roughness:.92,emissive:'#ffae72',emissiveIntensity:.25},enamel:{roughness:.46,metalness:.22},finishedWood:{roughness:.73,metalness:0},towerglass:{roughness:.19,metalness:.52},grit:{roughness:.96},lacquer:{roughness:.73,metalness:0},mineral:{roughness:.82},stucco:{roughness:.92},hanji:{roughness:.86,emissive:'#bf9b65',emissiveIntensity:.11},metal:{roughness:.37,metalness:.52},wood:{roughness:.78},
  foliage:{roughness:.92},ceramic:{roughness:.86,metalness:0},brick:{roughness:.94},pane:{roughness:.34,metalness:.21},water:{roughness:.2,metalness:.32}, glow:{roughness:.54,emissive:'#ffc693',emissiveIntensity:.69},
  paper:{roughness:.94,side:T.DoubleSide},fabric:{roughness:.98,side:T.DoubleSide},bark:{roughness:.97},glaze:{roughness:.21,metalness:.08},
  glazing:{roughness:.16,metalness:.20,transparent:true,opacity:.17,depthWrite:false},bulb:{roughness:.42,emissive:'#ffcb8c',emissiveIntensity:1.95}};
function noise(seed) { let s=seed>>>0;return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296); }
function tint(hex, ratio) { return col.set(hex).multiplyScalar(ratio).getStyle(); }
function quadGeometry(positions,idx) {
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(idx);g.computeVertexNormals();return g;
}

// All surface maps are drawn from deterministic seeds. We keep one ref-counted copy per
// active map, not one texture allocation per building. No asset/network dependency.
const maps=new Map();
function surfaceMap(kind){
  if(typeof document==='undefined')return null;
  let item=maps.get(kind);if(item){item.refs++;return item.texture;}
  const canvas=document.createElement('canvas'),n=['brick','ceramic'].includes(kind)?256:128;canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  const rng=noise(3713+[...kind].reduce((s,c)=>s+c.charCodeAt(0)*11,0));
  const leaf=kind.startsWith('leaves:');
  if(leaf){
    const type=kind.slice(7);ctx.lineCap='round';
    // A compound spray. Fine perforations in the silhouette read as individual
    // petals/leaves at eye level, with coarser mip levels forming the canopy mass.
    for(let stem=0;stem<12;stem++){
      let ox=56+rng()*15,oy=79+rng()*16,tx=9+rng()*110,ty=6+rng()*95;
      ctx.strokeStyle='rgba(93,91,78,.64)';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(ox,oy);ctx.quadraticCurveTo((ox+tx)*.5-3,(oy+ty)*.5+6,tx,ty);ctx.stroke();
      for(let j=0;j<20;j++){let t=rng(),x=ox+(tx-ox)*t+(rng()-.5)*24,y=oy+(ty-oy)*t+(rng()-.5)*22;
        let fin=Math.floor(144+rng()*105);ctx.fillStyle='rgb('+fin+','+fin+','+fin+')';ctx.save();ctx.translate(x,y);ctx.rotate(rng()*Math.PI);
        ctx.beginPath();if(type==='pine'){ctx.ellipse(0,0,1.1+rng(),4+rng()*4,0,0,Math.PI*2);}
        else if(type==='cherry'){ctx.ellipse(0,0,1.8+rng()*2.5,2.2+rng()*3,0,0,Math.PI*2);}
        else ctx.ellipse(0,0,type==='willow'?1.4:2.4,4+rng()*3.8,0,0,Math.PI*2);
        ctx.fill();ctx.restore();}
    }
  }else if(kind==='grit'){
    ctx.fillStyle='#d7d3c8';ctx.fillRect(0,0,n,n);
    // Original tileable packed-earth field, at roughly a metre per tile.
    for(let k=0;k<9000;k++){const g=162+rng()*78|0;
      ctx.fillStyle='rgb('+g+','+(g-2)+','+(g-7)+')';const x=rng()*n,y=rng()*n;
      ctx.fillRect(x,y,.26+rng()*1.28,.28+rng()*1.17);}
  }else if(kind==='contact'){
    const g=ctx.createRadialGradient(64,64,1,64,64,63);g.addColorStop(0,'rgba(45,38,31,.9)');g.addColorStop(.36,'rgba(42,39,39,.72)');g.addColorStop(1,'rgba(45,39,38,0)');ctx.fillStyle=g;ctx.fillRect(0,0,n,n);
  }else if(kind==='ceramic'){
    const im=ctx.createImageData(n,n);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const tx=x/(n/6),ty=(y/(n/6))%1,roll=.5+.5*Math.cos(tx*2*Math.PI);
      const ridge=Math.pow(roll,3.5),lip=ty<.1?(-19+ty*112):(ty>.86?(ty-.86)*71:0);
      const v=Math.min(251,Math.max(70,151+56*ridge+lip+rng()*12+Math.sin((x+y)/23)*3));
      const k=(y*n+x)*4;im.data[k]=v;im.data[k+1]=v+2;im.data[k+2]=v+4;im.data[k+3]=255;
    }ctx.putImageData(im,0,0);
  }else if(kind==='pane'){
    ctx.fillStyle='#afb6b0';ctx.fillRect(0,0,n,n);for(let i=0;i<7;i++){const x=rng()*n,y=rng()*n;ctx.fillStyle='rgba(65,77,78,.2)';ctx.fillRect(x,y,2+rng()*28,7+rng()*38);}
    ctx.fillStyle='rgba(241,224,175,.36)';ctx.fillRect(15,17,62,2);ctx.fillRect(36,42,46,1);ctx.fillStyle='rgba(31,42,47,.2)';ctx.fillRect(0,99,n,29);
  }else{
    const im=ctx.createImageData(n,n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      let fine=(rng()-.5)*16,coarse=3.5*Math.sin(2*Math.PI*x/n+2*Math.sin(2*Math.PI*y/n))+3*Math.cos(4*Math.PI*y/n),v=239+fine+coarse;
      if(kind==='wood'){v=223+fine+7*Math.sin(y*.96+2*Math.sin(x*.056)) +6*Math.sin(y*.30+Math.sin(2*Math.PI*x/n));}
      if(kind==='brick'){const row=Math.floor(y/16),xx=(x+(row%2)*24)%48,yy=y%16,bi=Math.floor((x+(row%2)*24)/48);
        v=202+24*Math.sin(row*34.51+bi*2.75)+fine*1.35+coarse;
        if(yy<=1||xx<=1)v=151+fine;else if(yy===2||xx===2)v+=16;}
      const k=(y*n+x)*4;im.data[k]=im.data[k+1]=im.data[k+2]=Math.min(255,Math.max(0,v));im.data[k+3]=255;
    }ctx.putImageData(im,0,0);
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
  if(!leaf&&kind!=='contact'){texture.wrapS=texture.wrapT=T.RepeatWrapping;}
  maps.set(kind,{refs:1,texture});return texture;
}
function releaseMap(kind){const i=maps.get(kind);if(i&&--i.refs===0){i.texture.dispose();maps.delete(kind);}}

// The builder bakes independent pieces into one indexed buffer per physical material.
// Eaves, ribs, bond courses and window sash therefore do not each cost a draw call.
const kitSurface={bronze:'bronzePatina',glaze:'ceramicMicro',finishedWood:'wood',lacquer:'wood',mineral:'stone',stucco:'plaster',brick:'brick',wood:'wood',bark:'bark',ceramic:'ceramicMicro'};
// Linear-space medians of the scan albedos. Applying both the original painted
// colour AND an already dark scan would crush timber and vermilion nearly to black.
const scanMean={bronze:[.1852,.1663,.1329],glaze:null,finishedWood:null,lacquer:null,mineral:[.163,.154,.145],stucco:[.181,.153,.110],wood:[.062,.058,.050],brick:[.352,.231,.162],bark:[.323,.231,.156],ceramic:[.1304,.1295,.1175]};
function builder(kit,waterMaterial) {
  // These shared textures are owned by the renderer, never by an individual district.
  const surfacesByType=new Map();
  const pbr=cat=>{if(!kitSurface[cat]||!kit?.maps||!Object.hasOwn(SURFACE_LIBRARY,kitSurface[cat]))return null;if(!surfacesByType.has(cat))surfacesByType.set(cat,kit.maps(kitSurface[cat]));return surfacesByType.get(cat);};
  const group=new T.Group(), bins=new Map(), owned=[],colliders=[], signs=[],leases=[],surfaces=[],switchable=[],activities=[],practicals=[];let economy=false;
  const add=(geo,cat,color,x,y,z,sx=1,sy=1,sz=1,rot=0,q=null)=>{
    if(!geo.attributes.position.count)return;
    let bin=bins.get(cat);if(!bin)bins.set(cat,bin={p:[],n:[],c:[],i:[],uv:[]});
    const p=geo.attributes.position,n=geo.attributes.normal,idx=geo.index,start=bin.p.length/3;
    S.set(sx,sy,sz);P.set(x,y,z);if(!q)Q.setFromEuler(E.set(0,rot,0));M.compose(P,q||Q,S);N.getNormalMatrix(M);
    const {r,g,b}=col.set(color),source=pbr(cat);
    for(let i=0;i<p.count;i++){
      V.fromBufferAttribute(p,i).applyMatrix4(M);V2.fromBufferAttribute(n,i).applyNormalMatrix(N);
      bin.p.push(V.x,V.y,V.z);bin.n.push(V2.x,V2.y,V2.z);
      const shade=.88+.12*Math.max(0,V2.y)+.047*Math.max(0,V2.z);
      const mean=source&&cat!=='stucco'&&cat!=='ceramic'?scanMean[cat]:null, tint=geo.attributes.color;
      bin.c.push(Math.min(6,r/(mean?.[0]||1))*shade*(tint?.getX(i)??1),Math.min(5.5,g/(mean?.[1]||1))*shade*(tint?.getY(i)??1),Math.min(5,b/(mean?.[2]||1))*shade*(tint?.getZ(i)??1));
      if(cat.startsWith('inlay:')||cat.startsWith('leaves:')||cat==='contact'||cat==='pane'){bin.uv.push(geo.attributes.uv?.getX(i)??0,geo.attributes.uv?.getY(i)??0);}
      else if(geo.userData?.roofMetres){
        bin.uv.push(geo.attributes.uv.getX(i)/(source?.span[0]??3),geo.attributes.uv.getY(i)/(source?.span[1]??3));
      }
      else if(geo.userData?.barkTube&&source&&geo.attributes.uv){
        bin.uv.push(geo.attributes.uv.getX(i)/source.span[0],geo.attributes.uv.getY(i)/source.span[1]);
      }else if(geo.type==='CylinderGeometry'&&source&&geo.attributes.uv){
        bin.uv.push(geo.attributes.uv.getX(i)*Math.abs(sx)*Math.PI*2/source.span[0],geo.attributes.uv.getY(i)*Math.abs(sy)/source.span[1]);
      }else if(geo.type==='LatheGeometry'&&source&&geo.attributes.uv){
        const profile=geo.parameters.points,rad=Math.max(.05,profile[Math.floor(profile.length/2)].x);
        bin.uv.push(geo.attributes.uv.getX(i)*rad*Math.PI*2/source.span[0],geo.attributes.uv.getY(i)*Math.abs(profile.at(-1).y-profile[0].y)/source.span[1]);
      }else{const ux=Math.abs(V2.x),uy=Math.abs(V2.y),uz=Math.abs(V2.z),factor=cat==='brick'?.39:cat==='wood'?.65:.70;
        const spans=source?.span;bin.uv.push((ux>uz&&ux>uy?V.z:V.x)*(spans?1/spans[0]:factor),(uy>ux&&uy>uz?V.z:V.y)*(spans?1/spans[1]:factor));}

    }
    const alt=geo.userData?.economyIndex;
    if(alt&&!bin.econ)bin.econ=bin.i.slice();
    if(bin.econ){
      if(alt)for(let i=0;i<alt.length;i++)bin.econ.push(start+alt[i]);
      else if(idx)for(let i=0;i<idx.count;i++)bin.econ.push(start+idx.getX(i));
      else for(let i=0;i<p.count;i++)bin.econ.push(start+i);
    }
    if(idx)for(let i=0;i<idx.count;i++)bin.i.push(start+idx.getX(i));
    else for(let i=0;i<p.count;i++)bin.i.push(start+i);
  };
  const box=(x,y,z,w,h,d,color,cat='mineral',yaw=0)=>add(unit.box,cat,color,x,y,z,w,h,d,yaw);
  const cyl=(x,y,z,r,h,color,cat='mineral',rz=r,round=false)=>add(round?unit.round:unit.cyl,cat,color,x,y,z,r,h,rz);
  const orb=(x,y,z,w,h,d,c,cat='mineral')=>add(unit.ball,cat,c,x,y,z,w,h,d);
  const beam=(x1,y1,z1,x2,y2,z2,w,c,cat='wood',d=w,square=false)=>{
    A.set(x1,y1,z1);B.set(x2,y2,z2);const len=B.sub(A).length();if(len<1e-6)return;
    Q.setFromUnitVectors(axisY,B.multiplyScalar(1/len));
    add(square?unit.box:(w<.055?unit.sliver:w<=.16?unit.wire:unit.cyl),cat,c,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,square?w:w/2,len,square?d:d/2,0,Q);
  };
  const hit=(x,z,w,d)=>colliders.push({x,z,w,d});
  const floor=(x,z,w,d,y,ellipse=false)=>surfaces.push({x,z,w:w/2,d:d/2,y,ellipse});
  const floorHeight=(x,z)=>{let y=0;for(const f of surfaces){
    const dx=Math.abs(x-f.x),dz=Math.abs(z-f.z);if(dx>f.w||dz>f.d)continue;
    if(!f.ellipse||dx*dx/(f.w*f.w)+dz*dz/(f.d*f.d)<=1)y=Math.max(y,f.y);
  }return y;};
  // Inlays are cropped to aperture/door dimensions, never entire street backdrops.
  // UV rectangles use browser image coordinates (u, v from top-left).
  const inlay=(id,x,y,z,w,h,yaw,uv)=>{
    if(!kit?.storefront)return;
    const [u0,v0,u1,v1]=uv,geo=unit.card.clone();
    geo.setAttribute('uv',new T.Float32BufferAttribute([u0,1-v0,u1,1-v0,u0,1-v1,u1,1-v1],2));
    add(geo,'inlay:'+id,'#ffffff',x,y,z,w,h,1,yaw);geo.dispose();
  };
  const sign=(x,y,z,w,h,title,sub,base='#162a2a',ink='#ebdebb',angle=0,vertical=false)=>signs.push({x,y,z,w,h,title,sub,base,ink,angle,vertical});
  const activity=(x,z,kind,name,lookX=x,lookZ=z-1,wait=5)=>{
    if(!Number.isFinite(x+z+lookX+lookZ)||Math.abs(x)>11.7||Math.abs(z)>11.7)return;
    activities.push({x,z,kind,name,faceYaw:Math.atan2(lookX-x,lookZ-z),wait});
  };
  const practical=(x,y,z,color=0xffc38b,power=24,range=5)=>practicals.push({x,y,z,color,power,range});
  function finish(){
    const safeActivities=activities.filter(({x,z})=>!colliders.some(c=>Math.abs(x-c.x)<c.w*.5+.35&&Math.abs(z-c.z)<c.d*.5+.35));
    group.userData.atlasPracticals=practicals;
    for(const h of colliders){
        Q.setFromEuler(E.set(-Math.PI/2,0,0));add(unit.card,'contact','#837d71',h.x,.051,h.z,h.w+.95,h.d+.95,1,0,Q);
    }
    for(const [cat,bin] of bins){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(bin.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(bin.n,3));
      g.setAttribute('color',new T.Float32BufferAttribute(bin.c,3));g.setAttribute('uv',new T.Float32BufferAttribute(bin.uv,2));g.setIndex(bin.i);g.computeBoundingSphere();
      const isLeaf=cat.startsWith('leaves:'),isInlay=cat.startsWith('inlay:');
      const source=isInlay?kit?.storefront?.(cat.slice(6)):pbr(cat);
      const leafType=cat.slice(7),leafAsset={cherry:'blossom',willow:'willow',fern:'fern',grass:'grassTuft',azalea:'azalea',maple:'maple',plane:'broadleaf'}[leafType];
      let photoLeaf=null;if(isLeaf&&leafAsset&&kit?.foliage)try{photoLeaf=kit.foliage(leafAsset);}catch{photoLeaf=kit.foliage('broadleaf');}
      const mapKey=source?.color||photoLeaf?null:isLeaf?cat:['brick','wood','grit','pane','mineral','ceramic','contact'].includes(cat)?cat:null;
      const map=source?.color||photoLeaf||(mapKey?surfaceMap(mapKey):null);if(map&&mapKey)leases.push(mapKey);
      const m=cat==='water'&&waterMaterial?.isMaterial?waterMaterial:cat==='contact'?new T.MeshBasicMaterial({map,transparent:true,opacity:.40,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}):
        new T.MeshStandardMaterial({vertexColors:true,map,...(source?{normalMap:source.normal||null,normalScale:new T.Vector2(.53,.53),roughnessMap:source.roughness||null}:{}),...(isLeaf?{roughness:.92,side:T.DoubleSide,alphaTest:leafType==='fern'||leafType==='grass'?.27:.32}:isInlay?{roughness:.78,emissive:'#e5b989',emissiveMap:map,emissiveIntensity:.1}:materials[cat])});
      if(cat==='finishedWood'&&source){
        m.normalScale.set(.32,.32);
        m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          'vec3 atlasWoodGrain=texture2D(map,vMapUv).rgb/vec3(.062,.058,.050);float g=dot(atlasWoodGrain,vec3(.2126,.7152,.0722));diffuseColor.rgb*=mix(1.,clamp(g,.46,1.66),.64);');};
        m.customProgramCacheKey=()=>'atlas-finished-wood-v1';
      }
      if(cat==='lacquer'&&source){
        m.normalScale.set(.13,.13);m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          'vec3 atlasPaintGrain=texture2D(map,vMapUv).rgb/vec3(.062,.058,.050);diffuseColor.rgb*=mix(vec3(1.),clamp(atlasPaintGrain,vec3(.58),vec3(1.50)),.32);');};m.customProgramCacheKey=()=>'atlas-painted-timber-v1';
      }
      if(cat==='bronze'&&source){m.metalness=1;m.metalnessMap=source.roughness;m.roughness=.90;m.normalScale.setScalar(.40);}
      if(cat==='grit'&&map){m.bumpMap=map;m.bumpScale=.013;}
      if((cat==='ceramic'||cat==='glaze'||cat==='stucco')&&source){
        const isTile=cat==='ceramic',isGlaze=cat==='glaze';m.normalScale.setScalar(isTile?.29:isGlaze?.11:.16);
        m.onBeforeCompile=shader=>{
          const factors=isTile||isGlaze?'vec3(.1304,.1295,.1175)':'vec3(.181,.153,.110)';
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
            'vec3 scan=texture2D(map,vMapUv).rgb/'+factors+';float detail=dot(scan,vec3(.2126,.7152,.0722));diffuseColor.rgb*=mix(1.,clamp(detail,.48,1.60),'+(isTile?'0.53':isGlaze?'0.31':'0.30')+');');
          if(isTile)shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=.47+.48*roughnessFactor;');
          if(isGlaze)shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=.17+.33*roughnessFactor;');
        };m.customProgramCacheKey=()=> 'atlas-clean-scan-'+cat+'-v3';
      }
      if(['brick','stucco','mineral','wood','finishedWood','lacquer','ceramic'].includes(cat)&&map){
        const previous=m.onBeforeCompile,cacheKey=m.customProgramCacheKey();
        m.onBeforeCompile=shader=>{
          previous.call(m,shader);
          shader.vertexShader=shader.vertexShader.replace('#include <common>',
            '#include <common>\nvarying vec3 atlasSurfaceP;').replace('#include <begin_vertex>','#include <begin_vertex>\natlasSurfaceP=position;');
          shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 atlasSurfaceP;')
            .replace('#include <color_fragment>',`#include <color_fragment>
              float nearEarth=1.-smoothstep(.075,.69,atlasSurfaceP.y);
              float runoff=.54+.29*sin(atlasSurfaceP.x*17.8+atlasSurfaceP.z*9.12)+.17*cos(atlasSurfaceP.x*31.5-atlasSurfaceP.z*14.2);
              // Fine capillary dirt is strongest at ground and the base of
              // timber posts. The material keeps its own observed scan detail.
              float damp=nearEarth*clamp(runoff,.12,1.);
              float age=sin(atlasSurfaceP.x*.77+atlasSurfaceP.z*.54+atlasSurfaceP.y*.66);
              diffuseColor.rgb*=vec3(.98,.985,.985)-damp*vec3(.126,.101,.080)+age*.021;`);
        };m.customProgramCacheKey=()=>cacheKey+'|atlas-surface-patina3';
      }
      if(isLeaf){
        // Thin leaves transmit skylight. Normalise the crown towards the hemisphere
        // instead of leaving camera-facing cards black as the camera crosses them.
        m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\nvec3 atlasUp=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); normal=normalize(normal+atlasUp*(0.38+max(0.,-dot(normal,atlasUp))*1.60));');};
        m.customProgramCacheKey=()=> 'atlas-branch-hemisphere-v2';
      }
      const mesh=new T.Mesh(g,m);mesh.name='Atlas · '+cat;mesh.castShadow=!['glow','glazing','bulb','water','contact'].includes(cat);mesh.receiveShadow=cat!=='contact';group.add(mesh);owned.push(g);if(m!==waterMaterial)owned.push(m);
      if(bin.econ){
        // The alternate geometry references the same immutable vertex data.
        // Only the topology index is independent; material/shadow shader
        // variants, bounding volumes and collision are unchanged on Low.
        const low=new T.BufferGeometry();
        for(const [key,attribute] of Object.entries(g.attributes))low.setAttribute(key,attribute);
        low.setIndex(bin.econ);low.boundingSphere=g.boundingSphere.clone();
        switchable.push({mesh,full:g,low});owned.push(low);
      }
    }
    // One atlas and draw for all lettering on this landmark. Node builds geometry without DOM.
    if(signs.length&&typeof document!=='undefined'){
      let canvas=document.createElement('canvas'),s=256,cols=4;
      canvas.width=cols*s;canvas.height=Math.ceil(signs.length/cols)*s;
      const ctx=canvas.getContext('2d');
      if(ctx){
        const pos=[],uv=[],inds=[],nrm=[];
        for(let i=0;i<signs.length;i++){
          const f=signs[i], cx=i%cols*s,cy=Math.floor(i/cols)*s;
          ctx.fillStyle=f.base;ctx.fillRect(cx,cy,s,s);
          const h=ctx.createLinearGradient(cx,cy,cx+s,cy+s);h.addColorStop(0,'rgba(255,255,255,.12)');h.addColorStop(.58,'rgba(255,255,255,0)');h.addColorStop(1,'rgba(0,0,0,.22)');ctx.fillStyle=h;ctx.fillRect(cx,cy,s,s);
          ctx.strokeStyle=f.ink;ctx.globalAlpha=.39;ctx.lineWidth=2;ctx.strokeRect(cx+7,cy+7,s-14,s-14);ctx.globalAlpha=1;
          ctx.fillStyle=f.ink;ctx.textAlign='center';ctx.textBaseline='middle';
          // The canvas tile is square but the physical sign is not. Lay out in
          // its true aspect ratio, then scale into the atlas: retain legibility
          // at pedestrian (not screenshot-title-card) distance.
          const aspect=f.w/f.h,compact=f.h<.60&&!f.vertical,fr=s*aspect;
          ctx.save();ctx.translate(cx+s*.5,cy+s*.5);ctx.scale(1/aspect,1);
          if(f.vertical){
            const chars=[...f.title].filter(ch=>ch!==' '),step=Math.min(68,172/chars.length);
            ctx.font='700 '+Math.round(Math.min(step*.92,fr*.78))+'px "Noto Serif CJK JP","Noto Serif CJK KR",serif';
            chars.forEach((ch,k)=>ctx.fillText(ch,0,(k-(chars.length-1)*.5)*step-9));
          }else{
            const fs=Math.min(compact?156:110,Math.floor(fr*.88/Math.max(1,[...f.title].length)));
            ctx.font='700 '+fs+'px "Noto Serif CJK JP","Noto Serif CJK KR","Noto Serif CJK SC",serif';
            ctx.fillText(f.title,0,compact?1:-21,fr*.88);
          }
          if(!compact){ctx.font='600 '+(f.vertical?20:26)+'px sans-serif';ctx.fillText(f.sub,0,f.vertical?92:74,fr*.84);}
          ctx.restore();
          let j=i*4,dx=Math.cos(f.angle)*f.w/2,dz=-Math.sin(f.angle)*f.w/2;
          const u0=(cx+1)/canvas.width,u1=(cx+s-1)/canvas.width,v0=1-(cy+s-1)/canvas.height,v1=1-(cy+1)/canvas.height;
          pos.push(f.x-dx,f.y-f.h/2,f.z-dz,f.x+dx,f.y-f.h/2,f.z+dz,f.x+dx,f.y+f.h/2,f.z+dz,f.x-dx,f.y+f.h/2,f.z-dz);
          for(let k=0;k<4;k++)nrm.push(Math.sin(f.angle),0,Math.cos(f.angle));
          inds.push(j,j+1,j+2,j,j+2,j+3);uv.push(u0,v0,u1,v0,u1,v1,u0,v1);
        }
        const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(inds);
        const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
        const mat=new T.MeshStandardMaterial({map:tx,emissiveMap:tx,emissive:'#ffffff',emissiveIntensity:.26,roughness:.68});
        group.add(new T.Mesh(geom,mat));owned.push(geom,mat,tx);
      }
    }
    return {group,colliders,activities:safeActivities,floorHeight,setEconomy(value){
      value=!!value;if(value===economy)return;economy=value;
      for(const lod of switchable)lod.mesh.geometry=value?lod.low:lod.full;
    },dispose(){group.removeFromParent();for(const res of owned)res.dispose();for(const key of leases)releaseMap(key);leases.length=0;group.clear();}};
  }
  return {add,box,cyl,orb,beam,hit,sign,finish,floor,inlay,activity,practical};
}
// Local, deterministic objects. All measurements in metres.
function lantern(b,x,y,z,r=.34,tone='#df8846'){
  // Tensioned paper on a traditional fine bamboo/rattan lantern frame.
  // Fine round ribs do not cut holes through the shell like a series of
  // solid disks did. Both globe and hardware have their own material.
  const profile=[ [.40,-1.12],[.61,-1.07],[.79,-.85],[.92,-.56],[1,-.20],[.99,.18],[.90,.59],[.73,.89],[.52,1.09],[.40,1.13] ],
    g=new T.LatheGeometry(profile.map(([rr,h])=>new T.Vector2(rr*r,h*r)),20);
  primitiveEconomy(g,new T.LatheGeometry(profile.map(([rr,h])=>new T.Vector2(rr*r,h*r)),10));
  b.add(g,'lanternPaper',tone,x,y,z);g.dispose();
  for(let j=1;j<profile.length-1;j++){
    const [rr,h]=profile[j];b.add(unit.lanternRib,'wood',j%3?'#9e7655':'#815f46',x,y+h*r,z,rr*r*1.012,rr*r,rr*r);
  }
  for(let side of [-1,1]){
    b.cyl(x,y+side*r*1.15,z,r*.40,.045,'#75674d','bronze',r*.40);
    b.cyl(x,y+side*r*1.20,z,r*.30,.035,'#6b6751','bronze',r*.30);
  }
  b.beam(x,y+r*1.21,z,x,y+r*1.86,z,.027,'#66654e','metal');
  b.beam(x,y-r*1.19,z,x,y-r*1.38,z,.021,'#8e7250','wood');
}
function bench(b,x,z,w=2.6){
  for(let i=0;i<4;i++)b.box(x,.51,z+(i-1.5)*.15,w,.10,.13,'#865c40','wood');
  for(const s of [-1,1]){b.box(x+s*w*.35,.23,z,.12,.46,.50,C.ink,'metal');b.box(x+s*w*.35,.74,z-.26,.09,.50,.08,C.ink,'metal');}
  b.box(x,.89,z-.27,w,.20,.09,'#855c40','wood');b.hit(x,z,w,.55);
}
function branchTube(b,points,radii,color){
  const verts=points.map(p=>new T.Vector3(...p)),curve=new T.CatmullRomCurve3(verts,false,'centripetal'),
    length=curve.getLength(),segments=Math.min(10,Math.max(4,Math.ceil(length/.30))),n=10,pos=[],idx=[],uv=[],low=[],tintData=[];
  // Frenet frames preserve a continuous skin through forks and elbows. The
  // bark has slight fluting and taper rather than disconnected cylinders.
  const frames=curve.computeFrenetFrames(segments,false);
  for(let j=0;j<=segments;j++){
    const u=j/segments,scaled=u*(radii.length-1),k=Math.min(radii.length-2,Math.floor(scaled)),r=radii[k]+(radii[k+1]-radii[k])*(scaled-k),p=curve.getPointAt(u);
    const a=frames.normals[j],d=frames.binormals[j];
    for(let i=0;i<=n;i++){
      const theta=i/n*Math.PI*2,f=1+.065*Math.sin(theta*3+u*1.3)+.035*Math.cos(theta*5-u*3),rr=r*f;
      pos.push(p.x+rr*(a.x*Math.cos(theta)+d.x*Math.sin(theta)),p.y+rr*(a.y*Math.cos(theta)+d.y*Math.sin(theta)),p.z+rr*(a.z*Math.cos(theta)+d.z*Math.sin(theta)));
      uv.push(i/n*Math.PI*2*radii[0],u*length);
      const tone=.95+.065*Math.cos(theta*4+u*3);tintData.push(tone,tone,tone);
      if(i<n&&j<segments){const q=j*(n+1)+i,r=q+n+1;idx.push(q,q+1,r,q+1,r+1,r);}
    }
  }
  // Keep every endpoint and halve the radial density on severe Low while
  // retaining the actual fork centerline and collision.
  for(let j=0;j<segments;j++)for(let i=0;i<n;i+=2){const q=j*(n+1)+i,r=q+n+1;low.push(q,q+2,r,q+2,r+2,r);}
  const g=quadGeometry(pos,idx);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(tintData,3));
  g.userData.economyIndex=low;g.userData.barkTube=true;b.add(g,'bark',color,0,0,0);g.dispose();
}

function tree(b,x,z,type='pine',size=1,seed=18) {
  const rng=noise(seed),s=size,isPine=type==='pine',isCherry=type==='cherry',willow=type==='willow';
  const radii=isPine?.92:1.23,bark=isCherry?'#73685c':isPine?'#8c7965':'#8a8371';
  const p=(u,h,v)=>[x+u*s,h*s,z+v*s],stem=(a,d,n)=>{
    const p0=p(...a),p1=p(...d);A.set(...p0);B.set(...p1).sub(A);const len=B.length();if(!len)return;
    Q.setFromUnitVectors(axisY,B.multiplyScalar(1/len));b.add(n<.06?unit.twiglet:unit.twig,'bark',bark,(p0[0]+p1[0])*.5,(p0[1]+p1[1])*.5,(p0[2]+p1[2])*.5,n*s*.54,len,n*s*.54,0,Q);
  };
  const co=(a,r,h)=>[Math.cos(a)*r,h,Math.sin(a)*r];
  const limb=(a,d,u)=>a.map((x,k)=>x+(d[k]-x)*u);
  const curve=(a,d,mid,r)=>branchTube(b,[p(...a),p(...mid),p(...d)],[r*.52*s,r*.39*s,r*.21*s],bark);
  const top=[.17,3.64,-.18];
  branchTube(b,[[x,0,z],p(-.08,1.18,.04),p(.07,2.40,-.14),p(...top)],[.23*s,.155*s,.100*s,.036*s],bark);b.hit(x,z,.44*s,.44*s);
  // A few unequal root flares meet the ground instead of a hovering smooth
  // trunk cap. The collar shares the original compact tree obstacle.
  for(let i=0;i<5;i++){
    const a=i*2.39996+.4,rr=.26+rng()*.08;
    branchTube(b,[p(-.01,.27,.02),p(Math.cos(a)*rr*.43,.074,Math.sin(a)*rr*.43),p(Math.cos(a)*rr,.026,Math.sin(a)*rr)],[.088*s,.047*s,.012*s],bark);
  }
  const color=(a,height)=>{
    if(isPine)return ['#72836a','#818e73','#687b64','#78866b'][a%4];
    if(isCherry)return ['#e9d8cd','#e6c3b9','#fff2e3','#eccbbf'][a%4];
    if(willow)return ['#aab78e','#b8c39d','#9aa98a','#afbc95'][a%4];
    return ['#9ba383','#adc397','#8a9a79','#b5ba90'][a%4];
  };
  for(let i=0;i<(isPine?10:11);i++){
    let az=i*2.3999+rng()*.47,lev=i/11,reach=(1.88-lev*.64+rng()*.47)*radii,mount=1.22+lev*2.27;
    const attach=limb([-.05,0,.01],top,mount/top[1]),tip=co(az,reach,mount+(isPine?.43:.56)+rng()*.63);
    const elbow=co(az-.18,reach*.47,mount+(isPine?.012:.15));
    curve(attach,tip,elbow,.16-.05*lev);
    for(let k=0;k<5;k++){
      const subaz=az+(k-2)*.43+(rng()-.5)*.35,at=limb(elbow,tip,.37+(k%3)*.22);
      const rr=.42+rng()*.38,t=at.map((q,c)=>q+(c===0?Math.cos(subaz)*rr:c===1?(isPine?.24:.28)+rng()*.23:Math.sin(subaz)*rr));
      stem(at,t,.048);
      for(let n=0;n<(isPine?4:5);n++){
        const a=subaz+(n-2)*.93+rng()*.14,sz=(willow?.82:isPine?.93:1.0)*(.77+rng()*.42),h=sz*(willow?1.75:isPine?.49:.78);
        const lean=isPine?.65+rng()*.23:willow?-.17+rng()*.41:.14+rng()*.66;
        // Cards are emitted from the actual twig toward the tip, rather than
        // arbitrarily centred in a spherical crown. Rotate each branch's long axis.
        const rr=sz*.28;Q.setFromEuler(E.set(lean,a,willow?(rng()-.5)*.28:(rng()-.5)*.75,'YXZ'));
        // Willow card artwork already has naturally drooping narrow leaves
        // and a stalk rooted at the bottom. Keep it upright; use the
        // supporting branch's lower shoot to hang it beneath the crown.
        let yy=willow?h*.34-(.48+(k%3)*.20):h*.26;
        b.add(unit.card,'leaves:'+type,color((i+2*k+n)%4,t[1]),...p(t[0]+Math.sin(a)*rr,t[1]+yy,t[2]+Math.cos(a)*rr),sz*s,h*s,1,0,Q);
      }
      if(willow&&k%2===0){const q=[t[0]+.07,t[1]-.75-rng()*.47,t[2]+.061];stem(t,q,.019);}
    }
  }
}
function railing(b,x1,z1,x2,z2,h=1.04,base=0,colr='#596065'){
  const n=Math.ceil(Math.hypot(x2-x1,z2-z1)/1.5);
  for(let i=0;i<=n;i++){
    const t=i/n,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;
    b.box(x,base+.024,z,.15,.045,.15,'#757971','metal');b.cyl(x,base+h*.50,z,.042,h,colr,'metal');
    b.cyl(x,base+h-.026,z,.056,.053,'#727b73','metal');
    if(i===0||i===n)b.cyl(x,base+.122,z,.061,.16,'#70786f','metal');
  }
  for(const y of [h*.55,h])b.beam(x1,base+y,z1,x2,base+y,z2,.072,colr,'metal');
}
function gridWindow(b,x,y,z,w,h,shade=C.wood,pane='#9ca8a0',surface='pane'){
  b.box(x,y,z,w,h,.075,pane,surface);
  for(let k=0;k<=4;k++)b.box(x-w*.5+k*w*.25,y,z+.052,.052,h+.06,.052,shade,'wood');
  for(let j=0;j<=3;j++)b.box(x,y-h*.5+j*h/3,z+.05,w+.05,.05,.055,shade,'wood');
}
function roof(b,x,z,w,d,y,rise,colr=C.tile,yaw=0,curve=.32){
  // A curved hip is covered in alternating concave field tiles and convex covers.
  // Both the rolled cross-section AND the overlapping course lips are geometry:
  // they occlude/clamp glancing highlights and change silhouette as you walk.
  const cs=Math.cos(yaw),sn=Math.sin(yaw),hw=w*.5,hd=d*.5,ridge=Math.max(w-d*.74,w*.24)*.5;
  const transform=(px,py,pz)=>[x+px*cs+pz*sn,py,z-px*sn+pz*cs];
  const profile=(u,r,side,h=0)=>{
    const sign=side===1||side===3?-1:1;
    const px=side<2?u*(hw*(1-r)+ridge*r):sign*(hw*(1-r)+ridge*r);
    const pz=side<2?sign*hd*(1-r):u*hd*(1-r);
    return transform(px,y+rise*r*(.61+.39*r)+curve*(1-r)**2*Math.abs(u)**3+h,pz);
  };
  const pos=[],normTint=[],uv=[],idx=[],lowIdx=[],parts=(side)=>Math.max(5,Math.round((side<2?w:d)/.288));
  const rib=(u,n)=>{const f=((u+1)*.5*n)%1;
    return .055*Math.cos(f*Math.PI*2)+.028*Math.max(0,Math.cos(f*Math.PI*2));};
  for(let side=0;side<4;side++){
    const tiles=parts(side),nu=tiles*4,total=Math.max(3,Math.round(Math.hypot(hd,rise)/.43));
    const last=pos.length/3;
    const point=(u,r,h)=>profile(u,r,side,h+rib(u,tiles)*(1-r*.42)*Math.min(1,(1-Math.abs(u))*tiles*1.5));
    // Triplets bracket each exposed tile edge with a small drip lip. Strong edge
    // occlusion comes from the overlap, not from thick black strokes on a flat map.
    const rows=[{r:0,h:0,t:1}];for(let k=1;k<total;k++){
      rows.push({r:(k-.06)/total,h:-.009,t:.92},{r:k/total,h:.016,t:1.03});
    }rows.push({r:1,h:.002,t:1});
    for(let j=0;j<rows.length;j++)for(let i=0;i<=nu;i++){
      const {r,h,t}=rows[j],u=i/nu*2-1,pointOnPitch=point(u,r,h);
      pos.push(...pointOnPitch);
      const tone=t*(.95+.055*Math.cos(Math.floor(i/4)*4.87+side)+.026*Math.sin(Math.floor(i/4)*1.43+Math.floor(r*total)*4.1));
      normTint.push(tone,tone,tone);
      uv.push((u*.5+.5)*(side<2?w:d),r*Math.hypot(hd,rise));
    }
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<nu;i++){let a=last+j*(nu+1)+i,c=a+nu+1;
      if(side===0||side===3)idx.push(a,a+1,c,a+1,c+1,c);else idx.push(a,c,a+1,a+1,c,c+1);}
    // Low economy retains every ridge/valley cross-section, the complete
    // perimeter and pitch, but samples shared seam vertices only once per
    // course. The original dense rolled tile geometry is restored on high.
    const rsel=[0];for(let r=2;r<rows.length-1;r+=2)rsel.push(r);rsel.push(rows.length-1);
    for(let j=0;j<rsel.length-1;j++)for(let i=0;i<nu;i+=2){
      const a=last+rsel[j]*(nu+1)+i,dd=last+rsel[j+1]*(nu+1)+i,c=a+2,f=dd+2;
      if(side===0||side===3)lowIdx.push(a,c,dd,c,f,dd);else lowIdx.push(a,dd,c,c,dd,f);
    }
    const segs=10;for(let j=0;j<segs;j++){
      const l=j/segs*2-1,r=(j+1)/segs*2-1,p=profile(l,0,side,-.058),q=profile(r,0,side,-.058);
      b.beam(...p,...q,.15,'#534535','wood',.164,true);
    }
    for(let i=0;i<tiles;i++){
      let u=(i+.48)/tiles*2-1,p=profile(u,0,side,-.069),q=profile(u,.07,side,-.081);
      // Dark round tile end and lighter inset lip, spaced at real tile pitch.
      if(i%2===0)b.beam(...p,...q,.114,'#7f6953','wood',.132,true);
      p=point(i/tiles*2-1,0,0);q=point(i/tiles*2-1,.035,0);
      b.beam(...p,...q,.106,'#606562','mineral');
      if(side===0&&i%2===0){
        const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],len=Math.hypot(dx,dy,dz)||1;
        const px=p[0]-dx/len*.014,py=p[1]-dy/len*.014,pz=p[2]-dz/len*.014;
        Q.setFromUnitVectors(axisY,A.set(dx/len,dy/len,dz/len));
        b.add(unit.cyl,'ceramic','#757a71',px,py,pz,.056,.022,.056,0,Q);
        b.add(unit.cyl,'ceramic','#545e5b',px-dx/len*.014,py-dy/len*.014,pz-dz/len*.014,.034,.012,.034,0,Q);
      }
    }
    for(let s of [-1,1])for(let j=0;j<5;j++){
      let p=profile(s,j/5,side,.062),q=profile(s,(j+1)/5,side,.062);
      b.beam(...p,...q,.121,'#646863','ceramic');
    }
    // Timber soffit follows both the eave lift AND the pitch. Dark backing
    // beneath rafters is visible while walking underneath the veranda.
    const soffit=[],indices=[];for(let j=0;j<2;j++)for(let i=0;i<=segs;i++)soffit.push(...profile(i/segs*2-1,j*.36,side,-.14));
    for(let i=0;i<segs;i++){let a=i,c=a+segs+1;
      if(side===0||side===3)indices.push(a,c,a+1,a+1,c,c+1);else indices.push(a,a+1,c,a+1,c+1,c);}
    const underside=quadGeometry(soffit,indices);b.add(underside,'wood','#513c2b',0,0,0);underside.dispose();
    for(let i=0;i<tiles;i+=2){
      const u=(i+.45)/tiles*2-1;let p=profile(u,0,side,-.176),q=profile(u,.34,side,-.17);b.beam(...p,...q,.094,'#81664d','wood',.090,true);
    }
  }
  const g=quadGeometry(pos,idx);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(normTint,3));g.userData.economyIndex=lowIdx;g.userData.roofMetres=true;b.add(g,'ceramic',colr,0,0,0);g.dispose();
  const p=profile(-1,1,0,.035),q=profile(1,1,0,.035);b.beam(...p,...q,.231,'#666a65','ceramic');
}
function posts(b,x,z,w,d,h,colr=C.wood){
  for(let i of [-1,1])for(let j of [-1,1]){b.cyl(x+i*w*.5,.15,z+j*d*.5,.30,.30,C.stone);
    b.cyl(x+i*w*.5,h/2+.15,z+j*d*.5,.19,h,colr,'wood');b.hit(x+i*w*.5,z+j*d*.5,.42,.42);}
}
function stoneLantern(b,x,z){
  const g=new T.LatheGeometry([[.32,0],[.38,.043],[.38,.11],[.285,.146],[.25,.20],[.17,.26],[.132,.38],[.143,.87],[.205,.93],[.20,.98],[.33,1.025],[.357,1.085],[.312,1.133]].map(([r,h])=>new T.Vector2(r,h)),12);
  b.add(g,'mineral','#97998b',x,0,z);g.dispose();
  // Four pillars enclose a recessed lamp, topped by an upswept carved cap.
  for(let s of [-1,1])for(let t of [-1,1])b.box(x+s*.201,1.301,z+t*.201,.098,.36,.098,'#a3a292');
  b.box(x,1.28,z,.225,.25,.225,'#ad9672','glow');
  const hood=new T.LatheGeometry([[.199,0],[.382,.029],[.434,.07],[.398,.101],[.261,.156],[.165,.23],[.097,.31]].map(([r,h])=>new T.Vector2(r,h)),8);
  b.add(hood,'mineral','#939787',x,1.484,z);hood.dispose();b.cyl(x,1.803,z,.109,.088,'#9a9d8f');
  b.orb(x,1.921,z,.098,.112,.098,'#a3a38e');b.hit(x,z,.72,.72);
}
function bronzeLamp(b,x,y,z,k=1){
  const ring=(dh,r,h,col,mat)=>b.cyl(x,y+dh*k,z,r*k,h*k,col,mat);
  b.beam(x,y+.27*k,z,x,y+.53*k,z,.025*k,'#5f6558','bronze');
  ring(-.16,.154,.05,'#756d52','bronze');ring(.005,.13,.31,'#e3b479','glow');ring(.172,.155,.038,'#7f7b60','bronze');
  const hood=new T.LatheGeometry([[.04,0],[.18,.012],[.20,.034],[.144,.061],[.071,.143],[.064,.160]].map(([r,h])=>new T.Vector2(r,h)),8);
  b.add(hood,'bronze','#66776d',x,y+.18*k,z,k,k,k);hood.dispose();
  for(let j=0;j<6;j++){let a=j*Math.PI/3,dx=.133*k*Math.cos(a),dz=.133*k*Math.sin(a);
    b.beam(x+dx,y-.147*k,z+dz,x+dx,y+.166*k,z+dz,.018*k,'#726d50','bronze');}
  ring(-.008,.136,.019,'#756e55','bronze');b.orb(x,y-.222*k,z,.048*k,.082*k,.048*k,'#a29166','bronze');
}
function shrinePortico(b){
  // Karahafu-inspired bow gable, extruded into the covered approach. A real
  // timber underside, folded copper edge and gable-end ornament are separate.
  const w=3.73,back=-3.82,front=-.86,p=(u,v,dy=0)=>{
    const x=(u-.5)*w,au=Math.abs(u-.5)*2;
    const bow=.81*Math.exp(-au*au*4.8)+.095*au**3;
    return [x,3.23+bow+.16*(1-v)+dy,back+(front-back)*v];};
  const gable=(top,bot,cat,col)=>{
    const pos=[],idx=[],n=32;
    for(let k=0;k<=n;k++){let u=k/n;pos.push(...p(u,1,top),...p(u,1,bot));}
    for(let k=0;k<n;k++){let j=k*2;idx.push(j,j+1,j+2,j+1,j+3,j+2);}
    const g=quadGeometry(pos,idx);b.add(g,cat,col,0,0,0);g.dispose();};
  const top=[],idx=[],uv=[];for(let j=0;j<5;j++)for(let i=0;i<=32;i++){
    top.push(...p(i/32,j/4));uv.push(i/32*(w/2),j/4*1.8);
    if(j<4&&i<32){let a=j*33+i;idx.push(a,a+33,a+1,a+1,a+33,a+34);}}
  const skin=quadGeometry(top,idx);skin.setAttribute('uv',new T.Float32BufferAttribute(uv,2));b.add(skin,'metal','#596b5e',0,0,0);skin.dispose();
  gable(-.006,-.155,'lacquer','#994532');gable(.018,-.04,'metal','#717665');
  for(let k=0;k<16;k++){
    let a=p(k/16,1,-.119),d=p((k+1)/16,1,-.119);b.beam(...a,...d,.043,'#ae8f58','metal');
    let u=(k+.45)/16,rr=p(u,1,-.19),nn=p(u,.48,-.19);b.beam(...rr,...nn,.085,'#774938','wood',.086,true);
  }
  for(let s of [-1,1]){let x=s*1.40;b.cyl(x,.20,-1.18,.169,.26,'#8a8a78');b.cyl(x,1.76,-1.18,.111,2.97,'#a34e38','lacquer');
    b.box(x,3.07,-1.18,.34,.11,.43,'#744e3b','wood');b.box(x,3.19,-1.18,.57,.107,.52,'#a86b45','wood');b.hit(x,-1.18,.27,.30);}
  b.box(0,3.17,-1.23,2.88,.146,.22,'#8d4631','lacquer');
  // Hand-carved circular fitting beneath the crest is a fictional swallow-flower.
  for(let j=0;j<8;j++){const a=j*Math.PI/4;b.orb(.087*Math.cos(a),3.97+.069*Math.sin(a),front+.013,.058,.052,.025,'#b39a62','metal');}
  b.orb(0,3.97,front+.038,.062,.052,.021,'#d0b278','metal');
  for(let j=0;j<2;j++){let h=.14+j*.13,zz=-1.23-j*.34;b.box(0,h*.5,zz,2.53,h,.36,'#908f80');b.floor(0,zz,2.54,.36,h);}
}

// Continuous kasagi/shimaki sweep: a slight crown at both ends, narrow eased
// edges, dark cap, and visible joinery. Segmented boxes caused gaps at the eaves.
function torii(b,z){
  const q=new T.Quaternion(),u=new T.Vector3(0,1,0),c=C.vermilion;
  const postGeom=new T.LatheGeometry([[.34,0],[.353,.02],[.352,.16],[.324,.53],[.281,3.71],[.300,4.53],[.312,4.60]].map(([r,h])=>new T.Vector2(r,h)),36);
  for(let s of [-1,1]){
    const x=s*2.71;q.setFromUnitVectors(u,new T.Vector3(-s*.039,1,0).normalize());
    b.add(postGeom,'lacquer',c,x,.13,z,1,1,1,0,q);
    b.cyl(x,.17,z,.383,.34,'#3c3b36','metal',.383,true);b.cyl(x,.353,z,.362,.042,'#59594d','metal',.362,true);
    b.hit(x,z,.73,.75);
    b.cyl(x-s*.173,4.68,z,.358,.107,'#634234','lacquer',.358,true);
    for(let yy of [3.73,3.93])b.orb(x-s*.145,yy,z+.238,.061,.053,.04,'#765032','metal');
  }
  postGeom.dispose();
  const rail=(r,y,sy,sz,mat,col,slope=0)=>{
    const segments=32,vertices=[],inds=[],section=[[-.44,-.5],[.44,-.5],[.5,-.36],[.5,.36],[.44,.5],[-.44,.5],[-.5,.36],[-.5,-.36]];
    for(let i=0;i<=segments;i++){
      const x=(i/segments*2-1)*r,lift=.235*(Math.abs(x)/r)**2.65;
      for(const [zz,yy] of section)vertices.push(x,y+lift+sy*yy+(slope?Math.abs(zz)*slope:0),z+sz*zz);
    }
    for(let i=0;i<segments;i++)for(let j=0;j<8;j++){
      const a=i*8+j,m=i*8+(j+1)%8;inds.push(a,a+8,m,m,a+8,m+8);}
    for(let j=1;j<7;j++)inds.push(0,j,j+1,segments*8,segments*8+j+1,segments*8+j);
    const g=quadGeometry(vertices,inds);b.add(g,mat,col,0,0,0);g.dispose();
  };
  rail(4.20,4.84,.32,.49,'lacquer',c);rail(4.26,5.028,.137,.59,'metal','#302f2d',-.045);
  b.box(0,3.85,z,7.14,.303,.32,c,'lacquer');b.box(0,4.29,z,.375,.67,.22,c,'lacquer');
}

function court(b,region){
  // Float the inset finish only a few centimetres above the level courtyard
  // pavement. Earth does not climb to the top of the adjacent timber foundation.
  const tokyo=region==='tokyo',bounds=tokyo?[-6.1,5.4,-2.26,4.32]:[-6.7,4.3,-1.72,4.54];
  const [x0,x1,z0,z1]=bounds,rng=noise(tokyo?16731:31087),h=.044;
  const tintPos=[],pale=[],ix=[],nx=30,nz=20;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz,v=(z-.20)/4.28;
    const path=tokyo?0:-2.37+2.57*v+.10*Math.sin(v*6.2),dist=Math.abs(x-path);
    // Compacted route pushed smooth near the threshold, runoff-darkened eaves
    // and mild mottled clay/sand elsewhere. Keep colour drift subtle.
    const worn=Math.exp(-dist*dist/1.03);
    const edge=Math.min(Math.abs(x-x0),Math.abs(x-x1),Math.abs(z-z0));
    let moisture=(1-Math.min(1,edge/.66))*.094;
    moisture+=.09*Math.exp(-((x-2.0)**2/.61+(z+1.28)**2/.58));
    const drift=.043*Math.sin(x*1.19+z*1.51)+.024*Math.cos(z*2.45-x*.93)+.020*Math.sin(x*5.73+z*.72);
    const value=Math.max(.74,Math.min(1.15,.94+.13*worn-moisture+drift+(rng()-.5)*.022));
    tintPos.push(x,h,z);pale.push(value,value*(1-.017*moisture),value*(1+.021*moisture));
    if(i<nx&&j<nz){const q=j*(nx+1)+i;ix.push(q,q+nx+1,q+1,q+1,q+nx+1,q+nx+2);}
  }
  const g=quadGeometry(tintPos,ix);g.setAttribute('color',new T.Float32BufferAttribute(pale,3));
  b.add(g,'grit',tokyo?'#858579':'#99866e',0,0,0);g.dispose();
  // Flush edge-set granite kerbs with isolated chips and individual aggregate.
  for(let end of [-1,1]){
    const x=end<0?x0:x1;const n=Math.ceil((z1-z0)/.73);
    for(let j=0;j<n;j++){let step=(z1-z0)/n;b.box(x,.049,z0+step*(j+.5),.14,.101,step-.011,j%3?'#888777':'#989480');}
  }
  for(let j=0;j<240;j++){
    const side=j%2?-1:1,x=(side<0?x0:x1)-side*(.09+rng()**2*.64),z=z0+(z1-z0)*rng();
    let s=.026+.043*rng();b.add(unit.stone,'mineral',['#967f66','#a49c83','#807d70','#a7a28f'][j%4],x,.047,z,s,rng()*.016+.013,s*(.67+rng()*.50),rng()*3);
  }
  // Grit and old broken tile chips gather along the two workyard corners,
  // not a regular dotted ring around every sandstone step.
  if(!tokyo)for(let k=0;k<125;k++){
    const sign=k%2?1:-1,x=sign*(2.8+rng()*1.9),z=z0+.07+rng()**1.8*1.42,sz=.012+rng()*.035;
    b.add(unit.stone,'mineral',k%3?'#8d7f6c':'#8c816e',x,.046,z,sz,.008+rng()*.009,sz*(.6+rng()*.7),rng()*4);
  }
}

function shrine(b){
  court(b,'tokyo');
  const z=3.8;
  torii(b,z);
  b.box(0,.21,-4.70,8.4,.40,5.45,C.stone);b.box(0,1.90,-6.86,6.8,3.16,.19,C.stucco);for(let s of [-1,1])b.box(s*3.31,1.90,-4.95,.20,3.16,4.0,C.stucco);b.hit(0,-4.8,8.3,5.30);
  posts(b,0,-4.70,7.5,4.2,3.41,C.vermilion);b.box(0,3.40,-2.5,8.4,.38,.35,C.vermilion,'wood');
  for(let x of [-2.44,2.44]){gridWindow(b,x,1.89,-2.92,1.68,2.19,C.darkWood,'#cfb48c');}
  b.box(0,.54,-4.64,6.58,.27,4.0,'#795334','wood');b.box(0,2.0,-6.70,5.99,2.71,.06,'#682f24','wood');
  for(let x of [-1.32,1.32]){b.box(x,1.93,-2.94,.18,2.77,.34,'#813623','wood');bronzeLamp(b,x,2.48,-4.84,1.1);}b.box(0,.93,-5.62,2.96,.62,.56,'#744a2f','wood');
  for(let x of [-.92,-.42,.43,.91]){b.cyl(x,1.32,-5.6,.12,.16,'#c6a06c','glaze');}
  roof(b,0,-4.65,9.6,6.5,3.54,2.45,'#3c4745',0,.42);shrinePortico(b);
  for(let i of [-1,1]){stoneLantern(b,i*2.6,-.35);bronzeLamp(b,i*3.2,2.64,-2.19,1.19);}
  b.beam(0,3.38,-2.15,0,1.10,-2.15,.07,'#aa8565','wood');b.orb(0,3.22,-2.15,.18,.15,.18,C.brass,'metal');
  for(let i=0;i<7;i++)b.box(0,.033,6.7-i*1.13,1.76,.065,1.02,i%2?'#7c7b73':'#868479');
  tree(b,-7.05,2.2,'cherry',1.23,11);tree(b,6.96,-4.0,'cherry',1.10,87);
  for(const s of [-1,1]){const xx=s*6.4;
    b.box(xx,.315,-.5,4.0,.63,.50,'#827f70');boundaryStones(b,xx,-.5,4.0,.60,1);
    b.box(xx,.65,-.5,4.12,.09,.61,'#9c9a88');b.hit(xx,-.5,4.03,.50);
    for(let j=0;j<5;j++)groundFan(b,xx-1.40+j*.57,-.12,.46+(j%2)*.18,1271+j*647+s*41,.07,'fern');
  }
  // The rope hangs in a catenary; its small folded paper strips read in silhouette.
  const rope=t=>[-2.62+5.24*t,3.44-.32*4*t*(1-t),z+.085];
  for(let k=0;k<14;k++)b.beam(...rope(k/14),...rope((k+1)/14),.062,'#ba9866','wood');
  for(let k of [.14,.32,.51,.69,.87]){
    const [xx,yy,zz]=rope(k);b.beam(xx,yy,zz,xx+.04,yy-.19,zz,.045,'#d7c6a6','wood');
    for(let j=0;j<3;j++){b.box(xx+(j%2?-.036:.035),yy-.16-j*.083,zz+.012,.136,.092,.023,'#e9dfbe');}
  }
  // Eave brackets, exposed rafter tails, a wall of votive plaques and the slotted
  // offering box let the hall still read as a shrine without a literal replica.
  for(let k=-7;k<=7;k++){
    const xx=k*.54;b.beam(xx,3.43,-2.70,xx,3.55,-1.60,.094,'#794d39','wood',.105,true);
    if(k%3===0){b.box(xx,3.33,-2.36,.40,.15,.64,C.darkWood,'wood');b.box(xx,3.21,-2.46,.22,.17,.33,'#a36b47','wood');}
  }
  b.box(0,.69,-1.87,1.74,.58,.69,'#88573c','wood');b.box(0,1.00,-1.87,1.87,.12,.80,'#533e30','wood');
  for(let k=-4;k<=4;k++)b.box(k*.175,1.09,-1.87,.063,.06,.65,'#c09768','wood');
  b.box(0,.62,-1.507,.30,.29,.029,'#bd9c61','metal');b.hit(0,-1.86,1.83,.72);
  let rx=-4.85,rz=1.48;b.box(rx,1.54,rz,1.94,1.04,.14,'#8b6245','wood');
  for(let xx of [-.83,.83])b.box(rx+xx,.84,rz,.13,1.67,.17,C.darkWood,'wood');
  roof(b,rx,rz,2.32,.93,2.06,.39,'#566258',0,.06);
  for(let j=0;j<2;j++)for(let k=0;k<6;k++){
    const xx=rx-.7+k*.28,yy=1.76-j*.37;
    b.box(xx,yy,rz+.105,.21,.23,.047,j%2?'#c49b68':'#d1b584','wood');b.box(xx,yy+.105,rz+.13,.09,.055,.035,C.brass,'metal');
  }b.hit(rx,rz,1.90,.22);
  const petals=noise(125);for(let k=0;k<40;k++){
    const px=petals()*2-1,pz=petals()*2-1;b.add(unit.stone,'foliage',k%3?'#d9abac':'#bc8b9a',-5.7+px*2.7,.057+.005*(k%3),1.71+pz*2.2,.055+petals()*.035,.009,.044,petals()*3);
  }
  b.sign(0,4.16,z+.222,.90,.55,'燕','TSUBAME','#243d39','#ddc386');b.sign(-3.37,1.22,1.39,1.15,.71,'境内','SHRINE COURT','#463b32','#e8d9b7');
}

function brickMarket(b){
  // JR East's historic arches support a contemporary market. The opening
  // has masonry face rings, separate concrete intrados and a walkable room
  // behind it; it is no longer a wall painted to resemble a shop.
  const y0=2.22,ro=2.60,ri=2.20,depth=4.80,z0=-2.5;
  const voussoir=(cx,a,c,near,far,r0,r1,color,mat)=>{
    const p=[];
    for(const zz of [near,far])for(const [r,t] of [[r0,a],[r1,a],[r1,c],[r0,c]])p.push(cx+Math.cos(t)*r,y0+Math.sin(t)*r,zz);
    const q=quadGeometry(p,[0,1,2,0,2,3,4,6,5,4,7,6,0,3,7,0,7,4,1,5,6,1,6,2,0,4,5,0,5,1,3,2,6,3,6,7]);
    const g=q.toNonIndexed();q.dispose();g.computeVertexNormals();b.add(g,mat,color,0,0,0);g.dispose();
  };
  for(const [i,x] of [-5.8,0,5.8].entries()){
    const front=z0+depth*.5,back=z0-depth*.5;
    // Two carmine rings at each visible end, with restrained brick grout.
    for(let j=0;j<32;j++){
      const a=j*Math.PI/32+.0015,c=(j+1)*Math.PI/32-.0015,shade=tint(C.brick,.83+((j*11+i)%7)*.046);
      voussoir(x,a,c,front+.018,front-.24,ri,ro,shade,'brick');
      voussoir(x,a,c,back+.24,back-.018,ri,ro,shade,'brick');
    }
    // Thin concrete-vault sections retain a believable rolled silhouette and
    // subtly varying construction joints along the tunnel.
    for(let j=0;j<17;j++)voussoir(x,j*Math.PI/17-.00015,(j+1)*Math.PI/17+.00015,front-.235,back+.235,ri,ro,
      j%4?'#a69781':'#b3a58e','mineral');
    // The curved masonry spandrel fills the structural gaps above the
    // face rings; a continuous rear wall closes the vault behind retail.
    for(let s of [-1,1]){
      const zz=s>0?front-.09:back+.09,verts=[],ids=[],n=32;
      for(let k=0;k<=n;k++){
        const xx=x-ro+2*ro*(k/n),yy=y0+Math.sqrt(Math.max(0,ro*ro-(xx-x)**2));
        verts.push(xx,yy-.028,zz,xx,5.18,zz);
        if(k<n){let a=k*2;if(s>0)ids.push(a,a+2,a+1,a+1,a+2,a+3);else ids.push(a,a+1,a+2,a+1,a+3,a+2);}
      }
      const g=quadGeometry(verts,ids);b.add(g,'brick','#a27059',0,0,0);g.dispose();
    }
    b.box(x,2.37,back+.12,4.40,4.74,.21,'#83705b','stucco');b.hit(x,back+.12,4.4,.24);
    b.box(x,.36,back+.256,4.35,.48,.064,'#92816a','wood');
    // Floor extends through the opening into the shallow raised boardwalk.
    b.floor(x,-.79,4.34,8.13,.074);b.box(x,.026,-.79,4.34,.051,8.13,'#695844','finishedWood');
    const planks=noise(i*6383+18),plank=4.34/15;
    for(let k=0;k<15;k++){
      const px=x-2.17+(k+.5)*plank,cut=.2+planks()*1.8,split=-1.45+cut;
      const ends=[-4.855,split,3.275];
      for(let m=0;m<2;m++){
        const len=ends[m+1]-ends[m]-.012,z=(ends[m+1]+ends[m])*.5;
        b.box(px,.036,z,plank-.009,.072,len,['#8e7151','#927859','#9a7e5d','#a58b68','#8a7356'][Math.floor(planks()*5)],'finishedWood');
      }
    }
    // Slender steel frontage carries a small canopy and glass to one side;
    // the opposite leaf is held open, leaving a 1.30–1.7m passage.
    const hand=i===1?-1:1;
    for(let s of [-1,1]){
      b.box(x+s*2.02,1.62,front+.03,.072,3.23,.073,'#4c544e','metal');
      b.box(x+s*1.95,.17,front+.03,.19,.19,.22,'#8f8273');
    }
    b.box(x,3.12,front+.05,4.15,.102,.11,'#555b52','metal');
    b.box(x+hand*1.12,1.55,front+.006,1.75,2.72,.031,'#9aa59b','glazing');
    for(let k=0;k<=2;k++)b.box(x+hand*(.29+.83*k),1.56,front+.035,.044,2.76,.072,'#56584e','metal');
    for(let k=0;k<2;k++)b.box(x+hand*1.11,.22+k*1.31,front+.035,1.76,.043,.070,'#56584e','metal');
    b.hit(x+hand*1.12,front,1.76,.09);
    b.box(x+hand*1.1,2.95,front+.28,1.89,.43,.31,'#685443','wood');
    b.sign(x+hand*1.1,2.94,front+.447,1.74,.348,['古書','喫茶','工房'][i],['BOOKS','COFFEE','WORKSHOP'][i],'#493a2d','#f2e1b9');
    b.box(x-hand*1.88,1.42,front-.48,.065,2.62,.77,'#7e6f58','wood');
    b.hit(x-hand*1.88,front-.48,.085,.79);
    for(let j=0;j<3;j++){
      b.box(x,4.03,back+.80+j*1.30,.11,.087,.11,'#5b5244','metal');
      b.box(x,3.91,back+.80+j*1.30,.67,.10,.15,'#55584f','metal');
      b.box(x,3.85,back+.80+j*1.30,.54,.04,.105,'#f3dfa5','bulb');
    }
    b.practical(x,3.72,-2.56,i===1?0xffc58d:0xffdbad,27,5.8);
  }
  for(const x of [-8.7,-2.9,2.9,8.7]){
    b.box(x,3.48,z0,1.045,2.66,depth,'#936951','brick');
    b.box(x,1.1,z0,1.47,2.2,depth,C.brick,'brick');b.box(x,2.15,z0,1.54,.19,depth+.14,'#ab8c79');
    b.hit(x,z0,1.47,depth);
    // Stone footing, downspout, plaque and the mortar stringcourse are each
    // real relief. Not every arch has the same pipes and signage.
    b.box(x,.16,z0,1.56,.32,depth+.18,'#8b8577');
    b.box(x,2.3,z0+depth*.5,1.41,.103,.16,'#978574');
    if(x>0){b.cyl(x+.37,2.51,z0+depth*.5+.102,.045,5.0,'#5c625c','metal');
      for(let j=0;j<4;j++)b.box(x+.37,.62+1.16*j,z0+depth*.5+.108,.16,.041,.09,'#646b65','metal');}
  }
  const front=z0+depth*.5;
  b.box(0,5.00,z0,18.86,.74,depth+.23,'#a0765e','brick');
  b.box(0,5.37,z0,19,.14,depth+.54,'#938c7d');b.box(0,5.49,z0,19.08,.16,depth+.57,C.stone);
  for(let x=-9;x<=9;x+=.52)b.box(x,5.60,z0,.17,.13,2.55,C.darkWood,'wood');
  for(const dz of [-.76,.76])b.box(0,5.73,z0+dz,19.5,.12,.12,'#7a817d','metal');
  railing(b,-9.45,z0+2.55,9.45,z0+2.55,.90,5.54,C.ink);
  railing(b,-9.45,z0-2.55,9.45,z0-2.55,.90,5.54,C.ink);
  bench(b,-7.0,5.03,2.30);b.sign(0,5.15,front+.128,3.15,.43,'高架市場','RAIL MARKET','#3b413b','#dfccab');
}
function cable(b,x1,y1,z1,x2,y2,z2,sag){
  for(let i=0;i<8;i++){const f=t=>[x1+(x2-x1)*t,y1+(y2-y1)*t-4*sag*t*(1-t),z1+(z2-z1)*t];
    b.beam(...f(i/8),...f((i+1)/8),.044,'#33383b','metal');}
}
function radio(b){
  const palette=['#8a7766','#899393','#a89b85'],mat=['brick','mineral','stucco'];
  for(let i=0;i<3;i++){
    const x=(i-1)*5.1,z=-2.6-i*.50,w=4.92,h=[9.2,15.5,11.3][i],front=z+3.38;
    // 3m ground-level retail cavity; the heavier offices are above the shop.
    // The shop is reachable from its open service door, with independent
    // rear room/columns collision rather than a single solid tower collider.
    b.box(x,(h+2.93)*.5,z,w,h-2.93,6.7,palette[i],mat[i]);
    b.box(x,1.47,z-1.21,w,2.93,4.28,palette[i],mat[i]);b.hit(x,z-1.21,w,4.28);
    for(let s of [-1,1]){
      b.box(x+s*2.36,1.47,front-1.14,.20,2.94,2.36,i===0?'#886551':'#8c8271','brick');
      b.box(x+s*2.245,1.50,front-1.14,.029,2.80,2.31,'#b9a98d','stucco');
      b.box(x+s*2.218,.45,front-1.14,.044,.72,2.30,i===1?'#6e5a45':'#8c755a','finishedWood');
      b.box(x+s*2.198,.82,front-1.14,.062,.065,2.31,'#80684e','wood');
      b.hit(x+s*2.36,front-1.14,.22,2.36);
    }
    b.floor(x,front-1.15,w-.42,2.38,.067);b.box(x,.033,front-1.15,w-.42,.066,2.38,'#9c8e78');
    for(let j=0;j<9;j++)b.box(x-2.22+j*.503,.070,front-1.14,.008,.008,2.31,'#8f8270');
    b.box(x,1.48,front-2.321,w-.41,2.81,.038,'#b9a98d','stucco');
    b.box(x,.126,front-2.286,w-.41,.20,.037,'#77654e','wood');
    const stories=Math.floor((h-2.93)/2.60)+1,rand=noise(2187+i*63);
    for(let j=0;j<stories;j++){
      const y=4.15+j*2.61;if(y+.79>h-.14)continue;
      const shade=i===0?'#564b41':i===1?'#606c69':'#756e5d';
      for(let side of [-1,1]){
        const wx=x+side*1.08,dim=i===1?1.47:1.63,ht=i===2?1.51:1.39,
          tone=['#6f8b8a','#9e9f89','#71807c','#687777'][Math.floor(rand()*4)];
        b.box(wx,y,front,dim+.17,ht+.17,.098,shade,'metal');gridWindow(b,wx,y,front+.063,dim,ht,shade,tone);
        b.box(wx,y-ht*.54,front+.08,dim+.24,.087,.27,i===1?'#9b9789':'#9a8e7d');
        if(i===0&&j%2===0&&side<0){
          curtain(b,wx,y-.19,front+.093,dim*.88,ht*.60,'#aaa78e',j+3);
        }
        // Back and side-facing apertures on distinct axes; passers behind
        // the landmark see offices, pipes, mounting plates and service doors.
        const cz=z+(side*.91),back=z-3.37;
        if(j%2||i!==1){
          b.box(x+side*1.09,y,back,dim+.16,ht+.16,.095,shade,'metal');
          b.box(x+side*1.09,y,back-.066,dim,ht,.040,tone,'pane');
          for(let k=0;k<3;k++)b.box(x+side*1.09+(k-1)*dim*.46,y,back-.095,.045,ht+.05,.052,shade,'metal');
        }
        if((i===0&&side<0)||(i===2&&side>0)||(j%3===1)){
          const xx=x+side*2.475;b.box(xx,y,cz,.083,ht+.13,dim+.20,shade,'metal');
          b.box(xx+side*.062,y,cz,.034,ht,dim,tone,'pane');
          b.box(xx+side*.091,y-.70,cz,.24,.087,dim+.18,'#9e9987');
          b.box(xx+side*.08,y,cz,.065,.047,dim+.03,shade,'metal');
          for(let k=0;k<3;k++)b.box(xx+side*.081,y,cz+(k-1)*dim*.46,.067,ht+.05,.044,shade,'metal');
        }
      }
      b.box(x,y+.93,front,w,.13,.22,i===1?'#a9a69a':'#847b6c');
      // Brass/stainless service escape balcony on a few offices.
      if(j%2===i%2&&i!==2){
        b.box(x+1.06,y-.75,front+.36,1.93,.12,.67,'#97978a');
        b.box(x+1.06,y-.10,front+.67,1.90,.056,.071,'#697671','metal');
        for(let k=0;k<7;k++)b.box(x+.21+k*.282,y-.42,front+.67,.027,.66,.029,'#69726b','metal');
      }
      if(i===1&&j%2===0){
        b.box(x-1.74,y-.47,front+.21,.56,.43,.30,'#9d9d91','metal');
        for(let k=0;k<5;k++)b.box(x-1.74,y-.62+k*.077,front+.366,.47,.021,.012,'#69716c','metal');
        b.beam(x-1.43,y-.66,front+.12,x-1.34,y-.88,front+.058,.030,'#72736a','metal');
      }
    }
    b.box(x,h+.13,z,w+.10,.26,6.79,C.shadow);b.box(x+.55,h+.60,z-.45,2.36,1.0,1.64,C.slate,'metal');
    for(let k=0;k<8;k++)b.box(x+.55,h+.38+k*.08,z+.38,2.13,.035,.034,'#343e40','metal');
    b.cyl(x-.8,h+1.32,z+1.18,.053,2.6,C.shadow,'metal');for(let j=0;j<5;j++)b.box(x-.8,h+2.42,z+.69+j*.24,1.3-j*.12,.039,.04,C.shadow,'metal');
    // Rear service door, lintel, meter enclosure and utility conduit.
    let bx=x+.85,back=z-3.36;b.box(bx,1.18,back,1.18,2.34,.13,'#66594a','metal');
    b.box(bx,1.18,back-.071,1.01,2.12,.041,'#7f7c6c','metal');b.box(bx+.40,1.04,back-.106,.053,.17,.056,'#a19d8c','metal');
    b.box(bx,2.41,back-.128,1.48,.137,.36,'#93917e');b.box(bx-.93,1.82,back-.105,.33,.43,.19,'#929286','metal');
    b.beam(bx-.93,1.99,back-.132,bx-.93,4.57,back-.132,.043,'#74796c','metal');
    // Ground shop frame, clerestory, open left entry and a separate pane.
    for(let s of [-1,1])b.box(x+s*2.18,1.47,front+.049,.15,2.92,.21,'#655d4c','wood');
    b.box(x,2.67,front+.028,4.25,.421,.205,'#5f6255','metal');
    b.box(x+1.10,1.36,front+.025,1.85,2.56,.027,'#a1ada0','glazing');
    for(let s of [-1,0,1])b.box(x+1.10+s*.92,1.42,front+.060,.06,2.68,.098,'#535d54','metal');
    b.box(x+1.10,1.0,front+.069,1.87,.052,.088,'#77786c','metal');b.hit(x+1.10,front+.04,1.87,.12);
    b.box(x-.18,1.40,front+.07,.076,2.75,.10,'#5b6257','metal');b.hit(x-.18,front+.05,.10,.14);
    // Original single interior recess texture occurs only on the back of
    // one room; its physical counters/containers occupy actual near space.
    if(i===1){
      const sx=x+.83,sz=front-2.198;
      b.inlay('tokyo-electronics',sx,1.76,sz,1.76,1.62,0,[0,0,1,1]);
      for(let side of [-1,1])b.box(sx+side*.91,1.76,sz+.121,.071,1.69,.30,'#977855','finishedWood');
      for(let y of [.913,1.46,2.03,2.60])b.box(sx,y,sz+.18,1.90,.066,.37,'#8b7255','finishedWood');
      b.box(sx,1.76,sz+.37,1.71,1.61,.018,'#b1b9aa','glazing');
    }
    if(i===2)b.inlay('tokyo-izakaya',x-1.12,1.65,front-2.206,1.49,1.51,0,[.24,.47,.91,.98]);
    b.box(x+.04,2.90,front+.36,4.95,.55,.96,['#787764','#43595e','#a76c61'][i],'metal');
    b.sign(x+.04,2.94,front+.854,4.38,.40,['光電社','ラジオ','茶房'][i],['OPTICAL PARTS','RADIO WORKS','TEA ROOM'][i],'#273e48','#e9d5ab');
    b.box(x-1.0,2.47,front+.60,1.07,.079,.18,'#5a5d4f','metal');b.box(x-1.0,2.41,front+.60,.91,.04,.12,'#f1d7a1','bulb');
    b.practical(x-1.0,2.30,front+.54,0xffd5a0,22,4.8);b.practical(x+.91,2.48,front-1.58,0xe7d5a4,17,4.2);
    const sx=x-1.90,sy=h*.60;b.box(sx,sy,front+.52,.90,3.76,.54,C.ink,'metal');b.sign(sx,sy,front+.797,.77,3.56,['部品','電波','珈琲'][i],['01','02','03'][i],['#a7463f','#256477','#dec79a'][i],i===2?'#3e4546':'#ffebba',0,true);
  }
  // Drink service cabinet shares the ordinary parcel geometry recipe;
  // merchandise, payment hardware and dark retrieval port have real depth.
  const vendingBatch={put:(mat,_shape,x,y,z,w,h,d,c,_rx,yaw)=>b.box(x,y,z,w,h,d,c,mat==='neutral'?'enamel':mat==='glow'?'bulb':mat,yaw)};
  vendingCabinet(vendingBatch,7.46,0,2.83,.08,'#d5d3c5');b.hit(7.46,2.83,1.01,.82);
  vendingCabinet(vendingBatch,8.55,0,2.87,-.07,'#92a19a',false);b.hit(8.55,2.87,1.01,.82);
  b.cyl(-8.0,3.15,3.4,.15,6.3,'#736d63');b.hit(-8.0,3.4,.32,.32);b.box(-8,5.68,3.4,1.52,.15,.14,C.ink,'metal');
  for(let i=0;i<3;i++)cable(b,-8.6+i*.45,5.83,3.4,8.9,7.2,-1+i*.4,.85);
  for(let x=-8.9;x<8.9;x+=1.05)b.box(x,.027,3.89,.83,.055,.075,'#ae9b79');
}

// One continuous curtain panel, with several gathered waves in relief. Ends
// are slightly drawn together at the header; no coplanar overlapping strips.
function curtain(b,x,y,z,w,h,tone,seedNo){
  const vertices=[],indices=[],uv=[],nx=32,ny=5;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny;
    const hem=.009*Math.sin(u*9.7+seedNo)+.007*Math.sin(u*30+seedNo*.7);
    const wave=.007*Math.sin(u*35+seedNo)+.0026*Math.cos(u*68+v*.61);
    vertices.push(x+(u-.5)*w*(.97+.03*v),
      y+h*(.5-v)+hem*v,z+.025+wave*(.62+.38*v));uv.push(u,1-v);
    if(i<nx&&j<ny){let a=j*(nx+1)+i,d=a+nx+1;indices.push(a,d,a+1,a+1,d,d+1);}
  }
  const g=quadGeometry(vertices,indices);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  b.add(g,'fabric',tone,0,0,0);g.dispose();
}
function stoneGate(b){
  for(let side of [-1,1]){
    let x=side*5.35,z=-1.8;
    b.box(x,3.22,z,5.86,6.44,10.2,'#b37c65','brick');b.hit(x,z,5.86,10.2);
    b.box(x,.48,z,5.99,.95,10.27,C.shadow);
    for(let i=-1;i<=1;i++){
      let wx=x+i*1.71,style=(side===-1?1:3)+i,front=z+5.14;
      const frame=['#665345','#55483e','#55493c','#3e423a','#68594c'][style];
      const palette=['#536664','#b09e80','#53656a','#81938b','#8e8c79'];
      gridWindow(b,wx,4.54,front,1.16,1.82,frame,palette[style]);
      if(style===1||style===4){
        // Drawn lace/linen: an occasional quiet, opaque private room among
        // the sky-reflecting panes. Outer trim and actual mullions remain.
        for(const s of [-1,1]){
          curtain(b,wx+s*.28,4.40,front+.026,.49,1.46,s===-1?'#bdb198':'#b7aa8f',style+s*3);
        }
      }
      for(let s of [-1,1]){
        let closed=style===2&&s===-1,sw=closed?.48:.21,sx=wx+s*(closed?.34:.714),paint=style===4?'#676f66':'#4e6151';
        if(style===0&&s===1)continue; // the lost shutter's surviving hinges
        b.box(sx,4.54,front+.05,sw,1.83,.10,paint,'wood');
        for(let k=-5;k<=5;k++)b.box(sx,4.54+k*.146,front+.11,sw-.035,.031,.036,'#78806b','wood');
      }
      if(style===0)for(let y of [3.88,5.18])b.box(wx+.64,y,front+.055,.12,.031,.06,'#69685a','metal');
      b.box(wx,3.55,z+5.17,1.54,.15,.30,style===3?'#a99881':'#c4ab90');
    }
    b.box(x,6.4,z,6.05,.27,10.33,C.stone);
    roof(b,x,z,10.75,6.46,6.59,1.5,'#474e50',Math.PI*.5,.04);
  }
  for(let s of [-1,1]){
    let x=s*2.26;b.box(x,1.85,3.8,.59,3.7,.92,'#c8b79b');b.box(x,.25,3.8,.86,.5,1.13,C.shadow);
    for(let i=0;i<5;i++)b.box(x,.80+i*.53,4.277,.63,.07,.08,'#b09c84');
    b.box(x,3.63,3.8,.90,.31,1.11,'#bdaa8b');b.hit(x,3.8,.80,1.0);
  }
  b.box(0,3.98,3.8,5.32,.53,1.02,'#d1c2a5');b.box(0,4.26,3.8,5.64,.14,1.14,'#938271');
  const faceForm=quadGeometry([-2.55,4.30,4.21,2.55,4.30,4.21,0,5.21,4.21,-2.55,4.30,3.50,2.55,4.30,3.50,0,5.21,3.50],[0,1,2,4,3,5,1,4,5,1,5,2,3,0,2,3,2,5,0,3,4,0,4,1]);const g=faceForm.toNonIndexed();faceForm.dispose();g.computeVertexNormals();b.add(g,'mineral','#c8b59e',0,0,0);g.dispose();
  for(let side of [-1,1]){b.beam(side*2.68,4.39,4.26,0,5.34,4.26,.14,'#e2d1b7','mineral',.25,true);b.beam(side*2.42,4.38,4.31,0,5.22,4.31,.056,'#ad9678','mineral',.12,true);}
  // Delicate carved roundel and layered pilaster capitals provide genuine
  // near relief, rather than a flat illustrative pediment silhouette.
  const medZ=4.244;
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6,x=.16*Math.cos(a),y=4.64+.16*Math.sin(a);
    b.orb(x,y,medZ,.075,.066,.035,'#ac9c81','mineral');
  }
  b.orb(0,4.64,medZ+.022,.109,.105,.039,'#c7b596','mineral');
  for(let s of [-1,1])for(let j=0;j<3;j++){
    const xx=s*(.50+j*.31),yy=4.54-(j*.062);
    b.box(xx,yy,medZ,.21,.077,.045,'#ad9d83');
    b.orb(xx+s*.09,yy+.039,medZ+.023,.049,.033,.030,'#baa889','mineral');
  }
  b.sign(0,4.05,4.327,2.85,.34,'里弄','LANE Nº 8','#353a35','#f0dbb5');
  // Tall, paneled door leaves stand open against the lane walls. The doorway is usable.
  for(let side of [-1,1]){
    let x=side*2.07;b.box(x,1.73,2.70,.155,3.32,1.87,'#46392f','wood');
    for(let k of [-1,0,1])b.box(x-side*.085,1.57+k*.83,2.7,.052,.67,1.36,'#715640','wood');
    b.box(x-side*.13,1.69,3.11,.062,.12,.12,C.brass,'metal');
    b.hit(x,2.70,.19,1.87);
    let cx=side*5.36,zz=3.321;
    // Ground-floor casements are recessed beneath the upper shutters; heavy
    // dripsills and stone lintels cast small, directional shadows in late light.
    for(let n of [-1,0,1]){
      const wx=cx+n*1.68,style=(side===-1?0:3)+n+1,fw=[1.05,1.15,.95,.96,1.13,.97][style],
        fh=[1.44,1.44,1.36,1.44,1.42,1.44][style],frame=['#6b6b58','#4e594a','#564c40','#685745','#727361','#554a3d'][style];
      b.box(wx,1.80,zz,1.32,1.77,.16,'#655249','brick');
      // The exterior proportions repeat as an ordinary shikumen row, but each
      // aperture has its own use, opacity and hardware rather than cloned plants.
      if(style===0){
        b.inlay('shanghai-shikumen',wx,1.82,zz+.169,fw,fh,0,style===0?[.115,.22,.47,.618]:[.150,.247,.433,.592]);
        gridWindow(b,wx,1.82,zz+.107,fw+.03,fh,frame,'#68716c');
      }else if(style===2){
        b.box(wx,1.82,zz+.102,fw,fh,.085,'#605a4a','wood');
        for(let side of [-1,1]){
          b.box(wx+side*fw*.24,1.82,zz+.17,fw*.45,fh-.076,.068,'#5f6654','wood');
          for(let j=0;j<10;j++)b.box(wx+side*fw*.24,1.24+j*.128,zz+.215,fw*.40,.033,.046,'#7a7d65','wood');
          for(const y of [1.17,2.44])b.box(wx+side*fw*.43,y,zz+.235,.11,.044,.032,'#534d42','metal');
        }
        b.box(wx,1.77,zz+.239,.076,.24,.025,'#a3895b','metal');
      }else{
        const y=1.82,face=zz+.11;
        const dark=style===5?'#383e35':'#625449';b.box(wx,y,face-.006,fw,fh,.075,dark,'pane');
        for(const z of [-1,1]){
          b.box(wx+z*fw*.5,y,face+.066,.092,fh+.078,.117,frame,'wood');
          b.box(wx,y+z*fh*.5,face+.067,fw+.08,.086,.118,frame,'wood');
        }
        b.box(wx,y,face+.075,.044,fh,.067,frame,'wood');
        b.box(wx,y-.14,face+.075,fw,.044,.067,frame,'wood');
        if(style===1||style===4){
          // Handmade cafe curtain shields only waist-height; upper panes
          // are reflective glass and retain dark, non-picture interior depth.
          for(let s of [-1,1])curtain(b,wx+s*fw*.244,y-.324,face+.020,fw*.455,.569,s===1?'#bbab94':'#b6a28b',1+s);
          b.box(wx,y-.026,face+.067,fw,.035,.04,'#b8ac94','metal');
        }else if(style===3){
          // Taller shop counter with individual paper parcels behind the glass.
          b.box(wx,1.33,face+.039,fw,.06,.053,'#77604a','wood');
          for(let k=0;k<4;k++){
            const x=wx-fw*.32+k*.205,h=.135+(k%3)*.053;
            b.box(x,1.36+h/2,face+.042,.158,h,.047,k%3?'#ad9777':'#ad8266','paper');
          }
        }else{
          b.box(wx,y+.21,face+.075,fw,.043,.056,frame,'wood');
          for(let i=0;i<3;i++)b.box(wx+(i-1)*fw*.25,y,face+.076,.024,fh,.048,'#52584d','metal');
        }
        b.box(wx,y,face+.137,fw-.09,fh-.075,.012,'#84958b','glazing');
      }
      const lintel='#b5a28a';b.box(wx,2.74,zz+.03,1.48,.18,.28,lintel);
      b.box(wx,1.00,zz+.11,1.38,.133,.32,style===2?'#8f897b':'#b0a18c');
      if(style===1){b.box(wx+.28,1.60,zz+.249,.23,.28,.015,'#80715b','wood');
        b.sign(wx+.28,1.60,zz+.261,.213,.258,'茶','TEA','#dfc497','#5a523f');}
    }
    // A small tapered drain pipe, stone string course and glimpses of the life
    // inside the lane break up long, flat brick elevations.
    b.cyl(cx+side*2.53,3.13,zz+.13,.061,6.13,'#756d5c','metal');
    b.box(cx,3.27,zz,5.94,.16,.26,'#c0a581');
    for(let y of [1.49,3.08,4.72])b.box(cx+side*2.53,y,zz+.12,.17,.042,.17,'#534f49','metal');
  }
  for(let k of [-1,1]){b.box(k*1.52,4.37,4.11,1.09,.22,.33,'#aa9781');
    b.orb(k*1.62,4.57,4.11,.32,.18,.14,'#bbaa8f');b.cyl(k*2.18,4.47,3.84,.14,.29,'#a39279');}
  for(let s of [-1,1])lantern(b,s*1.68,3.17,3.9,.29,'#c95b40');
  for(let k=0;k<10;k++)b.box((k%2)*.15,.024,4.68-k*1.14,3.70,.048,1.08,k%3?'#838176':'#8b887a');
  tree(b,7.05,6.1,'plane',.78,25);bench(b,-5.7,5.40);
}
function lathe(b,x,y,z,profile,n,color,cat='mineral'){
  const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n);b.add(g,cat,color,x,y,z);g.dispose();
}
function riverGlass(b){
  const rings=13,seg=12;
  const ring=(j,i)=>{
    const t=j/rings,a=i*Math.PI*2/seg+t*.84,r=3.93*(1-.44*t)+.39*Math.sin(t*Math.PI);
    return [r*Math.cos(a),3.55+32.0*t,-2.3+r*.84*Math.sin(a)];};
  // An actual colonnaded lobby supports the sloping tower. The public zone at
  // the front has seating and a way through to the reception; service core is
  // closed independently behind it. Ground floor no longer opaque pedestal.
  b.box(0,.13,-2.3,9.18,.26,8.10,'#9d9685');
  b.floor(0,-2.3,9.18,8.10,.26);
  b.box(0,.07,1.995,3.0,.14,.54,'#9e9686');b.floor(0,1.995,3.0,.54,.14);
  b.box(0,3.10,-2.3,9.89,.34,8.86,'#767e78','metal');
  b.box(0,3.31,-2.3,9.98,.12,8.95,'#afa495','mineral');
  b.box(0,1.53,-4.78,8.81,2.48,3.02,'#988d7e','mineral');b.hit(0,-4.78,8.84,3.04);
  for(let s of [-1,1]){
    for(let z of [-3.15,-.12,1.46]){
      b.cyl(s*4.01,1.60,z,.158,2.72,'#a3a59a','metal',.158,true);b.hit(s*4.01,z,.36,.36);
      b.cyl(s*4.01,.32,z,.23,.18,'#a8a192');
    }
    // Side panels leave a corner aperture and use actual mullions.
    const x=s*4.055;b.box(x,1.61,-1.45,.025,2.52,2.70,'#9baea8','glazing');
    for(let z of [-2.75,-1.48,-.17])b.box(x,1.61,z,.085,2.61,.055,'#6b7975','metal');
    b.hit(x,-1.45,.10,2.70);
    b.box(s*2.74,1.62,1.57,1.86,2.56,.031,'#a0b2aa','glazing');
    for(let dx of [-.92,0,.92])b.box(s*2.74+dx,1.63,1.60,.056,2.66,.066,'#78817a','metal');
    b.hit(s*2.74,1.6,1.86,.11);
    b.box(s*2.74,.43,1.63,1.84,.14,.114,'#5c6861','metal');
    // Narrow lowered side-wall planter and bar to read lobby depth from the street.
    b.box(s*3.52,.83,-1.49,.72,1.14,1.77,'#8a7866','wood');b.box(s*3.52,1.43,-1.49,.80,.075,1.86,'#b0a490');
    b.hit(s*3.52,-1.49,.72,1.77);
  }
  b.box(0,1.61,-2.39,2.78,2.62,.074,'#595d57','wood');
  b.inlay('shanghai-artcafe',0,1.81,-2.338,2.29,2.33,0,[0,0,1,1]);
  for(let side of [-1,1])b.box(side*1.181,1.81,-2.16,.076,2.41,.36,'#8a7358','finishedWood');
  for(let y of [.612,1.24,1.85,2.44,2.98])b.box(0,y,-2.144,2.42,.073,.37,'#8a755d','finishedWood');
  b.box(0,.79,-1.31,2.43,.86,.67,'#a28f72','wood');b.box(0,1.24,-1.31,2.54,.107,.80,'#bbb6a5');
  b.hit(0,-1.31,2.47,.73);
  for(let s of [-1,1]){
    b.box(s*.81,1.35,-1.31,.26,.08,.23,'#77766a','metal');
    b.box(s*.80,1.49,-1.455,.25,.23,.094,'#515d59','metal');
    b.box(s*.81,1.49,-1.402,.21,.19,.013,'#8f9d87','glow');
    b.box(s*2.63,2.69,-.83,.14,.34,.14,'#5b6156','metal');
    b.orb(s*2.63,2.46,-.83,.155,.16,.15,'#e8d29a','bulb');
    b.practical(s*2.63,2.35,-.83,0xffdcad,22,5.0);
  }
  b.sign(0,2.83,2.246,3.70,.40,'江 光','RIVERGLASS','#334944','#efe1c5');
  b.box(0,2.83,2.06,3.91,.54,.34,'#4f6160','metal');
  // Faceted glazing alternates transmittance, mullions and small lighted
  // floors rather than coating the high rise in uniform painted blue metal.
  const pos=[],idx=[],tones=[];
  for(let j=0;j<rings;j++)for(let i=0;i<seg;i++){
    const a=ring(j,i),d=ring(j,i+1),e=ring(j+1,i),f=ring(j+1,i+1),v=pos.length/3;
    pos.push(...a,...d,...e,...f);idx.push(v,v+2,v+1,v+1,v+2,v+3);
    const base=.85+.12*Math.sin(i*2.3+j*.65)+.045*Math.sin(j*12.39+i*3.8);
    for(let k=0;k<4;k++)tones.push(base*.89,base,base*1.06);
    b.beam(...a,...e,i%3===0?.105:.046,i%3===0?'#c8b795':'#729899','metal');
    b.beam(...a,...d,.075,'#507479','metal');
    // Visually separate floor spandrels from the broad glass lites.
    const out=pt=>{const x=pt[0],z=pt[2]+2.3,r=Math.hypot(x,z)||1;return [pt[0]+x/r*.047,pt[1],pt[2]+z/r*.047];};
    const s0=a.map((x,k)=>x+.105*(e[k]-x)),s1=d.map((x,k)=>x+.105*(f[k]-x)),p=quadGeometry([...out(a),...out(d),...out(s0),...out(s1)],[0,2,1,1,2,3]);
    b.add(p,'metal',j%3?'#526f71':'#66807d',0,0,0);p.dispose();
    const mid1=a.map((x,k)=>(x+d[k])*.5),mid2=e.map((x,k)=>(x+f[k])*.5);b.beam(...out(mid1),...out(mid2),.039,'#617d7b','metal');
  }
  const g=quadGeometry(pos,idx);g.setAttribute('color',new T.Float32BufferAttribute(tones,3));b.add(g,'towerglass','#5b7e82',0,0,0);g.dispose();
  const top=ring(rings,0)[1];b.cyl(0,top+.04,-2.3,2.05,.12,C.ink,'metal',1.72,true);
  for(let i=0;i<seg;i++){const a=ring(rings,i),d=ring(rings,i+1);b.beam(...a,...d,.13,'#d1be93','metal');}
  for(const x of [-6.6,6.6]){b.box(x,.33,-1.8,2.25,.66,7.55,'#a9a396');b.hit(x,-1.8,2.3,7.6);
    for(let i of [-1,1])tree(b,x,-1.8+i*2.04,'plane',.62,i+87);}
  for(const x of [-5,5]){b.cyl(x,1.45,4.92,.075,2.9,C.ink,'metal');b.orb(x,2.97,4.92,.16,.24,.16,'#e7d59a','glow');b.hit(x,4.92,.18,.18);}
}

function moonWall(b,x,z,side=1){
  // A genuine, passable aperture, built as an annular wall with brick wedge joints.
  const R=2.07,r=1.40,y=1.58,d=.36;
  for(let i=0;i<30;i++){
    const a=2*Math.PI*i/30,c=2*Math.PI*(i+1)/30,p=[];
    for(const zz of [d/2,-d/2])for(const [rr,t] of [[r,a],[R,a],[R,c],[r,c]])p.push(x+rr*Math.cos(t),y+rr*Math.sin(t),z+zz);
    const g=quadGeometry(p,[0,1,2,0,2,3,4,6,5,4,7,6,0,3,7,0,7,4,1,5,6,1,6,2]);b.add(g,'mineral',i%3?'#b9b4a7':'#a8a497',0,0,0);g.dispose();
  }
  for(let s of [-1,1]){b.box(x+s*3.14,1.10,z,2.48,2.20,.39,'#e1d9be');b.box(x+s*3.14,2.24,z,2.6,.15,.57,C.tile);b.hit(x+s*2.85,z,2.35,.50);}
}
function wetSlab(b,x,z,rx,rz,bottom,top,seedNo,tone,angle=0,block=false){
  const random=noise(seedNo),n=block?8:10,outline=[];
  for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n+(block?.35:0),f=.80+.20*random(),cx=Math.cos(a),cz=Math.sin(a);
    const px=(block?Math.sign(cx)*Math.abs(cx)**.52:cx)*rx*f,pz=(block?Math.sign(cz)*Math.abs(cz)**.58:cz)*rz*f;
    outline.push([px*Math.cos(angle)-pz*Math.sin(angle),px*Math.sin(angle)+pz*Math.cos(angle)]);
  }
  const pos=[],idx=[],tintData=[],h=top-bottom;
  for(let j=0;j<4;j++)for(const [dx,dz] of outline){
    const factor=[.76,1,.96,.81][j],y=bottom+h*[0,.32,.85,1][j]-(j===3?random()*.025:0);
    pos.push(x+dx*factor,y,z+dz*factor);
    const v=[.67,.77,.95,1.03][j]*(.94+.10*random());tintData.push(v,v,v);
  }
  pos.push(x,top,z);tintData.push(1,1,1);const end=pos.length/3-1;
  for(let k=0;k<n;k++){
    const j=(k+1)%n;for(let m=0;m<3;m++){const a=m*n+k,c=m*n+j;idx.push(a,a+n,c,c,a+n,c+n);}
    idx.push(3*n+k,end,3*n+j);
  }
  const g=quadGeometry(pos,idx);g.setAttribute('color',new T.Float32BufferAttribute(tintData,3));b.add(g,'mineral',tone,0,0,0);g.dispose();
}
function bankShrub(b,x,z,scale=1,seedNo=87,base=.07){
  const rnd=noise(seedNo),tones=['#87977a','#809272','#9caa82','#829675'];
  for(let stem=0;stem<9;stem++){
    const a=stem*2.3999+rnd()*.4,h=(.22+rnd()*.31)*scale,r=(.21+rnd()*.28)*scale,dx=Math.cos(a)*r,dz=Math.sin(a)*r;
    b.beam(x,base,z,x+dx,base+h,z+dz,.024*scale,'#756c56','bark');
    for(let q=0;q<5;q++){
      const ang=a+q*1.56,card=.27+ rnd()*.16,py=base+h+(rnd()-.25)*.22*scale;
      Q.setFromEuler(E.set((rnd()-.35)*.87,ang,(rnd()-.5)*.85,'YXZ'));
      b.add(unit.card,'leaves:plane',tones[(stem+q)%4],x+dx+Math.cos(ang)*scale*.12,py,z+dz+Math.sin(ang)*scale*.12,card*scale,card*.76*scale,1,0,Q);
    }
  }
}
function groundFan(b,x,z,scale,seedNo,base=.04,type='fern'){
  const r=noise(seedNo),tones=type==='fern'?['#d3d7bf','#d7dac2','#c4cdb4']:['#d0d7b1','#d6d4b7','#bfccac'];
  // Real frond sprays are placed around one common biological root. A fan
  // bows away from that root, never a random vertical foliage billboard.
  for(let j=0;j<5;j++){
    const angle=j*2.39996+r()*.27,span=(.66+r()*.30)*scale,h=span*(type==='fern'?.70:1.07);
    const inclination=type==='fern'?(.48+r()*.26):(.13+r()*.35);
    Q.setFromEuler(E.set(inclination,angle,(r()-.5)*.20,'YXZ'));
    const spread=Math.sin(inclination)*h*.40;
    b.add(unit.card,'leaves:'+type,tones[j%3],x+Math.sin(angle)*spread,base+Math.cos(inclination)*h*.46,z+Math.cos(angle)*spread,span,h,1,0,Q);
  }
}
function boundaryStones(b,x,z,length,height=.72,front=1){
  // Raised stone cladding, irregular actual facets, and narrow recesses of
  // mortar. This is geometry on a core wall, not a stretched rock photograph.
  const r=noise(Math.floor((x+71)*919+(z+71)*241)),rows=3;
  for(let j=0;j<rows;j++){
    const base=height*j/rows,dy=height/rows-.011;
    let cursor=-length*.5+.038;
    while(cursor<length*.5-.10){
      const dx=Math.min(.28+r()*.37,length*.5-.02-cursor),xx=x+cursor+dx*.5,yy=base+dy*.5;
      const fz=z+front*(.238+r()*.012);const dep=.060+r()*.034;
      const p=[],idx=[];
      const corner=[[-.48,-.32],[-.27,-.49],[.35,-.47],[.49,-.14],[.43,.38],[.06,.49],[-.38,.46],[-.49,.14]];
      for(let j=0;j<2;j++)for(const [u,v] of corner)p.push(xx+u*dx+(.5-r())*.023,yy+v*dy+(.5-r())*.011,fz+(j?front*dep:0));
      p.push(xx+(.5-r())*.053,yy+(.5-r())*.035,fz+front*(dep+.009));
      for(let k=0;k<8;k++){const n=(k+1)%8;if(front>0)idx.push(k,n,k+8,k+8,n,n+8,k+8,n+8,16);
        else idx.push(k,k+8,n,k+8,n+8,n,k+8,16,n+8);}
      // Half of each stone lies inside the mortar core so no hollow edge.
      const g=quadGeometry(p,idx);b.add(g,'mineral',['#a59b89','#9e9382','#b4a897','#99978b','#8d8c82'][Math.floor(r()*5)],0,0,0);g.dispose();
      cursor+=dx+.014;
    }
  }
}
function hanokBoundary(b,x,z,w){
  b.box(x,.39,z,w,.78,.51,'#8f887b');
  boundaryStones(b,x,z,w,.74,1);boundaryStones(b,x,z,w,.74,-1);
  b.box(x,.79,z,w+.026,.074,.56,'#b6a38b','mineral');
  b.box(x,1.028,z,w,.40,.52,'#a48f75','brick');
  for(let i=0;i<Math.floor(w/.42);i++){
    const xx=x-w*.5+.24+i*.42;
    b.box(xx,1.038,z+.269,.381,.235,.035,'#9b694e','brick');
    // Historic stone/brick fret carries a coherent repeating architectural
    // motif, contrasting the irregular naturally cut stone below it.
    const y=1.035,f=z+.300;
    b.beam(xx-.16,y-.075,f,xx+.052,y-.075,f,.025,'#d1bda2','mineral',.027,true);
    b.beam(xx+.055,y-.075,f,xx+.055,y+.067,f,.025,'#d1bda2','mineral',.027,true);
    b.beam(xx+.055,y+.067,f,xx+.183,y+.067,f,.025,'#d1bda2','mineral',.027,true);
  }
  b.box(x,1.25,z,w+.04,.10,.59,'#998b72');
  b.box(x,1.37,z,w+.14,.12,.75,'#4e5655','ceramic');
  for(let i=0;i<Math.round(w/.215);i++){
    const xx=x-w*.5+.11+i*.215;
    b.beam(xx,1.45,z-.386,xx,1.52,z,.116,'#6b716d','ceramic');
    b.beam(xx,1.52,z,xx,1.45,z+.386,.116,'#69706b','ceramic');
  }
  b.hit(x,z,w,.51);
}
function lotus(b,x,z,r,turn,tone,bloom=false){
  // Lily/lotus leaves: distinct rounded, veined forms with a natural slit.
  // Slightly concave leaf edge casts a very different silhouette from a disc.
  const p=[x,.235,z],idx=[],uv=[.5,.5],v=16;
  for(let k=0;k<=v;k++){
    const a=.17+(Math.PI*2-.31)*k/v+turn,rr=r*(.91+.08*Math.sin(k*1.78));
    p.push(x+Math.cos(a)*rr,.224+.018*Math.sin(a*3)+.014*Math.cos(k*.8),z+Math.sin(a)*rr*.81);uv.push((Math.cos(a)+1)*.5,(Math.sin(a)+1)*.5);
    if(k<v)idx.push(0,k+2,k+1);
  }
  const g=quadGeometry(p,idx);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));b.add(g,'foliage',tone,0,0,0);g.dispose();
  if(bloom){
    const yy=.39+r*.31;
    b.beam(x,.18,z,x+.033,yy,z-.016,.017,'#71805a','foliage');
    b.orb(x+.033,yy,z-.016,.047,.050,.047,'#c7af75','foliage');
    for(let i=0;i<7;i++){const a=i*2*Math.PI/7,rad=r*.25;b.orb(x+.033+rad*Math.cos(a),yy+.035,z-.016+rad*Math.sin(a),r*.22,r*.12,r*.19,i%2?'#dfc5b5':'#d6b4ab','paper');}
  }
}
function garden(b){
  b.box(1,.095,-.7,13.1,.18,10.20,'#576e65');b.box(1,.203,-.7,12.73,.04,9.84,'#628584','water');
  b.floor(1,-.7,13.1,10.20,.18);
  const pts=[[-4.0,4.6],[-3.95,2.25],[-1.30,2.25],[-1.30,-.85],[1.72,-.85],[1.72,-3.5],[4.0,-3.5]];
  for(let i=1;i<pts.length;i++){
    const [a,c]=pts[i-1],[d,e]=pts[i],dist=Math.hypot(d-a,e-c),n=Math.ceil(dist/.27);
    b.floor((a+d)/2,(c+e)/2,a===d?1.53:dist+.01,a===d?dist+.01:1.53,.43);
    for(let j=0;j<n;j++){const t=(j+.50)/n; b.box(a+(d-a)*t,.35,c+(e-c)*t,a===d?1.53:dist/n+.008,.16,a===d?dist/n+.008:1.53,tint('#9d7350',.87+(j%5)*.045),'wood');}
    if(i%2){railing(b,a-.77,c,d-.77,e,.70,.38,'#835440');b.hit(a-.77,(c+e)/2,.095,Math.abs(c-e)+.08);}
  }
  moonWall(b,-3.5,5.00);
  const x=4.45,z=-4.45;
  b.box(x,.32,z,4.75,.61,4.31,C.stone);b.floor(x,z,4.75,4.31,.625);posts(b,x,z,3.64,3.10,2.76,C.darkWood);
  b.box(x,2.72,z,4.35,.26,3.83,C.darkWood,'wood');roof(b,x,z,5.78,5.35,2.93,1.89,'#48534f',0,.61);
  for(let s of [-1,1])lantern(b,x+s*1.7,2.21,z+1.60,.23,'#ca6150');
  b.box(-7.0,.24,-3.2,2.63,.49,7.30,'#797e6b');b.hit(-7,-3.2,2.63,7.3);
  for(let i=0;i<8;i++){let h=.7+(i*5%7)*.17;b.add(unit.stone,'mineral',i%3?'#777e70':'#b1b29c',-7.1+(i%3)*.28,.45+h*.40,-5.5+i*.61,.5,h,.47,i*.8);}
  tree(b,-7.32,-4.28,'willow',1.02,86);tree(b,6.47,3.70,'pine',.99,84);
  const random=noise(7183);
  for(let i=0;i<26;i++){
    const a=i*2.39996,rad=.57+random()*1.71,xx=3.61+Math.cos(a)*rad,zz=1.56+Math.sin(a)*rad*.82,r=.12+random()*.19;
    lotus(b,xx,zz,r,a,['#75876c','#818d6a','#647c63','#869375'][i%4],i===5||i===12||i===19);
  }
  // Both banks carry varied rough-edged stones. Maintain gaps at the
  // boardwalk entrance on +Z and at the pavilion/far edge.
  for(let side of [-1,1]){
    for(let j=0;j<19;j++){
      const x=-5.22+j*.681+(random()-.5)*.28,z=-.7+side*(4.80+(random()-.5)*.36);
      if((side===1&&x<-2.8&&x>-5.2)||(side===-1&&x>1.35))continue;
      const r=.29+random()*.15,top=.19+random()*.16;
      wetSlab(b,x,z,r,.20+random()*.17,.02,top,7183+j+side*83,'#8e9181',random()*3);
      if(j%5===0&&x>-2.7&&x<.6){
        tree(b,x,z+side*.72,'plane',.32,j+87*side);
      }
    }
  }
  for(const [x,z] of [[-5.31,1.7],[-4.94,-.22],[6.95,.75],[6.55,-1.83],[5.85,3.95],[-5.27,-4.86]]){
    wetSlab(b,x,z,.48+random()*.30,.34+random()*.25,.035,.23+random()*.21,random()*1e9|0,'#858b80',random()*4);
    wetSlab(b,x+.41,z-.20,.26,.23,.04,.23,random()*1e9|0,'#9a9d8e',random()*4);
  }
  // A tiny perimeter path and edge timber keep the planted banks distinct
  // from the adjacent modern rectangular street grid.
  for(let j=0;j<8;j++){const x=8.08,z=-4.78+j*1.01;
    wetSlab(b,x,z,.43+(j%2)*.06,.42,.04,.09,42517+j*1023,'#a59b86',j*.47,true);}
  for(const [x,z,sz,seed] of [[-6.2,3.7,.86,231],[-6.62,2.94,.79,421],[-6.4,4.34,.69,284],[-7.36,3.35,1.10,157],[7.19,3.16,.9,639],[6.84,-4.87,.92,569],[-5.71,-4.82,.73,748]]){
    wetSlab(b,x,z,.54*sz,.43*sz,.028,.143,seed+12,'#928e7e',seed*.12);
    bankShrub(b,x,z,sz,seed,.15);
  }
  tree(b,-7.72,4.51,'maple',.74,817);
  for(const [xx,zz,sz,id] of [[-5.65,3.76,.70,761],[-6.59,3.61,.88,762],[-6.44,4.33,.79,763],[6.94,.95,.96,764],[6.83,2.71,.82,765],[-5.17,-3.32,.84,766],[6.45,-3.78,.72,767]]){
    groundFan(b,xx,zz,sz,id,.13,id%3===0?'azalea':'fern');
    groundFan(b,xx+.21,zz-.12,sz*.71,id+88,.13,'grass');
  }
  b.sign(-6.6,1.31,5.209,1.3,.58,'曲园','GARDEN','#373d39','#e9d4a8');
}
function steppingStone(b,x,z,rx,rz,angle,seedNo,color,rectangle=false){
  const rnd=noise(seedNo),n=rectangle?8:10,rot=Math.sin(angle),cos=Math.cos(angle);
  const outline=[];
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2+(rectangle?Math.PI/8:0),rough=.79+.23*rnd();
    const cx=Math.cos(a),cz=Math.sin(a),px=(rectangle?Math.sign(cx)*Math.abs(cx)**.56:cx)*rx*rough,
      pz=(rectangle?Math.sign(cz)*Math.abs(cz)**.63:cz)*rz*rough;
    outline.push([px*cos-pz*rot,px*rot+pz*cos]);
  }
  const pos=[],idx=[],colors=[];
  // Four shallow edge levels catch glancing light; uneven rim and the worn
  // tread are one closed stone, avoiding floating paper-thin flat discs.
  for(let i=0;i<4;i++)for(const [dx,dz] of outline){
    const f=[.91,1.00,.93,.82][i];const y=[.038,.060,.081,.086][i]+(i>=2?rnd()*.003:0);
    pos.push(x+dx*f,y,z+dz*f);const c=(i===3?.99:i===2?.93:i===1?.83:.76)+rnd()*.075;colors.push(c,c,c);
  }
  pos.push(x,.089,z);colors.push(1,1,1);const center=pos.length/3-1;
  for(let k=0;k<n;k++){
    const m=(k+1)%n;for(let j=0;j<3;j++){let a=j*n+k,c=j*n+m;idx.push(a,a+n,c,c,a+n,c+n);}
    idx.push(3*n+k,center,3*n+m);
  }
  const g=quadGeometry(pos,idx);g.setAttribute('color',new T.Float32BufferAttribute(colors,3));b.add(g,'mineral',color,0,0,0);g.dispose();
}

function hanok(b){
  court(b,'seoul');
  // The broad shadow line over a maru and the asymmetrical madang courtyard carry
  // the hanok silhouette; residential timber is deliberately unpainted.
  const x=-.55,z=-4.25;b.box(x,.46,z,10.38,.90,4.62,'#9b988c');b.box(x,1.89,z-1.93,9.50,2.42,.16,'#c6b69a','stucco');
  for(let end of [-1,1])b.box(x+end*4.65,1.89,z-.22,.20,2.42,3.58,'#dacaaa','stucco');
  b.box(x,.91,z-.22,9.22,.14,3.56,'#9e805d','wood');b.box(x,2.93,z-.22,9.20,.18,3.4,'#9a816a','wood');
  b.floor(x,z,10.38,4.62,.93);b.floor(x,z+1.89,10.27,1.48,1.01);
  for(const s of [-1,1])b.hit(x+s*4.69,z,.21,4.52);b.hit(x,z-1.95,9.48,.22);
  // Closed door leaves have collision; the open studio bay is reached by
  // five reversible, player-height stone steps up onto the public maru.
  for(let i=-2;i<=2;i++)if(i!==-1)b.hit(x+i*2.02,z+1.60,1.75,.15);
  b.hit(x-2.02,z-.69,1.33,.64);
  for(let j=0;j<5;j++){let zz=-.22-j*.31,hh=.19+j*.195;
    b.box(x-2.02,hh*.5,zz,1.60,hh,.32,j%2?'#929080':'#9f9b87');b.floor(x-2.02,zz,1.60,.323,hh);}
  b.box(x,.89,z+1.89,10.27,.24,1.48,'#917250','wood');
  for(let i=0;i<16;i++)b.box(x-4.68+i*.62,1.024,z+1.89,.027,.015,1.38,'#6e5846','wood');
  for(let i=-2;i<=2;i++){
    const wx=x+i*2.02;
    if(i!==-1){gridWindow(b,wx,2.05,z+1.60,1.62,1.77,'#6a4933','#cabb9d','hanji');}
    else{b.box(wx-.62,2.01,z+1.68,.40,1.84,.13,'#b6a379','hanji');
      for(let k=-2;k<=2;k++)b.box(wx-.62+.073*k,2.00,z+1.76,.036,1.85,.055,'#73573d','wood');
      b.box(wx,1.89,z-1.81,1.87,2.12,.064,'#675345','wood');b.box(wx,1.24,z-.69,1.33,.14,.63,'#8e6749','wood');
      for(let j of [-1,1]){b.cyl(wx+j*.33,1.44,z-.69,.098,.23,'#a58a68','glaze');b.cyl(wx+j*.33,1.565,z-.69,.073,.046,'#d6bc94','glaze');}
      lantern(b,wx,2.42,z-.34,.153,'#ecd7ad');}
    b.box(wx-.92,2.04,z+1.72,.18,2.39,.24,'#71503a','wood');
  }
  b.box(x,3.25,z+1.85,10.08,.30,.36,'#6e4830','wood');
  posts(b,x,z+.20,9.61,4.62,3.10,'#805b3e');
  roof(b,x,z,11.93,6.45,3.42,2.01,'#394247',0,.40);
  // Short second wing meets the court at right angles.
  b.box(5.72,.36,-.16,3.23,.72,6.17,'#898b80');b.box(5.72,1.64,-.16,3.15,2.13,6.17,'#b6a88c','stucco');b.hit(5.72,-.16,3.24,6.18);
  for(let k of [-1,0,1])b.box(4.13,1.6,-.16+k*2.41,.16,2.13,.14,'#77533c','wood');
  gridWindow(b,5.72,1.65,2.98,2.35,1.4,C.wood,'#d9d0b1','hanji');
  roof(b,5.72,-.16,7.51,4.82,2.85,1.42,'#42494c',Math.PI/2,.31);
  for(let i=0;i<4;i++){
    const xx=-6.3+(i%2)*.94,zz=.26+Math.floor(i/2)*.94,s=.70+(i%3)*.13;
    lathe(b,xx,.01,zz,[[.2*s,0],[.34*s,.1*s],[.48*s,.49*s],[.41*s,.83*s],[.29*s,.94*s],[.32*s,1.02*s]],16,i%2?'#755241':'#57483d','metal');
    b.cyl(xx,1.05*s,zz,.34*s,.07*s,'#584134','metal');b.hit(xx,zz,.68*s,.68*s);
  }
  for(let s of [-1,1])hanokBoundary(b,s*5.1,4.83,4.38);
  // The Korean madang remains a usable open work courtyard. A low green
  // edge under the giwa wall carries uneven pots and shade-loving plants.
  for(const [xx,zz,sz,id] of [[3.65,4.23,.65,1859],[4.44,4.17,.76,1893],[5.27,4.18,.83,1297],[-3.73,4.21,.67,1398],[-4.55,4.15,.73,1423],[-6.52,4.20,.76,1856]]){
    wetSlab(b,xx,zz,.36*sz+.12,.22,.015,.139,id,'#939180',id*.16);
    groundFan(b,xx,zz,sz,id,.15,id%3===0?'azalea':'fern');
  }
  tree(b,-7.05,-4.95,'pine',.86,80);
  // A tilemaker's work surface, stacks of curved unglazed blanks, a low platform,
  // a narrow stepping path, and pots keep the empty centre of the madang intentional.
  const bx=-5.04,bz=2.65;b.box(bx,.80,bz,2.58,.13,.89,'#a27c54','wood');
  for(const ix of [-1,1])for(const iz of [-1,1])b.box(bx+ix*1.0,.40,bz+iz*.33,.12,.79,.12,'#765742','wood');
  b.hit(bx,bz,2.64,.92);
  for(let j=0;j<3;j++)for(let k=0;k<3;k++){
    const px=bx-.79+j*.65,py=.91+k*.075;
    b.box(px,py,bz,.48,.042,.5,'#726860');b.beam(px-.19,py+.034,bz-.24,px-.19,py+.034,bz+.24,.080,'#8b7767');b.beam(px+.19,py+.034,bz-.24,px+.19,py+.034,bz+.24,.080,'#8b7767');
  }
  // Paper panels over the timber grid, deeper interlocking lattice on the centre bay.
  for(let k of [-1,0,1]){
    const xx=x+k*2.02;b.box(xx,1.23,-2.58,1.57,.24,.08,'#8d6547','wood');
    for(let n of [-2,-1,0,1,2]){b.box(xx+n*.23,2.51,-2.57,.029,.52,.04,'#6e503a','wood');}
  }
  for(let k=-4;k<=4;k++){
    const xx=x+k*1.09;b.box(xx,3.27,-1.9,.13,.15,.46,'#76513b','wood');
    b.beam(xx,3.23,-2.38,xx,3.42,-1.50,.072,'#b08b63','wood',.083,true);
  }
  const walk=[
    [-2.37,.235,.44,.25,.23,'#9b9484',true],
    [-2.05,.78,.43,.25,-.12,'#908878',true],
    [-1.60,1.36,.45,.30,.42,'#a09a89',false],
    [-1.09,2.04,.49,.28,-.45,'#989282',true],
    [-.69,2.59,.40,.26,.15,'#858578',false],
    [-.56,3.18,.53,.30,-.19,'#a39b8c',false],
    [-.06,3.81,.41,.22,.23,'#8d8a7e',true],
    [.27,4.44,.51,.28,-.37,'#958d81',false]
  ];
  for(const [i,[x,z,rx,rz,yaw,tone,square]] of walk.entries())steppingStone(b,x,z,rx,rz,yaw,4181+i*8273,tone,square);
  b.cyl(2.95,.35,1.08,.42,.70,'#6c6b5c','mineral');b.cyl(2.95,.73,1.08,.46,.14,'#938f78');b.hit(2.95,1.08,.85,.85);
  for(let k=0;k<20;k++){const a=k*2.399; b.beam(2.95,.76,1.08,2.95+Math.cos(a)*.34,1.04+(k%5)*.09,1.08+Math.sin(a)*.32,.044,k%3?'#63774c':'#8d995c','foliage');}
  b.sign(-4.9,.98,5.203,1.36,.46,'기와','TILE COURT','#4a443a','#e7dbb7');
}
function stream(b){
  // Shallow, stepped channel with two crossing types and staggered planted terraces.
  b.box(0,.07,-.53,19.85,.13,5.11,'#6f807d');b.floor(0,-.53,19.85,5.11,.135);b.box(0,.145,-.53,19.57,.032,4.86,'#5a8386','water');
  for(let side of [-1,1]){
    for(let j=0;j<3;j++){
      let z=-.53+side*(2.60+j*.61),h=.17+j*.16;
      b.floor(0,z,19.9,.67,h);b.box(0,h*.5,z,19.9,h,.67,j%2?'#acaaa0':'#8f9189');
      for(let i=-5;i<6;i++)b.box(i*1.78+(j%2)*.48,h+.004,z,.025,.008,.63,'#6e766e');
    }
  }
  for(let i=0;i<8;i++){
    let xx=2.9+(i%2)*.53,zz=-3.13+i*.72,h=.26+(i%3)*.045;
    b.floor(xx,zz,1.16,.98,h+.05,true);wetSlab(b,xx,zz,.59,.49,.05,h+.05,77359+i*1678,i%2?'#a49e8e':'#898e83',(i%3)*.22,true);
  }
  b.box(-4.73,.58,-.53,2.11,.30,8.36,'#a4a69a');b.floor(-4.73,-.53,2.11,8.36,.73);for(const side of [-1,1])b.hit(-4.73+side*1.02,-.53,.1,8.36);for(let side of [-1,1])railing(b,-4.73+side*1.02,-4.71,-4.73+side*1.02,3.65,.88,.73,'#657275');
  for(let i=0;i<5;i++){b.box(-4.73,.44-(i*.069),3.78+i*.29,2.08,.15,.32,'#b6b6aa');b.floor(-4.73,3.78+i*.29,2.08,.32,.515-i*.069);}
  for(let i=0;i<6;i++){b.box(-4.73,.44-(i*.069),-4.87-i*.29,2.08,.15,.32,'#b6b6aa');b.floor(-4.73,-4.87-i*.29,2.08,.32,.515-i*.069);}
  for(let i=0;i<6;i++){const xx=-8.7+i*3.33;b.cyl(xx,.495,3.60,.052,.04,C.warm,'glow');}
  tree(b,6.5,-5.65,'willow',1.23,49);tree(b,-7.65,4.81,'willow',.88,12);
  bench(b,3.89,5.36);bench(b,.45,5.36);
  // Shallow stone shelves soften the manufactured edge without touching
  // bridge or stepping routes. Vary necks, colours and bank heights.
  const rng=noise(14880);
  for(const side of [-1,1])for(let i=0;i<30;i++){
    const x=-9.30+i*.64+(rng()-.5)*.25,z=-.53+side*(2.10+(rng()-.5)*.30);
    if(Math.abs(x+4.73)<1.31||Math.abs(x-3.16)<1.0)continue;
    const r=.20+rng()*.22,h=.12+rng()*.19;
    wetSlab(b,x,z,r,.18+rng()*.16,.055,h,15370+i*627+side*331,['#949a89','#8f8f80','#a39884','#828778'][i%4],rng()*3,true);
    if(i%6===1)wetSlab(b,x+.17,z-side*.25,r*.68,.19,.05,.16+i%3*.026,6315+i*83,'#8b8c79',rng()*3);
  }
  for(const [x,z] of [[8.45,-3.47],[-8.7,-3.62],[7.55,2.67],[-9.2,3.3]]){
    wetSlab(b,x,z,.51,.38,.15,.42,6341+x*827|0,'#9d9e90',z*.84);
  }
  for(const [x,z,sz,seed] of [[-7.33,-3.61,.76,427],[-8.48,-3.46,.86,378],[.81,-3.42,.73,847],[6.01,-3.28,.68,270],[8.16,-3.51,.79,527],[-.93,2.55,.70,337],[6.49,2.36,.68,916]]){
    bankShrub(b,x,z,sz,seed,.37);
  }
  for(const side of [-1,1])for(let j=0;j<18;j++){
    const xx=-9.1+j*1.04+(side<0?.17:0),zz=-.53+side*(2.12+(j%3)*.10);
    if(Math.abs(xx+4.73)<1.46||Math.abs(xx-3.15)<1.06)continue;
    const size=.70+.14*(j%4);
    groundFan(b,xx,zz,size,3118+j*881+side*13,.19,'grass');
    if(j%3===0)groundFan(b,xx+.16,zz+side*.20,.58+(j%4)*.09,4378+j*569,.23,'fern');
  }
  b.box(8.6,1.02,3.71,.78,1.80,.18,'#526063','metal');b.sign(8.6,1.33,3.809,.72,.75,'물길','STREAM WALK','#456b68','#e2e3ca');b.hit(8.6,3.71,.78,.18);
}
function signal(b){
  const x=0,z=-2.05;
  b.cyl(x,.36,z,3.48,.71,'#a8a196','mineral',3.48,true);b.hit(x,z,5.85,5.85);
  lathe(b,x,.7,z,[[1.19,0],[1.04,1.2],[.78,6.0],[.68,15.2],[.77,19.5],[1.77,20.5],[2.93,21.3],[3.01,21.9],[2.82,22.0],[2.8,23.35],[3.01,23.52],[2.93,23.75],[1.72,24.65],[1.14,24.9],[.72,25.1]],36,'#c0bdb1','mineral');
  b.cyl(x,23.33,z,2.78,1.26,'#5e7479','towerglass',2.78,true);
  for(let j=0;j<28;j++){
    const a=j*Math.PI*2/28,c=(j+1)*Math.PI*2/28,r=2.836,
      xa=x+Math.cos(a)*r,za=z+Math.sin(a)*r,xb=x+Math.cos(c)*r,zb=z+Math.sin(c)*r,
      g=quadGeometry([xa,22.79,za,xb,22.79,zb,xb,23.93,zb,xa,23.93,za],[0,3,1,1,3,2]);
    b.add(g,'towerglass',['#6d8788','#819c99','#5f7a7f','#789395'][j%4],0,0,0);g.dispose();
  }
  for(let k=0;k<28;k++){
    let a=k*Math.PI*2/28,c=(k+1)*Math.PI*2/28;
    const p=[x+3.32*Math.cos(a),21.56,z+3.32*Math.sin(a)],q=[x+3.32*Math.cos(c),21.56,z+3.32*Math.sin(c)];
    b.beam(...p,...q,.068,'#a49a87','metal');
    b.beam(x+2.93*Math.cos(a),21.33,z+2.93*Math.sin(a),...p,.035,'#8f9186','metal');
  }
  for(let k=0;k<28;k++){let a=k*Math.PI*2/28;b.cyl(x+2.83*Math.cos(a),23.33,z+2.83*Math.sin(a),.046,1.25,'#c4bead','metal');}
  for(let j=0;j<2;j++)b.cyl(x,22.76+j*1.28,z,2.91,.100,'#bca477','metal',2.91,true);
  let y=25.75; for(let j=0;j<8;j++){const r=.50-j*.046;b.cyl(x,y+.56,z,r,1.13,j%2?'#af5847':'#d7d5c7','metal');y+=1.13;}
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3,xx=x+Math.cos(a)*.50,zz=z+Math.sin(a)*.50;
    b.beam(xx,26.2,zz,x+Math.cos(a)*.10,y-.15,z+Math.sin(a)*.10,.042,'#9e9e93','metal');
    b.cyl(xx,25.93,zz,.11,.75,'#a39b89','metal');
    b.box(xx+Math.cos(a)*.15,26.14,zz+Math.sin(a)*.16,.21,.52,.09,'#cac2ac','metal',-a);
  }
  b.cyl(x,y+.76,z,.052,1.52,C.ink,'metal');b.orb(x,y+1.55,z,.11,.13,.11,'#f49172','glow');
  for(let s of [-1,1]){
    for(let j=0;j<3;j++){const xx=x+s*(1.22+j*.58),h=7.8-j*.48;b.beam(xx,1.1,z-.48,x+s*.82,h,z-.48,.10,'#9e9990','metal');}
    b.box(s*5.55,.35,1.74,3.78,.7,2.05,'#888c80');b.hit(s*5.55,1.74,3.78,2.05);
    tree(b,s*5.61,1.68,'pine',1.20,s+30);
  }
  bench(b,0,4.80,2.7);b.box(-3.68,1.16,3.30,.87,2.22,.18,C.ink,'metal');b.sign(-3.68,1.49,3.405,.79,.91,'전망','LOOKOUT','#435950','#e9dec0');b.hit(-3.68,3.30,.87,.18);
  railing(b,-8.0,-6.8,3.40,-6.8,.91);
}
const makers={tokyo:[shrine,brickMarket,radio],shanghai:[stoneGate,riverGlass,garden],seoul:[hanok,stream,signal]};
/** Coordinates in metres; +Z is the primary street approach. Never dispose parent/graphics materials. */
export function createLandmark(regionId,index,_sharedMaterials){
  const make=makers[regionId]?.[index];if(!make)throw new Error('Unknown Atlas landmark: '+regionId+'/'+index);
  const b=builder(_sharedMaterials?.assetKit,_sharedMaterials?.water);make(b);dressPrecinct(regionId,index,b);dressPublicLife(regionId,index,b);dressDetails(regionId,index,b);const result=b.finish();result.group.name='Atlas · '+sites[regionId][index][1];return result;
}
