import {nextSteps} from './path.mjs';
import * as T from '../../js/vendor/three-r160.1.mjs';

// Two suspension lines across each pedestrian approach. Share one housing,
// one set of metal fittings and one emissive material per city.
export function hangLights(group,region,places){
  const tokyo=region==='tokyo',seoul=region==='seoul';
  const shades=tokyo?[0xff522c,0xffd392]:seoul?[0x4aa7c5,0xff8364,0xf6cb80]:[0xff3123,0xffaa27];
  const metal=new T.MeshStandardMaterial({color:0x514033,metalness:.61,roughness:.42});
  const silk=new T.MeshStandardMaterial({color:0xffffff,emissive:0xff8833,roughness:.7});
  const fittings=[],lamps=[],scratch=new T.Object3D(),tint=new T.Color();
  const shade=seoul?new T.OctahedronGeometry(1):new T.SphereGeometry(1,12,9);
  const box=new T.BoxGeometry();
  const lines=places.map(({x,y,z},index)=>{
    const frame=new T.Group();
    frame.position.set(x,y,z+1);
    group.add(frame);
    fittings.length=lamps.length=0;
    function piece(list,x,y,z,w,h,d,roll=0,color){
      scratch.position.set(x,y,z);
      scratch.scale.set(w,h,d);
      scratch.rotation.set(0,0,roll);
      scratch.updateMatrix();
      list.push([scratch.matrix.clone(),color]);
    }
    for(let row=0;row<2;row++){
      const height=u=>4.65+row*.6+u*u*.023;
      const depth=row?-6:0;
      for(let j=-10;j<10;j++){
        const rise=height(j+1)-height(j);
        piece(fittings,j+.5,height(j)+rise*.5,depth,Math.hypot(1,rise)+.025,.026,.026,Math.atan(rise));
      }
      for(let j=-5;j<=5;j++){
        const x=j*1.42,h=.26+(j+row&1)*.17;
        const r=seoul?.25:tokyo?.165:.3,b=tokyo?.30:.23;
        const top=height(x)-h;
        piece(fittings,x,top+h/2,depth,.018,h,.018);
        piece(lamps,x,top-b,depth,r,b,r,0,shades[(j+6+index+row)%shades.length]);
        for(const dy of [0,-2*b])piece(fittings,x,top+dy,depth,r,.053,r);
        if(!tokyo)piece(lamps,x,top-2*b-.16,depth,.027,.155,.027,0,0xffb54c);
        if(tokyo)for(const dy of [-.13,.13])piece(fittings,x,top-b+dy,depth,r*1.87,.013,r*1.87);
      }
    }
    // Rooflines of the entrance arcade: narrow slatted timber, stepped
    // brickwork and the lifted corners of a tiled roof, respectively.
    const roof=tokyo?0x843833:seoul?0x243746:0x673a36;
    for(const side of [-1,1]){
      for(let j=0;j<9;j++){
        const dx=side*(4.4+j*.56);
        const lift=seoul?.49*Math.pow(j/8,2):tokyo?.04*j:Math.floor(j/2)*.11;
        const y=5.05+lift;
        piece(lamps,dx,y,-.11,.59,.19,1.41,0,roof);
        piece(fittings,dx,y-.21,-.11,.13,.24,1.26);
        piece(fittings,dx,y+.14,-.11,.07,.07,1.46);
        if(!seoul)piece(lamps,dx,y-.4,-.04,.47,.24,.22,0,tokyo?0x9b3421:0x552224);
      }
    }
    for(const [data,geometry,material] of [[lamps,shade,silk],[fittings,box,metal]]){
      const mesh=new T.InstancedMesh(geometry,material,data.length);
      data.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);if(color)mesh.setColorAt(i,tint.setHex(color));});
      frame.add(mesh);
    }
    return frame;
  });
  const marker=new T.InstancedMesh(new T.OctahedronGeometry(.073),
    new T.MeshBasicMaterial({color:0xffbb63}),12);
  marker.frustumCulled=false;marker.count=0;group.add(marker);
  let path=[],lastTarget,lastX=0,lastZ=0;
  const pose=new T.Object3D();
  function guide(pos,goal,blocked,floor){
    if(!goal){marker.count=0;path=[];lastTarget=null;return}
    if(lastTarget===goal&&Math.hypot(pos.x-lastX,pos.z-lastZ)<.66)return;
    lastX=pos.x;lastZ=pos.z;lastTarget=goal;
    path=nextSteps(pos,goal,blocked,floor);
    marker.count=path.length;
  }
  const flash=new T.PointLight(0xffb056,0,9,2);
  group.add(flash);
  let lit=-1,age=10;
  return {
    guide,
    found(place){lit=places.indexOf(place);age=0;flash.position.set(place.x,place.y+3,place.z+1);},
    update(t,dt,pos,hour,low){
      age+=dt;
      path.forEach(({x,y,z},i)=>{
        pose.position.set(x,y+.14+.05*Math.sin(t*4-i),z);
        pose.scale.y=1.3+.6*Math.cos(t*4-i);pose.updateMatrix();marker.setMatrixAt(i,pose.matrix);
      });
      if(path.length)marker.instanceMatrix.needsUpdate=true;
      const pulse=age<2?Math.sin(age*Math.PI/2)**2:0;
      flash.intensity=low?0:pulse*32;
      flash.visible=flash.intensity>0;
      silk.emissiveIntensity=.17+.64*Math.max(0,Math.min(1,(Math.abs(hour-12)-4)/2));
      lines.forEach((line,i)=>{
        line.visible=line.position.distanceToSquared(pos)<(low?1600:8100);
        if(line.visible)line.rotation.z=Math.sin(t*1.35+i)*.004+(i===lit?pulse*Math.sin(age*8)*.017:0);
      });
    },
    dispose(){marker.geometry.dispose();marker.material.dispose();marker.dispose();for(const line of lines)for(const child of line.children)child.dispose();for(const res of [metal,silk,shade,box,flash])res.dispose();}
  };
}