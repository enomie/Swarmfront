import type { ChunkBlasts } from '../terrain/blasts';
import { buildChunk, type SampleCache } from './chunk-build';
import type { ChunkMesh } from './surface-nets';

export interface MeshJob {
  x: number;
  z: number;
  blasts: ChunkBlasts;
  /** known from an earlier build, saves meshing it again */
  base?: ChunkMesh;
}

const cache: SampleCache = new Map();

self.onmessage = (event: MessageEvent<MeshJob>) => {
  const { x, z, blasts, base } = event.data;
  // copied instead of transferred: the three meshes share buffers where nothing was blasted
  self.postMessage({ x, z, blasts, build: buildChunk(x, z, blasts, base, cache) });
};
