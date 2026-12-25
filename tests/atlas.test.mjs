import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { Scene, MeshStandardMaterial } from '../js/vendor/three-r160.1.mjs';
import { createWorld } from '../render/atlas/world.mjs';
import { landmarkSpecs } from '../render/atlas/art.mjs';

const root = new URL('../', import.meta.url);
const text = (file) => readFileSync(new URL(file, root), 'utf8');
const cities = ['tokyo', 'shanghai', 'seoul'];
// The generator should not need the DOM, a GPU, or uploaded textures to resolve
// terrain and building collision. This runs the exact production constructor.
function fixture(city, seed) {
  const mat = new MeshStandardMaterial();
  const materials = Object.fromEntries('road sidewalk concrete glass metal wood roof water grass paint windowLit lamp'.split(' ').map(k => [k, mat]));
  const scene = new Scene();
  const world = createWorld(scene, materials, city, seed);
  return {scene, world, close() { world.dispose(); mat.dispose(); }};
}
function signature(world) {
  const samples = [];
  // Include negative parcels and positions well outside the loaded camera cells.
  // Round height only for portability; collision itself must be deterministic.
  for(let x=-68;x<88;x+=3.7) for(let z=-79;z<80;z+=4.2) {
    samples.push([+world.groundHeight(x,z).toFixed(3), world.collides(x,z,0.32)]);
  }
  return samples;
}

test('new exhibit is an ordinary link, never an engine preload on the directory or homepage', () => {
  const directory = text('render.html'), home = text('index.html');
  assert.match(directory, /href=["']\/render\/atlas\/?["']/);
  for (const page of [directory,home]) {
    for (const tag of page.matchAll(/<(?:script|link|iframe)\b[^>]*>/gi)) {
      assert.doesNotMatch(tag[0], /(?:render\/atlas\/[^"']*\.mjs|three-r160\.1\.mjs)/);
    }
    assert.doesNotMatch(page, /<iframe[^>]*src=["']\/render\/atlas/);
  }
  for (const id of ['cyber-web-city','neon-zenith']) assert.ok(directory.includes('href="/render/'+id+'"'));
  const entry = text('render/atlas/index.html');
  assert.match(entry, /<canvas\b/i);
  // Modules and styles on the actual game entry must resolve without an external service.
  for (const [,asset] of entry.matchAll(/(?:src|href)=["']([^"'#?]+\.(?:mjs|js|css))["']/g)) {
    assert.doesNotMatch(asset,/^https?:/);
    assert.ok(existsSync(new URL(asset.startsWith('/') ? '.'+asset : './render/atlas/'+asset,root)), asset);
  }
});

test('regional landmarks have nine distinct names, safe spawns, and traversable paths', () => {
  const names = new Set();
  for(const city of cities) {
    const f=fixture(city,'atlas-test'); try {
      const {world:w}=f;
      assert.equal(landmarkSpecs(city).length,3);
      assert.equal(w.landmarks.length,3);
      const p=w.spawn;
      assert.ok([p.x,p.y,p.z].every(Number.isFinite));
      assert.equal(w.collides(p.x,p.z,.28),false,city+' spawn');
      for(const lm of w.landmarks) {
        names.add(lm.name);
        assert.ok([lm.x,lm.z,w.groundHeight(lm.x,lm.z)].every(Number.isFinite),lm.name);
        assert.equal(w.collides(lm.x,lm.z,.28),false,lm.name+' discovery point should be reachable');
      }
      const s=signature(w); assert.ok(s.some(v=>v[1]) && s.some(v=>!v[1]),city+' has solids and free space');
    } finally {f.close();}
    assert.equal(f.scene.children.length,0,'World disposal must detach owned roots');
  }
  assert.equal(names.size,9);
});

test('seed and coordinates, not streaming order, determine distant parcels and collisions', () => {
  const a=fixture('tokyo','constellation-03'), b=fixture('tokyo','constellation-03'), c=fixture('tokyo','constellation-04');
  try {
    const first=signature(a.world);
    assert.deepEqual(first,signature(b.world));
    assert.notDeepEqual(first,signature(c.world));
    for(const [x,z] of [[-180,22],[136,146],[0,-80],[33,38]]) {
      for(let i=0;i<8;i++)a.world.update({x,y:0,z},'low',1/60);
    }
    assert.deepEqual(first,signature(a.world));
  } finally {a.close();b.close();c.close();}
});

test('all application source modules use local imports that exist in the deployment tree', () => {
  const dir = new URL('render/atlas/',root);
  for (const f of readdirSync(dir).filter(n=>n.endsWith('.mjs'))) {
    const file=new URL(f,dir), src=readFileSync(file,'utf8');
    const imports=[...src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)["']([^"']+)["']/g)];
    for(const [,p] of imports) {
      assert.ok(p.startsWith('.')||p.startsWith('/'),f+' -> '+p);
      assert.ok(existsSync(p.startsWith('/')?new URL('.'+p,root):new URL(p,file)),f+' -> '+p);
    }
  }
});

test('streaming evicts old chunks, honors preset budgets, and frees the world idempotently', () => {
  const f=fixture('seoul',8843);try {
    // Crossing 22 parcel boundaries is far enough to expose a growing cache.
    for(let j=0;j<22;j++) {
      for(let i=0;i<12;i++) f.world.update({x:j*54,y:0,z:-j*31},'low',1/60);
      const {loadedChunks,pendingChunks}=f.world.stats();
      assert.ok(loadedChunks>0&&loadedChunks<=9,'low preset holds at most a 3×3 neighborhood');
      assert.equal(pendingChunks,0);
    }
    for(let i=0;i<60;i++)f.world.update(f.world.spawn,'ultra',1/60);
    const high=f.world.stats();assert.ok(high.loadedChunks>9&&high.loadedChunks<=49);
    for(let i=0;i<12;i++)f.world.update(f.world.spawn,'low',1/60);
    assert.ok(f.world.stats().loadedChunks<=9);
    f.world.dispose();assert.equal(f.scene.children.length,0);
    assert.equal(f.world.stats().loadedChunks,0);
  }finally{f.close();}
});
