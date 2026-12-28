import { Group, Mesh, SphereGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { cellsAround } from './boulders';
import { ground, PLANET_RADIUS } from './density';
import { placeCell } from './plant-cells';

/** the ground of the planet for some way around its south pole, as it would be drawn */
function southCap(): Group {
  const geometry = new SphereGeometry(PLANET_RADIUS, 96, 24, 0, Math.PI * 2, Math.PI - 0.08, 0.08);
  const position = geometry.getAttribute('position');
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    point.setLength(PLANET_RADIUS + ground(point.x, point.y, point.z).height);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  return new Group().add(new Mesh(geometry));
}

describe('plant cells', () => {
  const cells = cellsAround(new Vector3(0, -PLANET_RADIUS, 0), 32, 100);

  it('waits for the ground to be drawn', () => {
    expect(cells.map((cell) => placeCell(new Group(), cell, () => false)).some((spots) => spots === undefined)).toBe(true);
  });

  it('places plants on the drawn ground, but none where a boulder stands', () => {
    const terrain = southCap();
    const place = (isTaken: boolean) => cells.flatMap((cell) => placeCell(terrain, cell, () => isTaken) ?? []);
    expect(place(false).length).toBeGreaterThan(0);
    expect(place(true)).toEqual([]);
  });
});
