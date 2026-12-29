// Run against the built portfolio with node verification/chessassist-smoke.cjs <base-url>.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');

async function verify(engine, width) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({viewport:{width,height:860}});
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('feje.chess.time','100');
      window.searches = [];
      window.Worker = class extends Worker {
        postMessage(message,...args) {
          if (String(message).startsWith('go ')) window.searches.push(message);
          return super.postMessage(message,...args);
        }
      };
    });
    await page.goto(new URL('/tools/chess.html',process.argv[2]).href,{waitUntil:'domcontentloaded'});
    const arrow = page.locator('.move-arrow');
    const cell = square => page.locator('[aria-label^="'+square+' "]');
    const button = name => page.getByRole('button',{name,exact:true});
    const strength = page.getByLabel('Strength');
    const speed = page.getByLabel('Think time');

    await arrow.waitFor();
    await cell('e2').click();
    await button('New').click();
    await arrow.waitFor();
    assert.equal(await page.locator('[aria-selected=true]').count(),0);

    await strength.selectOption('beginner');
    await arrow.waitFor();
    const before = await page.evaluate(()=>window.searches.length);
    const original = await arrow.elementHandle();
    for (const hidden of [true,false]) {
      await page.evaluate(async value => {
        Object.defineProperty(document,'hidden',{configurable:true,value});
        document.dispatchEvent(new Event('visibilitychange'));
        await new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      }, hidden);
    }
    assert.equal(await page.evaluate(()=>window.searches.length),before);
    assert.ok(await original.evaluate(node=>node.isConnected),'completed hint was remounted');

    await strength.selectOption('stockfish');
    await arrow.waitFor();
    await cell('e2').click();
    await cell('e4').click();
    await arrow.waitFor();
    await page.getByText(/pawn evaluation loss/).waitFor();
    await speed.selectOption('450');
    await arrow.waitFor();
    assert.equal(await page.getByText(/pawn evaluation loss/).count(),0);

    await speed.selectOption('18000');
    await page.waitForFunction(()=>window.searches.at(-1).endsWith('movetime 18000'));
    await speed.selectOption('100');
    await arrow.waitFor();
    await page.getByLabel('Play as').selectOption('w');
    await page.getByText('White to move',{exact:true}).waitFor();
    await arrow.waitFor();
    assert.equal(await page.locator('.moves span').count(),2);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),width,'ChessAssist passed');
  } finally {
    await browser.close();
  }
}
(async()=>{
  await verify(chromium,1280);
  await verify(webkit,390);
})().catch(error=>{console.error(error); process.exitCode=1});