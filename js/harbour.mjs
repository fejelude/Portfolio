// Draw the fixed parts of each skyline once at window resolution. Nearby lights,
// trains, boats and the water surface are sampled again as the camera travels.
export const stops=[
 {name:'Tokyo',local:'東京',lang:'ja',sky:['#0c123b','#433368','#d85b82','#ffac70'],neon:'#ff7343',cool:'#69e9ff',mist:'#bf658a',moon:345},
 {name:'Hong Kong',local:'香港',lang:'zh-Hant',sky:['#040e21','#07364b','#18707f','#dd9373'],neon:'#ff5e76',cool:'#53ffde',mist:'#53bdb6',moon:967},
 {name:'Shanghai',local:'上海',lang:'zh-Hans',sky:['#120c30','#332371','#994189','#f193aa'],neon:'#ff539f',cool:'#60ccff',mist:'#a578de',moon:915}
];
const tau=2*Math.PI,{cos,sin,abs,floor}=Math;
const W=1280,H=720,water=471;
function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
function surface(w,h,scale=1){
 const el=document.createElement('canvas');
 el.width=Math.round(w*scale);el.height=Math.round(h*scale);
 const c=el.getContext('2d');c.scale(scale,scale);return c;
}
function shade(c,y,h,...stops){
 const g=c.createLinearGradient(0,y,0,y+h);
 stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
}
function fill(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function path(c,color,line,...points){
 c.beginPath();
 for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
 if(line){c.lineWidth=line;c.strokeStyle=color;c.stroke()}
 else{c.closePath();c.fillStyle=color;c.fill()}
}
function orb(c,x,y,r,col){
 c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function halo(c,x,y,r,col,strength=1){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,col);g.addColorStop(.26,col+'77');g.addColorStop(1,col+'00');
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=strength;fill(c,x-r,y-r,r*2,r*2,g);c.restore();
}
function neon(c,col,w,...points){
 c.save();c.shadowBlur=9;c.shadowColor=col;
 path(c,col,w*1.8,...points);c.shadowBlur=0;path(c,'#fff6db',w*.5,...points);c.restore();
}
function sky(c,p,i,r){
 fill(c,-100,0,1480,water+10,shade(c,0,water,...p.sky));
 const x=p.moon,y=162;
 for(let k=0;k<370;k++){
  const u=r()*1400-60,v=r()*292;
  orb(c,u,v,r()**3*1.3+.25,'#d3eeff9c');
 }
 halo(c,x,y,239,p.neon,.63);halo(c,x,y,125,'#ffb090',.5);
 orb(c,x,y,53,shade(c,y-53,106,'#fffde6',i===1?'#97fbff':'#ffba81'));
 for(let j=0;j<75;j++){
  const u=r()*1480-100,v=100+r()*243;
  c.save();c.translate(u,v);c.scale(1,.015+r()*.044);
  halo(c,0,0,45+r()*235,i===1?'#98becf':'#ffae98',.1+r()*.26);c.restore();
 }
 for(let k=0;k<3;k++){
  const pts=[];
  for(let u=-120;u<1420;u+=3){
   const peak=i===0?68*Math.exp(-(((u-355)/127)**2)):0;
   const v=343+36*k+(i===1?41:14)*sin(u*.013+2*k)+12*cos(u*.029+k)+5*sin(u*.073)+r()*4-peak;
   pts.push(u,v);
  }
  path(c,['#211e47a3','#171d3fb3','#151933'][k],0,-130,480,...pts,1450,480);
 }
 if(i===0){
  path(c,'#4d3463',0,50,394,231,314,307,257,327,254,350,257,428,316,641,396);
  path(c,'#f5acaa',0,236,311,307,257,327,254,350,257,424,313,353,279,362,296,332,273,309,313,308,278,279,302,289,280);
  path(c,'#986079',0,308,278,307,317,258,339);
 }
}
function tower(c,x,y,w,h,p,r,far){
 const top=y-h,a=r(),col=r()<.43?p.neon:p.cool;
 const face=far?'#182346':a<.4?'#111831':'#19223c';
 const side=w*(.15+.24*r()),s=x+w-side;
 fill(c,x,top,w,h,shade(c,top,h,face,'#080f27'));
 fill(c,s,top,side,h,'#060c20ac');
 fill(c,x,top,w,1.2,'#95c4ef88');
 const dx=far?3.7:4.5+r()*4.5,dy=far?5:5+r()*5,light=r();
 for(let v=top+5;v<y-2;v+=dy){
  const on=r();
  if(on<.13)continue;
  for(let u=x+2;u<x+w-dx;u+=dx){
   if(r()>.39+light*.35)continue;
   const warm=r()<.26,lit=r();
   c.globalAlpha=(u>s?.54:1)*(.21+.72*lit);
   fill(c,u,v,dx*(a<.5?.67:.36),dy*(a<.5?.35:.61), warm?'#ffd693':lit>.84?'#defbff':col);
  }
  c.globalAlpha=1;
  if(a>.65&&on>.93)fill(c,x,v,w,1.4,col);
 }
 if(a<.27){
  fill(c,x+w*.2,top-8,w*.58,8,face);
  fill(c,s-6,top-24,1.3,24,face);halo(c,s-6,top-24,10,'#ff3024',.85);
  orb(c,s-6,top-24,1.4,'#ffcdc0');
 }else if(a<.58){
  fill(c,x+1,top+1,1,h*.81,col);
  fill(c,s,top,1,h*.8,col+'99');
  fill(c,x,top+2,w,1,col);halo(c,x,top,34,col,.48);
 }else if(w>31){
  fill(c,x+5,top+5,w-11,3,'#070c1e');fill(c,x+6,top+6,w*.47,1,col);
 }
}
function tokyo(c,p){
 c.save();c.translate(786,449);
 halo(c,0,-161,202,'#ff4525',.24);
 const edge=h=>10+68*((h+267)/267)**3;
 for(const s of [-1,1]){
  for(let i=0;i<19;i++){
   const u=-i*14,v=u-14,l=edge(u)*s,m=edge(v)*s;
   path(c,'#7f342b',4,l,u,m,v);
   path(c,i%2?'#fff3ae':'#ff9146',1.65,l,u,-m,v);
   path(c,'#ff9842',1.45,l,u,m,v);
   path(c,'#ffba69',1.4,l,u,-l,u);
   if(i%4===0)halo(c,l,u,23,'#ff561b',.52);
  }
  for(let j=0;j<4;j++){
   const a=-j*68,b=a-66;
   neon(c,p.neon,1.65,edge(a)*s,a,edge(b)*s,b);
  }
 }
 for(const [y,w] of [[-120,43],[-240,18]]){
  fill(c,-w,y-6,w*2,19,'#6e222d');
  fill(c,-w,y-2,w*2,7,'#ffe59c');
  for(let k=-w;k<w;k+=6)fill(c,k,y-2,2,7,'#722a3b');
  neon(c,p.neon,2,-w-3,y-6,w+3,y-6);neon(c,p.neon,2,-w,y+11,w,y+11);
 }
 for(let i=0;i<10;i++){
  const w=8-i*.67;
  fill(c,-w,-273-i*9,2*w,10,i%2?'#ff5a29':'#ffe7b4');
 }
 halo(c,0,-354,32,'#ff562b');orb(c,0,-354,3,'#fff8bb');
 c.restore();
}
function hongKong(c,p){
 for(let i=0;i<7;i++){
  const x=355+i*6,w=113-i*12,v=173-i*7;
  fill(c,x,v,w,430-v,'#0b2239');neon(c,p.cool,1,x,v,x,v+193);
  neon(c,p.cool,1,x+w,v,x+w,v+191);
 }
 for(let j=0;j<64;j++){
  const y=136+j*5;
  fill(c,396-j*.12,y,34+j*.23,1.6,j%4?'#58d9dc':'#cafbfe');
 }
 for(let k=0;k<2;k++){
  const x=684+51*k,y=141+90*k;
  fill(c,x,y,52,446-y,'#101d36');
  for(let j=0;j<16;j++)fill(c,x+3+j*3,y,1,446-y,j%3?'#295269':'#38758d');
  path(c,'#162842',0,x,y,x+52,y+66,x+52,y-60);
  neon(c,'#9adfff',1.8,x,441,x,y,x+52,y+62,x+52,441);
  for(let j=0;j<3-k;j++)neon(c,'#bcf4ff',1.45,x,y+j*87,x+52,y+j*87+87,x,y+j*87+87,x+52,y+j*87);
 }
 for(const x of [688,696]){fill(c,x,90,1.8,61,'#a6c5e8');halo(c,x,90,9,p.neon);orb(c,x,90,1.2,'#fff')}
}
function shanghai(c,p){
 for(let j=0;j<65;j++){
  const y=117+j*5,w=30+24*j/65,x=784+18*cos(j*.049);
  fill(c,x-w,y,w*2,6,'#152644');
  fill(c,x-w,y,w*2,1.7,j%5?'#3e80ad':'#90dbff');
  fill(c,x+w*sin(.043*j-1.8),y,w*.2,5,p.cool);
 }
 const x=480;
 for(let j=-1;j<=1;j++){
  path(c,'#171739',9,x+j*49,446,x+j*12,341,x+j*12,182);
  path(c,'#ffa2cd',2,x+j*49,446,x+j*12,341,x+j*12,182);
 }
 neon(c,p.neon,2,x,188,x,62);
 for(const [y,r] of [[332,47],[190,32],[105,9]]){
  const g=c.createRadialGradient(x-r*.4,y-r*.37,0,x,y,r);
  g.addColorStop(0,'#ffc7d3');g.addColorStop(.33,'#ee5184');g.addColorStop(.95,'#601750');g.addColorStop(1,'#ffbee9');
  orb(c,x,y,r,g);
  for(let j=-3;j<=3;j++){
   const w=r*Math.sqrt(1-j*j/16);
   fill(c,x-w,y+j*r/4,w*2,1.4,'#ffdfd4a8');
  }
  neon(c,p.neon,2,x-r-1,y,x+r+1,y);halo(c,x-r*.6,y-r*.5,r,p.neon,.55);
 }
}
function build(index,scale){
 const p=stops[index],r=random(74+index*37);
 const back=surface(1480,480,scale),mid=surface(1480,480,scale),quay=surface(1480,480,scale);
 for(const c of [back,mid,quay])c.translate(100,0);
 sky(back,p,index,r);
 for(let pass=0;pass<3;pass++){
  const c=pass===0?back:pass===1?mid:quay;
  for(let x=-110;x<1400;){
   const w=(pass===0?10:21)+r()*(pass===0?28:54);
   let h=pass===0?36+129*r():pass===1?76+156*r():28+93*r();
   if(pass===1&&index===0&&abs(x-300)<228)h*=.5;
   if(pass===1&&abs(x-640)>470)h*=1.52;
   tower(c,x,water,w,h,p,r,pass===0);x+=w+r()*6-2;
  }
  if(pass===0)fill(c,-110,213,1510,260,shade(c,213,260,p.mist+'00',p.mist+'7d'));
  if(pass===1)[tokyo,hongKong,shanghai][index](c,p);
 }
 fill(quay,-103,453,1500,17,'#0c1230');
 for(let i=-104;i<1400;i+=8){
  const col=r()>.6?p.cool:p.neon;
  fill(quay,i,453,5,3,col);fill(quay,i,466,6,2,'#ffcca2');
  if(r()>.54)halo(quay,i,458,13+r()*24,col,.49);
 }
 return [back.canvas,mid.canvas,quay.canvas];
}

function makeTrain(p,scale){
 const c=surface(1370,135,scale);
 for(let j=0;j<4;j++){
  const x=j*339+3;
  c.save();c.translate(x,0);
  fill(c,0,108,339,12,'#070e20');
  for(const k of [50,80,260,290])orb(c,k,117,10,'#030a14');
  c.beginPath();c.roundRect(0,8,335,105,[8,j===3?48:8,7,7]);
  c.fillStyle=shade(c,8,105,'#6c7990','#f7e2c7','#8895ac','#364260','#172139');c.fill();
  fill(c,0,87,334,6,p.neon);fill(c,0,97,334,2,p.cool);
  fill(c,0,29,321,47,'#101d34');
  for(let k=0;k<8;k++){
   const u=9+k*39;
   if(k%4===0){
    fill(c,u,22,35,85,'#27354b');fill(c,u+2,24,31,82,'#818ba3');
    fill(c,u+4,35,27,34,'#ffdaac');fill(c,u+16,23,2,84,'#243047');
   }else{
    fill(c,u,34,34,36,shade(c,34,36,'#fffbe0','#ffd097','#cd7d72'));
    fill(c,u,38,34,2,'#aa654f');fill(c,u+11,35,1.5,31,'#814452');
    if((k+j)%3){
     orb(c,u+19,53,5,'#403349');orb(c,u+19,67,9,'#403349');
    }
   }
  }
  fill(c,134,12,63,12,'#181e33');fill(c,139,16,42,3,p.neon);
  c.restore();
 }
 return c.canvas;
}

function cables(c,offset){
 for(let k=0;k<5;k++){
  const x=49+k*835-offset;
  for(let j=0;j<3;j++){
   c.beginPath();c.moveTo(x,18+j*31);
   c.quadraticCurveTo(x+421,99+j*23,x+835,18+j*31);
   c.lineWidth=2+j*.65;c.strokeStyle='#0c0f21e6';c.stroke();
  }
 }
}
function track(c,t,train,p,progress){
 for(let i=0;i<2;i++)fill(c,0,607+i*51,W,6,'#020914');
 const slide=t*158%835;
 cables(c,slide+835);
 for(let i=0;i<3;i++){
  const x=49+i*835-slide;
  fill(c,x-8,0,16,615,'#0a1023');
  fill(c,x-6,0,3,615,'#283049');
  for(let j=0;j<3;j++){
   const y=13+j*32;
   fill(c,x-29,y,84,6,'#0a1023');
   fill(c,x+36,y-9,10,13,'#101625');
   path(c,'#0a1023',4,x+40,y+4,x+5,y+41);
  }
  fill(c,x-10,312,21,53,'#202035');fill(c,x-8,314,17,47,'#060c1c');
  const green=(t+2)%9<5||progress>=0&&progress<1;
  orb(c,x,324,6,green?'#4c2228':'#ff5431');orb(c,x,348,6,green?'#39e9a6':'#173430');
  halo(c,x,green?348:324,26,green?'#2affb0':'#ff5421',.9);
 }
 if(progress>=0&&progress<=1){
  const x=-1400+progress*2820;
  c.drawImage(train,x,500,1370,135);
  halo(c,x+1350,582,79,'#ffdb8a',.69);orb(c,x+1350,582,5,'#fff8d5');
  halo(c,x+12,582,39,p.neon);
 }
 fill(c,0,628,W,92,shade(c,628,92,'#1a2441','#070a16','#060918'));
 fill(c,0,628,W,3,p.neon+'9a');
 for(let j=0;j<19;j++){
  const x=j*78-t*270%78;
  fill(c,x,632,4,91,'#070917');
  fill(c,x+6,645,47,2,'#37415c');
 }
 for(const y of [650,677,687]){
  fill(c,0,y,W,6,'#03091a');fill(c,0,y,W,1.5,'#43516f');
 }
 for(let i=0;i<4;i++){
  const x=255+i*534-t*280%534;
  fill(c,x-8,573,15,155,'#070918');
  fill(c,x-21,570,42,12,'#111d33');fill(c,x-16,572,32,4,'#fff2cf');halo(c,x,575,52,'#ff9851',.66);
 }
}
function ship(c,t,p,index){
 const x=(t*32+384)%1540-165;
 c.save();c.translate(x,511+2*sin(t*1.2));
 path(c,'#10102a',0,0,0,39,4,154,1,130,17,20,17);
 fill(c,24,-14,87,15,'#1b203b');
 for(let i=0;i<10;i++)fill(c,29+i*8,-11,5,5,'#ffbb76');
 if(index===1){
  for(let j=0;j<2;j++){
   const h=93+j*26,u=36+j*49;
   fill(c,u,-h,3,h,'#131029');
   path(c,'#da2f46',0,u+1,-h,u+45,-h+13,u+32,-21,u+1,-17);
   for(let k=1;k<6;k++){
    const v=-h+(h-15)*k/6;
    path(c,'#67162a',2,u,v,u+45-k*2,v+10-2*k);
   }
  }
 }else{
  fill(c,36,-25,54,10,'#151830');
  fill(c,58,-49,3,26,'#16172c');fill(c,48,-42,27,3,'#100d29');
  halo(c,58,-48,12,'#ff3b4f');
 }
 neon(c,p.neon,1.2,20,10,131,10);halo(c,130,9,25,p.cool);
 for(let j=0;j<26;j++)fill(c,12-j*3,18+sin(j+t*4)*2,13,1,'#ffe2ba84');
 c.restore();
}

function weather(c,t,i,x,y){
 const r=random(2874);
 if(i===1){
  c.strokeStyle='#c2f5ff66';c.lineWidth=.79;c.beginPath();
  for(let j=0;j<280;j++){
   const u=(r()*1430-t*156%1430+1430)%1430-40,v=(r()*850+t*648)%850-65;
   c.moveTo(u,v);c.lineTo(u-6,v+23);
  }
  c.stroke();
  for(let j=0;j<92;j++){
   const u=r()*W,v=(r()*780+t*(2+3*(j%4)))%780-30,d=r()*4+1;
   orb(c,u,v,d,'#16233480');orb(c,u-.3*d,v+.46*d,d*.45,'#bcfaff8e');
  }
 }else if(i===0){
  for(let j=0;j<73;j++){
   const u=((r()*1500-t*51%1500+1500)%1500)-90+17*cos(t+j)+x*35;
   const v=(r()*820+t*32)%820+11*sin(t*.97+j)-54+y*24;
   const s=2+r()**4*9;
   c.beginPath();c.ellipse(u,v,s,.3+s*.42*abs(cos(t*2+j)),t+j,0,tau);
   c.fillStyle=j%2?'#ffdfdfc4':'#ff91b4cf';c.fill();
  }
 }else{
  for(let j=0;j<25;j++){
   const u=r()*W+13*sin(t*.41+j),v=550-(r()*760+t*22)%760,s=1+r()*6;
   halo(c,u,v,5*s,'#ff651c',.8);
   fill(c,u-s*.6,v-s,s*1.2,s*2,'#ffab55');fill(c,u-s*.52,v,s,1.2,'#fff89f');
  }
 }
}
function waterline(c,view,t,p){
 // Mirror the actual skyline, including the moving lights, along wave normals.
 c.save();c.beginPath();c.rect(0,water,W,H-water);c.clip();
 const px=view.width/W;
 for(let k=0;k<160;k+=2){
  const amp=1.3+k*.085,dx=amp*(sin(k*.45+t*1.64)+.65*cos(k*4.5+t*3)+.66*sin(k*34+t));
  const y=water-6-k*2.3+amp*sin(t+k*3.1);
  c.drawImage(view,0,y*px,view.width,5*px,-19+dx,water+k,1318,2.5);
 }
 fill(c,0,water,W,171,shade(c,water,171,'#11153140','#12102aab'));
 const r=random(492);
 for(let j=0;j<415;j++){
  const x=r()*W,v=water+r()*160;
  c.globalAlpha=.24+.18*cos(j+3*t);
  fill(c,x+5*cos(j+t),v,r()*23+.5,1.4,j%3?p.cool:p.neon);
 }
 c.restore();
}

export function harbour(canvas){
 const c=canvas.getContext('2d',{alpha:false});
 const scale=canvas.clientWidth<630?.75:1.25;
 const view=surface(W,water+1,scale);
 canvas.width=W*scale;canvas.height=H*scale;c.scale(scale,scale);
 let city=-1,layers,train;
 return (index,t,x,y,progress)=>{
  const p=stops[index];
  if(index!==city){
   city=index;layers=build(index,scale);train=makeTrain(p,scale);
  }
  for(let i=0;i<3;i++){
   const drift=(i+1)*(6*sin(t*.12)+14*x),h=y*(i+1)*3;
   view.drawImage(layers[i],-100-drift,h-9,1480,490);
  }
  for(let i=0;i<9;i++){
   const u=(i*193+t*78)%1410-80,v=411+i%3*18;
   fill(view,u-36,v,39,1.55,p.cool);halo(view,u,v,23,p.cool,.66);
  }
  for(let j=0;j<55;j++){
   const u=(j*277+119)%1280;
   halo(view,u,456+4*sin(j),12+10*cos(t*1.8+j),j%3?p.neon:p.cool,.47);
  }
  c.drawImage(view.canvas,0,0,W,water+1);
  waterline(c,view.canvas,t,p);ship(c,t,p,index);
  track(c,t,train,p,progress);weather(c,t,index,x,y);
  fill(c,0,0,W,H,shade(c,0,H,'#02071c88','#05091d00','#00000000','#0203175e'));
 };
}
