import type RAPIER from '@dimforge/rapier3d-simd-compat';
import {
  AdditiveBlending, BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, Vector3,
} from 'three/webgpu';
import type { WeaponSpec } from '../shared/config';
import type { Impacts } from '../world/impacts';

const POOL = 24;
const TRACER_LIFE = 0.06;

/** Hitscan shots into the Rapier world, with tracers and dust where they land. */
export function createShots(rapier: typeof RAPIER, world: RAPIER.World, impacts: Impacts) {
  const root = new Group();
  const tracerGeometry = new BoxGeometry(0.025, 0.025, 1);
  const tracerMaterial = new MeshBasicNodeMaterial({ color: 0xffe2a0, transparent: true, blending: AdditiveBlending });
  const effects = Array.from({ length: POOL }, () => {
    const tracer = new Mesh(tracerGeometry, tracerMaterial);
    tracer.visible = false;
    root.add(tracer);
    return { tracer, age: Infinity };
  });
  let next = 0;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  const direction = new Vector3(), end = new Vector3(), muzzle = new Vector3(), normal = new Vector3();

  return {
    root,
    /** `from` is the barrel tip in camera space */
    fire(spec: WeaponSpec, camera: PerspectiveCamera, shooter: RAPIER.Collider, from: Vector3): void {
      const jitter = (): number => (Math.random() - 0.5) * 2 * spec.spread;
      direction.set(jitter(), jitter(), -1).normalize().applyQuaternion(camera.quaternion);
      Object.assign(ray.origin, { x: camera.position.x, y: camera.position.y, z: camera.position.z });
      Object.assign(ray.dir, { x: direction.x, y: direction.y, z: direction.z });
      const hit = world.castRayAndGetNormal(ray, spec.range, true, undefined, undefined, shooter);
      const distance = hit?.timeOfImpact;
      end.copy(camera.position).addScaledVector(direction, distance ?? spec.range);

      muzzle.copy(from).applyQuaternion(camera.quaternion).add(camera.position);
      const effect = effects[next++ % POOL]!;
      effect.age = 0;
      const length = muzzle.distanceTo(end);
      effect.tracer.position.copy(muzzle).lerp(end, 0.5);
      effect.tracer.lookAt(end);
      effect.tracer.scale.z = length;
      effect.tracer.visible = length > 1;
      if (hit) {
        normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
        // a triangle hit from behind reports the normal away from the shooter
        if (normal.dot(direction) > 0) normal.negate();
        impacts.bullet(end, normal, direction, spec.isAutomatic ? 1 : 0.8);
      }
    },
    update(seconds: number): void {
      for (const effect of effects) {
        effect.age += seconds;
        if (effect.age > TRACER_LIFE) effect.tracer.visible = false;
      }
    },
  };
}
