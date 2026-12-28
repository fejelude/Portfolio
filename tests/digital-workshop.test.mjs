import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {chapterColor,studyFrame,STUDY_SECONDS,PALETTES} from '../js/digital-workshop.mjs';
import {STUDIES,drawStudy} from '../js/digital-workshop-art.mjs';
import {CHAPTERS} from '../js/home-atmosphere.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('the workshop preserves its anchor, position and the three approved sequences and programming languages',()=>{
  const html=read('index.html');
  const section=html.match(/<section id="learning"[\s\S]+?<\/section>/)[0];
  assert.ok(html.indexOf('id="services"')<html.indexOf(section));
  assert.ok(html.indexOf(section)<html.indexOf('id="goals"'));
  assert.match(section.replace(/<[^>]+>/g,""),/What I Build With\./);
  assert.doesNotMatch(section,/Current Curriculum|About LuaU|UI Architecture/);
  assert.equal([...section.matchAll(/<article\b/g)].length,4);
  const expected=[
    ['Roblox Studio','Unity','Unreal Engine'],
    ['Visual Studio Code','GitHub','Rojo','Three.js','Cursor','ChatGPT','Claude','Gemini'],
    ['Luau','JavaScript','TypeScript','Python','C++','C#','Rust','GLSL'],
    ['Automotive Engineering','Horology','Architecture','Interactive Worlds','Digital Construction']
  ];
  for(const [i,article] of [...section.matchAll(/<article[\s\S]+?<\/article>/g)].entries()){
    const labels=[...article[0].matchAll(/<button[^>]*data-dw-identity[^>]*>([\s\S]*?)<\/button>/g)].map(match=>match[1].match(/<span>([^<]+)<\/span>/)?.[1]);
    assert.deepEqual(labels,expected[i]);
  }
  for(const [,file] of section.matchAll(/(?:src|srcset)="(assets\/digital-workshop\/[^"]+)"/g)){
    assert.ok(statSync(new URL('../'+file,import.meta.url)).size>0,file);
  }
});

test('chapter colors blend continuously at the reading line in either direction',()=>{
  const points=[50,100,200,400];
  assert.equal(chapterColor(20,points),PALETTES[0]);
  assert.equal(chapterColor(100,points),'rgb(22,75,118)');
  assert.equal(chapterColor(150,points),'rgb(43,65,119)');
  assert.equal(chapterColor(400,points),PALETTES.at(-1));
  const indices=['#services .svc-footer','#learning .dw-entrance','#dw-engines','#dw-workflow',
    '#dw-languages','#dw-experiments','#learning','#goals'].map(selector=>CHAPTERS.findIndex(([match])=>selector===match));
  assert.ok(indices.every((index,i)=>index>=0&&(!i||index>indices[i-1])));
});

test('every study plays, wraps in the requested order and has unique artwork',()=>{
  for(const [name,studies] of Object.entries(STUDIES)){
    const poses=new Set();
    for(let i=0;i<studies.length;i++){
      const seconds=(i+.25)*STUDY_SECONDS;
      assert.equal(studyFrame(seconds,studies.length).index,i);
      const sketch=(time,rest)=>{
        const operations=[];
        const canvas=new Proxy({}, {get:(_,operation)=>(...args)=>operations.push([operation,...args]),
          set:(_,property,value)=>(operations.push([property,value]),true)});
        drawStudy(canvas,name,i,time,rest);
        return JSON.stringify(operations);
      };
      const still=sketch(3.2,true);
      assert.notEqual(sketch(.28,false),still);
      assert.ok(!poses.has(still));
      poses.add(still);
    }
    assert.equal(studyFrame(studies.length*STUDY_SECONDS+.01,studies.length).index,0);
  }
});

 
import {buildCity,railPoint,RAIL,onRoute,camera,viewProjection,dot,sub} from '../js/digital-workshop-city-geometry.mjs';
import {trafficAt,trainMesh,shuttleMesh,rotorMesh,modelMatrix} from '../js/digital-workshop-city-traffic.mjs';
import {bufferSize,TIERS,qualityProfile,CityRenderer} from '../js/digital-workshop-city.mjs';
import {chapterProgress} from '../js/digital-workshop.mjs';

