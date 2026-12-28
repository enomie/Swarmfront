import { Vector3 } from 'three/webgpu';
import { CHUNK_SIZE, PLANT, SEED } from '../shared/config';
import { random } from '../terrain/noise';
import type { ChunkMesh } from '../terrain/surface-nets';
import { isOpenGround } from './open-ground';
import { PLANT_SPECIES_NAMES, type PlantSpeciesName } from './plant-species';

/** where a plant stands */
export interface PlantSpot {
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
  for (let n = 0; n < PLANT.places && count > 0; n++) {
    // other salts than the boulders use, so plants do not follow them
    const roll = (salt: number): number => random(chunkX, chunkZ, PLANT.salt + n * 8 + salt, SEED);
    const i = Math.floor(roll(0) * count) * 3;
    if (normals[i + 1]! < PLANT.flatness || roll(1) > PLANT.share) continue;
    const position = new Vector3(chunkX * CHUNK_SIZE + positions[i]!, positions[i + 1]!, chunkZ * CHUNK_SIZE + positions[i + 2]!);
    if (!isOpenGround(position, PLANT.room)) continue;
    if (boulders.some((b) => Math.hypot(b.position.x - position.x, b.position.z - position.z) < b.reach + PLANT.room)) continue;
    spots.push({
      species: PLANT_SPECIES_NAMES[Math.floor(roll(2) * PLANT_SPECIES_NAMES.length)]!,
      variant: Math.floor(roll(3) * PLANT.variants),
      position,
      turn: roll(4) * Math.PI * 2,
    });
  }
  return spots;
}
