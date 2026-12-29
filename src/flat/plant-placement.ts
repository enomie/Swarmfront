import { Vector3 } from 'three/webgpu';
import { CHUNK_SIZE, PLANT, SEED } from '../shared/config';
import { random } from '../terrain/noise';
import type { ChunkMesh } from './surface-nets';
import { isOpenGround } from './open-ground';
import type { PlantSpot } from '../world/plant-spot';
import { growPlants } from '../world/plant-rules';

/**
 * The plants on the flat ground of a chunk, clear of its boulders. Always the same for the same chunk; positions are in
 * world space.
 */
export function placePlants(
  chunkX: number, chunkZ: number, { positions, normals }: ChunkMesh,
  boulders: readonly { position: Vector3; reach: number }[],
): PlantSpot[] {
  const count = positions.length / 3;
  // other salts than the boulders use, so plants do not follow them
  const roll = (salt: number): number => random(chunkX, chunkZ, PLANT.salt + salt, SEED);

  if (count === 0) return [];
  /** a mesh corner picked by the rolls, if it has room there */
  return growPlants(`${chunkX},${chunkZ}`, roll, { tree: 4, treeStride: 4, sprout: 100 }, (salt, room, spots) => {
    const i = Math.floor(roll(salt) * count) * 3;
    if (normals[i + 1]! < PLANT.flatness) return null;
    const position = new Vector3(chunkX * CHUNK_SIZE + positions[i]!, positions[i + 1]!, chunkZ * CHUNK_SIZE + positions[i + 2]!);
    if (!isOpenGround(position, room)) return null;
    const isNear = (other: Vector3, reach: number): boolean => Math.hypot(other.x - position.x, other.z - position.z) < reach + room;
    if (boulders.some((b) => isNear(b.position, b.reach)) || spots.some((s) => isNear(s.position, 0))) return null;
    return position;
  });
}
