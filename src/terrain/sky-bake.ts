import type { Crater } from './blasts';
import { carve } from './blasts';
import { column, density, type Column } from './density';
import { skyView } from './sky-view';
import type { ChunkMesh } from './surface-nets';

/** Is there rock at a place of the world? Answered per whole meter and remembered, rays cross often. */
export function createRockLookup(craters: readonly Crater[] = []): (x: number, y: number, z: number) => boolean {
  const columns = new Map<number, Column>();
  const samples = new Map<number, boolean>();
  return (fx, fy, fz) => {
    const x = Math.round(fx), y = Math.round(fy), z = Math.round(fz);
    const beside = (x + 32768) * 65536 + z + 32768;
    const key = beside * 512 + y + 256;
    let isRock = samples.get(key);
    if (isRock === undefined) {
      let at = columns.get(beside);
      if (!at) columns.set(beside, (at = column(x, z)));
      samples.set(key, (isRock = carve(density(x, y, z, at), x, y, z, craters) > 0));
    }
    return isRock;
  };
}

/** How much sky each vertex of a chunk sees. */
export function bakeSky({ positions, normals }: ChunkMesh, originX: number, originZ: number, craters: readonly Crater[]): Float32Array {
  const isRock = createRockLookup(craters);
  const sky = new Float32Array(positions.length / 3);
  for (let v = 0; v < sky.length; v++) {
    sky[v] = skyView(
      originX + positions[v * 3]!, positions[v * 3 + 1]!, originZ + positions[v * 3 + 2]!,
      normals[v * 3]!, normals[v * 3 + 1]!, normals[v * 3 + 2]!, isRock,
    );
  }
  return sky;
}
