import * as T from './vendor/three-r160.1.mjs';
import {makeBatch} from './home-world-mesh.mjs';
import {buildCar} from './home-collectibles.mjs';

const tau=2*Math.PI;
const violet=0x9866f3, shell=0xd5c1ff, edge=0x523897, black=0x16112c, gold=0xf7b860;
const ice=0x7bffe5, rose=0xff7bb1, white=0xf5eeff;

function group(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  parent.add(g);
  g.position.set(x,y,z);
  return g;
}
function put(g,geo,tint,x,y,z) {
  const material=tint.isMaterial?tint:new T.MeshPhongMaterial({
    color:tint,specular:0x676180,shininess:tint===black?28:62
  });
  const m=new T.Mesh(geo,material);
  m.position.set(x,y,z);
  g.add(m);
  return m;
}
const lit=color=>new T.MeshBasicMaterial({color});
function solid(g,shape,depth,r,tint,x=0,y=0,z=0) {
  const geo=new T.ExtrudeGeometry(shape,{depth,curveSegments:12,bevelThickness:r,bevelSize:r,bevelSegments:5});
  return put(g,geo,tint,x,y,z-depth/2);
}
function block(g,w,h,d,r,tint,x,y,z){
  const s=new T.Shape();
  const a=w/2-r,b=h/2-r,u=a-r,v=b-r;
  s.moveTo(-u,-b);
  s.lineTo(u,-b);s.quadraticCurveTo(a,-b,a,-v);
  s.lineTo(a,v);s.quadraticCurveTo(a,b,u,b);
  s.lineTo(-u,b);s.quadraticCurveTo(-a,b,-a,v);
  s.lineTo(-a,-v);s.quadraticCurveTo(-a,-b,-u,-b);
  return solid(g,s,d-2*r,r,tint,x,y,z);
}
function disc(g,r,d,tint,x,y,z) {
  const m=put(g,new T.CylinderGeometry(r,r,d,36),tint,x,y,z);
  m.rotation.x=Math.PI/2;
  return m;
}
const ring=(g,r,t,tint,x,y,z)=>put(g,new T.TorusGeometry(r,t,8,56),tint,x,y,z);
const orb=(g,r,tint,x,y,z)=>put(g,new T.SphereGeometry(r,24,16),tint,x,y,z);

function pad(g) {
  const s=new T.Shape();
  s.moveTo(-.86,.54);
  s.bezierCurveTo(-1.3,.56,-1.51,-.36,-1.52,-.9);
  s.bezierCurveTo(-1.54,-1.42,-1.23,-1.5,-.95,-1.1);
  s.lineTo(-.54,-.55);s.lineTo(.54,-.55);s.lineTo(.95,-1.1);
  s.bezierCurveTo(1.23,-1.5,1.54,-1.42,1.52,-.9);
  s.bezierCurveTo(1.51,-.36,1.3,.56,.86,.54);
  s.bezierCurveTo(.31,.53,-.31,.53,-.86,.54);
  solid(g,s,.24,.13,edge,0,.3,-.14);
  solid(g,s,.095,.15,shell,0,.3,.17);
  for(const side of [-1,1]){
    block(g,.68,.29,.42,.08,black,side*.91,.924,-.08);
    const x=side*.49;
    disc(g,.31,.1,edge,x,-.075,.36);
    disc(g,.266,.09,black,x,-.075,.42);
    ring(g,.244,.017,lit(side>0?rose:ice),x,-.075,.47);
    disc(g,.162,.11,black,x,-.075,.49);
    disc(g,.21,.065,0x42375e,x,-.075,.57);
    ring(g,.18,.021,black,x,-.075,.61);
    block(g,.18,.076,.05,.016,edge,side*.44,.58,.38);
  }
  disc(g,.35,.05,0xaa92ed,-.964,.383,.379);
  block(g,.58,.19,.13,.033,black,-.964,.383,.451);
  block(g,.19,.58,.129,.033,black,-.964,.383,.451);
  disc(g,.107,.018,0x403359,-.964,.383,.52);
  [rose,0x77ceff,ice,gold].forEach((color,i)=>{
    const x=.95+Math.cos(i*tau/4)*.233,y=.367+Math.sin(i*tau/4)*.233;
    disc(g,.124,.06,black,x,y,.4);
    orb(g,.107,color,x,y,.442).scale.z=.64;
    ring(g,.058,.009,lit(white),x,y,.503);
  });
  block(g,.53,.24,.053,.023,black,0,.53,.38);
  block(g,.32,.045,.02,.007,lit(ice),0,.53,.408);
  for(let i=-2;i<3;i++)disc(g,.021,.02,edge,i*.075,.25,.37);
  return {yaw:-.33,roll:-.155};
}

