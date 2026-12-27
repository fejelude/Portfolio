const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium,firefox,webkit} = require('playwright');

const head=path.resolve(__dirname,'..');
const base=process.argv[2] ? path.resolve(process.argv[2]) : null;
const output=path.resolve(process.env.WORKSHOP_RESULTS||'verification/digital-workshop-results');
const mimes={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript',
  '.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff':'font/woff','.woff2':'font/woff2',
  '.mp4':'video/mp4','.json':'application/json'};
const profiles={
  desktop:{width:1440,height:900},
  phone:{width:390,height:844,mobile:true,dpr:3},
  landscape:{width:844,height:390,mobile:true,dpr:2},
  tablet:{width:820,height:1024,mobile:true,dpr:2},
  small:{width:320,height:640,mobile:true,dpr:2}
};
const expected=[
  ['Roblox Studio','Unity','Unreal Engine'],
  ['Visual Studio Code','GitHub','Rojo','Three.js','Cursor','ChatGPT','Claude','Gemini'],
  ['Luau','JavaScript','TypeScript','Python','C++','C#','Rust','GLSL'],
  ['Automotive Engineering','Horology','Architecture','Interactive Worlds','Digital Construction']
];
const groups=['engines','workflow','languages','experiments'];
const record=process.argv.includes('--record');
const cross=process.argv.includes('--cross-engine')||process.argv.includes('--local-cross');
const routes=[head,base].filter(Boolean).map(root=>createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(root+path.sep))throw Error('path');
    const bytes=await fs.readFile(file);
    res.writeHead(200,{'Content-Type':mimes[path.extname(file)]||'application/octet-stream'});
    res.end(bytes);
  }catch{res.writeHead(404).end();}
}));
const url=server=>'http://127.0.0.1:'+server.address().port;
const position=(page,selector,fraction)=>page.locator(selector).evaluate((node,p)=>window.scrollTo({
  top:scrollY+node.getBoundingClientRect().top-innerHeight*p,behavior:'instant'
}),fraction);
const photo=(page,name)=>page.screenshot({path:path.join(output,name+'.jpg'),type:'jpeg',quality:86,scale:'css'});
const canvasSelector='.dw-city-canvas';
const cityReady=page=>page.waitForFunction(()=>{
 const c=document.querySelector('.dw-city-canvas');
 return c?.cityDiagnostics?.frames>0 || c?.dataset.cityState==='fallback';
},null,{timeout:25000,polling:100});
const diagnostic=page=>page.locator(canvasSelector).evaluate(c=>c.cityDiagnostics||null);
const captureCity=async(page,name)=>{
 const data=await page.locator(canvasSelector).evaluate(c=>c.cityCapture?Promise.race([c.cityCapture(),new Promise(resolve=>setTimeout(()=>resolve(null),8000))]):c.toDataURL('image/png'));
 assert.ok(data?.startsWith('data:image/png;base64,'),'city capture was not produced');
 await fs.writeFile(path.join(output,name+'.png'),Buffer.from(data.split(',')[1],'base64'));
};
const staticState=page=>page.locator(canvasSelector).evaluate(c=>({state:c.dataset.cityState,time:c.cityDiagnostics?.time,frames:c.cityDiagnostics?.frames}));

const quantile=(values,q)=>+values.sort((a,b)=>a-b)[Math.floor((values.length-1)*q)].toFixed(2);

