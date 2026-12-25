// A local-only field guide for the fictional districts. No remote API, no GPS,
// no teleporting, no claim that generated streets reproduce real city maps.
const MAX_NOTES=48, MAX_TRAIL=160, OBSERVE_RANGE=8.5;
const validPoint=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const safe=(v,n=120)=>typeof v==='string'?v.slice(0,n):'';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const timeBand=h=>h<6?'before dawn':h<11?'morning':h<16?'afternoon':h<20?'evening':'after dark';
const districtNames={tokyo:'Tokyo',shanghai:'Shanghai',seoul:'Seoul'};
const condition=w=>({clear:'Clear air',overcast:'Overcast dry light',rain:'Rain-wet surfaces',snow:'Falling snow',fog:'Low visibility'})[w]||'Changing weather';

export function nearestObservation(position,landmarks=[],activity=null,discovered=new Set(),range=OBSERVE_RANGE){
  if(!validPoint(position))return null;
  const candidates=[];
  for(const p of Array.isArray(activity?.points)?activity.points:[]){
    if(!validPoint(p)||!safe(p.id)||!safe(p.name))continue;
    candidates.push({id:'place:'+safe(p.id,180),kind:safe(p.kind,30)||'street',name:safe(p.name),x:p.x,z:p.z,y:p.y});
  }
  for(const l of landmarks){
    if(!validPoint(l)||!safe(l.id)||!safe(l.name))continue;
    candidates.push({id:'landmark:'+safe(l.id),kind:'landmark',name:safe(l.name),x:l.x,z:l.z,y:l.y,discovered:discovered.has(l.id)});
  }
  let best=null;
  for(const p of candidates){
    const d=distance(position,p);
    if(d<=range&&(!best||d<best.distance))best={...p,distance:d};
  }
  return best;
}
function cleanNote(n){
  if(!n||!validPoint(n)||!safe(n.id,200)||!safe(n.name)||!Number.isFinite(n.hour))return null;
  const h=((n.hour%24)+24)%24;
  return {id:safe(n.id,200),name:safe(n.name),kind:safe(n.kind,30),district:safe(n.district),weather:safe(n.weather,12),hour:h,x:n.x,z:n.z,caption:safe(n.caption,300)};
}
export function createFieldGuide(region,seed,storage=null){
  const key='fejelude-atlas-field-notes-v2:'+region+':'+(Number(seed)>>>0);
  let notes=[],trail=[],last=null,travelled=0;
  try{const v=JSON.parse(storage?.getItem(key)||'[]');if(Array.isArray(v))notes=v.map(cleanNote).filter(Boolean).slice(-MAX_NOTES);}catch{}
  const store=()=>{try{storage?.setItem(key,JSON.stringify(notes));}catch{}};
  function track(position,mode='third'){
    if(!validPoint(position)||mode==='free'||mode==='photo'){last=null;return;}
    const p={x:position.x,z:position.z};
    if(!last){trail.push({...p,break:true});last=p;}
    else{
      const d=distance(p,last);
      if(d>26){trail.push({...p,break:true});last=p;}
      else if(d>=2.25){travelled+=d;trail.push(p);last=p;}
    }
    if(trail.length>MAX_TRAIL)trail.splice(0,trail.length-MAX_TRAIL);
  }
  function observe(target,activity,weather,hour){
    if(!target||!validPoint(target)||!safe(target.id,200)||!safe(target.name)||!Number.isFinite(hour))return {new:false,message:'Move a little closer to a place to observe it.'};
    const band=timeBand(hour);
    const existing=notes.find(n=>n.id===target.id&&n.weather===weather&&timeBand(n.hour)===band);
    if(existing)return {new:false,message:'Already noted · '+target.name};
    const name=safe(target.name),district=safe(activity?.district?.name)||districtNames[region]||'District';
    const caption=condition(weather)+' in '+district+' · '+band+'. Observed '+name+'.';
    const note=cleanNote({...target,name,district,weather,hour,caption});
    if(!note)return {new:false,message:'This place could not be recorded.'};
    notes.push(note);if(notes.length>MAX_NOTES)notes.splice(0,notes.length-MAX_NOTES);store();
    return {new:true,note,message:'Field observation recorded · '+name};
  }
  return {track,observe,breakTrail(){last=null;},snapshot(){return {notes:notes.map(n=>({...n})),trail:trail.map(p=>({...p})),travelled:Math.round(travelled)};}};
}
// Canonical north-up chart coordinates: x = east, z = south, no guessed streets.
export function chartPoint(point,center,radius=50){
  if(!validPoint(point)||!validPoint(center)||!(radius>0))return null;
  let x=(point.x-center.x)*47/radius,z=(point.z-center.z)*47/radius;
  const d=Math.hypot(x,z),outside=d>44;
  if(outside){x*=44/d;z*=44/d;}
  return {x,z,outside,distance:distance(point,center)};
}
export function chartTrail(points,center,radius=50){
  if(!Array.isArray(points))return '';
  let d='',connected=false;
  for(const p of points){const c=chartPoint(p,center,radius);if(!c||c.outside){connected=false;continue;}
    const command=connected&&!p.break?'L':'M';d+=command+c.x.toFixed(2)+' '+c.z.toFixed(2)+' ';connected=true;
  }
  return d.trim();
}
