import { spaceModels } from './space.mjs';
import { engineeringModels } from './engineering.mjs';
import { earthModels } from './earth.mjs';
import { fieldModels } from './field.mjs';
import { soundModels } from './sound.mjs';
import { vehicleModels } from './vehicle.mjs';
import { quantaModels } from './quanta.mjs';
import { interferenceModels } from './interference.mjs';
import { quantumStateModels } from './quantum-states.mjs';
import { qubitModels } from './qubits.mjs';
import { circuitModels } from './quantum-circuits.mjs';
import { computingModels } from './quantum-computing.mjs';

// Only these local drawings can run. Imported courses may name a model, never supply code.
const models = [
  ...spaceModels, ...earthModels, ...soundModels, ...fieldModels, ...engineeringModels, ...vehicleModels,
  ...quantaModels, ...interferenceModels, ...quantumStateModels,
  ...qubitModels, ...circuitModels, ...computingModels,
];
export const modelById = new Map(models.map(model => [model.id, model]));

function draw(context, model, progress, value) {
  context.save();
  context.scale(context.canvas.width / 960, context.canvas.height / 480);
  context.lineCap = context.lineJoin = 'round';
  const reading = model.draw(context, progress, value);
  context.restore();
  return reading;
}

export function paintPreviews(root) {
  for (const canvas of root.querySelectorAll?.('[data-preview]') ?? []) {
    const context = canvas.getContext('2d');
    const model = modelById.get(canvas.dataset.preview);
    if (model && context) draw(context, model, .42, model.initial);
  }
}

export function wireModel(figure, seek, refresh) {
  const model = modelById.get(figure.dataset.model);
  if (!model) return null;
  const canvas = figure.querySelector('canvas');
  const context = canvas.getContext('2d');
  const mode = figure.querySelector('[data-model-mode]');
  const controls = figure.querySelector('.diagram-controls');
  const parameter = figure.querySelector('[data-parameter]');
  const value = figure.querySelector('[data-parameter-value]');
  const metric = figure.querySelector('[data-metric]');
  const diagramHasMotion = figure.dataset.referenceMotion === 'true';
  if (!context) {
    mode.hidden = true;
    controls.hidden = !diagramHasMotion;
    return null;
  }
  function select(active) {
    figure.dataset.exploring = String(active);
    mode.textContent = active ? 'Show diagram' : 'Show model';
    controls.hidden = !active && !diagramHasMotion;
  }
  select(true);
  mode.addEventListener('click', () => {
    select(figure.dataset.exploring !== 'true');
    seek(0);
  });
  parameter.addEventListener('input', refresh);
  figure.querySelector('[data-reset-model]').addEventListener('click', () => {
    parameter.value = String(model.initial);
    seek(0);
  });
  return progress => {
    const v = Number(parameter.value);
    const formatted = model.format(v);
    if (value.textContent !== formatted) {
      value.textContent = formatted;
      parameter.setAttribute('aria-valuetext', formatted);
    }
    const reading = draw(context, model, progress, v);
    if (metric.textContent !== reading) metric.textContent = reading;
  };
}
