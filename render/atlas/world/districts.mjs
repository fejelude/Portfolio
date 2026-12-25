// Macro districts use a regular streaming grid, not a repeated city block.
// Original spatial layout informed by the urban photos and planning context:
// GO TOKYO / Harmonica Yokocho and 2k540: irregular pedestrian shopping arcades,
// small party-wall bays, low roofs and covered market sections.
// https://www.gotokyo.org/en/spot/165/
// https://www.gotokyo.org/en/spot/240/index.html
// Shanghai Government / lilong stone-gate houses: compact brick and timber
// rows, inner service rooms and shared narrow lanes.
// https://english.shanghai.gov.cn/en-ScenicSpots/20231211/98e70b4d4c54401895104e4dee9f16d8.html
// Seoul Metropolitan Government / Gwangjang Market and Wonseo-dong's lanes:
// repair workshops and textile stalls, sloping quiet housing at their edges.
// https://english.seoul.go.kr/generation-z-falls-in-love-with-gwangjang-market-from-delicious-street-food-to-trendy-pop-up-stores/
// https://english.seoul.go.kr/bukchon-wonseo-dong-alleyway/
// Fictional streets, not surveys / copies of individual businesses.
import {streetSection} from './streets.mjs';
const B=52;
const mod=(a,m)=>((a%m)+m)%m;
const range=(v,a,b)=>Math.max(a,Math.min(v,b));
const r=(seed,x,z,k=0)=>{
 let n=seed^Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(k,1442695041);
 n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;
};
const descriptors={
 tokyo:{
  market:['Yanaka backstreet','Independent neighbourhood shops, handwritten boards and short covered alleys.'],arcade:['Railway artisan lane','Small craft studios and busy food counters at an elevated rail crossing.'],workshop:['Repair and print lane','Old shutters, delivery bays and workshops tucked behind the shopping street.'],
  residential:['Shitamachi row houses','Low timber-front houses, shared thresholds and secluded courtyards.'],garden:['Pocket shrine garden','A planted breathing space between densely occupied street blocks.'],towers:['Station-side district','Mixed offices and apartments set back from the pedestrian street.']},
 shanghai:{
  market:['Lilong market street','Tight brick lanes and neighbourhood food shops set between stone-gate houses.'],arcade:['Warehouse arcade','Adapted brick premises shelter small trades, with a public courtyard behind.'],workshop:['Longtang service lane','Recessed loading entrances, workshops and shared residential service space.'],
  residential:['Stone-gate residential row','Compact terraced homes around shaded inner passages.'],garden:['Lane garden','A pocket of shared shade, plant beds and benches inside an older city block.'],towers:['Modern exchange quarter','Larger office and mixed-use blocks with articulated podiums and sheltered entrances.']},
 seoul:{
  market:['Jongno market alley','Small fabric, tea and food stalls line a lively pedestrian passage.'],arcade:['Covered textile passage','Independent shops and workshops open beneath a modest protective roof.'],workshop:['Euljiro makers lane','Small fabrication and repair workshops with weathered metal shop fronts.'],
  residential:['Bukchon residential lane','Low hanok-inspired houses and offset courtyard walls follow the hill.'],garden:['Hillside pocket garden','A quiet terraced green edge and paths between residential courtyards.'],towers:['Jongno commercial quarter','Modern mid-rises, small shops and open pedestrian forecourts.']}
};
export function districtInfo(region,kind){
 const D=descriptors[region]||descriptors.tokyo;
 if(kind==='court')return {kind,name:region==='tokyo'?'Historic precinct':region==='shanghai'?'Heritage precinct':'Hanok heritage precinct',description:'The preserved walkable landmark and its intimate approach streets.'};
 if(kind==='canal')return {kind,name:region==='tokyo'?'Canal-side walks':region==='shanghai'?'River frontage':'Stream-side walks',description:'Water, railings, bridge crossings and the quieter rhythm of a city edge.'};
 const [name,description]=D[kind]||D.residential;return {kind,name,description};
}
function macro(region,seed,ix,iz,sites){
 // Seeded overlapping nearest macro-centres create *contiguous* character,
 // not a random checkerboard of every street having another building type.
 const near=Math.min(...sites.map(([x,z])=>Math.hypot(x-ix,z-iz)));
 if(region==='tokyo'&&mod(iz+1,6)===0)return 'arcade';
 // Hand-authored origin neighbours reveal a connected tour in every region,
 // independent of which user seed supplied the fine-scale building variants.
 if(near<=1.5){
   const local={
     tokyo:{'0,1':'market','-1,0':'residential','1,0':'workshop','0,-1':'market','-1,1':'garden','1,1':'market'},
     shanghai:{'0,1':'residential','-1,0':'market','1,0':'workshop','0,-1':'market','-1,1':'garden','1,1':'residential'},
     seoul:{'0,1':'market','-1,0':'workshop','1,0':'residential','0,-1':'garden','-1,1':'residential','1,1':'market'}
   }[region][ix+','+iz];
   if(local)return local;
   return r(seed,ix,iz,16)<.49?'residential':'market';
 }
 const gx=Math.floor(ix/3),gz=Math.floor(iz/3);let distance=Infinity,kind='residential';
 const pool=region==='tokyo'?['market','residential','towers','workshop','garden','residential','market']:
   region==='shanghai'?['market','towers','residential','workshop','garden','market','towers']:
     ['workshop','residential','garden','towers','market','residential','arcade'];
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
   const a=gx+dx,b=gz+dz,vx=3*a+.55+1.9*r(seed,a,b,23),vz=3*b+.55+1.9*r(seed,a,b,24);
   const d=(vx-ix)**2+(vz-iz)**2;
   if(d<distance){distance=d;kind=pool[Math.floor(r(seed,a,b,25)*pool.length)];}
 }
 // Single scattered parks break the row network, but don't colonise the
 // historic landmark entrances or duplicate the larger river open space.
 if(kind!=='garden'&&r(seed,ix,iz,29)<.065)kind='garden';return kind;
}
const styleInfo={
 market:[3.1,13,1,3],arcade:[3.08,12,1,3],workshop:[3.55,14,1,3],
 residential:[2.95,12,1,3],garden:[3,8.5,1,2],towers:[3.27,14,4,12]
};
const shades={
 tokyo:{market:['#e4ddc5','#c9b9a5','#b7b4ab','#d4c7b0'],workshop:['#acb4ad','#9c9990','#c4b7a2','#b9c3bd'],residential:['#cdc4b0','#b2b6aa','#c9b3a3']},
 shanghai:{market:['#c4a58e','#b8a18b','#cfb79f','#b2a79a'],workshop:['#a9ab9e','#b4a597','#c8b59d','#a9b2ae'],residential:['#bbad98','#cec0aa','#ac9e91']},
 seoul:{market:['#d4c6ac','#b9b3a5','#c2b39e','#b8bdba'],workshop:['#a9b2a8','#b4a991','#ccd0c4','#b9aba0'],residential:['#ded0b5','#c1baaa','#b3ac9e']}
};
const widthOf=t=>Math.max(7.6,t);
export function generateDistrict(region,c,seed,ix,iz,sites){
 const kind=macro(region,seed,ix,iz,sites), info=districtInfo(region,kind),ox=ix*B,oz=iz*B,f=(k)=>r(seed,ix,iz,k);
 const axis=kind==='arcade'&&region==='tokyo'?false:f(1)>.5,style=styleInfo[kind],lots=[],points=[],props=[];
 const put=(u,v,w,d,h,variant,face,shade,serial)=>{
   const x=ox+(axis?v:u),z=oz+(axis?u:v);
   lots.push({x,z,w:axis?d:w,d:axis?w:d,h,westEast:axis,face,shade,v:variant,
     row:v<B/2?0:1,residential:kind==='residential'||kind==='market'&&variant<.26||kind==='garden',kind,serial});
 };
 const color=(t)=>{const a=shades[region][kind]||shades[region].market;return a[Math.floor(t*a.length)];};
 if(kind==='towers'){
   // Uneven corners and a linked access court, not parallel office bars.
   const centres=[[14,14],[37.5,14],[13.5,37.7],[37.7,37.5]];
   for(let i=0;i<centres.length;i++){
     const k=58+i*7,p=centres[i],w=14.2+4.2*f(k),d=13+4.4*f(k+1),floors=Math.floor(style[2]+(style[3]-style[2]+1)*f(k+2));
     const u=p[0]+(f(k+3)-.5)*2.05,v=p[1]+(f(k+4)-.5)*2.1,face=axis?(v<26?1:3):(v<26?0:2);
     put(u,v,w,d,floors*style[0],f(k+5),face,color(f(k+6)),i);
   }
 }else if(kind==='garden'){
   // Three inhabited edges; a central green room with one wide street mouth.
   const side=f(35)>.5?1:-1;
   for(let i=0;i<2;i++){
     const k=62+i*7,w=11+3*f(k),d=8.2+1.5*f(k+1),u=14+i*23+(f(k+2)-.5)*1.35,v=26+side*(15.1+f(k+3));
     const face=axis?(v<26?1:3):(v<26?0:2);put(u,v,w,d,(1+Math.floor(f(k+4)*2))*style[0],f(k+5),face,color(f(k+6)),i);
   }
 }else{
   // Two rows, but independent parcel division and setbacks. Broken ends,
   // broad rear spaces and the 4–14m pedestrian lane introduce a readable
   // internal network. The outer 3m sidewalk remains navigable.
   const rowCount=kind==='market'||kind==='arcade'?4:kind==='residential'?3:2;
   for(let row=0;row<2;row++){
     const count=rowCount+(kind==='workshop'&&f(8+row)>.48?1:0)-(kind==='residential'&&f(8+row)>.68?1:0);
     const beginRoad=streetSection(region,axis?0:1,axis?iz:ix),finishRoad=streetSection(region,axis?0:1,(axis?iz:ix)+1);
     const beginInset=beginRoad.kind==='local'?(region==='shanghai'?.65:1.05):beginRoad.kind==='collector'?.35:0,
       endInset=finishRoad.kind==='local'?(region==='shanghai'?.65:1.05):finishRoad.kind==='collector'?.35:0;
     const start=8.0-beginInset+(f(9+row)-.5)*1.2,end=44.0+endInset+(f(11+row)-.5)*1.4,edges=[start];
     for(let i=1;i<count;i++)edges.push(start+(end-start)*i/count+(f(18+row*5+i)-.5)*2.15);
     edges.push(end);
     for(let i=0;i<count;i++){
       const k=55+row*53+i*8,variate=f(k);
       // The largest rows read as separate studio/warehouse structures and
       // the occasional vacant lot becomes a neighbourhood side approach.
       if((kind==='residential'||kind==='workshop')&&count>2&&i===1&&f(k+7)<.28)continue;
       const edgeGap=kind==='market'||kind==='arcade'?1.35:kind==='workshop'?2.40:2.12,d=style[1]-(kind==='arcade'?0:1.40)+f(k+1)*(kind==='market'?3.9:3.2);
       const w=Math.max(3.25,edges[i+1]-edges[i]-edgeGap-f(k+3)*.77),u=(edges[i]+edges[i+1])*.5;
       const outer=streetSection(region,axis?1:0,(axis?ix:iz)+row),inset=outer.kind==='local'?(region==='shanghai'?.73:1.30):outer.kind==='collector'?.43:0;
       const edge=8.05-inset+(kind==='residential'?f(k+2)*(region==='shanghai'?3.2:2.25):f(k+2)*1.42);
       const v=row===0?edge+d/2:B-edge-d/2;
       const floors=kind==='workshop'?(f(k+4)<.68?1:2):kind==='market'||kind==='arcade'?(f(k+4)<.48?2:1+Math.floor(f(k+4)*3)):
         style[2]+Math.floor(f(k+4)*(style[3]-style[2]+1));
       const face=axis?(row?3:1):(row?2:0);put(u,v,w,d,floors*style[0],variate,face,color(f(k+5)),row*7+i);
     }
   }
 }
 // Semantically useful public waypoints stay outside solid building footprints.
 // Physical fittings are tested against existing lots, and remain visible
 // and collidable in the streamed Low/economy variants at the same location.
 function blockedRect(x,z,w,d,pad=.45){
   return lots.concat(props.filter(o=>o.solid)).some(o=>Math.abs(o.x-x)<(o.w+w)*.5+pad&&Math.abs(o.z-z)<(o.d+d)*.5+pad);
 }
 const inParcel=(x,z,w,d)=>x-w/2>=ox+5.3&&x+w/2<=ox+46.7&&z-d/2>=oz+5.3&&z+d/2<=oz+46.7;
 const addProp=(x,z,w,d,kind,face=0,solid=true,variant=.5)=>{
   if(!inParcel(x,z,w,d)||blockedRect(x,z,w,d,.30))return false;
   props.push({x,z,w,d,kind,face,solid,variant});return true;
 };
 const labels={
   market:['produce','tea','browse','meal'],arcade:['craft','browse','meal','rail'],workshop:['service','repair','supply','craft'],
   residential:['mail','shade','meet','quiet'],garden:['rest','shade','view','meet'],towers:['commute','tea','meet','transit']
 }[kind];
 const placeNames={
   tokyo:{produce:'Produce stall',tea:'Tea counter',browse:'Book and stationery shop',meal:'Neighbourhood food counter',craft:'Craft studio',rail:'Rail arcade entrance',service:'Service frontage',repair:'Repair bench',supply:'Delivery recess',mail:'Row house threshold',shade:'Pocket shade',meet:'Street meeting point',quiet:'Quiet residential walk',rest:'Garden bench',view:'Garden view',commute:'Office arrival court',transit:'Station-side walk'},
   shanghai:{produce:'Lane produce stall',tea:'Tea room threshold',browse:'Neighbourhood shop',meal:'Noodle shop',craft:'Workshop counter',rail:'Covered passage',service:'Longtang service entrance',repair:'Repair stall',supply:'Shared loading space',mail:'Stone-gate threshold',shade:'Lane shade',meet:'Shared forecourt',quiet:'Residential walkway',rest:'Courtyard bench',view:'Garden view',commute:'Office arrival',transit:'Walking passage'},
   seoul:{produce:'Market food stall',tea:'Tea and café frontage',browse:'Fabric and paper shop',meal:'Market kitchen',craft:'Artisan shop',rail:'Covered passage',service:'Workshop service door',repair:'Metalworkers’ bench',supply:'Materials delivery bay',mail:'Hanok threshold',shade:'Hillside shade',meet:'Meeting court',quiet:'Quiet hanok alley',rest:'Hillside garden seat',view:'Hillside view',commute:'Office arrival',transit:'Shopping passage'}
 }[region];
 const baseId=region+':'+ix+':'+iz;
 function P(kind,x,z,face,variant){
   if(points.some(p=>(p.x-x)**2+(p.z-z)**2<4)||blockedRect(x,z,.66,.66,.12))return;
   points.push({id:baseId+':'+kind+':'+points.length,kind,name:placeNames[kind],x,z,faceYaw:face,wait:kind==='mail'?1.6:kind==='commute'?2.4:2.9+variant*4.8});
 }
 for(const [j,lot]of lots.entries()){
   const f0=lot.face*Math.PI/2,dx=Math.sin(f0),dz=Math.cos(f0),front=lot.westEast?lot.w:lot.d;
   const along=lot.westEast?lot.d:lot.w,v=r(seed,ix,iz,211+j),side=v<.5?-1:1;
   const px=lot.x+dx*(front/2+1.65)+dz*(along*.12*side),pz=lot.z+dz*(front/2+1.65)-dx*(along*.12*side);
   const label=labels[Math.min(labels.length-1,Math.floor(v*labels.length))];
   if(j%2===0||kind==='market'||kind==='arcade')P(label,px,pz,f0+Math.PI,v);
   if(j%2===0&&along>4.5){
     const role=kind==='workshop'?'service':kind==='market'?'stall':kind==='arcade'?'display':kind==='garden'?'bench':kind==='residential'?'bicycle':'mailbox';
     // Parked work objects hug a single frontage and do not block the route.
     const xx=lot.x+dx*(front/2+.66)+dz*along*.33*side,zz=lot.z+dz*(front/2+.66)-dx*along*.33*side;
     const sz=role==='stall'?1.50:role==='service'?1.65:role==='display'?1.28:role==='bicycle'?1.52:role==='bench'?1.72:.63,
       dd=role==='stall'||role==='service'?.68:role==='bicycle'?.43:.54;
     addProp(xx,zz,lot.westEast?dd:sz,lot.westEast?sz:dd,role,lot.face,true,v);
   }
 }
 if(kind==='garden'){
   // Offset paired benches follow paths along the quiet edge, not another
   // symmetric plaza. Tree/surface placement is stable by physical metres.
   const gt=axis?[[20,15],[31,19],[23,33]]:[[15,19],[34,26],[18,35]];
   for(let j=0;j<gt.length;j++){
     const [x,z]=gt[j];addProp(ox+x,oz+z,1.75,.51,'bench',0,true,f(201+j));
     P(j===2?'view':'rest',ox+x,oz+z+1.68,Math.PI,f(213+j));
   }
 }
 if(!points.length)P(labels[0],ox+26,oz+26,0,.3);
 return {type:kind==='garden'?'grove':kind==='residential'?'lane':'city',district:info,lots,props,points,axis};
}
