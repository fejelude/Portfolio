// Street life is scenery in three dimensions: counter recess, product silhouettes,
// steel wheels, room corners, tiled coping and cloth are all genuine geometry.
// No stock photographs, screenshots, or full-building flats. One local metre is 1 m.
import * as T from '../../../js/vendor/three-r160.1.mjs';

const tau=Math.PI*2;
const seed=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
const sphere=new T.SphereGeometry(1,12,8);
export function precinct(b,x,z,yaw=0){
  const c=Math.cos(yaw),s=Math.sin(yaw),p=(u,v,w)=>[x+c*u+s*w,v,z-s*u+c*w];
  const box=(u,v,w,dx,dy,dz,col,mat='mineral',angle=0)=>b.box(...p(u,v,w),dx,dy,dz,col,mat,yaw+angle);
  const rod=(a,d,width,col,mat='metal',depth=width,sq=false)=>b.beam(...p(...a),...p(...d),width,col,mat,depth,sq);
  const disc=(u,v,w,r,h,col,mat='metal')=>b.cyl(...p(u,v,w),r,h,col,mat);
  const oval=(u,v,w,dx,dy,dz,col,mat)=>b.add(sphere,mat||'mineral',col,...p(u,v,w),dx,dy,dz,yaw);
  const inlay=(id,u,v,w,dx,dy,uv,angle=0)=>b.inlay(id,...p(u,v,w),dx,dy,yaw+angle,uv);
  const sign=(u,v,w,dx,dy,title,sub,bg,fg)=>b.sign(...p(u,v,w),dx,dy,title,sub,bg,fg,yaw);
  function solid(u,w,dx,dz){let q=p(u,0,w);b.hit(q[0],q[2],Math.abs(c)*dx+Math.abs(s)*dz,Math.abs(c)*dz+Math.abs(s)*dx);}
  function skin(nu,nv,fn,col,mat,reverse=false){
    const pts=[],uv=[],idx=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){pts.push(...p(...fn(i/nu,j/nv)));uv.push(i/nu,j/nv);}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){let a=j*(nu+1)+i,d=a+nu+1;
      if(reverse)idx.push(a,d,a+1,a+1,d,d+1);else idx.push(a,a+1,d,a+1,d+1,d);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();b.add(g,mat,col,0,0,0);g.dispose();
  }
  const loop=(u,v,w,rx,ry,th,col,n=24,mat='metal')=>{for(let i=0;i<n;i++){const f=t=>[u+rx*Math.cos(t*tau),v+ry*Math.sin(t*tau),w];rod(f(i/n),f((i+1)/n),th,col,mat);}};
  return {p,box,rod,disc,oval,sign,solid,skin,loop,inlay,practical:(u,y,w,...rest)=>b.practical(...p(u,y,w),...rest),activity:(u,w,k,name,gu=u,gw=w-1,wait=5)=>{const [x,,z]=p(u,0,w),[tx,,tz]=p(gu,0,gw);b.activity(x,z,k,name,tx,tz,wait);}};
}

