import {IDS,getProgress,getDiscoveries} from './progress.mjs';

export const titles=['My Digital Room','Beyond the Universe','Feje’s Future Lab','FejeOS','Neo Tokyo','Particle Playground'];
export const goals={room:5,universe:3,lab:3,os:5,tokyo:3,particles:3};
const names={
 room:['Window','Computer','Lamp','Cat','Model car'],
 universe:['Black hole','Ringed planet','Nebula'],
 lab:['Concept EV','Motor','Rover'],
 os:['Terminal','Files','Paint','Calculator','Settings'],
 tokyo:['Crossing','Arcade','Station'],
 particles:['Attraction','Repulsion','Vortex']
};
const keys={
 room:['window','computer','lamp','cat','car'],
 universe:['view-0','view-1','view-2'],lab:['model-0','model-1','model-2'],
 os:['terminal','files','paint','calculator','settings'],
 tokyo:['district-0','district-1','district-2'],particles:names.particles
};
function create(type,cls,txt=''){
 const el=document.createElement(type);
 el.className=cls;
 if(txt)el.textContent=txt;
 return el;
}
export function setupConsole(id,storage){
 const $=s=>document.querySelector(s),shell=$('.iw-console');
 const meter=create('div','iw-milestones'),challenges=$('.iw-challenge');
 const controls=$('#iw-controls'),title=$('#iw-controls-title');
 const side=create('div','iw-side'),details=create('details','iw-help');
 const milestones=names[id].map(label=>{
  const item=create('span','iw-step',label);meter.append(item);return item;
 });
 meter.setAttribute('aria-label','Badge progress');
 challenges.querySelector('h2').after(meter);
 controls.before(side);
 side.append(title,controls);
 const guide=$('.iw-console-guide');
 details.append(create('summary','','How to play'),guide);
 guide.querySelector('strong').remove();
 shell.append(details);
 const strip=create('nav','iw-switcher');
 strip.setAttribute('aria-label','Other worlds');
 const at=IDS.indexOf(id);
 for(const step of [-1,1]){
  const index=(at+step+IDS.length)%IDS.length;
  const link=create('a','',step===1?'→':'←');
  link.href='/interactives/'+IDS[index];link.title=titles[index];link.setAttribute('aria-label',titles[index]);strip.append(link);
 }
 $('.iw-toolbar-actions').after(strip);
 function refresh(){
  const found=getDiscoveries(id,storage),earned=getProgress(storage).includes(id);
  milestones.forEach((item,i)=>item.toggleAttribute('data-found',found.includes(keys[id][i])));
  challenges.toggleAttribute('data-finished',earned);
 }
 return refresh;
}
