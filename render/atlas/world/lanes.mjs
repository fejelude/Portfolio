// Three original pedestrian blocks. Coordinates are metres. Facades occupy actual
// depth: shop interiors and upper rooms sit behind the face line; they are not cards.
// Type, lot width, setback, number of storeys and side-alley cuts are authored.
// The regional references inform construction, not literal survey geometry.
// Tokyo: gotokyo.org/en/destinations/northern-tokyo/yanaka-and-nezu/index.html
// Shanghai: english.shanghai.gov.cn/en-ScenicSpots/20231211/98e70b4d4c54401895104e4dee9f16d8.html
// Seoul: english.seoul.go.kr/bukchon-wonseo-dong-alleyway/
import * as T from '../../../js/vendor/three-r160.1.mjs';

const palettes={
 tokyo:{plaster:['#d6ccad','#b5bdb2','#ddc6ab','#b7aaa0'], trim:['#634a36','#584637','#404949'], roof:'#646461',brick:'#bc9b86',cloth:['#30474a','#a65743','#c2ab87','#345663'], glow:'#ffce83'},
 shanghai:{plaster:['#d8c8aa','#b2a89a','#c7bdad','#d4c6ab'],trim:['#4e554d','#45473f','#675749'],roof:'#6a6561',brick:'#b79d8e',cloth:['#6c3f32','#546658','#9d7b5e','#454f58'],glow:'#f8c888'},
 seoul:{plaster:['#e1d5bb','#cfc7b5','#d7c7b0','#c9c5b4'],trim:['#6e513d','#5d4c40','#53483d'],roof:'#525c5b',brick:'#a69182',cloth:['#425865','#a08261','#5f695b','#805c4d'],glow:'#f5d6a2'}
};
// Face X, southern/northern end of each party-wall lot, depth, storeys,
// typology and sign ID. Leave 24 x 24 m clear around each landmark, with
// an opening in each return row: visitors can walk around/through each block.
const layout={
 tokyo:[
 [22.1,40.34,47.15,9.4,2,'kissaten',1],[19.5,36.3,40.12,10.2,3,'studio',0],
 [13.4,28.35,35.75,7.45,3,'studio',4],[13.3,16.3,26.05,6.9,2,'kissaten',2],[14.0,6.1,13.25,7.7,3,'books',5],
 [29.4,37.55,43.55,10.3,3,'studio',0],[32.6,44.55,47.05,8.6,2,'books',2],
 [38.65,25.15,36.5,7.4,2,'books',5],[39.3,14.65,24.01,6.6,3,'studio',3],[37.4,5.75,11.35,8.4,2,'kissaten',4]],
 shanghai:[
 [23.8,39.1,47.1,8.3,3,'lilong',1],[13.1,26,37.25,6.7,2,'lilong',2],[13.72,15,25.72,7.2,3,'lanehouse',4],[13.2,6.4,13.1,7.5,2,'lilong',1],
 [28.35,37.95,44.0,10.2,2,'lanehouse',4],[31.9,44.7,47.1,9.5,3,'lilong',0],
 [38.4,28.8,36.41,7.5,3,'lilong',5],[38.7,16.2,27.2,6.8,2,'lanehouse',2],[36.4,5.9,13.45,7.2,3,'lilong',1]],
 seoul:[
 [21.70,39.5,46.8,10.3,1,'hanok',4],[19.0,36.3,38.55,9.5,2,'gallery',0],
 [13.6,23.8,34.8,7.1,1,'hanok',4],[13.7,15.95,22.5,7.2,2,'gallery',0],[13.3,5.9,13.6,6.8,1,'hanok',2],
 [28.5,37.55,44.15,9.75,1,'hanok',4],[32.8,44.9,47.1,8.0,2,'gallery',5],
 [38.2,26.8,36.2,7.1,1,'hanok',1],[38.85,16.55,25.3,6.55,1,'hanok',4],[36.3,6.15,13.3,8.6,2,'gallery',3]]
};
function lots(region,site){
 return layout[region].map(([f,a,b,d,n,t,sign],i)=>{
   // Satellite sites have different sections/profile heights, but the corridor's
   // central sightline, foundations and recesses still line up for navigation.
   const s=f<26?1:-1;
   if(site===1&&i%3===1){f-=s*.65;n+=region==='seoul'?0:1;}
   if(site===2&&i%4===0){a+=.4;f-=s*.53;n=Math.max(1,n-1);}
   return {f,a,b,d,n,t,sign:(sign+(site===1?2:0))%6,s,w:b-a,z:(b+a)*.5,id:i+19*site};
 });
}
const vec=new T.Vector3(),q=new T.Quaternion(),eu=new T.Euler(),up=new T.Vector3(0,1,0);
function beam(batch,mat,[x,y,z],[x1,y1,z1],width,col){
 vec.set(x1-x,y1-y,z1-z);const l=vec.length();if(l<.001)return;
 q.setFromUnitVectors(up,vec.multiplyScalar(1/l));eu.setFromQuaternion(q);
 batch.put(mat,'taper',(x+x1)/2,(y+y1)/2,(z+z1)/2,width,l,width,col,eu.x,eu.y,eu.z);
}
function cable(batch,a,b,sag,width,color){
 const pt=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t];
 let prev=a;for(let j=1;j<=7;j++){const next=pt(j/7);beam(batch,'neutral',prev,next,width,color);prev=next;}
}
export function laneGeometry(){
 // Sloped gable end and separately modelled hip/giwa covering: every eave
 // has thickness, uplift at the corner and a true pitch (also on low preset).
 const geom=(pos,idx,uv)=>{
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
 };
 const roof=(hip,lite=false)=>{
   const pos=[],idx=[],uv=[];
   function face(p0,p1,p2,p3){const i=pos.length/3;pos.push(...p0,...p1,...p2,...p3);uv.push(0,0,1,0,1,1,0,1);idx.push(i,i+1,i+2,i,i+2,i+3);}
   const H=hip?.10:0,tip=hip?.29:.5;
   const P=(s,z,t)=>[s*.5*(1-t),H*(1-t)**2*(2*Math.abs(z))**4+t*(.50+.50*t),z*(1-t)+2*tip*z*t];
   const rows=lite?2:5,cols=lite?4:10,ends=lite?3:6;
   for(const side of [-1,1])for(let v=0;v<rows;v++)for(let i=0;i<cols;i++){
     const a=-.5+i/cols,b=a+1/cols,t=v/rows,u=(v+1)/rows;
     const pts=[P(side,a,t),P(side,b,t),P(side,b,u),P(side,a,u)];
     if(side>0)pts.reverse();face(...pts);
     if(v===0){const p=P(side,a,0),q=P(side,b,0),bs=[...p],bt=[...q];bs[1]-=.12;bt[1]-=.12;const edge=[p,q,bt,bs];if(side<0)edge.reverse();face(...edge);}
   }
   for(const side of [-1,1])for(let j=0;j<rows;j++)for(let i=0;i<ends;i++){
     const x=-.5+i/ends,xx=x+1/ends,t=j/rows,u=(j+1)/rows;
     const f=(x,t)=>[x*(1-t),H*(1-t)**2*(2*Math.abs(x))**4+t*(.5+.5*t),side*(.5*(1-t)+tip*t)];
     const pts=[f(x,t),f(xx,t),f(xx,u),f(x,u)];if(side<0)pts.reverse();face(...pts);
     if(j===0){const p=f(x,0),q=f(xx,0),bp=[...p],bq=[...q];bp[1]-=.12;bq[1]-=.12;const e=[p,q,bq,bp];if(side>0)e.reverse();face(...e);}
   }
   // The closed soffit lies within the true plan dimensions. At grazing
   // camera angles the sloped roof retains its finite eave thickness.
   face([-.5,-.13,-.5],[.5,-.13,-.5],[.5,-.13,.5],[-.5,-.13,.5]);
   return geom(pos,idx,uv);
 };
 // Interpret the original front-elevation art as construction geometry:
 // segment the lintel, sill, frame, door and glazing in normal-depth space.
 // Each patch has its actual pictured UV subset; the sidewalls at every
 // depth discontinuity are real triangles with a continuous color sample.
 const relief=(boxes,compact=false)=>{
   const X=[...new Set([0,1,...boxes.flatMap(b=>[b[0],b[2]])])].sort((a,b)=>a-b);
   const Y=[...new Set([0,1,...boxes.flatMap(b=>[b[1],b[3]])])].sort((a,b)=>a-b);
   const depth=(x,y)=>{let z=0;for(const b of boxes)if(x>b[0]&&x<b[2]&&y>b[1]&&y<b[3])z=b[4];return z;};
   const pos=[],idx=[],uv=[],point=(x,y,z)=>[x-.5,.5-y,z],quad=(pts)=>{
     const n=pos.length/3;for(const [x,y,z] of pts){pos.push(...point(x,y,z));uv.push(x,1-y);}idx.push(n,n+1,n+2,n,n+2,n+3);
   };
   if(compact){
     // Same UV-aligned depth steps, no dropped triangles or collapsed doors:
     // merge coplanar cells into maximal rectangles and merge equal sidewalls.
     const nx=X.length-1,ny=Y.length-1,zs=Array.from({length:ny},(_,j)=>Array.from({length:nx},(_,i)=>depth((X[i]+X[i+1])/2,(Y[j]+Y[j+1])/2)));
     const used=Array.from({length:ny},()=>new Uint8Array(nx));
     for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
       if(used[y][x])continue;const z=zs[y][x];let r=x+1,b=y+1;
       while(r<nx&&!used[y][r]&&zs[y][r]===z)r++;
       outer:while(b<ny){for(let i=x;i<r;i++)if(used[b][i]||zs[b][i]!==z)break outer;b++;}
       for(let j=y;j<b;j++)used[j].fill(1,x,r);
       quad([[X[x],Y[b],z],[X[r],Y[b],z],[X[r],Y[y],z],[X[x],Y[y],z]]);
     }
     for(let i=1;i<nx;i++)for(let j=0;j<ny;){
       const prior=zs[j][i-1],z=zs[j][i];let k=j+1;
       while(k<ny&&zs[k][i-1]===prior&&zs[k][i]===z)k++;
       if(z!==prior)quad([[X[i],Y[k],prior],[X[i],Y[k],z],[X[i],Y[j],z],[X[i],Y[j],prior]]);j=k;
     }
     for(let j=1;j<ny;j++)for(let i=0;i<nx;){
       const prior=zs[j-1][i],z=zs[j][i];let k=i+1;
       while(k<nx&&zs[j-1][k]===prior&&zs[j][k]===z)k++;
       if(z!==prior)quad([[X[i],Y[j],z],[X[k],Y[j],z],[X[k],Y[j],prior],[X[i],Y[j],prior]]);i=k;
     }
   }else for(let j=0;j<Y.length-1;j++)for(let i=0;i<X.length-1;i++){
     const x=X[i],xx=X[i+1],y=Y[j],yy=Y[j+1],z=depth((x+xx)/2,(y+yy)/2);
     quad([[x,yy,z],[xx,yy,z],[xx,y,z],[x,y,z]]);
     if(i>0){const prev=depth((X[i-1]+x)/2,(y+yy)/2);if(prev!==z)quad([[x,yy,prev],[x,yy,z],[x,y,z],[x,y,prev]]);}
     if(j>0){const prev=depth((x+xx)/2,(Y[j-1]+y)/2);if(prev!==z)quad([[x,y,z],[xx,y,z],[xx,y,prev],[x,y,prev]]);}
   }return geom(pos,idx,uv);
 };
 const profiles={
   shopOld:([[.02,.025,.97,.28,-.03],[.28,.10,.72,.25,-.084],[.0,.298,1,.390,.15],[.28,.46,.952,.954,-.085],[.31,.50,.939,.74,-.165],[.32,.49,.344,.96,.04],[.458,.465,.468,.968,.02],[.632,.46,.646,.956,.023],[.944,.46,.966,.96,.060],[.03,.46,.258,.76,.035],[.0,.955,1,1,.080]]),
   shopMarket:([[.04,.175,.95,.337,-.018],[.06,.190,.929,.305,-.077],[.041,.317,.951,.36,.056],[.045,.367,.944,.932,-.073],[.06,.392,.21,.756,-.181],[.24,.38,.383,.685,-.160],[.401,.38,.555,.685,-.145],[.59,.395,.70,.76,-.179],[.738,.395,.926,.76,-.184],[.225,.37,.24,.928,.026],[.386,.37,.403,.928,.031],[.562,.37,.58,.934,.044],[.708,.37,.73,.934,.028],[.045,.764,.219,.796,.055],[.578,.765,.944,.791,.052],[.04,.93,.95,.97,.064]]),
   shopStone:([[.042,.093,.484,.740,-.043],[.06,.15,.47,.72,-.078],[.046,.72,.490,.750,.083],[.535,.16,.96,.936,-.052],[.58,.24,.91,.91,-.125],[.54,.15,.95,.21,.088],[.54,.22,.57,.96,.059],[.91,.22,.95,.96,.06],[.535,.928,.96,.971,.078]]),
   shopHan:([[0,.007,1,.119,.13],[.094,.236,.669,.688,-.044],[.113,.257,.657,.668,-.131],[.222,.252,.231,.673,.015],[.334,.25,.344,.674,.019],[.543,.25,.555,.675,.023],[.094,.676,.68,.715,.081],[.681,.244,.916,.92,-.074],[.71,.287,.883,.613,-.168],[.678,.242,.699,.927,.038],[.9,.238,.916,.929,.053],[.681,.914,.918,.947,.060]])
 };
 const reveals={};for(const [k,boxes] of Object.entries(profiles)){reveals[k]=relief(boxes);reveals[k+'Eco']=relief(boxes,true);}
 // A tapered, folding leaf, with a central vein and thickness implied by
 // a three-column surface. Groundcover silhouettes differ from leafy trees.
 const grassBlade=(()=>{
   const p=[],uv=[],ix=[];for(let j=0;j<=5;j++){const t=j/5,span=(.5*(1-t)**.63+.006)*(.62+.38*Math.sin(t*Math.PI));
     for(const k of [-1,0,1]){p.push(k*span,t,.43*t*t+(k===0?.018:0));uv.push((k+1)*.5,t);}
     if(j)for(let k=0;k<2;k++){const a=(j-1)*3+k;ix.push(a,a+1,a+4,a,a+4,a+3,a+4,a+1,a,a+3,a+4,a);}
   }return geom(p,ix,uv);
 })();
 const lowBowl=new T.LatheGeometry([[.48,0],[.62,.14],[.90,.62],[1.0,.86],[1.0,.96],[.94,1],[.91,.9],[.58,.28]].map(([x,y])=>new T.Vector2(x*.5,y)),18);
 const lamp=new T.LatheGeometry([[-.5,.19],[-.44,.28],[-.31,.41],[0,.48],[.32,.40],[.45,.25],[.5,.18]].map(([y,x])=>new T.Vector2(x,y)),14);
 // Shallow convex shop awning with a hanging scalloped hem; its daylight
 // silhouette is visibly different from a miniature concrete roof slab.
 const canopy=(compact=false)=>{
   const pos=[],uv=[],idx=[],steps=compact?8:24,ribs=compact?2:8;
   for(let j=0;j<=steps;j++)for(let i=0;i<=ribs+1;i++){
     const u=j/steps, v=Math.min(1,i/ribs),hem=i>ribs;
     const y=.23*(1-v)-.12*v*v-.033*Math.sin(Math.PI*v)-.016*Math.sin(Math.PI*u*8)**2*v-(hem?.12+.029*Math.sin(Math.PI*u*12)**2:0);
     pos.push(v-.5,y,u-.5);uv.push(u,hem?0.0:1.-v*.82);
   }
   for(let j=0;j<steps;j++)for(let i=0;i<=ribs;i++){const a=j*(ribs+2)+i;idx.push(a,a+ribs+2,a+1,a+1,a+ribs+2,a+ribs+3);}
   return geom(pos,idx,uv);
 };
 const wallCard=new T.PlaneGeometry(1,1);const hoop=new T.TorusGeometry(.5,.027,5,28);
 // Isolated glazing crops from the upper atlases. Continuous physical wall
 // cladding supplies the masonry; only the matching window itself is sampled.
 // Coordinates are normalized image pixels (top-origin y). No façade poster.
 const glassCrop=([x,y,x1,y1])=>geom([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],[0,1,2,0,2,3],[x,1-y1,x1,1-y1,x1,1-y,x,1-y]);
 const windowCrops={
   tokyo:[[.031,.581,.316,.875],[.400,.579,.680,.842],[.763,.593,.945,.783],[.034,.161,.317,.452],[.399,.125,.684,.417],[.767,.187,.940,.287]],
   shanghai:[[.115,.786,.288,.935],[.417,.782,.585,.936],[.725,.785,.885,.936],[.113,.475,.287,.625],[.416,.475,.583,.626],[.723,.475,.886,.628]],
   seoul:[[.061,.715,.300,.925],[.422,.732,.701,.925],[.760,.724,.930,.925],[.063,.398,.300,.585],[.423,.411,.702,.588],[.761,.405,.912,.578]]
 };
 const windows={};for(const [region,crops] of Object.entries(windowCrops))for(let i=0;i<crops.length;i++)windows['upperGlass-'+region+'-'+i]=glassCrop(crops[i]);
 const cover=new T.CylinderGeometry(.5,.5,1,24);
 return {...reveals,...windows,lowBowl,grassBlade,hoop,wallCard,canopy:canopy(),canopyEco:canopy(true),gableRoof:roof(false),hipRoof:roof(true),hipRoofLite:roof(true,true),gableRoofLite:roof(false,true),paperLamp:lamp,round:cover};
}
export function laneOccluders(region,site,ox,oz){
 const p=palettes[region];return lots(region,site).map(({f,a,b,d,s,n,t,id})=>{
   const han=t==='hanok',sh=region==='shanghai',timber=t==='kissaten'||t==='books';
   const ground=han?2.52:sh?3.35:3.04,step=sh?3.16:2.83,pitch=han?1.63:sh?1.55:timber?1.85:.45;
   return {x:ox+f-s*d*.5,z:oz+(a+b)*.5,w:d,d:b-a,h:ground+(n-1)*step+pitch,shade:sh?p.brick:p.plaster[id%4]};
 });
}
export function laneObstacles(region,site,ox,oz){
 const out=[];for(const {f,a,b,d,s} of lots(region,site)){
   // Open bays are visible through clear glazing. Their floor line is a
   // physically closed shop boundary, not a walk-through rectangle of boxes.
   out.push({x:ox+f-s*d*.5,z:oz+(a+b)*.5,w:d,d:b-a});
 }return out;
}
const ink='#373b39', zinc='#94958a',coal='#474b4a';
export function buildLanes(batch,region,site,ox,oz,detail,elev,curb,distShade,hasProp=()=>false,lite=false,economy=false){
 const rows=lots(region,site),p=palettes[region],practicals=[];
 const H=(x,z)=>elev(region,x,z)+curb;
 for(const row of rows){
   const {f,d,w,z,s,n,t,id,sign}=row,fx=ox+f,zz=oz+z,y=H(fx,zz);
   const k=id%4,nar=w<3.9,half=w/2,front=s>0?1:3,ornament=detail===0&&!economy;
   const insertShape=region==='tokyo'?(id%2?'shopMarket':'shopOld'):region==='shanghai'?'shopStone':'shopHan';
   const at=(o,h,u)=>[fx+s*o,y+h,zz+u];
   // local o is toward the street, u along the street. Feet run a short way
   // underground so terrain interpolation never leaves cracks under a building.
   const B=(mat,o,h,u,dep,ht,len,c='#ffffff',rz=0,rx=0,shape='box')=>batch.put(mat,shape,...at(o,h,u),dep,ht,len,c,rx,0,rz*s);
   const line=(mat,a,b,rad,c)=>beam(batch,mat,at(...a),at(...b),rad,c);
   const badge=(o,h,u,len,ht,i=sign)=>batch.faceSign(...at(o,h,u),len,ht,front,i);
   const ground=t==='hanok'?2.52:region==='shanghai'?3.35:3.04,step=region==='shanghai'?3.16:2.83,top=ground+(n-1)*step;
   const timber=t==='kissaten'||t==='books',sh=region==='shanghai',han=t==='hanok',shop=t!=='lilong'&&!han,plaster=p.plaster[k],wood=p.trim[id%3],stone=sh?'#c3b5a2':'#99998b',recess=shop?1.58:.38;
   const bodyMat=sh?'laneBrick':timber?'timber':'plaster', bodyColor=sh?p.brick:timber?'#c1ab92':plaster;
   const roofType=sh?'gableRoof':han?'hipRoof':timber?'gableRoof':null;
   // Rear mass and party walls instead of a solid frontage with painted holes.
   B(bodyMat,-(d+recess)*.5,(top-.25)/2,0,d-recess,top+.25,w,bodyColor);
   B('plaster',-(d+.02)/2,-.265,0,d+.10,.60,w+.05,stone);
   for(const end of [-1,1])B(bodyMat,-recess/2,top/2,end*(half-.11),recess+.03,top,.22,bodyColor);
   if(n>1) B(bodyMat,-.42,ground+(top-ground)*.5,0,.85,top-ground,w,bodyColor);
   if(roofType){
     const pitch=han?1.63:sh?1.55:1.85,overhang=han?1.23:sh?.35:.72;
     B('roof',-d*.5,top+.10,0,d+overhang*2,pitch,w+(han?1.65:.83),p.roof,0,0,roofType);
     B('timber',-d*.5,top+.045,0,d+.41,.21,w+.28,wood);
     B('roof',-d*.5,top+.10+pitch,0,.21,.22,w*(han?.62:1)+.7,p.roof);
     if(han&&detail<2){
       for(let j=-half-.58;j<half+.65;j+=economy?.87:.29){
         line('roof',[.29,top-.13,j],[1.13,top+.10,j],.085,'#9a9890');
       }
       for(const m of [-1,1])line('roof',[-d*.5,top+1.78,m*w*.29],[1.14,top+.22,m*(half+.70)],.24,'#777b74');
     }
   }else{
     B('roof',-d*.5,top+.015,0,d+.37,.18,w+.31,'#aba99c');
     for(const e of [-1,1])B('plaster',-d*.5,top+.25,e*(half-.10),d+.12,.47,.19,plaster);
     B('plaster',-.07,top+.26,0,.18,.49,w,plaster);
     if(!nar){B('metal',-d*.65,top+.62,-w*.16,1.32,1.27,1.82,'#c1bfb1');B('neutral',-d*.65,top+1.33,-w*.16,1.39,.16,1.9,'#858880');}
   }
   if(detail===2)continue;
   // Strong party walls, damp skirting and real projecting cornice/drip edge.
   if(!shop)B('neutral',-.035,.28,0,.13,.44,w+.025,stone);
   B('timber',.055,ground-.08,0,.26,.18,w+.11,wood);
   if(sh){
     for(let y0=ground+.12;y0<top+.05;y0+=step){
       B('plaster',.13,y0,0,.28,.15,w+.20,'#d5c8b2');
       B('plaster',.095,y0+.16,0,.18,.10,w+.11,'#b5a794');
     }
   }
   const bays=Math.max(1,Math.round((w-.4)/(han?2.0:2.54))),span=(w-.44)/bays;
   const stories=region==='tokyo'?2:3;
   const elevationPlate=detail===0 && n>=stories && !han && !nar && (id%3!==2);
   if(elevationPlate){
     const ht=step*(n-1)-.17,ww=Math.min(w-.28,ht*1.52);
     // Upper elevations were authored with full floor counts. For 1 or 2
     // visible floors, use the naturally aligned subset rather than scaling
     // an entire three-storey plate into the height of one small room.
     if(n-1>=stories){
       batch.put('upperInset','wallCard',...at(.198,ground+.08+ht/2,0),ww,ht,1,'#d4cfc5',0,s*Math.PI/2);
     }else{
       const mat='upperCrop'+(n-1);
       batch.put(mat,'wallCard',...at(.198,ground+.08+ht/2,0),Math.min(w-.19,step*stories*1.24),ht,1,'#d4cfc5',0,s*Math.PI/2);
     }
   }
   for(let l=1;l<n;l++){
     let lo=ground+step*(l-1)+.45,ww=span*.72,hh=sh?1.95:1.66;
     for(let j=0;j<bays;j++){
       const u=-half+.22+(j+.5)*span;if(elevationPlate)continue;
       // Splayed shadow reveal, window glass, transom divider and projecting sill.
       B('neutral',.064,lo+hh*.5,u,.13,hh+.12,ww+.13,ink);
       B('glass',.138,lo+hh*.5,u,.048,hh-.09,ww-.08,(j+l+id)%7===0?'#cec0a0':'#a9b4ae');
       B('timber',.178,lo+hh*.53,u,.085,hh,.058,wood);
       B('timber',.174,lo+hh*.73,u,.085,.077,ww,wood);
       B('plaster',.14,lo-.07,u,.31,.13,ww+.20,stone);
       if(sh&&ww>1){for(const sg of [-1,1]){B('timber',.16,lo+.5*hh,u+sg*(ww*.63),.13,hh,ww*.23,wood);
         if(ornament)for(let v=0;v<6;v++)B('neutral',.242,lo+.18+v*.28,u+sg*(ww*.63),.07,.04,ww*.21,'#7e8171');}}
       else if(ornament&&((id+j+l)%3===0)){
         B('neutral',.34,lo+.15,u,.73,.095,ww+.31,'#858a80');
         for(const end of [-1,1])B('metal',.57,lo+.51,u+end*ww*.46,.047,.69,.055,'#aeb2a8');
         B('metal',.58,lo+.85,u,.065,.054,ww+.16,'#aeb2a8');
         for(let ti=0;ti<4;ti++)B('neutral',.57,lo+.5,u+ww*(ti/4-.36),.038,.67,.037,'#828780');
       }
     }
   }
   // Selected corners turn the shop onto the return; near-field detail comes
   // from specifically authored shop-elevation maps, with real trim, hoods,
   // thresholds and a 0.48 m projecting awning around them, not a backdrop.
   const corner=detail===0 && w>4.5 && (id%3!==2);
   if(corner){
     const ww=Math.min(4.6,d*.63),hh=sh?3.93:han?2.62:3.42;
     const oo=-Math.min(d*.39,ww*.54+.15),u=half+.095,key='streetInset'+(region==='tokyo'&&id%2?1:0);
     // The art's full spread maps 1:1 onto one set of doors/windows.
     batch.put(key,insertShape,...at(oo,.17+hh*.5,u+.135),ww,hh,.70,'#f3f0e8');
     for(const e of [-1,1])B('timber',oo+ww*.5*e,hh*.5+.15,u+.037,.115,hh+.13,.17,wood);
     B('timber',oo,hh+.19,u+.10,ww+.31,.17,.36,wood);
     B('plaster',oo,.15,u+.03,ww+.28,.16,.35,stone);
     if(!sh)B('roof',oo,hh+.30,u+.31,ww+.42,.13,.75,p.roof,0,-.08);
   }
   // Both return faces have their own windows: corners still work when seen
   // obliquely, unlike an infinitely thin shopfront image.
   for(const e of [-1,1])for(let j=0;j<Math.max(2,Math.floor(d/2.8));j+=economy?2:1){
     const o=-1.35-j*2.75;if(o<-d+.65)continue;
     for(let l=0;l<n;l++){
       if(corner&&e===1&&l===0&&Math.abs(o+Math.min(d*.39,Math.min(4.6,d*.63)*.54+.15))<Math.min(4.6,d*.63)*.5+.6)continue;
       const yy=l===0?1.59:ground+(l-1)*step+1.34;
       B('neutral',o,yy,e*(half+.025),1.19,1.49,.065,wood);
       B('glass',o,yy,e*(half+.070),1.07,1.37,.05,'#aab1a4');
       B('timber',o,yy,e*(half+.114),.067,1.39,.06,wood);
       B('plaster',o,yy-.77,e*(half+.085),1.29,.13,.22,stone);
     }
   }
   const hero=row.b>36 && w>4.8;
   // Set the primary original merchant/gate texture in a REAL door/window
   // recess, visible on approach; material art is just the fitted inner
   // face. Posts, door pulls, roof, hanging sign, shop lights and returns
   // remain dimensional. Each hero uses the map at domestic scale, never
   // stretched across a whole building.
   const inset=(o,h,u,ww,hh)=>batch.put('streetInset'+(region==='tokyo'&&id%2?1:0),insertShape,...at(o,h,u),ww,hh,1,'#faf8ed',0,s*Math.PI/2);
   if(han||t==='lilong'){
     // Dwellings have a heavy raised threshold; artisan shops have a shadowed
     // 1.6 m deep arcade. Neither reads like the face of a cardboard box.
     const barn=han?Math.min(w*.44,2.6):Math.min(w*.40,1.8),doorU=-half+w*.55;
     B(han?'plaster':'laneBrick',-.055,ground*.5,0,.18,ground,w,han?plaster:p.brick);
     if(!hero){B('neutral',.060,1.11,doorU,.11,2.23,barn+.18,ink);
     for(const a of [-1,1]){const u=doorU+a*barn*.25;B('timber',.139,1.125,u,.11,2.16,barn*.49,wood);
       for(let y1=0;y1<3;y1++)B('neutral',.206,.46+y1*.65,u,.03,.48,barn*.36,han?'#78624e':'#5c5246');
       B('metal',.27,1.07,doorU+a*.11,.08,.10,.07,'#bfaa7c');}}
     for(const a of [-1,1])B(han?'timber':'plaster',.16,1.29,doorU+a*(barn/2+.14),.34,2.6,.26,han?wood:'#d6cab5');
     B(han?'timber':'plaster',.17,2.53,doorU,.41,.27,barn+.62,han?wood:'#cdbfa7');
     if(sh){B('plaster',.23,2.74,doorU,.52,.15,barn+.84,'#c8bda5');B('plaster',.15,2.9,doorU,.34,.17,barn+.49,'#b4a691');}
     if(han){B('laneBrick',.115,.41,0,.29,.83,w-.1,'#a39b8c'); // keep threshold clear
       B('timber',.271,.42,doorU,.031,.61,barn*.96,wood);
       for(const a of [-1,1])B('timber',.11,1.57,a*(half-.17),.29,1.87,.24,wood);
       B('timber',.14,2.35,0,.30,.18,w+.16,wood);
     }
     if(hero){
       const width=Math.min(w-.48,sh?3.6:3.18),hh=sh?3.0:2.39;
       inset(.395,hh*.5+.16,doorU,width,hh);
       for(const v of [-1,1])B(han?'timber':'plaster',.30,1.39,doorU+v*width*.5,.22,hh+.17,.15,han?wood:stone);
       B(han?'timber':'plaster',.33,hh+.20,doorU,.33,.145,width+.24,han?wood:stone);
     }
     if(detail===0){
       const plate=doorU+(doorU<0?1:-1)*(barn/2+.45);
       B('neutral',.215,1.86,plate,.072,.28,.41,region==='seoul'?'#43566b':'#66675e');
       badge(.258,1.85,plate,.36,.225,6+id%2);
     }
   }else{
     const mantle=ground-.29;
     B('timber',-.68,.15,0,1.46,.20,w-.17,'#a38d75');
     B('neutral',-.65,mantle,0,1.53,.24,w-.10,'#716952');
     const rear=-(recess-.025);
     B('neutral',rear,1.48,0,.055,2.44,w-.23,k===2?'#6e7167':'#7d6247');
     const doorU=half-w*.24;
     for(let j=0;j<=bays;j++)B('timber',.003,1.54,-half+.10+j*(w-.2)/bays,.17,2.89,.115,wood);
     B('timber',.020,2.34,0,.18,.11,w-.12,wood);
     // A partial glass door physically offset from the deep, open service hatch.
     if(!hero){B('glass',-.26,1.27,doorU,.058,2.22,Math.min(.86,w*.25),'#aaa188');
     B('timber',-.226,1.31,doorU,.10,.06,Math.min(.84,w*.25),wood);
     B('metal',-.189,1.11,doorU+.24,.095,.24,.032,'#c4bba5');}
     const innerW=Math.min(w*(t==='studio'?.53:.59),3.45);
     const counterW=hero?Math.max(.45,w-innerW-.88):w*(nar?.40:.53),counterU=hero?-half+.18+counterW*.5:-w*.16;
     B('timber',-.62,.60,counterU,.76,1.0,counterW,'#a88b6b');
     B('neutral',-.62,1.13,counterU,.87,.095,counterW+.12,'#cbbca5');
     if(detail===0){
       for(let shelf=0;shelf<2;shelf++){
         const sy=1.24+shelf*.49;B('timber',-1.25,sy,counterU,.44,.057,counterW,wood);
         const num=Math.max(economy?2:3,Math.min(economy?5:12,Math.floor(counterW/(economy?.51:.24))));
         for(let j=0;j<num;j++){
           const u=counterU+(j+.5-num*.5)*counterW/num;
           if((j+id+shelf)%7===0)continue;
           const colors=['#d4b779','#9e6c56','#557267','#b7b8a1','#805c46','#c1b297'];
           const c2=colors[(j*5+id+shelf)%colors.length],v=((j*3+id)%6)*.023;
           B('neutral',-1.15,sy+.164+v*.5,u,.16,.27+v,.115+(t==='books'?.07:.005),c2,0,0,t==='books'?'box':'round');
           if(t!=='books'&&!economy)B('neutral',-1.15,sy+.32+v,u,.073,.065,.07,'#806e50',0,0,'round');
         }
       }
       B('glow',-1.26,2.58,counterU,.087,.075,counterW*.76,p.glow);
     }
     const awning=timber?.97:t==='studio'?.64:.81;
     batch.put('canvasAwning','canopy',...at(awning*.48,ground+.07,0),awning+.14,1,w-.08,p.cloth[k],0,s<0?Math.PI:0);
     for(const end of [-1,1]){const endU=end*(half-.20);
       line('metal',[.06,ground-.27,endU],[awning-.08,ground-.04,endU],.042,'#756e60');
     }
     B('neutral',awning*.97,ground-.076,0,.042,.039,w-.11,'#776c5f');
     if(t==='kissaten'){
       // Split dyed curtain with sagging lower hems (noren), not a continuous banner.
       for(let j=0;j<5;j++){const u=-half+.26+(j+.5)*(w-.54)/5;
         B('neutral',.26,2.32+.035*Math.sin(j*2.6),u,.072,.43+.055*Math.cos(j), (w-.54)/5-.035,p.cloth[k],.052*Math.sin(j));
       }
     }
     if(!nar){B('timber',.19,ground+.46,0,.30,.67,w*.76,wood);badge(.355,ground+.465,0,Math.min(w*.67,2.14),.66);}
     if(hero){
       const ww=Math.min(w*(t==='studio'?.53:.59),3.45),hh=Math.min(2.78,ground-.27);
       // The near opening reads as a shop with doors, not identical bottles
       // on a shelf. Leave one separate service hatch open to the interior.
       const handU=w*.5-ww*.5-.19,depth=timber?.22:.32;inset(-depth,hh*.5+.20,handU,ww,hh);
       for(const sv of [-1,1]){
         B('timber',-depth*.44,hh*.5+.20,handU+sv*ww*.50,depth+.12,hh+.085,.083,wood);
       }
       B('timber',-depth*.46,.152,handU,depth+.14,.19,ww+.11,'#948776');
       B('neutral',-depth*.51,hh+.19,handU,depth+.19,.105,ww+.14,'#8a8372');
       B('timber',.055,hh*.5+.21,handU-ww*.5,.14,hh+.09,.11,wood);
       B('timber',.04,hh+.20,handU,.16,.105,ww+.15,wood);
       B('timber',.049,.154,handU,.11,.064,ww+.07,'#766f60');
       B('metal',-depth+.045,1.12,handU+.17,.092,.18,.031,'#a19982');
     }
     B('glow',.22,2.68,counterU,.21,.105,.39,p.glow);
     if(practicals.length<4&&w>4)practicals.push({x:fx+s*.70,y:y+2.53,z:zz+counterU,color:region==='tokyo'?0xffb77c:0xffd4a1,power:48,range:6.5});
   }
   if(detail===0){
     // Real blade signs (the typography faces the direction of pedestrian travel).
     // Vary size, height and mounting; not all merchants get a projecting sign.
     if(shop&&!nar&&id%3!==0){
       const u=half-.45,hh=t==='studio'?.86:.64,lw=t==='studio'?1.28:1.03,yy=t==='studio'?4.28:2.98;
       for(const a of [-1,1])B('metal',.62,yy+a*hh*.36,u,1.29,.052,.091,zinc);
       B('neutral',1.07,yy,u,lw,hh,.17,p.cloth[k]);
       for(const [v,dir] of [[1,0],[-1,2]])batch.faceSign(...at(1.07,yy,u+v*.092),lw*.95,hh*.96,dir,sign);
     }
     // Cast iron downpipes couple at the storey lines. A few asymmetric
     // condenser boxes, louvres, steel mounting brackets and dog-leg ducts.
     const u=-half+.26;
     B('metal',.21,top*.465,u,.092,top*.93,.092,'#999b8d',0,0,'round');
     for(let j=.48;j<top-.3;j+=economy?3.42:1.71)B('neutral',.21,j,u,.127,.067,.127,'#626964',0,0,'round');
     if(!economy&&!han&&n>1&&id%2===0){
       const acU=half-.89,acY=ground+.63;
       B('neutral',.28,acY,acU,.53,.68,1.02,'#bbb9a6');
       B('neutral',.56,acY,acU,.055,.55,.69,'#686e68');
       for(let j=0;j<7;j++)B('metal',.60,acY-.23+j*.077,acU,.029,.027,.66,'#b2b2a3');
       for(const a of [-1,1])B('metal',.29,acY-.40,acU+a*.34,.65,.052,.065,'#96978a');
     }
     // A shoji-like corner glow or a suspended paper lantern, limited to actual public entries.
     if(t==='kissaten'||(sh&&id%3===0)){
       const u=half-.73;line('metal',[.15,2.8,u],[.84,2.8,u],.055,coal);
       B('neutral',.81,2.64,u,.034,.33,.034,ink);
       B('lampPaper',.81,2.30,u,.41,.55,.41,sh?'#cf9a73':'#dfc7ab',0,0,'paperLamp');
       for(const e of [-1,1])B('neutral',.81,2.30+e*.276,u,.19,.047,.19,'#534e41',0,0,'round');
     }
   }
   if(detail<2&&!economy)distShade(batch,region,fx+s*.15,zz,3.25,w*.97);
 }
 if(detail<2&&region!=='seoul'){
   // Utility wires follow mixed roof heights, with one diagonal crossing,
   // not a repetitive string stretched in front of every shrine.
   const A=[ox+19.2,H(ox+19.2,oz+44)+6.78,oz+44.6],
         B=[ox+32.3,H(ox+32.3,oz+38)+7.85,oz+38.7];
   cable(batch,A,B,.57,.037,'#474645');
   if(region==='tokyo'){for(let i=1;i<=(economy?1:2);i++)cable(batch,[A[0],A[1]+i*.10,A[2]+i*.15],[B[0],B[1]+i*.08,B[2]+i*.16],.52+.07*i,.024,'#504e48');}
 }
 if(detail<2){
   // Subordinate edges of a real paved lane: inset grated drainage runs and
   // a stamped utility lid. The continuous central paving stays map-scaled.
   const tiles=region==='seoul'?16:4,unit=(52-9.10)/tiles;
   const patch=(x,z)=>{
     const i=Math.min(tiles-1,Math.max(0,Math.floor((x-ox-4.55)/unit))),j=Math.min(tiles-1,Math.max(0,Math.floor((z-oz-4.55)/unit)));
     const l=ox+4.55+i*unit,t=oz+4.55+j*unit,u=(x-l)/unit,v=(z-t)/unit;
     const h00=H(l,t),h10=H(l+unit,t),h01=H(l,t+unit),h11=H(l+unit,t+unit);
     return u+v<=1?[h00+(h10-h00)*u+(h01-h00)*v,(h10-h00)/unit,(h01-h00)/unit]:
       [h11+(1-v)*(h10-h11)+(1-u)*(h01-h11),(h11-h01)/unit,(h11-h10)/unit];
   };
   for(const [x,z,len] of [[21.8,42.7,7.45],[30.0,40.8,6.04],[37.15,31.6,7.1]]){
     const n=Math.ceil(len/.71),d=len/n;
     for(let k=0;k<n;k++){
       const xx=ox+x,zz=oz+z-len*.5+(k+.5)*d,[y,dx,dz]=patch(xx,zz);
       batch.put('neutral','decal',xx,y+.0023,zz,.18,1,d,'#71746b',-Math.atan(dz),0,Math.atan(dx));
       if(detail===0)for(const off of [-d*.32,0,d*.32])batch.put('neutral','decal',xx,y+off*dz+.0044,zz+off,.129,1,.036,'#4c5551',-Math.atan(dz),0,Math.atan(dx));
     }
   }
   // Flush ironwork follows the same barycentric surface as the rendered
   // paving, including Seoul's grade. Highest relief is <6 mm, not a disc
   // balanced on a raised plinth or a level disc cutting through a slope.
   const x=ox+25.09,z=oz+43.18,[y,dx,dz]=patch(x,z),rx=-Math.atan(dz),rz=Math.atan(dx);
   batch.put('neutral','round',x,y+.0009,z,.52,.003,.52,'#666a62',rx,0,rz);
   batch.put('neutral','round',x,y+.0027,z,.46,.002,.46,'#72766d',rx,0,rz);
   if(detail===0)for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(i*i+j*j<=6){
     const u=i*.066,v=j*.066;
     batch.put('neutral','decal',x+u,y+u*dx+v*dz+.0051,z+v,.032,1,.022,'#525a53',rx,.785,rz);
   }
 }
 thresholdLife(batch,region,ox,oz,detail,H,hasProp,lite,economy);
 return practicals;
}

