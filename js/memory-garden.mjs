// The scenery and each blossom cluster are rasterized once per viewport size.
// The authored branch contours are the anchors for the blossom clusters.
const branches = [
  [[0,1,13],[.04,.88,11],[.015,.70,9],[.09,.56,7],[.18,.42,5],[.29,.34,3],[.37,.235,1]],
  [[.03,.78,8],[.19,.67,6],[.37,.63,4],[.55,.51,2],[.63,.46,1]],
  [[.08,.59,6],[-.02,.48,4],[-.10,.35,2],[-.13,.27,1]],
  [[.095,.55,6],[.25,.49,5],[.42,.43,3],[.61,.37,2],[.77,.27,1]],
  [[.17,.43,5],[.12,.34,4],[.12,.24,3],[.22,.15,1]],
  [[.26,.36,4],[.41,.32,3],[.48,.22,2],[.59,.17,1]],
  [[.34,.64,3],[.43,.55,2],[.42,.49,1]],
  [[.50,.39,3],[.63,.42,2],[.72,.39,1]],
];
const crowns = [
  [-.13,.29,.20,.095],[-.06,.41,.19,.075],[.10,.25,.23,.14],[.24,.16,.25,.082],
  [.35,.255,.235,.095],[.49,.18,.225,.09],[.64,.255,.23,.077],[.72,.34,.195,.075],
  [.53,.395,.19,.072],[.36,.40,.20,.08],[.12,.47,.19,.078],[.42,.54,.19,.065],
  [.61,.475,.20,.06],[.43,.625,.21,.058]
];
const pinks = ['#ad789d','#c48bb0','#dda2bf','#efb5cf','#f6c7d9','#ffdeeb','#fff0ec'];
const petals=['bloom','petal'],heart='heart',rose='rose',sparkle='spark';
const inks = {o:'#ad527b',p:'#dd83aa',h:'#fff2ee',c:'#f4c383',g:'#82a18b'};

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed / 4294967296;
  };
}

function rect(ctx,x,y,w,h,color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x),Math.round(y),w,h);
}

function bloom(ctx,pattern,x,y,colors,scale=1){
 ctx.save();ctx.translate(x+4*scale,y+4*scale);ctx.scale(scale,scale);
 const dot=(a,b,w,h,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(a,b,w,h,r,0,Math.PI*2);ctx.fill()};
 if(pattern===heart){
  ctx.beginPath();ctx.moveTo(0,3);ctx.bezierCurveTo(-9,-3,-1,-5,0,-2);ctx.bezierCurveTo(1,-5,9,-3,0,3);ctx.fillStyle=colors.p;ctx.fill();
 }else if(pattern===sparkle){
  dot(0,0,.51,3.1,0,colors.h);dot(0,0,2.9,.57,0,colors.h);
 }else if(pattern==='petal')dot(0,0,1.7,3.5,-.67,colors.p);
 else{
  for(let j=0;j<5;j++){
   const a=j*Math.PI*.4;
   dot(Math.sin(a)*1.98,-Math.cos(a)*1.98,1.48,1.97,a,colors.p);
   dot(Math.sin(a)*2.31,-Math.cos(a)*2.31,.77,1.14,a,colors.h);
  }
  dot(0,0,1.09,1.09,0,pattern===rose?colors.o:colors.c);
 }
 ctx.restore();
}
function silhouette(ctx,points,shade,shift=0,thin=1) {
  for(let j=1;j<points.length;j++){
    const [ax,ay,aw]=points[j-1], [bx,by,bw]=points[j];
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(bx-ax),Math.abs(by-ay))));
    for(let s=0;s<=steps;s++){
      const t=s/steps;
      const radius=Math.max(1,Math.round((aw+(bw-aw)*t)*thin));
      rect(ctx,ax+(bx-ax)*t-radius/2+shift,ay+(by-ay)*t, radius,Math.max(1,Math.round(radius*.72)),shade);
    }
  }
}

