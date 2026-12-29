import { Color, Group, Vector3 } from 'three/webgpu';
import { createSpriteBatch } from './sprite-batch';

const POOL = 96;
export const DUST_SAND = new Color(0xcfa977);
/** the clouds of shots on rock and over new craters */
export const DUST_BEIGE = new Color(0xbd945f);
export const DUST_CAVE = new Color(0x6f543c);

interface Puff {
  at: Vector3;
  velocity?: Vector3;
  /** diameter at the start and the end */
  size: [number, number];
  life: number;
  opacity: number;
  color: Color;
}

/** Dust clouds standing in the world, used by shot impacts and landings. */
export function createDust() {
  const root = new Group();
  const batch = createSpriteBatch(POOL);
  root.add(batch.sprite);
  const puffs = Array.from({ length: POOL }, () => ({
    at: new Vector3(), velocity: new Vector3(), color: new Color(), rotation: 0, age: 0, life: 0, from: 0, to: 0, opacity: 0,
  }));
  let next = 0;

  return {
    root,
    puff({ at, velocity, size, life, opacity, color }: Puff): void {
      const puff = puffs[next++ % POOL]!;
      puff.at.copy(at);
      puff.velocity.set(0, 0, 0);
      if (velocity) puff.velocity.copy(velocity);
      [puff.from, puff.to] = size;
      puff.age = 0;
      puff.life = life;
      puff.opacity = opacity;
      puff.color.copy(color);
      puff.rotation = Math.random() * Math.PI * 2;
    },
    update(seconds: number): void {
      // dust is slowed by the air
      const drag = Math.exp(-3 * seconds);
      for (const puff of puffs) {
        if (puff.age >= puff.life) continue;
        puff.age += seconds;
        const t = puff.age / puff.life;
        if (t >= 1) continue;
        puff.velocity.multiplyScalar(drag);
        puff.at.addScaledVector(puff.velocity, seconds);
        batch.add(puff.at, puff.from + (puff.to - puff.from) * Math.sqrt(t), puff.rotation, puff.color, puff.opacity * (1 - t));
      }
      batch.show();
    },
  };
}

export type Dust = ReturnType<typeof createDust>;
