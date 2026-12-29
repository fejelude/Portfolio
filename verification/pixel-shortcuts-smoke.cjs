// Full homepage comparison, served from two local Git worktrees.
// No production requests, real account data, or credentials.
const {chromium,firefox,webkit,devices}=require('playwright');
const {createServer}=require('node:http');
const {readFile,mkdir}=require('node:fs/promises');
const assert=require('node:assert/strict'),path=require('node:path');
const current=path.resolve(__dirname,'..'),baseline=path.resolve(process.argv[2]||current),out=path.join(__dirname,'pixel-shortcuts-results');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.mp4':'video/mp4','.woff2':'font/woff2','.json':'application/json'};
function serve(root){return createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/admin'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<h1>Test-only admin destination</h1>');}
 const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
 if(!file.startsWith(root+path.sep))throw Error('path');
 const data=await readFile(file);res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 if(range){const start=Number(range[1]),end=Math.min(data.length-1,range[2]?Number(range[2]):data.length-1);if(start>end){res.writeHead(416);return res.end();}res.writeHead(206,{'Content-Range':'bytes '+start+'-'+end+'/'+data.length,'Accept-Ranges':'bytes','Content-Length':end-start+1});return res.end(data.subarray(start,end+1));}
 res.end(data);
 }catch{res.writeHead(404);res.end();}})}
