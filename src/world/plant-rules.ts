import type { Vector3 } from 'three/webgpu';
import { PLANT } from '../shared/config';
import type { PlantSpot } from './plant-spot';
import { PLANT_SPECIES, PLANT_SPECIES_NAMES, type PlantSpeciesName } from './plant-species';

const TREES = PLANT_SPECIES_NAMES.filter((name) => PLANT_SPECIES[name].isTree);
const SPROUTS = PLANT_SPECIES_NAMES.filter((name) => !PLANT_SPECIES[name].isTree);

/** which rolls a world uses for its tries: the first of a tree and how far apart they are, the first of low growth */
export interface PlantSalts {
  tree: number;
  treeStride: number;
  sprout: number;
}

/**
 * What grows in one piece of ground, a chunk or a cell: at most one tree and some low growth. `find` looks for a
 * place with `room` around it, clear of the spots already taken, with the rolls from `salt` on.
 */
export function growPlants(
  key: string, roll: (salt: number) => number, salts: PlantSalts,
  find: (salt: number, room: number, spots: readonly PlantSpot[]) => Vector3 | null,
): PlantSpot[] {
  const spots: PlantSpot[] = [];
  const put = (names: readonly PlantSpeciesName[], salt: number, room: number): boolean => {
    const position = find(salt, room, spots);
    if (!position) return false;
    spots.push({
      id: `${key}:${salt}`,
      species: names[Math.floor(roll(salt + 1) * names.length)]!,
      variant: Math.floor(roll(salt + 2) * PLANT.variants),
      position,
      turn: roll(salt + 3) * Math.PI * 2,
    });
    return true;
  };

  // at most one tree, with a few tries to find it a place
  if (roll(0) < PLANT.treeShare) {
    for (let n = 0; n < PLANT.places && !put(TREES, salts.tree + n * salts.treeStride, PLANT.treeRoom); n++);
  }
  for (let n = 0; n < PLANT.places; n++) {
    const salt = salts.sprout + n * 8;
    if (roll(salt) <= PLANT.share) put(SPROUTS, salt + 1, PLANT.room);
  }
  return spots;
}
