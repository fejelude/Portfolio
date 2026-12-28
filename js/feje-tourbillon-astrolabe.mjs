// Time and ambient movement run independently.
export const SKY_PERIOD=20;
const TAU=2*Math.PI;
const SIZE=88,CENTER=44;
export function astrolabeTime({hour,minute,second=0}){
 const hourPhase=(hour+minute/60+second/3600)/24;
 return {hourPhase,minutePhase:(minute+second/60)/60,day:hour>=6&&hour<18};
}

export function mountAstrolabe(canvas,caption){
 const c=canvas.getContext('2d');
 if(!c)return ()=>{};
 canvas.width=canvas.height=SIZE*3;c.scale(3,3);c.translate(CENTER,CENTER);
 const point=(angle,r)=>[r*Math.sin(angle*tau),-r*Math.cos(angle*tau)];
 function disk(x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,tau);
  if(fill){c.fillStyle=fill;c.fill()}else c.stroke();
 }
 const gold=c.createLinearGradient(-27,-24,27,24);
 gold.addColorStop(0,'#a47247');gold.addColorStop(.43,'#fff3b9');gold.addColorStop(1,'#d7954e');
 const sky=c.createRadialGradient(-5,-8,1,0,0,38);sky.addColorStop(0,'#254781');sky.addColorStop(1,'#0a1029');
 return (parts,seconds=0)=>{
  if(!parts)return;
  const s=astrolabeTime(parts);
  c.clearRect(-44,-44,88,88);
  disk(0,0,38,sky);c.strokeStyle=gold;
  for(const r of [38,36,30,22,14]){c.lineWidth=r===38?1.25:.52;disk(0,0,r)}
  for(let i=0;i<60;i++){
   c.beginPath();c.moveTo(...point(i/60,35));c.lineTo(...point(i/60,i%5?33.8:31));c.lineWidth=i%5?.42:1.1;c.stroke();
  }
  for(let i=0;i<5;i++)disk(...point(seconds/SKY_PERIOD-.009*i,30),1.7-i*.28,'#aeebff');
  c.save();c.rotate(seconds*tau/SKY_PERIOD);c.scale(.42,1);disk(0,0,26);c.restore();
  disk(0,0,6.3,'#60cff8');disk(-1.5,-1.5,3.4,'#aceaff');
  disk(...point(s.hourPhase,22),4.26,s.day?gold:'#d2ebff');
  disk(...point(s.minutePhase,14),2.14,gold);
  const label=s.day?'Manila day':'Manila night';
  if(caption.textContent!==label)caption.textContent=label;
 };
}
