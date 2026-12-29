import { Quaternion } from 'three';
import { describe, expect, it } from 'vitest';
import { skyView } from './sky-view';

describe('skyView', () => {
  it('is full above open ground and at a free standing wall', () => {
    expect(skyView(0, 0, 0, 0, 1, 0, (_x, y) => y < 0, new Quaternion())).toBeCloseTo(1);
    expect(skyView(0, 0, 0, 1, 0, 0, (x) => x < 0, new Quaternion())).toBeCloseTo(1);
  });

  it('is nothing under a roof that reaches everywhere', () => {
    expect(skyView(0, 0, 0, 0, 1, 0, (_x, y) => y < 0 || y > 3, new Quaternion())).toBe(0);
  });

  it('is partial beside an opening', () => {
    const view = skyView(0, 0, 0, 0, 1, 0, (x, y) => y < 0 || (y > 3 && x < 0), new Quaternion());
    expect(view).toBeGreaterThan(0.2);
    expect(view).toBeLessThan(0.9);
  });
});
