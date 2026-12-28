import {chromium,webkit,firefox} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import http from 'node:http';
const root=process.cwd(),out=path.join(root,'verification/render-city-results'),baseline=process.env.FEJE_CITY_BASELINE;
await fs.mkdir(out,{recursive:true});
const mime={'.html':'text/html','.svg':'image/svg+xml','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.jpg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.woff2':'font/woff2'};
async function serve(base){const s=http.createServer(async(req,res)=>{try{let p=path.resolve(base,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));assert.ok(p.startsWith(base+path.sep));if(!path.extname(p))p+='.html';const data=await fs.readFile(p);res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);}catch{res.writeHead(404);res.end();}});await new Promise(r=>s.listen(0,'127.0.0.1',r));return {s,url:'http://127.0.0.1:'+s.address().port};}
const host=await serve(root),old=baseline?await serve(path.resolve(baseline)):null,report=[],failures=[];
const profiles={large:{viewport:{width:1920,height:1080}},laptop:{viewport:{width:1440,height:900}},small:{viewport:{width:1024,height:768}},portrait:{viewport:{width:390,height:844},hasTouch:true,isMobile:true},landscape:{viewport:{width:844,height:390},hasTouch:true,isMobile:true},tablet:{viewport:{width:768,height:1024},hasTouch:true,isMobile:true}};
const sample=page=>page.evaluate(async()=>{const frames=[];await new Promise(resolve=>{let start=performance.now(),last=start;function tick(now){frames.push(now-last);last=now;if(now-start>=2200)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});frames.sort((a,b)=>a-b);return {p50:frames[Math.floor(frames.length*.5)],p95:frames[Math.floor(frames.length*.95)],count:frames.length,heap:performance.memory?.usedJSHeapSize??null,resources:performance.getEntriesByType('resource').map(r=>({name:r.name,bytes:r.transferSize}))};});
async function run(browser,engine,name,profile){
 const label=engine+'-'+name,ctx=await browser.newContext({...profile,recordVideo:{dir:out,size:profile.viewport}}),p=await ctx.newPage(),rec=p.video(),errors=[],requests=[];p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>requests.push(r.url()));
 const shot=(tag,opts={})=>p.screenshot({path:path.join(out,label+'-'+tag+'.png'),scale:'css',...opts});
 try{
  if(old){await p.goto(old.url+'/render',{waitUntil:'domcontentloaded'});await p.locator('.city-card img').first().evaluate(i=>i.decode());await shot('before');}
  await p.goto(host.url+'/render',{waitUntil:'domcontentloaded'});await p.waitForSelector('[data-city-weather]',{state:'attached'});
  await p.locator('.alley-layer img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  await p.locator('.city-card img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  await shot('after');await p.addStyleTag({content:'.collection-main{visibility:hidden!important}'}).then(async style=>{await shot('city-only');await style.evaluate(e=>e.remove());});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.equal(requests.some(u=>/\/render\/engines\/.*\.(js|mjs|wasm)/.test(u)),false);
  const before=await p.locator('[data-city-depth]').last().evaluate(e=>e.style.getPropertyValue('--alley-x'));
  if(profile.hasTouch){
   await p.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
   const front=p.locator('[data-city-depth]').last();
   await p.waitForFunction(layer=>scrollY>0&&parseFloat(layer.style.getPropertyValue('--alley-y'))>0,await front.elementHandle(),{timeout:5000});
   await shot('scrolled');
   assert.ok(parseFloat(await front.evaluate(e=>e.style.getPropertyValue('--alley-y')))>0,label);
   await p.evaluate(()=>scrollTo(0,0));
  }
  else{await p.mouse.move(profile.viewport.width-20,profile.viewport.height-20);await p.waitForTimeout(650);await shot('pointer-right');assert.notEqual(await p.locator('[data-city-depth]').last().evaluate(e=>e.style.getPropertyValue('--alley-x')),before);await p.mouse.move(20,30);await p.waitForTimeout(650);await shot('pointer-left');}
  const metrics=await sample(p);
  const cards=p.locator('.city-card');if(profile.viewport.width>=1100){const y=await cards.locator('.render-screen').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().top));assert.ok(Math.abs(y[0]-y[1])<=2,'card preview alignment');}
  for(const [i,id] of ['cyber-web-city','neon-zenith'].entries()){await cards.nth(i).scrollIntoViewIfNeeded();await cards.nth(i).screenshot({path:path.join(out,label+'-'+id+'.png')});assert.equal(await cards.nth(i).locator('.render-link').getAttribute('href'),'/render/'+id);}
  assert.equal(await p.locator('.collection-credits').count(),0);
  assert.equal(await p.locator('[data-city-pause],[data-render-motion]').count(),0);
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.body.hasAttribute('data-city-still'));await shot('reduced');await p.emulateMedia({reducedMotion:'no-preference'});await p.reload({waitUntil:'domcontentloaded'});await shot('reload');
  report.push({label,metrics,errors,videoCount:await p.locator('[data-render-video]').count(),engineRequests:requests.filter(u=>u.includes('/render/engines/')).length});
  assert.deepEqual(errors,[]);
 }finally{await ctx.close();await rec.saveAs(path.join(out,label+'.webm'));await rec.delete();}
}
try{for(const [engine,launcher] of Object.entries({chromium,webkit,firefox})){const b=await launcher.launch();try{for(const [name,p] of Object.entries(profiles)){if(engine!=='chromium'&&!['laptop','portrait'].includes(name))continue;try{await run(b,engine,name,engine==='firefox'?{...p,isMobile:false}:p);}catch(e){failures.push({engine,name,error:String(e.stack||e)});console.error(e);}}}finally{await b.close();}}}finally{await fs.writeFile(path.join(out,'report.json'),JSON.stringify({report,failures},null,2));for(const h of [host,old].filter(Boolean)){h.s.closeAllConnections();h.s.close();}}
if(failures.length)process.exitCode=1;
