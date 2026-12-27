import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { modelById } from '../models/index.mjs';
import { orbitAt } from '../models/space.mjs';
import { courseToMarkdown, diagramFigure, renderView, visualGallery } from '../views.mjs';

const course = async file => JSON.parse(await readFile(new URL('../'+file, import.meta.url)));
const catalog = await course('courses/index.json');

test('every bundled model opens from the gallery in both study views and keeps static artwork', async () => {
  const gallery = visualGallery(catalog);
  const found = new Set();
  for (const [index, entry] of catalog.entries()) {
    const c = await course(entry.file);
    for (const s of c.reading.sections.filter(s => s.simulation)) {
      const model = modelById.get(s.simulation);
      assert.ok(model && !found.has(model.id), s.simulation);
      found.add(model.id);
      assert.equal('courses/' + model.file + '.json', entry.file);
      assert.equal(model.section, s.id);
      assert.ok(gallery.includes('data-jump="' + model.id + '" data-model-course="' + index + '"'));
      for (const view of ['reading', 'slides']) {
        assert.ok(renderView(view, c).includes('data-model="' + model.id + '"'));
      }
      const card = diagramFigure(s, 'fc-diagram');
      assert.ok(card.includes('<svg'));
      assert.doesNotMatch(card, /<canvas|<button|<input|data-model/);
      assert.ok(courseToMarkdown(c).includes(s.diagram));
    }
  }
  assert.deepEqual(found, new Set(modelById.keys()));
});

test('unknown model names fall back to the imported diagram', () => {
  const diagram = '<svg viewBox="0 0 800 400"><circle cx="120" cy="70" r="16"/></svg>';
  for (const simulation of ['unsupported', 'constructor', { id: 'burn' }]) {
    const html = diagramFigure({ simulation, diagram });
    assert.ok(html.includes(diagram));
    assert.doesNotMatch(html, /<canvas|data-model|data-diagram-play/);
  }
});

test('elliptical motion returns to periapsis and covers more distance there', () => {
  const start = orbitAt(0,16);
  assert.ok(Math.hypot(...orbitAt(16,16).map((x,i)=>x-start[i])) < 1e-8);
  const yearTravel = t => Math.hypot(...orbitAt(t+1,16).map((x,i)=>x-orbitAt(t,16)[i]));
  assert.ok(yearTravel(0) > yearTravel(8));
  assert.equal(orbitAt(0,16)[0]-orbitAt(8,16)[0],560);
});

// Exercise numerical readouts without depending on a DOM or pixel snapshots.
// Browser acceptance covers the actual canvas rendering and input events.
test('model readouts reproduce the worked examples and handle parameter boundaries', () => {
  const gradient = () => ({ addColorStop() {} });
  const ctx = new Proxy({ createLinearGradient: gradient, createRadialGradient: gradient }, {
    get: (target, key) => target[key] ?? (() => {}),
  });
  for (const model of modelById.values()) {
    for (const v of [model.min, model.initial, model.max]) {
      for (const p of [0, .5, 1]) {
        const result = model.draw(ctx,p,v);
        assert.ok(result, model.id);
        assert.doesNotMatch(result, /NaN|Infinity|undefined/);
      }
    }
  }
  const end = (id,value) => modelById.get(id).draw(ctx,1,value);
  assert.match(end('kepler',16), /3\.91 million/);
  assert.match(end('kepler',32), /0\.98 million/);
  assert.match(end('accretion',0), /100%/);
  assert.match(end('accretion',50), /25%/);
  assert.match(end('burn',2), /2,079 m\/s/);
  assert.match(end('eclipse',30), /6\.5 Wh/);
  assert.match(end('hydraulics',12), /1\.00 L/);
  assert.match(end('current',6), /2\.00 A.*24 W/);
  assert.match(end('rain',8), /6\.0 mm/);
  assert.match(end('overlap',.4), /12\.0 m²/);
  assert.match(end('latency',100), /20\.12 ms/);
  assert.match(end('regen',60), /0\.029 kWh/);

  // Either side of the 2.30 eV threshold, including a value that rounds to 2.30.
  assert.match(end('photoelectric', 400), /3\.10 eV.*0\.80 eV max/);
  assert.match(end('photoelectric', 530), /0\.04 eV max/);
  assert.match(end('photoelectric', 540), /2\.296 eV.*no emission/);
  assert.match(end('photoelectric', 650), /1\.91 eV.*no emission/);
  assert.match(end('slits', .25), /1800 hits.*4 mm/);
  assert.match(end('slits', .50), /1800 hits.*2 mm/);
  assert.match(end('which-path', 1), /Peak bin 200.*dip bin 0/);
  assert.match(end('which-path', .5), /Peak bin 150.*dip bin 50/);
  assert.match(end('which-path', 0), /Peak bin 100.*dip bin 100/);
  assert.match(end('wave-packet', 1), /σp = 0\.50 ℏ\/nm/);
  assert.match(end('wave-packet', 2), /σp = 0\.25 ℏ\/nm/);
  assert.match(end('wave-packet', 4), /σp = 0\.125 ℏ\/nm/);
  for (const [level, nm] of [[3, 656], [4, 486], [5, 434], [6, 410]]) {
    assert.ok(end('hydrogen', level).endsWith(nm + ' nm'));
  }
  for (const angle of [0, 90]) {
    assert.match(end('photon-pairs', angle), /Entangled 100%.*Mixture 100%/);
  }
  assert.match(end('photon-pairs', 45), /Entangled 100%.*Mixture 50%/);

  assert.match(end('qubit', 60), /25%.*23 ones in 100 shots/);
  assert.match(end('qubit', 120), /75%/);
  assert.match(end('phase-gates', 90), /50%.*50%/);
  assert.match(end('phase-gates', 180), /0%.*100%/);
  assert.equal(end('phase-gates', 360), end('phase-gates', 0));
  for (const [input, middle] of ['00', '01', '11', '10'].entries()) {
    const pair = input.toString(2).padStart(2, '0');
    assert.ok(end('cnot', input).startsWith([pair, middle, pair].join(' → ')));
    const expected = pair[0] === pair[1] ? 0 : 1;
    assert.ok(end('deutsch', input).endsWith('output ' + expected));
  }
  assert.match(end('bell-circuit', 100), /100 shots.*00 × 56.*11 × 44/);
  assert.match(end('readout', 10), /10%.*2\.8%/);
  assert.match(end('readout', 20), /20%.*10\.4%/);
  assert.match(end('readout', 50), /50%.*50%/);
});
