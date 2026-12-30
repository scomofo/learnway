import test from 'node:test';
import assert from 'node:assert/strict';
import { disposeAudio, renderAudio, renderSlides, wireView } from '../views.mjs';

test('slide links follow the matching reading id, including index zero', () => {
  const sections = ['b', 'a', 'unknown'].map(id => ({ id, title: id, bullets: [id], notes: id }));
  const html = renderSlides({ slides: { sections }, reading: { sections: [{ id: 'a' }, { id: 'b' }] } });
  const links = [...html.matchAll(/data-view="reading" data-lesson="(\d+)"/g)];
  assert.deepEqual(links.map(match => match[1]), ['1', '0']);
});

test('leaving recall restores the original open branches', () => {
  const toggle = new EventTarget();
  const answers = [true, false, true].map(open => ({ open }));
  wireView('mindmap', {
    querySelector: () => toggle, querySelectorAll: () => answers, classList: { toggle() {} },
  }, {});
  toggle.checked = true;
  toggle.dispatchEvent(new Event('change'));
  assert.deepEqual(answers.map(d => d.open), [false, false, false]);
  answers[1].open = true;
  toggle.checked = false;
  toggle.dispatchEvent(new Event('change'));
  assert.deepEqual(answers.map(d => d.open), [true, false, true]);
});

test('audio waits for a hidden reply, and Stop releases a pending reveal without speaking', async t => {
  const spoken = [];
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  globalThis.speechSynthesis = { getVoices: () => [], speak: u => spoken.push(u), cancel() {} };
  t.after(() => {
    disposeAudio();
    delete globalThis.speechSynthesis;
    delete globalThis.SpeechSynthesisUtterance;
  });
  const course = { enrichment: { audioTitle: 'A check', turns: [
    { speaker: 'student', line: 'Does the pitch change?' },
    { speaker: 'teacher', line: 'It stays the same.' },
  ] } };
  assert.match(renderAudio(course), /data-reply="1" open/);
  const play = { addEventListener(type, fn) { this[type] = fn; } };
  const stop = { ...play };
  const summary = { textContent: 'Teacher’s reply', focus() {} };
  const reply = Object.assign(new EventTarget(), { open: false, querySelector: () => summary });
  const elements = {
    '[data-recall]': Object.assign(new EventTarget(), { checked: true }),
    '[data-audio="play"]': play,
    '[data-audio="stop"]': stop,
    '[data-reply="1"]': reply,
  };
  wireView('audio', { querySelector: key => elements[key] }, course);
  const first = play.click();
  spoken[0].onend();
  await Promise.resolve();
  assert.equal(spoken.length, 1);
  assert.equal(play.textContent, 'Paused');
  stop.click();
  await first;
  const second = play.click();
  spoken[1].onend();
  await Promise.resolve();
  assert.equal(spoken.length, 2);
  reply.open = true;
  reply.dispatchEvent(new Event('toggle'));
  await Promise.resolve();
  assert.deepEqual(spoken.map(u => u.text), ['Does the pitch change?', 'Does the pitch change?', 'It stays the same.']);
  spoken[2].onend();
  await second;
});
