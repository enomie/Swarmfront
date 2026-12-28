import { describe, expect, it } from 'vitest';
import type { Crater } from '../terrain/blasts';
import { ground, PLANET_RADIUS } from './density';
import { createSkyLight } from './sky-light';

describe('sky light of the planet', () => {
  /** on the far side, where up is -y */
  const surface = -(PLANET_RADIUS + ground(0, -PLANET_RADIUS, 0).height);

  it('is full above the ground and gone in a closed hollow', () => {
    expect(createSkyLight([], [0, surface, 0])(0, surface - 30, 0, 0, -1, 0)).toBeGreaterThan(0.9);
    const hollow: Crater = { kind: 'crater', x: 0, y: surface + 20, z: 0, radius: 3 };
    // on the floor of the hollow, its up pointing away from the centre
    expect(createSkyLight([hollow], [0, surface, 0])(0, surface + 23, 0, 0, -1, 0)).toBeLessThan(0.1);
  });
});
