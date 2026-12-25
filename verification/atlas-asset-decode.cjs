/**
 * Asset-kit browser test without a GPU workload. Not an FPS or full game
 * test: atlas-smoke.cjs separately verifies actual player entry and controls.
 * Optional ATLAS_LAUNCH_JSON works like the main smoke script.
 */
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),assetPrefix='/render/atlas/assets/';
const mime={'.js':'application/javascript','.mjs':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'};
const tally=new Map();
let stage='setup';
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost').pathname;
  if(url==='/fixture'){res.writeHead(200,{'Content-Type':'text/html'}).end('<title>Local Atlas asset decoder test</title>');return;}
  try{
    const p=path.resolve(root,'.'+decodeURIComponent(url));
    assert.ok(p.startsWith(root+path.sep));
    const data=await fs.readFile(p);
    if(url.startsWith(assetPrefix))tally.set(stage+':'+url,(tally.get(stage+':'+url)||0)+data.length);
    res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream','Content-Length':data.length,'Cache-Control':'no-store'}).end(data);
  }catch{res.writeHead(404).end();}
});
let browser;
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  browser=await chromium.launch(process.env.ATLAS_LAUNCH_JSON?JSON.parse(process.env.ATLAS_LAUNCH_JSON):{args:['--disable-gpu']});
  const page=await browser.newPage({viewport:{width:320,height:200}});await page.goto('http://127.0.0.1:'+server.address().port+'/fixture');
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  stage='low';
  const low=await page.evaluate(async()=>{
    const THREE=await import('/js/vendor/three-r160.1.mjs'),{createAtlasAssetKit,SURFACE_LIBRARY}=await import('/render/atlas/asset-loader.mjs');
    const kit=createAtlasAssetKit(THREE);window.assetKitTest=kit;kit.setQuality('low');
    for(const key of Object.keys(SURFACE_LIBRARY))kit.maps(key);
    for(const key of ['tokyo-izakaya','tokyo-market','tokyo-upper','tokyo-electronics','service-kiosk','curtainwall-upper'])kit.storefront(key);
    for(const key of ['blossom','broadleaf','fern','willow','grassTuft','azalea','maple'])kit.foliage(key);
    const propKeys=['planter','cabinet','bench','cabinetWide','crate'];for(const key of propKeys)kit.prop(key);
    window.assetTestPavers=kit.maps('pavers').color;
    await kit.ready;
    const props=Object.fromEntries(propKeys.map(key=>[key,kit.prop(key).geometry.index.count/3]));
    const image=kit.prop('crate').material.map.image,canvas=document.createElement('canvas');
    canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let clear=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]<100)clear++;
    return {...kit.stats(),size:window.assetTestPavers.image.width,props,crateCutout:clear/(pixels.length/4),crateAlphaTest:kit.prop('crate').material.alphaTest};
  });
  assert.equal(low.failures,0);assert.equal(low.pending,0);assert.equal(low.decodedSources,low.sources);
  assert.equal(low.size,512);assert.ok(low.peakConcurrentDecodes<=low.decodeConcurrency);
  assert.deepEqual(low.props,{planter:3080,cabinet:4404,bench:630,cabinetWide:6268,crate:5840});
  assert.ok(low.crateCutout>.02&&low.crateCutout<.9);assert.equal(low.crateAlphaTest,.45);
  stage='ultra';
  const ultra=await page.evaluate(async()=>{
    const kit=window.assetKitTest;kit.setQuality('ultra');await kit.ready;
    return {...kit.stats(),size:window.assetTestPavers.image.width,identity:window.assetTestPavers===kit.maps('pavers').color};
  });
  assert.equal(ultra.size,1024);assert.ok(ultra.identity);assert.ok(ultra.estimatedTextureBytes>low.estimatedTextureBytes);assert.equal(ultra.failures,0);
  stage='travel';
  const travel=await page.evaluate(async()=>{
    const kit=window.assetKitTest;kit.releaseRegion('shanghai');for(const key of ['shanghai-upper','shanghai-artcafe','shanghai-shikumen'])kit.storefront(key);
    await kit.ready;const s=kit.stats();kit.dispose();return s;
  });
  assert.equal(travel.localizedStorefronts,5);assert.equal(travel.failures,0);assert.ok(travel.sources<ultra.sources);
  assert.ok(![...tally.keys()].some(p=>p.startsWith('low:')&&p.endsWith('/asphalt-color.webp')&&!p.includes('/levels/')));
  assert.equal(errors.length,0,errors.join('\n'));
  console.log(JSON.stringify({scope:'production asset loader, actual browser decode; no world/GPU draw',low,ultra,travel,
    network:Object.fromEntries(['low','ultra','travel'].map(stage=>{const requests=[...tally].filter(x=>x[0].startsWith(stage+':'));return[stage,{requests:requests.length,encodedBytes:requests.reduce((sum,x)=>sum+x[1],0)}];}))},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.close();});
