import type { Crater } from '../terrain/blasts';
import { carve } from '../terrain/blasts';
import { BLAST, CHUNK_SIZE, MAX_Y, MIN_Y } from '../shared/config';
import { column, density, type Column } from './density';
import { SKY_REACH, skyView } from '../terrain/sky-view';
import type { ChunkMesh } from './surface-nets';

/** places whose answers are kept in a flat array, much faster than a map */
export interface Box {
  x: number;
  z: number;
  /** along x and z */
  width: number;
}

const BOTTOM = MIN_Y - Math.ceil(SKY_REACH);
const HEIGHT = MAX_Y - MIN_Y + 2 * Math.ceil(SKY_REACH);

/** Is there rock at a place of the world? Answered per whole meter and remembered, rays cross often. */
export function createRockLookup(craters: readonly Crater[] = [], box?: Box): (x: number, y: number, z: number) => boolean {
  const columns = new Map<number, Column>();
  const samples = new Map<number, boolean>();
  /** 0 unknown, 1 air, 2 rock */
  const inBox = box && new Uint8Array(box.width * box.width * HEIGHT);
  const look = (x: number, y: number, z: number): boolean => {
    const beside = (x + 32768) * 65536 + z + 32768;
    let at = columns.get(beside);
    if (!at) columns.set(beside, (at = column(x, z)));
    return carve(density(x, y, z, at), x, y, z, craters) > 0;
  };
  return (fx, fy, fz) => {
    const x = Math.round(fx), y = Math.round(fy), z = Math.round(fz);
    if (box) {
      const i = x - box.x, j = y - BOTTOM, k = z - box.z;
      if (i >= 0 && i < box.width && k >= 0 && k < box.width && j >= 0 && j < HEIGHT) {
        const index = i + box.width * (k + box.width * j);
        return (inBox![index] ||= look(x, y, z) ? 2 : 1) === 2;
      }
    }
    const key = ((x + 32768) * 65536 + z + 32768) * 512 + y + 256;
    let isRock = samples.get(key);
    if (isRock === undefined) samples.set(key, (isRock = look(x, y, z)));
    return isRock;
  };
}

/** one number for a vertex, to find it again; different vertices rarely share it */
const placeKey = (positions: Float32Array, at: number): number =>
  positions[at]! * 73856.093 + positions[at + 1]! * 19349.663 + positions[at + 2]! * 83492.791;

/**
 * How much sky each vertex of a chunk sees. `known` is the chunk before the craters: a vertex that did not
 * move and lies too far from all of them keeps what it saw.
 */
export function bakeSky(
  { positions, normals }: ChunkMesh, originX: number, originZ: number, craters: readonly Crater[], known?: ChunkMesh,
): Float32Array {
  const reach = Math.ceil(SKY_REACH) + 1;
  const isRock = createRockLookup(craters, { x: originX - reach, z: originZ - reach, width: CHUNK_SIZE + 2 * reach });
  const before = new Map<number, number>();
  if (known?.sky && craters.length > 0) {
    for (let v = 0; v < known.sky.length; v++) before.set(placeKey(known.positions, v * 3), v);
  }
  const sky = new Float32Array(positions.length / 3);
  for (let v = 0; v < sky.length; v++) {
    const x = originX + positions[v * 3]!, y = positions[v * 3 + 1]!, z = originZ + positions[v * 3 + 2]!;
    let old = before.size > 0 ? before.get(placeKey(positions, v * 3)) : undefined;
    if (old !== undefined && !(
      known!.positions[old * 3] === positions[v * 3] && known!.positions[old * 3 + 1] === y && known!.positions[old * 3 + 2] === positions[v * 3 + 2]
    )) old = undefined;
    const isTouched = (): boolean => craters.some(
      (c) => Math.hypot(x - c.x, y - c.y, z - c.z) < c.radius + BLAST.craterRoughness + SKY_REACH,
    );
    sky[v] = old !== undefined && !isTouched()
      ? known!.sky![old]!
      : skyView(x, y, z, normals[v * 3]!, normals[v * 3 + 1]!, normals[v * 3 + 2]!, isRock);
  }
  return sky;
}
