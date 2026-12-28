// All dimensions are in dial space, with the hand arbor at (0, 0).
const TAU = Math.PI * 2;
const { sin, cos, sqrt } = Math;
const brass = ['#51260f','#ffcb83','#fff8d9','#b16a35','#59301e','#f0a958','#fff8d2','#d3965a','#51260f'];
const steel = ['#202131','#a0c4dd','#f3fbff','#8090a6','#32364e','#bdcad7','#ffffff','#8e9caa','#202131'];

function random(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
}

function stops(gradient, colors) {
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}
const radial = (c,x,y,r,...colors) => stops(c.createRadialGradient(x,y,0,x,y,r),colors);
const linear = (c,x,y,u,v,...colors) => stops(c.createLinearGradient(x,y,u,v),colors);
function metal(c, angle = 0, colors = brass) {
  const gradient = c.createConicGradient?.(angle,0,0) || c.createLinearGradient(-220,-180,220,180);
  return stops(gradient, [...colors, ...colors.slice(1)]);
}

function disc(c,x,y,r,fill,stroke,width=1) {
  c.beginPath();
  c.arc(x,y,r,0,TAU);
  if (fill) { c.fillStyle=fill; c.fill(); }
  if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
}

function line(c,x,y,u,v,color,width=1) {
  c.beginPath();
  c.moveTo(x,y);
  c.lineTo(u,v);
  c.strokeStyle=color;
  c.lineWidth=width;
  c.stroke();
}

function shape(c,path,fill,stroke,width=1) {
  const p = new Path2D(path);
  if (fill) { c.fillStyle=fill; c.fill(p); }
  if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(p); }
}

// Cache the engraved and textured surfaces. Only the moving parts are composited per frame.
function layer(w,h,scale,paint) {
  const tile=document.createElement('canvas');
  tile.width=Math.ceil(w*scale);
  tile.height=Math.ceil(h*scale);
  const c=tile.getContext('2d');
  c.translate(tile.width/2,tile.height/2);
  c.scale(tile.width/w,tile.height/h);
  paint(c);
  return (ctx,x=0,y=0,angle=0) => {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.drawImage(tile,-w/2,-h/2,w,h);
    ctx.restore();
  };
}

function glint(c,x,y,r,color='#ffe9bb') {
  disc(c,x,y,r*2,radial(c,x,y,r*2,color+'9c',color+'26',color+'00'));
  c.save();
  c.translate(x,y);
  c.scale(r,r);
  shape(c,'M0 -1.4 Q.07 -.08 1 0 Q.07 .08 0 1.4 Q-.07 .08 -1 0 Q-.07 -.08 0 -1.4','#fffee9');
  c.restore();
}

// Warped dust lanes at low frequency, with pin-sharp stars drawn separately.
function nebula(c) {
  const rng=random(616),field=Float32Array.from({length:256*256},rng);
  const mix=(a,b,t)=>a+(b-a)*t;
  function noise(x,y) {
    const i=Math.floor(x), j=Math.floor(y);
    const a=(i&255)+(j&255)*256, b=(a+256)&65535;
    x-=i; y-=j;
    return mix(mix(field[a],field[(a+1)&65535],x),mix(field[b],field[(b+1)&65535],x),y);
  }
  const w=384,h=198,cloud=document.createElement('canvas');
  cloud.width=w;
  cloud.height=h;
  const ctx=cloud.getContext('2d'), pixels=ctx.createImageData(w,h);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const i=(y*w+x)*4;
    const u=x*.023, v=y*.026;
    const warp=noise(u,v)*.7+noise(u*3,v*3)*.26;
    const d=(y+x*.4-h*.84)/h+warp*.48-.23;
    let density=0;
    for(let f=1;f<=32;f*=2) density+=noise((u+warp)*f,v*f)/sqrt(f);
    const bright=Math.max(0,density-.65)**2/(1+90*d*d);
    const haze=Math.exp(-10*d*d);
    const warm=noise(u*.6,13)*.9;
    pixels.data[i]=3+5*haze+bright*(4+warm*24);
    pixels.data[i+1]=9+17*haze+bright*52;
    pixels.data[i+2]=24+31*haze+bright*(80-warm*18);
    pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  c.drawImage(cloud,-675,-350,1350,700);
}

function stars(c,n,w,h,seed) {
  const rng=random(seed);
  for(let i=0;i<n;i++) {
    const x=(rng()-.5)*w,y=(rng()-.5)*h;
    const r=.32+rng()**6*1.3;
    c.globalAlpha=.16+rng()*.79;
    disc(c,x,y,r,i%3?'#bfdfff':'#ffda93');
  }
  c.globalAlpha=1;
}

