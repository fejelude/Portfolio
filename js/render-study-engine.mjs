// Original FEJELUDE pixel-perspective renderer. No third-party code or assets.
export const STUDIES=Object.freeze({
 synthcity:{name:'SynthCity',sky:'#10232e',fog:'#29444b',road:'#15252b',side:'#192e36',edge:'#56c9d4',warm:'#ffb66b',speed:34,seed:13},
 'district-7':{name:'NEO-KAIDŌ',sky:'#101d27',fog:'#38484b',road:'#202a2d',side:'#302c2b',edge:'#77d5cb',warm:'#ff8656',speed:11,seed:71}
});
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const hash=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
export const canAnimate=({visible=true,hidden=false,reduced=false,paused=false,suspended=false,globalPaused=false}={})=>visible&&!hidden&&!reduced&&!paused&&!suspended&&!globalPaused;
export function paintCity(g,id,travel=0,time=0,look=0,high=false,rain=true){
 const s=STUDIES[id];if(!s)return;const d=id==='district-7',W=640,H=360,van=320+look*34,hor=high?155:d?133:119,eye=high?18:d?5:7,F=215;
 const p=(x,y,z)=>[Math.round(van+F*x/z),Math.round(hor+F*(eye-y)/z)];
 const rect=(x,y,w,h,c,a=1)=>{if(w>0&&h>0)g.rect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)),c,a);};
 const poly=(pts,c,a=1)=>g.poly(pts,c,a);
 const line=(a,b,c,w=1,alpha=1)=>g.line(a,b,c,w,alpha);
 const txt=(x,y,v,c,size=9)=>g.text(Math.round(x),Math.round(y),v,c,size);
 const face=(x1,x2,y1,y2,z,c)=>poly([p(x1,y1,z),p(x2,y1,z),p(x2,y2,z),p(x1,y2,z)],c);
 rect(0,0,W,H,s.sky);
 // Discrete atmospheric bands and distant skyline, no full-screen blur.
 for(let i=0;i<6;i++)rect(0,hor-44+i*9,W,10,s.fog,.055+i*.035);
 for(let i=0;i<35;i++){const k=hash(i+s.seed),x=i*21-28+look*6,h=18+hash(i*7+s.seed)*68;rect(x,hor-h,16+k*9,h,i%3===0?'#223940':'#1a3039');if(i%5===0){rect(x+8,hor-h-9,1,10,'#7bb6b9',.55);rect(x+8,hor-h-10,2,2,s.warm,.8);}for(let j=0;j<3;j++)if(hash(i*11+j)>.38)rect(x+3,hor-h+5+j*7,2,2,s.edge,.4);}
 rect(0,hor,W,H-hor,s.road);
 poly([[0,H],[van,hor],[W,H]],d?'#182429':'#102029');
 // Continuous road edges anchor the foreground even between recycled cells.
 for(const side of [-1,1]){
  const x=van+side*(H-hor)*(d?1.65:2.12);
  line([van,hor],[x,H],s.edge,2,.38);
  line([van,hor],[van+side*(H-hor)*(d?1.94:2.45),H],'#43565d',1,.75);
  if(d)poly([[van+side*4,hor+4],[van+side*12,hor+4],[van+side*150,H],[van+side*82,H]],s.warm,.065);
 }
 for(let j=0;j<7;j++){const q=((j+travel*.045)%7)/7,depth=q*q;const y=hor+depth*(H-hor);const x=van+(d?0:-.55)*(y-hor);line([x,y],[x-(d?0:.55)*(5+depth*20),y+4+depth*17],'#b4c6b8',1+depth*2,.43);}

 const step=24,first=Math.floor(travel/step),offset=travel-first*step;
 const road=d?10:15;
 // Ground is projected from world positions; far scenery is drawn first.
 for(let j=14;j>=0;j--){
  const i=first+j,z=j*step+5-offset;if(z<6)continue;const end=z+step;
  for(const side of [-1,1]){
   const edge=side*road,outer=side*(road+6);
   poly([p(edge,0,z),p(outer,0,z),p(outer,0,end),p(edge,0,end)],s.side);
   line(p(edge,0,z),p(edge,0,end),s.edge,z<40?2:1,.55);
   line(p(outer,0,z),p(outer,0,end),'#506368',1,.5);
   if(d){
    // broken reflection strips, alternating warm and cool pools
    const c=side===-1?s.warm:s.edge;
    for(let k=0;k<4;k++){const a=hash(i*37+k+side),q=z+2+k*4;poly([p(side*(road-1-a*3),0,q),p(side*(road-1-a*3-.6),0,q),p(side*(road-1-a*3-.6),0,q+2),p(side*(road-1-a*3),0,q+2)],c,.18+.17*a);}
   }
  }
  for(const lane of (d?[0]:[-5,5]))line(p(lane,0,z+1),p(lane,0,z+9),d?'#b49c75':'#b0d0c8',z<40?2:1,.7);
  if(j%2===0)line(p(-road,0,z),p(road,0,z),'#42545a',1,.45);
 }
 // Towers are generated from stable world cell IDs. Side faces converge to the same horizon.
 for(let j=14;j>=0;j--){
  const i=first+j,z=j*step+5-offset;if(z<6)continue;
  for(const side of [-1,1]){
   const k=i*19+side*31+s.seed,a=hash(k),b=hash(k+1),inner=side*(road+7+(d?0:3)),outer=inner+side*(17+a*14),back=z+19;
   const top=(d?17:24)+b*(d?43:65),base=d?4:0;
   const front=d?(side<0?'#384043':'#30373b'):(side<0?'#243b45':'#26333e');
   const wall=d?(side<0?'#252d30':'#222e34'):'#1b303a';
   // inner wall, front, roof ledges; far detail progressively thins
   poly([p(inner,0,z),p(inner,0,back),p(inner,top,back),p(inner,top,z)],wall);
   face(inner,outer,0,top,z,front);
   line(p(inner,top,z),p(outer,top,z),s.edge,1,.65);
   line(p(inner,0,z),p(inner,top,z),s.edge,1,.45);
   if(z<150){
    const rows=Math.min(11,Math.floor(top/4)),cols=4;
    for(let row=0;row<rows;row++){
     const yy=3+row*(top-4)/rows;if(yy>top-2)continue;
     for(let c=0;c<cols;c++){
      const n=hash(k*17+row*7+c);if(n<.43)continue;
      const x=inner+(outer-inner)*(c+.25)/cols,x2=x+(outer-inner)*.115;
      const P=p(x,yy,z),Q=p(x2,yy+1.65,z);rect(Math.min(P[0],Q[0]),Math.min(P[1],Q[1]),Math.abs(Q[0]-P[0]),Math.abs(Q[1]-P[1]),n>.83?s.warm:s.edge,.28+n*.36);
     }
     if(row%2===0)line(p(inner,yy,z),p(inner,yy,back),'#536568',1,.32);
    }
    for(let c=0;c<3;c++){const zz=z+3+c*5;line(p(inner,top*.2,zz),p(inner,top*.83,zz),c===1?s.warm:s.edge,1,.38);}
   }
   if(d&&z<105){
    // Shopfront awnings, lanterns and original district signage.
    face(inner,outer,0,5,z,'#141d21');
    const awning=side*(road+4);poly([p(inner,5,z),p(outer,5,z),p(outer,4,z-1),p(awning,4,z-1)],'#694638');
    line(p(inner,4,z),p(outer,4,z),s.warm,2,.75);
    const q=p(inner+side*3,8,z-.1),q2=p(inner+side*7,18,z-.1),x=Math.min(q[0],q2[0]),y=Math.min(q[1],q2[1]),w=Math.abs(q[0]-q2[0]),h=Math.abs(q[1]-q2[1]);
    if(w>4&&h>8){rect(x-1,y-1,w+2,h+2,'#101b20');rect(x,y,w,h,i%2?s.edge:s.warm,.7+.12*Math.sin(time*.8+i));if(w>12&&h>22){const sign=['夜','駅','店','街'][((i%4)+4)%4];txt(x+w/2,y+h*.55,sign,'#10272e',Math.min(21,w*.8));txt(x+w/2,y+h*.83,'07','#10272e',Math.min(10,w*.5));}}
    for(let l=0;l<3;l++){const P=p(inner+side*(2+l*4),3.5,z-1);const radius=clamp(70/z,1,5);rect(P[0]-radius,P[1]-radius,radius*2,radius*2,s.warm,.85);}
   }else if(!d&&z<145){
    const y=top*.65;line(p(inner,y,z),p(outer,y,z),s.edge,z<36?3:1,.75);
    if(a>.45){const q=p(inner+side*2,top*.53,z-.1),v=p(inner+side*11,top*.7,z-.1),x=Math.min(q[0],v[0]),yy=Math.min(q[1],v[1]),w=Math.abs(q[0]-v[0]),h=Math.abs(q[1]-v[1]);rect(x,yy,w,h,'#10242d');rect(x+2,yy+2,w-4,2,s.warm);if(w>27&&h>11)txt(x+w/2,yy+h*.7,['FM 88','NIGHT','LOOP'][((i%3)+3)%3],s.edge,Math.min(13,w*.17));}
   }
   if(a>.62){line(p(inner+side*3,top,z),p(inner+side*3,top+5,z),s.edge,1,.7);}
  }
 }
 // Transit markers follow bounded lanes and wrap beyond the far horizon.
 for(let k=0;k<(d?6:10);k++){
  const z=14+((k*43+time*(d?5:19))%260),side=k%2?1:-1,x=side*(d?4:8),y=d?1.1:(k%3===0?6:1.2);
  const A=p(x-1.2,y,z),B=p(x+1.2,y+1.3,z),w=Math.abs(B[0]-A[0]),h=Math.abs(B[1]-A[1]),xx=Math.min(A[0],B[0]),yy=Math.min(A[1],B[1]);
  rect(xx,yy,w,h,'#263c42');rect(xx,yy+h-1,Math.max(2,w*.25),2,s.warm);rect(xx+w*.75,yy+h-1,Math.max(2,w*.25),2,s.warm);if(!d)line(p(x,y,z),p(x,y,z+9),s.edge,1,.38);
 }
 if(d&&rain){for(let i=0;i<76;i++){const x=(hash(i*5+8)*W+time*14)%W,y=(hash(i*11+1)*H+time*(52+hash(i)*35))%H;line([x,y],[x-2,y+5+hash(i+6)*5],i%4===0?s.warm:s.edge,1,.14+hash(i+8)*.12);}}
 // Foreground frame / pixel HUD; not interactive text.
 rect(0,0,W,2,s.edge,.32);rect(0,H-2,W,2,s.warm,.4);
}
export function canvasPainter(ctx){
 return {rect(x,y,w,h,c,a){ctx.globalAlpha=a;ctx.fillStyle=c;ctx.fillRect(x,y,w,h);},poly(pts,c,a){ctx.globalAlpha=a;ctx.fillStyle=c;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();},line(a,b,c,w,alpha){ctx.globalAlpha=alpha;ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();},text(x,y,v,c,size){ctx.globalAlpha=1;ctx.fillStyle=c;ctx.font='bold '+size+'px monospace';ctx.textAlign='center';ctx.fillText(v,x,y);}};
}
