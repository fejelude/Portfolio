import {build} from 'esbuild';
import {copyFile, mkdir} from 'node:fs/promises';
const root='../tools';
await mkdir(root+'/chess',{recursive:true});
await build({entryPoints:{'chess/board':'chess/main.tsx',process:'media.js',stories:'stories.js'},bundle:true,minify:true,format:'esm',jsx:'automatic',target:'es2022',outdir:root,legalComments:'eof'});
for(const ext of ['js','wasm'])await copyFile('node_modules/stockfish/bin/stockfish-19-lite-single.'+ext,root+'/chess/stockfish.'+ext);
for(const [name,path] of Object.entries({mediabunny:'mediabunny',zip:'@zip.js/zip.js',react:'react','react-dom':'react-dom',scheduler:'scheduler'}))
 await copyFile('node_modules/'+path+'/LICENSE',root+'/chess/licenses/'+name+'-LICENSE.txt');
