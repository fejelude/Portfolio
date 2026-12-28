import {LAND,PLACES,REGIONS,findCity,BOUNDS,home,closest,distance} from './routes.mjs';
import {ALL,count,SPARKS,firstLeg} from './drive.mjs';

// Keys are stable across data updates, including places with duplicate names.
const storageKey='feje.drive.passport.v1';
const legacy='feje.district.crystals.v1';
const key=p=>p[2]+','+p[3];
const journal=new Map();
const valid=mask=>Number.isInteger(mask)&&mask>0&&mask<=ALL;
try{
  const stored=JSON.parse(localStorage.getItem(storageKey))||{};
  for(const p of PLACES)if(valid(stored[key(p)]))journal.set(p,stored[key(p)]);
  const tokyo=Number(localStorage.getItem(legacy));
  if(valid(tokyo))journal.set(home,tokyo);
}catch{}
export const saved=p=>journal.get(p)||0;
export function save(p,mask){
  if(valid(mask))journal.set(p,mask);
  else journal.delete(p);
  try{
    if(p===home)localStorage.setItem(legacy,String(saved(p)));
    localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries([...journal].map(([p,m])=>[key(p),m]))));
  }catch{}
}

export function atlas($,on,depart){
  const chart=$('coast'),ctx=chart.getContext('2d'),region=$('region'),city=$('destination');
  const buttons=new Map(),colors={KOR:'#56eaff',JPN:'#ff8acc',CHN:'#ffc180',PHL:'#70f5d9'};
  let selected=home,group=PLACES,point,driver;
  function render(){
    const all=!region.value;
    const bounds=all?BOUNDS:[Math.min(...group.map(p=>p[2])),Math.max(...group.map(p=>p[2])),
      Math.min(...group.map(p=>p[3])),Math.max(...group.map(p=>p[3]))];
    const [l,r,t,b]=bounds,k=Math.min(752/Math.max(500,r-l),424/Math.max(420,b-t));
    const x0=400-(l+r)*k/2,y0=240-(t+b)*k/2;
    point=(x,z)=>[x*k+x0,z*k+y0];
    const fill=ctx.createLinearGradient(0,0,760,470);
    fill.addColorStop(0,'#2e2054');fill.addColorStop(1,'#0b1127');ctx.fillStyle=fill;ctx.fillRect(0,0,800,480);
    ctx.save();ctx.translate(x0,y0);ctx.scale(k,k);
    ctx.beginPath();
    for(const ring of LAND){
      ctx.moveTo(ring[0],ring[1]);
      for(let i=2;i<ring.length;i+=2)ctx.lineTo(ring[i],ring[i+1]);
      ctx.closePath();
    }
    ctx.fillStyle='#483a71';ctx.strokeStyle='#a38ee3';ctx.lineWidth=1.25/k;
    ctx.fill('evenodd');ctx.stroke();ctx.restore();
    ctx.fillStyle='#ddd1ff16';
    for(let n=0;n<800;n+=40){ctx.fillRect(n,0,1,480);ctx.fillRect(0,n,800,1);}
    for(const p of PLACES){
      const [x,z]=point(p[2],p[3]);
      if(x<0||z<0||x>800||z>480)continue;
      const stamp=saved(p);
      ctx.fillStyle=stamp?'#a1ffd7':all||p[1]===region.value?colors[p[1]]||'#ccc0ff':'#9688be66';
      ctx.beginPath();ctx.arc(x,z,(all?1.6:3.3)+p[4]*.6,0,Math.PI*2);ctx.fill();
      if(stamp){ctx.strokeStyle='#acffeb';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,z,7,0,Math.PI*2);ctx.stroke();}
    }
    // Project the same right-angle journey the cruise controller will take.
    const [x,z]=point(selected[2],selected[3]);
    const [sx,sz]=point(driver.x,driver.z);
    const blocks=Math.ceil((Math.abs(driver.x-selected[2])+Math.abs(driver.z-selected[3]))/12);
    if(blocks&&Math.hypot(sx-x,sz-z)>14){
      ctx.save();ctx.strokeStyle='#b0fff3';ctx.lineWidth=3;ctx.setLineDash([8,6]);
      ctx.beginPath();ctx.moveTo(sx,sz);
      if(firstLeg(driver,selected)==='x')ctx.lineTo(x,sz);else ctx.lineTo(sx,z);
      ctx.lineTo(x,z);ctx.stroke();ctx.restore();
      ctx.save();ctx.translate(sx,sz);ctx.rotate(Math.PI-driver.angle);
      ctx.fillStyle='#94ffea';ctx.strokeStyle='#142934';ctx.lineWidth=2.8;
      ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(-11,10);ctx.lineTo(0,6);ctx.lineTo(11,10);
      ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    }
    ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,z,12,0,Math.PI*2);ctx.stroke();
    ctx.font='bold 26px system-ui';const w=Math.ceil(ctx.measureText(selected[0]).width)+24;
    const a=Math.max(8,Math.min(792-w,x-w/2)),b0=z<71?z+20:z-64;
    ctx.fillStyle='#fcf4ff';ctx.beginPath();ctx.roundRect(a,b0,w,43,10);ctx.fill();
    ctx.fillStyle='#211837';ctx.fillText(selected[0],a+12,b0+31);
    ctx.fillStyle='#e8dfff';ctx.font='bold 20px monospace';ctx.fillText('N ↑',20,34);
    city.value=String(PLACES.indexOf(selected));
    for(const [p,button] of buttons)button.setAttribute('aria-pressed',String(p===selected));
    $('stamps').textContent=journal.size+' / '+PLACES.length+' cities stamped';
    const walk=$('walk');
    walk.hidden=!['Tokyo','Seoul','Shanghai'].includes(selected[0]);
    if(!walk.hidden){
      walk.textContent='Walk '+selected[0]+' in Atlas';
      walk.href='/render/atlas/?city='+selected[0].toLowerCase();
    }else walk.removeAttribute('href');
    let best=0;
    try{best=Number(localStorage.getItem('feje.trial.'+selected[0]));}catch{}
    $('route-info').textContent=REGIONS[selected[1]]+' · '+count(saved(selected))+' / 12 ◆ · '+(blocks?blocks.toLocaleString()+' blocks':'Here')+(Number.isFinite(best)&&best>0?' · Best '+best.toFixed(1)+'s':'');
  }
  function choose(p){
    group=PLACES.filter(c=>!region.value||region.value===c[1]).sort((a,b)=>a[0].localeCompare(b[0]));
    selected=p||PLACES.find(c=>!region.value||c[1]===region.value);
    city.replaceChildren(...group.map(c=>new Option(c[0]+(saved(c)?' ◆':''),String(PLACES.indexOf(c)))));
    render();
  }
  region.add(new Option('All regions',''));
  for(const [id,name] of Object.entries(REGIONS))region.add(new Option(name,id));
  for(const name of ['Tokyo','Seoul','Shanghai','Kyoto','Manila']){
    const p=findCity(name),button=document.createElement('button');
    button.type='button';button.textContent=name;buttons.set(p,button);$('quick').append(button);
    on(button,'click',()=>{region.value=p[1];choose(p);});
  }
  on(region,'change',()=>choose());
  on(city,'change',()=>{selected=PLACES[city.value];render();});
  on(chart,'click',e=>{
    const {left,top,width,height}=chart.getBoundingClientRect();
    const px=(e.clientX-left)*800/width,py=(e.clientY-top)*480/height;
    let best=Infinity;
    for(const p of group){
      const [x,y]=point(p[2],p[3]);
      const d=(px-x)**2+(py-y)**2;
      if(d<best){best=d;selected=p;}
    }
    render();
  });
  on($('depart'),'click',()=>depart(selected,false));
  on($('route'),'click',()=>depart(selected,true));
  return car=>{driver=car;region.value='';choose(car.goal||car.city);};
}

