import {test} from 'node:test';
import {gearTrain,handAngles,moonPhase} from '../js/feje-tourbillon-dial.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ASPECTS,manilaParts,movementSeconds} from '../js/feje-tourbillon.mjs';
import {MOVEMENT as m,TAU,movementAt,meshRatio,pitchRadius,RELEASE,SATELLITES} from '../js/feje-tourbillon-mechanism.mjs';
import {astrolabeTime,SKY_PERIOD,mountAstrolabe} from '../js/feje-tourbillon-astrolabe.mjs';
import {celestialPhase,skyCoordinate,chartCoordinates,CHARTS} from '../js/feje-tourbillon-celestial.mjs';
import {watchPixelRatio} from '../js/feje-tourbillon-quality.mjs';
import * as T from '../js/vendor/three-r160.1.mjs';
import {overviewFraming} from '../js/feje-tourbillon-renderer.mjs';
import {buildWatch} from '../js/feje-tourbillon-model.mjs';
import {JEWEL_LAYOUT,ringSites,moonPositions,brilliantPositions,baguettePositions,facetGeometry} from '../js/feje-tourbillon-joaillerie.mjs';
import {TIME_TRAIN,meshPhase,radialTrain,timingTooth} from '../js/feje-tourbillon-transmission.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} != ${expected}`);

test('Manila clock is independent of the visitor timezone and simulation',()=>{
 const parts=manilaParts(new Date('2026-11-23T13:12:34.500Z'));
 assert.deepEqual(parts,{hour:21,minute:12,second:34,millisecond:500});
 close(movementSeconds(parts),9*3600+12*60+34.5);
 close(movementSeconds({...parts,millisecond:0}),9*3600+12*60+34);
 const midnight=manilaParts(new Date('2026-11-22T16:00:00Z'));
 assert.equal(midnight.hour,0);assert.equal(movementSeconds(midnight),0);
});

test('the JCAM10-inspired axes complete their documented periods and maintain local gear ratios',()=>{
 const start=movementAt(0);
 for(const [axis,period,direction] of [['cage',60,1],['yoke',300,-1],['carrier',1200,1],
   ['earth',60,1],['earthTilt',60,-1],['moon',60,-1],['moonTilt',60,1]]){
  close(movementAt(period)[axis]-start[axis],direction*TAU);
 }
 close(movementAt(60).escape,TAU*12);
 for(const seconds of [.043,.191,.41,10.410,62.67,183.29,530.20,1199.99]){
  const s=movementAt(seconds);
  close(s.escape*m.escapePinion,s.cage*m.fixedFourth);
  close(s.third,meshRatio(s.cage,m.cagePinion,m.thirdWheel));
  close(s.barrel,meshRatio(s.third,m.thirdPinion,m.barrel));
  close(s.yoke,meshRatio(s.cage,m.yokePinion,m.yokeWheel));
  close(s.carrier,meshRatio(s.yoke,m.carrierPinion,m.carrierWheel));
  close(s.carrier+s.dial,0);
 }
 close(pitchRadius(36,.025)+pitchRadius(12,.025),.6);
 close(pitchRadius(48,.025)+pitchRadius(16,.025),.8);
});

test('the lever unlocks before impulse and drop, then reverses smoothly at the next bank',()=>{
 const at=(beat,fraction)=>movementAt((beat+fraction)/m.beatsPerSecond);
 assert.equal(at(0,RELEASE.unlock).escape,0);
 assert.ok(at(0,RELEASE.impulse).escape>0);
 assert.ok(at(0,RELEASE.impulse).escape<at(0,RELEASE.drop).escape);
 assert.ok(at(0,RELEASE.impulse).fork>at(0,RELEASE.unlock).fork);
 close(at(0,.8).escape,TAU/(2*m.escapeTeeth));
 close(at(0,.99999).escape,at(1,0).escape);
 close(at(0,.99999).fork,at(1,0).fork);
 close(at(1,.8).escape,2*at(0,.8).escape);
 close(at(1,.8).fork,-at(0,.8).fork);
 assert.ok(at(0,.5).balance>1&&at(1,.5).balance<-1);
});

