import test from 'node:test';
import assert from 'node:assert/strict';
import { circuitState } from '../models/circuit-state.mjs';

const h = Math.SQRT1_2;
function check(gates, expected) {
  const actual = circuitState(gates);
  assert.equal(actual.length, 4);
  expected.forEach((amp, i) => {
    assert.ok(Math.abs(actual[i] - amp) < 1e-12, gates.join(' ') + ' amplitude ' + i);
  });
}

test('A is the high bit and independent Hadamards spread both qubits evenly', () => {
  check([], [1, 0, 0, 0]);
  check(['XA'], [0, 0, 1, 0]);
  check(['XB'], [0, 1, 0, 0]);
  check(['HA'], [h, 0, h, 0]);
  check(['HB'], [h, h, 0, 0]);
  check(['HA', 'HB'], [.5, .5, .5, .5]);
});

test('either CNOT direction prepares a Bell pair with the matching control', () => {
  check(['HA', 'AB'], [h, 0, 0, h]);
  check(['HB', 'BA'], [h, 0, 0, h]);
  check(['HA', 'BA'], [h, 0, h, 0]);
  check(['HB', 'AB'], [h, h, 0, 0]);
  check(['HA', 'AB', 'AB', 'HA'], [1, 0, 0, 0]);
});

test('a relative phase changes the result of applying H again on both sides', () => {
  assert.deepEqual(circuitState(['ZA', 'ZB']), [1, 0, 0, 0]);
  check(['HA', 'AB', 'HA', 'HB'], [h, 0, 0, h]);
  for (const phase of ['ZA', 'ZB']) {
    check(['HA', 'AB', phase], [h, 0, 0, -h]);
    check(['HA', 'AB', phase, 'HA', 'HB'], [0, h, h, 0]);
  }
  check(['HA', 'HB', 'ZA'], [.5, .5, -.5, -.5]);
  check(['HA', 'HB', 'ZB'], [.5, -.5, .5, -.5]);
});

test('total probability stays one and reversing the gates recovers the input', () => {
  const gates = ['XA', 'HA', 'AB', 'ZB', 'HB', 'BA', 'XB', 'ZA'];
  for (let i = 1; i <= gates.length; i++) {
    const prefix = gates.slice(0, i);
    const total = circuitState(prefix).reduce((sum, amp) => sum + amp * amp, 0);
    assert.ok(Math.abs(total - 1) < 1e-12);
    check([...prefix, ...prefix.slice().reverse()], [1, 0, 0, 0]);
  }
});

test('unknown gates fail even within a valid sequence', () => {
  assert.throws(() => circuitState(['HA', 'ZZ', 'AB']), RangeError);
});

test('the cup experiment reads the relation from A and leaves the helper in |−⟩', () => {
  const prepare = ['XB', 'HB', 'HA'];
  // These four circuits implement the oracle tables 00, 01, 10, 11.
  check([...prepare, 'HA'], [h, -h, 0, 0]);
  check([...prepare, 'AB', 'HA'], [0, 0, h, -h]);
  check([...prepare, 'AB', 'XB', 'HA'], [0, 0, -h, h]);
  check([...prepare, 'XB', 'HA'], [-h, h, 0, 0]);
});
