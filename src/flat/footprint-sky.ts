import { createRockLookup } from './sky-bake';
import { skyView } from '../terrain/sky-view';

/** how much sky a spot of the flat terrain sees */
export function createFlatSky(): (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number {
  const isRock = createRockLookup();
  return (x, y, z, nx, ny, nz) => skyView(x, y, z, nx, ny, nz, isRock);
}
