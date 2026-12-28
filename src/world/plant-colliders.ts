import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Quaternion, type Vector3 } from 'three/webgpu';
import { capsulePose, woodCapsules } from '../spider-vendor/plants/core';
import { PLANT } from '../shared/config';
import { woodOf, type Wreck } from './plant-damage';

/**
 * The solid parts of plants in the collision world: thick wood and, on some, the fruits. It knows which colliders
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

  return {
    isPlant: (collider: RAPIER.Collider): boolean => handles.has(collider.handle),
    isNotPlant: (collider: RAPIER.Collider): boolean => !handles.has(collider.handle),
    solidify(wreck: Wreck, hasSolidFruits: boolean): RAPIER.Collider[] {
      const colliders: RAPIER.Collider[] = [];
      for (const { nodes } of woodOf(wreck)) {
        for (const capsule of woodCapsules(nodes, PLANT.solidRadius)) {
          const { center, rotation, halfLength, radius } = capsulePose(capsule);
          const at = toWorld(center);
          colliders.push(add(rapier.ColliderDesc.capsule(halfLength, radius)
            .setTranslation(at.x, at.y, at.z).setRotation(spaceTurn.clone().multiply(new Quaternion().copy(rotation)))));
        }
      }
      if (!hasSolidFruits) return colliders;
      for (const { position, size } of wreck.plant?.organs ?? []) {
        const at = toWorld(position);
        colliders.push(add(rapier.ColliderDesc.ball(size / 2).setTranslation(at.x, at.y, at.z)));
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
