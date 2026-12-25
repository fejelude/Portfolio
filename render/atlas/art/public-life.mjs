// Rooms, social spaces and familiar work tools inside the nine authored precincts.
// Dimensions are metres. Geometry is submitted to the existing material-batched
// builder (no mesh per cup/brick); foreground objects have checked colliders.
import {precinct,bowl} from './precincts.mjs';
const seed=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);

function chair(t,x,z,yaw=0,s=.9){
  const cs=Math.cos(yaw),sn=Math.sin(yaw),p=(u,y,w)=>[x+(u*cs+w*sn)*s,y*s,z+(-u*sn+w*cs)*s],r=(a,b,th,col)=>t.rod(p(...a),p(...b),th*s,col,'metal');
  t.box(x,.50*s,z,.46*s,.063*s,.43*s,'#8d7457','wood',yaw);
  for(const u of [-.18,.18])for(const w of [-.17,.17])r([u,.48,w],[u*1.12,0,w*1.1],.025,'#515a54');
  for(const u of [-.185,.185])r([u,.49,-.188],[u,.91,-.22],.027,'#515a54');
  t.box(...p(0,.86,-.23),.46*s,.14*s,.035*s,'#876f55','wood',yaw);
}
function table(t,x,z,r=.42,shade='#96765a'){
  t.disc(x,.78,z,r,.075,shade,'finishedWood');t.disc(x,.39,z,.040,.70,'#4f5852','metal');
  for(let j=0;j<4;j++){let a=j*Math.PI*.5+.51;t.rod([x,.10,z],[x+.33*Math.cos(a),.044,z+.33*Math.sin(a)],.038,'#555c57','metal');}
  t.solid(x,z,r*1.96,r*1.96);
}
function cup(t,x,y,z,tone='#cbc4ad',coffee=true){
  const {disc,rod,skin}=t;
  disc(x,y+.013,z,.085,.025,'#c0b59e','glaze');
  // Porcelain walls and interior (not an opaque cylinder capped by a saucer).
  bowl(t,x,y+.024,z,.057,tone);if(coffee)disc(x,y+.054,z,.043,.006,'#513a2a','glaze');
  // Bent ceramic handle.
  for(let j=0;j<9;j++){const a=j*Math.PI*2/9,b=(j+1)*Math.PI*2/9;
    rod([x+.056+.024*Math.cos(a),y+.051+.023*Math.sin(a),z],
      [x+.056+.024*Math.cos(b),y+.051+.023*Math.sin(b),z],.014,tone,'glaze');}
}
function parcelStack(t,x,y,z){
  for(let i=0;i<3;i++){let xx=x+(.18*(i%2)),zz=z-.11*(i%2),h=.062+i*.007;
    t.box(xx,y+h*.5+i*.080,zz,.33-i*.025,h,.22,'#aa9878','paper',.08*(i+1));
    t.box(xx,y+h+i*.08,zz,.054,.011,.225,'#d7c5a2','paper',.08*(i+1));}
}
function openBook(t,x,y,z,theme=0){
  // A spread consists of pages following opposing shallow curves.
  t.box(x,y+.013,z,.325,.032,.246,theme?'#806e57':'#4f625d','wood',.10);
  for(const side of [-1,1]){
    t.skin(7,2,(u,v)=>[x+side*(.008+.142*u),y+.032+.045*Math.sin(u*Math.PI*.9),z+(v-.5)*.234],'#d1c5a9','paper');
    for(let line=0;line<5;line++)t.rod([x+side*.034,y+.075,z-.072+line*.033],
      [x+side*.132,y+.075,z-.072+line*.033],.006,'#988c77','paper');
  }
}
function timberShelf(t,x,z,w=1.62,depth=.35,levels=4,theme=0){
  const rand=seed(8849+theme*71);for(let side of [-1,1])t.box(x+side*w*.505,1.08,z,.067,2.16,depth,'#84674c','wood');
  for(let j=0;j<=levels;j++){
    const y=.14+j*.49;t.box(x,y,z,w,.057,depth,'#997b57','wood');
    if(j>=levels)continue;
    if(theme===0){ // varied second-hand books
      let cursor=x-w*.48;
      while(cursor<x+w*.43){
        const width=.035+rand()*.089,h=.20+rand()*.23,col=['#5d6d68','#a49573','#67615d','#ad7959','#777b66','#877f8b'][Math.floor(rand()*6)];
        if(cursor+width>x+w*.48)break;const xx=cursor+width*.5;
        t.box(xx,y+.03+h*.5,z+.025,width,h,depth*.72,col,'paper');
        t.box(xx,y+h+.03,z+.028,width*.78,.011,depth*.70,'#d0c7ad','paper');
        if(width>.07)t.box(xx,y+h*.66,z+depth*.40,width*.76,.021,.007,'#c2b093','paper');cursor+=width+.009;
      }
    }else if(theme===1){ // glazed stoneware and paper tea packages
      for(let k=0;k<3;k++)bowl(t,x-w*.31+k*w*.31,y+.039,z+.04,.105+rand()*.04,['#bba98a','#858c79','#887867'][k]);
    }else{ // little boxes, optical glass and radio coil stock
      for(let k=0;k<3;k++){
        const sx=x-w*.31+k*w*.31;
        t.box(sx,y+.14,z,.23,.19+rand()*.076,.22,['#9b8a6c','#666d65','#b5a689'][k],'paper');
        if(j%2===0)t.box(sx,y+.16,z+.117,.155,.083,.009,'#c7baa0','paper');
      }
    }
  }
  t.solid(x,z,w+.08,depth+.025);
}
function desk(t,x,z,w=1.50,d=.65,top='#a58b68'){
  t.box(x,.84,z,w,.116,d,top,'finishedWood');
  for(const side of [-1,1])for(const end of [-1,1])t.box(x+side*(w*.5-.14),.38,z+end*(d*.5-.10),.092,.78,.090,'#75654e','wood');
  t.solid(x,z,w+.025,d+.025);
}

