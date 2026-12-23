import { dot, glow, gradient, label, line, polygon, rect, tau } from './draw.mjs';

const ice = '#6ff5e1', amber = '#ffca74', coral = '#ff8185', pearl = '#f0f7ff', grey = '#acbfd4';
const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(1);

function instrument(ctx, tint) {
  rect(ctx, 0, 0, 960, 480, gradient(ctx, 0, 0, 960, 480, '#162438', '#081420', '#0e1727'));
  glow(ctx, 170, 80, 540, tint);
  for (let y = 1; y < 480; y += 4) rect(ctx, 0, y, 960, 1, '#030d171e');
  ctx.lineJoin = ctx.lineCap = 'round';
}

function scope(ctx, left, right, mid, height, step) {
  rect(ctx, left, mid - height, right - left, 2 * height, '#01122099', 10, '#94ddff33');
  for (let x = left + step; x < right; x += step) {
    line(ctx, [[x, mid - height], [x, mid + height]], '#b6faff1b', 1);
  }
  for (let y = mid - height + 24; y < mid + height; y += 24) {
    line(ctx, [[left, y], [right, y]], '#b6faff1b', 1);
  }
  line(ctx, [[left, mid], [right, mid]], '#aedff359', 1.5);
}

function marker(ctx, x, y, color) {
  glow(ctx, x, y, 30, color + 'bb');
  dot(ctx, x, y, 7, pearl, color, 3);
}

// Meter bars follow the cursor. Bright horizontal ticks hold the peak of the full trace.
function meter(ctx, x, name, peakDb, sample) {
  const instantDb = 20 * Math.log10(Math.abs(sample));
  for (let i = -24; i <= 6; i++) {
    const color = i > 0 ? coral : i > -6 ? amber : ice;
    const y = 347 - (i + 24) * 9;
    rect(ctx, x - 24, y, 48, 6, color + (i <= instantDb ? 'ff' : '33'), 2);
  }
  const y = 350 - (peakDb + 24) * 9;
  line(ctx, [[x - 28, y], [x + 28, y]], pearl, 3);
  label(ctx, name, x, 382, grey, 20, 'center');
  label(ctx, signed(peakDb), x, 419, peakDb > 0 ? coral : ice, 25, 'center', 700);
}

function clipping(ctx, p, gain) {
  instrument(ctx, '#19616a60');
  const peakDb = gain - 12, amp = 10 ** (peakDb / 20);
  const raw = t => amp * Math.sin(tau * (2.5 * t + .025));
  const clip = a => Math.min(1, Math.max(-1, a));
  const x0 = 72, w = 640, x = x0 + w * p, sample = raw(p);
  label(ctx, 'Fixed output', 32, 35, pearl, 26);
  line(ctx, [[323, 35], [360, 35]], ice, 5);
  label(ctx, 'Kept', 372, 35, ice);
  line(ctx, [[478, 35], [515, 35]], coral, 4, [6, 6]);
  label(ctx, 'Lost peaks', 528, 35, coral);
  label(ctx, 'After a 6.02 dB cut', 32, 311, pearl, 25);
  label(ctx, peakDb > 0 ? 'Flat tops remain' : 'Half the amplitude', 710, 311, amber, 21, 'right');

  for (const [mid, scale] of [[172, 1], [396, .5]]) {
    const height = scale === 1 ? 108 : 60;
    scope(ctx, x0, x0 + w, mid, height, 32);
    for (const a of [-1, 0, 1]) {
      const y = mid - a * 48;
      label(ctx, a === 0 ? '0' : a > 0 ? '+1' : '−1', x0 - 12, y, grey, 20, 'right');
      if (a) line(ctx, [[x0, y], [x0 + w, y]], '#ccdfef88', 1.5, [5, 6]);
    }
    const original = [], limited = [];
    for (let i = 0; i <= w; i++) {
      const value = raw(i / w);
      original.push([x0 + i, mid - 48 * scale * value]);
      limited.push([x0 + i, mid - 48 * scale * clip(value)]);
    }
    polygon(ctx, [...original, ...limited.slice().reverse()], '#ff526448');
    line(ctx, original, coral, 3, [6, 6]);
    const color = scale === 1 ? ice : amber;
    line(ctx, limited, color + '25', 11);
    line(ctx, limited, color, 4);
    rect(ctx, x0, mid - height, w * p, height * 2, gradient(ctx, x - 80, 0, x, 0, '#ffffff00', '#bceeff26'));
    line(ctx, [[x, mid - height], [x, mid + height]], '#f4fffeaa', 2);
    if (Math.abs(sample) > 1) dot(ctx, x, mid - 48 * scale * sample, 5, coral);
    marker(ctx, x, mid - 48 * scale * clip(sample), color);
  }
  rect(ctx, 738, 22, 200, 436, '#050f1dc4', 16, '#9acaef36');
  label(ctx, 'Peaks · dBFS', 838, 50, pearl, 22, 'center');
  meter(ctx, 790, 'Boost', peakDb, sample);
  meter(ctx, 886, 'Kept', Math.min(peakDb, 0), clip(sample));
  label(ctx, '0', 838, 134, pearl, 20, 'center');
  return 'Sample  ' + sample.toFixed(2) + ' → ' + clip(sample).toFixed(2) + ' → ' + (.5 * clip(sample)).toFixed(2);
}

