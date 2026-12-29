import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {layout} from '../js/roadmap.mjs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const section=html.slice(html.indexOf('<section id="goals"'),html.indexOf('<section id="contact"'));
const groups=[...section.matchAll(/<section data-group="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
const sizes=groups.map(([, ,contents])=>[...contents.matchAll(/<li /g)].length);

test('the HTML fallback keeps accomplishments separate from ongoing work and ambitions',()=>{
  assert.deepEqual(groups.map(([,name])=>name),['done','now','games','creative','business','life']);
  assert.ok(sizes.every(n=>n>0));
  assert.match(groups[0][2],/Dream Garage Tycoon/);
  assert.doesNotMatch(groups[0][2],/concurrent players|\$100,000/);
  for(const [, ,future] of groups.slice(2))assert.match(future,/<h3 [^>]+>Future goals/);
  const titles=[...section.matchAll(/<h4>([^<]+)<\/h4>/g)].map(m=>m[1]);
  assert.equal(new Set(titles).size,sizes.reduce((a,b)=>a+b,0));
  for(const [,id] of section.matchAll(/href="#([^"]+)"/g))assert.ok(html.includes('id="'+id+'"'),id);
});

for(const [name,step,height,margin,diameter] of [['phone',146,258,81,51],['desktop',190,312,104,64]]){
  test(name+' map connects every goal in reading order and keeps badges inside the viewport',()=>{
    const {positions,edges,width}=layout(sizes,step,height,margin);
    assert.equal(positions.length,sizes.reduce((a,b)=>a+b,0));
    const reached=new Set([0]);
    for(const [from,to] of edges){
      assert.ok(reached.has(from));
      assert.ok(positions[from].x<positions[to].x);
      reached.add(to);
    }
    assert.equal(reached.size,positions.length);
    assert.ok(edges.length>=positions.length,'expected branching, not a single line');
    for(const [i,{x,y}] of positions.entries()){
      assert.ok(x>=margin && x<=width-margin);
      assert.ok(y>=diameter/2 && y+diameter/2+30<=height);
      if(i)assert.ok(x>positions[i-1].x);
      for(const p of positions.slice(0,i))assert.ok(Math.hypot(x-p.x,y-p.y)>diameter+20);
    }
  });
}