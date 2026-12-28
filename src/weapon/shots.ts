import type RAPIER from '@dimforge/rapier3d-simd-compat';
import {
  AdditiveBlending, BoxGeometry, Group, MeshBasicNodeMaterial, Object3D, PerspectiveCamera, Quaternion, Vector3,
} from 'three/webgpu';
import type { WeaponSpec } from '../shared/config';
import type { Impacts } from '../world/impacts';
import type { Plants } from '../world/plants';
import { upAt } from '../shared/up';
import { advance } from './ballistics';
import { createInstanceBatch } from '../world/instance-batch';
import { aimRay } from '../world/rays';

/** enough for all rounds that are in the air at once */
const POOL = 48;
const TRACER_LENGTH = 6;
/** the path starts at the eye; over this distance the tracer moves from the barrel onto it */
const BLEND_DISTANCE = 8;

/** Flying rounds of pistol and rifle, drawn as tracers, with dust where they land. */
export function createShots(rapier: typeof RAPIER, world: RAPIER.World, impacts: Impacts, plants: Pick<Plants, 'hit' | 'isNotPlant'>) {
  const root = new Group();
  const tracerGeometry = new BoxGeometry(0.025, 0.025, 1);
  const tracerMaterial = new MeshBasicNodeMaterial({ color: 0xffe2a0, transparent: true, blending: AdditiveBlending });
  const tracers = createInstanceBatch(tracerGeometry, tracerMaterial, POOL);
  root.add(tracers.mesh);
  const rounds = Array.from({ length: POOL }, () => {
    const tracer = new Object3D();
    tracer.visible = false;
    return {
      tracer, position: new Vector3(), velocity: new Vector3(), offset: new Vector3(),
      travelled: 0, spec: null as WeaponSpec | null, shooter: null as RAPIER.Collider | null,
    };
  });
  let next = 0;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  const step = new Vector3(), direction = new Vector3(), head = new Vector3(), tail = new Vector3(), normal = new Vector3(), up = new Vector3();

  return {
    root,
    /** `from` is the barrel tip in camera space */
    fire(spec: WeaponSpec, camera: PerspectiveCamera, shooter: RAPIER.Collider, from: Vector3, aim: Quaternion): void {
      const jitter = (): number => (Math.random() - 0.5) * 2 * spec.spread;
      const round = rounds[next++ % POOL]!;
      round.position.copy(camera.position);
      round.velocity.set(jitter(), jitter(), -1).normalize().applyQuaternion(aim).multiplyScalar(spec.muzzleSpeed);
      round.offset.copy(from).applyQuaternion(camera.quaternion);
      round.travelled = 0;
      round.spec = spec;
      round.shooter = shooter;
      round.tracer.visible = false;
    },
    update(seconds: number): void {
      for (const round of rounds) {
        const { spec, shooter, position, tracer } = round;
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
        if (wood) {
          round.spec = null;
          tracer.visible = false;
          // a fruit only bursts into its juice
          if (!wood.isFruit) impacts.wood(wood.point, normal.copy(direction).negate(), spec.isAutomatic ? 1 : 0.8);
          wood.strike();
          continue;
        }
        if (hit) {
          round.spec = null;
          tracer.visible = false;
          normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
          // a triangle hit from behind reports the normal away from the shooter
          if (normal.dot(direction) > 0) normal.negate();
          impacts.bullet(position, normal, direction, spec.isAutomatic ? 1 : 0.8, hit.collider);
          continue;
        }
        if (round.travelled > spec.range) {
          round.spec = null;
          tracer.visible = false;
          continue;
        }
        const behind = Math.min(TRACER_LENGTH, round.travelled);
        head.copy(position).addScaledVector(round.offset, Math.max(0, 1 - round.travelled / BLEND_DISTANCE));
        tail.copy(position).addScaledVector(direction, -behind)
          .addScaledVector(round.offset, Math.max(0, 1 - (round.travelled - behind) / BLEND_DISTANCE));
        tracer.position.copy(tail).lerp(head, 0.5);
        tracer.lookAt(head);
        tracer.scale.z = tail.distanceTo(head);
        tracer.visible = true;
      }
      for (const { tracer } of rounds) if (tracer.visible) tracers.add(tracer);
      tracers.show();
    },
  };
}
