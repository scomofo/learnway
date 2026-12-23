import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { generateCourse, generateDiagrams } from '../pipeline.mjs';
import { quickGeneratedSample, withGeneratedAssessments } from '../test-support/generated-sample.mjs';

const sample = JSON.parse(await readFile(new URL('../sample-course.json', import.meta.url)));
const fixture = withGeneratedAssessments(sample);
const creds = { apiKey: 'test-key', model: 'test-model' };
const draft = { ...fixture.meta, plan: fixture.plan };
const svg = label => `<svg viewBox="0 0 800 400"><circle cx="40" cy="80" r="15"/><text x="40" y="40">${label}</text></svg>`;

function mockResponses(t, parts) {
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    assert.ok(parts.length, 'unexpected extra generation call');
    const text = JSON.stringify(parts.shift());
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
  });
  return fetch.mock;
}

test('reordered lessons, quizzes, slides and diagrams retain their section identities', async t => {
  const reversed = part => ({ sections: [...part.sections].reverse() });
  const diagrams = fixture.plan.sections.map(s => ({ id: s.id, svg: svg(s.id) })).reverse();
  const calls = mockResponses(t, [
    reversed(fixture.reading), reversed(fixture.quizzes), reversed(fixture.slides),
    fixture.enrichment, { diagrams },
  ]);
  const course = await generateCourse(draft, creds);
  assert.equal(calls.callCount(), 5);
  assert.deepEqual(course.quizzes, fixture.quizzes);
  assert.deepEqual(course.slides, fixture.slides);
  course.reading.sections.forEach(({ diagram, ...section }, i) => {
    assert.deepEqual(section, fixture.reading.sections[i]);
    assert.equal(diagram, svg(section.id));
  });
});

test('shifted reading IDs get corrected before quizzes and diagrams use the lessons', async t => {
  const quick = quickGeneratedSample(sample);
  const shifted = { sections: quick.reading.sections.map((s, i) => ({ ...s, id: 's' + i })) };
  const diagrams = quick.plan.sections.map(s => ({ id: s.id, svg: svg(s.heading) }));
  const calls = mockResponses(t, [
    shifted, quick.reading, quick.quizzes, quick.slides, quick.enrichment, { diagrams },
  ]);
  const course = await generateCourse({ ...quick.meta, plan: quick.plan }, creds);
  assert.equal(calls.callCount(), 6);
  const retry = JSON.parse(calls.calls[1].arguments[1].body).contents[0].parts[0].text;
  assert.match(retry, /heading "Four rungs make a ladder" belongs to approved section "s1"/);
  assert.match(retry, /return exactly these section ids, in this order: s1, s2, s3/);
  for (const { id, heading } of quick.plan.sections) {
    const lesson = course.reading.sections.find(s => s.id === id);
    assert.equal(lesson.heading, heading);
    assert.equal(lesson.diagram, svg(heading));
  }
});

test('two heading conflicts stop generation even when recovered IDs match', async t => {
  const swapped = { sections: fixture.reading.sections.map((s, i) => ({
    ...s, id: 'new-' + i,
  })).reverse() };
  const calls = mockResponses(t, [swapped, swapped]);
  await assert.rejects(generateCourse(draft, creds), error =>
    error.code === 'validation' && /belongs to approved section/.test(error.message));
  assert.equal(calls.callCount(), 2);
});

test('a repeated plan heading cannot decide which section owns a lesson', async t => {
  const plan = structuredClone(fixture.plan);
  plan.sections[1].heading = plan.sections[0].heading;
  const diagrams = plan.sections.map(s => ({ id: s.id, svg: svg(s.id) }));
  const calls = mockResponses(t, [fixture.reading, fixture.quizzes, fixture.slides, fixture.enrichment, { diagrams }]);
  await generateCourse({ ...draft, plan }, creds);
  assert.equal(calls.callCount(), 5);
});

for (const [issue, malformed] of [
  ['null section', null],
  ['blank id', { ...fixture.reading.sections[1], id: ' ' }],
  ['duplicate id', { ...fixture.reading.sections[1], id: fixture.reading.sections[0].id }],
]) {
  test(`reading with ${issue} gets a validation retry`, async t => {
    const reading = { sections: [fixture.reading.sections[0], malformed] };
    const calls = mockResponses(t, [reading, reading]);
    await assert.rejects(generateCourse(draft, creds), { code: 'validation' });
    assert.equal(calls.callCount(), 2);
  });
}

test('a single renamed diagram is matched by elimination after a reorder', async t => {
  const sections = [{ id: 'first' }, { id: 'second' }];
  const diagrams = [{ id: 'new-slug', svg: svg('second') }, { id: 'first', svg: svg('first') }];
  const calls = mockResponses(t, [{ diagrams }]);
  const byId = await generateDiagrams({ ...creds, sections });
  assert.equal(calls.callCount(), 1);
  assert.deepEqual([...byId], sections.map(s => [s.id, svg(s.id)]));
});

test('a mixed response with multiple unknown diagram ids is retried before attaching', async t => {
  const sections = [{ id: 'one' }, { id: 'two' }, { id: 'three' }];
  const diagrams = sections.map(s => ({ id: s.id, svg: svg(s.id) }));
  const ambiguous = [diagrams[2], { ...diagrams[0], id: 'new-a' }, { ...diagrams[1], id: 'new-b' }];
  const calls = mockResponses(t, [{ diagrams: ambiguous }, { diagrams }]);
  const byId = await generateDiagrams({ ...creds, sections });
  assert.equal(calls.callCount(), 2);
  assert.deepEqual([...byId], sections.map(s => [s.id, svg(s.id)]));
});

test('invalid ids in a standalone diagram request fail before using an API call', async t => {
  const calls = mockResponses(t, []);
  for (const sections of [[null], [{ id: ' ' }], [{ id: 'one' }, { id: 'one' }]]) {
    await assert.rejects(generateDiagrams({ ...creds, sections }), { code: 'validation' });
  }
  assert.equal(calls.callCount(), 0);
});
