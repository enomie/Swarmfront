import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { boulderSpots, isBoulderNear } from './boulder-spots';
import { cellsAround } from './cells';
import { PLANET_RADIUS, planetDensity } from './density';

const cells = cellsAround(new Vector3(0, -PLANET_RADIUS, 0), 14, 100);
const spots = cells.flatMap(boulderSpots);

describe('boulder spots', () => {
  it('rests the boulders on the ground of the density', () => {
    const large = spots.filter((spot) => spot.kind !== 'rubble');
    expect(large.length).toBeGreaterThan(0);
    for (const { position, half } of large) {
      // the middle sits a little above the ground it rests on
      const foot = position.clone().setLength(position.length() - half[1] * 0.4);
      expect(planetDensity(foot.x, foot.y, foot.z)).toBeGreaterThan(-0.5);
    }
  });

  it('tells where one stands without having been asked before', () => {
    const large = spots.find((spot) => spot.kind !== 'rubble')!;
    expect(isBoulderNear(large.position, 1)).toBe(true);
    expect(isBoulderNear(large.position.clone().setLength(PLANET_RADIUS + 400), 1)).toBe(false);
  });
});
