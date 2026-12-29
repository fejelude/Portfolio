// A twilight valley in three depth planes. Jagged ridgelines, snow faces and
// firs are built at resize time. Only the light and parallax change per frame.
const tau=Math.PI*2;
function random(seed) {
  return ()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
}
function stops(gradient,colors) {
  colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));
  return gradient;
}
function light(c,x,y,r,rgb,power) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,`rgba(${rgb},${power})`);
  g.addColorStop(1,`rgba(${rgb},0)`);
  c.fillStyle=g;
  c.fillRect(x-r,y-r,r*2,r*2);
}
function polygon(c,points,color) {
  c.fillStyle=color;
  c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.closePath();
  c.fill();
}
function sparkle(c,x,y,r,color) {
  polygon(c,[[x-r,y],[x-r*.2,y-r*.18],[x,y-r*1.6],[x+r*.2,y-r*.18],[x+r,y],[x+r*.2,y+r*.18],[x,y+r*1.6],[x-r*.2,y+r*.18]],color);
}
function ridge(rng,x1,y1,x2,y2,roughness,out) {
  if(x2-x1<3){out.push([x1,y1]);return}
  const x=(x1+x2)/2;
  const y=(y1+y2)/2+(rng()-.5)*roughness;
  ridge(rng,x1,y1,x,y,roughness*.6,out);
  ridge(rng,x,y,x2,y2,roughness*.6,out);
}
function mountains(c,rng,w,h,profile,shades,trees=false) {
  const pts=[];
  const shift=h*.035;
  for(let i=1;i<profile.length;i++) {
    const [x1,y1]=profile[i-1], [x2,y2]=profile[i];
    ridge(rng,x1*w,y1*h,x2*w,y2*h,shift+(x2-x1)*h*.18,pts);
  }
  const [base,haze,sun,snow]=shades;
  polygon(c,[...pts,[w,h],[0,h]],stops(c.createLinearGradient(0,h*.34,0,h*.72),[base,base,haze]));
  if(trees){
    for(const [x,y] of pts){
      const edge=Math.abs(x/w-.5);
      const height=(.1+rng()**2)*h*(.012+.09*edge**3*8);
      pine(c,rng,x,y+4,height,base);
    }
    return;
  }
  for(let j=0;j<pts.length-5;j+=2){
    const [x,y]=pts[j],[u,v]=pts[j+4];
    const slope=(v-y)*(x<w*.64?1:-1);
    if(slope<1)continue;
    const length=Math.min(75,7+Math.abs(y-v)*rng()*5);
    const dx=(x<w*.64?-1:1)*length*(.2+.6*rng());
    polygon(c,[[x,y],[u,v],[u+dx*.4,v+length*.69],[u+dx,y+length],[x+dx*.27,y+length*.5]],sun);
    if(y<h*.49&&rng()>.35)polygon(c,[[x,y],[u,v],[u+dx*.28,v+length*.35]],snow);
  }
}
function pine(c,rng,x,y,h,color){
  c.fillStyle=color;
  c.fillRect(x-h*.014,y-h,h*.028,h);
  for(const side of [-1,1]){
    const pts=[[x,y-h]];
    for(let i=1;i<12;i++){
      const width=side*h*(i+3)*(.008+rng()*.009);
      pts.push([x+width*.34,y-h+i*h*.062],[x+width,y-h+(i+2)*h*.067]);
    }
    pts.push([x,y-h*.17]);
    polygon(c,pts,color);
  }
}
function twilight(c,w,h) {
  const rng=random(765);
  c.fillStyle=stops(c.createLinearGradient(0,0,0,h*.68),['#19152d','#201c41','#352366','#9c5284','#f1a081']);
  c.fillRect(0,0,w,h);
  light(c,w*.64,h*.64,h*.48,'255,141,125',.65);
  light(c,w*.26,h*.41,h*.34,'78,86,207',.42);
  for(let i=0;i<w*.82;i++) {
    const x=rng()*w,y=rng()*h*.56;
    c.globalAlpha=.25+rng()*.6;
    if(i%38===0)sparkle(c,x,y,1.6+3*rng(),'#fff1da');
    else {c.fillStyle='#e3d6ff';c.beginPath();c.arc(x,y,.3+rng()**3*1.1,0,tau);c.fill()}
  }
  c.globalAlpha=1;
  // A crescent with two delicate orbital arcs.
  const phone=w<781;
  const mx=phone?w*.735:Math.min(w*.675,w*.5+300);
  const my=h*(phone ? .358 : .146),r=Math.min(h*.05,w*(phone ? .044 : .049));
  light(c,mx,my,r*3.6,'251,178,255',.34);
  c.save();
  c.translate(mx,my);
  c.rotate(-.48);
  c.strokeStyle='#ffd4f75c';c.lineWidth=.95;
  for(const size of [2.9,3.2]){
    c.beginPath();c.ellipse(0,0,r*size,r*.73,0,.32,tau-.2);c.stroke();
  }
  c.beginPath();
  c.arc(0,0,r,0,tau);
  c.clip();
  c.beginPath();
  c.arc(0,0,r,0,tau);
  c.arc(r*.48,-r*.29,r*.93,0,tau,true);
  c.fillStyle=stops(c.createLinearGradient(0,-r,0,r),['#fff9e0','#ffb6cc']);
  c.fill('evenodd');
  c.restore();
  sparkle(c,mx+r*1.7,my-r*1.52,5,'#ffedc2');
  // Long streaks of cloud taper into the horizon.
  for(let i=0;i<66;i++){
    const x=w*rng(),y=h*(.28+rng()*.34),len=w*(.03+rng()*.17);
    c.fillStyle=stops(c.createLinearGradient(x-len,y,x+len,y),['#ffaadd00','#ffbdcd1a','#ffaadd00']);
    c.beginPath();c.ellipse(x,y,len,rng()**3*5+.3,-.032,0,tau);c.fill();
  }
  mountains(c,rng,w,h,[[0,.43],[.1,.52],[.26,.37],[.42,.54],[.54,.442],[.64,.56],[.8,.365],[.91,.505],[1,.38]],
    ['#5c407c','#d47f9d','#ffa5ae55','#ffd6d887']);
  mountains(c,rng,w,h,[[0,.51],[.146,.38],[.29,.57],[.34,.51],[.46,.59],[.55,.538],[.64,.63],[.76,.49],[.815,.535],[.94,.32],[1,.41]],
    ['#282655','#90548b','#c4789977','#efacbfcc']);
  mountains(c,rng,w,h,[[0,.43],[.095,.488],[.192,.554],[.22,.52],[.39,.615],[.45,.59],[.63,.67],[.81,.54],[.87,.56],[1,.45]],
    ['#18193f','#3e3267','#9c599a55','#f7b9de88']);
  const y=h*.67;
  c.fillStyle=stops(c.createLinearGradient(0,y,0,h),['#a15d94','#272555','#121431','#151225']);
  c.fillRect(0,y,w,h-y);
  for(let i=0;i<1600;i++){
    const x=rng()*w,f=rng()**2;
    c.fillStyle=Math.abs(x/w-.62)<.09+rng()*.07?'#ffb3979a':'#d3bbff46';
    c.fillRect(x,y+f*h*.18,4+rng()*26,rng()*.85);
  }
  mountains(c,rng,w,h,[[0,.48],[.19,.605],[.33,.635],[.56,.735],[.62,.775],[.76,.71],[.86,.58],[1,.54]],
    ['#12132e','#1d163b'],true);
  for(let i=0;i<75;i++){
    const x=rng()*w,y=h*(.725-Math.abs(x/w-.6)*.236+rng()*.045);
    light(c,x,y,7,'255,171,108',.36);
    c.fillStyle='#ffca96';c.fillRect(x,y,1.8,1.3);
  }
}

