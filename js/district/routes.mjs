import {LAND,PLACES} from './geography.mjs';
export {LAND,PLACES};
export const REGIONS={JPN:'Japan',KOR:'South Korea',CHN:'China',PHL:'Philippines',TWN:'Taiwan',HKG:'Hong Kong',MAC:'Macau'};
export const FAVORITES=['Tokyo','Seoul','Shanghai','Kyoto','Osaka','Busan','Beijing','Manila','Taipei','Hong Kong','Sapporo','Chengdu','Naha'];
export const findCity=name=>PLACES.find(p=>p[0]===name);
export const home=PLACES[0];
export const distance=(p,x,z)=>Math.hypot(p[2]-x,p[3]-z);
export function closest(x,z){
  let best=Infinity,place=home;
  for(const p of PLACES){
    const d=(p[2]-x)**2+(p[3]-z)**2;
    if(d<best){best=d;place=p;}
  }
  return place;
}

// Build just the coastline intersections for the rows the car reaches.
const rows=new Map();
export function onLand(x,z){
  let xs=rows.get(z);
  if(!xs){
    xs=[];
    for(const p of LAND){
      for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
        const a=p[i+1],b=p[j+1];
        if((a>z)!==(b>z))xs.push(p[i]+(z-a)*(p[j]-p[i])/(b-a));
      }
    }
    xs.sort((a,b)=>a-b);
    if(rows.size>80)rows.delete(rows.keys().next().value);
    rows.set(z,xs);
  }
  let n=0;
  for(const edge of xs){if(x<edge)break;n++;}
  return n%2===1;
}
export function district(x,z){
  const place=closest(x,z),d=distance(place,x,z),code=place[1];
  const central=d<22;
  const sea=d>48&&!onLand(x,z);
  // Keep the port and suburbs populated, with smaller villages along long roads.
  const urban=!sea&&(d<88+place[4]*18||Math.sin(x*.036)+Math.cos(z*.041)>-.3);
  const snow=z<-1230||(x<-8100&&z<0&&x>-9700);
  const desert=x<-6600&&z<200&&!snow;
  const palms=code==='PHL'||z>2550;
  const old=['Kyoto','Nara','Jeonju','Gyeongju','Beijing','Xi’an','Suzhou','Nagasaki','Dali'].includes(place[0].split(' (')[0]);
  return {place,code,d,central,sea,urban,snow,desert,palms,old};
}

// X and Z are measured in scene units. Every major grid line is navigable.
export const BOUNDS=[-12996,1764,-4620,7584];
export const GRIDS=12;
export const lane=n=>n-Math.round(n/GRIDS)*GRIDS;
export function accessible(x,z,margin=1.34){
  return x>=BOUNDS[0]&&x<=BOUNDS[1]&&z>=BOUNDS[2]&&z<=BOUNDS[3]&&
    (Math.abs(lane(x))<=margin||Math.abs(lane(z))<=margin);
}
