// One piece of artwork is decoded at a time per view. Keep the previous
// frame in place until the new one can cover it, even when scrubbing quickly.
function gallery(root, motion, burst) {
  const slides = [...root.querySelectorAll('.ryf-film a')];
  const screen = root.querySelector('.ryf-screen');
  const caption = root.querySelector('.ryf-title');
  const arrows = root.querySelector('.ryf-arrows');
  const modal = root.querySelector('.ryf-viewer');
  const enlarged = modal.querySelector('.ryf-view-frame');
  const bar = modal.querySelector('.ryf-toolbar');
  const [prev, next, close] = bar.querySelectorAll('button');
  const title = bar.querySelector('span');
  const pending = new WeakMap();
  const colors = [
    ['#60ffe0','#ff4266'], ['#ffe863','#ffaa50'], ['#62efff','#7760ff'],
    ['#77dfff','#ff82d6'], ['#ffbc71','#725dff']
  ];
  const smallSizes = screen.querySelector('img').sizes;
  let selected = 0;
  let single = false;

  function swap(slot, link, direction) {
    const img = new Image();
    const large = slot === enlarged;
    const full = link.href;
    pending.set(slot, img);
    slot.setAttribute('aria-busy', 'true');
    img.decoding = 'async';
    img.alt = [link.getAttribute('aria-label'),link.dataset.alt || link.querySelector('img')?.alt].filter(Boolean).join(' ');
    if (!large) {
      img.width = 1920;
      img.height = 1080;
      img.sizes = smallSizes;
      img.srcset = full.replace('-1920.webp','-960.webp') + ' 960w, ' + full + ' 1920w';
    }
    img.src = full;
    img.decode().then(() => {
      if (pending.get(slot) !== img) return;
      slot.removeAttribute('aria-busy');
      const old = slot.querySelector('img');
      for (const layer of slot.querySelectorAll('img')) {
        for (const anim of layer.getAnimations?.() || []) anim.cancel();
        if (layer !== old) layer.remove();
        else layer.style.zIndex = '';
      }
      slot.querySelector('.ryf-retry')?.remove();
      slot.prepend(img);
      if (!old || !direction || motion.matches || !img.animate) {
        old?.remove();
        return;
      }
      // Fast diagonal shutter. Only keep one outgoing layer during rapid input.
      const from = direction > 0 ? '100% 0, 125% 0, 100% 100%, 100% 100%' : '0 0, 0 0, -25% 100%, 0 100%';
      img.style.zIndex = '1';
      const wipe = img.animate([
        {clipPath:'polygon(' + from + ')', transform:'scale(1.08)'},
        {clipPath:'polygon(0 0, 100% 0, 100% 100%, 0 100%)',transform:'scale(1)'}
      ], {duration:380,easing:'cubic-bezier(.18,.74,.18,1)'});
      wipe.onfinish = () => {old.remove(); img.style.zIndex = ''};
    }).catch(() => {
      if (pending.get(slot) !== img) return;
      slot.removeAttribute('aria-busy');
      const retry = document.createElement(large ? 'button' : 'span');
      retry.className = 'ryf-retry';
      retry.textContent = 'Couldn’t load this one. Try again';
      retry.onclick = e => {
        e.preventDefault();
        e.stopPropagation();
        retry.remove();
        swap(slot,link,0);
      };
      for (const layer of slot.querySelectorAll('img,.ryf-retry')) layer.remove();
      slot.prepend(retry);
    });
  }

  function choose(i,direction = Math.sign(i-selected)) {
    const prior = selected;
    selected = (i+slides.length)%slides.length;
    const link = slides[selected];
    const number = String(selected+1).padStart(2,'0')+' / '+String(slides.length).padStart(2,'0');
    if (prior !== selected) {
      slides[prior].removeAttribute('aria-current');
      link.setAttribute('aria-current','true');
      root.style.setProperty('--nitro',colors[selected][0]);
      root.style.setProperty('--heat',colors[selected][1]);
      caption.querySelector('span').textContent = number;
      caption.querySelector('p').textContent = link.dataset.caption;
      screen.href = link.href;
      swap(screen,link,modal.open ? 0 : direction);
      if (!modal.open) burst();
    }
    if (modal.open) {
      title.textContent = number + ' · ' + link.getAttribute('aria-label');
      swap(enlarged,link,direction);
    }
  }

  function open(e,extra) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !modal.showModal) return;
    if (e.currentTarget === screen && screen.querySelector(".ryf-retry")) {
      e.preventDefault();
      screen.querySelector(".ryf-retry").click();
      return;
    }
    e.preventDefault();
    single = !!extra;
    prev.hidden = next.hidden = single;
    modal.showModal();
    if (extra) {
      title.textContent = extra.dataset.ryfExtra;
      swap(enlarged,extra,0);
    } else choose(selected,0);
  }

  function swipe(area) {
    let start, moved;
    area.addEventListener('pointerdown', e => {
      moved = false;
      if (e.isPrimary && e.button === 0) start = {x:e.clientX, y:e.clientY, id:e.pointerId};
      else start = null;
    });
    area.addEventListener('pointercancel',()=>{start=null});
    area.addEventListener('pointerup', e => {
      if (!start || e.pointerId !== start.id || (area === enlarged && single)) return;
      const dx = e.clientX-start.x, dy = e.clientY-start.y;
      start = null;
      if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy)*1.4) return;
      moved = true;
      const dir = dx < 0 ? 1 : -1;
      choose(selected+dir,dir);
    });
    area.addEventListener('click',e=>{
      if (moved && e.detail) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      moved = false;
    },true);
    area.addEventListener('dragstart', e=>e.preventDefault());
  }

  arrows.hidden = false;
  for (const [i,link] of slides.entries()) {
    link.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      choose(i);
    };
  }
  arrows.firstElementChild.onclick = prev.onclick = () => choose(selected-1,-1);
  arrows.lastElementChild.onclick = next.onclick = () => choose(selected+1,1);
  swipe(screen);
  swipe(enlarged);
  screen.onclick = e => open(e);
  for (const extra of root.querySelectorAll('[data-ryf-extra]'))extra.onclick = e => open(e,extra);
  close.onclick = () => modal.close();
  modal.onclick = e => {
    if (e.target === modal || e.target === enlarged) modal.close();
  };
  modal.onclose = () => {
    if (modal.open) return;
    pending.delete(enlarged);
    enlarged.replaceChildren();
  };
  for(const host of [modal,root.querySelector('.ryf-gallery')]){
    host.addEventListener('keydown',e=>{
      if ((host === modal && single) || e.altKey || e.ctrlKey || e.metaKey) return;
      const move = {ArrowRight:selected+1,ArrowLeft:selected-1,Home:0,End:slides.length-1};
      if(!Object.hasOwn(move,e.key))return;
      e.preventDefault();
      e.stopPropagation();
      choose(move[e.key]);
      if(slides.includes(e.target))slides[selected].focus({preventScroll:true});
    });
  }
}

