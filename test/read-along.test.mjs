import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createReadAlongs } from '../read-along.mjs';
import { esc } from '../views.mjs';

function library() {
  const saved = new Map();
  const room = createReadAlongs(saved);
  return { ...room, saved, farmers: room.books[0], horses: room.books[1] };
}

test('novel searches find both read-alongs, including under a course level filter', () => {
  const { shelf, farmers, horses } = library();
  const matches = (query, level) => [...shelf(query, level).matchAll(/data-book="([^"]+)"/g)].map(m => m[1]);
  for (const query of ['novels', 'read-alongs', 'read alongs', 'readalongs', 'Novel read along courses', 'novel read‑alongs']) {
    assert.deepEqual(matches(query), [farmers.id, horses.id], query);
    assert.deepEqual(matches(query, 'advanced'), [farmers.id, horses.id], query);
  }
  assert.deepEqual(matches('Powers novel', 'beginner'), [farmers.id]);
  assert.deepEqual(matches(`${farmers.title} by ${farmers.author}`), [farmers.id]);
  assert.deepEqual(matches('Nasrallah, Ibrahim'), [horses.id]);
  assert.deepEqual(matches('White Horses read-along', 'highschool'), [horses.id]);
  assert.deepEqual(matches('---'), []);
  assert.deepEqual(matches('quantum computing', 'beginner'), []);
});

test('both read-alongs are searchable and have complete independent stops and local art', async () => {
  const { shelf, books } = library();
  assert.equal(books.length, 2);
  assert.match(shelf('powers'), /three-farmers/);
  assert.doesNotMatch(shelf('powers'), /time-of-white-horses/);
  assert.match(shelf('nasrallah'), /time-of-white-horses/);
  assert.equal(shelf('thermodynamics'), '');
  assert.equal(shelf('', 'advanced'), '');
  for (const b of books) {
    const art = await readFile(new URL('../courses/art/' + b.id + '.svg', import.meta.url), 'utf8');
    assert.match(art, /viewBox="0 0 1200 500"/);
    assert.doesNotMatch(art, /<script|onload=|href="https?:/i);
    assert.ok(b.stops.length >= 8);
    assert.equal(new Set(b.stops.map(s => s.range)).size, b.stops.length);
    assert.ok(b.sources.length > 0 && b.sources.every(s => s.title && s.url.startsWith('https://')));
    for (const s of b.stops) {
      for (const key of ['range', 'read', 'watch', 'focus', 'essay', 'ask', 'q', 'why']) assert.ok(s[key]?.trim(), key);
      assert.equal(new Set(s.options).size, 3);
      assert.ok(Number.isInteger(s.answer) && s.options[s.answer]);
    }
  }
});

test('a reading prompt or journal never includes the current discussion or later lessons', () => {
  const { books, saved, reader, journal } = library();
  for (const book of books) {
    const key = 'learnway:read-along:' + book.id;
    for (const [idx, stop] of book.stops.entries()) {
      saved.set(key, 2 * idx);
      const html = reader(book);
      assert.ok(html.includes(esc(stop.read)) && html.includes(esc(stop.watch)));
      assert.ok(!html.includes(esc(stop.q)) && !html.includes(esc(stop.ask)));
      assert.doesNotMatch(html, /data-pick|Sources and further reading/);
      assert.ok(!journal(book).includes(stop.ask));
      saved.set(key, 2 * idx + 1);
      const after = reader(book);
      assert.ok(after.includes(esc(stop.ask)) && after.includes(esc(stop.q)));
      assert.equal(after.includes('Sources and further reading'), idx === book.stops.length - 1);
      for (const future of book.stops.slice(idx + 1)) {
        assert.ok(!html.includes(esc(future.watch)) && !after.includes(esc(future.ask)));
        assert.ok(!journal(book).includes(future.watch));
      }
    }
  }
});

test('first impressions, reflections and recall stay tied to the book and stop', () => {
  const { books, saved, reader, journal } = library();
  for (const book of books) {
    const [first, second] = book.stops;
    const key = 'learnway:read-along:' + book.id;
    const impression = `<em>${book.id}</em> & evidence`;
    const reflection = `My second thought about ${book.id}`;
    saved.set(key + ':note:0', impression);
    saved.set(key + ':note:1', reflection);
    saved.set(key + ':note:3', 'later insight');
    assert.doesNotMatch(reader(book), /data-commentary|data-recall|My second thought|later insight/);
    saved.set(key, 1);
    const discussion = reader(book);
    assert.ok(discussion.includes(esc(impression)) && discussion.indexOf(esc(impression)) < discussion.indexOf('data-commentary'));
    assert.match(discussion, /<details data-commentary>/);
    assert.ok(discussion.includes(esc(first.essay.split('\n\n')[0])));
    assert.ok(discussion.includes(reflection));
    assert.doesNotMatch(discussion, /data-recall|later insight|<em>/);
    saved.set(key, 2);
    const reading = reader(book);
    assert.match(reading, /data-recall/);
    assert.ok(reading.includes(esc(first.q)) && reading.includes(esc(first.why)));
    assert.ok(reading.includes(esc(impression)) && reading.includes(reflection));
    assert.ok(!reading.includes(esc(second.why)));
    assert.doesNotMatch(reading, /later insight|data-pick|<em>/);
    assert.ok(journal(book).includes('My reading notes\n' + impression));
    assert.ok(journal(book).includes('My reflections\n' + reflection));
    assert.doesNotMatch(journal(book, 0), /My reflections|later insight/);
  }
});

test('the Powers restart opens on the chapter boundary and the two journals remain private to their books', () => {
  const { saved, reader, journal, farmers, horses } = library();
  const index = farmers.stops.findIndex(s => /Great Personalities of the First War Era/.test(s.range));
  assert.ok(index > 0);
  const key = 'learnway:read-along:three-farmers';
  const p = index * 2;
  saved.set(key, p);
  saved.set(key + ':note:' + p, '<b>an early note</b>');
  saved.set(key + ':note:' + (p + 1), 'private later reflection');
  assert.match(reader(farmers), /Where we left off/);
  assert.match(reader(farmers), /&lt;b&gt;an early note/);
  assert.doesNotMatch(reader(farmers), /private later reflection/);
  assert.doesNotMatch(journal(farmers), /private later reflection/);
  assert.doesNotMatch(journal(horses), /an early note/);
  assert.match(reader(horses), /Stop 1 of/);
  for (const corrupt of [-1, 3.5, '7', {}, 999]) {
    saved.set(key, corrupt);
    assert.match(reader(farmers), /Stop 1 of/);
  }
});
