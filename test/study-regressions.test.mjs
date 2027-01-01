import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import * as pipeline from '../pipeline.mjs';
import { createReadAlongs } from '../read-along.mjs';
import * as views from '../views.mjs';
import * as practice from '../practice.mjs';
import { quickGeneratedSample } from '../test-support/generated-sample.mjs';

const source = (await readFile(new URL('../app.mjs', import.meta.url), 'utf8')).replace(/^import .*;\r?\n/gm, '');
const fixture = JSON.parse(await readFile(new URL('../sample-course.json', import.meta.url)));
const index = JSON.parse(await readFile(new URL('../courses/index.json', import.meta.url)));
const shipped = await Promise.all(index.map(async entry => JSON.parse(await readFile(new URL('../' + entry.file, import.meta.url)))));

function harness(overrides = {}) {
  const values = new Map();
  const status = { textContent: '' };
  const note = { dataset: { secNote: fixture.reading.sections[0].id }, value: '', parentElement: { querySelector: () => status }, addEventListener(type, fn) { this[type] = fn; } };
  const app = { innerHTML: '', handlers: {}, addEventListener(type, fn) { this.handlers[type] = fn; }, querySelector() { return this.innerHTML.includes('id="view-root"') ? { querySelectorAll: selector => selector === '[data-sec-note]' ? [note] : [] } : null; } };
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const fetched = [];
  const downloads = [];
  const elements = {
    '#app': app, '#f-topic': { value: 'Filters' }, '#f-depth': { value: 'quick' },
    '#f-level': { value: 'intermediate' }, '#f-interests': { value: 'music' },
    '#gen-progress': { querySelector: () => ({}), querySelectorAll: () => [], scrollIntoView() {} },
  };
  const element = selector => elements[selector] ??= {};
  const context = vm.createContext({ ...pipeline, ...views, ...practice, createReadAlongs, ...overrides,
    document: {
      querySelector: element, addEventListener() {}, getElementById: id => element('#' + id),
      createElement: () => ({ click() { downloads.push(this.href); } }),
    },
    Blob, URL: { createObjectURL: blob => blob, revokeObjectURL() {} }, confirm: () => true,
    window: { scrollTo() {} }, localStorage: storage, fixture, index,
    fetch: async file => {
      fetched.push(file);
      const course = file === 'sample-course.json' ? fixture : shipped[index.findIndex(entry => entry.file === file)];
      return { json: async () => structuredClone(course) };
    },
    alert(message) { throw new Error(message); },
  });
  vm.runInContext(source, context);
  const run = expression => vm.runInContext(expression, context);
  run('state.bundled = index; wire(document.querySelector("#app"));');
  const click = (selector, dataset = {}) => app.handlers.click({
    target: { closest: s => s === selector ? { dataset } : null },
  });
  const action = action => click('[data-action]', { action });
  const nav = nav => click('[data-nav]', { nav });
  const importCourse = course => app.handlers.change({
    target: { id: 'import-file', files: [{ text: async () => JSON.stringify(course) }] },
  });
  return { run, values, status, note, app, storage, fetched, click, action, nav, importCourse, downloads, elements };
}

test('a 51st saved course leaves the oldest course available to reopen', async () => {
  const h = harness();
  h.run(`for (let i = 1; i <= 51; i++) {
    upsertCourse({ ...fixture, meta: { ...fixture.meta, topic: 'Course ' + i } });
  }`);
  assert.equal(JSON.parse(h.values.get('learnway:courses')).length, 51);
  const reopened = harness();
  reopened.values.set('learnway:courses', h.values.get('learnway:courses'));
  const buttons = [...reopened.run('viewLibrary()').matchAll(/data-open="([^"]+)"/g)];
  assert.equal(buttons.length, 51);
  await reopened.click('[data-open]', { open: buttons[50][1] });
  assert.equal(reopened.run('state.course.meta.topic'), 'Course 1');
});

