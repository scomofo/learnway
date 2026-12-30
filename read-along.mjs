// A book has two screens per stop. Even positions show the reading assignment,
// odd positions discuss it. Only the current screen is put into the document.
import { guideThrough, guideNav, guidePanels, wireGuide } from './reading-guide.mjs';
import { wordbook, wordForm, wireWords } from './wordbook.mjs';
import { esc } from './views.mjs';
import { farmers } from './courses/three-farmers.mjs';
import { horses } from './courses/time-of-white-horses.mjs';

const books = [farmers, horses];
const key = book => 'learnway:read-along:' + book.id;
const art = book => `<img src="courses/art/${book.id}.svg" width="1200" height="500" alt="${esc(book.alt)}">`;
const paragraphs = text => text.split('\n\n').map(p => `<p>${esc(p)}</p>`).join('');
const valid = (book, position) => Number.isInteger(position) && position >= 0 && position < 2 * book.stops.length;

function discussion(stop, firstReading) {
  return `<h2>${esc(stop.focus)}</h2>
    <section class="book-prompt"><h3>For discussion</h3><p>${esc(stop.ask)}</p></section>
    <div class="book-comparison">
      ${firstReading ? `<h3>My reading notes</h3><p class="book-observation">${esc(firstReading)}</p>` : ''}
      <details data-commentary><summary>Compare with the guide</summary>
        ${paragraphs(stop.essay)}
      </details>
    </div>`;
}

function quickQuestion(stop) {
  return `<details class="book-check"><summary>Try a quick question</summary>
      <p class="quiz-prompt">${esc(stop.q)}</p>
      ${stop.options.map((option, i) => `<button class="choice" data-pick="${i}">${esc(option)}</button>`).join('')}
      <div role="status" data-result></div>
    </details>`;
}

function assignment(stop) {
  return `<h2>${esc(stop.range)}</h2>
    <p>${esc(stop.read)}</p>
    ${stop.recap ? `<details class="book-check"><summary>Where we left off</summary>${paragraphs(stop.recap)}</details>` : ''}
    <section class="book-prompt"><h3>As you read</h3><p>${esc(stop.watch)}</p></section>`;
}

