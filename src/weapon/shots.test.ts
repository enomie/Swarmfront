import RAPIER from '@dimforge/rapier3d-simd-compat';
import { Quaternion, Vector3 } from 'three/webgpu';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { WEAPONS } from '../shared/config';
import { createShots } from './shots';

beforeAll(() => RAPIER.init());

describe('shots', () => {
  it('fly and hit without anything being drawn', () => {
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    const wall = world.createCollider(RAPIER.ColliderDesc.cuboid(5, 5, 0.5).setTranslation(0, 100, -10));
    const shooter = world.createCollider(RAPIER.ColliderDesc.ball(0.1).setTranslation(0, 100, 0));
    world.step();
    const impacts = { bullet: vi.fn(), wood: vi.fn(), fruit: vi.fn() };
    const shots = createShots(RAPIER, world, impacts, { hit: () => null, isNotPlant: () => true });
    shots.fire(WEAPONS.pistol, new Vector3(0, 100, 0), new Quaternion(), shooter, new Vector3());
    for (let n = 0; n < 60; n++) shots.update(1 / 60);
    expect(impacts.bullet).toHaveBeenCalledTimes(1);
    expect(impacts.bullet.mock.calls[0]![4].handle).toBe(wall.handle);
    expect(shots.rounds.every((round) => !round.spec)).toBe(true);
  });
});
