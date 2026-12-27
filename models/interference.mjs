import { arrow, dot, glow, gradient, label, line, noise, polygon, rect, tau } from './draw.mjs';

const white = '#f1f8ff', haze = '#bbcede', mint = '#65f8d9', gold = '#ffc979', violet = '#bcadff';
const middle = 'center';

function bench(ctx, tint) {
  rect(ctx, 0, 0, 960, 480, gradient(ctx, 0, 0, 960, 480, '#182a41', '#061426', '#101d35'));
  glow(ctx, 125, 210, 490, tint);
  for (let x = 5; x < 960; x += 14) {
    for (let y = 5; y < 480; y += 14) rect(ctx, x, y, 1, 1, '#b2c9fa26');
  }
  line(ctx, [[344, 28], [344, 452]], '#c4d3ff3b', 2);
}

// Wavefronts in this overhead sketch are symbolic. Only the screen at right
// has a millimetre scale. There is no ray connecting either slit to a hit.
function apparatus(ctx, p, d) {
  const a = 172 - 185 * d, b = 172 + 185 * d;
  const phase = 26 * (8 * p % 1);
  const metal = y => gradient(ctx, 0, y, 0, y + 17, '#d5e6ff', '#627a92', '#314a68');
  label(ctx, '500 nm  ·  2 m', 172, 36, white, 25, middle);
  ctx.save();
  ctx.beginPath();
  ctx.rect(24, 86, 296, 188);
  ctx.clip();
  for (const x of [a, b]) {
    glow(ctx, x, 272, 205, '#26f9bd54');
    for (let r = phase; r < 330; r += 26) {
      ctx.beginPath();
      ctx.arc(x, 272, r, Math.PI, tau);
      ctx.strokeStyle = '#65ffd987';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
  rect(ctx, 23, 66, 298, 21, metal(66), 6);
  rect(ctx, 28, 80, 288, 6, mint, 3);
  for (let x = 35; x < 319; x += 9) rect(ctx, x, 70, 3, 10, '#06132688');
  rect(ctx, 54, 276, 236, 101, gradient(ctx, 0, 280, 0, 377, '#30f5bc00', '#30f5bc44'));
  for (let y = 278 - phase; y < 371; y += 26) {
    if (y > 278) line(ctx, [[56, y], [288, y]], '#77ffddb3', 2);
  }
  for (const [x, end] of [[24, a - 6], [a + 6, b - 6], [b + 6, 320]]) {
    rect(ctx, x, 267, end - x, 17, metal(267), 3);
  }
  for (const x of [a, b]) {
    glow(ctx, x, 275, 24, '#59fff2c9');
    rect(ctx, x - 4, 267, 8, 17, '#c7fff7', 2);
  }
  rect(ctx, 43, 369, 258, 40, '#101c2b', 9, '#7fa3b9', 2);
  rect(ctx, 54, 366, 236, 9, mint, 4);
  for (let x = 61; x < 295; x += 12) rect(ctx, x, 383, 4, 16, '#587088', 2);
  label(ctx, 'Slits  ' + d.toFixed(2) + ' mm apart', 172, 443, gold, 22, middle);
}

// Rejection-sample the flat-envelope two-slit law cos²(πx / spacing).
// Each draw uses the same prefix, including when scrubbing backwards.
function detections(ctx, n, spacing) {
  let seed = 0, x, y;
  ctx.fillStyle = '#92ffeb';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    let mm;
    do {
      mm = 20 * noise(++seed) - 10;
    } while (noise(++seed) > Math.cos(Math.PI * mm / spacing) ** 2);
    x = 650 + 27 * mm;
    y = 72 + 188 * noise(++seed);
    ctx.moveTo(x + 1.95, y);
    ctx.arc(x, y, 1.95, 0, tau);
  }
  ctx.fill();
  if (n) {
    glow(ctx, x, y, 21, '#ffbe54ab');
    dot(ctx, x, y, 4, white, gold, 2);
  }
}

function slits(ctx, p, d) {
  bench(ctx, '#067e733f');
  apparatus(ctx, p, d);
  // 500 nm × 2 m, with d and the resulting spacing both in millimetres.
  const spacing = 1 / d, count = Math.floor(1800 * p ** 1.65);
  const mm = Number(spacing.toFixed(2)) + ' mm';
  label(ctx, 'Detector', 375, 36, white, 25);
  label(ctx, count + (count === 1 ? ' hit' : ' hits'), 924, 36, mint, 24, 'right');
  rect(ctx, 372, 62, 556, 208, '#020c18', 11, '#668390', 2);
  for (let x = 380; x <= 920; x += 27) {
    line(ctx, [[x, 66], [x, 266]], '#72abdb26', 1);
  }
  for (let y = 85; y <= 255; y += 27) line(ctx, [[376, y], [924, y]], '#72abdb26', 1);
  detections(ctx, count, spacing);
  if (!count) label(ctx, 'Ready for the first hit', 650, 166, haze, 22, middle);
  for (const m of [-10, -5, 0, 5, 10]) {
    label(ctx, m === 10 ? '10 mm' : String(m), 650 + 27 * m, 290, haze, 20, middle);
  }
  label(ctx, 'Predicted pattern', 375, 329, white, 22);
  label(ctx, mm + ' spacing', 924, 329, gold, 22, 'right');
  const curve = [];
  for (let x = 380; x <= 920; x++) {
    curve.push([x, 450 - 77 * Math.cos(Math.PI * (x - 650) / (27 * spacing)) ** 2]);
  }
  polygon(ctx, [[380, 450], ...curve, [920, 450]], gradient(ctx, 0, 373, 0, 450, '#5ce8cb8a', '#5ce8cb08'));
  line(ctx, curve, mint, 3);
  for (const x of [650, 650 + 27 * spacing]) {
    line(ctx, [[x, 373], [x, 352]], gold, 2);
    dot(ctx, x, 373, 5, gold);
  }
  line(ctx, [[650, 357], [650 + 27 * spacing, 357]], gold, 2);
  return count + (count === 1 ? ' hit' : ' hits') + ' · fringe spacing ' + mm;
}

// Represent the two normalized marker states by real unit vectors. Their
// inner product is cos(angle) = V. These arrows are not directions of flight.
function markers(ctx, v) {
  const x = 73, y = 315, r = 205, angle = Math.acos(v);
  label(ctx, 'Path markers', 172, 36, white, 25, middle);
  for (let i = 0; i <= 90; i += 5) {
    const a = i * tau / 360;
    const point = d => [x + d * Math.cos(a), y - d * Math.sin(a)];
    line(ctx, [point(216), point(i % 15 ? 222 : 230)], '#c8d8f181', 2);
  }
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath();
    ctx.arc(x, y, r * i / 4, -tau / 4, 0);
    ctx.strokeStyle = '#b8a9f658';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  const bx = x + r * v, by = y - r * Math.sin(angle);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, r, -angle, 0);
  ctx.fillStyle = '#a187fb2d';
  ctx.fill();
  if (v > 0 && v < 1) line(ctx, [[bx, by], [bx, y]], haze, 2, [4, 6]);
  arrow(ctx, x, y, x + r, y, gold, 9);
  arrow(ctx, x, y, bx, by, violet, 4);
  dot(ctx, x, y, 7, white);
  label(ctx, 'A', x + 171, y + 26, gold, 23, middle);
  const lx = x + 171 * v - 27 * Math.sin(angle), ly = y - 171 * Math.sin(angle) - 27 * v;
  dot(ctx, lx, ly, 16, '#272242');
  label(ctx, 'B', lx, ly, violet, 23, middle);
  rect(ctx, 49, 376, 246, 10, '#354866', 5);
  if (v) rect(ctx, 49, 376, 246 * v, 10, gradient(ctx, 49, 0, 295, 0, violet, gold), 5);
  label(ctx, v === 1 ? 'Identical records' : v === 0 ? 'Distinct records' : 'Partial overlap', 172, 425, white, 22, middle);
}

