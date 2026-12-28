/** Original articulated travelers and a constrained, double-sided cloth mantle.
 * Unit: metre; +Y up; local -Z is the face. Time: seconds. No remote assets.
 * Cloth method: Müller et al., Position Based Dynamics (2006),
 * https://diglib.eg.org/items/deb0a7a1-2ddf-496f-889a-fe0df1feeb73
 */
import * as T from '../../js/vendor/three-r160.1.mjs';
import {createLocomotion} from './characters/locomotion.mjs';
import {dressPortrait} from './characters/portrait.mjs';
import {makeTextile,cutCloth,atelierDetails} from './characters/tailoring.mjs';
const TAU=Math.PI*2, clamp=T.MathUtils.clamp;
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const validCity=c=>['tokyo','shanghai','seoul'].includes(c)?c:'tokyo';
const validLook=c=>['signature','heritage','street'].includes(c)?c:'signature';
const DYES={amber:['#674528','#eed09a'],jade:['#204b44','#bad39a'],plum:['#52324e','#e4b5bd']};
const THEMES={
  tokyo: {signature:['#243755','#4b587f','#c39da7','#f7dfbb','#261e29'],heritage:['#313f42','#394d5b','#c5ad79','#dbab8b','#261d1c'],street:['#213142','#856246','#eebc65','#c89279','#292626']},
  shanghai:{signature:['#294b47','#66877c','#dab778','#dfad92','#282328'],heritage:['#385965','#a8b4a6','#d6a05e','#e4ba9c','#252126'],street:['#283440','#576f86','#e8a345','#c98e76','#29232c']},
  seoul:{signature:['#694757','#b9988b','#88a9b6','#e3b9a2','#2e242c'],heritage:['#3e5968','#a9b6b6','#a98861','#d3a48c','#252526'],street:['#344b52','#597b81','#d7a982','#e2b29a','#372b26']}
};

