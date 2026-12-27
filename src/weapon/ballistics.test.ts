import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { advance } from './ballistics';

const fly = (frames: number): { position: Vector3; velocity: Vector3 } => {
  const position = new Vector3(), velocity = new Vector3(100, 0, 0), step = new Vector3();
  for (let i = 0; i < frames; i++) position.add(advance(step, velocity, 10, 1 / frames));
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
