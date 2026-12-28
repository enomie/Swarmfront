import { BEDROCK_HEIGHT } from '../shared/config';
import { carve, type Crater } from '../terrain/blasts';
import { isAllAir, MAX_DEPTH, PLANET_RADIUS, planetDensity, type Density } from './density';

/** coarser cells than this can show neither caves nor craters */
export const FINE_STEP = 4;

/** as on flat ground, a bottom layer that no blast removes */
const isBedrock = (x: number, y: number, z: number): boolean => Math.hypot(x, y, z) <= PLANET_RADIUS - MAX_DEPTH + BEDROCK_HEIGHT;

/** the density of the planet for cells of `step` meters, with the craters blasted into it */
export function blastedDensity(step: number, craters: readonly Crater[]): Density {
  const plain = (x: number, y: number, z: number): number => planetDensity(x, y, z, step);
  const change = craters.length === 0 || step > FINE_STEP
    ? (value: number): number => value
    : (value: number, x: number, y: number, z: number): number => carve(value, x, y, z, craters, isBedrock);
  const density: Density = (x, y, z) => change(plain(x, y, z), x, y, z);
  density.parts = { plain, change };
  // blasting only takes rock away, so what was all air still is
  if (step <= FINE_STEP) density.isAllAir = isAllAir;
  return density;
}