// Loft cross-sections rather than scaling spheres for a recognisable tailored silhouette.
function loft(rings, segments=18) {
  const p=[],uv=[],idx=[];
  rings.forEach(([y,rx,rz,cz=0,cx=0],j)=>{
    for(let i=0;i<segments;i++){
      const a=TAU*i/segments;p.push(cx+rx*Math.sin(a),y,cz+rz*Math.cos(a));uv.push(i/segments,j/(rings.length-1));
    }
  });
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){
    const a=j*segments+i,b=j*segments+(i+1)%segments,c=b+segments,d=a+segments;
    idx.push(a,b,d,b,c,d);
  }
  for(let i=1;i<segments-1;i++){idx.push(0,i+1,i);const e=(rings.length-1)*segments;idx.push(e,e+i,e+i+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
const ellipsoid=()=>new T.SphereGeometry(1,14,10);
function group(parent,x=0,y=0,z=0){const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;}
// One mesh per rigid joint, including all trim. Flat garment colors are converted to
// scene linear before becoming vertex colors; this avoids scores of material draws.
function batch(node,mat) {
  const pos=[],normal=[],colors=[],index=[];
  const matrix=new T.Matrix4(),e=new T.Euler(),q=new T.Quaternion(),v=new T.Vector3(),s=new T.Vector3(),n=new T.Matrix3(),read=new T.Vector3(),tint=new T.Color();
  function add(g,col,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
    matrix.compose(v.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),s.set(sx,sy,sz));n.getNormalMatrix(matrix);tint.set(col);
    const p=g.attributes.position,norm=g.attributes.normal,base=pos.length/3;
    for(let i=0;i<p.count;i++){
      read.fromBufferAttribute(p,i).applyMatrix4(matrix);pos.push(read.x,read.y,read.z);
      read.fromBufferAttribute(norm,i).applyNormalMatrix(n);normal.push(read.x,read.y,read.z);colors.push(tint.r,tint.g,tint.b);
    }
    if(g.index){for(let i=0;i<g.index.count;i++)index.push(base+g.index.getX(i));}
    else for(let i=0;i<p.count;i++)index.push(base+i);
    g.dispose();
  }
  const oval=(col,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>add(ellipsoid(),col,x,y,z,sx,sy,sz,rx,ry,rz);
  const box=(col,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>add(new T.BoxGeometry(1,1,1),col,x,y,z,sx,sy,sz,rx,ry,rz);
  function strip(col,a,b,r){const dir=new T.Vector3(...b).sub(new T.Vector3(...a)),mid=new T.Vector3(...a).add(new T.Vector3(...b)).multiplyScalar(.5),rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize()));add(new T.CylinderGeometry(r,r,dir.length(),6),col,mid.x,mid.y,mid.z,1,1,1,rot.x,rot.y,rot.z);}
  function finish(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(index);g.computeBoundingSphere();const m=new T.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;node.add(m);return m;}
  return {add,oval,box,strip,finish};
}
function makeCape(parent,city,look,base,trim){
  const W=19,H=19,N=W*H,raw=new Float32Array(N*3),last=new Float32Array(N*3),rest=new Float32Array(N*3);
  const aa=[],bb=[],ll=[],kk=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const u=x/(W-1),t=y/(H-1),i=y*W+x,j=i*3,cut=cutCloth(u,t,city,look);
    raw[j]=cut[0];raw[j+1]=cut[1];raw[j+2]=cut[2];
  }
  rest.set(raw);last.set(raw);
  function link(a,b,k){aa.push(a*3);bb.push(b*3);ll.push(Math.hypot(raw[a*3]-raw[b*3],raw[a*3+1]-raw[b*3+1],raw[a*3+2]-raw[b*3+2]));kk.push(k);}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(x<W-1)link(i,i+1,.92);if(y<H-1)link(i,i+W,.96);if(x<W-1&&y<H-1){link(i,i+W+1,.55);link(i+1,i+W,.55);}if(y<H-2)link(i,i+2*W,.085);if(x<W-2)link(i,i+2,.11);}
  // Simulation pins and constraints need not carry the finer sewn-in
  // pleats. Interpolate the cloth driver to a second mesh; offset the
  // shell along its thickness to preserve construction folds after the
  // coarse solver relaxes. Ordinary lighting produces the shadows.
  const SW=49,SH=31,surf=new Float32Array(SW*SH*3),suv=new Float32Array(SW*SH*2),sindex=[];
  const crease=new Float32Array(SW*SH),ripple=new Float32Array(SW*SH);
  for(let j=0;j<SH;j++)for(let i=0;i<SW;i++){
    const n=j*SW+i,u=i/(SW-1),v=j/(SH-1);
    suv[n*2]=u;suv[n*2+1]=1-v;
    // Four fan-shaped lines sweep away from the nape. Irregular spacing and
    // a pair of local branching tension wrinkles avoid a corrugated tube.
    const pleat=Math.cos(TAU*(3.33*u+.39*u*u+.105*Math.sin(v*4.4+u*2.6)-.10*v+.09));
    const amp=(.009+.045*v)*(1-.27*Math.abs(u*2-1))*T.MathUtils.smoothstep(v,.08,.42);
    const ridge=(pleat+.37*Math.cos(2*Math.acos(clamp(pleat,-1,1))+.20)+1.38)*.53;
    const tuck=.008*Math.exp(-(((v-.119-(u-.49)**2*.86)/.054)**2))*Math.sin(u*12+v*6);
    crease[n]=amp*ridge+tuck;ripple[n]=(.0037+.0062*v)*Math.sin(u*TAU*5.2+v*3.1)*v;
    if(j<SH-1&&i<SW-1)sindex.push(n,n+SW,n+1,n+1,n+SW,n+SW+1);
  }
  const folds=new Float32Array(surf.length),xIds=new Uint16Array(SW*4),yIds=new Uint16Array(SH*4),xWeights=new Float32Array(SW*4),yWeights=new Float32Array(SH*4),row=new Float32Array(H*SW*3);
  function basis(n,old,ids,weights){
    for(let i=0;i<n;i++){
      const u=i*(old-1)/(n-1),k=Math.floor(u),t=u-k,t2=t*t,t3=t2*t,j=i*4;
      const coeff=[-.5*t+t2-.5*t3,1-2.5*t2+1.5*t3,.5*t+2*t2-1.5*t3,-.5*t2+.5*t3];
      for(let d=0;d<4;d++){ids[j+d]=clamp(k+d-1,0,old-1);weights[j+d]=coeff[d];}
    }
  }basis(SW,W,xIds,xWeights);basis(SH,H,yIds,yWeights);
  function dressSurface(clock,speed){
    // Separable cubic reconstruction avoids the flat triangular patches
    // of a coarse constraint lattice. Fine tailored folds follow the local
    // cloth normal, including when the hem streams sideways in a sprint.
    for(let y=0;y<H;y++)for(let x=0;x<SW;x++){
      const j=(y*SW+x)*3,q=x*4;
      for(let c=0;c<3;c++){let p=0;for(let k=0;k<4;k++)p+=raw[(y*W+xIds[q+k])*3+c]*xWeights[q+k];row[j+c]=p;}
    }
    for(let y=0;y<SH;y++)for(let x=0;x<SW;x++){
      const j=(y*SW+x)*3,q=y*4;
      for(let c=0;c<3;c++){let p=0;for(let k=0;k<4;k++)p+=row[(yIds[q+k]*SW+x)*3+c]*yWeights[q+k];surf[j+c]=p;}
    }
    const pull=1-.38*Math.min(1,speed/5.8);
    // Evaluate all normals against the original reconstructed surface before
    // changing any vertices, so iteration order does not bias wrinkle normals.
    for(let y=0;y<SH;y++)for(let x=0;x<SW;x++){
      const n=y*SW+x,j=n*3,l=(y*SW+Math.max(0,x-1))*3,r=(y*SW+Math.min(SW-1,x+1))*3;
      const u=(Math.max(0,y-1)*SW+x)*3,d=(Math.min(SH-1,y+1)*SW+x)*3;
      const dx=surf[r]-surf[l],ex=surf[d]-surf[u],dy=surf[r+1]-surf[l+1],ey=surf[d+1]-surf[u+1],dz=surf[r+2]-surf[l+2],ez=surf[d+2]-surf[u+2];
      const nx=ey*dz-ez*dy,ny=ez*dx-ex*dz,nz=ex*dy-ey*dx,len=Math.hypot(nx,ny,nz)||1;
      const v=y/(SH-1),u1=x/(SW-1),t=clock*(1.9+speed*.23);
      const flutter=.006*Math.sin(t*3.1-u1*14-v*8.4)*v*v+.012*Math.sin(t*1.7+u1*16-v*5.2)*v**3*Math.min(1,speed*.20);
      const ridge=(crease[n]*pull+ripple[n]*Math.sin(t)*.38+flutter)/len;
      folds[j]=nx*ridge;folds[j+1]=ny*ridge;folds[j+2]=nz*ridge;
    }
    for(let i=0;i<surf.length;i++)surf[i]+=folds[i];
  }dressSurface(0,0);
  const g=new T.BufferGeometry(),attr=new T.BufferAttribute(surf,3).setUsage(T.DynamicDrawUsage);g.setAttribute('position',attr);g.setAttribute('uv',new T.BufferAttribute(suv,2));g.setIndex(sindex);g.computeVertexNormals();g.attributes.normal.setUsage(T.DynamicDrawUsage);g.boundingSphere=new T.Sphere(new T.Vector3(0,1,.25),1.6);
  const textile=makeTextile(T,city,look,base,trim),mat=textile.mat;
  const mesh=new T.Mesh(g,mat);mesh.name='fejelude · jacquard mantle';mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
  // A real sewn rolled edge rather than a paper-thin two-sided plane.
  // One geometry, four vertices per boundary station; the normals follow
  // the reconstructing textile and remain lit as the hem moves.
  const edgeIds=[];
  for(let x=0;x<SW;x++)edgeIds.push(x);
  for(let y=1;y<SH;y++)edgeIds.push(y*SW+SW-1);
  for(let x=SW-2;x>=0;x--)edgeIds.push((SH-1)*SW+x);
  for(let y=SH-2;y>=1;y--)edgeIds.push(y*SW);
  const edgeP=new Float32Array(edgeIds.length*4*3),edgeUV=new Float32Array(edgeIds.length*4*2),edgeIx=[];
  for(let i=0;i<edgeIds.length;i++){const a=i*4,b=((i+1)%edgeIds.length)*4;
    for(let j=0;j<4;j++){const k=(j+1)%4;edgeIx.push(a+j,b+j,a+k,a+k,b+j,b+k);edgeUV[(a+j)*2]=i/edgeIds.length;edgeUV[(a+j)*2+1]=j/4;}}
  const eg=new T.BufferGeometry(),edgeAttr=new T.BufferAttribute(edgeP,3).setUsage(T.DynamicDrawUsage);eg.setAttribute('position',edgeAttr);eg.setAttribute('uv',new T.BufferAttribute(edgeUV,2));eg.setIndex(edgeIx);eg.boundingSphere=g.boundingSphere.clone();
  const bindingMat=new T.MeshStandardMaterial({color:new T.Color(base).lerp(new T.Color(trim),.35),roughness:.83,metalness:.0,side:T.DoubleSide});
  const binding=new T.Mesh(eg,bindingMat);binding.name='Rolled cloth perimeter · stitched selvedge';binding.castShadow=false;binding.receiveShadow=true;parent.add(binding);
  const pt=new T.Vector3(),before=new T.Vector3(),after=new T.Vector3(),tangent=new T.Vector3(),norm=new T.Vector3(),cross=new T.Vector3();
  function dressEdge(){
    const normals=g.attributes.normal;
    for(let i=0;i<edgeIds.length;i++){
      const id=edgeIds[i],p=edgeIds[(i+edgeIds.length-1)%edgeIds.length],n=edgeIds[(i+1)%edgeIds.length];pt.fromArray(surf,id*3);
      tangent.fromArray(surf,n*3).sub(before.fromArray(surf,p*3)).normalize();norm.fromBufferAttribute(normals,id).normalize();cross.crossVectors(norm,tangent).normalize();norm.crossVectors(tangent,cross).normalize();
      const lower=id>=SW*(SH-1),radius=lower?.0042:.00265;
      for(let j=0;j<4;j++){const a=(i*4+j)*3,ang=(j+.5)*TAU/4,x=Math.cos(ang)*radius,y=Math.sin(ang)*radius*.75;
        edgeP[a]=pt.x+cross.x*x+norm.x*y;edgeP[a+1]=pt.y+cross.y*x+norm.y*y;edgeP[a+2]=pt.z+cross.z*x+norm.z*y;}
    }
    edgeAttr.needsUpdate=true;eg.computeVertexNormals();
  }dressEdge();
  // The body proxy is transformed with the current chest, not the old
  // standing coordinates. Side-wrapped edges are free to pass around it.
  const chestInv=new T.Matrix4(),torsoPoint=new T.Vector3(),shoulderPose=new T.Matrix4();
  function collideTorso(j){
    torsoPoint.fromArray(raw,j).applyMatrix4(chestInv);const h=torsoPoint.y;
    if(h<.79||h>1.48)return;
    const neck=T.MathUtils.smoothstep(h,1.335,1.45),broad=T.MathUtils.smoothstep(h,1.02,1.31),
      constExtra=look==='heritage'?.041:0,rx=T.MathUtils.lerp(.176+.058*broad+constExtra*.65,.083,neck),rz=T.MathUtils.lerp(.151+.019*broad+constExtra,.077,neck);
    const dx=torsoPoint.x,dz=torsoPoint.z-.003,e=Math.hypot(dx/rx,dz/rz);
    if(e<1){const inv=1/Math.max(.003,e);torsoPoint.x=dx*inv;torsoPoint.z=.003+dz*inv;torsoPoint.applyMatrix4(shoulderPose).toArray(raw,j);}
  }
  function collideArm(j,legs){
    for(let side=0;side<2;side++)for(let k=0;k<2;k++){
      const ia=18+side*9+k*3,ib=ia+3,ax=legs[ia],ay=legs[ia+1],az=legs[ia+2];
      const dx=legs[ib]-ax,dy=legs[ib+1]-ay,dz=legs[ib+2]-az,h=dx*dx+dy*dy+dz*dz||.000001,
        u=clamp(((raw[j]-ax)*dx+(raw[j+1]-ay)*dy+(raw[j+2]-az)*dz)/h,0,1),
        px=ax+u*dx,py=ay+u*dy,pz=az+u*dz,ex=raw[j]-px,ey=raw[j+1]-py,ez=raw[j+2]-pz,r=k===0?.083:.075;
      const len=Math.hypot(ex,ey,ez);
      if(len<r){const d=(r-len)/Math.max(.004,len);raw[j]+=ex*d;raw[j+1]+=ey*d;raw[j+2]+=ez*d;}
    }
  }
  function integrate(h,time,speed,turn,vy,weather,legs){
    const rain=weather==='rain',snow=weather==='snow',calm=weather==='fog';
    const windStrength=rain?1.7:snow?1.22:calm?.46:1,drag=rain?.966:.978;
    for(let i=W;i<N;i++){
      const j=i*3,t=(i/W|0)/(H-1),x=raw[j],y=raw[j+1],z=raw[j+2],wind=Math.sin(time*1.7+t*5.8)*.60+Math.sin(time*3.1+x*9-t*2)*.23;
      const ax=(rest[j]-x)*(5-1.6*t)+(wind*(3.8+2.1*(x+.2))*windStrength+turn*.8+swayX*.72)*t,ay=(rain?-9.1:-7.8)+(rest[j+1]-y)*2.3+t*speed*.43,az=(rest[j+2]-z)*(7.4-3.9*t)+t*(1.3+speed*(rain?1.10:1.56)+wind*.82*windStrength+swayZ*.63+Math.min(5,Math.abs(vy))*.45);
      raw[j]=x+(x-last[j])*drag+ax*h*h;raw[j+1]=y+(y-last[j+1])*drag+ay*h*h;raw[j+2]=z+(z-last[j+2])*drag+az*h*h;last[j]=x;last[j+1]=y;last[j+2]=z;
    }
    for(let iter=0;iter<4;iter++){
      for(let i=0;i<aa.length;i++){
        const a=aa[i],b=bb[i],invA=a>=W*3?1:0,invB=b>=W*3?1:0;if(!invA&&!invB)continue;
        const dx=raw[b]-raw[a],dy=raw[b+1]-raw[a+1],dz=raw[b+2]-raw[a+2],len=Math.sqrt(dx*dx+dy*dy+dz*dz)||.0001,k=(1-ll[i]/len)*kk[i]/(invA+invB);
        if(invA){raw[a]+=dx*k;raw[a+1]+=dy*k;raw[a+2]+=dz*k;}if(invB){raw[b]-=dx*k;raw[b+1]-=dy*k;raw[b+2]-=dz*k;}
      }
      for(let i=W;i<N;i++){
        const j=i*3,x=raw[j],y=raw[j+1];
        if(y>.80){collideTorso(j);if(y<1.39)collideArm(j,legs);}
        else{
          let back=.109*Math.sqrt(Math.max(0,1-(x/.176)**2));
          const hasSkirt=look==='heritage'||city==='tokyo'&&look==='signature';
          const hem=look==='heritage'?(city==='seoul'?.40:.44):.62;
          if(hasSkirt&&y>hem-.03){
            const swayRadius=look==='heritage'?.275:.267,r=(look==='heritage'?.207:.189)*Math.sqrt(Math.max(0,1-(x/swayRadius)**2))+.018;
            back=Math.max(back,r);
          }
          for(let side=0;side<2;side++)for(let k=0;k<2;k++){
            const ia=side*9+k*3,ib=ia+3,ax=legs[ia],ay=legs[ia+1],az=legs[ia+2];
            const dx=legs[ib]-ax,dy=legs[ib+1]-ay,dz=legs[ib+2]-az;
            const hyp=dx*dx+dy*dy||.00001,u=clamp(((x-ax)*dx+(y-ay)*dy)/hyp,0,1);
            const ex=x-ax-u*dx,ey=y-ay-u*dy,r=k===0?.100:.078,ds=ex*ex+ey*ey;
            if(ds<r*r)back=Math.max(back,az+u*dz+Math.sqrt(r*r-ds)+.013);
          }raw[j+2]=Math.max(raw[j+2],back);
        }
        // Rows nearest the sewn neckline are only partially attached. This
        // follows shoulder motion without allowing the neck seam to flip up.
        if(i<3*W){const w=i<2*W?.44:.22;raw[j]+=(anchorField[j]-raw[j])*w;raw[j+1]+=(anchorField[j+1]-raw[j+1])*w;raw[j+2]+=(anchorField[j+2]-raw[j+2])*w;}

      }
    }
  }
  const q=new T.Vector3(),anchorField=new Float32Array(3*W*3);let accum=0,t=0;const localMove=new T.Vector3();let lastVelocity=new T.Vector3(),swayX=0,swayZ=0;
  return {points:N,reset(){raw.set(rest);last.set(rest);accum=t=0;lastVelocity.set(0,0,0);swayX=swayZ=0;dressSurface(0,0);attr.needsUpdate=true;g.computeVertexNormals();dressEdge();},setDye(id){
    const [color,edge]=DYES[id]||[base,trim];textile.setDye(color,edge);bindingMat.color.set(color).lerp(new T.Color(edge),.35);
  },update(dt,speed,turn,vy,weather,legs,shoulder,movement,deltaYaw){
    if(dt>0){
      localMove.copy(movement).multiplyScalar(1/dt);
      // Convert torso acceleration to the local frame. Smooth the impulse at
      // contact discontinuities and keep it bounded on low-frame-rate devices.
      swayX=damp(swayX,clamp((lastVelocity.x-localMove.x)/dt,-19,19),8,dt);
      swayZ=damp(swayZ,clamp((lastVelocity.z-localMove.z)/dt,-17,17),8,dt);
      lastVelocity.copy(localMove);
      const ca=Math.cos(deltaYaw),sa=Math.sin(deltaYaw);
      for(let i=W;i<N;i++){
        const j=i*3,w=(i/W|0)/(H-1),a=w*.62,b=w*.78,x=raw[j],z=raw[j+2],lx=last[j],lz=last[j+2];
        raw[j]+=((ca*x-sa*z)-x)*a;raw[j+2]+=((sa*x+ca*z)-z)*a;
        last[j]+=((ca*lx-sa*lz)-lx)*b;last[j+2]+=((sa*lx+ca*lz)-lz)*b;
      }
    }
    textile.setWeather(weather==='rain');shoulderPose.copy(shoulder);chestInv.copy(shoulder).invert();
    // Shoulder pins follow the actual ribcage (including its rest weight shift,
    // counterturn and stride). The loose sections lag; they are not parented.
    for(let r=0;r<3;r++)for(let x=0;x<W;x++){const j=(r*W+x)*3;q.fromArray(rest,j).applyMatrix4(shoulder);q.toArray(anchorField,j);
      if(r===0){raw[j]=last[j]=q.x;raw[j+1]=last[j+1]=q.y;raw[j+2]=last[j+2]=q.z;}
    }
    accum+=Math.min(.075,dt);const step=1/60;let count=0;while(accum>=step&&count<5){accum-=step;t+=step;integrate(step,t,speed,turn,vy,weather,legs);count++;}if(count){dressSurface(t,speed);attr.needsUpdate=true;g.computeVertexNormals();dressEdge();}},dispose(){textile.dispose();bindingMat.dispose();}};
}
function traveler(root,region,look){
  const [ink,coat,thread,skin,hair]=THEMES[region][look],dark='#20222b',sole='#292831';
  const heritage=look==='heritage',street=look==='street',aoi=region==='tokyo'&&look==='signature';
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.80,metalness:.025}),rig=group(root),hip=group(rig,0,.88,0),chest=group(hip,0,.065,0),head=group(chest,0,.545,-.012);
  // Adult silhouette at unchanged gameplay/collision height. Scale the
  // whole fitted head and accessories, not just the visible face.
  head.scale.set(.932,.925,.953);
  const torso=batch(chest,mat);torso.add(loft([[-.13,.164,.133,.009],[-.025,.152,.117],[.075,.152,.120],[.18,.171,.133,-.006],[.30,.195,.126,-.009],[.407,.213,.105],[.457,.156,.090],[.490,.066,.075,-.008]]),coat);
  // Draped lower garment with a lined hem and embroidered edge.
  const skirt=batch(hip,mat),hem=heritage?-.34:aoi?-.21:-.115;
  skirt.add(loft([[hem,.206,.146,.018],[hem+.02,.207,.147,.018],[-.07,.174,.133,.012],[.075,.160,.117]]),heritage||aoi?ink:coat);
  skirt.add(loft([[hem+.012,.207,.148,.018],[hem+.021,.208,.149,.018]]),thread);
  skirt.add(loft([[.026,.164,.124],[.089,.162,.123]]),heritage?thread:ink);
  skirt.box(heritage?ink:thread,0,.056,-.122,heritage?.067:.033,.029,.009);
  if(heritage){
    torso.strip(thread,[-.092,.445,-.076],[.125,.115,-.110],.012);torso.strip(ink,[-.079,.445,-.083],[.137,.116,-.109],.006);
    torso.strip(thread,[.094,.438,-.075],[-.019,.29,-.139],.011);
    if(region==='tokyo')for(let i=0;i<4;i++){torso.add(loft([[.175+i*.048,.177+i*.007,.145],[.204+i*.048,.182+i*.007,.143]]),i%2?ink:'#464b42');}
    if(region==='seoul'){torso.box(thread,.085,.267,-.14,.095,.027,.018,0,0,.26);torso.strip(thread,[.094,.27,-.15],[.123,.05,-.13],.011);}
  }else{
    torso.add(loft([[.412,.099,.093],[.445,.102,.096],[.502,.079,.083]]),ink);
    torso.strip(thread,[.006,.423,-.109],[.006,.312,-.141],.003);
    torso.strip(thread,[.006,.312,-.141],[.006,.176,-.144],.003);
    torso.strip(thread,[.006,.176,-.144],[.006,.035,-.126],.003);
    for(const s of [-1,1]){
      torso.strip(ink,[s*.163,.414,-.061],[s*.138,.332,-.110],.008);
      torso.strip(ink,[s*.138,.332,-.110],[s*.045,.30,-.140],.006);
      torso.strip(ink,[s*.139,.11,-.087],[s*.127,.29,-.106],.003);
    }
    torso.box(thread,-.084,.265,-.128,.036,.011,.006,0,-.22,-.10);
    torso.box(thread,-.085,.25,-.130,.025,.006,.006,0,-.22,-.10);
    torso.strip(ink,[.075,.13,-.12],[.148,.184,-.101],.009);
    torso.strip(ink,[-.075,.13,-.12],[-.148,.184,-.101],.009);
    if(street){torso.strip(ink,[-.162,.42,-.063],[.135,.065,-.112],.018);torso.box(ink,.118,.085,-.121,.092,.095,.036,0,0,.12);torso.box(thread,.119,.1,-.143,.071,.008,.004,0,0,.12);}
    else{torso.strip(thread,[-.161,.392,-.085],[-.045,.374,-.124],.006);torso.strip(thread,[.161,.392,-.085],[.045,.374,-.124],.006);}
  }
  for(const side of [-1,1]){torso.oval(thread,.147*side,.414,.088,.020,.024,.012);torso.strip(ink,[.143*side,.412,.085],[.170*side,.33,.104],.010);}
  const coatFallback=[torso.finish(),skirt.finish()],shoeFallback=[];
  const face=batch(head,mat);
  face.add(loft([[-.062,.061,.059,.007],[.044,.066,.07,.007]]),skin);
  face.add(loft([[.012,.043,.055,-.035],[.031,.073,.084,-.024],[.064,.088,.092,-.019],[.115,.100,.096,-.011],[.170,.101,.091,-.006],[.214,.089,.084],[.241,.051,.055]],22),skin);
  for(const side of [-1,1]){
    face.oval(skin,.1*side,.109,.003,.018,.031,.018);face.oval('#ab7e6d',.108*side,.111,-.009,.009,.018,.008);
    face.oval('#ece1cd',.042*side,.127,-.101,.026,aoi?.013:.008,.006,0,-.27*side,.05*side);
    face.oval(hair,.042*side,.128,-.106,.010,aoi?.012:.008,.005);face.oval('#fff1d4',.039*side,.132,-.111,.003,.003,.002);
    face.strip(hair,[.020*side,.149,-.100],[.063*side,.151,-.086],.004);
  }
  face.oval(skin,0,.104,-.105,.012,.027,.015);face.oval(skin,0,.091,-.114,.014,.009,.011);
  face.strip('#9d6863',[-.020,.068,-.105],[0,.066,-.112],.0024);
  face.strip('#9d6863',[0,.066,-.112],[.020,.068,-.105],.0024);
  face.add(loft([[.134,.102,.087,.015],[.179,.111,.100,.002],[.224,.101,.089],[.251,.077,.072],[.267,.036,.037]]),hair);
  face.oval(hair,0,.130,.061,.098,.090,.059);
  for(let s=0;s<5;s++){const w=(s-2)/2;face.oval(hair,.047*w,.178,-.085+.025*w*w,.033,.042,.019,0,.13*w,-.47+w*.1);}
  // Tapered hand-profiled locks give a forehead break and asymmetry in profile.
  if(!street){
    const warmHair=new T.Color(hair).lerp(new T.Color('#886354'),.10).getHex();
    for(let j=-2;j<=2;j++){
      const t=j/2,thickness=.016+.004*(1-Math.abs(t)),x=.038*t;
      face.add(loft([[0,.001,.002],[.012,thickness*.60,.006],[.031,thickness,.009],[.061,thickness*.73,.009],[.076,.003,.004]],9),j%2?warmHair:hair,x,.145+.013*t*t,-.100+.018*t*t,1,1,1,-.18,-.13*t,-.43+.09*t);
    }
  }
  if(aoi){for(const s of [-1,1]){face.oval(hair,s*.087,.127,.004,.027,.091,.07,-.06,0,-s*.09);face.oval(hair,s*.074,.009,.084,.032,.079,.035,-.24,0,s*.08);face.oval(thread,s*.07,.079,.086,.029,.014,.032);
    face.add(loft([[-.115,.004,.006],[-.075,.020,.021],[-.02,.027,.025],[.027,.024,.020]],10),hair,s*.090,.023,.083,1,1,1,-.17,0,s*.09);
    face.strip('#4a3943',[s*.08,.167,.096],[s*.074,.115,.116],.004);
    face.strip('#4a3943',[s*.081,.05,.111],[s*.086,-.041,.115],.0035);
    face.strip(thread,[s*.077,.155,-.066],[s*.097,.162,-.043],.004);}}
  if(heritage&&region==='seoul'){
    face.add(loft([[.212,.194,.185,.014],[.221,.194,.185,.014],[.234,.092,.089],[.31,.071,.071],[.32,.065,.065]],28),'#2c2c33');
    for(const s of [-1,1])face.strip(ink,[s*.095,.217,-.010],[s*.05,.034,-.042],.0035);
  }else if(heritage){face.oval(hair,0,.251,.040,.047,.043,.046);face.add(loft([[.223,.10,.089],[.236,.098,.089]]),ink);if(region==='shanghai')face.strip(thread,[-.078,.251,.044],[.085,.255,.047],.004);}
  else if(street){face.add(loft([[.162,.105,.105,.001],[.172,.112,.111,.001],[.229,.103,.102],[.262,.070,.073],[.277,.027,.036]]),ink);if(region!=='seoul')face.oval(ink,0,.176,-.11,.091,.010,.057,-.08);else face.add(loft([[.165,.111,.109,.002],[.198,.11,.108,.002]]),coat);}
  else if(region==='seoul')face.oval(hair,0,.174,.094,.06,.056,.073);
  const faceFallback=face.finish();
  const legs=[],arms=[];
  for(const side of [-1,1]){
    const thigh=group(hip,side*.089,-.03,0),shin=group(thigh,0,-.405,0),shoe=group(shin,0,-.376,0);
    const top=batch(thigh,mat),lower=batch(shin,mat),foot=batch(shoe,mat);
    const r=heritage?.090:.076;
    top.add(loft([[-.408,r*.67,.069],[-.355,r*.80,.074],[-.22,r*.95,.087],[-.085,r*1.07,.096],[.022,r*.95,.086]]),ink);
    lower.add(loft([[-.38,.047,.048,.001],[-.276,.05,.057,.012],[-.159,.068,.074,.015],[-.056,.064,.071],[.018,.056,.064]]),ink);
    lower.add(loft([[-.351,.052,.056],[-.334,.053,.057]]),heritage?thread:coat);
    foot.add(loft([[-.070,.062,.127,-.045],[-.052,.066,.130,-.045],[-.029,.062,.121,-.042],[.001,.058,.079,-.018],[.041,.052,.054,.006]]),dark);
    foot.add(loft([[-.071,.063,.128,-.045],[-.056,.067,.131,-.045]]),sole);
    if(!heritage)for(let j=0;j<3;j++)foot.strip(thread,[-.025,-.002-j*.006,-.052-j*.021],[.025,-.002-j*.006,-.052-j*.021],.002);
    coatFallback.push(top.finish(),lower.finish());shoeFallback.push(foot.finish());legs.push({thigh,shin,shoe,side});
    const arm=group(chest,side*.185,.391,0),elbow=group(arm,side*.015,-.244,0),hand=group(elbow,0,-.230,0);
    const sleeve=batch(arm,mat),cuff=batch(elbow,mat),palm=batch(hand,mat),sleeveW=heritage?.081:.062;
    sleeve.add(loft([[-.251,sleeveW*.79,.061],[-.189,sleeveW*.95,.067],[-.074,sleeveW*1.2,.085],[-.017,sleeveW*1.27,.083],[.029,sleeveW*.83,.057]]),coat);
    cuff.add(loft([[-.221,heritage?.084:.043,heritage?.072:.046],[-.19,heritage?.087:.046,heritage?.076:.051],[-.095,sleeveW,.067],[.013,sleeveW*.82,.059]]),coat);
    cuff.add(loft([[-.237,heritage?.083:.044,heritage?.072:.044],[-.208,heritage?.086:.046,heritage?.074:.049]]),ink);
    sleeve.strip(thread,[side*sleeveW,.003,-.009],[side*sleeveW*.98,-.15,-.018],.004);
    palm.oval(skin,0,-.047,-.004,.030,.063,.026);palm.oval(skin,-side*.024,-.041,-.018,.015,.029,.015,.32);
    coatFallback.push(sleeve.finish(),cuff.finish());const palmMesh=palm.finish();arms.push({arm,elbow,hand,side,palmMesh});
  }
  const portrait=dressPortrait({rig,hip,chest,head,faceFallback,arms,legs,coatFallback,shoeFallback,region,look,skin,thread});
  const atelier=atelierDetails(T,{rig,hip,chest,head,arms,legs,region,look,ink,coat,thread});
  const cape=makeCape(rig,region,look,ink,thread);
  return {rig,hip,chest,head,arms,legs,cape,portrait,atelier,ready:portrait.ready,dispose(){portrait.dispose();atelier.dispose();rig.removeFromParent();rig.traverse(o=>o.geometry?.dispose());cape.dispose();mat.dispose();}};
}
/** Build and control a traveler. Input frame deltas for look are CSS pixels.
 * jump is edge-triggered in walking modes. In free camera jump/down fly up/down.
 */
