import { anchor } from '../shared/anchor';
import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Vector3, type Quaternion } from 'three/webgpu';

type Point = { x: number; y: number; z: number };

/** how far above the eyes rock still counts as cover, in meters */
const COVER_RANGE = 40;

/** Moves a ray without new objects; without a direction it keeps its own. */
export function aimRay(ray: RAPIER.Ray, origin: Point, direction?: Point): RAPIER.Ray {
  // `origin` is a place of the planet, the physics works from the anchor
  ray.origin.x = origin.x - anchor.x;
  ray.origin.y = origin.y - anchor.y;
  ray.origin.z = origin.z - anchor.z;
  if (direction) {
    ray.dir.x = direction.x;
    ray.dir.y = direction.y;
    ray.dir.z = direction.z;
  }
  return ray;
}

/** The point seen from `from` when looking along `look`; the end of the range if nothing is there. */
export function createSight(rapier: typeof RAPIER, world: RAPIER.World) {
  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  const direction = new Vector3();
  return (from: Vector3, look: Quaternion, range: number, shooter: RAPIER.Collider, out: Vector3): Vector3 => {
    direction.set(0, 0, -1).applyQuaternion(look);
    const hit = world.castRay(aimRay(ray, from, direction), range, true, undefined, undefined, shooter);
    return out.copy(from).addScaledVector(direction, hit?.timeOfImpact ?? range);
  };
}

/** Whether rock is overhead, seen from the eyes of a soldier. Plants are no roof. */
export function createRockCheck(rapier: typeof RAPIER, world: RAPIER.World, isNotPlant: (collider: RAPIER.Collider) => boolean) {
  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  return (eye: Point, up: Point, soldier: RAPIER.Collider): boolean =>
    world.castRay(aimRay(ray, eye, up), COVER_RANGE, true, undefined, undefined, soldier, undefined, isNotPlant) !== null;
}

/** What lies below `from` along `down`, plants not counted; null if there is nothing within `reach`. */
export function createGroundCast(rapier: typeof RAPIER, world: RAPIER.World, isNotPlant: (collider: RAPIER.Collider) => boolean) {
  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  return (from: Point, down: Point, reach: number, except?: RAPIER.Collider): RAPIER.RayIntersection | null => world.castRayAndGetNormal(
    aimRay(ray, from, down), reach, true, rapier.QueryFilterFlags.EXCLUDE_SENSORS, undefined, except, undefined, isNotPlant,
  );
}
