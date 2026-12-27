import { Color, Group, Sprite, SpriteNodeMaterial, Vector3 } from 'three/webgpu';
import { materialOpacity, texture, uv } from 'three/tsl';
import { dustTexture } from './dust-texture';

const POOL = 96;
export const DUST_SAND = new Color(0xcfa977);
export const DUST_CAVE = new Color(0x6f543c);

export interface Puff {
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
  const shape = texture(dustTexture, uv()).a;
  const puffs = Array.from({ length: POOL }, () => {
    const material = new SpriteNodeMaterial({ transparent: true, depthWrite: false });
    // multiplied with the opacity of the material, which fades each puff
    material.opacityNode = shape.mul(materialOpacity);
    const sprite = new Sprite(material);
    sprite.visible = false;
    root.add(sprite);
    return { sprite, material, velocity: new Vector3(), age: 0, life: 0, from: 0, to: 0, opacity: 0 };
  });
  let next = 0;

  return {
    root,
    puff({ at, velocity, size, life, opacity, color }: Puff): void {
      const puff = puffs[next++ % POOL]!;
      puff.sprite.position.copy(at);
      puff.velocity.set(0, 0, 0);
      if (velocity) puff.velocity.copy(velocity);
      [puff.from, puff.to] = size;
      puff.age = 0;
      puff.life = life;
      puff.opacity = opacity;
      puff.material.color.copy(color);
      puff.material.rotation = Math.random() * Math.PI * 2;
      puff.sprite.visible = true;
    },
    update(seconds: number): void {
      // dust is slowed by the air
      const drag = Math.exp(-3 * seconds);
      for (const puff of puffs) {
        if (!puff.sprite.visible) continue;
        puff.age += seconds;
        const t = puff.age / puff.life;
        if (t >= 1) {
          puff.sprite.visible = false;
          continue;
        }
        puff.velocity.multiplyScalar(drag);
        puff.sprite.position.addScaledVector(puff.velocity, seconds);
        puff.sprite.scale.setScalar(puff.from + (puff.to - puff.from) * Math.sqrt(t));
        puff.material.opacity = puff.opacity * (1 - t);
      }
    },
  };
}

export type Dust = ReturnType<typeof createDust>;
