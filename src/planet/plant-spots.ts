import { Vector3 } from 'three';
import { CHUNK_SIZE, PLANT } from '../shared/config';
import type { PlantSpot } from '../world/plant-spot';
import { growPlants } from '../world/plant-rules';
import { diceOf, type Cell } from './cells';
import { surfacePlace } from './surface-place';

/** a cell of the planet holds as much as a chunk of the flat world */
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
  return growPlants(cell.join(), roll, { tree: 8, treeStride: 8, sprout: 200 }, (salt, room, spots) => {
    const around = (axis: number): number => (cell[axis]! + roll(salt + 4 + axis)) * PLANT_CELL;
    const position = levelPlace(new Vector3(around(0), around(1), around(2)).normalize());
    if (!position || isTaken(position, room) || spots.some((spot) => spot.position.distanceTo(position) < room)) return null;
    return position;
  });
}
