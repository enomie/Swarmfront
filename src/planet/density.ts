import { clamp, smoothstep } from '../shared/math';
import { SEED } from '../shared/config';
import { noise3 } from '../terrain/noise';
import { createLattice } from './lattice';

/** radius of the sand level */
export const PLANET_RADIUS = 7000;
/** nothing is higher above the sand level */
export const MAX_HEIGHT = 54;
/** below this depth the planet is solid, so it has no inner surfaces */
export const MAX_DEPTH = 40;

/** noise of `size` meters; every offset is another pattern */
const noise = (x: number, y: number, z: number, size: number, offset: number): number =>
  noise3(x / size, y / size, z / size, SEED + offset);

/**
 * Noise that is `across` meters wide along the ground and `upright` meters along up, as the game has it
 * with x and z against y.
 */
function layered(x: number, y: number, z: number, distance: number, across: number, upright: number, offset: number): number {
  const scale = (PLANET_RADIUS / across + (distance - PLANET_RADIUS) / upright) / distance;
  return noise3(x * scale, y * scale, z * scale, SEED + offset);
}

/** x, y, z seen from the centre of the planet */
export type Position = readonly [number, number, number];

export interface Density {
  (x: number, y: number, z: number): number;
  /** may prove that a box holds no rock, which saves sampling it */
  isAllAir?: (low: Position, high: Position) => boolean;
  /** how it is made of ground that never changes and what was done to it since, so the former can be kept */
  parts?: {
    plain: (x: number, y: number, z: number) => number;
    change: (value: number, x: number, y: number, z: number) => number;
  };
}

/** the unchanged ground of a block's samples, kept so that blasting it does not compute it again */
export interface Kept {
  plain?: Float32Array;
}

interface Ground {
  /** ground height above the sand level, before rock layers and caves */
  height: number;
  /** 0 on sand, 1 on rock mountains */
  rock: number;
}

/**
 * The landscape along one direction from the centre, given as the point on the sand level. Sizes and
 * shapes are those of `column` in the game.
 */
export function ground(x: number, y: number, z: number): Ground {
  // domain warp: keeps mesas and canyons from looking round
  const wx = x + noise(x, y, z, 45, 1) * 18;
  const wy = y + noise(x, y, z, 45, 13) * 18;
  const wz = z + noise(x, y, z, 45, 2) * 18;

  const dunes = noise(wx, wy, wz, 60, 3) * 4 + noise(wx, wy, wz, 19, 4) * 1.2;
  const rock = smoothstep(0.08, 0.3, noise(wx, wy, wz, 110, 5) + noise(wx, wy, wz, 40, 6) * 0.25);
  const mesa = rock * (26 + noise(wx, wy, wz, 90, 7) * 14);
  const ridge = Math.abs(noise(wx, wy, wz, 150, 8) + noise(wx, wy, wz, 55, 9) * 0.2);
  const canyon = (1 - smoothstep(0.035, 0.13, ridge)) * 20;

  return { height: dunes + mesa - canyon, rock: Math.max(rock, smoothstep(0.5, 6, canyon)) };
}

/** how wide the crease is rounded where a hollow meets rock */
const ROUNDING = 6;

/** minimum with a rounded crease */
const roundedMin = (a: number, b: number): number => {
  const h = Math.max(ROUNDING - Math.abs(a - b), 0) / ROUNDING;
  return Math.min(a, b) - (h * h * ROUNDING) / 4;
};

/** the rock layers never add more than this to the ground */
const LAYER_REACH = 4.3;
/** spacing of the grid for everything wider than it: ground and caves */
const GRID = 4;
const HEIGHT = 0, ROCK = 1, TUNNEL_A = 2, TUNNEL_B = 3, CHAMBER = 4;

const slow = createLattice(GRID, 5, (x, y, z, out) => {
  const distance = Math.hypot(x, y, z) || 1;
  const scale = PLANET_RADIUS / distance;
  const at = ground(x * scale, y * scale, z * scale);
  out[HEIGHT] = at.height;
  out[ROCK] = at.rock;
  out[TUNNEL_A] = layered(x, y, z, distance, 34, 22, 20);
  out[TUNNEL_B] = layered(x, y, z, distance, 34, 22, 21);
  out[CHAMBER] = layered(x, y, z, distance, 26, 16, 22);
});
const here = new Float64Array(5);

/**
 * Positive inside rock, negative in air; roughly meters near the surface. The centre is the origin.
 * Coarse cells (`step` in meters) get the plain ground: rock layers and caves are finer than they can show.
 */
export function planetDensity(x: number, y: number, z: number, step = 1): number {
  const distance = Math.sqrt(x * x + y * y + z * z);
  const isCoarse = step > 4;
  // the limits only hold for fine cells: coarse ones need the true distance to place their vertices
  if (!isCoarse && distance <= PLANET_RADIUS - MAX_DEPTH) return 1;
  if (!isCoarse && distance >= PLANET_RADIUS + MAX_HEIGHT) return -1;
  if (distance === 0) return PLANET_RADIUS;

  slow.read(x, y, z, here);
  let value = PLANET_RADIUS + here[HEIGHT]! - distance;
  if (isCoarse) return value;
  const rock = here[ROCK]!;
  if (rock > 0 && value < 14 && value > -14) {
    // layered rock: ledges and overhangs that differ from layer to layer
    const layer = layered(x, y, z, distance, 14, 2.6, 10) * 3.2 + layered(x, y, z, distance, 5, 4, 11) * 1.1;
    value += layer * rock;
  }
  // tunnels follow the line where two noise fields are both near zero
  const a = here[TUNNEL_A]!, b = here[TUNNEL_B]!;
  const hollow = Math.max((0.14 - Math.sqrt(a * a + b * b)) * 26, (here[CHAMBER]! - 0.58) * 24);
  // caves fade out above the solid core
  const depthLeft = clamp((distance - (PLANET_RADIUS - MAX_DEPTH)) / 8, 0, 1);
  return roundedMin(value, -hollow + (1 - depthLeft) * 12);
}

/** whether all of a box is certainly open air, so nothing needs to be sampled there */
export function isAllAir(low: Position, high: Position): boolean {
  const nearest = Math.hypot(...low.map((from, axis) => Math.max(from, -high[axis]!, 0)));
  if (nearest >= PLANET_RADIUS + MAX_HEIGHT) return true;
  return nearest > PLANET_RADIUS + slow.largest(low, high, HEIGHT) + LAYER_REACH;
}