// Worn commuter step-through: independent rims and fork, curved metal mudguards,
// crossed spokes, chain run, woven basket and kickstand. Not a picture of a bicycle.
function bicycle(t,u,w,shade='#687872'){
  const {rod,loop,box,oval}=t,bar=(a,d,k,col=shade)=>rod([a[0]+u,a[1],a[2]+w],[d[0]+u,d[1],d[2]+w],k,col,'metal');
  const chrome='#9da29c',rubber='#282c2d';
  for(const x of [-.57,.57]){
    loop(x+u,.35,w,.334,.334,.048,rubber,28);loop(x+u,.35,w,.295,.295,.019,chrome,24);
    for(let j=0;j<10;j++){const a=j*tau/10;bar([x+.02,.35,.02],[x+.296*Math.cos(a),.35+.297*Math.sin(a),0],.011,chrome);}
    for(let j=0;j<10;j++){const a=.23+j*.27,d=a+.27;bar([x+.379*Math.cos(a),.35+.375*Math.sin(a),0],[x+.379*Math.cos(d),.35+.375*Math.sin(d),0],.037,'#818a87');}
  }
  const seat=[-.19,.83,0],pedal=[-.04,.31,.015],head=[.4,.86,0];
  bar([-.57,.35,0],pedal,.035);bar([-.57,.35,0],seat,.029);bar(pedal,seat,.043);bar(pedal,head,.047);bar([-.19,.55,0],[.42,.71,0],.036);bar([.57,.35,0],head,.044);
  bar(head,[.38,.99,.01],.029,chrome);bar([.38,.99,.01],[.32,1.00,.20],.022,chrome);
  bar([.38,.99,.01],[.32,1.00,-.20],.022,chrome);oval(u-.20,.88,w,.136,.048,.095,'#46382d','glaze');
  loop(u-.05,.30,w+.044,.107,.107,.016,chrome,14);bar([-.57,.414,.04],[-.05,.398,.04],.015,chrome);
  bar([-.57,.285,.04],[-.05,.20,.04],.014,chrome);bar([-.04,.30,.05],[.05,.23,.1],.021,chrome);
  box(u+.05,.23,w+.12,.088,.027,.092,rubber,'metal');bar([-.14,.31,-.012],[-.26,.02,-.12],.016,'#555754');
  const bx=.60,bz=w;box(u+bx,.72,bz,.31,.027,.35,'#7c817b','metal');
  for(const h of [.73,.80,.87,.95])for(const side of [-1,1]){
    const wide=.145+(h-.73)*.21;bar([bx-wide,h,-wide],[bx+wide,h,-wide],.011,chrome);bar([bx-wide,h,wide],[bx+wide,h,wide],.011,chrome);
    bar([bx+side*wide,h,-wide],[bx+side*wide,h,wide],.011,chrome);}
  for(let i=0;i<6;i++){let a=i/5*2-1;for(const k of [-1,1]){bar([bx+a*.14,.72,k*.14],[bx+a*.19,.95,k*.19],.009,chrome);bar([bx+k*.14,.72,a*.14],[bx+k*.19,.95,a*.19],.009,chrome);}}
  t.solid(u,w,1.76,.42);
}

// Open revolved profile. Interior lip, outer glaze and a thick foot catch three
// different bands of light; throwing vessels are not coloured cylinders.
export function bowl(t,u,y,w,r,col){
  const a=[[.45,0],[.50,.13],[.74,.29],[.96,.62],[1,.70],[.95,.74],[.87,.63],[.65,.31],[.46,.24],[.04,.23]];
  t.skin(16,a.length-1,(s,v)=>{let [rad,h]=a[Math.round(v*(a.length-1))];return [u+Math.sin(s*tau)*r*rad,y+r*h,w+Math.cos(s*tau)*r*rad];},col,'glaze');
}
function pitchedTin(t,y,w,d,tone='#666965'){
  const {skin,rod}=t;for(let s of [-1,1]){
    // Thin folded standing seams catch sky light in the same direction as the pitch.
    const point=(u,v)=>[(u-.5)*w,y+.47*(1-v),s*d*.5*v];
    skin(1,1,point,tone,'fabric');for(let k=0;k<=Math.floor(w/.415);k++){
      const u=k/Math.floor(w/.415),a=point(u,0),e=point(u,1);a[1]+=.025;e[1]+=.025;rod(a,e,.034,'#93978c','metal',.047,true);}
    rod(point(0,1),point(1,1),.078,'#575c58','metal');}
  rod([-w*.5,y+.49,0],[w*.5,y+.49,0],.084,'#737a74','metal');
}

