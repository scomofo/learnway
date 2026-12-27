import test from 'node:test';
import assert from 'node:assert/strict';
import { wireDiagrams, disposeDiagrams } from '../diagram-player.mjs';

test('closing zoom can hide and show a figure in a single observer callback', t => {
  let notify, frame;
  const browser = {
    document: new EventTarget(),
    matchMedia: () => new EventTarget(),
    IntersectionObserver: class {
      constructor(callback) { notify = callback; }
      observe() {}
      disconnect() {}
    },
    requestAnimationFrame(callback) { frame = callback; return 1; },
    cancelAnimationFrame() { frame = undefined; }
  };
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  Object.assign(globalThis, browser);
  t.after(() => {
    disposeDiagrams();
    for (const key of Object.keys(browser)) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else delete globalThis[key];
    }
  });

  const control = () => Object.assign(new EventTarget(), { setAttribute() {}, style: { setProperty() {} } });
  const play = control(), seek = control();
  const elements = {
    '.diagram-art': { getAnimations: () => [], querySelectorAll: () => [], querySelector: () => null },
    '[data-diagram-play]': play, '[data-diagram-seek]': seek, '[data-diagram-elapsed]': {},
    '[data-loop]': { checked: true }, '[data-rate]': { value: '2' }
  };
  const figure = Object.assign(new EventTarget(), {
    dataset: {}, isConnected: true, querySelector: selector => elements[selector] ?? null
  });
  wireDiagrams({ querySelectorAll: () => [figure] });
  const hidden = { target: figure, isIntersecting: false, intersectionRatio: 0 };
  const visible = { target: figure, isIntersecting: true, intersectionRatio: 1 };
  notify([hidden, visible]);
  seek.value = '99';
  seek.dispatchEvent(new Event('input'));
  play.dispatchEvent(new Event('click'));
  assert.equal(typeof frame, 'function', 'A visible figure must schedule playback');
  frame(100);
  frame(200);
  assert.ok(Number(figure.dataset.progress) < 10, 'The loop must advance past 99%');
  notify([visible, hidden]);
  assert.equal(frame, undefined, 'A hidden figure must stop scheduling frames');
});