function blossomMass(ctx,x,y,rx,ry,random,distant=false) {
  const lobes=[[-.65,.11,.45,.53],[-.34,-.25,.48,.61],[.03,-.37,.57,.56],[.39,-.13,.55,.68],[.66,.15,.36,.53],[.09,.34,.74,.48]];
  for(let j=0;j<lobes.length;j++){
    const [ox,oy,sx,sy]=lobes[j];
    const a=rx*sx,b=ry*sy,lx=x+rx*ox,ly=y+ry*oy;
    for(let yy=-Math.ceil(b);yy<=b;yy++){
      const band=yy/b;
      const span=a*Math.sqrt(Math.max(0,1-band**2))*(.86+random()*.23);
      const shade=band+(random()-.5)*.18;
      const tone=distant?(shade<.24?'#e5c5dc':'#dec0d8'):pinks[shade<-.49?5:shade<-.03?4:shade<.44?3:j%3===0?1:2];
      rect(ctx,lx-span,ly+yy,Math.ceil(span*2),1,tone);
    }
    const count=Math.round(a*b*(distant?.06:.23));
    for(let i=0;i<count;i++){
      const angle=random()*Math.PI*2,r=Math.sqrt(random())*.88;
      const xx=lx+Math.cos(angle)*a*r,yy=ly+Math.sin(angle)*b*r;
      const tone=distant?'#f0d4e3':pinks[Math.min(6,Math.floor(random()*3)+(yy<ly?4:2))];
      const scale=1+Math.floor(random()*3);
      rect(ctx,xx,yy,scale,1+Math.round(random()),tone);
      if(!distant&&i%5===0)rect(ctx,xx+1,yy-1,1,1,tone);
    }
  }
}

function drawTree(ctx, origin, top, height, reach, side, seed, variant, cache) {
  const random=seeded(seed);
  const widthScale=Math.max(0.6,Math.min(1.25,height/240));
  const project=(x,y)=>[origin+side*x*reach,top+y*height];
  const limbs=branches.map((branch,index)=>branch.map(([x,y,r])=>[
    ...project(x+(index?variant*y*.13:0),y+(index?variant*x*.11:0)),r*widthScale
  ]));
  const tree={limbs,side,clusters:[],highlights:[],phase:side===1?.4:2.7};
  for(const [x,y,rx,ry] of [...crowns].sort((a,b)=>b[1]-a[1])){
    const wobble=(random()-.5)*.08;
    const [cx,cy]=project(x+variant*y*.15+wobble,y+variant*x*.12);
    const a=reach*rx*(.9+random()*.23),b=height*ry;
    // Integer translation preserves the exact authored pixel clusters and RNG.
    const left=Math.floor(cx-a*1.5)-3,top=Math.floor(cy-b*1.5)-3;
    const tile=cache.make(Math.ceil(a*3)+8,Math.ceil(b*3)+8),tc=tile.getContext('2d');
    tc.translate(-left,-top);
    blossomMass(tc,cx,cy,a,b,random);
    tree.clusters.push({tile,left,top,cx,cy,phase:tree.phase+x*7+y*3,flex:Math.min(2.2,.6+(1-y)*1.8)});
  }
  for(const [x,y] of [[.57,.21],[.20,.198],[.70,.32],[.52,.47],[.33,.40]]){
    const [xx,yy]=project(x+variant*y*.13,y+variant*x*.10);
    tree.highlights.push({x:xx,y:yy,phase:tree.phase+x*7+y*3});
  }
  // Crop limb cache to the visible part of the tree; redraw only on a stepped
  // branch pose change. Crown stamps never need to be rasterized again.
  const points=limbs.flat(),pad=12;
  const cropLeft=Math.max(0,Math.floor(Math.min(...points.map(p=>p[0]))-pad));
  const cropTop=Math.max(0,Math.floor(Math.min(...points.map(p=>p[1]))-pad));
  const cropRight=Math.min(cache.base.width,Math.ceil(Math.max(...points.map(p=>p[0]))+pad));
  const cropBottom=Math.min(cache.base.height,Math.ceil(Math.max(...points.map(p=>p[1]))+pad));
  tree.limbTile=cache.make(Math.max(1,cropRight-cropLeft),Math.max(1,cropBottom-cropTop));
  tree.limbLeft=cropLeft;tree.limbTop=cropTop;tree.limbKey='';
  cache.trees.push(tree);

}

