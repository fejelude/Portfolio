import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizePointer,parallaxTarget,motionAllowed,weatherSize,approach,mountCityAtmosphere} from '../js/render-city-atmosphere.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('bounded input and time-independent easing',()=>{
 assert.deepEqual(normalizePointer(50,25,100,50),{x:0,y:0});
 assert.deepEqual(normalizePointer(-20,90,100,50),{x:-1,y:1});
 assert.deepEqual(parallaxTarget({x:1,y:1},1,1),{x:12,y:17});
 assert.ok(Math.abs(parallaxTarget({x:-1,y:-1},0,.3).x+3.6)<1e-9);
 assert.ok(approach(0,1,.016)>0&&approach(0,1,.016)<1);
 for(const key of ['hidden','paused','reduced','suspended'])assert.equal(motionAllowed({[key]:true}),false);
 assert.equal(motionAllowed({visible:false}),false);assert.equal(motionAllowed({}),true);
 for(const [w,h] of [[390,844],[3840,2160],[844,390]]){const s=weatherSize(w,h);assert.ok(s.w*s.h<1152000);assert.ok(s.w<=w*1.28+1);}
});
test('art is original, static, responsive and scoped to the directory',()=>{
 const html=read('render.html');assert.match(html,/Just some cool stuff running in your browser\./);assert.match(html,/A whole cyberpunk city you can fly around in\./);assert.match(html,/Flying around futuristic Hong Kong in the rain\./);
 assert.equal((html.match(/Explore City/g)||[]).length,2);assert.doesNotMatch(html,/Credits &amp; Licenses|class="collection-credits"/);assert.doesNotMatch(html,/class="city-credit"/);
 for(const name of ['depth','facades','foreground'])for(const suffix of ['','-portrait']){const art=read('assets/render/city/'+name+suffix+'.svg');assert.match(art,/<svg/);assert.doesNotMatch(art,/<image|<text|https?:\/\/(?!www\.w3\.org)/);}
 assert.match(html,/FEJE_PREVIEW:cyber-web-city|data-src="\/assets\/render\/cyber-web-city-preview.mp4"/);assert.match(html,/FEJE_PREVIEW:neon-zenith|data-src="\/assets\/render\/neon-zenith-preview.mp4"/);
 assert.doesNotMatch(read('index.html'),/render-city-atmosphere/);assert.doesNotMatch(html,/<iframe|\/render\/engines\/[^" ]+\.js/);
});
test('one scheduler, pause/resume, reduced motion and disposal',()=>{
 const target=()=>Object.assign(new EventTarget(),{attrs:new Map(),style:{setProperty(){}},setAttribute(k,v){this.attrs.set(k,v)},toggleAttribute(k,v){v?this.attrs.set(k,''):this.attrs.delete(k)},removeAttribute(k){this.attrs.delete(k)}});
 const doc=target(),win=target(),body=target(),root=target(),button=target(),media=target(),fine=target(),canvas=target(),layer=target();let next=0,scheduled=new Map();
 Object.assign(doc,{body,hidden:false,documentElement:{scrollHeight:1000},querySelector:()=>button});Object.assign(root,{ownerDocument:doc,clientWidth:390,clientHeight:844,querySelector:()=>canvas,querySelectorAll:()=>[layer]});layer.dataset={cityDepth:'1'};canvas.getContext=()=>null;
 media.matches=false;fine.matches=false;Object.assign(win,{AbortController,scrollY:0,matchMedia:q=>q.includes('reduce')?media:fine,requestAnimationFrame(fn){scheduled.set(++next,fn);return next},cancelAnimationFrame(id){scheduled.delete(id)}});
 const dispose=mountCityAtmosphere(root,win);assert.equal(scheduled.size,1);
 const tick=[...scheduled.entries()][0];scheduled.delete(tick[0]);tick[1](17);assert.equal(scheduled.size,1);
 button.dispatchEvent(new Event('click'));assert.equal(scheduled.size,0);assert.equal(button.attrs.get('aria-pressed'),'true');
 button.dispatchEvent(new Event('click'));assert.equal(scheduled.size,1);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(scheduled.size,0);
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(scheduled.size,1);
 media.matches=true;media.dispatchEvent(new Event('change'));assert.equal(scheduled.size,0);assert.equal(button.hidden,true);
 media.matches=false;media.dispatchEvent(new Event('change'));assert.equal(scheduled.size,1);
 dispose();assert.equal(scheduled.size,0);
});
