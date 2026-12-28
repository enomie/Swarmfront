import { Vector3, type Object3D } from 'three';
import { CHUNK_SIZE, COLLIDER_RADIUS, PLANT } from '../shared/config';
import type { Crater } from '../terrain/blasts';
import type { PlantSpot } from '../world/plant-placement';
import { PLANT_SPECIES, PLANT_SPECIES_NAMES, type PlantSpeciesName } from '../world/plant-species';
import type { Plants } from '../world/plants';
import { cellsAround, diceOf, type Cell } from './boulders';
import { ground, PLANET_RADIUS } from './density';
import { groundBelow } from './ground-query';

const TREES = PLANT_SPECIES_NAMES.filter((name) => PLANT_SPECIES[name].isTree);
const SPROUTS = PLANT_SPECIES_NAMES.filter((name) => !PLANT_SPECIES[name].isTree);
/** a cell of the planet holds as much as a chunk of the flat world */
const CELL = CHUNK_SIZE;
const REACH = 170;
/** plant space is laid anew after this way, before the ground falls away under it too much */
const RECENTER = 250;
/** other salts than the boulders use, so plants do not follow them */
const SALT = PLANT.salt;
/** how long placing plants may take per frame, in milliseconds */
const BUDGET = 3;

/** the place of the drawn ground under a direction, if it is level surface; null if not, undefined if nothing is drawn */
function levelPlace(terrain: Object3D, direction: Vector3): Vector3 | null | undefined {
  const { height } = ground(direction.x * PLANET_RADIUS, direction.y * PLANET_RADIUS, direction.z * PLANET_RADIUS);
  const above = direction.clone().multiplyScalar(PLANET_RADIUS + height + 4);
  const hit = groundBelow(terrain, above, direction.clone().negate(), 12);
  if (!hit) return undefined;
  const isSurface = Math.abs(hit.point.length() - PLANET_RADIUS - height) <= 2.5;
  return isSurface && Math.abs(hit.normal.dot(direction)) >= PLANT.flatness ? hit.point : null;
}

/** Where the plants of a cell stand: at most one tree and some low growth. Undefined while its ground is not drawn. */
export function placeCell(
  terrain: Object3D, cell: Cell, isTaken: (position: Vector3, room: number) => boolean,
): PlantSpot[] | undefined {
  const dice = diceOf(cell);
  const roll = (salt: number): number => dice(SALT + salt);
  const spots: PlantSpot[] = [];
  let isDrawn = true;

  const put = (names: readonly PlantSpeciesName[], salt: number, room: number): boolean => {
    const around = (axis: number): number => (cell[axis]! + roll(salt + 4 + axis)) * CELL;
    const position = levelPlace(terrain, new Vector3(around(0), around(1), around(2)).normalize());
    if (position === undefined) isDrawn = false;
    if (!position || isTaken(position, room) || spots.some((spot) => spot.position.distanceTo(position) < room)) return false;
    spots.push({
      species: names[Math.floor(roll(salt + 1) * names.length)]!,
      variant: Math.floor(roll(salt + 2) * PLANT.variants),
      position,
      turn: roll(salt + 3) * Math.PI * 2,
    });
    return true;
  };

  if (roll(0) < PLANT.treeShare) {
    for (let n = 0; n < PLANT.places && !put(TREES, 8 + n * 8, PLANT.treeRoom); n++);
  }
  for (let n = 0; n < PLANT.places; n++) {
    const salt = 200 + n * 8;
    if (roll(salt) <= PLANT.share) put(SPROUTS, salt + 1, PLANT.room);
  }
  return isDrawn ? spots : undefined;
}

/** The plants around the viewer on the planet, always the same at the same place. */
export function createPlantCells(plants: Plants, terrain: Object3D, isTaken: (position: Vector3, room: number) => boolean) {
  /** spots are searched once */
  const found = new Map<string, PlantSpot[]>();
  const shown = new Map<string, Vector3>();
  let wanted = new Map<string, Cell>();
  let open: Cell[] = [];
  const centeredAt = new Vector3(), lookedFrom = new Vector3();
  const craters: Crater[] = [];
  let isFirst = true;

  return {
    /** `isComplete`: the ground and the boulders around the viewer are there */
    update(viewer: Vector3, isComplete: boolean, seconds: number): void {
      if (isFirst || centeredAt.distanceTo(viewer) > RECENTER) {
        centeredAt.copy(viewer).setLength(PLANET_RADIUS);
        plants.recenter(centeredAt);
        shown.clear();
      }
      if (isFirst || shown.size === 0 || lookedFrom.distanceTo(viewer) >= 25) {
        isFirst = false;
        lookedFrom.copy(viewer);
        wanted = new Map(cellsAround(viewer, CELL, REACH).map((cell) => [cell.join(), cell]));
        for (const key of shown.keys()) {
          if (wanted.has(key)) continue;
          plants.remove(key);
          shown.delete(key);
        }
        open = [...wanted.values()].filter((cell) => !shown.has(cell.join()));
      }
      if (isComplete) {
        const until = performance.now() + BUDGET;
        for (let i = open.length - 1; i >= 0 && performance.now() < until; i--) {
          const key = open[i]!.join();
          const spots = found.get(key) ?? placeCell(terrain, open[i]!, isTaken);
          if (!spots) continue;
          found.set(key, spots);
          plants.add(key, 0, 0, spots, craters);
          const [x, y, z] = open[i]!.map((v) => (v + 0.5) * CELL);
          shown.set(key, new Vector3(x, y, z));
          open.splice(i, 1);
        }
      }
      for (const [key, center] of shown) plants.setSolid(key, center.distanceTo(viewer) <= (COLLIDER_RADIUS + 1) * CHUNK_SIZE);
      plants.update(0, 0, seconds);
    },
    blast(fresh: readonly Crater[]): void {
      if (fresh.length === 0) return;
      craters.push(...fresh);
      plants.blast(fresh);
    },
  };
}
