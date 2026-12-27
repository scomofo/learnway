import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateCourse, sanitizeDiagram } from '../pipeline.mjs';
import { courseToMarkdown, getFlashcards, renderView } from '../views.mjs';

const additions = ['soil-water-management', 'hydraulic-systems', 'feedback-control', 'sensors-electronics', 'remote-sensing-fields', 'digital-audio-production', 'spacecraft-systems', 'everyday-thermodynamics', 'experiments-statistics', 'computer-networks'];
const names = ['precision-agriculture-rtk', 'music-theory-songwriting', 'hybrid-electric-vehicles', 'life-death-stars', 'black-holes', 'ai-agents-workflows', 'intro-quantum-physics', 'intro-quantum-computing', ...additions];
const catalog = JSON.parse(await readFile(new URL('../courses/index.json', import.meta.url)));
const courses = new Map(await Promise.all(names.map(async name => [name, JSON.parse(await readFile(new URL(`../courses/${name}.json`, import.meta.url)))])));

for (const [name, course] of courses) {
  test(`${name}: catalog entry opens a complete course in every study representation and export`, () => {
    const entries = catalog.filter(entry => entry.file === `courses/${name}.json`);
    assert.equal(entries.length, 1, 'exactly one discoverable catalog entry');
    for (const key of ['title', 'topic', 'level']) assert.equal(entries[0][key], course.meta[key]);
    assert.deepEqual(validateCourse(course), []);
    assert.equal(course.plan.sections.length, 6);
    const guide = courseToMarkdown(course);
    for (const section of course.reading.sections) {
      assert.equal(section.questions.length, 2, 'two answerable reading check-ins');
      assert.equal(sanitizeDiagram(section.diagram), section.diagram, 'complete figure survives the actual render boundary');
      assert.ok(guide.includes(section.diagram), 'export retains the figure');
      assert.ok(guide.includes(section.body), 'export retains the explanation and exercise');
      assert.ok(section.visual.length > 0, 'a caption explains what the drawing means');
    }
    for (const section of course.quizzes.sections) {
      assert.equal(section.questions.length, 3);
      for (const q of section.questions) {
        assert.equal(new Set(q.choices).size, 4, 'distinct distractors');
        assert.ok(guide.includes(q.explain), 'export includes feedback, not just answer indices');
      }
    }
    for (const view of ['reading', 'quiz', 'slides', 'audio', 'mindmap', 'flashcards']) {
      const rendered = renderView(view, course);
      assert.ok(rendered.length > 100, `${view} has usable content`);
      assert.doesNotMatch(rendered, /undefined|\[object Object\]/, `${view} has no unbound content`);
    }
    const visualCards = getFlashcards(course).filter(card => card.category === 'Visual');
    assert.equal(visualCards.length, 6);
    for (const card of visualCards) assert.match(card.backHtml, /<svg/);
    assert.ok(course.sources.length >= 3);
    for (const source of course.sources) {
      assert.equal(new URL(source.url).protocol, 'https:');
      assert.ok(guide.includes(source.url));
    }
  });
}

function answerContaining(name, fragment) {
  const q = courses.get(name).quizzes.sections.flatMap(s => s.questions).find(q => q.q.includes(fragment));
  assert.ok(q, `missing worked-example question: ${fragment}`);
  return q.choices[q.answer];
}

test('worked answers retain the physical units and independently calculated quantities', () => {
  const distance = (9 / 3.6) * 0.4;
  assert.equal(answerContaining('precision-agriculture-rtk', 'At 9 km/h'), `${distance.toFixed(1)} m`);
  assert.equal(answerContaining('precision-agriculture-rtk', '12 m active width'), `${12 * distance} m²`);
  const kineticKWh = 0.5 * 1800 * (50 / 3.6) ** 2 / 3_600_000;
  assert.equal(answerContaining('hybrid-electric-vehicles', 'kinetic energy of a 1,800'), `${kineticKWh.toFixed(3)} kWh`);
  assert.equal(answerContaining('hybrid-electric-vehicles', '20 kW average load runs'), `${20 * 30 / 60} kWh`);
  assert.equal(answerContaining('life-death-stars', 'twice the fuel and ten times'), String(2 / 10));
  assert.equal(answerContaining('black-holes', 'left a 10-solar-mass black hole'), `${10 * 2.95} km`);
  assert.equal(answerContaining('black-holes', 'doubles the period at the same semimajor axis'), `About ${(1000 ** 3 / 32 ** 2 / 1e6).toFixed(2)} million solar masses`);
  assert.equal(answerContaining('ai-agents-workflows', 'Twenty requests yield'), `${(16 - 2) / 20 * 100}%`);
});

