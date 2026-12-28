import { describe, expect, it } from 'vitest';
import { formatViewLink, parseViewLink } from './view-link';

describe('view link', () => {
  const view = { x: 43.89, y: 0.07, z: -26.05, yaw: 0.06, pitch: -0.183, isFlying: false };

  it('reads back what it writes', () => {
    expect(parseViewLink(formatViewLink(view))).toEqual(view);
    expect(parseViewLink(formatViewLink({ ...view, isFlying: true }))).toEqual({ ...view, isFlying: true });
  });

  it('ignores a hash without a usable view', () => {
    expect(parseViewLink('')).toBeNull();
    expect(parseViewLink('#view=1,2')).toBeNull();
    expect(parseViewLink('#view=1,2,3,4,x')).toBeNull();
    expect(parseViewLink('#view=1,,3,4,5')).toBeNull();
  });
});

describe('view link with a time of day', () => {
  it('keeps the time, and does without one', () => {
    const view = { x: 1, y: 2, z: 3, yaw: 0, pitch: 0, isFlying: false, timeOfDay: 0.25 };
    expect(parseViewLink(formatViewLink(view))).toEqual(view);
    expect(parseViewLink('#view=1,2,3,0,0')).not.toHaveProperty('timeOfDay');
  });
});
