// Track simultaneous values on a time plot while keeping the full curves visible.
const svgNamespace = 'http://www.w3.org/2000/svg';

function overlayElement(parent, tag, attributes) {
  const el = parent.ownerDocument.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  parent.append(el);
  return el;
}

export function wireTimeSeries(art) {
  const plots = new Map();
  for (const line of art.querySelectorAll('polyline.lw-time-series')) {
    // Sibling series use their shared parent's coordinate system.
    if (line.hasAttribute('transform')) continue;
    const points = Array.from(line.points, ({ x, y }) => ({ x, y }));
    if (points.length < 2 || points[0].x >= points[points.length - 1].x ||
        points.some((p, i) => !Number.isFinite(p.x) || !Number.isFinite(p.y) || (i && p.x < points[i - 1].x))) continue;
    const parent = line.parentElement;
    if (!plots.has(parent)) {
      const overlay = overlayElement(parent, 'g', { 'data-time-overlay': '', 'aria-hidden': 'true', 'pointer-events': 'none' });
      const cursor = overlayElement(overlay, 'line', {
        stroke: '#e8ecf1', 'stroke-opacity': '.65', 'stroke-width': '1.5', 'stroke-dasharray': '3 5',
      });
      plots.set(parent, { overlay, cursor, series: [], left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity });
    }
    const plot = plots.get(parent);
    // Keep labels painted above the moving guide.
    line.after(plot.overlay);
    const marker = overlayElement(plot.overlay, 'circle', {
      r: '5', fill: line.getAttribute('stroke') || '#7cc7ff', stroke: '#101923', 'stroke-width': '2',
    });
    plot.series.push({ points, marker });
    plot.left = Math.min(plot.left, points[0].x);
    plot.right = Math.max(plot.right, points[points.length - 1].x);
    for (const p of points) {
      plot.top = Math.min(plot.top, p.y);
      plot.bottom = Math.max(plot.bottom, p.y);
    }
    plot.cursor.setAttribute('y1', plot.top);
    plot.cursor.setAttribute('y2', plot.bottom);
  }
  return progress => {
    for (const { left, right, cursor, series } of plots.values()) {
      const x = left + progress * (right - left);
      cursor.setAttribute('x1', x);
      cursor.setAttribute('x2', x);
      for (const { points, marker } of series) {
        const visible = x >= points[0].x && x <= points[points.length - 1].x;
        marker.setAttribute('visibility', visible ? 'visible' : 'hidden');
        if (!visible) continue;
        // At a vertical step, use the value immediately after the change.
        const next = points.findIndex(p => p.x > x);
        const a = points[next === -1 ? points.length - 1 : next - 1];
        const b = points[next];
        const y = b ? a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x) : a.y;
        marker.setAttribute('cx', x);
        marker.setAttribute('cy', y);
      }
    }
  };
}
