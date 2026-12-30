// Run against node serve.mjs. Check written practice, retry rounds and navigation together.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
const course = JSON.parse(await readFile(new URL('../courses/everyday-probability.json', import.meta.url)));
const questions = course.quizzes.sections.flatMap(s => s.questions);
const errors = [];
try {
  for (const width of [375, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://generativelanguage.googleapis.com/**', route => {
      errors.push('Unexpected Gemini request');
      return route.abort();
    });
    const openCourse = async () => {
      await page.locator('#lib-search').fill(course.meta.title);
      await page.locator('[data-bundled]').click();
      await page.locator('.study-outline').waitFor();
    };
    const tab = name => page.locator(`.tab[data-view="${name}"]`).click();
    const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const q = i => page.locator('#quiz-question-' + i);
    const answer = (i, right = true) => q(i).locator('.choice').nth(right ? questions[i].answer : (questions[i].answer + 1) % 4).click();

    await page.goto(process.env.LEARNWAY_URL || 'http://127.0.0.1:8130');
    await openCourse();
    await page.locator('.study-outline summary').click();
    await page.locator('.study-outline [data-lesson="1"]').click();
    const section = page.locator('#quiz-reading-1');
    assert.ok(await section.evaluate(el => document.activeElement === el));
    const response = section.locator('[data-response]').first();
    const draft = 'I counted <four> & checked the overlap.';
    await response.fill(draft);
    assert.ok(await section.locator('.checkin-answer p').first().isHidden());
    await section.locator('[data-practice-section]').click();
    assert.ok(await q(2).evaluate(el => document.activeElement === el));
    await answer(2, false);
    await tab('reading');
    assert.equal(await response.inputValue(), draft);
    await section.locator('[data-practice-section]').click();
    assert.ok(await q(3).evaluate(el => document.activeElement === el));
    await page.locator('[data-quiz-recall]').check();
    assert.ok(await q(3).locator('.choice').first().isHidden());
    assert.ok(await q(2).locator('.quiz-feedback').isVisible());
    await page.locator('[data-quiz-recall]').uncheck();
    for (const i of [0, 1, 3, 4, 5]) await answer(i, i !== 5);
    assert.equal(await page.locator('[data-score]').innerText(), '4 correct');
    await page.locator('.quiz-finish [data-quiz-retry]').click();
    assert.deepEqual(await page.locator('.quiz-q').evaluateAll(els => els.map(el => el.id)), ['quiz-question-2', 'quiz-question-5']);
    await fits();
    for (const i of [2, 5]) {
      assert.ok(await q(i).locator('.choice').first().isHidden());
      await q(i).locator('summary').press('Enter');
      await answer(i, i === 2);
    }
    await q(5).locator('.quiz-review').click();
    await page.locator('.quiz-return').click();
    assert.ok(await q(5).evaluate(el => document.activeElement === el));
    assert.equal(await page.locator('[data-score]').innerText(), '1 correct');
    await page.locator('.quiz-finish [data-quiz-retry]').click();
    assert.equal(await page.locator('.quiz-q').count(), 1);
    await q(5).locator('summary').click();
    await answer(5);
    await page.locator('.quiz-finish [data-application]').click();
    const task = page.locator('#course-application');
    assert.ok(await task.evaluate(el => document.activeElement === el));
    assert.equal(await task.locator('#application-prompt').textContent(), course.enrichment.application.prompt);
    await task.locator('textarea').fill('Use all 60 flags.');
    await task.locator('summary').first().click();
    assert.ok(await task.locator('.checkin-answer p').first().isHidden());
    await task.locator('summary').last().click();
    assert.equal(await task.locator('.checkin-answer p').first().textContent(), course.enrichment.application.example);
    await fits();
    await tab('quiz');
    await page.locator('.quiz-scorebar [data-quiz-original]').click();
    assert.equal(await page.locator('[data-score]').innerText(), '4 correct');
    assert.equal(await page.locator('.choice.wrong').count(), 2);
    await page.locator('[data-quiz-restart]').click();
    assert.equal(await page.locator('[data-answered]').innerText(), '0 of 6 answered');
    await tab('slides');
    await page.locator('[data-recall]').check();
    assert.ok(await page.locator('.slide-bullets').first().isHidden());
    await page.locator('.slide [data-lesson="1"]').click();
    assert.ok(await section.evaluate(el => document.activeElement === el));
    await page.reload();
    await openCourse();
    assert.equal(await response.inputValue(), draft);
    assert.equal(await task.locator('textarea').inputValue(), 'Use all 60 flags.');
    await page.evaluate(() => {
      const save = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (key.startsWith('learnway:response:')) throw Error('Quota');
        save.call(this, key, value);
      };
    });
    await response.fill('draft during storage failure');
    await tab('quiz');
    await tab('reading');
    assert.equal(await response.inputValue(), 'draft during storage failure');
    assert.match(await section.locator('.written-response small').first().innerText(), /Only in this tab/);
    await page.close();
    console.log(`PASS at ${width}px: written responses, storage recovery, lesson jumps, two retry rounds and final challenge`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
