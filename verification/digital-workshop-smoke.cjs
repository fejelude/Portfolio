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
  tablet:{width:820,height:1024,mobile:true,dpr:2}
};
const expected=[
  ['Roblox Studio','Unity','Unreal Engine'],
  ['Visual Studio Code','GitHub','Rojo','Three.js','Cursor','ChatGPT','Claude','Gemini'],
  ['Automotive Engineering','Horology','Architecture','Interactive Worlds','Digital Construction']
];
const groups=['engines','workflow','experiments'];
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
const skylineReady=page=>page.waitForFunction(()=>{
  const image=document.querySelector('.dw-skyline img');
  return image?.complete&&image.naturalWidth>0;
});
const quantile=(values,q)=>+values.sort((a,b)=>a-b)[Math.floor((values.length-1)*q)].toFixed(2);

async function performanceSample(page){
  const data=await page.evaluate(()=>new Promise(resolve=>{
    const intervals=[],longTasks=[];
    const observer=PerformanceObserver.supportedEntryTypes.includes('longtask')?
      new PerformanceObserver(list=>longTasks.push(...list.getEntries().map(e=>e.duration))):null;
    observer?.observe({type:'longtask'});
    const started=performance.now();
    let last;
    function tick(now){
      if(last!==undefined)intervals.push(now-last);
      last=now;
      if(now-started<1200)requestAnimationFrame(tick);
      else{
        observer?.disconnect();
        resolve({intervals,longTasks,heapBytes:performance.memory?.usedJSHeapSize??null});
      }
    }
    requestAnimationFrame(tick);
  }));
  return {samples:data.intervals.length,medianMs:quantile(data.intervals,.5),p95Ms:quantile(data.intervals,.95),
    longTasks:data.longTasks.length,heapBytes:data.heapBytes};
}

