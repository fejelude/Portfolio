import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STUDIES,paintCity,hash,canAnimate} from '../js/render-study-engine.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('exactly two new studies, native routes and original static fallbacks',()=>{
 assert.deepEqual(Object.keys(STUDIES),['synthcity','district-7']);
 const html=read('render.html');assert.equal((html.match(/data-study="/g)||[]).length,2);
 for(const id of Object.keys(STUDIES)){assert.ok(html.includes('href="/render/'+id+'"'));assert.ok(read('render/'+id+'.html').includes('data-study-full'));const svg=read('assets/render/studies/'+id+'.svg');assert.match(svg,/<svg/);assert.doesNotMatch(svg,/<image|<script|<foreignObject/);}
});
test('bounded motion and deterministic finite geometry',()=>{
 for(const key of ['hidden','reduced','paused','suspended','globalPaused'])assert.equal(canAnimate({[key]:true}),false);
 assert.equal(canAnimate({visible:false}),false);assert.equal(canAnimate(),true);
 assert.equal(hash(21),hash(21));
 for(const id of Object.keys(STUDIES))for(const t of [0,1,25,5000]){
  let count=0;const verify=(...args)=>{count++;for(const x of args.flat(Infinity))if(typeof x==='number')assert.ok(Number.isFinite(x));};
  paintCity({rect:verify,poly:verify,line:verify,text:verify},id,t*34,t,.5,true);
  assert.ok(count>100&&count<2500);
 }
});
