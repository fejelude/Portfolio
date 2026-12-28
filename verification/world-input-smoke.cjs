// Run against a local server. Requires Playwright; optional CHROMIUM_PATH.
const{chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8882';
assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  for(const viewport of [{width:390,height:844},{width:1280,height:800}]){
   const context=await browser.newContext({viewport,hasTouch:viewport.width<600,reducedMotion:'reduce'});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
   const visit=async id=>{await page.goto(base+'/interactives/'+id+'.html',{waitUntil:'domcontentloaded'});await page.locator('#iw-stage[aria-busy="false"]').waitFor();if(id==='os'&&await page.locator('#iw-stage .iw-3d').count())await click('Use computer');await page.locator('#iw-stage '+(id==='os'?'.iw-os':'canvas')).waitFor()};
   const set=async(label,value)=>page.getByLabel(label,{exact:true}).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},value);
   const click=name=>page.getByRole('button',{name,exact:true}).click();
   const canvas=page.locator('#iw-stage > canvas');
   for(const id of ['lab','universe']){
    await visit(id);if(await page.locator('#iw-controls-guide').count())assert.equal(await canvas.getAttribute('aria-describedby'),'iw-controls-guide');
    const wheel=(delta,ctrl=false)=>canvas.evaluate((el,{delta,ctrl})=>el.dispatchEvent(new WheelEvent('wheel',{deltaY:delta,ctrlKey:ctrl,cancelable:true,bubbles:true})),{delta,ctrl});
    const horizontal=page.getByLabel('Orbit horizontal',{exact:true});
    const priorScene=id==='lab'?await canvas.screenshot():null;
    await set('Orbit horizontal','90');
    if(priorScene)assert.notDeepEqual(await canvas.screenshot(),priorScene);
    assert.equal(await horizontal.inputValue(),'90');
    await set('Orbit vertical','20');
    assert.equal(await page.getByLabel('Orbit vertical',{exact:true}).inputValue(),'20');
    await click('Reset view');
    assert.notEqual(await horizontal.inputValue(),'90');
    await page.locator('#iw-pause').focus();
    const zoom=page.getByLabel('Zoom',{exact:true}),before=await zoom.inputValue();
    assert.equal(await wheel(-100),true,'unfocused wheel is not cancelled');
    assert.equal(await zoom.inputValue(),before);
    await canvas.focus();
    assert.equal(await wheel(-100,true),true,'modified wheel left to browser');
    assert.equal(await wheel(-100),false,'focused wheel zoom retained');
    assert.ok(Number(await zoom.inputValue())>Number(before));
    await set('Zoom',await zoom.getAttribute('max'));
    await canvas.focus();
    assert.equal(await wheel(-100),true,'wheel at zoom maximum is free to scroll');
    const beforeOrbit=await horizontal.inputValue();
    await page.keyboard.press('ArrowRight');
    assert.notEqual(await horizontal.inputValue(),beforeOrbit);
   }
   await visit('tokyo');
   const pan=page.getByLabel('View pan',{exact:true}),beforePan=await canvas.screenshot();await set('View pan','30');assert.equal(await pan.inputValue(),'30');assert.notDeepEqual(await canvas.screenshot(),beforePan);
   await canvas.focus();await page.keyboard.press('ArrowRight');assert.equal(await pan.inputValue(),'40');
   await page.evaluate(()=>{document.querySelector('#iw-console').requestFullscreen=undefined;document.querySelector('header').inert=true});
   await click('Fullscreen');assert.equal(await page.locator('#iw-console').evaluate(el=>el.classList.contains('iw-expanded')),true);
   const skipLink=page.locator('.iw-skip-link');
   assert.equal(await skipLink.evaluate(el=>el.inert),true,'body-level skip link is inert in fallback fullscreen');
   await page.locator('#iw-pause').focus();await page.keyboard.press('Shift+Tab');
   assert.notEqual(await skipLink.evaluate(el=>document.activeElement===el),true,'focus cannot escape to the underlying skip link');
   await page.keyboard.press('Escape');assert.equal(await page.locator('#iw-console').evaluate(el=>el.classList.contains('iw-expanded')),false);
   assert.equal(await skipLink.evaluate(el=>el.inert),false,'skip link is restored on exit');
   assert.equal(await page.locator('header').evaluate(el=>el.inert),true);
   await visit('os');
   const open=name=>page.getByLabel('Open app',{exact:true}).selectOption(name);
   await open('calculator');const expression=page.getByLabel('Calculator expression');
   for(const invalid of ['1 2','1/(1/0)']){await expression.fill(invalid);await click('Calculate');assert.match(await page.locator('[data-app="calculator"] [role="status"]').textContent(),/Check the expression/)}
   await expression.fill(' ( 12 + 8 ) * 3 ');await click('Calculate');assert.equal(await page.locator('[data-app="calculator"] [role="status"]').textContent(),'60');await click('Close Calculator');
   await open('paint');const paint=page.locator('[data-app="paint"] canvas');
   await paint.focus();const original=await paint.evaluate(el=>el.toDataURL());await page.keyboard.press('Space');await page.keyboard.press('Shift+ArrowRight');
   assert.notEqual(await paint.evaluate(el=>el.toDataURL()),original);
   await page.locator('[aria-label="Brush size"]').focus();assert.equal(await page.locator('.iw-paint-cursor').evaluate(el=>el.hidden),true);
   const fs=require('node:fs'), path=require('node:path');
   const notFoundHTML=fs.readFileSync(path.join(__dirname,'../404.html'),'utf8');
   await page.route('**/missing/deep',r=>r.fulfill({status:404,contentType:'text/html',body:notFoundHTML}));
   const missingAssets=[];
   const observe404=r=>{if(r.status()>=400&&r.request().resourceType()!=='document'&&new URL(r.url()).origin===new URL(base).origin)missingAssets.push(r.url())};
   page.on('response',observe404);
   await page.goto(base+'/missing/deep',{waitUntil:'load'});
   page.off('response',observe404);
   assert.deepEqual(missingAssets,[],'nested 404 resolves its local assets from site root');
   assert.equal(await page.getByRole('link',{name:'Take me back Home'}).getAttribute('href'),'/');
   assert.deepEqual(errors,[],'404 recovery and interactive worlds work without optional CDNs');
   console.log(viewport.width+'px: orbit/zoom/scroll, pan, fullscreen, calculator, keyboard paint passed');
   await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