test('the escapement drives the hands through the carrier, bevel and motion works',()=>{
 const start=movementAt(0).time;
 for(const [hand,period] of [['second',60],['minute',3600],['hour',43200]]){
  close(movementAt(period).time[hand]-start[hand],-TAU);
 }
 for(let seconds=0;seconds<43800;seconds+=9.173){
  const state=movementAt(seconds),time=state.time;
  close(time.central[2],state.cage);
  close(time.feed[2],state.cage*38/40);
  close(time.swivel[2]+state.carrier,0);
  close(time.second,-(time.feed[2]-time.swivel[2]));
  close(time.minute,time.second/60);
  close(time.hour,time.minute/12);
  const idealSecond=-TAU*seconds/60;
  assert.ok(Math.abs(time.second-idealSecond)<TAU/(60*m.beatsPerSecond),
   'the analog seconds indication must stay within one beat of Manila time');
 }
});

test('the regulated display holds while locked and repeats its geometry at Manila midnight and noon',()=>{
 const state=movementAt(0),held=movementAt(RELEASE.unlock/m.beatsPerSecond);
 assert.deepEqual(held.time,state.time);
 const unlocked=movementAt(RELEASE.impulse/m.beatsPerSecond);
 assert.ok(unlocked.time.second<state.time.second);
 const next=movementAt(43200);
 for(const [key,start] of Object.entries(state.time)){
  const end=[next.time[key]].flat();
  for(const [i,angle] of [start].flat().entries()){
   const shift=end[i]-angle;
   close(shift/TAU,Math.round(shift/TAU));
  }
 }
 const west=manilaParts(new Date('2026-11-22T15:59:59.999Z'));
 const east=manilaParts(new Date('2026-11-22T16:00:00.001Z'));
 for(const key of ['second','minute','hour']){
  const a=movementAt(movementSeconds(west)).time[key],b=movementAt(movementSeconds(east)).time[key];
  assert.ok(Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<.0002);
 }
});

test('new gear centres and indexed pitch flanks engage on the correct tooth gaps',()=>{
 const {pickup,transfer,orientation,seconds,hours,bevel}=TIME_TRAIN;
 const origin=[0,0],polarPosition=([x,,z])=>[x,z];
 for(const [start,end,spec] of [[polarPosition(SATELLITES.regulator),origin,pickup],
  [origin,polarPosition(SATELLITES.dial),transfer],[origin,polarPosition(SATELLITES.dial),orientation],
  [seconds.countershaft,origin,{teeth:seconds.last}]]){
  const {module,points,direction}=radialTrain(start,end,spec.teeth);
  let phase=.387;
  for(let i=0;i<2;i++){
   const [a,b]=spec.teeth.slice(i,i+2),[x,z]=points[i],[u,v]=points[i+1];
   close(Math.hypot(u-x,v-z),pitchRadius(a,module)+pitchRadius(b,module));
   const driven=meshPhase(direction,phase,a,b);
   for(const angle of [.178,1.406,20.07]){
    const joint=(direction-phase-angle)*a+(direction+Math.PI-driven-meshRatio(angle,a,b))*b;
    close(Math.cos(joint),-1);
   }
   phase=driven;
  }
 }
 const h=Math.hypot(...hours.intermediate);
 for(const [a,b] of [hours.first,hours.second])close(pitchRadius(a,2*h/(a+b))+pitchRadius(b,2*h/(a+b)),h);
 const radius=bevel.distance*Math.tan(bevel.tilt/2);
 close(2*radius*Math.cos(bevel.tilt/2),2*bevel.distance*Math.sin(bevel.tilt/2));
 for(const count of [10,12,18,20,24,36,38,40,60]){
  const module=.008,pitch=pitchRadius(count,module),tooth=timingTooth(count,pitch);
  assert.ok(tooth.every(([fraction,r],i)=>Number.isFinite(r)&&(i===0||fraction>tooth[i-1][0])));
  close(tooth[2][1],pitch);
  assert.ok(2*pitch-tooth[0][1]-tooth[3][1]>module*.29,'root clearance at the opposing tip');
 }
});

