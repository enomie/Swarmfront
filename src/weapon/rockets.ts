import type RAPIER from '@dimforge/rapier3d-simd-compat';
import {
  Color, ConeGeometry, Group, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, PointLight, SphereGeometry, Vector3,
} from 'three/webgpu';
import { ROCKET_SPEED, WEAPONS } from '../shared/config';
import { DUST_SAND, type Dust } from '../world/dust';

const POOL = 6;
const BLAST_SECONDS = 0.35;
const SMOKE = new Color(0x8d877f);
const FIRE = new Color(0xff8a1f);

/** Flying projectiles of the launcher, with smoke trail and explosion. */
export function createRockets(rapier: typeof RAPIER, world: RAPIER.World, dust: Dust) {
  const root = new Group();
  const body = new ConeGeometry(0.08, 0.45, 10).rotateX(-Math.PI / 2);
  const paint = new MeshBasicNodeMaterial({ color: 0xffd27a });
  const rockets = Array.from({ length: POOL }, () => {
    const mesh = new Mesh(body, paint);
    mesh.visible = false;
    root.add(mesh);
    return { mesh, direction: new Vector3(), travelled: 0 };
  });
  const ball = new Mesh(new SphereGeometry(1, 14, 10), new MeshBasicNodeMaterial({ color: 0xffc36a, transparent: true }));
  const light = new PointLight(0xff9a3c, 0, 45, 1.5);
  ball.visible = false;
  root.add(ball, light);
  let next = 0, blast = Infinity;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  const target = new Vector3(), velocity = new Vector3(), at = new Vector3();

  const explode = (where: Vector3): void => {
    blast = 0;
    ball.position.copy(where);
    light.position.copy(where);
    for (let i = 0; i < 22; i++) {
      velocity.set(Math.random() - 0.5, Math.random() * 0.7 - 0.1, Math.random() - 0.5).normalize().multiplyScalar(5 + Math.random() * 9);
      const color = i < 6 ? FIRE : i < 14 ? SMOKE : DUST_SAND;
      dust.puff({ at: where, velocity, size: [0.6, 2.5 + Math.random() * 2], life: i < 6 ? 0.4 : 1.6, opacity: 0.75, color });
    }
  };

  return {
    root,
    /** `from` is the launcher tip in camera space */
    fire(camera: PerspectiveCamera, shooter: RAPIER.Collider, from: Vector3): void {
      // aim at what is under the crosshair, start at the tube
      at.set(0, 0, -1).applyQuaternion(camera.quaternion);
      Object.assign(ray.origin, { x: camera.position.x, y: camera.position.y, z: camera.position.z });
      Object.assign(ray.dir, { x: at.x, y: at.y, z: at.z });
      const hit = world.castRay(ray, WEAPONS.launcher.range, true, undefined, undefined, shooter);
      target.copy(camera.position).addScaledVector(at, hit?.timeOfImpact ?? WEAPONS.launcher.range);

      const rocket = rockets[next++ % POOL]!;
      rocket.mesh.position.copy(from).applyQuaternion(camera.quaternion).add(camera.position);
      rocket.direction.subVectors(target, rocket.mesh.position).normalize();
      rocket.mesh.lookAt(target);
      // the cone points to -z, `lookAt` turns +z towards the target
      rocket.mesh.rotateY(Math.PI);
      rocket.travelled = 0;
      rocket.mesh.visible = true;
    },
    update(seconds: number, shooter: RAPIER.Collider): void {
      for (const rocket of rockets) {
        if (!rocket.mesh.visible) continue;
        const { position } = rocket.mesh;
        const step = ROCKET_SPEED * seconds;
        Object.assign(ray.origin, { x: position.x, y: position.y, z: position.z });
        Object.assign(ray.dir, { x: rocket.direction.x, y: rocket.direction.y, z: rocket.direction.z });
        const hit = world.castRay(ray, step, true, undefined, undefined, shooter);
        position.addScaledVector(rocket.direction, hit ? hit.timeOfImpact : step);
        rocket.travelled += step;
        dust.puff({ at: position, size: [0.15, 0.8], life: 0.6, opacity: 0.5, color: SMOKE });
        if (hit || rocket.travelled > WEAPONS.launcher.range) {
          rocket.mesh.visible = false;
          explode(position);
        }
      }
      blast += seconds;
      const t = blast / BLAST_SECONDS;
      ball.visible = t < 1;
      light.intensity = t < 1 ? 400 * (1 - t) : 0;
      if (t >= 1) return;
      ball.scale.setScalar(0.5 + 2.8 * Math.sqrt(t));
      (ball.material as MeshBasicNodeMaterial).opacity = 1 - t;
    },
  };
}
