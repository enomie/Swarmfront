import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createFall } from './falling';
import type { PlantNode } from './grow';

/** an upright stem broken off at height 1 */
const stem = Array.from({ length: 11 }, (_, index) => ({ position: new Vector3(0, 1 + index, 0), radius: 0.3 }) as PlantNode);

/** flat ground with a hill from x = 3 on; like a ray cast down, it only finds what lies below `from` */
const HILL = 6;
const groundAt = (x: number, _z: number, from: number): number => (x > 3 && from > HILL ? HILL : 0);

describe('a fall towards a hill', () => {
  const fall = createFall(stem, { groundAt, push: new Vector3(1, 0, 0), gravity: 10, minRadius: 0.2 });
  for (let step = 0; step < 600 && !fall.isResting; step++) fall.update(1 / 60);
  const placed = stem.map((node) => fall.place(node.position));

  it('comes to rest with no thick wood inside the hill', () => {
    expect(fall.isResting).toBe(true);
    for (const { x, y } of placed.slice(1)) if (x > 3) expect(y).toBeGreaterThan(HILL);
  });

  it('leans against the hill with its foot where it broke off', () => {
    expect(placed[0]!.y).toBeLessThan(1.5);
    expect(placed.at(-1)!.y).toBeGreaterThan(HILL);
  });
});