test('nominal spur profiles clear one another through a complete tooth engagement',()=>{
 const {pickup,transfer,orientation,seconds,hours}=TIME_TRAIN;
 const pairs=[seconds.first,seconds.second,hours.first,hours.second];
 for(const teeth of [pickup.teeth,transfer.teeth,orientation.teeth,seconds.last]){
  pairs.push(teeth.slice(0,2),teeth.slice(1));
 }
 const cross=([a,b],[c,d],[x,y])=>(c-a)*(y-b)-(d-b)*(x-a);
 const intersects=([a,b],[c,d])=>cross(a,b,c)*cross(a,b,d)<-1e-10&&cross(c,d,a)*cross(c,d,b)<-1e-10;
 function nearbyEdges(teeth,x,phase,contact){
  const tooth=timingTooth(teeth,teeth/2),points=[];
  for(let i=0;i<teeth;i++)for(const [fraction,radius] of tooth){
   const angle=(i+fraction)*TAU/teeth+phase;
   points.push([x+Math.cos(angle)*radius,Math.sin(angle)*radius]);
  }
  return points.map((point,i)=>[point,points[(i+1)%points.length]])
   .filter(([a,b])=>Math.abs(a[0]-contact)<1.8||Math.abs(b[0]-contact)<1.8);
 }
 for(const [a,b] of pairs){
  const indexed=meshPhase(0,0,a,b);
  for(let i=0;i<36;i++){
   const angle=i*TAU/(a*36);
   const first=nearbyEdges(a,0,angle,a/2);
   const second=nearbyEdges(b,(a+b)/2,indexed+meshRatio(angle,a,b),a/2);
   assert.ok(!first.some(edge=>second.some(other=>intersects(edge,other))),
    a+' : '+b+' nominal outlines cross at engagement step '+i);
  }
 }
});

