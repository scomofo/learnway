import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { modelById } from '../models/index.mjs';

const course = JSON.parse(await readFile(new URL('../courses/weather-fundamentals.json', import.meta.url)));
const wind = course.reading.sections.find(section => section.id === 'wind');
const breeze = modelById.get(wind.simulation);

// Capture each arrow shaft and its three-point head separately from the dashed track.
function frame(contrast, progress) {
  const arrows = [], tips = [], dots = [];
  let path;
  const gradient = () => ({ addColorStop() {} });
  const ctx = new Proxy({
    createLinearGradient: gradient, createRadialGradient: gradient,
    beginPath() { path = []; },
    moveTo(x, y) { path.push([x, y]); },
    lineTo(x, y) { path.push([x, y]); },
    stroke() {
      if (path.length === 2 && [234, 78].includes(path[0][1])) arrows.push(path);
      if (path.length === 3 && [234, 78].includes(path[1][1])) tips.push(path[1]);
    },
    arc(x, y, r) { if (r === 4) dots.push([x, y]); }
  }, { get: (obj, key) => obj[key] ?? (() => {}) });
  return { arrows, tips, dots, reading: breeze.draw(ctx, progress, contrast) };
}

test('the wind lesson describes the daytime sea breeze', () => {
  assert.equal(wind.simulation, 'breeze');
  assert.match(wind.visual, /moves inland at the surface, and air returns toward the sea aloft/);
  assert.match(breeze.caption, /surface flow heads toward the warmer side and returns aloft/);
});

for (let d = breeze.min; d <= breeze.max; d += breeze.step) {
  test('breeze arrows and particles agree at ' + breeze.format(d), () => {
    const start = frame(d, 0), next = frame(d, .001);
    const expected = d > 0 ? 'Surface air moves inland' : d < 0 ? 'Surface air moves offshore' : 'No local circulation';
    for (const f of [start, next]) {
      assert.equal(f.reading, expected);
      assert.equal(f.arrows.length, d ? 2 : 0);
      assert.equal(f.tips.length, d ? 2 : 0);
      assert.equal(f.dots.length, d ? 28 : 0);
    }
    if (!d) return;
    // Land is to the right. Follow the same particle near the midpoint of each arrow.
    for (const [y, direction] of [[234, Math.sign(d)], [78, -Math.sign(d)]]) {
      const [from, to] = start.arrows.find(line => line[0][1] === y);
      assert.deepEqual(start.tips.find(tip => tip[1] === y), to);
      assert.equal(Math.sign(to[0] - from[0]), direction, 'arrow at y=' + y);
      const i = start.dots.findIndex(([x, py]) => Math.abs(x - 420) < 1 && Math.abs(py - y) < 2);
      assert.ok(i >= 0, 'expected a particle at y=' + y);
      assert.equal(Math.sign(next.dots[i][0] - start.dots[i][0]), direction, 'particle at y=' + y);
    }
  });
}
