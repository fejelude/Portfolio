// Records cold hash navigation, slow-module handoff, reload, re-entry.
const {chromium,firefox,webkit}=require('playwright');
const {createServer}=require('node:http');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),base=process.argv[2]?path.resolve(process.argv[2]):null;
const out=path.join(__dirname,'digital-workshop-results','initial-frame');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.mp4':'video/mp4','.json':'application/json'};
function serve(root){return createServer(async(req,res)=>{try{const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+(name==='/'?'/index.html':name));if(!file.startsWith(root+path.sep))throw Error('path');const bytes=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);}catch{res.writeHead(404).end();}});}
const url=s=>'http://127.0.0.1:'+s.address().port;
async function run(browser,origin,label,profile,enhanced,slow=false){
 const context=await browser.newContext({...profile,recordVideo:{dir:out,size:profile.viewport}});
 const page=await context.newPage(),video=page.video(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 let release,gate=new Promise(r=>{release=r;});
 let armed=slow;
 await context.route('**/*',async route=>{
  const u=route.request().url();if(!u.startsWith(origin))return route.abort();
  if(armed&&new URL(u).pathname==='/js/digital-workshop-city.mjs'){await gate;}
  return route.continue();
 });
 await context.addInitScript(()=>{
  window.firstCityFrames=[];
  const observer=new MutationObserver(records=>{
   for(const {target} of records){if(target.matches?.('.dw-city-paint')&&target.hasAttribute('data-city-ready')){
    const c=target.querySelector('canvas');window.firstCityFrames.push({at:performance.now(),...c.cityDiagnostics});
   }}
  });
  observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-city-ready']});
 });
 const shot=name=>page.screenshot({path:path.join(out,label+'-'+name+'.png'),scale:'css'});
 const first=()=>page.evaluate(()=>window.firstCityFrames[0]||null);
 const diag=()=>page.locator('.dw-city-canvas').evaluate(c=>c.cityDiagnostics);
 const reveal=()=>page.waitForFunction(()=>document.querySelector('.dw-city-paint')?.hasAttribute('data-city-ready')&&window.firstCityFrames.length,{},{timeout:60000});
 const jump=sel=>page.locator(sel).evaluate(el=>scrollTo({top:scrollY+el.getBoundingClientRect().top-innerHeight*.08,behavior:'instant'}));
 try{
  await page.goto(origin+'/#learning',{waitUntil:'domcontentloaded'});
  // Do not start a second scroll while the browser is still navigating to
  // the initial fragment. Check the actual cold landing before sampling.
  await page.waitForFunction(()=>{
   const r=document.querySelector('#learning').getBoundingClientRect();
   return r.top<innerHeight&&r.bottom>0;
  });
  if(slow){
   await page.waitForFunction(()=>{const c=document.querySelector('.dw-city-still');return c&&getComputedStyle(c).backgroundImage.includes('city-32026');});
   await page.evaluate(async()=>{const css=getComputedStyle(document.querySelector('.dw-city-still')).backgroundImage;const i=new Image();i.src=css.slice(5,-2);await i.decode();});
   assert.equal(await page.locator('.dw-city-paint').getAttribute('data-city-ready'),null);
   await shot('fallback');
   await page.waitForTimeout(700); // test-only: simulate delayed module delivery
   armed=false;release();
  }
  // Engines with WebGL disabled must keep the matching still visible.
  await page.waitForFunction(()=>['running','fallback'].includes(document.querySelector('.dw-city-canvas').dataset.cityState),null,{timeout:60000});
  if(await page.locator('.dw-city-canvas').getAttribute('data-city-state')==='fallback'){
   assert.equal(await page.evaluate(()=>!!document.createElement('canvas').getContext('webgl')),false,'an available GPU must produce a live city');
   assert.ok(!label.startsWith('chromium'),'software WebGL is required on Chromium');
   assert.equal(await page.locator('.dw-city-paint').getAttribute('data-city-ready'),null);
   assert.ok(await page.locator('.dw-city-still').isVisible());
   assert.deepEqual(errors,[]);await shot('no-webgl');console.log(label,'confirmed no WebGL, fallback visible');return;
  }
  await reveal();const initial=await first();assert.ok(initial);
  if(enhanced){assert.equal(initial.time,0);assert.equal(initial.cycleTime,0);assert.equal(initial.phase,'dawn');assert.equal(initial.weather.rain,0);assert.equal(initial.frames,1);}
  await shot('first-visible');await page.waitForTimeout(1100);
  const moving=await diag();assert.ok(moving.time>initial.time);await shot('moving');
  // The 8% inset used for the other jumps leaves part of the workshop visible.
  await page.locator('#goals').evaluate(el=>scrollTo({top:scrollY+el.getBoundingClientRect().top+16,behavior:'instant'}));
  await page.waitForFunction(()=>document.querySelector('.dw-city-canvas').dataset.cityState==='still');
  const frozen=await diag();await page.waitForTimeout(550);assert.equal((await diag()).frames,frozen.frames);
  // Snapshot the first advancing frame inside the page. A second locator
  // round trip can take several seconds while the GPU is drawing.
  await jump('#learning');
  const frame=await page.waitForFunction(t=>{
   const state=document.querySelector('.dw-city-canvas').cityDiagnostics;
   return state.time>t && {...state};
  },frozen.time);
  const resumed=await frame.jsonValue();await frame.dispose();
  assert.ok(resumed.time>=frozen.time&&resumed.time-frozen.time<2,JSON.stringify({frozen:frozen.time,resumed:resumed.time}));
  assert.equal(await page.evaluate(()=>window.firstCityFrames.length),1);
  await shot('reentry');
  await page.reload({waitUntil:'load'});
  // WebKit can restore the previous scroll position after DOMContentLoaded.
  // Let pageshow and the first layout complete before re-entering the section.
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  await jump('#learning');await reveal();const refreshed=await first();
  if(enhanced){assert.equal(refreshed.time,0);assert.equal(refreshed.cycleTime,0);assert.equal(refreshed.frames,1);}
  await shot('refresh');await page.waitForTimeout(500);
  assert.deepEqual(errors,[]);
  const result={label,initial,moving,frozen,resumed,refreshed,errors};await fs.writeFile(path.join(out,label+'.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({label,initial:initial.time,phase:initial.phase,refreshed:refreshed.time}));
 }finally{armed=false;release();await context.close();await video.saveAs(path.join(out,label+'.webm'));await video.delete();}
}
(async()=>{await fs.mkdir(out,{recursive:true});const servers=[serve(root),...(base?[serve(base)]:[])];await Promise.all(servers.map(s=>new Promise(r=>s.listen(0,'127.0.0.1',r))));
 const profiles={desktop:{viewport:{width:1440,height:900}},phone:{viewport:{width:390,height:844},hasTouch:true,isMobile:true},landscape:{viewport:{width:844,height:390},hasTouch:true,isMobile:true}};
 const failures=[];
 try{
  for(const [engine,launcher] of Object.entries({chromium,firefox,webkit})){
   const browser=await launcher.launch(engine==='chromium'?{args:['--enable-unsafe-swiftshader']}:engine==='firefox'?{firefoxUserPrefs:{'webgl.disabled':false,'webgl.force-enabled':true,'webgl.disable-fail-if-major-performance-caveat':true,'gfx.webrender.software':true}}:{});try{
    for(const [name,p] of Object.entries(profiles)){
     if(engine!=='chromium'&&name==='landscape')continue;
     const profile={...p,...(engine==='firefox'?{isMobile:false}:{})};
     for(const [kind,server,slow] of [['normal',servers[0],false],['slow',servers[0],true],...(engine==='chromium'&&servers[1]&&name!=='landscape'?[['baseline-slow',servers[1],true]]:[])]){
      try{await run(browser,url(server),engine+'-'+name+'-'+kind,profile,server===servers[0],slow);}catch(e){failures.push(engine+' '+name+' '+kind+': '+e.stack);console.error(failures.at(-1));}
     }
    }
   }finally{await browser.close();}
  }
 }finally{for(const s of servers)s.closeAllConnections();await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));}
 if(failures.length)throw Error(failures.join('\n'));
})().catch(e=>{console.error(e);process.exitCode=1;});
