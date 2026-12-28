const box=document.querySelector('.atlas-select'),canvas=box.querySelector('canvas'),c=canvas.getContext('2d');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let city=0,t=0,raf=0,last=0,visible=false,lean=0;
const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)};
const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
function paint(){
 const [sky,sun,ink,light,name]=[
  ['#453960','#ff9363','#120f2b','#ff6678','東京'],
  ['#102f57','#e05c87','#071930','#5fe7fd','上海'],
  ['#285673','#ffcd8d','#101933','#a6c5ff','서울']
 ][city];
 const g=c.createLinearGradient(0,0,0,153);
 g.addColorStop(0,sky);g.addColorStop(1,sun);rect(0,0,420,192,g);
 circle(135,76,42,'#fff0bd');
 for(let j=0;j<2;j++){
  for(let i=-2;i<36;i++){
   const x=i*13+lean*(j+1),y=120-32*Math.sin(i*21+city+j)+18*j;
   rect(x,y,14,152-y,j?ink:sky);
   for(let k=1;k<10;k+=4)for(let l=4;l+y<148;l+=6)if(Math.sin(i*k*l)>0)rect(x+k,y+l,2,3,light);
  }
 }
 if(city===0){
  for(let j of [101,170])rect(j,60,9,94,ink);
  for(let j=0;j<9;j++)rect(65+j*16,46+Math.sin(Math.PI*j/8)*6,17,10,ink);
  rect(78,70,123,6,ink);rect(127,58,17,18,ink);
  for(let i=0;i<48;i++)circle((i*61+t*9)%420,(i*31+t*16)%150,1.4,'#ffccde');
 }else{
  for(let i=-1;i<=1;i++)rect(136+i*6,57,4,105,ink);
  rect(137,13,2,68,ink);
  for(let y of [58,113]){
    if(city===1)circle(138,y,17,ink);else rect(118,y,40,17,ink);
    rect(119,y,38,3,light);
  }
 }
 rect(0,150,420,42,ink);
 for(let i=0;i<39;i++){c.globalAlpha=.48-i*.01;c.drawImage(canvas,0,149-i*2,420,1,Math.sin(t*3+i*9)*4,151+i,420,1)}
 c.globalAlpha=1;
 rect(0,136,420,5,ink);
 for(let i=0;i<5;i++){
   const x=t*62%715-i*57;
   rect(x,124,55,11,ink);rect(x,132,55,1,light);
   for(let j=0;j<8;j++)rect(x+2+j*6,126,4,4,'#fff5cb');
 }
 c.fillStyle='#fff9db';c.font='bold 29px sans-serif';c.fillText(name,328,48);
}
function loop(now){
 if(now-last>=40){t+=Math.min(.1,(now-last)/1000);last=now;paint()}
 raf=requestAnimationFrame(loop);
}
function sync(){cancelAnimationFrame(raf);paint();if(!motion.matches&&visible&&!document.hidden)raf=requestAnimationFrame(loop)}
const buttons=[...box.querySelectorAll('button')];
buttons.forEach((b,i)=>b.onclick=()=>{
 city=i;buttons.forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
 box.parentNode.querySelector('a').href='/render/atlas/?city='+b.textContent.toLowerCase();
 paint();
});
canvas.onpointerleave=()=>{lean=0};
canvas.onpointermove=e=>{if(!motion.matches)lean=6*(e.offsetX/canvas.clientWidth-.5)};
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(box);
motion.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);