/**
 * Local, demand-loaded material scans. Use span in metres for projection; color
 * is sRGB, normal is tangent-space OpenGL (+Y), and the linear ARM texture is
 * AO (R), roughness (G), metallic (B). See assets/surfaces/manifest.json.
 * Textures retain their identities while loading, so shaders need no rebuild.
 */
import {LEVELS} from "./assets/levels.mjs";

export const SURFACE_LIBRARY = Object.freeze({
  asphalt: {span: 4.04, base: '#86827e'}, pavers: {span: 2.0, base: '#64574b'},
  plaster: {span: 1.8, base: '#756c5c'}, brick: {span: 2.01, base: '#a08470'},
  wood: {span: 1.5, base: '#46443f'}, roof: {span: 3, base: '#615c4b'},
  facade: {span: 2.09, base: '#36383c'}, bark: {span: 1.8, base: '#9a846e'},
  iron: {span: 1.12, base: '#aab3ae'}, stone: {span: .528, base: '#726d63'},
  settPavers: {span: 2.4, base:'#858072'}, darkBrick: {span: 1.05, base:'#665852'},
  bronzePatina:{span:.6,base:'#777061'}, ceramicMicro:{span:.258,base:'#65655f'}
});

const SHOP_IDS = new Set(['tokyo-izakaya','tokyo-market','shanghai-shikumen','seoul-hanok-cafe',
  'tokyo-upper','shanghai-upper','seoul-upper','curtainwall-upper',
  'tokyo-electronics','shanghai-artcafe','seoul-ceramics','service-kiosk']);
const LEAF_IDS = new Set(['broadleaf','blossom','fern','willow','grassTuft','azalea','maple']);
const PROP_LIBRARY=Object.freeze({
  planter:{w:1.206,d:1.19,color:0xa36c4e,metal:0,pot:true},
  cabinet:{w:.466,d:.39,color:0x7e837a,metal:.50},
  bench:{w:1.31,d:.56,color:0x695044,metal:0},
  cabinetWide:{w:.821,d:.386,color:0x858b84,metal:.50},
  crate:{w:1.99,d:1.596,color:0x777c61,metal:0,alpha:.45}
});
// Small seat fallback with real leg/shelf openings, not a monolithic block,
// in case the optional seat mesh is unavailable. Same normalized extents as
// the shipped model; never enters collision or streaming decisions.
function fallbackBench(T){
  const pos=[],norm=[],uv=[],idx=[];
  for(const [x,y,z,w,h,d] of [[0,.49,0,1.29,.10,.56],[0,.77,-.25,1.28,.46,.06],
    [-.61,.25,0,.09,.50,.56],[.61,.25,0,.09,.50,.56],[0,.13,0,1.26,.06,.53]]){
    const g=new T.BoxGeometry(w,h,d).translate(x,y,z),offset=pos.length/3;
    pos.push(...g.attributes.position.array);norm.push(...g.attributes.normal.array);uv.push(...g.attributes.uv.array);
    for(const n of g.index.array)idx.push(offset+n);g.dispose();
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);return g;
}

const fallbackCanvas = (color, leaf = false) => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const ctx = c.getContext('2d'); if (!ctx) return null;
  if (leaf) {
    // If an asset fails, retain a porous canopy rather than a solid opaque quad.
    c.width = c.height = 32; ctx.strokeStyle = '#685845'; ctx.lineWidth = 1.35;
    ctx.beginPath();ctx.moveTo(16,31);ctx.quadraticCurveTo(15,18,18,2);ctx.stroke();
    ctx.fillStyle = color;
    for (let n=0;n<9;n++) {
      const y=4+2.65*n, x=16+(n%2?4:-4);
      ctx.beginPath();ctx.ellipse(x,y,5.8,2.5,n%2?-0.57:0.57,0,Math.PI*2);ctx.fill();
    }
  } else {ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1);}
  return c;
};

