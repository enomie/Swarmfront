import { Vector3 } from 'three/webgpu';
import { CHUNK_SIZE, PLANT, SEED } from '../shared/config';
import { random } from '../terrain/noise';
import type { ChunkMesh } from '../terrain/surface-nets';
import { isOpenGround } from './open-ground';
import { PLANT_SPECIES, PLANT_SPECIES_NAMES, type PlantSpeciesName } from './plant-species';

const TREES = PLANT_SPECIES_NAMES.filter((name) => PLANT_SPECIES[name].isTree);
const SPROUTS = PLANT_SPECIES_NAMES.filter((name) => !PLANT_SPECIES[name].isTree);

/** where a plant stands */
export interface PlantSpot {
  /** names it for the whole match, whatever its damage is filed under */
  id: string;
  species: PlantSpeciesName;
  /** which of the grown variants of the species */
  variant: number;
  /** of its foot */
  position: Vector3;
  /** about the vertical, radians */
  turn: number;
}

/**
 * The plants on the flat ground of a chunk, clear of its boulders. Always the same for the same chunk; positions are in
 * world space.
 */
export function placePlants(
  chunkX: number, chunkZ: number, { positions, normals }: ChunkMesh,
  boulders: readonly { position: Vector3; reach: number }[],
): PlantSpot[] {
  const spots: PlantSpot[] = [];
  const count = positions.length / 3;
  // other salts than the boulders use, so plants do not follow them
  const roll = (salt: number): number => random(chunkX, chunkZ, PLANT.salt + salt, SEED);

  /** puts a plant on a mesh corner picked by the rolls from `salt` on, if it has room there */
  const put = (names: readonly PlantSpeciesName[], salt: number, room: number): boolean => {
    const i = Math.floor(roll(salt) * count) * 3;
    if (normals[i + 1]! < PLANT.flatness) return false;
    const position = new Vector3(chunkX * CHUNK_SIZE + positions[i]!, positions[i + 1]!, chunkZ * CHUNK_SIZE + positions[i + 2]!);
    if (!isOpenGround(position, room)) return false;
    const isNear = (other: Vector3, reach: number): boolean => Math.hypot(other.x - position.x, other.z - position.z) < reach + room;
    if (boulders.some((b) => isNear(b.position, b.reach)) || spots.some((s) => isNear(s.position, 0))) return false;
    spots.push({
      id: `${chunkX},${chunkZ}:${salt}`,
      species: names[Math.floor(roll(salt + 1) * names.length)]!,
      variant: Math.floor(roll(salt + 2) * PLANT.variants),
      position,
      turn: roll(salt + 3) * Math.PI * 2,
    });
    return true;
  };

  if (count === 0) return spots;
  // at most one tree, with a few tries to find it a place
  if (roll(0) < PLANT.treeShare) {
    for (let n = 0; n < PLANT.places && !put(TREES, 4 + n * 4, PLANT.treeRoom); n++);
  }
  for (let n = 0; n < PLANT.places; n++) {
    const salt = 100 + n * 8;
    if (roll(salt) <= PLANT.share) put(SPROUTS, salt + 1, PLANT.room);
  }
  return spots;
}