function marketRooms(b){
  const books=precinct(b,-5.8,-2.03),coffee=precinct(b,0,-2.03),lab=precinct(b,5.8,-2.03);
  // Bookshop: shelves against the rear, open reading table on the window side,
  // a floor box for new arrivals, and genuine space on the opposite side.
  timberShelf(books,-.94,-2.09,1.62,.37,4,0);timberShelf(books,.83,-2.09,1.59,.37,4,0);
  desk(books,1.16,.18,1.38,.72);openBook(books,.96,.91,.18);parcelStack(books,1.45,.91,.23);
  chair(books,1.62,-.55,.21,.88);
  books.box(1.59,.21,-.92,.55,.37,.47,'#977957','wood');books.solid(1.59,-.92,.56,.49);
  for(let j=0;j<4;j++)books.box(1.46+j*.09,.42,-.94,.074,.26,.28,j%2?'#86756d':'#a9977c','paper',-.16);
  books.activity(-.75,-1.25,'browse','Secondhand shelf',-.94,-2.09,8);


  // Coffee stall: bar at the back, espresso counterwork and tables at the
  // sheltered portal. Cup handles, stacking plates and the actual machine
  // housing remain visible as the observer walks through the arch.
  desk(coffee,0,-1.72,3.72,.82,'#b18d67');
  coffee.box(0,.43,-1.73,3.66,.68,.75,'#866447','wood');
  for(let j=0;j<16;j++)coffee.box(-1.76+j*.23,.48,-1.346,.16,.67,.042,'#9b7855','wood');
  const machineX=-.79;
  coffee.box(machineX,1.12,-1.73,.72,.44,.54,'#777c73','metal');
  coffee.box(machineX,1.08,-1.447,.65,.09,.032,'#353f3e','metal');coffee.box(machineX,1.31,-1.701,.72,.066,.56,'#565d55','metal');
  for(let side of [-1,1]){
    coffee.disc(machineX+side*.15,.99,-1.401,.084,.07,'#88958a','metal');
    coffee.rod([machineX+side*.15,1.02,-1.384],[machineX+side*.15,1.005,-1.215],.033,'#494e48','wood');
    cup(coffee,machineX+side*.15,.91,-1.49,'#c7bdad',false);
  }
  coffee.disc(.32,1.20,-1.77,.079,.40,'#666e63','metal');
  coffee.disc(.32,1.42,-1.77,.127,.15,'#908877','glaze');
  for(let k=0;k<3;k++)cup(coffee,.95+.15*k,.91,-1.47,'#d0c4ad',false);
  coffee.box(.91,2.10,-2.24,1.57,.66,.078,'#8b7254','finishedWood');
  coffee.sign(.91,2.10,-2.192,1.46,.56,'珈 琲','HOUSE COFFEE','#4d5b51','#ddcfab');
  coffee.box(-1.39,2.14,-2.22,.65,.87,.071,'#8a7053','finishedWood');
  coffee.sign(-1.39,2.14,-2.174,.55,.77,'喫茶','OPEN TODAY','#a99b7b','#4a5048');
  coffee.box(1.48,1.11,-2.18,.55,.38,.18,'#9a8061','wood');
  for(let k=0;k<5;k++)coffee.box(1.30+k*.085,1.19,-2.07,.063,.065,.025,'#c2b496','paper');
  table(coffee,-1.17,.55,.46);chair(coffee,-1.17,1.30,-.14);chair(coffee,-.56,.53,1.6,.84);cup(coffee,-1.16,.83,.56);openBook(coffee,-.94,.83,.56,1);
  // Little standing rail along the window side.
  coffee.rod([-1.85,1.02,1.51],[-.43,1.02,1.51],.035,'#636b63','metal');
  coffee.activity(.68,-.79,'vendor','Coffee counter',0,-1.72,7);


  // Maker's booth: pegboard, tools, mending clamp and labeled finished boxes.
  lab.box(0,1.72,-2.10,3.86,1.03,.075,'#948068','wood');
  desk(lab,.85,-1.18,1.94,.76);
  lab.box(1.21,1.01,-1.18,.18,.22,.24,'#53615c','metal');
  lab.box(1.21,1.146,-1.19,.29,.074,.11,'#7c8881','metal');
  lab.rod([1.21,1.08,-1.02],[1.21,1.08,-.82],.038,'#9c9f8e');
  for(let j=0;j<5;j++){
    const x=-.65+j*.32,y=1.81-(j%2)*.13;
    lab.rod([x,y-.22,-2.04],[x+.03,y+.20,-2.04],.030,'#6e6655','wood');
    lab.box(x+.025,y+.20,-2.01,.14,.073,.061,'#6f776e','metal',j*.15);
  }
  for(let j=0;j<4;j++)lab.box(.12+j*.31,.93,-1.04,.23,.078,.35,j%2?'#8c8c78':'#b1a284','wood',j*.075);
  timberShelf(lab,-1.17,-.21,1.13,.4,3,2);
  chair(lab,1.1,-.45,.22,.9);
  lab.activity(.24,-.42,'craft','Repair bench',.85,-1.18,9);

  b.activity(-2.00,2.62,'view','Brick arcade',-1.4,-1,5);

}

