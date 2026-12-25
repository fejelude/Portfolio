// Deterministic GPU verification, independent of timing noise on a shared runner.
// Usage: node verification/portfolio-3d-parity.cjs /path/to/original-checkout
// Optional: CHROMIUM_PATH for a system Chromium binary.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

async function serve(root) {
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (pathname === '/') {
      res.writeHead(200, {'Content-Type': 'text/html'}).end('<!doctype html><body></body>');
      return;
    }
    if (!/^\/js\/[a-z0-9-]+\.mjs$/.test(pathname)) return res.writeHead(404).end();
    try {
      const body = await fs.readFile(path.join(root, pathname));
      res.writeHead(200, {'Content-Type': 'text/javascript'}).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  return { url: 'http://127.0.0.1:' + server.address().port, close: () => server.close() };
}

async function sample(browser, root) {
  const server = await serve(root);
  const page = await browser.newPage({deviceScaleFactor: 1});
  try {
    await page.goto(server.url);
    return await page.evaluate(async () => {
      const { TerminalRenderer, copyView, STATIONS } = await import('/js/home-world-renderer.mjs');
      const { CityRenderer } = await import('/js/digital-workshop-city.mjs');
      const canvas = () => document.body.appendChild(document.createElement('canvas'));
      async function capture(gl, c) {
        const pixels = new Uint8Array(c.width * c.height * 4);
        gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL error while reading output');
        if (!pixels.some((v,i) => i % 4 !== 3 && v > 10)) throw Error('Empty frame');
        return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', pixels)),
          byte => byte.toString(16).padStart(2, '0')).join('');
      }

      const c = canvas();
      c.style.cssText = 'width:256px;height:160px';
      const garage = new TerminalRenderer(c);
      const originalLookup = garage.gl.getAttribLocation;
      let lookups = 0;
      garage.gl.getAttribLocation = function(...args) { lookups++; return originalLookup.apply(this, args); };
      let garageFrame;
      try {
        for (let i = 0; i < 12; i++) {
          const view = copyView(STATIONS.arrival);
          view.yaw += i * .055;
          garage.draw(view, true, i / 60);
          for (const station of Object.values(STATIONS)) garage.project(station.marker);
        }
        garageFrame = await capture(garage.gl, c);
      } finally { garage.dispose(); c.remove(); }

      const cityFrames = [], setupCalls = [];
      for (const withoutVAO of [false, true]) {
        const c = canvas();
        const gl = c.getContext('webgl', {alpha:false,antialias:false,depth:true,powerPreference:'low-power'});
        const get = gl.getExtension;
        if (withoutVAO) gl.getExtension = function(name) {
          return name === 'OES_vertex_array_object' ? null : get.call(this, name);
        };
        const city = new CityRenderer(c, {tier:2});
        let calls = 0;
        const pointer = gl.vertexAttribPointer;
        gl.vertexAttribPointer = function(...args) { calls++; return pointer.apply(this, args); };
        try {
          for (let i=0; i<8; i++) {
            if (i===4) city.setTier(1);
            if (i===5) city.wire=true;
            if (i===6) { city.wire=false; city.setTier(2); }
            calls = 0;
            city.render({width:352,height:220,desktop:true,time:78+i*.25,chapter:.6,px:.15,py:-.1,
              weatherOffset:i % 2 ? 0 : 65});
            cityFrames.push(await capture(gl,c)); setupCalls.push(calls);
          }
        } finally { city.dispose(); c.remove(); }
      }
      return { garageFrame, lookups, cityFrames, setupCalls };
    });
  } finally { await page.close(); server.close(); }
}

(async () => {
  if (!process.argv[2]) throw Error('Provide an original checkout for comparison.');
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const before = await sample(browser, path.resolve(process.argv[2]));
    const after = await sample(browser, path.resolve(__dirname, '..'));
    assert.equal(after.garageFrame,before.garageFrame);
    assert.deepEqual(after.cityFrames,before.cityFrames);
    assert.deepEqual(after.cityFrames.slice(8),after.cityFrames.slice(0,8));
    assert.equal(after.lookups,0);
    assert.ok(after.setupCalls[1] < before.setupCalls[1], 'Warm city vertex setup should drop with VAOs');
    assert.ok(after.setupCalls[9] < before.setupCalls[9], 'Warm city vertex setup should drop without VAOs');
    console.log('Garage and all 16 city frames matched pixel-for-pixel; no WebGL errors.');
    console.log('Garage render-loop attribute lookups:',before.lookups,'→',after.lookups);
    console.log('Rainy city attribute setups:',before.setupCalls[1],'→',after.setupCalls[1],
      '(without VAOs:',after.setupCalls[9]+')');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
