import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Color, Quaternion, Vector3 } from 'three/webgpu';
import type { WeaponSpec } from '../shared/config';
import type { Impacts } from '../world/impacts';
import type { Plants } from '../world/plants';
import { upAt } from '../shared/up';
import { advance } from './ballistics';
import { aimRay } from '../world/rays';

/** enough for all rounds that are in the air at once */
export const ROUND_POOL = 48;

/** The flight of the rounds of pistol and rifle, and what they hit. Drawn by `shot-view.ts`. */
export function createShots(
  rapier: typeof RAPIER, world: RAPIER.World,
  impacts: Pick<Impacts, 'bullet' | 'wood' | 'fruit'>, plants: Pick<Plants, 'hit' | 'isNotPlant'>,
) {
  const rounds = Array.from({ length: ROUND_POOL }, () => ({
    position: new Vector3(), direction: new Vector3(), velocity: new Vector3(),
    /** from the eye to the barrel tip, where the round is seen to start */
    offset: new Vector3(),
    travelled: 0, covered: 0, spec: null as WeaponSpec | null, shooter: null as RAPIER.Collider | null,
  }));
  let next = 0;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  const step = new Vector3(), normal = new Vector3(), up = new Vector3();
  const fruitColor = new Color();

  return {
    /** all rounds; one is in the air while it has a `spec` */
    rounds: rounds as readonly Readonly<(typeof rounds)[number]>[],
    /** `muzzle` leads from the eye to the barrel tip, in world directions */
    fire(spec: WeaponSpec, eye: Vector3, aim: Quaternion, shooter: RAPIER.Collider, muzzle: Vector3): void {
      const jitter = (): number => (Math.random() - 0.5) * 2 * spec.spread;
      const round = rounds[next++ % ROUND_POOL]!;
      round.position.copy(eye);
      round.velocity.set(jitter(), jitter(), -1).normalize().applyQuaternion(aim).multiplyScalar(spec.muzzleSpeed);
      round.offset.copy(muzzle);
      round.travelled = round.covered = 0;
      round.spec = spec;
      round.shooter = shooter;
    },
    update(seconds: number): void {
      for (const round of rounds) {
        const { spec, shooter, position, direction } = round;
        if (!spec || !shooter) continue;
        const length = advance(step, round.velocity, spec.gravity, seconds, upAt(position, up)).length();
        if (length === 0) continue;
        direction.copy(step).divideScalar(length);
        // plants are tested as drawn, thin twigs included, so their colliders do not count here
        const hit = world.castRayAndGetNormal(
          aimRay(ray, position, direction), length, true, undefined, undefined, shooter, undefined, plants.isNotPlant,
        );
        const wood = plants.hit(position, direction, hit ? hit.timeOfImpact : length);
        const covered = wood?.distance ?? hit?.timeOfImpact ?? length;
        position.addScaledVector(direction, covered);
        round.travelled += covered;
        round.covered = covered;
        if (wood) {
          round.spec = null;
          normal.copy(direction).negate();
          const power = spec.isAutomatic ? 1 : 0.8;
          // its juice, once it bursts, is the plant's own
          if (wood.isFruit) impacts.fruit(wood.point, normal, power, fruitColor.set(wood.fruitColor!));
          else impacts.wood(wood.point, normal, power);
          wood.strike();
        } else if (hit) {
          round.spec = null;
          normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
          // a triangle hit from behind reports the normal away from the shooter
          if (normal.dot(direction) > 0) normal.negate();
          impacts.bullet(position, normal, direction, spec.isAutomatic ? 1 : 0.8, hit.collider, spec.shotsPerHole!);
        } else if (round.travelled > spec.range) round.spec = null;
      }
    },
  };
}

export type Shots = ReturnType<typeof createShots>;
