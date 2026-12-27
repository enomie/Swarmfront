import type RAPIER from '@dimforge/rapier3d-simd-compat';
import {
  AdditiveBlending, BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, SphereGeometry, Vector3,
} from 'three/webgpu';
import { RIFLE } from '../shared/config';

const POOL = 24;
const TRACER_LIFE = 0.06;
const IMPACT_LIFE = 0.5;

/** Hitscan shots into the Rapier world, with tracers and dust where they land. */
export function createShots(rapier: typeof RAPIER, world: RAPIER.World) {
  const root = new Group();
  const tracerGeometry = new BoxGeometry(0.025, 0.025, 1);
  const tracerMaterial = new MeshBasicNodeMaterial({ color: 0xffe2a0, transparent: true, blending: AdditiveBlending });
  const dustGeometry = new SphereGeometry(1, 8, 6);
  const effects = Array.from({ length: POOL }, () => {
    const tracer = new Mesh(tracerGeometry, tracerMaterial);
    const dust = new Mesh(dustGeometry, new MeshBasicNodeMaterial({ color: 0xc9a476, transparent: true, depthWrite: false }));
    tracer.visible = dust.visible = false;
    root.add(tracer, dust);
    return { tracer, dust, age: Infinity };
  });
  let next = 0;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  const direction = new Vector3(), end = new Vector3(), muzzle = new Vector3();

  return {
    root,
    fire(camera: PerspectiveCamera, shooter: RAPIER.Collider): void {
      const jitter = (): number => (Math.random() - 0.5) * 2 * RIFLE.spread;
      direction.set(jitter(), jitter(), -1).normalize().applyQuaternion(camera.quaternion);
      Object.assign(ray.origin, { x: camera.position.x, y: camera.position.y, z: camera.position.z });
      Object.assign(ray.dir, { x: direction.x, y: direction.y, z: direction.z });
      const distance = world.castRay(ray, RIFLE.range, true, undefined, undefined, shooter)?.timeOfImpact;
      end.copy(camera.position).addScaledVector(direction, distance ?? RIFLE.range);

      // where the muzzle of the view model appears in the world
      muzzle.set(0.14, -0.13, -0.9).applyQuaternion(camera.quaternion).add(camera.position);
      const effect = effects[next++ % POOL]!;
      effect.age = 0;
      const length = muzzle.distanceTo(end);
      effect.tracer.position.copy(muzzle).lerp(end, 0.5);
      effect.tracer.lookAt(end);
      effect.tracer.scale.z = length;
      effect.tracer.visible = length > 1;
      effect.dust.position.copy(end);
      effect.dust.visible = distance !== undefined;
    },
    update(seconds: number): void {
      for (const effect of effects) {
        effect.age += seconds;
        if (effect.age > TRACER_LIFE) effect.tracer.visible = false;
        if (effect.age > IMPACT_LIFE) effect.dust.visible = false;
        if (!effect.dust.visible) continue;
        const t = effect.age / IMPACT_LIFE;
        effect.dust.scale.setScalar(0.08 + t * 0.45);
        (effect.dust.material as MeshBasicNodeMaterial).opacity = 0.7 * (1 - t);
      }
    },
  };
}
