import { fromAnchor } from '../../shared/anchor';
import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Quaternion, Vector3 } from 'three/webgpu';
import { capsulePose, SQUASH, woodCapsules, type PlantOrgan } from '../../plants/core';
import { PLANT } from '../../shared/config';
import { woodOf, type Wreck } from './plant-damage';

const UP = new Vector3(0, 1, 0);
/** how round the rim of a squat fruit is, as a share of its half height */
const RIM = 0.8;

/**
 * The solid parts of plants in the collision world: thick wood and, on trees, the fruits. It knows which colliders
 * are plants, so rays can tell them from the ground.
 */
export function createPlantColliders(
  rapier: typeof RAPIER, world: RAPIER.World,
  /** from plant space to the world */
  toWorld: (point: { x: number; y: number; z: number }) => Vector3, spaceTurn: Quaternion,
) {
  const handles = new Set<number>();
  const add = (desc: RAPIER.ColliderDesc): RAPIER.Collider => {
    const collider = world.createCollider(desc);
    handles.add(collider.handle);
    return collider;
  };

  /** a ball; a squat fruit is a rounded disc across the way it hangs */
  const fruitShape = ({ shape, size, direction }: PlantOrgan): RAPIER.ColliderDesc => {
    if (shape !== 'squat') return rapier.ColliderDesc.ball(size / 2);
    const half = (size / 2) * SQUASH, rim = half * RIM;
    return rapier.ColliderDesc.roundCylinder(half - rim, size / 2 - rim, rim)
      .setRotation(spaceTurn.clone().multiply(new Quaternion().setFromUnitVectors(UP, direction)));
  };

  return {
    isPlant: (collider: RAPIER.Collider): boolean => handles.has(collider.handle),
    isNotPlant: (collider: RAPIER.Collider): boolean => !handles.has(collider.handle),
    solidify(wreck: Wreck, hasSolidFruits: boolean): RAPIER.Collider[] {
      const colliders: RAPIER.Collider[] = [];
      for (const { nodes } of woodOf(wreck)) {
        for (const capsule of woodCapsules(nodes, PLANT.solidRadius)) {
          const { center, rotation, halfLength, radius } = capsulePose(capsule);
          const at = fromAnchor(toWorld(center));
          colliders.push(add(rapier.ColliderDesc.capsule(halfLength, radius)
            .setTranslation(at.x, at.y, at.z).setRotation(spaceTurn.clone().multiply(new Quaternion().copy(rotation)))));
        }
      }
      if (!hasSolidFruits) return colliders;
      for (const organ of wreck.plant?.organs ?? []) {
        const at = fromAnchor(toWorld(organ.position));
        colliders.push(add(fruitShape(organ).setTranslation(at.x, at.y, at.z)));
      }
      return colliders;
    },
    remove(colliders: readonly RAPIER.Collider[]): void {
      for (const collider of colliders) {
        handles.delete(collider.handle);
        world.removeCollider(collider, false);
      }
    },
  };
}
