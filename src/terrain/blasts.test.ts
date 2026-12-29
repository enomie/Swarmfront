import { describe, expect, it } from 'vitest';
import { carve, createBlastLog, isBlasted, type Crater, type Dent } from './blasts';
import { createDenter } from './dents';
import { sinkIntoDents } from './dent-shape';
import type { BlockMesh } from './block-mesh-data';
import { netSurface, PAD } from './surface-nets';

const crater = (x: number, y: number, z: number): Crater => ({ kind: 'crater', x, y, z, radius: 2.2 });
/** edge of the square pieces meshed here */
const CHUNK_SIZE = 32;
/** flat ground at height 8 */
const flat = (_x: number, y: number): number => 8 - y;
const dent = (x: number, z: number): Dent => ({ kind: 'dent', x, y: 8, z, radius: 0.08, depth: 0.04, nx: 0, ny: 1, nz: 0 });

/** the mesh of a field on one chunk */
function meshChunk(chunkX: number, _chunkZ: number, field: (x: number, y: number) => number): BlockMesh {
  const wide = CHUNK_SIZE + PAD * 2 + 1, high = 16;
  const samples = new Float32Array(wide * high * wide);
  for (let k = 0; k < wide; k++) {
    for (let i = 0; i < wide; i++) {
      for (let j = 0; j < high; j++) samples[i + wide * (k + wide * j)] = field(chunkX * CHUNK_SIZE + i - PAD, j);
    }
  }
  const { positions, normals, indices } = netSurface({
    samples, size: [wide, high, wide], stride: [1, wide * wide, wide], origin: [chunkX * CHUNK_SIZE - PAD, 0, -PAD], step: 1,
    from: [PAD, 1, PAD], to: [PAD + CHUNK_SIZE, high - 1, PAD + CHUNK_SIZE],
  });
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices) };
}

const dentMesh = (mesh: BlockMesh, dents: Dent[]): BlockMesh => createDenter(mesh)(dents);

/** edges used by one triangle only, away from the outer rim of the given chunks */
function openEdges(meshes: BlockMesh[], isInside: (x: number, z: number) => boolean): number {
  const uses = new Map<string, number>();
  for (const { positions, indices } of meshes) {
    const key = (i: number): string => [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!].map((v) => v.toFixed(3)).join(' ');
    for (let t = 0; t < indices.length; t += 3) {
      for (let e = 0; e < 3; e++) {
        const edge = [key(indices[t + e]!), key(indices[t + ((e + 1) % 3)]!)].sort().join('|');
        uses.set(edge, (uses.get(edge) ?? 0) + 1);
      }
    }
  }
  return [...uses].filter(([edge, count]) => count % 2 !== 0 && edge.split('|').every((point) => {
    const [x, , z] = point.split(' ').map(Number) as [number, number, number];
    return isInside(x, z);
  })).length;
}

describe('blasts', () => {
  it('takes a boulder by a shot only where its ground is gone', () => {
    const boulder = { position: { x: 2.5, y: 0, z: 0 }, reach: 3 };
    expect(isBlasted(boulder, [crater(0, 0, 0)])).toBe(true);
    expect(isBlasted(boulder, [{ ...crater(0, 0, 0), isShot: true }])).toBe(false);
  });

  it('hollows out a crater but never the bedrock', () => {
    const isBedrock = (_x: number, y: number): boolean => y <= -30;
    expect(carve(1, 0, 0, 0, [crater(0, 0, 0)], isBedrock)).toBeLessThan(0);
    expect(carve(1, 9, 0, 0, [crater(0, 0, 0)], isBedrock)).toBe(1);
    expect(carve(1, 0, -30, 0, [crater(0, -30, 0)], isBedrock)).toBe(1);
  });

  it('finds a dent from the places it reaches', () => {
    const log = createBlastLog();
    log.add(dent(7.98, 5));
    expect(log.dentsAt({ x: 8.02, y: 8, z: 5 })).toHaveLength(1);
    expect(log.dentsAt({ x: 8.02, y: -800, z: 5 })).toHaveLength(0);
  });

  it('lists the craters apart from the shots, which are far more', () => {
    const log = createBlastLog();
    log.add(dent(1, 1));
    log.add(crater(1, 8, 1));
    expect(log.craters).toEqual([log.all[1]]);
  });

});

describe('dents', () => {
  const at = { x: 16.3, z: 16.4 };

  it('presses a tiny hole into the surface', () => {
    const { positions } = dentMesh(meshChunk(0, 0, flat), [dent(at.x, at.z)]);
    let deepest = 8;
    for (let i = 1; i < positions.length; i += 3) deepest = Math.min(deepest, positions[i]!);
    expect(deepest).toBeLessThan(7.97);
    expect(deepest).toBeGreaterThanOrEqual(7.959);
    const point = { x: at.x, y: 8, z: at.z };
    sinkIntoDents(point, [dent(at.x, at.z)]);
    expect(point.y).toBeCloseTo(7.96);
  });

  it('keeps the surface closed, also across chunks', () => {
    const dents = [dent(CHUNK_SIZE - 0.02, 16.5), dent(CHUNK_SIZE + 0.05, 16.52)];
    const meshes = [0, 1].map((x): BlockMesh => dentMesh(meshChunk(x, 0, flat), dents));
    expect(openEdges(meshes, (x, z) => Math.abs(x - CHUNK_SIZE) < 4 && z > 2 && z < CHUNK_SIZE - 2)).toBe(0);
  });

  it('gives the same surface one by one as all at once', () => {
    const [a, b] = [dent(at.x, at.z), dent(at.x + 0.05, at.z)];
    const ground = meshChunk(0, 0, flat);
    // only the numbering of the vertices may differ
    const points = ({ positions }: BlockMesh): string[] =>
      Array.from({ length: positions.length / 3 }, (_, i) => [0, 1, 2].map((n) => positions[i * 3 + n]!.toFixed(3)).join(' ')).sort();
    expect(points(dentMesh(dentMesh(ground, [a]), [b]))).toEqual(points(dentMesh(ground, [a, b])));
  });
});

describe('a crater and older dents', () => {
  it('takes the dents on the ground it removes, but not later or distant ones', () => {
    const log = createBlastLog();
    const under = dent(1, 1), far = dent(9, 9), later = dent(1, 1);
    log.add(under);
    log.add(far);
    log.add(crater(1, 8, 1));
    log.add(later);
    expect([under.isGone, far.isGone, later.isGone]).toEqual([true, undefined, undefined]);
    const point = { x: 1, y: 8, z: 1 };
    sinkIntoDents(point, [under]);
    expect(point.y).toBe(8);
  });
});
