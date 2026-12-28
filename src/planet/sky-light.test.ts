import { describe, expect, it } from 'vitest';
import type { Crater } from '../terrain/blasts';
import { ground, PLANET_RADIUS } from './density';
import { bakeSky, createSkyLight } from './sky-light';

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

describe('bakeSky', () => {
  const origin = [0, 0, 0] as const;
  // two vertices, one next to the new crater and one far from it
  const mesh = { positions: new Float32Array([1, 0, 0, 60, 0, 0]), normals: new Float32Array([0, 1, 0, 0, 1, 0]) };
  const before = { positions: mesh.positions, sky: new Float32Array([0.25, 0.5]) };
  const crater = { kind: 'crater' as const, x: 0, y: 0, z: 0, radius: 3 };

  it('keeps what a vertex out of reach of the new craters saw', () => {
    expect(Array.from(bakeSky(mesh, origin, () => 1, before, [crater]))).toEqual([1, 0.5]);
  });
  it('looks from every vertex that is new', () => {
    const moved = { ...mesh, positions: new Float32Array([1, 0, 0, 61, 0, 0]) };
    expect(Array.from(bakeSky(moved, origin, () => 1, before))).toEqual([0.25, 1]);
  });
});
