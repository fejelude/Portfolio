const {chromium,firefox,webkit}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),base=process.argv.slice(2).find(x=>!x.startsWith('--')),out=path.join(__dirname,'render-gateway-results');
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
const stage='[data-render-stage]';
const position=async(page,selector)=>{await page.locator(selector).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));};
async function metrics(page){return page.evaluate(async()=>{const intervals=[],longTasks=[];let o;try{o=new PerformanceObserver(l=>longTasks.push(...l.getEntries().map(e=>e.duration)));o.observe({type:'longtask',buffered:false});}catch{};await new Promise(resolve=>{let last=performance.now(),start=last;function frame(now){intervals.push(now-last);last=now;if(now-start<1500)requestAnimationFrame(frame);else resolve();}requestAnimationFrame(frame);});o?.disconnect();intervals.sort((a,b)=>a-b);return {median:intervals[Math.floor(intervals.length*.5)],p95:intervals[Math.floor(intervals.length*.95)],longTasks,heap:performance.memory?.usedJSHeapSize??null,resources:performance.getEntriesByType('resource').filter(x=>x.name.includes('/assets/render/')).map(x=>({name:x.name.split('/').at(-1),transfer:x.transferSize,duration:x.duration}))};});}
async function run(browser,engine,profileName,profile,host,baseline){
 const label=engine+'-'+profileName,context=await browser.newContext({...profile,recordVideo:{dir:out,size:profile.viewport}});
 const page=await context.newPage(),record=page.video(),errors=[],result={engine,profileName};page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
 const shot=name=>page.screenshot({path:path.join(out,label+'-'+name+'.png'),scale:'css'});
 try{
 await page.goto(host+'/',{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('[data-render-video]').count(),0);
 assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(x=>x.name.endsWith('/harbour.mjs'))),false);
 result.home=await metrics(page);
 await position(page,stage);
 await page.locator('[data-line-ready]').waitFor();
 await shot('gateway');
 result.stationary=await metrics(page);
 await page.emulateMedia({reducedMotion:'reduce'});
 await position(page,stage);
 await page.waitForFunction(()=>!document.querySelector('[data-render-stage]').hasAttribute('data-line-running'));
 const pixels=()=>page.locator('.night-line').evaluate(c=>c.toDataURL());
 const tokyo=await pixels();
 await page.locator('[data-stop="1"]').click();
 const harbour=await pixels();
 assert.notEqual(harbour,tokyo);
 await page.locator('[data-stop="2"]').click();
 const shanghai=await pixels();
 assert.notEqual(harbour,shanghai);assert.equal(shanghai,await pixels());
 await page.locator('.line-train').click();
 assert.notEqual(shanghai,await pixels());
 await page.locator('.night-line').press('ArrowRight');
 await shot('train');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('[data-stop="0"]').click();
 await page.waitForFunction(()=>document.querySelector('[data-stop="0"]').getAttribute('aria-pressed')==='true');
 await position(page,'#sofra-project');
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await page.waitForFunction(()=>!document.querySelector('[data-render-stage]').hasAttribute('data-line-running'));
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
 await page.goto(host+'/render',{waitUntil:'domcontentloaded'});
 const back=page.locator('.collection-title > a.render-link[href="/#render-gateway"]');
 assert.equal(await back.count(),1,'one directory return link, independent of city exercise links');
 await back.click();await page.waitForURL('**/#render-gateway');
 await page.emulateMedia({reducedMotion:'reduce'});await position(page,stage);
 await page.locator('[data-line-ready]').waitFor();await shot('reduced');
 result.errors=errors;
 // Existing homepage has independent integrations; surface, don't suppress errors.
 assert.ok(!errors.some(e=>/render-gateway|renderMotionAllowed|night-line|harbour/.test(e)),errors.join('\n'));
 if(baseline){const b=await browser.newContext(profile);try{const p=await b.newPage();await p.route('**/*',r=>r.request().url().startsWith(baseline)?r.continue():r.abort());await p.goto(baseline+'/',{waitUntil:'domcontentloaded'});result.baselineHome=await metrics(p);}finally{await b.close();}}
 }finally{await fs.writeFile(path.join(out,label+'.json'),JSON.stringify(result,null,2));await context.close();await record.saveAs(path.join(out,label+'.webm'));await record.delete();}
}

async function special(browser,engine,host){
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 try{
  await page.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
  await page.goto(host+'/#render-gateway',{waitUntil:'domcontentloaded'});
  await position(page,stage);
  await page.locator('[data-line-ready]').waitFor();
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await page.locator(stage).getAttribute('data-line-running'),null);
  await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  await page.locator('[data-line-running]').waitFor();
  await page.reload({waitUntil:'domcontentloaded'});
  await position(page,stage);await page.locator('[data-line-ready]').waitFor();
  await page.screenshot({path:path.join(out,engine+'-reload.png')});
 }finally{await page.close()}
 const plain=await browser.newPage({javaScriptEnabled:false});
 try{
  await plain.goto(host+'/#render-gateway',{waitUntil:'domcontentloaded'});
  await plain.locator('#render-gateway .render-poster').scrollIntoViewIfNeeded();
  await plain.locator('#render-gateway .render-poster').evaluate(i=>i.decode());
  await plain.locator('#render-gateway .render-link').click();await plain.waitForURL('**/render');
 }finally{await plain.close()}
}

