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
const unit={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(1,1,1,12),round:new T.CylinderGeometry(1,1,1,24),wire:new T.CylinderGeometry(1,1,1,5),
  ball:new T.SphereGeometry(1,12,8), leaf:new T.IcosahedronGeometry(1,1),stone:new T.IcosahedronGeometry(1,0),card:new T.PlaneGeometry(1,1)};
const axisY=new T.Vector3(0,1,0);
const materials={mineral:{roughness:.88},metal:{roughness:.37,metalness:.52},wood:{roughness:.78},
  foliage:{roughness:.92},ceramic:{roughness:.64,metalness:.08},brick:{roughness:.94},pane:{roughness:.34,metalness:.21},water:{roughness:.2,metalness:.32}, glow:{roughness:.55,emissive:'#ffb96d',emissiveIntensity:.40}};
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
function builder() {
  const group=new T.Group(), bins=new Map(), owned=[],colliders=[], signs=[],leases=[],surfaces=[];
  const add=(geo,cat,color,x,y,z,sx=1,sy=1,sz=1,rot=0,q=null)=>{
    if(!geo.attributes.position.count)return;
    let bin=bins.get(cat);if(!bin)bins.set(cat,bin={p:[],n:[],c:[],i:[],uv:[]});
    const p=geo.attributes.position,n=geo.attributes.normal,idx=geo.index,start=bin.p.length/3;
    S.set(sx,sy,sz);P.set(x,y,z);if(!q)Q.setFromEuler(E.set(0,rot,0));M.compose(P,q||Q,S);N.getNormalMatrix(M);
    const {r,g,b}=col.set(color);
    for(let i=0;i<p.count;i++){
      V.fromBufferAttribute(p,i).applyMatrix4(M);V2.fromBufferAttribute(n,i).applyNormalMatrix(N);
      bin.p.push(V.x,V.y,V.z);bin.n.push(V2.x,V2.y,V2.z);
      const shade=.88+.12*Math.max(0,V2.y)+.047*Math.max(0,V2.z);
      bin.c.push(r*shade,g*shade,b*shade);
      if(cat.startsWith('leaves:')||cat==='contact'||cat==='pane'||cat==='ceramic'){bin.uv.push(geo.attributes.uv?.getX(i)??0,geo.attributes.uv?.getY(i)??0);}
      else{const ux=Math.abs(V2.x),uy=Math.abs(V2.y),uz=Math.abs(V2.z),factor=cat==='brick'?.39:cat==='wood'?.65:.70;
        bin.uv.push((ux>uz&&ux>uy?V.z:V.x)*factor,(uy>ux&&uy>uz?V.z:V.y)*factor);}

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
    add(square?unit.box:(w<=.16?unit.wire:unit.cyl),cat,c,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,square?w:w/2,len,square?d:d/2,0,Q);
  };
  const hit=(x,z,w,d)=>colliders.push({x,z,w,d});
  const floor=(x,z,w,d,y,ellipse=false)=>surfaces.push({x,z,w:w/2,d:d/2,y,ellipse});
  const floorHeight=(x,z)=>{let y=0;for(const f of surfaces){
    const dx=Math.abs(x-f.x),dz=Math.abs(z-f.z);if(dx>f.w||dz>f.d)continue;
    if(!f.ellipse||dx*dx/(f.w*f.w)+dz*dz/(f.d*f.d)<=1)y=Math.max(y,f.y);
  }return y;};
  const sign=(x,y,z,w,h,title,sub,base='#162a2a',ink='#ebdebb',angle=0,vertical=false)=>signs.push({x,y,z,w,h,title,sub,base,ink,angle,vertical});
  function finish(){
    for(const h of colliders){
        Q.setFromEuler(E.set(-Math.PI/2,0,0));add(unit.card,'contact','#837d71',h.x,.022,h.z,h.w+1.3,h.d+1.3,1,0,Q);
    }
    for(const [cat,bin] of bins){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(bin.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(bin.n,3));
      g.setAttribute('color',new T.Float32BufferAttribute(bin.c,3));g.setAttribute('uv',new T.Float32BufferAttribute(bin.uv,2));g.setIndex(bin.i);g.computeBoundingSphere();
      const mapKey=cat.startsWith('leaves:')?cat:['brick','wood','pane','mineral','ceramic','contact'].includes(cat)?cat:null;
      const map=mapKey?surfaceMap(mapKey):null;if(map)leases.push(mapKey);
      const m=cat==='contact'?new T.MeshBasicMaterial({map,transparent:true,opacity:.40,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}):
        new T.MeshStandardMaterial({vertexColors:true,map,...(cat.startsWith('leaves:')?{roughness:.88,side:T.DoubleSide,alphaTest:.32}:materials[cat])});
      const mesh=new T.Mesh(g,m);mesh.name='Atlas · '+cat;mesh.castShadow=!['glow','water','contact'].includes(cat)&&!cat.startsWith('leaves:');mesh.receiveShadow=cat!=='contact';group.add(mesh);owned.push(g,m);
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
          ctx.strokeStyle=f.ink;ctx.globalAlpha=.6;ctx.lineWidth=2;ctx.strokeRect(cx+8,cy+8,s-16,s-16);ctx.globalAlpha=1;
          ctx.fillStyle=f.ink;ctx.textAlign='center';ctx.textBaseline='middle';
          // Correct for square texels being mapped onto physical sign dimensions.
          ctx.save();ctx.translate(cx+s*.5,cy+s*.5);ctx.scale(f.h/f.w,1);
          if(f.vertical){ctx.font='600 46px "Noto Sans CJK JP",sans-serif';const chars=[...f.title];chars.forEach((c,k)=>ctx.fillText(c,0,(k-(chars.length-1)*.5)*50));}
          else{let fs=Math.min(72,Math.floor(190*(f.w/f.h)/Math.max(1,f.title.length)));ctx.font='600 '+fs+'px "Noto Sans CJK JP","Noto Sans CJK KR",sans-serif';ctx.fillText(f.title,0,-16,s*.85*f.w/f.h);}
          ctx.font='600 18px sans-serif';ctx.fillText(f.sub,0,f.vertical?99:65,s*.84*f.w/f.h);ctx.restore();
          let j=i*4,dx=Math.cos(f.angle)*f.w/2,dz=-Math.sin(f.angle)*f.w/2;
          const u0=(cx+1)/canvas.width,u1=(cx+s-1)/canvas.width,v0=1-(cy+s-1)/canvas.height,v1=1-(cy+1)/canvas.height;
          pos.push(f.x-dx,f.y-f.h/2,f.z-dz,f.x+dx,f.y-f.h/2,f.z+dz,f.x+dx,f.y+f.h/2,f.z+dz,f.x-dx,f.y+f.h/2,f.z-dz);
          for(let k=0;k<4;k++)nrm.push(Math.sin(f.angle),0,Math.cos(f.angle));
          inds.push(j,j+1,j+2,j,j+2,j+3);uv.push(u0,v0,u1,v0,u1,v1,u0,v1);
        }
        const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(inds);
        const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=2;
        const mat=new T.MeshStandardMaterial({map:tx,emissiveMap:tx,emissive:'#ffffff',emissiveIntensity:.26,roughness:.68});
        group.add(new T.Mesh(geom,mat));owned.push(geom,mat,tx);
      }
    }
    return {group,colliders,floorHeight,dispose(){group.removeFromParent();for(const res of owned)res.dispose();for(const key of leases)releaseMap(key);leases.length=0;group.clear();}};
  }
  return {add,box,cyl,orb,beam,hit,sign,finish,floor};
}
// Local, deterministic objects. All measurements in metres.
function lantern(b,x,y,z,r=.34,tone='#df8846'){
  b.orb(x,y,z,r,r*1.32,r,tone,'glow');for(const s of [-1,1])b.cyl(x,y+s*r*1.15,z,r*.7,.07,C.ink,'metal');
  b.beam(x,y+r*1.25,z,x,y+r*2.15,z,.033,C.ink,'metal');
  for(let j=-2;j<=2;j++){let k=j*.30;b.cyl(x,y+k*r,z,Math.sqrt(1-(k/1.32)**2)*r*1.01,.018,'#8a5136','wood');}
}
function bench(b,x,z,w=2.6){
  for(let i=0;i<4;i++)b.box(x,.51,z+(i-1.5)*.15,w,.10,.13,'#865c40','wood');
  for(const s of [-1,1]){b.box(x+s*w*.35,.23,z,.12,.46,.50,C.ink,'metal');b.box(x+s*w*.35,.74,z-.26,.09,.50,.08,C.ink,'metal');}
  b.box(x,.89,z-.27,w,.20,.09,'#855c40','wood');b.hit(x,z,w,.55);
}
function tree(b,x,z,type='pine',size=1,seed=18) {
  const rng=noise(seed),s=size,leaf=type==='cherry'?['#b76f80','#d18e9a','#e7b4b7','#d7a8a2']:
    type==='willow'?['#5e7d49','#87954f','#67874f','#91a65d']:['#394f40','#5c6b49','#486345','#506a45'];
  const bark=type==='cherry'?'#634b43':'#685442';
  b.beam(x,0,z,x+.21*s,2.2*s,z-.12*s,.38*s,bark);b.hit(x,z,.45*s,.45*s);
  for(let i=0;i<7;i++){
    const a=i*2.39+rng()*.7,rad=(1.0+rng()*.72)*s,dx=Math.cos(a)*rad,dz=Math.sin(a)*rad,h=(2.55+rng()*1.28)*s;
    b.beam(x+.08*s,1.4*s,z,x+dx*.52,h-.55*s,z+dz*.52,.19*s,bark);
    b.beam(x+dx*.52,h-.55*s,z+dz*.52,x+dx,h,z+dz,.105*s,bark);
    for(let k=0;k<3;k++){
      const ex=x+dx+(rng()-.5)*s,ez=z+dz+(rng()-.5)*s,ey=h+rng()*.40*s;
      const width=(.90+rng()*.43)*s,height=(type==='pine'?.50:.91)*s;
      // Several overlapping perforated sprays make the crown shape, not a pile of spheres.
      for(let j=0;j<10;j++){
        const a=j*2.3999+k*1.33,rad=.48+rng()*.37,px=ex+Math.cos(a)*width*rad,pz=ez+Math.sin(a)*width*rad,
          py=ey+(rng()-.48)*height,span=(1.10+rng()*.57)*width,h=type==='willow'?height*1.86:height*(1.08+rng()*.64);
        Q.setFromEuler(E.set((rng()-.45)*.94,a+rng()*.7,(rng()-.5)*.61,'YXZ'));
        b.add(unit.card,'leaves:'+type,leaf[(i+k+j)%4],px,py,pz,span,h,1,0,Q);
      }
      if(type==='willow'&&k<2)b.beam(ex+.28*s,ey,ez,ex+.16*s,ey-1.5*s,ez+.1*s,.06*s,leaf[(i+k)%4],'foliage');
    }
  }
}
function railing(b,x1,z1,x2,z2,h=1.04,base=0,colr='#596065'){
  const n=Math.ceil(Math.hypot(x2-x1,z2-z1)/1.5);
  for(let i=0;i<=n;i++){const t=i/n;b.cyl(x1+(x2-x1)*t,base+h*.5,z1+(z2-z1)*t,.045,h,colr,'metal');}
  for(const y of [h*.55,h])b.beam(x1,base+y,z1,x2,base+y,z2,.072,colr,'metal');
}
function gridWindow(b,x,y,z,w,h,shade=C.wood,pane='#9ca8a0'){
  b.box(x,y,z,w,h,.075,pane,'pane');
  for(let k=0;k<=4;k++)b.box(x-w*.5+k*w*.25,y,z+.052,.052,h+.06,.052,shade,'wood');
  for(let j=0;j<=3;j++)b.box(x,y-h*.5+j*h/3,z+.05,w+.05,.05,.055,shade,'wood');
}
function roof(b,x,z,w,d,y,rise,colr=C.tile,yaw=0,curve=.32){
  // A hipped roof tapers to a ridge; parabolic slope and lifted corners form its eaves.
  const c=Math.cos(yaw),ss=Math.sin(yaw),point=(u,v,r,side)=>{
    const ax=w/2,az=d/2,ridge=Math.max(w-d*.74,w*.24)*.5,flip=side===1||side===3?-1:1;
    let px,pz;if(side<2){px=u*(ax*(1-r)+ridge*r);pz=flip*az*(1-r);}
    else {px=flip*(ax*(1-r)+ridge*r);pz=u*az*(1-r);}
    const py=y+rise*(r*(.66+.34*r))+curve*(1-r)**2*Math.abs(u)**3;
    return [x+px*c+pz*ss,py,z-px*ss+pz*c];
  };
  const pos=[],inds=[],uv=[];
  // Curved ceramic sheets, hips and ridge are geometry rather than a single triangle.
  for(let side=0;side<4;side++){
    const start=pos.length/3,nu=side<2?12:10,nr=6;
    for(let j=0;j<=nr;j++)for(let i=0;i<=nu;i++){pos.push(...point(i/nu*2-1,0,j/nr,side));uv.push(i/nu*(side<2?w:d)/1.7,j/nr*(Math.hypot(d/2,rise))/1.75);}
    for(let j=0;j<nr;j++)for(let i=0;i<nu;i++){const a=start+j*(nu+1)+i,bb=a+1,e=a+nu+1,f=e+1;
      if(side===0||side===3)inds.push(a,bb,e,bb,f,e);else inds.push(a,e,bb,bb,e,f);}
    // Closed round tile ends, underside timber and regular eave teeth catch sunlight
    // at the roof silhouette. These are corner-safe low-profile sections on the pitch.
    const pieces=Math.max(3,Math.round((side<2?w:d)/.32));
    for(let k=0;k<pieces;k++){
      const u=(k+.5)/pieces*2-1,p=point(u,0,0,side),q=point(u,0,.050,side);
      b.beam(p[0],p[1]+.045,p[2],q[0],q[1]+.045,q[2],.105,k%4?'#738181':'#91968c','mineral');
      if(k%2===0)b.beam(p[0],p[1]-.105,p[2],q[0],q[1]-.105,q[2],.085,'#6d5040','wood',.09,true);
    }
    // A rhythmic line of tile caps and a segmented fascia follow the eaves;
    // sparse, low-relief ribs are enough to read the underlying pitch from street level.
    for(let k=0;k<=nu;k++){
      const u=k/nu*2-1,steps=[0,.32,.68,1];for(let j=0;j<3;j++){
        const p=point(u,0,steps[j],side),q=point(u,0,steps[j+1],side);
        b.beam(...p,...q,(k===0||k===nu)?.11:.044,k%3?'#586466':'#647171','mineral');
      }
      if(k<nu){const p=point(u,0,0,side),q=point((k+1)/nu*2-1,0,0,side);b.beam(...p,...q,.16,C.darkWood,'wood',.16,true);}
    }
  }
  const g=quadGeometry(pos,inds);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));b.add(g,'ceramic',tint(colr,1.35),0,0,0);g.dispose();
  const p=point(-1,0,1,0),q=point(1,0,1,0);b.beam(...p,...q,.21,'#778183','mineral');
}
function posts(b,x,z,w,d,h,colr=C.wood){
  for(let i of [-1,1])for(let j of [-1,1]){b.cyl(x+i*w*.5,.15,z+j*d*.5,.30,.30,C.stone);
    b.cyl(x+i*w*.5,h/2+.15,z+j*d*.5,.19,h,colr,'wood');b.hit(x+i*w*.5,z+j*d*.5,.42,.42);}
}
function stoneLantern(b,x,z){b.box(x,.13,z,.85,.26,.85,C.stone);b.cyl(x,.70,z,.22,.9,C.shadow);b.box(x,1.18,z,.68,.15,.68,C.stone);
  b.box(x,1.46,z,.46,.45,.46,C.warm,'glow');for(let i of [-1,1])for(let j of [-1,1])b.box(x+i*.27,1.43,z+j*.27,.10,.53,.10,C.shadow);
  b.cyl(x,1.79,z,.51,.16,C.stone);b.orb(x,1.96,z,.16,.21,.16,C.stone);b.hit(x,z,.7,.7);}
