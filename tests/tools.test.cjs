const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../api/tool-post');
test('both portfolio entry points reach the tools and the Stockfish worker is bundled',()=>{
 const home=fs.readFileSync('index.html','utf8');
 assert.equal(home.match(/href="\/tools"/g)?.length,2);
 const catalog=fs.readFileSync('tools.html','utf8');
 assert.match(catalog,/href="\/tools\/chess"/);
 assert.equal(catalog.match(/data-icon=/g)?.length,5);
 assert.ok(WebAssembly.validate(fs.readFileSync('tools/chess/stockfish.wasm')));
});
test('only supported HTTPS post identifiers can enter the metadata resolver',()=>{
 for(const url of ['http://youtube.com/watch?v=12345678901','https://youtube.com:8080/watch?v=12345678901',
 'https://example.com@youtube.com/watch?v=12345678901','https://www.youtube.com.invalid/watch?v=12345678901','https://localhost/']){
  assert.equal(api.parse(url,'youtube'),undefined);
 }
 assert.equal(api.parse('https://www.instagram.com/stories/u/11','instagram'),undefined);
 assert.equal(api.parse('https://www.instagram.com/reel/ABC-012_/','instagram').id,'ABC-012_');
 assert.equal(api.parse('https://youtu.be/AbcDE0123_-?si=private','youtube').url,'https://www.youtube.com/watch?v=AbcDE0123_-');
 assert.equal(api.parse('https://www.youtube.com/shorts/12345678901','youtube').id,'12345678901');
});
test('short TikTok links stay on TikTok and body HTML never makes it to a client',async()=>{
 const seen=[];
 const fetch=async(url,opts)=>{
  seen.push(String(url));assert.equal(opts.redirect,'manual');
  if(seen.length===1)return Response.redirect('https://www.tiktok.com/@owner/video/1234567890?token=x');
  return Response.json({title:'My video',author_name:'Owner',html:'not returned'});
 };
 const data=await api.lookup('tiktok','https://vm.tiktok.com/abcd/?tracking=yes',fetch);
 assert.deepEqual(data,{title:'My video',author:'Owner',id:'1234567890',url:'https://www.tiktok.com/@owner/video/1234567890'});
 assert.equal(seen.length,2);assert.ok(!seen.join('').includes('token'));assert.ok(!seen.join('').includes('tracking'));
 let requests=0;
 assert.equal(await api.lookup('tiktok','https://vt.tiktok.com/abc/',async()=>{requests++;return Response.redirect('https://example.org/')}),undefined);
 assert.equal(requests,1);
});
test('bad input fails locally without a fetch',async()=>{
 const response={setHeader(){},status(s){this.code=s;return this},json(j){this.value=j}};
 await api({method:'GET',query:{url:'no',platform:'instagram'}},response);
 assert.equal(response.code,400);assert.ok(response.value.error);
});
