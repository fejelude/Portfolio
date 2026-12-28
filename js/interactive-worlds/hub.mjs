import {loading as reveal} from '../reveal.mjs';
import {getDiscoveries,getProgress,clearProgress,deviceStorage} from './progress.mjs';
const storage=deviceStorage(),body=document.body,cards=[...document.querySelectorAll('[data-iw-card]')],motion=matchMedia('(prefers-reduced-motion: reduce)');
const dragon=document.querySelector('[data-iw-dragon]');
const observed=dragon?[...cards,dragon]:cards;
const heroCursor=document.querySelector('[data-iw-hero-cursor]');
if(heroCursor)observed.push(heroCursor);
let suspended=false,observer,loadSerpent,setSerpentRunning;
function syncSerpent(){
 const running=dragon?.hasAttribute('data-visible')&&!motion.matches&&!document.hidden&&!suspended;
 if(setSerpentRunning){setSerpentRunning(running);return}
 if(dragon&&(running||motion.matches)&&!loadSerpent){
  const veil=reveal(dragon);
  loadSerpent=import('./serpent.mjs').then(({mountSerpent})=>{
   setSerpentRunning=mountSerpent(dragon.querySelector('canvas'));
   veil.ready();syncSerpent();
  }).catch(()=>{dragon.removeAttribute('aria-hidden');veil.fail(()=>{loadSerpent=null;syncSerpent()})});
 }
}
function sync(){
 const off=motion.matches||document.hidden||suspended;
 body.toggleAttribute('data-motion-paused',off);syncSerpent();
}
import {goals} from './collection.mjs';
function progress(){const earned=getProgress(storage);for(const card of cards){const collected=earned.includes(card.dataset.iwCard);card.toggleAttribute('data-earned',collected);const status=card.querySelector('[data-iw-card-status]');const id=card.dataset.iwCard,n=getDiscoveries(id,storage).length;if(status)status.textContent=collected?'Badge collected':n?n+' / '+goals[id]:'Uncollected';card.style.setProperty('--done',(collected?100:n/goals[id]*100)+'%')}document.getElementById('iw-count').textContent=earned.length+' / 6';document.getElementById('iw-progress').value=earned.length;for(const badge of document.querySelectorAll('[data-iw-badge]')){const collected=earned.includes(badge.dataset.iwBadge);badge.toggleAttribute('data-earned',collected);
 const id=badge.dataset.iwBadge,count=getDiscoveries(id,storage).length;
 let link=badge.querySelector('a');
 if(!link){
  link=document.createElement('a');link.href='/interactives/'+id;
  badge.removeAttribute('role');badge.removeAttribute('aria-label');badge.append(link);
 }
 link.setAttribute('aria-label',badge.title+(collected?', collected':', '+count+' of '+goals[id]+' discovered'));
 link.style.setProperty('--complete',(collected?100:count/goals[id]*100)+'%');
}body.toggleAttribute('data-complete',earned.length===6);document.getElementById('iw-reward').textContent=earned.length===6?'Secret unlocked! Check out the dragon’s crown ♡':storage.temporary?'Device storage is unavailable. Your badges are temporary.':'Finish each world’s challenge to get a badge. Your progress is saved here.'}
const stars=document.querySelector('.iw-stars');for(let i=0;i<35;i++){const star=document.createElement('i');star.style.setProperty('--x',((i*37+17)%100)+'%');star.style.setProperty('--y',((i*61+9)%100)+'%');star.style.setProperty('--delay',-(i%7)*.7+'s');stars.append(star)}
if('IntersectionObserver' in window){observer=new IntersectionObserver(items=>{for(const item of items)item.target.toggleAttribute('data-visible',item.isIntersecting);syncSerpent()},{threshold:.1});observed.forEach(item=>observer.observe(item))}else observed.forEach(item=>item.setAttribute('data-visible',''));
const clear=document.getElementById('iw-clear');clear.disabled=false;clear.addEventListener('click',()=>{if(confirm('Reset your six world badges on this device?')){clearProgress(storage);progress()}});
motion.addEventListener('change',sync);
// Some engines dispatch the media change after the first paint of a restored page.
// Keep the CSS state and paused frame in step while the tab is visible.
const checkMotion=()=>{
 if(!suspended&&!document.hidden&&motion.matches!==body.hasAttribute('data-motion-paused'))sync();
};
document.addEventListener('animationstart',checkMotion);
document.addEventListener('animationcancel',checkMotion);
window.addEventListener('focus',sync);
window.addEventListener('resize',sync);
document.addEventListener('visibilitychange',sync);window.addEventListener('pageshow',()=>{suspended=false;progress();sync()});window.addEventListener('pagehide',e=>{suspended=true;syncSerpent();if(!e.persisted)observer?.disconnect()});window.addEventListener('storage',progress);progress();sync();

for(const card of cards){
 card.addEventListener('pointermove',e=>{
  if(motion.matches||e.pointerType==='touch')return;
  const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width;
  card.style.setProperty('--tilt',((x-.5)*7)+'deg');
  card.style.setProperty('--light-x',x*100+'%');
  card.style.setProperty('--light-y',(e.clientY-r.top)+'px');
 });
 card.addEventListener('pointerleave',()=>{for(const key of ['--tilt','--light-x','--light-y'])card.style.removeProperty(key)});
}

if('IntersectionObserver' in window&&!navigator.connection?.saveData){
 const near=new IntersectionObserver(entries=>{
  if(!entries.some(e=>e.isIntersecting))return;
  near.disconnect();
  const start=()=>{
   const loading=cards.map(card=>reveal(card.querySelector('.iw-art-stage')));
   import('./previews.mjs').then(({previews})=>previews(cards,motion,checkMotion,loading)).catch(()=>loading.forEach(v=>v.cancel()));
  };
  start();
 },{rootMargin:'160px'});
 near.observe(document.querySelector('.iw-grid'));
}
