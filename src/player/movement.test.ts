import { describe, expect, it } from 'vitest';
import { RUN_SPEED, WALK_SPEED } from '../shared/config';
import { steer, type Intent } from './movement';

const idle: Intent = { forward: 0, right: 0, isRunning: false, isJumping: false };

describe('steer', () => {
  it('walks towards the view direction', () => {
    const v = steer({ ...idle, forward: 1 }, 0, true, 0, 0.01);
    expect(v.z).toBeCloseTo(-WALK_SPEED);
    expect(v.x).toBeCloseTo(0);
  });

  it('is not faster diagonally', () => {
    const v = steer({ ...idle, forward: 1, right: 1, isRunning: true }, 0.7, true, 0, 0.01);
    expect(Math.hypot(v.x, v.z)).toBeCloseTo(RUN_SPEED);
  });

  it('jumps only from the ground', () => {
    expect(steer({ ...idle, isJumping: true }, 0, true, 0, 0.01).y).toBeGreaterThan(0);
    expect(steer({ ...idle, isJumping: true }, 0, false, -2, 0.01).y).toBeLessThan(-2);
  });
});
