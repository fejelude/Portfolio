// Drawn on a native pixel grid. The brand marks live beside the illustrations.
export const STUDIES = {
  engines: [
    ['Building with blocks','#35bbff'], ['Making terrain','#d1e5f4'], ['Setting up a shot','#b8a9ff']
  ],
  workflow: [
    ['Live editor','#65c8ff'], ['Branch and merge','#b6dcff'], ['Studio sync','#f58c8e'],
    ['Mesh inspection','#b2e7ef'], ['Code to interface','#d6c5fb'], ['Connecting ideas','#a8f3d7'],
    ['Claude','#f3a778'], ['Gemini','#9babff']
  ],
  experiments: [
    ['Hypercar assembly','#ff946c'], ['Exploded watch movement','#eec490'], ['Elevated city construction','#e9a7fc'],
    ['World formation','#83e8d6'], ['Trying stuff out','#f9b790']
  ]
};
const W=216,H=112,TAU=2*Math.PI;
const clamp=n=>Math.max(0,Math.min(1,n));
const ramp=(p,from,to)=>clamp((p-from)/(to-from));
const ease=p=>p*p*(3-2*p);

function kit(c){
  function polygon(points,color,edge){
    c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(Math.round(x)+.5,Math.round(y)+.5):c.moveTo(Math.round(x)+.5,Math.round(y)+.5));
    c.closePath();
    if(color){c.fillStyle=color;c.fill();}
    if(edge){c.strokeStyle=edge;c.stroke();}
  }
  function line(points,color){
    c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(Math.round(x)+.5,Math.round(y)+.5):c.moveTo(Math.round(x)+.5,Math.round(y)+.5));
    c.strokeStyle=color;c.stroke();
  }
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
  function disc(x,y,r,color,edge){
    polygon(Array.from({length:24},(_,i)=>[x+r*Math.cos(TAU*i/24),y+r*Math.sin(TAU*i/24)]),color,edge);
  }
  return {polygon,line,rect,disc};
}

function stage(c,g,t,tone){
  g.rect(0,0,W,H,'#091222');
  g.rect(1,1,W-2,H-2,'#101b31');
  for(let i=0;i<26;i++)g.rect(12+(i*71)%195,9+(i*37)%52,i%9===0?2:1,1,i%4===0?'#3c5e83':'#273b5c');
  const stroke='#2c4260';
  for(let i=-4;i<=4;i++)g.line([[108+i*12,64],[108+i*34,106]],stroke);
  for(const y of [66,71,77,85,94,106])g.line([[8,y],[208,y]],stroke);
  for(const [x,y] of [[8,8],[202,8],[8,98],[202,98]]){
    g.rect(x,y,6,1,tone);g.rect(x,y,1,6,tone);
  }
  g.rect(16,16,12+Math.floor(7*Math.sin(t*1.8)),1,tone);
  g.rect(16,19,8,1,'#527091');
  g.rect(183,16,10,1,'#527091');
  g.rect(183,19,16,1,tone);
}

function prism(g,x,y,w,d,h,colors,wire=false){
  const roof=[[x,y-h],[x+w,y-h-d],[x+w+d,y-h],[x+d,y-h+d]];
  g.polygon([roof[0],roof[3],[x+d,y+d],[x,y]],wire?null:colors[1],colors[1]);
  g.polygon([roof[3],roof[2],[x+w+d,y],[x+d,y+d]],wire?null:colors[2],colors[2]);
  g.polygon(roof,wire?null:colors[0],colors[0]);
}

const construction = [
  [57,78,22,12,22],[71,62,20,13,21],[91,54,22,10,16],[113,61,22,12,30],
  [133,75,22,12,22],[104,83,23,12,12],[78,87,18,10,10]
];
function blocks(g,t,p,tone){
  prism(g,50,83,84,19,4,['#2c5682','#1a2e50','#2e415c']);
  construction.forEach(([x,y,w,d,h],i)=>{
    const a=ease(ramp(p,i*.061,i*.061+.36));
    if(!a)return;
    prism(g,x,y-(1-a)*32+Math.sin(a*12)*(1-a)*6,w,d,h,[tone,'#274f86','#3574a4'],a<.44);
    if(a>.88)for(let k=1;k<4;k++)g.rect(x+d+5+k*4,y-h+5+k%2*3,2,3,'#a2eafa');
  });
  for(let i=0;i<7;i++)g.rect(54+i*18,37+Math.sin(t*2+i)*9,2,2,tone);
}

