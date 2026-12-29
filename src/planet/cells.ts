import { Vector3 } from 'three';
import { SEED } from '../shared/config';
import { random } from '../terrain/noise';
import { PLANET_RADIUS } from './density';

/** a cube of space; those the sand level runs through hold what stands on the ground there */
export type Cell = [number, number, number];

/** the dice of a cell: the same number for the same `salt` every time */
export const diceOf = ([i, j, k]: Cell) => (salt: number): number => random(i, j, k, SEED + 100 + salt);

/** whether the middle that the dice give a cell of edge `size` lies at the sand level, so the spread is even */
export function isAtSandLevel(cell: Cell, size: number): boolean {
  const roll = diceOf(cell);
  const [i, j, k] = cell;
  return Math.abs(Math.hypot(i + roll(0), j + roll(1), k + roll(2)) * size - PLANET_RADIUS) <= size / 2;
}

/** The cells of edge `size` at the sand level around the viewer; nearest last. */
export function cellsAround(viewer: Vector3, size: number, reach: number): Cell[] {
  const center = viewer.clone().setLength(PLANET_RADIUS);
  const low = (v: number): number => Math.floor((v - reach) / size);
  const high = (v: number): number => Math.ceil((v + reach) / size);
  const found: { cell: Cell; away: number }[] = [];
  const point = new Vector3();
  for (let i = low(center.x); i < high(center.x); i++) {
    for (let j = low(center.y); j < high(center.y); j++) {
      for (let k = low(center.z); k < high(center.z); k++) {
        const roll = diceOf([i, j, k]);
        point.set(i + roll(0), j + roll(1), k + roll(2)).multiplyScalar(size);
        const away = point.distanceTo(center);
        if (away <= reach && isAtSandLevel([i, j, k], size)) found.push({ cell: [i, j, k], away });
      }
    }
  }
  return found.sort((a, b) => b.away - a.away).map(({ cell }) => cell);
}

/** how far the viewer goes before the cells around them are gathered again, in meters */
const GATHER_AGAIN = 25;

/**
 * The cells around a viewer who moves: null as long as those gathered last still hold; the first time, after some
 * way or when forced, the new ones.
 */
export function createCellsNearby(size: number, reach: number) {
  let from: Vector3 | null = null;
  return (viewer: Vector3, isForced = false): Cell[] | null => {
    if (!isForced && from && from.distanceTo(viewer) < GATHER_AGAIN) return null;
    from = viewer.clone();
    return cellsAround(viewer, size, reach);
  };
}