test('wearable geometry has valid indices and tracks the nested movement throughout the carrier orbit',()=>{
 const noop=()=>{};
 const ctx={fillRect:noop,fillText:noop,beginPath:noop,moveTo:noop,lineTo:noop,closePath:noop,fill:noop,stroke:noop,
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})};
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const scene=new T.Scene(),watch=buildWatch(scene);
  const expected=['Crowned calfskin tongue','Four-arm orbital carrier','Five-minute transverse yoke',
   'Breathing rectangular steel hairspring','Brilliant-cut faceted moon','Caseback medallion'];
  for(const name of expected)assert.ok(scene.getObjectByName(name),name+' must be actual geometry or a rigid group');
  assert.equal(watch.axle.parent.parent,watch.carrier);
  assert.equal(watch.movement.cage.parent.parent,watch.axle);
  assert.equal(watch.swivel.parent,watch.carrier);
  const face=scene.getObjectByName('Raised Roman numeral time dial');
  const sun=scene.getObjectByName('Fixed orientation sun rotating hub');
  assert.ok(sun);
  assert.equal(sun.parent.parent,watch.root);
  for(const key of ['second','minute','hour'])assert.equal(watch.hands[key].parent,watch.works.shafts[key]);
  const moving=[];
  watch.carrier.traverse(object=>{if(object.isMesh&&!object.isInstancedMesh)moving.push(object);});
  const vertex=new T.Vector3();
  let smallestGap=Infinity;
  for(let seconds=0;seconds<=1200;seconds+=17.57){
   const s=movementAt(seconds);
   watch.update(s);scene.updateMatrixWorld(true);
   close(watch.axle.rotation.x,s.yoke);
   close(watch.movement.cage.rotation.y,s.cage);
   close(watch.swivel.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion()),0);
   for(const key of ['second','minute','hour']){
    const hand=watch.hands[key],origin=face.getWorldPosition(new T.Vector3());
    close(hand.getWorldPosition(new T.Vector3()).distanceTo(origin),hand.position.y);
    close(hand.parent.rotation.y+hand.rotation.y,s.time[key]);
   }
   for(const [name,key] of [['earth satellite','earth'],['moon satellite','moon']]){
    const centre=scene.getObjectByName(name).getWorldPosition(new T.Vector3());
    close(Math.hypot(centre.x,centre.z),Math.hypot(SATELLITES[key][0],SATELLITES[key][2]));
   }
   for(const object of moving){
    const positions=object.geometry.getAttribute('position');
    const stride=Math.max(1,Math.floor(positions.count/160));
    for(let i=0;i<positions.count;i+=stride){
     vertex.fromBufferAttribute(positions,i).applyMatrix4(object.matrixWorld);
     const radius=Math.hypot(vertex.x,vertex.z);
     assert.ok(radius<2.44,object.name+' crossed the sidewall envelope');
     const ceiling=.705+1.89*Math.sqrt(1-(radius/2.453)**2);
     smallestGap=Math.min(smallestGap,ceiling-vertex.y);
    }
   }
  }
  assert.ok(smallestGap>.20,'carrier approached the sapphire dome too closely');
  const spring=scene.getObjectByName('Breathing rectangular steel hairspring').geometry.attributes.position;
  const endpoint=()=>Array.from(spring.array.slice(-12));
  const a=endpoint();watch.update(movementAt(43.17));
  assert.deepEqual(endpoint(),a,'spring stud should stay fixed');
  scene.traverse(mesh=>{
   if(!mesh.geometry)return;
   const p=mesh.geometry.getAttribute('position');
   assert.ok(p&&p.array.every(Number.isFinite),mesh.name);
   assert.ok(!mesh.geometry.index||mesh.geometry.index.array.every(value=>value<p.count),mesh.name);
  });
 }finally{globalThis.document=previous;}
});

test('overview framing leaves room for the strap tips in all four frames',()=>{
 for(const aspect of [4/3,16/9,3/4,1]){
  const view=overviewFraming(aspect),e=view.elevation,a=view.azimuth,d=view.distance;
  const f=2*Math.atan(Math.tan(38*Math.PI/360)/Math.min(aspect,1))*180/Math.PI;
  const camera=new T.PerspectiveCamera(f,aspect,.1,82);
  const target=new T.Vector3(...view.target);
  camera.position.copy(target).add(new T.Vector3(d*Math.cos(e)*Math.sin(a),d*Math.sin(e),d*Math.cos(e)*Math.cos(a)));
  camera.lookAt(target);camera.updateMatrixWorld();
  for(const position of [[0,2.59,0],[0,-1.15,5.70],[0,-1.15,-5.70],[-.57,-1.22,5.12],[.57,-1.22,-5.12]]){
   const {x,y}=new T.Vector3(...position).project(camera);
   assert.ok(Math.abs(x)<.97&&Math.abs(y)<.97,JSON.stringify({aspect,position,x,y}));
  }
 }
});

test('the original home placement and four ratios are preserved',()=>{
 assert.deepEqual(ASPECTS,{normal:'4 / 3',landscape:'16 / 9',portrait:'3 / 4',square:'1 / 1'});
 const html=read('index.html'),css=read('css/feje-tourbillon.css');
 assert.ok(html.indexOf('id="interactives-entry"')<html.indexOf('id="tourbillon"'));
 assert.ok(html.indexOf('id="tourbillon"')<html.indexOf('id="sofra-project"'));
 const viewer=read('tourbillon.html');
 for(const id of Object.keys(ASPECTS))assert.ok(viewer.includes('data-ft-ratio="'+id+'"'));
 for(const id of ['landscape','portrait','square'])assert.ok(css.includes('data-aspect='+id));
 assert.match(html,/ΔΑΙΔΑΛΟΣ/);
});

