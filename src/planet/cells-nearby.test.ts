import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createCellsNearby } from './cells';
import { PLANET_RADIUS } from './density';

describe('cells nearby', () => {
  it('gathers the first time, after some way and when forced', () => {
    const nearby = createCellsNearby(32, 100);
    const at = (x: number): Vector3 => new Vector3(x, PLANET_RADIUS, 0);
    expect(nearby(at(0))!.length).toBeGreaterThan(0);
    expect(nearby(at(20))).toBeNull();
    expect(nearby(at(20), true)).not.toBeNull();
    expect(nearby(at(50))).not.toBeNull();
  });
});
