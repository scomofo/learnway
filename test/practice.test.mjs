import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { disposeAudio, getFlashcards, renderView, wireView } from '../views.mjs';
import { cardProgress, dueQuestions, markRevealed, practiceRound, recallScore, recordAnswer, restoreCards, restoreQuiz } from '../practice.mjs';

const load = async file => JSON.parse(await readFile(new URL('../' + file, import.meta.url)));
const catalog = await load('courses/index.json');
const courses = await Promise.all(catalog.map(entry => load(entry.file)));

test('daily review follows local dates, keeps first answers, and drops edited questions', () => {
  const course = structuredClone(courses[0]);
  const questions = course.quizzes.sections[0].questions;
  const quiz = restoreQuiz(course);
  const today = new Date(2025, 11, 31, 23, 59);
  const tomorrow = new Date(2026, 0, 1, 0, 1);
  for (const index of [0, 1]) {
    const correct = questions[index].answer;
    recordAnswer(quiz, index, (correct + 1) % 4, correct, today);
  }
  quiz.retry = practiceRound(questions, quiz, [0, 1]);
  recordAnswer(quiz, 0, questions[0].answer, questions[0].answer, today);
  assert.deepEqual(dueQuestions(quiz, today), []);
  assert.deepEqual(dueQuestions(quiz, tomorrow), [0, 1]);
  const saved = JSON.parse(JSON.stringify(quiz));
  questions[1].q += ' (revised)';
  questions.reverse();
  const restored = restoreQuiz(course, saved);
  const index = questions.length - 1;
  assert.deepEqual(dueQuestions(restored, tomorrow), [index]);
  assert.deepEqual(restored.retry.indices, [index]);
  assert.equal(restored.retry.answers[index], questions[index].answer);
  assert.equal(restored.answers[index], saved.answers[0]);
  recordAnswer(restored, index, questions[index].answer, questions[index].answer, tomorrow);
  assert.deepEqual(dueQuestions(restored, tomorrow), []);
});

test('seven-day recall counts the first choice once and excludes late or previously revealed answers', () => {
  const start = new Date(2026, 2, 7, 23);
  const next = new Date(2026, 2, 8, 12);
  const week = new Date(2026, 2, 14, 7);
  const late = new Date(2026, 2, 15, 12);
  const attempt = { answers: [] };
  for (let i = 0; i < 4; i++) recordAnswer(attempt, i, 1, 0, start);
  attempt.retry = { answers: [] };
  for (let i = 0; i < 4; i++) recordAnswer(attempt, i, 0, 0, next);
  assert.deepEqual(dueQuestions(attempt, week), [0, 1, 2, 3]);
  attempt.retry = { answers: [0] };
  assert.ok(markRevealed(attempt, week));
  assert.deepEqual(dueQuestions(attempt, week), [1, 2, 3]);
  recordAnswer(attempt, 1, 0, 0, week);
  recordAnswer(attempt, 2, 1, 0, week);
  recordAnswer(attempt, 2, 0, 0, week);
  recordAnswer(attempt, 3, 0, 0, late);
  assert.deepEqual(recallScore(attempt, late), { correct: 1, tested: 2, due: 4 });
  assert.deepEqual(dueQuestions(attempt, late), [2]);
});

test('card references restore only current content, excluding edited or foreign markup', () => {
  const cards = [{ front: 'Same', back: 'One' }, { front: 'Same', back: 'Two' }];
  const session = restoreCards(cards);
  session.mastered.add(cards[0]);
  session.practice.add(cards[1]);
  session.deck.index = 1;
  session.round = { cards: [cards[1]], index: 0 };
  const saved = cardProgress(session);
  saved.deck.order.push({ backHtml: '<script>foreign content</script>' });
  const updated = [{ front: 'Same', back: 'Changed' }, { ...cards[1] }];
  const restored = restoreCards(updated, saved);
  assert.equal(restored.mastered.size, 0);
  assert.equal(restored.practice.has(updated[1]), true);
  assert.equal(restored.round.cards[0], updated[1]);
  assert.equal(restored.deck.cards[restored.deck.index], updated[1]);
  assert.deepEqual(restored.deck.cards, [updated[1], updated[0]]);
});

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
