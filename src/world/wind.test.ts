import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { gustAt, windDirection, windLoudness } from './wind';

describe('wind', () => {
  it('gusts between calm and full', () => {
    const gusts = Array.from({ length: 2000 }, (_, i) => gustAt(i * 0.1));
    expect(Math.min(...gusts)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...gusts)).toBeLessThanOrEqual(1);
    expect(Math.max(...gusts) - Math.min(...gusts)).toBeGreaterThan(0.6);
  });

  it('blows level over the planet', () => {
    const up = new Vector3(0.3, 0.2, -0.9).normalize();
    const wind = windDirection(up, new Vector3());
    expect(wind.length()).toBeCloseTo(1);
    expect(wind.dot(up)).toBeCloseTo(0);
  });

  it('is louder the faster one moves, whichever way', () => {
    for (const against of [-1, 0, 1]) {
      const [still, walking, running] = [0, 4.5, 8.5].map((speed) => windLoudness(0.5, speed, against, 1));
      expect(walking!.hiss).toBeGreaterThan(still!.hiss);
      expect(running!.hiss).toBeGreaterThan(walking!.hiss);
      expect(running!.rumble).toBeGreaterThan(still!.rumble);
    }
  });

  it('is quiet in shelter', () => {
    expect(windLoudness(1, 8, 1, 0.1).hiss).toBeLessThan(0.2);
  });
});
