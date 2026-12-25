// Non-musical procedural environmental mix. The input is simulated city
// activity, not user location, microphone data or recordings.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const count=(v,fallback)=>Number.isFinite(Number(v))&&v!==null&&v!==undefined?clamp(Number(v),0,80):fallback;
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
function nearby(p,points,pattern){let candidate=null,best=Infinity;for(const o of points){if(!valid(o)||!pattern.test(String(o.kind)+' '+String(o.name)))continue;const d=dist(p,o);if(d<best){best=d;candidate=o;}}return candidate;}
export function soundProfile(region,weather,hour,position,activity=null){
  const p=valid(position)?position:{x:0,y:0,z:0},points=Array.isArray(activity?.points)?activity.points:[];
  const kind=String(activity?.district?.kind||'');
  const lively=/market|arcade|workshop|commercial|tower/.test(kind);
  const quiet=/garden|residential|court|park/.test(kind);
  const wet=weather==='rain',snow=weather==='snow';
  const bustle=count(activity?.pedestrians,lively?7:2),cars=count(activity?.traffic,quiet?1:4);
  const late=Number(hour)>=22||Number(hour)<6;
  const trafficActor=activity?.soundSources?.vehicle;
  const crowdActor=activity?.soundSources?.pedestrian;
  const trafficPoint=valid(trafficActor)?trafficActor:nearby(p,points,/traffic|road|crossing|transit|station|rail|avenue/);
  const publicPoint=valid(crowdActor)?crowdActor:nearby(p,points,/market|shop|stall|arcade|cafe|workshop|plaza|court/);
  const waterPoint=nearby(p,points,/water|canal|stream|river|garden/);
  const railPoint=nearby(p,points,/rail|train|station|arcade/);
  const fallback={x:Math.round(p.x/48)*48,y:Number.isFinite(p.y)?p.y:0,z:Math.round(p.z/48)*48};
  const base={tokyo:[.21,330,.085],shanghai:[.20,220,.10],seoul:[.16,295,.12]}[region]||[.2,300,.1];
  const activityFactor=clamp(.25+cars*.13,.25,1.35)*(late?.73:1)*(wet?.87:snow?.55:1);
  return {
    traffic:{point:trafficPoint||fallback,gain:base[0]*activityFactor,frequency:base[1]+(wet?110:0)+clamp(Number(trafficActor?.speed)||0,0,14)*8},
    breeze:{gain:base[2]*(quiet?1.22:.80)*(wet?1.15:1)},
    crowd:{point:publicPoint||fallback,gain:clamp(.010+bustle*.007,0,.085)*(lively?1.25:quiet?.4:.75)*(late?.55:1)*(wet?.75:1)},
    rain:{gain:wet?.25:snow?.018:0},
    water:{point:waterPoint,gain:waterPoint?clamp(.16-dist(p,waterPoint)*.0017,.025,.16):0},
    rail:{point:railPoint,gain:railPoint&&region==='tokyo'?.065:0},
    foot:{freq:snow?510:wet?310:quiet?170:230,gain:snow?.115:wet?.14:.17}
  };
}
