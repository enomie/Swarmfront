import { describe, expect, it } from 'vitest';
import type { Crater } from '../terrain/blasts';
import { blastedDensity } from './blasted-density';
import { MAX_DEPTH, PLANET_RADIUS } from './density';

/** on the far side of the planet, where y is negative */
const crater = (depth: number): Crater => ({ kind: 'crater', x: 0, y: -(PLANET_RADIUS - depth), z: 0, radius: 3 });

describe('blastedDensity', () => {
  it('blasts a hollow anywhere round the planet', () => {
    const { y } = crater(30);
    expect(blastedDensity(1, [])(0, y, 0)).not.toBeLessThan(0);
    expect(blastedDensity(1, [crater(30)])(0, y, 0)).toBeLessThan(0);
  });

  it('leaves the bottom layer whole', () => {
    const { y } = crater(MAX_DEPTH);
    expect(blastedDensity(1, [crater(MAX_DEPTH)])(0, y, 0)).toBeGreaterThan(0);
  });
});
