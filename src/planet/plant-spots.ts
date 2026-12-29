import { Vector3 } from 'three';
import { CHUNK_SIZE, PLANT } from '../shared/config';
import type { PlantSpot } from '../world/plant-spot';
import { PLANT_SPECIES, PLANT_SPECIES_NAMES, type PlantSpeciesName } from '../world/plant-species';
import { diceOf, type Cell } from './cells';
import { surfacePlace } from './surface-place';

const TREES = PLANT_SPECIES_NAMES.filter((name) => PLANT_SPECIES[name].isTree);
const SPROUTS = PLANT_SPECIES_NAMES.filter((name) => !PLANT_SPECIES[name].isTree);
/** edge of a cell of plants */
export const PLANT_CELL = CHUNK_SIZE;
/** other salts than the boulders use, so plants do not follow them */
const SALT = PLANT.salt;

/** the open, level ground under a direction, or null */
function levelPlace(direction: Vector3): Vector3 | null {
  const place = surfacePlace(direction);
  return place && place.normal.dot(direction) >= PLANT.flatness ? place.point : null;
}

/** Where the plants of a cell stand, on the unblasted ground: at most one tree and some low growth. */
export function placeCell(cell: Cell, isTaken: (position: Vector3, room: number) => boolean): PlantSpot[] {
  const dice = diceOf(cell);
  const roll = (salt: number): number => dice(SALT + salt);
  const spots: PlantSpot[] = [];

  const put = (names: readonly PlantSpeciesName[], salt: number, room: number): boolean => {
    const around = (axis: number): number => (cell[axis]! + roll(salt + 4 + axis)) * PLANT_CELL;
    const position = levelPlace(new Vector3(around(0), around(1), around(2)).normalize());
    if (!position || isTaken(position, room) || spots.some((spot) => spot.position.distanceTo(position) < room)) return false;
    spots.push({
      id: `${cell.join()}:${salt}`,
      species: names[Math.floor(roll(salt + 1) * names.length)]!,
      variant: Math.floor(roll(salt + 2) * PLANT.variants),
      position,
      turn: roll(salt + 3) * Math.PI * 2,
    });
    return true;
  };

  // at most one tree, with a few tries to find it a place
  if (roll(0) < PLANT.treeShare) {
    for (let n = 0; n < PLANT.places && !put(TREES, 8 + n * 8, PLANT.treeRoom); n++);
  }
  for (let n = 0; n < PLANT.places; n++) {
    const salt = 200 + n * 8;
    if (roll(salt) <= PLANT.share) put(SPROUTS, salt + 1, PLANT.room);
  }
  return spots;
}