function terrace(t,style=0){
  const {rod,skin,box,disc}=t,r=style===1?1.12:1.25;
  // The weathered canvas umbrella has radial tension seams and shaped fabric
  // panels. No broad opaque rectangle floats unsupported over the table.
  disc(0,.40,0,.048,.79,'#695d4e','metal');
  disc(0,1.53,0,.034,3.05,'#665445','wood');disc(0,.067,0,.24,.13,'#77766b');
  const colors=style===1?['#b5ad90','#6d837b']:['#85795f','#a39a7c'];
  for(let j=0;j<8;j++){
    const a=j*Math.PI*.25,d=(j+1)*Math.PI*.25,func=(u,v)=>{
      const q=a+(d-a)*u;return [r*v*Math.cos(q),2.84-.44*v-0.038*Math.sin(u*Math.PI)*v*v,r*v*Math.sin(q)];
    };
    skin(4,3,func,colors[style===1?j%2:0],'fabric');rod(func(0,0),func(0,1),.026,'#867d62','wood');
  }
  const top=style===1?'#8e7760':'#9b805b';table(t,0,0,.45,top);chair(t,-.71,-.03,1.47);chair(t,.64,-.23,-1.39);cup(t,-.18,.83,.12);
  if(style===1)cup(t,.18,.83,-.11,'#c9b584');else parcelStack(t,.10,.84,.04);
  const c=(-.75);t.solid(c,-.03,.47,.45);t.solid(.64,-.23,.47,.45);
  t.activity(.04,.79,'tea',style===1?'Riverside café':'Courtyard tea table',0,0,7);
}

