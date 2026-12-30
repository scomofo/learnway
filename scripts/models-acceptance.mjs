// End-to-end checks for the gallery, lesson models and route player.
import assert from 'node:assert/strict';
import { modelById } from '../models/index.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.route('https://generativelanguage.googleapis.com/**', route => {
  errors.push('Unexpected live request');
  return route.abort();
});
const gallery = () => page.locator('[data-nav="visuals"]').click();
const jump = id => page.locator('[data-jump="' + id + '"]').click();
const model = id => page.locator('[data-model="' + id + '"]');
const bounds = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

try {
  await page.goto(process.env.LEARNWAY_URL || 'http://127.0.0.1:8130');
  await gallery();
  assert.equal(await page.locator('[data-jump]').count(), modelById.size);
  for (const { id, initial, format, max, min } of modelById.values()) {
    await jump(id);
    const figure = model(id);
    const canvas = figure.locator('canvas');
    await canvas.waitFor();
    assert.equal(await figure.evaluate(el => el === document.activeElement), true, id);
    assert.equal(await figure.getAttribute('data-progress'), '0');
    assert.equal(await figure.locator('[data-parameter-value]').textContent(), format(initial));
    const distinct = await figure.evaluate(el => {
      const ctx = el.querySelector('canvas').getContext('2d');
      const slider = el.querySelector('[data-diagram-seek]');
      const frame = value => {
        slider.value = String(value);
        slider.dispatchEvent(new Event('input'));
        const pixels = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
        if (!pixels[3]) throw new Error('Unpainted scene');
        return new Uint32Array(pixels.buffer);
      };
      const a = frame(15), b = frame(63), c = frame(15);
      return a.some((pixel, i) => b[i] !== pixel) && a.every((pixel, i) => c[i] === pixel);
    });
    assert.ok(distinct, id + ' advances and scrubs back to the same drawing');
    const param = figure.locator('[data-parameter]');
    for (const [key, value] of [['Home', min], ['End', max]]) {
      await param.press(key);
      assert.equal(await param.getAttribute('aria-valuetext'), format(value));
      assert.equal(await figure.getAttribute('data-progress'), '15');
      assert.doesNotMatch(await figure.locator('[data-metric]').textContent(), /NaN|Infinity|undefined/);
    }
    await figure.locator('[data-reset-model]').click();
    assert.equal(await param.inputValue(), String(initial));
    assert.equal(await figure.getAttribute('data-progress'), '0');
    await figure.getByRole('button', { name: 'Show diagram' }).click();
    assert.ok(await figure.locator('svg').isVisible());
    assert.ok(await canvas.isHidden());
    await figure.getByRole('button', { name: 'Show model' }).click();
    assert.ok(await canvas.isVisible());
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await bounds(), id + ' fits at mobile width');
    await page.getByRole('button', { name: 'Slides', exact: true }).click();
    await model(id).locator('canvas').waitFor();
    assert.ok(await bounds(), id + ' slide fits at mobile width');
    await page.setViewportSize({ width: 1440, height: 1000 });
    await gallery();
  }

  // The Bell circuit's editable gates should survive a study-view change,
  // but never affect the model, source lesson or another visit to the course.
  await jump('bell-circuit');
  const lab = page.locator('[data-lab]');
  // Gallery navigation fetches course JSON asynchronously. An immediate
  // evaluateAll would return an empty array while the gallery is still up.
  await lab.waitFor();
  const probabilities = () => lab.locator('[data-probability]').evaluateAll(cells =>
    cells.map(cell => Number(cell.dataset.probability)));
  const append = id => lab.locator('[data-gate="' + id + '"]').click();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.deepEqual(await probabilities(), [50, 0, 0, 50]);
    await append('HA');
    assert.deepEqual(await probabilities(), [25, 25, 25, 25]);
    await append('HB');
    assert.deepEqual(await probabilities(), [50, 0, 0, 50]);
    await lab.locator('[data-edit="undo"]').click();
    await page.locator('[data-view="slides"]').click();
    await page.locator('.tab[data-view="reading"]').click();
    assert.deepEqual(await probabilities(), [25, 25, 25, 25]);
    await lab.locator('[data-edit="bell"]').click();
    for (const gate of ['ZA', 'HA', 'HB']) await append(gate);
    assert.deepEqual(await probabilities(), [0, 50, 50, 0]);
    for (const gate of ['XA', 'BA', 'ZB']) await append(gate);
    assert.equal(await lab.locator('[data-gate]:disabled').count(), 8);
    assert.ok(await bounds(), 'full circuit fits at ' + width);
    await lab.locator('[data-edit="clear"]').click();
    assert.deepEqual(await probabilities(), [100, 0, 0, 0]);
    await lab.locator('[data-gate="XB"]').press('Enter');
    assert.deepEqual(await probabilities(), [0, 100, 0, 0]);
    await lab.locator('[data-edit="bell"]').click();
  }
  await gallery();
  await jump('accretion');
  const disk = model('accretion');
  await disk.locator('[data-diagram-expand]').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Illustration zoom').selectOption('200');
  assert.ok(await dialog.locator('.model-image').evaluate(el => el.scrollWidth >= el.clientWidth * 1.99));
  await dialog.getByRole('button', { name: 'Close illustration' }).click();
  await dialog.waitFor({ state: 'detached' });
  await disk.locator('[data-rate]').selectOption('2');
  await disk.locator('[data-loop]').check();
  await disk.locator('[data-diagram-seek]').press('End');
  await disk.locator('[data-diagram-seek]').press('ArrowLeft');
  await disk.locator('[data-diagram-play]').click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-model="accretion"]');
    return Number(el.dataset.progress) < 70 && el.querySelector('[data-diagram-play]').getAttribute('aria-pressed') === 'true';
  });
  await disk.locator('[data-diagram-play]').click();
  assert.equal(await model('kepler').getAttribute('data-progress'), '0');

  await page.locator('.brand').click();
  await page.locator('.lib-card').filter({ hasText: 'Everyday Probability' }).getByRole('button', { name: 'Open course' }).click();
  const route = page.locator('figure').filter({ has: page.locator('.lw-trace') }).first();
  await route.locator('[data-diagram-seek]').press('End');
  assert.ok(await route.evaluate(el => {
    const shape = el.querySelector('.lw-trace'), tip = el.querySelector('[data-trace-tip]');
    const end = shape.getPointAtLength(shape.getTotalLength());
    return Math.hypot(end.x - Number(tip.getAttribute('cx')), end.y - Number(tip.getAttribute('cy'))) < 0.1;
  }));
  assert.deepEqual(errors, []);
  console.log('PASS: ' + modelById.size + ' interactive models in Read and Slides, reversible motion, parameters, diagram mode, mobile width, zoom, loop and route endpoint');
} finally {
  await browser.close();
}
