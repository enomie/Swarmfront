import type RAPIER from '@dimforge/rapier3d-simd-compat';
import {
  AdditiveBlending, BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, TetrahedronGeometry, Vector3,
} from 'three/webgpu';

export type ParticleKind = 'spark' | 'chip' | 'grain';

interface Particle {
  mesh: Mesh;
  velocity: Vector3;
  age: number;
  life: number;
  size: number;
  isResting: boolean;
}

const GRAVITY = 14;
const FORWARD = new Vector3(0, 0, 1);

/** Small flying things with gravity: sparks, rock chips and sand grains. Chips come to rest on the ground. */
export function createParticles(rapier: typeof RAPIER, world: RAPIER.World) {
  const root = new Group();
  const looks = {
    spark: {
      pool: 120,
      geometry: new BoxGeometry(0.018, 0.018, 1),
      material: new MeshBasicNodeMaterial({ color: 0xffb648, transparent: true, blending: AdditiveBlending, depthWrite: false }),
    },
    chip: { pool: 140, geometry: new TetrahedronGeometry(1), material: new MeshStandardNodeMaterial({ color: 0x6b4a34, flatShading: true }) },
    grain: { pool: 160, geometry: new TetrahedronGeometry(1), material: new MeshStandardNodeMaterial({ color: 0xdcb47e, flatShading: true }) },
  };
  const pools = Object.fromEntries(
    Object.entries(looks).map(([kind, { pool, geometry, material }]) => {
      const items = Array.from({ length: pool }, () => {
        const mesh = new Mesh(geometry, material);
        mesh.visible = false;
        root.add(mesh);
        return { mesh, velocity: new Vector3(), age: 0, life: 0, size: 0, isResting: false };
      });
      return [kind, { items, next: 0 }];
    }),
  ) as unknown as Record<ParticleKind, { items: Particle[]; next: number }>;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const direction = new Vector3();

  return {
    root,
    emit(kind: ParticleKind, at: Vector3, velocity: Vector3, size: number, life: number): void {
      const pool = pools[kind];
      const particle = pool.items[pool.next++ % pool.items.length]!;
      particle.mesh.position.copy(at);
      particle.mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      particle.mesh.scale.setScalar(size);
      particle.mesh.visible = true;
      particle.velocity.copy(velocity);
      particle.age = 0;
      particle.life = life;
      particle.size = size;
      particle.isResting = false;
    },
    /** lets resting pieces fall whose ground was blasted away */
    wake(center: { x: number; y: number; z: number }, radius: number): void {
      for (const { items } of Object.values(pools)) {
        for (const particle of items) {
          const { x, y, z } = particle.mesh.position;
          if (!particle.isResting || Math.hypot(x - center.x, y - center.y, z - center.z) > radius) continue;
          particle.isResting = false;
          particle.velocity.set(0, 0, 0);
        }
      }
    },
    update(seconds: number): void {
      for (const [kind, { items }] of Object.entries(pools) as [ParticleKind, (typeof pools)[ParticleKind]][]) {
        for (const particle of items) {
          const { mesh, velocity } = particle;
          if (!mesh.visible) continue;
          particle.age += seconds;
          const left = 1 - particle.age / particle.life;
          if (left <= 0) {
            mesh.visible = false;
            continue;
          }
          if (particle.isResting) {
            mesh.scale.setScalar(particle.size * Math.min(1, left * 4));
            continue;
          }
          velocity.y -= GRAVITY * seconds;
          const length = velocity.length() * seconds;
          if (kind === 'chip' && length > 0) {
            direction.copy(velocity).normalize();
            Object.assign(ray.origin, { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z });
            Object.assign(ray.dir, { x: direction.x, y: direction.y, z: direction.z });
            const hit = world.castRay(ray, length, true);
            if (hit) {
              mesh.position.addScaledVector(direction, hit.timeOfImpact);
              particle.isResting = true;
              continue;
            }
          }
          mesh.position.addScaledVector(velocity, seconds);
          if (kind === 'spark') {
            // a streak along the flight
            direction.copy(velocity).normalize();
            mesh.quaternion.setFromUnitVectors(FORWARD, direction);
            mesh.scale.set(1, 1, Math.min(0.5, velocity.length() * 0.025) * left);
          } else {
            mesh.rotation.x += seconds * 9;
            mesh.scale.setScalar(particle.size * Math.min(1, left * 3));
          }
        }
      }
    },
  };
}
