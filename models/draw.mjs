// Model drawings share a 960 × 480 coordinate space. No external artwork or fonts.
export const tau = 2 * Math.PI;
export function gradient(ctx, x1, y1, x2, y2, ...colors) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

export function rect(ctx, x, y, w, h, fill, radius = 0, stroke = null, width = 1) {
  ctx.beginPath();
  if (radius && ctx.roundRect) ctx.roundRect(x, y, w, h, radius);
  else ctx.rect(x, y, w, h);
  paint(ctx, fill, stroke, width);
}

export function dot(ctx, x, y, r, fill, stroke = null, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  paint(ctx, fill, stroke, width);
}

export function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x,y,0, x,y,r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  dot(ctx, x, y, r, g);
}

function paint(ctx, fill, stroke, width) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

function path(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
}
export function polygon(ctx, points, fill, stroke, width = 1) {
  path(ctx, points);
  ctx.closePath();
  paint(ctx, fill, stroke, width);
}
export function line(ctx, points, color, width = 2, dash = []) {
  path(ctx, points);
  if (dash.length) ctx.setLineDash(dash);
  paint(ctx, null, color, width);
  if (dash.length) ctx.setLineDash([]);
}
export function arrow(ctx, x, y, endX, endY, color, width = 3) {
  const angle = Math.atan2(endY - y, endX - x);
  const a = t => [endX - 13 * Math.cos(t), endY - 13 * Math.sin(t)];
  line(ctx, [[x, y], [endX, endY]], color, width);
  line(ctx, [a(angle - .55), [endX, endY], a(angle + .55)], color, width);
}

export function label(ctx, text, x, y, color = '#eff7ff', size = 22, align = 'left', weight = 600) {
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// Stable texture for seekable scenes. Repainting the same instant gives the same image.
export function noise(seed) {
  const v = Math.sin(seed * 78.233 + 5.546) * 43758.5453;
  return v - Math.floor(v);
}

export function grid(ctx, gap = 40) {
  rect(ctx, 0, 0, 960, 480, gradient(ctx, 0, 0, 960, 480, '#142a42', '#091323'));
  for (let i = 0; i < 960; i += gap) line(ctx, [[i,0],[i,480]], '#a5d5ff12', 1);
  for (let i = 0; i < 480; i += gap) line(ctx, [[0,i],[960,i]], '#a5d5ff12', 1);
}
