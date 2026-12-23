// Real amplitudes in |00⟩, |01⟩, |10⟩, |11⟩ order. A is the first bit.
export function circuitState(gates) {
  const h = Math.SQRT1_2;
  let state = [1, 0, 0, 0];
  for (const gate of gates) {
    const [a, b, c, d] = state;
    switch (gate) {
      case 'HA': state = [(a+c)*h, (b+d)*h, (a-c)*h, (b-d)*h]; break;
      case 'HB': state = [(a+b)*h, (a-b)*h, (c+d)*h, (c-d)*h]; break;
      case 'XA': state = [c, d, a, b]; break;
      case 'XB': state = [b, a, d, c]; break;
      case 'ZA': state = [a, b, -c, -d]; break;
      case 'ZB': state = [a, -b, c, -d]; break;
      case 'AB': state = [a, b, d, c]; break;
      case 'BA': state = [a, d, c, b]; break;
      default: throw new RangeError('Unknown circuit gate');
    }
  }
  // Keep a phase flip on an empty branch from displaying as −0.
  return state.map(amp => amp === 0 ? 0 : amp);
}