function constellation(c,points) {
  c.beginPath();
  for(const [x,y] of points) c.lineTo(x,y);
  c.strokeStyle='#ebd2977d';
  c.lineWidth=1;
  c.stroke();
  points.forEach(([x,y],i)=>{
    disc(c,x,y,2.3,'#fff3b5');
    if(i%3===0) glint(c,x,y,8);
  });
}

const constellations=[
  [[-602,-175],[-539,-225],[-506,-168],[-435,-184],[-400,-115]],
  [[319,228],[382,185],[464,192],[508,234],[578,192],[547,138],[465,192]],
  [[369,-233],[429,-254],[455,-225],[477,-237],[501,-220],[478,-172],[419,-165],[455,-225]]
];
// A moving point of light traces each asterism. The short tail stops at the
// previous star, so even a quick turn of the crown follows the chart.
function traceStars(c,time,power) {
  for(const [i,path] of constellations.entries()) {
    const position=(time*.48+i*3.4)%(path.length+4);
    const index=Math.floor(position);
    if(index>=path.length-1) continue;
    const [x,y]=path[index], [u,v]=path[index+1];
    const t=position-index;
    const px=x+(u-x)*t, py=y+(v-y)*t;
    const trail=linear(c,x,y,u,v,'#ffdc9600','#ffefbfef');
    line(c,x,y,px,py,trail,1.5+power);
    glint(c,px,py,7+power*9);
  }
}

const wideOrbits=[[575,198,-.32],[518,278,.36],[396,310,-.55]];
const smallOrbits=[[365,244,-.48],[368,268,.49],[331,305,-.55]];
function sky(c,orbits) {
  nebula(c);
  stars(c,2800,1350,700,397);
  c.save();
  if(orbits===smallOrbits) c.scale(.65,1);
  for(const path of constellations) constellation(c,path);
  c.restore();
  for(const [i,[a,b,tilt]] of orbits.entries()) {
    c.save();
    c.rotate(tilt);
    c.beginPath();
    c.ellipse(0,0,a,b,0,0,TAU);
    c.strokeStyle=i===0?'#fdd599a3':'#93d9f880';
    c.lineWidth=1;
    c.stroke();
    for(let j=0;j<360;j++) {
      const t=j*TAU/360;
      const l=j%10===0?10:j%5===0?6:3;
      line(c,a*cos(t),b*sin(t),(a+l)*cos(t),(b+l)*sin(t),i?'#aedcff44':'#f5d39877');
    }
    c.restore();
  }
  for(const radius of [300,307,323]) disc(c,0,0,radius,null,'#efc38566');
  for(let i=0;i<180;i++) {
    const t=i*TAU/180,r=i%5===0?322:311;
    line(c,307*cos(t),307*sin(t),r*cos(t),r*sin(t),'#ffce8a9c',1.25);
  }
  disc(c,0,12,345,radial(c,0,12,345,'#020412','#132442','#000819de','#05101d00'));
}

function planet(c,r,ringed) {
  const rng=random(331);
  const colors=ringed?['#fffde5','#f5c388','#996040','#422736','#0c142d']:['#d4fcff','#60cbee','#2964a3','#14285b','#060f23'];
  const rings=(from,to)=>{
    for(let i=0;i<25;i++){
      if(i===6||i===7||i===17) continue;
      c.beginPath();
      c.ellipse(0,0,r*1.45+i*1.1,r*.31+i*.31,0,from,to);
      c.strokeStyle=['#feeac995','#e2ad78cc','#905a39','#ffdd9b66'][i%4];
      c.lineWidth=1;
      c.stroke();
    }
  };
  c.rotate(-.37);
  disc(c,0,0,r*2,radial(c,0,0,r*2,colors[1],colors[1]+'55',colors[1]+'00'));
  if(ringed) rings(Math.PI,TAU);
  c.save();
  disc(c,0,0,r,radial(c,-r*.56,-r*.6,r*1.65,...colors),'#fff5e772',1);
  c.clip();
  for(let i=0;i<90;i++) {
    const y=(rng()*2-1)*r;
    c.beginPath();
    c.moveTo(-r,y);
    c.quadraticCurveTo(0,y+10,r,y-3);
    c.strokeStyle=i%2?'#ffffff18':'#0c0b291a';
    c.lineWidth=rng()*3;
    c.stroke();
  }
  c.restore();
  if(ringed) rings(0,Math.PI);
}