function shrine(b){
  const z=3.8;
  for(let side of [-1,1]){const x=side*2.70;b.cyl(x,.24,z,.43,.48,C.shadow);b.cyl(x,2.48,z,.30,4.55,C.vermilion,'wood');b.cyl(x,4.68,z,.37,.12,C.ink,'metal');b.hit(x,z,.70,.70);}
  b.box(0,3.85,z,7.18,.30,.34,C.vermilion,'wood');b.box(0,4.28,z,.40,.69,.26,C.vermilion,'wood');
  const profile=[[-4.25,5.16],[-3.72,5.05],[-2.7,4.92],[0,4.88],[2.7,4.92],[3.72,5.05],[4.25,5.16]];
  for(let i=1;i<profile.length;i++){let p=profile[i-1],q=profile[i];b.beam(p[0],p[1],z,q[0],q[1],z,.36,C.vermilion,'wood',.53,true);
    b.beam(p[0],p[1]+.22,z,q[0],q[1]+.22,z,.17,C.ink,'metal',.66,true);}
  b.box(0,.21,-4.70,8.4,.40,5.45,C.stone);b.box(0,1.90,-4.95,6.8,3.16,4.0,C.stucco);b.hit(0,-4.8,8.3,5.30);
  posts(b,0,-4.70,7.5,4.2,3.41,C.vermilion);b.box(0,3.40,-2.5,8.4,.38,.35,C.vermilion,'wood');
  for(let x of [-2.44,0,2.44]){gridWindow(b,x,1.89,-2.92,2.16,2.16,C.darkWood,'#d4bd91');}
  roof(b,0,-4.65,9.6,6.5,3.54,2.45,'#435858',0,.42);
  for(let i of [-1,1]){stoneLantern(b,i*2.6,-.35);lantern(b,i*3.2,2.72,-2.19,.25,'#edc086');}
  b.beam(0,3.38,-2.15,0,1.10,-2.15,.07,'#aa8565','wood');b.orb(0,3.22,-2.15,.18,.15,.18,C.brass,'metal');
  for(let i=0;i<7;i++)b.box(0,.033,6.7-i*1.13,1.76,.065,1.02,i%2?'#96938c':'#a4a096');
  tree(b,-7.05,2.2,'cherry',1.23,11);tree(b,6.96,-4.0,'cherry',1.10,87);
  for(const s of [-1,1]){b.box(s*6.4,.32,-.5,4.0,.62,.33,C.shadow);b.hit(s*6.4,-.5,4,.33);}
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
  // Open voussoir arches with modeled intrados; a back wall carries wooden storefronts.
  const y0=2.22,ro=2.60,ri=2.20,depth=4.80,z0=-2.5;
  const block=(cx,a,c,color)=>{
    const p=[];
    for(const zz of [depth*.5,-depth*.5])for(const [r,t] of [[ri,a],[ro,a],[ro,c],[ri,c]])p.push(cx+Math.cos(t)*r,y0+Math.sin(t)*r,z0+zz);
    const g=quadGeometry(p,[0,1,2,0,2,3,4,6,5,4,7,6,0,3,7,0,7,4,1,5,6,1,6,2,0,4,5,0,5,1,3,2,6,3,6,7]);
    b.add(g,'mineral',color,0,0,0);g.dispose();
  };
  for(const [i,x] of [-5.8,0,5.8].entries()){
    for(let j=0;j<17;j++)block(x,j*Math.PI/17+.002,(j+1)*Math.PI/17-.002,tint(C.brick,.74+((j*11+i)%7)*.06));
    b.box(x,2.44,z0-1.4,4.58,4.72,.37,'#634d46');b.hit(x,z0-1.4,4.58,.37);
    gridWindow(b,x,1.48,z0-1.16,3.94,2.45,'#563e37','#b18757');
    b.box(x,2.94,z0-1.01,4.18,.52,.26,C.darkWood,'wood');
    b.sign(x,2.95,z0-.866,3.79,.41,['古書','喫茶','工房'][i],['SECONDHAND BOOKS','COFFEE STAND','WORKSHOP'][i]);
    for(let k=0;k<4;k++)b.box(x+(k-1.5)*.90,2.46,z0-.68,.87,.48,.06,k%2?'#9a8158':'#49665f','wood');
    b.box(x,.04,1.60,5.4,.07,2.9,'#a08a73','wood');b.floor(x,1.60,5.4,2.9,.081);for(let k=0;k<9;k++)b.box(x,.082,.32+k*.31,5.35,.012,.016,'#685b4c','wood');
  }
  for(const x of [-8.7,-2.9,2.9,8.7]){
    b.box(x,1.1,z0,1.47,2.2,depth,C.brick,'brick');b.box(x,2.15,z0,1.54,.19,depth+.14,'#ab8c79');
    b.hit(x,z0,1.47,depth);
    for(let r=0;r<7;r++)b.box(x,.20+r*.28,z0+depth/2+.003,1.47,.022,.012,'#806856');
  }
  b.box(0,5.0,z0,18.86,.74,depth+.23,'#77584a');
  b.box(0,5.45,z0,19,.24,depth+.54,C.stone);
  for(let x=-9;x<=9;x+=.52)b.box(x,5.60,z0,.17,.13,2.55,C.darkWood,'wood');
  for(const dz of [-.76,.76])b.box(0,5.73,z0+dz,19.5,.12,.12,'#7a817d','metal');
  railing(b,-9.45,z0+2.55,9.45,z0+2.55,.90,5.54,C.ink);
  railing(b,-9.45,z0-2.55,9.45,z0-2.55,.90,5.54,C.ink);
  bench(b,-5.2,4.18);bench(b,5.2,4.18);b.sign(0,5.15,.058,3.15,.43,'高架市場','RAIL MARKET','#3b413b','#dfccab');
}
function cable(b,x1,y1,z1,x2,y2,z2,sag){
  for(let i=0;i<8;i++){const f=t=>[x1+(x2-x1)*t,y1+(y2-y1)*t-4*sag*t*(1-t),z1+(z2-z1)*t];
    b.beam(...f(i/8),...f((i+1)/8),.044,'#33383b','metal');}
}
function radio(b){
  const palette=['#755f59','#899392','#aa9c89'];
  for(let i=0;i<3;i++){
    const x=(i-1)*5.1,z=-2.6-i*.50,w=4.92,h=[9.2,15.5,11.3][i];
    b.box(x,h/2,z,w,h,6.7,palette[i]);b.hit(x,z,w,6.7);
    for(let j=0;j<Math.floor(h/2.6);j++){
      const y=1.20+j*2.60;gridWindow(b,x,y,z+3.39,3.98,1.51,C.ink,j%2?'#749093':'#adb5a6');
      b.box(x,y+.99,z+3.46,w,.14,.29,'#c2bfb2');b.box(x+w/2-.23,y,z+3.46,.10,2.6,.1,'#57676a','metal');
    }
    b.box(x,h+.13,z,w+.10,.26,6.79,C.shadow);b.box(x+.55,h+.60,z-.45,2.36,1.0,1.64,C.slate,'metal');
    for(let k=0;k<8;k++)b.box(x+.55,h+.38+k*.08,z+.38,2.13,.035,.034,'#343e40','metal');
    b.cyl(x-.8,h+1.32,z+1.18,.053,2.6,C.shadow,'metal');for(let j=0;j<5;j++)b.box(x-.8,h+2.42,z+.69+j*.24,1.3-j*.12,.039,.04,C.shadow,'metal');
    const face=z+3.38;
    b.box(x+.04,2.90,face+.36,4.95,.55,.96,['#787764','#43595e','#a76c61'][i],'metal');
    b.sign(x+.04,2.94,face+.854,4.38,.40,['光電社','ラジオ','茶房'][i],['OPTICAL PARTS','RADIO WORKS','TEA ROOM'][i],'#273e48','#e9d5ab');
    const sx=x-1.90,sy=h*.60;b.box(sx,sy,face+.52,.90,3.76,.54,C.ink,'metal');b.sign(sx,sy,face+.797,.77,3.56,['部品','電波','珈琲'][i],['01','02','03'][i],['#a7463f','#256477','#dec79a'][i],i===2?'#3e4546':'#ffebba',0,true);
  }
  for(let i=0;i<2;i++){const x=5.1+i*1.1,z=2.1;b.box(x,1.03,z,1.03,2.05,.82,'#a7afaa','metal');b.hit(x,z,1.03,.82);
    b.sign(x,1.42,z+.418,.85,.74,'飲料','COLD DRINKS','#326274','#f8e5ac');b.box(x,.32,z+.418,.68,.18,.024,C.ink,'metal');}
  b.cyl(-8.0,3.15,3.4,.15,6.3,'#736d63');b.hit(-8.0,3.4,.32,.32);b.box(-8,5.68,3.4,1.52,.15,.14,C.ink,'metal');
  for(let i=0;i<3;i++)cable(b,-8.6+i*.45,5.83,3.4,8.9,7.2,-1+i*.4,.85);
  b.box(-4.8,.028,3.8,3.8,.055,.32,'#c0ab72');
}
function stoneGate(b){
  for(let side of [-1,1]){
    let x=side*5.35,z=-1.8;
    b.box(x,3.22,z,5.86,6.44,10.2,'#b37c65','brick');b.hit(x,z,5.86,10.2);
    b.box(x,.48,z,5.99,.95,10.27,C.shadow);
    for(let r=0;r<21;r++){const y=1.00+r*.245;b.box(x,y,z+5.111,5.86,.019,.019,'#746252');
      for(let i=0;i<9;i++){const xx=x-2.65+i*.63+(r%2)*.31;if(xx<x+2.92)b.box(xx,y+.115,z+5.114,.018,.21,.02,'#766456');}}
    for(let i=-1;i<=1;i++){
      let wx=x+i*1.71;gridWindow(b,wx,4.54,z+5.14,1.16,1.82,C.darkWood,'#8b9b91');
      for(let s of [-1,1]){b.box(wx+s*.714,4.54,z+5.18,.25,1.83,.12,'#496151','wood');
        for(let k=-3;k<=3;k++)b.box(wx+s*.714,4.54+k*.23,z+5.25,.22,.042,.035,'#78806b','wood');}
      b.box(wx,3.55,z+5.17,1.54,.15,.30,'#c4ab90');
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
  for(let k=0;k<6;k++){const w=4.92-k*.58;b.box(0,4.36+k*.13,3.8,w,.15,.69,'#c9b496');}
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
      let wx=cx+n*1.68;b.box(wx,1.80,zz,1.32,1.77,.16,'#655249','brick');
      gridWindow(b,wx,1.82,zz+.09,1.05,1.44,'#536251','#9ea394');
      b.box(wx,2.74,zz+.03,1.48,.18,.28,'#b5a28a');b.box(wx,1.00,zz+.11,1.38,.133,.32,'#b0a18c');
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
  for(let k=0;k<10;k++)b.box((k%2)*.15,.024,4.68-k*1.14,3.70,.048,1.08,k%3?'#999487':'#a59f90');
  tree(b,7.05,6.1,'plane',.78,25);bench(b,-5.7,5.40);
}
function lathe(b,x,y,z,profile,n,color,cat='mineral'){
  const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n);b.add(g,cat,color,x,y,z);g.dispose();
}
function riverGlass(b){
  const rings=13,seg=12;let pos=[],inds=[];
  const ring=(j,i)=>{
    const t=j/rings,a=i*2*Math.PI/seg+t*.84,r=3.93*(1-.44*t)+.39*Math.sin(t*Math.PI);
    return [r*Math.cos(a),2.5+33*t,-2.3+r*.84*Math.sin(a)];};
  b.box(0,1.43,-2.3,9.18,2.86,8.10,'#aca69a');b.hit(0,-2.3,9.1,8.1);
  b.box(0,2.75,-2.3,10,.30,8.86,'#777d7a','metal');
  for(let j=0;j<rings;j++)for(let i=0;i<seg;i++){
    const a=ring(j,i),d=ring(j,i+1),e=ring(j+1,i),f=ring(j+1,i+1);const v=pos.length/3;
    pos.push(...a,...d,...e,...f);inds.push(v,v+2,v+1,v+1,v+2,v+3);
    b.beam(...a,...e,i%3===0?.105:.055,i%3===0?'#c8b795':'#729899','metal');
    b.beam(...a,...d,.075,'#507479','metal');
    if(j<rings-1&&i%2===0)b.beam(...a,...f,.066,'#a4aca1','metal');
  }
  const g=quadGeometry(pos,inds);b.add(g,'metal','#54828a',0,0,0);g.dispose();
  const top=ring(rings,0)[1];b.cyl(0,top+.04,-2.3,2.05,.12,C.ink,'metal',1.72,true);
  for(let i=0;i<seg;i++){const a=ring(rings,i),d=ring(rings,i+1);b.beam(...a,...d,.13,'#d1be93','metal');}
  for(let i=-2;i<=2;i++){gridWindow(b,i*1.52,1.42,1.78,1.39,1.83,C.ink,'#89ada8');}
  b.sign(0,2.53,1.78,4.0,.44,'江光','RIVERGLASS','#354548','#eed5a5');
  for(const x of [-6.6,6.6]){b.box(x,.33,-1.8,2.25,.66,7.55,'#a9a396');b.hit(x,-1.8,2.3,7.6);
    for(let i of [-1,1])tree(b,x,-1.8+i*2.04,'plane',.62,i+87);}
  for(const x of [-5,5]){b.cyl(x,1.45,4.92,.075,2.9,C.ink,'metal');b.orb(x,2.97,4.92,.16,.24,.16,'#e7d59a','glow');}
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
  for(let i=0;i<11;i++){const a=i*2.28;b.cyl(2.8+Math.cos(a)*1.60,.235,1.70+Math.sin(a)*.91,.20+(i%3)*.064,.018,i%3?'#839572':'#849c81','foliage',.19);}
  b.sign(-6.6,1.31,5.209,1.3,.58,'曲园','GARDEN','#373d39','#e9d4a8');
}
function hanok(b){
  // The broad shadow line over a maru and the asymmetrical madang courtyard carry
  // the hanok silhouette; residential timber is deliberately unpainted.
  const x=-.55,z=-4.25;b.box(x,.46,z,10.38,.90,4.62,'#9b988c');b.box(x,1.89,z-.22,9.50,2.42,3.56,'#e2d6ba');
  b.hit(x,z,10.38,4.60);b.box(x,.89,z+1.89,10.27,.24,1.48,'#917250','wood');
  for(let i=0;i<16;i++)b.box(x-4.68+i*.62,1.024,z+1.89,.027,.015,1.38,'#6e5846','wood');
  for(let i=-2;i<=2;i++){
    const wx=x+i*2.02;gridWindow(b,wx,2.05,z+1.60,1.62,1.77,'#6a4933','#ded4b4');
    b.box(wx-.92,2.04,z+1.72,.18,2.39,.24,'#71503a','wood');
  }
  b.box(x,3.25,z+1.85,10.08,.30,.36,'#6e4830','wood');
  posts(b,x,z+.20,9.61,4.62,3.10,'#805b3e');
  roof(b,x,z,11.93,6.45,3.42,2.01,'#394247',0,.40);
  // Short second wing meets the court at right angles.
  b.box(5.72,.36,-.16,3.23,.72,6.17,'#898b80');b.box(5.72,1.64,-.16,3.15,2.13,6.17,'#cfc3a5');b.hit(5.72,-.16,3.24,6.18);
  for(let k of [-1,0,1])b.box(4.13,1.6,-.16+k*2.41,.16,2.13,.14,'#77533c','wood');
  gridWindow(b,5.72,1.65,2.98,2.35,1.4,C.wood,'#d9d0b1');
  roof(b,5.72,-.16,7.51,4.82,2.85,1.42,'#42494c',Math.PI/2,.31);
  for(let i=0;i<4;i++){
    const xx=-6.3+(i%2)*.94,zz=.26+Math.floor(i/2)*.94,s=.70+(i%3)*.13;
    lathe(b,xx,.01,zz,[[.2*s,0],[.34*s,.1*s],[.48*s,.49*s],[.41*s,.83*s],[.29*s,.94*s],[.32*s,1.02*s]],16,i%2?'#755241':'#57483d','metal');
    b.cyl(xx,1.05*s,zz,.34*s,.07*s,'#584134','metal');b.hit(xx,zz,.68*s,.68*s);
  }
  for(let s of [-1,1]){
    b.box(s*5.1,.64,4.83,4.38,1.28,.51,'#b9b09a');b.box(s*5.1,1.35,4.83,4.58,.18,.74,'#505659');
    for(let j=0;j<3;j++)b.box(s*5.1,.18+j*.23,4.83,4.39,.041,.54,'#8a8173');b.hit(s*5.1,4.83,4.38,.51);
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
  for(let i=0;i<8;i++)b.box((i%2?-.22:.22),.055,-.47+i*.72,.88,.065,.55,i%3?'#b3ad9f':'#9d9a90');
  b.cyl(2.95,.35,1.08,.42,.70,'#6c6b5c','mineral');b.cyl(2.95,.73,1.08,.46,.14,'#938f78');b.hit(2.95,1.08,.85,.85);
  for(let k=0;k<20;k++){const a=k*2.399; b.beam(2.95,.76,1.08,2.95+Math.cos(a)*.34,1.04+(k%5)*.09,1.08+Math.sin(a)*.32,.044,k%3?'#63774c':'#8d995c','foliage');}
  b.box(0,.015,2.14,1.76,.030,4.62,'#abaaa0');b.sign(-4.9,.98,5.099,1.36,.46,'기와','TILE COURT','#4a443a','#e7dbb7');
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
    b.floor(xx,zz,1.16,.98,h+.05,true);b.add(unit.cyl,'mineral',i%2?'#9c9e94':'#858b86',xx,h/2+.05,zz,.59,h,.49,(i%3)*.28);
  }
  b.box(-4.73,.58,-.53,2.11,.30,8.36,'#a4a69a');b.floor(-4.73,-.53,2.11,8.36,.73);for(const side of [-1,1])b.hit(-4.73+side*1.02,-.53,.1,8.36);for(let side of [-1,1])railing(b,-4.73+side*1.02,-4.71,-4.73+side*1.02,3.65,.88,.73,'#657275');
  for(let i=0;i<5;i++){b.box(-4.73,.44-(i*.069),3.78+i*.29,2.08,.15,.32,'#b6b6aa');b.floor(-4.73,3.78+i*.29,2.08,.32,.515-i*.069);}
  for(let i=0;i<6;i++){b.box(-4.73,.44-(i*.069),-4.87-i*.29,2.08,.15,.32,'#b6b6aa');b.floor(-4.73,-4.87-i*.29,2.08,.32,.515-i*.069);}
  for(let i=0;i<6;i++){const xx=-8.7+i*3.33;b.cyl(xx,.495,3.60,.052,.04,C.warm,'glow');}
  tree(b,6.5,-5.65,'willow',1.23,49);tree(b,-7.65,4.81,'willow',.88,12);
  bench(b,3.89,5.36);bench(b,.45,5.36);
  for(let i=0;i<38;i++){const a=i*2.4,xx=6.75+Math.sin(a)*2.2,zz=-1.86+Math.cos(a)*.48;
    b.beam(xx,.18,zz,xx+.18*Math.sin(a),.53+(i%5)*.08,zz+.19*Math.cos(a),.035,'#839260','foliage');}
  b.box(8.6,1.02,3.71,.78,1.80,.18,'#526063','metal');b.sign(8.6,1.33,3.809,.72,.75,'물길','STREAM WALK','#456b68','#e2e3ca');b.hit(8.6,3.71,.78,.18);
}
function signal(b){
  const x=0,z=-2.05;
  b.cyl(x,.36,z,3.48,.71,'#a8a196','mineral',3.48,true);b.hit(x,z,5.85,5.85);
  lathe(b,x,.7,z,[[1.19,0],[1.04,1.2],[.78,6.0],[.68,15.2],[.77,19.5],[1.77,20.5],[2.93,21.3],[3.01,21.9],[2.82,22.0],[2.8,23.35],[3.01,23.52],[2.93,23.75],[1.72,24.65],[1.14,24.9],[.72,25.1]],36,'#c0bdb1','mineral');
  b.cyl(x,23.33,z,2.82,1.26,'#6a8588','metal',2.82,true);
  for(let k=0;k<28;k++){let a=k*Math.PI*2/28;b.cyl(x+2.83*Math.cos(a),23.33,z+2.83*Math.sin(a),.046,1.25,'#c4bead','metal');}
  for(let j=0;j<2;j++)b.cyl(x,22.76+j*1.28,z,2.91,.100,'#bca477','metal',2.91,true);
  let y=25.75; for(let j=0;j<8;j++){const r=.50-j*.046;b.cyl(x,y+.56,z,r,1.13,j%2?'#af5847':'#d7d5c7','metal');y+=1.13;}
  b.cyl(x,y+.76,z,.052,1.52,C.ink,'metal');b.orb(x,y+1.55,z,.11,.13,.11,'#f49172','glow');
  for(let s of [-1,1]){
    for(let j=0;j<3;j++){const xx=x+s*(1.22+j*.58),h=7.8-j*.48;b.beam(xx,1.1,z-.48,x+s*.82,h,z-.48,.10,'#9e9990','metal');}
    b.box(s*5.55,.35,1.74,3.78,.7,2.05,'#888c80');b.hit(s*5.55,1.74,3.78,2.05);
    tree(b,s*5.61,1.68,'pine',1.20,s+30);
  }
  bench(b,0,4.80,2.7);b.box(-3.68,1.16,3.30,.87,2.22,.18,C.ink,'metal');b.sign(-3.68,1.49,3.405,.79,.91,'전망','LOOKOUT','#435950','#e9dec0');b.hit(-3.68,3.30,.87,.18);
  railing(b,-8.0,-6.8,8.0,-6.8,.91);
}
const makers={tokyo:[shrine,brickMarket,radio],shanghai:[stoneGate,riverGlass,garden],seoul:[hanok,stream,signal]};
/** Coordinates in metres; +Z is the primary street approach. Never dispose parent/graphics materials. */
export function createLandmark(regionId,index,_sharedMaterials){
  const make=makers[regionId]?.[index];if(!make)throw new Error('Unknown Atlas landmark: '+regionId+'/'+index);
  const b=builder();make(b);const result=b.finish();result.group.name='Atlas · '+sites[regionId][index][1];return result;
}
