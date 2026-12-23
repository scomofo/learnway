// Follow the authored geometry in its own SVG coordinate system. The base
// stroke stays visible throughout, including on reversal and random seeks.
const svgNamespace = 'http://www.w3.org/2000/svg';

function element(parent, tag, attrs) {
  const node = parent.ownerDocument.createElementNS(svgNamespace, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}

export function wireTraces(art) {
  const traces = [];
  for (const route of art.querySelectorAll('path.lw-trace, polyline.lw-trace, line.lw-trace')) {
    let length;
    try { length = route.getTotalLength(); } catch { continue; }
    if (!Number.isFinite(length) || length <= 0) continue;

    const overlay = element(route.parentElement, 'g', {
      'data-trace-overlay': '', 'aria-hidden': 'true', 'pointer-events': 'none', visibility: 'hidden',
    });
    // Place the highlight immediately above its route, under subsequent labels.
    route.after(overlay);
    if (route.hasAttribute('transform')) overlay.setAttribute('transform', route.getAttribute('transform'));
    const trail = route.cloneNode(false);
    for (const attr of ['class', 'id', 'aria-label', 'transform']) trail.removeAttribute(attr);
    trail.setAttribute('data-trace-trail', '');
    trail.setAttribute('fill', 'none');
    trail.setAttribute('stroke', '#f2fbff');
    trail.setAttribute('stroke-width', '3');
    trail.setAttribute('stroke-linecap', 'round');
    trail.setAttribute('stroke-opacity', '0.9');
    overlay.append(trail);
    const colour = route.getAttribute('stroke');
    const glow = element(overlay, 'circle', {
      r: '12', fill: colour && colour !== 'none' ? colour : '#7cc7ff', opacity: '0.45',
    });
    const tip = element(overlay, 'circle', {
      'data-trace-tip': '', r: '5', fill: '#f2fbff', stroke: '#101923', 'stroke-width': '1.5',
    });
    traces.push({ route, length, overlay, trail, glow, tip });
  }
  if (!traces.length) return () => {};
  return progress => {
    const fraction = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
    for (const { route, length, overlay, trail, glow, tip } of traces) {
      const distance = fraction * length;
      let point;
      try { point = route.getPointAtLength(distance); } catch { /* A detached or empty path can throw. */ }
      if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) {
        overlay.setAttribute('visibility', 'hidden');
        continue;
      }
      overlay.removeAttribute('visibility');
      // A single dash follows the tip. Its gap spans the entire route so it
      // cannot wrap around to the start when scrubbing near the end.
      const tail = Math.min(distance, length * 0.16, 72);
      trail.setAttribute('stroke-dasharray', `${tail} ${length}`);
      trail.setAttribute('stroke-dashoffset', tail - distance);
      for (const dot of [glow, tip]) {
        dot.setAttribute('cx', point.x);
        dot.setAttribute('cy', point.y);
      }
    }
  };
}
