import { fromAnchor } from '../shared/anchor';
import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { SOLID_REACH } from '../shared/config';
import { distanceBetween } from '../shared/math';
import type { Obstacle } from './boulders';
import type { Position } from './density';
import { createLookAgain } from './look-again';

/** how far the viewer goes before the boulders are looked through again */
const LOOK_AGAIN = 4;

/** Makes the boulders around the viewer solid for the physics, all that are missing at once. */
export function createBoulderColliders(rapier: typeof RAPIER, world: RAPIER.World) {
  const colliders = new Map<RAPIER.Collider, Obstacle>();
  const look = createLookAgain(null, LOOK_AGAIN);
  let seenVersion = -1;

  return {
    isBoulder: (collider: RAPIER.Collider): boolean => colliders.has(collider),
    /** `version` counts the changes of the obstacles */
    update(viewer: Position, { obstacles, version }: { readonly obstacles: readonly Obstacle[]; readonly version: number }): void {
      if (!look.isDue(viewer, version !== seenVersion)) return;
      seenVersion = version;
      const [x, y, z] = viewer, here = { x, y, z };
      const wanted = new Set(obstacles.filter(({ center }) => distanceBetween(center, here) <= SOLID_REACH.boulder));
      for (const [collider, obstacle] of colliders) {
        // what is left in `wanted` after this has no collider yet
        if (wanted.delete(obstacle)) continue;
        world.removeCollider(collider, false);
        colliders.delete(collider);
      }
      for (const obstacle of wanted) {
        const { center, points } = obstacle;
        const desc = rapier.ColliderDesc.convexHull(points.map((value, at) => value - center.getComponent(at % 3)));
        const place = fromAnchor(center);
        if (desc) colliders.set(world.createCollider(desc.setTranslation(place.x, place.y, place.z)), obstacle);
      }
    },
  };
}