async function performanceSample(page,scroll=false){
  const data=await page.evaluate(scroll=>new Promise(resolve=>{
    const intervals=[],longTasks=[],framesAtStart=document.querySelector('.dw-city-canvas')?.cityDiagnostics?.frames??null;
    const observer=PerformanceObserver.supportedEntryTypes.includes('longtask')?
      new PerformanceObserver(list=>longTasks.push(...list.getEntries().map(e=>e.duration))):null;
    observer?.observe({type:'longtask'});
    const started=performance.now(),initial=scrollY;
    let last;
    function tick(now){
      if(last!==undefined)intervals.push(now-last);
      last=now;
      if(scroll)scrollTo({top:initial+Math.min(200,Math.max(0,(now-started)*.085)),behavior:'instant'});
      if(now-started<2400)requestAnimationFrame(tick);
      else{
        observer?.disconnect();
        resolve({intervals,longTasks,heapBytes:performance.memory?.usedJSHeapSize??null,cityFrames:framesAtStart===null?null:(document.querySelector('.dw-city-canvas').cityDiagnostics?.frames??framesAtStart)-framesAtStart});
      }
    }
    requestAnimationFrame(tick);
  }),scroll);
  return {samples:data.intervals.length,medianMs:quantile(data.intervals,.5),p95Ms:quantile(data.intervals,.95),
    longTasks:data.longTasks.length,heapBytes:data.heapBytes,cityFrames:data.cityFrames};
}