// An occupied storefront: neither the pale light nor the dark interior is a fake
// reflection. The shutters, windows, counter and shelves sit at different depths.
function teahouse(t){
  const {box,disc,rod,oval,sign,skin,solid}=t,w=4.32;
  box(0,.11,-.20,w,.22,3.25,'#81786b');box(0,1.59,-1.76,w,2.97,.16,'#79543d','wood');
  box(0,3.04,-.22,w,.18,3.23,'#6a513f','wood');for(const s of [-1,1]){
    box(s*2.10,1.57,-.24,.16,2.89,3.16,'#aa9b82','wood');box(s*1.99,1.55,1.39,.13,2.92,.18,'#7a563e','wood');}
  solid(0,-.46,w,2.63);pitchedTin(t,3.16,4.95,3.85,'#627473');
  box(-.63,.56,.91,2.58,.84,.85,'#967553','wood');box(-.63,.998,.89,2.69,.086,1.01,'#ae8458','wood');
  for(let j=0;j<16;j++)box(-1.83+j*.16,.56,1.351,.10,.74,.04,'#654a36','wood');
  // Stacked tins and porcelain teabowls tucked below paper lanterns.
  const random=seed(809);for(let line of [0,1,2]){
    const y=.69+line*.61;box(-.01,y,-1.34,3.92,.06,.56,'#b48556','wood');
    if(line===0){for(let k=0;k<3;k++){let x=-1.6+k*.67;box(x,y+.19,-1.34,.48,.30,.34,'#bbab85','paper');rod([x-.15,y+.35,-1.33],[x+.17,y+.35,-1.33],.021,'#82765a','wood');}}
    if(line===1){for(let k=0;k<6;k++){const x=-1.58+k*.28+(k>3?.43:0),h=.22+random()*.11;
      disc(x,y+h*.5+.033,-1.32,.105,h,['#64726c','#c0ab83','#947059'][k%3],'glaze');disc(x,y+h+.049,-1.32,.108,.032,'#9a9c8a','metal');
      if(k%2)box(x,y+.16,-1.21,.088,.137,.008,'#cdc4aa','paper');}}
    if(line===2){for(let k=0;k<3;k++){let x=-1.22+k*.69;for(let j=0;j<(k%2?2:4);j++)bowl(t,x,y+.040+j*.055,-1.31,.142,['#ad9a7f','#84918a','#c6bda0'][k]);}}
  }
  for(let j=0;j<2;j++)bowl(t,-.97,1.05+.058*j,1.10,.119,'#bab19b');
  bowl(t,-.63,1.05,1.02,.116,'#898e78');
  box(.14,1.13,.86,.48,.16,.32,'#a2845c','wood');
  for(let j=0;j<3;j++)box(.02+j*.095,1.222,.88,.073,.041,.21,'#d5c6a5','paper');
  sign(.55,1.165,1.38,.32,.17,'新 茶','TEA','#f1e6c8','#514a39');
  box(1.35,1.45,.97,1.13,2.18,.047,'#a0b1a7','glazing');for(let x of [.77,1.36,1.93])box(x,1.42,1.01,.057,2.30,.085,'#6d583f','wood');
  box(1.36,1.40,1.03,1.21,.055,.087,'#72593e','wood');box(1.86,1.19,1.085,.034,.17,.035,'#ba9a69','metal');
  for(const s of [-1,1]){rod([s*2,2.49,1.47],[s*2,2.22,2.20],.028,'#7f8072');rod([s*2,1.87,1.47],[s*2,2.22,2.20],.027,'#7f8072');}
  skin(12,5,(u,v)=>[(u-.5)*4.54,2.75-.49*v-.067*Math.sin(v*Math.PI)+.025*Math.cos(u*Math.PI*8),1.47+.98*v],'#c5b694','fabric');
  skin(22,2,(u,v)=>[(u-.5)*4.54,2.26+.025*Math.cos(u*Math.PI*8)-v*(.12+.065*Math.sin(u*Math.PI*12)**2),2.45+.014*Math.sin(v*3)],'#9b8d73','fabric');
  // Split indigo noren with individual folded edges.
  for(let k=0;k<4;k++){skin(7,7,(u,v)=>[-1.91+k*.67+u*.645,2.66-v*(.63+.09*u),1.60+.027*Math.sin(7.9*u+k)+.08*v*v],'#445f63','fabric');}
  sign(0,2.97,1.485,2.08,.31,'燕 茶 屋','TSUBAME  /  TEA','#493e31','#efe4c3');
  for(let k of [-1,1]){let x=k*1.59;disc(x,2.36,.58,.046,.65,'#494944');oval(x,1.99,.58,.20,.24,.2,'#ffdfa4','bulb');}t.practical(-.9,2.05,.58,0xffca88,18,4.4);
  // Patinated copper kettle with upright handle and bent spout.
  oval(-1.48,1.24,.73,.205,.226,.202,'#ab7654','metal');disc(-1.48,1.47,.73,.13,.034,'#735542','metal');t.loop(-1.48,1.48,.73,.141,.15,.029,'#68523e',14);
  rod([-1.31,1.22,.73],[-1.18,1.33,.73],.078,'#9f7051','metal');
}

