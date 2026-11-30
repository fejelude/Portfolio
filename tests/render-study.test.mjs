import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STUDIES,step,segmentOffset,canAnimate,pixelRatio,random} from '../js/render-study-model.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('exactly four directory cards, only two new studies, and no directory engine import',()=>{
 const html=read('render.html');
 assert.deepEqual(Object.keys(STUDIES),['synthcity','neo-kaido']);
 assert.equal((html.match(/class="city-exhibit city-exhibit--/g)||[]).length,4);
 assert.doesNotMatch(html,/Original by|Made by|Credits &amp; Licenses|YourRide|City Tour|render-study\.mjs|three-r160/);
 for(const id of Object.keys(STUDIES)){
  assert.ok(html.includes('href="/render/'+id+'"'));
  assert.match(read('render/'+id+'.html'),/data-study-stage/);
  assert.match(read('assets/render/'+id+'-study.svg'),/<svg/);
 }
});
test('bounded segment recycling and deterministic generation',()=>{
 for(const p of Object.values(STUDIES)){
  for(const travel of [-100000,0,100000,1e9]){const z=Array.from({length:p.depth},(_,i)=>segmentOffset(i,travel,p.spacing,p.depth)).sort((a,b)=>a-b);assert.ok(z[0]>=-p.spacing);assert.ok(z.at(-1)<p.spacing*(p.depth-1));for(let i=1;i<z.length;i++)assert.ok(Math.abs(z[i]-z[i-1]-p.spacing)<1e-6);}
  const a=random(p.seed),b=random(p.seed);for(let i=0;i<30;i++)assert.equal(a(),b());
 }
});
test('steering and camera limits',()=>{
 for(const p of Object.values(STUDIES)){
  let s={speed:0,travel:0,lane:0,height:p.eye};for(let i=0;i<1000;i++)s=step(s,{auto:false,forward:true,right:1,left:0,aerial:true},.016,p);
  assert.ok(s.lane<=p.road*.32&&s.speed<=p.speed*1.3&&s.height<=p.eye+15+1e-8);assert.ok(s.travel>0);
  for(let i=0;i<1000;i++)s=step(s,{auto:false,back:true,right:0,left:1,aerial:false},.016,p);assert.ok(s.speed<0&&s.lane>=-p.road*.32&&s.height>=p.eye-1e-8);
 }
});
test('lifecycle and raster limits',()=>{
 assert.equal(canAnimate({}),true);for(const k of ['hidden','paused','suspended','lost','reduced'])assert.equal(canAnimate({[k]:true}),false);
 assert.equal(canAnimate({reduced:true,consent:true}),true);
 for(const [w,h] of [[390,844],[1920,1080],[3840,2160]])assert.ok(w*h*pixelRatio(w,h,3)**2<=1680000);
});
