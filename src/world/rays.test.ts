import RAPIER from '@dimforge/rapier3d-simd-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { createRockCheck } from './rays';

beforeAll(async () => {
  await RAPIER.init();
});

describe('rock check', () => {
  it('takes rock overhead as cover, but not the branches of a plant', () => {
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    const soldier = world.createCollider(RAPIER.ColliderDesc.ball(0.4));
    const branch = world.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.2, 2).setTranslation(0, 5, 0));
    world.step();
    const isUnderRock = createRockCheck(RAPIER, world, (collider) => collider.handle !== branch.handle);
    const eye = { x: 0, y: 1, z: 0 }, up = { x: 0, y: 1, z: 0 };
    expect(isUnderRock(eye, up, soldier)).toBe(false);
    world.createCollider(RAPIER.ColliderDesc.cuboid(2, 1, 2).setTranslation(0, 10, 0));
    world.step();
    expect(isUnderRock(eye, up, soldier)).toBe(true);
  });
});
