import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=process.cwd(),out=path.resolve('verification/render-integration-results'),baseline=process.env.FEJE_BASELINE_DIR;
await fs.mkdir(out,{recursive:true});
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2','.mp4':'video/mp4'};
async function serve(dir){const server=createServer(async(req,res)=>{try{
 let p=path.resolve(dir,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(dir+path.sep)&&p!==dir)throw Error('path');
 // /render.html is a clean URL even though /render/ also contains engine assets.
 if(p===path.join(dir,'render')&&dir===root)p+='.html';
 let stat;try{stat=await fs.stat(p);if(stat.isDirectory()){p=path.join(p,'index.html');stat=await fs.stat(p);}}catch{p+='.html';stat=await fs.stat(p);}
 const headers={'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':stat.size,'Accept-Ranges':'bytes','Cache-Control':'no-store'};
 const r=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(r){const start=Number(r[1]),end=r[2]?Math.min(Number(r[2]),stat.size-1):stat.size-1;if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+stat.size});return res.end();}res.writeHead(206,{...headers,'Content-Length':end-start+1,'Content-Range':'bytes '+start+'-'+end+'/'+stat.size});createReadStream(p,{start,end}).pipe(res);}else{res.writeHead(200,headers);createReadStream(p).pipe(res);}
 }catch{res.writeHead(404);res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));return {server,url:'http://127.0.0.1:'+server.address().port};}
const host=await serve(root);
// Chrome's headless shell can create a WebGPU device without being able to
// present its textures. Keep the GPU compositor on, with a virtual display
// and the same software backend for both APIs on the Linux runner.
const launch=()=>chromium.launch(process.env.CI ? {args:[
 '--enable-gpu','--enable-unsafe-webgpu','--enable-unsafe-swiftshader',
 '--use-webgpu-adapter=swiftshader','--use-angle=swiftshader',
 '--enable-features=Vulkan','--use-vulkan=swiftshader',
 '--disable-dev-shm-usage','--disable-gpu-watchdog'
]} : {channel:'chromium'});
let browser=await launch();
const softwareDpr=process.env.CI ? .25 : 1;
const captureTimeout=process.env.CI ? 300000 : 90000;
function sceneURL(spec,url,viewport){
 const scene=new URL(url);
 if(process.env.CI&&spec.id==='cyber-web-city'){
  // This engine ignores DPR and reads clientWidth directly. Use its native
  // render-size setting for an identical pixel budget on each side of the comparison.
  scene.searchParams.set('quality','low');
  scene.searchParams.set('ao','0');
  scene.searchParams.set('size',[viewport.width,viewport.height].map(n=>Math.round(n*softwareDpr)).join('x'));
 }
 return scene.href;
}
async function prepareCanvas(page,spec){
 if(process.env.CI&&spec.id==='cyber-web-city'){
  // Scale the fixed-size surface back to the viewport for input and capture.
  await page.addStyleTag({content:'.fixed-size canvas#c{transform:scale('+1/softwareDpr+');transform-origin:center}'});
 }
}
async function verifyControls(page){
 const panel=page.locator('#feje-experience-controls');
 const bounds=await panel.evaluate(el=>{
  const b=el.getBoundingClientRect(),nav=el.parentElement.getBoundingClientRect();
  const overlap=Array.from(document.querySelectorAll('#ui-drive-btn,#ui-theme-btn,#ui-cam-btn,#ui-sound-btn,#ui-gear-btn')).some(button=>{
   const r=button.getBoundingClientRect();
   return r.width>0&&r.right>nav.left&&r.left<nav.right&&r.top<nav.bottom&&r.bottom>nav.top;
  });
  return {fits:b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight,overlap};
 });
 assert.deepEqual(bounds,{fits:true,overlap:false});
}
const specs=JSON.parse(await fs.readFile('render-integration/upstreams.json','utf8')),results=[],failures=[];
const selected=specs.filter(s=>!process.env.FEJE_TEST_ENGINE||s.id===process.env.FEJE_TEST_ENGINE);
assert.ok(selected.length,'no matching engine');
const profiles={desktop:{viewport:{width:1280,height:720}},portrait:{viewport:{width:390,height:844},hasTouch:true,isMobile:true},landscape:{viewport:{width:844,height:390},hasTouch:true,isMobile:true},tablet:{viewport:{width:768,height:1024},hasTouch:true,isMobile:true}};
async function screenshot(p,n){await p.screenshot({timeout:captureTimeout,path:path.join(out,n+'.png'),scale:'css'});}
async function directory(name,profile){const c=await browser.newContext(profile);try{const p=await c.newPage(),requests=[];p.on('request',r=>requests.push(r.url()));await p.goto(host.url+'/render',{waitUntil:'domcontentloaded'});assert.equal(await p.locator('.city-exhibit').count(),specs.length+1);
 const atlas=p.locator('.atlas-exhibit');
 assert.equal(await atlas.locator('canvas').count(),1);
 assert.equal(await atlas.locator('a.render-link').getAttribute('href'),'/render/atlas/');
 for(const city of ['Shanghai','Seoul','Tokyo']){
  const choice=atlas.getByRole('button',{name:city,exact:true});
  await choice.click();
  assert.equal(await choice.getAttribute('aria-pressed'),'true');
  assert.equal(await atlas.locator('a.render-link').getAttribute('href'),'/render/atlas/?city='+city.toLowerCase());
 }
 await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
 for(const s of specs){await p.locator('.city-exhibit--'+s.id+' img').evaluate(i=>i.decode());assert.equal(await p.locator('.city-exhibit--'+s.id+' a.render-link').getAttribute('href'),'/render/'+s.id);}assert.equal(requests.some(x=>x.includes('/render/engines/')),false);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await screenshot(p,'directory-'+name);results.push({directory:name,resources:requests.length,engineRequests:0});}finally{await c.close();}}
