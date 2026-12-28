import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { advanceTime, daylight, sunDirection } from './daytime';

describe('time of day', () => {
  const pole = new Vector3(0, 1, 0);

  it('starts by day where one starts, and is night half a day later', () => {
    expect(daylight(pole, sunDirection(0, new Vector3()))).toBe(1);
    expect(daylight(pole, sunDirection(0.5, new Vector3()))).toBe(0);
  });

  it('is night on one side while it is day on the other', () => {
    const sun = sunDirection(0, new Vector3());
    expect(daylight(sun.clone().negate(), sun)).toBe(0);
    expect(daylight(sun, sun)).toBe(1);
  });

  it('comes round after a day', () => {
    expect(advanceTime(0.9, 20, 100)).toBeCloseTo(0.1);
  });
});
