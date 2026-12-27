const {chromium,firefox,webkit,devices}=require('playwright');
const {createServer}=require('node:http');
const {readFile,mkdir}=require('node:fs/promises');
const path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(__dirname,'about-passengers-results');
const section=readFile(path.join(root,'index.html'),'utf8').then(s=>s.match(/<section id="about"[\s\S]*?<\/section>/)[0]);
const server=createServer(async(req,res)=>{
 try{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/'){
   res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/css/home-world.css"><link rel="stylesheet" href="/css/about-particle-portrait.css"><link rel="stylesheet" href="/css/about-passengers.css"><style>body{margin:0}.spacer{height:160vh}</style><body class="feje-world-home"><main><div class="spacer"></div>'+await section+'<div class="spacer"></div></main><script type="module" src="/js/about-passengers.mjs"></script><script type="module" src="/js/about-particle-portrait.mjs"></script></body></html>');return;
  }
  const file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep))throw Error('path');
  res.setHeader('Content-Type',({'.css':'text/css','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png'})[path.extname(file)]||'application/octet-stream');
  res.end(await readFile(file));
 }catch{res.writeHead(404);res.end();}
});
async function check(browser,profile,name,url){
 const page=await browser.newPage(profile),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(url);
  const passengers=page.locator('[data-about-passengers]');
  assert.equal(await page.locator('[data-particle-portrait]').count(),1);
  await passengers.scrollIntoViewIfNeeded();
  await page.waitForSelector('[data-passenger-ready]');
  const pose=()=>passengers.getAttribute('data-passenger-cel');
  await page.waitForFunction(()=>document.querySelector('[data-about-passengers]').dataset.passengerCel==='0');
  if(profile.hasTouch)await passengers.tap();
  else await passengers.hover();
  await page.waitForFunction(()=>['2','3','4'].includes(document.querySelector('[data-about-passengers]').dataset.passengerCel));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.querySelector('[data-about-passengers]').dataset.passengerCel==='0');
  await page.waitForTimeout(500);
  assert.equal(await pose(),'0');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await passengers.screenshot({path:path.join(out,name+'.png')});
  assert.deepEqual(errors,[]);
  console.log(name,'passengers respond and respect motion preference');
 }finally{await page.close();}
}
(async()=>{
 await mkdir(out,{recursive:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 for(const [name,engine] of Object.entries({chromium,firefox,webkit})){
   const b=await engine.launch();
   try{
    await check(b,{viewport:{width:1366,height:768}},name+'-desktop',url);
    await check(b,{viewport:{width:390,height:844},hasTouch:true},name+'-touch',url);
   }finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{server.close();server.closeAllConnections()});
