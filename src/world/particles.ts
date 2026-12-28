import type RAPIER from '@dimforge/rapier3d-simd-compat';
import {
  AdditiveBlending, BoxGeometry, Group, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, TetrahedronGeometry, Vector3,
} from 'three/webgpu';
import { upAt } from '../shared/up';
import { createInstanceBatch } from './instance-batch';
import { aimRay } from './rays';

export type ParticleKind = 'spark' | 'chip' | 'grain';

interface Particle {
  /** where and how large it is */
  body: Object3D;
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
        const body = new Object3D();
        body.visible = false;
        return { body, velocity: new Vector3(), age: 0, life: 0, size: 0, isResting: false };
      });
      const batch = createInstanceBatch(geometry, material, pool);
      root.add(batch.mesh);
      return [kind, { items, batch, next: 0 }];
    }),
  ) as unknown as Record<ParticleKind, { items: Particle[]; batch: ReturnType<typeof createInstanceBatch>; next: number }>;

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const direction = new Vector3(), up = new Vector3();

  return {
    root,
    emit(kind: ParticleKind, at: Vector3, velocity: Vector3, size: number, life: number): void {
      const pool = pools[kind];
      const particle = pool.items[pool.next++ % pool.items.length]!;
      particle.body.position.copy(at);
      particle.body.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      particle.body.scale.setScalar(size);
      particle.body.visible = true;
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
          const { x, y, z } = particle.body.position;
          if (!particle.isResting || Math.hypot(x - center.x, y - center.y, z - center.z) > radius) continue;
          particle.isResting = false;
          particle.velocity.set(0, 0, 0);
        }
      }
    },
    update(seconds: number): void {
      for (const [kind, { items, batch }] of Object.entries(pools) as [ParticleKind, (typeof pools)[ParticleKind]][]) {
        for (const particle of items) {
          const { body, velocity } = particle;
          if (!body.visible) continue;
          particle.age += seconds;
          const left = 1 - particle.age / particle.life;
          if (left <= 0) {
            body.visible = false;
            continue;
          }
          if (particle.isResting) {
            body.scale.setScalar(particle.size * Math.min(1, left * 4));
            continue;
          }
          velocity.addScaledVector(upAt(body.position, up), -GRAVITY * seconds);
          const length = velocity.length() * seconds;
          if (kind === 'chip' && length > 0) {
            direction.copy(velocity).normalize();
            const hit = world.castRay(aimRay(ray, body.position, direction), length, true);
            if (hit) {
              body.position.addScaledVector(direction, hit.timeOfImpact);
              particle.isResting = true;
              continue;
            }
          }
          body.position.addScaledVector(velocity, seconds);
          if (kind === 'spark') {
            // a streak along the flight
            direction.copy(velocity).normalize();
            body.quaternion.setFromUnitVectors(FORWARD, direction);
            body.scale.set(1, 1, Math.min(0.5, velocity.length() * 0.025) * left);
          } else {
            body.rotation.x += seconds * 9;
            body.scale.setScalar(particle.size * Math.min(1, left * 3));
          }
        }
        for (const { body } of items) if (body.visible) batch.add(body);
        batch.show();
      }
    },
  };
}
