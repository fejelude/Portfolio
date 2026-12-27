const assert=require('node:assert/strict');
const run=require('./profile-browser.cjs');
run(['chromium','firefox','webkit'],'home-world-results',async({page,base,shot})=>{
  await page.goto(base+'/#sofra-project',{waitUntil:'domcontentloaded'});
  await page.locator('.sofra-feature').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForFunction(()=>document.querySelector('.sf-garden img').naturalWidth>0);
  for(const link of ['.sf-mini','.sofra-feature-primary']){
    assert.equal(await page.locator(link).getAttribute('href'),'/sofra/about');
  }
  await page.locator('.sf-garden').hover();
  await page.waitForFunction(()=>{
    const c=document.querySelector('.sf-garden canvas');
    return c.getContext('2d').getImageData(0,c.height-6,c.width,5).data.some(v=>v);
  });
  await shot('sofra-feature');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>{
    const c=document.querySelector('.sf-garden canvas');
    return !c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v);
  });
  await page.locator('.sf-mini').click();
  await page.waitForURL(base+'/sofra/about');
  assert.match(await page.locator('.sf-handle').innerText(),/Sofra#0986/);
}).catch(error=>{console.error(error);process.exitCode=1;});
