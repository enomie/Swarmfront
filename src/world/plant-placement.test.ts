import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE, SPAWN } from '../shared/config';
import { column } from '../terrain/density';
import { placePlants } from './plant-placement';
import { PLANT_SPECIES } from './plant-species';

/** flat ground of one chunk, at the height the columns report */
function flatChunk(chunkX: number, chunkZ: number, normalUp = 1) {
  const positions: number[] = [];
  for (let x = 0; x <= CHUNK_SIZE; x++) {
    for (let z = 0; z <= CHUNK_SIZE; z++) {
      positions.push(x, column(chunkX * CHUNK_SIZE + x, chunkZ * CHUNK_SIZE + z).height, z);
    }
  }
  const normals = positions.map((_, i) => (i % 3 === 1 ? normalUp : 0));
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array() };
}

const chunks = [-2, -1, 0, 1, 2].flatMap((x) => [-2, -1, 0, 1, 2].map((z) => [x, z] as const));
const plants = chunks.flatMap(([x, z]) => placePlants(x, z, flatChunk(x, z), []));

describe('plants', () => {
  it('are few', () => {
    expect(plants.length).toBeGreaterThan(0);
    expect(plants.length / chunks.length).toBeLessThan(8);
  });

  it('include a few trees, far apart', () => {
    const wide = Array.from({ length: 100 }, (_, i) => placePlants(i % 10, Math.floor(i / 10), flatChunk(i % 10, Math.floor(i / 10)), []));
    const trees = wide.map((spots) => spots.filter(({ species }) => PLANT_SPECIES[species].isTree));
    expect(Math.max(...trees.map((t) => t.length))).toBe(1);
    expect(trees.flat().length).toBeLessThan(wide.length / 2);
    expect(new Set(trees.flat().map((t) => t.species))).toEqual(new Set(['greatTree', 'mediumTree', 'smallTree']));
  });

  it('stand in the same places every time', () => {
    expect(placePlants(1, 2, flatChunk(1, 2), [])).toEqual(placePlants(1, 2, flatChunk(1, 2), []));
  });

  it('leave the start free', () => {
    for (const { position } of plants) {
      expect(Math.hypot(position.x - SPAWN.x, position.z - SPAWN.z)).toBeGreaterThanOrEqual(SPAWN.clearance);
    }
  });

  it('do not grow on steep ground', () => {
    expect(placePlants(1, 2, flatChunk(1, 2, 0.5), [])).toEqual([]);
  });

  it('do not stand inside a boulder', () => {
    const [x, z] = chunks.find(([x, z]) => placePlants(x, z, flatChunk(x, z), []).length > 0)!;
    const [first] = placePlants(x, z, flatChunk(x, z), []);
    const boulder = { position: new Vector3().copy(first!.position), reach: 1 };
    expect(placePlants(x, z, flatChunk(x, z), [boulder]).map(({ position }) => position)).not.toContainEqual(first!.position);
  });
});
