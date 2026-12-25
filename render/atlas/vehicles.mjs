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
  const body=loft([
    [-2.03,.67,.38,.78],[-1.92,.81,.33,.83],[-1.60,.88,.31,.86],[-1.08,.91,.31,.91],
    [-.47,.91,.30,.94],[.35,.91,.30,.94],[1.10,.90,.31,.88],[1.66,.84,.35,.79],
    [1.98,.76,.38,.69],[2.08,.64,.41,.64]
  ],([z,w,b,t])=>{
    const h=t-b;
    return [[-.80*w,b],[.80*w,b],[.93*w,b+h*.09],[w,b+h*.35],[.99*w,b+h*.62],
      [.90*w,t-h*.07],[.73*w,t],[0,t+.018],[-.73*w,t],[-.90*w,t-h*.07],
      [-.99*w,b+h*.62],[-w,b+h*.35],[-.93*w,b+h*.09]];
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
  // Smooth sidewall, tire bead and stepped alloy rim from axial lathe.
  function axial(points){return new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),24);}
  const tire=axial([[0,-.40],[.33,-.40],[.43,-.47],[.48,-.42],[.50,-.31],[.50,.31],[.48,.42],[.43,.47],[.33,.40],[0,.40]]);
  const rim=axial([[0,-.5],[.32,-.5],[.35,-.38],[.38,-.3],[.38,.3],[.35,.38],[.32,.5],[0,.5]]);
  return {body,cabin,roof,tire,rim};
}
