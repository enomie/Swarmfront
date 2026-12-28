import { describe, expect, it } from 'vitest';
import { smoothCube } from './smooth-density';

const WIDTH = 12;
/** far out on the z axis, so up is +z and the skins along x stand upright */
const ORIGIN = [0, 0, 1000] as const;
const cube = (density: (x: number) => number): Float32Array =>
  Float32Array.from({ length: WIDTH ** 3 }, (_, at) => density(at % WIDTH));
const row = (values: Float32Array): number[] => [...values.subarray(WIDTH * (6 + WIDTH * 6), WIDTH * (6 + WIDTH * 6) + WIDTH)];

describe('smoothCube', () => {
  it('takes away a thin skin of rock', () => {
    expect(row(smoothCube(cube((x) => (x === 6 ? 1 : -1)), WIDTH, ORIGIN, 1)).every((v) => v < 0)).toBe(true);
  });

  it('fills a narrow tear', () => {
    expect(row(smoothCube(cube((x) => (x === 6 ? -1 : 1)), WIDTH, ORIGIN, 1)).every((v) => v > 0)).toBe(true);
  });

  it('keeps an even surface where it is', () => {
    expect(row(smoothCube(cube((x) => 5.5 - x), WIDTH, ORIGIN, 1)).slice(4, 8)).toEqual([1.5, 0.5, -0.5, -1.5]);
  });
});