// A standing start. Score from the rendered green frame to the first
// press, so holding a button or releasing a finger late gives no advantage.
function startingLights(root,burst) {
  const panel = root.querySelector('.ryf-start');
  const gas = panel.querySelector('button');
  const lamps = [...panel.querySelectorAll('i')];
  const heading = panel.querySelector('h4');
  const message = panel.querySelector('p');
  const label = gas.querySelector('span');
  const key = 'feje.race.start.best';
  let timer, frame, start, best = 0;
  try {best = Number(localStorage.getItem(key)) || 0} catch {}
  const bestText = () => best ? ' Best here: '+best+' ms.' : '';
  function state(name,title,copy,action) {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    panel.dataset.state = name;
    heading.textContent = title;
    message.textContent = copy;
    label.textContent = action;
    if(name==='idle' || name==='early' || name==='ready')for(const l of lamps)l.classList.remove('on');
  }
  function idle() {
    state('idle','How fast are your reflexes?','Start the countdown, then hit the gas as soon as the lights go green.'+bestText(),'Try a race start');
  }
  function cancel(){
    if(['ready','go'].includes(panel.dataset.state))idle();
  }
  function countdown(i) {
    lamps[i].classList.add('on');
    if (i < lamps.length-1) {
      timer = setTimeout(()=>countdown(i+1),360);
      return;
    }
    timer = setTimeout(()=>{
      frame = requestAnimationFrame(()=>{
        if(document.hidden)return idle();
        state('go','GO!','Hit the gas!','Hit the gas!');
        start = performance.now();
        timer = setTimeout(()=>state('idle','Still there?','I think everyone else went home.','Try again'),4500);
      });
    },580+Math.random()*1950);
  }
  function press() {
    if (panel.dataset.state==='ready'){
      state('early','False start!','I said green, not red hehe.','Try again');
    } else if (panel.dataset.state==='go') {
      const score = Math.max(1,Math.round(performance.now()-start));
      const record = !best || score<best;
      if(record){
        best = score;
        try {localStorage.setItem(key,String(best))} catch {}
      }
      const comment = score<180 ? 'Okay how did you do that?' : score<300 ? 'I’m keeping an eye on you at the start.' : score<550 ? 'You’re off!' : 'You gave me a head start. Thanks :)';
      state('result',score+' ms'+(record?' · Personal best!':''),comment+bestText(),'Race again');
      burst(1.4);
    } else {
      state('ready','Wait for green…','Don’t jump the start.','Hit the gas!');
      countdown(0);
    }
  }
  let pressed = false;
  gas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    pressed = ['ready','go'].includes(panel.dataset.state);
    if(pressed)press();
  });
  gas.addEventListener('pointercancel',()=>{pressed=false});
  gas.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      if(!e.repeat)press();
    }
  });
  gas.addEventListener('click',e=>{
    if(!pressed || !e.detail)press();
    pressed=false;
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
  window.addEventListener('pagehide',cancel);
  window.addEventListener('blur',cancel);
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)cancel();
  }).observe(gas);
  idle();
  panel.hidden = false;
}

