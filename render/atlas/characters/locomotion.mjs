/** Distance-parametrized contact gait for ATLAS.
 * Capture-derived spine/arms overlay analytical terrain-aware two-link IK.
 * Ground anchors live in world space; the actor controller is unchanged.
 */
import * as T from '../../../js/vendor/three-r160.1.mjs';
import {capturePose,MOTION_CHANNELS} from './capture-curves.mjs';
const clamp=T.MathUtils.clamp,mix=T.MathUtils.lerp,smooth=T.MathUtils.smoothstep;
const damp=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt));
const wrap=x=>((x%1)+1)%1;
const A=.405,B=.376,L=A+B,UP=new T.Vector3(0,1,0),DOWN=new T.Vector3(0,-1,0);
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const v=()=>new T.Vector3();

export function createLocomotion(){
  const foot=Array.from({length:2},()=>({point:v(),anchor:v(),from:v(),to:v(),pitch:0,yaw:0,prevYaw:0,plant:false,valid:false,settle:0,swing:0}));
  const a=new Float32Array(MOTION_CHANNELS),b=new Float32Array(MOTION_CHANNELS),c=new Float32Array(MOTION_CHANNELS),p=new Float32Array(MOTION_CHANNELS);
  const prev=v(),motion=v(),local=v(),target=v(),knee=v(),dir=v(),plane=v(),temp=v(),heading=v(),right=v(),normal=v(),ankle=v();
  const qYaw=new T.Quaternion(),qHip=new T.Quaternion(),qChest=new T.Quaternion(),qArm=new T.Quaternion(),qSolve=new T.Quaternion(),qShoe=new T.Quaternion(),qTurn=new T.Quaternion(),qGround=new T.Quaternion(),rot=new T.Euler();
  let phase=.13,walk=0,run=0,initialized=false,wasGround=true,restClock=0,lastSpeed=0,turnLean=0,stepStride=1.08,stance=.55;
  let contacts=0,lockMiss=0,measuredSlip=0,footfallSerial=0;
  function reset(){phase=.13;initialized=false;wasGround=true;walk=run=turnLean=lastSpeed=restClock=0;for(const f of foot){f.valid=f.plant=false;f.settle=0;}contacts=measuredSlip=lockMiss=0;}
  function safe(world,actor,point){
    // A toe may pass beyond the capsule; shorten its excursion against a wall.
    // Never plant inside a facade or over an unwalkably high step.
    for(let i=0;i<6;i++){
      const y=world.groundHeight(point.x,point.z);
      if(!world.collides(point.x,point.z,.056)&&Math.abs(y-actor.position.y)<.36){point.y=y;return;}
      point.x=mix(actor.position.x,point.x,.73);point.z=mix(actor.position.z,point.z,.73);
    }
    point.y=world.groundHeight(point.x,point.z);
  }
  function ideal(world,actor,i,z,into){
    const s=i===0?-1:1;into.copy(actor.position).addScaledVector(right,s*.089).addScaledVector(heading,z+s*.026);
    safe(world,actor,into);return into;
  }
  function solve(world,actor,m,i,dt,turn){
    const f=foot[i],leg=m.legs[i];
    const rootYaw=actor.rotation.y;
    // A rolling sole is positioned by its lowest point, avoiding heel or toe
    // sinking into an inclined pavement. Foot heading remains planted.
    const h=.09,d=world.groundHeight(f.point.x-h,f.point.z)-world.groundHeight(f.point.x+h,f.point.z);
    normal.set(d,2*h,world.groundHeight(f.point.x,f.point.z-h)-world.groundHeight(f.point.x,f.point.z+h)).normalize();
    qGround.setFromUnitVectors(UP,normal);
    qTurn.setFromEuler(rot.set(f.pitch,f.yaw,0,'YXZ'));qShoe.copy(qGround).multiply(qTurn);
    temp.set(0,-.069,-.115).applyQuaternion(qShoe);local.set(0,-.069,.038).applyQuaternion(qShoe);
    const lift=-Math.min(temp.y,local.y);
    ankle.copy(f.point);ankle.y+=lift+.004;
    temp.set(0,0,-.035).applyQuaternion(qShoe);ankle.x-=temp.x;ankle.z-=temp.z;
    // Work in the current pelvis frame. Frontal plane articulation keeps knees
    // tracking the feet as the traveler turns and weight passes across the hips.
    m.hip.worldToLocal(ankle);ankle.sub(leg.thigh.position);
    let len=ankle.length();const error=Math.max(0,len-(L-.001));if(f.plant){contacts++;lockMiss+=error>.025?1:0;measuredSlip+=error;}
    if(len<.001)ankle.set(0,-.001,0),len=.001;
    dir.copy(ankle).divideScalar(len);len=clamp(len,Math.abs(A-B)+.006,L-.0012);ankle.copy(dir).multiplyScalar(len);
    const poleX=leg.side*.09;plane.set(poleX,0,-1);plane.addScaledVector(dir,-plane.dot(dir)).normalize();
    const along=(A*A+len*len-B*B)/(2*len),out=Math.sqrt(Math.max(0,A*A-along*along));
    knee.copy(dir).multiplyScalar(along).addScaledVector(plane,out);
    leg.thigh.quaternion.setFromUnitVectors(DOWN,temp.copy(knee).normalize());
    qSolve.copy(leg.thigh.quaternion).invert();
    leg.shin.quaternion.setFromUnitVectors(DOWN,temp.copy(ankle).sub(knee).normalize().applyQuaternion(qSolve));
    qSolve.copy(qYaw).multiply(m.hip.quaternion).multiply(leg.thigh.quaternion).multiply(leg.shin.quaternion).invert();
    leg.shoe.position.y=-B;leg.shoe.quaternion.copy(qSolve).multiply(qShoe);
  }
  function step(dt,speed,turn,vertical,grounded,world,actor,m,t){
    const y=actor.rotation.y;qYaw.setFromAxisAngle(UP,y);heading.set(0,0,-1).applyQuaternion(qYaw);right.set(1,0,0).applyQuaternion(qYaw);
    if(!initialized){initialized=true;prev.copy(actor.position);for(let i=0;i<2;i++){const f=foot[i];ideal(world,actor,i,0,f.point);f.anchor.copy(f.point);f.from.copy(f.point);f.to.copy(f.point);f.yaw=y;f.pitch=0;f.valid=true;f.plant=true;}}
    motion.copy(actor.position).sub(prev);motion.y=0;prev.copy(actor.position);
    const travelled=motion.length(),actual=dt>0?Math.min(9,travelled/dt):speed;
    if(travelled>.00004)heading.copy(motion).normalize();
    const mv=grounded?smooth(actual,.055,.92):smooth(speed,.2,1.2),r=smooth(actual,2.1,5.1);
    walk=damp(walk,mv,grounded?9:4,dt);run=damp(run,r,7,dt);turnLean=damp(turnLean,clamp(turn*.028,-.14,.14),7,dt);
    if(grounded)phase=wrap(phase+travelled/Math.max(.45,stepStride));
    // Keep reachable stride lengths at the unchanged gameplay speeds. At high
    // speed the support interval shortens and the recovery interval lengthens.
    stepStride=damp(stepStride,mix(.72,1.47,smooth(actual,.25,2.5))+run*.98,8,dt);
    stance=damp(stance,mix(.59,.48,smooth(actual,.6,2.5))-run*.13,7,dt);
    restClock=actual<.07?restClock+dt:0;
    capturePose('idle',(t*.29)%1,a);capturePose('walk',phase,b);capturePose('run',phase,c);
    const upperRun=smooth(actual,1.54,4.85);
    for(let i=0;i<p.length;i++)p[i]=mix(a[i],mix(b[i],c[i],upperRun),walk);
    const moving=grounded?walk:Math.max(.3,walk),body=1-moving;
    // Natural capture counter-rotation and shoulder asymmetry; add designed
    // banking to keep yaw steering responsive in the game world.
    m.hip.rotation.set(0,clamp(p[2]*.85,-.22,.22),clamp(p[3]*.82+turnLean*.55,-.12,.12),'YXZ');
    m.hip.position.x=clamp(p[1]*.80+.010*body,-.036,.036);
    m.hip.position.z=-.018*run;
    const hipWanted=mix(.851,.817,walk)-.034*run+p[0]*.82;
    m.hip.position.y=grounded?hipWanted:.804-.022*clamp(Math.abs(vertical)/5,0,1);
    m.chest.rotation.set(clamp(p[6]+(grounded?-turnLean*.06:-.05),-.36,.05),
      clamp((p[4]-p[2])*.78,-.38,.38),clamp((p[5]-p[3])*.70+turnLean,-.21,.21),'YXZ');
    m.chest.position.z=-.005*run;
    m.head.rotation.set(-.024+.024*Math.sin(t*.83)*(1-walk)-m.chest.rotation.x*.55,
      clamp(p[9]*.65-m.chest.rotation.y*.58+Math.sin(t*.49)*.085*(1-walk)+turn*.025,-.29,.29),
      clamp(-m.chest.rotation.z*.48-p[8]*.37,-.12,.12),'YXZ');

    // Advance feet in alternating stance and clearance intervals. Land targets
    // can adjust to a curved path until the final third of the swing.
    for(let i=0;i<2;i++){
      const f=foot[i],s=wrap(phase+i*.5),isPlant=s<stance;
      if(!grounded){
        f.plant=false;f.valid=false;const offset=i===0?.10:-.13;
        ideal(world,actor,i,offset,f.point);f.point.y=actor.position.y+(i===0?.14:.23)+.045*Math.max(0,vertical);
        f.pitch=.05+clamp(-vertical*.015,-.10,.12);f.yaw=y;continue;
      }
      if(!wasGround||!f.valid){ideal(world,actor,i,0,f.point);f.anchor.copy(f.point);f.from.copy(f.point);f.to.copy(f.point);f.yaw=y;f.plant=isPlant;f.valid=true;}
      if(restClock>.14||actual<.035&&walk<.04){
        // Finish a locomotion stop with actual short placement arcs. A foot
        // that is already planted does not creep across the paving while the
        // other recovers. Sequential timing protects the weight transfer.
        const settlePhase=clamp((restClock-.14-i*.22)/.24,0,1);
        if(f.settle===0&&settlePhase>0){
          f.from.copy(f.point);ideal(world,actor,i,-.028*(i===0?1:-1),f.to);f.prevYaw=f.yaw;f.settle=1;
        }
        if(f.settle){
          const u=smooth(settlePhase,0,1);f.point.copy(f.from).lerp(f.to,u);
          f.point.y=world.groundHeight(f.point.x,f.point.z)+.031*Math.sin(Math.PI*settlePhase)*Math.min(1,f.from.distanceTo(f.to)*11);
          f.yaw=f.prevYaw+angle(f.prevYaw,y+(i===0?.055:-.055))*u;
          if(settlePhase>=1){f.anchor.copy(f.point);f.settle=2;}
          f.plant=settlePhase<=.02||settlePhase>=.99;
        }else{f.point.y=world.groundHeight(f.point.x,f.point.z);f.plant=true;}
        f.pitch=damp(f.pitch,0,16,dt);f.valid=true;continue;
      }
      f.settle=0;
      if(isPlant){
        if(!f.plant){f.anchor.copy(f.to);f.yaw=y;safe(world,actor,f.anchor);if(actual>.20)footfallSerial++;}
        f.point.copy(f.anchor);f.point.y=world.groundHeight(f.point.x,f.point.z);f.plant=true;
        // Heel-first loading, full-sole support and a late toe-off.
        const u=s/Math.max(.01,stance),pivot=angle(f.yaw,y);
        // Preserve the world-space contact center, but turn about the sole
        // during late toe loading to avoid winding a planted ankle backward.
        if(Math.abs(pivot)>.44&&u>.48)f.yaw+=clamp(pivot,-2.5*dt,2.5*dt)*smooth(u,.48,.84);
        f.pitch=(.135*(1-smooth(u,0,.22))-.225*smooth(u,.70,1))*moving;
      }else{
        const u=clamp((s-stance)/(1-stance),0,1);
        const ahead=(1-u)*(1-stance)*stepStride+stance*stepStride*.47;
        ideal(world,actor,i,ahead,target);
        if(f.plant){f.from.copy(f.point);f.to.copy(target);f.prevYaw=f.yaw;}
        if(u<.76)f.to.lerp(target,clamp(dt*11,0,1));
        f.point.copy(f.from).lerp(f.to,smooth(u,0,1));
        f.point.y=world.groundHeight(f.point.x,f.point.z)+Math.sin(Math.PI*u)**.92*mix(.088,.235,run)*moving;
        f.pitch= mix(-.27,.15,smooth(u,.20,.90))*moving;
        f.yaw=f.prevYaw+angle(f.prevYaw,y)*smooth(u,0,1);f.plant=false;
      }
    }
    wasGround=grounded;

    // Cap pelvis height by current stance reach before solving. This preserves
    // contact through long strides without stretching shin length or skating.
    m.hip.updateWorldMatrix(true,false);
    if(grounded){let yLimit=m.hip.position.y;
      for(let i=0;i<2;i++){
        const f=foot[i];if(!f.plant)continue;
        temp.copy(m.legs[i].thigh.position).applyMatrix4(m.hip.matrixWorld);
        const dx=f.point.x-temp.x,dz=f.point.z-temp.z,dist=Math.min(.70,Math.hypot(dx,dz));
        const reach=Math.sqrt(Math.max(.045,L*L-dist*dist));
        const base=f.point.y+.073+reach-temp.y+m.hip.position.y;
        yLimit=Math.min(yLimit,base-.005);
      }m.hip.position.y=clamp(yLimit,.645,m.hip.position.y);
      m.hip.updateWorldMatrix(true,false);
    }
    for(let i=0;i<2;i++)solve(world,actor,m,i,dt,turn);
    // Captured limb directions retain the non-sinusoidal timing and arm
    // asymmetry; retarget directional keys onto the current chest frame.
    qChest.copy(m.hip.quaternion).multiply(m.chest.quaternion).invert();
    for(let i=0;i<2;i++){
      const arm=m.arms[i],j=10+i*6;
      dir.set(p[j],p[j+1],p[j+2]);dir.x=clamp(dir.x,arm.side<0?-.30:.055,arm.side<0?-.055:.30);
      dir.y=Math.min(dir.y,-mix(.65,.46,run));dir.z=clamp(dir.z,-.70,.79);
      if(!grounded)dir.set(arm.side*.24,-.63,-.54+arm.side*.12);
      dir.normalize().applyQuaternion(qChest);
      const q=arm.arm.quaternion;q.setFromUnitVectors(temp.set(arm.side*.015,-.244,0).normalize(),dir);
      qArm.copy(qChest).premultiply(qSolve.copy(q).invert());
      dir.set(mix(p[j+3],-arm.side*.10,run*.55),clamp(p[j+4],-.97,.32),mix(p[j+5],-.81,run*.35));
      dir.x=clamp(dir.x,-.36,.36);if(!grounded)dir.set(arm.side*.13,-.30,-.95);
      dir.normalize().applyQuaternion(qArm);arm.elbow.quaternion.setFromUnitVectors(DOWN,dir);
      arm.hand.rotation.set(-.08-run*.11+.04*Math.sin(phase*6.283+i*Math.PI),arm.side*.07,arm.side*.06);
    }
    return {phase:phase*6.283185307,walk,run};
  }
  return {step,reset,get footfallSerial(){return footfallSerial;},stats:()=>({phase,contacts,lockMiss,meanReachError:contacts?measuredSlip/contacts:0})};
}