// A street handcart at a specific service edge: hollow slatted crates, rubber
// rims, tied bundles. No loose collision gaps masquerading as navigation.
function serviceCart(t,style=0){
  const {box,rod,loop}=t;
  for(let s of [-1,1]){loop(s*.52,.36,0,.31,.31,.046,'#444943',20);loop(s*.52,.36,0,.25,.25,.025,'#7d8074',16);}
  box(0,.36,0,.95,.11,.67,'#867158','wood');rod([-.42,.43,-.29],[-.53,.99,-.65],.035,'#626c62');
  rod([.42,.43,-.29],[.53,.99,-.65],.035,'#626c62');rod([-.53,.99,-.65],[.53,.99,-.65],.04,'#626c62');
  for(let s of [-1,1]){box(s*.36,.63,0,.062,.38,.62,'#988569','wood');box(0,.63,s*.28,.73,.38,.054,'#9c8969','wood');}
  for(let j=0;j<3;j++){
    const x=-.22+j*.22;box(x,.64,-.06,.18,.34,.40,['#bcac8e','#a89b7f','#af9775'][j],'paper');
    box(x,.822,-.061,.056,.019,.414,'#8f8267','paper');
  }
  t.solid(0,0,1.09,.73);
}

function shrinePublic(b){
  // Low dedication/wish rack near the wash and offering route: individually
  // folded papers tied to wire rods; it frames, rather than blocks, the gate.
  let t=precinct(b,-5.70,-.89,.18);const {box,rod,skin}=t;
  for(let side of [-1,1])box(side*.65,1.10,0,.10,2.20,.11,'#7c634d','wood');
  box(0,2.11,0,1.53,.074,.11,'#987b59','wood');box(0,.81,0,1.42,.066,.10,'#87694d','wood');
  for(let row=0;row<3;row++){
    const y=1.04+row*.40;rod([-.62,y,0],[.62,y,0],.012,'#838273');
    for(let j=0;j<9;j++){const x=-.55+j*.128,y0=y-.06-.015*((j+row)%3);
      skin(3,4,(u,v)=>[x+(u-.5)*.078+.023*Math.sin(v*4),y0-v*.17,.018*Math.sin(u*4+v*7)],(j+row)%4?'#dbd2b7':'#bfaf8f','paper');
    }
  }
  t.solid(0,0,1.56,.14);t.activity(0,.79,'view','Wish slips',0,0,8);
  b.activity(0,1.09,'view','Bell hall',0,-1.85,7);
  b.activity(6.36,6.65,'tea','Tsubame tea stand',7.25,4.32,9);
  b.practical(-3.20,2.52,-2.11,0xffc28c,18,4.6);b.practical(3.20,2.52,-2.11,0xffc28c,18,4.6);
}

