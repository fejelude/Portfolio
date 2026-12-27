import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

test('all pages share the portfolio monogram, including nested routes and generated admin pages',()=>{
  const pages=execFileSync('git',['ls-files','*.html'],{encoding:'utf8'}).trim().split(/\r?\n/);
  for(const file of [...pages,'api/admin-page.js']){
    const source=readFileSync(file,'utf8');
    assert.deepEqual([...source.matchAll(/<link rel="icon"[^>]*href="([^"]+)"/g)].map(m=>m[1]),['/favicon.ico','/favicon-96.png'],file);
    assert.match(source,/rel="apple-touch-icon"[^>]*href="\/apple-touch-icon.png"/,file);
    assert.match(source,/rel="manifest" href="\/site.webmanifest"/,file);
  }
  const manifest=JSON.parse(readFileSync('site.webmanifest'));
  for(const icon of [...manifest.icons,{src:'/favicon-96.png',sizes:'96x96'},{src:'/apple-touch-icon.png',sizes:'180x180'}]){
    const bytes=readFileSync('.'+icon.src);
    assert.equal(bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20),icon.sizes);
  }
});
