import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { disposeAudio, getFlashcards, renderView, wireView } from '../views.mjs';

const load = async file => JSON.parse(await readFile(new URL('../' + file, import.meta.url)));
const catalog = await load('courses/index.json');
const courses = await Promise.all(catalog.map(entry => load(entry.file)));

function controls(view, course, options) {
  const elements = new Map();
  const querySelector = selector => {
    if (!elements.has(selector)) elements.set(selector, {
      classList: new Set(),
      scrollIntoView() {},
      addEventListener(type, handler) { this[type] = handler; },
    });
    const el = elements.get(selector);
    el.classList.remove = el.classList.delete;
    return el;
  };
  wireView(view, { querySelector }, course, options);
  return querySelector;
}

test('every card in every included deck can be mastered in the same session', () => {
  for (const course of courses) {
    const count = getFlashcards(course).length;
    const find = controls('flashcards', course);
    for (let i = 1; i <= count; i++) {
      find('#fc-mastered-btn').click();
      assert.equal(find('#fc-mastered-count').textContent, String(i), course.meta.title);
    }
  }
});

test('matching prompts can be marked independently and keep their own mastery after a shuffle', t => {
  const find = controls('flashcards', { enrichment: { nodes: [
    { label: 'Power', note: 'First answer' }, { label: 'Power', note: 'Second answer' },
  ] } });
  const mark = find('#fc-mastered-btn');
  mark.click();
  assert.equal(mark.classList.has('good'), false);
  mark.click();
  assert.equal(find('#fc-mastered-count').textContent, '2');
  find('#fc-again-btn').click();
  assert.equal(find('#fc-mastered-count').textContent, '1');
  t.mock.method(Math, 'random', () => 0); // Swap the two cards.
  find('#fc-shuffle').click();
  assert.equal(find('#fc-back').textContent, 'Second answer');
  assert.equal(mark.classList.has('good'), false);
  find('#fc-next').click();
  assert.equal(find('#fc-back').textContent, 'First answer');
  assert.equal(mark.classList.has('good'), true);
});

test('a check-in never shows an answer-bearing lesson heading on the front', () => {
  const course = { reading: { sections: [{
    heading: 'Pressure balances gravity',
    questions: [{ q: 'What balances gravity?', answer: 'Pressure', hint: 'Think about forces.' }],
  }] } };
  const html = renderView('flashcards', course);
  const front = html.slice(0, html.indexOf('class="fc-card-back"'));
  assert.match(front, /Lesson 1 · Check-in/);
  assert.doesNotMatch(front, /Pressure/);
  assert.match(html, /class="fc-card-back" aria-hidden="true"/);
});

test('a practice round keeps only marked cards and resumes the full deck after a tab change', t => {
  const course = { enrichment: { nodes: [
    { label: 'Power', note: 'First answer' }, { label: 'Skipped', note: 'Second answer' },
    { label: 'Power', note: 'Third answer' }, { label: 'Continue here', note: 'Fourth answer' },
  ] } };
  const options = { flashcardSession: {} };
  let find = controls('flashcards', course, options);
  find('#fc-again-btn').click();
  find('#fc-next').click();
  find('#fc-again-btn').click();
  find('#fc-review').click();
  assert.equal(find('#fc-total').textContent, '2');
  t.mock.method(Math, 'random', () => 0);
  find('#fc-shuffle').click();
  assert.equal(find('#fc-back').textContent, 'Third answer');
  find('#fc-mastered-btn').click();

  const html = renderView('flashcards', course, options);
  assert.match(html, /Practice round/);
  assert.match(html, /First answer/);
  find = controls('flashcards', course, options);
  assert.equal(find('#fc-idx').textContent, '2');
  find('#fc-again-btn').click();
  assert.match(find('#fc-recap').textContent, /1 for practice, 2 unrated/);
  find('#fc-review').click();
  assert.equal(find('#fc-total').textContent, '1');
  assert.equal(find('#fc-back').textContent, 'First answer');
  find('#fc-mastered-btn').click();
  assert.equal(find('#fc-review').hidden, true);
  assert.equal(find('#fc-unrated').hidden, false);
  find('#fc-full').click();
  assert.equal(find('#fc-front').textContent, 'Continue here');
  assert.equal(find('#fc-total').textContent, '4');
  find('#fc-mastered-btn').click();
  find('#fc-unrated').click();
  assert.equal(find('#fc-front').textContent, 'Skipped');
  find('#fc-mastered-btn').click();
  assert.equal(find('#fc-mastered-count').textContent, '4');
  assert.match(find('#fc-recap').textContent, /4 of 4 mastered/);
  assert.equal(find('#fc-mastered-btn').classList.has('good'), true);
  assert.equal(controls('flashcards', courses[0], options)('#fc-mastered-count').textContent, '0');
});

test('no included quiz gives full marks for always selecting the same position', () => {
  for (const course of courses) {
    const questions = course.quizzes.sections.flatMap(section => section.questions);
    assert.ok(new Set(questions.map(q => q.answer)).size > 1, course.meta.title);
  }
});

test('audio ignores stale speech callbacks on navigation, Stop and immediate replay', async t => {
  const spoken = [];
  let cancels = 0;
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  globalThis.speechSynthesis = {
    getVoices: () => [],
    speak(utterance) { spoken.push(utterance); },
    cancel() { cancels++; },
  };
  t.after(() => {
    disposeAudio();
    delete globalThis.speechSynthesis;
    delete globalThis.SpeechSynthesisUtterance;
  });
  const course = { enrichment: { turns: [{ line: 'First' }, { line: 'Second' }] } };
  const first = controls('audio', course);
  const playing = first('[data-audio="play"]').click();
  disposeAudio();
  assert.equal(cancels, 1);
  assert.equal(first('[data-turn="0"]').classList.has('active'), false);
  const current = controls('audio', course);
  const play = current('[data-audio="play"]');
  const interrupted = play.click();
  spoken[0].onend();
  await playing;
  assert.equal(spoken.length, 2);
  current('[data-audio="stop"]').click();
  assert.equal(cancels, 2);
  assert.equal(play.disabled, false);
  const replay = play.click();
  spoken[1].onerror();
  await interrupted;
  assert.equal(play.disabled, true);
  assert.equal(current('[data-turn="0"]').classList.has('active'), true);
  spoken[2].onend();
  await Promise.resolve();
  assert.deepEqual(spoken.map(u => u.text), ['First', 'First', 'First', 'Second']);
  spoken[3].onend();
  await replay;
  assert.equal(play.disabled, false);
  assert.equal(current('[data-turn="1"]').classList.has('active'), false);
});
