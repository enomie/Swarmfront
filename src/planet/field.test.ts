import { describe, expect, it } from 'vitest';
import { planetBlocks, BLOCK_SIZE } from './blocks';
import { MAX_DEPTH, MAX_HEIGHT, PLANET_RADIUS, planetDensity } from './field';

describe('planet', () => {
  it('has a solid core and open space around it', () => {
    expect(planetDensity(0, 0, 0)).toBeGreaterThan(0);
    expect(planetDensity(0, PLANET_RADIUS + MAX_HEIGHT, 0)).toBeLessThan(0);
  });

  it('reaches no higher and no deeper than its limits', () => {
    for (let n = 0; n < 2000; n++) {
      const y = 1 - (2 * (n + 0.5)) / 2000, ring = Math.sqrt(1 - y * y), angle = n * 2.4;
      const at = (distance: number): number =>
        planetDensity(Math.cos(angle) * ring * distance, y * distance, Math.sin(angle) * ring * distance);
      expect(at(PLANET_RADIUS + MAX_HEIGHT - 0.5)).toBeLessThan(0);
      expect(at(PLANET_RADIUS - MAX_DEPTH + 0.2)).toBeGreaterThan(0);
    }
  });

  it('covers the whole surface with blocks', () => {
    const blocks = planetBlocks();
    const holds = (p: number[]): boolean => blocks.some((o) => o.every((low, a) => p[a]! >= low && p[a]! < low + BLOCK_SIZE));
    expect(holds([0, PLANET_RADIUS, 0])).toBe(true);
    expect(holds([-60, -60, -60])).toBe(true);
    expect(holds([0, 0, 0])).toBe(false);
  });
});
