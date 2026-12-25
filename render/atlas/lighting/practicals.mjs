// Quality-budgeted nearest real, authored ceiling fixtures. Their positions remain attached
// to world-space lamp geometry (no 'flashlight' that travels with the player).
import * as T from '../../../js/vendor/three-r160.1.mjs';
export function localPracticals(scene) {
  const slots=Array.from({length:3},()=>{// A shielded awning fitting directs light down, not a point emitter
    // radiating full intensity sideways into the window at its own height.
    // A broad feathered cone still lights the pavement on both sides.
    const light=new T.SpotLight(0xffb07e,0,8,1.08,.64,2);
    light.name='Atlas · street practical';scene.add(light,light.target);return {light,source:null,destination:null};});
  const p=new T.Vector3(),candidates=[];
  let old=-Infinity,enabled=true,budget=2;
  function applyBudget(){
    old=-Infinity;
    slots.forEach((slot,i)=>{
      slot.light.visible=enabled&&i<budget;slot.light.intensity=0;slot.source=null;slot.destination=null;
    });
  }
  function setEnabled(value){if(enabled===value)return;enabled=value;applyBudget();}
  function setQuality(value){const next=value==='ultra'||value==='high'?3:value==='medium'?2:1;if(next!==budget){budget=next;applyBudget();}}
  applyBudget();
  function update(time,dt,camera,day,cover) {
    if(!enabled)return;
    const activeSlots=slots.slice(0,budget);
    if(time-old>.6||!dt){old=time;candidates.length=0;
      scene.traverseVisible(o=>{
        const fixtures=o.userData.atlasPracticals;if(!Array.isArray(fixtures))return;
        o.updateWorldMatrix(true,false);
        for(const source of fixtures){
          const pos=p.set(source.x,source.y,source.z).applyMatrix4(o.matrixWorld);
          const d=pos.distanceToSquared(camera.position);if(d>26*26)continue;
          candidates.push({source,position:pos.clone(),d});
        }
      });
      candidates.sort((a,b)=>a.d-b.d);const near=candidates.slice(0,budget);
      for(const s of activeSlots){
        const i=near.findIndex(c=>c.source===s.source);s.destination=i<0?null:near.splice(i,1)[0];
      }
      for(const s of activeSlots)if(!s.destination)s.destination=near.shift()||null;
    }
    // A paper lantern at midday remains warm, but should not bleach
    // the adjacent awning. Preserve the inverse-square physical falloff.
    const exposure=(.19+1.01*(1-day)+.24*cover)*(budget===3?.84:1.);
    for(const slot of activeSlots){
      const {light,destination}=slot;
      // Fade out old location before reusing a slot: no interpolating a lamp
      // straight across the street and no discontinuous shader program change.
      const moving=destination?.source!==slot.source;
      const f=dt?1-Math.exp(-dt*(moving?13:7)):1;
      const target=moving||!destination?0:(destination.source.power||42)*exposure;
      light.intensity+=(target-light.intensity)*f;
      if(moving&&(!dt||light.intensity<.5)){
        slot.source=destination?.source||null;light.intensity=0;
        if(destination){
          light.position.copy(destination.position);light.target.position.copy(destination.position);light.target.position.y-=3.;
          light.color.set(destination.source.color||0xffb07e);
          light.distance=destination.source.range||7;
          if(!dt)light.intensity=(destination.source.power||42)*exposure;
        }
      }
    }
  }
  return {update,setEnabled,setQuality,get count(){return enabled?slots.filter(s=>s.light.intensity>1).length:0;},dispose(){for(const s of slots){scene.remove(s.light,s.light.target);s.light.dispose();}}};
}
