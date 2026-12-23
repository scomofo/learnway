// Run against serve.mjs. Authored lessons require no Gemini key or live tools.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { courseToMarkdown } from '../views.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const catalog = JSON.parse(await readFile(new URL('../courses/index.json', import.meta.url)));
const names = new Set(['precision-agriculture-rtk', 'music-theory-songwriting', 'hybrid-electric-vehicles', 'life-death-stars', 'black-holes', 'ai-agents-workflows', 'soil-water-management', 'hydraulic-systems', 'feedback-control', 'sensors-electronics', 'remote-sensing-fields', 'digital-audio-production', 'spacecraft-systems', 'everyday-thermodynamics', 'experiments-statistics', 'computer-networks', 'intro-quantum-physics', 'intro-quantum-computing']);
const entries = catalog.filter(entry => names.has(entry.file.split('/').pop().replace('.json', '')));
assert.equal(entries.length, names.size);
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
let apiRequests = 0;
await page.route('https://generativelanguage.googleapis.com/**', async route => { apiRequests++; await route.abort(); });

try {
  await page.goto(process.env.LEARNWAY_URL || 'http://127.0.0.1:8130');
  let checkins = 0, questions = 0;
  for (const entry of entries) {
    const course = JSON.parse(await readFile(new URL('../' + entry.file, import.meta.url)));
    await page.getByRole('searchbox', { name: 'Search courses' }).fill(entry.title);
    const card = page.locator('.lib-card').filter({ hasText: entry.title });
    assert.equal(await card.count(), 1, 'full-title search discovers one course');
    await card.getByRole('button', { name: 'Open course', exact: true }).click();
    await page.locator('h1').filter({ hasText: entry.title }).waitFor();
    for (const button of await page.locator('[data-model-mode]').all()) await button.click();
    const overflow = await page.locator('[data-diagram] svg').evaluateAll(svgs => svgs.flatMap((svg, section) =>
      [...svg.querySelectorAll('rect')].filter(r => Number(r.getAttribute('height')) >= 70 && r.getAttribute('fill') === 'none').flatMap(r => {
        const x = Number(r.getAttribute('x')), y = Number(r.getAttribute('y')), w = Number(r.getAttribute('width')), h = Number(r.getAttribute('height'));
        return [...svg.querySelectorAll('text')].flatMap(t => {
          const b = t.getBBox();
          return b.x >= x && b.y >= y && b.y + b.height <= y + h && b.x < x + w && b.x + b.width > x + w - 4 ? [{ section, text: t.textContent }] : [];
        });
      })));
    assert.deepEqual(overflow, [], 'diagram panel labels remain inside their own panels');
    const staticFigure = page.locator('[data-diagram]').first();
    await staticFigure.focus();
    await staticFigure.press('ArrowRight');
    assert.equal(await staticFigure.getAttribute('data-progress'), '0', 'static figures do not consume playback shortcuts');
    await staticFigure.getByRole('button', { name: 'Enlarge illustration' }).press('Space');
    const dialog = page.getByRole('dialog', { name: 'Enlarged illustration' });
    await dialog.waitFor();
    await page.getByRole('button', { name: 'Close illustration' }).click();
    // The dialog's close event restores the figure and keyboard focus.
    await page.locator('dialog.diagram-dialog').waitFor({ state: 'detached' });
    const allChecks = course.reading.sections.flatMap(s => s.questions);
    assert.equal(await page.locator('.checkin').count(), allChecks.length);
    for (const [i, q] of allChecks.entries()) {
      const check = page.locator('.checkin').nth(i);
      const hint = check.locator('.checkin-hint p'), answer = check.locator('.checkin-answer p');
      assert.ok((await check.locator('.checkin-prompt').innerText()).includes(q.q));
      assert.equal(await hint.isVisible(), false);
      assert.equal(await answer.isVisible(), false);
      await check.locator('.checkin-hint summary').press('Enter');
      await hint.waitFor({ state: 'visible' });
      assert.equal(await hint.textContent(), q.hint);
      assert.equal(await answer.isVisible(), false, 'a hint keeps the answer concealed');
      await check.locator('.checkin-answer summary').press('Enter');
      await answer.waitFor({ state: 'visible' });
      assert.equal(await answer.textContent(), q.answer);
      checkins++;
    }
    await page.getByRole('button', { name: 'Quiz', exact: true }).click();
    const allQuestions = course.quizzes.sections.flatMap(s => s.questions);
    for (const [i, q] of allQuestions.entries()) {
      const question = page.locator('.quiz-q').nth(i);
      await question.locator('.choice').nth(q.answer).click();
      assert.equal(await question.locator('.choice.right').count(), 1);
      assert.equal(await question.locator('.quiz-verdict').textContent(), 'Correct');
      assert.deepEqual(await question.locator('.quiz-answer-summary dd').allTextContents(), [q.choices[q.answer]]);
      assert.ok((await question.locator('.quiz-explain').innerText()).includes(q.explain));
      questions++;
    }
    assert.equal(await page.locator('[data-score]').textContent(), `${allQuestions.length} correct`);

    await page.getByRole('button', { name: 'Read', exact: true }).click();
    await page.getByRole('button', { name: 'Quiz', exact: true }).click();
    assert.equal(await page.locator('.choice.right').count(), allQuestions.length);
    assert.equal(await page.locator('[data-answered]').textContent(), `${allQuestions.length} of ${allQuestions.length} answered`);
    await page.getByRole('button', { name: 'Restart quiz' }).click();
    assert.equal(await page.locator('.choice:disabled').count(), 0);
    assert.equal(await page.locator('.quiz-feedback').count(), 0);
    const missedIndex = course.quizzes.sections[0].questions.length;
    const missedQuestion = allQuestions[missedIndex];
    const picked = (missedQuestion.answer + 1) % missedQuestion.choices.length;
    const missed = page.locator('.quiz-q').nth(missedIndex);
    await missed.locator('.choice').nth(picked).click();
    assert.equal(await missed.locator('.quiz-verdict').textContent(), 'Incorrect');
    assert.equal(await page.locator('[data-score]').textContent(), '0 correct');
    assert.equal(await page.locator('[data-answered]').textContent(), `1 of ${allQuestions.length} answered`);
    assert.equal(await missed.locator('.choice.right').count(), 1);
    assert.equal(await missed.locator('.choice.wrong').count(), 1);
    assert.equal(await missed.locator('.quiz-explain').textContent(), missedQuestion.explain);
    assert.deepEqual(await missed.locator('.quiz-answer-summary dd').allTextContents(), [missedQuestion.choices[picked], missedQuestion.choices[missedQuestion.answer]]);
    await missed.getByRole('button', { name: /^Review lesson/ }).press('Enter');
    const reviewed = page.locator('.reading-sec').nth(1);
    assert.equal(await reviewed.evaluate(el => el === document.activeElement), true);
    assert.equal(await reviewed.getAttribute('data-sec'), course.quizzes.sections[1].id);
    await reviewed.getByRole('button', { name: `Back to question ${missedIndex + 1}` }).press('Enter');
    assert.equal(await missed.evaluate(el => el === document.activeElement), true);
    assert.equal(await missed.locator('.choice.wrong').count(), 1);
    assert.equal(await page.locator('[data-answered]').textContent(), `1 of ${allQuestions.length} answered`);

    await page.getByRole('button', { name: 'Export Markdown', exact: true }).click({ trial: true });
    const downloadEvent = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export Markdown', exact: true }).click();
    const chunks = [];
    for await (const chunk of await (await downloadEvent).createReadStream()) chunks.push(chunk);
    assert.equal(Buffer.concat(chunks).toString(), courseToMarkdown(course));
    await page.locator('.brand').click();
    await page.getByRole('searchbox', { name: 'Search courses' }).fill('');
  }
  assert.equal(checkins, entries.length * 12);
  assert.equal(questions, entries.length * 18);
  assert.equal(apiRequests, 0);
  assert.deepEqual(errors, []);
  console.log(`PASS: ${entries.length} authored courses discovered by search; ${checkins} reading reveals; ${questions} correct quiz answers; ${entries.length} wrong-answer/retry paths; ${entries.length} complete Markdown downloads; no API requests or page errors`);
} finally {
  await browser.close();
}