function casework(c) {
  const polished=metal(c,-.4), satin=metal(c,1.6);
  // Stitched alligator strap and four swept lugs.
  for(const side of [-1,1]) {
    c.save();
    c.scale(1,side);
    c.fillStyle=linear(c,-125,0,125,0,'#050b1a','#233554','#070d21','#122543','#030818');
    c.fillRect(-125,210,250,140);
    for(let y=244;y<353;y+=30) {
      for(let x=-118;x<107;x+=59) {
        c.beginPath();
        c.roundRect(x,y,58,29,5);
        c.fillStyle=linear(c,x,y,x+6,y+28,'#8bc1ff22','#0d1c3900','#01061380');
        c.fill();
        c.strokeStyle='#030916';
        c.stroke();
      }
    }
    for(const flip of [-1,1]) {
      c.save();
      c.scale(flip,1);
      for(let i=260;i<344;i+=12) line(c,109,i,109,i+7,'#d4a573',1.3);
      shape(c,'M119 214 H186 Q153 262 153 318 L124 322 Z',linear(c,119,0,165,1,...brass),'#52321f',2);
      shape(c,'M130 259 L146 260 L143 309 L131 310Z','#162440','#fcd697',1.5);
      c.restore();
    }
    c.restore();
  }
  // Crown collar and sapphire end stone.
  disc(c,299,0,19,radial(c,308,-9,22,'#e9feff','#1784cd','#06143b'),'#e5b56b',2);
  c.fillStyle=linear(c,0,-27,0,30,...brass);
  c.beginPath();
  c.roundRect(252,-27,51,54,8);
  c.fill();
  for(let x=270;x<304;x+=5) line(c,x,-25,x,25,'#7c4a26',1.4);
  for(let y=-22;y<=22;y+=5) line(c,272,y,303,y,'#160d0390',1);
  disc(c,0,6,271,'#090610','#97643e',2);
  for(const [r,col] of [[271,polished],[268,satin],[260,'#3a2016'],[257,polished],[251,satin],[247,'#210f0c'],[245,polished],[240,'#181828'],[232,satin],[227,'#060c1c']]) {
    disc(c,0,0,r,col);
  }
  for(let i=0;i<360;i++){
    const t=i*TAU/360;
    line(c,262*cos(t),262*sin(t),267*cos(t),267*sin(t),'#40211488',1);
  }
  for(let i=0;i<120;i++) {
    const t=i*TAU/120, x=236*cos(t),y=236*sin(t);
    disc(c,x,y,3.9,radial(c,x-1,y-1,5,'#fff','#ffedcf','#a77653','#41200c'),'#fff6d2',.6);
  }
  // Enamel, engine-turned fluting, railway minutes and applied indices.
  disc(c,0,0,225,radial(c,-65,-83,286,'#205085','#0e2a50','#070e23','#040818'),satin,2);
  for(let i=0;i<300;i++){
    c.rotate(TAU/300);
    c.beginPath();
    c.moveTo(0,-151);
    c.quadraticCurveTo(14,-178,0,-215);
    c.strokeStyle='#7ac7f132';
    c.lineWidth=.9;
    c.stroke();
    line(c,0,-224,0,i%5? -219:-214,i%5?'#ffeabb8e':'#ffe1a7',i%5?1:2);
  }
  for(const r of [212,215,155,151]) disc(c,0,0,r,null,polished,r===155?2:1);
  const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
  c.textAlign='center';
  c.font='bold 29px Georgia, serif';
  for(let i=0;i<12;i++){
    c.save();
    c.rotate(i*TAU/12);
    shape(c,'M0 -226 L4 -218 L0 -210 L-4 -218Z','#fff0bd','#a05a39');
    if(i>3&&i<9) { c.translate(0,-184); c.rotate(Math.PI); }
    else c.translate(0,-184);
    c.fillStyle='#000414';
    c.fillText(numerals[i],1,12);
    c.fillStyle=linear(c,-8,-13,6,13,'#be7e46','#fff3cc','#edb360','#fff0be');
    c.fillText(numerals[i],0,10);
    c.restore();
  }
  disc(c,0,0,149,radial(c,-28,-60,188,'#1b5281','#0c3160','#071738','#040b20'));
}

