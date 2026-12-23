import { arrow, dot, glow, gradient, label, line, noise, rect, tau } from './draw.mjs';

const white = '#f0f8ff', muted = '#adc6df', blue = '#6bddff', purple = '#c7a4ff';
const jade = '#69f7cb', coral = '#ff997b', dim = '#102137', center = 'center';
const table = v => v.toString(2).padStart(2, '0');
const pct = x => Number((100 * x).toFixed(3)) + '%';

function panel(ctx, tint) {
  rect(ctx, 0, 0, 960, 480, gradient(ctx, 0, 0, 950, 500, '#1c2c47', '#0b152a', '#101f38'));
  glow(ctx, 490, 65, 510, tint);
  for (let y = 5; y < 480; y += 16) {
    for (let x = 5; x < 960; x += 16) rect(ctx, x, y, 1, 1, '#88afff33');
  }
}

// The moving cursor marks circuit order. Both inputs are already prepared.
function circuit(ctx, p, output) {
  const t = 91 + p * 764;
  for (const [y, ket] of [[55, '|0⟩'], [122, '|−⟩']]) {
    label(ctx, ket, 50, y, white, 31, center);
    line(ctx, [[89, y], [868, y]], '#778bb5', 4);
    line(ctx, [[89, y], [t, y]], y === 55 ? jade : purple, 4);
  }
  for (const [x, w, h, name] of [[202, 66, 62, 'H'], [422, 138, 128, 'Oracle'], [642, 66, 62, 'H']]) {
    const y = h === 62 ? 55 : 88;
    const active = Math.abs(t - x) < w / 2 + 18;
    if (active) glow(ctx, x, y, w + 40, '#8d85ffab');
    rect(ctx, x - w / 2, y - h / 2, w, h, gradient(ctx, x, y - h / 2, x, y + h / 2, '#384a74', '#1f2448'), 13, active ? white : purple, 2);
    label(ctx, name, x, y, white, name === 'H' ? 29 : 25, center);
  }
  rect(ctx, 760, 24, 74, 62, dim, 12, blue, 2);
  ctx.beginPath();
  ctx.arc(797, 64, 22, Math.PI, tau);
  ctx.strokeStyle = blue;
  ctx.lineWidth = 3;
  ctx.stroke();
  const tilt = (output - .5) * Math.max(0, Math.min(1, (t - 685) / 110));
  line(ctx, [[797, 64], [797 + 31 * Math.sin(tilt), 64 - 31 * Math.cos(tilt)]], white, 3);
  dot(ctx, 797, 64, 4, white);
  dot(ctx, 900, 55, 29, t >= 797 ? jade : dim, jade, 2);
  label(ctx, String(output), 900, 55, t >= 797 ? dim : jade, 31, center);
  label(ctx, '|−⟩', 900, 122, purple, 31, center);
  line(ctx, [[89, 166], [869, 166]], '#7486a460', 2);
  line(ctx, [[89, 166], [t, 166]], jade, 3);
  glow(ctx, t, 166, 26, '#81ffeeaa');
  dot(ctx, t, 166, 6, white);
}

function deutsch(ctx, p, v) {
  panel(ctx, '#7645d335');
  const bits = table(v), a = (-1) ** Number(bits[0]), b = (-1) ** Number(bits[1]);
  const output = Number(a !== b);
  circuit(ctx, p, output);
  label(ctx, 'Oracle signs', 34, 201, white, 23);
  label(ctx, 'Final H  ·  each arrow has length ½', 501, 201, white, 22, center);
  label(ctx, 'Probability', 852, 201, white, 22, center);
  for (const row of [0, 1]) {
    const y = 262 + 93 * row, sign = row ? b : a;
    const color = row ? purple : blue;
    const amplitude = (a + (row ? -b : b)) / 2;
    rect(ctx, 24, y - 37, 205, 74, '#09152b', 14, color + '6a');
    label(ctx, 'f(' + row + ') = ' + bits[row], 42, y, white, 23);
    dot(ctx, 188, y, 25, color + '27', color, 2);
    label(ctx, sign > 0 ? '+' : '−', 188, y, color, 33, center);
    rect(ctx, 244, y - 37, 506, 74, '#071226d9', 14);
    label(ctx, row ? 'Subtract' : 'Add', 259, y, muted, 21);
    const origin = 515, turn = origin + a * 64, end = origin + amplitude * 128;
    for (let j = -2; j <= 2; j++) {
      const xi = origin + j * 64;
      line(ctx, [[xi, y - 25], [xi, y + 25]], j ? '#7087a03a' : '#afc3da99', 2, [3, 5]);
    }
    line(ctx, [[turn, y - 10], [turn, y + 10]], '#9aacc8', 2);
    arrow(ctx, origin, y - 10, turn, y - 10, blue, 4);
    arrow(ctx, turn, y + 10, end, y + 10, purple, 4);
    // Follow the two half-amplitudes tip to tail, reversing the second for |1⟩.
    const u = Math.max(0, Math.min(2, (p - .46) * 5));
    const x = u < 1 ? origin + u * (turn - origin) : turn + (u - 1) * (end - turn);
    const yy = y + (u < 1 ? -10 : 10);
    glow(ctx, x, yy, 23, '#e4efff72');
    dot(ctx, x, yy, 5, white);
    label(ctx, '= ' + ['−1', '0', '+1'][amplitude + 1], 665, y, white, 23);
    const bright = row === output;
    rect(ctx, 765, y - 37, 171, 74, bright ? '#10473f' : dim, 14, bright ? jade : '#3b5269', 2);
    label(ctx, '|' + row + '⟩', 781, y, white, 25);
    label(ctx, amplitude ** 2 * 100 + '%', 917, y, bright ? jade : muted, 26, 'right');
  }
  label(ctx, 'Table ' + bits, 35, 437, white, 24);
  label(ctx, output ? 'Different values' : 'Equal values', 272, 437, jade, 23);
  label(ctx, 'Measured bit  ' + output, 920, 437, jade, 24, 'right');
  return bits + ' · ' + (output ? 'different' : 'equal') + ' · output ' + output;
}

