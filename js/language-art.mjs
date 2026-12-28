// Logical canvas 432 x 224. Render coordinates and input stay independent of pixel ratio.
const tau=Math.PI*2,{sin,cos,exp,hypot}=Math;
const clamp=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,t)=>a+(b-a)*t;
const noise=i=>{const n=sin(i*12.9898+11)*43758.5453;return n-Math.floor(n)};
const palette=['#8ceafa','#d5adff','#ffafce','#ffd797','#82eac1'];
function disk(c,x,y,r,color){
 c.beginPath();c.arc(x,y,Math.max(.01,r),0,tau);c.fillStyle=color;c.fill();
}
function glow(c,x,y,r,tint,alpha=1){
 if(alpha<=0)return;
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,tint);g.addColorStop(.34,tint+'77');g.addColorStop(1,tint+'00');
 c.save();c.globalAlpha*=clamp(alpha);c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}
function box(c,x,y,w,h,r,fill,stroke){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
 if(stroke){c.strokeStyle=stroke;c.stroke()}
}
function path(c,points,color,width=1,fill){
 c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(color){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
}
function label(c,x,y,text,color='#d5eaff',size=12){
 c.font='600 '+size+'px ui-monospace, monospace';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,y);
}
function sky(c,top,bottom){
 const g=c.createLinearGradient(0,0,0,224);g.addColorStop(0,top);g.addColorStop(1,bottom);
 c.fillStyle=g;c.fillRect(0,0,432,224);
}
function stars(c,t,count=59){
 for(let i=0;i<count;i++){
  const x=noise(i)*432,y=noise(i+313)*224,b=.54+.42*cos(t*1.7+i*4);
  disk(c,x,y,.35+b*.62,i%5?'#bcd5ff88':'#fff3dc');
  if(i%13===0){glow(c,x,y,9,'#ac95ff',.34*b);path(c,[[x,y-3*b],[x,y+3*b]],'#f6d9ffbb',.8)}
 }
}
function orbit(c,x,y,rx,ry,color,turn=0){
 c.beginPath();c.ellipse(x,y,rx,ry,turn,0,tau);c.strokeStyle=color;c.lineWidth=.8;c.stroke();
}
function lens(c,x,y,r,tone){
 const g=c.createRadialGradient(x-r*.36,y-r*.43,0,x,y,r);
 g.addColorStop(0,'#ffffff');g.addColorStop(.23,tone);g.addColorStop(.76,'#423775');g.addColorStop(1,tone);
 disk(c,x,y,r,g);
}
function ringPulse(c,x,y,age,tint){
 if(age<0||age>1)return;
 c.save();c.globalAlpha=(1-age)**2;
 orbit(c,x,y,8+age*106,8+age*106,tint);c.restore();
}

function springs(c,{t,cue,x,y,age,taps,dt,value,state,still}){
 const beads=state.beads??=Array.from({length:153},(_,i)=>{
  const u=24+i%17*24,v=16+Math.floor(i/17)*24;
  return {u,v,x:u,y:v,vx:0,vy:0};
 });
 const px=216+(state.over?x*210:80*cos(t*.94)),py=112+(state.over?y*107:47*sin(t*1.56));
 const boost=exp(-age*2.1),link=cue(7,3);
 for(let step=0;step<3;step++){
  const h=dt/3;
  for(const [i,b] of beads.entries()){
   let ax=(b.u-b.x)*value*4,ay=(b.v-b.y)*value*4;
   for(const j of [i-17,i+17,i-1,i+1]){
    const n=beads[j];if(!n||Math.abs(n.u-b.u)>24)continue;
    ax+=(n.x-n.u-b.x+b.u)*58*link;ay+=(n.y-n.v-b.y+b.v)*58*link;
   }
   const dx=b.x-px,dy=b.y-py,d=hypot(dx,dy)||1;
   const force=link*(2100*exp(-d*d/3800)+10000*boost*exp(-(((d-age*230)/26)**2))*(taps%2?1:-1));
   b.vx=(b.vx+h*(ax+force*dx/d))*exp(-4*h);b.vy=(b.vy+h*(ay+force*dy/d))*exp(-4*h);
  }
  for(const b of beads){b.x+=h*b.vx;b.y+=h*b.vy}
 }
 glow(c,px,py,116,'#ff833b',.26+.3*boost);
 const nodes=beads.map(b=>{
  const d=hypot(b.u-px,b.v-py)||1,m=still?(taps%2?-17:32)*Math.sqrt(7/value)*exp(-d*d/3800)/d:0;
  const p=cue(1+b.u/188+b.v/265,2.3);
  return [mix(216,b.x+(b.u-px)*m,p),mix(112,b.y+(b.v-py)*m,p)+8*sin(t*2+b.u*.026+b.v*.023)*p,p];
 });
 for(const [i,b] of nodes.entries()){
  if(!b[2])continue;
  for(const j of [i+17,i%17===16?-1:i+1]){
   const n=nodes[j];if(!n||!n[2])continue;
   const strain=Math.abs(24-hypot(b[0]-n[0],b[1]-n[1]))/24;
   c.globalAlpha=clamp((.4+strain)*cue(4,4));
   path(c,[b,n],strain>.2?'#ffcf83':'#99a7f6',1.1);
  }
 }
 c.globalAlpha=1;
 for(const [i,[u,v,p]] of nodes.entries()){
  if(!p)continue;
  const r=(2.8+2.25*cos(.021*u+.033*v-t*2)+2.5*exp(-hypot(u-px,v-py)/70))*p;
  lens(c,u,v,r,i%5===0?'#ff98b3':i%3?'#ffdc7f':'#9ceaff');
 }
 ringPulse(c,px,py,age,'#ffd98b');orbit(c,px,py,12,12,'#ffe6b2');disk(c,px,py,3,'#fffad7');
}

