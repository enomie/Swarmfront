import { CHUNK_SIZE } from '../shared/config';
import { carve, type ChunkBlasts } from './blasts';
import { density } from './density';
import { dentMesh } from './dents';
import { settleRock } from './settle';
import { bakeSky } from './sky-bake';
import { meshChunk, type ChunkMesh } from './surface-nets';

export interface ChunkBuild {
  /** as the world was generated; props are placed on it */
  base: ChunkMesh;
  /** with craters; used for collision */
  solid: ChunkMesh;
  /** with craters and dents; what is drawn */
  mesh: ChunkMesh;
}

export function buildChunk(x: number, z: number, { craters, dents }: ChunkBlasts, base?: ChunkMesh): ChunkBuild {
  const plain = base ?? meshChunk(x, z, density, undefined, settleRock);
  const solid = craters.length === 0
    ? plain
    : meshChunk(x, z, density, (value, px, py, pz) => carve(value, px, py, pz, craters), settleRock);
  solid.sky ??= bakeSky(solid, x * CHUNK_SIZE, z * CHUNK_SIZE, craters);
  return { base: plain, solid, mesh: dentMesh(solid, x * CHUNK_SIZE, z * CHUNK_SIZE, dents) };
}
