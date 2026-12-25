/** ATLAS wardrobe atelier. Original cut patterns in metres. Not scans or
 * historically exact replicas. Only the anatomy/groom are licensed source art. */
const tau=Math.PI*2;
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
function mix(a,b,f){const cv=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const x=cv(a),y=cv(b);return '#'+x.map((p,i)=>Math.round(p+(y[i]-p)*f).toString(16).padStart(2,'0')).join('');}
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
const pal={
  tokyo:{lining:'#8a4d47',inset:'#b7a384',motif:'#dbc7a1'},
  shanghai:{lining:'#77483e',inset:'#9a9b80',motif:'#d6c49d'},
  seoul:{lining:'#635666',inset:'#bca49f',motif:'#d2c6ad'},
};
function threadline(c,points,weight=1,color){if(color)c.strokeStyle=color;c.lineWidth=weight;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function print(T,city,look,color,edge){
  const p=pal[city],cv=canvas(640,896),c=cv.getContext('2d'),r=rng(4702);
  const loom=mix(color,'#d6c8ab',look==='heritage'?.21:.185),selvedge=mix(color,p.lining,.7);
  c.fillStyle=loom;c.fillRect(0,0,640,896);
  // Cut panels: dyelots vary gently, the facing is a separate asymmetric fabric.
  c.fillStyle=mix(loom,'#101a21',.14);c.beginPath();c.moveTo(0,0);c.lineTo(143,0);c.lineTo(116,896);c.lineTo(0,896);c.fill();
  c.fillStyle=mix(loom,'#dad2bd',.07);c.beginPath();c.moveTo(518,0);c.lineTo(640,0);c.lineTo(640,896);c.lineTo(564,896);c.fill();
  c.fillStyle=selvedge;c.fillRect(0,0,32,896);c.fillRect(617,0,23,896);
  // Warp & weft. Keep these small contrast details below the threshold for moiré.
  c.lineWidth=1;
  for(let x=0;x<640;x+=2){c.strokeStyle=(x%6===0?'rgba(255,239,201,.045)':'rgba(8,12,17,.04)');c.beginPath();c.moveTo(x,0);c.lineTo(x,896);c.stroke();}
  for(let y=0;y<896;y+=2){c.fillStyle='rgba(20,16,23,'+(.013+r()*.030)+')';c.fillRect(0,y,640,1);}
  for(let k=0;k<15000;k++){c.fillStyle=r()>.5?'#e9dfca13':'#10101013';c.fillRect(r()*640,r()*896,.7+r()*2,.65);}
  // The jacquard is local to the side and lower panels; the center remains calm.
  function repeat(x,y,sc){
    c.save();c.translate(x,y);c.scale(sc,sc);c.lineWidth=.85;
    if(city==='tokyo'){
      for(let j=0;j<6;j++){c.save();c.rotate(j*Math.PI/3);threadline(c,[[0,0],[0,-13],[7,-4],[0,0]],.8);c.restore();}
    }else if(city==='shanghai'){
      for(let j=0;j<3;j++){c.beginPath();c.arc(0,7,4+j*4,Math.PI,0);c.stroke();}
    }else{
      threadline(c,[[-12,-10],[1,-10],[1,6],[12,6],[12,11],[-12,11],[-12,-10]],.9);threadline(c,[[-12,0],[1,0]],.9);
    }c.restore();
  }
  c.strokeStyle=mix(loom,edge,.35);c.globalAlpha=.65;
  for(let j=0;j<36;j++)for(let i=0;i<24;i++){const x=i*29+(j%2?14:0),y=j*27;if(x<129||x>541||y>670||(y<190&&look==='heritage'))repeat(x,y,.86);}
  c.globalAlpha=1;
  for(const [a,b] of [[34,34],[45,45],[136,111],[516,560],[609,609]]){
    threadline(c,[[a,0],[b,896]],2,mix(loom,edge,.52));c.setLineDash([2,5]);threadline(c,[[a+4,0],[b+4,896]],1,p.motif);c.setLineDash([]);
  }
  // Wedge-form seams begin at the small curved neckline and divide the
  // circumferential fullness into eight tailored gores. Hand-stitched
  // parallel edge lines show the construction even in an oblique photograph.
  c.globalAlpha=.85;c.setLineDash([2,5]);
  for(const x of [176,250,390,464]){const k=(x-320)*.56+320;
    threadline(c,[[k,5],[k+(x-k)*.46,298],[x,896]],1.55,mix(loom,edge,.28));
    threadline(c,[[k+4,5],[k+(x-k)*.46+4,298],[x+4,896]],1.15,mix(loom,'#222629',.23));
  }c.setLineDash([]);c.globalAlpha=1;
  // Woven cartography, not a blank satin panel. Motifs rise from the lower
  // left and break across the cut lines, unobtrusive behind the lettering.
  c.save();c.beginPath();c.rect(47,390,557,365);c.clip();
  c.strokeStyle=mix(loom,edge,.38);c.globalAlpha=.55;
  if(city==='shanghai'){
    for(let k=0;k<18;k++){const y=551+k*9;c.beginPath();c.moveTo(-15,y+68);c.bezierCurveTo(91,y-71,155,y+21,239,y-48);c.bezierCurveTo(290,y-91,311,y-74,348,y-91);c.stroke();}
  }else if(city==='seoul'){
    for(let k=0;k<14;k++){const y=557+k*11;threadline(c,[[-10,y+55],[45,y+48],[83,y+13],[112,y+24],[172,y-38],[195,y-27],[244,y-65],[285,y-63],[335,y-96]],1.1);}
  }else{
    for(let k=0;k<13;k++){const y=545+k*11;threadline(c,[[-16,y+69],[73,y+69],[129,y+13],[203,y+13],[257,y-43],[324,y-43],[348,y-67]],1.05);}
    c.lineWidth=1.6;for(const [x,y] of [[72,676],[131,589],[198,588],[264,527]]){c.beginPath();c.arc(x,y,4,0,tau);c.stroke();}
  }
  c.restore();
  // Curved shoulder yoke and deep separate hem. Neither is a baked highlight.
  const yoke=c.createLinearGradient(0,0,0,181);yoke.addColorStop(0,mix(loom,'#181c24',.15));yoke.addColorStop(1,mix(loom,p.inset,.27));c.fillStyle=yoke;c.beginPath();
  c.moveTo(0,0);c.lineTo(640,0);c.lineTo(640,76);c.bezierCurveTo(434,135,378,142,326,166);c.bezierCurveTo(228,148,115,134,0,95);c.closePath();c.fill();
  for(let j=0;j<3;j++){c.strokeStyle=j===1?p.inset:mix(loom,edge,.63);c.lineWidth=j===1?3:1;c.beginPath();c.moveTo(0,91+j*3);c.bezierCurveTo(115,130+j*3,228,144+j*3,326,162+j*3);c.bezierCurveTo(378,138+j*3,434,131+j*3,640,72+j*3);c.stroke();}
  for(const [y,w,a] of [[764,6,.48],[776,2,.66],[831,12,.52],[845,2,.7],[878,7,.55],[888,2,.78]]){c.fillStyle=mix(loom,edge,a);c.fillRect(0,y,640,w);}
  c.strokeStyle=p.motif;
  for(let i=-1;i<25;i++){const x=i*30;threadline(c,[[x,812],[x+14,791],[x+30,812]],2);threadline(c,[[x,819],[x+14,799],[x+30,819]],1);}
  // An original survey emblem. Each region's graph is part of the garment's weave.
  const cx=323,cy=252;c.save();c.translate(cx,cy);c.strokeStyle=p.motif;c.lineWidth=2.4;
  if(city==='tokyo'){for(let j=0;j<3;j++){const y=j*5;threadline(c,[[-22,y+5],[-11,y+5],[2,y-8],[18,y-8]],2);}}
  if(city==='shanghai'){for(let j=0;j<3;j++){const y=j*5;c.beginPath();c.moveTo(-22,y);c.bezierCurveTo(-2,-16+y,5,12+y,22,-5+y);c.stroke();}}
  if(city==='seoul'){for(let j=0;j<3;j++){const y=j*4;threadline(c,[[-23,6+y],[-8,-4+y],[-3,1+y],[9,-12+y],[23,2+y]],1.5);}}
  c.restore();c.textAlign='center';c.textBaseline='middle';c.font='italic 600 62px Georgia, serif';
  c.fillStyle=mix(loom,'#151a20',.58);c.fillText('fejelude',324,319);c.fillStyle=mix(edge,'#f6e3bb',.65);c.fillText('fejelude',323,317);
  c.strokeStyle=p.inset;threadline(c,[[244,352],[310,352]],1.1);threadline(c,[[335,352],[401,352]],1.1);threadline(c,[[315,352],[322,348],[329,352],[322,356],[315,352]],1.1);
  const tex=new T.CanvasTexture(cv);tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace;return tex;
}
export function makeTextile(T,city,look,color,edge){
  let tex=print(T,city,look,color,edge);
  // Yarn height and microsurface roughness are data, not sRGB. At grazing
  // angles the physical sheen lobes pick up sky and directional light.
  const S=64,arr=new Uint8Array(S*S*4),ran=rng(879);
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){
    const k=(j*S+i)*4,tw=(i+Math.floor(j/2)*2)%6;
    const a=(.5+.5*Math.sin((i+.25)*Math.PI/2)),b=(.5+.5*Math.sin((j+.1)*Math.PI/2));
    arr[k]=Math.round(49+(tw<3?a:b)*126+ran()*15);arr[k+1]=Math.round(170+47*(tw<3?b:a));arr[k+2]=145;arr[k+3]=255;
  }
  const detail=new T.DataTexture(arr,S,S);detail.wrapS=detail.wrapT=T.RepeatWrapping;detail.repeat.set(10,15);detail.generateMipmaps=true;detail.magFilter=T.LinearFilter;detail.minFilter=T.LinearMipmapLinearFilter;detail.needsUpdate=true;
  const bc=canvas(640,896),bx=bc.getContext('2d');bx.fillStyle='#808080';bx.fillRect(0,0,640,896);
  for(let y=0;y<896;y+=2){bx.fillStyle=y%4?'#9a9a9a':'#696969';bx.fillRect(0,y,640,1);}
  for(let x=0;x<640;x+=3){bx.fillStyle=x%6?'#7272729f':'#94949499';bx.fillRect(x,0,1,896);}
  bx.strokeStyle='#b3b3b3';bx.setLineDash([2,4]);for(const x of [34,45,609,617])threadline(bx,[[x,0],[x,896]],2);
  bx.setLineDash([]);for(const y of [765,778,839,845,881])threadline(bx,[[0,y],[640,y]],2.2);
  bx.textAlign='center';bx.textBaseline='middle';bx.font='italic 600 62px Georgia, serif';bx.fillStyle='#bcbcbc';bx.fillText('fejelude',323,317);
  const relief=new T.CanvasTexture(bc);relief.anisotropy=4;
  const m=new T.MeshPhysicalMaterial({map:tex,roughness:.88,roughnessMap:detail,bumpMap:relief,bumpScale:.00094,sheen:.44,sheenColor:new T.Color(mix(color,pal[city].motif,.40)),sheenRoughness:.90,specularIntensity:.25,side:T.DoubleSide});
  m.forceSinglePass=true;
  const lining=new T.Color(pal[city].lining);
  m.onBeforeCompile=shader=>{
    shader.uniforms.atlasLining={value:lining};
    shader.fragmentShader='uniform vec3 atlasLining;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(!gl_FrontFacing){ diffuseColor.rgb=mix(diffuseColor.rgb,atlasLining,.955); }');
  };
  m.customProgramCacheKey=()=> 'atlas-silk-cotton-v1';
  let wet=false;
  return {mat:m,setWeather(rain){if(rain===wet)return;wet=rain;m.roughness=rain?.77:.88;m.sheen=rain?.34:.44;m.color.setScalar(rain?.88:1);},
    setDye(base,trim){const next=print(T,city,look,base,trim);m.map=next;m.sheenColor.set(mix(base,pal[city].motif,.40));tex.dispose();tex=next;},dispose(){tex.dispose();detail.dispose();relief.dispose();m.dispose();}};
}
export function cutCloth(u,t,city,look){
  // A curved neckline and expanding godets take cues from the documented
  // semicircular East Asian travel cape, rather than a rectangular backboard.
  // Top edges wrap to the front of the neck before fanning over the shoulders.
  const s=u*2-1,abs=Math.abs(s),heritage=look==='heritage',street=look==='street',
    fan=1-Math.exp(-t*23),wrap=(2.12-.86*(1-Math.exp(-t*5.7))-.26*t)*s;
  const width=.103+.14*fan+(street?.070:.104)*t,depth=.098+.103*fan+.093*t;
  const fold=(.008+.027*t)*(1-Math.exp(-t*14))*Math.cos((u*3.43+.14+u*t*.19)*tau);
  const x=Math.sin(wrap)*(width+fold*.42),inset=city==='tokyo'?s:city==='seoul'?-s:.55*s;
  const length=heritage?1.03:street?.73:.91;
  const y=1.459-.031*abs**2-t*(length-.092*abs**2-.062*inset)+.015*Math.cos((u*3.17+.19)*tau)*t*t;
  const z=.011+(depth+fold)*Math.cos(wrap);
  return [x,y,z];
}
// Smooth curved collars, not cylinders with a printed band. Cowl zero at the
// throat; a short shoulder cape echoes old riding/travel mantelets.
function shell(T,rings,steps=52){
  const p=[],uv=[],ix=[];
  for(let j=0;j<rings.length;j++)for(let i=0;i<=steps;i++){
    const u=i/steps,a=tau*u,[y,w,d,depth,fold,slope]=rings[j];p.push(Math.sin(a)*w*(1+fold*Math.cos(a*12)),y+slope*Math.cos(a)-.011*Math.sin(a)*Math.cos(a),depth+d*Math.cos(a)*(1+fold*Math.cos(a*12)));
    uv.push(u,j/(rings.length-1));if(i<steps&&j<rings.length-1){const h=j*(steps+1)+i;ix.push(h,h+1,h+steps+1,h+1,h+steps+2,h+steps+1);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
function tube(T,points,radius,segments=20){const curve=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q)));return new T.TubeGeometry(curve,segments,radius,6,false);}
function clothPanel(T,rows,n=32){
  const p=[],uv=[],ind=[];for(let j=0;j<rows.length;j++){const [y,rx,rz,offset,amp]=rows[j];for(let i=0;i<=n;i++){
    const s=i/n,a=tau*s,f=amp*(.50*Math.cos(a*12+.25)+.35*Math.cos(a*7+.6)+.15*Math.cos(a*19)),h=(j===0?.008:0)*Math.cos(a*12+.2);
    p.push((rx+f)*Math.sin(a),y+h,(rz+f)*Math.cos(a)+offset);uv.push(s,j/(rows.length-1));if(i<n&&j<rows.length-1){const k=j*(n+1)+i;ind.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);}
  }}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();return g;
}
export function atelierDetails(T,{hip,chest,head,arms,legs,region,look,ink,coat,thread}){
  const mats=[],textures=[],skirtPanels=[],heritage=look==='heritage',street=look==='street';
  const yarn=(()=>{const S=96,a=new Uint8Array(S*S*4),random=rng(314);
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){const k=(y*S+x)*4;
      const weft=(x+2*(y>>1))%8<4,stitch=(x+y)%24===0,v=Math.round(226+(weft?6:-8)+(stitch?9:0)+random()*12);
      a[k]=v;a[k+1]=v;a[k+2]=v;a[k+3]=255;}
    const tex=new T.DataTexture(a,S,S);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(5,3);tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;textures.push(tex);return tex;})();
  const material=(color,rough=.85,metal=0)=>{const m=new T.MeshStandardMaterial({color,roughness:rough,metalness:metal,side:T.DoubleSide});mats.push(m);return m;};
  const p=pal[region],cloth=material(mix(coat,p.inset,.28)),leather=material('#54443d',.54),brass=material('#b4a083',.36,.58),dark=material(ink),trim=material(mix(thread,p.motif,.34),.61),ivory=material(mix('#d1c3ac',thread,.2),.82),boots=material('#3d3738',.50);
  function add(n,g,m,name){const o=new T.Mesh(g,m);o.name=name;o.castShadow=true;o.receiveShadow=true;n.add(o);return o;}
  // Short standing collar surrounds the neck; its warm inner roll is visible
  // from the normal chase camera. Regional choices change the silhouette.
  [cloth,dark,ivory].forEach(m=>{m.map=yarn;m.bumpMap=yarn;m.bumpScale=.00034;});
  // Region-specific jacquard is a genuine repeating textile pattern, not
  // a projected flat gradient. Muted relief retains the garment's dye.
  const pat=canvas(384,384),pc=pat.getContext('2d');pc.fillStyle='#d9d5cb';pc.fillRect(0,0,384,384);
  const ss=rng(1926);for(let y=0;y<384;y+=3){pc.fillStyle=y%2?'#b2a99730':'#ffffff30';pc.fillRect(0,y,384,1);}
  for(let x=0;x<384;x+=3){pc.fillStyle=x%2?'#a8a09335':'#ffffff25';pc.fillRect(x,0,1,384);}
  pc.strokeStyle=look==='heritage'?'#93887e55':'#a99e9050';pc.lineWidth=1.35;
  for(let y=-20;y<424;y+=32)for(let x=-40;x<424;x+=40){
    const u=x+((y>>5)&1)*20;
    if(region==='tokyo'){for(let k=0;k<3;k++){pc.beginPath();pc.arc(u,y,5+k*6,Math.PI,0);pc.stroke();}}
    else if(region==='shanghai'){
      threadline(pc,[[u,y],[u+10,y-8],[u+23,y-8],[u+29,y],[u+23,y+8],[u+10,y+8],[u+5,y]],1.25);
      threadline(pc,[[u+10,y-4],[u+17,y-4],[u+22,y],[u+17,y+4],[u+10,y+4]],.9);
    }else{threadline(pc,[[u,y],[u+9,y-12],[u+22,y-12],[u+31,y],[u+22,y+12],[u+9,y+12],[u,y]],1.1);
      threadline(pc,[[u+8,y],[u+15,y-6],[u+23,y],[u+15,y+6],[u+8,y]],1);}
  }
  for(let i=0;i<2700;i++){pc.fillStyle=ss()>.5?'#fff1d42a':'#655c4925';pc.fillRect(ss()*384,ss()*384,.8,1.2);}
  const woven=new T.CanvasTexture(pat);woven.wrapS=woven.wrapT=T.RepeatWrapping;woven.repeat.set(2,2);woven.colorSpace=T.SRGBColorSpace;woven.anisotropy=4;textures.push(woven);
  cloth.map=look==='heritage'?woven:yarn;cloth.bumpMap=yarn;cloth.bumpScale=.00044;
  const scarf=street?dark:cloth;
  add(chest,shell(T,[[.422,.107,.095,.007,.018,-.019],[.438,.119,.105,.005,.024,-.019],[.451,.116,.106,.003,.037,-.009],[.459,.119,.106,.003,.026,-.006],[.468,.109,.103,.005,.023,-.005],[.48,.106,.096,.006,.018,.004],[.486,.107,.095,.006,.033,.005],[.494,.099,.089,.008,.018,.008],[.508,.094,.082,.011,.014,.008],[.52,.084,.077,.01,.012,.007]]),scarf,'Folded standing scarf');
  add(chest,shell(T,[[.507,.094,.084,.010,.018,.008],[.514,.093,.083,.010,.012,.008],[.520,.085,.078,.010,.010,.006]]),street?cloth:ivory,'Rolled collar facing');
  // Riding half-skirt, wrapped open on one side, rather than a cone fused to trousers.
  const hem=heritage?(region==='seoul'?-.47:-.43):-.246;
  if(heritage||(look==='signature'&&region==='tokyo')){
    function panel(rows,mat,name){
      const g=clothPanel(T,rows,84),m=add(hip,g,mat,name),attr=g.attributes.position;
      attr.setUsage(T.DynamicDrawUsage);skirtPanels.push({g,attr,rest:attr.array.slice(),binding:name==='Narrow bias binding'});return m;
    }
    const rows=[[hem,.253,.181,.017,.014],[hem+.022,.254,.181,.017,.016],[hem+.045,.249,.181,.013,.014],
      [T.MathUtils.lerp(hem,.075,.30),heritage?.243:.211,heritage?.174:.153,.012,.016],[T.MathUtils.lerp(hem,.075,.54),heritage?.227:.187,heritage?.165:.145,.010,.012],
      [-.064,heritage?.203:.169,heritage?.153:.128,.006,.008],[-.032,heritage?.199:.166,heritage?.149:.127,.006,.006],[.075,.171,.127,.005,.004]]
      .sort((a,b)=>a[0]-b[0]);
    panel(rows,heritage?cloth:dark,'Gored traveling skirt with pressed pleats');
    panel([[hem+.014,.254,.184,.017,.015],[hem+.020,.255,.184,.017,.015]],trim,'Narrow bias binding');
  }
  // A thin stitched collar facing hugs the small neckline. It does not
  // create a second rigid shoulder shell above the naturally draped cape.
  if(heritage){
    add(chest,shell(T,[[.438,.106,.099,.009,.009,.010],[.451,.106,.101,.009,.006,.010],
      [.470,.093,.087,.010,.005,.008],[.487,.088,.083,.010,.006,.007]],54),dark,'Bound neckline facing');
  }
  const stone=material(region==='tokyo'?'#8b4b4f':region==='shanghai'?'#2d6e60':'#4b6889',.32,.12);
  for(const side of [-1,1]){
    const fitting=add(chest,new T.SphereGeometry(1,18,10),brass,'Hammered shoulder clasp');fitting.position.set(side*.108,.425,-.098);fitting.scale.set(.018,.025,.008);fitting.rotation.y=side*.32;
    const jewel=add(chest,new T.SphereGeometry(1,13,8),stone,'Inset enamel medallion');jewel.position.set(side*.108,.426,-.105);jewel.scale.set(.009,.015,.004);jewel.rotation.y=side*.32;
  }
  const cord=[[-.107,.424,-.103],[-.075,.385,-.128],[-.028,.367,-.144],[.029,.370,-.145],[.084,.390,-.125],[.107,.425,-.103]];
  add(chest,tube(T,cord,.0037),brass,'Mantle retaining chain');
  const cords=new T.Group();chest.add(cords);
  if(!street){
    const a=region==='shanghai'?-1:1;
    const tie=add(cords,tube(T,[[a*.14,.421,-.091],[a*.155,.373,-.120],[a*.128,.333,-.136],[a*.139,.286,-.144],[a*.158,.25,-.129]],.005),region==='tokyo'?leather:trim,'Knot and silk tassel');
    for(let i=-1;i<=1;i++)add(tie,tube(T,[[a*.158,.25,-.129],[a*.158+i*.004,.237,-.129],[a*.160+i*.006,.207,-.133]],.0028,6),trim,'Tassel thread');
  }
  // The silk hair tie is visible in the normal chase view; a small enamel
  // hairpin and its bound textile loops interrupt the glossy groom silhouette.
  if(region==='tokyo'&&look==='signature'){
    const knotMat=material('#873e42',.67),knot=add(head,new T.SphereGeometry(1,15,10),knotMat,'Silk ponytail knot');
    knot.position.set(-.010,.185,.113);knot.scale.set(.025,.018,.026);
    for(const side of [-1,1]){
      const loop=add(head,new T.TorusGeometry(.020,.0055,7,20),knotMat,'Folded ribbon loop');
      loop.position.set(side*.028-.008,.185,.124);loop.rotation.set(.5,side*.35,side*.47);loop.scale.set(1,.70,1);
      const tip=add(head,tube(T,[[side*.009-.008,.181,.120],[side*.027-.008,.160,.136],[side*.027-.008,.136,.145]],.0065),knotMat,'Silk ribbon tail');
    }
    add(head,tube(T,[[-.048,.192,.128],[-.009,.184,.13],[.035,.180,.131]],.0028),brass,'Brass hair slip');
  }
  if(!street){
    const earring=add(head,new T.TorusGeometry(.0084,.00165,8,24),brass,'Fine metal ear hoop');
    earring.position.set(region==='shanghai'?-.095:.095,.073,.003);earring.rotation.y=Math.PI*.43;
    if(region==='shanghai'&&look==='signature'){
      for(let i=0;i<2;i++){
        const pin=add(head,tube(T,[[.095,.132,.025+i*.009],[.115,.145,.052+i*.01],[.106,.154,.091+i*.006]],.0028,12),brass,'Engraved hair clip');
        pin.castShadow=false;
      }
    }else if(region==='seoul'&&look==='signature'){
      const band=add(head,new T.SphereGeometry(1,18,10),stone,'Silk hair barrette');band.position.set(-.069,.099,.117);band.scale.set(.024,.009,.007);band.rotation.z=.20;
    }
  }
  if(heritage){
    // A cut-and-sewn overgown conceals modern closures: cross collar and long
    // waist tie distinguish the scholar, retainer and traveler silhouettes.
    add(chest,shell(T,[[-.117,.227,.193,.015,.036,0],[-.09,.221,.192,.01,.031,0],[.018,.217,.183,.013,.022,0],[.111,.214,.181,.008,.015,0],[.20,.211,.182,.01,.014,0],[.305,.211,.178,.008,.018,-.003],[.383,.223,.146,.008,.012,.008],[.419,.207,.132,.006,.013,.012],[.444,.131,.117,.005,.010,0],[.491,.097,.093,.008,.012,.004]]),cloth,'Cross-front outer robe');
    const left=region==='seoul'?-1:1;
    const ribbon=(pts,width,mat,name)=>{
      const v=[],ix=[];for(let j=0;j<pts.length;j++){const [x,y,z]=pts[j];v.push(x-width/2,y,z,x+width/2,y,z+.0008);
        if(j){const a=(j-1)*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();add(chest,g,mat,name);
    };
    ribbon([[-.057*left,.486,-.085],[-.043*left,.432,-.127],[-.015*left,.392,-.153],[.030*left,.343,-.168],[.068*left,.296,-.171],[.110*left,.239,-.160],[.144*left,.190,-.145]],.047,ivory,'Overlapping collar');
    add(chest,shell(T,[[.014,.218,.181,.009,.006,0],[.027,.219,.184,.009,.006,0],[.085,.219,.184,.009,.006,0],[.099,.217,.181,.009,.006,0]]),dark,'Wrapped woven sash');
    ribbon([[.112*left,.086,-.15],[.132*left,.025,-.149],[.127*left,-.045,-.164],[.152*left,-.13,-.156]],.043,trim,'Woven sash tail');
  }
  if(street){
    // Cut-and-sewn gusseted field satchel, with soft corner radii and a
    // separate flap, piping and clasp. It remains forward of the hip.
    const side=region==='shanghai'?-1:1;
    function rounded(w,h,d,r){
      const g=new T.BoxGeometry(w,h,d,6,6,4),p=g.attributes.position,n=g.attributes.normal,v=new T.Vector3();
      for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=T.MathUtils.clamp(x,-w/2+r,w/2-r),b=T.MathUtils.clamp(y,-h/2+r,h/2-r),c=T.MathUtils.clamp(z,-d/2+r,d/2-r);
        v.set(x-a,y-b,z-c).normalize();p.setXYZ(i,a+r*v.x,b+r*v.y,c+r*v.z);n.setXYZ(i,v.x,v.y,v.z);}
      return g;
    }
    const satchel=new T.Group();hip.add(satchel);satchel.position.set(.154*side,.081,-.175);satchel.rotation.z=-side*.14;satchel.rotation.y=-side*.24;
    add(satchel,rounded(.169,.168,.090,.022),leather,'Gusseted leather and textile satchel');
    const flap=add(satchel,rounded(.160,.111,.027,.014),cloth,'Folded courier flap');flap.position.set(0,.036,-.052);
    add(satchel,tube(T,[[-.073,.029,-.067],[-.073,-.052,-.047],[-.066,-.077,-.037],[.066,-.077,-.037],[.073,-.052,-.047],[.073,.029,-.067]],.0028,22),dark,'Bound satchel piping');
    add(satchel,tube(T,[[-.066,-.016,-.068],[.0,-.025,-.068],[.066,-.016,-.068]],.0029,12),trim,'Double-stitched flap edge');
    const clasp=add(satchel,rounded(.034,.024,.009,.003),brass,'Satchel tab clasp');clasp.position.set(0,-.018,-.070);
    const tab=add(satchel,rounded(.020,.038,.007,.0025),leather,'Leather closure tab');tab.position.set(0,.008,-.071);
    add(chest,tube(T,[[-.135*side,.421,-.06],[-.093*side,.343,-.133],[.018*side,.222,-.180],[.106*side,.110,-.162],[.151*side,.015,-.126]],.013),leather,'Broad cross-body strap');
    add(chest,tube(T,[[.074*side,.145,-.172],[.097*side,.167,-.171],[.119*side,.138,-.163],[.096*side,.116,-.168],[.074*side,.145,-.172]],.003),brass,'Strap buckle');
  }
  if(heritage&&region==='seoul'){
    const hat=add(head,shell(T,[[.221,.193,.182,.015,0,.005],[.229,.192,.18,.015,0,.007],[.237,.084,.078,.015,0,.007],[.308,.075,.071,.013,0,.006],[.312,.066,.064,.013,0,.003]]),dark,'Gat-inspired woven brim');hat.scale.setScalar(1.04);
    for(const side of [-1,1]){
      const tie=add(head,tube(T,[[side*.132,.230,.016],[side*.094,.163,-.003],[side*.082,.085,-.029],[side*.051,.025,-.068]],.0017,14),dark,'Gat securing cord');tie.castShadow=false;
    }
  }else if(street){
    if(region==='seoul'){
      add(head,shell(T,[[.150,.129,.144,.004,.004,.008],[.175,.131,.145,.004,.004,.009],[.205,.126,.140,.004,.008,.005],[.236,.114,.125,.006,.010,.004],[.264,.093,.100,.006,.012,.004],[.282,.061,.067,.006,.011,.002],[.294,.020,.022,.006,.008,.001],[.296,.001,.001,.006,0,0]]),dark,'Rib-knit watch cap');
      add(head,shell(T,[[.146,.129,.144,.004,.005,.009],[.151,.132,.146,.004,.005,.009],[.171,.133,.147,.004,.006,.009],[.174,.131,.146,.004,.005,.009]]),cloth,'Turned wool cap band');
    }
    else{add(head,shell(T,[[.155,.127,.142,.004,.004,.008],[.182,.129,.143,.005,.006,.012],[.222,.117,.130,.003,0,.007],[.249,.100,.110,.003,.005,.005],[.272,.074,.084,.003,.005,.004],[.285,.037,.046,.003,0,.002],[.288,.001,.001,.003,0,0]]),dark,'Field cap');const brim=add(head,new T.SphereGeometry(1,24,9),dark,'Soft cap peak');brim.position.set(.005,.182,-.089);brim.scale.set(.085,.008,.063);brim.rotation.x=-.075;}
  }
  const legPos=new Float32Array(18),temp=new T.Vector3();
  function dressSkirt(t,walk,cycle,run){
    if(!skirtPanels.length)return;
    for(let k=0;k<legs.length;k++){
      const leg=legs[k],j=k*9;
      hip.worldToLocal(leg.thigh.getWorldPosition(temp)).toArray(legPos,j);
      hip.worldToLocal(leg.shin.getWorldPosition(temp)).toArray(legPos,j+3);
      hip.worldToLocal(leg.shoe.getWorldPosition(temp)).toArray(legPos,j+6);
    }
    for(const o of skirtPanels){const {rest,attr,g}=o,a=attr.array;
      for(let j=0;j<a.length;j+=3){let x=rest[j],y=rest[j+1],z=rest[j+2];
        const w=T.MathUtils.smoothstep(-y,.012,.077),theta=Math.atan2(x,z-.014),rx=Math.sin(theta),rz=Math.cos(theta);
        // Maintain a continuous outward drape. If a leg lies inside the
        // original skirt, find the far intersection of its section with the
        // radial panel ray. Pushing toward the nearest leg surface instead
        // would push some vertices inward and expose the trousers.
        let radial=Math.hypot(x,z-.014)+.008*w*walk*Math.sin(theta*4+t*6.2);
        for(let side=0;side<2;side++)for(let k=0;k<2;k++){
          const ia=side*9+k*3,ib=ia+3,ay=legPos[ia+1],by=legPos[ib+1];
          if(y<Math.min(ay,by)-.035||y>Math.max(ay,by)+.035)continue;
          const u=T.MathUtils.clamp((y-ay)/(by-ay||.0001),0,1);
          const px=legPos[ia]+(legPos[ib]-legPos[ia])*u,pz=legPos[ia+2]+(legPos[ib+2]-legPos[ia+2])*u-.014;
          const rad=k===0?.118:.095,along=px*rx+pz*rz,perp2=Math.max(0,px*px+pz*pz-along*along);
          if(perp2<rad*rad){const far=along+Math.sqrt(rad*rad-perp2)+.013;
            radial=Math.max(radial,T.MathUtils.lerp(radial,far,w));}
        }
        if(o.binding)radial+=.004; x=rx*radial;z=.014+rz*radial;
        a[j]=x;a[j+1]=y;a[j+2]=z;
      }attr.needsUpdate=true;g.computeVertexNormals();
    }
  }
  return {update(t,walk,cycle,turn,run=0){cords.rotation.z=.019*walk*cycle+.012*Math.sin(t*2.0)+Math.max(-.05,Math.min(.05,turn*.010));dressSkirt(t,walk,cycle,run);},dispose(){for(const t of textures)t.dispose();for(const m of mats)m.dispose();}};
}