function furtherReading(book, bothDone) {
  return `${bothDone ? `<section class="book-prompt"><h3>Between the two books</h3>
    <p>Put Sander’s photograph beside one story passed from voice to voice in Hadiya. Who gets to name the people in each? Choose a detail you’d lose if you exchanged the photograph for a story or the story for a photograph.</p></section>` : ''}
    <details class="book-check"><summary>Sources and further reading</summary>
      <ul>${book.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></li>`).join('')}</ul>
    </details>`;
}

export function createReadAlongs(store) {
  // Keep failed writes usable while navigating, including in private windows.
  const drafts = new Map();
  const get = k => drafts.has(k) ? drafts.get(k) : store.get(k, null);
  function save(k, value) {
    try { store.set(k, value); drafts.delete(k); }
    catch { drafts.set(k, value); }
  }
  const position = book => {
    const p = get(key(book));
    return valid(book, p) ? p : 0;
  };
  const note = (book, pos) => {
    const text = get(key(book) + ':note:' + pos);
    return typeof text === 'string' ? text : '';
  };
  const unsaved = book => [...drafts.keys()].some(k => k === key(book) || k.startsWith(key(book) + ':'));
  const warning = 'Changes are only in this tab. Download your journal before closing or reloading.';

  function shelf(query = '', level = '') {
    // A level on its own filters out the ungraded guides. A text search
    // can still find them at any level, regardless of spacing or hyphens.
    const terms = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    if (!terms.length && (level || query.trim())) return '';
    const shown = books.filter(b => {
      const text = `${b.title} by ${b.author} ${b.edition} readalongs novels books courses reading guides literature fiction`.toLowerCase();
      return terms.every(term => text.includes(term));
    });
    if (!shown.length) return '';
    return `<section class="book-shelf"><h2>Novel read-alongs</h2>
      <p class="muted">Bring your own copy of the book.</p>
      <div class="book-grid">${shown.map(b => {
        const p = position(b);
        const idx = Math.floor(p / 2);
        const started = p > 0 || note(b, 0);
        const finished = p === b.stops.length * 2 - 1;
        return `<button class="book-card" data-book="${b.id}">
          ${art(b)}
          <strong>${esc(b.title)}</strong><span>${esc(b.author)}</span>
          <span class="book-open">${finished ? 'Revisit' : started ? 'Continue' : 'Start reading'} <span aria-hidden="true">→</span>
            <small>${started ? `Stop ${idx + 1} of ${b.stops.length}` : `${b.stops.length} stops`}</small></span>
        </button>`;
      }).join('')}</div></section>`;
  }

  // Revisit an earlier question without the choices or a change of bookmark.
  function recall(book, index) {
    const stop = book.stops[index];
    const reading = note(book, 2 * index);
    const reflection = note(book, 2 * index + 1);
    return `<p>${esc(stop.q)}</p>
      <details><summary>Check my answer</summary>
        <strong>${esc(stop.options[stop.answer])}</strong>
        <p>${esc(stop.why)}</p>
      </details>
      ${reading || reflection ? `<details><summary>My earlier notes</summary>
        ${reading ? `<h4>Reading</h4><p class="book-observation">${esc(reading)}</p>` : ''}
        ${reflection ? `<h4>Discussion</h4><p>${esc(stop.ask)}</p><p class="book-observation">${esc(reflection)}</p>` : ''}
        <p>Which detail would you add now?</p>
      </details>` : ''}`;
  }

  function reader(book) {
    const p = position(book);
    const idx = Math.floor(p / 2);
    const after = p % 2 === 1;
    const stop = book.stops[idx];
    const last = p === book.stops.length * 2 - 1;
    const savedNote = note(book, p);
    const earlier = book.stops.slice(0, idx).map((s, i) => {
      const annotated = note(book, 2 * i) || note(book, 2 * i + 1);
      return `<option value="${i}" ${i === idx - 1 ? 'selected' : ''}>${esc(s.range)}${annotated ? ' · With notes' : ''}</option>`;
    });
    return `<main class="wrap book-reader" data-reader="${book.id}" data-position="${p}">
      <div class="book-row">
        <button class="btn ghost small" data-nav="library">← Library</button>
        <button class="btn ghost small" data-journal>Download my journal</button>
      </div>
      <div class="book-heading">
        ${art(book)}
        <div><div class="sec-kicker">Read-along</div><h1>${esc(book.title)}</h1><span>${esc(book.author)}</span></div>
      </div>
      <div class="book-steps" aria-hidden="true">${book.stops.map((_, i) => `<i class="${i < idx || i === idx && after ? 'done' : i === idx ? 'now' : ''}"></i>`).join('')}</div>
      <div class="book-row">
        <strong>Stop ${idx + 1} of ${book.stops.length} · ${after ? 'Discussion' : 'Before you read'}</strong>
        <button class="btn ghost small" data-move aria-expanded="false" aria-controls="change-place">Set my place</button>
      </div>
      <div class="book-select" id="change-place" hidden>
        <label for="reading-range">Which section are you about to read?</label>
        <select id="reading-range">${book.stops.map((s, i) => `<option value="${i}" ${idx === i ? 'selected' : ''}>${esc(s.range)}</option>`).join('')}</select>
        <button class="btn small" data-set>Start here</button>
        <small>Your notes will still be here. You can open the discussion when you’ve finished reading.</small>
      </div>
      <div class="err" role="alert" data-warning ${unsaved(book) ? '' : 'hidden'}>${warning}</div>
      ${guideNav()}
      <div id="guide-reading">
      <article class="book-page">
        ${after ? `<div class="sec-kicker">${esc(stop.range)}</div>${discussion(stop, note(book, p - 1))}` : assignment(stop)}
        <div class="book-notes">
          <label for="book-note">${after ? 'My reflections' : 'My reading notes'}</label>
          <p id="book-note-hint">${after ? 'What would you defend or rethink? Point to a moment in the text.' :
            'After reading, recall one detail with the book closed. Find it on the page. What does it suggest?'}</p>
          <textarea rows="3" id="book-note" aria-describedby="book-note-hint" placeholder="${after ? 'The detail that matters most to me is…' : 'I noticed… It makes me think…'}">${esc(savedNote)}</textarea>
          <small class="muted" data-saved role="status">${unsaved(book) ? warning : savedNote ? 'Saved in this browser.' : 'This browser remembers your place and your notes.'}</small>
        </div>
        ${after ? quickQuestion(stop) : ''}
        ${last ? furtherReading(book, books.every(b => position(b) === b.stops.length * 2 - 1)) : ''}
        <div class="book-actions">
          ${after ? `<button class="btn ghost" data-step="-1">Back to prompt</button>` : ''}
          ${last ? '<button class="btn primary" data-nav="library">Finish &amp; return to library</button>' :
            `<button class="btn primary" data-step="1">${after ? 'Next reading' : 'I’ve read this section'} →</button>`}
        </div>
      </article>
      ${idx ? `<details class="book-recall"><summary>Recall an earlier reading</summary>
        <label for="recall-range">Try a question from memory</label>
        <select id="recall-range">${earlier.join('')}</select>
        <div data-recall aria-live="polite">${recall(book, idx - 1)}</div>
      </details>` : ''}
      <p class="muted small">${esc(book.edition)}</p>
      </div>
      ${guidePanels(book, guideThrough(book, p), wordForm())}
    </main>`;
  }

  function journal(book, p = position(book)) {
    const lines = [book.title, book.author, 'My reading journal'];
    for (let i = 0; i <= p; i++) {
      const stop = book.stops[Math.floor(i / 2)];
      if (i % 2 === 0) lines.push('', stop.range, stop.read, stop.watch);
      else lines.push('', stop.focus, stop.ask);
      if (note(book, i)) lines.push('', i % 2 ? 'My reflections' : 'My reading notes', note(book, i));
    }
    const words = wordbook(key(book), p, get, save).list();
    if (words.length) {
      lines.push('', 'My words');
      for (const word of words) lines.push('', word.term + ' · Stop ' + (Math.floor(word.position / 2) + 1), word.meaning);
    }
    return lines.join('\n');
  }

  function wire(root, book, render) {
    const p = Number(root.dataset.position);
    const stop = book.stops[Math.floor(p / 2)];
    const find = selector => root.querySelector(selector);
    function go(next) {
      if (!valid(book, next)) return;
      save(key(book), next);
      render();
    }
    function updateStatus() {
      find('[data-warning]').hidden = !unsaved(book);
      find('[data-saved]').textContent = unsaved(book) ? warning : 'Saved in this browser.';
      return !unsaved(book);
    }
    const guide = guideThrough(book, p);
    wireGuide(root, guide);
    wireWords(find('#guide-words'), guide, wordbook(key(book), p, get, save), updateStatus);
    find('#book-note').addEventListener('input', e => {
      save(key(book) + ':note:' + p, e.target.value);
      updateStatus();
    });
    const earlier = find('#recall-range');
    if (earlier) earlier.onchange = () => {
      const index = earlier.selectedIndex;
      if (index >= 0 && index < Math.floor(p / 2)) find('[data-recall]').innerHTML = recall(book, index);
    };
    find('[data-move]').onclick = e => {
      const box = find('#change-place');
      box.hidden = !box.hidden;
      e.currentTarget.setAttribute('aria-expanded', String(!box.hidden));
      if (!box.hidden) find('#reading-range').focus();
    };
    find('[data-set]').onclick = () => go(2 * Number(find('#reading-range').value));
    for (const button of root.querySelectorAll('[data-step]')) {
      button.onclick = () => go(p + Number(button.dataset.step));
    }
    for (const choice of root.querySelectorAll('[data-pick]')) {
      choice.onclick = () => {
        for (const button of root.querySelectorAll('[data-pick]')) {
          button.classList.toggle('right', Number(button.dataset.pick) === stop.answer);
          button.classList.toggle('wrong', button === choice && Number(button.dataset.pick) !== stop.answer);
        }
        const correct = stop.options[stop.answer].replace(/[.]$/, '');
        const feedback = Number(choice.dataset.pick) === stop.answer ? 'Yes.' : 'Take another look at “' + correct + '.”';
        find('[data-result]').textContent = feedback + ' ' + stop.why;
      };
    }
    find('[data-journal]').onclick = () => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([journal(book, p)], { type: 'text/plain;charset=utf-8' }));
      link.download = book.id + '-journal.txt';
      link.click();
      URL.revokeObjectURL(link.href);
    };
    const heading = find('h1');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  return { books, shelf, reader, wire, journal };
}
