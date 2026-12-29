import { BEDROCK_HEIGHT } from '../shared/config';
import { carve, type Crater } from '../terrain/blasts';
import { isAllAir, MAX_DEPTH, PLANET_RADIUS, planetDensity, type Density } from './density';

/** coarser cells than this can show neither caves nor craters */
export const FINE_STEP = 4;

/** as on flat ground, a bottom layer that no blast removes */
const isBedrock = (x: number, y: number, z: number): boolean => Math.hypot(x, y, z) <= PLANET_RADIUS - MAX_DEPTH + BEDROCK_HEIGHT;

/** the density of the planet for cells of `step` meters, with the craters blasted into it */
export function blastedDensity(step: number, craters: readonly Crater[]): Density {
  const density: Density = craters.length === 0 || step > FINE_STEP
    ? (x, y, z) => planetDensity(x, y, z, step)
    : (x, y, z) => carve(planetDensity(x, y, z, step), x, y, z, craters, isBedrock);
  // blocks are smoothed first and the craters cut out of the result
  if (step <= FINE_STEP) {
    density.blast = {
      natural: (x, y, z) => planetDensity(x, y, z, step),
      carve: (value, x, y, z, only = craters) => carve(value, x, y, z, only, isBedrock),
    };
  }
  // blasting only takes rock away, so what was all air still is
  if (step <= FINE_STEP) density.isAllAir = isAllAir;
  return density;
}
