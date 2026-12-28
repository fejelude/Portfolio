import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHAPTERS} from '../js/home-atmosphere.mjs';
import {renderMotionAllowed,mountRenderGateway} from '../js/render-gateway.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
test('Render is between Daedalus and Sofra; clean URL and preview markup are independent',()=>{
 const html=read('index.html').toString(),start=html.indexOf('id="render-gateway"'),end=html.indexOf('id="sofra-project"');
 assert.ok(html.indexOf('id="tourbillon"')<start&&start<end);
 const section=html.slice(start,end);
 assert.match(section,/href="\/render"/);assert.ok(section.includes('The ultimate web 3D experience I built with JavaScript, TypeScript, WebGPU, and Three.js.'));
 assert.match(section,/data-src="\/assets\/render\/render-preview.mp4"/);
 assert.match(section,/<video[^>]*muted playsinline loop preload="none"/);
 assert.doesNotMatch(section,/<canvas|<video[^>]*\ssrc="/);
 assert.match(read('render.html').toString(),/href="\/#render-gateway"/);
 assert.equal(JSON.parse(read('vercel.json')).cleanUrls,true);
 const keys=CHAPTERS.map(x=>x[0]);assert.ok(keys.lastIndexOf('#tourbillon .ft-card')<keys.indexOf('#render-gateway .render-card')&&keys.lastIndexOf('#render-gateway .render-card')<keys.indexOf('#sofra-project .sofra-feature'));
});
test('supplied video is fast-start and video-only; poster is a real WebP',()=>{
 const b=read('assets/render/render-preview.mp4'),p=read('assets/render/render-poster.webp');
 assert.equal(b.toString('ascii',4,8),'ftyp');assert.ok(b.indexOf('moov')<b.indexOf('mdat'));
 const types=[];for(let i=0;i<b.length;){const size=b.readUInt32BE(i),type=b.toString('ascii',i+4,i+8);assert.ok(size>=8&&i+size<=b.length);types.push(type);i+=size;}
 assert.deepEqual(types,['ftyp','moov','mdat']);assert.equal(b.subarray(0,b.indexOf('mdat')).indexOf('soun'),-1);
 assert.ok(b.length>2e6&&b.length<2901781);assert.equal(p.toString('ascii',0,4),'RIFF');assert.equal(p.toString('ascii',8,12),'WEBP');
});
test('motion is gated by all five visibility and accessibility conditions',()=>{
 const flags={visible:true,hidden:false,suspended:false,reduced:false,paused:false};
 assert.equal(renderMotionAllowed(flags),true);
 for(const key of Object.keys(flags))assert.equal(renderMotionAllowed({...flags,[key]:!flags[key]}),false,key);
});
test('poster is held until a decoded video frame; pause, visibility and reduced motion cancel pending reveal',async()=>{
 const attrs=()=>{const set=new Map();return Object.assign(new EventTarget(),{
  setAttribute(k,v){set.set(k,v)},getAttribute(k){return set.get(k)??null},removeAttribute(k){set.delete(k)},hasAttribute(k){return set.has(k)},toggleAttribute(k,v){v?set.set(k,''):set.delete(k)},style:{setProperty(){},removeProperty(){}}
 });};
 const root=attrs(),card=attrs(),stage=attrs(),video=attrs(),control=attrs(),doc=attrs(),win=attrs(),reduced=attrs(),fine=attrs();
 reduced.matches=false;fine.matches=true;doc.hidden=false;root.ownerDocument=doc;doc.defaultView=win;
 root.querySelector=s=>({'.render-card':card,'[data-render-stage]':stage,'[data-render-video]':video,'[data-render-motion]':control})[s];
 let io,callback=null,next=0,plays=0,pauses=0;
 Object.assign(win,{AbortController,matchMedia:q=>q.includes('reduce')?reduced:fine,IntersectionObserver:class{constructor(fn){io=fn}observe(){}disconnect(){}},requestAnimationFrame(){throw Error('unexpected fallback')},cancelAnimationFrame(){}});
 Object.assign(video,{dataset:{src:'/media.mp4'},paused:true,readyState:0,videoWidth:0,videoHeight:0,duration:8,currentTime:0,play(){plays++;this.paused=false;return Promise.resolve()},pause(){pauses++;this.paused=true},load(){},requestVideoFrameCallback(fn){callback=fn;return ++next},cancelVideoFrameCallback(){callback=null}});
 const show=(target,isIntersecting)=>io([{target,isIntersecting,intersectionRatio:isIntersecting?.7:0}]);
 const dispose=mountRenderGateway(root,win);
 assert.equal(plays,0);show(root,true);assert.equal(plays,0);show(stage,true);assert.equal(plays,1);
 await Promise.resolve();assert.equal(stage.hasAttribute('data-render-playing'),false);
 video.readyState=2;video.videoWidth=1280;video.videoHeight=720;video.dispatchEvent(new Event('loadeddata'));assert.ok(callback);assert.equal(stage.hasAttribute('data-render-playing'),false);
 callback();assert.equal(stage.hasAttribute('data-render-playing'),true);
 control.dispatchEvent(new Event('click'));assert.equal(video.paused,true);assert.equal(root.hasAttribute('data-render-active'),false);
 control.dispatchEvent(new Event('click'));await Promise.resolve();assert.equal(video.paused,false);
 show(stage,false);assert.equal(video.paused,true);show(stage,true);assert.equal(video.paused,false);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(video.paused,true);
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(video.paused,false);
 reduced.matches=true;video.dispatchEvent(new Event('timeupdate'));
 assert.equal(video.paused,true);assert.equal(root.hasAttribute('data-render-active'),false);
 reduced.matches=false;reduced.dispatchEvent(new Event('change'));assert.equal(video.paused,false);
 reduced.matches=true;reduced.dispatchEvent(new Event('change'));assert.equal(video.paused,true);assert.equal(stage.hasAttribute('data-render-playing'),false);
 assert.equal(control.hidden,true);dispose();assert.ok(pauses>0);
});

test('the handcrafted Japanese sign is vector artwork and remains legible without motion',()=>{
 const html=read('index.html').toString(),sign=html.match(/<svg class="render-future-sign"[\s\S]*?<\/svg>/)[0];
 assert.match(sign,/aria-label="未来 · Future"/);assert.doesNotMatch(sign,/shape-rendering="crispEdges"/);
 assert.equal((sign.match(/class="render-future-stroke"/g)||[]).length,12);
 assert.doesNotMatch(sign,/<text\b|<image\b|<foreignObject\b/);
 const css=read('css/render-gateway.css').toString();
 assert.match(css,/\[data-render-active\] \.render-future-stroke/);
 assert.match(css,/render-future-ignite 10s/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test('Render has its own warm palette without changing celestial or Sofra anchor colors',()=>{
 const tones=key=>CHAPTERS.filter(x=>x[0]===key).map(x=>x[2]);
 assert.deepEqual(tones('#tourbillon .ft-card'),['#101e34','#10213a','#17243b']);
 assert.deepEqual(tones('#sofra-project .sofra-feature'),['#301e35','#352139']);
 for(const tone of tones('#render-gateway .render-card').slice(0,3)){
  const r=parseInt(tone.slice(1,3),16),g=parseInt(tone.slice(3,5),16),b=parseInt(tone.slice(5,7),16);
  assert.ok(r>g&&g>b&&r<70);
 }
});
