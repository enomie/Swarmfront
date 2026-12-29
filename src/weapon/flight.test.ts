import RAPIER from '@dimforge/rapier3d-simd-compat';
import { Vector3 } from 'three/webgpu';
import { beforeAll, describe, expect, it } from 'vitest';
import { createFlight } from './flight';

beforeAll(() => RAPIER.init());

function setUp(wood: { distance: number } | null = null) {
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  world.createCollider(RAPIER.ColliderDesc.cuboid(5, 5, 0.5).setTranslation(0, 100, -10));
  const shooter = world.createCollider(RAPIER.ColliderDesc.ball(0.1).setTranslation(0, 100, 0));
  world.step();
  const fly = createFlight(RAPIER, world, { hit: () => wood as never, isNotPlant: () => true });
  const position = new Vector3(0, 100, 0), direction = new Vector3();
  const flown = fly(position, new Vector3(0, 0, -20), 0, 1, shooter, direction);
  return { flown: flown!, position, direction };
}

describe('flight', () => {
  it('ends at the ground in its way, whose normal faces the shooter', () => {
    const { flown, position } = setUp();
    expect(flown.length).toBeCloseTo(20);
    expect(position.z).toBeCloseTo(-9.5);
    expect(flown.normal.z).toBeCloseTo(1);
  });

  it('ends at a plant before the ground', () => {
    const { flown, position } = setUp({ distance: 4 });
    expect(position.z).toBeCloseTo(-4);
    expect(flown.covered).toBe(4);
    expect(flown.normal.z).toBeCloseTo(1);
  });
});
