import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Vector3 } from 'three/webgpu';
import { upAt } from '../shared/up';
import type { Plants } from '../world/plants/plants';
import { aimRay } from '../world/rays';
import { advance } from './ballistics';

/** One tick of a projectile in flight, round or rocket: it falls, and ends at the first thing in its way. */
export function createFlight(rapier: typeof RAPIER, world: RAPIER.World, plants: Pick<Plants, 'hit' | 'isNotPlant'>) {
  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  const step = new Vector3(), up = new Vector3(), normal = new Vector3();

  /**
   * Moves `position` and bends `velocity`; `direction` is set to the way flown. `length` is that of the whole tick,
   * `covered` that up to what was hit. `wood` is a hit plant, `hit` anything else in the way; `normal` then faces
   * the shooter and holds until the next call. Null if it did not move.
   */
  return (position: Vector3, velocity: Vector3, gravity: number, seconds: number, shooter: RAPIER.Collider, direction: Vector3) => {
    const length = advance(step, velocity, gravity, seconds, upAt(position, up)).length();
    if (length === 0) return null;
    direction.copy(step).divideScalar(length);
    // plants are tested as drawn, thin twigs included, so their colliders do not count here
    const hit = world.castRayAndGetNormal(
      aimRay(ray, position, direction), length, true, undefined, undefined, shooter, undefined, plants.isNotPlant,
    );
    const wood = plants.hit(position, direction, hit ? hit.timeOfImpact : length);
    const covered = wood?.distance ?? hit?.timeOfImpact ?? length;
    position.addScaledVector(direction, covered);
    if (hit && !wood) normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
    else normal.copy(direction).negate();
    // a triangle hit from behind reports the normal away from the shooter
    if (normal.dot(direction) > 0) normal.negate();
    return { length, covered, wood, hit, normal };
  };
}
