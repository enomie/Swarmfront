import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createWalk, updateWalk } from './walker';

const ball = (x: number, y: number, z: number): number => 50 - Math.hypot(x, y, z);
const still = { ahead: 0, side: 0, isRunning: false, isJumping: false };

describe('planet walker', () => {
  it('falls towards the centre and comes to rest on the ground', () => {
    const walk = createWalk(new Vector3(0, -55, 0));
    updateWalk(walk, still, 3, ball);
    expect(walk.position.length()).toBeCloseTo(50, 1);
    expect(walk.isGrounded).toBe(true);
  });

  it('walks round the planet and stays on it', () => {
    const walk = createWalk(new Vector3(0, 50, 0));
    updateWalk(walk, { ...still, ahead: 1 }, (Math.PI * 50) / 4.5, ball);
    expect(walk.position.length()).toBeCloseTo(50, 1);
    expect(walk.position.y).toBeLessThan(-40);
  });
});
