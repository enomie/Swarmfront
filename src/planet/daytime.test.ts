import { Matrix3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { advanceTime, daylight, starTurn, sunDirection, isSunSet } from './daytime';
import { PLANET_RADIUS } from './density';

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

  it('keeps the stars still beside the sun', () => {
    const seen = sunDirection(0.3, new Vector3()).applyMatrix3(starTurn(0.3, new Matrix3()));
    expect(seen.distanceTo(sunDirection(0, new Vector3()))).toBeCloseTo(0);
  });
});

describe('sunset', () => {
  const up = (height: number): Vector3 => new Vector3(0, PLANET_RADIUS + height, 0);
  const sunAt = (rise: number): Vector3 => new Vector3(Math.sqrt(1 - rise * rise), rise, 0);

  it('hides the sun behind the planet', () => {
    expect(isSunSet(up(2), sunAt(0.2))).toBe(false);
    expect(isSunSet(up(2), sunAt(-0.3))).toBe(true);
    expect(isSunSet(up(-100), sunAt(-0.3))).toBe(true);
  });

  it('sees it further below from high up', () => {
    expect(isSunSet(up(PLANET_RADIUS), sunAt(-0.5))).toBe(false);
  });
});