test('the quantum course pairs each lesson with an experiment and gives consistent quiz answers', () => {
  const name = 'intro-quantum-physics';
  const course = courses.get(name);
  assert.deepEqual(course.reading.sections.map(s => s.simulation),
    ['photoelectric', 'slits', 'which-path', 'wave-packet', 'hydrogen', 'photon-pairs']);
  assert.equal(answerContaining(name, '3.40 eV photon'), (3.4 - 2.1).toFixed(2) + ' eV');
  assert.equal(answerContaining(name, '0.10 mm apart'), (0.0005 * 2000 / 0.1) + ' mm');
  assert.equal(answerContaining(name, '180 counts'), String((180 - 20) / (180 + 20)));
  assert.equal(answerContaining(name, 'σx = 4 nm'), String(1 / (2 * 4)));
  const energy = 13.6 * (1 / 4 - 1 / 36);
  assert.equal(answerContaining(name, 'n = 6 directly'), Math.round(1240 / energy) + ' nm');
  assert.equal(answerContaining(name, '600 pairs'), 'About ' + (600 / 2));
  const cards = getFlashcards(course);
  for (const node of course.enrichment.nodes) {
    assert.ok(cards.some(c => c.front === node.label && c.back === node.note));
  }
});

test('quantum computing gives the correct probabilities, gate order and voting cost', () => {
  const name = 'intro-quantum-computing';
  const course = courses.get(name);
  assert.deepEqual(course.reading.sections.map(s => s.simulation),
    ['qubit', 'phase-gates', 'cnot', 'bell-circuit', 'deutsch', 'readout']);
  assert.equal(answerContaining(name, 'amplitude of 0.6'), (100 * .6 ** 2) + '%');
  assert.equal(answerContaining(name, '400 fresh shots'), String(400 * .75));
  assert.equal(answerContaining(name, 'apply H twice'), 'Always 0');
  assert.equal(answerContaining(name, '10 just after one CNOT'), '11');
  assert.equal(answerContaining(name, 'reverse the order'), '00 and 10');
  assert.equal(answerContaining(name, 'result 0. Which tables'), '00 and 11');
  const p = .1;
  assert.equal(answerContaining(name, '500 groups'), String(Math.round(500 * (3 * p ** 2 * (1-p) + p ** 3))));
  assert.match(renderView('reading', course), /data-lab="3"/);
  assert.doesNotMatch(renderView('slides', course), /data-lab=/);
});

test('the original eight-bar melody counts every note and rest into complete 4/4 bars', () => {
  const body = courses.get('music-theory-songwriting').reading.sections.find(s => s.id === 'song-capstone').body;
  const bars = [...body.matchAll(/^- Bar (\d): (.+)\.$/gm)];
  assert.equal(bars.length, 8);
  const values = { quarter: 1, half: 2, 'dotted half': 3 };
  for (const [i, bar] of bars.entries()) {
    assert.equal(Number(bar[1]), i + 1);
    const durations = [...bar[2].matchAll(/(?:[A-G][#b]?\d\s+)?(dotted half|quarter|half)(?: rest)?/g)];
    assert.ok(durations.length);
    assert.equal(durations.reduce((sum, duration) => sum + values[duration[1]], 0), 4, `bar ${bar[1]} includes its rests`);
  }
});

test('new course calculations retain independently computed results and units', () => {
  const checks = [
    ['soil-water-management', 'uniform 500 mm', `${((0.28 - 0.10) * 500).toFixed(0)} mm`],
    ['soil-water-management', 'one hectare', `${0.010 * 10_000} m³`],
    ['hydraulic-systems', 'At 5 MPa', `${(5e6 * 20e-4).toLocaleString('en-US')} N`],
    ['hydraulic-systems', 'At 6 L/min', `${(6 * 0.001 / 60) / 0.002} m/s`],
    ['feedback-control', 'gain 4 percentage', `${4 * 3}%`],
    ['feedback-control', '0.05 s interval', `${1 / 0.05} Hz`],
    ['sensors-electronics', '8-bit converter', `${4.096 / (2 ** 8) * 1000} mV`],
    ['remote-sensing-fields', 'zone B’s NDVI', ((0.45 - 0.25) / (0.45 + 0.25)).toFixed(3)],
    ['digital-audio-production', '24-bit mono', `${(48_000 * 60 * 3).toLocaleString('en-US')} bytes`],
    ['digital-audio-production', 'four specified mono', `${(4 * 48_000 * 60 * 3).toLocaleString('en-US')} bytes`],
    ['spacecraft-systems', 'eclipse energy margin', `${24 - 30 * 35 / 60} Wh`],
    ['spacecraft-systems', '48,000,000 bits', `${48_000_000 / 8 / 1e6} MB`],
    ['everyday-thermodynamics', 'COP 3', `${12 / 3} kWh`],
    ['experiments-statistics', 'mean of the four paired', `${(3 + 2 + 4 + 1) / 4} units`],
    ['computer-networks', 'serialize 12,000 bits', `${(12_000 / 100e6 * 1000).toFixed(2)} ms`],
  ];
  for (const [name, fragment, expected] of checks) assert.equal(answerContaining(name, fragment), expected, `${name}: ${fragment}`);
});

test('each new capstone includes a task, worked result and acceptance criteria', () => {
  for (const name of [...additions, 'black-holes']) {
    const course = courses.get(name);
    const capstone = course.reading.sections.at(-1);
    assert.match(capstone.heading, /^Capstone:/);
    for (const marker of ['**Your task:**', '**Worked solution:**', '**Check your work:**']) {
      assert.ok(capstone.body.includes(marker), `${name} retains ${marker}`);
    }
    assert.equal(new Set(course.quizzes.sections.flatMap(s => s.questions.map(q => q.q))).size, 18, `${name} has no duplicated scored prompts`);
  }
});