export function createPlayer(scene,camera,world,{region='tokyo',character='signature'}={}){
  let city=validCity(region),look=validLook(character),mode='third',disposed=false;
  const actor=group(scene),position=actor.position,camCandidate=new T.Vector3(),vel=new T.Vector3(),target=new T.Vector3(),aim=new T.Vector3(),desired=new T.Vector3(),forward=new T.Vector3(),freePos=new T.Vector3();
  actor.name='Atlas traveler';
  // A short-range contact term anchors the soles even on tiers without shadow maps.
  // Feather to zero on the outskirts, then fade and broaden as the actor leaves the ground.
  const stamp=document.createElement('canvas');stamp.width=stamp.height=64;
  const ctx=stamp.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,31);
  gradient.addColorStop(0,'rgba(255,255,255,0.88)');gradient.addColorStop(.24,'rgba(255,255,255,0.72)');gradient.addColorStop(.62,'rgba(255,255,255,0.28)');gradient.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const stampMap=new T.CanvasTexture(stamp),shadowMaterial=new T.MeshBasicMaterial({map:stampMap,color:0x182028,transparent:true,depthWrite:false,opacity:.30,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),shadowMesh=new T.Mesh(new T.PlaneGeometry(1,1),shadowMaterial);
  const shadowNormal=new T.Vector3(),up=new T.Vector3(0,1,0),attitude=new T.Quaternion(),shadowYaw=new T.Quaternion(),shadowFloor=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2);
  shadowMesh.name='Traveler contact';shadowMesh.renderOrder=1;scene.add(shadowMesh);
  // Split broad body occlusion from the short high-density patch immediately
  // beneath each sole. A raised foot must not leave a still-dark decal.
  const soles=[-1,1].map(side=>{const m=shadowMaterial.clone();m.opacity=.8;
    const o=new T.Mesh(shadowMesh.geometry,m);o.name='Sole contact '+side;o.renderOrder=2;scene.add(o);return o;});
  const solePoint=new T.Vector3();
  const coatShoulder=new T.Matrix4(),chestBind=new T.Matrix4().makeTranslation(0,-.945,0);
  const gait=createLocomotion(),clothLegs=new Float32Array(36),capeMotion=new T.Vector3(),lastActor=new T.Vector3(),kneeWorld=new T.Vector3();
  let dye='default';let model=traveler(actor,city,look),yaw=0,pitch=.18,bodyYaw=0,time=0,phase=0,walk=0,vertical=0,grounded=true,jumpWasDown=false,snap=true,coyote=.1,jumpBuffer=0,boom=3.55,chaseOffset=.33;
  const stepInto=(x,z)=>!world.collides(x,z,.225)&&world.groundHeight(x,z)-position.y<.39;
  const groundAt=()=>world.groundHeight(position.x,position.z);
  function setDye(id){
    const next=Object.prototype.hasOwnProperty.call(DYES,id)?id:'default';
    if(disposed||next===dye)return;dye=next;model.cape.setDye(dye);
  }
  function setCharacter(id){const next=validLook(id);if(next===look||disposed)return;look=next;model.dispose();model=traveler(actor,city,look);gait.reset();if(dye!=='default')model.cape.setDye(dye);}
  function setMode(id){if(!['third','first','free','photo'].includes(id)||disposed||id===mode)return;
    if(id==='free'){freePos.copy(camera.position);camera.getWorldDirection(forward);yaw=Math.atan2(forward.x,-forward.z);pitch=clamp(Math.asin(clamp(-forward.y,-1,1)),-1.32,1.32);}
    if(id==='first'&&mode==='third')pitch=.02;
    if((id==='third'||id==='photo')&&(mode==='first'||mode==='free')){pitch=.18;boom=3.55;}
    mode=id;chaseOffset=id==='third'?.33:0;actor.visible=mode!=='first';snap=true;vel.set(0,0,0);jumpWasDown=false;jumpBuffer=0;
  }
  function reset(nextWorld=world,nextRegion=city,id=look){
    if(disposed)return;world=nextWorld;const c=validCity(nextRegion),l=validLook(id);
    if(c!==city||l!==look){city=c;look=l;model.dispose();model=traveler(actor,city,look);gait.reset();if(dye!=='default')model.cape.setDye(dye);}
    const spawn=world.spawn;position.set(spawn.x,spawn.y,spawn.z);position.y=groundAt();vel.set(0,0,0);vertical=0;grounded=true;coyote=.1;jumpBuffer=0;jumpWasDown=false;walk=0;phase=0;gait.reset();model.cape.reset();lastActor.copy(position);capeMotion.set(0,0,0);
    yaw=Number.isFinite(spawn.yaw)?spawn.yaw:0;bodyYaw=-yaw-.095;actor.rotation.y=bodyYaw;pitch=.18;mode='third';actor.visible=true;snap=true;boom=3.55;chaseOffset=.33;
    update(0,{});
  }
  function animate(dt,speed,turn,weather){
    const m=model,pose=gait.step(dt,speed,turn,vertical,grounded,world,actor,m,time);
    phase=pose.phase;walk=pose.walk;
    if(actor.visible){
      m.portrait.update(time,walk,pose.run,turn,grounded);
      m.atelier.update(time,walk,Math.sin(phase),turn,pose.run,m.legs);
      m.rig.updateWorldMatrix(true,true);
      // Exact articulated hip, knee and ankle positions, including lateral
      // stance and bank. The textile collision uses real capsule axes.
      for(let k=0;k<2;k++){
        const leg=m.legs[k],j=k*9;
        m.rig.worldToLocal(leg.thigh.getWorldPosition(kneeWorld)).toArray(clothLegs,j);
        m.rig.worldToLocal(leg.shin.getWorldPosition(kneeWorld)).toArray(clothLegs,j+3);
        m.rig.worldToLocal(leg.shoe.getWorldPosition(kneeWorld)).toArray(clothLegs,j+6);
        const arm=m.arms[k],a=j+18;
        m.rig.worldToLocal(arm.arm.getWorldPosition(kneeWorld)).toArray(clothLegs,a);
        m.rig.worldToLocal(arm.elbow.getWorldPosition(kneeWorld)).toArray(clothLegs,a+3);
        m.rig.worldToLocal(arm.hand.getWorldPosition(kneeWorld)).toArray(clothLegs,a+6);
      }
      const previousYaw=actor.rotation.y-turn*dt;
      capeMotion.subVectors(position,lastActor).applyAxisAngle(up,-actor.rotation.y);
      m.hip.updateMatrix();m.chest.updateMatrix();coatShoulder.multiplyMatrices(m.hip.matrix,m.chest.matrix).multiply(chestBind);
      m.cape.update(dt,speed,turn,vertical,weather,clothLegs,coatShoulder,capeMotion,actor.rotation.y-previousYaw);
    }
    lastActor.copy(position);
  }
  function clearCameraPath(a,b,r=.105){
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    const n=Math.min(42,Math.max(1,Math.ceil(Math.hypot(dx,dz)/.15)));
    for(let i=1;i<=n;i++){const t=i/n,x=a.x+dx*t,y=a.y+dy*t,z=a.z+dz*t;
      if(world.collides(x,z,r)||y<world.groundHeight(x,z)+.11)return false;}
    return true;
  }
  function placeCamera(dt){
    const alpha=snap?1:1-Math.exp(-12*dt);
    if(mode==='free'){
      camera.position.copy(freePos);aim.copy(freePos).addScaledVector(forward,10);camera.lookAt(aim);snap=false;return;
    }
    if(mode==='first'){
      desired.set(position.x,position.y+1.62,position.z);camCandidate.copy(camera.position).lerp(desired,alpha);
      if(snap||!clearCameraPath(camera.position,camCandidate))camera.position.copy(desired);else camera.position.copy(camCandidate);
      if(!clearCameraPath(desired,camera.position,.15))camera.position.copy(desired);
      aim.copy(camera.position).addScaledVector(forward,10);camera.lookAt(aim);snap=false;return;
    }
    target.set(position.x,position.y+1.09,position.z);
    // A small right-shoulder offset creates foreground/subject/background
    // separation. Suppress it at walls; photo mode remains centered.
    const lateral=mode==='third'?.33:0,sx=Math.cos(yaw)*lateral,sz=Math.sin(yaw)*lateral;
    let shifted=!!lateral;
    for(let j=1;shifted&&j<=3;j++)if(world.collides(target.x+sx*j/3,target.z+sz*j/3,.19))shifted=false;
    if(mode==='third'&&shifted)chaseOffset=snap?.33:damp(chaseOffset,.33,6.8,dt);
    else chaseOffset=0; // an obstructed offset retracts immediately
    target.x+=Math.cos(yaw)*chaseOffset;target.z+=Math.sin(yaw)*chaseOffset;
    const distance=mode==='photo'?4.25:3.21,cp=Math.cos(pitch),dx=-Math.sin(yaw)*cp,dy=Math.sin(pitch),dz=Math.cos(yaw)*cp;
    let maxBoom=distance;
    // Sweep the boom against walkable space, rather than reveal building interiors.
    for(let d=.14;d<=distance+.14;d+=.14){const l=Math.min(d,distance),x=target.x+dx*l,z=target.z+dz*l;
      if(world.collides(x,z,.18)||target.y+dy*l<world.groundHeight(x,z)+.13){maxBoom=Math.max(.04,l-.155);break;}}
    boom=maxBoom<boom||snap?maxBoom:damp(boom,maxBoom,6,dt);
    desired.set(target.x+dx*boom,target.y+dy*boom,target.z+dz*boom);
    // Never interpolate through walls when the camera retracts.
    if(world.collides(desired.x,desired.z,.10))desired.copy(target);
    camCandidate.copy(camera.position).lerp(desired,alpha);
    if(snap||world.collides(camera.position.x,camera.position.z,.115)||boom<distance-.06||
        !clearCameraPath(camera.position,camCandidate)||!clearCameraPath(target,camCandidate))camera.position.copy(desired);
    else camera.position.copy(camCandidate);
    // Switch to a clear forward view in tight corners. Hysteresis prevents flicker.
    const clear = boom > (actor.visible ? .72 : .92);
    actor.visible = shadowMesh.visible = clear;
    if (!clear) {
      for (const sole of soles) sole.visible = false;
      aim.copy(camera.position).addScaledVector(forward, 4);
      camera.lookAt(aim);
    } else camera.lookAt(target);
    snap = false;
  }
  function update(delta,input={}){
    if(disposed)return;const dt=clamp(Number.isFinite(delta)?delta:0,0,.08);time+=dt;
    const mx=clamp(Number(input.moveX)||0,-1,1),mz=clamp(Number(input.moveZ)||0,-1,1),len=Math.max(1,Math.hypot(mx,mz));
    if(input.center){yaw=-bodyYaw;pitch=mode==="first"?0:.18;} yaw=(yaw+(Number(input.lookX)||0)*.0044)%TAU;pitch=clamp(pitch+(Number(input.lookY)||0)*.0033,mode==='first'||mode==='free'?-1.37:-.17,mode==='first'||mode==='free'?1.37:1.08);
    const sy=Math.sin(yaw),cy=Math.cos(yaw),cp=Math.cos(pitch);forward.set(sy*cp,-Math.sin(pitch),-cy*cp);
    if(mode==='free'){
      const v=(input.sprint?12:5.2)*dt;freePos.x+=v*(cy*mx/len+forward.x*mz/len);freePos.z+=v*(sy*mx/len+forward.z*mz/len);freePos.y+=v*(forward.y*mz/len+(input.jump?1:0)-(input.down?1:0));
      freePos.y=clamp(freePos.y,world.groundHeight(freePos.x,freePos.z)+.3,world.groundHeight(freePos.x,freePos.z)+120);
    }
    let turn=0;
    if(mode==='third'||mode==='first'||mode==='photo'){
      // Photo reposition remains a walking actor with normal collision and
      // terrain checks, but moves deliberately slowly; no photo-mode sprint
      // or jump. Orbit input and the user's chosen composition are preserved.
      const photo=mode==='photo',speed=photo?1.25:input.sprint?5.8:2.55,goalX=(mx*cy+mz*sy)*speed/len,goalZ=(mx*sy-mz*cy)*speed/len;
      vel.x=damp(vel.x,goalX,grounded?13:4,dt);vel.z=damp(vel.z,goalZ,grounded?13:4,dt);
      if(photo)jumpBuffer=0;else if(input.jump&&!jumpWasDown)jumpBuffer=.14;else jumpBuffer=Math.max(0,jumpBuffer-dt);coyote=grounded?.095:Math.max(0,coyote-dt);
      if(jumpBuffer>0&&coyote>0){vertical=5.25;grounded=false;jumpBuffer=0;coyote=0;}
      const steps=Math.max(1,Math.ceil(dt*100)),h=dt/steps;
      for(let j=0;j<steps;j++){
        const nx=position.x+vel.x*h;if(nx===position.x||stepInto(nx,position.z))position.x=nx;else vel.x=0;
        const nz=position.z+vel.z*h;if(nz===position.z||stepInto(position.x,nz))position.z=nz;else vel.z=0;
        const floor=groundAt();vertical-=14.5*h;position.y+=vertical*h;
        if(position.y<=floor+.0005||(grounded&&position.y-floor<.195)){position.y=floor;vertical=0;grounded=true;}else grounded=false;
      }
      const movement=Math.hypot(vel.x,vel.z);
      if(movement>.055||mode==='first'){
        const facing=mode==='first'?-yaw:Math.atan2(-vel.x,-vel.z),change=angle(bodyYaw,facing)*(1-Math.exp(-dt*12));
        bodyYaw+=change;actor.rotation.y=bodyYaw;turn=dt>0?clamp(change/dt,-7,7):0;
      }
    }
    jumpWasDown=!!input.jump;
    const ground=groundAt(),gap=Math.max(0,position.y-ground),spread=1+Math.min(1.2,gap*.6);
    shadowMesh.position.set(position.x,ground+.020,position.z);shadowMesh.scale.set(.65*spread,.56*spread,1);
    shadowNormal.set(world.groundHeight(position.x-.08,position.z)-world.groundHeight(position.x+.08,position.z),.16,world.groundHeight(position.x,position.z-.08)-world.groundHeight(position.x,position.z+.08)).normalize();
    shadowMesh.quaternion.copy(attitude.setFromUnitVectors(up,shadowNormal)).multiply(shadowYaw.setFromAxisAngle(up,bodyYaw)).multiply(shadowFloor);
    shadowMaterial.opacity=.45/(1+gap*3.8);shadowMesh.visible=actor.visible;
    animate(dt,mode==='first'||mode==='third'||mode==='photo'?Math.hypot(vel.x,vel.z):0,turn,input.weather);
    for(let i=0;i<soles.length;i++){const o=soles[i],shoe=model.legs[i].shoe;o.visible=actor.visible;if(!o.visible)continue;
      shoe.localToWorld(solePoint.set(0,-.065,-.040));
      const h=world.groundHeight(solePoint.x,solePoint.z),lift=Math.max(0,solePoint.y-h);
      o.position.set(solePoint.x,h+.021,solePoint.z);o.quaternion.copy(shadowMesh.quaternion);
      o.scale.set(.182+lift*.18,.295+lift*.2,1);o.material.opacity=.77*Math.exp(-lift*18);
    }placeCamera(dt);
  }
  reset(world,city,look);
  return {position,get ready(){return model.ready;},get streamPosition(){return mode==='free'?camera.position:position;},update,setCharacter,setDye,setMode,reset,
    stats:()=>({region:city,character:look,dye,mode,speed:Math.hypot(vel.x,vel.z),grounded,verticalSpeed:vertical,heading:bodyYaw,capePoints:model.cape.points,portrait:model.portrait.state.face,wardrobe:model.portrait.state.coat,contact:gait.stats(),footfallSerial:gait.footfallSerial}),
    dispose(){if(disposed)return;disposed=true;model.dispose();actor.removeFromParent();shadowMesh.removeFromParent();for(const o of soles){o.removeFromParent();o.material.dispose();}shadowMesh.geometry.dispose();shadowMaterial.dispose();stampMap.dispose();}};
}
