import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createReadAlongs } from '../read-along.mjs';
import { guideThrough } from '../reading-guide.mjs';
import { wordbook } from '../wordbook.mjs';
import { esc } from '../views.mjs';

for (const book of createReadAlongs(new Map()).books) {
  test(book.title + ' unlocks people, events and language only through the selected stop', async () => {
    const art = await readFile(new URL('../courses/art/' + book.id + '-history.svg', import.meta.url), 'utf8');
    assert.match(art, /viewBox="0 0 1500 300"/);
    assert.doesNotMatch(art, /<script|onload=|href="https?:/i);
    const storage = new Map();
    const room = createReadAlongs(storage);
    const key = 'learnway:read-along:' + book.id;
    const initial = guideThrough(book, 0);
    assert.equal(initial.people.size + initial.links.length + initial.history.length + initial.words.length, 0);
    const seen = new Map();
    const pairs = new Set();
    const terms = new Set();
    for (const [i, stop] of book.stops.entries()) {
      const before = guideThrough(book, i * 2);
      assert.deepEqual(before.people, seen);
      assert.equal(before.links.length, pairs.size);
      assert.equal(before.words.length, terms.size);
      assert.equal(before.history.length, i);
      storage.set(key, i * 2);
      const page = room.reader(book);
      for (const future of book.stops.slice(i)) {
        assert.ok(!page.includes(esc(future.history[0].text)));
        for (const person of future.people) assert.ok(!page.includes(esc(person.role)));
      }
      for (const person of stop.people) {
        assert.ok(person.name && person.role && /^[a-z-]+$/.test(person.id));
        if (seen.has(person.id)) assert.equal(person.name, seen.get(person.id).name);
        seen.set(person.id, person);
      }
      for (const { from, to, label } of stop.links) {
        assert.ok(label && from !== to && seen.has(from) && seen.has(to));
        const pair = [from, to].sort().join('|');
        assert.ok(!pairs.has(pair), pair);
        pairs.add(pair);
      }
      assert.equal(stop.history.length, 1);
      const event = stop.history[0];
      assert.ok(event.title && event.date && event.text && event.source && Number.isInteger(event.year));
      assert.equal(new URL(event.url).protocol, 'https:');
      assert.equal(stop.words.length, 2);
      for (const {term, meaning} of stop.words) {
        assert.ok(term && meaning && !terms.has(term));
        terms.add(term);
      }
      const after = guideThrough(book, i * 2 + 1);
      assert.deepEqual(after.people, seen);
      assert.deepEqual(after, guideThrough(book, i * 2 + 2));
      assert.equal(after.links.length, pairs.size);
      assert.deepEqual(new Set(after.links.flatMap(edge => [edge.from, edge.to])), new Set(seen.keys()));
      assert.deepEqual(new Set(after.words.map(word => word.term)), terms);
      assert.equal(after.history.length, i + 1);
      assert.ok(after.history.every((e, j, all) => j === 0 || e.year >= all[j - 1].year));
    }
  });
}

test('before chapter 13, the two Peters are distinct and the next historical subject is hidden', () => {
  const [book] = createReadAlongs(new Map()).books;
  const p = 2 * book.stops.findIndex(s => /Great Personalities/.test(s.range));
  const before = guideThrough(book, p);
  assert.notEqual(before.people.get('peter').name, before.people.get('mays').name);
  assert.equal(before.people.has('bernhardt'), false);
  assert.ok(!JSON.stringify(before.history).includes('Bernhardt'));
  assert.ok(guideThrough(book, p + 1).people.has('bernhardt'));
});

test('edits, removals and the journal respect both the book and the exact bookmark', () => {
  const storage = new Map();
  const { books: [farmers, horses], journal } = createReadAlongs(storage);
  const key = 'learnway:read-along:' + farmers.id;
  const words = p => wordbook(key, p, storage.get.bind(storage), storage.set.bind(storage));
  storage.set(key + ':words:0', [false, {}, null, { term: 7, meaning: 'bad' }]);
  assert.deepEqual(words(0).list(), []);
  words(0).set('  Fata Morgana ', 'A mirage');
  words(1).set('FATA  MORGANA', 'A later idea');
  words(1).set('Plate', 'Photographic surface');
  assert.equal(words(0).list().length, 1);
  assert.equal(words(1).list().length, 2);
  assert.match(journal(farmers, 0), /A mirage/);
  assert.doesNotMatch(journal(farmers, 0), /later idea|Photographic surface/);
  assert.match(journal(farmers, 1), /later idea/);
  assert.doesNotMatch(journal(horses, 19), /later idea|Photographic surface/);
  words(2).set('Plate', '');
  assert.doesNotMatch(journal(farmers, 2), /Photographic surface/);
  assert.match(journal(farmers, 1), /Photographic surface/);
  words(0).set('New note', 'Recorded while revisiting');
  assert.equal(words(2).list().length, 2);
  assert.match(journal(farmers, 2), /later idea/);
});