async function artwork(browser,engine,name,profile,host){
 const label=engine+'-'+name+'-art',ctx=await browser.newContext({...profile,recordVideo:{dir:out,size:profile.viewport}});
 const page=await ctx.newPage(),video=page.video();const evidence=[];
 await ctx.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
 const shot=n=>page.screenshot({path:path.join(out,label+'-'+n+'.png'),scale:'css'});
 const set=async(t)=>{await page.evaluate(t=>{const a=document.querySelector('#tourbillon .ft-card'),b=document.querySelector('#render-gateway .render-card'),c=document.querySelector('#sofra-project .sofra-feature');const center=e=>e.getBoundingClientRect().top+scrollY+e.offsetHeight/2;const start=center(t<=1?a:b),end=center(t<=1?b:c),p=t<=1?t:t-1;scrollTo({top:start+(end-start)*p-innerHeight/2,behavior:'instant'});},t);};
 const state=()=>page.evaluate(()=>{const s=document.querySelector('.render-future-sign'),r=s.getBoundingClientRect(),body=document.body;return {scroll:scrollY,gradient:body.style.getPropertyValue('--home-atmosphere-gradient'),overflow:document.documentElement.scrollWidth>innerWidth+1,sign:{width:r.width,height:r.height,animation:getComputedStyle(s.querySelector('.render-future-stroke')).animationName,opacity:getComputedStyle(s.querySelector('.render-future-stroke')).opacity}};});
 try{
 await page.goto(host+'/#render-gateway',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.body.hasAttribute('data-home-atmosphere'));
 await position(page,'#render-gateway .render-heading');await shot('initial-hash');
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.body.hasAttribute('data-home-atmosphere'));await position(page,'#render-gateway .render-heading');await shot('reload');
 await set(0);await page.waitForTimeout(300);await shot('daedalus');
 for(const [t,tag] of [[.65,'blue-amber'],[1,'render'],[1.5,'amber-pink'],[2,'sofra']]){
  await page.evaluate(t=>{const ids=t<=1?['#tourbillon .ft-card','#render-gateway .render-card']:['#render-gateway .render-card','#sofra-project .sofra-feature'];const y=ids.map(id=>{const e=document.querySelector(id);return e.getBoundingClientRect().top+scrollY+e.offsetHeight/2;});scrollTo({top:y[0]+(y[1]-y[0])*(t<=1?t:t-1)-innerHeight/2,behavior:'smooth'});},t);
  await page.waitForTimeout(850);await shot(tag);const s=await state();assert.ok(!s.overflow);evidence.push({tag,...s});
 }
 for(const t of [1.5,1,.5,0]){await set(t);await page.waitForTimeout(250);}
 await position(page,'#render-gateway .render-heading');
 const sign=page.locator('.render-future-sign');await sign.waitFor({state:'visible'});
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.render-future-stroke')).animationName==='render-future-ignite');
 await sign.screenshot({path:path.join(out,label+'-sign.png')});await page.waitForTimeout(3000);
 if(profile.hasTouch){await sign.tap();}else{await sign.hover();}
 await sign.screenshot({path:path.join(out,label+'-sign-interaction.png')});
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>getComputedStyle(document.querySelector('.render-future-stroke')).animationName==='none');await sign.screenshot({path:path.join(out,label+'-sign-reduced.png')});
 for(const t of [0,2,0,1,2,1])await set(t);
 await fs.writeFile(path.join(out,label+'.json'),JSON.stringify(evidence,null,2));
 }finally{await ctx.close();await video.saveAs(path.join(out,label+'.webm'));await video.delete();}
}

(async()=>{await fs.mkdir(out,{recursive:true});const servers=[server(root),...(base?[server(path.resolve(base))]:[])];await Promise.all(servers.map(s=>new Promise(r=>s.listen(0,'127.0.0.1',r))));const failures=[];
 try{for(const [engine,launcher] of Object.entries({chromium,firefox,webkit})){const browser=await launcher.launch(engine==='chromium'?{args:['--enable-unsafe-swiftshader']}:{});try{for(const [name,p] of Object.entries(profiles)){if(engine!=='chromium'&&['landscape','tablet'].includes(name))continue;const profile=engine==='firefox'?{...p,isMobile:false}:p;try{if(process.argv.includes('--art-only'))await artwork(browser,engine,name,profile,origin(servers[0]));else await run(browser,engine,name,profile,origin(servers[0]),servers[1]?origin(servers[1]):null);}catch(e){failures.push(engine+' '+name+': '+e.stack);console.error(failures.at(-1));}}try{if(!process.argv.includes('--art-only'))await special(browser,engine,origin(servers[0]));}catch(e){failures.push(engine+' special: '+e.stack);console.error(failures.at(-1));}}finally{await browser.close();}}}
 finally{for(const s of servers)s.closeAllConnections();await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));}if(failures.length)throw Error(failures.join('\n'));
})().catch(e=>{console.error(e);process.exitCode=1;});