async function verify(browser,name,profile,engine){
  const {width,height,mobile=false,dpr=1}=profile;
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,
    hasTouch:mobile,isMobile:mobile&&engine!=='firefox'});
  const page=await context.newPage(),errors=[],cityWarnings=[];
  page.on('console',m=>{if(m.type()==='warning'&&/Workshop 3D unavailable|Workshop city draw failed/.test(m.text()))cityWarnings.push(m.text());});
  await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
  page.on('pageerror',error=>errors.push(error.message));
  try{
    const metrics={engine,name};
    if(base){
      await page.goto(url(routes[1]),{waitUntil:'domcontentloaded'});
      await position(page,'#learning',.08);
      await cityReady(page);
      await page.waitForTimeout(1900);
      metrics.before=await performanceSample(page);
      metrics.beforeCity=await diagnostic(page);
      await photo(page,engine+'-'+name+'-before');
      metrics.beforeScroll=await performanceSample(page,true);
    }
    await page.goto(url(routes[0]),{waitUntil:'domcontentloaded'});
    await position(page,'#learning',.08);
    await cityReady(page);
    await page.waitForFunction(()=>document.querySelector('#learning').hasAttribute('data-dw-running'));
    assert.equal(await page.locator('.dw-flight svg').count(),0);
    const start=await diagnostic(page),live=!!start;
    metrics.webgl=live;
    if(!live&&engine==='chromium')throw Error('Chromium must render real WebGL');
    if(live){
      assert.ok(start.staticTriangles>20000&&start.drawCalls>=8&&start.depthTest);
      await page.waitForFunction(time=>document.querySelector('.dw-city-canvas').cityDiagnostics.time>time+.2,start.time);
      const end=await diagnostic(page);
      assert.notDeepEqual(end.traffic,start.traffic);
      assert.ok(start.traffic.some(v=>v.mesh==='train')&&start.traffic.some(v=>v.mesh==='shuttle'));
      if(!mobile){
        const eye=end.eye;
        await page.mouse.move(width*.88,height*.35);
        await page.waitForTimeout(700);
        assert.notDeepEqual((await diagnostic(page)).eye,eye);
      }
      await captureCity(page,engine+'-'+name+'-geometry');
    }
    await position(page,'#learning',.08);
    await page.waitForTimeout(1900);
    metrics.after=await performanceSample(page);
    metrics.afterScroll=await performanceSample(page,true);
    metrics.city=await diagnostic(page);
    await photo(page,engine+'-'+name+'-after-entrance');
    const chapters=[];
    assert.equal(await page.locator('.dw-choice-art').count(),24);
    assert.equal(await page.locator('.dw-motion').getAttribute('aria-label'),'Pause workshop motion');
    assert.equal(await page.locator('#dw-experiments-title').textContent(),'Random Experiments');
    for(const [i,group] of groups.entries()){
      const card=page.locator('#dw-'+group);
      await position(page,'#dw-'+group,.17);
      await page.waitForFunction(group=>!document.querySelector('#dw-'+group+' canvas').hidden,group);
      const buttons=card.locator('.dw-choices button');
      assert.deepEqual((await buttons.allTextContents()).map(x=>x.trim()),expected[i]);
      if(name==='desktop'&&i===0){
        await page.waitForFunction(()=>document.body.hasAttribute('data-living-desktop'));
        await card.hover({position:{x:20,y:20}});
        const hover=card.locator('.living-decoration[data-lit]');
        await hover.waitFor({state:'attached'});
        assert.equal(await hover.evaluate(el=>el.offsetParent===el.parentElement),true);
      }
      for(const [j,label] of expected[i].entries()){
        const button=buttons.nth(j);
        if(mobile)await button.tap();
        else if(j===1){await button.focus();await button.press('Enter');}
        else await button.click();
        assert.equal(await button.getAttribute('aria-pressed'),'true',label);
        assert.equal(await card.locator('[aria-pressed="true"]').count(),1);
        assert.equal(await button.locator('.dw-choice-art').count(),1);
        const bounds=await button.boundingBox();assert.ok(bounds&&bounds.height>=44,label+' touch target');
        await page.waitForFunction(({group,j})=>{
          const image=document.querySelectorAll('#dw-'+group+' .dw-choices button')[j].querySelector('img');
          return !image||(image.complete&&image.naturalWidth>0);
        },{group,j});
        if(engine==='chromium'&&name==='desktop'){
          if(group==='languages'){
            await card.locator('details summary').click();
            await page.waitForFunction(()=>document.querySelector('#dw-languages [data-lang-status]').textContent==='Preview ready');
            await card.locator('details summary').click();
          }else await page.waitForTimeout(1600);
          await card.locator('.dw-display').screenshot({path:path.join(output,group+'-'+j+'.png')});
          await button.screenshot({path:path.join(output,'identity-'+group+'-'+j+'.png')});
        }
      }
      if(live)chapters.push((await diagnostic(page)).chapter);
      await photo(page,engine+'-'+name+'-after-'+group);
    }
    if(live)assert.ok(new Set(chapters.map(n=>Math.round(n*10))).size>1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
    await position(page,'#goals',-.1);
    await page.waitForFunction(()=>!document.querySelector('#learning').hasAttribute('data-dw-running'));
    const offscreen=await staticState(page);await page.waitForTimeout(350);assert.deepEqual(await staticState(page),offscreen);
    await position(page,'#learning',.08);
    await page.waitForFunction(()=>document.querySelector('#learning').hasAttribute('data-dw-running'));
    const pause=page.locator('.dw-motion');
    await pause.click();
    assert.equal(await pause.getAttribute('aria-pressed'),'true');
    await page.waitForFunction(()=>!document.querySelector('#learning').hasAttribute('data-dw-running'));
    await page.waitForTimeout(100);
    const still=await staticState(page);
    await page.waitForTimeout(350);
    assert.deepEqual(await staticState(page),still);
    await pause.click();
    assert.equal(await pause.getAttribute('aria-pressed'),'false');
    await page.waitForFunction(()=>document.querySelector('#learning').hasAttribute('data-dw-running'));
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(()=>!document.querySelector('#learning').hasAttribute('data-dw-running'));
    const hidden=await staticState(page);await page.waitForTimeout(350);assert.deepEqual(await staticState(page),hidden);
    await page.evaluate(()=>{
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(()=>document.querySelector('#learning').hasAttribute('data-dw-running'));
    const quiet=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
    try{
      const quietPage=await quiet.newPage();
      await quietPage.route('**/*',route=>route.request().url().startsWith(url(routes[0]))?route.continue():route.abort());
      await quietPage.goto(url(routes[0]),{waitUntil:'domcontentloaded'});
      await position(quietPage,'#dw-engines',.16);
      await cityReady(quietPage);
      await quietPage.waitForFunction(()=>!document.querySelector('#learning').hasAttribute('data-dw-running'),null,{polling:50});
      const quietCity=await staticState(quietPage);
      assert.ok(await quietPage.locator('.dw-motion').isHidden());
      assert.equal(await quietPage.locator('#learning').evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.animationName?.startsWith('dw-pixel-')).length),0);
      const rest=quietPage.locator('#dw-engines canvas');
      await rest.waitFor();
      const pixels=await rest.evaluate(canvas=>canvas.toDataURL());
      await quietPage.waitForTimeout(300);
      assert.equal(await rest.evaluate(canvas=>canvas.toDataURL()),pixels);
      assert.equal(await quietPage.locator('#learning').getAttribute('data-dw-running'),null);
      assert.deepEqual(await staticState(quietPage),quietCity);
      await photo(quietPage,engine+'-'+name+'-reduced-motion');
    }finally{await quiet.close();}
    assert.deepEqual(errors,[]);
    metrics.cityWarnings=cityWarnings;
    return metrics;
  }finally{await context.close();}
}