function foreground(c,w,h){
  const rng=random(339);
  for(let i=0;i<w*.3;i++){
    const x=rng()*w,edge=Math.abs(.5-x/w)*2;
    pine(c,rng,x,h*.84,h*(.043+edge**4*.4)*(.42+.58*rng()),'#100f26');
  }
  c.fillStyle=stops(c.createLinearGradient(0,h*.55,0,h*.86),['#0b0a2000','#12112563','#151326']);
  c.fillRect(0,0,w,h);
  // Keep the path legible over the illuminated valley.
  c.fillStyle=stops(c.createLinearGradient(0,h*.24,0,h*.69),['#0d0e2300','#1009294a','#0e0e2a77']);
  c.fillRect(0,0,w,h);
  c.fillStyle=stops(c.createLinearGradient(0,0,w,0),['#0c0a1e44','#0c0a1e03','#0c0a1e44']);
  c.fillRect(0,0,w,h);
}

export function landscape(root){
  const canvas=document.createElement('canvas');
  canvas.className='rm-sky';
  canvas.setAttribute('aria-hidden','true');
  const c=canvas.getContext('2d');
  const rng=random(165);
  const dust=Array.from({length:68},()=>[rng(),rng(),rng(),rng()]);
  let w=0,h=0,layers,offset=0,burst=0,aim=0,look=0,dirty=true;
  function resize(){
    w=root.clientWidth;h=canvas.clientHeight;
    const scale=Math.min(1.5,devicePixelRatio,Math.sqrt(1400000/(w*h)));
    canvas.width=Math.round(w*scale);
    canvas.height=Math.round(h*scale);
    c.setTransform(scale,0,0,scale,0,0);
    layers=[twilight,foreground].map(paint=>{
      const sheet=document.createElement('canvas');
      sheet.width=Math.ceil((w+100)*scale);sheet.height=canvas.height;
      const ctx=sheet.getContext('2d');
      ctx.scale(scale,scale);
      paint(ctx,w+100,h);
      return sheet;
    });
    dirty=true;
  }
  root.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse')aim=e.clientX/innerWidth-.5;
  });
  root.addEventListener('pointerleave',()=>aim=0);
  root.prepend(canvas);
  const hues={done:[114,221,255],now:[255,108,162],future:[200,126,255]};
  let prior=-1,glow=[...hues.done],state;
  return {
    flare(){burst=1},
    draw(t,dt,progress,still){
      if(w!==root.clientWidth||h!==canvas.clientHeight)resize();
      if(!dirty && (still || t-prior<.048) && progress===offset && state===root.dataset.current)return;
      state=root.dataset.current;
      if(prior>=0)dt=Math.min(.1,t-prior);
      prior=t;dirty=false;
      offset=progress;
      look=still?0:look+(aim-look)*(1-Math.exp(-4*dt));
      c.drawImage(layers[0],-36-offset*27-look*12,0,w+100,h);
      c.drawImage(layers[1],-10-offset*74-look*19,0,w+100,h);
      // Warm the horizon for work in progress, then drift into violet.
      const hue=hues[state];
      glow=glow.map((v,i)=>v+(hue[i]-v)*(still?1:1-Math.exp(-6*dt)));
      const x=w*(.32+.42*offset+look*.34);
      light(c,x,h*.47,h*.41,glow.join(','),.17+(still?0:burst*.17));
      if(!still){
        const f=(t*.16)%1;
        if(f<.32){
          const x=w*(.94-f*2),v=h*(.055+f*.95);
          c.strokeStyle=stops(c.createLinearGradient(x,v,x+118,v-52),['#fff3dfcd','#fabcee00']);
          c.lineWidth=1.6;c.beginPath();c.moveTo(x,v);c.lineTo(x+118,v-52);c.stroke();
          sparkle(c,x,v,3,'#ffeddf');
        }

        burst=Math.max(0,burst-dt*3);
        for(const [u,v,p,s] of dust){
          const x=u*w+Math.sin(t*.4+v*50)*20+look*16;
          const d=h*(.82-((v+t*.009*(1+p))%1)*.6);
          c.globalAlpha=.38+.35*Math.sin(t*1.6+s*70);
          if(p>.8)light(c,x,d,8,'255,184,164',.7);
          sparkle(c,x,d,1+p*2.9,p>.6?'#ffdfa4':'#c4efff');
        }
        c.globalAlpha=1;
      }
    }
  };
}