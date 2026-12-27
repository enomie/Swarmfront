import { describe, expect, it } from 'vitest';
import { footPlacements } from './footprints';

describe('footPlacements', () => {
  it('puts a step on the side of its foot, seen along the view direction', () => {
    const [left] = footPlacements(0, 0, 0, 'step', true);
    const [right] = footPlacements(0, 0, 0, 'step', false);
    expect(left!.x).toBeLessThan(0);
    expect(right!.x).toBeGreaterThan(0);
  });

  it('turns the side with the view direction', () => {
    const [right] = footPlacements(0, 0, Math.PI / 2, 'step', false);
    expect(right!.x).toBeCloseTo(0);
    expect(right!.z).toBeLessThan(0);
  });

  it('lands with both feet, pressed larger than a step', () => {
    const feet = footPlacements(0, 0, 0, 'land', true);
    expect(feet.map((foot) => foot.isLeft).sort()).toEqual([false, true]);
    expect(feet[0]!.scale).toBeGreaterThan(footPlacements(0, 0, 0, 'step', true)[0]!.scale);
  });
});