function paths(ctx, p, v) {
  bench(ctx, '#51387969');
  markers(ctx, v);
  const peak = Math.round(100 * (1 + v)), trough = 200 - peak;
  const intensity = f => 1 + v * Math.cos(tau * 3 * f);
  const x = 432 + 480 * p, y = 300 - 105 * intensity(p);
  label(ctx, 'Expected counts', 374, 36, white, 25);
  label(ctx, 'V = ' + v.toFixed(2), 922, 36, mint, 24, 'right');
  rect(ctx, 418, 67, 508, 252, '#030e20', 12, '#788fd05c');
  for (let i = 0; i <= 12; i++) {
    line(ctx, [[432 + i * 40, 79], [432 + i * 40, 308]], '#a0c0db28', 1);
  }
  for (const n of [0, 100, 200]) {
    const h = 300 - 1.05 * n;
    label(ctx, String(n), 409, h, haze, 20, 'right');
    line(ctx, [[430, h], [914, h]], '#afc7e265', 1, [4, 5]);
  }
  const curve = [];
  for (let i = 0; i <= 480; i++) {
    const t = intensity(i / 480);
    curve.push([432 + i, 300 - 105 * t]);
    rect(ctx, 432 + i, 337, 1, 33, 'rgba(86,255,214,' + t / 2 + ')');
  }
  polygon(ctx, [[432, 300], ...curve, [912, 300]], gradient(ctx, 0, 90, 0, 300, '#58eecc90', '#58eecc0b'));
  line(ctx, curve, '#2bf6d822', 11);
  line(ctx, curve, mint, 3);
  for (const [position, n, color] of [[592, peak, gold], [672, trough, violet]]) {
    const h = 300 - 1.05 * n;
    line(ctx, [[position, h], [position, 370]], color, 2, [5, 6]);
    dot(ctx, position, h, 7, color, '#0e1434', 2);
  }
  line(ctx, [[x, 77], [x, 370]], '#ffffffc2', 2);
  glow(ctx, x, y, 38, '#96ffecbb');
  dot(ctx, x, y, 5, white);
  for (const [left, title, n, color] of [[376, 'Peak bin', peak, gold], [657, 'Dip bin', trough, violet]]) {
    rect(ctx, left, 395, 267, 62, '#00081980', 10, color + '44');
    dot(ctx, left + 20, 424, 6, color);
    label(ctx, title, left + 37, 425, white, 21);
    label(ctx, String(n), left + 245, 425, color, 30, 'right');
  }
  return 'Peak bin ' + peak + ' · dip bin ' + trough + ' · scan ' + Math.round(intensity(p) * 100);
}

export const interferenceModels = [
  {
    id: 'slits', file: 'intro-quantum-physics', section: 'qp-slits',
    title: 'One photon at a time',
    caption: 'The wavefronts are a sketch. Each dot is one simulated detection on a screen 2 m away. The curve predicts where 500 nm photons are likely to land, assuming a flat envelope.',
    tryIt: 'Run the exposure, then double the slit separation from 0.25 to 0.50 mm. How many bright bands fit in the same space?',
    label: 'Slit separation', min: .1, max: .5, step: .05, initial: .25,
    format: d => d.toFixed(2) + ' mm', draw: slits,
  },
  {
    id: 'which-path', file: 'intro-quantum-physics', section: 'qp-paths',
    title: 'What the path markers remember',
    caption: 'The arrows represent the two marker states. Their overlap sets the visibility V. The white cursor scans the expected counts across the same screen, with equal beams and a flat envelope.',
    tryIt: 'Set the overlap to 0.50. Then make the records fully distinguishable. What happens to the darkest stripe?',
    label: 'Path marker overlap', min: 0, max: 1, step: .05, initial: 1,
    format: v => v.toFixed(2), draw: paths,
  },
];
