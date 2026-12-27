import type RAPIER from '@dimforge/rapier3d-simd-compat';
import {
  Color, ConeGeometry, Group, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, PointLight, Quaternion, Vector3,
} from 'three/webgpu';
import type { Audio } from '../audio/game-audio';
import { GUIDE_TURN_RATE, WEAPONS } from '../shared/config';
import type { Dust } from '../world/dust';
import { blastGlow } from '../world/fire-timing';
import type { Impacts } from '../world/impacts';
import { advance, steer } from './ballistics';

const POOL = 6;
const SMOKE = new Color(0x8d877f);

/** Flying projectiles of the launcher, with smoke trail and explosion. */
export function createRockets(rapier: typeof RAPIER, world: RAPIER.World, dust: Dust, impacts: Impacts, audio: Audio) {
  const root = new Group();
  const body = new ConeGeometry(0.08, 0.45, 10).rotateX(-Math.PI / 2);
  const paint = new MeshBasicNodeMaterial({ color: 0xffd27a });
  const rockets = Array.from({ length: POOL }, () => {
    const mesh = new Mesh(body, paint);
    mesh.visible = false;
    root.add(mesh);
    return { mesh, velocity: new Vector3(), travelled: 0, isGuided: false, engine: null as ReturnType<Audio['playAt']> };
  });
  const light = new PointLight(0xff8a2c, 0, 55, 1.5);
  root.add(light);
  let next = 0, blast = Infinity;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  const target = new Vector3(), at = new Vector3(), normal = new Vector3();
  const step = new Vector3(), direction = new Vector3();
  /** where the last rocket went off, until it is collected */
  let detonation: Vector3 | null = null;
  const where = new Vector3();

  const explode = (point: Vector3, surfaceNormal: Vector3, isHit: boolean): void => {
    blast = 0;
    detonation = where.copy(point);
    // lifted off the surface, or half of the fireball is buried
    light.position.copy(point).addScaledVector(surfaceNormal, 1.5);
    impacts.explosion(point, surfaceNormal, isHit);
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
    fire(camera: PerspectiveCamera, shooter: RAPIER.Collider, from: Vector3, aim: Quaternion, isGuided: boolean): void {
      // aim at what is under the crosshair, start at the tube
      at.set(0, 0, -1).applyQuaternion(aim);
      Object.assign(ray.origin, { x: camera.position.x, y: camera.position.y, z: camera.position.z });
      Object.assign(ray.dir, { x: at.x, y: at.y, z: at.z });
      const hit = world.castRay(ray, WEAPONS.launcher.range, true, undefined, undefined, shooter);
      target.copy(camera.position).addScaledVector(at, hit?.timeOfImpact ?? WEAPONS.launcher.range);

      const rocket = rockets[next++ % POOL]!;
      rocket.mesh.position.copy(from).applyQuaternion(camera.quaternion).add(camera.position);
      rocket.velocity.subVectors(target, rocket.mesh.position).setLength(WEAPONS.launcher.muzzleSpeed);
      rocket.mesh.lookAt(target);
      // the cone points to -z, `lookAt` turns +z towards the target
      rocket.mesh.rotateY(Math.PI);
      rocket.travelled = 0;
      rocket.isGuided = isGuided;
      rocket.mesh.visible = true;
      // the pool is reused: a rocket still in flight loses its sound
      rocket.engine?.stop();
      rocket.engine = audio.playAt('rocketEngine', rocket.mesh.position, { loop: true });
    },
    update(seconds: number, shooter: RAPIER.Collider, guide: Vector3 | null): void {
      for (const rocket of rockets) {
        if (!rocket.mesh.visible) continue;
        const { position } = rocket.mesh;
        const isSteered = rocket.isGuided && guide !== null;
        if (isSteered) steer(rocket.velocity, position, guide, GUIDE_TURN_RATE, seconds);
        // the engine of a steered rocket holds it up
        const length = advance(step, rocket.velocity, isSteered ? 0 : WEAPONS.launcher.gravity, seconds).length();
        direction.copy(step).normalize();
        Object.assign(ray.origin, { x: position.x, y: position.y, z: position.z });
        Object.assign(ray.dir, { x: direction.x, y: direction.y, z: direction.z });
        const hit = world.castRayAndGetNormal(ray, length, true, undefined, undefined, shooter);
        position.addScaledVector(direction, hit ? hit.timeOfImpact : length);
        rocket.travelled += length;
        // the nose follows the arc; the cone points to -z, `lookAt` turns +z towards the target
        rocket.mesh.lookAt(target.copy(position).sub(direction));
        rocket.engine?.setPosition(position.toArray());
        dust.puff({ at: position, size: [0.15, 0.8], life: 0.6, opacity: 0.5, color: SMOKE });
        if (hit || rocket.travelled > WEAPONS.launcher.range) {
          rocket.mesh.visible = false;
          rocket.engine?.stop();
          rocket.engine = null;
          if (hit) normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
          else normal.copy(direction).negate();
          if (normal.dot(direction) > 0) normal.negate();
          explode(position, normal, hit !== null);
        }
      }
      blast += seconds;
      light.intensity = 700 * blastGlow(blast);
    },
  };
}