function typed(c,{t,cue,value,taps,x,y,age}){
 const alt=taps%2,kind=alt?'daisy':'lily',center=310+x*16,cy=110+y*14;
 glow(c,center,cy,122,alt?'#e9a455':'#b06bfc',.37);
 const rows=[['kind',kind,46,'#f2afda'],['petals',value,111,'#80d5ff'],['props','Flower',176,'#c9b6ff']];
 rows.forEach(([key,val,v,col],i)=>{
  const p=cue(1+i*2.7,1.8);
  if(!p)return;
  const u=20-(1-p)*105;
  c.globalAlpha=p;
  box(c,u,v-19,110,38,10,'#172845',col+'91');
  label(c,u+31,v,key,col);label(c,u+80,v,val);
  c.beginPath();c.moveTo(130,v);c.bezierCurveTo(185,v,159,cy,210,cy);
  c.strokeStyle=col+'92';c.lineWidth=1.4;c.stroke();
  const f=(t*.53+i*.3)%1,a=1-f;
  const px=130*a**3+3*185*a*a*f+3*159*a*f*f+210*f**3,py=v+(cy-v)*f*f*(3-2*f);
  glow(c,px,py,10,col,.75);disk(c,px,py,2.6,'#ffffff');
 });
 c.globalAlpha=1;box(c,193,cy-13,30,26,8,'#224175','#85caff');label(c,208,cy,'{}');
 orbit(c,center,cy,87,87,'#d5b5ff42');
 for(let j=0;j<2;j++){
  const a=t*.54+j*Math.PI;
  lens(c,center+87*cos(a),cy+87*sin(a),4,rows[j][3]);
 }
 const p=cue(6,6);
 c.save();c.translate(center,cy);c.rotate(.18*t+exp(-age*3)*1.1);
 for(let layer=0;layer<2;layer++)for(let i=0;i<value;i++){
  const a=(i+layer*.5)*tau/value,scale=(.21+.79*p)*cue(3+i/value*6,3)*(layer?.71:1);
  if(scale<.001)continue;
  c.save();c.rotate(a);c.scale(scale,scale);
  const fill=c.createLinearGradient(0,0,0,-80);
  fill.addColorStop(0,alt?'#ff9729':'#59339c');fill.addColorStop(.57,alt?'#ffd289':'#c08aff');fill.addColorStop(1,alt?'#fffde8':'#abeaff');
  c.beginPath();c.moveTo(0,0);
  const w=alt?19:29;
  c.bezierCurveTo(-w,-24,-w,-70,0,-78);c.bezierCurveTo(w,alt?-88:-55,w,-22,0,0);
  c.fillStyle=fill;c.globalAlpha=layer?.97:.76;c.fill();c.strokeStyle='#ffe6f9';c.lineWidth=.85;c.stroke();
  path(c,[[0,-4],[0,-69]],'#fff5df9e',.85);c.restore();
 }
 c.restore();
 glow(c,center,cy,26,'#ffdb94');lens(c,center,cy,9,'#ffd26f');
}

