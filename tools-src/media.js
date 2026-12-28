// Decoder, muxer and encoder stay off the main thread. No media passes through a function.
import {Input,Output,ALL_FORMATS,HLS,BlobSource,UrlSource,BufferTarget,StreamTarget,Conversion,
 Mp4OutputFormat,WavOutputFormat,Mp3OutputFormat,QUALITY_HIGH,CanvasSink} from 'mediabunny';

let input,asset,active,abort,writing;
const send=data=>postMessage(data);
let then=0;
function progress(value,bytes){
 if(performance.now()-then<110&&value<1)return;
 then=performance.now();send({progress:value,bytes});
}
async function access(resource,init={}){
 const url=new URL(resource.url||resource);
 if((url.protocol!=='https:'&&url.origin!==location.origin)||url.username||url.password)throw Error('Invalid media URL');
 const res=await fetch(resource,{...init,credentials:'omit',referrerPolicy:'no-referrer',mode:'cors'});
 if(/text\/html/i.test(res.headers.get('content-type')||''))throw Error('Page instead of file');
 return res;
}
function recipe(o,target){
 const audioOnly=o.kind==='audio';
 const format=o.ext==='wav'?new WavOutputFormat():o.ext==='mp3'?new Mp3OutputFormat():new Mp4OutputFormat({fastStart:false});
 const output=new Output({format,target});
 const video=audioOnly?{discard:true}:o.resize?{codec:'avc',width:o.w,height:o.h,fit:'contain',quality:QUALITY_HIGH}:{};
 const audio=o.ext==='mp3'?{codec:'mp3'}:o.ext==='m4a'?{codec:'aac'}:{};
 return {input,output,showWarnings:false,tracks:'primary',video,audio};
}
function valid(c){
 return c.isValid&&c.discardedTracks.every(t=>t.reason==='discarded_by_user');
}
async function inspect(file){
 asset=file;
 const source=typeof file==='string'?new UrlSource(file,{fetchFn:access,getRetryDelay:n=>n<2?500:null}):new BlobSource(file);
 input=new Input({source,formats:ALL_FORMATS,formatOptions:{hls:{offsetTimestampsByDateTime:false}}});
 const format=await input.getFormat(),hls=format===HLS;
 const v=await input.getPrimaryVideoTrack(),a=await input.getPrimaryAudioTrack();
 if(!v&&!a)throw Error('missing');
 if((await v?.isLive())||(await a?.isLive()))throw Error('live');
 const w=v?await v.getDisplayWidth():0,h=v?await v.getDisplayHeight():0;
 const duration=await input.getDurationFromMetadata()??await input.computeDuration();
 const bytes=hls?null:await source.getSizeOrNull();
 const options=[];
 const name=typeof file==='string'?new URL(file).pathname.split('/').pop():file.name;
 const ext=(name.match(/\.(mp4|mov|mkv|m4v|webm|m4a|ogg|mp3|wav|aac|flac|opus)$/i)?.[1]||({quicktime:'mov','x-matroska':'mkv',mpeg:'mp3','x-wav':'wav','mp2t':'ts'}[format.mimeType.split('/')[1]]||format.mimeType.split('/')[1]||'bin')).toLowerCase();
 if(!hls)options.push({kind:'original',ext,w,h,bytes});
 async function offer(option){
  try{
   const check=await Conversion.init(recipe(option,new BufferTarget()));
   if(valid(check))options.push(option);
  }catch{/* Don't offer a format the current browser cannot make. */}
 }
 if(v){
  await offer({kind:'video',ext:'mp4',w,h});
  const short=Math.min(w,h);
  for(const side of [2160,1440,1080,720,540,480,360,240]){
   if(side>=short)continue;
   const even=n=>2*Math.round(n*side/short/2);
   await offer({kind:'video',ext:'mp4',w:even(w),h:even(h),resize:true});
  }
 }
 if(a){
  await offer({kind:'audio',ext:'m4a'});
  await offer({kind:'audio',ext:'mp3'});
  await offer({kind:'audio',ext:'wav'});
 }
 if(!options.length)throw Error('unsupported');
 let poster;
 if(hls&&v){
  try{
   const frame=await new CanvasSink(v,{width:640}).getCanvas(await v.getFirstTimestamp());
   poster=await frame?.canvas.convertToBlob({type:'image/jpeg'});
  }catch{/* The format list is still useful on devices without a video decoder. */}
 }
 send({ready:true,w,h,bytes,duration,options,poster,hls,name});
}
async function exportMedia(o,handle){
 writing=handle?await handle.createWritable():null;
 let blob;
 try{
  if(o.kind==='original'){
   const stream=typeof asset==='string'?await access(asset,{signal:abort.signal}):asset.stream();
   if(stream.ok===false)throw Error('Unavailable');
   let bytes=0;
   const reader=(stream.body||stream).pipeThrough(new TransformStream({
    transform(chunk,controller){bytes+=chunk.byteLength;progress(o.bytes?bytes/o.bytes:null,bytes);controller.enqueue(chunk)}
   }));
   if(writing){await reader.pipeTo(writing,{signal:abort.signal,preventClose:true});}
   else blob=await new Response(reader).blob();
   if(!bytes||(o.bytes&&bytes!==o.bytes))throw Error('incomplete');
  }else{
   const target=writing?new StreamTarget(new WritableStream({write:chunk=>writing.write(chunk)}),{chunked:true}):new BufferTarget();
   active=await Conversion.init(recipe(o,target));
   if(!valid(active))throw Error('unsupported');
   active.onProgress=p=>progress(p);
   if(abort.signal.aborted)throw Error('cancel');
   await active.execute();
   if(!writing)blob=new Blob([target.buffer],{type:({wav:'audio/wav',mp3:'audio/mpeg',m4a:'audio/mp4',mp4:'video/mp4'})[o.ext]});
  }
  if(writing)await writing.close();
  send({done:true,blob});
 }catch(e){
  await writing?.abort().catch(()=>{});
  throw e;
 }finally{active=writing=null}
}
onmessage=async({data})=>{
 if(data.cancel){abort?.abort();await active?.cancel().catch(()=>{});return}
 abort=new AbortController();
 try{
  if(data.file)await inspect(data.file);
  else await exportMedia(data.option,data.handle);
 }catch(e){
  send({error:abort.signal.aborted?'Cancelled.':e.message==='live'?'Use a finished video. The stream is still live.':data.file?
   'I couldn’t read that media. Check the file type and whether the host allows direct downloads from this site.':
   'The export didn’t finish. Check your connection and available space or try another format.'});
 }
};
