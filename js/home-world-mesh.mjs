const sub = (a,b)=>a.map((v,i)=>v-b[i]);
const add = (a,b)=>a.map((v,i)=>v+b[i]);
const scale = (a,s)=>a.map(v=>v*s);
const dot = (a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = a=>scale(a,1/(Math.hypot(...a)||1));
const makeBatch=()=>{
  const data=[];
  const tri=(a,b,c,color,material=0,normal)=>{
    const n=normal||unit(cross(sub(b,a),sub(c,a)));
    for(const [i,p] of [a,b,c].entries())data.push(...p,...(Array.isArray(n[0])?n[i]:n),...color,material);
  };
  const quad=(a,b,c,d,color,material=0)=>{tri(a,b,c,color,material);tri(a,c,d,color,material);};
  const box=(x,y,z,w,h,d,color,material=0)=>{
    const a=[x-w/2,y-h/2,z-d/2],b=[x+w/2,y-h/2,z-d/2],c=[x+w/2,y+h/2,z-d/2],e=[x-w/2,y+h/2,z-d/2];
    const A=add(a,[0,0,d]),B=add(b,[0,0,d]),C=add(c,[0,0,d]),E=add(e,[0,0,d]);
    quad(b,a,e,c,color,material);quad(A,B,C,E,color,material);quad(a,A,E,e,color,material);quad(B,b,c,C,color,material);quad(e,E,C,c,color,material);quad(a,b,B,A,color,material);
  };
  // Sweep a sculpted body through cross sections, with bevelled shoulders.
  const loft=(sections,color,material)=>{
    const rings=sections.map(([z,w,y0,y1])=>[[-w*.82,y0,z],[w*.82,y0,z],[w,y0+(y1-y0)*.31,z],[w*.81,y1-(y1-y0)*.12,z],[w*.47,y1,z],[-w*.47,y1,z],[-w*.81,y1-(y1-y0)*.12,z],[-w,y0+(y1-y0)*.31,z]]);
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<8;j++){const k=(j+1)%8;quad(rings[i][j],rings[i][k],rings[i+1][k],rings[i+1][j],color,material);}
    for(let j=1;j<7;j++){tri(rings[0][0],rings[0][j+1],rings[0][j],color,material);tri(rings.at(-1)[0],rings.at(-1)[j],rings.at(-1)[j+1],color,material);}
  };
  const cylinderX=(x,y,z,r,width,color,material=0,segments=32)=>{
    for(let i=0;i<segments;i++){
      const a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments;
      const p=[x-width/2,y+r*Math.cos(a),z+r*Math.sin(a)],q=[x-width/2,y+r*Math.cos(b),z+r*Math.sin(b)],P=add(p,[width,0,0]),Q=add(q,[width,0,0]);
      quad(p,q,Q,P,color,material);tri([x-width/2,y,z],q,p,color,material);tri([x+width/2,y,z],P,Q,color,material);
    }
  };
  const beam=(a,b,width,color,material=0)=>{
    const direction=unit(sub(b,a)),u=scale(unit(cross(direction,Math.abs(direction[1])>.9?[1,0,0]:[0,1,0])),width/2),v=scale(unit(cross(direction,u)),width/2);
    const corners=p=>[add(add(p,u),v),add(sub(p,u),v),sub(sub(p,u),v),add(sub(p,v),u)];
    const A=corners(a), B=corners(b);
    for(let j=0;j<4;j++)quad(A[j],A[(j+1)%4],B[(j+1)%4],B[j],color,material);
    quad(A[3],A[2],A[1],A[0],color,material);quad(...B,color,material);
  };
  return {data,tri,quad,box,loft,cylinderX,beam};
};
export {sub,add,scale,dot,cross,unit,makeBatch};
