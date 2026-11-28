import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mountPixelShortcuts} from '../js/pixel-shortcuts.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('three native destinations in order, accessible links and four frames each',()=>{
 const html=read('index.html'),cluster=html.match(/<div class="profile-action-cluster"[\s\S]*?<\/div>/)[0];
 const links=[...cluster.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map(m=>m[0]);
 assert.equal(links.length,3);assert.match(links[0],/href="https:\/\/www\.roblox\.com\/users\/\d+\/profile"/);
 assert.match(links[1],/href="\/admin"/);assert.match(links[0],/aria-label="Roblox Profile"/);assert.match(links[1],/aria-label="Admin Panel"/);
 assert.match(links[2],/href="https:\/\/www\.instagram\.com\/fejelude\/"/);assert.match(links[2],/aria-label="Instagram Profile"/);
 assert.match(links[2],/target="_blank"/);assert.match(links[2],/rel="noopener noreferrer"/);
 for(const link of links){assert.deepEqual([...link.matchAll(/data-shortcut-frame="(\d)"/g)].map(m=>Number(m[1])),[0,1,2,3]);assert.match(link,/aria-hidden="true"/);}
 assert.match(read('js/living-desktop.mjs'),/pixel-shortcut', 'shortcut'/);
 assert.match(read('js/living-mobile.mjs'),/pixel-shortcut--vault', 'signal'/);
});
test('visibility, reduced motion, page lifecycle and disposal gate all three sprites',()=>{
 const make=()=>{const a=new Set();return {a,toggleAttribute:(k,v)=>v?a.add(k):a.delete(k),removeAttribute:k=>a.delete(k)}};
 const links=[make(),make(),make()],doc=new EventTarget(),win=new EventTarget(),media=new EventTarget();
 doc.querySelectorAll=()=>links;doc.hidden=false;win.AbortController=AbortController;win.matchMedia=()=>media;media.matches=false;
 let cb,disconnected=false;
 win.IntersectionObserver=class{constructor(fn){cb=fn}observe(){}disconnect(){disconnected=true}};
 const dispose=mountPixelShortcuts(doc,win);assert.ok(links.every(l=>!l.a.size));
 cb(links.map(target=>({target,isIntersecting:true})));assert.ok(links.every(l=>l.a.size));
 cb([{target:links[0],isIntersecting:false}]);assert.ok(!links[0].a.size&&links[1].a.size&&links[2].a.size);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.ok(links.every(l=>!l.a.size));
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));assert.ok(links[1].a.size&&links[2].a.size);
 media.matches=true;media.dispatchEvent(new Event('change'));assert.ok(links.every(l=>!l.a.size));
 media.matches=false;media.dispatchEvent(new Event('change'));assert.ok(links[1].a.size);
 const hide=new Event('pagehide');Object.defineProperty(hide,'persisted',{value:true});win.dispatchEvent(hide);assert.ok(!links[1].a.size);
 win.dispatchEvent(new Event('pageshow'));assert.ok(links[1].a.size);
 dispose();assert.ok(disconnected&&links.every(l=>!l.a.size));
});

test('Roblox profile artwork is a tilted square with a transparent central cutout, not an avatar',()=>{
 const html=read('index.html'),link=html.match(/<a\b[^>]*class="[^"]*pixel-shortcut--profile"[^>]*>[\s\S]*?<\/a>/)[0];
 assert.match(link,/d="M7 7H29V29H7Z M14 14H22V22H14Z" fill-rule="evenodd"/);
 assert.deepEqual([...link.matchAll(/rotate\((\d+) 18 18\)/g)].map(m=>Number(m[1])),[14,24,14,5]);
 assert.equal((link.match(/href="#pixel-shortcut-profile"/g)||[]).length,4);
 assert.match(link,/#dac2fa/);assert.match(link,/#d6adff/);
});

test('Instagram artwork uses one stable camera pictogram and four independent pixel frames',()=>{
 const html=read('index.html'),link=html.match(/<a\b[^>]*class="[^"]*pixel-shortcut--instagram"[^>]*>[\s\S]*?<\/a>/)[0];
 assert.match(link,/viewBox="0 0 36 36"/);assert.match(link,/id="pixel-shortcut-instagram-camera"/);
 assert.match(link,/<circle cx="18" cy="19" r="6.1"/);assert.match(link,/<rect x="23" y="13" width="3" height="3"/);
 assert.equal((link.match(/href="#pixel-shortcut-instagram-camera"/g)||[]).length,4);
 assert.equal((link.match(/href="#pixel-shortcut-instagram-tile"/g)||[]).length,4);
 assert.match(read('css/pixel-shortcuts.css'),/pixel-shortcut--instagram/);
 assert.match(read('js/living-mobile.mjs'),/pixel-shortcut--instagram', 'stars', '--shortcut-accent'/);
 assert.doesNotMatch(link,/<script|<iframe|<image|onclick=/);
});
