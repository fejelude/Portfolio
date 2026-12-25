// Non-musical procedural environmental mix. The input is simulated city
// activity, not user location, microphone data or recordings.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const count=(v,fallback)=>Number.isFinite(Number(v))&&v!==null&&v!==undefined?clamp(Number(v),0,80):fallback;
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
function nearby(p,points,pattern){let candidate=null,best=Infinity;for(const o of points){if(!valid(o)||!pattern.test(String(o.kind)+' '+String(o.name)))continue;const d=dist(p,o);if(d<best){best=d;candidate=o;}}return candidate;}
// A bounded line-segment / building-box test. It is
// evaluated only at the street-mix update cadence and models approximate
// obstruction, not acoustics ray tracing. Avoid counting the source/listener's
// own wall boundary as an obstruction.
export function acousticObstruction(listener,source,boxes=[]){
  if(!valid(listener)||!valid(source)||!Number.isFinite(listener.y)||!Number.isFinite(source.y))return 0;
  let obstruction=0;
  for(const b of boxes){
    if(![b.x0,b.x1,b.z0,b.z1,b.ymin,b.ymax].every(Number.isFinite))continue;
    let lo=.06,hi=.94;
    for(const [a,v,min,max] of [[listener.x,source.x-listener.x,b.x0,b.x1],[listener.y,source.y-listener.y,b.ymin,b.ymax],[listener.z,source.z-listener.z,b.z0,b.z1]]){
      if(Math.abs(v)<1e-6){if(a<min||a>max){lo=1;hi=0;break;}continue;}
      const t0=(min-a)/v,t1=(max-a)/v;
      lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));if(hi<=lo)break;
    }
    if(hi>lo){obstruction+=Math.min(.85,(hi-lo)*dist(listener,source)*.16+.15);if(obstruction>=1)return 1;}
  }
  return clamp(obstruction,0,1);
}
const occlusion=p=>clamp(Number(p?.obstruction)||0,0,1);
export function soundProfile(region,weather,hour,position,activity=null){
  const p=valid(position)?position:{x:0,y:0,z:0},points=Array.isArray(activity?.points)?activity.points:[];
  const kind=String(activity?.district?.kind||'');
  const lively=/market|arcade|workshop|commercial|tower/.test(kind);
  const quiet=/garden|residential|court|park/.test(kind);
  const wet=weather==='rain',snow=weather==='snow',overcast=weather==='overcast';
  const bustle=count(activity?.pedestrians,lively?7:2),cars=count(activity?.traffic,quiet?1:4);
  const late=Number(hour)>=22||Number(hour)<6;
  const trafficActor=activity?.soundSources?.vehicle;
  const crowdActor=activity?.soundSources?.pedestrian;
  const trafficSecond=activity?.soundSources?.vehicleSecond;
  const oc=occlusion(trafficActor),co=occlusion(crowdActor),so=occlusion(trafficSecond);
  const speed=clamp(Number(trafficActor?.speed)||0,0,14),speed2=clamp(Number(trafficSecond?.speed)||0,0,14);
  const trafficPoint=valid(trafficActor)?trafficActor:nearby(p,points,/traffic|road|crossing|transit|station|rail|avenue/);
  const publicPoint=valid(crowdActor)?crowdActor:nearby(p,points,/market|shop|stall|arcade|cafe|workshop|plaza|court/);
  const waterPoint=nearby(p,points,/water|canal|stream|river|fountain/);
  const railPoint=nearby(p,points,/rail|train|station|arcade/);
  const fallback={x:Math.round(p.x/48)*48,y:Number.isFinite(p.y)?p.y:0,z:Math.round(p.z/48)*48};
  const base={tokyo:[.21,330,.085],shanghai:[.20,220,.10],seoul:[.16,295,.12]}[region]||[.2,300,.1];
  const activityFactor=clamp(.25+cars*.13,.25,1.35)*(late?.73:1)*(wet?.87:snow?.55:1);
  return {
    traffic:{point:trafficPoint||fallback,gain:base[0]*activityFactor*(1-.68*oc),frequency:(base[1]+(wet?110:0)+speed*11)*(1-.66*oc)},
    trafficSecond:{point:valid(trafficSecond)?trafficSecond:null,gain:valid(trafficSecond)?base[0]*.53*activityFactor*(1-.68*so):0,frequency:(base[1]+90+speed2*11)*(1-.66*so)},
    breeze:{gain:base[2]*(quiet?1.22:.80)*(wet?1.15:overcast?1.08:1)},
    crowd:{point:publicPoint||fallback,gain:clamp(.010+bustle*.007,0,.085)*(lively?1.25:quiet?.4:.75)*(late?.55:1)*(wet?.75:1)*(1-.58*co),frequency:820*(1-.6*co)},
    rain:{gain:wet?.20:snow?.012:0,close:wet?.065:0},
    water:{point:waterPoint,gain:waterPoint?clamp(.16-dist(p,waterPoint)*.0017,.025,.16):0},
    rail:{point:railPoint,gain:railPoint&&region==='tokyo'?.065:0},
    foot:{freq:snow?510:wet?310:quiet?170:230,gain:snow?.115:wet?.14:.17,grit:snow?.35:wet?.62:quiet?.26:.44}
  };
}