// The vertical projection of each radius gives sin(nθ)/n. Plot two periods
// of the same sum to the left, so the newest sample joins the last rotor.
function harmonics(ctx, p, count) {
  instrument(ctx, '#49308070');
  const colors = ['#76e7fc', '#98a5ff', '#ee93ed', '#ffa1bf', '#ffc882', '#ffef8d', '#aeef97', '#8efadf', '#9ac3ff', '#cfafff'];
  const mid = 191, scale = 68, phase = tau * (2 * p + .09);
  label(ctx, 'Combined waveform', 32, 35, pearl, 25);
  label(ctx, 'Two cycles', 526, 35, grey, 20, 'right');
  label(ctx, 'Rotating harmonics', 742, 35, pearl, 25, 'center');
  scope(ctx, 32, 528, mid, 132, 31);
  const trace = [];
  for (let i = 0; i <= 496; i++) {
    const angle = phase - tau * (496 - i) / 248;
    let sum = 0;
    for (let n = 1; n <= count; n++) sum += Math.sin(n * angle) / n;
    trace.push([32 + i, mid - scale * sum]);
  }
  const ink = gradient(ctx, 32, 0, 528, 0, '#ad9dff', '#74deff', ice);
  polygon(ctx, [[32, mid], ...trace, [528, mid]], '#88c3ff21');
  line(ctx, trace, '#70dfff27', 13);
  line(ctx, trace, ink, 4);

  let x = 724, y = mid;
  glow(ctx, x, y, 192, '#8049dd55');
  for (let n = 1; n <= count; n++) {
    const r = scale / n, a = phase * n, color = colors[n - 1];
    const xx = x + r * Math.cos(a), yy = y - r * Math.sin(a);
    dot(ctx, x, y, r, color + '0b', color + '96', 1.8);
    ctx.beginPath();
    ctx.arc(x, y, r, -a, -a + .85);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    line(ctx, [[x, y], [xx, yy]], color, n < 4 ? 5 : 3);
    dot(ctx, x, y, n === 1 ? 7 : 3.5, pearl, '#172435', 1.5);
    x = xx;
    y = yy;
  }
  line(ctx, [[528, y], [x, y]], pearl, 2, [6, 6]);
  marker(ctx, 528, y, ice);
  marker(ctx, x, y, amber);

  rect(ctx, 26, 338, 908, 122, '#091526', 14, '#e2dcff30');
  label(ctx, 'Amplitude  1/n', 52, 377, pearl, 23);
  label(ctx, 'Harmonic n', 52, 418, grey, 20);
  for (let n = 1; n <= colors.length; n++) {
    const color = colors[n - 1], xx = 285 + 67 * (n - 1);
    const h = 70 / n;
    rect(ctx, xx - 19, 420 - h, 38, h, n <= count ? color : '#304058', 3);
    label(ctx, n, xx, 441, n <= count ? color : grey, 20, 'center');
  }
  return 'Sum  ' + ((mid - y) / scale).toFixed(2) + '   ·   Highest harmonic  ' + count + '× the fundamental';
}

