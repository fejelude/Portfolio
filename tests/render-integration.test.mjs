import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const pins=JSON.parse(read('render-integration/upstreams.json'));
test('two exact upstream commits, independent entrypoints, and retained experience credits',()=>{
 assert.deepEqual(pins.map(p=>p.id),['cyber-web-city','neon-zenith']);
 const html=read('render.html');
 assert.equal((html.match(/class="city-exhibit city-exhibit--/g)||[]).length,4);
 assert.doesNotMatch(html,/<iframe|\/render\/engines\/[^" ]+\.js/);
 for(const p of pins){assert.match(p.revision,/^[a-f0-9]{40}$/);assert.ok(html.includes('href="/render/'+p.id+'"'));assert.ok(!html.includes(p.author));assert.ok(read('render-integration/licenses/'+p.id+'.txt').includes(p.author));}
 assert.ok(read('render-integration/build.mjs').includes('Credits &amp; Source'));assert.match(html,/aria-label="未来 — Future"/);assert.equal((html.match(/<canvas\b/g)||[]).length,3);assert.match(html,/<canvas class="alley-weather" data-city-weather>/);
 assert.match(html,/href="\/#render-gateway"/);
});
test('Vercel uses the source build without adding new redirects or rewriting protected paths',()=>{
 const v=JSON.parse(read('vercel.json'));assert.equal(v.cleanUrls,true);assert.equal(v.buildCommand,'node render-integration/build.mjs');assert.equal(v.outputDirectory,'.');
 assert.ok(v.rewrites.some(x=>x.source==='/admin'&&x.destination==='/api/admin-page'));
 assert.ok(v.rewrites.some(x=>x.source==='/sofra'&&x.destination==='/SofraMaintenance'));
 assert.ok(v.headers.some(x=>x.source==='/sofra'));
 const build=read('render-integration/build.mjs');assert.match(build,/rev-parse/);assert.ok(build.includes("run(dir,'npm',['ci'"));
});
test('license notices and separate CC BY, CC0 and font attribution are retained',()=>{
 const credits=read('render-integration/licenses/neon-zenith-credits.md');
 for(const value of ['CC BY 4.0','CC0','SIL Open Font License','Poly Haven','maomornity'])assert.ok(credits.includes(value));
});
test('engine loader separates routes and requires explicit action for reduced motion',()=>{
 const source=read('js/render-experience.mjs');assert.match(source,/import\(root.dataset.entry\)/);assert.match(source,/engine==='cyber-web-city'&&!navigator.gpu/);assert.match(source,/if\(reduced.matches\)/);assert.match(source,/feje-ready/);assert.match(source,/data-feje-paused/);
});