function chart(c) {
  c.save();
  disc(c,0,0,149,'#00000000');
  c.clip();
  stars(c,580,310,310,81);
  for(let i=0;i<7;i++) disc(c,0,0,28+i*18,null,'#87d7fc3d',.8);
  for(let i=0;i<24;i++) {
    c.rotate(TAU/24);
    line(c,0,-148,0,-29,'#68b9f52e',.8);
  }
  constellation(c,[[-120,2],[-103,-28],[-56,-32],[-19,-72],[-60,-94],[-103,-28]]);
  constellation(c,[[41,-25],[69,-57],[102,-39],[112,-8],[131,-9]]);
  c.restore();
}


function jewel(c,x,y,r) {
  disc(c,x,y,r+3,linear(c,x-r,y-r,x+r,y+r,...brass),'#241121',1);
  disc(c,x,y,r,radial(c,x-r*.4,y-r*.4,r*1.2,'#ffe6e5','#eb2647','#930621','#240b24'));
  disc(c,x-r*.27,y-r*.36,r*.23,'#fff9fa');
}

function plate(c) {
  const polished=metal(c,-.12);
  // Aperture below the meridian.
  const cut='M-122 31 C-121 -7 -75 -17 -42 4 Q0 33 42 4 C75 -17 121 -7 122 31 C132 97 64 146 0 146 C-64 146 -132 97 -122 31Z';
  shape(c,cut,'#04091b',polished,7);
  shape(c,cut,'#04091b','#f8df9c',.9);
  for(let i=0;i<32;i++) disc(c,0,81,i*2,null,'#283249',.8);
  for(const x of [-72,72]) disc(c,x,46,43,'#151328',polished,2);
  // Letter by letter so the signature follows the chapter ring.
  c.textAlign='center';
  c.font='bold 18px Georgia, serif';
  c.fillStyle='#ffe2a5';
  for(const [i,ch] of [...'DAEDALUS'].entries()){
    c.save();
    c.rotate((i-3.5)*.158);
    c.fillText(ch,0,-116);
    c.restore();
  }
  c.font='italic 15px Georgia, serif';
  c.fillText('by Fejelude',0,-93);
  // Lunar window with a midnight-blue aventurine ground.
  disc(c,0,-56,33,radial(c,-8,-70,40,'#195493','#050e29'),polished,3);
  for(let i=0;i<8;i++){
    const t=i*TAU/8;
    disc(c,26*cos(t),-56+26*sin(t),1,'#ffe9b8');
  }
  for(const x of [-1,1]) {
    glint(c,91*x,-86,7);
    line(c,x*42,-57,x*66,-57,'#deb780',1.5);
  }
}

function moon(c,phase) {
  // Illuminated fraction on a sphere. New moon at phase 0.
  const k=cos(phase*TAU),side=phase<.5?1:-1;
  c.save();
  c.translate(0,-56);
  c.scale(side,1);
  disc(c,0,0,19,'#14315b','#e7c587');
  c.beginPath();
  c.arc(0,0,19,-Math.PI/2,Math.PI/2);
  for(let i=0;i<=36;i++) {
    const a=i*Math.PI/36;
    c.lineTo(k*19*sin(a),19*cos(a));
  }
  c.fillStyle=radial(c,8,-9,28,'#fffef2','#ffeaac','#a8703a');
  c.fill();
  c.restore();
}

const pitch=1.375;
const arborY=96, sideY=arborY-sqrt((64*pitch)**2-72**2);
const contact=Math.atan2(sideY-arborY,72);
// Equal tooth pitch and opposite surface velocities. Phase the pinions at half a tooth.
export function gearTrain(turn) {
  const driver=turn*TAU;
  return [
    {x:0,y:arborY,teeth:36,angle:driver},
    ...[-1,1].map(side=>{
      const bearing=side===1?contact:Math.PI-contact;
      return {x:72*side,y:sideY,teeth:28,angle:bearing+Math.PI+(Math.PI+36*(bearing-driver))/28};
    })
  ];
}

function gear(c,teeth,colors) {
  const r=pitch*teeth;
  const alloy=metal(c,.4,colors);
  c.beginPath();
  for(let i=0;i<teeth;i++){
    for(const [a,dr] of [[-.5,-2.3],[-.31,-2.3],[-.16,2.4],[.16,2.4],[.31,-2.3]]) {
      const t=TAU*(i+a)/teeth;
      c.lineTo(cos(t)*(r+dr),sin(t)*(r+dr));
    }
  }
  c.closePath();
  c.moveTo(r-8,0);
  c.arc(0,0,r-8,0,TAU);
  c.fillStyle=alloy;
  c.fill('evenodd');
  c.strokeStyle=colors[2];
  c.lineWidth=1;
  c.stroke();
  for(let i=0;i<6;i++) {
    c.rotate(TAU/6);
    shape(c,'M-8 -6 Q-4 -12 -3 -'+(r-5)+' L3 -'+(r-5)+' Q4 -12 8 -6Z',
      linear(c,-6,0,5,0,...colors.slice(0,5)),colors[2],.6);
  }
  disc(c,0,0,r-5,null,colors[4],.85);
  disc(c,0,0,11,alloy,colors[2]);
  jewel(c,0,0,5);
}