async function check(browser,profile,label,url,after,expected){
 const context=await browser.newContext({...profile,recordVideo:{dir:path.join(out,'raw'),size:profile.viewport}});
 const page=await context.newPage(),video=page.video(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 try{
  await page.addInitScript(()=>localStorage.setItem('portfolio.entrance.disabled','1'));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const group=page.locator('.profile-action-cluster'),links=group.locator('a.pixel-shortcut');
  await group.scrollIntoViewIfNeeded();await page.waitForTimeout(650);
  const hrefs=await links.evaluateAll(els=>els.map(e=>[e.getAttribute('href'),e.getAttribute('target'),e.getAttribute('aria-label')]));
  assert.equal(await links.count(),3);
  if(after){assert.deepEqual(hrefs,expected);assert.deepEqual(hrefs[2],['https://www.instagram.com/fejelude/','_blank','Instagram Profile']);}
  await group.screenshot({path:path.join(out,label+'-buttons.png'),animations:'disabled'});
  await page.screenshot({path:path.join(out,label+'-viewport.png'),animations:'disabled'});
  if(!after){await page.waitForTimeout(4500);return hrefs;}
  const boxes=await links.evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height,r.left,r.right,r.top]}));
  // The Tools shortcut shares this row. All four controls use the compact
  // sizing in tool-links.css when the viewport is at most 580 CSS pixels.
  const width=await page.evaluate(()=>innerWidth);
  const size=width<=580?[Math.max(34,Math.min(47,.11*width)),44]:[52,52];
  const toolbox=group.locator('a.toolbox[href="/tools"]');
  assert.ok(await toolbox.isVisible());
  const tool=await toolbox.boundingBox();
  boxes.push([tool.width,tool.height,tool.x,tool.x+tool.width,tool.y]);
  for(const b of boxes)assert.ok(Math.abs(b[0]-size[0])<=1&&Math.abs(b[1]-size[1])<=1,JSON.stringify(b));
  for(let i=1;i<boxes.length;i++){assert.ok(boxes[i][2]>boxes[i-1][3]&&Math.abs(boxes[i][4]-boxes[0][4])<=1,JSON.stringify(boxes));}
  for(let i=2;i<boxes.length;i++)assert.ok(Math.abs((boxes[1][2]-boxes[0][3])-(boxes[i][2]-boxes[i-1][3]))<=1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const states=()=>links.evaluateAll(els=>els.map(e=>getComputedStyle(e.querySelector('svg')).animationName));
  await page.waitForFunction(()=>document.querySelectorAll('[data-shortcut-active]').length===3);
  assert.deepEqual(await states(),Array(3).fill('shortcut-drift'));
  if(profile.hasTouch){
   await page.waitForSelector('body[data-living-mobile]',{state:'attached'});
   // Prevent only test navigation while checking the existing tap echo.
   await group.evaluate(el=>el.addEventListener('click',e=>e.preventDefault(),{once:true}));
   await links.first().tap();await page.locator('.mobile-echo[data-mobile-effect="stars"]:not([hidden])').waitFor();
   await page.waitForTimeout(500);
   await group.evaluate(el=>el.addEventListener('click',e=>e.preventDefault(),{once:true}));
   await links.nth(1).tap();await page.locator('.mobile-echo[data-mobile-effect="signal"]:not([hidden])').waitFor();
   await page.waitForTimeout(500);
   await group.evaluate(el=>el.addEventListener('click',e=>e.preventDefault(),{once:true}));
   await links.nth(2).tap();await page.locator('.mobile-echo[data-mobile-effect="stars"]:not([hidden])').waitFor();
   await group.screenshot({path:path.join(out,label+'-instagram-touch.png')});
  }else if(profile.viewport.width>900){
   await page.waitForSelector('body[data-living-desktop]',{state:'attached'});
   for(const link of [links.first(),links.nth(1),links.nth(2)]){
    await link.hover();await link.locator('.living-decoration[data-living-effect="shortcut"][data-lit]').waitFor({state:'attached'});
   }
   await group.screenshot({path:path.join(out,label+'-instagram-hover.png')});
  }
  await links.nth(2).focus();assert.equal(await links.nth(2).evaluate(e=>document.activeElement===e),true);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>!document.querySelector('[data-shortcut-active]'));
  assert.deepEqual(await states(),Array(3).fill('none'));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>scrollTo({top:document.body.scrollHeight,behavior:'instant'}));
  await page.waitForFunction(()=>!document.querySelector('[data-shortcut-active]'));
  await group.scrollIntoViewIfNeeded();
  // The external link's real popup navigation is intercepted at the network boundary.
  await context.route('https://www.roblox.com/**',r=>r.fulfill({contentType:'text/html',body:'Test-only Roblox destination'}));
  const popupPromise=page.waitForEvent('popup');await links.first().click();const popup=await popupPromise;await popup.waitForLoadState();assert.equal(popup.url(),hrefs[0][0]);await popup.close();
  await context.route('https://www.instagram.com/**',r=>r.fulfill({contentType:'text/html',body:'Test-only Instagram destination'}));
  await links.nth(2).focus();const igPromise=page.waitForEvent('popup');await links.nth(2).press('Enter');const ig=await igPromise;await ig.waitForLoadState();assert.equal(ig.url(),hrefs[2][0]);await ig.close();
  await Promise.all([page.waitForURL('**/admin'),links.nth(1).click()]);
  assert.equal(new URL(page.url()).pathname,'/admin');
  console.log(label,JSON.stringify({boxes,scalableIcons:3,reducedMotion:true,offscreen:true,originalDestinations:true,instagramDestination:true,interaction:profile.hasTouch?'touch':'mouse',pageErrors:errors}));
  return hrefs;
 }finally{await context.close();await video?.saveAs(path.join(out,label+'.webm'));}
}
(async()=>{
 await mkdir(out,{recursive:true});const a=serve(baseline),b=serve(current);
 await Promise.all([new Promise(r=>a.listen(0,'127.0.0.1',r)),new Promise(r=>b.listen(0,'127.0.0.1',r))]);
 const url=s=>'http://127.0.0.1:'+s.address().port;
 try{
 const cases=[[chromium,{viewport:{width:1440,height:900}},'desktop'],[chromium,{...devices['Pixel 7'],deviceScaleFactor:1},'android'],[chromium,{viewport:{width:768,height:1024},hasTouch:true,isMobile:true},'tablet'],[chromium,{viewport:{width:320,height:680},hasTouch:true,isMobile:true},'small-mobile']];
 if(!process.argv.includes('--chromium-only'))cases.push([webkit,{...devices['iPhone 13'],deviceScaleFactor:1},'iphone-webkit'],[firefox,{viewport:{width:1280,height:900}},'firefox']);
 for(const [engine,profile,name] of cases){const browser=await engine.launch();try{
 const before=await check(browser,profile,name+'-before',url(a),false);
 await check(browser,profile,name+'-after',url(b),true,before);
 }finally{await browser.close()}}
 }finally{a.closeAllConnections();b.closeAllConnections();await Promise.all([new Promise(r=>a.close(r)),new Promise(r=>b.close(r))]);}
})().catch(e=>{console.error(e);process.exitCode=1});