function rose(c,{t,cue,value,x,y,age,still,taps,state}){
 const cx=216+8*x,cy=112+6*y,progress=cue(5,7)*(still?1:clamp(age/.98));
 for(let r=22;r<117;r+=22)orbit(c,cx,cy,r,r,'#bedcf42b');
 for(let i=0;i<12;i++){
  const a=i*tau/12;
  path(c,[[cx,cy],[cx+119*cos(a),cy+119*sin(a)]],'#c5cfd933',.72);
 }
 path(c,[[22,cy],[410,cy]],'#bac9dc5e');label(c,403,cy-10,'x');label(c,cx-10,12,'y');
 glow(c,cx,cy,108,'#dd567b',.31);
 c.save();c.globalCompositeOperation='lighter';
 const samples=state.economy?720:1440;
 const n=Math.floor(samples*progress);
 for(let j=0;j<=10;j++){
  const shift=j*.04*(1+.57*cos(t*1.3)+.4*y);
  c.beginPath();
  for(let i=0;i<=n;i++){
   const a=tau*i/samples,r=sin(value*a+shift)*(94-j*3.1);
   const px=cx+r*cos(a),py=cy-r*sin(a);
   c.lineTo(px,py);
  }
  c.lineWidth=j===0?1.85:.85;c.strokeStyle=j===0?'#ffcb72':j%2?'#e5579458':'#7659da52';c.stroke();
 }
 c.restore();
 if(n){
  const a=tau*(progress<1?progress:still?.09+taps*.137:t*.083),r=94*sin(value*a);
  const u=cx+r*cos(a),v=cy-r*sin(a);
  path(c,[[cx,cy],[u,v]],'#ffd491a1');
  glow(c,u,v,19,'#ffcc78');disk(c,u,v,3,'#fff6d1');
 }
 const petals=value%2?value:value*2;
 label(c,53,26,petals+' petals','#ffcf92');label(c,352,199,'r = sin('+value+'θ)','#ecd4fc');
}

// Per-star initial state is stable across replays and between quality tiers.
const field=Array.from({length:1920},(_,i)=>({
 r:.025+noise(i+93)**1.49*1.22,h:(noise(i*3+8)-.5)*.19,
 phase:(noise(i+297)-.5)**3*4.2,light:noise(i*3+151),drift:noise(i+270)
}));
function galaxy(c,{t,cue,x,y,age,taps,value,still,state}){
 const pitch=.54+y*.38+.11*sin(.56*t),roll=x*.6-.19;
 const cx=216+15*x,cy=112+y*9;
 const blast=still?(taps%2?.34:0):Math.min(1,age*8)*exp(-age*1.8);
 const size=cue(1,5)*143+18;
 glow(c,cx,cy,167,'#6650ec',.52);
 c.save();c.translate(cx,cy);c.rotate(roll);
 c.globalCompositeOperation='lighter';
 // A shared rotation with a radial oscillation keeps the arms legible on long visits.
 const turn=t*.34,drift=.23*sin(.83*t),wind=cue(4,4);
 for(let i=0;i<value;i++){
  c.beginPath();
  for(let j=0;j<=92;j++){
   const r=j/75,a=tau*i/value+r*3*wind+turn+drift/(r+.4);
   const z=r*sin(a),scale=size/(1.15-z*cos(pitch)*.24);
   c.lineTo(r*cos(a)*scale,z*sin(pitch)*scale);
  }
  c.globalAlpha=.11*wind*(1-blast);c.strokeStyle=i%2?'#c685ff':'#75baff';
  c.lineWidth=6;c.stroke();c.lineWidth=1.1;c.globalAlpha*=1.6;c.stroke();
 }
 const count=state.economy?1100:field.length;
 for(let i=0;i<count;i++){
  const s=field[i];
  const r=s.r*(1+blast)+blast*.66*s.light;
  const a=tau*(i%value)/value+(r*3+s.phase)*wind+turn+drift/(r+.4)+blast*s.phase*6;
  const z=r*sin(a),depth=z*cos(pitch)-s.h*sin(pitch),scale=size/(1.15-depth*.24);
  const u=r*cos(a)*scale,v=(z*sin(pitch)+s.h*(1+blast*5)*cos(pitch))*scale;
  const tint=s.light>.83?'#ffe9cf':i%3===0?'#e093fb':'#749eff';
  c.globalAlpha=.37+.6*s.light;
  const radius=(.42+.85*s.drift**4)*scale/125;
  if(i%21===0)glow(c,u,v,Math.max(.1,radius*8),tint,.74);
  disk(c,u,v,radius,tint);
 }
 c.restore();glow(c,cx,cy,34,'#fff0e6');glow(c,cx,cy,10,'#ffffff');
 ringPulse(c,cx,cy,age,'#ffefee');
}