// Full circles represent 100%. The sample on the left is never used to
// estimate the two predictions, which follow from the independent error law.
function errorGauge(ctx, y, title, rate) {
  const x = 804;
  label(ctx, title, x, y - 96, white, 22, center);
  dot(ctx, x, y, 66, '#091529', '#28415b', 13);
  if (rate) {
    ctx.beginPath();
    ctx.arc(x, y, 66, -tau / 4, tau * (rate - .25));
    ctx.strokeStyle = coral;
    ctx.lineWidth = 13;
    ctx.lineCap = 'butt';
    ctx.stroke();
    ctx.lineCap = 'round';
  }
  for (let i = 0; i < 40; i++) {
    const a = tau * i / 40;
    dot(ctx, x + 78 * Math.cos(a), y + 78 * Math.sin(a), i % 5 ? 1.1 : 2, muted);
  }
  label(ctx, pct(rate), x, y, white, rate > 0 && pct(rate).length > 6 ? 22 : 26, center);
}

function readout(ctx, p, value) {
  panel(ctx, '#11638949');
  const chance = value / 100, vote = chance ** 2 * (3 - 2 * chance);
  const ticks = 48 * p, shown = Math.floor(ticks), complete = Math.floor(shown / 3);
  label(ctx, 'Ideal bit  1', 24, 36, white, 25);
  label(ctx, 'Predicted error', 804, 36, white, 25, center);
  for (const [x, text, color] of [[274, 'Correct', jade], [466, 'Misread', coral]]) {
    dot(ctx, x, 36, 7, color);
    label(ctx, text, x + 17, 36, color, 21);
  }
  line(ctx, [[662, 21], [662, 455]], '#758fa765', 2);
  errorGauge(ctx, 173, 'One shot', chance);
  errorGauge(ctx, 376, 'Majority of 3', vote);
  const ys = [107, 173, 239, 341];
  for (const [i, name] of ['Run 1', 'Run 2', 'Run 3', 'Vote'].entries()) {
    label(ctx, name, 24, ys[i], i === 3 ? white : muted, 22);
  }
  line(ctx, [[22, 291], [636, 291]], '#9db8d470', 2);
  let errors = 0, lost = 0;
  for (let col = 0; col < 16; col++) {
    const x = 128 + col * 32.7;
    const active = col === complete;
    if (active) rect(ctx, x - 16, 69, 32, 301, '#aaddff1a', 12, '#a6deff67');
    let misses = 0;
    for (const [i, y] of ys.entries()) {
      const k = 3 * col + i, isVote = i === 3;
      const visible = isVote ? col < complete : k < shown;
      const miss = isVote ? misses >= 2 : noise(k + 2) < chance;
      if (visible && miss) {
        if (isVote) lost++;
        else misses++;
        if (!i) errors++;
      }
      const tint = miss ? coral : jade;
      if (visible && isVote) line(ctx, [[x, 273], [x, 312]], tint + '80', 2);
      rect(ctx, x - 13, y - 21, 26, 42, visible ? (isVote ? tint : tint + '24') : '#09162b', 7, visible ? tint : '#38516e');
      if (visible) label(ctx, miss ? '0' : '1', x, y, isVote ? dim : tint, 22, center);
      if (!isVote && k === shown) {
        const r = ticks - shown;
        glow(ctx, x, y, 26, '#b9e0ff9f');
        dot(ctx, x, y, 3 + r * 5, white);
      }
    }
  }
  label(ctx, 'Errors in this sample', 24, 402, white, 22);
  label(ctx, 'First run   ' + errors + ' of ' + Math.ceil(shown / 3), 24, 442, muted, 21);
  label(ctx, 'Majority   ' + lost + ' of ' + complete, 354, 442, muted, 21);
  return 'One shot ' + pct(chance) + ' · majority error ' + pct(vote);
}

export const computingModels = [
  {
    id: 'deutsch', file: 'intro-quantum-computing', section: 'qc-deutsch',
    title: 'Which answer survives the final H?',
    caption: 'Start with |0⟩ and a helper in |−⟩. The oracle leaves the helper unchanged. Each 1 in the table flips a sign. Add the arrows for output 0. Reverse the second arrow for output 1, then square each result.',
    tryIt: 'Compare tables 01 and 10. Which signs change? Does the measured bit change?',
    label: 'Table f(0)f(1)', min: 0, max: 3, step: 1, initial: 1,
    format: table, draw: deutsch,
  },
  {
    id: 'readout', file: 'intro-quantum-computing', section: 'qc-readout',
    title: 'A second opinion and a third',
    caption: 'Each column shows three independent runs with ideal result 1. A recorded 0 is a readout error. Compare the top row with the majority vote below. The dials show predicted error rates over many groups.',
    tryIt: 'Set the error rate to 50%. Does a majority vote still help?',
    label: 'Readout error', min: 0, max: 50, step: 5, initial: 10,
    format: v => v + '%', draw: readout,
  },
];
