// Run against a local static checkout, with Playwright available:
// python3 -m http.server 8000 --bind 127.0.0.1
// node verification/navigation-contact-smoke.cjs http://127.0.0.1:8000
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const base = new URL(process.argv[2] || 'http://127.0.0.1:8000');
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname), 'Use a local test server.');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
    await page.route('**/*', route => new URL(route.request().url()).origin === base.origin
      ? route.continue() : route.abort());
    await page.goto(base.href, { waitUntil: 'domcontentloaded' });
    const toggle = page.locator('.mobile-toggle'), menu = page.locator('.nav-links');
    const open = () => toggle.click();
    const closed = async () => {
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      assert.equal(await menu.evaluate(el => el.inert), true);
    };
    await closed();
    assert.equal(await toggle.getAttribute('aria-controls'), await menu.getAttribute('id'));
    await open();
    for (const id of ['learning', 'goals']) assert.equal(await menu.locator('a[href="#' + id + '"]').count(), 1);
    await menu.locator('a').first().focus();
    await page.keyboard.press('Escape');
    await closed();
    assert.equal(await toggle.evaluate(el => el === document.activeElement), true);

    await open();
    await menu.locator('a[href="#learning"]').click();
    await page.waitForURL('**/#learning');
    await closed();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'learning');
    await open();
    await menu.locator('a[href="#contact"]').click();
    await page.waitForURL('**/#contact');
    await page.goBack();
    assert.equal(new URL(page.url()).hash, '#learning');

    await open();
    await page.locator('#copy-discord').focus();
    await closed();
    await open();
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.waitForFunction(() => document.querySelector('.mobile-toggle').getAttribute('aria-expanded') === 'false');
    const more = page.locator('.desktop-nav-disclosure > button');
    await more.focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await more.getAttribute('aria-expanded'), 'true');
    await page.keyboard.press('Escape');
    assert.equal(await more.evaluate(el => el === document.activeElement), true);

    const copy = page.locator('#copy-discord'), value = page.locator('#discord-val');
    const original = await value.textContent();
    const username = original.replace(/^\s*@\s*/, '').trim();
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }));
    await copy.click();
    assert.equal(await value.textContent(), username);
    assert.equal(await page.evaluate(() => window.getSelection().toString()), username);
    assert.match(await page.locator('#discord-copy-status').textContent(), /manually/);

    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
      configurable: true, value: { writeText: async text => { window.lastCopied = text; } }
    }));
    await copy.click();
    assert.equal(await value.textContent(), 'Copied!');
    assert.equal(await page.evaluate(() => window.lastCopied), username);
    await page.evaluate(() => { window.lastCopied = null; });
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => window.lastCopied), username, 'Repeated activation never copies feedback text');
    await page.waitForFunction(expected => document.querySelector('#discord-val').textContent === expected, original);
    // Third-party scripts stay blocked. Browsing original photos must still
    // support keyboard opening, next/previous, modal tabbing and focus return.
    const failedPhoto = '**/assets/zelda-memories/resolve-and-grief.jpg';
    await page.route(failedPhoto, route => route.abort());
    await page.goto(new URL('Gallery.html', base).href, { waitUntil: 'domcontentloaded' });
    const photos = page.locator('.gallery-item');
    const tile = photos.first(), failed = photos.nth(1);
    await failed.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelectorAll('.gallery-item')[1].classList.contains('image-unavailable'));
    assert.equal(await failed.getAttribute('aria-disabled'), 'true');
    assert.equal(await failed.evaluate(el => el.tabIndex), -1);
    await tile.locator('img').evaluate(img => img.decode());
    await tile.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Gallery image viewer' });
    await dialog.waitFor({ state: 'visible' });
    const caption = dialog.locator('.lightbox-caption');
    const firstCaption = await caption.textContent();
    await page.keyboard.press('ArrowRight');
    assert.equal(await caption.textContent(), await photos.nth(2).locator('img').getAttribute('alt'), 'Skip the failed middle photo');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await caption.textContent(), firstCaption);
    await page.keyboard.press('Shift+Tab');
    assert.equal(await dialog.locator('.lightbox-next').evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('Escape');
    assert.equal(await tile.evaluate(el => el === document.activeElement), true);
    await page.unroute(failedPhoto);
    await failed.locator('img').evaluate(img => { img.src = '/assets/zelda-memories/resolve-and-grief.jpg?recovery=1'; });
    await page.waitForFunction(() => !document.querySelectorAll('.gallery-item')[1].classList.contains('image-unavailable'));
    assert.equal(await failed.getAttribute('aria-disabled'), null);
    assert.equal(await failed.evaluate(el => el.tabIndex), 0);
    await failed.focus();
    await page.keyboard.press('Enter');
    await dialog.waitFor({state:'visible'});
    assert.equal(await caption.textContent(), await failed.locator('img').getAttribute('alt'));
    await page.keyboard.press('Escape');
    assert.equal(await failed.evaluate(el => el === document.activeElement), true);
    console.log('Navigation, contact, and offline gallery regression checks passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
