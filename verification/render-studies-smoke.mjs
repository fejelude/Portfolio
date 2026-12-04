import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
const root=process.cwd(),out=path.join(root,'verification/render-studies-results');await fs.mkdir(out,{recursive:true});
const types={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4'};
const server=http.createServer(async(req,res)=>{try{let p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error();if(!path.extname(p))p+='.html';const data=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const profiles=[['desktop',chromium,{viewport:{width:1440,height:900}}],['phone',chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}],['landscape',chromium,{viewport:{width:844,height:390},isMobile:true,hasTouch:true}],['firefox',firefox,{viewport:{width:1280,height:800}}],['webkit',webkit,{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]];
const report=[];
async function check(page,locator){await locator.scrollIntoViewIfNeeded();await page.waitForFunction(el=>el.hasAttribute('data-study-ready'),await locator.elementHandle());assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
const snap=loc=>loc.locator('canvas').evaluate(c=>c.toDataURL());
async function profile(label,driver,opts){
 const browser=await driver.launch();const context=await browser.newContext({...opts,recordVideo:{dir:out,size:{width:Math.min(opts.viewport.width,960),height:Math.min(opts.viewport.height,850)}}});
 try{const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.goto(origin+'/render',{waitUntil:'domcontentloaded'});assert.equal(await page.locator('[data-study]').count(),2);assert.equal(await page.locator('.city-exhibit').count(),4);
 for(const id of ['synthcity','district-7']){
  const card=page.locator('[data-study="'+id+'"]');await check(page,card);await page.waitForFunction(el=>el.hasAttribute('data-study-active'),await card.elementHandle());const before=await snap(card);await page.waitForTimeout(500);assert.notEqual(await snap(card),before);
  if(opts.hasTouch){await card.locator('[data-study-stage]').tap();}else{await card.locator('[data-study-stage]').hover();await page.waitForTimeout(250);}
  await card.screenshot({path:path.join(out,label+'-'+id+'-card.png')});const pause=card.locator('[data-study-pause]');await pause.click();assert.equal(await pause.getAttribute('aria-pressed'),'true');const still=await snap(card);await page.waitForTimeout(350);assert.equal(await snap(card),still);await pause.click();
 }
 await page.locator('[data-city-pause]').click();assert.equal(await page.locator('[data-study-active]').count(),0);await page.locator('[data-city-pause]').click();
 await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await page.waitForTimeout(350);await page.screenshot({path:path.join(out,label+'-collection.png')});await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(300);
 for(const id of ['synthcity','district-7']){
  await page.locator('[data-study="'+id+'"] .render-link').click();await page.waitForURL('**/render/'+id);const view=page.locator('[data-study-full]');await check(page,view);
  const pause=view.locator('[data-study-pause]');await pause.click();const before=await snap(view);await view.locator('[data-study-view]').click();assert.notEqual(await snap(view),before);
  const look=await snap(view);await view.locator('[data-study-look=".45"]').click();assert.notEqual(await snap(view),look);
  if(id==='district-7'){const wet=await snap(view);await view.locator('[data-study-rain]').click();assert.notEqual(await snap(view),wet);}
  await pause.click();await view.locator('[data-study-speed="1.65"]').click();assert.equal(await view.locator('[data-study-speed="1.65"]').getAttribute('aria-pressed'),'true');
  const performance=await page.evaluate(async()=>{const a=[];await new Promise(resolve=>{const start=performance.now();let last=start;function tick(t){a.push(t-last);last=t;if(t-start>1200)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});a.sort((x,y)=>x-y);return {frames:a.length,p95:a[Math.floor(a.length*.95)],pixels:document.querySelector('canvas').width*document.querySelector('canvas').height};});assert.ok(performance.pixels<=960*540);assert.ok(performance.frames>12,'animation frame sanity');report.push({label,id,performance});
  await view.screenshot({path:path.join(out,label+'-'+id+'-world.png')});
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>!document.querySelector('[data-study-full]').hasAttribute('data-study-active'));const still=await snap(view);await page.waitForTimeout(350);assert.equal(await snap(view),still);await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('a.render-link').click();await page.waitForURL('**/render#'+id+'-study');
 }
 assert.deepEqual(errors,[]);await page.close();
 }finally{await context.close();await browser.close();}
}
try{for(const [label,driver,opts] of profiles){try{await profile(label,driver,opts);}catch(e){report.push({label,error:String(e.stack||e)});process.exitCode=1;}}}finally{await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));server.closeAllConnections();server.close();}
