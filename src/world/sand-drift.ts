import { Color, Vector3 } from 'three/webgpu';
import { WIND } from '../shared/config';
import type { GroundBelow } from './sand-ribbons';
import { createSpriteBatch } from './sprite-batch';
import { windDirection } from './wind';

const SAND = new Color(0xd8b280);
type Kind = (typeof WIND.drift)[keyof typeof WIND.drift];

interface Drifter {
  at: Vector3;
  /** where the ground below was at the last look, and how far the drifter is to be above the planet for it */
  ground: Vector3;
  hasGround: boolean;
  sinceLook: number;
  /** eased, so that nothing jumps */
  near: number;
  age: number;
  size: number;
  pace: number;
  spin: number;
  isPlaced: boolean;
}

const smooth = (value: number): number => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

/**
 * Sand driving past close around the viewer: small drifters like snow, or soft puffs. Where the ground comes near they
 * thicken and are carried over it. One draw call each.
 */
export function createSandDrift(kind: Kind, groundBelow: GroundBelow, random: () => number = Math.random) {
  const { count: COUNT, range: RANGE, size: SIZE, thick: THICK, lift: LIFT, look: LOOK, reach: REACH } = kind;
  const batch = createSpriteBatch(COUNT);
  batch.sprite.renderOrder = 11;
  const drifters: Drifter[] = Array.from({ length: COUNT }, () => ({
    at: new Vector3(), ground: new Vector3(), hasGround: false, sinceLook: 0, near: 0, age: 0, size: 1, pace: 1,
    spin: 0, isPlaced: false,
  }));
  const wind = new Vector3(), side = new Vector3(), from = new Vector3(), off = new Vector3(), color = new Color();

  /** anywhere around the eye at first, later where the wind comes in */
  function place(drifter: Drifter, eye: Vector3, up: Vector3): void {
    side.crossVectors(wind, up);
    const along = drifter.isPlaced ? -RANGE * (0.6 + 0.3 * random()) : (random() * 2 - 1) * RANGE;
    drifter.at.copy(eye)
      .addScaledVector(wind, along)
      .addScaledVector(side, (random() * 2 - 1) * RANGE * 0.7)
      // more of them low than high
      .addScaledVector(up, 1.5 - random() ** 0.7 * 3.5);
    drifter.size = SIZE[0] + (SIZE[1] - SIZE[0]) * random();
    drifter.pace = 0.5 + random() * 0.5;
    drifter.spin = random() * Math.PI * 2;
    drifter.age = 0;
    drifter.sinceLook = LOOK;
    drifter.hasGround = false;
    drifter.near = 0;
    drifter.isPlaced = true;
  }

  let total = 0;

  return {
    sprite: batch.sprite,
    /** how much the drifters cover altogether, as of the last frame */
    thickness: (): number => total,
    update(seconds: number, eye: Vector3, up: Vector3, speed: number, opacity: number, daylight: number): void {
      windDirection(up, wind);
      total = 0;
      color.copy(SAND).multiplyScalar(0.15 + 0.85 * daylight);
      for (const drifter of drifters) {
        if (!drifter.isPlaced || drifter.at.distanceTo(eye) > RANGE * 1.3) place(drifter, eye, up);
        const step = speed * drifter.pace * seconds;
        drifter.at.addScaledVector(wind, step);
        drifter.age += seconds;
        drifter.sinceLook += step;
        if (drifter.sinceLook >= LOOK) {
          drifter.sinceLook = 0;
          // a little ahead, so that it rises before it is at the slope
          from.copy(drifter.at).addScaledVector(wind, LOOK).addScaledVector(up, REACH);
          drifter.hasGround = groundBelow(from, up, drifter.ground);
        }
        let near = 0;
        if (drifter.hasGround) {
          const height = off.subVectors(drifter.at, drifter.ground).dot(up);
          // carried over the ground instead of through it
          if (height < LIFT) drifter.at.addScaledVector(up, (LIFT - height) * Math.min(1, seconds * 6));
          // drawn down to it, so that they crowd there
          else if (height < THICK) drifter.at.addScaledVector(up, (LIFT - height) * Math.min(1, seconds * kind.settle));
          near = smooth(1 - height / THICK);
        }
        drifter.near += (near - drifter.near) * Math.min(1, seconds * 4);
        const distance = drifter.at.distanceTo(eye);
        const fade = smooth(drifter.age / 0.5) * smooth((distance - kind.clear[0]) / kind.clear[1]) * smooth((RANGE * 1.3 - distance) / 3);
        const alpha = opacity * fade * (kind.thin + (1 - kind.thin) * drifter.near);
        total += alpha;
        batch.add(drifter.at, drifter.size * (1 + kind.grow * drifter.near), drifter.spin + drifter.age * kind.turn, color, alpha);
      }
      batch.show();
    },
  };
}
