import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { advance, steer } from './ballistics';

const fly = (frames: number): { position: Vector3; velocity: Vector3 } => {
  const position = new Vector3(), velocity = new Vector3(100, 0, 0), step = new Vector3();
  for (let i = 0; i < frames; i++) position.add(advance(step, velocity, 10, 1 / frames, new Vector3(0, 1, 0)));
  return { position, velocity };
};

describe('advance', () => {
  it('drops a projectile under gravity', () => {
    const { position, velocity } = fly(1);
    expect(position.x).toBeCloseTo(100);
    expect(position.y).toBeCloseTo(-5);
    expect(velocity.y).toBeCloseTo(-10);
  });

  it('flies the same path at any frame rate', () => {
    expect(fly(144).position.y).toBeCloseTo(fly(30).position.y);
  });
});

describe('steer', () => {
  it('turns a velocity towards a target, no faster than the turn rate, keeping its speed', () => {
    const velocity = new Vector3(0, 0, -10);
    steer(velocity, new Vector3(), new Vector3(10, 0, 0), 1, 0.5);
    expect(velocity.length()).toBeCloseTo(10);
    expect(velocity.angleTo(new Vector3(0, 0, -1))).toBeCloseTo(0.5);
    expect(velocity.x).toBeGreaterThan(0);
  });

  it('stops turning once it points at the target', () => {
    const velocity = new Vector3(0, 0, -10);
    steer(velocity, new Vector3(), new Vector3(1, 0, -10), 3, 1);
    expect(velocity.angleTo(new Vector3(1, 0, -10))).toBeCloseTo(0);
  });
});
