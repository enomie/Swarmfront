import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Color, Group, Vector3 } from 'three/webgpu';
import { createDecals } from './decals';
import { DUST_SAND, type Dust } from './dust';
import { createParticles, type ParticleKind } from './particles';
import { surfaceKind } from './surface';

const ROCK_DUST = new Color(0x9a7455);
const SMOKE = new Color(0x8d877f);
const FIRE = new Color(0xff8a1f);

/** What shots and explosions leave behind, depending on sand or rock. */
export function createImpacts(rapier: typeof RAPIER, world: RAPIER.World, dust: Dust) {
  const root = new Group();
  const particles = createParticles(rapier, world);
  const holes = createDecals(rapier, world, 80, 1, 14);
  const scorches = createDecals(rapier, world, 8, 10, 30);
  root.add(particles.root, holes.root, scorches.root);
  const velocity = new Vector3(), at = new Vector3();

  /** throws `count` particles into the half space around `direction` */
  const spray = (
    kind: ParticleKind, from: Vector3, direction: Vector3, count: number, speed: number, scatter: number, size: number, life: number,
  ): void => {
    for (let i = 0; i < count; i++) {
      velocity.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * scatter)
        .add(direction).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      at.copy(from).addScaledVector(direction, 0.05);
      particles.emit(kind, at, velocity, size * (0.5 + Math.random()), life * (0.6 + Math.random() * 0.7));
    }
  };
  const bounce = new Vector3(), upward = new Vector3();

  return {
    root,
    /** `power` scales with the weapon */
    bullet(point: Vector3, normal: Vector3, incoming: Vector3, power: number): void {
      if (surfaceKind(normal.y) === 'sand') {
        upward.set(0, 1.6, 0).add(normal).normalize();
        spray('grain', point, upward, Math.round(9 * power), 5 * power, 0.35, 0.028, 0.7);
        at.copy(point).addScaledVector(normal, 0.1);
        velocity.copy(upward).multiplyScalar(3.5 * power);
        dust.puff({ at, velocity, size: [0.12, 0.7 * power], life: 0.55, opacity: 0.85, color: DUST_SAND });
        holes.add(point, normal, 0.2 * power, 0x6a4a2c, 0.55);
        return;
      }
      // sparks fly off where the bullet would bounce
      bounce.copy(incoming).reflect(normal).add(normal).normalize();
      spray('spark', point, bounce, Math.round(9 * power), 12, 0.6, 1, 0.25);
      spray('chip', point, normal, Math.round(4 * power), 4, 0.7, 0.03, 2.5);
      at.copy(point).addScaledVector(normal, 0.1);
      dust.puff({ at, size: [0.1, 0.6 * power], life: 0.6, opacity: 0.7, color: ROCK_DUST });
      holes.add(point, normal, 0.17 * power, 0x140c07, 0.95);
    },
    explosion(point: Vector3, normal: Vector3): void {
      const isSand = surfaceKind(normal.y) === 'sand';
      const ground = isSand ? DUST_SAND : ROCK_DUST;
      for (let i = 0; i < 34; i++) {
        velocity.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
          .addScaledVector(normal, 0.7).multiplyScalar(5 + Math.random() * 11);
        const color = i < 10 ? FIRE : i < 20 ? SMOKE : ground;
        const size: [number, number] = [0.7, 3 + Math.random() * 3];
        dust.puff({ at: point, velocity, size, life: i < 10 ? 0.45 : 1.6 + Math.random(), opacity: 0.75, color });
      }
      spray('spark', point, normal, 40, 22, 1, 1.5, 0.55);
      spray('chip', point, normal, 34, 11, 0.8, 0.13, 6);
      if (isSand) spray('grain', point, normal, 60, 12, 0.7, 0.06, 1.3);
      scorches.add(point, normal, 5, 0x170f0a, 0.85);
    },
    update(seconds: number): void {
      particles.update(seconds);
      holes.update(seconds);
      scorches.update(seconds);
    },
  };
}

export type Impacts = ReturnType<typeof createImpacts>;
