import { Quaternion, Vector3 } from 'three';
import type { Crater } from '../terrain/blasts';
import { skyView } from '../terrain/sky-view';
import { blastedDensity } from './blasted-density';

const Y = new Vector3(0, 1, 0);

/**
 * How much sky a point of the planet's ground sees, from 0 (deep in a cave) to 1. `near` is a place close to all
 * points that are asked for: the rays are laid out with its up.
 */
export function createSkyLight(craters: readonly Crater[], near: readonly [number, number, number]) {
  const density = blastedDensity(1, craters);
  const turn = new Quaternion().setFromUnitVectors(Y, new Vector3(...near).normalize());
  /** looked up per whole meter and remembered, rays cross often */
  const samples = new Map<number, boolean>();
  const isRock = (fx: number, fy: number, fz: number): boolean => {
    const x = Math.round(fx), y = Math.round(fy), z = Math.round(fz);
    const key = ((x + 4096) * 8192 + y + 4096) * 8192 + z + 4096;
    let found = samples.get(key);
    if (found === undefined) samples.set(key, (found = density(x, y, z) > 0));
    return found;
  };
  return (x: number, y: number, z: number, nx: number, ny: number, nz: number): number =>
    skyView(x, y, z, nx, ny, nz, isRock, turn);
}
