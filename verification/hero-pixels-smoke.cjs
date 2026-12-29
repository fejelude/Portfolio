/* Six-scene title companion: geometry, timing, pause, reduced-motion, no JS. */
const {chromium,firefox,webkit}=require('playwright');
const {createServer}=require('node:http');
const {readFile,mkdir}=require('node:fs/promises');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(__dirname,'home-world-results');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,'http://localhost');
    const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
    if(!file.startsWith(root+path.sep))throw Error('path');
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(data);
  }catch{res.writeHead(404);res.end();}
});
(async()=>{
  await mkdir(out,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  for(const [name,type] of Object.entries({chromium,firefox,webkit})){
    const browser=await type.launch({headless:true});
    try{
      for(const [width,height,mode] of [[320,720,'normal'],[390,844,'normal'],[430,932,'normal'],[768,1024,'normal'],[1024,768,'normal'],[1440,900,'normal'],[390,844,'reduced'],[390,844,'no-js']]){
        const context=await browser.newContext({viewport:{width,height},hasTouch:width<900,reducedMotion:mode==='reduced'?'reduce':'no-preference',javaScriptEnabled:mode!=='no-js'});
        try{
          const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
          await page.addInitScript(()=>localStorage.setItem('portfolio.entrance.disabled','1'));
          await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
          await page.goto(url,{waitUntil:'domcontentloaded'});
          const skip=page.locator('a.skip-link');
          const skipStyle=()=>skip.evaluate(el=>{
            const s=getComputedStyle(el);
            return {opacity:s.opacity,clip:s.clipPath,pointer:s.pointerEvents};
          });
          assert.equal(await skip.getAttribute('href'),'#main-content');
          const expectHidden=async()=>{
            const s=await skipStyle();
            assert.equal(s.opacity,'0');assert.equal(s.pointer,'none');assert.notEqual(s.clip,'none');
          };
          await expectHidden();
          // Scrolling up and down must not bring the offscreen link into view.
          await page.evaluate(()=>window.scrollTo(0,400));
          await page.evaluate(()=>window.scrollTo(0,0));
          await expectHidden();
          if(width>=900){
            // Real keyboard navigation still exposes and activates the link.
            await page.keyboard.press('Tab');
            assert.equal(await skip.evaluate(el=>el===document.activeElement),true);
            const visible=await skipStyle();
            assert.equal(visible.opacity,'1');assert.equal(visible.clip,'none');
            await page.keyboard.press('Enter');
            await page.waitForFunction(()=>document.activeElement.id==='main-content');
            await expectHidden();
            await page.goto(url,{waitUntil:'domcontentloaded'});
          }
          const row=page.locator('.feje-title-row'),sprite=page.locator('#feje-pixel-companion');
          await row.scrollIntoViewIfNeeded();
          const terminal=page.locator('#hero-terminal');
          assert.equal(await terminal.isVisible(),true);
          assert.ok(await terminal.evaluate(el=>{const a=el.getBoundingClientRect(),b=el.closest('.hero-content').getBoundingClientRect();return a.left>=b.left-1&&a.right<=b.right+1&&el.scrollWidth<=el.clientWidth+1;}));
          if(mode==='normal'){
            await page.waitForFunction(()=>document.querySelector('#hero-terminal').classList.contains('is-running'));
            assert.equal(await terminal.getAttribute('aria-hidden'),'true');
          }else{
            assert.equal(await terminal.getAttribute('aria-pressed'),null);
            assert.equal(await terminal.locator('[data-terminal-text]').textContent(),'ITSMEFEJE.EXE');
            assert.equal(await terminal.locator('.hero-terminal-cursor').evaluate(el=>getComputedStyle(el).animationName),'none');
          }
          assert.equal(await row.locator('h1').count(),1);
          assert.equal(await sprite.locator('[data-figure=companion]').count(),1);
          assert.equal(await sprite.isVisible(),true);
          const bounds=await row.evaluate(el=>{
            const b=el.getBoundingClientRect(),a=el.querySelector('#feje-pixel-companion').getBoundingClientRect(),h=el.querySelector('h1').getBoundingClientRect();
            const text=Array.from(el.querySelectorAll('h1 .blur-text')).map(s=>{const r=document.createRange();r.selectNodeContents(s);const box=r.getBoundingClientRect();return box.bottom>a.top && box.top<a.bottom ? box.right : 0;});
            return {rowLeft:b.left,rowRight:b.right,artLeft:a.left,artRight:a.right,artWidth:a.width,headingRight:h.right,textRight:Math.max(...text),docWidth:document.documentElement.scrollWidth,viewport:innerWidth};
          });
          assert.ok(bounds.artWidth>=60&&bounds.artWidth<=124,JSON.stringify(bounds));
          assert.ok(bounds.headingRight<=bounds.rowRight+1&&bounds.textRight<=bounds.artLeft+1,JSON.stringify(bounds));
          assert.ok(bounds.artRight<=bounds.rowRight+1&&bounds.rowRight<=width+1,JSON.stringify(bounds));
          assert.equal(await sprite.getAttribute('aria-hidden'),'true');
          const webgl=mode!=='no-js' && await page.evaluate(()=>['webgl2','webgl'].some(type=>!!document.createElement('canvas').getContext(type)));
          if(name==='chromium'&&mode!=='no-js')assert.ok(webgl,'Chromium must exercise the 3D companion');
          if(!webgl)assert.ok(await sprite.locator('.keepsake > svg').isVisible());
          else {
            const art=sprite.locator('canvas');await art.waitFor();
            const first=await art.evaluate(c=>c.toDataURL());
            if(mode==='normal')await page.waitForFunction(data=>document.querySelector('[data-figure=companion] canvas').toDataURL()!==data,first);
            else {await page.waitForTimeout(160);assert.equal(await art.evaluate(c=>c.toDataURL()),first)}
          }
          await row.screenshot({path:path.join(out,'hero-pixels-'+name+'-'+width+'-'+mode+'.png')});
          assert.deepEqual(errors,[]);
          console.log('Hero pixel companions:',name,width,mode,'passed');
        }finally{await context.close();}
      }
    }finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
