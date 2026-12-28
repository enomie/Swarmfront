import { clamp, smoothstep } from '../shared/math';
import { SEED } from '../shared/config';
import { noise3 } from '../terrain/noise';

/** radius of the sand level */
export const PLANET_RADIUS = 1900;
/** nothing is higher above the sand level */
export const MAX_HEIGHT = 34;
/** below this depth the planet is solid, so it has no inner surfaces */
export const MAX_DEPTH = 36;

/** noise at a place, stretched to the given feature size; every offset is another pattern */
const noise = (x: number, y: number, z: number, size: number, offset: number): number =>
  noise3(x / size, y / size, z / size, SEED + offset);

export interface Ground {
  /** ground height above the sand level, before rock layers and caves */
  height: number;
  /** 0 on sand, 1 on rock mountains */
  rock: number;
}

/** The landscape along one direction from the centre, given as the point on the sand level. */
export function ground(x: number, y: number, z: number): Ground {
  // domain warp: keeps mesas and canyons from looking round
  const wx = x + noise(x, y, z, 45, 1) * 18;
  const wy = y + noise(x, y, z, 45, 2) * 18;
  const wz = z + noise(x, y, z, 45, 3) * 18;

  const dunes = noise(wx, wy, wz, 40, 4) * 3 + noise(wx, wy, wz, 15, 5) * 1.2;
  const rock = smoothstep(0.08, 0.3, noise(wx, wy, wz, 70, 6) + noise(wx, wy, wz, 30, 7) * 0.25);
  const mesa = rock * (18 + noise(wx, wy, wz, 60, 8) * 9);
  const ridge = Math.abs(noise(wx, wy, wz, 90, 9) + noise(wx, wy, wz, 40, 10) * 0.2);
  const canyon = (1 - smoothstep(0.035, 0.13, ridge)) * 17;

  return { height: dunes + mesa - canyon, rock: Math.max(rock, smoothstep(0.5, 6, canyon)) };
}

/** how deep inside a cave a point is; positive means hollow */
function caves(x: number, y: number, z: number): number {
  // tunnels follow the line where two noise fields are both near zero
  const tunnel = (0.15 - Math.hypot(noise(x, y, z, 30, 20), noise(x, y, z, 30, 21))) * 26;
  const chamber = (noise(x, y, z, 22, 22) - 0.58) * 24;
  return Math.max(tunnel, chamber);
}

/** Positive inside rock, negative in air; roughly meters near the surface. The centre is the origin.
 * Coarse cells (`step` in meters) get the plain ground: rock layers and caves are finer than they can show.
 */
export function planetDensity(x: number, y: number, z: number, step = 1): number {
  const distance = Math.hypot(x, y, z);
  const isCoarse = step > 4;
  // the limits only hold for fine cells: coarse ones need the true distance to place their vertices
  if (!isCoarse && distance <= PLANET_RADIUS - MAX_DEPTH) return 1;
  if (!isCoarse && distance >= PLANET_RADIUS + MAX_HEIGHT) return -1;
  if (distance === 0) return PLANET_RADIUS;

  const scale = PLANET_RADIUS / distance;
  const at = ground(x * scale, y * scale, z * scale);
  let value = PLANET_RADIUS + at.height - distance;
  if (isCoarse) return value;
  if (at.rock > 0 && Math.abs(value) < 14) {
    // layered rock: ledges and overhangs that differ from shell to shell
    value += (noise3(distance / 2.6, 0.5, 0.5, SEED + 11) * 2.2 + noise(x, y, z, 9, 12) * 1.4) * at.rock;
  }
  // caves fade out above the solid core
  const depthLeft = clamp((distance - (PLANET_RADIUS - MAX_DEPTH)) / 8, 0, 1);
  return Math.min(value, -caves(x, y, z) + (1 - depthLeft) * 8);
}
