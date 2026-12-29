import { Vector3 } from 'three';
import { ground, PLANET_RADIUS, planetDensity } from './density';

/** how far above and below the plain ground the surface is looked for, in meters */
const BAND = 2.5;
/** fine enough not to step over a ledge */
const STEP = 0.25;
const HALVINGS = 8;
/** half the width over which the slope is measured */
const SLOPE_REACH = 0.5;

/** the first distance from the centre with rock, looking down from `from` to `to` in steps; null if there is none */
export function rockBelow(direction: Vector3, from: number, to: number, step: number): number | null {
  for (let radius = from; ; radius -= step) {
    if (planetDensity(direction.x * radius, direction.y * radius, direction.z * radius) > 0) return radius;
    if (radius <= to) return null;
  }
}

export interface SurfacePlace {
  point: Vector3;
  /** pointing into the air */
  normal: Vector3;
}

/**
 * Where the open ground lies in a direction from the centre, from the density alone: the same for everyone,
 * whatever is drawn. Null where there is none, as under an overhang or over a cave.
 */
export function surfacePlace(direction: Vector3): SurfacePlace | null {
  const { height } = ground(direction.x * PLANET_RADIUS, direction.y * PLANET_RADIUS, direction.z * PLANET_RADIUS);
  const density = (radius: number): number => planetDensity(direction.x * radius, direction.y * radius, direction.z * radius);
  const top = PLANET_RADIUS + height + BAND;
  const found = rockBelow(direction, top, PLANET_RADIUS + height - BAND, STEP);
  // rock at the very top is an overhang or a wall, not open ground
  if (found === null || found === top) return null;
  let below = found, above = found + STEP;
  for (let n = 0; n < HALVINGS; n++) {
    const middle = (above + below) / 2;
    if (density(middle) > 0) below = middle;
    else above = middle;
  }
  const point = direction.clone().multiplyScalar((above + below) / 2);
  const slope = (x: number, y: number, z: number): number =>
    planetDensity(point.x - x, point.y - y, point.z - z) - planetDensity(point.x + x, point.y + y, point.z + z);
  const normal = new Vector3(slope(SLOPE_REACH, 0, 0), slope(0, SLOPE_REACH, 0), slope(0, 0, SLOPE_REACH)).normalize();
  return { point, normal };
}
