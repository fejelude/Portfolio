import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scene} from '../js/sofra-maintenance.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('maintenance takes over both public routes but preserves original files',()=>{
 const config=JSON.parse(read('vercel.json'));
 assert.equal(config.rewrites.find(r=>r.source==='/sofra').destination,'/SofraMaintenance');
 assert.equal(config.rewrites.find(r=>r.source==='/sofra/about').destination,'/SofraMaintenance');
 for(const source of ['/SofraPanel','/SofraPanel.html']){
  const route=config.redirects.find(r=>r.source===source);
  assert.equal(route.destination,'/sofra');assert.equal(route.permanent,false);
 }
 const headers=config.headers.find(r=>r.source==='/sofra').headers;
 assert.ok(headers.some(h=>h.key==='Cache-Control'&&h.value==='no-store'));
 const aboutHeaders=config.headers.find(r=>r.source==='/sofra/about').headers;
 assert.ok(aboutHeaders.some(h=>h.key==='X-Robots-Tag'&&h.value==='noindex, nofollow'));
 for(const h of headers)assert.ok(aboutHeaders.some(a=>a.key===h.key&&a.value===h.value));
 assert.ok(read('Sofra.html').includes('<h1'));
 assert.match(read('SofraPanel.html'),/sofra-panel-core.js" defer/);
 assert.match(read('SofraMaintenance.html'),/name="robots" content="noindex, nofollow"/);
});
test('Sofra profile and preview keep the private panel isolated',()=>{
 const html=read('SofraMaintenance.html');
 for(const name of ['Sofra#0986','TwinShift Studios','Itsmefeje Studios','avatar.webp','garden.webp'])assert.ok(html.includes(name),name);
 assert.doesNotMatch(html+read('js/sofra-maintenance.mjs'),/api\/sofra|sofra-panel|fetch\(|<iframe|<video/);
 assert.match(read('js/sofra-feature.mjs'),/prefers-reduced-motion/);
});
test('simulated moderation remembers warnings, rejects self-bans and respects removal',()=>{
 const run=(cmd,state)=>scene('TwinShift Studios','Mochi',cmd,state);
 const warning=run('warn');
 assert.equal(warning.state.warnings,1);
 assert.match(run('warn',warning.state).reply,/#2/);
 assert.ok(run('timeout',warning.state).state.quiet);
 for(const command of ['kick','ban']){
  const result=run(command,warning.state);
  assert.ok(result.state.removed);
  assert.match(run('warn',result.state).line,/skipped/);
  const denied=scene('Itsmefeje Studios','Sofra',command);
  assert.match(denied.line,/denied/);assert.deepEqual(denied.state,{});
 }
 assert.equal(scene('TwinShift Studios','Pip','role',{},'Scripter').channel,'scripting');
});
