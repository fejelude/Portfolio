// Local, read-only browser gate for the portfolio's public entry points.
// npm install --no-save --package-lock=false playwright && npx playwright install chromium
// node verification/portfolio-refinement-smoke.cjs [optional checkout to test]
// BROWSER=firefox|webkit or CHROMIUM_PATH=/path/to/chromium may be used in CI.
// WORLDS_ONLY=1 exercises all six interactive scenes with a keyboard and touch.
// Set WORLD_SCREENSHOTS to a directory to save the paused stage for visual review.
// LEGACY_BASELINE=1 checks only preserved behavior against the pre-refinement tree.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { once } = require('node:events');
const { chromium, firefox, webkit } = require('playwright');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const mime = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpeg':'image/jpeg','.jpg':'image/jpeg','.woff2':'font/woff2','.wasm':'application/wasm'};
const chapters = ['home', 'tourbillon', 'render-gateway', 'sofra-project', 'about', 'roblox-creations', 'services', 'learning', 'goals', 'contact'];
const results = [];
const legacyBaseline = process.env.LEGACY_BASELINE === '1';
async function serve(root) {
  const config = JSON.parse(await fs.readFile(path.join(root, 'vercel.json'), 'utf8'));
  const server = http.createServer(async (req, res) => {
    try {
      let urlPath = new URL(req.url, 'http://localhost').pathname;
      const redirect = config.redirects?.find(r => r.source === urlPath);
      if (redirect) { res.writeHead(302,{Location:redirect.destination}); return res.end(); }
      if (urlPath.startsWith('/api/')) { res.writeHead(204); return res.end(); }
      urlPath = config.rewrites?.find(r => r.source === urlPath)?.destination || urlPath;
      if (req.method !== 'GET' || urlPath.startsWith('/api/')) { res.writeHead(405); return res.end(); }
      if (urlPath === '/') urlPath = '/index.html';
      if (!path.extname(urlPath) && config.cleanUrls) urlPath += '.html';
      const file = path.resolve(root, '.' + decodeURIComponent(urlPath));
      if (!file.startsWith(root + path.sep)) { res.writeHead(404); return res.end(); }
      const bytes = await fs.readFile(file);
      res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream'});
      res.end(bytes);
    } catch { res.writeHead(404); res.end(); }
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return server;
}
async function smoke(browser,base,width,height,reducedMotion) {
  const context = await browser.newContext({viewport:{width,height}, hasTouch:width<=900, reducedMotion, serviceWorkers:'block'});
  try {
    // Do not post analytics or send test traffic to actual integrations. External
    // fonts, images and media are not needed to validate these user journeys.
    await context.route('**/*', r => {
      const u = new URL(r.request().url());
      if (u.protocol === 'data:' || u.protocol === 'blob:') return r.continue();
      if (u.origin !== base || r.request().resourceType() === 'media') return r.abort();
      return r.continue();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const faults = [], brokenCode = [];
    page.on('pageerror', err => faults.push(err.message));
    page.on('response', response => {
      const p = new URL(response.url());
      if (p.origin===base && response.status()>=400 && /\.(?:[cm]?js|css)$/.test(p.pathname)) brokenCode.push(p.pathname);
    });
    await page.goto(base, {waitUntil:'domcontentloaded'});
    assert.match(await page.title(),/Itsmefeje.*Developer Journey/i);
    assert.deepEqual(await page.locator('main > section').evaluateAll(el => el.map(e => e.id)), chapters);
    assert.ok(await page.locator('.nav-brand a').isVisible());
    for (const selector of ['#hero-terminal','#feje-pixel-companion','#surprise-trigger','#copy-discord']) {
      assert.equal(await page.locator(selector).count(),1,selector);
    }
    assert.ok(await page.locator('#contact [href^="mailto:"]').count());
    if (!legacyBaseline) {
      const journey = page.locator('header[data-pm-journey]');
      await journey.waitFor({state:'attached'});
      await page.waitForFunction(() => document.querySelector('header')?.dataset.pmChapter==='home');
      assert.equal(await page.locator('.footer-links a:has(time[data-site-last-updated])').getAttribute('href'),'/');
      if (width>900) {
        await page.locator('#about').evaluate(el => scrollTo({top:el.getBoundingClientRect().top+scrollY-70,behavior:'instant'}));
        await page.waitForFunction(() => document.querySelector('header').dataset.pmChapter==='about');
        assert.equal(await page.locator('.desktop-nav a[href="#about"]').getAttribute('aria-current'),'location');
        await page.evaluate(() => scrollTo({top:0,behavior:'instant'}));
        await page.waitForFunction(() => document.querySelector('header').dataset.pmChapter==='home');
      }
    }
    const nav = page.locator('.nav-links'), toggle = page.locator('.mobile-toggle');
    if (width>900) {
      const more = page.locator('.desktop-nav-disclosure > button[aria-controls]');
      await more.focus();
      await page.keyboard.press('ArrowDown');
      assert.equal(await more.getAttribute('aria-expanded'),'true');
      assert.ok(await page.locator('#desktop-nav-more a').first().evaluate(el => el===document.activeElement));
      await page.keyboard.press('Escape');
      assert.equal(await more.getAttribute('aria-expanded'),'false');
      assert.ok(await more.evaluate(el => el===document.activeElement));
    } else {
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      await nav.locator('a[href="#contact"]').click();
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      await page.waitForFunction(() => window.scrollY>window.innerHeight && document.getElementById('contact').getBoundingClientRect().top < window.innerHeight);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 1, 'homepage overflows by '+overflow+'px at '+width);
    if (width>900) await page.locator('.desktop-nav a[href="Gallery.html"]').click({noWaitAfter:true});
    else { await toggle.click(); await nav.locator('a[href="Gallery.html"]').click({noWaitAfter:true}); }
    await page.waitForURL('**/Gallery.html', {waitUntil:'domcontentloaded'});
    assert.match(await page.title(),/Gallery/);
    assert.ok(await page.locator('#gallery .gallery-item').count()>0);
    assert.equal(await page.locator('#mario-odyssey-grid').count(),1);
    if (!legacyBaseline) assert.equal(await page.locator('a:has(time[data-site-last-updated])').getAttribute('href'),'/');
    if (width===390) {
      for (const [href,title] of [['/interactives','Interactives'],['/render','Render'],['/sofra/about','Sofra']]) {
        const response=await page.goto(base+href,{waitUntil:'domcontentloaded'});
        assert.equal(response.status(),200,href);
        assert.ok((await page.title()).includes(title),href);
      }
    }
    assert.deepEqual(faults,[],'uncaught errors');
    assert.deepEqual(brokenCode,[],'missing styles or scripts');
    results.push({width,height,reducedMotion,status:'pass'});
  } finally { await context.close(); }
}
// A short, offline complement to interactive-worlds-smoke.cjs: each scene must
// remain usable on the keyboard and by touch, even with ambient motion paused.
async function worldControls(browser,base,{width,height},touch) {
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,reducedMotion:touch?'reduce':'no-preference',serviceWorkers:'block'});
  try {
    await context.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    const page=await context.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(20000);
    const activate=async el=>{if(touch) await el.tap();else{await el.focus();await page.keyboard.press('Enter');}};
    const worlds=[['room','Pet cat'],['universe','Discover this view'],['lab','Inspect invention'],['os',''],['tokyo','Discover this district'],['particles','Discover this force']];
    for(const [id,action] of worlds){
      await page.goto(base+'/interactives/'+id,{waitUntil:'domcontentloaded'});
      const stage=page.locator('#iw-stage');
      if(!legacyBaseline)await page.locator('#iw-stage[aria-busy="false"]').waitFor();
      if(id==='os'&&await stage.locator('.iw-3d').count())await activate(page.getByRole('button',{name:'Use computer',exact:true}));
      await stage.locator(id==='os'?'.iw-os':'canvas').waitFor();
      if(!legacyBaseline) assert.equal(await stage.getAttribute('aria-busy'),'false',id+' stage readiness');
      const pause=page.locator('#iw-pause');
      // No forced animation under reduced motion; keyboard pause otherwise.
      if(!touch) await activate(pause);
      assert.equal(await pause.getAttribute('aria-pressed'),'true',id+' pause');
      if(id==='os'){
        const app=page.getByLabel('Open app',{exact:true});
        if(touch) await app.selectOption('calculator');
        else {await app.focus();await page.keyboard.press('c');await page.keyboard.press('Enter');}
        const calculator=page.getByLabel('Calculator expression');
        await calculator.fill('7*6');
        await activate(page.getByRole('button',{name:'Calculate',exact:true}));
        assert.equal(await stage.locator('[data-app="calculator"] [role="status"]').textContent(),'42');
        if(!touch && !legacyBaseline) {
          await activate(page.getByRole('button',{name:'Close Calculator',exact:true}));
          await app.selectOption('paint');
          const brush=stage.locator('[data-app="paint"] canvas');
          await brush.focus();
          const blank=await brush.evaluate(c=>c.toDataURL());
          await page.keyboard.press('Space');
          await page.keyboard.press('Shift+ArrowRight');
          assert.notEqual(await brush.evaluate(c=>c.toDataURL()),blank,'keyboard brush left the paint surface unchanged');
        }
      }else {
        await activate(page.getByRole('button',{name:action,exact:true}));
        await page.waitForFunction(()=>document.getElementById('iw-discovery').textContent.startsWith('1 /'));
        if(id==='lab'){
          const wire=page.getByRole('button',{name:'Wireframe',exact:true});
          await activate(wire);assert.equal(await wire.getAttribute('aria-pressed'),'true');
          const rotation=page.getByRole('button',{name:'Auto rotate',exact:true});
          await activate(rotation);assert.equal(await rotation.getAttribute('aria-pressed'),'false');
        }
        if(id==='particles'){
          await activate(page.getByRole('button',{name:'Burst',exact:true}));
          assert.match(await page.locator('#iw-message').textContent(),/burst/i);
        }
      }
      assert.equal(await pause.getAttribute('aria-pressed'),'true',id+' interaction unexpectedly resumed animation');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' horizontal overflow at '+width);
      if(process.env.WORLD_SCREENSHOTS){await fs.mkdir(process.env.WORLD_SCREENSHOTS,{recursive:true});
        await stage.screenshot({path:path.join(process.env.WORLD_SCREENSHOTS,(process.env.BROWSER||'chromium')+'-'+width+'-'+id+'.png')});}
      console.log('PASS '+id+' '+(touch?'touch / reduced motion':'keyboard / paused')+' '+width);
    }
    assert.deepEqual(errors,[],'interactive scene errors');
  }finally{await context.close();}
}

(async()=>{
  const server = await serve(root), base = 'http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    const engine=({chromium,firefox,webkit})[process.env.BROWSER || 'chromium'];
    assert.ok(engine,'Choose chromium, firefox or webkit');
    const options=process.env.CHROMIUM_PATH && engine===chromium ? {executablePath:process.env.CHROMIUM_PATH,args:['--disable-dev-shm-usage','--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']} : {};
    browser=await engine.launch({headless:true,...options});
    if (process.env.WORLDS_ONLY==='1') {
      await worldControls(browser,base,{width:1440,height:900},false);
      await worldControls(browser,base,{width:390,height:844},true);
      return;
    }
    for (const size of [[1440,900,'no-preference'],[768,1024,'no-preference'],[390,844,'reduce'],[320,720,'reduce']]) {
      await smoke(browser,base,...size);
      console.log('PASS '+size.join(' × '));
    }
    console.log(JSON.stringify({engine:await browser.version(),results},null,2));
  } finally { if(browser) await browser.close(); server.close(); server.closeAllConnections(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