function balance(c) {
  const gold=metal(c,.2);
  disc(c,0,0,36,'#10112cba',gold,4);
  disc(c,0,0,31,null,'#feedb4',1);
  c.beginPath();
  for(let i=0;i<400;i++) {
    const t=i*.15,r=5+i*.052;
    c.lineTo(r*cos(t),r*sin(t));
  }
  c.strokeStyle='#76c0ed';
  c.lineWidth=1.35;
  c.stroke();
  for(let i=0;i<3;i++) {
    c.rotate(TAU/3);
    line(c,0,0,0,-35,'#060d1a',7);
    line(c,0,0,0,-35,linear(c,-2,0,3,0,...steel.slice(0,5)),5);
    disc(c,0,-35,3.3,'#ffe9a7','#834421');
    line(c,-2,-36,2,-34,'#49210f',1);
  }
}

function bridge(c) {
  const gradient=metal(c,-1,steel);
  for(const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    shape(c,'M10 92 C48 81 56 12 114 12 L114 22 C62 19 61 102 10 101 Z',gradient,'#fff3cc',1);
    disc(c,111,17,8,linear(c,104,10,119,24,...brass),'#150d1a');
    disc(c,111,17,4.5,'#11294c');
    line(c,109,15,113,19,'#9dc2d4');
    c.restore();
  }
  jewel(c,0,arborY,8);
}

export function handAngles(seconds) {
  return [43200,3600,60].map(period=>(seconds%period)*TAU/period);
}
function hand(c,length,width) {
  const path='M0 -'+length+' L'+width+' -'+(length*.64)+' L5 18 L0 28 L-5 18 L-'+width+' -'+(length*.64)+'Z';
  shape(c,path,linear(c,-width,0,width,0,'#8c4c15','#ffebae','#fffbdf','#946239','#ffcc78'),'#fff2c7',1.25);
  shape(c,'M0 -'+(length-24)+' L3 -'+(length*.62)+' L0 -21 L-3 -'+(length*.62)+'Z','#e0fbff','#623411',.8);
}

function hands(c,seconds) {
  const [h,m,s]=handAngles(seconds);
  c.save();
  c.shadowColor='#010414';
  c.shadowBlur=4;
  c.shadowOffsetY=3;
  c.rotate(h);
  hand(c,123,11);
  c.rotate(m-h);
  hand(c,181,8);
  c.rotate(s-m);
  line(c,0,52,0,-218,'#ffac67',2.3);
  disc(c,0,48,7,'#122238','#ffd392',2);
  shape(c,'M0 -217 L4 -193 L-4 -193 Z','#fff0c3');
  c.restore();
  jewel(c,0,0,9);
}


function orbitPosition([a,b,t],angle) {
  const x=a*cos(angle),y=b*sin(angle);
  return [x*cos(t)-y*sin(t),x*sin(t)+y*cos(t)];
}

function reflections(c,x,y,shine) {
  const dx=175*x+45*sin(shine), dy=95*y;
  disc(c,0,0,246,linear(c,-90+dx,-240+dy,100+dx,200+dy,
    '#e1faff35','#d4f0ff05','#d4faff00','#a6edff00','#85c7f513'));
  disc(c,0,0,228,null,linear(c,-125+dx,-160+dy,130+dx,145+dy,
    '#fffdf1a6','#ffd88e00','#ffeece15','#fffdf587'),2.7);
  const a=shine+.46*x;
  for(const t of [a,a+Math.PI]) glint(c,255*cos(t),255*sin(t),12,'#fff0cb');
}

// Synodic month relative to the January 2000 new moon. This is a decorative approximation.
export function moonPhase(now) {
  const months=(now-Date.UTC(2000,0,6,18,14))/(86400000*29.53058885);
  return months-Math.floor(months);
}

