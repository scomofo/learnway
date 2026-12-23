import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { disposeAudio, getFlashcards, wireView } from '../views.mjs';

const load = async file => JSON.parse(await readFile(new URL('../' + file, import.meta.url)));
const catalog = await load('courses/index.json');
const courses = await Promise.all(catalog.map(entry => load(entry.file)));

function controls(view, course) {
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
  wireView(view, { querySelector }, course);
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
