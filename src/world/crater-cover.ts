import { Group, Vector3 } from 'three/webgpu';
import type { Crater } from '../terrain/blasts';
import { DUST_BEIGE } from './dust';
import { createSpriteBatch } from './sprite-batch';

/** puffs of one cloud: one in the middle, the others around it */
const PUFFS = 11;
/** clouds at once; a further one takes the place of the oldest */
const CLOUDS = 6;
/** how far the cloud reaches, in crater radii */
const REACH = 1.35;
/** each puff is thin, only together do they hide the ground */
const OPACITY = 0.5;
/** seconds to swell, so the flash of the blast is still seen */
const GROW_SECONDS = 0.2;
/** seconds to die away once the crater shows */
const FADE_SECONDS = 1.2;
/** a crater that has not shown by then is given up on */
const LONGEST_HOLD = 8;

/** A dust cloud over a new crater until the rebuilt ground is shown. */
export function createCraterCover() {
  const root = new Group();
  root.name = 'craterCover';
  const batch = createSpriteBatch(PUFFS * CLOUDS);
  root.add(batch.sprite);
  const clouds = Array.from({ length: CLOUDS }, () => ({
    center: new Vector3(), age: 0, fading: FADE_SECONDS,
    puffs: Array.from({ length: PUFFS }, () => ({ at: new Vector3(), size: 0, rotation: 0 })),
  }));
  let next = 0;
  const side = new Vector3(), other = new Vector3(), at = new Vector3();

  return {
    root,
    hide(crater: Pick<Crater, 'x' | 'y' | 'z' | 'radius'>, normal: Vector3): void {
      const cloud = clouds[next++ % CLOUDS]!;
      const reach = crater.radius * REACH;
      cloud.center.set(crater.x, crater.y, crater.z);
      cloud.age = cloud.fading = 0;
      side.set(1, 0, 0);
      if (Math.abs(normal.x) > 0.9) side.set(0, 0, 1);
      side.cross(normal).normalize();
      other.crossVectors(normal, side);
      cloud.puffs.forEach((puff, i) => {
        const isMiddle = i === 0;
        const angle = (i / (PUFFS - 1)) * Math.PI * 2;
        const out = isMiddle ? 0 : reach * (0.5 + Math.random() * 0.2);
        puff.size = reach * (isMiddle ? 1.8 : 0.9 + Math.random() * 0.3);
        // lifted, so the ground cuts off little of it
        puff.at.copy(cloud.center).addScaledVector(side, Math.cos(angle) * out).addScaledVector(other, Math.sin(angle) * out)
          .addScaledVector(normal, puff.size * 0.3);
        puff.rotation = Math.random() * Math.PI * 2;
      });
    },
    /** the crater is in the ground: its cloud dies away */
    reveal(crater: { x: number; y: number; z: number }): void {
      for (const cloud of clouds) {
        if (cloud.center.distanceToSquared(at.set(crater.x, crater.y, crater.z)) < 1e-6) cloud.age = Math.max(cloud.age, LONGEST_HOLD);
      }
    },
    update(seconds: number): void {
      for (const cloud of clouds) {
        if (cloud.fading >= FADE_SECONDS) continue;
        cloud.age += seconds;
        if (cloud.age >= LONGEST_HOLD) cloud.fading += seconds;
        const left = 1 - cloud.fading / FADE_SECONDS;
        if (left <= 0) continue;
        const grown = Math.min(1, cloud.age / GROW_SECONDS);
        // keeps billowing while it waits and while it dies away
        const swell = (0.6 + 0.4 * grown) * (1 + 0.25 * (1 - left));
        for (const { at: place, size, rotation } of cloud.puffs) {
          batch.add(place, size * swell, rotation + cloud.age * 0.15, DUST_BEIGE, OPACITY * grown * left);
        }
      }
      batch.show();
    },
  };
}
