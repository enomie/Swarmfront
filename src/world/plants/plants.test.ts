import RAPIER from '@dimforge/rapier3d-simd-compat';
import { Line3, Vector3 } from 'three/webgpu';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { growPlant, movePlant, placeOrgans } from '../../plants/core';
import { PLANT } from '../../shared/config';
import type { PlantSpot } from './plant-spot';
import { PLANT_SPECIES } from './plant-species';
import { planetRock } from '../../planet/material';
import { createPlants } from './plants';

/** where the group of the tests is looked at from */
const x = 16, z = 16, ground = 7000;
/** a great tree and some low growth on flat ground */
const spots = (): PlantSpot[] => (['greatTree', 'drySprout'] as const).map((species, i) => ({
  id: species, species, variant: 0, position: new Vector3(x, ground, z + i * 12), turn: 4.7724,
}));

describe('plants', () => {
  beforeAll(() => RAPIER.init());

  const create = () => {
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    const heard: string[] = [];
    const plants = createPlants(RAPIER, world, planetRock, (sound) => heard.push(sound));
    const [spot] = spots() as [PlantSpot];
    const load = (): void => {
      plants.add('tree', spots(), []);
      plants.setSolid('tree', true);
      world.step();
    };
    load();
    /** just above the foot, inside the stem */
    const stem = spot.position.clone().add(new Vector3(0, 0.8, 0));
    const isSolid = (point: Vector3): boolean => world.projectPoint(point, true)?.isInside ?? false;
    const run = (seconds: number): void => {
      for (let time = 0; time < seconds; time += 1 / 30) plants.update(1 / 30);
      world.step();
    };
    const shoot = () => plants.hit(stem.clone().add(new Vector3(8, 0, 0)), new Vector3(-1, 0, 0), 20);
    return { world, plants, load, stem, isSolid, run, shoot, heard };
  };

  it('passes a group of plants far from the shot with one look', () => {
    const { plants, stem } = create();
    const looks = vi.spyOn(Line3.prototype, 'closestPointToPoint');
    expect(plants.hit(stem.clone().add(new Vector3(0, 500, 0)), new Vector3(1, 0, 0), 20)).toBeNull();
    expect(looks).toHaveBeenCalledTimes(1);
    looks.mockRestore();
  });

  it('has solid stems only where the wood is thick', () => {
    const { world, stem, isSolid } = create();
    expect(isSolid(stem)).toBe(true);
    world.forEachCollider((collider) => expect((collider.shape as RAPIER.Capsule).radius).toBeGreaterThanOrEqual(PLANT.solidRadius - 1e-6));
    expect(PLANT_SPECIES.greatTree.isTree).toBe(true);
  });

  it('carries the soldier on the fruits of a tree, until they burst', () => {
    const { world, plants, run, heard } = create();
    const balls = (): RAPIER.Collider[] => {
      const found: RAPIER.Collider[] = [];
      world.forEachCollider((collider) => { if (collider.shape.type !== RAPIER.ShapeType.Capsule) found.push(collider); });
      return found;
    };
    const before = balls();
    expect(before.length).toBeGreaterThan(0);
    // the first one that no wood hides from below
    const strike = before.map((ball) => {
      const { x, y, z } = ball.translation();
      const from = new Vector3(x, y - 3, z);
      return plants.hit(from, new Vector3(0, 1, 0), 1);
    }).find((hit) => hit?.isFruit)!;
    for (let shot = 0; shot < 3; shot++) strike.strike();
    // two shots it holds out, the third bursts it
    expect(heard).toEqual(['fruitHit', 'fruitHit', 'fruitBurst']);
    run(0.1);
    expect(balls().length).toBeLessThan(before.length);
  });

  it('breaks under enough shots and stays broken when its patch comes back', () => {
    const { world, plants, load, stem, isSolid, shoot, run } = create();
    // some wood well above the foot, where the soldier's shot can still reach
    const high = stem.clone().add(new Vector3(8, 3.5, 0));
    const way = new Vector3(-1, 0, 0);
    const above = plants.hit(high, way, 20)!.point.addScaledVector(way, 0.3);
    expect(isSolid(above)).toBe(true);
    expect(shoot()).not.toBeNull();
    for (let shot = 0; shot < 60; shot++) shoot()?.strike();
    run(6);
    expect(isSolid(above)).toBe(false);
    const broken = world.colliders.len();
    plants.remove('tree');
    expect(world.colliders.len()).toBe(0);
    load();
    expect(world.colliders.len()).toBe(broken);
    expect(isSolid(above)).toBe(false);
  });

  it('has solid fruits on every tree, as flat as they look, and none on a shrub', () => {
    for (const species of ['greatTree', 'mediumTree', 'smallTree', 'drySprout'] as const) {
      const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
      const plants = createPlants(RAPIER, world, planetRock, () => {});
      plants.add('one', [{ ...spots()[0]!, species }], []);
      plants.setSolid('one', true);
      world.step();
      const fruits: RAPIER.Collider[] = [];
      world.forEachCollider((collider) => { if (collider.shape.type !== RAPIER.ShapeType.Capsule) fruits.push(collider); });
      expect(fruits.length > 0, species).toBe(species !== 'drySprout');
      if (species !== 'smallTree') continue;
      // a squat fruit is wider than high
      const { x, y, z } = fruits[0]!.translation();
      const down = new RAPIER.Ray({ x, y: y + 10, z }, { x: 0, y: -1, z: 0 });
      const side = new RAPIER.Ray({ x: x + 10, y, z }, { x: -1, y: 0, z: 0 });
      const height = 10 - fruits[0]!.castRay(down, 20, true), width = 10 - fruits[0]!.castRay(side, 20, true);
      expect(height / width).toBeLessThan(0.8);
    }
  });

  it('asks more shots for a tree fruit than for a shrub pod', () => {
    for (const name of ['greatTree', 'mediumTree', 'smallTree'] as const) {
      expect([2, 3]).toContain(PLANT_SPECIES[name].fruitHits);
    }
    expect('fruitHits' in PLANT_SPECIES.drySprout).toBe(false);
  });

  it('bursts a fruit that is shot, and it stays gone', () => {
    const { plants, load } = create();
    const [spot] = spots() as [PlantSpot];
    const { definition, scale } = PLANT_SPECIES.greatTree;
    const seed = spot.variant + 1;
    const nodes = growPlant(definition, seed, { point: new Vector3(), up: new Vector3(0, 1, 0), scale });
    const { organs } = movePlant({ nodes, leaves: [], organs: placeOrgans(nodes, definition, seed) }, spot.position, spot.turn);
    const fruit = [...organs!].sort((a, b) => a.position.y - b.position.y)[0]!;
    const below = fruit.position.clone().add(new Vector3(0, -fruit.size * 0.6, 0));
    const shoot = () => plants.hit(below, new Vector3(0, 1, 0), fruit.size * 0.3);
    expect(shoot()?.isFruit).toBe(true);
    shoot()!.strike();
    shoot()!.strike();
    // a tree fruit takes three shots
    expect(shoot()?.isFruit).toBe(true);
    shoot()!.strike();
    expect(shoot()?.isFruit ?? false).toBe(false);
    plants.remove('tree');
    load();
    expect(shoot()?.isFruit ?? false).toBe(false);
  });

  it('falls when its ground is blasted away, instead of vanishing', () => {
    const { plants, stem, isSolid, run, world } = create();
    const [{ position }] = spots() as [PlantSpot];
    plants.blast([{ kind: 'crater', x: position.x, y: position.y, z: position.z, radius: 2.9 }]);
    run(8);
    // higher than the lying stem is thick
    expect(isSolid(stem.clone().add(new Vector3(0, 7, 0)))).toBe(false);
    expect(world.colliders.len()).toBeGreaterThan(0);
  });

  it('counts a group as drawn only once the field with it is shown', () => {
    const { plants } = create();
    expect(plants.isDrawn('tree')).toBe(false);
    const before = plants.fieldsShown;
    plants.finish();
    expect(plants.isDrawn('tree')).toBe(true);
    expect(plants.fieldsShown).toBeGreaterThan(before);
    // loaded anew: the field on show does not have it yet
    plants.remove('tree');
    plants.add('tree', spots(), []);
    expect(plants.isDrawn('tree')).toBe(false);
  });
});
