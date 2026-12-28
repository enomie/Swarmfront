import RAPIER from '@dimforge/rapier3d-simd-compat';
import { IcosahedronGeometry, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Input } from '../app/input';
import { SOLDIER } from '../shared/config';
import { createWalker, type Footing } from './walker';

beforeAll(() => RAPIER.init());

const RADIUS = 60;
const FEET = SOLDIER.halfHeight + SOLDIER.radius;
const planet: Footing = {
  upAt: (position, out) => out.copy(position).normalize(),
  start: () => new Vector3(0, RADIUS + FEET + 1, 0),
  isLost: (position) => position.length() < RADIUS / 2,
  respawn: (position) => position.clone().setLength(RADIUS + FEET + 1),
};

/** a soldier on a small round planet, walking forwards while `keys.ahead` is 1 */
function setUp() {
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const ball = new IcosahedronGeometry(RADIUS, 40);
  const positions = ball.getAttribute('position').array as Float32Array;
  world.createCollider(RAPIER.ColliderDesc.trimesh(positions, Uint32Array.from({ length: positions.length / 3 }, (_, n) => n)));
  const keys = { ahead: 0 };
  const input = {
    look: { yaw: 0, pitch: 0 },
    axis: (positive: string) => (positive === 'KeyW' ? keys.ahead : 0),
    isDown: () => false,
    isShift: () => false,
  } as unknown as Input;
  const walker = createWalker(RAPIER, world, input, () => false, planet);
  const run = (seconds: number): void => {
    for (let n = 0; n < seconds * 60; n++) {
      world.step();
      walker.update(1 / 60);
    }
  };
  return { walker, keys, run };
}

describe('walker on a planet', () => {
  it('falls towards the centre and comes to rest', () => {
    const { walker, run } = setUp();
    run(3);
    expect(walker.position.length()).toBeCloseTo(RADIUS + FEET, 0);
    expect(walker.isGrounded()).toBe(true);
  });

  it('walks round to the far side and stays on the ground', () => {
    const { walker, keys, run } = setUp();
    run(2);
    keys.ahead = 1;
    run((Math.PI * RADIUS) / 4.5);
    expect(walker.position.y).toBeLessThan(-RADIUS * 0.9);
    expect(walker.position.length()).toBeCloseTo(RADIUS + FEET, 0);
  });

  it('gives a view angle that means the same after arriving there anew', () => {
    const { walker, keys, run } = setUp();
    run(2);
    keys.ahead = 1;
    walker.teleport(30, 45, 30);
    run(8);
    const forward = new Vector3(0, 0, -1).applyQuaternion(walker.frame);
    const yaw = walker.heading(0);
    walker.teleport(walker.position.x, walker.position.y, walker.position.z);
    const again = new Vector3(0, 0, -1).applyAxisAngle(new Vector3(0, 1, 0), yaw).applyQuaternion(walker.frame);
    expect(again.dot(forward)).toBeCloseTo(1, 4);
  });
});