async function scrollRecording(browser,name,profile){
  const {width,height,mobile=false}=profile;
  const context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
    recordVideo:{dir:output,size:{width:mobile?390:1152,height:mobile?844:720}}});
  const page=await context.newPage(),video=page.video();
  await page.route('**/*',route=>route.request().url().startsWith(url(routes[0]))?route.continue():route.abort());
  try{
    await page.goto(url(routes[0]),{waitUntil:'domcontentloaded'});
    await position(page,'#learning',.76);
    await page.waitForTimeout(900);
    const scroll=async(selector,fraction,delay)=>{
      await page.locator(selector).evaluate((el,fraction)=>window.scrollTo({
        top:scrollY+el.getBoundingClientRect().top-innerHeight*fraction,behavior:'smooth'
      }),fraction);
      await page.waitForTimeout(delay);
    };
    // Begin in Commissions, then move well inside Workshop before waiting on lazy WebGL.
    await scroll('#learning',.12,1700);
    await position(page,'#learning',.08);await cityReady(page);await page.waitForTimeout(4500);
    if(!mobile){await page.mouse.move(width*.85,height*.32);await page.waitForTimeout(1500);await page.mouse.move(width*.2,height*.35);await page.waitForTimeout(1500);}
    for(const [i,group] of groups.entries()){
      await scroll('#dw-'+group,mobile?.02:.16,2100);
      const card=page.locator('#dw-'+group);
      for(let k=0;k<expected[i].length;k++){
        const button=card.locator('.dw-choices button').nth(k);
        if(mobile)await button.tap();else await button.click();
        await page.waitForTimeout(1050);
      }
    }
    await scroll('#goals',.10,2200);
    for(const group of [...groups].reverse())await scroll('#dw-'+group,mobile?.09:.18,2300);
    await scroll('#learning',.76,2200);
  }finally{
    await context.close();
    await video.saveAs(path.join(output,name+'-full-scroll.webm'));
    await video.delete();
  }
}


