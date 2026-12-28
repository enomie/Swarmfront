import { describe, expect, it } from 'vitest';
import { density } from './density';
import { smoothedSamples, smoothWalls } from './smooth-walls';

const SIZE = 9;
const at = (i: number, j: number, k: number): number => i + SIZE * (k + SIZE * j);
const fill = (value: (i: number, j: number, k: number) => number): Float32Array => {
  const values = new Float32Array(SIZE ** 3);
  for (let j = 0; j < SIZE; j++) for (let k = 0; k < SIZE; k++) for (let i = 0; i < SIZE; i++) values[at(i, j, k)] = value(i, j, k);
  return values;
};

describe('smoothWalls', () => {
  it('takes away a skin of rock', () => {
    const smooth = smoothWalls(fill((i) => (i === 4 ? 1 : -1)), SIZE, SIZE);
    expect(Math.max(...smooth)).toBeLessThan(0);
  });

  it('leaves a flat slab, so that settle can thicken it', () => {
    const smooth = smoothWalls(fill((_, j) => (j === 4 ? 1 : -1)), SIZE, SIZE);
    expect(smooth[at(4, 4, 4)]).toBeGreaterThan(0);
  });

  it('fills a pinhole', () => {
    const smooth = smoothWalls(fill((i, j, k) => (i === 4 && j === 4 && k === 4 ? -1 : 1)), SIZE, SIZE);
    expect(Math.min(...smooth)).toBeGreaterThan(0);
  });

  it('keeps a flat slope', () => {
    const slope = fill((i, j) => i * 0.5 - j + 2);
    const smooth = smoothWalls(slope, SIZE, SIZE);
    for (const [i, j] of [[3, 3], [4, 5], [5, 4]] as const) expect(smooth[at(i, j, 4)]).toBeCloseTo(slope[at(i, j, 4)]!);
  });

  it('gives overlapping squares the same values', () => {
    const left = smoothedSamples(density, 340, 400, 12, 40), right = smoothedSamples(density, 346, 400, 12, 40);
    for (let j = 0; j < 40; j++) {
      for (let k = 0; k < 12; k++) {
        for (let i = 0; i < 6; i++) expect(left[i + 6 + 12 * (k + 12 * j)]).toBe(right[i + 12 * (k + 12 * j)]);
      }
    }
  });
});