test('filtered included-course button opens the course it displays', async () => {
  const h = harness();
  h.run('state.searchQuery = "Six Ways"');
  const html = h.run('viewLibrary()');
  const selected = html.match(/data-bundled="(\d+)"/)[1];
  await h.app.handlers.click({ target: { closest: selector => selector === '[data-bundled]' ? { dataset: { bundled: selected } } : null } });
  assert.equal(h.fetched[0], 'courses/hs-simple-machines.json');
  assert.match(h.app.innerHTML, /Simple Machines: Six Ways/);
});

test('level filter includes matching bundled courses and gives an honest empty state', () => {
  const h = harness();
  h.run('state.levelFilter = "highschool"');
  const html = h.run('viewLibrary()');
  assert.equal((html.match(/data-bundled=/g) || []).length, index.filter(entry => entry.level === 'highschool').length);
  assert.match(html, /Simple Machines/);
  h.run('state.searchQuery = "no-course-matches-this"');
  assert.match(h.run('viewLibrary()'), /No courses match your filter/);
  assert.doesNotMatch(h.run('viewLibrary()'), /Add your Gemini API key/);
});

test('a matching read-along keeps the library out of the empty state with saved courses', () => {
  const h = harness();
  h.values.set('learnway:courses', JSON.stringify([fixture]));
  h.run('state.searchQuery = "Nasrallah"; state.levelFilter = "advanced"');
  const html = h.run('viewLibrary()');
  assert.match(html, /data-book="time-of-white-horses"/);
  assert.doesNotMatch(html, /No courses match|data-book="three-farmers"|data-bundled=|data-open=/);
  h.run('state.searchQuery = "missing novel"');
  assert.match(h.run('viewLibrary()'), /No courses match your filter/);
});

test('library search tolerates legacy malformed metadata and retains saved course identity', () => {
  const h = harness();
  h.values.set('learnway:courses', JSON.stringify([null, { meta: { title: {}, topic: [], interests: 3 } }, fixture]));
  h.run('state.searchQuery = fixture.meta.title');
  const html = h.run('viewLibrary()');
  assert.equal(html.match(/data-open="([^"]+)"/)[1], h.run('courseKey(fixture)'));
  assert.equal(JSON.parse(h.values.get('learnway:courses')).length, 3);
});

test('quota failure preserves the completed Quick course for export and saving without any more API calls', async t => {
  const h = harness();
  const saved = JSON.stringify([fixture]);
  h.values.set('learnway:courses', saved);
  h.values.set('learnway:key', JSON.stringify('test-key'));
  const course = quickGeneratedSample(fixture);
  const diagrams = course.reading.sections.map(({ id }) => ({
    id, svg: '<svg><title>Filter response</title><path d="M10 10H40L80 70"/></svg>',
  }));
  const replies = [course.plan, course.reading, course.quizzes, course.slides, course.enrichment, { diagrams }];
  const api = t.mock.method(globalThis, 'fetch', async () => ({
    status: 200, ok: true,
    json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(replies.shift()) }] } }] }),
  }));
  const write = h.storage.setItem;
  h.storage.setItem = () => { throw new Error('Quota exceeded'); };
  await h.nav('wizard');
  await h.action('plan');
  await h.action('generate');
  assert.equal(api.mock.callCount(), 6);
  assert.equal(h.values.get('learnway:courses'), saved);
  assert.match(h.app.innerHTML, /couldn’t save/);
  assert.match(h.app.innerHTML, /Retry save/);
  assert.match(h.app.innerHTML, /Export JSON/);
  assert.doesNotMatch(h.app.innerHTML, /data-action="delete"/);
  await h.action('export');
  const exported = JSON.parse(await h.downloads[0].text());
  assert.deepEqual(pipeline.validateCourse(exported), []);
  assert.equal(exported.meta.topic, 'Filters');
  await h.action('retry-save');
  assert.match(h.elements['#course-err'].textContent, /Still couldn’t save/);
  await h.nav('library');
  const unsaved = h.app.innerHTML.match(/data-unsaved="([^"]+)"/)[1];
  await h.click('[data-unsaved]', { unsaved });
  h.storage.setItem = write;
  await h.action('retry-save');
  assert.doesNotMatch(h.app.innerHTML, /Retry save/);
  assert.match(h.app.innerHTML, /data-action="delete"/);
  await h.nav('library');
  assert.doesNotMatch(h.app.innerHTML, /data-unsaved/);
  const reloaded = harness();
  reloaded.values.set('learnway:courses', h.values.get('learnway:courses'));
  assert.deepEqual(JSON.parse(reloaded.values.get('learnway:courses')), [exported, fixture]);
  await reloaded.click('[data-open]', { open: unsaved });
  assert.equal(reloaded.run('state.course.meta.createdAt'), exported.meta.createdAt);
  assert.equal(api.mock.callCount(), 6);
});