test('the watch uses live WebGL geometry and keeps a static compatibility poster',()=>{
 const html=read('tourbillon.html'),app=read('js/feje-tourbillon.mjs'),renderer=read('js/feje-tourbillon-renderer.mjs');
 assert.match(html,/<img class="ft-watch-poster"[^>]*daedalus-cinematic-poster\.webp/);
 assert.match(html,/<canvas class="ft-model"[^>]*hidden/);
 assert.match(app,/import\('\.\/feje-tourbillon-renderer\.mjs'\)/);
 assert.match(app,/webglcontextlost/);assert.match(app,/webglcontextrestored/);
 assert.match(renderer,/new T\.PerspectiveCamera/);
 assert.match(renderer,/watch\.update\(movementAt\(seconds\)\)/);
 assert.doesNotMatch(renderer,/motion-[1-3]\.webp|drawImage\(/);
});

test('the 20-second sky and the Manila astrolabe track independent timelines',()=>{
 assert.equal(SKY_PERIOD,20);
 assert.deepEqual(celestialPhase(3.25),celestialPhase(23.25));
 assert.deepEqual(celestialPhase(0),celestialPhase(20));
 assert.equal(celestialPhase(10).breath,0);
 const morning=astrolabeTime(manilaParts(new Date('2026-11-23T22:30:00Z')));
 const evening=astrolabeTime(manilaParts(new Date('2026-11-24T10:30:00Z')));
 assert.ok(morning.day);
 assert.equal(evening.day,false);
 close(morning.hourPhase,6.5/24);
 close(evening.hourPhase,18.5/24);
 close(morning.minutePhase,.5);
});

test('each constellation preserves the angular separation of its catalogue stars',()=>{
 assert.deepEqual(CHARTS.map(chart=>chart.name),['Orion','Cassiopeia','Cygnus']);
 for(const chart of CHARTS){
  const original=chart.stars.map(([ra,dec])=>new T.Vector3(...skyCoordinate(ra,dec)));
  const placed=chartCoordinates(chart).map(p=>new T.Vector3(...p));
  for(const [a,b] of chart.lines){
   assert.ok(a!==b&&original[a]&&original[b]);
   close(original[a].dot(original[b]),placed[a].dot(placed[b]));
  }
 }
});

test('nebula sampling, constellation edges and star cores use independent live geometry',()=>{
 const sky=read('js/feje-tourbillon-celestial.mjs');
 assert.match(sky,/uniform sampler2D noiseAtlas/);
 assert.match(sky,/float (?:lace|veins)=/);
 assert.match(sky,/float fine=sampleNoise/);
 assert.match(sky,/new T\.LineSegments\(chartGeo/);
 assert.match(sky,/gl_PointSize=.*pixelRatio/);
 assert.match(sky,/gl_PointCoord/);
 assert.match(sky,/skyGroup\.rotation\.y=/);
 assert.doesNotMatch(sky,/putImageData|shadowBlur|drawImage/);
});

test('the maker mark uses curved clockwork',()=>{
 const html=read('index.html'),css=read('css/feje-tourbillon.css');
 const kickerStart=html.indexOf('<p class="ft-kicker">',html.indexOf('id="tourbillon"'));
 assert.ok(kickerStart>0,'Daedalus maker label is present');
 const head=html.slice(kickerStart,html.indexOf('</p>',kickerStart)+4);
 assert.match(head,/class="ft-maker-seal" aria-hidden="true"/);
 assert.match(head,/<ellipse/);
 assert.match(head,/class="ft-maker-seal-jewel"/);
 assert.match(head,/ΔΑΙΔΑΛΟΣ/);
 assert.doesNotMatch(head,/<span aria-hidden="true">Δ<\/span>/);
 assert.match(css,/\.ft-maker-seal-art\{[^}]*image-rendering:auto/);
 assert.match(css,/pointer-events:none;user-select:none/);
 assert.match(css,/@keyframes ft-maker-wheel/);
 assert.match(css,/@media\(prefers-reduced-motion:no-preference\)/);
});

test('the observatory is pillar-free while its real watch and cosmic platform survive',()=>{
 const sky=read('js/feje-tourbillon-celestial.mjs');
 const renderer=read('js/feje-tourbillon-renderer.mjs');
 assert.doesNotMatch(sky,/makePillar\(|function architecture\(|distanceTrim|Open celestial arch|Arch second ring|Stepped Ionian base and capital/);
 assert.match(sky,/function meridian\(scene\)/);
 assert.match(sky,/Procedural nebula filament dome/);
 assert.match(sky,/const stars=starLayers\(skyGroup\)/);
 assert.match(renderer,/watch\.update\(movementAt\(seconds\)\)/);
});

test('premium Daedalus card stays local, accessible and pauses its ambient animation',()=>{
 const html=read('index.html'),css=read('css/feje-tourbillon.css'),app=read('js/feje-tourbillon-showcase.mjs');
 const card=html.slice(html.indexOf('id="tourbillon"'),html.indexOf('id="tourbillon"')+5200);
 assert.match(html,/family=Cormorant\+Garamond/);
 assert.match(html,/family=Cinzel/);
 assert.match(card,/class="ft-card-cosmos" aria-hidden="true"/);
 assert.match(card,/class="ft-title-name">Fejelude's Tourbillon\.<\/span>/);
 assert.match(card,/class="ft-title-echo" aria-hidden="true"/);
 assert.match(css,/font:400 clamp[^;]*Pinyon Signature[^;]*Cormorant Garamond/);
 assert.match(css,/\.feje-world-home \.ft-kicker\{[\s\S]*?Cinzel/);
 assert.match(css,/@keyframes ft-atelier-zodiac-signal/);
 assert.match(css,/@keyframes ft-atelier-aura/);
 assert.match(css,/@keyframes ft-atelier-streak/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/#tourbillon\[data-ft-card-motion\]/);
 assert.match(app,/root\.toggleAttribute\('data-ft-card-motion',active\)/);
 assert.match(read('js/feje-tourbillon-time.mjs'),/timeZone:'Asia\/Manila'/);
});

test('the Tourbillon starts at the former high fidelity on desktop and mobile, with hardware limits',()=>{
 const phone={dpr:3,mobile:true,width:390,height:520};
 assert.equal(watchPixelRatio(phone),2.25);
 assert.equal(watchPixelRatio({dpr:1,width:800,height:600}),2);
 const giant={dpr:4,width:4000,height:3000,maxRenderSize:8192};
 const ratio=watchPixelRatio(giant);
 assert.ok(ratio**2*giant.width*giant.height<=3400000+1);
 assert.equal(watchPixelRatio({...giant,maxRenderSize:1024}),1024/giant.width);
});

test('graphics presets and persisted selection have been removed from the watch',()=>{
 const html=read('tourbillon.html'),app=read('js/feje-tourbillon.mjs'),render=read('js/feje-tourbillon-renderer.mjs'),sky=read('js/feje-tourbillon-celestial.mjs'),css=read('css/feje-tourbillon.css');
 assert.doesNotMatch(html,/data-ft-quality|Graphics presets|data-ft-case/);
 assert.doesNotMatch(css,/ft-quality/);
 assert.doesNotMatch(app,/quality\.v1|setQuality|caseVisible/);
 assert.doesNotMatch(render,/setQuality|setCase/);
 assert.match(render,/Math\.min\(ceiling,watchPixelRatio\(params\(\)\),preview\?1\.35:Infinity\)\*scale/);
 assert.match(render,/const ceiling=software\?.*:Infinity/);
 assert.match(sky,/economy:\{value:0\}/);
 assert.match(render,/observatory\.setPixelRatio/);
});

test('jewelry cuts have outward finite facets and the moon retains its radius',()=>{
 for(const positions of [moonPositions(),brilliantPositions(),baguettePositions()]){
  assert.equal(positions.length%9,0);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3();
  for(let i=0;i<positions.length;i+=9){
   a.fromArray(positions,i);b.fromArray(positions,i+3);c.fromArray(positions,i+6);
   n.crossVectors(b.clone().sub(a),c.clone().sub(a));
   assert.ok(n.lengthSq()>1e-12,'nondegenerate facet');
   assert.ok(n.dot(a.clone().add(b).add(c))>0,'outward winding');
  }
  const g=facetGeometry(positions);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));g.dispose();
 }
 const moon=moonPositions();
 assert.equal(moon.length/9,284);
 for(let i=0;i<moon.length;i+=3)assert.ok(Math.hypot(...moon.slice(i,i+3))<=.405+1e-12);
});
test('gemstone layouts respect glazing and fixed ring bounds',()=>{
 const {bezel,chapter,dial}=JEWEL_LAYOUT;
 assert.ok(bezel.radius-1.12*bezel.stone>2.493);
 assert.ok(bezel.radius+1.12*bezel.stone<2.62);
 assert.ok(chapter.radius+1.10*chapter.stone<2.405);
 assert.ok(chapter.radius-1.10*chapter.stone>2.305);
 assert.ok(dial.radius+1.12*dial.stone<.674);
 for(const config of [bezel,chapter,dial]){
  const sites=ringSites(config);
  for(let i=0;i<sites.length;i++){
   const a=sites[i],b=sites[(i+1)%sites.length];
   assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>2.65*config.stone);
  }
 }
});

test('preview and inspection share one live watch, with four camera presets',()=>{
 const html=read('tourbillon.html'),app=read('js/feje-tourbillon.mjs'),renderer=read('js/feje-tourbillon-renderer.mjs');
 assert.doesNotMatch(html,/data-ft-video|daedalus-preview\.mp4|data-ft-pause/);
 assert.equal((html.match(/class="ft-model"/g)||[]).length,1);
 for(const key of ['portrait','globe','gears','balance']){
  assert.ok(html.includes('data-ft-shot="'+key+'"'));
  assert.ok(renderer.includes(key+':{target:'));
 }
 assert.match(app,/if\(inView\(\)&&!model&&!failed\)start\(\)/);
 assert.match(app,/mode==='loading'&&painted/);
 assert.match(app,/canvas\.replaceWith\(replacement\)/);
 assert.match(renderer,/renderer\.forceContextLoss\(\)/);
});

test('Daedalus mode controls share a rounded bezel without changing the mode hooks',()=>{
 const html=read('tourbillon.html'),css=read('css/feje-tourbillon.css');
 for(const [mode,name] of [['explore','Explore in 3D'],['exit','Exit 3D']]){
  const button=html.match(new RegExp('<button[^>]*data-ft-'+mode+'[^>]*>[\\s\\S]*?<\\/button>'))?.[0];
  assert.ok(button);assert.ok(button.includes('aria-label="'+name+'"'));
  for(const cls of ['ft-pixel-control','ft-pixel-frame','ft-pixel-icon','ft-pixel-label','ft-pixel-trace'])assert.ok(button.includes(cls),cls);
  assert.match(button,/pathLength="100"/);assert.match(button,/rx="14"/);assert.ok(button.includes(">"+name+"<"));
 }
 assert.doesNotMatch(html,/class="ft-celestial-seal"/);
 assert.match(css,/stroke-dasharray:9 91/);assert.match(css,/stroke-dashoffset:-100/);
 assert.match(css,/min-height:44px/);assert.match(css,/prefers-reduced-motion:reduce/);
});

test('watch preview waits for a complete frame and keeps Exit below the model',()=>{
 const html=read('tourbillon.html'),css=read('css/feje-tourbillon.css'),app=read('js/feje-tourbillon.mjs');
 const poster=html.match(/<img class="ft-watch-poster"[^>]*>/)?.[0];
 assert.match(poster,/width="960" height="540" loading="lazy"/);
 assert.match(html,/data-ft-stage data-aspect="landscape" data-ft-mode="preview"/);
 const viewport=html.slice(html.indexOf('<div class="ft-stage"'),html.indexOf('<div class="ft-footer"'));
 assert.doesNotMatch(viewport,/data-ft-exit/);
 const footer=html.slice(html.indexOf('<div class="ft-footer"'),html.indexOf('<p data-ft-fallback'));
 assert.match(footer,/<div class="ft-view-controls"[\s\S]*?<div class="ft-mode-actions">[\s\S]*?data-ft-exit[\s\S]*?<p id="ft-detail"/);
 assert.match(css,/\.ft-watch-poster\{object-fit:cover;object-position:center/);
 assert.match(css,/\.ft-pixel-exit\{position:relative/);
 assert.match(app,/if\(!model\.canDraw\(\)\)/);
 assert.match(app,/canvas\.hidden=!painted/);
});

test('the dial paints both day and night without interrupting watch startup',()=>{
 const brush={addColorStop(){}};
 let arcs=0;
 const ctx=new Proxy({arc(){arcs++},createLinearGradient:()=>brush,createRadialGradient:()=>brush},{get:(o,k)=>o[k]??(()=>{})});
 const caption={},canvas={getContext:()=>ctx};
 const paint=mountAstrolabe(canvas,caption);
 paint({hour:12,minute:1,second:0},2);
 assert.equal(caption.textContent,'Manila day');
 const day=arcs;assert.ok(day>6);
 paint({hour:22,minute:15,second:0},12);
 assert.equal(caption.textContent,'Manila night');assert.equal(arcs,day*2);
});

test('the homepage dial keeps the 3D watch and its fallback assets behind a real link',()=>{
 const home=read('index.html');
 const scripts=['showcase','dial','time','astrolabe'].map(name=>read('js/feje-tourbillon-'+name+'.mjs')).join('\n');
 assert.match(home,/<a href="\/tourbillon" data-ft-explore>Explore Tourbillon/);
 assert.match(home,/data-wind/);
 assert.match(home,/class="ft-sky-watch"/);
 assert.doesNotMatch(home,/ft-watch-poster|data-ft-shot=|class="ft-model"|feje-tourbillon\.mjs|daedalus-cinematic-poster/);
 assert.doesNotMatch(scripts,/feje-tourbillon-(renderer|model|celestial)|three-r|webgl2|daedalus-cinematic-poster/);
 assert.match(read('tourbillon.html'),/href="\/#tourbillon"/);
});

test('dial hands keep Manila time across noon and midnight independently of winding',()=>{
 const t=movementSeconds(manilaParts(new Date('2026-12-28T19:15:30.500Z')));
 const [hour,minute,second]=handAngles(t);
 close(hour/TAU,(3+15/60+30.5/3600)/12);
 close(minute/TAU,(15+30.5/60)/60);
 close(second/TAU,30.5/60);
 assert.deepEqual(handAngles(43200),handAngles(0));
 close(moonPhase(Date.UTC(2000,0,6,18,14)),0);
 close(moonPhase(Date.UTC(2000,0,6,18,14)+29.53058885*43200000),.5);
});

test('both visible pinions meet the driver half a tooth out of phase through winding',()=>{
 for(const turn of [0,.05,.83,1.08,56.12]){
  const [wheel,...pinions]=gearTrain(turn);
  for(const p of pinions){
   const bearing=Math.atan2(p.y-wheel.y,p.x);
   const mesh=(bearing-wheel.angle)*wheel.teeth+(bearing+Math.PI-p.angle)*p.teeth;
   close(Math.cos(mesh),-1);
   close(Math.hypot(p.x,p.y-wheel.y),1.375*(wheel.teeth+p.teeth));
  }
 }
});
