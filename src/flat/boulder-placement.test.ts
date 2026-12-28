import { isBlasted } from '../terrain/blasts';
import { describe, expect, it } from 'vitest';
import { SPAWN } from '../shared/config';
import { column } from './density';
import { placeBoulders } from './boulder-placement';
import { BOULDER_KINDS, boulderSurface, LOOKS } from '../world/boulder-shapes';

/** flat ground of one chunk, at the height the columns report */
function flatChunk(chunkX: number, chunkZ: number) {
  const positions: number[] = [];
  for (let x = 0; x <= 32; x++) {
    for (let z = 0; z <= 32; z++) positions.push(x, column(chunkX * 32 + x, chunkZ * 32 + z).height, z);
  }
  const normals = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array() };
}

const chunks = [-2, -1, 0, 1, 2].flatMap((x) => [-2, -1, 0, 1, 2].map((z) => [x, z] as const));
const boulders = chunks.flatMap(([x, z]) => placeBoulders(x, z, flatChunk(x, z)));

describe('boulders', () => {
  it('has every kind', () => {
    expect(new Set(boulders.map((b) => b.kind))).toEqual(new Set(BOULDER_KINDS));
  });

  it('stand in the same places every time', () => {
    expect(placeBoulders(1, 2, flatChunk(1, 2))).toEqual(placeBoulders(1, 2, flatChunk(1, 2)));
  });

  it('leave the start free', () => {
    for (const { position, reach } of boulders) {
      expect(Math.hypot(position.x - SPAWN.x, position.z - SPAWN.z)).toBeGreaterThanOrEqual(SPAWN.clearance + reach);
    }
  });

  it('go when a crater reaches into them', () => {
    const boulder = boulders[0]!;
    const { x, y, z } = boulder.position;
    expect(isBlasted(boulder, [{ x, y, z, radius: 3 }])).toBe(true);
    expect(isBlasted(boulder, [{ x: x + 50, y, z, radius: 3 }])).toBe(false);
  });

  it('keep their shape within the extent', () => {
    for (const kind of BOULDER_KINDS) {
      const surface = boulderSurface(kind);
      for (let i = 0; i < 200; i++) {
        const height = (i / 199) * 2 - 1, flat = Math.sqrt(1 - height * height);
        surface(flat * Math.cos(i), height, flat * Math.sin(i)).forEach((value, axis) => {
          expect(Math.abs(value)).toBeLessThan(LOOKS[kind].extent[axis]! * 1.3);
        });
      }
    }
  });
});
