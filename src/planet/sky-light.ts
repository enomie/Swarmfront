import { Quaternion, Vector3 } from 'three';
import { BLAST } from '../shared/config';
import type { Crater } from '../terrain/blasts';
import { SKY_REACH, skyView } from '../terrain/sky-view';
import { blastedDensity } from './blasted-density';
import { Y_AXIS } from '../shared/up';
import { distanceBetween } from '../shared/math';
import { cubeKey } from '../shared/spatial-index';


/**
 * How much sky a point of the planet's ground sees, from 0 (deep in a cave) to 1. `near` is a place close to all
 * points that are asked for: the rays are laid out with its up.
 */
export function createSkyLight(craters: readonly Crater[], near: readonly [number, number, number]) {
  const density = blastedDensity(1, craters);
  const turn = new Quaternion().setFromUnitVectors(Y_AXIS, new Vector3(...near).normalize());
  /** looked up per whole meter and remembered, rays cross often */
  const samples = new Map<number, boolean>();
  const isRock = (fx: number, fy: number, fz: number): boolean => {
    const x = Math.round(fx), y = Math.round(fy), z = Math.round(fz);
    const key = cubeKey(x, y, z);
    let found = samples.get(key);
    if (found === undefined) samples.set(key, (found = density(x, y, z) > 0));
    return found;
  };
  return (x: number, y: number, z: number, nx: number, ny: number, nz: number): number =>
    skyView(x, y, z, nx, ny, nz, isRock, turn);
}

type Look = ReturnType<typeof createSkyLight>;

/** a vertex within its block, to 1/64 m, as one number */
const placeKey = (positions: Float32Array, at: number): number =>
  [0, 1, 2].reduce((key, axis) => key * 16384 + Math.round(positions[at + axis]! * 64) + 4096, 0);

/**
 * The sky every vertex sees. Where a vertex was there before and no new crater is in the reach of its rays, what it
 * saw then still holds.
 */
export function bakeSky(
  { positions: p, normals: n }: { positions: Float32Array; normals: Float32Array },
  origin: readonly [number, number, number], seen: Look,
  before?: { positions: Float32Array; sky: Float32Array }, fresh: readonly Crater[] = [],
): Float32Array {
  const known = new Map<number, number>();
  if (before) {
    for (let v = 0; v < before.sky.length; v++) known.set(placeKey(before.positions, v * 3), before.sky[v]!);
  }
  const sky = new Float32Array(p.length / 3);
  for (let v = 0; v < sky.length; v++) {
    // the vertices count from `origin`
    const x = p[v * 3]! + origin[0], y = p[v * 3 + 1]! + origin[1], z = p[v * 3 + 2]! + origin[2];
    const here = { x, y, z };
    const isChanged = fresh.some((crater) => distanceBetween(here, crater) < crater.radius + BLAST.craterRoughness + SKY_REACH);
    const old = isChanged ? undefined : known.get(placeKey(p, v * 3));
    sky[v] = old ?? seen(x, y, z, n[v * 3]!, n[v * 3 + 1]!, n[v * 3 + 2]!);
  }
  return sky;
}
