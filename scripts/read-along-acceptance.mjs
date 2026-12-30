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
    const tool = id => click(`[data-tool="${id}"]`);
    const saveWord = async (term, meaning) => {
      await page.fill('[name="term"]', term);
      await page.fill('[name="meaning"]', meaning);
      await click('.word-form [type="submit"]');
    };
    const checkGuide = async (b, n) => {
      const stops = b.stops.slice(0, n);
      const people = new Set(stops.flatMap(s => s.people.map(who => who.id)));
      await tool('people');
      assert.equal(await page.locator('#cast-list option').count(), people.size);
      if (n) {
        const neighbour = page.locator('[data-person]').first();
        const id = await neighbour.getAttribute('data-person');
        await neighbour.click();
        assert.equal(await page.inputValue('#cast-list'), id);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await tool('history');
      assert.equal(await page.locator('.guide-timeline li').count(), n);
      await page.locator('.history-art').evaluate(img => img.decode());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await tool('words');
      assert.equal(await page.locator('[data-keep]').count(), n * 2);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await tool('reading');
    };
    const book = b => click(`[data-book="${b.id}"]`);
    const assignment = async stop => {
      assert.ok((await page.locator('.book-page').innerText()).includes(stop.watch));
      assert.equal(await page.locator('[data-pick]').count(), 0);
      await page.locator('.book-heading img').evaluate(img => img.decode());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    await page.goto(url);
    const search = page.locator('#lib-search');
    await search.waitFor();
    const titles = page.locator('[data-book] strong');
    assert.deepEqual(await titles.allTextContents(), [farmers.title, horses.title]);
    assert.ok(await titles.evaluateAll(els => els.every(el => el.getBoundingClientRect().bottom <= innerHeight)),
      'both novel titles are visible without scrolling');
    await page.selectOption('#lib-level-filter', 'beginner');
    await search.fill('novel read along courses');
    assert.deepEqual(await titles.allTextContents(), [farmers.title, horses.title]);
    await search.fill('Nasrallah');
    assert.deepEqual(await titles.allTextContents(), [horses.title]);
    await book(horses);
    await assignment(horses.stops[0]);
    await library();
    await search.fill('Powers');
    assert.equal(await page.locator('[data-book]').count(), 1);
    await book(farmers);
    await assignment(farmers.stops[0]);
    await click('[data-move]');
    await page.selectOption('#reading-range', String(start));
    await click('[data-set]');
    await assignment(farmers.stops[start]);
    assert.equal(await page.locator('.book-check').getAttribute('open'), null);
    await checkGuide(farmers, start);
    await tool('people');
    assert.equal(await page.locator('option[value="bernhardt"]').count(), 0);
    await page.selectOption('#cast-list', 'mays');
    assert.equal(await page.locator('.cast-centre h3').textContent(), 'Peter Mays');
    await tool('words');
    await page.locator('[data-keep]').first().click();
    await saveWord('<my word>', 'Notes & a <tag>');
    assert.equal(await page.locator('[data-edit]').count(), 2);
    assert.equal(await page.locator('.word-list tag').count(), 0);
    await click('[data-review]');
    assert.ok(await page.locator('[data-definitions]').isHidden());
    assert.ok(await page.locator('[data-practice] p').isHidden());
    await click('[data-reveal]');
    assert.ok(await page.locator('[data-practice] p').isVisible());
    const firstWord = await page.locator('[data-practice] h3').innerText();
    await click('[data-next-word]');
    assert.notEqual(await page.locator('[data-practice] h3').innerText(), firstWord);
    assert.ok(await page.locator('[data-practice] p').isHidden());
    await click('[data-review]');
    await page.locator('[data-remove]').first().click();
    assert.equal(await page.locator('[data-edit]').count(), 1);
    await click('[data-undo]');
    await tool('reading');
    await page.fill('#book-note', 'p. 144 — remember the hats');
    await page.reload();
    await book(farmers);
    assert.equal(await page.inputValue('#book-note'), 'p. 144 — remember the hats');
    await assignment(farmers.stops[start]);
    await click('[data-step="1"]');
    assert.equal(await page.locator('.book-comparison .book-observation').innerText(), 'p. 144 — remember the hats');
    const commentary = page.locator('[data-commentary] p').first();
    assert.ok(await commentary.isHidden());
    await click('[data-commentary] summary');
    assert.equal(await commentary.innerText(), farmers.stops[start].essay.split('\n\n')[0]);
    await tool('words');
    assert.equal(await page.locator('[data-edit]').count(), 2);
    await page.getByRole('button', { name: 'Edit <my word>' }).click();
    await page.fill('[name="meaning"]', 'Later revelation');
    await click('.word-form [type="submit"]');
    assert.match(await page.locator('[data-definitions]').innerText(), /Later revelation/);
    await tool('reading');
    await page.fill('#book-note', 'A later interpretation');
    await click('[data-step="1"]');
    await click('.book-recall > summary');
    assert.equal(await page.locator('#recall-range option').count(), start + 1);
    assert.equal(await page.locator('#recall-range option:checked').textContent(), farmers.stops[start].range + ' · With notes');
    assert.equal(await page.locator('[data-recall] > p').innerText(), farmers.stops[start].q);
    assert.ok(await page.locator('[data-recall] strong').isHidden());
    await page.getByText('Check my answer', { exact: true }).click();
    assert.equal(await page.locator('[data-recall] strong').innerText(), farmers.stops[start].options[farmers.stops[start].answer]);
    await page.getByText('My earlier notes', { exact: true }).click();
    assert.deepEqual(await page.locator('[data-recall] .book-observation').allTextContents(),
      ['p. 144 — remember the hats', 'A later interpretation']);
    await page.selectOption('#recall-range', '0');
    assert.equal(await page.locator('[data-recall] > p').innerText(), farmers.stops[0].q);
    assert.ok(await page.locator('[data-recall] strong').isHidden());
    assert.doesNotMatch(await page.locator('[data-recall]').innerText(), /A later interpretation/);
    assert.equal(await page.locator('[data-reader]').getAttribute('data-position'), String((start + 1) * 2));
    await click('[data-move]');
    await page.selectOption('#reading-range', String(start));
    await click('[data-set]');
    await click('[data-step="1"]');
    assert.equal(await page.inputValue('#book-note'), 'A later interpretation');
    await click('[data-step="-1"]');
    assert.ok(!(await page.locator('main').innerText()).includes('A later interpretation'));
    const saved = page.waitForEvent('download');
    await click('[data-journal]');
    const chunks = [];
    for await (const chunk of await (await saved).createReadStream()) chunks.push(chunk);
    const journal = Buffer.concat(chunks).toString();
    assert.match(journal, /remember the hats/);
    assert.match(journal, /Notes & a <tag>/);
    assert.doesNotMatch(journal, /Later revelation/);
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
    await tool('words');
    assert.equal(await page.locator('[data-edit]').count(), 0);
    await saveWord('test draft', 'still here');
    assert.ok(await page.locator('[data-warning]').isVisible());
    await tool('reading');
    await page.fill('#book-note', 'draft on Hamama');
    await click('[data-step="1"]');
    await library();
    await book(horses);
    assert.equal(await page.locator('[data-warning]').isVisible(), true);
    assert.equal(await page.locator('[data-reader]').getAttribute('data-position'), '1');
    assert.equal(await page.locator('.book-comparison .book-observation').innerText(), 'draft on Hamama');
    await click('[data-step="-1"]');
    assert.equal(await page.inputValue('#book-note'), 'draft on Hamama');
    await tool('words');
    assert.match(await page.locator('[data-definitions]').innerText(), /still here/);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    for (const b of [farmers, horses]) {
      await book(b);
      await click('[data-move]');
      await page.selectOption('#reading-range', '0');
      await click('[data-set]');
      await checkGuide(b, 0);
      for (const [i, stop] of b.stops.entries()) {
        await assignment(stop);
        await click('[data-step="1"]');
        assert.equal(await page.locator('.book-page h2').innerText(), stop.focus);
        await checkGuide(b, i + 1);
        await click('.book-check:first-of-type summary');
        await click(`[data-pick="${stop.answer}"]`);
        assert.equal(await page.locator('[data-result]').innerText(), 'Yes. ' + stop.why);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (i < b.stops.length - 1) await click('[data-step="1"]');
      }
      assert.equal(await page.getByText('Between the two books').count(), b === horses ? 1 : 0);
      await click('.book-actions [data-nav="library"]');
    }
    await page.close();
    console.log(`PASS at ${width}px: both read-alongs, chapter restart, spoiler boundaries, interpretation, recall, notes, recovery, journal, maps, timelines, vocabulary and all questions`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
