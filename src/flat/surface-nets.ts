import type { ChunkMesh } from '../terrain/chunk-mesh';
import { netSurface, PAD } from '../terrain/surface-nets';
export type { ChunkMesh };
import { CHUNK_SIZE, MAX_Y, MIN_Y } from '../shared/config';
import { column, density, type Column } from './density';
import type { SampleGrid } from './settle';
import { smoothedSamples } from './smooth-walls';

const NX = CHUNK_SIZE + PAD * 2 + 1;
const NY = MAX_Y - MIN_Y + 1;
/** edge of the squares sampled beyond a chunk */
const BLOCK = 8;

const index = (i: number, j: number, k: number): number => i + NX * (k + NX * j);

/**
 * The field at every sample of a chunk, corrected by `settle`. This is the expensive half of meshing and
 * stays the same however the world is changed later. With `settle` thin walls are smoothed first.
 */
export function sampleChunk(
  chunkX: number,
  chunkZ: number,
  field: (x: number, y: number, z: number, at: Column) => number = density,
  /** corrects the generated rock before any change, see settle */
  settle?: (grid: SampleGrid) => void,
): Float32Array {
  const ox = chunkX * CHUNK_SIZE, oz = chunkZ * CHUNK_SIZE;
  if (!settle) {
    const samples = new Float32Array(NX * NY * NX);
    for (let k = 0; k < NX; k++) {
      for (let i = 0; i < NX; i++) {
        const x = ox + i - PAD, z = oz + k - PAD;
        const at = column(x, z);
        for (let j = 0; j < NY; j++) samples[index(i, j, k)] = field(x, j + MIN_Y, z, at);
      }
    }
    return samples;
  }
  const samples = smoothedSamples(field, ox - PAD, oz - PAD, NX, NY);
  /** squares beyond the chunk, only needed to follow a piece of rock that may be floating */
  const beyond = new Map<string, Float32Array>();
  const sample = (i: number, j: number, k: number): number => {
    if (i >= 0 && i < NX && k >= 0 && k < NX) return samples[index(i, j, k)]!;
    const x = ox + i - PAD, z = oz + k - PAD;
    const bx = Math.floor(x / BLOCK), bz = Math.floor(z / BLOCK);
    const key = `${bx},${bz}`;
    let block = beyond.get(key);
    if (!block) beyond.set(key, (block = smoothedSamples(field, bx * BLOCK, bz * BLOCK, BLOCK, NY)));
    return block[x - bx * BLOCK + BLOCK * (z - bz * BLOCK + BLOCK * j)]!;
  };
  settle({ values: samples, width: NX, height: NY, sample });
  return samples;
}

/** The mesh of a chunk. */
export function meshChunk(
  chunkX: number,
  chunkZ: number,
  field: (x: number, y: number, z: number, at: Column) => number = density,
  /** what happened to the world since it was generated */
  change?: (value: number, x: number, y: number, z: number) => number,
  settle?: (grid: SampleGrid) => void,
): ChunkMesh {
  return meshSamples(chunkX, chunkZ, sampleChunk(chunkX, chunkZ, field, settle), change);
}

/** The mesh of sampled terrain; `generated` is left as it is, so it can be meshed again. */
export function meshSamples(
  chunkX: number,
  chunkZ: number,
  generated: Float32Array,
  change?: (value: number, x: number, y: number, z: number) => number,
): ChunkMesh {
  const ox = chunkX * CHUNK_SIZE, oz = chunkZ * CHUNK_SIZE;
  const samples = change ? generated.slice() : generated;
  if (change) {
    for (let k = 0; k < NX; k++) {
      for (let i = 0; i < NX; i++) {
        for (let j = 0; j < NY; j++) {
          const at = index(i, j, k);
          samples[at] = change(samples[at]!, ox + i - PAD, j + MIN_Y, oz + k - PAD);
        }
      }
    }
  }

  const { positions, normals, indices } = netSurface({
    samples, size: [NX, NY, NX], stride: [1, NX * NX, NX],
    origin: [-PAD, MIN_Y, -PAD], step: 1,
    from: [PAD, 1, PAD], to: [PAD + CHUNK_SIZE, NY - 1, PAD + CHUNK_SIZE],
  });
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
  };
}
