import { esc } from './views.mjs';

const normalize = value => value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

// A new definition belongs to the page where it was written. Rewinding must
// never expose a later annotation, even for a word the reader already knows.
export function wordbook(key, position, get, save) {
  const storageKey = i => key + ':words:' + i;
  function at(i) {
    const entries = get(storageKey(i));
    return Array.isArray(entries) ? entries.filter(entry => typeof entry?.term === 'string' &&
      entry.term.trim() && typeof entry.meaning === 'string') : [];
  }

  function list() {
    const words = new Map();
    for (let i = 0; i <= position; i++) {
      for (const { term, meaning } of at(i)) {
        const id = normalize(term);
        if (meaning) words.set(id, { term, meaning, position: i });
        else words.delete(id);
      }
    }
    return [...words.values()].sort((a, b) => a.term.localeCompare(b.term));
  }

  function set(term, meaning) {
    if (!term.trim()) return;
    const entries = at(position).filter(word => normalize(word.term) !== normalize(term));
    // An empty definition removes the word from this point on.
    entries.push({ term: term.trim(), meaning: meaning.trim() });
    save(storageKey(position), entries);
  }

  return { list, set };
}

export function wordForm() {
  return `<form class="word-form">
      <label>Word or phrase<input required name="term" maxlength="100" autocomplete="off" placeholder="A word from your reading"></label>
      <label>Meaning or note<input required name="meaning" maxlength="600" autocomplete="off" placeholder="What it means here"></label>
      <button type="submit" class="btn primary">Add word</button>
      <button type="button" data-cancel class="btn ghost" hidden>Cancel</button>
    </form>
    <div class="word-status" role="status"></div>
    <div data-word-list></div>`;
}

function entry(word, index, suggested) {
  return `<li>
    <div><strong>${esc(word.term)}</strong><small>Stop ${(suggested ? word.index : Math.floor(word.position / 2)) + 1}</small>
    <p>${esc(word.meaning)}</p></div>
    <div>${suggested ? `<button class="btn small" data-keep="${index}" aria-label="Save ${esc(word.term)}">+ Save</button>` :
      `<button class="btn small ghost" data-edit="${index}" aria-label="Edit ${esc(word.term)}">Edit</button>
      <button class="btn small ghost" data-remove="${index}" aria-label="Remove ${esc(word.term)}">Remove</button>`}</div>
    </li>`;
}

export function wireWords(root, guide, collection, onSave) {
  const form = root.querySelector('form');
  const { term, meaning } = form.elements;
  const list = root.querySelector('[data-word-list]');
  const status = root.querySelector('.word-status');
  const submit = form.querySelector('[type="submit"]');
  const cancel = form.querySelector('[data-cancel]');
  function clearForm() {
    form.reset();
    term.readOnly = false;
    cancel.hidden = true;
    updateLabel();
  }
  cancel.onclick = clearForm;
  let saved, suggestions;
  let card = 0;
  let removed;

  function paint() {
    saved = collection.list();
    const known = new Set(saved.map(word => normalize(word.term)));
    suggestions = guide.words.filter(word => !known.has(normalize(word.term))).reverse();
    list.innerHTML = `<div class="book-row"><h3>Saved words (${saved.length})</h3>
      ${saved.length ? '<button data-review class="btn small">Review cards</button>' : ''}</div>
      <div data-practice hidden></div>
      <div data-definitions>
      ${saved.length ? `<ul class="word-list">${saved.map((word, i) => entry(word, i, false)).join('')}</ul>` :
        '<p class="muted">Jot down a word you’d like to remember. It’ll go in your journal for this book.</p>'}
      <h3>From your reading</h3>
      ${suggestions.length ? `<ul class="word-list">${suggestions.map((word, i) => entry(word, i, true)).join('')}</ul>` :
        `<p class="muted">${guide.words.length ? 'You’ve saved all the words here so far.' : 'You’ll find a few words here after your first reading.'}</p>`}
      </div>`;
    updateLabel();
  }

  function updateLabel() {
    submit.textContent = saved.some(w => normalize(w.term) === normalize(term.value)) ? 'Update word' : 'Add word';
  }

  function change(word, deleting = false) {
    collection.set(word.term, deleting ? '' : word.meaning);
    removed = deleting ? word : null;
    paint();
    const stored = onSave();
    status.innerHTML = `${deleting ? 'Removed' : 'Added'} “${esc(word.term)}”. ${stored ? '' : 'This browser couldn’t save the change. Download your journal before closing this tab.'}
      ${deleting ? '<button class="btn small" data-undo>Undo</button>' : ''}`;
  }

  function showCard() {
    const word = saved[card];
    const panel = list.querySelector('[data-practice]');
    panel.hidden = false;
    panel.innerHTML = `<div class="sec-kicker">Card ${card + 1} of ${saved.length}</div>
      <h3>${esc(word.term)}</h3>
      <p hidden>${esc(word.meaning)}</p>
      <button class="btn small" data-reveal aria-expanded="false">Show meaning</button>
      ${saved.length > 1 ? '<button class="btn small ghost" data-next-word>Next card →</button>' : ''}`;
    panel.querySelector('[data-reveal]').focus({ preventScroll: true });
  }

  term.oninput = updateLabel;
  form.onsubmit = e => {
    e.preventDefault();
    if (!term.value.trim() || !meaning.value.trim()) {
      status.textContent = 'Enter both a word and its meaning.';
      return;
    }
    const word = { term: term.value.trim(), meaning: meaning.value.trim() };
    clearForm();
    change(word);
    term.focus();
  };
  root.onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    const data = button.dataset;
    if ('keep' in data) change(suggestions[data.keep]);
    if ('edit' in data) {
      const word = saved[data.edit];
      term.readOnly = true;
      cancel.hidden = false;
      term.value = word.term;
      meaning.value = word.meaning;
      updateLabel();
      meaning.focus();
      meaning.select();
    }
    if ('remove' in data) change(saved[data.remove], true);
    if ('undo' in data && removed) change(removed);
    if ('review' in data) {
      const panel = list.querySelector('[data-practice]');
      if (panel.hidden) { card = 0; showCard(); }
      else panel.hidden = true;
      list.querySelector('[data-definitions]').hidden = !panel.hidden;
      button.textContent = panel.hidden ? 'Review cards' : 'Close review';
    }
    if ('reveal' in data) {
      const definition = list.querySelector('[data-practice] p');
      definition.hidden = !definition.hidden;
      button.setAttribute('aria-expanded', String(!definition.hidden));
      button.textContent = definition.hidden ? 'Show meaning' : 'Hide meaning';
    }
    if ('nextWord' in data) {
      card = (card + 1) % saved.length;
      showCard();
    }
  };
  paint();
}
