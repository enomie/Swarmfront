import { describe, expect, it } from 'vitest';
import { thicken } from './thicken';

const WIDTH = 16;
/** far out on the z axis, so up is +z */
const ORIGIN = [-8, -8, 1000] as const;
const rowAlongUp = (values: Float32Array): number[] =>
  Array.from({ length: WIDTH }, (_, k) => values[8 + WIDTH * (8 + WIDTH * k)]!);
const cube = (density: (k: number) => number): Float32Array =>
  Float32Array.from({ length: WIDTH ** 3 }, (_, at) => density(Math.floor(at / (WIDTH * WIDTH))));

describe('thicken', () => {
  it('grows a thin slab towards the centre and keeps its top', () => {
    const row = rowAlongUp(thicken(cube((k) => (k === 8 ? 1 : -1)), WIDTH, ORIGIN));
    expect(row.slice(5, 11).map((v) => v > 0)).toEqual([false, true, true, true, false, false]);
  });

  it('leaves thick ground as it is', () => {
    const ground = cube((k) => 8.5 - k);
    expect(thicken(ground, WIDTH, ORIGIN)).toEqual(ground);
  });
});