async function verify(browser,name,profile,engine){
  const {width,height,mobile=false,dpr=1}=profile;
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,
    hasTouch:mobile,isMobile:mobile&&engine!=='firefox'});
  const page=await context.newPage(),errors=[];
  await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
  page.on('pageerror',error=>errors.push(error.message));
  try{
    const metrics={engine,name};
    if(base&&engine==='chromium'){
      await page.goto(url(routes[1]),{waitUntil:'domcontentloaded'});
      await position(page,'#learning',.08);
      await page.waitForTimeout(1900);
      metrics.before=await performanceSample(page);
      await photo(page,name+'-before');
    }
    await page.goto(url(routes[0]),{waitUntil:'domcontentloaded'});
    await position(page,'#learning',.08);
    await skylineReady(page);
    await page.waitForFunction(()=>document.querySelector('#learning').hasAttribute('data-dw-running'));
    assert.equal(await page.locator('.dw-flight svg').count(),4);
    const orientation=mobile&&height>width&&width<=650?'portrait':'wide';
    assert.match(await page.locator('.dw-skyline img').evaluate(img=>img.currentSrc),new RegExp('city-'+orientation+'\\.webp$'));
    const plane=page.locator('.dw-aircraft').first();
    const start=await plane.getAttribute('style');
    await page.waitForFunction(start=>document.querySelector('.dw-aircraft').getAttribute('style')!==start,start);
    await page.waitForTimeout(1900);
    metrics.after=await performanceSample(page);
    if(engine==='chromium')await photo(page,name+'-after-entrance');
    const tints=[];
    for(const [i,group] of groups.entries()){
      const card=page.locator('#dw-'+group);
      await position(page,'#dw-'+group,.17);
      await page.waitForFunction(group=>!document.querySelector('#dw-'+group+' canvas').hidden,group);
      const buttons=card.locator('button');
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
        await page.waitForFunction(({group,j})=>{
          const image=document.querySelectorAll('#dw-'+group+' .dw-choices button')[j].querySelector('img');
          return !image||(image.complete&&image.naturalWidth>0);
        },{group,j});
        if(engine==='chromium'&&name==='desktop'){
          await page.waitForTimeout(1600);
          await card.locator('.dw-display').screenshot({path:path.join(output,group+'-'+j+'.png')});
        }
      }
      tints.push(await page.locator('.dw-city').evaluate(el=>el.style.getPropertyValue('--dw-tint')));
      if(engine==='chromium')await photo(page,name+'-after-'+group);
    }
    assert.ok(new Set(tints).size>1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
    await position(page,'#goals',-.1);
    await page.waitForFunction(()=>!document.querySelector('#learning').hasAttribute('data-dw-running'));
    await position(page,'#learning',.08);
    await page.waitForFunction(()=>document.querySelector('#learning').hasAttribute('data-dw-running'));
    const pause=page.locator('.dw-motion');
    await pause.click();
    assert.equal(await pause.getAttribute('aria-pressed'),'true');
    await page.waitForFunction(()=>!document.querySelector('#learning').hasAttribute('data-dw-running'));
    await page.waitForTimeout(100);
    const still=await plane.getAttribute('style');
    await page.waitForTimeout(250);
    assert.equal(await plane.getAttribute('style'),still);
    await pause.click();
    assert.equal(await pause.getAttribute('aria-pressed'),'false');
    await page.waitForFunction(()=>document.querySelector('#learning').hasAttribute('data-dw-running'));
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(()=>!document.querySelector('#learning').hasAttribute('data-dw-running'));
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
      await quietPage.locator('.dw-aircraft').first().waitFor();
      assert.ok(await quietPage.locator('.dw-motion').isHidden());
      const rest=quietPage.locator('#dw-engines canvas');
      await rest.waitFor();
      const pixels=await rest.evaluate(canvas=>canvas.toDataURL());
      await quietPage.waitForTimeout(300);
      assert.equal(await rest.evaluate(canvas=>canvas.toDataURL()),pixels);
      assert.equal(await quietPage.locator('#learning').getAttribute('data-dw-running'),null);
    }finally{await quiet.close();}
    assert.deepEqual(errors,[]);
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
    await skylineReady(page);
    const scroll=async(selector,fraction,delay)=>{
      await page.locator(selector).evaluate((el,fraction)=>window.scrollTo({
        top:scrollY+el.getBoundingClientRect().top-innerHeight*fraction,behavior:'smooth'
      }),fraction);
      await page.waitForTimeout(delay);
    };
    await scroll('#learning',.12,2400);
    for(const [index,group] of groups.entries()){
      await scroll('#dw-'+group,mobile?.02:.16,1100);
      // Engine time advances only as the currently visible canvas is painted.
      // Watch the real auto-cycle return to the first item before continuing.
      for(const label of [...expected[index].slice(1),expected[index][0]]){
        await page.locator('#dw-'+group+' button').filter({hasText:label})
          .and(page.locator('[aria-pressed=true]')).waitFor({timeout:12000});
      }
    }
    await scroll('#goals',.10,1800);
    for(const group of [...groups].reverse())await scroll('#dw-'+group,mobile?.09:.18,1550);
    await scroll('#learning',.76,2400);
  }finally{
    await context.close();
    await video.saveAs(path.join(output,name+'-full-scroll.webm'));
    await video.delete();
  }
}

(async()=>{
  await fs.mkdir(output,{recursive:true});
  await Promise.all(routes.map(server=>new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))));
  const engines=cross?{chromium,firefox,webkit}:{chromium};
  if(process.argv.includes('--local-cross'))delete engines.webkit;
  const results=[];
  try{
    for(const [engine,launcher] of Object.entries(engines)){
      const browser=await launcher.launch(engine==='chromium'?{args:['--enable-unsafe-swiftshader']}:{});
      try{
        if(!process.argv.includes('--record-only')){
          const selected=engine==='chromium'?Object.entries(profiles):Object.entries(profiles).slice(0,2);
          for(const [name,profile] of selected){
            results.push(await verify(browser,name,profile,engine));
            console.log(JSON.stringify(results.at(-1)));
          }
        }
        if(record&&engine==='chromium'){
          await scrollRecording(browser,'desktop',profiles.desktop);
          await scrollRecording(browser,'phone',profiles.phone);
        }
      }finally{await browser.close();}
    }
  }finally{
    await fs.writeFile(path.join(output,'metrics.json'),JSON.stringify(results,null,2)+'\n');
    for(const server of routes)server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
