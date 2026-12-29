import RAPIER from '@dimforge/rapier3d-simd-compat';
import { BoxGeometry, Group, Mesh, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { WEAPONS } from '../shared/config';
import { BLOCK_CELLS } from './blocks';
import { createGroundColliders } from './ground-colliders';

beforeAll(() => RAPIER.init());

/** a block at the north pole, its ground a slab whose top is at y = 1901 */
function block(step: number): Mesh {
  const mesh = new Mesh(new BoxGeometry(20, 2, 20).translate(10, 1900, 10));
  mesh.userData.block = { origin: [0, 1900 - BLOCK_CELLS / 2, 0], step };
  return mesh;
}

function setUp(...meshes: Mesh[]) {
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const terrain = new Group().add(...meshes);
  const colliders = createGroundColliders(RAPIER, world, terrain);
  const down = new RAPIER.Ray({ x: 5, y: 1910, z: 5 }, { x: 0, y: -1, z: 0 });
  /** height of the ground the physics sees below (5, 5) */
  const ground = (): number | null => {
    world.step();
    const hit = world.castRay(down, 20, true);
    return hit ? 1910 - hit.timeOfImpact : null;
  };
  return { world, terrain, colliders, ground };
}

describe('ground colliders', () => {
  it('gives fine blocks near the viewer a solid ground', () => {
    const { colliders, ground } = setUp(block(1));
    colliders.update([5, 1902, 5]);
    expect(ground()).toBeCloseTo(1901, 2);
  });

  it('takes coarse blocks too, which shots reach, and leaves out far ones', () => {
    const coarse = setUp(block(2));
    coarse.colliders.update([5, 1902, 5]);
    expect(coarse.ground()).toBeCloseTo(1901, 2);
    const far = setUp(block(1));
    far.colliders.update([500, 1902, 5]);
    expect(far.ground()).toBeNull();
  });

  it('keeps the ground solid as far as the rifle shoots', () => {
    const { colliders, ground } = setUp(block(2));
    colliders.update([BLOCK_CELLS * 2 + WEAPONS.rifle.range - 2, 1902, 5]);
    expect(ground()).toBeCloseTo(1901, 2);
  });

  it('makes near boulders solid and lets far ones go', () => {
    const { world, colliders, ground } = setUp();
    const points = new BoxGeometry(2, 2, 2).translate(5, 1902, 5).getAttribute('position').array as Float32Array;
    const boulder = { center: new Vector3(5, 1902, 5), points };
    colliders.update([5, 1904, 5], [boulder]);
    expect(ground()).toBeCloseTo(1903, 2);
    const [rock] = world.colliders.getAll();
    expect(colliders.isBoulder(rock!)).toBe(true);
    colliders.update([500, 1904, 5], [boulder]);
    expect(world.colliders.len()).toBe(0);
  });

  it('takes a collider away when its block goes or is left behind', () => {
    const { world, terrain, colliders } = setUp(block(1));
    colliders.update([5, 1902, 5]);
    colliders.update([500, 1902, 5]);
    expect(world.colliders.len()).toBe(0);
    colliders.update([5, 1902, 5]);
    terrain.clear();
    colliders.update([5, 1902, 5]);
    expect(world.colliders.len()).toBe(0);
  });

  it('looks through the boulders only after a few steps or a change of them', () => {
    const { colliders } = setUp();
    let reads = 0;
    const center = new Vector3(5, 1902, 5);
    const points = new BoxGeometry(2, 2, 2).translate(5, 1902, 5).getAttribute('position').array as Float32Array;
    const obstacles = [{ get center() { reads++; return center; }, points }];
    colliders.update([5, 1904, 5], obstacles);
    reads = 0;
    colliders.update([5.5, 1904, 5], obstacles);
    expect(reads).toBe(0);
    colliders.update([12, 1904, 5], obstacles);
    expect(reads).toBeGreaterThan(0);
    reads = 0;
    obstacles.push(obstacles[0]!);
    colliders.update([12, 1904, 5], obstacles);
    expect(reads).toBeGreaterThan(0);
  });

  it('looks through the blocks only after a step or a change of them', () => {
    const mesh = block(1);
    let reads = 0;
    const place = mesh.userData.block;
    Object.defineProperty(mesh.userData, 'block', { get: () => (reads++, place) });
    const { colliders, terrain } = setUp(mesh);
    colliders.update([5, 1902, 5]);
    colliders.update([5, 1902, 5]);
    reads = 0;
    colliders.update([5.2, 1902, 5]);
    expect(reads).toBe(0);
    colliders.update([9, 1902, 5]);
    expect(reads).toBeGreaterThan(0);
    reads = 0;
    terrain.add(block(2));
    colliders.update([9, 1902, 5]);
    expect(reads).toBeGreaterThan(0);
  });
});