// Authored street-elevation maps are mounted as opaque Standard-material panels
// bounded by a real architectural opening. Only regional maps are requested;
// the fallback immediately renders, including the offline/headless path.
export function createFrontages(region,kit){
 const ids=region==='tokyo'?['tokyo-izakaya','tokyo-market']:region==='shanghai'?['shanghai-shikumen']:['seoul-hanok-cafe'];
 ids.push(region+'-upper','curtainwall-upper',({tokyo:'tokyo-electronics',shanghai:'shanghai-artcafe',seoul:'seoul-ceramics'})[region],'service-kiosk');
 const materials={},textures=[],pending=[],loader=typeof document!=='undefined'?new T.TextureLoader():null;
 for(const [i,id] of ids.entries()){
   const mat=new T.MeshStandardMaterial({color:loader?'#ffffff':'#988772',roughness:.89,metalness:.16});
   mat.name='Street elevation · '+id;materials[id.endsWith('-upper')?(id==='curtainwall-upper'?'towerInset':'upperInset'):id==='service-kiosk'?'streetService':['tokyo-electronics','shanghai-artcafe','seoul-ceramics'].includes(id)?'streetSpecial':'streetInset'+i]=mat;
   if(kit?.storefront){const art=kit.storefront(id);mat.map=art.color;mat.roughnessMap=mat.metalnessMap=art.roughness;mat.metalness=.75;continue;}
   if(!loader)continue;
   // A failed optional image leaves a coherent warm base color, not a black
   // incomplete WebGL texture. All set on success so fast travel can dispose.
   let disposed=false;mat.addEventListener('dispose',()=>{disposed=true;});
   for(const [ext,isColor] of [['.jpg',true],['-orm.png',false]]){
     const url=new URL('../assets/storefronts/'+id+ext,import.meta.url).href;
     let done;pending.push(new Promise(r=>{done=r;}));const tex=loader.load(url,t=>{done();if(disposed)return;t.anisotropy=4;
       if(isColor){t.colorSpace=T.SRGBColorSpace;mat.map=t;}
       else{mat.roughnessMap=t;mat.metalnessMap=t;}
       mat.needsUpdate=true;
     },undefined,()=>done());textures.push(tex);
   }
 }
 // Crop by adjusting UVs, not copying assets. A per-material shader
 // transform survives transitions between placeholder and decoded kit textures.
 const original=materials.upperInset;
 for(let floors=1;floors<3;floors++){
   const mat=original.clone(), factor=Math.min(1,floors/(region==='tokyo'?2:3));
   mat.customProgramCacheKey=()=>'atlas-upper-crop-'+region+'-'+floors;
   mat.onBeforeCompile=shader=>{
     shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
       #ifdef USE_MAP
         vMapUv.y*=${factor.toFixed(4)};
       #endif
       #ifdef USE_ROUGHNESSMAP
         vRoughnessMapUv.y*=${factor.toFixed(4)};
       #endif
       #ifdef USE_METALNESSMAP
         vMetalnessMapUv.y*=${factor.toFixed(4)};
       #endif`);
   };
   materials['upperCrop'+floors]=mat;
   if(!kit?.storefront&&loader)Promise.all(pending).then(()=>{mat.map=original.map;mat.roughnessMap=original.roughnessMap;mat.metalnessMap=original.metalnessMap;mat.needsUpdate=true;});
 }
 const fabric=(lamp)=>{
   const n=128,data=new Uint8Array(n*n*4);
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
     const i=(y*n+x)*4,rand=Math.sin(x*27.9+y*71.3)*3947.36%1;
     const v=lamp?211+rand*8-30*Math.exp(-(Math.min(y%8,8-y%8)**2)/2)+6*Math.sin(x/9):
       220+rand*7+(x%3===0?4:-1)+(y%3===0?3:-1)-15*Math.exp(-(Math.min(x%32,32-x%32)**2)/2);
     data[i]=v;data[i+1]=v-(lamp?5:1);data[i+2]=v-(lamp?11:3);data[i+3]=255;
   }
   const tex=new T.DataTexture(data,n,n);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;tex.generateMipmaps=true;
   tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.wrapS=tex.wrapT=T.RepeatWrapping;textures.push(tex);
   return new T.MeshStandardMaterial({color:0xffffff,map:tex,roughness:lamp?.86:.97,metalness:0,
     ...(lamp?{emissive:0xa87241,emissiveMap:tex,emissiveIntensity:.16}:{side:T.DoubleSide})});
 };
 materials.lampPaper=fabric(true);materials.canvasAwning=fabric(false);
 return {materials,get ready(){return Promise.all(pending);},dispose(){for(const m of Object.values(materials))m.dispose();for(const t of textures)t.dispose();}};
}

