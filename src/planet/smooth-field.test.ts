import { describe, expect, it } from 'vitest';
import { smoothCube } from './smooth-field';

const WIDTH = 12;
const cube = (field: (x: number) => number): Float32Array =>
  Float32Array.from({ length: WIDTH ** 3 }, (_, at) => field(at % WIDTH));
const row = (values: Float32Array): number[] => [...values.subarray(WIDTH * (6 + WIDTH * 6), WIDTH * (6 + WIDTH * 6) + WIDTH)];

describe('smoothCube', () => {
  it('takes away a thin skin of rock', () => {
    expect(row(smoothCube(cube((x) => (x === 6 ? 1 : -1)), WIDTH)).every((v) => v < 0)).toBe(true);
  });

  it('fills a narrow tear', () => {
    expect(row(smoothCube(cube((x) => (x === 6 ? -1 : 1)), WIDTH)).every((v) => v > 0)).toBe(true);
  });

  it('keeps an even surface where it is', () => {
    expect(row(smoothCube(cube((x) => 5.5 - x), WIDTH)).slice(4, 8)).toEqual([1.5, 0.5, -0.5, -1.5]);
  });
});
