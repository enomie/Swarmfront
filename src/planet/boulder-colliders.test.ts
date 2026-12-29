import RAPIER from '@dimforge/rapier3d-simd-compat';
import { BoxGeometry, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { createBoulderColliders } from './boulder-colliders';

beforeAll(() => RAPIER.init());

const points = new BoxGeometry(2, 2, 2).translate(5, 1902, 5).getAttribute('position').array as Float32Array;
const center = new Vector3(5, 1902, 5);

function setUp() {
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  return { world, colliders: createBoulderColliders(RAPIER, world) };
}

describe('boulder colliders', () => {
  it('makes near boulders solid and lets far and gone ones go', () => {
    const { world, colliders } = setUp();
    const boulders = { obstacles: [{ center, points }], version: 1 };
    colliders.update([5, 1904, 5], boulders);
    expect(colliders.isBoulder(world.colliders.getAll()[0]!)).toBe(true);
    colliders.update([500, 1904, 5], boulders);
    expect(world.colliders.len()).toBe(0);
    colliders.update([5, 1904, 5], boulders);
    colliders.update([5, 1904, 5], { obstacles: [], version: 2 });
    expect(world.colliders.len()).toBe(0);
  });

  it('looks through them only after a few steps or a change of them', () => {
    const { world, colliders } = setUp();
    let reads = 0;
    const obstacle = { get center() { reads++; return center; }, points };
    colliders.update([5, 1904, 5], { obstacles: [obstacle], version: 1 });
    reads = 0;
    colliders.update([5.5, 1904, 5], { obstacles: [obstacle], version: 1 });
    expect(reads).toBe(0);
    colliders.update([12, 1904, 5], { obstacles: [obstacle], version: 1 });
    expect(reads).toBeGreaterThan(0);
    reads = 0;
    colliders.update([12, 1904, 5], { obstacles: [obstacle], version: 2 });
    expect(reads).toBeGreaterThan(0);
    expect(world.colliders.len()).toBe(1);
  });
});
