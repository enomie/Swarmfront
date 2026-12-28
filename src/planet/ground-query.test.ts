import { BoxGeometry, Group, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { groundBelow } from './ground-query';

describe('groundBelow', () => {
  const terrain = new Group().add(new Mesh(new BoxGeometry(20, 2, 20)));
  const down = new Vector3(0, -1, 0);

  it('finds the nearest face below', () => {
    const hit = groundBelow(terrain, new Vector3(4.2, 6, -3.1), down, 12)!;
    expect(hit.point.y).toBeCloseTo(1, 6);
    expect(hit.normal.y).toBeCloseTo(1, 6);
  });

  it('finds nothing beside the ground or beyond its reach', () => {
    expect(groundBelow(terrain, new Vector3(30, 6, 0), down, 12)).toBeNull();
    expect(groundBelow(terrain, new Vector3(0, 30, 0), down, 12)).toBeNull();
  });
});