export function createDial(canvas) {
  const c=canvas.getContext('2d',{alpha:false});
  if(!c) throw Error('Canvas unavailable');
  let field,orbits;
  const sparkle=layer(48,48,1,ctx=>glint(ctx,0,0,12,'#baebff'));
  const saturn=layer(230,180,1.3,ctx=>planet(ctx,48,true));
  const neptune=layer(160,160,1.3,ctx=>planet(ctx,34,false));
  const train=layer(112,112,1.6,ctx=>gear(ctx,36,brass));
  const pinion=layer(92,92,1.6,ctx=>gear(ctx,28,steel));
  const oscillator=layer(90,90,1.6,balance);
  const cover=layer(270,312,1.6,bridge);
  const opening=layer(270,312,1.6,plate);
  const globe=layer(306,306,1.4,chart);
  const rng=random(972);
  const points=Array.from({length:54},()=>[(rng()-.5)*1300,(rng()-.5)*660,3+8*rng()]);
  let watch,scale;

  function resize() {
    const dpr=Math.min(window.devicePixelRatio||1,2);
    const h=Math.min(990,Math.round(canvas.clientHeight*dpr));
    if(!h) return;
    const w=Math.round(h*canvas.clientWidth/canvas.clientHeight);
    if(w===canvas.width && h===canvas.height && watch) return;
    const paths=w/h<1.6?smallOrbits:wideOrbits;
    if(paths!==orbits) {
      orbits=paths;
      field=layer(orbits===smallOrbits?870:1350,700,1,ctx=>sky(ctx,orbits));
    }
    canvas.width=w;
    canvas.height=h;
    scale=h/660;
    watch=layer(650,672,Math.max(1,scale),casework);
    c.setTransform(scale,0,0,scale,w/2,h/2);
    c.imageSmoothingQuality='medium';
  }

  function draw({seconds,now,elapsed,winding,power,x,y}) {
    if(!watch) return;
    const skyTime=elapsed+winding*22;
    c.save();
    c.translate(10*x,6*y);
    field(c);
    c.save();
    if(orbits===smallOrbits) c.scale(.65,1);
    traceStars(c,skyTime,power);
    c.restore();
    for(const [i,[u,v,r]] of points.entries()){
      const pulse=.5+.5*sin(elapsed*(1+i%3*.2)+i);
      c.globalAlpha=.13+pulse*.67;
      const size=r*(.5+pulse*.5)/12;
      c.save();
      c.translate(u,v);
      c.scale(size,size);
      sparkle(c);
      c.restore();
    }
    c.globalAlpha=1;
    orbits.forEach((orbit,i)=>{
      const a=[3,-.68,3.55][i]+skyTime*(.016+i*.006);
      const [u,v]=orbitPosition(orbit,a);
      if(i<2) {
        c.save();
        c.translate(u,v);
        if(orbits===smallOrbits) c.scale(.72,.72);
        (i===0?saturn:neptune)(c);
        c.restore();
      }
      if(i===2) glint(c,u,v,15);
      const t=a+.62+skyTime*.065;
      const [lx,ly]=orbitPosition(orbit,t);
      glint(c,lx,ly,8+power*12);
      if(power>.02) {
        c.beginPath();
        c.ellipse(0,0,orbit[0],orbit[1],orbit[2],t-power*.86,t);
        const [tx,ty]=orbitPosition(orbit,t-power*.86);
        c.strokeStyle=linear(c,tx,ty,lx,ly,'#ffe3b100','#ffedc0dd');
        c.lineWidth=2.4*power;
        c.stroke();
      }
    });
    c.restore();

    c.save();
    c.translate(-6*x,-4*y);
    watch(c);
    globe(c,0,0,.036*skyTime);
    opening(c);
    moon(c,moonPhase(now));
    for(const {x,y,angle,teeth} of gearTrain(elapsed/60+winding)) {
      (teeth===36?train:pinion)(c,x,y,angle);
    }
    oscillator(c,0,arborY,.68*sin(elapsed*11+winding*TAU*3)+skyTime*.1);
    cover(c);
    hands(c,seconds);
    reflections(c,x,y,skyTime*.112+3.98);
    if(power>.02) {
      for(let i=0;i<8;i++){
        const t=i*TAU/8+skyTime*.27;
        glint(c,236*cos(t),236*sin(t),power*14);
      }
      glint(c,310,0,22*power);
      for(let i=-2;i<=2;i++) {
        const offset=i*8+(winding*80%8);
        line(c,274,offset,302,offset,'#ffedc2',1.3);
      }
    }
    c.restore();
  }
  return {resize,draw};
}