function drum(ctx, y, pulse, color) {
  const x = 101;
  glow(ctx, x, y, 110, color + '38');
  dot(ctx, x, y + 5, 69, '#030913');
  dot(ctx, x, y, 69, gradient(ctx, x - 24, y - 65, x + 30, y + 65, '#7b8e9b', '#172637', '#576472', '#101d2d'));
  dot(ctx, x, y, 64, '#0b1929', '#becdd967', 2);
  dot(ctx, x, y, 52, '#1d3443', color, 2);
  for (let i = 0; i < 8; i++) {
    const a = tau * i / 8;
    dot(ctx, x + 59 * Math.cos(a), y + 59 * Math.sin(a), 3, '#a9b6c6');
  }
  glow(ctx, x, y, 49 + pulse * 38, color + 'ac');
  for (let i = 1; i <= 3; i++) {
    dot(ctx, x, y, i * 10 + 16 * pulse, null, color + 'aa', 2);
  }
  dot(ctx, x, y, 7 + pulse * 5, pearl);
}

// One bar of eighth notes at 120 BPM takes 2 s. Stretch it to the
// player's 8 s duration while reporting the original musical intervals.
function swing(ctx, p, percent) {
  instrument(ctx, '#57453566');
  const split = percent / 100, beat = 4 * p, x0 = 211, width = 176, x = x0 + width * beat;
  const fraction = beat % 1;
  for (const [y, off, color, name] of [[111, .5, ice, 'Straight'], [267, split, amber, 'Swung']]) {
    const age = fraction < off ? fraction : fraction - off;
    drum(ctx, y - 20, Math.exp(-age * 9), color);
    label(ctx, name, x0, y - 69, color, 26);
    label(ctx, (off * 100).toFixed(1) + '%', 916, y - 69, pearl, 24, 'right');
    for (let b = 0; b < 4; b++) {
      const left = x0 + width * b, pivot = left + width * off;
      rect(ctx, left + 2, y - 24, width * off - 4, 48, color + '41', 6);
      rect(ctx, pivot + 2, y - 24, width * (1 - off) - 4, 48, color + '16', 6);
      for (const [time, px, symbol] of [[b, left, String(b + 1)], [b + off, pivot, '&']]) {
        const lit = beat >= time && beat - time < .18;
        label(ctx, symbol, px, y - 42, lit ? pearl : grey, 20, 'center');
        line(ctx, [[px, y - 24], [px, y + 24]], color, 2);
        if (lit) glow(ctx, px, y, 48, color + 'ee');
        dot(ctx, px, y, time === b ? 11 : 8, lit ? pearl : color, '#092338', 2);
      }
    }
    line(ctx, [[915, y - 24], [915, y + 24]], color, 2);
    rect(ctx, x0, y - 25, x - x0, 50, gradient(ctx, x - 74, 0, x, 0, '#ffffff00', '#ffffff40'));
    line(ctx, [[x, y - 29], [x, y + 29]], pearl, 4);
    polygon(ctx, [[x - 7, y + 43], [x, y + 32], [x + 7, y + 43]], pearl);
  }

  const start = 34, end = 926, pivot = start + (end - start) * split;
  label(ctx, 'One beat at 120 BPM', start, 354, pearl, 23);
  label(ctx, 'Offbeat delay  ' + ((split - .5) * 500).toFixed(1) + ' ms', end, 354, amber, 22, 'right');
  rect(ctx, start, 382, pivot - start - 2, 60, amber, 9);
  rect(ctx, pivot + 2, 382, end - pivot - 2, 60, '#23374c', 9, '#758da454');
  label(ctx, 'First  ' + (500 * split).toFixed(1) + ' ms', (start + pivot) / 2, 413, '#372513', 23, 'center');
  label(ctx, 'Second  ' + (500 * (1 - split)).toFixed(1) + ' ms', (end + pivot) / 2, 413, pearl, 21, 'center');
  return 'Beat ' + Math.min(4, Math.floor(beat) + 1) + '   ·   ' + Math.round((beat === 4 ? 1 : fraction) * 500) + ' ms of 500 ms';
}

