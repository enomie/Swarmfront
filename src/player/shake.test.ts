import { describe, expect, it } from 'vitest';
import { createShake, startShake, updateShake } from './shake';

const peak = (distance: number): number => {
  const state = createShake();
  startShake(state, distance);
  let max = 0;
  for (let i = 0; i < 30; i++) max = Math.max(max, Math.abs(updateShake(state, 0.01).roll));
  return max;
};

describe('shake', () => {
  it('is stronger for a closer blast and ends', () => {
    expect(peak(5)).toBeGreaterThan(peak(25));
    expect(peak(100)).toBe(0);
    const state = createShake();
    startShake(state, 2);
    expect(updateShake(state, 2).roll).toBeCloseTo(0);
  });
});
