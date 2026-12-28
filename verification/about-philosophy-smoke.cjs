/* Matched real homepage recordings, before and after, from Git worktrees.
   Run: node verification/home-atmosphere-smoke.cjs /path/to/baseline [--chromium-only] */
const {chromium,firefox,webkit,devices}=require('playwright');
const {createServer}=require('node:http');
const {readFile,mkdir}=require('node:fs/promises');
const assert=require('node:assert/strict'),path=require('node:path');
const current=path.resolve(__dirname,'..'),baseline=path.resolve(process.argv[2]||current);
const out=path.join(__dirname,'about-philosophy-results');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.mp4':'video/mp4','.webm':'video/webm','.woff':'font/woff','.woff2':'font/woff2','.json':'application/json'};
function serverFor(root){return createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
 if(!file.startsWith(root+path.sep))throw Error('path');
 const data=await readFile(file),type=mime[path.extname(file)]||'application/octet-stream';
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 if(range){const start=Number(range[1]),end=Math.min(data.length-1,range[2]?Number(range[2]):data.length-1);
  if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+data.length});return res.end();}
  res.writeHead(206,{'Content-Type':type,'Content-Range':'bytes '+start+'-'+end+'/'+data.length,'Accept-Ranges':'bytes','Content-Length':end-start+1});return res.end(data.subarray(start,end+1));}
 res.writeHead(200,{'Content-Type':type,'Content-Length':data.length,'Accept-Ranges':'bytes'});res.end(data);
 }catch{res.writeHead(404);res.end();}});}

