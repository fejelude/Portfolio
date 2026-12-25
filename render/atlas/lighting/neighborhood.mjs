// Local environment visibility sampled from deterministic building bounds.
// This is a coarse angular occluder/radiance approximation, not a second
// camera render or probe-dependent collision geometry. Ground level is the
// same real world coordinate used by player/streaming.
const TAU=Math.PI*2,N=48;
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
function tint(value){
  if(typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value))value=parseInt(value.slice(1),16);
  if(!Number.isFinite(value))return [.22,.20,.18];
  return [linear(((value>>>16)&255)/255),linear(((value>>>8)&255)/255),linear((value&255)/255)];
}
function slab(p,d,lo,hi){
  if(Math.abs(d)<1e-7)return p>=lo&&p<=hi?[-Infinity,Infinity]:[Infinity,-Infinity];
  const a=(lo-p)/d,b=(hi-p)/d;return a<b?[a,b]:[b,a];
}
export function neighborhoodProfile(x,y,z,boxes,range=35){
  const horizon=new Float32Array(N),walls=new Float32Array(N*5);
  const usable=(Array.isArray(boxes)?boxes:[]).filter(b=>[b.x0,b.x1,b.z0,b.z1,b.ymin,b.ymax].every(Number.isFinite)&&b.x1>b.x0&&b.z1>b.z0&&b.ymax>y&&!(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1));
  let openness=0;
  for(let i=0;i<N;i++){
    const a=(i+.5)/N*TAU-Math.PI,dx=Math.cos(a),dz=Math.sin(a);
    let top=.045,best=null,sideX=false;
    for(const box of usable){
      const ix=slab(x,dx,box.x0,box.x1),iz=slab(z,dz,box.z0,box.z1),near=Math.max(ix[0],iz[0],.32),far=Math.min(ix[1],iz[1],range);
      if(far<near)continue;
      // Vanishingly thin fixtures should not dominate a broad environment
      // probe. Near roof lines nevertheless remove realistic angular sky.
      const high=(box.ymax-y)/Math.max(near,.6),sine=high/Math.sqrt(1+high*high);
      if(sine>top){top=sine;best=box;sideX=ix[0]>iz[0];}
    }
    horizon[i]=Math.min(.86,top);openness+=1-horizon[i];
    const rgb=tint(best?.tint),at=i*5;
    walls.set(rgb,at);walls[at+3]=sideX?-Math.sign(dx):0;walls[at+4]=sideX?0:-Math.sign(dz);
  }
  return {horizon,walls,openness:openness/N,count:usable.length};
}
