import { Vector3 } from 'three';
import { CHUNK_SIZE, COLLIDER_RADIUS, SLICE_MS } from '../shared/config';
import type { Crater } from '../terrain/blasts';
import type { PlantSpot } from '../world/plant-spot';
import type { Plants } from '../world/plants';
import { isBoulderNear } from './boulder-spots';
import { cellsAround, type Cell } from './cells';
import { PLANET_RADIUS } from './density';
import { PLANT_CELL, placeCell } from './plant-spots';

const REACH = 170;
/** plant space is laid anew after this way, before the ground falls away under it too much */
const RECENTER = 250;
/** The plants around the viewer on the planet, always the same at the same place. */
export function createPlantCells(plants: Plants) {
  /** spots are searched once */
  const found = new Map<string, PlantSpot[]>();
  const shown = new Map<string, Vector3>();
  let wanted = new Map<string, Cell>();
  let open: Cell[] = [];
  const centeredAt = new Vector3(), lookedFrom = new Vector3();
  const craters: Crater[] = [];
  let isFirst = true;
  /** counts the changes of what is shown */
  let version = 0;

  return {
    get version(): number {
      // both only grow
      return version + plants.fieldsShown;
    },
    /** whether the plants of a cell stand here in full, built and on show */
    shows: (key: string): boolean => shown.has(key) && plants.isDrawn(key),
    /** all plants around the viewer are placed */
    get isComplete(): boolean {
      return !isFirst && open.length === 0;
    },
    /** `isComplete`: the ground and the boulders around the viewer are there */
    update(viewer: Vector3, isComplete: boolean, seconds: number): void {
      if (isFirst || centeredAt.distanceTo(viewer) > RECENTER) {
        centeredAt.copy(viewer).setLength(PLANET_RADIUS);
        plants.recenter(centeredAt);
        shown.clear();
        version++;
      }
      if (isFirst || shown.size === 0 || lookedFrom.distanceTo(viewer) >= 25) {
        isFirst = false;
        lookedFrom.copy(viewer);
        wanted = new Map(cellsAround(viewer, PLANT_CELL, REACH).map((cell) => [cell.join(), cell]));
        for (const key of shown.keys()) {
          if (wanted.has(key)) continue;
          plants.remove(key);
          shown.delete(key);
          version++;
        }
        open = [...wanted.values()].filter((cell) => !shown.has(cell.join()));
      }
      // with nothing standing, at the spawn point or when plant space is laid anew, all are placed at once
      const isBare = shown.size === 0;
      if (isComplete || isBare) {
        const until = isBare ? Infinity : performance.now() + SLICE_MS.plants;
        for (let i = open.length - 1; i >= 0 && performance.now() < until; i--) {
          const key = open[i]!.join();
          const spots = found.get(key) ?? placeCell(open[i]!, isBoulderNear);
          found.set(key, spots);
          plants.add(key, 0, 0, spots, craters);
          const [x, y, z] = open[i]!.map((v) => (v + 0.5) * PLANT_CELL);
          shown.set(key, new Vector3(x, y, z));
          version++;
          open.splice(i, 1);
        }
      }
      for (const [key, center] of shown) plants.setSolid(key, center.distanceTo(viewer) <= (COLLIDER_RADIUS + 1) * CHUNK_SIZE);
      plants.update(0, 0, seconds);
      if (isBare) plants.finish(0, 0);
    },
    blast(fresh: readonly Crater[]): void {
      if (fresh.length === 0) return;
      craters.push(...fresh);
      plants.blast(fresh);
    },
  };
}