async function inspect(browser,profile,label,url,enhanced){
 // Keep the screenshots and viewport at full resolution. Bound the concurrent video encoder.
 const videoSize=profile.viewport.width>960?{width:960,height:600}:profile.viewport;
 const context=await browser.newContext({...profile,recordVideo:{dir:path.join(out,'raw'),size:videoSize}});
 const page=await context.newPage(),video=page.video(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 try{
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';});
  await page.waitForFunction(()=>document.body.hasAttribute('data-home-atmosphere'));
  const group=page.locator('#about .stats-row');
  const snap=async name=>page.screenshot({timeout:60000,path:path.join(out,label+'-'+name+'.png')});
  const jump=async selector=>{await page.locator(selector).scrollIntoViewIfNeeded();await page.waitForTimeout(200);};
  await jump('#about .profile-header');await snap('entrance');
  await jump('#about .about-philosophy');await snap('quote');
  await group.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);await snap('closing');
  const geometry=await page.evaluate(()=>{
   const r=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom};};
   const rows=[...document.querySelectorAll('#about .stat')];
   return {rows:rows.map(e=>({row:r(e),copy:e.querySelector('.philosophy-copy')?r(e.querySelector('.philosophy-copy')):null,art:e.querySelector('.philosophy-art')?r(e.querySelector('.philosophy-art')):null})),width:document.documentElement.scrollWidth,viewport:innerWidth,section:document.querySelector('#about').getBoundingClientRect().height,stats:document.querySelector('#about .stats-row').getBoundingClientRect().height};
  });
  assert.ok(geometry.width<=geometry.viewport+1);
  if(enhanced){
   assert.equal(geometry.rows.length,3);
   for(const b of geometry.rows){assert.ok(b.copy.right<=b.art.x+1&&b.art.right<=b.row.right+1,JSON.stringify(b));assert.ok(b.art.w>=50);}
   const rows=group.locator('[data-philosophy-art]');
   for(let i=0;i<3;i++){
    const row=rows.nth(i);await row.scrollIntoViewIfNeeded();
    await row.evaluate(el=>{el.dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));});
    await page.waitForFunction(i=>document.querySelectorAll('[data-philosophy-art]')[i].hasAttribute('data-philosophy-active'),i,{polling:50});
    const get=()=>row.evaluate(el=>el.querySelector('.philosophy-art').getAnimations({subtree:true}).filter(a=>a.animationName?.startsWith('philosophy-')).map(a=>({name:a.animationName,t:a.currentTime,state:a.playState})));
    if(profile.hasTouch)await row.tap();else{await page.mouse.move(1,1);await row.hover();}
    await page.waitForTimeout(150);const a=await get();assert.ok(a.length>0);
    // A busy software compositor can present the same frame twice. Wait for
    // a real advance and fail if the active animation has stopped entirely.
    await page.waitForFunction(({i,a})=>{
      const row=document.querySelectorAll('[data-philosophy-art]')[i];
      return row.querySelector('.philosophy-art').getAnimations({subtree:true})
        .some(v=>a.some(prev=>prev.name===v.animationName&&v.currentTime>prev.t));
    },{i,a},{timeout:10000});
    await snap('art-'+i+'-motion');await page.waitForTimeout(950);await snap('art-'+i+'-middle');
    await page.waitForTimeout(2500);await snap('art-'+i+'-rest');
   }
   await group.scrollIntoViewIfNeeded();
   const perf=await page.evaluate(()=>new Promise(resolve=>{let start,prev;const times=[];function f(t){if(start===undefined)start=t;if(prev!==undefined)times.push(t-prev);prev=t;if(t-start<1600)requestAnimationFrame(f);else{times.sort((a,b)=>a-b);resolve({frames:times.length,p95:times[Math.floor(times.length*.95)],longGaps:times.filter(v=>v>34).length});}}requestAnimationFrame(f);}));
   console.log(label,'frame sample',JSON.stringify(perf));
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.waitForFunction(()=>!document.querySelector('[data-philosophy-active]'),null,{polling:50});
   assert.equal(await group.evaluate(e=>e.getAnimations({subtree:true}).filter(a=>a.animationName?.startsWith('philosophy-')).length),0);
   await snap('reduced-motion');
   await page.emulateMedia({reducedMotion:'no-preference'});
   await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
   await page.waitForFunction(()=>!document.querySelector('[data-philosophy-active]'),null,{polling:50});
   assert.equal(await group.evaluate(e=>e.getAnimations({subtree:true}).filter(a=>a.animationName?.startsWith('philosophy-')).length),0);
  }
  await jump('#roblox-creations .rc-header');await snap('exit');
  await page.locator('#sofra-project .sofra-feature').scrollIntoViewIfNeeded();await page.waitForTimeout(200);await snap('sofra-boundary');
  assert.equal(await page.locator('[data-particle-portrait]').count(),1);assert.equal(await page.locator('[data-about-passengers]').count(),1);
  assert.equal(await page.locator('[data-about-tokyo]').count(),1);
  console.log(label,JSON.stringify({geometry,errors}));
  return geometry;
 }finally{await context.close();await video?.saveAs(path.join(out,label+'.webm'));await video?.delete();}
}
(async()=>{
 await mkdir(out,{recursive:true});
 const a=serverFor(baseline),b=serverFor(current);
 await Promise.all([new Promise(r=>a.listen(0,'127.0.0.1',r)),new Promise(r=>b.listen(0,'127.0.0.1',r))]);
 const url=s=>'http://127.0.0.1:'+s.address().port;
 let failures=[];
 try{
 const cases=[[chromium,{viewport:{width:1440,height:900}},'desktop'],[chromium,{viewport:{width:390,height:844},hasTouch:true,isMobile:true},'phone-portrait'],[chromium,{viewport:{width:844,height:390},hasTouch:true,isMobile:true},'phone-landscape'],[chromium,{viewport:{width:320,height:640},hasTouch:true,isMobile:true},'small-phone']];
 for(const [engine,profile,name] of cases){const browser=await engine.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
  const before=await inspect(browser,profile,name+'-before',url(a),false);
  const after=await inspect(browser,profile,name+'-after',url(b),true);
  assert.ok(Math.abs((after.section-before.section)-(after.stats-before.stats))<=3,'only the closing group may change section height');
 }catch(e){failures.push(name+': '+e.stack);console.error(failures.at(-1));}finally{await browser.close();}}
 if(failures.length)throw Error(failures.length+' profiles failed');
 }finally{a.closeAllConnections();b.closeAllConnections();await Promise.all([new Promise(r=>a.close(r)),new Promise(r=>b.close(r))]);}
})().catch(e=>{console.error(e);process.exitCode=1;});
