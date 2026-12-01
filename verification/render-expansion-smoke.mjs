import {chromium} from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),out=path.join(root,'verification/render-expansion-results');await fs.mkdir(out,{recursive:true});
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{try{let p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));assert.ok(p.startsWith(root+path.sep));if(!path.extname(p))p+='.html';const data=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const profiles={desktop:{viewport:{width:1440,height:900}},portrait:{viewport:{width:390,height:844},isMobile:true,hasTouch:true},landscape:{viewport:{width:844,height:390},isMobile:true,hasTouch:true}};
const results=[],errors=[];
async function run(name,profile){
 const context=await browser.newContext({...profile,recordVideo:{dir:out,size:profile.viewport}}),page=await context.newPage(),record=page.video(),requests=[],fail=[];
 page.on('pageerror',e=>fail.push(String(e)));page.on('request',r=>requests.push(r.url()));
 const shot=tag=>page.screenshot({path:path.join(out,name+'-'+tag+'.png'),scale:'css'});
 try{
  await page.goto(url+'/render',{waitUntil:'domcontentloaded'});await page.locator('.city-card img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  assert.equal(await page.locator('.city-exhibit').count(),4);assert.equal(requests.some(u=>u.includes('three-r160')||u.includes('/render/engines/')),false);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.locator('.city-exhibit--synthcity').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('.city-exhibit--synthcity').hasAttribute('data-render-active'));await shot('row-two');
  if(profile.hasTouch){await page.touchscreen.tap(50,90);await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));}else await page.mouse.move(1100,450);
  await page.waitForTimeout(700);await shot('motion');
  const atmosphere=page.locator('[data-city-pause]'),preview=page.locator('.city-exhibit--synthcity .study-light');await page.locator('.city-exhibit--synthcity').scrollIntoViewIfNeeded();await page.waitForFunction(()=>getComputedStyle(document.querySelector('.city-exhibit--synthcity .study-light')).animationName==='study-breathe');await atmosphere.evaluate(b=>b.click());assert.equal(await page.locator('body').getAttribute('data-city-still'),'');assert.equal(await preview.evaluate(e=>getComputedStyle(e).animationName),'none');await atmosphere.evaluate(b=>b.click());await page.waitForFunction(()=>getComputedStyle(document.querySelector('.city-exhibit--synthcity .study-light')).animationName==='study-breathe');
  const metrics=await page.evaluate(async()=>{let t=[],s=performance.now(),last=s;await new Promise(r=>{function tick(now){t.push(now-last);last=now;if(now-s>1500)r();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});t.sort((a,b)=>a-b);return {median:t[Math.floor(t.length*.5)],p95:t[Math.floor(t.length*.95)],frames:t.length};});
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>getComputedStyle(document.querySelector('.study-light')).animationName==='none');await shot('reduced');
  await page.emulateMedia({reducedMotion:'no-preference'});
  for(const id of ['synthcity','neo-kaido']){
   await page.locator('.city-exhibit--'+id+' a.render-link').click();await page.waitForURL('**/render/'+id);await page.waitForFunction(()=>document.querySelector('[data-study]').hasAttribute('data-study-ready'),null,{timeout:45000});await shot(id+'-street');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.locator('[data-study-mode]').click();await page.waitForFunction(()=>document.querySelector('[data-study-readout]').textContent==='MANUAL / 0 KM/H',null,{timeout:30000});
   if(profile.hasTouch){const forward=page.locator('[data-study-input="forward"]');await forward.scrollIntoViewIfNeeded();const b=await forward.boundingBox(),cdp=await context.newCDPSession(page);try{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});await page.waitForFunction(()=>Number(document.querySelector('[data-study-readout]').textContent.match(/(\d+) KM/)[1])>0,null,{timeout:30000});}finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}}else{await page.locator('[data-study-stage]').focus();await page.keyboard.down('w');try{await page.waitForFunction(()=>Number(document.querySelector('[data-study-readout]').textContent.match(/(\d+) KM/)[1])>0,null,{timeout:30000});}finally{await page.keyboard.up('w');}}
   await page.locator('[data-study-aerial]').click();await page.waitForTimeout(1000);await shot(id+'-aerial');
   await page.locator('[data-study-pause]').click();assert.equal(await page.locator('[data-study-pause]').getAttribute('aria-pressed'),'true');const before=await page.locator('[data-study-readout]').textContent();await page.waitForTimeout(400);assert.equal(await page.locator('[data-study-readout]').textContent(),before);await page.locator('[data-study-pause]').click();await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.querySelector('[data-study-pause]').getAttribute('aria-pressed')==='true');await page.emulateMedia({reducedMotion:'no-preference'});
   await page.locator('.study-back').click();await page.waitForURL('**/render');
   await page.emulateMedia({reducedMotion:'reduce'});await page.goto(url+'/render/'+id,{waitUntil:'domcontentloaded'});await page.locator('[data-study-start]').waitFor();assert.equal(await page.locator('[data-study-ready]').count(),0);await shot(id+'-static');await page.locator('.study-back').click();await page.emulateMedia({reducedMotion:'no-preference'});
  }
  results.push({name,metrics,errors:fail});assert.deepEqual(fail,[]);
 }finally{await context.close();await record.saveAs(path.join(out,name+'.webm'));await record.delete();}
}
try{for(const [name,profile] of Object.entries(profiles)){try{await run(name,profile);}catch(e){errors.push({name,error:String(e.stack||e)});console.error(e);}}}finally{await fs.writeFile(path.join(out,'report.json'),JSON.stringify({results,errors},null,2));await browser.close();server.closeAllConnections();server.close();}
if(errors.length)process.exitCode=1;
