import { Vector3 } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { advance } from '../weapon/ballistics';
import { makeWorldRound, upAt } from './up';

describe('up', () => {
  afterEach(() => makeWorldRound(false));

  it('is +y on flat ground and away from the centre on a planet', () => {
    expect(upAt({ x: 5, y: 0, z: 0 }, new Vector3()).toArray()).toEqual([0, 1, 0]);
    makeWorldRound();
    expect(upAt({ x: 5, y: 0, z: 0 }, new Vector3()).toArray()).toEqual([1, 0, 0]);
  });

  it('lets a projectile drop towards the ground of its place', () => {
    makeWorldRound();
    const step = advance(new Vector3(), new Vector3(0, 100, 0), 10, 1, upAt({ x: 5, y: 0, z: 0 }, new Vector3()));
    expect(step.x).toBeCloseTo(-5);
    expect(step.y).toBeCloseTo(100);
  });
});
