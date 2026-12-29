type Point = { x: number; y: number; z: number };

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
    within({ x, y, z }: Point, range: number): T[] {
      const found: T[] = [];
      for (let i = cubeOf(x - range); i <= cubeOf(x + range); i++) {
        for (let j = cubeOf(y - range); j <= cubeOf(y + range); j++) {
          for (let k = cubeOf(z - range); k <= cubeOf(z + range); k++) {
            for (const item of cubes.get(`${i},${j},${k}`) ?? none) {
              if (Math.hypot(item.x - x, item.y - y, item.z - z) <= range) found.push(item);
            }
          }
        }
      }
      return found;
    },
    /** drops all whose place is nearer than `radius` */
    erase({ x, y, z }: Point, radius: number): void {
      for (const [key, list] of cubes) cubes.set(key, list.filter((p) => Math.hypot(p.x - x, p.y - y, p.z - z) >= radius));
    },
  };
}