function electronics(t){
  // A compact repair bench is laid out for a real worker: speaker grilles,
  // controls, transistor drawers, bench light and optical inspection area.
  desk(t,.57,-1.40,2.35,.70);
  const {box,rod,disc}=t;
  box(.44,1.14,-1.39,.55,.48,.39,'#5d6862','metal');
  box(.44,1.18,-1.183,.434,.255,.028,'#3d4b41','pane');box(.44,1.32,-1.163,.30,.039,.014,'#7a9974','glow');
  for(let i=0;i<3;i++)disc(.30+i*.14,1.033,-1.17,.043,.031,'#b2aaa0','metal');
  for(let i=0;i<3;i++){const x=.94+i*.19;box(x,1.025,-1.34,.146,.083,.23,'#716b58','wood');box(x,1.08,-1.34,.118,.017,.128,'#b7a387','paper');}
  box(-1.45,1.58,-1.88,.88,1.22,.39,'#6c6d5a','metal');
  for(let y=0;y<5;y++)for(let x=0;x<3;x++){const xx=-1.72+x*.27,hh=1.105+y*.236;box(xx,hh,-1.676,.247,.209,.035,'#8d8b75','metal');box(xx,hh,-1.65,.103,.025,.019,'#484f48','metal');}
  rod([1.48,.91,-1.36],[1.48,1.49,-1.48],.032,'#666e67');rod([1.48,1.49,-1.48],[1.14,1.61,-1.30],.041,'#666e67');
  box(1.10,1.60,-1.30,.30,.11,.20,'#7d8074','metal');box(1.10,1.537,-1.30,.22,.026,.13,'#e6d6a5','bulb');
  t.practical(1.1,1.48,-1.3,0xffe1b0,8,2.1);
  // Tool rack and loaded stock table against the left interior side; the
  // middle customer passage remains clear of the working space.
  t.box(-1.47,.42,-.90,.90,.66,.61,'#817059','finishedWood');t.box(-1.47,.79,-.90,.99,.081,.64,'#9d8564','finishedWood');t.solid(-1.47,-.9,.98,.65);
  for(let j=0;j<3;j++){t.box(-1.74+j*.27,.94,-.94,.23,.26,.32,['#999277','#6e786b','#aaa28a'][j],'paper');
    t.box(-1.74+j*.27,.98,-.764,.15,.077,.016,'#c4b89e','paper');}
  for(let j=0;j<5;j++){const z=-.28-.28*j;
    t.rod([-2.20,2.18,z],[-2.02,2.18,z],.031,'#716d5c');
    t.box(-2.13,2.05,z,.13,.22,.12,'#88745a','wood');}
  t.box(.51,.47,-1.38,2.25,.69,.53,'#8c7658','finishedWood');
  for(let j=0;j<3;j++){t.box(-.15+j*.55,.61,-1.104,.48,.29,.047,'#998365','finishedWood');t.box(-.15+j*.55,.61,-1.071,.10,.034,.027,'#706e5c','metal');}
  chair(t,1.21,-.79,.29,.84);
  t.activity(.25,-.43,'craft','Radio repair desk',.57,-1.4,8);
}

function radioPublic(b){
  const optics=precinct(b,-5.10,.78),radio=precinct(b,0,.28),tea=precinct(b,5.10,-.22);
  // With each shop front split open, visitors can stand in the service aisle.
  desk(optics,.89,-1.23,1.84,.62);timberShelf(optics,-1.18,-1.91,1.13,.31,3,2);
  for(let j=0;j<3;j++){
    const x=.27+j*.42;
    optics.box(x,1.068,-1.23,.32,.225,.21,'#666c62','metal');
    optics.disc(x,1.205,-1.23,.08,.041,'#7b847b','metal');
    optics.oval(x,.998,-1.113,.078,.085,.034,'#4d6570','glaze');
  }
  optics.activity(.0,-.50,'browse','Optical parts counter',.89,-1.23,7);
  electronics(radio);table(tea,1.07,-.62,.42);chair(tea,1.13,.04,-.21,.8);cup(tea,.99,.83,-.56);
  desk(tea,-.87,-1.57,1.72,.61);for(let j=0;j<4;j++)bowl(tea,-1.38+j*.32,.91,-1.57,.108,'#b7a98d');
  tea.activity(-.31,-.53,'tea','Radio Alley tea room',-.87,-1.57,9);
  const delivery=precinct(b,3.52,4.21,1.18);serviceCart(delivery);
  b.activity(1.20,3.42,'view','Radio sign corner',0,1,5);
}

