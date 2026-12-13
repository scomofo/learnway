import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getFlashcards, courseToMarkdown, renderView } from '../views.mjs';

const fixture = JSON.parse(await readFile(new URL('../sample-course.json', import.meta.url)));

test('getFlashcards extracts questions, mnemonics, and mind map nodes', () => {
  const cards = getFlashcards(fixture);
  assert.ok(cards.length > 0, 'Flashcards should be generated');
  const categories = new Set(cards.map(c => c.category));
  assert.ok(categories.has('Mnemonic'), 'Should contain Mnemonic card');
  assert.ok(categories.has('Concept'), 'Should contain Concept card');

  const sampleCard = cards[0];
  assert.ok(typeof sampleCard.front === 'string');
  assert.ok(typeof sampleCard.back === 'string');
});

test('courseToMarkdown generates clean Markdown summary', () => {
  const md = courseToMarkdown(fixture);
  assert.ok(md.includes(`# ${fixture.meta.title}`));
  assert.ok(md.includes('## Course Content'));
  assert.ok(md.includes('## Practice Quizzes'));
  assert.ok(md.includes('## Lecture Slides'));
  assert.ok(md.includes('## Audio Dialogue'));
});

test('renderView renders reading view with notes map', () => {
  const notesMap = { s1: 'Remember to revise transistor equations' };
  const html = renderView('reading', fixture, { notesMap });
  assert.ok(html.includes('My Study Notes'));
  assert.ok(html.includes('Remember to revise transistor equations'));
});

test('an older two-choice quiz restores a later answer and escapes imported answer text', () => {
  const course = structuredClone(fixture);
  const question = course.quizzes.sections[1].questions[0];
  question.choices = ['<low>', 'high & rising'];
  question.answer = 1;
  const answers = [];
  answers[course.quizzes.sections[0].questions.length] = 0;
  const quiz = renderView('quiz', course, { quizAttempt: { answers } });
  assert.match(quiz, /0 correct/);
  assert.match(quiz, /1 of 3 answered/);
  assert.match(quiz, /Your answer<\/dt><dd>&lt;low&gt;<\/dd>/);
  assert.match(quiz, /Correct answer<\/dt><dd>high &amp; rising<\/dd>/);
  assert.match(quiz, /data-review-section="1"/);
  assert.equal((quiz.match(/class="quiz-verdict"/g) || []).length, 1);
});
