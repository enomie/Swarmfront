import RAPIER from '@dimforge/rapier3d-simd-compat';
import { Color, InstancedMesh, Mesh, Vector3 } from 'three/webgpu';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDecals } from './decals';
import { createDust } from './dust';
import { createFire } from './fire';
import { createParticles } from './particles';

beforeAll(async () => {
  await RAPIER.init();
});

const UP = new Vector3(0, 1, 0);
const at = new Vector3(0, 0, 0);
const createWorld = (): RAPIER.World => new RAPIER.World({ x: 0, y: 0, z: 0 });

/** each shown object is one draw call */
const draws = (root: { children: { visible: boolean }[] }): number => root.children.filter((child) => child.visible).length;

describe('effects share their draw calls', () => {
  it('draws all particles of a kind at once', () => {
    const particles = createParticles(RAPIER, createWorld());
    expect(draws(particles.root)).toBe(0);
    for (let i = 0; i < 200; i++) particles.emit('grain', at, UP, 0.05, 1);
    particles.update(0.01);
    expect(draws(particles.root)).toBe(1);
    expect((particles.root.children.find((child) => child.visible) as InstancedMesh).count).toBe(160);
    particles.update(5);
    expect(draws(particles.root)).toBe(0);
  });

  it('draws an explosion with a handful of calls', () => {
    const fire = createFire();
    expect(draws(fire.root)).toBe(0);
    fire.explode(at, UP, 0);
    fire.burst(at, UP, 1);
    fire.update(0.05);
    // flames and cores, each fine and coarse, and the flashes
    expect(draws(fire.root)).toBeLessThanOrEqual(5);
    fire.update(5);
    expect(draws(fire.root)).toBe(0);
  });

  it('draws all dust at once', () => {
    const dust = createDust();
    for (let i = 0; i < 50; i++) dust.puff({ at, size: [1, 2], life: 1, opacity: 1, color: new Color(1, 1, 1) });
    dust.update(0.01);
    expect(draws(dust.root)).toBe(1);
    dust.update(5);
    expect(draws(dust.root)).toBe(0);
  });

  it('draws all marks of a kind at once', () => {
    const world = createWorld();
    world.createCollider(RAPIER.ColliderDesc.cuboid(5, 1, 5).setTranslation(0, -1, 0));
    world.step();
    const decals = createDecals(RAPIER, world, 20, 4, 10);
    expect(draws(decals.root)).toBe(0);
    for (let i = 0; i < 30; i++) decals.add(at, UP, 0.5, 0x000000, 1);
    expect(draws(decals.root)).toBe(1);
    expect(decals.root.children).toHaveLength(1);
    decals.update(11);
    expect(draws(decals.root)).toBe(0);
    expect((decals.root.children[0] as Mesh).geometry.getIndex()!.array.every((index) => index === 0)).toBe(true);
  });
});
