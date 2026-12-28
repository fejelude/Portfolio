// Metadata only. Never fetch an arbitrary visitor URL or forward client cookies.
const social = {
 youtube:['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtu.be','www.youtube-nocookie.com'],
 instagram:['www.instagram.com','instagram.com','m.instagram.com'],
 tiktok:['www.tiktok.com','tiktok.com','vm.tiktok.com','vt.tiktok.com','m.tiktok.com']
};
function parse(raw,platform){
 if(!Object.hasOwn(social,platform)||typeof raw!=='string'||raw.length>2048)return;
 let url;
 try{url=new URL(raw)}catch{return}
 const {hostname:h,pathname:p}=url;
 if(url.protocol!=='https:'||url.port||url.username||url.password||!social[platform].includes(h))return;
 if(platform==='youtube'){
  const id=h==='youtu.be'?p.slice(1).replace(/\/$/,''):p==='/watch'?url.searchParams.get('v'):p.match(/^\/(?:shorts|live|embed)\/([\w-]+)\/?$/)?.[1];
  if(id&&/^[\w-]{11}$/.test(id))return {id,url:'https://www.youtube.com/watch?v='+id};
 }
 if(platform==='instagram'){
  const m=p.match(/^\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]{3,64})\/?$/);
  if(m)return {id:m[2],url:'https://www.instagram.com/'+(m[1]==='reels'?'reel':m[1])+'/'+m[2]+'/'};
 }
 if(platform==='tiktok'){
  if(/^(vm|vt)\./.test(h)){
   if(/^\/[a-zA-Z0-9_-]+\/?$/.test(p))return {short:url.origin+p};
   return;
  }
  if(/^\/t\/[\w-]+\/?$/.test(p))return {short:url.origin+p};
  const m=p.match(/^\/(@[\w.]+)\/video\/(\d{8,24})\/?$/);
  if(m)return {id:m[2],url:'https://www.tiktok.com/'+m[1]+'/video/'+m[2]};
 }
}
async function lookup(platform,url,send=fetch){
 let post=parse(url,platform);
 const signal=AbortSignal.timeout(8500),opts={redirect:'manual',signal};
 for(let i=0;i<4&&post?.short;i++){
  const response=await send(post.short,opts);
  await response.body?.cancel();
  const next=response.headers.get('location');
  if(!next||response.status<300||response.status>=400)return;
  post=parse(new URL(next,post.short).href,platform);
 }
 if(!post?.url)return;
 const endpoint={youtube:'https://www.youtube.com/oembed',instagram:'https://graph.facebook.com/v27.0/instagram_oembed',tiktok:'https://www.tiktok.com/oembed'}[platform];
 const request=new URL(endpoint);request.searchParams.set('url',post.url);request.searchParams.set('format','json');
 const res=await send(request,opts);
 if(!res.ok){await res.body?.cancel();throw Error('Unavailable')}
 const meta=await res.json();
 if(!meta||meta.error||!meta.html&&!meta.title&&!meta.author_name)throw Error('Unavailable');
 const text=s=>typeof s==='string'?s.slice(0,430):'';
 return {...post,title:text(meta.title),author:text(meta.author_name)};
}
// Short burst protection per warm instance. CDN responses are shared for public posts.
let start=0,count=0;
async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).end()}
 const {platform,url}=req.query;
 if(typeof platform!=='string'||!parse(url,platform))return res.status(400).json({error:'Check the post link and try again.'});
 if(Date.now()-start>=60000){start=Date.now();count=0}
 if(++count>90){res.setHeader('Retry-After','60');return res.status(429).json({error:'Lots of requests right now. Try again in a minute.'})}
 try{
  const post=await lookup(platform,url);
  if(post){
   res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=300');
   return res.status(200).json(post);
  }
 }catch{/* Never echo a provider response or the original query string. */}
 return res.status(422).json({error:'I couldn’t load this post. It may be private, unavailable or missing an embed.'});
}
module.exports=handler;
module.exports.parse=parse;
module.exports.lookup=lookup;