function basin(t){
  const {box,rod,disc,oval,solid}=t;
  // A hand-washing basin: rim around recessed water, bamboo supply and resting ladles.
  box(0,.22,0,1.84,.44,1.1,'#777a6f');box(0,.51,0,2.02,.26,1.12,'#9d9c88');
  for(const k of [-1,1]){box(k*.95,.73,0,.17,.37,1.18,'#a2a18e');box(0,.73,k*.51,1.90,.37,.16,'#a5a38f');}
  box(0,.69,0,1.73,.03,.86,'#63837b','water');
  rod([-.75,0,-.5],[-.75,1.15,-.5],.105,'#95865a','wood');rod([-.77,1.1,-.51],[-.45,1.1,-.03],.091,'#aea079','wood');
  for(let j of [0,1]){rod([-.49,.91,-.34+j*.44],[.73,.91,-.34+j*.44],.068,'#a89971','wood');rod([-.02+j*.42,.96,.42],[.24+j*.42,.96,-.26],.033,'#af976b','wood');oval(-.03+j*.42,.968,.37,.096,.052,.080,'#ba9d69','wood');}
  solid(0,0,2.04,1.17);
}

function upperRooms(t){
  const {box,rod,sign,solid}=t, w=5.22;
  box(0,2.88,0,w,5.76,3.76,'#c3b8a4');solid(0,0,w,3.76);
  for(const s of [-1,1]){
    const x=s*1.22;box(x,4.19,1.92,2.11,1.72,.14,'#50483c','wood');
    box(x,4.18,2.00,1.91,1.52,.05,s<0?'#91a1a2':'#9a8a68','pane');
    for(let n of [-.91,0,.91])box(x+n,4.18,2.06,.042,1.56,.06,'#726e60','metal');box(x,4.08,2.06,1.89,.046,.073,'#69675a','metal');
  }
  t.inlay('tokyo-izakaya',1.23,4.17,2.045,1.91,1.52,[.297,.043,.609,.202]);
  t.inlay('tokyo-izakaya',-1.22,4.17,2.045,1.91,1.52,[.308,.048,.622,.198]);
  // Balustrade is offset from the glass, casting real stripes across the wall.
  box(0,3.24,2.18,5.32,.13,.69,'#a19f90');for(let x=-2.43;x<2.49;x+=.26)rod([x,3.29,2.48],[x,4.03,2.48],.023,'#697371');
  rod([-2.60,4.02,2.48],[2.60,4.02,2.48],.057,'#7b827a');pitchedTin(t,5.84,w+.6,4.17,'#657270');
  box(0,2.65,1.94,5.17,.3,.27,'#745843','wood');for(let k=0;k<21;k++)box(-2.42+k*.24,1.39,1.94,.065,2.22,.10,'#825e41','wood');
  sign(1.75,2.73,2.09,.85,.227,'道 具','TOOLS','#524a3f','#ddcaaa');
}

function washing(t){
  const {rod,skin}=t;
  const rng=seed(4239);for(let row=0;row<2;row++){
    const z=-1.25-row*2.55,y=4.84+row*.34,wire=u=>[(u-.5)*4.93,y-.19*4*u*(1-u),z+.46*u];
    for(let j=0;j<8;j++)rod(wire(j/8),wire((j+1)/8),.019,'#847b64');
    const colors=['#bfc3b1','#6c8686','#986354','#b2aa8c','#738297'];
    for(let k=0;k<3;k++){
      const start=.09+k*.259+(row?.023:0),width=.13+rng()*.045,len=.68+rng()*.50,el=colors[(row*2+k)%5];
      skin(8,7,(u,v)=>{let q=wire(start+width*u);return [q[0]+.047*Math.sin(5*u)*v,q[1]-.014-len*v+.08*Math.sin(4*u+row)*v,q[2]+.065*Math.sin(11*u+v*1.7)+v*v*.16];},el,'fabric');
      for(let q of [start+.011,start+width-.013]){const [x,h,d]=wire(q);rod([x,h+.038,d],[x+.012,h-.054,d+.022],.023,'#b49f76','wood');}
    }
  }
}