function shikumenPublic(b){
  // Three different social cues: occupied outdoor tables, a delivery handcart
  // and a narrower shared-side courtyard. Keep the gate centre unobstructed.
  terrace(precinct(b,6.76,5.48,-.29),0);
  serviceCart(precinct(b,-7.9,6.64,.65),0);
  b.activity(6.20,7.06,'tea','Stone-gate tea',6.76,5.48,8);
  b.activity(.65,5.92,'view','Stone portal',0,3.8,5);
  b.activity(.45,-3.83,'view','Lane laundry',-.7,-2.8,7);
  b.activity(-.45,-8.0,'walk','Inner shikumen gate',-.64,-9.64,5);
  b.practical(1.68,3.02,3.93,0xffad76,18,4.8);
  b.practical(-1.68,3.02,3.93,0xffad76,18,4.8);
}

function waterfront(b){
  // Separate seating islands beneath a contemporary tower rather than a row
  // of repeated empty benches. Outdoor shade does not block the axis.
  terrace(precinct(b,5.94,5.91,.28),1);
  terrace(precinct(b,-7.17,4.47,-.39),1);
  const t=precinct(b,-4.5,7.30,.09);const {box,rod}=t;
  // Low bronze wayfinding lectern physically attached to its pedestal.
  rod([0,.08,0],[0,.88,0],.12,'#7f8278','metal');
  box(0,.13,0,.62,.26,.40,'#9d9787');box(0,.97,0,.78,.34,.14,'#777d70','metal');
  t.sign(0,.98,.082,.70,.26,'江 岸','RIVER WALK','#465c58','#e5dcd0');t.solid(0,0,.67,.45);
  b.activity(-3.42,7.29,'view','Riverglass promenade',0,-2.3,6);
  b.activity(-.36,.02,'vendor','Exchange lobby',0,-1.31,7);
}

function reedBank(t,span=2.0,n=26){
  // Bladed reeds are curved strips with one actual crease and seed head,
  // not thin upright cylinders. Growth is biased toward water and crevices.
  const r=seed(7419+Math.floor(span*173));for(let i=0;i<n;i++){
    const x=(r()-.5)*span,z=(r()-.5)*.67,h=.22+r()**1.5*.66,az=r()*Math.PI*2,lean=.06+r()*.16;
    const dx=Math.cos(az)*lean,dz=Math.sin(az)*lean,w=.024+r()*.025;
    t.skin(2,5,(u,v)=>[x+dx*v*v+(u-.5)*w*(1-v*.86)*Math.sin(az),
      .18+h*v,z+dz*v*v+(u-.5)*w*(1-v*.86)*Math.cos(az)],i%3?'#7b8862':'#9a9b69','fabric');
    if(i%6===0){
      t.rod([x,.18,z],[x+dx*.77,.18+h*.88,z+dz*.77],.013,'#88906d','foliage');
      t.rod([x+dx*.77,.18+h*.88,z+dz*.77],[x+dx*.88,.27+h*.88,z+dz*.84],.032,'#877557','wood');
    }
  }
}
function gardenPublic(b){
  const t=precinct(b,4.45,-4.45);
  // Pavilion table is behind, not on, the boardwalk exit.
  const tea=precinct(b,4.66,-5.34);table(tea,0,0,.43,'#786045');cup(tea,-.10,.83,.04,'#c4af8f');
  chair(tea,.67,0,-1.49,.72);tea.solid(.67,0,.35,.33);
  t.practical(1.14,2.12,1.54,0xff9b69,16,4.0);
  t.practical(-1.14,2.12,1.54,0xffb06d,16,4.0);
  reedBank(precinct(b,-5.99,-2.27,.87),2.3,24);reedBank(precinct(b,5.77,1.97,.2),2.8,32);
  b.activity(-3.94,3.22,'view','Moon gate bridge',-1.4,2.25,6);
  b.activity(-1.30,.05,'view','Water garden bend',2.3,-.6,7);
  b.activity(2.53,-3.48,'tea','Garden pavilion',4.66,-5.34,8);
}

