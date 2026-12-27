import './sofra-feature.mjs';

export function conversation(server,role){
  const channels={Builder:'builds',Scripter:'scripting',Artist:'art'};
  if(!Object.hasOwn(channels,role)){
    return ['welcome','Hey, welcome to '+server+'! Grab a role so we know what you like working on :3'];
  }
  const channel=channels[role];
  const tip=role==='Builder'?'Show us your latest build':role==='Scripter'?'Tell us what you’re coding':'Drop a WIP';
  return [channel,'You’re all set! I gave you the '+role+' role in '+server+'. '+tip+' in #'+channel+' :)'];
}
function mount(){
  const $=name=>document.getElementById('sf-'+name);
  const group=document.querySelector('.sf-servers'),servers=[...group.children];
  const actions=$('actions'),reply=$('reply');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const roles=new Map();
  let active=servers[0];
  function render(focus=false){
    for(const button of servers)button.setAttribute('aria-pressed',String(button===active));
    const role=roles.get(active),[channel,message]=conversation(active.textContent,role);
    $('channel').textContent=channel;reply.textContent=message;
    if(!reduced.matches)reply.animate?.([{opacity:.2,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:260});
    actions.replaceChildren();
    for(const name of role?['Change role']:['Builder','Scripter','Artist']){
      const button=document.createElement('button');button.type='button';button.textContent=name;
      button.addEventListener('click',()=>{
        if(role)roles.delete(active);else roles.set(active,name);
        render(true);
      });
      actions.append(button);
    }
    if(focus)actions.firstElementChild.focus({preventScroll:true});
  }
  for(const button of servers)button.addEventListener('click',()=>{active=button;render();});
  group.hidden=actions.hidden=false;render();
  const copy=$('copy');
  if(navigator.clipboard?.writeText){
    copy.hidden=false;
    let timer;
    copy.addEventListener('click',async()=>{
      try{
        await navigator.clipboard.writeText('Sofra#0986');
        $('feedback').textContent='Copied!';
      }catch{$('feedback').textContent='Select the name to copy';}
      clearTimeout(timer);timer=setTimeout(()=>{$('feedback').textContent='';},2600);
    });
  }
}
if(typeof document!=='undefined')mount();