function tower(g,x,y,width,height,color,wire){
  const d=Math.max(5,Math.round(width*.26));
  prism(g,x,y,width,d,height,[color,'#3c5072','#223955'],wire);
  if(wire)return;
  for(let row=7;row<height-5;row+=6)for(let col=5;col<width-1;col+=5){
    if((row+col+x)%7!==0)g.rect(x+d+col,y-height+d+row-col*d/width,2,2,(row+col)%4?'#69afc8':'#ffc19a');
  }
  g.line([[x+d,y-height+d],[x+d,y+d]],color);
  if(height>38)g.line([[x+width*.65,y-height-4],[x+width*.65,y-height-13]],color);
}
function metropolis(g,t,p,tone,cinema=false){
  const towers=[[48,76,24,28],[73,67,18,39],[92,60,26,28],[118,65,24,45],[145,76,26,35],[107,84,20,23],[65,88,20,18]];
  g.polygon([[31,85],[101,54],[185,81],[108,105]],'#18304c',tone);
  towers.forEach(([x,y,w,h],i)=>{
    const a=ramp(p,.09+i*.06,.48+i*.06);
    if(a>0)tower(g,x,y,w,Math.max(2,h*ease(a)),i%3===1?tone:'#67aed4',cinema&&a<.74);
  });
  g.line([[22,96],[72,79],[118,85],[202,68]],'#557fa5');
  g.line([[22,94],[72,77],[118,83],[202,66]],tone);
  const route=(t*.19)%1;
  g.rect(120+route*74,81-route*15,9,2,'#fdf0d8');
}

function mineral(g,t,p,tone,wireOnly=false){
  const elevation=26*(1-ease(p));
  const points=[[-17,-16,3],[15,-14,-6],[21,9,8],[-11,16,9],[-22,2,-8],[9,20,-5],[0,-2,27]];
  const turn=t*.62;
  const vertices=points.map(([x,y,z])=>[
    108+x*Math.cos(turn)+z*Math.sin(turn),
    48+y+(z*Math.cos(turn)-x*Math.sin(turn))*.28-elevation
  ]);
  const faces=[[0,1,6],[1,2,6],[2,3,6],[3,4,6],[4,0,6],[2,3,5],[0,1,4]];
  const solid=!wireOnly||Math.cos(t*1.3)>-.14;
  faces.forEach((face,i)=>g.polygon(face.map(j=>vertices[j]),solid?['#416380','#7297a8','#a4bbc8','#597b9c','#2c4867'][i%5]:null,tone));
}
function terrain(g,t,p,tone){
  const tiles=[[61,79,32,12,8],[88,69,33,12,9],[117,68,28,12,11],[136,79,16,10,6],[79,87,34,14,7],[109,88,28,14,8]];
  tiles.forEach(([x,y,w,d,h],i)=>{
    const a=ease(ramp(p,i*.06,.4+i*.06));
    if(a>0)prism(g,x,y,w,d,h*a,['#649b9d','#364d6a','#41677c'],a<.45);
  });
  mineral(g,t,p,tone);
}

