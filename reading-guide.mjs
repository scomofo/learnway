// All three tools use the same cutoff. Opening a discussion counts as finishing
// that stop. A prompt, including one reached via Set my place, never counts.
import { esc } from './views.mjs';

export function guideThrough(book, position) {
  const read = book.stops.slice(0, Math.floor((position + 1) / 2));
  const people = new Map();
  const links = [], history = [], words = [];
  for (const [index, stop] of read.entries()) {
    for (const person of stop.people) people.set(person.id, person);
    links.push(...stop.links);
    for (const event of stop.history) history.push({ ...event, index });
    for (const word of stop.words) words.push({ ...word, index });
  }
  history.sort((a, b) => a.year - b.year);
  return { people, links, history, words, through: read.at(-1)?.range };
}

const tools = [
  ['reading', 'Reading', 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'],
  ['people', 'Character map', 'M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M2 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M16 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M12 8v3M5 15v-4h14v4'],
  ['history', 'Timeline', 'M5 2v4m0 4v5m0 4v3M3 8a2 2 0 1 0 4 0 2 2 0 1 0-4 0M3 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M11 8h10M11 17h7'],
  ['words', 'My words', 'M5 3h14v18l-7-5-7 5zM9 8h6m-6 4h4'],
];

export function guideNav() {
  return `<nav class="guide-nav" aria-label="Reading tools">
    ${tools.map(([id, label, path]) => `<button data-tool="${id}" aria-pressed="${id === 'reading'}" aria-controls="guide-${id}">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>
      ${label}</button>`).join('')}
  </nav>`;
}

function initialPerson({ people, links }) {
  const degree = new Map([...people.keys()].map(id => [id, 0]));
  for (const { from, to } of links) {
    degree.set(from, degree.get(from) + 1);
    degree.set(to, degree.get(to) + 1);
  }
  return [...degree].sort((a, b) => b[1] - a[1])[0][0];
}

function monogram(person) {
  const names = person.name.replace(/^The /, '').split(' ');
  const initials = names[0][0].toUpperCase() + (names[1]?.match(/^[A-Z]/)?.[0] || '');
  return `<span aria-hidden="true" class="guide-seal">${esc(initials)}</span>`;
}

function branches(count) {
  return `<svg class="cast-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    ${Array.from({ length: count }, (_, index) => {
      const y = 100 * (index + 0.5) / count;
      return `<path d="M0 50 C55 50 45 ${y} 100 ${y}" fill="none" vector-effect="non-scaling-stroke"/>`;
    }).join('')}
  </svg>`;
}

function connections({ people, links }, id) {
  const person = people.get(id);
  const edges = links.filter(e => e.from === id || e.to === id);
  return `<div class="cast-centre">
      ${monogram(person)}
      <h3>${esc(person.name)}</h3>
      <p>${esc(person.role)}</p>
    </div>
    ${branches(edges.length)}
    <div class="cast-neighbours">${edges.map(({ from, to, label }) => {
      const other = people.get(from === id ? to : from);
      const relationship = `${people.get(from).name} ${label} ${people.get(to).name.replace(/^The /, 'the ')}.`;
      return `<button data-person="${esc(other.id)}">
        ${monogram(other)}
        <span><strong>${esc(other.name)}</strong><small>${esc(relationship)}</small></span>
        <span aria-hidden="true">›</span>
      </button>`;
    }).join('')}</div>`;
}

function cast(guide) {
  if (!guide.people.size) return '<p>When you finish the first section, choose “I’ve read this section.” The names will appear here as you meet them.</p>';
  const id = initialPerson(guide);
  const names = [...guide.people.values()].sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="book-row cast-heading">
      <label for="cast-list">Choose a name to see who’s connected to whom.</label>
      <select id="cast-list">${names.map(who => `<option value="${esc(who.id)}" ${who.id === id ? 'selected' : ''}>${esc(who.name)}</option>`).join('')}</select>
    </div>
    <div class="cast-map" aria-live="polite">${connections(guide, id)}</div>`;
}

function timeline(book, guide) {
  const alt = book.id === 'three-farmers' ? 'A bellows camera stands on a tripod near a village as a steam train crosses a stone viaduct.' :
    'Two women harvest olives as a laden donkey passes below a terraced hillside village.';
  return `<img class="history-art" src="courses/art/${book.id}-history.svg" width="1500" height="300" alt="${esc(alt)}">
    ${guide.history.length ? `<p>A little history behind what you’ve read so far. The dates belong to the events, so a scene in the novel may take place years later.</p>
      <ol class="guide-timeline">${guide.history.map(e => `<li>
        <strong>${esc(e.date)}</strong>
        <div><h3>${esc(e.title)}</h3><p>${esc(e.text)}</p>
          <small>Stop ${e.index + 1} · <a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.source)}<svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 10L10 2M3 2H10V9"/></svg></a></small>
        </div></li>`).join('')}</ol>` :
    '<p>After the first reading, open the discussion to see what was happening in the world of the book.</p>'}`;
}

export function guidePanels(book, guide, vocabulary) {
  const through = guide.through ? `<div class="sec-kicker">Through ${esc(guide.through)}</div>` : '';
  return `<section hidden class="guide-panel" id="guide-people">
      ${through}<h2>Character map</h2>${cast(guide)}
    </section>
    <section hidden class="guide-panel" id="guide-history">
      ${through}<h2>Historical timeline</h2>${timeline(book, guide)}
    </section>
    <section hidden class="guide-panel" id="guide-words">
      <h2>My words</h2>${vocabulary}
    </section>`;
}

export function wireGuide(root, guide) {
  const tabs = root.querySelectorAll('[data-tool]');
  for (const tab of tabs) {
    tab.onclick = () => {
      for (const button of tabs) {
        button.setAttribute('aria-pressed', String(tab === button));
        root.querySelector('#guide-' + button.dataset.tool).hidden = tab !== button;
      }
    };
  }
  const select = root.querySelector('#cast-list');
  if (!select) return;
  const map = root.querySelector('.cast-map');
  const showPerson = () => { map.innerHTML = connections(guide, select.value); };
  select.onchange = showPerson;
  map.onclick = event => {
    const button = event.target.closest('[data-person]');
    if (!button) return;
    select.value = button.dataset.person;
    showPerson();
    select.focus({ preventScroll: true });
    if (select.getBoundingClientRect().top < 65) select.scrollIntoView({ block: 'center' });
  };
}