function paintGrove(ctx,w,h,portrait,cache) {
  const random=seeded(609);
  const shore=h*(portrait?.87:.81);
  for(let i=0;i<11;i++){
    const x=(i+.35)*w/11, y=shore-h*(.11+random()*.12);
    const spread=w*(.038+random()*.022);
    silhouette(ctx,[[x,shore+12,3],[x-2,y,1]],'#e0bed2');
    blossomMass(ctx,x,y,spread,h*(.042+random()*.035),random,true);
  }
  for(let x=0;x<w;x++){
    const step=Math.sin(x*.075)*2+Math.sin(x*.019)*4;
    rect(ctx,x,shore+step,1,Math.ceil(h-shore-step),'#f6dadd');
    rect(ctx,x,shore+h*.08+step,1,Math.ceil(h*.18),'#fbe5df');
  }
  for(let i=0;i<135;i++){
    const x=random()*w, y=shore+random()*(h-shore);
    const color=['#e6bccb','#f1cad7','#fff2e7','#d9bdd8'][i%4];
    rect(ctx,x,y,1+Math.floor(random()*3),1,color);
  }
  // Small tufts and fallen blossoms tie the wide trunks into the meadow.
  for(let i=0;i<42;i++){
    const x=(i%2===0?.07+random()*.15:.79+random()*.16)*w;
    const y=h*(.92+random()*.079);
    rect(ctx,x,y,1,2+i%3,'#b8ad9b');
    if(i%4===0)rect(ctx,x+1,y+2,2,1,'#dbadc4');
  }
  if(portrait){
    drawTree(ctx,3,-h*.10,h*.85,w*.63,1,770,-.55,cache);
    drawTree(ctx,w-2,-h*.21,h*.94,w*.55,-1,557,.64,cache);
    return;
  }
  const reach=Math.min(w*.33,h*.51);
  drawTree(ctx,w*.064,-h*.065,h*1.06,reach,1,770,-.55,cache);
  drawTree(ctx,w*.936,-h*.17,h*1.16,reach*.94,-1,557,.64,cache);
}

function paintLivingGrove(ctx,cache,t,wind,still=false){
  ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
  ctx.drawImage(cache.base,0,0);
  for(const tree of cache.trees){
    const sway=(phase,flex)=>still?0:Math.round((sin(t*.8+phase)*.65+wind*.65)*flex);
    const offsets=tree.limbs.map((_,j)=>[sway(tree.phase+j*.77,2.1),still?0:Math.round(sin(t*.62+tree.phase+j)*.7)]);
    const key=offsets.map(p=>p.join(',')).join(';');
    if(tree.limbKey!==key){
      tree.limbKey=key;
      const lc=tree.limbTile.getContext('2d');
      lc.clearRect(0,0,tree.limbTile.width,tree.limbTile.height);
      lc.save();lc.translate(-tree.limbLeft,-tree.limbTop);
      const limbs=tree.limbs.map((limb,j)=>limb.map(([x,y,r],i)=>{
        // The first point stays anchored; most movement is at the thin tips.
        const f=i/(limb.length-1),bend=j===0?f*f*.7:f*f;
        return [x+offsets[j][0]*bend,y+offsets[j][1]*bend,r];
      }));
      limbs.forEach(limb=>silhouette(lc,limb,'#89637f'));
      limbs.forEach(limb=>silhouette(lc,limb,'#ab7d93',tree.side*1.1,.64));
      silhouette(lc,limbs[0],'#ce9fa9',-tree.side*1.5,.24);
      lc.restore();
    }
    ctx.drawImage(tree.limbTile,tree.limbLeft,tree.limbTop);
    for(const b of tree.clusters){
      const dx=sway(b.phase,b.flex),dy=still?0:Math.round(sin(t*.7+b.phase)*.65);
      ctx.drawImage(b.tile,b.left+dx,b.top+dy);
    }
    for(const b of tree.highlights){
      const dx=sway(b.phase,1.5);
      bloom(ctx,petals[0],b.x+dx,b.y,{h:'#fff4ec',p:'#efb4ce',c:'#d995ad'});
      if(!still&&sin(t*.95+b.phase)>.97)rect(ctx,b.x+dx+2,b.y+1,2,1,'#fff9f1');
    }
  }
}
const sin=Math.sin;

function paintDetails(doc) {
  const emblem=doc.getElementById('blossom').getContext('2d');
  const garden=doc.getElementById('garden').getContext('2d');
  if(emblem){
    emblem.canvas.width=emblem.canvas.height=128;emblem.scale(4,4);
    bloom(emblem,petals[0],6,6,inks,2.5);
    bloom(emblem,sparkle,2,7,{h:'#bb90c2'});
    bloom(emblem,sparkle,25,22,{h:'#cb9dbf'});
    doc.getElementById('blossom').parentElement?.setAttribute('data-garden-painted','');
  }
  if(garden){
    garden.canvas.width=640;garden.canvas.height=96;garden.scale(4,4);
    rect(garden,0,23,160,1,'#e0bbcc');
    const heights=[4,10,7,2,10,4,8,5,11,6,3];
    heights.forEach((y,i)=>{
      const x=9+i*14;
      rect(garden,x,y+5,1,18-y,'#789b83');
      rect(garden,x-2,19,3,1,'#a2b196');
      rect(garden,x+1,16,3,1,'#8eac90');
      bloom(garden,i%3===0?rose:petals[0],x-3,y,
        i%3===1?{...inks,o:'#af89bb',p:'#d9bfdc'}:inks);
    });
  }
}

