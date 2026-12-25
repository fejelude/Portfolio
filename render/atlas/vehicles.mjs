// Original unbranded compact sedan geometry for the streamed traffic fleet.
// Local metres: front +Z, Y up, tire contact at ground. Mesh shareable via
// instancing, with separate automotive paint / glass / rubber / alloy.
export function createVehicleGeometries(T){
  // Loft a series of carefully proportioned cross sections. The lower
  // rocker, rounded shoulder and bonnet crown are genuine mesh surfaces,
  // not stacked box primitives. Staggered sections describe taper.
  function loft(stations,section){
    const vertices=[],indices=[],rings=stations.map(section),n=rings[0].length;
    for(let k=0;k<stations.length;k++)for(const [x,y] of rings[k])vertices.push(x,y,stations[k][0]);
    for(let k=0;k<stations.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=(k+1)*n+j,d=(k+1)*n+(j+1)%n;
      indices.push(a,b,c,b,d,c);
    }
    // Close both bumpers, using duplicate cap centres to retain radial normals.
    for(const k of [0,stations.length-1]){
      const ring=rings[k],center=vertices.length/3;
      const y=ring.reduce((v,p)=>v+p[1],0)/n;
      vertices.push(0,y,stations[k][0]);
      for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;
        if(k===0)indices.push(center,b,a);else indices.push(center,a,b);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  const baseStations=[
    [-2.03,.67,.38,.78],[-1.92,.81,.33,.83],[-1.60,.88,.31,.86],[-1.08,.91,.31,.91],
    [-.47,.91,.30,.94],[.35,.91,.30,.94],[1.10,.90,.31,.88],[1.66,.84,.35,.79],
    [1.98,.76,.38,.69],[2.08,.64,.41,.64]
  ];
  // Additional stations describe the actual circular wheel cut-outs.
  // Their centre is the same +/−1.17m used by the traffic instancing.
  const interpolate=z=>{
    for(let i=0;i<baseStations.length-1;i++){
      const a=baseStations[i],b=baseStations[i+1];if(z>=a[0]&&z<=b[0]){
        const f=(z-a[0])/(b[0]-a[0]);return [z,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,a[3]+(b[3]-a[3])*f];
      }
    }return z<0?baseStations[0]:baseStations.at(-1);
  };
  const stationZ=[...new Set(baseStations.map(r=>r[0]).concat([-1.59,-1.49,-1.35,-1.17,-.99,-.85,-.75,.75,.85,.99,1.17,1.35,1.49,1.59]))].sort((a,b)=>a-b);
  const body=loft(stationZ.map(interpolate),([z,w,b,t])=>{
    const h=t-b,offset=Math.min(Math.abs(z-1.17),Math.abs(z+1.17)),arc=offset<.402?.315+Math.sqrt(.402*.402-offset*offset):b,
      lip=Math.min(t-.10,Math.max(b+h*.055,arc));
    return [[-.72*w,b],[.72*w,b],[.93*w,lip],[w,Math.max(lip+.018,b+h*.35)],[.99*w,Math.max(lip+.047,b+h*.62)],
      [.90*w,t-h*.07],[.73*w,t],[0,t+.018],[-.73*w,t],[-.90*w,t-h*.07],
      [-.99*w,Math.max(lip+.047,b+h*.62)],[-w,Math.max(lip+.018,b+h*.35)],[-.93*w,lip]];
  });
  const cabin=loft([
    [-1.49,.66,.83,.87],[-1.23,.70,.87,1.17],[-.76,.70,.90,1.38],
    [-.31,.69,.90,1.43],[.17,.68,.91,1.42],[.52,.66,.91,1.28],[.91,.57,.89,.94]
  ],([z,w,b,t])=>{
    const h=t-b;
    return [[-.94*w,b],[.94*w,b],[w,b+h*.11],[.88*w,b+h*.58],[.72*w,t],
      [0,t+.025],[-.72*w,t],[-.88*w,b+h*.58],[-w,b+h*.11]];
  });
  const roof=loft([
    [-.86,.44,1.325,1.335],[-.69,.52,1.396,1.425],[-.30,.54,1.441,1.468],
    [.16,.53,1.435,1.461],[.43,.48,1.348,1.374],[.56,.39,1.267,1.279]
  ],([z,w,b,t])=>[[-w,b],[w,b],[w,t-.011],[w*.82,t],[0,t+.012],[-w*.82,t],[-w,t-.011]]);
  // Taller short hatchback and crossover glazing have genuinely different
  // rear silhouettes and rooflines; their lower chassis scale in traffic.
  const glassSection=([z,w,b,t])=>{const h=t-b;return [[-.94*w,b],[.94*w,b],[w,b+h*.10],[.91*w,b+h*.67],[.74*w,t],
    [0,t+.021],[-.74*w,t],[-.91*w,b+h*.67],[-w,b+h*.10]];};
  const hatchCabin=loft([[-1.66,.64,.86,1.02],[-1.47,.69,.89,1.45],[-1.08,.70,.91,1.52],[-.48,.69,.92,1.54],[.18,.68,.91,1.51],[.50,.65,.89,1.34],[.92,.55,.88,.95]],glassSection);
  const crossCabin=loft([[-1.72,.64,.92,1.13],[-1.46,.71,.94,1.58],[-1.04,.71,.95,1.65],[-.42,.72,.96,1.68],[.16,.71,.95,1.65],[.52,.68,.94,1.46],[.96,.59,.92,.98]],glassSection);
  const roofSection=([z,w,b,t])=>[[-w,b],[w,b],[w,t-.012],[w*.82,t],[0,t+.012],[-w*.82,t],[-w,t-.012]];
  const hatchRoof=loft([[-1.48,.45,1.418,1.44],[-1.15,.52,1.495,1.524],[-.52,.54,1.53,1.56],[.14,.52,1.50,1.529],[.42,.43,1.35,1.37]],roofSection);
  const crossRoof=loft([[-1.44,.44,1.55,1.576],[-1.07,.53,1.63,1.661],[-.46,.56,1.665,1.694],[.14,.54,1.626,1.658],[.46,.44,1.485,1.507]],roofSection);
  // Small shared real trims and lens bodies. No brand emblems or generic
  // white rectangular blobs for the headlights.
  function merged(parts){
    const p=[],n=[],i=[];
    for(const geo of parts){
      geo.computeVertexNormals();const a=geo.attributes.position,b=geo.attributes.normal,idx=geo.index,k=p.length/3;
      for(let j=0;j<a.count;j++){p.push(a.getX(j),a.getY(j),a.getZ(j));n.push(b.getX(j),b.getY(j),b.getZ(j));}
      if(idx)for(let j=0;j<idx.count;j++)i.push(k+idx.getX(j));else for(let j=0;j<a.count;j++)i.push(k+j);
      geo.dispose();
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(i);g.computeBoundingSphere();return g;
  }
  const Y=new T.Vector3(0,1,0);
  function stripe(a,b,thick,width=thick){
    const v=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a)),len=v.length(),q=new T.Quaternion().setFromUnitVectors(Y,v.normalize());
    return new T.BoxGeometry(thick,len,width).applyQuaternion(q).translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
  }
  function trim(top=1.42,rear=-.94,wind=.53){
    const p=[];
    for(const s of [-1,1]){
      p.push(stripe([s*.686,.935,.86],[s*.587,top-.09,wind],.032,.033));
      p.push(stripe([s*.690,.931,-.19],[s*.531,top,-.19],.048,.035));
      p.push(stripe([s*.689,.91,-1.36],[s*.554,top-.05,rear],.045,.033));
      p.push(stripe([s*.696,.925,-1.38],[s*.696,.925,.85],.025,.025));
      // Vertical actual door seams and subtle rocker trim sit on the
      // lower body at the physical contour, not on a windshield.
      p.push(stripe([s*.914,.43,-.21],[s*.911,.874,-.21],.013,.015));
      p.push(stripe([s*.907,.435,-.74],[s*.907,.435,.77],.018,.032));
      for(const z of [-.54,.37])p.push(new T.BoxGeometry(.032,.032,.135).translate(s*.915,.839,z));
    }
    p.push(new T.BoxGeometry(1.14,.115,.058).translate(0,.53,2.014));
    for(let k=0;k<3;k++)p.push(new T.BoxGeometry(1.08,.017,.024).translate(0,.50+k*.035,2.043));
    p.push(new T.BoxGeometry(.82,.11,.055).translate(0,.52,-1.963));
    return merged(p);
  }
  const sedanTrim=trim(),hatchTrim=trim(1.54,-1.43,.51),crossTrim=trim(1.68,-1.44,.54);
  function lens(rear=false){
    const p=[],idx=[];
    for(const side of [-1,1]){
      const j=p.length/3,sign=rear?-1:1,
        pts=[[.40,.61,2.054],[.74,.61,1.990],[.80,.67,1.856],[.51,.74,1.967],[.41,.63,1.997],[.70,.62,1.925],[.75,.67,1.824],[.50,.722,1.912]];
      if(rear)for(const q of pts){q[1]+=.025;q[2]=2.002-(2.054-q[2])*.75;}
      for(const [x,y,z]of pts)p.push(x*side,y,z*sign);
      const faces=[0,1,2,0,2,3,4,7,6,4,6,5,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0];
      for(let k=0;k<faces.length;k+=3)if(side*sign<0)idx.push(j+faces[k],j+faces[k+2],j+faces[k+1]);else idx.push(j+faces[k],j+faces[k+1],j+faces[k+2]);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  const headlamps=lens(),tailamps=lens(true);
  // Utility vans are separately lofted with a radiused cargo roof, tapered
  // rear doors, tall swept windshield and the shorter nose of a delivery
  // vehicle. Not a tall rectangular box balanced on the existing sedan.
  const vanShell=loft([
    [-2.01,.68,.52,1.59],[-1.87,.82,.47,1.79],[-1.45,.86,.49,1.83],
    [-.82,.87,.49,1.82],[.10,.86,.50,1.81],[.62,.78,.56,1.71],[.88,.66,.63,1.58]
  ],([z,w,b,t])=>{
    const h=t-b;return [[-.88*w,b],[.88*w,b],[w,b+.14*h],[w,b+.78*h],[.94*w,b+.93*h],[.77*w,t],[0,t+.019],[-.77*w,t],[-.94*w,b+.93*h],[-w,b+.78*h],[-w,b+.14*h]];
  });
  const vanGlass=loft([
    [.25,.74,.90,1.58],[.61,.73,.92,1.66],[.92,.71,.94,1.58],
    [1.19,.67,.91,1.36],[1.49,.61,.91,1.09],[1.59,.57,.91,.98]
  ],([z,w,b,t])=>{const h=t-b;return [[-.79*w,b],[.79*w,b],[w,b+.18*h],[.92*w,b+.61*h],[.73*w,t],[0,t+.012],[-.73*w,t],[-.92*w,b+.61*h],[-w,b+.18*h]];});
  // Smooth sidewall, tire bead and stepped alloy rim from axial lathe.
  function axial(points){return new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),24);}
  const tire=axial([[0,-.40],[.33,-.40],[.43,-.47],[.48,-.42],[.50,-.31],[.50,.31],[.48,.42],[.43,.47],[.33,.40],[0,.40]]);
  const rimParts=[axial([[.315,-.44],[.36,-.46],[.38,-.34],[.38,.34],[.36,.46],[.315,.44],[.315,-.44]]),axial([[0,-.51],[.115,-.51],[.13,-.39],[.13,.39],[.115,.51],[0,.51]])];
  for(const sign of [-1,1])for(let j=0;j<5;j++){
    const angle=j*Math.PI*2/5;
    const spoke=new T.BoxGeometry(.235,.070,.052).translate(.217,sign*.456,0).rotateY(angle);
    rimParts.push(spoke);
  }
  const rim=merged(rimParts);
  return {body,cabin,roof,hatchCabin,hatchRoof,crossCabin,crossRoof,sedanTrim,hatchTrim,crossTrim,headlamps,tailamps,vanShell,vanGlass,tire,rim};
}
