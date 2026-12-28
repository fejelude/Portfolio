import {mountPixelShortcuts} from './pixel-shortcuts.mjs';

mountPixelShortcuts();
const hosts=document.querySelectorAll('[data-figure]');
if(hosts.length&&'IntersectionObserver' in window){
 const observer=new IntersectionObserver(entries=>{
  if(!entries.some(e=>e.isIntersecting))return;
  observer.disconnect();
  import('./figures.mjs').then(({portraits})=>portraits(hosts)).catch(()=>{}); // Keep the vector star without WebGL.
 });
 hosts.forEach(host=>observer.observe(host));
}
