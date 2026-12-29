import { describe, expect, it } from 'vitest';
import { surfaceKind } from './surface';

describe('surfaceKind', () => {
  const place = { x: 7000, y: 0, z: 0 };

  it('is sand on level ground and rock on walls and ceilings, wherever on the planet', () => {
    expect(surfaceKind(place, { x: 1, y: 0, z: 0 })).toBe('sand');
    expect(surfaceKind(place, { x: 0.3, y: 0.95, z: 0 })).toBe('rock');
    expect(surfaceKind(place, { x: -1, y: 0, z: 0 })).toBe('rock');
  });

  it('is rock on what is hard, however level', () => {
    expect(surfaceKind(place, { x: 1, y: 0, z: 0 }, true)).toBe('rock');
  });
});
