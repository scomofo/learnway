// Run against `node serve.mjs`. Neither companion requires a generated course.
import assert from 'node:assert/strict';
import { createReadAlongs } from '../read-along.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const [farmers, horses] = createReadAlongs(new Map()).books;
const start = farmers.stops.findIndex(s => s.range.includes('Great Personalities'));
const url = process.env.LEARNWAY_URL || 'http://127.0.0.1:8130';
try {
  for (const width of [390, 1360]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (r.url().includes('generativelanguage.googleapis.com')) errors.push('Gemini request'); });
    const click = s => page.locator(s).click();
    const library = () => click('.brand');
    const book = b => click(`[data-book="${b.id}"]`);
    const assignment = async stop => {
      assert.ok((await page.locator('.book-page').innerText()).includes(stop.watch));
      assert.equal(await page.locator('[data-pick]').count(), 0);
      await page.locator('.book-heading img').evaluate(img => img.decode());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    await page.goto(url);
    await page.locator('#lib-search').fill('Powers');
    assert.equal(await page.locator('[data-book]').count(), 1);
    await book(farmers);
    await assignment(farmers.stops[0]);
    await click('[data-move]');
    await page.selectOption('#reading-range', String(start));
    await click('[data-set]');
    await assignment(farmers.stops[start]);
    assert.equal(await page.locator('.book-check').getAttribute('open'), null);
    await page.fill('#book-note', 'p. 144 — remember the hats');
    await page.reload();
    await book(farmers);
    assert.equal(await page.inputValue('#book-note'), 'p. 144 — remember the hats');
    await assignment(farmers.stops[start]);
    await click('[data-step="1"]');
    await page.fill('#book-note', 'A later interpretation');
    await click('[data-step="-1"]');
    assert.ok(!(await page.locator('main').innerText()).includes('A later interpretation'));
    const saved = page.waitForEvent('download');
    await click('[data-journal]');
    const chunks = [];
    for await (const chunk of await (await saved).createReadStream()) chunks.push(chunk);
    const journal = Buffer.concat(chunks).toString();
    assert.match(journal, /remember the hats/);
    assert.doesNotMatch(journal, /A later interpretation/);
    assert.ok(!journal.includes(farmers.stops[start].ask));
    await library();
    await book(horses);
    await assignment(horses.stops[0]);
    assert.equal(await page.inputValue('#book-note'), '');
    await page.evaluate(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k.startsWith('learnway:read-along:')) throw Error('Quota');
        write.call(this, k, v);
      };
    });
    await page.fill('#book-note', 'draft on Hamama');
    await click('[data-step="1"]');
    await library();
    await book(horses);
    assert.equal(await page.locator('[data-warning]').isVisible(), true);
    assert.equal(await page.locator('[data-reader]').getAttribute('data-position'), '1');
    await click('[data-step="-1"]');
    assert.equal(await page.inputValue('#book-note'), 'draft on Hamama');
    await page.reload();
    for (const b of [farmers, horses]) {
      await book(b);
      await click('[data-move]');
      await page.selectOption('#reading-range', '0');
      await click('[data-set]');
      for (const [i, stop] of b.stops.entries()) {
        await assignment(stop);
        await click('[data-step="1"]');
        assert.equal(await page.locator('.book-page h2').innerText(), stop.focus);
        await click('.book-check:first-of-type summary');
        await click(`[data-pick="${stop.answer}"]`);
        assert.match(await page.locator('[data-result]').innerText(), /^Exactly/);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (i < b.stops.length - 1) await click('[data-step="1"]');
      }
      assert.equal(await page.getByText('Between the two books').count(), b === horses ? 1 : 0);
      await click('.book-actions [data-nav="library"]');
    }
    await page.close();
    console.log(`PASS at ${width}px: both read-alongs, chapter restart, spoiler boundaries, notes, recovery, journal and all questions`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
