import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { courseToMarkdown, renderView } from '../views.mjs';
import { validateCourse } from '../pipeline.mjs';

const load = async file => JSON.parse(await readFile(new URL('../' + file, import.meta.url)));
const catalog = await load('courses/index.json');
const sample = await load('sample-course.json');

test('each included course has a fresh challenge and an answer key after all the practice', async () => {
  const prompts = new Set();
  for (const { file } of catalog) {
    const course = await load(file);
    assert.deepEqual(validateCourse(course), [], file);
    const { prompt, hint, example } = course.enrichment.application;
    const checks = course.reading.sections.flatMap(s => s.questions);
    const questions = course.quizzes.sections.flatMap(s => s.questions);
    assert.ok(![...checks, ...questions].some(q => q.q === prompt), file);
    assert.ok(!prompts.has(prompt), file);
    prompts.add(prompt);
    const [practice, key] = courseToMarkdown(course).split('## Answer key');
    for (const q of [...checks, ...questions]) assert.ok(practice.includes(q.q), file);
    assert.ok(practice.includes(prompt) && practice.includes(hint), file);
    assert.ok(!practice.includes(example) && key.includes(example), file);
    for (const q of checks) assert.ok(key.includes(q.answer), file);
    for (const q of questions) {
      assert.ok(key.includes('ABCD'[q.answer] + '. ' + q.choices[q.answer]), file);
      assert.ok(key.includes(q.explain), file);
    }
    const reading = renderView('reading', course);
    assert.equal((reading.match(/data-response=/g) || []).length, checks.length + 1);
    assert.equal((reading.match(/data-practice-section=/g) || []).length, course.reading.sections.length);
  }
});

test('written responses stay separate from imported content and exports', () => {
  const course = structuredClone(sample);
  const text = '</textarea><img src=x> & test';
  course.enrichment.application = { prompt: 'Try <this>', hint: 'Compare <A>', example: 'Use <B>' };
  const html = renderView('reading', course, { responses: { read: () => ({ text, unsaved: true }) } });
  assert.doesNotMatch(html, /<img src=x>|<this>|<A>|<B>/);
  assert.match(html, /&lt;\/textarea&gt;&lt;img src=x&gt; &amp; test/);
  assert.match(html, /Only in this tab/);
  assert.ok(!courseToMarkdown(course).includes(text));
  assert.doesNotMatch(renderView('reading', sample), /course-application/);
});

test('a retry retains original numbering, hides cues and leaves the first score intact', () => {
  const answers = [0, 0, 0];
  const attempt = { answers, retry: { indices: [1, 2], answers: [], firstCorrect: 1, firstCount: 3 } };
  attempt.retry.answers[2] = 1;
  const html = renderView('quiz', sample, { quizAttempt: attempt });
  assert.match(html, /1 of 2 answered/);
  assert.match(html, /First try · 1 of 3/);
  assert.doesNotMatch(html, /quiz-question-0|Four rungs make a ladder/);
  assert.match(html, /quiz-question-1/);
  assert.match(html, /quiz-question-2/);
  assert.equal((html.match(/Show choices/g) || []).length, 1);
  assert.deepEqual(answers, [0, 0, 0]);
});
