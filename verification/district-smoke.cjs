// Run against the local portfolio server. No requests to live APIs or accounts.
const {chromium,firefox,webkit}=require('playwright');
const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg','.woff':'font/woff'};
const server=createServer(async(req,res)=>{
  try{
    const p=new URL(req.url,'http://localhost').pathname;
    const file=path.resolve(root,'.'+(p==='/'?'/index.html':p));
    if(!file.startsWith(root+path.sep))throw Error('Invalid path');
    const data=await fs.readFile(file);
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(data);
  }catch{res.writeHead(404).end();}
});
async function check(browser,base,width,height,fallback){
  const touch=width<=850;
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,reducedMotion:fallback?'reduce':'no-preference'});
  try{
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',r=>r.request().url().startsWith(base+'/')&&!r.request().url().includes('/api/')?r.continue():r.abort());
    if(fallback)await page.addInitScript(()=>{
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(name,...args){
        return name.includes('webgl')?null:original.call(this,name,...args);
      };
    });
    await page.goto(base+'/',{waitUntil:'domcontentloaded'});
    const city=page.locator('#fj-view'),dialog=page.locator('#fj-dialog');
    const play=page.locator('#fj-play');
    await play.waitFor({state:'visible'});
    const mode=await city.getAttribute('data-projection');
    if(fallback)assert.equal(mode,'map');
    else assert.ok(['map','3d'].includes(mode));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
    await page.locator('#fj-destinations').click();
    await dialog.waitFor({state:'visible'});
    assert.equal(await dialog.locator('nav a').count(),4);
    assert.equal(await dialog.locator('nav a').last().getAttribute('href'),'#learning');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    await play.focus();
    await page.keyboard.press('Enter');
    await dialog.waitFor({state:'visible'});
    assert.equal(await page.locator('#fj-road canvas').count(),1);
    const cdp=touch&&browser.browserType().name()==='chromium'?await ctx.newCDPSession(page):null;
    const target={x:width/2,y:height*.24};
    if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[target]});
    else if(touch){await page.mouse.move(target.x,target.y);await page.mouse.down();}
    else await page.keyboard.down('ArrowUp');
    await page.waitForFunction(()=>!document.querySelector('#fj-score').textContent.startsWith('0 '));
    if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else if(touch)await page.mouse.up();
    else await page.keyboard.up('ArrowUp');
    await page.keyboard.press('p');
    assert.equal(await page.locator('#fj-menu').isVisible(),true);
    await page.locator('#fj-reset').click();
    await page.keyboard.down('ArrowLeft');
    await page.waitForFunction(()=>document.querySelector('#fj-visit').getAttribute('href')==='/Gallery');
    await page.keyboard.up('ArrowLeft');
    if(mode==='3d'){
      await page.locator('#fj-road canvas').evaluate(c=>c.dispatchEvent(new Event('webglcontextlost',{cancelable:true})));
      assert.equal(await city.getAttribute('data-projection'),'map');
      assert.equal(await page.locator('#fj-visit').getAttribute('href'),'/Gallery');
    }
    await page.locator('#fj-exit').click();
    assert.ok(await play.evaluate(el=>document.activeElement===el));
    assert.equal(await page.locator('#fj-stage canvas').count(),1);
    if(touch){
      await play.tap();
      await page.setViewportSize({width:height,height:width});
      await page.locator('#fj-pause').tap();
      await page.locator('#fj-resume').tap();
      await page.locator('#fj-exit').tap();
    }
    await page.reload({waitUntil:'domcontentloaded'});
    await play.waitFor({state:'visible',timeout:8000});
    await play.click();
    assert.notEqual(await page.locator('#fj-score').textContent(),'0 / 12');
    await page.locator('#fj-map').click();
    assert.equal(await page.locator('#fj-destination option').count(),562);
    await page.locator('#fj-quick button').filter({hasText:'Seoul'}).click();
    assert.equal(await page.locator('#fj-walk').getAttribute('href'),'/render/atlas/?city=seoul');
    await page.locator('#fj-depart').click();
    assert.equal(await page.locator('#fj-location').textContent(),'Seoul');
    assert.equal(await page.locator('#fj-score').textContent(),'0 / 12');
    await page.locator('#fj-map').click();
    await page.locator('#fj-quick button').filter({hasText:'Shanghai'}).click();
    await page.locator('#fj-route').click();
    await page.waitForFunction(()=>document.querySelector('#fj-status').textContent.includes('Cruising to Shanghai'));
    await page.locator('#fj-cancel').click();
    assert.equal(await page.locator('#fj-cancel').isVisible(),false);
    await page.keyboard.press('Escape');
    await page.locator('#fj-destinations').click();
    await dialog.locator('a[href="#learning"]').click();
    await page.waitForFunction(()=>{
      const target=document.querySelector('#learning'),box=target.getBoundingClientRect();
      return location.hash==='#learning'&&document.activeElement===target&&box.top<innerHeight&&box.bottom>0;
    });
    await page.goto(base+'/Gallery.html',{waitUntil:'domcontentloaded'});
    const shuffle=page.locator('#shuffle-memory');
    await shuffle.click();
    await page.locator('#lightbox.active').waitFor();
    await page.keyboard.press('Escape');
    assert.ok(await shuffle.evaluate(el=>document.activeElement===el));
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,mode,'drive, map, pause, gates, persistence, gallery');
  }finally{await ctx.close();}
}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  const engines={chromium,firefox,webkit};
  for(const name of process.env.BROWSER?[process.env.BROWSER]:Object.keys(engines)){
    const browser=await engines[name].launch();
    try{
      console.log(name,browser.version());
      for(const args of [[1366,768,false],[390,844,false],[820,1024,true],[320,650,true]])await check(browser,base,...args);
    }finally{await browser.close();}
  }
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>{server.close();server.closeAllConnections()});