// Occupied pavement is narrow; props stay at wall toes, not in the accessible
// crossing or stamp path. Region-specific kit, rather than the same bench model
// dressed three ways. Coordinates are [x,z,height], all in metres.
const fittings={
 tokyo:{pots:[[22.65,40.84,.391],[22.57,41.49,.284],[28.79,40.79,.377],[18.92,35.0,.33]],cabinet:[[30.7,44.4,1.08]],bike:[21.0,38.3],sign:[22.80,42.55]},
 shanghai:{pots:[[24.4,40.26,.36],[27.93,35.82,.29],[39.5,28.03,.39]],cabinet:[[22.87,38.34,1.20]],bike:[27.62,40.69,.44],sign:[28.50,36.82]},
 seoul:{pots:[[22.19,41.14,.39],[22.29,41.94,.24],[27.9,38.02,.32],[28.79,44.53,.38]],cabinet:[[30.3,44.8,.94]],bike:[19.98,36.12],sign:[28.99,44.53]}
};
export function fittingObstacles(region,ox,oz){
 const f=fittings[region],out=[];for(const [x,z,h] of f.pots)out.push({x:x+ox,z:z+oz,w:h*.93,d:h*.93});
 for(const [x,z,h]of f.cabinet)out.push({x:x+ox,z:z+oz,w:h*.62,d:h*.52});
 const cr=Math.cos(f.bike[2]||0),sr=Math.abs(Math.sin(f.bike[2]||0));out.push({x:ox+f.bike[0],z:oz+f.bike[1],w:cr*.49+sr*1.71,d:cr*1.71+sr*.49});
 out.push({x:ox+f.sign[0],z:oz+f.sign[1],w:.46,d:.48});return out;
}
function thresholdLife(b,r,ox,oz,detail,H,has,lite,economy=false){
 if(detail>0)return;const f=fittings[r],hh=(x,z)=>H(x+ox,z+oz);
 function put(mat,g,x,y,z,w,h,d,color,rx=0,ry=0,rz=0){b.put(mat,g,x+ox,y,z+oz,w,h,d,color,rx,ry,rz);}
 // Subdivided branches, cutout leaflets and a matte clay lip/material. The
 // sculpted scanned flower pot has relief and correct UVs on the actual pot.
 for(const [i,[x,z,h]]of f.pots.entries()){
   const y=hh(x,z);
   const species=r==='seoul'?[1,2,0,3][i]:r==='tokyo'?[0,2,3,1][i]:[3,1,2][i];
   const pots=['#dfcdb8','#e9d4b1','#c3cac2','#c2b6a4'];
   if(species===2)put('neutral','lowBowl',x,y,z,h*1.52,h*.69,h*1.44,'#666e64',0,i);
   else if(!economy&&has('planter')&&(!lite||i===0))put('scan-planter','scan-planter',x,y,z,h,h,h,pots[i%4],0,i*.87);
   else{put('neutral','taper',x,y+h*.44,z,h*.82,h*.86,h*.82,'#a78064');put('neutral','round',x,y+h*.84,z,h*.83,h*.095,h*.83,'#b18d70');}
   const rim=species===2?h*.66:h*.91;put('neutral','round',x,y+rim,z,h*(species===2?1.24:.62),.025,h*(species===2?1.18:.62),'#55493b');
   if(species===1||species===2){
     // Pendant ornamental grass in one weathered bowl, upright iris-like
     // leaves in another. Not every doorway repeats a miniature round tree.
     for(let j=0;j<(species===1?12:9);j++){
       const a=j*2.399+i*.78,off=h*(j%4)*.038,len=h*(species===1?1.54:1.95)*(.56+.38*Math.sin(j*1.6)**2);
       put('plant','grassBlade',x+Math.cos(a)*off,y+rim,z+Math.sin(a)*off,species===1?.082:.056,len,len*(species===1?.47:.28),
       ['#758166','#7f906c','#596d53','#8e9a72'][j%4],.11+(.27*(j%3)),a,.17*Math.cos(a));
     }
   }else{
     const l=species===0?.58:.79;
     for(let j=0;j<(species===0?5:3);j++){
       const a=i*2.82+j*2.4,dx=Math.cos(a)*h*(species===0?.50:.27),dz=Math.sin(a)*h*.43,ht=l*(.71+.28*((j+1)%3));
       beam(b,'neutral',[ox+x,y+rim-.03,oz+z],[ox+x+dx,y+rim+ht*.82,oz+z+dz],species===0?.030:.019,species===0?'#74644b':'#84845c');
       put('leaves','spray',x+dx,y+rim+ht*.81,z+dz,h*.66,h*(species===0?.49:.41),h*.59,
         ['#a6b090','#a0a887','#bbc39b'][j%3],-.31+Math.sin(a)*.36,a,.28);
       if(species===3)put('leaves','spray',x-dx*.53,y+rim+ht*.46,z+dz*.4,h*.49,h*.36,h*.57,'#adb992',.23,a+.61,-.34);
     }
   }
 }
 for(const [x,z,h]of f.cabinet){
   const y=hh(x,z);
   if(has('cabinet')&&!lite)put('scan-cabinet','scan-cabinet',x,y,z,h,h,h,'#fffff1',0,Math.PI*.6);
   else{
     put('metal','box',x,y+h*.5,z,h*.51,h,h*.45,'#a9aa96');
     put('neutral','box',x,y+h*.51,z+.23*h,h*.42,h*.83,.024,'#929a8d');
     for(let j=0;j<5;j++)put('neutral','box',x,y+h*(.62+j*.04),z+.25*h,h*.3,.019,.026,'#5b665c');
   }
 }
 if(detail===1)return;
 // Owner's parked city bike: open spoke rings and triangulated steel frame.
 const [bx,bz,angle=0]=f.bike,co=Math.cos(angle),si=Math.sin(angle),yy=hh(bx,bz),P=(x,y,z)=>[ox+bx+co*x+si*z,yy+y,oz+bz-si*x+co*z],B=(a,c,rad,co)=>beam(b,'neutral',P(...a),P(...c),rad,co),
   tube=r==='shanghai'?'#4e665f':r==='seoul'?'#8a7968':'#8f6054';
 for(const z of [-.555,.555]){
   put('neutral','hoop',bx+si*z,yy+.327,bz+co*z,.642,.642,.642,'#343c3c',0,Math.PI/2+angle);
   put('metal','hoop',bx+si*z,yy+.327,bz+co*z,.602,.602,.602,'#abb1a8',0,Math.PI/2+angle);
   for(let j=0;j<(economy?4:12);j++){
     const t=j*(economy?6:2)*Math.PI/12;B([.012,.327,z],[0,.327+Math.sin(t)*.285,z+Math.cos(t)*.285],.012,'#929a93');
   }
 }
 const axle=[.012,.327,-.555],pedal=[.028,.30,-.14],saddle=[0,.77,-.24],head=[-.014,.79,.35],fork=[0,.327,.555];
 for(const [a,c]of [[axle,saddle],[axle,pedal],[pedal,saddle],[pedal,head],[saddle,head],[head,fork]])B(a,c,.048,tube);
 B([0,.75,-.24],[0,.91,-.29],.055,'#9d9c91');put('neutral','box',bx-.28*si,yy+.934,bz-.28*co,.17,.064,.25,'#594d41',0,angle);
 B(head,[0,.98,.33],.043,'#c0b9a2');B([-.19,.98,.33],[.19,.98,.33],.044,'#bdbdb0');
 // Commercial bicycle basket made of open rails, not a solid cuboid.
 if(r==='tokyo'&&!economy)for(const side of [-1,1]){
   B([side*.16,.86,.42],[side*.19,1.09,.42],.023,'#80897e');
   B([side*.16,.86,.70],[side*.19,1.09,.70],.023,'#80897e');
   B([side*.19,1.09,.42],[side*.19,1.09,.70],.024,'#80897e');
 }
 const [sx,sz]=f.sign,sy=hh(sx,sz);
 for(const side of [-1,1])put('timber','box',sx,sy+.45,sz+side*.16,.49,.89,.062,'#a89475',side*.29,-.13);
 put('neutral','box',sx,sy+.53,sz+.236,.39,.57,.03,'#3e4845',.29,-.13);
 b.faceSign(sx+ox-.003,sy+.524,sz+oz+.259,.33,.22,0,r==='seoul'?5:1,.29,-.13);
 if(r==='shanghai'){
   // Laundry bridges two service windows high in the lane, not the shrine in
   // front of it. Out-of-plane hems and shadows cast a lived-in silhouette.
   const a=[ox+23.76,hh(23.76,41.25)+5.92,oz+41.25],c=[ox+28.44,hh(28.44,38.6)+6.53,oz+38.6];
   cable(b,a,c,.27,.028,'#555a51');
   for(let i=0;i<3;i++){
     const t=.24+i*.16,xx=23.76+(28.44-23.76)*t,zz=41.25+(38.6-41.25)*t,top=a[1]+(c[1]-a[1])*t-4*.27*t*(1-t),ht=[.74,.47,.89][i];
     put('neutral','box',xx,top-ht*.5,zz,.47,ht,.034,['#bac3b7','#b0a596','#a6b1b0'][i],-.19,.51,.032*Math.cos(i));
   }
 }
}
