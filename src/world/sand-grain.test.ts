import { describe, expect, it } from 'vitest';
import { buildGrain, GRAIN_SIZE } from './sand-grain';

const data = buildGrain();
const at = (x: number, y: number, channel: number): number => data[(y * GRAIN_SIZE + x) * 4 + channel]!;

describe('sand grain', () => {
  it('takes the slope across the edge of the tile from the other side', () => {
    const expected = (at(1, 5, 0) - at(GRAIN_SIZE - 1, 5, 0)) / 2 + 127.5;
    expect(Math.abs(at(0, 5, 1) - expected)).toBeLessThan(2);
  });

  it('is level on average', () => {
    let sum = 0;
    for (let i = 1; i < data.length; i += 4) sum += data[i]!;
    expect(sum / (GRAIN_SIZE * GRAIN_SIZE)).toBeCloseTo(127, 0);
  });
});