// The roadway wraps around the edges of the feature. Paint only while visible.
function slipstream(root,motion) {
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const lines = Array.from({length:62},(_,i)=>({
    phase:Math.random(),lane:(Math.random()-.5)*.82,
    speed:.14+Math.random()*.33,span:.025+Math.random()**3*.115,
    ink:i%4, width:i%7===0?2:1
  }));
  let visible=false, raf=0, last=0, impulse=0, t=0, lean=0, aim=0;
  let w=0,h=0,colors=[];
  function palette(){
    const styles=getComputedStyle(root);
    colors=[styles.getPropertyValue('--nitro'),styles.getPropertyValue('--heat'),'#ebd7ff','#bdb3ff'];
  }
  function size() {
    w=canvas.clientWidth;
    h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(1.5,devicePixelRatio,Math.sqrt(1100000/(w*h)));
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  function draw(now){
    if(now-last<32){raf=requestAnimationFrame(draw);return}
    const dt=Math.min(.06,(now-last)/1000);
    last=now;
    impulse*=Math.exp(-3.2*dt);
    lean+=(aim-lean)*(1-Math.exp(-5*dt));
    t+=dt*(1+impulse*8);
    ctx.clearRect(0,0,w,h);
    const cx=w*(.57+lean*.045), cy=h*(.53+lean*.032);
    for(const [i,line] of lines.entries()){
      const p=(line.phase+t*line.speed)%1;
      const side=i%2===0?1:-1;
      const dx=w*.7*side,dy=h*line.lane;
      const offset=p*p,tail=Math.max(0,offset-line.span*(1+impulse));
      ctx.globalAlpha=Math.min(.91,(.18+impulse*.44)*offset*2);
      ctx.lineWidth=line.width*(1+impulse);
      ctx.strokeStyle=colors[line.ink];
      ctx.beginPath();
      ctx.moveTo(cx+tail*dx,cy+tail*dy);
      ctx.lineTo(cx+offset*dx,cy+offset*dy);
      ctx.stroke();
    }
    raf=requestAnimationFrame(draw);
  }
  function sync() {
    const active=visible&&!motion.matches&&!document.hidden;
    root.toggleAttribute('data-active',active);
    cancelAnimationFrame(raf);
    if(!ctx)return;
    if(active){
      size();
      palette();
      if(!root.hasAttribute('data-arrived')){
        root.dataset.arrived='';
        impulse=1;
      }
      last=performance.now();
      raf=requestAnimationFrame(draw);
    } else ctx.clearRect(0,0,w,h);
  }
  if('IntersectionObserver' in window){
    new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(root);
  } else {visible=true;sync()}
  if('ResizeObserver' in window)new ResizeObserver(()=>{
    if(ctx&&visible&&!motion.matches)size();
  }).observe(canvas);
  root.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse')aim=e.clientX/innerWidth-.5;
  },{passive:true});
  root.addEventListener('pointerleave',()=>{aim=0});
  motion.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  return (amount=1)=>{palette();impulse=amount};
}

const feature = document.getElementById('race-your-friends');
if(feature){
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const burst=slipstream(feature,motion);
  gallery(feature,motion,burst);
  startingLights(feature,burst);
}
