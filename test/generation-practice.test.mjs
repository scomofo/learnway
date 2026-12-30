import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { generateCourse, validateCourse } from '../pipeline.mjs';
import { quickGeneratedSample } from '../test-support/generated-sample.mjs';

const fixture = quickGeneratedSample(JSON.parse(await readFile(new URL('../sample-course.json', import.meta.url))));
const { plan, reading, quizzes, slides, enrichment } = fixture;
const draft = { ...fixture.meta, plan };
const creds = { apiKey: 'test-key', model: 'test-model' };
const application = {
  prompt: 'A filter whistles with its input muted. You want a lower note without losing the whistle. Which control would you try first, and how would you check it?',
  hint: 'Think about which control sets the frequency of the peak.',
  example: 'Lower the cutoff while holding resonance fixed. A self-oscillating filter follows the cutoff, so the peak should move to a lower frequency. Reducing resonance could silence the whistle.',
};
const diagrams = { diagrams: plan.sections.map(({ id }) => ({
  id, svg: '<svg><title>Filter response</title><path d="M10 20H40L60 80"/></svg>',
})) };

function mockGeneration(t, ...attempts) {
  const replies = [reading, quizzes, slides, ...attempts, diagrams];
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    requests.push(JSON.parse(init.body));
    const text = JSON.stringify(replies.shift());
    return { status: 200, ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
  });
  return requests;
}

test('the application builds on the approved puzzle and can avoid cases already used for practice', async t => {
  const requests = mockGeneration(t, { ...enrichment, application });
  const course = await generateCourse(draft, creds);
  assert.equal(requests.length, 5);
  assert.deepEqual(course.enrichment.application, application);
  const schema = requests[3].generationConfig.responseSchema;
  assert.ok(!schema.required.includes('application'));
  assert.deepEqual(schema.properties.application.required, ['prompt', 'hint', 'example']);

  const prompts = requests.map(r => r.contents[0].parts[0].text);
  for (const prompt of prompts.slice(0, 4)) assert.ok(prompt.includes(JSON.stringify(plan.hook)));
  for (const { questions } of quizzes.sections) {
    for (const { q, choices } of questions) {
      assert.ok(prompts[3].includes(JSON.stringify(q)));
      assert.ok(!prompts[3].includes(JSON.stringify(choices)));
    }
  }
  for (const { questions } of reading.sections) {
    for (const { q, hint } of questions) {
      assert.ok(prompts[3].includes(JSON.stringify(q)));
      assert.ok(prompts[4].includes(hint), 'illustrator sees the same first step as the learner');
    }
  }
});

test('older courses can omit the application, but a supplied exercise must be usable', () => {
  const course = structuredClone(fixture);
  delete course.enrichment.application;
  assert.deepEqual(validateCourse(course), []);
  for (const field of ['prompt', 'hint', 'example']) {
    for (const bad of [undefined, '  ', 42]) {
      const exercise = { ...application, [field]: bad };
      if (bad === undefined) delete exercise[field];
      course.enrichment.application = exercise;
      assert.ok(validateCourse(course).some(p => p.includes('enrichment.application.' + field)));
    }
  }
});

test('an incomplete application retries only the study aids using the original quiz cases', async t => {
  const requests = mockGeneration(t,
    { ...enrichment, application: { ...application, hint: ' ' } },
    { ...enrichment, application },
  );
  const course = await generateCourse(draft, creds);
  assert.equal(requests.length, 6);
  const retry = requests[4].contents[0].parts[0].text;
  assert.ok(retry.startsWith(requests[3].contents[0].parts[0].text));
  assert.match(retry, /enrichment\.application\.hint: must not be blank/);
  assert.deepEqual(course.enrichment.application, application);
});