function laneRooms(t){
  const {box,rod,sign,disc,solid}=t;
  // Each bay is a sheltered corner with dark return walls and paired casements;
  // warm light falls off in the recess rather than painting the wall orange.
  for(let k=0;k<3;k++){const x=-3.56+k*3.12;
    box(x,1.58,.017,2.68,2.95,.052,'#46443a','wood');box(x,.11,.34,2.70,.22,.82,'#968e7b');
    for(let j of [-1,1]){box(x+j*1.22,1.57,.236,.16,2.85,.49,'#ab8c72','brick');box(x+j*.63,2.06,.071,.91,.84,.09,k%2?'#d2bb91':'#c2b79b','pane');
      for(const y of [1.63,2.52])box(x+j*.63,y,.154,.94,.062,.106,'#62513d','wood');
      box(x+j*.63,2.06,.149,.047,.85,.089,'#715847','wood');box(x+j*.63,1.14,.075,.87,.89,.096,'#775944','wood');}
    t.inlay('shanghai-shikumen',x,1.41,.101,1.86,2.46,[.596,.204,.92,.991]);
    box(x,3.04,.19,2.75,.153,.42,'#c1ac90');box(x,2.79,.28,2.49,.116,.54,'#797263','metal');
    sign(x+1.03,1.92,.524,.26,.166,String(12+k*2),'LANE','#29475a','#e3dfc9');
    const dx=x+.78;box(dx,.34,.49,.51,.43,.38,'#76634a','wood');for(let n=0;n<6;n++)rod([dx,.55,.52],[dx+Math.cos(n*2.4)*.18,.68+(n%3)*.13,.52+Math.sin(n*2.4)*.16],.047,'#536547','foliage');
    if(k===1){disc(x,2.49,.32,.095,.16,'#ffdfa7','bulb');}solid(x,.28,2.71,.52);
  }
}

function wall(t,length=5.3){
  const {box,rod,skin,solid}=t;
  // Bukchon reference: stone rubble base, plaster and brick patterned band, tiled coping.
  box(0,.81,0,length,1.62,.46,'#b7ad94');solid(0,0,length,.49);
  const rng=seed(Math.floor(length*327));for(let h=0;h<3;h++){
    let x=-length/2+.02;
    while(x<length/2-.03){const w=Math.min(.39+rng()*.39,length/2-x),dz=.06+rng()*.045;
      // Hand-cut stones are faceted faces, not a rectangular tiled grid.
      const pos=(u,v)=>[x+w*(u-.006)+(.020*Math.sin(u*4+v*3+h)),.10+h*.205+v*.19+(.018*Math.sin(4*u+x)),.26+dz*(.8+.13*Math.sin(4*u+2*v))];
      skin(2,2,pos,['#938d7f','#ada18b','#a29985','#bab09b'][Math.floor(rng()*4)],'mineral');x+=w+.015;
    }}
  box(0,.84,.26,length,.092,.10,'#cfb59a');box(0,1.39,.26,length,.083,.10,'#c7b097');
  // Terra-cotta fret of interlocking step motifs, like a ribbon in the wall.
  const n=Math.floor(length/.46),dx=length/n;for(let i=0;i<n;i++){const x=(i+.5)*dx-length*.5;
    box(x,1.10,.285,dx-.021,.33,.03,'#9c674d','brick');
    rod([x-dx*.43,1.01,.31],[x+.06,1.01,.31],.033,'#d8c7aa','mineral',.04,true);
    rod([x+.06,1.01,.31],[x+.06,1.19,.31],.033,'#ddd1b5','mineral',.04,true);
    rod([x+.06,1.19,.31],[x+dx*.44,1.19,.31],.033,'#d8c7aa','mineral',.04,true);}
  box(0,1.65,0,length+.10,.14,.76,'#4e5656');
  for(let i=0;i<Math.round(length/.23);i++){const x=-length*.5+.10+i*.23;rod([x,1.68,.37],[x,1.81,0],.109,'#68706c','ceramic');rod([x,1.81,0],[x,1.68,-.37],.109,'#636a66','ceramic');}
}