test('the built-in sample cannot delete a saved revision with the same key', async () => {
  const h = harness();
  const edited = { ...fixture, meta: { ...fixture.meta, title: 'Personal revision' } };
  await h.importCourse(edited);
  await h.nav('library');
  await h.click('[data-sample]');
  assert.equal(h.run('state.course.meta.title'), fixture.meta.title);
  assert.doesNotMatch(h.app.innerHTML, /data-action="delete"/);
  await h.action('delete');
  assert.deepEqual(JSON.parse(h.values.get('learnway:courses')), [edited]);
});

test('a failed quiz write leaves a retryable draft and a stale tab cannot replace saved progress', async () => {
  const h = harness();
  await h.importCourse(fixture);
  const key = h.run('courseKey(fixture)');
  const progressKey = 'learnway:quiz:saved:' + key;
  const save = h.storage.setItem;
  h.storage.setItem = () => { throw new Error('quota'); };
  h.run('recordAnswer(study.quizAttempt, 0, 1, 0, new Date(2020, 0, 1)); study.onQuizChange()');
  assert.match(h.elements['#practice-status'].textContent, /only in this tab/);
  assert.ok(!h.values.has(progressKey));
  await h.nav('library');
  assert.match(h.app.innerHTML, /Review 1 missed question/);
  await h.click('[data-sample]');
  assert.equal(h.run('study.quizAttempt.answers.length'), 0);
  await h.click('[data-open]', { open: key });
  assert.equal(h.run('study.quizAttempt.answers[0]'), 1);
  h.storage.setItem = save;
  h.run('study.onQuizChange()');
  assert.equal(h.elements['#practice-status'].textContent, '');
  const otherTab = { ...JSON.parse(h.values.get(progressKey)), recall: true };
  h.values.set(progressKey, JSON.stringify(otherTab));
  h.run('study.onQuizChange()');
  assert.match(h.elements['#practice-status'].textContent, /another tab/);
  assert.deepEqual(JSON.parse(h.values.get(progressKey)), otherTab);
  await h.action('delete');
  assert.ok(!h.values.has(progressKey));
});

test('included content stays read-only while saved copies and old bundled exports can be deleted', async () => {
  const h = harness();
  await h.click('[data-details-bundled]', { detailsBundled: '0' });
  await h.action('open-details-course');
  assert.doesNotMatch(h.app.innerHTML, /data-action="delete"/);
  await h.action('export');
  const exported = JSON.parse(await h.downloads[0].text());
  assert.deepEqual(exported, shipped[0]);
  for (const imported of [exported, { ...exported, bundled: true }]) {
    await h.importCourse(imported);
    assert.deepEqual(JSON.parse(h.values.get('learnway:courses')), [exported]);
    const reloaded = harness();
    reloaded.values.set('learnway:courses', h.values.get('learnway:courses'));
    const detailsOpen = reloaded.run('viewLibrary()').match(/data-details-open="([^"]+)"/)[1];
    await reloaded.click('[data-details-open]', { detailsOpen });
    await reloaded.action('open-details-course');
    assert.match(reloaded.app.innerHTML, /data-action="delete"/);
    await reloaded.action('delete');
    assert.equal(reloaded.values.get('learnway:courses'), '[]');
  }
});

