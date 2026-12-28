import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Quaternion, Vector3 } from 'three/webgpu';
import { GUIDE_TURN_RATE, WEAPONS } from '../shared/config';
import type { Impacts } from '../world/impacts';
import type { Plants } from '../world/plants';
import { upAt } from '../shared/up';
import { advance, steer } from './ballistics';
import { aimRay, createSight } from '../world/rays';

export const ROCKET_POOL = 6;

/** what is told about the flights, to show them; `index` names a rocket of the pool */
export interface RocketWitness {
  launched: (index: number, position: Vector3, target: Vector3) => void;
  flew: (index: number, position: Vector3, direction: Vector3) => void;
  exploded: (index: number, point: Vector3, normal: Vector3) => void;
}

/** The flight of the rockets of the launcher, and where they go off. Shown by `rocket-view.ts`. */
export function createRockets(
  rapier: typeof RAPIER, world: RAPIER.World,
  impacts: Pick<Impacts, 'explosion'>, plants: Pick<Plants, 'hit' | 'isNotPlant'>, witness: RocketWitness,
) {
  const rockets = Array.from({ length: ROCKET_POOL }, () => ({
    position: new Vector3(), velocity: new Vector3(), travelled: 0, isGuided: false, isFlying: false,
  }));
  let next = 0;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  const target = new Vector3(), normal = new Vector3();
  const step = new Vector3(), direction = new Vector3(), up = new Vector3();
  const sight = createSight(rapier, world);
  /** where the last rocket went off, until it is collected */
  let detonation: Vector3 | null = null;
  const where = new Vector3();

  return {
    /** the point of a new explosion, once */
    takeDetonation(): Vector3 | null {
      const point = detonation;
      detonation = null;
      return point;
    },
    /** `muzzle` leads from the eye to the launcher tip, in world directions */
    fire(eye: Vector3, aim: Quaternion, shooter: RAPIER.Collider, muzzle: Vector3, isGuided: boolean): void {
      // aim at what is under the crosshair, start at the tube
      sight(eye, aim, WEAPONS.launcher.range, shooter, target);
      const index = next++ % ROCKET_POOL;
      const rocket = rockets[index]!;
      rocket.position.copy(muzzle).add(eye);
      rocket.velocity.subVectors(target, rocket.position).setLength(WEAPONS.launcher.muzzleSpeed);
      rocket.travelled = 0;
      rocket.isGuided = isGuided;
      rocket.isFlying = true;
      witness.launched(index, rocket.position, target);
    },
    update(seconds: number, shooter: RAPIER.Collider, guide: Vector3 | null): void {
      rockets.forEach((rocket, index) => {
        if (!rocket.isFlying) return;
        const { position } = rocket;
        const isSteered = rocket.isGuided && guide !== null;
        if (isSteered) steer(rocket.velocity, position, guide, GUIDE_TURN_RATE, seconds);
        // the engine of a steered rocket holds it up
        const length = advance(step, rocket.velocity, isSteered ? 0 : WEAPONS.launcher.gravity, seconds, upAt(position, up)).length();
        direction.copy(step).normalize();
        const hit = world.castRayAndGetNormal(
          aimRay(ray, position, direction), length, true, undefined, undefined, shooter, undefined, plants.isNotPlant,
        );
        const wood = plants.hit(position, direction, hit ? hit.timeOfImpact : length);
        position.addScaledVector(direction, wood?.distance ?? hit?.timeOfImpact ?? length);
        rocket.travelled += length;
        witness.flew(index, position, direction);
        if (!wood && !hit && rocket.travelled <= WEAPONS.launcher.range) return;
        rocket.isFlying = false;
        if (hit && !wood) normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
        else normal.copy(direction).negate();
        if (normal.dot(direction) > 0) normal.negate();
        detonation = where.copy(position);
        witness.exploded(index, position, normal);
        impacts.explosion(position, normal, wood ? 'wood' : hit?.collider ?? null);
      });
    },
  };
}