// Quarter-note offsets at 60 BPM. The harmony changes on the fifth beat.
const phrase = [
  { pitch: 64, start: 0, beats: 1 }, { pitch: 67, start: 1, beats: 1 },
  { pitch: 64, start: 2, beats: 1 }, { pitch: 62, start: 3, beats: 1 },
  { pitch: 60, start: 4, beats: 1 }, { pitch: 64, start: 5, beats: 1 },
  { pitch: 69, start: 6, beats: 2 },
];
const sharps = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const flats = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

function melody(ctx, p, shift) {
  instrument(ctx, '#29569870');
  const names = [-2, 1, 3].includes(shift) ? flats : sharps;
  const note = n => names[n % 12] + (Math.floor(n / 12) - 1);
  const violet = '#c0afff';
  const hue = n => n.start === 3 ? amber : n.start < 4 ? ice : violet;
  const t = 8 * p, active = phrase.find(n => t >= n.start && t < n.start + n.beats);
  const x0 = 136, top = 74, bottom = 410, step = 100, x = x0 + step * t;
  const center = n => top + (72 - n + .5) * 21;
  const black = n => sharps[n % 12].includes('♯');
  const chords = [names[(60 + shift) % 12] + ' major', names[(69 + shift) % 12] + ' minor'];

  label(ctx, '4/4', 76, 37, pearl, 25, 'center');
  label(ctx, 'Beat', 76, 444, grey, 21, 'center');
  for (const [i, color] of [ice, violet].entries()) {
    const left = x0 + i * step * 4;
    rect(ctx, left, 16, 400, 42, color + (Math.floor(t / 4) === i ? '32' : '13'), 8);
    label(ctx, 'Bar ' + (i + 1) + '  ·  ' + chords[i], left + 200, 37, color, 24, 'center');
  }
  // The black keys sit between the adjacent naturals, on the same
  // semitone scale as the note blocks. Keep this range fixed when transposing.
  for (const dark of [false, true]) {
    for (let pitch = 57; pitch <= 72; pitch++) {
      if (black(pitch) !== dark) continue;
      const y = center(pitch), held = active && active.pitch + shift === pitch;
      const fill = held ? hue(active) : dark ? '#05101d' : '#162537';
      rect(ctx, x0, y - 10.5, 800, 21, held ? fill + '20' : fill);
      line(ctx, [[x0, y + 10.5], [936, y + 10.5]], '#7696bb28', 1);
      if (dark) {
        rect(ctx, 24, y - 10, 62, 21, '#010816', 3);
        rect(ctx, 24, y - 9, 57, 17, held ? fill : gradient(ctx, 24, y, 81, y, '#334358', '#091427'), 3);
      } else {
        const a = Math.max(top, y - (black(pitch + 1) ? 21 : 10.5));
        const b = Math.min(bottom, y + (black(pitch - 1) ? 21 : 10.5));
        const ivory = gradient(ctx, 24, y, 128, y, '#8096b1', '#d6e3ee', '#f1faff');
        rect(ctx, 24, a + 1, 104, b - a - 2, held ? fill : ivory, 3);
        label(ctx, note(pitch), 106, y, '#12213a', 20, 'center');
      }
    }
  }
  for (let beat = 0; beat < 8; beat++) {
    const left = x0 + step * beat;
    const current = Math.floor(t) === beat;
    line(ctx, [[left, top], [left, bottom]], beat === 4 ? pearl : '#789ab855', beat === 4 ? 2 : 1);
    line(ctx, [[left + 50, top], [left + 50, bottom]], '#93bad921', 1, [4, 6]);
    if (current) rect(ctx, left + 21, 425, 58, 38, '#304861', 10);
    label(ctx, beat % 4 + 1, left + 50, 444, current ? pearl : grey, 23, 'center');
  }
  line(ctx, phrase.map(n => [x0 + step * (n.start + .5), center(n.pitch + shift)]), '#c7eaff75', 2.5, [5, 7]);
  rect(ctx, x0, top, x - x0, bottom - top, gradient(ctx, x - step, 0, x, 0, '#ffffff00', '#a9e7ff2b'));
  line(ctx, [[x, top], [x, bottom]], pearl, 3);
  polygon(ctx, [[x - 8, 62], [x + 8, 62], [x, top]], pearl);
  for (const n of phrase) {
    const left = x0 + step * n.start, w = n.beats * step;
    const y = center(n.pitch + shift), color = hue(n);
    if (n === active) glow(ctx, x, y, 86, color + '70');
    rect(ctx, left, y - 14, w, 28, color, 7, n === active ? pearl : '#081727', 2);
    label(ctx, note(n.pitch + shift) + (n.beats === 2 ? '  ·  2 beats' : ''), left + w / 2, y, '#0b182e', 21, 'center', 700);
    if (n === active) dot(ctx, x, y + 15, 5, pearl, '#132539', 2);
  }
  if (!active) return 'Phrase complete  ·  ' + note(69 + shift) + ' held for two beats';
  return 'Bar ' + (Math.floor(t / 4) + 1) + '  ·  Beat ' + (Math.floor(t) % 4 + 1) + '  ·  ' + note(active.pitch + shift)
    + (active.start === 3 ? ' outside the chord' : active.beats === 2 ? ' held for two beats' : ' in the chord');
}

