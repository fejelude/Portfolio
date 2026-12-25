/**
 * Serve the real repository checkout with Vercel-style clean URLs. No external
 * assets or frontend automation hooks are needed. Optional read-only snapshot
 * reports the state produced by real user controls. Results are written outside
 * the repository by default. Set ATLAS_OUTPUT and ATLAS_RECORD=1 to retain them.
 */
'use strict';
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFile, mkdir, stat, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const root=path.resolve(process.env.ATLAS_ROOT || path.join(__dirname,'..')), engine=process.env.BROWSER||'chromium';
const out=process.env.ATLAS_OUTPUT||path.join(tmpdir(),'fejelude-atlas-evidence');
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
  try {
    const url=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    let file=path.resolve(root,'.'+url);
    if(file!==root && !file.startsWith(root+path.sep)) throw Error();
    if(url.endsWith('/')) file=path.join(file,'index.html');
    else if(!path.extname(file)) {
      try {await stat(file+'.html');file+='.html';}
      catch {file=path.join(file,'index.html');}
    }
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);
  } catch {res.writeHead(404).end();}
});
const label=s=>engine+'-'+s;
const wait=(page,fn,arg,ms=90000)=>page.waitForFunction(fn,arg,{timeout:ms,polling:100});
const snap=page=>page.evaluate(()=>window.__atlasSnapshot());
const quantile=(samples,p)=>samples.length ? samples.toSorted((a,b)=>a-b)[Math.min(samples.length-1,Math.floor(samples.length*p))] : null;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const progress=[];
function log(stage,detail={}){progress.push({stage,...detail});console.log(stage,JSON.stringify(detail));}
function profile(touch){return touch?{viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'}:{viewport:{width:980,height:620},deviceScaleFactor:1};}
async function safeRoute(ctx,origin){
  // User-supplied Atlas is fully self-contained; avoid external Google Fonts
  // on the legacy directory. Keep all same-origin requests real.
  await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
}
async function screenshot(page,name){
  const filename=path.join(out,label(name)+'.png');
  // CDP samples the compositor without adding style/layout work to a busy
  // software-rendered WebGL scene. Other engines use Playwright's native API.
  if(engine==='chromium'){
    const cdp=await page.context().newCDPSession(page);
    try{
      const {data}=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      await writeFile(filename,Buffer.from(data,'base64'));
    } finally{await cdp.detach();}
  } else await page.screenshot({path:filename,scale:'css',timeout:90000});
}
async function menu(page){
  if(!await page.locator('#console').isVisible()) await page.locator('#field-menu').click();
}
async function resume(page){
  if(await page.locator('#console').isVisible()){
    await page.locator('#resume').click();
    // Dialog close fires asynchronously. Sending a key before the application
    // has returned keyboard focus to the field can lose the first press.
    await wait(page,()=>!window.__atlasSnapshot().paused&&document.activeElement===document.querySelector('#view'));
  }
}
async function captureWorld(page,name){
  // Pause through the real field desk before capturing; continuous rendering
  // can starve compositor screenshots on CI's software GPU. The application's
  // own PNG feature captures exactly the current uncropped GL framebuffer.
  await menu(page);
  const pending=page.waitForEvent('download',{timeout:90000});
  await page.locator('#capture').click();
  const photo=await pending;
  const png=await readFile(await photo.path());
  assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  assert.ok(png.length>4000,'scene PNG should contain nontrivial pixel content');
  await writeFile(path.join(out,label(name)+'.png'),png);
  if(name==='desktop-tokyo'){
    // Implicit-LOD sampling at discontinuous tile coordinates once rendered
    // opaque pavement black on WebKit. Console/PNG-header checks miss this.
    // Measure the sunlit forecourt only (not skyline, UI or night scenes).
    const blackShare=await page.evaluate(async source=>{
      const img=new Image();img.src='data:image/png;base64,'+source;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=160;canvas.height=80;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(img,img.naturalWidth*.04,img.naturalHeight*.55,img.naturalWidth*.92,img.naturalHeight*.30,0,0,160,80);
      const a=ctx.getImageData(0,0,160,80).data;let black=0;
      for(let i=0;i<a.length;i+=4)if(Math.max(a[i],a[i+1],a[i+2])<9)black++;
      return black/(a.length/4);
    },png.toString('base64'));
    log('Daylit forecourt color check',{blackShare});
    assert.ok(blackShare<.07,'unexpected black material across lit paving: '+blackShare);
  }
  await resume(page);
}
// Release evidence: use the actual game controls and unmodified canvas pixels.
// Unlike the input smoke journey (Low, adaptive resolution), this waits for all
// chunks and restores the selected preset at rest so native-size pixel crops
// are comparable. These stills are not measurements of sustained frame rate.
async function visualBenchmark(browser,origin){
  const presets=(process.env.ATLAS_PRESETS||'high,ultra').split(',');
  const cities=(process.env.ATLAS_CITIES||'tokyo,shanghai,seoul').split(',');
  assert.ok(presets.every(p=>['low','medium','high','ultra'].includes(p)));
  assert.ok(cities.every(c=>['tokyo','shanghai','seoul'].includes(c)));
  const views=(process.env.ATLAS_VIEWS||'arrival').split(',');
  assert.ok(views.length&&views.every(x=>['authored','arrival','street'].includes(x)));
  for(const preset of presets)for(const city of cities){
    const viewport={width:1280,height:800};
    const context=await browser.newContext({viewport,deviceScaleFactor:1}),page=await context.newPage();
    const errors=[],missing=[],diagnostics=[];page.setDefaultTimeout(90000);
    console.log('Starting visual evidence',city,preset,views);
    try{
      await safeRoute(context,origin);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',e=>{if(e.type()==='error'&&/shader error|program not valid|VALIDATE_STATUS false/i.test(e.text()))errors.push(e.text());});
      page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(origin+'/render/atlas/'))missing.push(r.status()+' '+r.url());});
      page.on('console',e=>{if(e.type()==='error'||e.type()==='warning'){diagnostics.push(e.text());if(diagnostics.length>12)diagnostics.shift();}});
      await page.goto(origin+'/render/atlas/');await page.locator('#seed').fill('20261225');
      if(await page.locator('#arrival-quality').count())await page.locator('#arrival-quality').selectOption(preset);
      await launch(page,city,'signature');
      if((await snap(page)).quality!==preset){await menu(page);await page.locator('#quality').selectOption(preset);await resume(page);}
      await wait(page,p=>{const s=window.__atlasSnapshot();return s.quality===p&&s.world.pendingChunks===0;},preset,180000);
      await menu(page);await page.waitForLoadState('networkidle',{timeout:30000});
      const gpu=await page.locator('#view').evaluate(c=>{
        const gl=c.getContext('webgl2')||c.getContext('webgl'),x=gl.getExtension('WEBGL_debug_renderer_info');
        return x?gl.getParameter(x.UNMASKED_RENDERER_WEBGL):'unreported';
      });
      async function save(view){
        // Reapplying the user's selected quality resets adaptive resolution. It
        // does not assert that this buffer/effect set is sustainable in motion.
        const exportMethod=process.env.ATLAS_SAVE_METHOD||'canvas';
        assert.ok(['canvas','download'].includes(exportMethod));
        let png;
        if(exportMethod==='canvas'){
          // Read the actual app framebuffer in the SAME JS task as its normal
          // quality-change/render handler, before a non-preserved GL buffer
          // can clear. Never inject a scene, camera, light, texture or grade.
          const uri=await page.locator('#quality').evaluate((control,p)=>{
            control.value=p;control.dispatchEvent(new Event('change',{bubbles:true}));
            return document.querySelector('#view').toDataURL('image/png');
          },preset);
          assert.ok(uri.startsWith('data:image/png;base64,'));
          png=Buffer.from(uri.slice(uri.indexOf(',')+1),'base64');
        }else await page.locator('#quality').selectOption(preset);
        const s=await snap(page),name=view+'-'+city+'-'+preset;
        assert.ok(s.paused&&s.active&&s.region===city&&s.quality===preset&&s.world.pendingChunks===0);
        assert.equal(s.mode,view==='street'?'first':'third');assert.equal(s.seed,20261225);
        if(view!=='authored'){assert.equal(s.hour,17);assert.equal(s.weather,'clear');assert.equal(s.cycle,false);}
        console.log('Saving game frame',name,s.world.loadedChunks,s.graphics.drawCalls,s.graphics.triangles);
        if(exportMethod==='download'){
          const [download]=await Promise.all([page.waitForEvent('download',{timeout:120000}),page.locator('#capture').click({force:true})]);
          png=await readFile(await download.path());
        }
        assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
        const w=png.readUInt32BE(16),h=png.readUInt32BE(20);
        assert.equal(w,s.graphics.bufferWidth);assert.equal(h,s.graphics.bufferHeight);
        if(preset==='high'||preset==='ultra'){assert.equal(w,viewport.width);assert.equal(h,viewport.height);}
        assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
        const report={view,city,preset,gpu,exportMethod,viewport,framebuffer:[w,h],file:label(name)+'.png',seed:s.seed,hour:s.hour,weather:s.weather,mode:s.mode,position:s.position,heading:s.cameraHeading,graphics:s.graphics,world:s.world,landmarks:s.landmarks.map(l=>l.id)};
        await writeFile(path.join(out,label(name)+'.png'),png);
        await writeFile(path.join(out,label(name)+'.json'),JSON.stringify(report,null,2)+'\n');
        log('Visual evidence',report);
      }
      if(views.includes('authored'))await save('authored');
      if(views.includes('arrival')||views.includes('street')){
        const defaults=await snap(page);
        if(defaults.weather!=='clear')await page.locator('#weather').selectOption('clear');
        if(defaults.hour!==17)await page.locator('#hour').evaluate(el=>{el.value='17';el.dispatchEvent(new Event('input',{bubbles:true}));});
        if(defaults.cycle)await page.locator('#cycle').selectOption('off');
        // No movement since default arrival; reset to the exact bookmark for
        // both revisions. Reset closes the dialog and returns camera control.
        await page.locator('#reset').click();await wait(page,()=>!window.__atlasSnapshot().paused);await menu(page);
        if(views.includes('arrival'))await save('arrival');
      }
      if(views.includes('street')){
        const before=await snap(page);
        await page.locator('#mode').selectOption('first');
        await wait(page,()=>!window.__atlasSnapshot().paused&&document.activeElement===document.querySelector('#view'));
        await page.keyboard.down('KeyW');
        try{await wait(page,from=>{const p=window.__atlasSnapshot().position;return Math.hypot(p.x-from.x,p.z-from.z)>=1.25;},before.position,45000);}
        finally{await page.keyboard.up('KeyW');}
        // One 240-CSS-pixel drag across the real view (about 60 degrees),
        // exposing a side street/facade instead of only a frontal beauty shot.
        await page.mouse.move(560,420);await page.mouse.down();await page.mouse.move(800,420,{steps:4});await page.mouse.up();
        await wait(page,h=>{let a=window.__atlasSnapshot().cameraHeading-h;return Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))>.55;},before.cameraHeading);
        await wait(page,()=>window.__atlasSnapshot().world.pendingChunks===0);
        await menu(page);await save('street');
      }
    }catch(e){console.error('Visual failure',city,preset,await snap(page).catch(()=>null),diagnostics,missing);throw e;}finally{await context.close();}
  }
}
async function launch(page,city,character='signature'){
  await page.locator('[name="region"][value="'+city+'"]').check({force:true});
  await page.locator('#traveler').selectOption(character);
  await page.locator('#launch').click();
  await wait(page,city=>{const s=window.__atlasSnapshot?.();return s?.active&&s.region===city&&!s.paused&&s.graphics?.frames>0;},city);
}
async function selectNext(page,city,look){
  await menu(page);await page.locator('#switch-city').click();
  await launch(page,city,look);
}
async function runDirectory(browser,origin){
  const ctx=await browser.newContext(profile(false));try{
    await safeRoute(ctx,origin);const p=await ctx.newPage(),loads=[];
    p.on('request',r=>loads.push(new URL(r.url()).pathname));
    await p.goto(origin+'/render',{waitUntil:'load'});
    for(const id of ['cyber-web-city','neon-zenith'])assert.equal(await p.locator('a[href="/render/'+id+'"]').count(),1);
    assert.equal(await p.locator('a[href="/render/atlas/"]').count(),1);
    assert.ok(loads.every(u=>!u.includes('/atlas/')||!u.endsWith('.mjs')),'directory loaded Atlas code');
    await p.locator('a[href="/render/atlas/"]').click();
    await p.locator('#departure').waitFor({state:'visible'});
    assert.ok(loads.every(u=>!u.includes('three-r160')&&!/\/atlas\/(?:(graphics|world|player)\.mjs|assets\/|characters\/|lighting\/)/.test(u)),'3D engine loaded before explicit entry');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.goto(origin+'/render/atlas',{waitUntil:'load'});
    await p.locator('#launch:enabled').waitFor();
    assert.ok(await p.locator('#illustration').evaluate(img=>img.complete&&img.naturalWidth>0),'slashless route loads plate');
    await screenshot(p,'departure'); log('Cold gateway → departure',{engineLoaded:false});
  }finally{await ctx.close();}
}
async function runUnavailable(browser,origin){
  const ctx=await browser.newContext(profile(true));try{
    await safeRoute(ctx,origin);await ctx.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return /webgl/i.test(type)?null:get.call(this,type,...args);
      };
    });
    const page=await ctx.newPage();await page.goto(origin+'/render/atlas/');
    await page.locator('#launch').click();
    await wait(page,()=>[...document.querySelectorAll('[role="alert"],[role="status"],#error,[id*="error"]')].some(el=>el.getClientRects().length&&/WebGL|graphics|renderer/i.test(el.textContent)));
    assert.equal((await snap(page)).active,false);
    assert.ok(await page.locator('a[href="/render"]').count()>0);
    await screenshot(page,'no-webgl');log('WebGL disabled → readable recovery');
  }finally{await ctx.close();}
}
async function runAssetFallback(browser,origin){
  const ctx=await browser.newContext(profile(false)),failed=new Set();
  try{
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await ctx.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.origin!==origin)return r.abort();
      const file=url.pathname.split('/').pop();
      if(['asphalt-color.webp','face.mesh'].includes(file)){
        failed.add(file);return r.fulfill({status:404,body:'Unavailable in this network fixture'});
      }
      return r.continue();
    });
    await page.goto(origin+'/render/atlas/');
    await page.locator('#arrival-quality').selectOption('low');await launch(page,'tokyo');
    const s=await snap(page);
    assert.deepEqual([...failed].sort(),['asphalt-color.webp','face.mesh']);
    assert.ok(s.active&&s.graphics.drawCalls>0&&s.player.capePoints>10);
    assert.deepEqual(errors,[]);
    log('Missing surface and portrait → playable local fallbacks',{files:[...failed]});
  }finally{await ctx.close();}
}
// Keep a real High/Ultra photo action in the suite without making a slow
// software GPU read back six full 1280x800 production frames for this check.
async function nativePhoto(browser,origin){
  for(const [city,preset] of [['tokyo','high'],['shanghai','ultra']]){
    const ctx=await browser.newContext({viewport:{width:640,height:400},deviceScaleFactor:1});
    try{
      await safeRoute(ctx,origin);const page=await ctx.newPage();page.setDefaultTimeout(90000);
      await page.goto(origin+'/render/atlas/');
      await page.locator('#arrival-quality').selectOption(preset);
      await launch(page,city);await menu(page);
      const s=await snap(page);assert.equal(s.quality,preset);
      let automatic=null;page.on('download',d=>{automatic=d;});
      await page.locator('#capture').click();
      const link=page.locator('#capture-download');await link.waitFor({state:'visible',timeout:120000});
      assert.ok((await link.getAttribute('href')).startsWith('blob:'));
      // Auto-save can be blocked by browsers' user-activation rules. The real
      // retained fallback link must be operable even after async PNG encoding.
      const autoBeforeManual=!!automatic;
      const [manual]=await Promise.all([page.waitForEvent('download',{timeout:60000}),link.click()]);
      const png=await readFile(await manual.path());
      assert.match(manual.suggestedFilename(),new RegExp('^atlas-'+city+'-.+\\.png$'));
      assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
      assert.ok(png.length>10000);assert.ok(png.readUInt32BE(16)>300&&png.readUInt32BE(20)>180);
      await writeFile(path.join(out,label('native-'+city+'-'+preset)+'.png'),png);
      log('Native PNG + persistent fallback',{city,preset,buffer:[png.readUInt32BE(16),png.readUInt32BE(20)],bytes:png.length,automaticObservedBeforeManualClick:autoBeforeManual});
    }finally{await ctx.close();}
  }
}
async function runStalledAsset(browser,origin){
  const ctx=await browser.newContext(profile(false)),page=await ctx.newPage();
  let unblock;const gate=new Promise(resolve=>{unblock=resolve;});let intercepted=false,released=false;
  try{
    await ctx.route('**/*',async route=>{
      const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
      if(u.pathname.endsWith('/asphalt-color.webp')){
        intercepted=true;await gate;
        // Context may already be gone after a failing assertion/timeout.
        if(!ctx.pages().length)return;
      }
      return route.continue().catch(()=>{});
    });
    await page.goto(origin+'/render/atlas/');
    await page.locator('#arrival-quality').selectOption('low');await launch(page,'tokyo');
    const s=await snap(page);assert.ok(intercepted&&!released&&s.active&&s.graphics.drawCalls>0);
    const lateImage=page.waitForResponse(r=>r.url().endsWith('/asphalt-color.webp')&&r.ok());
    released=true;unblock();await lateImage;
    log('Stalled optional scan → entered with fallback; late image request completed');
  }finally{unblock();await ctx.close();}
}
async function runPhysics(browser,origin) {
  const ctx=await browser.newContext();try{
    const p=await ctx.newPage();await safeRoute(ctx,origin);await p.goto(origin+'/render/atlas/');
    // Run the real avatar/cloth against a known terrain fixture. This is
    // independent from the input-to-gameplay journey below, not a teleport or
    // mutation of the running application.
    const results=await p.evaluate(async()=>{
      const T=await import('/js/vendor/three-r160.1.mjs');
      const {createPlayer}=await import('/render/atlas/player.mjs');
      const scene=new T.Scene(), cam=new T.PerspectiveCamera();
      const world={spawn:{x:0,y:0,z:0},groundHeight:()=>0,collides:(x,z,r)=>z-r < -3};
      const results=[]; const texts=[];
      const realText=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(value,...args){texts.push(value);return realText.call(this,value,...args);};
      try {
        for(const region of ['tokyo','shanghai','seoul']){
          for(const character of ['signature','heritage','street']){
            const actor=createPlayer(scene,cam,world,{region,character});
            try{
              await actor.ready;
              let cloth,face,hands=0,eyes=0,groom;
              scene.traverse(obj=>{
                if(!obj.isMesh)return;
                if(obj.name.includes('jacquard mantle'))cloth=obj;
                if(obj.name==='Fitted face, ears and neck')face=obj;
                if(obj.name==='Anatomical hand')hands++;
                if(obj.name==='Eye')eyes++;
                if(obj.name.startsWith('Strand groom'))groom=obj;
              });
              // Faces and strand cards arrive asynchronously. Testing before
              // ready only verifies the primitive fallback, not shipped art.
              if(!face||!groom||hands!==2||eyes!==2||!face.material.map||!groom.material.map)
                throw Error('Detailed traveler did not assemble: '+region+'/'+character);
              if(!cloth)throw Error('Missing mantle: '+region+'/'+character);
              const before=cloth.geometry.attributes.position.array.slice();let peak=0;
              for(let i=0;i<100;i++){actor.update(1/60,{moveZ:1,sprint:true,jump:i===8});peak=Math.max(peak,actor.position.y);}
              const positions=cloth.geometry.attributes.position.array;
              const deform=positions.some((v,i)=>Math.abs(v-before[i])>.001);
              const finite=positions.every(Number.isFinite);
              const stopped=actor.position.z;
              const physical=actor.position.clone();actor.setMode('free');for(let i=0;i<45;i++)actor.update(1/60,{moveZ:1,jump:true,sprint:true});
              const freeDetached=actor.position.distanceTo(physical)<.001&&actor.streamPosition.distanceTo(physical)>1;
              actor.setMode('first');actor.update(1/60,{});const first=actor.stats().mode==='first';
              results.push({region,character,peak,stopped,deform,finite,first,freeDetached,grounded:actor.stats().grounded});
            } finally{actor.dispose();}
          }
        }
      } finally{CanvasRenderingContext2D.prototype.fillText=realText;}
      return {results,literal:texts.includes('fejelude'),left:scene.children.length};
    });
    for(const v of results.results) {
      assert.ok(v.peak>.45&&v.grounded,'jump height and landing: '+JSON.stringify(v));
      assert.ok(v.stopped > -3 && v.stopped < -2,'sprint respects barrier: '+JSON.stringify(v));
      assert.ok(v.deform&&v.finite&&v.freeDetached&&v.first,JSON.stringify(v));
    }
    assert.ok(results.literal);assert.equal(results.left,0);
    log('Nine travelers: fitted portraits and hands, collision, jump, branded deforming cloth, first and free camera');
  }finally{await ctx.close();}
}
async function play(browser,origin,touch){
  const context=await browser.newContext({...profile(touch),...(process.env.ATLAS_RECORD==='1'&&!touch?{recordVideo:{dir:out,size:{width:800,height:506}}}:{})});
  const errors=[],failed=[],external=[];const page=await context.newPage(),name=touch?'phone':'desktop',record=page.video();
  try{
    page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error'&&/shader error|program not valid|VALIDATE_STATUS false/i.test(e.text())) errors.push(e.text());});
    page.on('response',r=>{if(r.url().startsWith(origin+'/render/atlas/')&&r.status()>=400)failed.push([r.status(),r.url()]);});
    await context.route('**/*',r=>{if(!r.request().url().startsWith(origin+'/')) {external.push(r.request().url());return r.abort();}return r.continue();});
    await page.goto(origin+'/render/atlas/',{waitUntil:'load'});if(touch)await screenshot(page,'phone-departure');
    await launch(page,'tokyo','signature');
    // The first image must have rendered, regardless of GPU speed.
    const start=await snap(page);log(name+' initial scene',{frames:start.graphics.frames,region:start.region,world:start.world});assert.ok(start.player.capePoints>10);
    assert.ok(start.graphics.drawCalls>0 && start.graphics.triangles>0);
    assert.ok(start.landmarks.length>=3 && Array.isArray(start.discovered));
    await menu(page);await page.locator('#quality').selectOption('low');await resume(page);
    await wait(page,()=>window.__atlasSnapshot().quality==='low');log(name+' quality verified');
    if(!touch){
      await page.keyboard.down('w');
      try{await wait(page,old=>{const p=window.__atlasSnapshot().position;return Math.hypot(p.x-old.x,p.z-old.z)>1.1;},start.position);}
      finally{await page.keyboard.up('w');}
      // A real input should change the character's physical state.
      await page.keyboard.down('Space');
      try{await wait(page,()=>window.__atlasSnapshot().player.grounded===false);}finally{await page.keyboard.up('Space');}
      await wait(page,()=>window.__atlasSnapshot().player.grounded===true);
    } else {
      assert.ok(await page.locator('#stick').isVisible());
      const pad=page.locator('#stick'),rect=await pad.boundingBox();assert.ok(rect && rect.width>=44);
      const id=21,x=rect.x+rect.width*.5,y=rect.y+rect.height*.5;
      // WebKit's Playwright API doesn't expose multi-event touch swipes; feed
      // PointerEvents through the real pad handlers and assert world movement.
      const touchSession=engine==='chromium'?await context.newCDPSession(page):null;
      const dispatch=async(type,clientY)=>{
        if(touchSession){
          const action={pointerdown:'touchStart',pointermove:'touchMove',pointerup:'touchEnd'}[type];
          await touchSession.send('Input.dispatchTouchEvent',{type:action,touchPoints:type==='pointerup'?[]:[{x,y:clientY,id}]});
        }else await pad.dispatchEvent(type,{bubbles:true,pointerId:id,pointerType:'touch',isPrimary:true,buttons:type==='pointerup'?0:1,button:0,clientX:x,clientY});
      };
      await dispatch('pointerdown',y);await dispatch('pointermove',y-rect.height*.43);
      try{await wait(page,old=>{const p=window.__atlasSnapshot().position;return Math.hypot(p.x-old.x,p.z-old.z)>1.1;},start.position);}
      finally{await dispatch('pointerup',y);await touchSession?.detach();}
    }
    await wait(page,()=>window.__atlasSnapshot().discovered.length>=1);
    const journal=await snap(page);
    const saved=await page.evaluate(()=>{const s=window.__atlasSnapshot();return JSON.parse(localStorage.getItem('fejelude-atlas-discovery-v1:'+s.region+':'+s.seed)||'[]');});
    assert.ok(saved.includes(journal.discovered[0]),'discovery persists');
    const travelled=distance(start.position,journal.position);
    log(name+' landmark recorded',{travelled});await captureWorld(page,name+'-tokyo');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(!touch){
      // Sample browser rAF continuously; exclude menu pauses, include streamed
      // world, JS, GPU queue pressure and compositing (not GPU timer-query data).
      if(process.env.ATLAS_SCOPE==='low-pressure'){
        // This deliberately targets an actually slow adapter (e.g. CI's
        // SwiftShader). Never synthesize timings or force an economy flag.
        await wait(page,()=>{const s=window.__atlasSnapshot();return s.graphics.economyActive===true&&s.world.economyActive===true;},undefined,120000);
        const pressure=await snap(page);
        assert.equal(pressure.graphics.shadowSize,0);assert.equal(pressure.graphics.practicals,0);
        assert.equal(pressure.graphics.probe,false);assert.ok(pressure.graphics.photographicSky);
        assert.match(pressure.graphics.irradianceMode,/SH9/);
        log('Sustained pressure selected real Low economy',{graphics:pressure.graphics,world:pressure.world});
      }
      const beforeFrames=(await snap(page)).graphics.frames;
      const times=await page.evaluate(()=>new Promise(resolve=>{const xs=[];let prev=0;
        const frame=t=>{if(prev)xs.push(t-prev);prev=t;if(xs.length>=30)resolve(xs);else requestAnimationFrame(frame)};requestAnimationFrame(frame);
      }));
      const after=await snap(page);
      assert.ok(after.graphics.frames-beforeFrames>=24,'game must have rendered during the 30-interval sample');
      const meanFrameMs=times.reduce((a,b)=>a+b,0)/times.length;
      const gpu=await page.locator('#view').evaluate(c=>{
        const gl=c.getContext('webgl2')||c.getContext('webgl');const ext=gl?.getExtension('WEBGL_debug_renderer_info');
        return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unreported';
      });
      log('Real frames',{gpu,viewport:'980×620 CSS pixels',quality:after.quality,samples:times.length,engineFrames:after.graphics.frames-beforeFrames,meanFrameMs,effectiveRafHz:1000/meanFrameMs,medianFrameMs:quantile(times,.5),p95FrameMs:quantile(times,.95),graphics:after.graphics,world:after.world});
      await menu(page);
      if(process.env.ATLAS_SCOPE==='low-pressure'){
        // An explicit choice should restore the full Low profile while paused,
        // without a hidden fallback latching the user's next quality selection.
        await page.locator('#quality').selectOption('low');const reset=await snap(page);
        assert.equal(reset.graphics.economyActive,false);assert.equal(reset.world.economyActive,false);
        log('Explicit Low retry restores full profile');
      }
      const waypoint=page.locator('#journal button[data-waypoint]').last();
      const siteId=await waypoint.getAttribute('data-waypoint');await waypoint.click();
      await wait(page,id=>window.__atlasSnapshot().waypoint===id,siteId);
      await page.locator('#dye').selectOption('jade');
      await wait(page,()=>window.__atlasSnapshot().player.dye==='jade');
      await page.locator('#cycle').selectOption('on');await wait(page,()=>window.__atlasSnapshot().cycle===true);
      await page.locator('#cycle').selectOption('off');assert.equal((await snap(page)).cycle,false);
      assert.equal((await snap(page)).audio,false);
      await page.locator('#audio').click();await wait(page,()=>window.__atlasSnapshot().audio===true);
      await page.locator('#audio').click();await wait(page,()=>window.__atlasSnapshot().audio===false);
      log('Waypoint, look customization, daylight cycle and sound opt-in');
      await page.locator('#weather').selectOption('rain');await page.locator('#hour').focus();await page.keyboard.press('End');for(let k=0;k<15;k++)await page.keyboard.press('ArrowLeft');
      await page.locator('#mode').selectOption('first');await resume(page);
      await wait(page,()=>{const s=window.__atlasSnapshot();return s.mode==='first'&&s.weather==='rain'&&s.hour>=20&&s.hour<21;});log('Time, rain and first-person controls verified');
      for(const mode of ['free','photo','third']){
        await menu(page);await page.locator('#mode').selectOption(mode);await resume(page);
        await wait(page,m=>window.__atlasSnapshot().mode===m,mode);
        if(mode==='photo'){
          const downloaded=page.waitForEvent('download');
          await page.locator('#photo-save').click();
          const photo=await downloaded;
          assert.ok(/^atlas-tokyo-.+\.png$/.test(photo.suggestedFilename()));
          const png=await readFile(await photo.path());
          assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
          assert.ok(png.length>4000,'photo export is not an empty image');log('Native PNG photo export',{size:png.length});
          await page.locator('#photo-exit').click();
        }
      }
      for(const [city,look] of [['shanghai','heritage'],['seoul','street']]){
        await selectNext(page,city,look);const s=await snap(page);
        assert.equal(s.player.character,look);assert.equal(s.landmarks.length,3);
        if(city==='shanghai'){assert.equal(s.weather,'rain');assert.ok(s.hour>=20&&s.hour<21);}
        // Capture each stop in useful light instead of keeping the earlier
        // night/rain test conditions for every evidence image.
        await menu(page);await page.locator('#weather').selectOption('clear');
        await page.locator('#hour').evaluate((range,h)=>{range.value=String(h);range.dispatchEvent(new Event('input',{bubbles:true}));},city==='shanghai'?16.75:9.5);
        await resume(page);
        await captureWorld(page,name+'-'+city);log('Switched destination',{city,look,stats:s.world});
      }
    }
    log('Input + live rendered surface',{engine,name,travelled});
    if(!touch){
      const canLose=await page.locator('#view').evaluate(c=>{
        const gl=c.getContext('webgl2')||c.getContext('webgl'), ext=gl?.getExtension('WEBGL_lose_context');
        if(!ext)return false;ext.loseContext();return true;
      });
      if(canLose){
        await page.locator('#notice').waitFor({state:'visible'});assert.equal((await snap(page)).active,false);
        await page.locator('#retry').click();await page.locator('#launch:enabled').waitFor();
        log('Actual WebGL context loss → recoverable departure');
      }
    }
    assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);assert.deepEqual(external,[]);
  }catch(e){
    console.error('Atlas run failed; snapshot:',await snap(page).catch(()=>null),
      'errors:',errors,'failed requests:',failed);
    // Other successful stage captures remain on disk for diagnosis.
    throw e;
  }finally{
    await context.close();
    if(record){await record.saveAs(path.join(out,label('walkthrough')+'.webm'));await record.delete();}
  }
}
(async()=>{
  await mkdir(out,{recursive:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try{
    const launcher={chromium,webkit}[engine];assert.ok(launcher,'BROWSER must be chromium or webkit');
    const options=process.env.ATLAS_LAUNCH_JSON?JSON.parse(await readFile(process.env.ATLAS_LAUNCH_JSON,'utf8')):engine==='chromium'?{args:['--enable-unsafe-swiftshader']}:{};
    browser=await launcher.launch(options);
    const scope=process.env.ATLAS_SCOPE;
    if(scope==='visual'){await visualBenchmark(browser,origin);return;}
    if(scope==='low-pressure'){await play(browser,origin,false);return;}
    if(scope==='resilience'){await runAssetFallback(browser,origin);await runStalledAsset(browser,origin);return;}
    if(scope==='stalled'){await runStalledAsset(browser,origin);return;}
    if(scope==='native-photo'){await nativePhoto(browser,origin);return;}
    await runDirectory(browser,origin);await runUnavailable(browser,origin);await runPhysics(browser,origin);
    if(scope==='portable'){
      const probe=await browser.newPage();
      let available;
      try{available=await probe.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'));}finally{await probe.close();}
      if(available){await play(browser,origin,false);await play(browser,origin,true);}
      else log('This WebKit host has no WebGL2; runtime 3D not verified');
    }else if(scope!=='fallback'){await play(browser,origin,false);await play(browser,origin,true);}
  }finally{
    await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
    await writeFile(path.join(out,label('results')+'.json'),JSON.stringify(progress,null,2)+'\n');
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