// Snap a destination to a single, reachable bend on the grid. Re-evaluate
// from the current road so taking a side street never breaks the route.
export function navigation(car){
  const p=car.goal;
  if(!p)return null;
  const dx=p[2]-car.x,dz=p[3]-car.z;
  const east=(car.cruise&&car.leg?car.leg:firstLeg(car,p))==='x';
  const across=east?dx:0,along=east?0:dz;
  const angle=Math.atan2(across,along);
  return {angle,blocks:Math.ceil((Math.abs(dx)+Math.abs(dz))/12),bearing:east?(dx>0?'E':'W'):(dz>0?'S':'N')};
}

export function visit(car){
  const p=closest(car.x,car.z);
  const d=distance(p,car.x,car.z);
  car.outside=d>30?p:null;
  if(p!==car.city&&d<20){
    car.city=p;car.found=saved(p);car.nearby=-1;
  }
}

export function radar(ctx,car,chase,route){
  ctx.clearRect(0,0,240,240);ctx.save();ctx.translate(120,120);
  ctx.rotate(chase?car.heading-Math.PI:0);ctx.scale(5,5);ctx.translate(-car.x,-car.z);
  const cx=Math.round(car.x/12)*12,cz=Math.round(car.z/12)*12;
  for(let x=cx-36;x<=cx+24;x+=12)for(let z=cz-36;z<=cz+24;z+=12){
    ctx.fillStyle='#62558bba';ctx.fillRect(x+1.33,z+1.33,9.34,9.34);
  }
  ctx.translate(car.x,car.z);
  SPARKS.forEach(([x,z],i)=>{
    if(car.found&(1<<i))return;
    ctx.fillStyle='#ffe370';ctx.beginPath();ctx.arc(x+car.city[2]-car.x,z+car.city[3]-car.z,.91,0,Math.PI*2);ctx.fill();
  });
  if(car.race){
    const [x,z]=car.race.points[car.race.gate],dx=x-car.x,dz=z-car.z,k=Math.min(1,20/Math.max(.1,Math.hypot(dx,dz)));
    ctx.strokeStyle='#70fff0';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(dx*k,dz*k);ctx.stroke();ctx.beginPath();ctx.arc(dx*k,dz*k,1.9,0,7);ctx.stroke();
  }
  if(route){
    ctx.strokeStyle='#58fbe3';ctx.lineWidth=.84;ctx.beginPath();ctx.moveTo(0,0);
    ctx.lineTo(25*Math.sin(route.angle),25*Math.cos(route.angle));ctx.stroke();
  }
  ctx.rotate(Math.PI-(chase?car.heading:car.angle));ctx.fillStyle='#fff';
  ctx.beginPath();ctx.moveTo(0,-3.1);ctx.lineTo(-2,2);ctx.lineTo(0,1);ctx.lineTo(2,2);ctx.fill();ctx.restore();
}