export const soundModels = [
  {
    id: 'clipping', file: 'digital-audio-production', section: 'audio-gain',
    title: 'Where the peaks go',
    caption: 'A sine wave peaks at −12 dBFS before gain. The output clips at ±1. The lower trace halves that output. Dashed peaks show the missing signal.',
    tryIt: 'Raise gain past +12 dB. Can the later cut restore the rounded peaks?',
    label: 'Gain before output', min: 0, max: 18, step: .5, initial: 16,
    format: v => signed(v) + ' dB', draw: clipping,
  },
  {
    id: 'harmonics', file: 'synthesis', section: 's1',
    title: 'Build a sawtooth from sines',
    caption: 'Each arm turns n times per fundamental cycle with radius 1/n. The height of the final tip traces the sum. The bars show each harmonic’s amplitude.',
    tryIt: 'Start with one sine and add harmonics. What happens to the sharp edge?',
    label: 'Harmonics', min: 1, max: 10, step: 1, initial: 6,
    format: v => String(v), draw: harmonics,
  },
  {
    id: 'swing', file: 'rhythm', section: 's2',
    title: 'Move the offbeat',
    caption: 'Two rows of eighth notes share four beats at 120 BPM. The drumheads pulse on each hit. The bar plays at quarter speed so you can compare timing.',
    tryIt: 'Move the offbeat from 50% to 75%. Which hits still line up?',
    label: 'Offbeat position', min: 50, max: 75, step: .1, initial: 66.7,
    format: v => v.toFixed(1) + '%', draw: swing,
  },
  {
    id: 'melody', file: 'music-theory-songwriting', section: 'melody-phrase',
    title: 'Follow a two-bar melody',
    caption: 'At 60 BPM, each numbered beat lasts one second. The gold note leads down to the start of bar two. The highest note lasts two beats.',
    tryIt: 'Transpose the melody and both chords together. Which intervals and rhythms stay the same?',
    label: 'Transpose', min: -3, max: 3, step: 1, initial: 0,
    format: v => (v > 0 ? '+' : '') + v + (Math.abs(v) === 1 ? ' semitone' : ' semitones'), draw: melody,
  },
];
