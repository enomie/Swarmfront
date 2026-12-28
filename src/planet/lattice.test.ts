import { describe, expect, it } from 'vitest';
import { createLattice } from './lattice';

describe('lattice', () => {
  let computed = 0;
  const lattice = createLattice(4, 1, (x, y, z, out) => {
    computed++;
    out[0] = 2 * x - y + 3 * z;
  });
  const out = new Float64Array(1);

  it('interpolates between its points and computes each of them once', () => {
    for (let x = 0; x < 4; x++) lattice.read(x + 0.5, -2.5, 9, out);
    expect(out[0]).toBeCloseTo(2 * 3.5 + 2.5 + 27, 9);
    expect(computed).toBe(8);
  });

  it('bounds the values of a box', () => {
    expect(lattice.largest([0, 0, 0], [3, 3, 3], 0)).toBeGreaterThanOrEqual(2 * 3 + 9);
  });
});
