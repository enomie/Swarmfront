import type RAPIER from '@dimforge/rapier3d-simd-compat';
import {
  Color, ConeGeometry, Group, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, PointLight, SphereGeometry, Vector3,
} from 'three/webgpu';
import { ROCKET_SPEED, WEAPONS } from '../shared/config';
import type { Dust } from '../world/dust';
import type { Impacts } from '../world/impacts';

const POOL = 6;
const BLAST_SECONDS = 0.55;
const SMOKE = new Color(0x8d877f);

/** Flying projectiles of the launcher, with smoke trail and explosion. */
export function createRockets(rapier: typeof RAPIER, world: RAPIER.World, dust: Dust, impacts: Impacts) {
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
  const core = new Mesh(ball.geometry, new MeshBasicNodeMaterial({ color: 0xfff6d0, transparent: true }));
  ball.visible = core.visible = false;
  root.add(ball, core, light);
  let next = 0, blast = Infinity;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  const target = new Vector3(), at = new Vector3(), normal = new Vector3();
  /** where the last rocket went off, until it is collected */
  let detonation: Vector3 | null = null;
  const where = new Vector3();

  const explode = (point: Vector3, surfaceNormal: Vector3): void => {
    blast = 0;
    detonation = where.copy(point);
    // lifted off the surface, or half of the fireball is buried
    ball.position.copy(point).addScaledVector(surfaceNormal, 0.8);
    core.position.copy(ball.position);
    light.position.copy(ball.position);
    impacts.explosion(point, surfaceNormal);
  };

  return {
    root,
    /** the point of a new explosion, once */
    takeDetonation(): Vector3 | null {
      const point = detonation;
      detonation = null;
      return point;
    },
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
        const hit = world.castRayAndGetNormal(ray, step, true, undefined, undefined, shooter);
        position.addScaledVector(rocket.direction, hit ? hit.timeOfImpact : step);
        rocket.travelled += step;
        dust.puff({ at: position, size: [0.15, 0.8], life: 0.6, opacity: 0.5, color: SMOKE });
        if (hit || rocket.travelled > WEAPONS.launcher.range) {
          rocket.mesh.visible = false;
          if (hit) normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
          else normal.copy(rocket.direction).negate();
          if (normal.dot(rocket.direction) > 0) normal.negate();
          explode(position, normal);
        }
      }
      blast += seconds;
      const t = blast / BLAST_SECONDS;
      ball.visible = t < 1;
      core.visible = t < 0.4;
      light.intensity = t < 1 ? 500 * (1 - t) : 0;
      if (t >= 1) return;
      ball.scale.setScalar(1 + 4.2 * Math.sqrt(t));
      core.scale.setScalar(0.8 + 4 * t);
      (ball.material as MeshBasicNodeMaterial).opacity = 0.9 * (1 - t);
      (core.material as MeshBasicNodeMaterial).opacity = Math.max(0, 1 - t * 2.5);
    },
  };
}
