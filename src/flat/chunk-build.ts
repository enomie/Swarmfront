import { CHUNK_SIZE } from '../shared/config';
import { carve, type ChunkBlasts } from '../terrain/blasts';
import { density } from './density';
import { dentMesh } from '../terrain/dents';
import { settleRock } from './settle';
import { bakeSky } from './sky-bake';
import { meshSamples, sampleChunk, type ChunkMesh } from './surface-nets';

export interface ChunkBuild {
  /** as the world was generated; props are placed on it */
  base: ChunkMesh;
  /** with craters; used for collision */
  solid: ChunkMesh;
  /** with craters and dents; what is drawn */
  mesh: ChunkMesh;
}

/** chunks whose samples are kept; a blasted chunk is often hit again */
const CACHED_CHUNKS = 12;

/** generated samples of recently blasted chunks, the oldest first */
export type SampleCache = Map<string, Float32Array>;

export function buildChunk(x: number, z: number, { craters, dents }: ChunkBlasts, base?: ChunkMesh, cache?: SampleCache): ChunkBuild {
  const key = `${x},${z}`;
  let samples = cache?.get(key);
  const generated = (): Float32Array => (samples ??= sampleChunk(x, z, density, settleRock));
  const plain = base ?? meshSamples(x, z, generated());
  const solid = craters.length === 0
    ? plain
    : meshSamples(x, z, generated(), (value, px, py, pz) => carve(value, px, py, pz, craters));
  solid.sky ??= bakeSky(solid, x * CHUNK_SIZE, z * CHUNK_SIZE, craters, plain);
  if (cache && samples && craters.length > 0) {
    cache.delete(key);
    cache.set(key, samples);
    if (cache.size > CACHED_CHUNKS) cache.delete(cache.keys().next().value!);
  }
  return { base: plain, solid, mesh: dentMesh(solid, x * CHUNK_SIZE, z * CHUNK_SIZE, dents) };
}