async function live(spec,profileName,profile,url,original=false){
 const name=spec.id+'-'+profileName+(original?'-upstream':'-integrated'),context=await browser.newContext({...profile,deviceScaleFactor:softwareDpr,recordVideo:{dir:out,size:profile.viewport}});
 const page=await context.newPage();page.setDefaultTimeout(captureTimeout);
 page.on('console',m=>{if(m.type()==='error')console.error(name,m.text().slice(0,240));});
 const record=page.video(),errors=[],missing=[],result={name};page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(url.split('/render/')[0]))missing.push({status:r.status(),url:r.url()});});
 try{
  const started=Date.now();await page.goto(sceneURL(spec,url,profile.viewport),{waitUntil:'domcontentloaded',timeout:60000});await prepareCanvas(page,spec);await screenshot(page,name+'-loading');
  const ready=original?(spec.id==='cyber-web-city'?()=>window.__ready&&window.__stats:()=>window.__nz?.ready):()=>document.documentElement.hasAttribute('data-feje-ready');
  await page.waitForFunction(ready,null,{timeout:180000});
  result.firstFrameMs=Date.now()-started;
  console.log(name,'first frame',result.firstFrameMs,'ms');
  if(!original){assert.equal(await page.locator('#feje-experience').getAttribute('data-feje-live'),'');assert.ok(!await page.locator('#feje-loading-poster').isVisible());}
  await screenshot(page,name+'-cinematic');
  result.stats=await page.evaluate(async()=>{const times=[];await new Promise(resolve=>{let last=performance.now(),start=last;function frame(now){times.push(now-last);last=now;if(now-start<2000)requestAnimationFrame(frame);else resolve();}requestAnimationFrame(frame);});times.sort((a,b)=>a-b);return {median:times[Math.floor(times.length*.5)],p95:times[Math.floor(times.length*.95)],cyber:window.__stats??null,backend:window.__nz?.backend??null,resources:performance.getEntriesByType('resource').map(r=>({name:r.name,bytes:r.transferSize}))};});
  if(!original){
   const menu=page.locator('[data-feje-menu]');await menu.click();await verifyControls(page);await page.locator('[data-feje-mode="explore"]').click();await menu.click();await page.keyboard.down('w');await page.waitForTimeout(800);await page.keyboard.up('w');await screenshot(page,name+'-explore');
   await menu.click();await page.locator('[data-feje-pause]').click();assert.ok(await page.evaluate(()=>document.documentElement.hasAttribute('data-feje-paused')));await page.locator('[data-feje-pause]').click();await page.locator('[data-feje-mode="cinematic"]').click();await menu.click();
   await page.waitForTimeout(600);await page.locator('.feje-experience-nav>a').click({timeout:180000});await page.waitForURL('**/render',{timeout:180000});
  }else await page.waitForTimeout(1000);
 }finally{result.errors=errors;result.missing=missing;results.push(result);await context.close();await record.saveAs(path.join(out,name+'.webm'));await record.delete();}
 assert.equal(errors.length,0,errors.join('\n'));assert.equal(missing.length,0,JSON.stringify(missing));
}
async function fallback(spec){
 const c=await browser.newContext({reducedMotion:'reduce',viewport:{width:390,height:844}});
 try{
  const p=await c.newPage();
  await p.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true}));
  await p.goto(host.url+'/render/'+spec.id,{waitUntil:'domcontentloaded'});
  await p.locator('[data-feje-start]').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.hasAttribute('data-feje-ready')),false);
  if(spec.id==='cyber-web-city'){
   await p.locator('[data-feje-start]').click();
   await p.locator('[data-feje-retry]').waitFor();
   assert.match(await p.locator('[data-feje-status]').textContent(),/requires WebGPU/);
  }
  await screenshot(p,spec.id+'-fallback');
  for(const [width,height] of [[320,640],[640,280]]){
   await p.setViewportSize({width,height});
   const menu=p.locator('[data-feje-menu]');
   await menu.click();await verifyControls(p);
   await p.keyboard.press('Escape');
   assert.equal(await menu.getAttribute('aria-expanded'),'false');
   assert.equal(await menu.evaluate(el=>el===document.activeElement),true);
  }
  await p.locator('.feje-experience-nav>a').click();
  await p.waitForURL('**/render');
 }finally{await c.close();}
}
async function attempt(name,fn){
 // Each city owns a device. Reset the browser between 3D runs so one lost
 // WebGPU instance cannot poison subsequent backends and viewport profiles.
 if(!name.startsWith('directory-')){await browser.close();browser=await launch();}
 try{await fn();}catch(e){failures.push({name,error:String(e.stack||e)});console.error(name,e);}
}
try{
 for(const [name,p] of Object.entries(profiles))await attempt('directory-'+name,()=>directory(name,p));
 for(const spec of selected){
  await attempt(spec.id+'-fallback',()=>fallback(spec));
  if(baseline){const b=await serve(path.join(baseline,spec.id));try{await attempt(spec.id+'-original',()=>live(spec,'desktop',profiles.desktop,b.url+'/?mute=1',true));}finally{b.server.closeAllConnections();b.server.close();}}
  await attempt(spec.id+'-desktop',()=>live(spec,'desktop',profiles.desktop,host.url+'/render/'+spec.id));
  await attempt(spec.id+'-mobile',()=>live(spec,'portrait',profiles.portrait,host.url+'/render/'+spec.id));
  if(spec.id==='neon-zenith')await attempt('neon-zenith-webgl',()=>live(spec,'webgl',profiles.desktop,host.url+'/render/neon-zenith?webgl'));
 }
 // Capture a separate clean ten-second recording only if the integrated renderer
 // actually reached its first frame. No generated or unrelated footage.
 for(const spec of selected){if(!results.some(r=>r.name===spec.id+'-desktop-integrated'&&r.firstFrameMs))continue;
 await attempt(spec.id+'-capture',async()=>{
  const size={width:1280,height:720};
  const c=await browser.newContext({viewport:size,deviceScaleFactor:softwareDpr,recordVideo:{dir:out,size}});
  const p=await c.newPage(),record=p.video(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const output=name=>path.join(out,spec.id+name);
  try{
   await p.goto(sceneURL(spec,host.url+'/render/'+spec.id,size),{waitUntil:'domcontentloaded'});
   await prepareCanvas(p,spec);
   await p.locator('#feje-experience[data-feje-live]').waitFor({state:'attached',timeout:180000});
   await p.addStyleTag({content:'#feje-experience,#help,#hud,#ui {visibility:hidden!important}'});
   await p.screenshot({path:output('-capture.png'),scale:'css',timeout:captureTimeout});
   // Capture wall-clock playback. A loop of 240 synchronous screenshots
   // speeds up time on software GPUs and stalls the render thread.
   await p.waitForTimeout(11000);
   assert.equal(await p.locator('#feje-experience').getAttribute('data-feje-live'),'');
   assert.deepEqual(errors,[]);
  }finally{await c.close();}
  const ffmpeg=args=>{
   const r=spawnSync('ffmpeg',['-nostdin','-loglevel','error','-y',...args],{stdio:'inherit'});
   if(r.status!==0)throw Error('ffmpeg capture failed');
  };
  ffmpeg(['-sseof','-10','-i',await record.path(),'-t','10','-r','24','-c:v','libx264','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart','-an',output('-preview.mp4')]);
  ffmpeg(['-i',output('-capture.png'),'-frames:v','1','-c:v','libwebp','-quality','88',output('-captured.webp')]);
  await record.delete();
 });
 }
}finally{await fs.writeFile(path.join(out,'report.json'),JSON.stringify({results,failures},null,2));await browser.close();host.server.closeAllConnections();host.server.close();}
if(failures.length)process.exitCode=1;
