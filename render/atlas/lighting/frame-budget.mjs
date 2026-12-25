// Refresh expensive geometry passes based on actual movement/lighting and
// recent frame pressure. Stable static views need not submit the whole scene
// again merely to refresh an unchanged shadow atlas.
const rules={
  low:[.34,.75,.65],medium:[.21,.56,.48],high:[.145,.40,.35],ultra:[.105,.30,.26]
};
export function shadowDue({quality,still,elapsed,distance,solarDot,frameSeconds}){
  if(still||elapsed<0||!Number.isFinite(elapsed))return true;
  const [min,max,motion]=rules[quality]||rules.medium;
  const pressure=frameSeconds>.070?2.45:frameSeconds>.040?1.75:frameSeconds>.027?1.25:1;
  if(elapsed<min*pressure)return false;
  return distance>motion||solarDot<.99992||elapsed>=max*pressure;
}
export function mirrorCadence(quality,frameSeconds){
  const pressure=frameSeconds>.038?1.55:frameSeconds>.027?1.2:1;
  return (quality==='ultra'?.135:.205)*pressure;
}
