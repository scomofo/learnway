// An optional two-wire experiment in the Bell pair lesson. Keep edits when the
// learner switches study views. The course object and its exports stay clean.
import { circuitState } from './models/circuit-state.mjs';

const experiments = new WeakMap();
const bellPair = ['HA', 'AB'];
const gates = new Map([
  ['HA', 'H on A'], ['XA', 'X on A'], ['ZA', 'Z on A'], ['AB', 'CNOT A → B'],
  ['HB', 'H on B'], ['XB', 'X on B'], ['ZB', 'Z on B'], ['BA', 'CNOT B → A'],
]);
const maxGates = 8;

function gateSymbol(id) {
  const [op, wire] = id;
  if (op === 'A' || op === 'B') {
    return `<span class="circuit-link"><i class="control wire-${op}"></i><i class="target wire-${wire}"></i></span>`;
  }
  return `<span><b class="wire-${wire} gate-${op}">${op}</b></span>`;
}

// From |00⟩ these real Clifford gates only produce probabilities 0, ¼, ½ or 1.
function readout(sequence) {
  const steps = sequence.map(g => gates.get(g)).join(', ') || 'No gates';
  const results = circuitState(sequence).map((a, i) => {
    const bits = i.toString(2).padStart(2, '0');
    const probability = Math.round(100 * a * a);
    const size = { 0: '0', 25: '½', 50: '1/√2', 100: '1' }[probability];
    const amplitude = (a < 0 ? '−' : '') + size;
    return `<div class="circuit-result" data-probability="${probability}">
      <strong>|${bits}⟩</strong><b>${probability}%</b>
      <span class="chance-bar"><i style="width:${probability}%"></i></span>
      <span>Amplitude <b>${amplitude}</b></span></div>`;
  }).join('');
  return `<div class="circuit-wires" role="img" aria-label="Starting in 00. ${steps}.">
      <span aria-hidden="true"><b class="wire-A">A |0⟩</b><b class="wire-B">B |0⟩</b></span>
      <div aria-hidden="true">${sequence.map(gateSymbol).join('')}</div>
    </div>
    <div class="circuit-distribution">${results}</div>
    <div class="circuit-count">${sequence.length} of ${maxGates} gates${sequence.length === maxGates ? ' · Undo or clear to add another.' : ''}</div>`;
}

export function circuitLab(section, index) {
  const sequence = experiments.get(section) ?? bellPair;
  return `<section class="circuit-lab" aria-label="Circuit builder" data-lab="${index}">
    <h4>Build your own circuit</h4>
    <p>Start with the Bell pair. Add <b>H on A</b>, then <b>H on B</b>. Which pairs disappear after the second H?</p>
    <div data-circuit-results aria-live="polite" aria-atomic="true">${readout(sequence)}</div>
    <div class="circuit-add" role="group" aria-label="Add a gate">
      ${[...gates].map(([id, name]) => `<button type="button" class="btn" data-gate="${id}">${name}</button>`).join('')}
    </div>
    <div class="circuit-actions">
      <button type="button" class="btn small ghost" data-edit="undo">Undo</button>
      <button type="button" class="btn small ghost" data-edit="clear">Clear</button>
      <button type="button" class="btn small ghost" data-edit="bell">Restore Bell pair</button>
    </div>
    <p class="muted small">X flips a bit. Z changes the sign of each term with a 1 on that wire. Try Z on A just after preparing the Bell pair, then put H on each wire again.</p>
  </section>`;
}

export function wireCircuitLabs(root, course) {
  for (const lab of root.querySelectorAll?.('[data-lab]') ?? []) {
    const section = course.reading.sections[Number(lab.dataset.lab)];
    let sequence = experiments.get(section) ?? bellPair;
    const sync = () => {
      for (const add of lab.querySelectorAll('[data-gate]')) add.disabled = sequence.length === maxGates;
      for (const edit of lab.querySelectorAll('[data-edit]:not([data-edit="bell"])')) edit.disabled = !sequence.length;
    };
    sync();
    lab.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const { gate, edit } = button.dataset;
      if (edit === 'undo') sequence = sequence.slice(0, -1);
      else if (edit === 'clear') sequence = [];
      else if (edit === 'bell') sequence = bellPair;
      else if (gates.has(gate) && sequence.length < maxGates) sequence = [...sequence, gate];
      else return;
      experiments.set(section, sequence);
      lab.querySelector('[data-circuit-results]').innerHTML = readout(sequence);
      sync();
      if (button.disabled) lab.querySelector(sequence.length ? '[data-edit="undo"]' : '[data-gate="HA"]').focus({preventScroll:true});
    });
  }
}