function firingShed(t){
  const {box,rod,disc,loop,oval,sign,solid}=t;
  box(0,1.45,-1.16,3.65,2.9,.23,'#ac9880','brick');t.inlay('seoul-ceramics',0,1.68,-1.036,2.89,1.87,[0,0,1,1]);for(const s of [-1,1]){box(s*1.70,1.38,0,.17,2.76,2.5,'#9f8e76');box(s*1.67,1.64,1.22,.15,3.18,.20,'#6e5039','wood');}
  solid(0,-.44,3.59,1.80);pitchedTin(t,3.21,4.14,3.26,'#797e71');
  for(let i=0;i<3;i++){const y=.77+i*.69;box(-.24,y,-.84,2.72,.10,.50,'#946e49','wood');
    if(i===0){box(-.58,y+.18,-.84,.84,.27,.38,'#a0805c','wood');for(let j=0;j<4;j++){let x=.08+j*.18;box(x,y+.12,-.81,.143,.13,.21,'#b29773','paper');}}
    if(i===1){for(let j=0;j<3;j++)for(let n=0;n<2+(j%2);n++){let x=-1+j*.72;const col=j%2?'#7b7263':'#ac8969';
      t.skin(7,2,(u,v)=>[x+(u-.5)*.47,y+.09+n*.066-.071*Math.cos((u-.5)*3.6),-.84+(v-.5)*.39],col,'fabric');}}
    if(i===2){for(let k=0;k<3;k++){const x=-1.16+k*.59;
      for(let j=0;j<2+(k%2);j++)bowl(t,x,y+.05+j*.067,-.84,.154,['#c1b597','#887c67','#7d8b80'][k]);}}
  }
  box(0,.72,.69,2.56,.11,1.01,'#b59573','wood');for(let x of [-1.14,1.14])for(let z of [.31,1.04])box(x,.35,z,.11,.70,.11,'#8e6e51','wood');
  for(let k=0;k<4;k++){let x=-.94+k*.49;oval(x,.95,.69,.154,.20-(k%2)*.032,.153,'#9e795b','glaze');disc(x,1.10-(k%2)*.031,.69,.088,.072,'#ad8a65','glaze');}
  rod([1.24,.80,.65],[.77,.83,.40],.050,'#61503e','wood');
  // Small test kiln used for glaze samples: a masonry barrel vault, open fire
  // mouth, heat-darkened refractory bed and a flue, not another brown stock box.
  const ku=-2.50,ww=-.48;box(ku,.17,ww,1.27,.34,1.39,'#8b7761','brick');
  for(let side of [-1,1])box(ku+side*.50,.53,ww,.23,.42,1.31,'#9c7b5f','brick');
  box(ku,.51,ww-.65,1.18,.40,.13,'#817467','brick');
  t.skin(14,1,(u,v)=>[ku+.622*Math.cos(Math.PI*u),.73+.47*Math.sin(Math.PI*u),ww+(v-.5)*1.38],'#9e8268','brick');
  // Firebox is recessed behind the arch; it stays dark even in daylight.
  box(ku,.44,ww-.18,.80,.29,.50,'#3d3933','mineral');
  for(let i=0;i<11;i++){const a=i*Math.PI/11+.007,b=(i+1)*Math.PI/11-.007;
    t.skin(1,1,(u,v)=>[ku+(.416+.202*v)*Math.cos(a+(b-a)*u),.72+(.304+.163*v)*Math.sin(a+(b-a)*u),ww+.706],i%4?'#aa8562':'#796e5e','fabric');}
  box(ku-.15,1.53,ww-.47,.36,.99,.37,'#94745c','brick');box(ku-.15,2.025,ww-.47,.45,.11,.46,'#887965','mineral');solid(ku,ww,1.27,1.4);
  sign(0,2.79,1.36,2.18,.37,'기 와 공 방','TILEMAKER  /  STUDIO','#55483a','#efe1c3');disc(-1.29,2.93,.49,.038,.39,'#4f514c');oval(-1.29,2.64,.49,.146,.173,.146,'#ffdda1','bulb');t.practical(-1.29,2.48,.49,0xffc98c,16,4.1);
}
function laneTerminus(t){
  // A second portal, offset from the carved stone gate, is not a blind alley.
  // Both the gap beneath the beam and the passage at the back stay walkable.
  const {box,rod,disc,solid,sign,inlay}=t;
  for(const [x,w] of [[-2.36,2.14],[1.91,3.35]]){
    box(x,2.46,0,w,4.92,1.86,'#a28269','brick');solid(x,0,w,1.86);
    box(x,.37,.94,w,.74,.12,'#796f61');
    const wx=x+.11;box(wx,3.39,.961,1.50,1.68,.13,'#644c3d','wood');
    inlay('shanghai-shikumen',wx,3.41,1.036,1.37,1.54,[.11,.21,.48,.62]);
    box(wx,2.51,1.01,1.67,.107,.32,'#af9f88');
    box(wx,4.32,1.01,1.69,.14,.25,'#a9967e');
  }
  box(.07,4.76,0,7.08,.32,2.02,'#9e846e','brick');box(.07,4.98,0,7.13,.13,2.26,'#77776b');
  box(-.43,3.78,0,1.88,1.68,1.84,'#9c7e66','brick');box(-.44,2.91,.93,2.03,.19,.24,'#b1a48c');
  box(-.39,4.24,.99,1.18,.54,.09,'#667067','metal');for(let i=0;i<8;i++)box(-.91+i*.141,4.24,1.047,.046,.46,.047,'#908e7e','metal');
  // Salt-darkened buffer wall above a slender chimney pot and short parapet.
  box(2.79,5.49,-.62,.52,2.71,.56,'#987453','brick');box(2.79,6.90,-.62,.64,.17,.69,'#aa9174','mineral');
  disc(2.79,7.07,-.62,.21,.21,'#8b7968','glaze');
  sign(-2.35,2.02,.97,.65,.36,'弄 堂','LANE 08','#315a5c','#efe2cc');
}

