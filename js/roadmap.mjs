import { icon } from './roadmap-icons.mjs';

const pad = n => String(n).padStart(2,'0');
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
const names = {done:'Achieved',now:'In progress',future:'Future goal'};

// Alternate single junctions with paired branches. Keep the same reading order
// for keyboard, map, scrubber and plain HTML.
export function layout(groups, step, height, margin) {
  const positions=[], edges=[];
  let parents=[], x=margin;
  for(const size of groups) {
    let i=0;
    while(i<size) {
      const fork=i>0 && i+1<size && i%3===1;
      const row=[];
      for(const lane of fork?[-1,1]:[0]) {
        const point={x:x+(lane===1?step*.49:0),y:height*(.455+.298*lane)};
        for(const parent of parents) edges.push([parent,positions.length]);
        row.push(positions.length);
        positions.push(point);
        i++;
      }
      parents=row;
      x+=step*(fork?1.41:1);
    }
  }
  return {positions,edges,width:positions.at(-1).x+margin};
}

function el(tag,cls,text) {
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
}

function roadmap(root) {
  const map=root.querySelector('.rm-map'), journal=root.querySelector('.rm-list');
  const mode=root.querySelector('.rm-mode'), chapters=root.querySelector('.rm-chapters');
  const viewport=root.querySelector('.rm-window'), trail=root.querySelector('.rm-trail');
  const hint=root.querySelector('#rm-hint');
  const range=root.querySelector('input'), count=root.querySelector('.rm-count');
  const story=root.querySelector('.rm-story'), object=root.querySelector('.rm-object');
  const [prev,next]=root.querySelectorAll('.rm-step button');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const buttons=[], groups=[], goals=[];
  const paths=document.createElementNS('http://www.w3.org/2000/svg','svg');
  paths.classList.add('rm-links');
  paths.setAttribute('aria-hidden','true');
  trail.append(paths);
  const before=el('div','rm-before'), after=el('div','rm-after');
  after.append(el('span','rm-future','Future goals'));
  chapters.append(before,after);
  let selected=-1, positions=[], target=null, drag, settle, suppressClick=false;
  let sky, model, visible=false, loading=false, frame=0;
  let last=0,elapsed=0;

  prev.append(icon('next'));
  next.append(icon('next'));
  for(const section of journal.querySelectorAll('section')){
    const {group:id,icon:mark}=section.dataset;
    const state=id==='done'||id==='now'?id:'future';
    const name=section.querySelector('h3').textContent.split(' / ').at(-1);
    const jump=el('button','rm-jump');
    jump.type='button';
    jump.dataset.state=state;
    jump.append(icon(mark),document.createTextNode(name));
    const items=section.querySelectorAll('li');
    const group={name,id,state,jump,start:goals.length,size:items.length};
    groups.push(group);
    if(state==='future')after.append(jump);
    else {
      jump.append(el('small','',pad(items.length)));
      before.append(jump);
    }
    jump.setAttribute('aria-label',section.querySelector('h3').textContent+', '+items.length+' goals');
    jump.onclick=()=>select(group.start,'chapter');
    for(const item of items) {
      const index=goals.length;
      const button=el('button','rm-node goal-item');
      button.type='button';
      button.dataset.state=state;
      button.tabIndex=-1;
      const name=item.querySelector('h4').textContent;
      button.setAttribute('aria-label',name+', '+names[state]);
      const badge=el('span','rm-medal goal-achievement');
      const sigil=el('span','rm-sigil');
      sigil.append(icon(item.dataset.icon));
      const emblem=el('span','rm-state');
      emblem.append(icon(state==='done'?'check':state==='now'?'pulse':'star'));
      badge.append(sigil,emblem);
      button.append(badge,el('span','rm-label',item.dataset.label));
      button.onclick=()=>select(index,'node');
      buttons.push(button);
      trail.append(button);
      goals.push({item,name,group});
    }
  }
  range.max=goals.length;

  function align(index,where) {
    clearTimeout(settle);
    const width=viewport.clientWidth;
    const left=positions[index].x-(where==='chapter'?positions[0].x:width/2);
    target=clamp(left,0,viewport.scrollWidth-width);
    viewport.scrollTo({left:target,behavior:reduced.matches||where==='instant'?'instant':'smooth'});
  }

  // Send a short pulse down just the selected branch. No unbounded
  // path animation across the scrollable SVG.
  function lightBranch(index) {
    for(const path of paths.querySelectorAll('.rm-beam'))path.remove();
    if(reduced.matches||!visible)return;
    for(const edge of paths.querySelectorAll('[data-from="'+index+'"],[data-to="'+index+'"]')){
      const beam=document.createElementNS(paths.namespaceURI,'path');
      beam.setAttribute('d',edge.getAttribute('d'));
      beam.setAttribute('pathLength','1');
      beam.classList.add('rm-beam');
      if(+edge.dataset.to===index)beam.classList.add('rm-arrival');
      paths.append(beam);
    }
  }

  function select(index,source) {
    if(index<0 || index>=goals.length)return;
    const {item,name,group}=goals[index];
    const focused=buttons.includes(document.activeElement);
    if(selected!==index) {
      selected=index;
      for(const g of groups) g.jump.setAttribute('aria-pressed',String(group===g));
      buttons.forEach((button,i)=>{
        button.tabIndex=i===index?0:-1;
        button.setAttribute('aria-pressed',String(i===index));
      });
      root.dataset.current=group.state;
      prev.disabled=index===0;
      next.disabled=index===goals.length-1;
      range.value=index+1;
      range.setAttribute('aria-valuetext',name+', '+names[group.state]);
      range.style.setProperty('--progress',index*100/(goals.length-1)+'%');
      count.textContent=pad(index+1)+' / '+goals.length;
      const status=el('p','rm-status',group.state==='future'?'Future goal / '+group.name:group.name);
      status.prepend(icon(group.state==='done'?'check':group.state==='now'?'pulse':'star'));
      const title=el('h3','',name);
      story.replaceChildren(status,title,...Array.from(item.querySelectorAll('p,a'),node=>node.cloneNode(true)));
      if(!reduced.matches && source!=='instant'){
        story.getAnimations().forEach(a=>a.cancel());
        story.animate([{opacity:.46},{opacity:1}],{duration:240,easing:'ease-out'});
      }
      object.firstElementChild.replaceChildren(icon(item.dataset.icon));
      if(source!=='instant'){
        sky?.flare();
        lightBranch(index);
      }
      if(focused)buttons[index].focus({preventScroll:true});
      requestDraw();
    }
    if(source!=='scroll' && positions.length)align(index,source);
  }

  function size() {
    if(map.hidden)return;
    // Keep the painted landscape stable when longer stories wrap below it.
    const bottom=viewport.getBoundingClientRect().bottom-root.getBoundingClientRect().top;
    root.style.setProperty("--sky-height",Math.round(bottom+310)+"px");
    const small=viewport.clientWidth<600;
    hint.textContent=small||matchMedia('(pointer: coarse)').matches?'Swipe or tap a goal':'Drag sideways or pick a goal';
    const dims=layout(groups.map(g=>g.size),small?146:190,viewport.clientHeight,small?81:104);
    positions=dims.positions;
    trail.style.width=dims.width+'px';
    buttons.forEach((button,i)=>{
      button.style.left=positions[i].x+'px';
      button.style.top=positions[i].y+'px';
    });
    const connections=dims.edges.map(([a,b])=>{
      const start=positions[a],end=positions[b];
      const path=document.createElementNS(paths.namespaceURI,'path');
      const offset=(end.x-start.x)*.55;
      path.setAttribute('d',`M${start.x} ${start.y} C${start.x+offset} ${start.y} ${end.x-offset} ${end.y} ${end.x} ${end.y}`);
      path.dataset.from=a;
      path.dataset.to=b;
      path.setAttribute('class',goals[b].group.state);
      return path;
    });
    paths.replaceChildren(...connections);
    if(selected>=0)align(selected,'instant');
    requestDraw();
  }
  function step(n){select(selected+n,'step')}
  prev.onclick=()=>step(-1);
  next.onclick=()=>step(1);
  range.oninput=()=>select(+range.value-1,'instant');
  viewport.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const keys={ArrowLeft:selected-1,ArrowRight:selected+1,Home:0,End:goals.length-1};
    if(Object.hasOwn(keys,e.key)) {
      e.preventDefault();
      select(keys[e.key],'step');
    }
  };

  // Leave touch, trackpad and vertical page scrolling native. Only mouse drags
  // and an explicit horizontal gesture should take control of this path.
  viewport.addEventListener('wheel',e=>{if(e.deltaX||e.shiftKey)target=null},{passive:true});
  viewport.onpointerdown=e=>{
    clearTimeout(settle);
    suppressClick=false;
    target=null;
    if(e.pointerType==='mouse' && e.button===0)drag={x:e.clientX,left:viewport.scrollLeft};
  };
  viewport.onpointermove=e=>{
    if(!drag||!e.buttons)return;
    if(!suppressClick && Math.abs(e.clientX-drag.x)<5)return;
    viewport.setPointerCapture(e.pointerId);
    suppressClick=true;
    viewport.scrollLeft=drag.left+drag.x-e.clientX;
  };
  viewport.onpointerup=viewport.onpointercancel=viewport.onlostpointercapture=()=>{
    if(drag&&suppressClick)onScroll();
    drag=null;
  };
  viewport.addEventListener('click',e=>{
    if(suppressClick && e.detail) e.stopPropagation();
    suppressClick=false;
  },true);
  function onScroll(){
    clearTimeout(settle);
    requestDraw();
    if(target!==null) {
      if(Math.abs(viewport.scrollLeft-target)<1)target=null;
      return;
    }
    settle=setTimeout(()=>{
      if(target!==null||map.hidden||drag)return;
      const mid=viewport.scrollLeft+viewport.clientWidth/2;
      const last=positions.length-1;
      const nearest=positions.reduce((best,p,i)=>Math.abs(p.x-mid)<Math.abs(positions[best].x-mid)?i:best,0);
      select(viewport.scrollLeft<=1?0:viewport.scrollLeft>=viewport.scrollWidth-viewport.clientWidth-1?last:nearest,'scroll');
    },115);
  }
  viewport.addEventListener("scroll",onScroll,{passive:true});

  function view(list) {
    clearTimeout(settle);
    journal.hidden=!list;
    map.hidden=list;
    mode.hidden=false;
    mode.setAttribute('aria-label',list?'Map view':'List view');
    mode.replaceChildren(icon(list?'map':'list'),document.createTextNode(list?'Map view':'List view'));
    root.toggleAttribute('data-list',list);
    size();
    sync();
  }
  mode.onclick=()=>view(journal.hidden);

  function draw(now) {
    frame=0;
    if(!visible||document.hidden||map.hidden)return;
    if(!reduced.matches && last && now-last<32) {requestDraw();return}
    const dt=reduced.matches||!last?0:Math.min(.075,(now-last)*.001);
    last=now;
    elapsed+=dt;
    const distance=Math.max(1,viewport.scrollWidth-viewport.clientWidth);
    const progress=reduced.matches?0:clamp(viewport.scrollLeft/distance,0,1);
    sky?.draw(elapsed,dt,progress,reduced.matches);
    if(model){
      model.choose(goals[selected].item.dataset.model);
      model.draw(elapsed,dt,reduced.matches);
    }
    if(!reduced.matches && (sky||model))requestDraw();
  }
  function requestDraw() {
    if(!frame && visible && !document.hidden && !map.hidden)frame=requestAnimationFrame(draw);
  }
  async function start() {
    loading=true;
    const landscape=import('./roadmap-sky.mjs').then(({landscape})=>{
      sky=landscape(root);
      requestDraw();
    });
    const collectible=import('./roadmap-model.mjs').then(({collectible})=>{
      model=collectible(object,requestDraw);
      requestDraw();
    });
    for(const result of await Promise.allSettled([landscape,collectible])) {
      if(result.status==='rejected')console.warn('Roadmap decoration unavailable',result.reason);
    }
  }
  function sync() {
    const active=visible&&!document.hidden&&!map.hidden;
    if(active&&!loading)start();
    root.toggleAttribute('data-moving',active&&!reduced.matches);
    last=0;
    if(active)requestDraw();
    else {cancelAnimationFrame(frame);frame=0}
  }
  select(0,'instant');
  view(false);
  if('ResizeObserver' in window)new ResizeObserver(size).observe(viewport);
  else window.addEventListener('resize',size);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  if('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(root);
  } else {visible=true;sync()}
}
if(typeof document!=='undefined'){
  const root=document.querySelector('#goals');
  if(root)roadmap(root);
}