function editor(g,t,p,tone,cursor=false){
  g.rect(39,21,137,67,'#080d18');
  g.rect(42,24,131,60,'#243b58');
  g.rect(44,32,29,50,'#16253e');
  g.rect(75,32,96,50,'#0d192c');
  for(let i=0;i<3;i++)g.rect(47+5*i,27,2,2,['#ff9d9f','#f4d286','#8de8c8'][i]);
  for(let i=0;i<6;i++)g.rect(48+i%2*4,38+i*6,15-i%3*3,1,'#647995');
  for(let i=0;i<7;i++){
    const x=82+i%3*5,y=37+i*6;
    const n=Math.floor((17+(i*9)%32)*ramp(p,i*.065,i*.065+.28));
    g.rect(x,y,n,2,[tone,'#d0a1ff','#d4dc8d'][i%3]);
    if(cursor&&n>2)g.rect(x+n+4,y,Math.min(86-x,n*.55),1,'#6e91b0');
  }
  if(Math.sin(t*6)>=0)g.rect(115,74,2,6,tone);
  g.polygon([[34,88],[178,88],[187,95],[29,95]],'#415772','#798cac');
  if(cursor){
    const x=139+Math.sin(t*1.6)*19;
    g.polygon([[x,58],[x,79],[x+5,74],[x+10,81],[x+13,79],[x+8,72],[x+16,72]],'#eff3ff','#1f3954');
  }
}
function branchGraph(g,t,p,tone){
  const points=[[41,71],[65,71],[92,71],[128,71],[152,71],[175,71],[88,48],[110,48],[131,48],[108,89],[135,89]];
  const links=[[0,1],[1,2],[2,3],[3,4],[4,5],[1,6],[6,7],[7,8],[8,4],[2,9],[9,10],[10,4]];
  links.forEach(([a,b],i)=>{
    const q=ramp(p,.06+i*.041,.30+i*.045),[x,y]=points[a],[u,v]=points[b];
    if(q>0)g.line([[x,y],[x+(u-x)*q,y+(v-y)*q]],i<5?tone:i<9?'#a68df3':'#e6a376');
  });
  points.forEach(([x,y],i)=>{
    if(p>.08+i*.05){
      g.disc(x,y,4,'#132440',tone);
      if(Math.floor(t*3)%points.length===i)g.disc(x,y,2,'#ecffff');
    }
  });
}
function syncArt(g,t,p,tone){
  for(const x of [29,116]){
    g.rect(x,36,70,43,'#314963');g.rect(x+3,40,64,34,'#10243f');
    g.rect(x+30,79,10,7,'#668199');g.rect(x+19,86,33,2,'#87a5b4');
  }
  for(let i=0;i<5;i++)g.rect(37+i%2*5,47+i*5,31-i%3*5,2,i%2?tone:'#90a5f4');
  for(let i=0;i<3;i++)if(p>i*.2)prism(g,130+i*10,65-i*3,13,6,7+i*3,[tone,'#4f568d','#98669c']);
  g.line([[87,58],[116,58]],tone);
  g.rect(87+t*29%25,56,4,4,'#fff1da');
}
function nodes(g,t,p,tone,amber=false){
  const rings=amber?[19,32,44]:[21,39];
  const points=rings.flatMap((radius,ring)=>Array.from({length:6},(_,i)=>{
    const a=i*TAU/6+ring*.51+(ring%2?1:-1)*t*.20;
    return [108+Math.cos(a)*radius*1.6,56+Math.sin(a)*radius*.78];
  }));
  points.forEach((pt,i)=>{
    if(p<i*.032)return;
    g.line([pt,points[(i+1)%6+Math.floor(i/6)*6]],i%2?tone:'#59476e');
    g.line([pt,points[i%6]],'#536d8e');
    g.disc(...pt,2+i%2,tone);
  });
  g.disc(108,56,amber?13:9,'#263957',tone);
  g.disc(108,56,4,'#ffe9cf');
}
function star(g,x,y,size,tone){
  g.polygon([[x,y-size],[x+size*.23,y-size*.23],[x+size,y],[x+size*.23,y+size*.23],
    [x,y+size],[x-size*.23,y+size*.23],[x-size,y],[x-size*.23,y-size*.23]],tone);
}
function gemini(g,t,p,tone){
  const colors=[tone,'#82dbff','#caa5ff','#89f2df','#f5bf98'];
  for(let i=0;i<17;i++){
    if(p<i*.041)continue;
    const a=i*2.399+t*.35;
    const r=15+i*2.84;
    star(g,108+Math.cos(a)*r*1.41,55+Math.sin(a)*r*.58,2+i%3,colors[i%5]);
  }
  star(g,108,53,28,tone);
  star(g,108,53,19,'#d0c4ff');
  star(g,108,53,9,'#fff3f5');
}
function hypercar(g,t,p,tone){
  const wire=p<.53, easeOut=ease(ramp(p,.31,.89));
  const body=[[29,72],[39,61],[67,56],[83,42],[119,39],[142,50],[171,52],[186,60],[191,74],[165,82],[47,83]];
  for(const [x,r] of [[61,13],[155,15]]){
    const y=77+(1-easeOut)*11;
    g.disc(x,y,r,'#0a101a',wire?'#a17a90':'#687b96');
    g.disc(x,y,r-5,'#303d56','#afbcd0');g.disc(x,y,3,tone);
    for(let s=0;s<5;s++){
      const a=s*TAU/5+t*.42;g.line([[x,y],[x+Math.cos(a)*(r-5),y+Math.sin(a)*(r-5)]],'#c2b3ae');
    }
  }
  g.polygon([[27,83],[52,86],[167,86],[192,77],[184,84],[166,89],[44,89]],'#101827','#40536e');
  g.polygon(body,wire?null:'#a65359',tone);
  g.polygon([[39,62],[68,57],[91,47],[120,44],[143,52],[171,53],[183,58],[142,63],[97,64],[55,72]],wire?null:'#e9876f',tone);
  g.polygon([[74,56],[86,44],[119,41],[132,48],[111,54]],wire?null:'#314456','#f9b68f');
  g.polygon([[142,58],[162,55],[176,57],[165,62]],'#202b43','#f2ae91');
  g.polygon([[27,70],[38,68],[49,69],[44,74],[29,76]],'#faf0cc',tone);
  g.line([[71,72],[91,69],[126,65],[144,66]],'#ffca9a');
  g.line([[85,77],[134,75],[141,69]],'#613646');
  g.polygon([[74,76],[90,68],[134,65],[124,72],[98,79]],wire?null:'#553e55','#b66670');
  g.line([[77,75],[95,70],[122,67]],'#f6b18d');
  g.polygon([[174,62],[185,60],[190,67],[176,69]],'#3b283e','#d68881');
  g.rect(181,63,7,2,'#ffb39a');
  for(const [x,y] of [[80,80],[84,79],[88,78]])g.rect(x,y,2,1,'#ea9678');
  g.line([[161,47],[174,44],[190,47],[183,50],[162,49]],tone);
  if(wire)for(let x=49;x<180;x+=14)g.line([[x,54],[x-16,82]],'#ba7792');
}
function watch(g,t,p,tone){
  const lift=Math.sin(Math.PI*p)*19;
  g.polygon([[82,68],[46,90],[37,103],[54,105],[98,80]],'#273b61','#6c90b6');
  g.polygon([[124,48],[166,23],[182,25],[179,37],[138,62]],'#273b61','#6c90b6');
  for(const [r,y,col] of [[33,76,'#c78665'],[32,72,'#657da9'],[29,65-lift,'#1b4168']]){
    const points=Array.from({length:30},(_,i)=>[108+Math.cos(TAU*i/30)*r, y+Math.sin(TAU*i/30)*r*.53]);
    g.polygon(points,col,tone);
  }
  for(const [x,y,r] of [[93,63-lift,9],[112,58-lift*1.3,12],[126,67-lift,7]]){
    g.disc(x,y,r,'#b3836a',tone);
    for(let j=0;j<10;j++){
      const a=j*TAU/10+t*(x===112?1:-1);
      g.rect(x+Math.cos(a)*r-1,y+Math.sin(a)*r-1,2,2,tone);
    }
    g.disc(x,y,r*.57,'#473b53','#e3ba8b');
    for(let j=0;j<4;j++){const a=j*TAU/4+t*(x===112?1:-1);g.line([[x+Math.cos(a)*2,y+Math.sin(a)*2],[x+Math.cos(a)*r*.76,y+Math.sin(a)*r*.76]],'#d4aa7f');}
    g.disc(x,y,2,'#f87a99');
  }
  for(let i=0;i<12;i++){const a=i*TAU/12;g.line([[108+Math.cos(a)*25,65-lift+Math.sin(a)*13],[108+Math.cos(a)*28,65-lift+Math.sin(a)*15]],i%3===0?'#fff0c8':'#b18c77');}
  g.line([[108,67-lift],[118,62-lift],[121,60-lift]],'#f9e4bb');
  const hand=t*TAU/12;g.line([[108,67-lift],[108+Math.cos(hand)*21,67-lift+Math.sin(hand)*12]],'#f2a4a3');
}
function planet(g,c,t,p,tone){
  const r=31*ease(ramp(p,.02,.62));
  if(r<2)return;
  const shape=Array.from({length:38},(_,i)=>[108+Math.cos(TAU*i/38)*r,55+Math.sin(TAU*i/38)*r]);
  g.polygon(shape,'#245181',tone);
  c.save();c.clip();
  for(let i=0;i<8;i++){
    const x=78+(i*25+t*5)%62,y=32+(i*17)%48;
    g.polygon([[x-15,y],[x-4,y-5],[x+5,y-2],[x+13,y-4],[x+13,y+2],[x+4,y+7],[x-2,y+5],[x-11,y+7]],i%3?'#4ebda3':'#94d1a8');
  }
  for(let i=0;i<7;i++)g.line([[82,40+i*5],[135,41+i*5]],i%3?'#3b91b0':'#5ecdaa');
  c.restore();
  g.line([[55,67],[74,76],[101,75],[147,56],[159,43]],'#b7c6ef');
  for(let i=0;i<5;i++)star(g,60+i*24,25+12*Math.sin(i*3+t*.4),2+i%2,tone);
}
function fabrication(g,t,p,tone){
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    const radius=27+36*(1-ease(ramp(p,i*.045,.65+i*.04)));
    const x=108+Math.cos(a)*radius,y=61+Math.sin(a)*radius*.58;
    g.line([[108,61],[x,y]],'#61658a');
    g.polygon([[x,y-12],[x+11,y-4],[x+8,y+8],[x-8,y+8],[x-11,y-4]],p>.33?'#816b91':'#192e55',tone);
  }
  g.disc(108,61,15,'#383653',tone);
  star(g,108,60,10,'#ffe4ae');
  for(let i=0;i<4;i++){const a=i*TAU/4+t*.3;g.line([[108+Math.cos(a)*17,61+Math.sin(a)*10],[108+Math.cos(a)*25,61+Math.sin(a)*16]],'#f3cfb2');}
  g.rect(58+(t*33)%94,87,12,1,tone);
}

