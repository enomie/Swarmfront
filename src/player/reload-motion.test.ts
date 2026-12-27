import { describe, expect, it } from 'vitest';
import { reloadPose } from './reload-motion';

describe('reloadPose', () => {
  it('starts and ends at rest', () => {
    for (const at of [0, 1]) {
      const { tilt, grab, away, jolt } = reloadPose(at);
      for (const value of [tilt, grab, away, jolt]) expect(value).toBeCloseTo(0);
    }
  });

  it('swaps the magazine only while it is out of sight', () => {
    expect(reloadPose(0.3).isFresh).toBe(false);
    expect(reloadPose(0.45)).toMatchObject({ isFresh: true, away: 1 });
  });
});
