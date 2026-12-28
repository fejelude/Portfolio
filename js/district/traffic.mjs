import * as T from '../vendor/three-r160.1.mjs';
import {batch} from './mesh.mjs';

// Six seconds per direction. Cars brake before the zebra crossing, then
// move two blocks per green. Traffic is scenery and never blocks a player.
export function traffic(){
  const root=new T.Group(),temp=new T.Object3D(),color=new T.Color();
  const shell=batch(),b=shell.box;
  b(0,.32,0,.9,.37,1.7,0x6173a7);
  b(0,.58,-.04,.8,.26,1.05,0x292042);
  b(0,.74,-.05,.83,.08,.91,0xaca3e3);
  for(const s of [-1,1]){
    for(const z of [-.5,.52])shell.wheel(s*.43,.2,z,.19,.12,0x18182c);
    b(s*.29,.37,.862,.23,.11,.04,0xb3f7ff,1.9);
    b(s*.29,.34,-.86,.23,.1,.04,0xff2141,2);
  }
  const body=shell.finish();
  const cars=new T.InstancedMesh(body.geometry,body.material,64);
  const lamps=new T.InstancedMesh(new T.BoxGeometry(.17,.17,.17),new T.MeshBasicMaterial(),256);
  cars.frustumCulled=lamps.frustumCulled=false;
  root.add(cars,lamps);
  function update(run,t,code){
    const x=Math.round(run.x/12),z=Math.round(run.z/12);
    let n=0,m=0;
    for(let axis=0;axis<2;axis++){
      const clock=t+6*axis,phase=clock%12;
      const led=phase<4.7?0x34ffba:phase<5.6?0xffbc3a:0xff3057;
      const p=Math.min(1,phase/5.4);
      const position=24*(Math.floor(clock/12)+p*p*(3-2*p))-3;
      for(let i=-3;i<=3;i++){
        const lane=(axis?x:z)+i;
        for(let j=-3;j<=3;j++){
          const u=(x+(axis?i:j))*12,v=(z+(axis?j:i))*12;
          for(const sign of [-1,1]){
            temp.position.set(u+sign*(axis?1.99:1.72),2.27,v+sign*(axis?1.72:1.99));
            temp.rotation.set(0,0,0);temp.updateMatrix();
            lamps.setMatrixAt(m,temp.matrix);lamps.setColorAt(m++,color.setHex(led));
          }
        }
        for(const sign of [-1,1]){
          const shift=(lane*17+axis*5)%3*12;
          const center=axis?run.z:run.x;
          const base=sign*(position+shift);
          const across=lane*12+sign*(axis?1:-1)*(['JPN','HKG','MAC'].includes(code)?-.91:.91);
          const along=base+Math.round((center-base)/48)*48;
          for(const v of [along-48,along,along+48]){
            const X=axis?across:v,Z=axis?v:across;
            if(Math.abs(v-center)>45||Math.hypot(X-run.x,Z-run.z)<2.7)continue;
            temp.position.set(X,0,Z);temp.rotation.y=axis?(sign<0?Math.PI:0):sign*Math.PI/2;
            temp.updateMatrix();cars.setMatrixAt(n++,temp.matrix);
          }
        }
      }
    }
    lamps.count=m;cars.count=n;lamps.instanceMatrix.needsUpdate=cars.instanceMatrix.needsUpdate=lamps.instanceColor.needsUpdate=true;
  }
  return {root,update};
}