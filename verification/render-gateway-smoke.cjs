const {chromium,firefox,webkit}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),base=process.argv[2],out=path.join(__dirname,'render-gateway-results');
const types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.mp4':'video/mp4','.json':'application/json','.woff':'font/woff','.woff2':'font/woff2'};
function server(dir){return http.createServer(async(req,res)=>{try{
 let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(name==='/')name='/index.html';
 if(!path.extname(name))name+='.html';
 const file=path.resolve(dir,'.'+name);if(!file.startsWith(dir+path.sep))throw Error('path');
 const data=await fs.readFile(file),headers={'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
 const range=req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
 if(range){const start=range[1]?Number(range[1]):Math.max(0,data.length-Number(range[2]));const end=range[1]&&range[2]?Math.min(Number(range[2]),data.length-1):data.length-1;
 if(start>end||start>=data.length){res.writeHead(416,{'Content-Range':'bytes */'+data.length});res.end();return;}
 res.writeHead(206,{...headers,'Content-Range':'bytes '+start+'-'+end+'/'+data.length,'Content-Length':end-start+1});res.end(req.method==='HEAD'?undefined:data.subarray(start,end+1));}
 else{res.writeHead(200,{...headers,'Content-Length':data.length});res.end(req.method==='HEAD'?undefined:data);}
 }catch{res.writeHead(404);res.end();}});}
const origin=s=>'http://127.0.0.1:'+s.address().port;
const profiles={desktop:{viewport:{width:1440,height:900}},phone:{viewport:{width:390,height:844},hasTouch:true,isMobile:true},landscape:{viewport:{width:844,height:390},hasTouch:true,isMobile:true},tablet:{viewport:{width:768,height:1024},hasTouch:true,isMobile:true}};
const stage='[data-render-stage]',video='[data-render-video]';
const position=async(page,selector)=>{await page.locator(selector).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));};
const snapshot=page=>page.locator(video).evaluate(v=>({time:v.currentTime,paused:v.paused,ready:v.readyState,src:v.getAttribute('src'),w:v.videoWidth,h:v.videoHeight,duration:v.duration,error:v.error?.code||null,revealed:v.parentElement.hasAttribute('data-render-playing'),tail:v.parentElement.hasAttribute('data-render-loop-tail')}));
async function metrics(page){return page.evaluate(async()=>{const intervals=[],longTasks=[];let o;try{o=new PerformanceObserver(l=>longTasks.push(...l.getEntries().map(e=>e.duration)));o.observe({type:'longtask',buffered:false});}catch{};await new Promise(resolve=>{let last=performance.now(),start=last;function frame(now){intervals.push(now-last);last=now;if(now-start<1500)requestAnimationFrame(frame);else resolve();}requestAnimationFrame(frame);});o?.disconnect();intervals.sort((a,b)=>a-b);return {median:intervals[Math.floor(intervals.length*.5)],p95:intervals[Math.floor(intervals.length*.95)],longTasks,heap:performance.memory?.usedJSHeapSize??null,resources:performance.getEntriesByType('resource').filter(x=>x.name.includes('/assets/render/')).map(x=>({name:x.name.split('/').at(-1),transfer:x.transferSize,duration:x.duration}))};});}
async function run(browser,engine,profileName,profile,host,baseline){
 const label=engine+'-'+profileName,context=await browser.newContext({...profile,recordVideo:{dir:out,size:profile.viewport}});
 const page=await context.newPage(),record=page.video(),errors=[],result={engine,profileName};page.on('pageerror',e=>errors.push(e.message));
 let release;const gate=new Promise(r=>release=r);
 let hold=true;
 await context.route('**/*',async r=>{const u=r.request().url();if(!u.startsWith(host))return r.abort();if(hold&&u.endsWith('/assets/render/render-preview.mp4'))await gate;return r.continue();});
 const shot=name=>page.screenshot({path:path.join(out,label+'-'+name+'.png'),scale:'css'});
 try{
 await page.goto(host+'/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('[data-render-video]'));
 assert.equal((await snapshot(page)).src,null,'no eager video');
 result.home=await metrics(page);
 await position(page,'#tourbillon');await page.waitForTimeout(500);
 await position(page,stage);
 await page.locator('.render-poster').evaluate(i=>i.decode());
 assert.equal((await snapshot(page)).revealed,false);assert.equal(await page.locator(video).evaluate(v=>getComputedStyle(v).opacity),'0');
 await shot('delayed-poster');
 hold=false;release();
 const supported=await page.locator(video).evaluate(v=>!!v.canPlayType('video/mp4; codecs="avc1.42E01E"'));
 result.h264=supported;
 if(supported){
 await page.waitForFunction(()=>document.querySelector('[data-render-stage]').hasAttribute('data-render-playing'),null,{timeout:25000});
 const first=await snapshot(page);assert.ok(first.ready>=2&&first.w===1280&&first.h===720&&first.duration>=7.9);
 assert.ok(await page.locator(video).evaluate(v=>v.muted&&v.loop&&v.playsInline));
 result.first=first;await shot('playing');
 await page.locator(video).evaluate(v=>{v.currentTime=v.duration-.6;});
 await page.waitForFunction(()=>{const v=document.querySelector('[data-render-video]');return v.currentTime<1&&!v.seeking;},null,{timeout:8000});
 result.loop=await snapshot(page);
 await position(page,'#sofra-project');await page.waitForFunction(()=>document.querySelector('[data-render-video]').paused);
 result.offscreen=await snapshot(page);await page.waitForTimeout(350);
 await position(page,stage);await page.waitForFunction(()=>!document.querySelector('[data-render-video]').paused);
 }else{await page.waitForTimeout(600);assert.equal((await snapshot(page)).revealed,false);}
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');
 await shot('gateway');result.stationary=await metrics(page);
 await position(page,'#render-gateway .render-motion');await page.locator('#render-gateway .render-motion').click();
 assert.equal((await snapshot(page)).paused,true);assert.equal(await page.locator('#render-gateway').getAttribute('data-render-active'),null);
 await page.locator('#render-gateway .render-motion').click();
 // Record continuous natural scroll in both directions at the three chapters.
 for(const reverse of [false,true]){
 const selectors=reverse?['#sofra-project','#tourbillon']:['#tourbillon','#sofra-project'];
 await position(page,selectors[0]);await page.waitForTimeout(350);
 await page.locator(selectors[1]).evaluate(el=>el.scrollIntoView({behavior:'smooth',block:'center'}));await page.waitForTimeout(1200);await shot(reverse?'reverse':'forward');
 }
 await position(page,'#render-gateway .render-link');await page.locator('#render-gateway .render-link').click();
 await page.waitForURL('**/render');assert.equal(await page.locator('h1').textContent(),'Render.');await shot('directory');
 await page.reload({waitUntil:'domcontentloaded'});assert.equal(await page.locator('h1').textContent(),'Render.');
 await page.goBack({waitUntil:'domcontentloaded'});assert.ok(page.url().startsWith(host+'/'));
 await page.goto(host+'/render',{waitUntil:'domcontentloaded'});await page.locator('.render-link').click();await page.waitForURL('**/#render-gateway');
 await page.emulateMedia({reducedMotion:'reduce'});await position(page,stage);
 await page.waitForFunction(()=>!document.querySelector('[data-render-stage]').hasAttribute('data-render-playing'));
 assert.equal((await snapshot(page)).paused,true);await shot('reduced');
 result.errors=errors;
 // Existing homepage has independent integrations; surface, don't suppress errors.
 assert.ok(!errors.some(e=>/render-gateway|renderMotionAllowed/.test(e)),errors.join('\n'));
 if(baseline){const b=await browser.newContext(profile);try{const p=await b.newPage();await p.route('**/*',r=>r.request().url().startsWith(baseline)?r.continue():r.abort());await p.goto(baseline+'/',{waitUntil:'domcontentloaded'});result.baselineHome=await metrics(p);}finally{await b.close();}}
 }finally{hold=false;release();await fs.writeFile(path.join(out,label+'.json'),JSON.stringify(result,null,2));await context.close();await record.saveAs(path.join(out,label+'.webm'));await record.delete();}
}

async function special(browser,engine,host){
 const ctx=await browser.newContext({viewport:{width:1280,height:800},recordVideo:{dir:out,size:{width:1280,height:800}}});
 const p=await ctx.newPage(),rec=p.video(),label=engine+'-cold-reload',observations=[];
 let release,gate,blocked=true;const reset=()=>{gate=new Promise(r=>release=r);blocked=true;};reset();
 await ctx.route('**/*',async r=>{if(!r.request().url().startsWith(host))return r.abort();if(blocked&&r.request().url().endsWith('/assets/render/render-preview.mp4'))await gate;return r.continue();});
 const show=async()=>{await position(p,stage);await p.locator('.render-poster').evaluate(i=>i.decode());assert.equal((await snapshot(p)).revealed,false);assert.equal(await p.locator(video).evaluate(v=>getComputedStyle(v).opacity),'0');};
 try{
 await p.goto(host+'/#render-gateway',{waitUntil:'domcontentloaded'});await show();
 await p.screenshot({path:path.join(out,label+'-poster.png')});blocked=false;release();
 const support=await p.locator(video).evaluate(v=>!!v.canPlayType('video/mp4; codecs="avc1.42E01E"'));
 if(support){await p.waitForFunction(()=>document.querySelector('[data-render-stage]').hasAttribute('data-render-playing'),null,{timeout:25000});observations.push(await snapshot(p));
 // Visibility-event simulation complements actual viewport suspension: browser
 // headless tabs do not reliably enter a physical OS background state.
 await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});assert.equal((await snapshot(p)).paused,true);
 await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await p.waitForFunction(()=>!document.querySelector('[data-render-video]').paused);
 }
 reset();await p.reload({waitUntil:'domcontentloaded'});await show();await p.screenshot({path:path.join(out,label+'-refresh.png')});blocked=false;release();
 if(support){await p.waitForFunction(()=>document.querySelector('[data-render-stage]').hasAttribute('data-render-playing'),null,{timeout:25000});observations.push(await snapshot(p));}
 }finally{blocked=false;release();await ctx.close();await rec.saveAs(path.join(out,label+'.webm'));await rec.delete();}
 const denied=await browser.newContext({viewport:{width:390,height:844}});try{
 await denied.addInitScript(()=>{const original=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.matches('[data-render-video]'))return Promise.reject(new DOMException('Blocked for test','NotAllowedError'));return original.call(this);};});
 const page=await denied.newPage();await page.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());await page.goto(host+'/#render-gateway',{waitUntil:'domcontentloaded'});await position(page,stage);
 await page.locator('.render-poster').evaluate(i=>i.decode());await page.waitForTimeout(700);assert.equal((await snapshot(page)).revealed,false);
 await page.screenshot({path:path.join(out,engine+'-autoplay-denied.png')});await page.locator('#render-gateway .render-link').click();await page.waitForURL('**/render');assert.equal(await page.locator('h1').textContent(),'Render.');
 }finally{await denied.close();}
 await fs.writeFile(path.join(out,label+'.json'),JSON.stringify({observations},null,2));
}

(async()=>{await fs.mkdir(out,{recursive:true});const servers=[server(root),...(base?[server(path.resolve(base))]:[])];await Promise.all(servers.map(s=>new Promise(r=>s.listen(0,'127.0.0.1',r))));const failures=[];
 try{for(const [engine,launcher] of Object.entries({chromium,firefox,webkit})){const browser=await launcher.launch(engine==='chromium'?{args:['--enable-unsafe-swiftshader']}:{});try{for(const [name,p] of Object.entries(profiles)){if(engine!=='chromium'&&['landscape','tablet'].includes(name))continue;const profile=engine==='firefox'?{...p,isMobile:false}:p;try{await run(browser,engine,name,profile,origin(servers[0]),servers[1]?origin(servers[1]):null);}catch(e){failures.push(engine+' '+name+': '+e.stack);console.error(failures.at(-1));}}try{await special(browser,engine,origin(servers[0]));}catch(e){failures.push(engine+' special: '+e.stack);console.error(failures.at(-1));}}finally{await browser.close();}}}
 finally{for(const s of servers)s.closeAllConnections();await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));}if(failures.length)throw Error(failures.join('\n'));
})().catch(e=>{console.error(e);process.exitCode=1;});
