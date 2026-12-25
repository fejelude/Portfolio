/**
 * Local, demand-loaded material scans. Use span in metres for projection; color
 * is sRGB, normal is tangent-space OpenGL (+Y), and the linear ARM texture is
 * AO (R), roughness (G), metallic (B). See assets/surfaces/manifest.json.
 * Textures retain their identities while loading, so shaders need no rebuild.
 */
export const SURFACE_LIBRARY = Object.freeze({
  asphalt: {span: 4.04, base: '#86827e'}, pavers: {span: 2.0, base: '#64574b'},
  plaster: {span: 1.8, base: '#756c5c'}, brick: {span: 2.01, base: '#a08470'},
  wood: {span: 1.5, base: '#46443f'}, roof: {span: 3, base: '#615c4b'},
  facade: {span: 2.09, base: '#36383c'}, bark: {span: 1.8, base: '#9a846e'},
  iron: {span: 1.12, base: '#aab3ae'}, stone: {span: .528, base: '#726d63'}
});

const SHOP_IDS = new Set(['tokyo-izakaya','tokyo-market','shanghai-shikumen','seoul-hanok-cafe',
  'tokyo-upper','shanghai-upper','seoul-upper','curtainwall-upper']);
const LEAF_IDS = new Set(['broadleaf','blossom']);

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
  const maxSize = options.maxSize ?? ((globalThis.navigator?.deviceMemory ?? 8) <= 4
    || globalThis.matchMedia?.('(pointer: coarse)').matches ? 512 : 1024);
  const anisotropy = Math.max(1, Math.min(8, options.anisotropy ?? 4));
  let disposed = false;

  function start(key, suffix, hint, srgb, config = {}) {
    const url = new URL(config.file ?? ('./assets/surfaces/' + key + '-' + suffix), import.meta.url);
    const placeholder = fallbackCanvas(hint,config.leaf);
    const tex = placeholder ? new THREE.CanvasTexture(placeholder) : new THREE.DataTexture(
      Uint8Array.from([parseInt(hint.slice(1,3),16),parseInt(hint.slice(3,5),16),parseInt(hint.slice(5,7),16),255]),1,1);
    tex.name = 'ATLAS / ' + key + ' / ' + suffix;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = config.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true; tex.anisotropy = anisotropy; tex.needsUpdate = true;
    owned.add(tex);
    if (placeholder && typeof Image !== 'undefined') {
      const done = new Promise((resolve) => {
        const img = new Image(); img.decoding = 'async';
        img.onload = () => {
          if (!disposed) {
            let source = img;
            if (img.width > maxSize || img.height > maxSize) {
              const c = document.createElement('canvas'), ratio = maxSize / Math.max(img.width,img.height);
              c.width = Math.max(1,Math.round(img.width*ratio)); c.height = Math.max(1,Math.round(img.height*ratio));
              const ctx = c.getContext('2d');
              if (ctx) {ctx.imageSmoothingQuality = 'high';ctx.drawImage(img,0,0,c.width,c.height);source = c;}
            }
            tex.image = source; tex.needsUpdate = true;
            for (const v of variants.get(tex) ?? []) v.needsUpdate = true;
          }
          resolve(true);
        };
        img.onerror = () => { if (!disposed) options.onError?.(url); resolve(false); };
        img.src = url.href;
      });
      pending.add(done); done.then(() => pending.delete(done));
    }
    return tex;
  }
  function maps(key) {
    if (disposed) throw new Error('ATLAS material kit disposed.');
    if (!Object.hasOwn(SURFACE_LIBRARY,key)) throw new Error('Unknown ATLAS material: ' + key);
    if (!cache.has(key)) {
      const {span,base} = SURFACE_LIBRARY[key], metal = key === 'iron';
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
    if (disposed || (id !== 'planter' && id !== 'cabinet')) throw new Error('Unavailable ATLAS prop: ' + id);
    const key = 'prop:' + id;
    if (cache.has(key)) return cache.get(key);
    const pot = id === 'planter', dir = './assets/props/' + id;
    // Conservative fallback extents keep instanced bounding boxes valid even
    // when the world gathers bounding volumes before the mesh fetch completes.
    const geometry = pot ? new THREE.CylinderGeometry(.603,.44,1,14) : new THREE.BoxGeometry(.466,1,.39);
    geometry.translate(0,.5,0); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    const material = new THREE.MeshStandardMaterial({color:pot?0xa36c4e:0x7e837a,roughness:.83,metalness:pot?0:.50});
    geometry.name = material.name = 'ATLAS / ' + id;ownedMaterials.add(material);ownedGeometries.add(geometry);
    const result = {geometry,material}; cache.set(key,result);
    if (typeof document === 'undefined' || typeof fetch === 'undefined') return result;
    const color = start(id,'color','#a58b75',true,{file:dir+'-color.webp',clamp:true});
    const normal = start(id,'normal','#8080ff',false,{file:dir+'-normal.jpg',clamp:true});
    const arm = start(id,'arm',pot?'#ffbc00':'#ffaa96',false,{file:dir+'-arm.webp',clamp:true});
    const url = new URL(dir+'.mesh',import.meta.url);
    const done = (async () => {
      try {
        const response=await fetch(url); if(!response.ok) throw new Error('Failed prop fetch.');
        const bytes=await response.arrayBuffer(); if(disposed)return false;
        const h=new DataView(bytes);
        if(h.byteLength<12 || h.getUint32(0)!==0x41544731) throw new Error('Invalid ATG1 header.');
        const vertices=h.getUint32(4,true),indices=h.getUint32(8,true),indexOffset=12+vertices*32;
        if(!vertices || vertices>65535 || indices%3 || h.byteLength!==indexOffset+indices*2) throw new Error('Invalid ATG1 extent.');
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
        material.needsUpdate=true; return true;
      } catch (_) {if(!disposed) options.onError?.(url);return false;}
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
    ownedGeometries.forEach(g => g.dispose()); ownedMaterials.forEach(m => m.dispose()); owned.forEach(t => t.dispose());
    cache.clear(); ownedGeometries.clear(); ownedMaterials.clear(); owned.clear(); variants.clear();
  }
  return {maps, material, storefront, foliage, prop, get ready() {return Promise.all([...pending]);}, dispose};
}