function laptop(g){
  const base=group(g,0,-.62,.26);
  base.rotation.x=-Math.PI/2;
  block(base,3.1,1.99,.16,.068,shell,0,0,0);
  block(base,2.73,1.02,.047,.02,black,0,.31,.082);
  const matrix=new T.InstancedMesh(new T.BoxGeometry(.178,.152,.03),new T.MeshPhongMaterial({color:0x6851a0}),52);
  for(let i=0;i<52;i++)matrix.setMatrixAt(i,new T.Matrix4().makeTranslation((i%13-6)*.203,Math.floor(i/13)*.23-.05,.127));
  base.add(matrix);
  block(base,1,.485,.03,.012,0x9886c7,0,-.565,.076);
  const screen=group(g,0,.29,-.68);
  screen.rotation.x=-.18;
  block(screen,3,1.94,.18,.063,violet,0,0,0);
  block(screen,2.89,1.82,.055,.022,black,0,0,.097);
  for(let i=0;i<3;i++)disc(screen,.045,.02,lit([rose,gold,ice][i]),-1.275+i*.145,.734,.125);
  const lines=[];
  for(const [i,w] of [1.38,1.04,1.66,.85,1.33,.35].entries()){
    const x=(i%5?-.94:-1.23);
    lines.push(block(screen,w,.068,.022,.01,lit([rose,ice,shell][i%3]),x+w*.5,.46-i*.214,.133));
  }
  return {yaw:-.53,pitch:.34,animate:t=>{
    for(const [i,line] of lines.entries())line.scale.x=.9+.1*Math.cos(t*2+i);
  }};
}

function camera(g){
  block(g,2.02,1.31,.97,.13,violet,-.21,-.36,0);
  block(g,1.74,1.06,.14,.06,black,-.21,-.36,.47);
  const reels=[];
  for(const x of [-.76,.42]){
    const reel=group(g,x,.6,0);
    reels.push(reel);
    disc(reel,.555,.6,black,0,0,0);
    for(const side of [-1,1]){
      disc(reel,.559,.05,shell,0,0,side*.32);
      ring(reel,.535,.032,gold,0,0,side*.35);
      for(let i=0;i<6;i++){
        const a=i*tau/6;
        disc(reel,.13,.032,edge,.34*Math.cos(a),.34*Math.sin(a),side*.353);
      }
      disc(reel,.106,.098,gold,0,0,side*.378);
    }
  }
  const lens=group(g,.81,-.29,0);
  lens.rotation.y=Math.PI/2;
  disc(lens,.356,.42,black,0,0,.15);
  put(lens,new T.CylinderGeometry(.59,.31,.43,40),edge,0,0,.49).rotation.x=Math.PI/2;
  ring(lens,.57,.038,gold,0,0,.71);
  disc(lens,.53,.08,black,0,0,.70);
  orb(lens,.405,0x5093eb,0,0,.73).scale.z=.32;
  ring(lens,.37,.025,lit(ice),0,0,.785);
  for(let i=0;i<5;i++)block(g,.09,.38,.04,.016,edge,-.85+i*.16,-.36,.56);
  const rec=disc(g,.117,.04,lit(rose),.32,-.36,.56);
  return {yaw:-.68,pitch:.19,animate:t=>{
    for(const r of reels)r.rotation.z=t*.8;
    rec.material.color.setHex(t%2>1.4?0xa3316e:rose);
  }};
}

