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
    const labels=[...article[0].matchAll(/<button[^>]*>[\s\S]*?<span>([^<]+)<\/span><\/button>/g)].map(match=>match[1]);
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
