// Exercise the production markup and ES modules without contacting Discord.
const {readFileSync,existsSync,mkdirSync}=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const config=JSON.parse(readFileSync(path.join(root,'vercel.json')));
const base='http://localhost';
async function run(engines,out,check){
  for(const engine of engines){
    const browser=await require('playwright')[engine].launch();
    try{
      for(const width of [1440,390]){
        const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<500});
        const errors=[],requests=[];
        page.setDefaultTimeout(12000);
        page.on('pageerror',error=>errors.push(error.message));
        await page.addInitScript(()=>localStorage.setItem('portfolio.entrance.disabled','1'));
        await page.route('**/*',async route=>{
          const url=new URL(route.request().url());
          requests.push(url.pathname);
          if(url.origin!==base||url.pathname.startsWith('/api/'))return route.abort();
          const name=config.rewrites.find(r=>r.source===url.pathname)?.destination||url.pathname;
          const file=path.resolve(root,'.'+(name==='/'?'/index.html':name+(path.extname(name)?'':'.html')));
          if(!file.startsWith(root+path.sep)||!existsSync(file))return route.fulfill({status:404});
          const headers=Object.fromEntries((config.headers.find(r=>r.source===url.pathname)?.headers||[]).map(h=>[h.key,h.value]));
          if(file.endsWith('.mjs'))headers['Content-Type']='text/javascript';
          return route.fulfill({path:file,headers});
        });
        const shot=async label=>{
          const dir=path.join(__dirname,out);
          mkdirSync(dir,{recursive:true});
          await page.screenshot({path:path.join(dir,label+'-'+engine+'-'+width+'.png')});
        };
        await check({page,base,shot,width,requests});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        assert.deepEqual(errors,[]);
        await page.close();
        console.log(out,engine,width,'passed');
      }
    }finally{await browser.close();}
  }
}
module.exports=run;