function condenser(t,x,y,z){
  const {box,loop,rod}=t;
  // Pressed-metal fan housing, return fins, stand-off bracket and condensate loop.
  box(x,y,z,1.04,.65,.41,'#a39f8e','metal');box(x,y,z+.211,.95,.54,.040,'#929183','metal');
  const fx=x-.17;for(let i=0;i<4;i++)loop(fx,y,z+.239,.211-i*.043,.211-i*.043,.012,'#515957',20);
  for(let k=0;k<6;k++){let a=k*Math.PI/3;rod([fx,y,z+.242],[fx+Math.cos(a)*.217,y+Math.sin(a)*.217,z+.242],.013,'#737972');}
  for(let j=0;j<8;j++)box(x+.30,y-.201+j*.057,z+.238,.21,.022,.015,'#6a716c','metal');
  for(let s of [-1,1]){rod([x+s*.36,y-.32,z-.15],[x+s*.36,y-.32,z+.22],.039,'#6d736d');rod([x+s*.36,y-.50,z-.15],[x+s*.36,y-.32,z+.12],.029,'#727870');}
  const path=[[x+.48,y-.13,z],[x+.61,y-.14,z],[x+.66,y-.29,z-.04],[x+.66,.13,z-.08],[x+.73,.09,z-.08]];
  for(let i=1;i<path.length;i++)rod(path[i-1],path[i],.036,'#aca795','metal');
}

