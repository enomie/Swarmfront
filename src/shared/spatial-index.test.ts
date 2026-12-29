import { describe, expect, it } from 'vitest';
import { createSpatialIndex } from './spatial-index';

describe('spatial index', () => {
  it('finds what reaches into the cube of a place, not what lies above or below it', () => {
    const index = createSpatialIndex<{ x: number; y: number; z: number }>(8);
    const one = { x: 7.9, y: 7000, z: 0.5 };
    index.add(one, 0.5);
    expect(index.at({ x: 8.1, y: 7000, z: 0.5 })).toEqual([one]);
    expect(index.at({ x: 8.1, y: -7000, z: 0.5 })).toEqual([]);
  });

  it('finds by distance and forgets what is erased', () => {
    const index = createSpatialIndex<{ x: number; y: number; z: number }>(8);
    index.add({ x: 4, y: 0, z: 4 });
    index.add({ x: 300, y: 0, z: 4 });
    expect(index.within({ x: 0, y: 0, z: 0 }, 50)).toHaveLength(1);
    index.erase({ x: 4, y: 0, z: 4 }, 2);
    expect(index.within({ x: 0, y: 0, z: 0 }, 50)).toHaveLength(0);
  });
});