test('32026 has deterministic volumetric geometry, distinct studies and bounded quality tiers',()=>{
  const low=buildCity(0),mid=buildCity(1),high=buildCity(2);
  assert.ok(low.length<mid.length&&mid.length<high.length);
  for(const geometry of [low,mid,high,trainMesh(),shuttleMesh(),shuttleMesh(true),rotorMesh()]){
    assert.equal(geometry.length%30,0);assert.ok(geometry.length>300);
    assert.ok(geometry.every(Number.isFinite));
    const axes=[0,1,2].map(k=>{
      let min=Infinity,max=-Infinity;
      for(let i=k;i<geometry.length;i+=10){min=Math.min(min,geometry[i]);max=Math.max(max,geometry[i]);}
      return max-min;
    });
    assert.ok(axes.every(n=>n>0),JSON.stringify(axes));
  }
  assert.deepEqual(mid,buildCity(1));
  assert.notEqual(buildCity(1,'metropolis').length,buildCity(1,'megastructure').length);
  assert.notEqual(buildCity(1,'megastructure').length,mid.length);
  assert.ok(high.length/30<40000);
});
test('the train travels on the same closed physical railway at fixed arc-length spacing',()=>{
  assert.ok(Math.hypot(...sub(railPoint(0),railPoint(1)))<1e-8);
  for(const time of [0,1,7,19,50]){
    const cars=trafficAt(time,1).filter(v=>v.mesh==='train');
    assert.equal(cars.length,4);
    for(const [i,car] of cars.entries()){
      const sample=onRoute(RAIL,time*12+RAIL.total*.18-i*7.65);
      assert.ok(Math.hypot(...sub(car.p,[sample.p[0],sample.p[1]+.25,sample.p[2]]))<1e-7);
      assert.ok(Math.abs(Math.hypot(...car.dir)-1)<1e-6);
      const matrix=modelMatrix(car.p,car.dir);
      assert.ok(Math.abs(dot(Array.from(matrix.slice(0,3)),Array.from(matrix.slice(8,11))))<1e-6);
    }
    assert.ok(Math.hypot(...sub(cars[0].p,cars[1].p))>6.9);
  }
  assert.notDeepEqual(trafficAt(0,1),trafficAt(3,1));
  assert.ok(trafficAt(0,0).length<trafficAt(0,2).length);
});
test('portrait has its own perspective and city quality limits backing buffers',()=>{
  assert.notDeepEqual(camera(390/844),camera(1440/900));
  assert.notDeepEqual(viewProjection(camera(1.6),1.6),viewProjection(camera(1.6,2,1),1.6));
  for(const [w,h,dpr] of [[390,844,3],[1440,900,2],[844,390,2],[820,1024,2]]){
    for(let tier=0;tier<TIERS.length;tier++){
      const [x,y]=bufferSize(w,h,dpr,tier),q=qualityProfile(w,h,tier);
      assert.ok(x>0&&y>0&&Math.max(x,y)<=q.cap+1&&x*y<=q.pixels+Math.max(x,y));
      assert.ok(Math.abs(x/y-w/h)<.02);
    }
  }
  assert.deepEqual([0,50,100,150,200,400].map(n=>chapterProgress(n,[50,100,200,400])),[0,0,1,1.5,2,3]);
});
import {layers} from '../js/chapter-art.mjs';
test('chapter art crossfades throughout each boundary',()=>{
 const anchors=[0,110,220].map(start=>({start,range:40}));
 for(const y of [110,220]){
  const weights=[-40,-1,0,1,40].map(d=>layers(y+d,anchors).find(([a])=>a.start===y)?.[1]||0);
  assert.deepEqual(weights.slice(0,5).filter((_,i)=>i%2===0),[0,.5,1]);
  assert.ok(weights[1]>.47&&weights[1]<.5&&weights[3]>.5&&weights[3]<.53);
 }
});
test('a projected board replaces city imagery and renderer',()=>{
 assert.match(read('index.html'),/class="dw-board"/);
 for(const file of ['index.html','js/digital-workshop.mjs','css/digital-workshop.css'])assert.doesNotMatch(read(file),/digital-workshop-city|dw-city-canvas|city-32026/);
});