// A three-aperture limestone garden stone. The holes pass through a bevelled,
// irregular shell; movement reveals the pavilion or water behind each opening.
function scholarStone(b,x,z){
  const a=new T.Shape();a.moveTo(-.50,.02);a.bezierCurveTo(-.92,.36,-.83,.68,-.70,.82);
  a.bezierCurveTo(-.98,1.20,-.76,1.45,-.45,1.40);a.bezierCurveTo(-.63,1.75,-.37,2.13,-.15,2.15);
  a.bezierCurveTo(.10,2.23,.16,2.06,.10,1.98);a.bezierCurveTo(.50,2.17,.71,2.02,.62,1.84);
  a.bezierCurveTo(.92,1.76,.70,1.45,.50,1.39);a.bezierCurveTo(.84,1.12,.76,.83,.42,.73);
  a.bezierCurveTo(.53,.41,.91,.31,.78,.03);a.lineTo(-.50,.02);
  for(let [cx,cy,rx,ry,rot] of [[-.29,.78,.20,.24,.37],[.17,1.53,.25,.16,-.39],[-.27,1.72,.12,.13,.21]]){
    const p=new T.Path();p.absellipse(cx,cy,rx,ry,0,tau,true,rot);a.holes.push(p);}
  const rock=new T.ExtrudeGeometry(a,{depth:.37,bevelEnabled:true,bevelThickness:.083,bevelSize:.076,bevelSegments:3,curveSegments:8});
  const pos=rock.attributes.position;for(let i=0;i<pos.count;i++){
    const xx=pos.getX(i),yy=pos.getY(i),zz=pos.getZ(i);
    pos.setXYZ(i,xx+.057*Math.sin(yy*6.1+zz),yy+.036*Math.sin(xx*8.3+yy*1.6),zz+.065*Math.sin(xx*5.02+yy*3.23)+.082*yy);
  }rock.computeVertexNormals();b.add(rock,'mineral','#858978',x,.21,z,1,1,1,.28);rock.dispose();b.hit(x+.04,z+.22,1.78,.75);
}
function bookCart(t){
  const {box,rod,sign,solid}=t;box(0,.56,0,1.68,.11,.69,'#916c4b','wood');box(0,.92,-.24,1.67,.66,.09,'#75553c','wood');
  for(let s of [-1,1]){box(s*.79,.76,0,.055,.37,.68,'#8a6743','wood');rod([s*.64,.11,-.21],[s*.64,.54,-.21],.058,'#646a64');rod([s*.64,.11,.20],[s*.64,.54,.20],.058,'#646a64');}
  const r=seed(209),colors=['#a79780','#657e82','#9b563f','#b59367','#696455','#978169'];let x=-.742;
  while(x<.70){const w=.035+.087*r(),h=.19+.174*r(),color=colors[Math.floor(r()*colors.length)],z=-.006+.058*r();
    box(x+w*.5,.624+h*.50,z,w,h,.26,color,'paper');box(x+w*.5,.626+h,z+.003,w*.78,.014,.252,'#d5c9ad','paper');
    if(r()>.33)box(x+w*.5,.693+h*.26,z+.137,w*.77,.023,.013,'#d5bd8f','paper');x+=w+.008;}
  sign(.05,.64,.363,.50,.225,'古 書','USED','#dfd0ac','#4b493a');solid(0,0,1.7,.70);
}
function telescope(t){
  const {rod,disc,box,oval,solid}=t;disc(0,.07,0,.31,.14,'#676e68');disc(0,.61,0,.083,1.01,'#7d8075');disc(0,1.12,0,.136,.14,'#aba69a');
  for(let s of [-1,1]){rod([s*.13,1.10,0],[s*.16,1.32,0],.063,'#8d9085','metal');
    rod([s*.113,1.25,.157],[s*.113,1.42,-.293],.146,'#827c6b','metal');
    oval(s*.112,1.42,-.292,.077,.083,.073,'#485d61','glaze');
    rod([s*.113,1.23,.228],[s*.113,1.26,.15],.089,'#3c4441','metal');}
  box(0,.88,.099,.109,.154,.047,'#505650','metal');solid(0,0,.61,.62);
}

// Unique interventions per landmark. Portal and journal approaches stay unobstructed.
export function dressPrecinct(region,index,b){
  if(region==='tokyo'){
    if(index===0){teahouse(precinct(b,7.34,4.24,-.56));upperRooms(precinct(b,-6.75,-7.48,.08));basin(precinct(b,-6.07,5.62,.53));bicycle(precinct(b,8.87,6.29,-.55),0,.10,'#776a52');}
    if(index===1){bicycle(precinct(b,-8.13,2.88,.39),0,0,'#4f7479');}
    if(index===2){condenser(precinct(b,-4.20,.91),0,4.01,.17);condenser(precinct(b,2.05,.14),0,6.52,.16);bicycle(precinct(b,-4.73,1.83,-.14),0,0);bicycle(precinct(b,-3.84,2.53,-.35),0,0,'#94775c');}
  }else if(region==='shanghai'){
    if(index===0){laneTerminus(precinct(b,-.64,-9.64,-.04));condenser(precinct(b,2.39,-1.73,-Math.PI*.5),0,3.32,.12);condenser(precinct(b,-2.39,-4.32,Math.PI*.5),0,4.42,.12);washing(precinct(b,0,0));laneRooms(precinct(b,-2.45,-1.85,Math.PI*.5));bicycle(precinct(b,-3.67,3.88,-.14),0,0,'#45665d');}
    if(index===1){bicycle(precinct(b,-6.75,3.92,.75),0,0,'#51606b');}
    if(index===2){scholarStone(b,-7.13,-1.87);basin(precinct(b,7.88,-5.88,.27));}
  }else if(region==='seoul'){
    if(index===0){firingShed(precinct(b,-7.27,6.68,1.15));wall(precinct(b,8.58,5.24,-Math.PI*.5),6.16);wall(precinct(b,-6.43,-8.42),6.82);}
    if(index===1){wall(precinct(b,3.30,-7.60),8.42);bicycle(precinct(b,-7.54,-5.94,-.45),0,0,'#737c77');}
    if(index===2){telescope(precinct(b,-2.47,-5.43,-.28));bicycle(precinct(b,4.15,4.50,.67),0,0,'#866c4d');}
  }
}
