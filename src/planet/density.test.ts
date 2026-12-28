import { describe, expect, it } from 'vitest';
import { planetBlocks, BLOCK_CELLS, urgency } from './blocks';
import { MAX_DEPTH, MAX_HEIGHT, PLANET_RADIUS, planetDensity } from './density';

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

  it('builds what is ahead before what is behind', () => {
    const block = (x: number) => ({ origin: [x, 0, 0] as [number, number, number], step: 1 });
    expect(urgency(block(200), [0, 0, 0], [1, 0, 0])).toBeLessThan(urgency(block(-264), [0, 0, 0], [1, 0, 0]));
  });

  it('sees 500 m far in both gradings, the coarse one with larger cells and fewer blocks', () => {
    const eye = [30, PLANET_RADIUS + 2, 30] as const;
    const fine = planetBlocks(eye, 'fine'), coarse = planetBlocks(eye, 'coarse');
    const fineCells = (blocks: typeof fine): number => blocks.filter((block) => block.step === 1).length;
    expect(fineCells(coarse)).toBeLessThan(fineCells(fine));
    expect(fine.some((block) => block.step === 4 && block.origin[1] > 0)).toBe(true);
    expect(coarse.length).toBeLessThan(fine.length);
  });

  it('covers each place of the surface with exactly one block, fine near the viewer', () => {
    const blocks = planetBlocks([0, PLANET_RADIUS + 50, 0]);
    const holding = (p: number[]) => blocks.filter(({ origin, step }) =>
      origin.every((low, a) => p[a]! >= low && p[a]! < low + BLOCK_CELLS * step));
    expect(holding([1, PLANET_RADIUS, 1]).map((b) => b.step)).toEqual([1]);
    // the far side is hidden by the haze, but shows from high above
    expect(holding([1, -PLANET_RADIUS, 1])).toHaveLength(0);
    const fromAbove = planetBlocks([0, PLANET_RADIUS * 3, 0]);
    expect(fromAbove.some(({ origin, step }) => origin[1] < -PLANET_RADIUS + BLOCK_CELLS * step)).toBe(true);
    expect(holding([0, 0, 0])).toHaveLength(0);
  });
});
