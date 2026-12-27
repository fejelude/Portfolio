import * as T from '../vendor/three-r160.1.mjs';

// Build the fixed city into a single color batch. Face shading, occlusion at
// the base of walls and small highlights are baked once in linear space.
const unit = new T.BoxGeometry().toNonIndexed();
const gem = new T.IcosahedronGeometry(1,0);
const cylinder = new T.CylinderGeometry(1,1,1,12).toNonIndexed();
const pos=new T.Vector3(), normal=new T.Vector3(), axis=new T.Vector3(0,1,0);
const key=new T.Vector3(-.46,.83,.34).normalize();
const rim=new T.Vector3(.67,.62,-.46).normalize();
export function random(seed){
  return () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
}

export function batch(){
  const vertices=[],colors=[];
  const q=new T.Quaternion(),dir=new T.Vector3(),rgb=new T.Color();
  function stamp(shape,x,y,z,w,h,d,color,lit=0,rotation){
    const {position,normal:n}=shape.attributes;
    rgb.set(color);
    for(let i=0;i<position.count;i++){
      pos.fromBufferAttribute(position,i);
      normal.fromBufferAttribute(n,i);
      pos.set(pos.x*w,pos.y*h,pos.z*d);
      if(rotation){pos.applyQuaternion(rotation);normal.applyQuaternion(rotation);}
      vertices.push(pos.x+x,pos.y+y,pos.z+z);
      const k=lit||(.33+.72*Math.max(0,normal.dot(key))+.18*Math.max(0,normal.dot(rim)));
      const contact=lit?1:Math.min(1,.62+Math.max(0,y+pos.y)*.6);
      colors.push(rgb.r*k*contact,rgb.g*k*contact,rgb.b*(k+.12)*contact);
    }
  }
  function box(x,y,z,w,h,d,c,lit,yaw){
    stamp(unit,x,y,z,w,h,d,c,lit,yaw?q.setFromAxisAngle(axis,yaw):null);
  }
  function line(x,y,z,X,Y,Z,width,c,lit){
    dir.set(X-x,Y-y,Z-z);
    const len=dir.length();
    stamp(unit,(x+X)/2,(y+Y)/2,(z+Z)/2,width,len,width,c,lit,q.setFromUnitVectors(axis,dir.normalize()));
  }
  function ball(x,y,z,r,c,lit,h=r,d=r){stamp(gem,x,y,z,r,h,d,c,lit);}
  function tube(x,y,z,r,h,c,lit){stamp(cylinder,x,y,z,r,h,r,c,lit);}
  function wheel(x,y,z,r,w,c,lit){stamp(cylinder,x,y,z,r,w,r,c,lit,q.setFromAxisAngle(dir.set(0,0,1),Math.PI/2));}
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeBoundingSphere();
    return new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true}));
  }
  return {box,line,ball,tube,wheel,finish};
}

// All signage is typeset locally on one texture atlas. The glyphs face out
// from the actual buildings, sharing the depth buffer with the rest of town.
export function signs(rows=8){
  const sheet=document.createElement('canvas');
  sheet.width=1024;sheet.height=128*rows;
  const ctx=sheet.getContext('2d'), positions=[],uv=[];
  function label(x,y,z,w,h,text,ink,bg,angle=0){
    const i=positions.length/18, sx=i%2*512, sy=Math.floor(i/2)*128;
    ctx.fillStyle=bg;ctx.fillRect(sx,sy,512,128);
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='900 88px "Space Grotesk",Arial,sans-serif';
    ctx.shadowColor=ink;ctx.shadowBlur=14;ctx.fillStyle=ink;
    ctx.fillText(text,sx+256,sy+68,469);
    ctx.restore();
    const dx=Math.cos(angle)*w,dz=-Math.sin(angle)*w;
    for(const [a,b] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
      positions.push(x+(a-.5)*dx,y+(b-.5)*h,z+(a-.5)*dz);
      uv.push((sx+3+506*a)/1024,1-(sy+125-122*b)/sheet.height);
    }
  }
  function finish(){
    const texture=new T.CanvasTexture(sheet);texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=2;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    return new T.Mesh(g,new T.MeshBasicMaterial({map:texture}));
  }
  return {label,finish};
}

// One radial falloff texture doubles as soft contact shadow and additive light.
export function lights(){
  const sheet=document.createElement('canvas');sheet.width=sheet.height=128;
  const ctx=sheet.getContext('2d'), gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [i,v] of [[0,1],[.15,.8],[.36,.4],[.65,.11],[1,0]])gradient.addColorStop(i,'rgba(255,255,255,'+v+')');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(sheet);
  const sets=[[],[],[]];
  const pool=(x,y,z,w,d,c,power=.6)=>sets[0].push([x,y,z,w,d,c,power]);
  const shade=(x,y,z,w,d,opacity=.9)=>sets[1].push([x,y,z,w,d,0x06041a,opacity]);
  const glow=(x,y,z,w,c,power=.45)=>sets[2].push([x,y,z,w,w,c,power]);
  function finish(group){
    sets.forEach((list,i)=>{
      if(!list.length)return;
      const positions=[],uv=[],colors=[],centers=[];
      for(const [x,y,z,w,d,c,p] of list){
        const color=new T.Color(c);
        for(const [a,b] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
          positions.push((a-.5)*w,(b-.5)*d,0);centers.push(x,y,z);
          uv.push(a,b);colors.push(color.r,color.g,color.b,p);
        }
      }
      const g=new T.BufferGeometry();
      for(const [k,data,n] of [['position',positions,3],['uv',uv,2],['tint',colors,4],['centerAt',centers,3]])g.setAttribute(k,new T.Float32BufferAttribute(data,n));
      const m=new T.ShaderMaterial({uniforms:{falloff:{value:map}},transparent:true,depthWrite:false,
        blending:i===1?T.NormalBlending:T.AdditiveBlending,
        vertexShader:`attribute vec3 centerAt;attribute vec4 tint;varying vec4 vColor;varying vec2 vUv;
        void main(){vColor=tint;vUv=uv;
        vec4 point=modelViewMatrix*vec4(centerAt,1.);
        ${i===2?'point.xy+=position.xy;':'point+=modelViewMatrix*vec4(position.x,0.,-position.y,0.);'}
        gl_Position=projectionMatrix*point;}`,
        fragmentShader:`uniform sampler2D falloff;varying vec4 vColor;varying vec2 vUv;
        void main(){gl_FragColor=vec4(vColor.rgb,vColor.a*texture2D(falloff,vUv).a);
        #include <colorspace_fragment>
        }`});
      const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=i===1?1:i+2;group.add(mesh);
    });
  }
  return {pool,shade,glow,finish};
}
