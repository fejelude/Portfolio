const $=id=>document.getElementById(id);
const labels={instagram:'Instagram',tiktok:'TikTok',youtube:'YouTube',stories:'Instagram'};
const hosts=/(\.|^)(?:instagram\.com|youtu\.be|youtube\.com|youtube-nocookie\.com|tiktok\.com)$/i;
let mode,worker,task,choices=[],filename,archive,job,source,saveURL;
const urls=new Set();
const local=blob=>{const url=URL.createObjectURL(blob);urls.add(url);return url};
const release=url=>{URL.revokeObjectURL(url);urls.delete(url)};
const msg=text=>{$('status').textContent=text};
const bytes=n=>n>1e9?(n/1e9).toFixed(2)+' GB':n>1e6?(n/1e6).toFixed(1)+' MB':Math.ceil(n/1000)+' KB';
function busy(text,save=false){
 $('transfer').hidden=false;$('progress').removeAttribute('value');
 $('save').disabled=$('format').disabled=$('quality').disabled=save;
 $('options').setAttribute('aria-busy','true');msg(text);
}
function idle(text){
 $('transfer').hidden=true;
 $('save').disabled=$('format').disabled=$('quality').disabled=false;
 $('options').setAttribute('aria-busy','false');msg(text);
}
function reset(clearPost=true){
 task?.abort();task=new AbortController();
 if(job)worker?.postMessage({cancel:true});
 job=null;worker?.terminate();worker=null;archive?.();archive=null;
 $('preview').replaceChildren();$('options').hidden=$('saved').hidden=$('library').hidden=true;
 if(clearPost){$('post').hidden=true;$('post').replaceChildren()}
 for(const url of urls)release(url);
 saveURL=null;idle('');
}
function route(){
 reset();mode=location.hash.slice(1);
 const active=Object.hasOwn(labels,mode);
 $('catalog').hidden=active;$('workspace').hidden=!active;
 window.scrollTo(0,0);
 if(!active)return;
 const stories=mode==='stories';
 $('stories').hidden=!stories;$('media').hidden=stories;
 $('name').textContent=stories?'Story viewer.':mode==='youtube'?'Media downloader.':'Video downloader.';
 $('platform').textContent=labels[mode];
 $('prompt').textContent='Paste a direct video link or a '+labels[mode]+' post';
 $('hint').textContent='Use a file link the creator lets you download. Post links can show the post, but don’t include the source file. '+(mode==='tiktok'?'For a clean copy, use an original without a watermark.':'MP4, audio and quality options depend on the file and your browser.');
 $('link').value='';$('name').focus({preventScroll:true});
}
function element(tag,text){
 const el=document.createElement(tag);if(text)el.textContent=text;return el;
}
async function openPost(u){
 reset();const {signal}=task;
 busy('Looking up the post ♡');
 try{
  u.hash='';
  for(const key of [...u.searchParams.keys()])if(key!=='v')u.searchParams.delete(key);
  const res=await fetch('/api/tool-post?'+new URLSearchParams({platform:mode,url:u.href}),{signal});
  const info=await res.json();if(signal.aborted)return;
  if(!res.ok){idle(info.error||'I couldn’t open this link.');return}
  const box=$('post');
  box.hidden=false;
  box.append(element('h2',info.title||info.author||labels[mode]));
  if(info.author&&info.title)box.append(element('p',info.author));
  const show=element('button','Show post');box.append(show);
  show.onclick=()=>{
   const frame=element('iframe');
   frame.title=labels[mode]+' post';
   frame.src=mode==='youtube'?'https://www.youtube-nocookie.com/embed/'+info.id:mode==='tiktok'?'https://www.tiktok.com/player/v1/'+info.id:info.url+'embed/';
   frame.referrerPolicy='strict-origin-when-cross-origin';frame.allowFullscreen=true;show.replaceWith(frame);
  };
  $('link').value='';
  idle('This post doesn’t share a downloadable file. Paste the creator’s direct link above or choose your own copy.');
 }catch{if(!signal.aborted)idle('I couldn’t reach the post. Check your connection and try again.')}
}
function current(){return choices[Number($('quality').value)]}
function updateSize(){
 const o=current();if(!o)return;
 if(saveURL)release(saveURL);$('saved').hidden=true;
 $('size').textContent=o.bytes?bytes(o.bytes)+' · Original file':o.resize?'Re-encoded on this device. File size depends on the video.':o.kind==='audio'?'Audio only.':'Full resolution. Compatible tracks are copied without re-encoding.';
 $('save').textContent='Download '+o.ext.toUpperCase();
}
function updateQuality(){
 const list=$('quality');list.replaceChildren();
 choices.forEach((o,i)=>{
  if(o.kind+o.ext!==$('format').value)return;
  list.add(new Option(o.h?o.w+' × '+o.h+(o.resize?'':' · Source'):'Original',i));
 });
 $('quality-field').hidden=current().kind==='audio'||!current().w;
 updateSize();
}
$('quality').onchange=updateSize;$('format').onchange=updateQuality;
function ready(data){
 choices=data.options;filename=data.name.replace(/\.[a-z0-9]{1,8}$/i,'').replace(/[^\p{L}\p{N} _.-]/gu,'').slice(0,112)||'feje';
 $('filename').textContent=data.name||filename;
 const duration=Number.isFinite(data.duration)?Math.floor(data.duration):0;
 $('details').textContent=[duration?Math.floor(duration/60)+':'+String(duration%60).padStart(2,'0'):'',data.h?data.w+' × '+data.h:'Audio',data.bytes?bytes(data.bytes):''].filter(Boolean).join(' · ');
 const formats=new Map();
 for(const o of choices)formats.set(o.kind+o.ext,(o.kind==='original'?'Original · ':o.kind==='audio'?'Audio · ':'Video · ')+o.ext.toUpperCase());
 $('format').replaceChildren(...[...formats].map(([key,title])=>new Option(title,key)));
 updateQuality();
 const media=element(data.hls?'img':data.h?'video':'audio');
 if(!data.hls||data.poster){
  media.controls=true;media.playsInline=true;media.preload='metadata';media.referrerPolicy='no-referrer';
  media.onerror=()=>{media.replaceWith(element('p','Your browser can’t play this format here.'))};
  media.src=data.hls?local(data.poster):typeof source==='string'?source:local(source);
  $('preview').replaceChildren(media);
 }
 $('options').hidden=false;idle('');
}
function openMedia(file){
 reset(false);source=file;
 busy('Reading the video and audio tracks ♡');
 worker=new Worker('/tools/process.js',{type:'module'});
 worker.onerror=()=>{reset();idle('The media tools didn’t load. Open the link again to retry.')};
 worker.onmessage=({data})=>{
  if(data.error){job=null;idle(data.error);return}
  if(data.ready){ready(data);return}
  if(data.done){
   if(saveURL)release(saveURL);
   if(data.blob){
    saveURL=local(data.blob);
    const link=$('saved');link.download=job;link.href=saveURL;link.hidden=false;link.click();
   }
   job=null;idle(data.blob?'Your file is ready.':'Saved ♡');return;
  }
  if(typeof data.progress==='number')$('progress').value=data.progress;
  msg((data.bytes?'Saving '+bytes(data.bytes):'Exporting')+(typeof data.progress==='number'?' · '+Math.floor(data.progress*100)+'%':''));
 };
 worker.postMessage({file});
}
$('inspect').onsubmit=e=>{
 e.preventDefault();
 try{
  const u=new URL($('link').value.trim());
  if((u.protocol!=='https:'&&u.origin!==location.origin)||u.username||u.password)throw Error();
  if(hosts.test(u.hostname))openPost(u);else openMedia(u.href);
 }catch{reset();idle('Paste a full HTTPS link.')}
};
$('sample').onclick=()=>openMedia(new URL('/assets/render/render-preview.mp4',location.origin).href);
$('local').onchange=e=>{const f=e.target.files[0];if(f)openMedia(f);e.target.value=''};
$('save').onclick=async()=>{
 if(job||!worker)return;
 const option=current(),owner=worker;
 const name=filename+'.'+option.ext;
 let handle;
 try{
  if(window.showSaveFilePicker)handle=await window.showSaveFilePicker({suggestedName:name});
 }catch(e){if(e.name==='AbortError')return}
 if(worker!==owner||job)return;
 job=name;busy('Preparing your file ♡',true);
 worker.postMessage({option,handle});
};
$('cancel').onclick=()=>{
 if(job){worker.postMessage({cancel:true});msg('Cancelling…')}
 else {reset();idle('Cancelled.')}
};
$('archive').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';
 if(!files.length)return;
 reset();const {signal}=task;
 busy('Opening your stories ♡');
 try{
  const {stories}=await import('/tools/stories.js');
  if(!signal.aborted){
   const close=await stories(files,signal,$,idle);
   if(signal.aborted)close();else archive=close;
  }
 }catch{if(!signal.aborted)idle('I couldn’t open that archive. Choose an Instagram ZIP with story media, or individual photos and videos.')}
};
window.addEventListener('hashchange',route);
window.addEventListener('pagehide',e=>{if(!e.persisted)reset()});
route();
import('./tool-icons.mjs').then(m=>m.icons()).catch(()=>{
 for(const host of document.querySelectorAll('[data-icon]'))host.innerHTML='<span>'+({chess:'♞',stories:'◉',instagram:'◎',youtube:'▶',tiktok:'♫'})[host.dataset.icon]+'</span>';
});