function garden(c,{t,cue,value,x,taps,age,state,still}){
 sky(c,'#242056','#fdafcb');stars(c,t,30);
 glow(c,337,57,78,'#ffc5a0',.72);disk(c,337,57,25,'#fff1cb');
 for(let j=0;j<4;j++){
  const pts=[[0,224]];
  for(let i=0;i<=432;i+=4){
   const a=i*.029+j*2+(j+1)*(t*.13+x*.37);
   pts.push([i,91+j*22+16*sin(a)+8*cos(a*1.7)+4*sin(a*3.5)]);
  }
  path(c,[...pts,[432,224]],null,1,['#86619d','#704a91','#453577','#282357'][j]);
 }
 const base=176;
 for(let i=0;i<23;i++){
  const u=(i*57-t*18%520+520)%520-35,h=(23+noise(i)*53)*cue(1,4);
  for(let j=0;j<3;j++)path(c,[[u,base-h+j*h*.19],[u-9-j*4,base-h*.38+j*h*.17],[u+9+j*4,base-h*.38+j*h*.17]],null,1,'#292249');
 }
 c.fillStyle='#181936';c.fillRect(0,base,432,48);
 for(let i=0;i<61;i++){
  const u=(i*31-t*83%465+465)%465-14;
  const v=base+3+noise(i)*34;
  path(c,[[u,v],[u+14,v]],i%3?'#27264e':'#55356c',3);
  path(c,[[u,base],[u+2+sin(i+t)*3,base-9*noise(i)]],'#9486eb',1.6);
  if(i%5===0)disk(c,u,base-9*noise(i),2.1,'#ffc9c8');
 }
 path(c,[[0,base],[432,base]],'#bea6ff',2);
 // Integrate the launch impulse with unit mass, in accelerated game time.
 const speed=state.launch??value;
 const jump=still?(taps%2?value/9.81:0):Math.min(age*2.25,speed*2/9.81);
 const lift=Math.max(0,(still?value:speed)*jump-4.905*jump*jump)*12.6;
 if(still){
  const trajectory=[];
  for(let i=0;i<=25;i++){
   const dt=i*value*2/(25*9.81);
   trajectory.push([118+dt*83,base-19-(value*dt-4.905*dt*dt)*12.6]);
  }
  c.save();c.setLineDash([2,5]);path(c,trajectory,'#ffe9aeae',1.45);c.restore();
 }
 const px=118,py=base-19-lift-(lift?0:Math.abs(sin(t*8))*3);
 const distance=still?118:432-(t*83)%402,crystalY=107+4*sin(t*2.9);
 const wave=still?Math.floor(taps/2):Math.floor(t*83/402);
 if(state.wave!==wave){state.wave=wave;state.caught=false}
 if(!state.caught&&hypot(px-distance,py-crystalY)<33&&lift>8){
  state.caught=true;state.score=(state.score||0)+1;state.win=t;
 }
 if(!state.caught&&cue(5,2)>0){
  c.save();c.translate(distance,crystalY);c.scale(.67+.33*Math.abs(sin(t*4)),1);
  glow(c,0,0,39,'#ffb579',.69);
  path(c,[[0,-16],[11,0],[0,16],[-11,0]],'#fff8b2',1.5,'#ffad58');
  path(c,[[0,-16],[3,0],[0,16],[-11,0]],null,0,'#ffe9a6');c.restore();
 }
 if(state.win!=null&&t-state.win<.65){
  const f=(t-state.win)/.65;
  for(let i=0;i<17;i++)disk(c,px+f*cos(i*2.4)*68,92+f*sin(i*2.4)*61,2*(1-f),'#ffe3a5');
 }
 label(c,377,20,'◆ × '+(state.score||0),'#ffe7a2',14);
 c.save();c.translate(px,py);c.rotate(lift?-.17:.055*sin(t*8));
 c.scale(.65+.35*cue(3,3),.65+.35*cue(3,3));
 for(const s of [-1,1]){
  const a=s*.22+.34+.12*sin(t*8);
  c.beginPath();c.ellipse(s*7-3,-24,6,16,a,0,tau);c.fillStyle='#f6e4ff';c.fill();
  c.beginPath();c.ellipse(s*7-3,-24,2.65,10,a,0,tau);c.fillStyle='#ffb2d2';c.fill();
  disk(c,10*s,12+3*s*sin(t*9),5,'#dccfff');
 }
 disk(c,-19,5,7,'#e6ceff');disk(c,0,0,17,'#f9edff');
 disk(c,0,1,2.5,'#321644');disk(c,12,0,2.5,'#321644');
 disk(c,-6,5,3,'#ffacca');disk(c,6,4,1.3,'#a64779');
 path(c,[[-12,10],[3,14],[10,12]],'#f575be',4);path(c,[[-12,10],[-34,5+sin(t*10)*4]],'#f575be',5);c.restore();
}