function clayYard(b){
  const t=precinct(b,3.44,2.32,-Math.PI*.5);
  // A real drying rack for thrown vessels and curved roof blanks. Its thin
  // cross-bracing leaves the edge permeable to the eye.
  for(const s of [-1,1])for(const w of [-.26,.26])t.box(s*.72,.76,w,.07,1.52,.066,'#765c43','wood');
  for(let h of [.27,.81,1.35]){
    t.box(0,h,0,1.58,.073,.62,'#a98b68','wood');
    for(let k=0;k<3;k++){
      let x=-.50+k*.49;if(h===1.35)bowl(t,x,h+.05,0,.17,k%3?'#b39b7e':'#a08566');
      else for(let q=0;q<2;q++)t.skin(7,2,(u,v)=>[x+(u-.5)*.43,h+.05+.08*q-.073*Math.cos((u-.5)*3.4),(v-.5)*.47],q?'#a78c73':'#90765f','fabric');
    }
  }
  t.solid(0,0,1.57,.64); t.activity(0,.85,'craft','Drying tile rack',0,0,6);
  b.activity(-3.64,3.20,'craft','Tile work surface',-5.04,2.65,8);
  b.activity(-2.57,-.49,'view','Maru threshold',-2.57,-2.4,6);
  b.activity(-4.86,5.67,'browse','Ceramic kiln shed',-7.27,6.68,7);
  b.practical(-2.57,2.19,-4.52,0xffcf8c,14,3.3);
}
function streamPublic(b){
  // Segregate walking path and planting. Short patches of differently biased
  // sedges and rocks frame the river without blocking its stepping crossing.
  for(const [x,z,yaw,w,n] of [[-7.6,-2.36,.05,3.0,34],[.3,-2.40,.01,2.2,29],[6.5,-2.2,.14,2.55,34],[-.4,1.76,.09,3.0,30],[-8.0,1.70,.20,2.82,32]])reedBank(precinct(b,x,z,yaw),w,n);
  const post=precinct(b,-8.65,3.2,.26);post.rod([0,0,0],[0,1.35,0],.064,'#6e7267','metal');post.box(0,1.31,0,.39,.57,.073,'#7d796c','metal');
  post.sign(0,1.31,.047,.35,.51,'물길','WATER LINE','#53716a','#dfdecb');post.solid(0,0,.16,.15);
  b.activity(-3.47,4.85,'view','Footbridge landing',-4.73,.0,6);
  b.activity(2.75,3.90,'view','Stepping stones',3,-1.1,7);
  b.activity(5.39,4.98,'view','Willow bank',6.5,-1.7,8);
  b.activity(-.87,-4.92,'walk','Streamside walk',-4.0,-4.9,6);
}
function overlook(b){
  // Rear observation edge is no longer a single fence on open pavement.
  // Two steps meet a gently elevated little larch deck. Ground-height surfaces
  // accompany each step, so the camera and traveler can approach the binoculars.
  const t=precinct(b,5.66,-5.54,.05);
  b.box(5.67,.14,-5.66,4.48,.28,2.71,'#8c8270');b.floor(5.67,-5.66,4.48,2.71,.28);
  const {box,rod}=t;for(let k=0;k<15;k++)box(-2.10+k*.29,.303,0,.267,.05,2.63,['#8e7556','#907b61','#a28a68','#99856c'][k%4],'finishedWood');
  b.floor(5.67,-5.66,4.48,2.71,.328);
  b.box(5.67,.073,-4.13,2.18,.146,.42,'#8e8778');b.floor(5.67,-4.13,2.18,.42,.146);
  for(let x=-2.05;x<2.12;x+=1.03)rod([x,.33,-1.27],[x,1.34,-1.27],.045,'#6a7269','metal');
  rod([-2.16,1.30,-1.27],[2.16,1.30,-1.27],.086,'#8a8878','wood');
  b.hit(5.66,-6.81,4.52,.15);
  const rail=precinct(b,5.67,-5.97,.06);rail.box(0,.87,0,.67,.073,.32,'#969484','metal');rail.rod([0,.33,0],[0,.89,0],.069,'#666e64','metal');rail.solid(0,0,.69,.32);
  rail.sign(0,.87,.171,.61,.16,'전 망','LOOKOUT','#57695f','#e8e0ca');
  b.activity(5.67,-5.09,'view','Lookout deck',0,-2.05,9);
  b.activity(-3.30,-4.45,'view','Survey binoculars',-2.47,-5.43,8);
  b.activity(-2.18,4.92,'view','Tower promenade',0,-2.05,7);
  b.activity(4.28,-.69,'view','Tower signal base',0,-2.05,5);
}

