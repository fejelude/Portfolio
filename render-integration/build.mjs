import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const specs=JSON.parse(await fs.readFile(path.join(root,'render-integration/upstreams.json'),'utf8'));
const baseline=process.env.FEJE_BASELINE_DIR?path.resolve(process.env.FEJE_BASELINE_DIR):null;
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'feje-render-'));
// Never pass deployment/API secrets to third-party build scripts.
const env=Object.fromEntries(['PATH','HOME','USER','TMPDIR','TMP','TEMP','SystemRoot','USERPROFILE','LOCALAPPDATA','APPDATA','ComSpec','PATHEXT','LANG','LC_ALL','CI','HTTPS_PROXY','HTTP_PROXY','NO_PROXY','SSL_CERT_FILE','NODE_EXTRA_CA_CERTS'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
Object.assign(env,{PUPPETEER_SKIP_DOWNLOAD:'true',GIT_TERMINAL_PROMPT:'0',npm_config_audit:'false',npm_config_fund:'false'});
function run(cwd,cmd,args){
 // Windows npm.cmd cannot be passed to spawnSync without a shell. Invoke the
 // CLI directly so build arguments stay separate and no shell is required.
 if(cmd==='npm' && process.platform==='win32'){
  const cli=process.env.npm_execpath || path.join(path.dirname(process.execPath),'node_modules','npm','bin','npm-cli.js');
  cmd=process.execPath;args=[cli,...args];
 }
 const r=spawnSync(cmd,args,{cwd,env,stdio:'inherit'});if(r.error||r.status!==0)throw Error(cmd+' '+args.join(' ')+' failed: '+(r.error||r.status));}
function capture(cwd,cmd,args){const r=spawnSync(cmd,args,{cwd,env,encoding:'utf8'});if(r.error||r.status!==0)throw Error(r.stderr||String(r.error));return r.stdout.trim();}
function once(s,a,b){assert.equal(s.split(a).length,2,'Upstream patch anchor changed: '+a.slice(0,100));return s.replace(a,b);}
async function patch(dir,name,fn){const p=path.join(dir,name);await fs.writeFile(p,fn(await fs.readFile(p,'utf8')));}
async function walk(dir){const entries=await fs.readdir(dir,{withFileTypes:true});return (await Promise.all(entries.map(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]))).flat();}
const prefix=id=>'/render/engines/'+id+'/';
async function cyber(dir){
 await patch(dir,'src/main.ts',s=>{
  s=once(s,"if (params.get('mute') === '1') ui.sound = false;","ui.sound = false; // explicit opt-in per visit");
  s=once(s,'  const renderer = new Renderer(gpu);','  const renderer = new Renderer(gpu);\n  window.addEventListener("pagehide", () => gpu.device.destroy(), {once:true});');
  s=once(s,"      const worker = new Worker('city-worker.js', {type: 'module'});",'      const worker = new Worker("/render/engines/cyber-web-city/city-worker.js", {type: "module"});\n      window.addEventListener("pagehide", () => worker.terminate(), {once:true});');
  s=once(s,'  const audio = new Ambience(seed);\n  audio.setMuted(!ui.sound);','  const audio = new Ambience(seed);\n  audio.setMuted(!ui.sound);\n  document.addEventListener("visibilitychange", () => audio.setSuspended(document.hidden));\n  window.addEventListener("pagehide", () => audio.close(), {once:true});');
  s=once(s,'  controls.onDriveClick = () => setDriving(!drive.active);','  controls.onDriveClick = () => setDriving(!drive.active);\n  window.addEventListener("feje-mode", (e) => setDriving((e as CustomEvent).detail === "explore"));');
  s=once(s,'  function frame(now: number) {','  function frame(now: number) {\n    if (document.hidden || document.documentElement.hasAttribute("data-feje-paused")) { last = now; requestAnimationFrame(frame); return; }');
  s=once(s,'    renderer.render(camera, time + animOffset, dt, settings);','    renderer.render(camera, time + animOffset, dt, settings);\n    if (!document.documentElement.hasAttribute("data-feje-ready")) { document.documentElement.setAttribute("data-feje-ready", ""); window.dispatchEvent(new Event("feje-ready")); }');
  s=once(s,'main().catch(e => {','main().catch(e => {\n  window.dispatchEvent(new Event("feje-failed"));');
  s=once(s,'  onGpuError(showError);','  onGpuError(msg => { showError(msg); window.dispatchEvent(new Event("feje-failed")); });');
  return s;
 });
 await patch(dir,'src/audio/ambience.ts',s=>once(s,'  /** Call every frame:', '  setSuspended(hidden: boolean) { if (this.ctx) { if (hidden) void this.ctx.suspend(); else if (!this.muted) void this.ctx.resume(); } }\n  close() { if (this.ctx) void this.ctx.close(); }\n\n  /** Call every frame:'));
}
async function neon(dir){
 // Vite base cannot rewrite runtime string literals; scope actual public paths.
 const names=await fs.readdir(path.join(dir,'public'));
 const rx=new RegExp("([\"'\x60])\\/("+names.map(s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')).join('|')+")(?=\\/|[\"'\x60])",'g');
 for(const p of await walk(path.join(dir,'src'))){if(!/\.(js|css)$/.test(p))continue;const s=await fs.readFile(p,'utf8'),next=s.replace(rx,(_,q,n)=>q+prefix('neon-zenith')+n);if(s!==next)await fs.writeFile(p,next);}
 await patch(dir,'src/main.js',s=>{
  s=once(s,'  const sound = new Sound(settings);','  const sound = new Sound(settings);\n  document.addEventListener("visibilitychange", () => { if (sound.ctx) { if (document.hidden) void sound.ctx.suspend(); else if (window.__fejeAudioEnabled) void sound.ctx.resume(); } });\n  window.addEventListener("pagehide", () => { renderer.setAnimationLoop(null); if (sound.ctx) void sound.ctx.close(); renderer.dispose(); }, {once:true});\n  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); window.dispatchEvent(new Event("feje-failed")); });\n  renderer.backend.device?.lost?.then(() => window.dispatchEvent(new Event("feje-failed")));');
  s=once(s,'  function frame(now) {','  function frame(now) {\n    if (document.hidden || document.documentElement.hasAttribute("data-feje-paused")) { last = now; return; }');
  s=once(s,'    post.render();\n  }\n  probe.update','    post.render();\n    if (!document.documentElement.hasAttribute("data-feje-ready")) { document.documentElement.setAttribute("data-feje-ready", ""); window.dispatchEvent(new Event("feje-ready")); }\n  }\n  probe.update');
  s=once(s,'  if (touch) game.touchUi = touchUi;','  if (touch) game.touchUi = touchUi;\n  window.addEventListener("feje-mode", e => { if (e.detail === "explore") game.startFree(); else { if (game.run) game.endRun(); game.title(); } });\n  window.addEventListener("feje-audio", e => { window.__fejeAudioEnabled = !!e.detail; if (e.detail) sound.start(); else if (sound.ctx) void sound.ctx.suspend(); });');
  s=once(s,'  console.error(e);\n  const msg','  window.dispatchEvent(new Event("feje-failed"));\n  console.error(e);\n  const msg');
  s=once(s,"  ui.querySelector('#loader .lw')?.insertAdjacentHTML('beforeend', \x60<div class=\"err\">\x24{msg}</div>\x60);",'  const error = document.createElement("div"); error.className = "err"; error.textContent = msg; ui.querySelector("#loader .lw")?.append(error);');
  return s;
 });
 await patch(dir,'src/audio/audio.js',s=>once(s,'  start() {\n    if (this.ctx)', '  start() {\n    if (!window.__fejeAudioEnabled || document.hidden) return;\n    if (this.ctx)'));
}
function shell(s,spec){
 const p=prefix(spec.id),isCyber=spec.id==='cyber-web-city';
 s=s.replace(/,\s*(?:maximum-scale=1|user-scalable=no)/g,'');
 if(isCyber){s=once(s,'<head>','<head><base href="'+p+'">');s=once(s,'html, body, canvas {','canvas {');}
 let entry;
 s=s.replace(/<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["']([^"']+)["'][^>]*><\/script>/g,(_,url)=>{assert.ok(!entry,'multiple entry modules');entry=url.startsWith('/')?url:p+url;return '';});
 assert.ok(entry,'upstream entry module missing');
 s=s.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>/g,'');
 s=once(s,'</head>','<link rel="stylesheet" href="/css/render-experience.css"><link rel="stylesheet" href="/css/reveal.css"></head>');
 const title=spec.name+(isCyber?'':' · 霓虹天頂');
 const menu='<div id="feje-experience" data-engine="'+spec.id+'" data-entry="'+entry+'"><img id="feje-loading-poster" src="/assets/render/'+spec.id+'-poster.jpg" alt="" aria-hidden="true"><nav class="feje-experience-nav" aria-label="FEJELUDE experience"><a href="/render">← Render</a><strong>'+title+'</strong><button type="button" data-feje-menu aria-expanded="false" aria-controls="feje-experience-controls">Controls</button><div id="feje-experience-controls" hidden><button type="button" data-feje-mode="cinematic">Cinematic</button><button type="button" data-feje-mode="explore">Explore</button><button type="button" data-feje-pause aria-pressed="false">Pause</button><button type="button" data-feje-fullscreen>Fullscreen</button>'+(!isCyber?'<button type="button" data-feje-audio aria-pressed="false">Enable sound</button>':'')+'<p>'+(isCyber?'Native gear: quality, rain, sound and flight settings. WASD / arrows, Q/E, F, C.':'Native menu: graphics, map, audio and controls. WASD, Space/C, V, Esc; touch and gamepad supported.')+'</p><a href="'+p+'credits">Credits &amp; Source</a></div></nav><section id="feje-experience-status" role="status"><b>'+title+'</b><span data-feje-status>Preparing renderer</span><button data-feje-start type="button" hidden>Start experience</button><button data-feje-retry type="button" hidden>Retry</button></section></div>';
 return once(s,'</body>',menu+'<script type="module" src="/js/render-experience.mjs"></script></body>');
}
function escapeHtml(s){return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');}
async function publish(dir,spec){
 const dist=path.join(dir,'dist'),dest=path.join(root,'render','engines',spec.id);
 await fs.rm(dest,{recursive:true,force:true});await fs.mkdir(dest,{recursive:true});
 await fs.cp(dist,dest,{recursive:true,filter:p=>!p.endsWith('.map')});
 const built=await fs.readFile(path.join(dist,'index.html'),'utf8');
 await fs.mkdir(path.join(root,'render'),{recursive:true});
 await fs.writeFile(path.join(root,'render',spec.id+'.html'),shell(built,spec));
 await fs.rm(path.join(dest,'index.html'),{force:true});
 const license=await fs.readFile(path.join(dir,spec.license),'utf8');
 await fs.writeFile(path.join(dest,'LICENSE.txt'),license);
 const credits=spec.id==='neon-zenith'?await fs.readFile(path.join(dir,'CREDITS.md'),'utf8'):'Procedural city, vehicle models, graphics and synthesized score by Gregg Tavares.';
 await fs.writeFile(path.join(dest,'CREDITS.txt'),credits);
 const licenseDir=path.join(dest,'dependency-licenses');await fs.mkdir(licenseDir,{recursive:true});
 const lock=JSON.parse(await fs.readFile(path.join(dir,'package-lock.json'),'utf8'));
 for(const key of Object.keys(lock.packages||{}).filter(k=>k.startsWith('node_modules/')&&!lock.packages[k].dev)){
  const pkg=path.join(dir,key);let entries;try{entries=await fs.readdir(pkg);}catch{continue;}
  for(const name of entries.filter(n=>/^(LICENSE|LICENCE|COPYING|OFL|NOTICE)([.-]|$)/i.test(n))){
   const file=path.join(pkg,name);if((await fs.stat(file)).isFile())await fs.copyFile(file,path.join(licenseDir,key.replaceAll('/','_')+'_'+name));
  }
 }
 await fs.writeFile(path.join(dest,'credits.html'),'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Credits · '+spec.name+'</title><link rel="stylesheet" href="/css/render-experience.css"><body class="feje-credits"><main><a href="/render/'+spec.id+'">← Experience</a><h1>'+spec.name+'</h1><p>Original by '+spec.author+'. FEJELUDE integration and interface customization.</p><p><a href="https://github.com/'+spec.repo+'/tree/'+spec.revision+'">Pinned upstream source</a> · <a href="'+spec.live+'">Original website</a> · <a href="'+prefix(spec.id)+'LICENSE.txt">MIT license</a> · <a href="'+prefix(spec.id)+'CREDITS.txt">Asset credits</a></p><pre>'+escapeHtml(credits)+'</pre><pre>'+escapeHtml(license)+'</pre></main></body></html>');
 await fs.copyFile(path.join(dir,spec.poster),path.join(root,'assets/render',spec.id+'-poster.jpg'));
 const actual=path.join(root,'assets/render',spec.id+'-captured.webp'),video=path.join(root,'assets/render',spec.id+'-preview.mp4');
 try{await fs.access(actual);await fs.access(video);
  await patch(root,'render.html',s=>s.replace('<!-- FEJE_PREVIEW:'+spec.id+' -->','<video class="render-preview" data-render-video data-src="/assets/render/'+spec.id+'-preview.mp4" poster="/assets/render/'+spec.id+'-captured.webp" width="1280" height="720" muted playsinline loop preload="none" aria-hidden="true" tabindex="-1" disablepictureinpicture disableremoteplayback></video>').replace('/assets/render/'+spec.id+'-poster.jpg" width','/assets/render/'+spec.id+'-captured.webp" width').replace(spec.name+': original upstream rendering screenshot',spec.name+': captured real-time rendering'));
 }catch(e){if(e.code!=='ENOENT')throw e;console.log(spec.id+': integrated capture not committed; using attributed upstream still.');}
 const output=await walk(dest);const sizes=await Promise.all(output.map(p=>fs.stat(p).then(s=>s.size)));
 console.log(spec.id+' deployed assets: '+sizes.reduce((a,b)=>a+b,0)+' bytes; largest '+Math.max(...sizes));
}
try{
 for(const spec of specs){
  assert.match(spec.revision,/^[a-f0-9]{40}$/);assert.match(spec.repo,/^[\w.-]+\/[\w.-]+$/);assert.match(spec.id,/^[a-z-]+$/);
  const dir=path.join(tmp,spec.id);await fs.mkdir(dir);
  run(dir,'git',['init','-q']);run(dir,'git',['fetch','--depth=1','https://github.com/'+spec.repo+'.git',spec.revision]);run(dir,'git',['-c','core.autocrlf=false','checkout','--detach','FETCH_HEAD']);
  assert.equal(capture(dir,'git',['rev-parse','HEAD']),spec.revision);
  run(dir,'npm',['ci','--include=dev']);
  const isCyber=spec.id==='cyber-web-city';
  if(baseline){
   if(isCyber){run(dir,'npm',['run','build']);run(dir,'npm',['run','test:unit']);run(dir,'npm',['run','build:prod']);}else run(dir,'npm',['run','build']);
   const dest=path.join(baseline,spec.id);await fs.mkdir(dest,{recursive:true});await fs.cp(path.join(dir,'dist'),dest,{recursive:true});
  }
  if(isCyber)await cyber(dir);else await neon(dir);
  if(isCyber)run(dir,'npm',['run','build:prod']);else run(dir,'npm',['run','build','--','--base',prefix(spec.id)]);
  await publish(dir,spec);
 }
}finally{await fs.rm(tmp,{recursive:true,force:true});}