async function prototypeEvidence(browser){
 for(const [name,profile] of [['desktop',profiles.desktop],['phone',profiles.phone]]){
  for(const prototype of ['metropolis','megastructure','hybrid']){
   const {width,height,mobile=false}=profile;
   const context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
    recordVideo:{dir:output,size:{width:mobile?390:960,height:mobile?844:600}}});
   const page=await context.newPage(),video=page.video();
   try{
    await page.route('**/*',r=>r.request().url().startsWith(url(routes[0]))?r.continue():r.abort());
    await page.goto(url(routes[0])+'/?cityPrototype='+prototype+'&cityTier=1',{waitUntil:'domcontentloaded'});
    await position(page,'#learning',.04);await cityReady(page);
    const info=await diagnostic(page);assert.equal(info.prototype,prototype);
    await page.waitForTimeout(3500);await photo(page,name+'-prototype-'+prototype);await captureCity(page,name+'-prototype-'+prototype+'-geometry');
    await position(page,'#dw-experiments',.2);await page.waitForTimeout(1700);
    await fs.writeFile(path.join(output,name+'-prototype-'+prototype+'.json'),JSON.stringify(await diagnostic(page),null,2));
   }finally{await context.close();await video.saveAs(path.join(output,name+'-prototype-'+prototype+'.webm'));await video.delete();}
  }
 }
}
async function specialEvidence(browser){
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 try{
  const page=await context.newPage();await page.route('**/*',r=>r.request().url().startsWith(url(routes[0]))?r.continue():r.abort());
  await page.goto(url(routes[0])+'/?cityWire=1&cityTier=0',{waitUntil:'domcontentloaded'});
  await position(page,'#learning',.04);await cityReady(page);const diag=await diagnostic(page);
  assert.ok(diag.wire&&diag.tier==='low');await photo(page,'wireframe-low');await captureCity(page,'wireframe-geometry');
  const loss=await page.locator(canvasSelector).evaluate(c=>{const ext=c.getContext('webgl').getExtension('WEBGL_lose_context');if(!ext)return false;c.testContextLoss=ext;ext.loseContext();return true;});
  if(loss){
   await page.waitForFunction(()=>document.querySelector('.dw-city-canvas').dataset.cityState==='context-lost');
   await photo(page,'context-lost-fallback');
   await page.locator(canvasSelector).evaluate(c=>c.testContextLoss.restoreContext());
   await page.waitForFunction(()=>document.querySelector('.dw-city-canvas').dataset.cityState==='running');
   assert.ok(await diagnostic(page));await photo(page,'context-restored');
  }
  console.log('context-loss extension available:',loss);
 }finally{await context.close();}
 const fallback=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{
  await fallback.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(this.classList.contains('dw-city-canvas')&&type==='webgl')return null;return get.call(this,type,...args);};});
  const page=await fallback.newPage();await page.route('**/*',r=>r.request().url().startsWith(url(routes[0]))?r.continue():r.abort());
  await page.goto(url(routes[0]),{waitUntil:'domcontentloaded'});await position(page,'#learning',.04);await cityReady(page);
  assert.equal((await staticState(page)).state,'fallback');assert.equal(await diagnostic(page),null);
  await page.waitForTimeout(500);await photo(page,'phone-no-webgl-fallback');
  await position(page,'#dw-engines',.15);await page.waitForFunction(()=>!document.querySelector('#dw-engines canvas').hidden);
  await page.locator('#dw-engines button').nth(1).tap();assert.equal(await page.locator('#dw-engines button').nth(1).getAttribute('aria-pressed'),'true');
 }finally{await fallback.close();}
}


// Real-time desktop cycle; exact phase anchors on portrait and landscape.
// Offset is a localhost-only diagnostic and never used on the production site.
async function cycleEvidence(browser,name,profile,full){
 const {width,height,mobile=false,dpr=1}=profile;
 for(const offset of full?[0]:[0,30,60,90]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:mobile,isMobile:mobile,
   ...(full?{recordVideo:{dir:output,size:{width:960,height:600}}}:{})});
  const page=await context.newPage(),video=page.video(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.route('**/*',r=>r.request().url().startsWith(url(routes[0]))?r.continue():r.abort());
   await page.goto(url(routes[0])+'/?cityPhase='+offset+(full?'':'&cityTier=1'),{waitUntil:'domcontentloaded'});
   await position(page,'#learning',.04);await cityReady(page);
   assert.ok(await diagnostic(page),'phase evidence requires WebGL');
   const targets=full?[0,30,60,90,120,140,174]:[0],observations=[];
   for(const target of targets){
    await page.waitForFunction(t=>document.querySelector('.dw-city-canvas').cityDiagnostics?.time>=t,target,{timeout:180000,polling:100});
    const d=await diagnostic(page),phase=['dawn','daylight','sunset','midnight'][Math.floor(((target+offset)%120)/30)];
    assert.equal(d.phase,phase);
    if(full&&target===90)assert.ok(d.weather.rain>.8&&d.weather.wetness>.8);
    if(full&&target===140)assert.ok(d.weather.rain<.1&&d.weather.wetness>.2);
    if(full&&target===174)assert.ok(d.weather.rain<.1&&d.weather.wetness<.1);
    await photo(page,name+'-cycle-'+phase+'-'+target+'-'+offset);
    await captureCity(page,name+'-cycle-'+phase+'-'+target+'-'+offset+'-geometry');
    observations.push(d);
   }
   if(full){const before=await diagnostic(page);assert.ok(before.time>=120);
    await page.locator('.dw-motion').click();await page.waitForTimeout(350);
    const frozen=await staticState(page);await page.waitForTimeout(800);assert.deepEqual(await staticState(page),frozen);
   }
   assert.deepEqual(errors,[]);
   await fs.writeFile(path.join(output,name+'-cycle-'+offset+'.json'),JSON.stringify(observations,null,2));
  }finally{await context.close();if(video){await video.saveAs(path.join(output,name+'-full-day-night.webm'));await video.delete();}}
 }
}