function threads(c,{t,cue,value,taps,age,still}){
 const n=60/value;
 const clock=still?(taps%2?1.1:3.5):taps?age:Math.max(0,t-3.3);
 const run=clock%4.2,joined=run>3.12;
 const u=36,w=360/n;
 glow(c,216,112,147,'#984657',.22);
 label(c,65,22,'[u8; 60]','#ffcb97');
 label(c,342,22,joined?'joined':value+' workers',joined?'#91f8d6':'#d4c8ff');
 for(let i=0;i<60;i++){
  const p=cue(1+2*i/60,2.2),lane=Math.floor(i/n);
  if(!p)continue;
  box(c,36+i*6,40,4.4,11*p,1.8,joined?palette[lane]:'#475272');
 }
 for(let i=0;i<value;i++){
  const col=palette[i],v=78+i*(113/(value-1));
  const p=cue(4+i*.58,2.6),fraction=clamp((run-.13*i)/2.54);
  if(!p)continue;
  c.save();c.globalAlpha=p;
  const start=u+(i+.5)*360/value;
  path(c,[[start,53],[start,60],[22-i*3,60],[22-i*3,v],[35,v]],col+'60',1);
  for(let j=0;j<n;j++){
   const done=j<n*fraction;
   const cx=mix(u+(i*n+j)*6,u+j*w,p),cy=mix(43,v-7,p);
   box(c,cx,cy,w*.82,14,3,done?col:'#222941',col+'55');
   if(w>=18)label(c,cx+w*.41,cy+7,done?'1':'0',done?'#13132a':col,10);
  }
  if(!joined){const a=u+360*fraction;glow(c,a,v,19,col);disk(c,a,v,2.5,'#ffffff')}
  path(c,[[396,v],[407+i*3,v],[407+i*3,50],[397,50]],joined?col:'#39435c',1.22);c.restore();
 }
}

// Software projections for browsers without an available graphics context.
function shrine(c,{t,value,taps,cue,x}){
 const night=taps%2===0;
 sky(c,night?'#121538':'#649dcf',night?'#875489':'#ffc3a2');
 stars(c,t);disk(c,326,50,23,'#ffefc1');
 for(let i=0;i<4;i++)path(c,[[0,224],...Array.from({length:47},(_,j)=>[j*10,104+i*23+20*sin(j*.28+i*1.2+x)]),[432,224]],null,1,'#413065');
 const p=cue(2,6);
 for(let i=0;i<value;i++){
  const v=184-i*28,w=78-i*8;
  box(c,216-w*.65,v-20*p,w*1.3,27*p,1,'#ac4d64');
  for(let j=-2;j<=2;j++)box(c,211+j*15,v-13*p,10,13*p,1,night?'#ffd599':'#5c324b');
  path(c,[[216-w,v-27*p],[216-w*.7,v-25*p],[216,v-44*p],[216+w*.7,v-25*p],[216+w,v-27*p],[216+w*.9,v-18*p],[216-w*.9,v-18*p]],'#ffbe8b',1.45,'#202549');
 }
 for(const s of [-1,1])for(let j=0;j<34;j++)disk(c,216+s*(125+noise(j)*66),119+noise(j+100)*45,7+noise(j)*6,j%2?'#eb8bc6':'#ffbcd5');
}
function bloom(c,{t,value,cue,x,taps}){
 sky(c,'#0b153f',taps%2?'#6ed8d9':'#df82af');stars(c,t);
 glow(c,216,98,115,'#ffb559',.72);
 for(let j=0;j<60;j++){
  const pts=[];
  for(let i=0;i<=240;i++){
   const a=tau*i/240,r=(66+20*cos(a*value+t)+j*.76)*(.4+.6*cue(2,8));
   pts.push([216+r*cos(a+x),139+r*sin(a+x)*.43-j*1.24]);
  }
  path(c,pts,j%5?'#ffadd472':'#fff3cf');
 }
}
const scenes=[shrine,springs,typed,rose,galaxy,garden,threads,bloom];
export function renderStudy(c,index,input,gpu){
 c.save();c.lineCap='round';c.lineJoin='round';
 sky(c,'#0b1228','#17132f');
 glow(c,210,118,211,input.tone,.08);
 try{
  if(!gpu?.paint(c,index,input))scenes[index](c,input);
 }finally{c.restore()}
}
