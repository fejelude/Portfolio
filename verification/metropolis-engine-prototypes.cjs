// Isolated research harness. No production dependency or runtime changes.
const {chromium}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path'),{createServer}=require('node:http');
const root=path.resolve(__dirname,'..'),out=path.resolve('verification/metropolis-research-results');
const server=createServer(async(req,res)=>{try{
 const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+(p==='/'?'/index.html':p));
 if(!file.startsWith(root+path.sep))throw Error('path');
 const data=await fs.readFile(file),ext=path.extname(file);
 res.writeHead(200,{'Content-Type':({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.svg':'image/svg+xml'})[ext]||'application/octet-stream'});res.end(data);
}catch{res.writeHead(404).end();}});
(async()=>{
 await fs.mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port,results=[];
 const modes=[['threePrototype','three-webgl2',['--enable-unsafe-swiftshader']],['webgpuPrototype','raw-webgpu',['--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-features=Vulkan','--disable-vulkan-surface']]];
 for(const [method,name,args] of modes){
  let browser;
  try{
   browser=await chromium.launch({args});const page=await browser.newPage({viewport:{width:1440,height:900}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await page.goto(url+'/?cityTier=0&cityPhase=90',{waitUntil:'domcontentloaded'});
   await page.locator('#learning').evaluate(el=>window.scrollTo({top:scrollY+el.getBoundingClientRect().top-innerHeight*.04,behavior:'instant'}));
   await page.waitForFunction(()=>!document.querySelector('.dw-motion').hidden,{timeout:20000});
   await page.locator('.dw-motion').click();
   await page.locator('#dw-workflow').evaluate(el=>window.scrollTo({top:scrollY+el.getBoundingClientRect().top-innerHeight*.10,behavior:'instant'}));
   const info=await page.evaluate(async name=>{const mod=await import('/verification/metropolis-engine-prototypes.mjs');const v=await mod[name]();window.__prototypeCleanup=v.cleanup;delete v.cleanup;return v;},method);
   await page.screenshot({path:path.join(out,name+'.png')});
   if(info.capability==='rendered')await page.locator('.dw-city-paint canvas').last().screenshot({path:path.join(out,name+'-geometry.png')});
   results.push({name,...info,errors:errors.filter(x=>!x.includes('Failed to load resource')).slice(0,15)});
   await page.evaluate(()=>window.__prototypeCleanup?.());
  }catch(e){results.push({name,capability:'failed',error:e.stack});}finally{await browser?.close();}
 }
 // Reference snapshots: public live demos, no assets or source are added to the repo.
 // A captured loading/error screen is explicitly not evidence of rendering.
 const refs=[['cyber-web-city','https://greggman.github.io/cyber-web-city/'],['neon-zenith','https://zenith.billpwchan.art/'],['city-tour','https://joelstrait.com/citytour/']];
 for(const [name,url] of refs){let browser;try{
  browser=await chromium.launch({args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-features=Vulkan','--disable-vulkan-surface']});
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
  await page.waitForTimeout(10000);
  await page.screenshot({path:path.join(out,'reference-'+name+'.png')});
  const info=await page.evaluate(()=>({title:document.title,canvas:[...document.querySelectorAll('canvas')].map(c=>({width:c.width,height:c.height})),gpu:!!navigator.gpu,body:document.body.innerText.slice(0,450)}));
  results.push({name,url,status:response?.status(),...info,errors});
 }catch(e){results.push({name,url,error:e.message});}finally{await browser?.close();}}
 await fs.writeFile(path.join(out,'prototype-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results));server.close();
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