// Matched rainy-night pipeline studies on the actual page. The local diagnostics
// select the same phase, weather and fixed quality; production remains adaptive.
async function nextGenEvidence(browser){
 const metrics=[];
 for(const [name,profile] of [['desktop',profiles.desktop],['phone',profiles.phone],['landscape',profiles.landscape],['tablet',profiles.tablet]]){
  const {width,height,mobile=false,dpr=1}=profile;
  const modes=name==='desktop'?['baseline','direct','post','auto','adaptive-base','adaptive']:['auto','adaptive-base','adaptive'];
  for(const mode of modes){
   if((mode==='baseline'||mode==='adaptive-base')&&!base)continue;
   const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:mobile,isMobile:mobile,
     ...(mode==='auto'&&name==='desktop'?{recordVideo:{dir:output,size:{width:960,height:600}}}:{})});
   const page=await context.newPage(),video=page.video(),errors=[],warnings=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')warnings.push(m.text());});
   try{
    const isBase=mode==='baseline'||mode==='adaptive-base';
    const adaptive=mode.startsWith('adaptive');
    const server=isBase?routes[1]:routes[0];
    await page.route('**/*',r=>r.request().url().startsWith(url(server))?r.continue():r.abort());
    await page.goto(url(server)+'/?cityPhase=90&cityWeather=80'+(adaptive?'':'&cityTier='+(name==='desktop'?2:1))+'&cityPipeline='+(adaptive?'auto':mode),{waitUntil:'domcontentloaded'});
    await position(page,'#learning',.04);await cityReady(page);
    const d=await diagnostic(page);assert.ok(d,'WebGL is required for pipeline evidence');
    if(!isBase){
     assert.ok(d.weather.rain>.9&&d.weather.wetness>.9&&d.rainLines>0&&d.traffic.some(v=>v.mesh==='car'));
     if(!adaptive)assert.equal(d.post,name==='desktop'&&mode!=='direct');
     if(name==='desktop'&&mode==='auto')assert.ok(d.reflection?.width>0&&d.reflection?.height>0);
     if(mode==='post'||mode==='direct')assert.equal(d.reflection,null);
    }
    await photo(page,name+'-rain-'+mode);
    await captureCity(page,name+'-rain-'+mode+'-geometry');
    if(adaptive)await page.waitForTimeout(2200);
    const stationary=await performanceSample(page),scroll=await performanceSample(page,true);
    await position(page,'#dw-workflow',.10);await page.waitForTimeout(1400);
    await photo(page,name+'-street-'+mode);
    await captureCity(page,name+'-street-'+mode+'-geometry');
    if(mode==='auto'&&name==='desktop'){
     await page.waitForTimeout(6500);await position(page,'#dw-experiments',.12);await page.waitForTimeout(2000);
     await position(page,'#goals',.15);await page.waitForTimeout(1200);await position(page,'#learning',.10);await page.waitForTimeout(1500);
    }
    assert.deepEqual(errors,[]);
    metrics.push({name,mode,initial:d,final:await diagnostic(page),stationary,scroll,warnings});
    console.log(JSON.stringify({name,mode,stationary,scroll,initial:d}));
   }finally{await context.close();if(video){await video.saveAs(path.join(output,'rainy-night-scroll.webm'));await video.delete();}await fs.writeFile(path.join(output,'next-gen-metrics.json'),JSON.stringify(metrics,null,2));}
  }
 }
}

