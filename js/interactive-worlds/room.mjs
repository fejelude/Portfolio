import {rect,poly,line,label,mix} from './draw.mjs';
export function mount(api){
 const c=api.canvas(480,300,true),ctx=c.getContext('2d',{alpha:false});
 let night=true,rain=true,lamp=true,computer=true,cat=false,car=false,drawer=false;
 let hovered=null,rainLevel=1;
 const objects=[
 {id:'window',name:'Look outside',bounds:[37,49,103,86],act(){night=!night;api.discover('window',night?'Midnight has arrived.':'Good morning, little world!')}},
 {id:'computer',name:'Use computer',bounds:[232,78,144,73],act(){computer=!computer;api.discover('computer',computer?'Hello, world! The monitors are online.':'Okay fine, I’ll go to bed.');}},
 {id:'lamp',name:'Toggle lamp',bounds:[380,73,41,81],act(){lamp=!lamp;api.discover('lamp',lamp?'There we go. I can see my keyboard now.':'Lights out!');}},
 {id:'cat',name:'Pet cat',bounds:[153,191,74,48],act(){cat=true;api.discover('cat','Purr! You found the sleepy pixel cat.');}},
 {id:'car',name:'Inspect model car',bounds:[39,150,90,49],act(){car=!car;api.discover('car','I want one of these irl.');}},
 {id:'drawer',name:'Secret drawer',bounds:[362,166,51,42],act(){drawer=!drawer;api.say(drawer&&caught>=3?'You found my cat’s tiny space helmet!':drawer?'You found a tiny note: the cat knows the password hehe':'The drawer is closed.')}}
 ];
 function choose(o){o.act();api.invalidate()}
 for(const o of objects)api.button(o.name,()=>choose(o));
 api.button('Rain on',b=>{rain=!rain;b.textContent=rain?'Rain on':'Rain off';b.setAttribute('aria-pressed',String(rain));api.say(rain?'A little rain outside.':'The sky is clear now.')},true);
 function hit(e){
  const p=api.point(c,e);
  return objects.find(({bounds:[x,y,w,h]})=>p.x>=x&&p.x<=x+w&&p.y>=y&&p.y<=y+h);
 }
 function hover(o){if(o!==hovered){hovered=o;c.style.cursor=o?'pointer':'';api.invalidate()}}
 c.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')hover(hit(e))});
 c.addEventListener('pointerleave',()=>hover(null));
 // A scrolling finger should not toggle the object it first landed on.
 let press=null;
 c.addEventListener('pointerdown',e=>{if(e.button===0&&e.isPrimary)press={x:e.clientX,y:e.clientY,object:hit(e)}});
 c.addEventListener('pointerup',e=>{
  if(e.isPrimary&&press?.object&&press.object===hit(e)&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<10)choose(press.object);
  if(e.isPrimary)press=null;
 });
 c.addEventListener('pointercancel',()=>{press=null});
 function windowArt(t){
  rect(ctx,33,43,114,98,'#21172d');rect(ctx,38,48,104,88,night?'#201f41':'#779ad0');
  const sky=ctx.createLinearGradient(0,48,0,136);sky.addColorStop(0,night?'#171b39':'#91c3de');sky.addColorStop(1,night?'#69477b':'#f6c3aa');rect(ctx,40,50,100,84,sky);
  if(night){rect(ctx,112,58,12,12,'#efddba');rect(ctx,109,56,7,7,'#24213c');for(let i=0;i<13;i++)rect(ctx,44+(i*17)%91,54+(i*11)%37,1,1,'#eedffc')}
  else{rect(ctx,106,59,17,17,'#ffe5aa');rect(ctx,107,57,13,21,'#ffe5aa')}
  for(let i=0;i<10;i++){const x=40+i*10,h=12+(i*13)%30;rect(ctx,x,134-h,9,h,night?'#302b49':'#6d7b9f');for(let y=136-h;y<131;y+=6)if((i+y)%3!==0)rect(ctx,x+3,y,2,2,night?'#e4ae88':'#b3b8d6')}
  if(rainLevel>.01){
   const count={Low:15,Medium:25,High:40}[api.tier()]||25;
   ctx.save();ctx.globalAlpha=rainLevel;ctx.beginPath();ctx.rect(40,50,100,84);ctx.clip();
   for(let i=0;i<count;i++){
    const depth=i%4,x=40+(i*31+Math.floor(t*(3+depth)))%104,y=46+(i*17+Math.floor(t*(32+depth*10)))%94;
    line(ctx,x,y,x-1-depth*.3,y+4+depth,night?'#98b1dc99':'#d6e9f4aa');
   }
   ctx.restore();
  }
  rect(ctx,87,49,5,86,'#483954');rect(ctx,40,91,100,4,'#483954');rect(ctx,35,134,110,5,'#987caa');
  rect(ctx,29,40,122,4,'#b69bd0');for(let i=0;i<4;i++){rect(ctx,29+i*5,44,4,96,i%2?'#634c89':'#8467a9');rect(ctx,132+i*5,44,4,96,i%2?'#634c89':'#8467a9')}
 }
 let caught=0,show=false;
 const star=api.button('Catch a star',()=>{
   if(show){
     caught++;
     api.say(caught===3?'psst. check the drawer now :3':'Got one! '+caught+' / 3');
     api.beep();
   }else{next=clock;api.say('Look by the window!')}
   show=false;
 });
 let clock=0,next=0;
 function draw(dt,t){
  clock+=dt;
  if(clock>=next){show=true;next=clock+3.8}
  if(dt&&clock>next-2)show=false;
  const text=show?'✦ Catch it!':'Catch a star';
  if(star.textContent!==text)star.textContent=text;
  rainLevel=dt>0?mix(rainLevel,Number(rain),1-Math.exp(-dt*5)):Number(rain);
  const bg=ctx.createLinearGradient(0,0,480,300);bg.addColorStop(0,night?'#161226':'#675c86');bg.addColorStop(1,night?'#26172f':'#c6a6bd');rect(ctx,0,0,480,300,bg);
  poly(ctx,[[18,36],[218,9],[218,184],[18,218]],night?'#3a2b4d':'#8f7696');poly(ctx,[[218,9],[460,47],[460,216],[218,184]],night?'#473255':'#a186a5');poly(ctx,[[18,218],[218,184],[460,216],[271,292]],night?'#574052':'#b08a83');
  // Staggered floorboards terminate at the sides of the room.
  for(let i=0;i<10;i++){
   const u=i/10,ax=mix(18,271,u),ay=mix(218,292,u),bx=mix(218,460,u),by=mix(184,216,u);
   line(ctx,ax,ay,bx,by,night?'#493649':'#9c7780');
   const joint=i%2?.34:.65,v=(i+1)/10;
   const nextX=mix(mix(18,271,v),mix(218,460,v),joint),nextY=mix(mix(218,292,v),mix(184,216,v),joint);
   line(ctx,mix(ax,bx,joint),mix(ay,by,joint),nextX,nextY,night?'#493649':'#9c7780');
  }
  line(ctx,218,10,218,183,'#211729',3);line(ctx,20,216,218,184,'#a080a6',3);line(ctx,218,184,459,216,'#a080a6',3);
  windowArt(t);
  // The two-by-two window falls across the floor beyond the foot of the bed.
  for(let row=0;row<2;row++)for(let col=0;col<2;col++){
   const x=102+col*27+row*18,y=214-col*5+row*9;
   poly(ctx,[[x,y],[x+25,y-4],[x+39,y+3],[x+15,y+8]],night?'#b9cbff18':'#ffe9c65e');
  }
  // A trailing pothos on the shelf and contact shadows beneath the furniture.
  line(ctx,201,51,203,78,'#708a83',2);
  for(let i=0;i<5;i++){const x=202+i%2*3,y=56+i*5;rect(ctx,x-4,y,5,3,'#91ac96');rect(ctx,x+2,y+2,4,3,'#526e72')}
  poly(ctx,[[29,168],[92,205],[174,183],[101,153]],'#241a343f');
  poly(ctx,[[228,196],[287,233],[438,224],[382,191]],'#231b3338');
  // Wall shelf and books.
  rect(ctx,154,54,48,5,'#21192d');rect(ctx,156,51,45,4,'#a88ab6');for(let i=0;i<6;i++){const h=11+(i*7)%11;rect(ctx,158+i*7,51-h,5,h,['#c28cbc','#799cb6','#e5bb8e'][i%3]);rect(ctx,159+i*7,53-h,3,1,'#e7d5ef')}
  rect(ctx,403,50,34,25,'#241b33');rect(ctx,406,53,28,19,'#b397d0');label(ctx,'>_',410,66,'#392a54',12);
  // Two paper prints hang from a wire above the screens.
  line(ctx,262,43,330,55,'#2b2237');rect(ctx,261,42,2,3,'#c19caf');rect(ctx,329,54,2,3,'#c19caf');
  for(let i=0;i<2;i++){
   const x=269+i*32,y=47+i*6;
   rect(ctx,x+2,y+2,22,23,'#2a21384a');rect(ctx,x,y,22,23,'#d6c6d2');
   rect(ctx,x+2,y+2,18,16,i?'#9ba8ba':'#8890b2');
   poly(ctx,[[x+2,y+17],[x+9,y+8],[x+14,y+13],[x+20,y+9],[x+20,y+18],[x+2,y+18]],i?'#637983':'#746489');
   rect(ctx,x+4,y+5,3,3,i?'#f3debd':'#ded1eb');rect(ctx,x+10,y-3,3,5,'#8c7287');
  }
  // Bed with pixel blanket and pillow.
  poly(ctx,[[25,145],[100,132],[167,166],[90,190]],'#211a31');poly(ctx,[[25,143],[100,130],[167,163],[90,183]],'#876aa9');poly(ctx,[[25,143],[90,183],[90,202],[25,162]],'#483453');poly(ctx,[[90,183],[167,163],[167,181],[90,202]],'#39283e');
  poly(ctx,[[28,141],[67,134],[95,148],[56,159]],'#e7d1ed');poly(ctx,[[65,149],[100,136],[164,164],[91,179]],'#b58dca');for(let i=0;i<4;i++)line(ctx,70+i*11,151+i*5,108+i*11,138+i*5,'#8f65ae',2);
  // Rug and low display table.
  poly(ctx,[[114,210],[232,191],[325,226],[204,269]],'#302846');poly(ctx,[[122,211],[232,197],[313,227],[204,262]],'#77578d');poly(ctx,[[133,212],[232,202],[298,227],[204,255]],'#513964');
  rect(ctx,35,169,94,7,'#a98bb6');rect(ctx,40,176,5,22,'#422e50');rect(ctx,116,176,5,19,'#422e50');
  // Tiny model car.
  poly(ctx,[[49,161],[60,153],[81,151],[91,155],[110,158],[117,165],[112,171],[49,171]],'#d68db9');
  poly(ctx,[[62,155],[80,153],[91,158],[59,158]],'#322541');rect(ctx,50,163,62,5,'#eab0d6');rect(ctx,55,168,12,5,'#241c32');rect(ctx,97,168,12,5,'#241c32');rect(ctx,111,161,5,3,car?'#fff4bd':'#9d799d');
  if(car){poly(ctx,[[116,160],[155,155],[155,171],[116,165]],'#f8dfaa22')}
  // Desk, PC tower, two monitors and keyboard.
  poly(ctx,[[218,137],[369,123],[441,151],[286,169]],'#ad86ac');poly(ctx,[[218,137],[286,169],[286,178],[218,146]],'#6d4d73');poly(ctx,[[286,169],[441,151],[441,160],[286,178]],'#77577f');
  rect(ctx,225,146,7,54,'#44304d');rect(ctx,280,175,7,57,'#44304d');rect(ctx,426,161,7,61,'#44304d');
  rect(ctx,250,80,59,45,'#221b31');rect(ctx,255,85,49,35,computer?'#243750':'#15101d');rect(ctx,316,86,58,44,'#221b31');rect(ctx,321,91,48,34,computer?'#26314c':'#15101d');rect(ctx,276,126,8,13,'#211a2e');rect(ctx,264,138,32,4,'#211a2e');rect(ctx,340,130,8,8,'#211a2e');rect(ctx,331,139,27,4,'#211a2e');
  if(computer){
   for(let i=0;i<7;i++)rect(ctx,260+(i%3)*3,89+i*4,9+(i*13)%28,2,['#9fb6ef','#d9a6e7','#83cbbd'][i%3]);
   rect(ctx,323,93,44,3,'#44395a');rect(ctx,325,94,2,1,'#efabb9');
   for(let i=0;i<14;i++){const h=3+Math.round(8*(1+Math.sin(t*1.5+i*.6))*.5+4*Math.sin(i*.9)**2);rect(ctx,325+i*3,120-h,2,h,i<8?'#83cbbd':'#a897f5')}
   if(Math.floor(t*2)%2===0)rect(ctx,287,113,3,2,'#efdefa');
  }
  poly(ctx,[[272,150],[325,145],[344,154],[291,160]],'#252035');for(let i=0;i<7;i++)rect(ctx,281+i*6,151,4,2,'#b99bdc');
  // Ceramic mug, handle and the dark lip of the desktop.
  rect(ctx,362,137,8,9,'#c39faa');rect(ctx,363,137,6,2,'#695160');rect(ctx,370,139,3,5,'#c39faa');rect(ctx,370,140,2,2,'#82637b');
  line(ctx,289,169,438,152,'#dbb0c4');
  rect(ctx,392,114,29,39,'#2a223b');rect(ctx,397,119,19,26,'#4d3867');rect(ctx,401,123,11,11,'#a893e3');rect(ctx,403,125,7,7,'#403455');rect(ctx,408,141,5,2,'#e2bfef');
  // Desk lamp and warm light.
  rect(ctx,395,79,4,41,'#d4b4a4');rect(ctx,387,119,21,4,'#cbb0a2');poly(ctx,[[389,78],[409,78],[417,97],[381,97]],lamp?'#ffe0b2':'#806d99');rect(ctx,382,96,34,3,'#bda0a6');
  if(lamp){const glow=ctx.createRadialGradient(399,105,2,399,105,74);glow.addColorStop(0,'#ffd4a744');glow.addColorStop(1,'#ffd4a700');rect(ctx,325,31,147,148,glow);}
  // Chair.
  rect(ctx,304,174,30,27,'#4a345f');rect(ctx,309,178,20,18,'#9276bf');rect(ctx,309,202,20,6,'#b89ad8');rect(ctx,316,208,5,18,'#29213c');line(ctx,304,227,334,225,'#29213c',4);
  // Drawers, optional note.
  rect(ctx,365,170,47,36,'#4d3557');for(let i=0;i<3;i++){rect(ctx,369,173+i*11,39,9,'#99769b');rect(ctx,386,176+i*11,7,2,'#e5c2de')}
  if(drawer){rect(ctx,362,166,46,18,'#e7d5d4');label(ctx,'keep going :)',365,176,'#49345d',5)}
  // Cat, stepped tail and tiny blink.
  const cy=(cat?205:211)+Math.round(Math.sin(t*1.8));
  rect(ctx,168,233,48,3,'#352841');rect(ctx,171,cy+9,43,14,'#967972');rect(ctx,176,cy+5,32,16,'#d3af9d');
  rect(ctx,191,cy+5,3,7,'#a47e72');rect(ctx,198,cy+5,3,5,'#a47e72');rect(ctx,188,cy+19,8,4,'#ead0b5');
  rect(ctx,164,cy+1,23,15,'#e9c8b3');rect(ctx,163,cy+5,25,9,'#e9c8b3');rect(ctx,167,cy+15,17,3,'#e9c8b3');
  poly(ctx,[[164,cy+4],[164,cy-5],[172,cy+2]],'#e9c8b3');poly(ctx,[[179,cy+2],[187,cy-5],[187,cy+4]],'#e9c8b3');
  rect(ctx,166,cy-1,2,3,'#cb91aa');rect(ctx,183,cy-1,2,3,'#cb91aa');
  if(cat&&Math.floor(t*3)%5!==0){rect(ctx,170,cy+7,2,5,'#3e2b47');rect(ctx,181,cy+7,2,5,'#3e2b47')}else{rect(ctx,169,cy+9,4,1,'#3e2b47');rect(ctx,180,cy+9,4,1,'#3e2b47')}
  rect(ctx,160,cy+12,6,1,'#c7acaa');rect(ctx,185,cy+12,6,1,'#c7acaa');rect(ctx,176,cy+13,3,2,'#da8caa');
  const tip=Math.round(2*Math.sin(t*2));rect(ctx,205,cy+12,12,5,'#c49e99');rect(ctx,214,cy+6+tip,5,10-tip,'#c49e99');rect(ctx,216,cy+3+tip,5,5,'#b48d83');
  if(cat){label(ctx,'♥',190,cy-7,'#f1a1ca',13)}else label(ctx,'z z',194,cy-7-Math.floor(t*2)%3,'#d7b9f2',9);
  label(ctx,(night?'23:59':'08:14')+' / '+(rain?'RAIN':'CLEAR'),17,21,'#edd8ef',9);
  if(show){const x=80+24*Math.sin(clock*2),y=72+10*Math.cos(clock*3);rect(ctx,x-4,y,9,1,'#ffe5ab');rect(ctx,x,y-4,1,9,'#fff4ad');rect(ctx,x-1,y-1,3,3,'#fff')}
  if(caught>=3&&drawer){ctx.strokeStyle='#bffcff';ctx.beginPath();ctx.arc(176,cy+7,21,0,7);ctx.stroke();rect(ctx,157,cy+22,38,3,'#d6b2fc')}
  if(hovered){
   const [x,y,w,h]=hovered.bounds;
   for(const [px,py,sx,sy] of [[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]]){
    line(ctx,px,py,px+sx*5,py,'#f0cae9');line(ctx,px,py,px,py+sy*5,'#f0cae9');
   }
  }
  label(ctx,hovered?hovered.name:'tap objects or use the controls below',17,287,'#f1d8ef',8);
 }
 return {draw};
}
