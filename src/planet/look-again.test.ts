import { Group, Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { createLookAgain } from './look-again';

describe('createLookAgain', () => {
  it('is due the first time, then only after the viewer has gone far enough', () => {
    const look = createLookAgain(new Group(), 4);
    expect(look.isDue([0, 0, 0])).toBe(true);
    expect(look.isDue([0, 3, 0])).toBe(false);
    expect(look.isDue([0, 4, 0])).toBe(true);
    expect(look.isDue([0, 4, 0])).toBe(false);
  });

  it('is due when a block comes or goes, on a mark and on another change', () => {
    const terrain = new Group(), block = new Object3D();
    const look = createLookAgain(terrain, 4);
    look.isDue([0, 0, 0]);
    terrain.add(block);
    expect(look.isDue([0, 0, 0])).toBe(true);
    terrain.remove(block);
    expect(look.isDue([0, 0, 0])).toBe(true);
    look.markStale();
    expect(look.isStale).toBe(true);
    expect(look.isDue([0, 0, 0])).toBe(true);
    expect(look.isDue([0, 0, 0], true)).toBe(true);
    expect(look.isDue([0, 0, 0])).toBe(false);
  });
});
