import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { isBoulderNear } from './boulder-spots';
import { cellsAround } from './cells';
import { PLANET_RADIUS } from './density';
import { placeCell } from './plant-spots';

describe('plant cells', () => {
  const cells = cellsAround(new Vector3(0, -PLANET_RADIUS, 0), 32, 100);
  const place = (order: typeof cells) => new Map(order.map((cell) => [cell.join(), placeCell(cell, isBoulderNear)]));

  it('places the same plants for everyone, from wherever they come', () => {
    const there = place(cells), back = place([...cells].reverse());
    expect([...there.values()].flat().length).toBeGreaterThan(0);
    for (const [key, spots] of there) expect(back.get(key)).toEqual(spots);
  });

  it('names every plant once', () => {
    const ids = [...place(cells).values()].flat().map((spot) => spot.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('places none where a boulder stands', () => {
    expect(cells.flatMap((cell) => placeCell(cell, () => true))).toEqual([]);
  });
});
