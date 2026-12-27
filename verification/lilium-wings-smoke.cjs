const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const output=path.resolve('verification/lilium-wings-results');
const root=path.resolve('.');
const harness='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/home-entrance.css"><style>body{margin:0;background:#141020;color:#f7efff;font:18px system-ui}nav{position:fixed;z-index:1;top:0;left:0;padding:12px}main{height:300vh;padding:100px 24px}button{color:inherit;background:#261b39}#scene{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}</style></head><body><nav class="nav-links"><button id="ordinary">Ordinary interaction</button></nav><main id="main-content"><section id="home"><h1>Violet Genesis</h1><p>Readability and interaction test</p></section></main><script>document.querySelector("#ordinary").onclick=()=>document.body.dataset.clicked="yes"</script></body></html>';
async function serve(req,res){
  try{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/__entrance_test'){
      res.writeHead(200,{'Content-Type':'text/html'});res.end(harness);return;
    }
    const target=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(!target.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
    const data=await fs.readFile(target);
    const type=target.endsWith('.mjs')||target.endsWith('.js')?'text/javascript':target.endsWith('.css')?'text/css':'text/html';
    res.writeHead(200,{'Content-Type':type});res.end(data);
  }catch{res.writeHead(404);res.end();}
}
async function verify(browserType,name,viewport,base){
  const browser=await browserType.launch({headless:true});
  const ctx=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'no-preference',recordVideo:{dir:output}});
  const page=await ctx.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  try {
    await page.goto(base+'/__entrance_test');
    await page.evaluate(async()=>{
      const effect=await import('/js/entrance/lilium.mjs');
      const canvas=document.createElement('canvas');canvas.id='scene';
      canvas.width=innerWidth;canvas.height=innerHeight;document.body.append(canvas);
      const renderer=effect.createLilium(canvas.getContext('2d'),innerWidth<500);
      const layout=effect.composition(innerWidth,innerHeight);
      window.renderAt=t=>renderer.draw(t,layout);
      window.disposeScene=()=>{renderer.dispose();canvas.remove();};
    });
    for(const t of [1.5,3.6,4.8,6.7,8.8,10.4,11.8,12.4,12.75,13.5,16.4]){
      await page.evaluate(t=>window.renderAt(t),t);
      await page.screenshot({path:path.join(output,name+'-'+t+'.png')});
    }
    await page.evaluate(()=>window.disposeScene());
    await page.reload();
    await page.evaluate(async()=>{
      const {playEntrance}=await import('/js/entrance/play.mjs');
      playEntrance(()=>import('/js/entrance/lilium.mjs'));
    });
    await page.locator('canvas.home-entrance').waitFor({timeout:6000});
    assert.equal(await page.locator('.home-entrance-skip').count(),0);
    assert.equal(await page.locator('canvas.home-entrance').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
    await page.evaluate(()=>{window.initialCanvas=document.querySelector('canvas.home-entrance');scrollTo(0,innerHeight);});
    await page.waitForTimeout(2500);
    assert.ok(await page.evaluate(()=>window.initialCanvas===document.querySelector('canvas.home-entrance')));
    await page.evaluate(()=>scrollTo(0,0));
    await page.locator('#ordinary').click();
    assert.equal(await page.locator('body').getAttribute('data-clicked'),'yes');
    await page.waitForTimeout(2500);
    assert.ok(await page.evaluate(()=>window.initialCanvas===document.querySelector('canvas.home-entrance')));
    // Natural timeline finishes and releases the viewport canvas.
    await page.locator('canvas.home-entrance').waitFor({state:'detached',timeout:23000});
    assert.deepEqual(errors,[]);
    await page.reload();
    await page.evaluate(async()=>{const {playEntrance}=await import('/js/entrance/play.mjs');playEntrance(()=>import('/js/entrance/lilium.mjs'));});
    await page.locator('canvas.home-entrance').waitFor({timeout:6000});
    await page.locator('.home-entrance-preference').click();
    await page.locator('canvas.home-entrance').waitFor({state:'detached',timeout:2000});
    assert.equal(await page.locator('.home-entrance-preference').getAttribute('aria-pressed'),'false');
    await page.reload();
    await page.evaluate(async()=>{const {playEntrance}=await import('/js/entrance/play.mjs');playEntrance(()=>import('/js/entrance/lilium.mjs'));});
    await page.waitForTimeout(1000);
    assert.equal(await page.locator('canvas.home-entrance').count(),0);
    await page.evaluate(()=>localStorage.removeItem('portfolio.entrance.disabled'));
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.reload();
    await page.evaluate(async()=>{const {playEntrance}=await import('/js/entrance/play.mjs');playEntrance(()=>import('/js/entrance/lilium.mjs'));});
    await page.waitForTimeout(1000);
    assert.equal(await page.locator('canvas.home-entrance').count(),0);
    assert.deepEqual(errors,[]);
    console.log(name+': rendered keyframes, continuous scroll, interaction, cleanup, preference and reduced motion passed');
  }finally{await ctx.close();await browser.close();}
}
(async()=>{
  await fs.mkdir(output,{recursive:true});
  const server=http.createServer(serve);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  try {
    await Promise.all([verify(chromium,'desktop-chromium',{width:1440,height:900},base),
      verify(webkit,'portrait-webkit',{width:430,height:739},base)]);
  }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