(async()=>{
  await fs.mkdir(output,{recursive:true});
  await Promise.all(routes.map(server=>new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))));
  const shard=process.env.WORKSHOP_SHARD;
  const engines=cross?{chromium,firefox,webkit}:{chromium};
  if(process.argv.includes('--local-cross'))delete engines.webkit;
  const results=[],failures=[];
  try{
    if(process.argv.includes('--nextgen-only')){
      const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
      try{await nextGenEvidence(browser);}catch(e){failures.push('next-generation: '+e.stack);console.error(failures.at(-1));}finally{await browser.close();}
    }
    if(process.argv.includes('--cycle-only')){
      const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
      try{for(const [name,profile,full] of [['desktop',profiles.desktop,true],['phone',profiles.phone,false],['landscape',profiles.landscape,false]]){
        try{await cycleEvidence(browser,name,profile,full);}catch(e){failures.push(name+' cycle: '+e.stack);console.error(failures.at(-1));}
      }}finally{await browser.close();}
    }
    for(const [engine,launcher] of (process.argv.includes('--cycle-only')||process.argv.includes('--nextgen-only')?[]:Object.entries(engines))){
      if(shard&&engine!==shard.split('-')[0])continue;
      const browser=await launcher.launch(engine==='chromium'?{args:['--enable-unsafe-swiftshader']}:engine==='firefox'?{firefoxUserPrefs:{'webgl.disabled':false,'webgl.force-enabled':true,'webgl.disable-fail-if-major-performance-caveat':true,'gfx.webrender.software':true}}:{});
      try{
        if(!process.argv.includes('--record-only')&&shard!=='chromium-recordings'){
          const selected=engine==='chromium'?Object.entries(profiles):Object.entries(profiles).slice(0,2);
          for(const [name,profile] of selected){
            if(shard==='chromium-desktop'&&name!=='desktop')continue;
            if(shard==='chromium-touch'&&name==='desktop')continue;
            try{results.push(await verify(browser,name,profile,engine));console.log(JSON.stringify(results.at(-1)));}
            catch(e){failures.push(engine+' '+name+': '+e.stack);console.error(failures.at(-1));}
            await fs.writeFile(path.join(output,'metrics.json'),JSON.stringify(results,null,2)+'\n');
          }
        }
        if(record&&engine==='chromium'&&(!shard||shard==='chromium-recordings')){
          for(const [name,fn] of [['desktop recording',()=>scrollRecording(browser,'desktop',profiles.desktop)],['phone recording',()=>scrollRecording(browser,'phone',profiles.phone)],['prototypes',()=>prototypeEvidence(browser)],['fallback/wireframe',()=>specialEvidence(browser)]]){
            try{await fn();}catch(e){failures.push(name+': '+e.stack);console.error(failures.at(-1));}
          }
        }
      }finally{await browser.close();}
    }
  }finally{
    await fs.writeFile(path.join(output,'metrics.json'),JSON.stringify(results,null,2)+'\n');
    for(const server of routes)server.close();
    await fs.writeFile(path.join(output,'failures.json'),JSON.stringify(failures,null,2));
  }
  if(failures.length)throw Error(failures.length+' browser checks failed');
})().catch(error=>{console.error(error);process.exitCode=1;});
