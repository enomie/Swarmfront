import { describe, expect, it } from 'vitest';
import { MAX_Y, MIN_Y } from '../shared/config';
import { density, START_TUNNEL } from './density';

describe('density', () => {
  it('is rock at the bottom and air at the top', () => {
    expect(density(5, MIN_Y, 9)).toBeGreaterThan(0);
    expect(density(5, MAX_Y, 9)).toBeLessThan(0);
  });

  it('keeps the start tunnel open', () => {
    const { from, to } = START_TUNNEL;
    expect(density((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2)).toBeLessThan(0);
  });

  it('has a rock roof over the start tunnel', () => {
    const { from, to } = START_TUNNEL;
    const z = from[2] + (to[2] - from[2]) * 0.5;
    const y = from[1] + (to[1] - from[1]) * 0.5;
    let roof = 0;
    for (let above = y; above < MAX_Y; above++) if (density(0, above, z) > 0) roof++;
    expect(roof).toBeGreaterThan(3);
  });

  it('has hollow space below rock', () => {
    let roofed = 0;
    for (let x = -100; x < 100; x += 4) {
      for (let z = -100; z < 100; z += 4) {
        let isUnderRock = false;
        for (let y = MAX_Y; y > MIN_Y; y -= 2) {
          const isRock = density(x, y, z) > 0;
          if (isUnderRock && !isRock) { roofed++; break; }
          isUnderRock ||= isRock;
        }
      }
    }
    expect(roofed).toBeGreaterThan(100);
  });
});
