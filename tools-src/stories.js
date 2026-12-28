import {ZipReader,BlobReader,BlobWriter,TextWriter,configure} from '@zip.js/zip.js';
configure({useWebWorkers:false});
export async function stories(files,signal,$,idle){
 const items=[],readers=[];
 let current=0,visible=[],url,generation=0;
 function clear(){
  generation++;
  if(url)URL.revokeObjectURL(url);
  $('story-view').replaceChildren();
 }
 function dispose(){
  clear();for(const reader of readers)reader.close().catch(()=>{});
  $('next').onclick=$('prev').onclick=$('search').oninput=null;
 }
 const media=/\.(mp4|webm|mov|jpe?g|png|webp)$/i;
 try{
  for(const file of files){
   if(media.test(file.name)){items.push({name:file.name,open:()=>file});continue}
   const reader=new ZipReader(new BlobReader(file));readers.push(reader);
   const entries=await reader.getEntries({signal});
   const info=entries.find(e=>/\/?personal_information\.json$/i.test(e.filename));
   let username=file.name.split('.zip')[0];
   if(info&&!info.encrypted&&info.uncompressedSize<1048576){
    try{
     const profile=JSON.parse(await info.getData(new TextWriter(),{signal}));
     const name=profile.profile_user?.[0]?.string_map_data?.Username?.value;
     if(typeof name==='string')username='@'+name;
    }catch{/* Export metadata differs by locale. */}
   }
   for(const entry of entries){
    const path=entry.filename;
    if(entry.encrypted||!/(^|\/)(?:stories|archived_stories)\//i.test(path)||!media.test(path))continue;
    const type=/\.mp4$/i.test(path)?'video/mp4':/\.mov$/i.test(path)?'video/quicktime':/\.webm$/i.test(path)?'video/webm':'image/'+path.split('.').pop().toLowerCase().replace('jpg','jpeg');
    items.push({name:username+' · '+path.split('/').slice(-2).join('/'),open:()=>entry.getData(new BlobWriter(type),{signal,checkSignature:true})});
   }
  }
  if(!items.length||signal.aborted)throw Error();
 }catch(e){dispose();throw e}
 async function show(index){
  clear();const id=generation;
  const n=visible.length;
  current=n?(index+n)%n:0;
  $('counter').textContent=n?(current+1)+' / '+n:'No results';
  $('prev').disabled=$('next').disabled=n<2;
  $('profile').textContent=visible[current]?.name||'';
  if(!n){idle('');return}
  try{
   const file=await visible[current].open();
   if(signal.aborted||id!==generation)return;
   const el=document.createElement(file.type.startsWith('video/')?'video':'img');
   if(el.tagName==='VIDEO'){el.controls=true;el.playsInline=true}
   else el.alt='Story '+(current+1);
   el.onerror=()=>{if(id===generation)idle('This device can’t play that story.')};
   url=URL.createObjectURL(file);el.src=url;$('story-view').append(el);idle('');
  }catch{if(!signal.aborted&&id===generation)idle('I couldn’t read this story.')}
 }
 $('search').value='';$('library').hidden=false;
 $('prev').onclick=()=>show(current-1);$('next').onclick=()=>show(current+1);
 $('search').oninput=()=>{
  visible=items.filter(f=>f.name.toLowerCase().includes($('search').value.trim().toLowerCase()));show(0);
 };
 $('search').oninput();return dispose;
}
