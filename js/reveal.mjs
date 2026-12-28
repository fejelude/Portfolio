// Only the owner of the current load may dismiss its veil.
const pending=new WeakMap();
export function loading(host,message='Loading a little something ♡'){
 pending.get(host)?.cancel();
 const node=document.createElement('div'),label=document.createElement('span');
 node.className='fj-loading';
 node.setAttribute('role','status');
 label.textContent=message;
 node.append(label);host.append(node);
 const cancel=()=>{node.remove();if(pending.get(host)===task)pending.delete(host)};
 const task={
  node,cancel,
  ready(){
   if(pending.get(host)!==task)return;
   if(!node.animate||matchMedia('(prefers-reduced-motion: reduce)').matches){cancel();return}
   node.style.pointerEvents='none';
   node.animate([{opacity:1},{opacity:0}],{duration:245,easing:'ease-out',fill:'forwards'}).finished.then(cancel,cancel);
  },
  fail(retry=()=>location.reload()){
   if(pending.get(host)!==task)return;
   label.textContent='That didn’t load :(';
   node.classList.add('fj-retry');
   const button=document.createElement('button');
   button.textContent='Try again';button.type='button';
   button.addEventListener('click',e=>{e.stopPropagation();cancel();retry()},{once:true});
   node.append(button);
  }
 };
 pending.set(host,task);
 return task;
}