function coins(g){
  for(const [x,n] of [[-.61,5],[.58,3]]){
    for(let i=0;i<n;i++){
      const disk=group(g,x+.045*Math.sin(i*14),-.87+i*.202,-.19);
      disk.rotation.x=-Math.PI/2;
      disc(disk,.589,.155,0xe07d1b,0,0,0);
      ring(disk,.566,.04,0xffce58,0,0,.073);
    }
  }
  const coin=group(g,.15,.37,.39);
  disc(coin,.884,.195,gold,0,0,0);
  for(const sign of [-1,1]){
    const z=.11*sign;
    ring(coin,.842,.063,0xffd565,0,0,z);
    ring(coin,.687,.018,0xc87125,0,0,z);
    block(coin,.66,.66,.09,.038,0xffefb0,0,0,z).rotation.z=Math.PI/4;
    block(coin,.29,.29,.05,.021,gold,0,0,sign*.172).rotation.z=Math.PI/4;
  }
  return {yaw:.24,animate:t=>coin.rotation.y=Math.sin(t)*.53};
}

function studio(g) {
  block(g,2.45,.19,2,.08,shell,0,-1.01,0);
  for(const [x,y,z,n] of [[-.53,-.82,-.31,7],[.56,-.82,.24,4]]){
    const height=n*.287;
    block(g,.99,height,.98,.07,edge,x,y+height*.5,z);
    for(let i=0;i<n;i++){
      const floor=y+i*.287;
      block(g,1.054,.071,1.04,.031,shell,x,floor,z);
      for(const side of [-1,1]){
        const color=lit((i+(side+1))%4?ice:rose);
        block(g,.32,.127,.032,.012,color,x+side*.217,floor+.135,z+.49);
        block(g,.032,.127,.33,.012,color,x+.493,floor+.135,z+side*.22);
      }
    }
    block(g,.7,.19,.72,.053,violet,x,y+height,z);
    put(g,new T.CylinderGeometry(.018,.028,.48),gold,x,y+height+.23,z);
    orb(g,.058,lit(rose),x,y+height+.471,z);
  }
  return {yaw:-.63,pitch:.29};
}

function globe(g) {
  const world=group(g);
  const ball=orb(world,1.08,0x5568da,0,0,0);
  // Load the site's existing public-domain coast data only for this collectible.
  import('./feje-tourbillon-coastlines.mjs').then(({coastlines})=>{
    if(!g.parent)return;
    const canvas=document.createElement('canvas');
    canvas.width=768;canvas.height=384;
    const c=canvas.getContext('2d');
    c.fillStyle='#4849ad';c.fillRect(0,0,768,384);
    c.fillStyle='#70dec7';
    for(const poly of coastlines){
      c.beginPath();
      for(const coast of poly){
        coast.forEach(([lon,lat],i)=>c[i?'lineTo':'moveTo']((lon+180)*768/360,(90-lat)*384/180));
      }
      c.fill('evenodd');
    }
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    ball.material.color.set(0xffffff);
    ball.material.map=texture;
    ball.material.needsUpdate=true;
    g.userData.invalidate();
  }).catch(()=>{}); // Meridian geometry also works without coast data.
  for(let i=0;i<6;i++)ring(world,1.085,.006,0xa5bfff,0,0,0).rotation.y=i*Math.PI/6;
  for(let i=-2;i<=2;i++){
    const y=i*.36;
    ring(world,Math.sqrt(1.085**2-y*y),.006,0x9ddfff,0,y,0).rotation.x=Math.PI/2;
  }
  const orbit=group(g);
  orbit.rotation.x=1.18;
  orbit.rotation.y=.41;
  ring(orbit,1.36,.024,gold,0,0,0);
  const satellite=orb(orbit,.119,lit(0xffdd94),0,0,0);
  return {yaw:.04,animate:t=>{
    world.rotation.y=-.53+t*.19;
    satellite.position.set(1.36*Math.cos(t),1.36*Math.sin(t),0);
  }};
}

function car(g){
  const shell=makeBatch(),lamps=makeBatch();
  buildCar(shell,lamps,0);
  for(const part of [shell,lamps]){
    const b=new T.InterleavedBuffer(new Float32Array(part.data),10);
    const geo=new T.BufferGeometry();
    for(const [i,key] of ['position','normal','color'].entries()){
      geo.setAttribute(key,new T.InterleavedBufferAttribute(b,3,i*3));
    }
    const options={vertexColors:true,side:T.DoubleSide};
    const mat=part===lamps?new T.MeshBasicMaterial(options):new T.MeshPhongMaterial(options);
    put(g,geo,mat,0,-.4,0).scale.setScalar(.58);
  }
  return {yaw:-.91,pitch:.35};
}
const models={pad,laptop,camera,coins,studio,globe,car};
function release(g) {
  g.removeFromParent();
  g.traverse(node=>{
    if(node.isInstancedMesh)node.dispose();
    node.geometry?.dispose();
    node.material?.map?.dispose();
    node.material?.dispose();
  });
}