export function dressPublicLife(region,index,b){
  if(region==='tokyo'){if(index===0)shrinePublic(b);else if(index===1)marketRooms(b);else radioPublic(b);}
  if(region==='shanghai'){if(index===0)shikumenPublic(b);else if(index===1)waterfront(b);else gardenPublic(b);}
  if(region==='seoul'){if(index===0)clayYard(b);else if(index===1)streamPublic(b);else overlook(b);}
}

/** Small Japanese cold-drinks cabinet, shared with the streamed parcel batches.
 *  The caller owns placement/obstacle (.94 × .74 m). All pieces use only the
 *  public BatchBuilder box API; one material bin, no custom texture or loader.
 *  No brand/recognizable proprietary carton markings are reproduced.
 */
export function vendingCabinet(B,x,y,z,yaw=0,tone='#d4d4c7',detail=true){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const p=(mat,u,v,w,ww,hh,dd,color)=>{
    const px=x+c*u+s*w,pz=z-s*u+c*w;B.put(mat,'box',px,y+v,pz,ww,hh,dd,color,0,yaw,0);
  };
  // Folded enclosure, toe kick, door edge, rubber base and service vent.
  p('neutral',0,.97,0,.94,1.87,.72,tone);
  p('metal',0,.064,0,.86,.108,.65,'#626a64');
  p('neutral',0,1.915,0,.954,.055,.744,tone);
  p('metal',-.45,1.01,.371,.033,1.79,.025,'#737c72');
  p('metal',.442,1.01,.371,.025,1.79,.025,'#818982');
  p('neutral',-.105,1.23,.368,.645,.994,.046,'#425759');
  p('metal',-.105,.735,.399,.646,.066,.073,'#737c74');
  p('glow',-.105,1.719,.399,.62,.034,.057,'#ebdfbd');
  // Three separately colored rows of cans and bottles. The surface geometry
  // includes both label and cap edge, rather than a billboard of a machine.
  const colors=['#b8905d','#c9bda1','#667c6d','#627e8c','#a96957','#b6ae6a','#cfcbaf'];
  for(let row=0;row<3;row++){
    const base=.81+row*.294;
    p('metal',-.106,base,.411,.62,.030,.142,'#819089');
    for(let slot=0;slot<6;slot++){
      const px=-.358+slot*.101,col=colors[(slot+row*3)%colors.length],h=.123+.022*((slot+row)%3);
      p('neutral',px,base+.026+h*.5,.404,.079,h,.048,col);
      if(detail){p('neutral',px,base+.026+h*.55,.431,.074,.057,.012,slot%3?'#d5c8a9':'#9a9c85');p('metal',px,base+.025+h,.402,.054,.018,.049,'#abad9e');}
      p('neutral',px,base-.018,.483,.078,.029,.032,'#d4d6c4');
    }
  }
  // Payment strip, coin return and dispensing recess. Slots physically inset
  // in frames; the low opening reads as a cavity from normal sidewalk distance.
  p('neutral',.328,1.20,.38,.177,.72,.059,'#68726a');
  p('neutral',.328,1.438,.42,.132,.133,.023,'#48524d');
  p('glow',.328,1.438,.433,.09,.047,.009,'#d0d999');
  p('metal',.327,1.232,.427,.131,.099,.025,'#a0a49a');
  p('neutral',.327,1.244,.443,.082,.021,.009,'#383f39');
  p('metal',.328,1.11,.429,.095,.069,.026,'#b7b8a9');
  p('neutral',.328,.966,.418,.119,.092,.035,'#4f5a52');
  p('metal',-.024,.343,.372,.78,.34,.069,'#616c63');
  p('neutral',-.024,.351,.414,.652,.242,.019,'#303b35');
  p('metal',-.024,.218,.449,.661,.062,.093,'#858981');
  p('metal',-.024,.461,.449,.661,.045,.093,'#8c958a');
  if(detail)for(let k=0;k<8;k++)p('metal',.476,.179+k*.038,-.015,.015,.016,.32,'#697268');
}