test('saved cards follow their key across tabs and refuse to delete a newer revision', async () => {
  const h = harness();
  h.values.set('learnway:courses', JSON.stringify([fixture]));
  await h.nav('library');
  const open = h.app.innerHTML.match(/data-open="([^"]+)"/)[1];
  const detailsOpen = h.app.innerHTML.match(/data-details-open="([^"]+)"/)[1];
  h.values.set('learnway:courses', JSON.stringify([shipped[0], fixture]));
  await h.click('[data-open]', { open });
  assert.equal(h.run('state.course.meta.title'), fixture.meta.title);
  await h.nav('library');
  await h.click('[data-details-open]', { detailsOpen });
  assert.equal(h.run('state.course.meta.title'), fixture.meta.title);
  await h.action('open-details-course');
  const changed = JSON.stringify([{ ...fixture, meta: { ...fixture.meta, title: 'Changed in another tab' } }]);
  h.values.set('learnway:courses', changed);
  await h.action('delete');
  assert.equal(h.values.get('learnway:courses'), changed);
  assert.match(h.app.innerHTML, /Changed in another tab/);
  h.values.set('learnway:courses', '[]');
  await h.click('[data-open]', { open });
  assert.equal(h.run('state.screen'), 'library');
  assert.doesNotMatch(h.app.innerHTML, /data-open=/);
  assert.match(h.elements['#library-err'].textContent, /no longer/);
});

test('unreadable saved library is never replaced by a new import', async () => {
  const h = harness();
  h.values.set('learnway:courses', '[{"meta":');
  await h.importCourse(fixture);
  assert.match(h.elements['#set-err'].textContent, /Import failed/);
  assert.equal(h.values.get('learnway:courses'), '[{"meta":');
});

test('only the latest wizard can publish a plan or an error, in either completion order', async () => {
  for (const first of ['Filters', 'Cells', 'Failed']) {
    const pending = {};
    const h = harness({ generatePlan: ({ topic }) => {
      const request = Promise.withResolvers();
      pending[topic] = request;
      return request.promise.then(() => ({ plan: { ...fixture.plan, title: topic } }));
    } });
    h.values.set('learnway:key', JSON.stringify('test-key'));
    await h.nav('wizard');
    const oldPlan = h.action('plan');
    await h.nav('wizard');
    h.elements['#f-topic'].value = 'Cells';
    const newPlan = h.action('plan');
    if (first === 'Filters') {
      pending.Filters.resolve();
      await oldPlan;
      assert.equal(h.run('state.draft'), null);
    }
    pending.Cells.resolve();
    await newPlan;
    if (first === 'Failed') pending.Filters.reject(new Error('Outdated plan failed'));
    else pending.Filters.resolve();
    await oldPlan;
    assert.match(h.app.innerHTML, /<h2>Cells<\/h2>/);
    assert.equal(h.elements['#wiz-err']?.textContent, undefined);
  }
});

test('editing a proposed course preserves the learning request without another API call', async () => {
  const h = harness();
  h.values.set('learnway:key', JSON.stringify('test-key'));
  h.run(`state.screen = "wizard"; state.draft = {
    topic: 'Plan "a" test', level: 'advanced', interests: 'fitness & travel', depth: 'deep', plan: fixture.plan
  }; render()`);
  await h.action('replan');
  assert.match(h.app.innerHTML, /value="Plan &quot;a&quot; test"/);
  assert.match(h.app.innerHTML, /value="fitness &amp; travel"/);
  assert.match(h.app.innerHTML, /value="advanced" selected/);
  assert.match(h.app.innerHTML, /value="deep" selected/);
  assert.doesNotMatch(h.app.innerHTML, /data-action="generate"/);
  assert.deepEqual(h.fetched, []);
});