export function collectible(button,invalidate){
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!context)return null;
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-2,2,2,-2,.1,25);
  camera.position.z=8;
  const key=new T.DirectionalLight(0xfff1e2,2.25);
  const rim=new T.DirectionalLight(0xc19aff,3.2);
  const fill=new T.DirectionalLight(0x65eeff,1.25);
  key.position.set(-3,6,4);
  rim.position.set(1,2,-3);
  fill.position.set(4,-2,1);
  scene.add(new T.HemisphereLight(0xeeeaff,0xaa8bdd,1.28),key,rim,fill);

  const platform=group(scene,0,-1.38,0);
  platform.rotation.x=1.32;
  for(const [r,color] of [[1.22,0x9e85ff],[1,0xbceff9],[.95,0x725fbd]]){
    ring(platform,r,.008,lit(color),0,0,0);
  }
  const bead=orb(platform,.045,lit(white),1.22,0,0);
  let subject,current,style,angle=0,offset=0,velocity=0,lastX=0,dragged=false,aim=0;
  let width=0,height=0,spin=0,entry=0,pressed=false,rest=false,lost=false;
  button.append(canvas);
  button.onpointerdown=e=>{
    if(e.button!==0)return;
    pressed=true;dragged=false;lastX=e.clientX;
    button.setPointerCapture(e.pointerId);
  };
  button.onpointermove=e=>{
    if(pressed){
      const dx=e.clientX-lastX;
      if(!dragged&&Math.abs(dx)<4)return;
      dragged=true;lastX=e.clientX;
      velocity=T.MathUtils.clamp(dx*.014,-.25,.25);
      offset+=velocity;
      invalidate();
    }else if(e.pointerType==='mouse')aim=e.offsetX/width-.5;
  };
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=()=>{pressed=false};
  button.onpointerleave=()=>aim=0;
  button.onclick=e=>{
    if(dragged&&e.detail){dragged=false;return}
    if(rest)offset+=Math.PI/2;
    else spin=tau;
    invalidate();
  };
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();lost=true;button.disabled=true;canvas.hidden=true;
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false;invalidate();
  });
  return {
    choose(name){
      if(current===name)return;
      entry=1;
      if(subject)release(subject);
      subject=group(scene);
      subject.userData.invalidate=invalidate;
      style=models[name](subject);
      angle=offset=spin=velocity=0;
      current=name;
    },
    draw(t,dt,still){
      if(lost)return;
      rest=still;
      if(width!==button.clientWidth||height!==button.clientHeight){
        width=button.clientWidth;height=button.clientHeight;
        if(!width||!height)return;
        renderer.setPixelRatio(Math.min(2,devicePixelRatio));
        renderer.setSize(width,height,false);
        const radius=Math.max(1.78,1.99*height/width);
        camera.top=radius;camera.bottom=-radius;
        camera.right=radius*width/height;camera.left=-camera.right;
        camera.updateProjectionMatrix();
      }
      if(still){entry=spin=velocity=0;angle=offset}
      else {
        if(!pressed){
          offset+=velocity*dt*30;
          velocity*=Math.exp(-8*dt);
        }
        angle+=(offset+aim*.74-angle)*(1-Math.exp(-13*dt));
        spin*=Math.exp(-3.7*dt);
        entry=Math.max(0,entry-dt*3.2);
      }
      const phase=still?0:t;
      const lift=.062*Math.sin(phase*1.84);
      subject.rotation.set(style.pitch??.18,style.yaw+angle-spin+.22*Math.sin(phase*.91)-entry**2*.68,style.roll??0);
      subject.position.y=lift+.045;
      subject.scale.setScalar(1-.25*entry**2);
      style.animate?.(phase);
      bead.position.set(1.22*Math.cos(phase),1.22*Math.sin(phase),0);
      key.position.x=-3+2*Math.sin(phase+angle);
      renderer.render(scene,camera);
      if(canvas.hidden)canvas.hidden=false;
      if(button.disabled)button.disabled=false;
    }
  };
}
