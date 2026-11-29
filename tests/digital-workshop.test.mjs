import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {chapterColor,studyFrame,STUDY_SECONDS,PALETTES} from '../js/digital-workshop.mjs';
import {STUDIES,drawStudy} from '../js/digital-workshop-art.mjs';
import {CHAPTERS} from '../js/home-atmosphere.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('the workshop preserves its anchor, position and the three approved sequences',()=>{
  const html=read('index.html');
  const section=html.match(/<section id="learning"[\s\S]+?<\/section>/)[0];
  assert.ok(html.indexOf('id="services"')<html.indexOf(section));
  assert.ok(html.indexOf(section)<html.indexOf('id="goals"'));
  assert.match(section,/My Little Digital Workshop\./);
  assert.doesNotMatch(section,/Current Curriculum|About LuaU|UI Architecture/);
  assert.equal([...section.matchAll(/<article\b/g)].length,3);
  const expected=[
    ['Roblox Studio','Unity','Unreal Engine'],
    ['Visual Studio Code','GitHub','Rojo','Three.js','Cursor','ChatGPT','Claude','Gemini'],
    ['Automotive Engineering','Horology','Architecture','Interactive Worlds','Digital Construction']
  ];
  for(const [i,article] of [...section.matchAll(/<article[\s\S]+?<\/article>/g)].entries()){
    const labels=[...article[0].matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map(match=>match[1].match(/<span>([^<]+)<\/span>/)?.[1]);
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
    '#dw-experiments','#learning','#goals'].map(selector=>CHAPTERS.findIndex(([match])=>selector===match));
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
import {bufferSize,TIERS} from '../js/digital-workshop-city.mjs';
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
      const [x,y]=bufferSize(w,h,dpr,tier),q=TIERS[tier];
      assert.ok(x>0&&y>0&&Math.max(x,y)<=q.cap+1&&x*y<=q.pixels+Math.max(x,y));
      assert.ok(Math.abs(x/y-w/h)<.02);
    }
  }
  assert.deepEqual([0,50,100,150,200,400].map(n=>chapterProgress(n,[50,100,200,400])),[0,0,1,1.5,2,3]);
});
test('only a real canvas and generated stills replace the old scenery',()=>{
  const html=read('index.html'),scenery=html.slice(html.indexOf('<div class="dw-scenery"'),html.indexOf('<div class="container dw-content"'));
  assert.match(scenery,/class="dw-city-canvas"/);
  assert.doesNotMatch(scenery,/dw-flight|dw-skyline|city-wide\.webp|city-portrait\.webp/);
  for(const n of ['wide','portrait']){
    const p='assets/digital-workshop/city-32026-'+n+'.png';
    assert.ok(statSync(new URL('../'+p,import.meta.url)).size>1000);
    assert.match(read('css/digital-workshop.css'),new RegExp('city-32026-'+n+'\\.png'));
  }
});


test('all sixteen choices have unique original decorative artwork and unchanged labels',()=>{
 const html=read('index.html'),section=html.match(/<section id="learning"[\s\S]+?<\/section>/)[0];
 const choices=[...section.matchAll(/<button type="button" data-dw-identity="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)];
 assert.equal(choices.length,16);assert.equal(new Set(choices.map(m=>m[1])).size,16);
 const shapes=choices.map(m=>m[2].match(/<svg[\s\S]+?<\/svg>/)[0]);
 assert.equal(new Set(shapes).size,16);
 assert.ok(shapes.every(s=>s.includes('aria-hidden="true"')&&s.includes('viewBox="0 0 36 36"')));
 assert.doesNotMatch(section,/dw-experiment-mark|marks\/vscode\.png|>Pause workshop motion</);
 assert.match(section,/Random Experiments/);
 assert.match(section,/aria-label="Pause workshop motion"/);
 assert.match(section,/not sponsored by or affiliated with Unity Technologies/);
 assert.match(section,/I like making random stuff and figuring out how things work/);
 const css=read('css/digital-workshop.css'),js=read('js/digital-workshop.mjs');
 assert.match(css,/data-dw-running\].*data-dw-active\].*aria-pressed="true"/);
 assert.match(css,/prefers-reduced-motion:no-preference/);
 assert.match(js,/motion\.title=paused/);
});
test('refinement reduces low and balanced triangle budgets while preserving real geometry',()=>{
 assert.ok(buildCity(0).length/30<24660);
 assert.ok(buildCity(1).length/30<27596);
 assert.ok(buildCity(2).length/30<32000);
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
 assert.match(button,/class="dw-icon-move dw-blink"/);
 assert.match(button,/<span>Roblox Studio<\/span>/);
 assert.match(button,/aria-hidden="true"/);
});
