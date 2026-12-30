import { distanceBetween } from './math';
type Point = { x: number; y: number; z: number };

/** one number for the cube at these whole coordinates, within 4096 of the middle: cheaper to look up than a text */
export const cubeKey = (x: number, y: number, z: number): number => ((x + 4096) * 8192 + y + 4096) * 8192 + z + 4096;

/** Things filed by the cubes of edge `size` they lie in or reach into, so those near a place are found quickly. */
export function createSpatialIndex<T extends Point>(size: number) {
  const cubes = new Map<string, T[]>();
  const none: readonly T[] = [];
  const cubeOf = (value: number): number => Math.floor(value / size);
  const file = (key: string, item: T): void => {
    const list = cubes.get(key);
    if (list) list.push(item);
    else cubes.set(key, [item]);
  };

  return {
    /** `reach`: how far around its place it has to be found by `at` */
    add(item: T, reach = 0): void {
      for (let i = cubeOf(item.x - reach); i <= cubeOf(item.x + reach); i++) {
        for (let j = cubeOf(item.y - reach); j <= cubeOf(item.y + reach); j++) {
          for (let k = cubeOf(item.z - reach); k <= cubeOf(item.z + reach); k++) file(`${i},${j},${k}`, item);
        }
      }
    },
    /** all that reach into the cube of a place, oldest first */
    at: ({ x, y, z }: Point): readonly T[] => cubes.get(`${cubeOf(x)},${cubeOf(y)},${cubeOf(z)}`) ?? none,
    /** all whose place is within `range`; only for those added without reach */
    within(place: Point, range: number): T[] {
      const { x, y, z } = place;
      const found: T[] = [];
      for (let i = cubeOf(x - range); i <= cubeOf(x + range); i++) {
        for (let j = cubeOf(y - range); j <= cubeOf(y + range); j++) {
          for (let k = cubeOf(z - range); k <= cubeOf(z + range); k++) {
            for (const item of cubes.get(`${i},${j},${k}`) ?? none) {
              if (distanceBetween(item, place) <= range) found.push(item);
            }
          }
        }
      }
      return found;
    },
    /** drops all whose place is nearer than `radius` */
    erase(place: Point, radius: number): void {
      for (const [key, list] of cubes) cubes.set(key, list.filter((item) => distanceBetween(item, place) >= radius));
    },
  };
}
