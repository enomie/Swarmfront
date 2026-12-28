import { describe, expect, it } from 'vitest';
import { removeFloating } from './remove-floating';

const WIDTH = 12;
const ORIGIN = [-6, -6, 14] as const;

/** a planet of radius 20 with whatever `extra` adds, seen through a cube around its north pole */
function settle(extra: (x: number, y: number, z: number) => boolean) {
  const sample = (i: number, j: number, k: number): number => {
    const x = ORIGIN[0] + i, y = ORIGIN[1] + j, z = ORIGIN[2] + k;
    return Math.hypot(x, y, z) <= 20 || extra(x, y, z) ? 1 : -1;
  };
  const values = Float32Array.from({ length: WIDTH ** 3 }, (_, at) =>
    sample(at % WIDTH, Math.floor(at / WIDTH) % WIDTH, Math.floor(at / (WIDTH * WIDTH))));
  removeFloating({ values, width: WIDTH, origin: ORIGIN, sample, core: 15 });
  return (x: number, y: number, z: number): boolean =>
    values[x - ORIGIN[0] + WIDTH * (y - ORIGIN[1] + WIDTH * (z - ORIGIN[2]))]! > 0;
}

describe('removeFloating', () => {
  it('takes away a piece in the air and keeps the ground', () => {
    const isRock = settle((x, y, z) => x === 0 && y === 0 && z === 23);
    expect(isRock(0, 0, 23)).toBe(false);
    expect(isRock(0, 0, 19)).toBe(true);
  });

  it('keeps a piece that hangs together with the ground outside the block', () => {
    // a bridge that leaves the cube to the side before it goes down
    const isRock = settle((x, y, z) => y === 0 && ((z === 23 && x >= 0 && x <= 10) || (x === 10 && z >= 15 && z <= 23)));
    expect(isRock(0, 0, 23)).toBe(true);
  });
});
