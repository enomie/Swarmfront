import { Color, Quaternion, Vector3 } from 'three/webgpu';
import { organCenter, type PlantOrgan } from '../spider-vendor/plants/core';
import { createJuice } from '../spider-vendor/plants/render/juice';
import { FALL_GRAVITY, PLANT } from '../shared/config';

type Point = { x: number; y: number; z: number };

/**
 * Fruits as they burst: their juice, their sound and the shots they have taken. All places are in plant space,
 * which `back` turns the world into and `toWorld` leaves again.
 */
export function createPlantFruits(
  castDown: (x: number, y: number, z: number) => { timeOfImpact: number; normal: Point } | null,
  groundBelow: (x: number, y: number, z: number, rest: number) => number,
  back: Quaternion,
  toWorld: (point: Point) => Vector3,
  hear: (sound: 'fruitBurst', point: Vector3, size: number) => void,
) {
  const juice = createJuice((x, y, z) => {
    const hit = castDown(x, y + 0.2, z);
    return hit && { height: y + 0.2 - hit.timeOfImpact, normal: new Vector3(hit.normal.x, hit.normal.y, hit.normal.z).applyQuaternion(back) };
  }, { gravity: FALL_GRAVITY });
  const burstAt = new Vector3(), juiceColor = new Color();
  /** shots the fruits have taken, by tree and node, so they count on when its patch comes back */
  const shots = new Map<string, number>();
  /** bursts that may still be heard at once, so that a felled tree does not roar */
  let voices: number = PLANT.burstVoices;

  return {
    root: juice.root,
    splash(organs: readonly PlantOrgan[], along?: Vector3): void {
      const drops = Math.max(1, Math.floor(juice.capacity / Math.max(1, organs.length)));
      for (const organ of organs) {
        const { size, color } = organ;
        const position = organCenter(organ);
        // a fruit lying on the ground may reach into it; its juice starts above
        const floor = groundBelow(position.x, position.y + 2, position.z, -Infinity);
        burstAt.copy(position).setY(Math.max(position.y, floor + size / 2));
        juice.burst(burstAt, size, juiceColor.set(color), along, drops);
        if (voices >= 1) {
          voices--;
          hear('fruitBurst', toWorld(burstAt), size);
        }
      }
    },
    /** counts a shot into the fruit of this key; true once it has had enough */
    shoot(key: string, needed: number): boolean {
      const taken = (shots.get(key) ?? 0) + 1;
      shots.set(key, taken);
      return taken >= needed;
    },
    /** lets further bursts be heard as time passes */
    quieten(seconds: number): void {
      voices = Math.min(PLANT.burstVoices, voices + seconds * PLANT.burstVoicesPerSecond);
    },
    update: (seconds: number): void => juice.update(seconds),
    clear: (point: Vector3, radius: number): void => juice.clear(point, radius),
    reset(): void {
      juice.clear(new Vector3(), Infinity);
      shots.clear();
    },
  };
}