test('all twenty-four choices have unique original decorative artwork and unchanged labels',()=>{
 const html=read('index.html'),section=html.match(/<section id="learning"[\s\S]+?<\/section>/)[0];
 const choices=[...section.matchAll(/<button type="button" data-dw-identity="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)];
 assert.equal(choices.length,24);assert.equal(new Set(choices.map(m=>m[1])).size,24);
 const shapes=choices.map(m=>m[2].match(/<svg[\s\S]+?<\/svg>/)[0]);
 assert.equal(new Set(shapes).size,24);
 assert.ok(shapes.every(s=>s.includes('aria-hidden="true"')&&s.includes('viewBox="0 0 36 36"')));
 assert.doesNotMatch(section,/dw-experiment-mark|marks\/vscode\.png|>Pause workshop motion</);
 assert.match(section,/Random Experiments/);
 assert.doesNotMatch(section,/aria-label="Pause workshop motion"/);
 assert.match(section,/not sponsored by or affiliated with Unity Technologies/);
 assert.match(section,/I like making random stuff and figuring out how things work/);
 const css=read('css/digital-workshop.css'),js=read('js/digital-workshop.mjs');
 assert.match(css,/data-dw-running\].*data-dw-active\].*aria-pressed="true"/);
 assert.match(css,/prefers-reduced-motion:no-preference/);
 assert.match(js,/prefers-reduced-motion/);
});
test('refinement reduces low and balanced triangle budgets while preserving real geometry',()=>{
 assert.ok(buildCity(0).length/30<27000);
 assert.ok(buildCity(1).length/30<34000);
 assert.ok(buildCity(2).length/30<40000);
 assert.ok(TIERS[0].pixels<300000&&TIERS[1].pixels<650000&&TIERS[2].pixels<1100000);
 assert.ok(trafficAt(0,0).some(v=>v.mesh==='liner'));
 const renderer=read('js/digital-workshop-city.mjs');
 assert.match(renderer,/preserveDrawingBuffer:false/);
 assert.doesNotMatch(renderer,/gl\.isEnabled\(/);
 assert.match(renderer,/innerRotorMesh/);
});


test('Roblox Studio uses the recognizable blue tilted-square study with a stable hollow center',()=>{
 const html=read('index.html');
 const button=html.match(/<button type="button" data-dw-identity="roblox-studio"[^>]*>[\s\S]*?<\/button>/)[0];
 assert.match(button,/rotate\(15 18 18\)/);
 assert.match(button,/fill="#26b4ff" fill-rule="evenodd"/);
 assert.match(button,/M14 14H22V22H14Z/);
 assert.match(button,/stroke-linejoin="round"/);
 assert.match(button,/<span>Roblox Studio<\/span>/);
 assert.match(button,/aria-hidden="true"/);
});

import {cityLighting,CYCLE_SECONDS} from '../js/digital-workshop-city-lighting.mjs';
import {appendMountains,batch} from '../js/digital-workshop-city-geometry.mjs';
test('living metropolis cycles through four coherent phases and wraps seamlessly',()=>{
 assert.equal(CYCLE_SECONDS,120);
 assert.deepEqual([0,30,60,90].map(t=>cityLighting(t).phase),['dawn','daylight','sunset','midnight']);
 assert.deepEqual(cityLighting(0),cityLighting(120));
 assert.ok(cityLighting(30).day>cityLighting(0).day&&cityLighting(90).neon>cityLighting(30).neon);
 for(const t of [0,30,60,90,120]){
   const a=cityLighting(t-.001),b=cityLighting(t+.001);
   for(const k of ['horizon','zenith','fog','ambient','key','direction'])assert.ok(a[k].every((v,i)=>Math.abs(v-b[k][i])<.002),k);
   assert.ok(Math.abs(a.neon-b.neon)<.002);
 }
});
test('terrain is original volumetric geometry with snow and bounded LOD',()=>{
 for(let tier=0;tier<3;tier++){
  const b=batch();appendMountains(b,tier);const v=b.finish();assert.ok(v.length%30===0&&v.length/30<2000&&v.length>1000);
  const pts=[];for(let i=0;i<v.length;i+=10){pts.push([v[i],v[i+1],v[i+2]]);assert.ok(v[i+9]>=5);}
  assert.ok(Math.max(...pts.map(p=>p[1]))>170&&Math.min(...pts.map(p=>p[2]))<-590);
 }
 assert.ok(bufferSize(1440,900,1,2)[0]>1280);
 assert.deepEqual(bufferSize(390,844,3,1),bufferSize(390,844,3,1,false));
 assert.ok(bufferSize(390,844,3,1,false).reduce((a,b)=>a*b,1)<=421000);
 const html=read('index.html'),section=html.match(/<section id="learning"[\s\S]+?<\/section>/)[0];
 assert.doesNotMatch(section,/FJ \/ THE DIGITAL WORKSHOP|My Little Digital Workshop/);
 assert.ok(section.includes("I like making random stuff and figuring out how things work. Here's some of the stuff I've been learning and using lately.</p>"));
 assert.ok(section.includes("These are some of the tools I use when developing stuff.</p>"));
});

import {roadGraph,ROAD,appendUrban} from '../js/digital-workshop-city-urban.mjs';
import {groundTrafficAt,groundCarMesh} from '../js/digital-workshop-city-traffic.mjs';
import {cityWeather,WEATHER_SECONDS,rainSeeds} from '../js/digital-workshop-city-weather.mjs';
import {mirrorProjection,pipelineConfig} from '../js/digital-workshop-city-pipeline.mjs';
test('street geometry has a connected graph, pavement and vehicles stay on the road',()=>{
 const {nodes,edges}=roadGraph(),seen=new Set([0]);
 for(let i=0;i<nodes.length;i++)for(const [a,b] of edges){if(seen.has(a))seen.add(b);if(seen.has(b))seen.add(a);}
 assert.equal(seen.size,nodes.length);
 const b=batch();appendUrban(b,2);const v=b.finish();
 assert.ok(v.length%30===0&&v.length>1000);
 assert.ok(v.some((x,i)=>i%10===9&&x===6));
 assert.ok(groundCarMesh().length>300);
 for(let t=0;t<180;t+=.7)for(const car of groundTrafficAt(t,2)){
   assert.ok(Math.abs(car.p[0])<ROAD.half-1&&car.p[2]>=ROAD.back-.01&&car.p[2]<=ROAD.front+.01);
   assert.ok(Math.abs(car.p[1]-.08)<1e-6&&Math.abs(Math.hypot(...car.dir)-1)<1e-6);
 }
});
test('weather transitions independently, rain accumulates wetness and then dries',()=>{
 assert.equal(WEATHER_SECONDS,174);
 assert.deepEqual(cityWeather(0),cityWeather(174));
 assert.equal(cityWeather(0).rain,0);assert.ok(cityWeather(80).rain>.95&&cityWeather(80).wetness>.95);
 assert.equal(cityWeather(140).rain,0);assert.ok(cityWeather(140).wetness>.2);
 assert.notDeepEqual(cityWeather(10),cityWeather(130));
 for(const time of [17,39,43,64,78,109,125,131,135,170,172,174]){
   const a=cityWeather(time-.001),b=cityWeather(time+.001);
   for(const k of ['rain','cloud','wetness','mist'])assert.ok(Math.abs(a[k]-b[k])<.001);
 }
 const a=rainSeeds(100),b=rainSeeds(100);assert.deepEqual(a,b);assert.equal(a.length,800);
 for(let i=0;i<a.length;i+=8){assert.deepEqual([...a.slice(i,i+3)],[...a.slice(i+4,i+7)]);assert.equal(a[i+3],0);assert.equal(a[i+7],1);}
});
test('mirror pass matches ground plane and has bounded tier policy',()=>{
 const vp=viewProjection(camera(1.6,1),1.6),mir=mirrorProjection(vp);
 const project=(m,p)=>[0,1,2,3].map(i=>m[i]*p[0]+m[i+4]*p[1]+m[i+8]*p[2]+m[i+12]);
 assert.deepEqual(project(vp,[4,0,-20]),project(mir,[4,0,-20]));
 assert.deepEqual(project(vp,[4,-7,-20]),project(mir,[4,7,-20]));
 assert.equal(pipelineConfig(0,false).reflection,0);assert.equal(pipelineConfig(0,false).post,false);
 assert.ok(pipelineConfig(1,true).reflection<.5&&pipelineConfig(2,true).reflection===.45);
 assert.equal(pipelineConfig(1,false).reflection,0);
 const r=read('js/digital-workshop-city.mjs');
 assert.match(r,/pass\(reflection,true\)/);assert.match(r,/gl\.drawArrays\(gl\.LINES,0,rainLines\*2\)/);
});

test('lighting circuits remain independent and active in daylight',()=>{
 const day=cityLighting(30),night=cityLighting(90);
 assert.ok(day.interior>.6&&day.transit>.65&&day.signage>.4&&day.exterior>.35);
 assert.ok(day.street<night.street&&day.signage<night.signage);
 for(const k of ['interior','transit','signage','street','exterior'])
  assert.ok(Math.abs(cityLighting(-.001)[k]-cityLighting(.001)[k])<.001,k);
});

test('camera preserves the skyline at edges and reveals the boulevard between exhibits',()=>{
 const start=camera(1.6,0),middle=camera(1.6,1.5),end=camera(1.6,3);
 assert.ok(start.eye[1]>45&&middle.eye[1]<16&&end.eye[1]>45);
 assert.ok(middle.eye[2]<start.eye[2]-40&&Math.abs(middle.eye[0])<ROAD.half-3);
 for(const aspect of [390/844,844/390,1.6])for(let c=0;c<=3;c+=.05){
  const v=camera(aspect,c);assert.ok(v.eye[1]>6&&v.eye.every(Number.isFinite));
 }
});


import {INITIAL_CITY_TIME} from '../js/digital-workshop-city-lighting.mjs';
import {createCityClock} from '../js/digital-workshop-city.mjs';
import {rasterStill} from '../verification/digital-workshop-city-still.mjs';
test('the offline default and live initial phase are both dawn, with a clear sky',()=>{
 assert.equal(INITIAL_CITY_TIME,0);
 assert.equal(cityLighting(INITIAL_CITY_TIME).phase,'dawn');
 assert.deepEqual(cityWeather(INITIAL_CITY_TIME),cityWeather(0));
 assert.deepEqual(rasterStill(32,24),rasterStill(32,24,'hybrid',0,INITIAL_CITY_TIME));
 assert.notDeepEqual(rasterStill(32,24),rasterStill(32,24,'hybrid',0,90));
});
test('city time starts on presentation, excludes initialization and suspends without jumping',()=>{
 const clock=createCityClock();
 assert.equal(clock.sample(100,true),0);
 assert.equal(clock.sample(5000,true),0);
 assert.equal(clock.sample(6500,false),0);
 clock.presented(7000,true);
 assert.equal(clock.sample(6500,true),0);
 assert.ok(Math.abs(clock.sample(7100,true)-.1)<1e-9);
 clock.stop();
 assert.ok(Math.abs(clock.sample(40000,true)-.1)<1e-9);
 assert.ok(Math.abs(clock.sample(40100,true)-.2)<1e-9);
 assert.ok(Math.abs(clock.sample(40200,false)-.2)<1e-9);
 assert.ok(Math.abs(clock.sample(90000,true)-.2)<1e-9);
 assert.ok(Math.abs(clock.sample(90100,true)-.3)<1e-9);
 clock.presented(100000,true); // context restoration must not reset phase
 assert.ok(Math.abs(clock.sample(100000,false)-.3)<1e-9);
});

import {LANGUAGES,LANGUAGE_SECONDS,languagePhase,drawLanguage,tokenize,sourceFor} from '../js/digital-workshop-languages.mjs';

test('programming studies preserve timing and their complete readable source',()=>{
 assert.equal(STUDY_SECONDS,4.8);
 assert.equal(LANGUAGE_SECONDS,12);
 assert.equal(LANGUAGES.length,8);
 assert.equal(new Set(LANGUAGES.map(l=>l.file)).size,8);
 const html=read('index.html');
 for(const [i,l] of LANGUAGES.entries()){
   assert.equal(studyFrame((i+.25)*LANGUAGE_SECONDS,8,LANGUAGE_SECONDS).index,i);
   assert.ok(html.includes(l.file));
   const [,min,max,initial]=l.control;
   assert.equal(sourceFor(i,initial),l.code);
   assert.notEqual(sourceFor(i,min),sourceFor(i,max));
   assert.doesNotMatch(l.code,/@/);
   for(const line of l.code.split('\n'))assert.equal(tokenize(line).map(t=>t.text).join(''),line);
 }
 assert.equal(studyFrame(8*LANGUAGE_SECONDS+.01,8,LANGUAGE_SECONDS).index,0);
 assert.match(sourceFor(2,8,true),/kind: "daisy",\n  petals: 8/);
 assert.equal(languagePhase(18).t,18);
 assert.equal(languagePhase(0).typing,0);
 assert.equal(languagePhase(0,true).typing,1);
 assert.equal(languagePhase(0,true).reveal,1);
 for(const x of [0,50,100,150,200,250,300,350,400,450])assert.doesNotMatch(chapterColor(x,[50,100,200,300,400]),/NaN|undefined/);
});

test('all eight language output timelines draw finite, distinct deterministic artwork',()=>{
 const rests=new Set();
 const sketch=(i,time,resting)=>{
   const ops=[];
   const ctx=new Proxy({}, {get:(_,key)=>(key==='createRadialGradient'||key==='createLinearGradient')
     ?(...args)=>({addColorStop:(...values)=>ops.push(['stop',...args,...values])})
     :(...args)=>{assert.ok(args.every(a=>typeof a!=='number'||Number.isFinite(a)));ops.push([key,...args]);},
     set:(_,key,value)=>{ops.push([key,value]);return true;}});
   drawLanguage(ctx,i,time,resting);
   return JSON.stringify(ops);
 };
 for(let i=0;i<8;i++){
   const rest=sketch(i,12,true);
   assert.notEqual(sketch(i,0,false),rest);
   assert.equal(rest,sketch(i,12,true));
   rests.add(rest);
   for(let t=0;t<=12;t+=.5)sketch(i,t,false);
 }
 assert.equal(rests.size,8);
});


test('city geometry reuses vertex layouts per mesh and pass and releases them with the buffer',()=>{
 const gl={ARRAY_BUFFER:1,FLOAT:2,bindBuffer(){},enableVertexAttribArray(){},vertexAttribPointer(){pointers++;}};
 let pointers=0,created=0;const deleted=[],bound=[];
 const vao={createVertexArrayOES:()=>({id:++created}),bindVertexArrayOES:a=>bound.push(a),deleteVertexArrayOES:a=>deleted.push(a)};
 const city=Object.assign(Object.create(CityRenderer.prototype),{gl,vao,meshLayouts:new Map()});
 const geometry={b:{}},scene=[0,1,2,3],reflection=[2,1,0,3];
 city.bindMesh(geometry,scene);city.bindMesh(geometry,scene);assert.equal(pointers,4);
 city.bindMesh(geometry,reflection);assert.equal(pointers,8);assert.equal(created,2);
 assert.equal(bound[0],bound[1]);assert.notEqual(bound[0],bound[2]);
 city.releaseLayouts(geometry.b);assert.equal(deleted.length,2);assert.equal(city.meshLayouts.size,0);
 // The WebGL 1 no-extension and failed-allocation paths remain correct.
 for(const ext of [null,{...vao,createVertexArrayOES:()=>null}]){
  city.vao=ext;const initial=pointers;
  city.bindMesh(geometry,scene);city.bindMesh(geometry,scene);assert.equal(pointers-initial,8);
  city.releaseLayouts(geometry.b);assert.equal(deleted.length,2);
 }
});
