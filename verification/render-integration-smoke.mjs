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
 // Vercel clean URL /render maps to render.html even when render/ exists.
 let stat;const candidates=path.extname(p)?[p]:[p+'.html',path.join(p,'index.html'),p];for(const candidate of candidates){try{const info=await fs.stat(candidate);if(info.isFile()){p=candidate;stat=info;break;}}catch{}}if(!stat)throw Error('not found');
 const headers={'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':stat.size,'Accept-Ranges':'bytes','Cache-Control':'no-store'};
 const r=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(r){const start=Number(r[1]),end=r[2]?Math.min(Number(r[2]),stat.size-1):stat.size-1;if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+stat.size});return res.end();}res.writeHead(206,{...headers,'Content-Length':end-start+1,'Content-Range':'bytes '+start+'-'+end+'/'+stat.size});createReadStream(p,{start,end}).pipe(res);}else{res.writeHead(200,headers);createReadStream(p).pipe(res);}
 }catch{res.writeHead(404);res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));return {server,url:'http://127.0.0.1:'+server.address().port};}
const host=await serve(root),browser=await chromium.launch({args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const specs=JSON.parse(await fs.readFile('render-integration/upstreams.json','utf8')),results=[],failures=[];
const profiles={desktop:{viewport:{width:1280,height:720}},portrait:{viewport:{width:390,height:844},hasTouch:true,isMobile:true},landscape:{viewport:{width:844,height:390},hasTouch:true,isMobile:true},tablet:{viewport:{width:768,height:1024},hasTouch:true,isMobile:true}};
async function screenshot(p,n){await p.screenshot({path:path.join(out,n+'.png'),scale:'css'});}
async function directory(name,profile){const c=await browser.newContext(profile);try{const p=await c.newPage(),requests=[];p.on('request',r=>requests.push(r.url()));await p.goto(host.url+'/render',{waitUntil:'domcontentloaded'});assert.equal(await p.locator('.city-exhibit').count(),4);for(const s of specs){await p.locator('.city-exhibit--'+s.id+' img').evaluate(i=>i.decode());assert.equal(await p.locator('.city-exhibit--'+s.id+' a.render-link').getAttribute('href'),'/render/'+s.id);}assert.equal(requests.some(x=>x.includes('/render/engines/')),false);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await screenshot(p,'directory-'+name);results.push({directory:name,resources:requests.length,engineRequests:0});}finally{await c.close();}}
async function live(spec,profileName,profile,url,original=false){
 const name=spec.id+'-'+profileName+(original?'-upstream':'-integrated'),context=await browser.newContext({...profile,recordVideo:{dir:out,size:profile.viewport}});
 const page=await context.newPage(),record=page.video(),errors=[],missing=[],result={name};page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(url.split('/render/')[0]))missing.push({status:r.status(),url:r.url()});});
 try{
  const started=Date.now();await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});await screenshot(page,name+'-loading');
  const ready=original?(spec.id==='cyber-web-city'?()=>window.__ready&&window.__stats:()=>window.__nz?.ready):()=>document.documentElement.hasAttribute('data-feje-ready');
  await page.waitForFunction(ready,null,{timeout:180000});result.firstFrameMs=Date.now()-started;
  if(!original){await page.locator('#feje-experience[data-feje-live]').waitFor({state:'attached',timeout:30000});await page.locator('#feje-loading-poster').waitFor({state:'hidden',timeout:30000});}
  await screenshot(page,name+'-cinematic');
  result.stats=await page.evaluate(async()=>{const times=[];await new Promise(resolve=>{let last=performance.now(),start=last;function frame(now){times.push(now-last);last=now;if(now-start<2000)requestAnimationFrame(frame);else resolve();}requestAnimationFrame(frame);});times.sort((a,b)=>a-b);return {median:times[Math.floor(times.length*.5)],p95:times[Math.floor(times.length*.95)],cyber:window.__stats??null,backend:window.__nz?.backend??null,resources:performance.getEntriesByType('resource').map(r=>({name:r.name,bytes:r.transferSize}))};});
  if(!original){
   const menu=page.locator('[data-feje-menu]');await menu.click();await page.locator('[data-feje-mode="explore"]').click();await menu.click();await page.keyboard.down('w');await page.waitForTimeout(800);await page.keyboard.up('w');await screenshot(page,name+'-explore');
   await menu.click();await page.locator('[data-feje-pause]').click();assert.ok(await page.evaluate(()=>document.documentElement.hasAttribute('data-feje-paused')));await page.locator('[data-feje-pause]').click();await page.locator('[data-feje-mode="cinematic"]').click();await menu.click();
   await page.waitForTimeout(600);await page.locator('.feje-experience-nav>a').click();await page.waitForURL('**/render');
  }else await page.waitForTimeout(1000);
 }finally{result.errors=errors;result.missing=missing;results.push(result);await context.close();await record.saveAs(path.join(out,name+'.webm'));await record.delete();}
 assert.equal(errors.length,0,errors.join('\n'));assert.equal(missing.length,0,JSON.stringify(missing));
}
async function fallback(spec){const c=await browser.newContext({reducedMotion:'reduce',viewport:{width:390,height:844}});try{const p=await c.newPage();await p.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true}));await p.goto(host.url+'/render/'+spec.id,{waitUntil:'domcontentloaded'});await p.locator('[data-feje-start]').waitFor();assert.equal(await p.evaluate(()=>document.documentElement.hasAttribute('data-feje-ready')),false);if(spec.id==='cyber-web-city'){await p.locator('[data-feje-start]').click();await p.locator('[data-feje-retry]').waitFor();assert.match(await p.locator('[data-feje-status]').textContent(),/requires WebGPU/);}await screenshot(p,spec.id+'-fallback');await p.locator('.feje-experience-nav>a').click();await p.waitForURL('**/render');}finally{await c.close();}}
async function attempt(name,fn){try{await fn();}catch(e){failures.push({name,error:String(e.stack||e)});console.error(name,e);}}
try{
 for(const [name,p] of Object.entries(profiles))await attempt('directory-'+name,()=>directory(name,p));
 for(const spec of specs){
  await attempt(spec.id+'-fallback',()=>fallback(spec));
  if(baseline){const b=await serve(path.join(baseline,spec.id));try{await attempt(spec.id+'-original',()=>live(spec,'desktop',profiles.desktop,b.url+'/?mute=1',true));}finally{b.server.closeAllConnections();b.server.close();}}
  await attempt(spec.id+'-desktop',()=>live(spec,'desktop',profiles.desktop,host.url+'/render/'+spec.id));
  await attempt(spec.id+'-mobile',()=>live(spec,'portrait',profiles.portrait,host.url+'/render/'+spec.id));
  if(spec.id==='neon-zenith')await attempt('neon-zenith-webgl',()=>live(spec,'webgl',profiles.desktop,host.url+'/render/neon-zenith?webgl'));
 }
 // Capture a separate clean ten-second recording only if the integrated renderer
 // actually reached its first frame. No generated or unrelated footage.
 for(const spec of specs){if(!results.some(r=>r.name===spec.id+'-desktop-integrated'&&r.firstFrameMs))continue;
 await attempt(spec.id+'-capture',async()=>{const c=await browser.newContext({viewport:{width:1280,height:720}});try{const p=await c.newPage();await p.goto(host.url+'/render/'+spec.id,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.documentElement.hasAttribute('data-feje-ready'),null,{timeout:180000});await p.addStyleTag({content:'#feje-experience,#help,#hud,#ui {visibility:hidden!important}'});const frames=path.join(out,spec.id+'-frames');await fs.mkdir(frames,{recursive:true});
 const start=Date.now();for(let i=0;i<240;i++){await p.screenshot({path:path.join(frames,String(i).padStart(4,'0')+'.png'),scale:'css'});const wait=start+(i+1)*1000/24-Date.now();if(wait>0)await p.waitForTimeout(wait);}
 const args=['-y','-framerate','24','-i',path.join(frames,'%04d.png'),'-c:v','libx264','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart','-an',path.join(out,spec.id+'-preview.mp4')];const ff=spawnSync('ffmpeg',args,{stdio:'inherit'});if(ff.status!==0)throw Error('ffmpeg video failed');const poster=spawnSync('ffmpeg',['-y','-i',path.join(frames,'0000.png'),'-frames:v','1','-c:v','libwebp','-quality','88',path.join(out,spec.id+'-captured.webp')],{stdio:'inherit'});if(poster.status!==0)throw Error('poster failed');await fs.rm(frames,{recursive:true,force:true});
 }finally{await c.close();}});
 }
}finally{await fs.writeFile(path.join(out,'report.json'),JSON.stringify({results,failures},null,2));await browser.close();host.server.closeAllConnections();host.server.close();}
if(failures.length)process.exitCode=1;