export function drawStudy(c,group,index,time,resting=false){
  const g=kit(c),tone=STUDIES[group][index][1];
  const p=resting?1:ease(ramp(time,0,1.7));
  stage(c,g,time,tone);
  if(group==='engines'){
    [blocks,terrain,(g,t,p,tone)=>metropolis(g,t,p,tone,true)][index](g,time,p,tone);
  }else if(group==='workflow'){
    [editor,branchGraph,syncArt,(g,t,p,tone)=>mineral(g,t,p,tone,true),
      (g,t,p,tone)=>editor(g,t,p,tone,true),nodes,(g,t,p,tone)=>nodes(g,t,p,tone,true),gemini][index](g,time,p,tone);
  }else{
    [hypercar,watch,metropolis,(g,t,p,tone)=>planet(g,c,t,p,tone),fabrication][index](g,time,p,tone);
  }
}

// Project the interaction into the illustration's native pixel grid.
export function interactStudy(ctx,group,index,motion,time,tone){
 const g=kit(ctx),{x,y,energy}=motion;
 if(group==='engines'){
  if(index===0){
   // Studs and the wire outline of the next snapped block.
   const u=52+Math.round(x/14)*14,v=45+Math.round(y/8)*8;
   const pos=Math.min(164,Math.max(34,u-56));
   prism(g,pos,v-44,17,9,11+energy*8,[tone,'#336291','#489cb9'],energy<.06);
  }else if(index===1){
   for(let i=0;i<7;i++){
    const pts=[];
    for(let j=0;j<=40;j++){
     const u=j*4+28,v=68+i*4;
     const fall=Math.exp(-((u-x)**2+(v-y)**2)/900);
     pts.push([u,v-(20+energy*18)*fall+3*Math.cos(j*.33+i*.6+time)]);
    }
    g.line(pts,i===2?tone:'#89e4c666');
   }
  }else{
   g.polygon([[x,y],[x-20,93],[x+26,93]],'#edd2ff29');
   g.disc(x,y,3,'#fff',tone);
  }
 }else if(index===0||index===4){
  const row=35+Math.max(0,Math.min(6,Math.round((y-35)/6)))*6;
  g.rect(76,row,94,5,tone+'38');
  g.rect(Math.max(78,Math.min(167,x)),row,1,5,'#fff');
 }else if(index===1||index===2){
  const stream=index===1?48:56;
  for(let i=0;i<5;i++){
   const u=46+((time*38+i*26)%125);
   g.rect(u,stream+Math.sin(i+time)*3,4,3,tone);
  }
  g.line([[x,y],[x,stream],[153,stream]],'#ebf4ff88');
 }else if(index===3){
  const a=Math.max(34,Math.min(180,x));
  g.line([[a,23],[a,91]],tone);
  for(let j=0;j<9;j++)g.rect(a-3,24+j*8,6,1,'#baffff');
 }else{
  for(let j=0;j<index;j++){
   const a=j/index*TAU+time*.7,r=26+energy*21+Math.sin(a*3)*8;
   const u=108+r*Math.cos(a),v=56+.72*r*Math.sin(a);
   g.line([[x,y],[u,v]],tone+'65');g.rect(u,v,2,2,tone);
  }
 }
}