export function createAtlasAssetKit(THREE, options = {}) {
  const cache = new Map(), owned = new Set(), ownedMaterials = new Set(), ownedGeometries = new Set(), pending = new Set(), variants = new Map();
  const constrained=(globalThis.navigator?.deviceMemory??8)<=4||globalThis.matchMedia?.('(pointer: coarse)').matches;
  let quality=constrained?'medium':'high';
  const anisotropy=Math.max(1,Math.min(8,options.anisotropy??4));
  const concurrency=Math.max(1,Math.min(8,options.concurrentDecodes??(constrained?3:5)));
  const timeout=Math.max(500,options.decodeTimeoutMs??14000);
  const records=new Map(),jobs=[],propControllers=new Set();
  let disposed=false,decoding=0,peak=0,scheduled=false,completed=0,failures=0,totalDecodeMs=0;
  const hasImages=()=>typeof Image!=='undefined'&&typeof document!=='undefined';
  const level=q=>q==='low'?'low':q==='medium'||(constrained&&q==='high')?'medium':'high';
  function wantedPath(record){
    // On constrained devices even explicit High keeps 512px photographic bits.
    // Explicit Ultra requests the originals; options.maxSize still caps uploads.
    return LEVELS[record.file]?.[level(quality)]||record.file;
  }
  function deferPump(){
    if(scheduled||disposed)return;
    scheduled=true;queueMicrotask(()=>{scheduled=false;pump();});
  }
  function pump(){
    if(disposed)return;
    jobs.sort((a,b)=>b.record.priority-a.record.priority);
    while(decoding<concurrency&&jobs.length){
      const job=jobs.shift();
      if(job.record.job!==job||job.done)continue;
      begin(job);
    }
  }
  function begin(job){
    const record=job.record,url=new URL('./assets/'+job.path,import.meta.url);
    const img=new Image(),started=performance.now();
    let timer;
    decoding++;peak=Math.max(peak,decoding);job.running=true;img.decoding='async';
    const finish=(ok,reason)=>{
      if(job.done)return;
      img.onload=img.onerror=null;clearTimeout(timer);
      job.running=false;decoding--;
      if(!ok){img.src='';if(reason&&!disposed&&record.job===job){failures++;try{options.onError?.(url);}catch{}}}
      else if(!disposed&&record.job===job){
        let source=img;
        // The shipping variants already satisfy the intended dimension. The
        // optional explicit cap is retained for embedders/legacy devices.
        const cap=options.maxSize??Infinity;
        if(Math.max(img.width,img.height)>cap){
          const c=document.createElement('canvas'),ratio=cap/Math.max(img.width,img.height);
          c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));
          const ctx=c.getContext('2d');if(ctx){ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,c.width,c.height);source=c;}
        }
        // WebGL2 uses immutable texStorage2D allocations. A differently
        // sized image cannot be uploaded over the previous GPU extent with
        // texSubImage2D (even a smaller image would leave stale texels).
        // Dispatch dispose on every sampler sharing the Source so Three
        // recreates the GPU storage; the JS texture identity stays valid.
        const old=record.tex.image;
        if(old?.width!==source.width||old?.height!==source.height){
          record.tex.dispose();for(const v of variants.get(record.tex)??[])v.dispose();
        }
        record.tex.image=source;record.tex.needsUpdate=true;record.loaded=job.path;
        for(const v of variants.get(record.tex)??[])v.needsUpdate=true;
        completed++;totalDecodeMs+=performance.now()-started;
      }
      job.done=true;pending.delete(job.promise);
      if(record.job===job)record.job=null;
      job.resolve(ok);deferPump();
    };
    job.cancel=()=>finish(false,false);
    img.onload=()=>{
      // Keep the concurrency slot through actual bitmap decode rather than
      // forcing all image decompression onto the first renderer upload.
      if(typeof img.decode==='function')img.decode().then(()=>finish(true,false),()=>finish(false,true));
      else finish(true,false);
    };
    img.onerror=()=>finish(false,true);
    timer=setTimeout(()=>finish(false,true),timeout);
    img.src=url.href;
  }
  function cancel(record){
    const job=record.job;
    if(!job)return;
    record.job=null;
    if(job.running)job.cancel();
    else if(!job.done){job.done=true;pending.delete(job.promise);job.resolve(false);}
  }
  function request(record){
    if(!hasImages()||disposed)return;
    const path=wantedPath(record);
    if(record.job?.path===path)return;
    cancel(record);
    if(record.loaded===path)return;
    const job={record,path,done:false,running:false};
    job.promise=new Promise(r=>job.resolve=r);record.job=job;
    pending.add(job.promise);jobs.push(job);deferPump();
  }
  function setQuality(value){
    if(disposed||!['low','medium','high','ultra'].includes(value)||value===quality)return;
    quality=value;
    for(const record of records.values())request(record);
  }
  function releaseRegion(next){
    if(disposed||!['tokyo','shanghai','seoul'].includes(next))return;
    // Called only after the previous district's geometry/materials leave.
    // Current-region and neutral textures remain cached; no growing atlas VRAM
    // footprint after traveling through all the cities.
    for(const [key,entry] of cache){
      if(!key.startsWith('storefront:'))continue;
      const city=key.slice(11).split('-')[0];
      if(city===next||!['tokyo','shanghai','seoul'].includes(city))continue;
      for(const tex of new Set(Object.values(entry))){
        const record=records.get(tex);if(!record)continue;
        cancel(record);records.delete(tex);owned.delete(tex);tex.dispose();variants.delete(tex);
      }
      cache.delete(key);
    }
  }
  function stats(){
    let estimatedTextureBytes=0,decodedSources=0;
    for(const record of records.values()){
      const image=record.tex.image;
      if(record.loaded)decodedSources++;
      if(image?.width&&image?.height)estimatedTextureBytes+=Math.ceil(image.width*image.height*4*4/3);
    }
    return {quality,level:level(quality),sources:records.size,decodedSources,pending:pending.size,
      localizedStorefronts:[...cache.keys()].filter(k=>k.startsWith('storefront:')).length,
      estimatedTextureBytes,decodeConcurrency:concurrency,peakConcurrentDecodes:peak,completed,failures,
      meanRequestToDecodeMs:completed?Math.round(totalDecodeMs/completed):0};
  }
  function start(key,suffix,hint,srgb,config={}){
    const file=(config.file??('./assets/surfaces/'+key+'-'+suffix)).replace(/^\.\/assets\//,'');
    const placeholder=fallbackCanvas(hint,config.leaf);
    const tex=placeholder?new THREE.CanvasTexture(placeholder):new THREE.DataTexture(
      Uint8Array.from([parseInt(hint.slice(1,3),16),parseInt(hint.slice(3,5),16),parseInt(hint.slice(5,7),16),255]),1,1);
    tex.name='ATLAS / '+key+' / '+suffix;
    tex.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
    tex.wrapS=tex.wrapT=config.clamp?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;tex.magFilter=THREE.LinearFilter;
    tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=anisotropy;tex.needsUpdate=true;
    owned.add(tex);
    const priority=srgb?(file.startsWith('storefronts/')?12:['asphalt','pavers','settPavers'].includes(key)?11:8):5;
    const record={tex,file,priority,loaded:null,job:null};
    records.set(tex,record);request(record);return tex;
  }
  function maps(key) {
    if (disposed) throw new Error('ATLAS material kit disposed.');
    if (!Object.hasOwn(SURFACE_LIBRARY,key)) throw new Error('Unknown ATLAS material: ' + key);
    if (!cache.has(key)) {
      const {span,base} = SURFACE_LIBRARY[key], metal = key === 'iron'||key==='bronzePatina';
      const entry = {color:start(key,'color.webp',base,true), normal:start(key,'normal.jpg','#8080ff',false),
        roughness:start(key,'arm.webp',metal?'#ff9bff':'#ffbc00',false), span:[span,span]};
      // The aliases refer to one packed texture, not three downloads.
      entry.arm = entry.roughness; cache.set(key,entry);
    }
    return cache.get(key);
  }
  function storefront(id) {
    if (disposed || !SHOP_IDS.has(id)) throw new Error('Unavailable ATLAS storefront: ' + id);
    const key = 'storefront:' + id;
    if (!cache.has(key)) {
      const file = './assets/storefronts/' + id;
      const pair = {color:start(id,'front','#8a7864',true,{file:file + '.jpg',clamp:true}),
        roughness:start(id,'arm','#ffb700',false,{file:file + '-orm.png',clamp:true})};
      pair.arm = pair.roughness; cache.set(key,pair);
    }
    return cache.get(key);
  }
  function foliage(id) {
    if (disposed || !LEAF_IDS.has(id)) throw new Error('Unavailable ATLAS foliage: ' + id);
    const key = 'leaf:' + id;
    if (!cache.has(key)) cache.set(key,start(id,'leaves',id === 'blossom' ? '#ddd2c5' : '#748553',true,
      {file:'./assets/foliage/' + id + '.webp',clamp:true,leaf:true}));
    return cache.get(key);
  }
  function prop(id) {
    if (disposed || !Object.hasOwn(PROP_LIBRARY,id)) throw new Error('Unavailable ATLAS prop: ' + id);
    const key = 'prop:' + id;
    if (cache.has(key)) return cache.get(key);
    const spec=PROP_LIBRARY[id], pot=spec.pot, dir='./assets/props/'+id;
    // Conservative fallback extents keep instanced bounding boxes valid even
    // when the world gathers bounding volumes before the mesh fetch completes.
    const geometry = id==='bench'?fallbackBench(THREE):pot?new THREE.CylinderGeometry(.603,.44,1,14):new THREE.BoxGeometry(spec.w,1,spec.d);
    if(id!=='bench')geometry.translate(0,.5,0);geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const material=new THREE.MeshStandardMaterial({color:spec.color,roughness:.83,metalness:spec.metal});
    geometry.name = material.name = 'ATLAS / ' + id;ownedMaterials.add(material);ownedGeometries.add(geometry);
    const result = {geometry,material}; cache.set(key,result);
    if (typeof document === 'undefined' || typeof fetch === 'undefined') return result;
    const color = start(id,'color','#a58b75',true,{file:dir+'-color.webp',clamp:true});
    const normal = start(id,'normal','#8080ff',false,{file:dir+'-normal.jpg',clamp:true});
    const arm = start(id,'arm',spec.metal?'#ffaa96':'#ffbc00',false,{file:dir+'-arm.webp',clamp:true});
    const url = new URL(dir+'.mesh',import.meta.url);
    const propAbort=new AbortController();propControllers.add(propAbort);
    const propTimer=setTimeout(()=>propAbort.abort(),timeout);
    const done = (async () => {
      try {
        const response=await fetch(url,{signal:propAbort.signal}); if(!response.ok) throw new Error('Failed prop fetch.');
        const bytes=await response.arrayBuffer(); if(disposed)return false;
        const h=new DataView(bytes);
        if(h.byteLength<12 || h.getUint32(0)!==0x41544731) throw new Error('Invalid ATG1 header.');
        const vertices=h.getUint32(4,true),indices=h.getUint32(8,true),indexOffset=12+vertices*32;
        if(!vertices || vertices>65535 || !indices || indices%3 || h.byteLength!==indexOffset+indices*2) throw new Error('Invalid ATG1 extent.');
        for(let i=12;i<indexOffset;i+=4)if(!Number.isFinite(h.getFloat32(i,true)))throw new Error('Non-finite ATG1 attribute');
        for(let i=indexOffset;i<h.byteLength;i+=2)if(h.getUint16(i,true)>=vertices)throw new Error('Invalid ATG1 index');
        // Single indexed UV seam-aware mesh. No runtime model parser or WASM decoder.
        const data = new THREE.InterleavedBuffer(new Float32Array(bytes,12,vertices*8),8);
        geometry.dispose(); geometry.clearGroups();
        geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes,indexOffset,indices),1));
        geometry.setAttribute('position',new THREE.InterleavedBufferAttribute(data,3,0));
        geometry.setAttribute('normal',new THREE.InterleavedBufferAttribute(data,3,3));
        geometry.setAttribute('uv',new THREE.InterleavedBufferAttribute(data,2,6));
        geometry.computeBoundingBox(); geometry.computeBoundingSphere();
        material.color.setHex(0xffffff);material.map=color;material.normalMap=normal;material.roughnessMap=arm;
        material.aoMap=arm;material.aoMapIntensity=.67;material.metalnessMap=arm;material.metalness=1;material.roughness=1;
        if(spec.alpha){material.alphaTest=spec.alpha;material.side=THREE.DoubleSide;}
        material.needsUpdate=true; return true;
      } catch (_) {if(!disposed)try{options.onError?.(url);}catch{}return false;}
      finally {clearTimeout(propTimer);propControllers.delete(propAbort);}
    })();
    pending.add(done);done.then(()=>pending.delete(done));return result;
  }
  function material(key, opts = {}) {
    const m = maps(key), {repeat, ...params} = opts;
    function uv(t) {
      if (!repeat) return t;
      // Clone transform/sampler, not source data. Source is shared and refreshed
      // in-place as its image arrives. Every clone is released with the kit.
      const clone = t.clone();
      if (!variants.has(t)) variants.set(t,new Set()); variants.get(t).add(clone);
      clone.repeat.set(repeat[0],repeat[1]); owned.add(clone); return clone;
    }
    const arm = uv(m.roughness);
    const result = new THREE.MeshStandardMaterial({map:uv(m.color),normalMap:uv(m.normal),roughnessMap:arm,
      metalnessMap:arm,roughness:1,metalness:1,...params});
    result.name = 'ATLAS / ' + key; ownedMaterials.add(result); return result;
  }
  function dispose() {
    if (disposed) return; disposed = true;
    for(const record of records.values())cancel(record);for(const abort of propControllers)abort.abort();
    jobs.length=0;records.clear();propControllers.clear();
    ownedGeometries.forEach(g => g.dispose()); ownedMaterials.forEach(m => m.dispose()); owned.forEach(t => t.dispose());
    cache.clear(); ownedGeometries.clear(); ownedMaterials.clear(); owned.clear(); variants.clear();
  }
  return {maps, material, storefront, foliage, prop, setQuality, releaseRegion, stats, get ready() {return Promise.all([...pending]);}, dispose};
}
