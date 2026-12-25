// Small-scale environmental storytelling in the authored landmark reserves.
// Reference-driven fictional objects; real depth, sensible attachment points,
// no copied photographs or repeated building-picture mats.
import {precinct,bowl} from './precincts.mjs';
const seed=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
const tau=Math.PI*2;
function pipe(t,points,r=.027,color='#92988a'){
  for(let i=1;i<points.length;i++)t.rod(points[i-1],points[i],r,color,'metal');
}
function meter(t,x,y,z,kind=0){
  const {box,rod,disc}=t;
  box(x,y,z,.345,.395,.134,'#897f70','enamel');
  box(x,y+.012,z+.072,.277,.311,.034,'#a39b88','enamel');
  box(x,y+.064,z+.094,.182,.093,.012,'#53605a','pane');
  for(let j=0;j<3;j++)box(x-.061+j*.06,y+.062,z+.103,.038,.031,.009,'#b8b6a7','paper');
  if(kind===0){box(x,y-.065,z+.095,.089,.059,.012,'#7f7668','metal');}
  else for(let j=0;j<2;j++)box(x-.068+j*.136,y-.086,z+.101,.046,.056,.016,'#82877b','metal');
  pipe(t,[[x-.11,y+.201,z],[x-.11,y+.41,z],[x-.29,y+.46,z-.004]],.019);
  pipe(t,[[x+.11,y-.199,z], [x+.11,y-.42,z],[x+.26,y-.50,z],[x+.26,.195,z-.01]],.026);
  for(const yy of [y-.38,y+.345,.27])box(x+.11,yy,z,.076,.028,.106,'#737a6e','metal');
}
function broom(t,u,w,rot=0){
  const {rod,skin}=t;
  rod([u,.08,w],[u+.14*Math.cos(rot),1.11,w+.11*Math.sin(rot)],.026,'#988268','wood');
  // Tapered bristles with several grouped, slightly bent fibers.
  for(let i=0;i<10;i++){
    const s=(i-4.5)*.013,x=u+s*Math.cos(rot+.7),z=w+s*Math.sin(rot+.7);
    rod([u,.19,w],[x,.031,z],.013,i%3?'#94815a':'#b19b6e','wood');
  }
  rod([u-.061*Math.cos(rot),.12,w-.061*Math.sin(rot)],[u+.061*Math.cos(rot),.12,w+.061*Math.sin(rot)],.034,'#75664b','metal');
}
function stool(t,x,z,h=.42,tone='#927557'){
  t.box(x,h,z,.34,.065,.295,tone,'finishedWood');
  for(let u of [-.13,.13])for(let w of [-.105,.105]){
    t.rod([x+u,h-.025,z+w],[x+u*1.13,.025,z+w*1.17],.062,'#795f43','wood',.051,true);
  }
  t.rod([x-.153,h*.42,z-.11],[x+.153,h*.42,z-.11],.031,'#7a6148','wood');
  t.rod([x-.153,h*.42,z+.11],[x+.153,h*.42,z+.11],.031,'#7c644a','wood');
  t.solid(x,z,.38,.34);
}
function crate(t,x,y,z,w=.44,h=.28,d=.34,col='#886b4d',loaded=false){
  t.box(x,y+.031,z,w,.062,d,col,'finishedWood');
  for(let j=0;j<3;j++)for(const s of [-1,1]){
    const yy=y+.07+j*(h-.07)/3+(h-.07)/6;
    t.box(x+s*(w*.5-.023),yy,z,.047,(h-.07)/3-.011,d,col,'wood');
    t.box(x,yy,z+s*(d*.5-.025),w-.081,(h-.07)/3-.011,.048,col,'wood');
  }
  for(let s of [-1,1])for(let q of [-1,1])t.box(x+s*(w*.5-.033),y+h*.5,z+q*(d*.5-.034),.068,h,.066,'#7a6348','wood');
  if(loaded)for(let j=0;j<3;j++){const px=x-w*.24+j*w*.24;t.box(px,y+h*.7,z+.02,w*.193,h*.59,d*.67,j%2?'#c5b38e':'#ab9878','paper');}
  if(y<.041)t.solid(x,z,w+.016,d+.016);
}
function tinPail(t,x,y,z,r=.14,h=.24,col='#9ca297'){
  // Triangular wall profile: visible rolled rim, base and interior. A metal
  // bow handle is suspended from the two reinforced hinge points.
  const a=[[.74,0],[.80,.035],[1,.91],[1.02,.98],[1,.999],[.92,.97],[.92,.90],[.69,.07],[.04,.07]];
  t.skin(18,a.length-1,(u,v)=>{const [rr,yy]=a[Math.round(v*(a.length-1))],q=u*tau;
    return [x+Math.cos(q)*r*rr,y+yy*h,z+Math.sin(q)*r*rr];},col,'enamel');
  for(let j=0;j<13;j++){const a=j*Math.PI/13,d=(j+1)*Math.PI/13;
    t.rod([x+r*.96*Math.cos(a),y+h+.125*Math.sin(a),z],
      [x+r*.96*Math.cos(d),y+h+.125*Math.sin(d),z],.014,'#676f66','metal');}
}
function utilityRecess(t,style=0){
  const {box,disc,rod}=t;
  // Many neighborhood service entries are simply steel doors under a canopy.
  // Real door reveal, handle/backplate, meter, service labels and rain pipe.
  box(0,1.08,.01,1.05,2.16,.12,'#635e4e','finishedWood');
  for(let side of [-1,1])box(side*.544,1.08,.061,.103,2.20,.192,'#958a73','mineral');
  box(0,2.15,.07,1.16,.104,.22,'#a79b81','mineral');
  box(0,.055,.13,1.20,.103,.28,'#9b8e75','mineral');
  box(.36,1.07,.087,.062,.223,.046,'#a79b78','metal');
  box(.36,1.10,.12,.136,.046,.037,'#b5ad89','metal');
  for(let j=0;j<5;j++)box(0,1.68+j*.081,.093,.724,.028,.023,'#817c68','metal');
  if(style===1)t.sign(.18,1.61,.114,.31,.23,'工 房','STUDIO','#bdb196','#565545');
  else t.sign(-.25,1.58,.114,.32,.23,'関 係','SERVICE','#baad92','#595548');
  // Elliptic rainwater gutter with downpipe, feet and a small wall fitting.
  pipe(t,[[.82,2.55,-.04],[.82,2.16,-.04],[.87,2.09,.1],[.87,.28,.1],[.94,.14,.19]],.073,'#828274');
  for(let yy of [.43,1.35,2.02])box(.87,yy,.10,.169,.038,.095,'#73786e','metal');
  meter(t,-.78,1.52,.048,style);broom(t,-.92,.29,.4);
  // Support tabs and drip nose under eaves; all details remain fixed to wall.
  box(0,2.40,.30,1.52,.103,.68,'#797e72','metal');
  for(let s of [-1,1]){
    rod([s*.64,2.14,.067],[s*.64,2.40,.545],.027,'#72796f','metal');
  }
}
function outdoorWash(t){
  const {box,disc,oval,rod}=t;
  // Shared lane sink: hand-built ceramic splash/waste, old water tap,
  // undercounter shelving, resident's cleaning objects. Readable at eye level.
  box(0,.45,.25,.76,.89,.48,'#977e65','brick');
  box(0,.45,.51,.68,.65,.043,'#b9ac95','enamel');
  for(let n=0;n<3;n++)box(-.22+n*.22,.45,.538,.019,.645,.009,'#8b8a7c','metal');
  box(0,.88,.24,.83,.11,.57,'#aca697','mineral');
  for(const s of [-1,1]){
    box(s*.367,.97,.24,.104,.14,.58,'#ded4bf','glaze');
    box(0,.97,.24+s*.24,.66,.14,.105,'#d9d3c1','glaze');
  }
  box(0,.936,.24,.67,.033,.37,'#9a9c86','glaze');
  disc(.18,.951,.28,.046,.017,'#5b645e','metal');
  // The visible drain pipe has two elbows into the wall, rather than a pipe
  // stopping against the floor.
  pipe(t,[[.25,.88,.18],[.25,.62,.18],[.25,.56,.09],[.25,.60,.015],[.25,.72,-.04]],.057,'#8b9588');
  pipe(t,[[.15,1.035,-.055],[.15,1.17,.032],[.15,1.18,.263],[.15,1.10,.317]],.041,'#a4a19a');
  rod([.08,1.187,.119],[.22,1.187,.119],.022,'#8b9288','metal');
  for(let k=0;k<3;k++){const x=-.28+k*.12,h=.124+.056*(k%3);
    oval(x,1.025+h*.35,.066,.041,h*.49,.035,['#929f75','#c2b27d','#ada48b'][k],'enamel');
    disc(x,1.03+h*.87,.066,.027,.043,'#c2b89a','enamel');
  }
  t.solid(0,.26,.85,.60);
  // A shielded wall fixture above the wash recess gives the real local
  // rendering lights a plausible source after dusk, not a camera flashlight.
  box(.12,2.13,.078,.19,.32,.12,'#75766a','metal');
  pipe(t,[[.12,2.16,.14],[.12,2.16,.29],[.12,2.27,.37]],.026,'#777d70');
  box(.12,2.27,.38,.27,.073,.27,'#6f776d','metal');
  disc(.12,2.22,.38,.077,.044,'#efcc95','bulb');
  t.practical(.12,2.14,.38,0xffd39c,15,4.0);
  tinPail(t,-.61,.014,.27,.15,.26,'#a3a595');stool(t,.62,.43,.36,'#8e7759');
  broom(t,-.85,.055,1.4);
  // Cloth is sewn as a short drooping sheet with gentle folds.
  t.skin(7,4,(u,v)=>[-.81+(u-.5)*.34,1.03-v*.48,.12+.026*Math.sin(u*17)+v*v*.034],'#adac91','fabric');
}
function kitchenShelf(t){
  // Domestic lane: vegetables and tagged bundles on an angled folding shelf,
  // a stack of crates, narrow wall fixtures. Consumer props are fictional.
  const {box,rod}=t;
  box(0,.46,.18,.94,.079,.54,'#967b5c','finishedWood');
  for(let s of [-1,1]){rod([s*.40,.442,.38],[s*.46,.037,.44],.048,'#75664c','wood',.047,true);rod([s*.40,.442,-.006],[s*.38,.037,.015],.047,'#74654b','wood',.045,true);}
  crate(t,-.21,.512,.18,.42,.212,.33,'#9c815d');
  for(let k=0;k<5;k++){const x=-.35+(k%3)*.14,z=.105+Math.floor(k/3)*.15;
    t.oval(x,.70,z,.064,.055,.064,k%3?'#7f9166':'#a1a36d','foliage');
    for(let j=0;j<3;j++)rod([x,.71,z],[x+(j-1)*.026,.78,z+.04],.014,'#758c64','foliage');
  }
  crate(t,.26,.505,.20,.46,.23,.36,'#a58b69',true);
  crate(t,.17,.016,.08,.62,.24,.36,'#886e50',true);
  t.solid(0,.20,1.02,.56);
}
function slateMarker(t,x=0,z=0,head='路',sub='LANE'){
  t.box(x,.40,z,.55,.78,.19,'#85857b');t.box(x,.64,z+.114,.47,.18,.055,'#788075','metal');
  t.sign(x,.64,z+.144,.424,.149,head,sub,'#455c55','#eee5cb');
  t.solid(x,z,.57,.22);
}
function shopBacks(b,region,index){
  if(region==='tokyo'){
    if(index===0){
      utilityRecess(precinct(b,-6.73,-5.52,0),0);
      // Incidental maintenance belongs off the axis of the worship hall.
      broom(precinct(b,-6.0,4.34,.73),.08,0,.45);
      crate(precinct(b,7.67,2.34,0),0,.035,0,.48,.24,.39,'#9a825e',true);
      crate(precinct(b,7.67,2.34,0),0,.275,0,.43,.20,.35,'#816e52',false);
    }else if(index===1){
      const p=precinct(b,8.65,-4.98,Math.PI);utilityRecess(p,1);
      crate(p,-.83,.015,.39,.49,.26,.41,'#91785d',true);crate(p,-.77,.275,.39,.39,.22,.34,'#a98d63',true);
    }else{
      // Cleaned service flank at the alley's back. HVAC condensate/cable
      // connections form a plausible chain of mounting objects.
      utilityRecess(precinct(b,-5.7,-5.99,Math.PI),0);
      kitchenShelf(precinct(b,5.95,-7.03,Math.PI),0);
    }
  }else if(region==='shanghai'){
    if(index===0){
      // Shikumen everyday life appears inside the passage behind the facade,
      // keeping the central width free. Orient the two asymmetrical stations
      // toward the walk, not across the portal.
      outdoorWash(precinct(b,-2.25,-6.52,Math.PI*.5));
      kitchenShelf(precinct(b,2.28,-.31,-Math.PI*.5));
      const p=precinct(b,3.6,3.58,.09);meter(p,0,1.43,.02,1);
      // Distinct little stools beside home windows; preserve the public route.
      stool(precinct(b,-6.56,3.95,.29),0,0,.37,'#957857');
    }else if(index===1){
      slateMarker(precinct(b,8.73,6.28,-.22),0,0,'江 岸','RIVER');
    }else{
      kitchenShelf(precinct(b,-7.86,5.6,.19)); // garden staff/tool edge
    }
  }else if(region==='seoul'){
    if(index===0){
      // Small porch bench and reused pottery as vessels, not a symmetrical row.
      stool(precinct(b,-7.49,2.11,.11),0,0,.39,'#7f684e');
      tinPail(precinct(b,-6.8,2.16,.11),0,.018,0,.17,.23,'#9a9785');
      const p=precinct(b,4.00,-5.83,.33);crate(p,0,.016,0,.48,.24,.34,'#988363');
      broom(precinct(b,4.1,-5.98,.33),0,0,1.2);
      utilityRecess(precinct(b,5.72,-3.26,Math.PI),1);
    }else if(index===1){
      slateMarker(precinct(b,7.96,5.49,.23),0,0,'산 책','WALK');
    }else{
      slateMarker(precinct(b,7.99,-4.21,.28),0,0,'남 산','VIEW');
      kitchenShelf(precinct(b,-7.38,4.58,.21));
    }
  }
}
export function dressDetails(region,index,b){shopBacks(b,region,index);}