test('failed note saves stay visible, survive view changes as drafts, and recover', () => {
  const h = harness();
  h.run('state.screen = "course"; state.course = fixture; render()');
  h.note.value = 'Original note'; h.note.input();
  const saved = h.values.get('learnway:notes');
  const write = h.storage.setItem;
  h.storage.setItem = () => { throw new Error('Quota exceeded'); };
  h.note.value = 'Unsaved edited note';
  assert.doesNotThrow(() => h.note.input());
  assert.match(h.status.textContent, /Not saved/);
  assert.equal(h.values.get('learnway:notes'), saved);
  h.run('state.screen = "library"; render(); state.screen = "course"; render()');
  assert.match(h.app.innerHTML, /Unsaved edited note/);
  assert.match(h.app.innerHTML, /Not saved/);
  h.storage.setItem = write;
  h.note.input();
  assert.match(h.status.textContent, /Saved in this browser/);
  assert.match(h.values.get('learnway:notes'), /Unsaved edited note/);
  h.run('render()');
  assert.doesNotMatch(h.app.innerHTML, /Not saved/);
});

test('notes tolerate malformed storage, remain isolated by course, and allow deletion', () => {
  const h = harness();
  h.values.set('learnway:notes', 'null');
  h.run('saveCourseNote("one", "s1", "First"); saveCourseNote("two", "s1", "Second")');
  assert.equal(h.run('getCourseNotes("one").s1'), 'First');
  assert.equal(h.run('getCourseNotes("two").s1'), 'Second');
  h.run('saveCourseNote("one", "s1", "   ")');
  assert.equal(h.run('getCourseNotes("one").s1'), undefined);
  assert.equal(h.run('getCourseNotes("two").s1'), 'Second');
});

test('fenced diagrams preserve whitespace and escape HTML in reading and slides', () => {
  const diagram = 'Input    Output\n  A        B\n\n\t<script>**literal**</script>';
  const cue = 'Before\n```text onclick="bad"\n' + diagram + '\n```\nAfter';
  const course = structuredClone(fixture);
  course.reading.sections[0].visual = cue; course.slides.sections[0].visual = cue;
  for (const view of ['reading', 'slides']) {
    const html = views.renderView(view, course);
    assert.ok(html.includes('<code>' + views.esc(diagram) + '</code>'));
    assert.match(html, /<figcaption/);
    assert.doesNotMatch(html, /<script>|onclick="bad"/);
  }
  assert.match(views.md('- One\n~~~text\r\n  A\r\n~~~\n## Heading'), /<\/ul><pre.*<code>  A<\/code><\/pre><h4>Heading<\/h4>/);
  assert.ok(views.md('````\n```\n~~~\n````').includes('<code>```\n~~~</code>'));
  assert.ok(views.md('```\n<open>').includes('<code>&lt;open&gt;</code>'));
});

test('course validation and mind maps work without recent convenience APIs', t => {
  for (const [object, key] of [[Array.prototype, 'toReversed'], [Object, 'hasOwn']]) {
    const original = Object.getOwnPropertyDescriptor(object, key);
    Object.defineProperty(object, key, { value: undefined, configurable: true });
    t.after(() => original ? Object.defineProperty(object, key, original) : delete object[key]);
  }
  assert.deepEqual(pipeline.validateCourse(fixture), []);
  const before = JSON.stringify(fixture);
  assert.match(views.renderMindmap(fixture), /class="mnode"/);
  assert.equal(JSON.stringify(fixture), before);
});

test('further-reading extension fields cannot inject executable links or markup', () => {
  const html = views.renderSources({ sources: [
    { title: '<img onerror=alert(1)>', url: 'https://example.org/?q="&x=1' },
    { title: 'Bad', url: 'javascript:alert(1)' }, { title: 'Bad', url: 'data:text/html,test' },
    { title: 'Bad', url: '//example.org' }, { title: 'Bad', url: 'https://user:pass@example.org' },
    null, {}, { title: {}, url: 'https://example.org' },
  ] });
  assert.equal((html.match(/<a /g) || []).length, 1);
  assert.match(html, /&lt;img/); assert.match(html, /%22&amp;x=1/);
  assert.doesNotMatch(html, /<img|>Bad</);
  for (const course of [{}, { sources: {} }, { sources: [null] }]) assert.equal(views.renderSources(course), '');
});