export function mountMemoryGarden(doc=document,win=window) {
  const grove=doc.getElementById('grove'),layer=doc.getElementById('petals');
  if(!grove||!layer)return;
  const ctx=grove.getContext('2d'),motion=win.matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion=motion.matches;
  const life=new win.AbortController(),{signal}=life;
  const random=seeded(271);
  let frame=0,lastWidth=0,lastHeight=0,suspended=false,cache=null;
  let previous=0,t=0,acc=0,gust=0,beat='',released=false,waved=false,interacting=false,dirty=true;
  let story=null,bursts=[],manualPaused=false;
  const motionButton=doc.getElementById('garden-motion'),motionOrnament=doc.getElementById('motion-ornament');
  const make=(w,h)=>{const a=doc.createElement('canvas');a.width=w;a.height=h;return a;};
  // Cache curved petals at a higher resolution than their CSS size.
  const kinds=[petals[0],petals[1],heart,rose,sparkle];
  const images=kinds.map(pattern=>{
    const stamp=doc.createElement('canvas');
    stamp.width=stamp.height=45;
    const tile=stamp.getContext('2d');
    if(!tile)return '';
    bloom(tile,pattern,0,0,inks,5);
    return stamp.toDataURL();
  });
  const fragments=doc.createDocumentFragment();
  for(let i=0;i<24;i++){
    const fleck=doc.createElement('i');
    const kind=i<17?i%2:i<19?2:i<21?3:4;
    const rising=kind===2||kind===3;
    fleck.className='garden-fleck';
    if(rising)fleck.classList.add('garden-fleck--rise');
    if(kind===4)fleck.classList.add('garden-fleck--glint');
    fleck.style.backgroundImage=images[kind]?`url(${images[kind]})`:'none';
    fleck.style.left=`${(i%2?54:5)+random()*41}%`;
    fleck.style.setProperty('--size',`${(kind===3?12:8)+Math.round(random()*6)}px`);
    fleck.style.setProperty('--drift',`${(18+random()*42)*(i%3===0?-1:1)}px`);
    fleck.style.setProperty('--duration',`${(rising?25:17)+random()*17}s`);
    fleck.style.setProperty('--delay',`${-random()*35}s`);
    if(kind===4)fleck.style.top=`${12+random()*70}%`;
    fragments.append(fleck);
  }
  layer.append(fragments);


  function resize(){
    dirty=false;
    const width=Math.max(1,grove.clientWidth),height=Math.max(1,grove.clientHeight);
    if(!ctx||(width===lastWidth&&height===lastHeight))return false;
    lastWidth=width;lastHeight=height;
    const cell=Math.max(1.35,Math.sqrt(width*height/540000));
    grove.width=Math.ceil(width/cell);grove.height=Math.ceil(height/cell);
    const base=make(grove.width,grove.height);
    cache={base,make,trees:[]};
    paintGrove(base.getContext('2d'),grove.width,grove.height,width<=640&&height>width,cache);
    bursts=[];return true;
  }
  function burst(kind,n=4){
    if(!cache)return;
    gust=Math.min(1.6,gust+.7);
    for(let i=0;i<n&&bursts.length<12;i++){
      const tree=cache.trees[i%2],b=tree.clusters[Math.floor(random()*tree.clusters.length)];
      bursts.push({x:b.cx,y:b.cy,age:0,life:3+random()*3,dx:random()*7-3,dy:3+random()*5,phase:random()*6,kind});
    }
  }
  function render(dt,still=false){
    if(story){
      let next;
      try{next=story.draw(dt,still);}
      catch(error){console.warn('Memory emblem unavailable',error);restoreEmblem();}
      if(story&&!still){
        if(next&&next!==beat){beat=next;if(next!=='intro')burst(next==='kitten'?2:next==='rose'?3:0,3);}
        const elapsed=story.elapsed();
        if(!released&&elapsed>=4.6&&elapsed<16){released=true;burst(0,5);}
        if(!waved&&elapsed>=8.8&&elapsed<16){waved=true;burst(0,4);}
        const reacting=story.reaction()>0;
        if(reacting&&!interacting)burst(beat==='kitten'?2:beat==='rose'?3:0,3);
        interacting=reacting;
      }
    }
    if(!cache||!ctx)return;
    gust=Math.max(0,gust-dt*.32);
    const wind=still?0:sin(t*.26)*.65+sin(t*.73+.8)*.3+gust;
    paintLivingGrove(ctx,cache,t,wind,still);
    if(still){layer.style.transform='';return;}
    layer.style.transform='translateX('+Math.round(wind*2)+'px)';
    for(const p of bursts){
      p.age+=dt;
      p.x+=(p.dx+wind*2)*dt;p.y+=(p.kind===2?-p.dy:p.dy)*dt;
      if(p.age>=p.life)continue;
      ctx.globalAlpha=Math.min(.7,p.age*2,(p.life-p.age)*.45);
      bloom(ctx,p.kind===2?heart:p.kind===3?rose:petals[1],p.x+sin(p.age*2+p.phase)*2,p.y,inks);
    }
    ctx.globalAlpha=1;bursts=bursts.filter(p=>p.age<p.life);
  }
  function paused(){return doc.hidden||suspended||reduceMotion||manualPaused;}
  function updateMotionButton(){
    if(!motionButton)return;
    motionButton.setAttribute('aria-pressed',String(manualPaused||reduceMotion));
    motionButton.disabled=reduceMotion;
    motionButton.title=reduceMotion?'Decorative motion is reduced by your system preference':manualPaused?'Resume decorative motion':'Pause decorative motion';
  }
  function tick(now){
    frame=0;if(paused())return;
    const delta=previous?Math.min(.25,(now-previous)/1000):0;previous=now;acc+=delta;
    const resized=dirty&&resize();
    // Cap expensive drawing at about 15 fps while maintaining elapsed time.
    if(acc>=1/15||resized){t+=acc;render(acc);acc=0;}
    frame=win.requestAnimationFrame(tick);
  }
  function sync(){
    doc.documentElement.toggleAttribute('data-garden-paused',paused());
    story?.setPaused(paused());updateMotionButton();
    if(paused()){
      if(frame)win.cancelAnimationFrame(frame);frame=0;previous=0;acc=0;
      if(!doc.hidden&&!suspended){
        if(reduceMotion){resize();render(0,true);}
        else if(dirty&&resize())render(0,false);
      }
    }else if(!frame){previous=0;frame=win.requestAnimationFrame(tick);}
  }
  function onResize(){
    dirty=true;
    if(doc.hidden||suspended)return;
    if(reduceMotion||manualPaused){if(resize())render(0,reduceMotion);}
    else sync();
  }
  doc.addEventListener('visibilitychange',sync,{signal});
  // Consume the preference in the change handler. Polling MediaQueryList
  // from the draw loop can race the notification and leave controls stale.
  motion.addEventListener('change',()=>{reduceMotion=motion.matches;sync();},{signal});
  win.addEventListener('resize',onResize,{passive:true,signal});
  win.visualViewport?.addEventListener('resize',onResize,{passive:true,signal});
  win.addEventListener('pagehide',event=>{
    suspended=true;sync();
    if(!event.persisted){story?.destroy();life.abort();}
  },{signal});
  win.addEventListener('pageshow',()=>{suspended=false;sync();},{signal});
  function restoreEmblem(){
    story?.destroy();story=null;
    const canvas=doc.getElementById('blossom'),host=canvas.parentElement;
    canvas.width=32;canvas.height=32;host.classList.remove('is-story');
    delete host.dataset.memoryScene;delete host.dataset.memoryPhase;delete host.dataset.memoryReacting;
    paintDetails(doc);
  }
  if(motionButton){
    // Visual-only toggle must not trigger the document's audio-unlock gestures.
    for(const type of ['pointerup','touchend','keydown'])motionButton.addEventListener(type,e=>e.stopPropagation(),{signal});
    motionButton.addEventListener('click',e=>{e.stopPropagation();if(reduceMotion)return;manualPaused=!manualPaused;sync();},{signal});
    if(motionOrnament)motionOrnament.hidden=true;
    motionButton.hidden=false;updateMotionButton();
  }
  paintDetails(doc);
  resize();render(0,reduceMotion);sync();
  // A failed story module must not prevent the original archive/audio module
  // from running. The original crest remains visible until the story is ready.
  import('./memory-story.mjs').then(({mountMemoryStory})=>{
    if(signal.aborted)return;
    try{
      story=mountMemoryStory(doc,win);
      story?.setPaused(paused());
      if(story&&!doc.hidden&&!suspended)render(0,reduceMotion);
    }catch(error){console.warn('Memory emblem unavailable',error);restoreEmblem();}
  }).catch(error=>console.warn('Memory story module unavailable',error));
}
