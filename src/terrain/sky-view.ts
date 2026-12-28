import { Vector3, type Quaternion } from 'three';

const direction = new Vector3();

/** meters along a ray at which rock is looked for */
const DISTANCES = [1, 2, 3.5, 5.5, 8, 12, 16];
/** meters off the surface where the rays start */
const OFF_SURFACE = 0.8;
/** rock farther than this from a point cannot change what it sees; rock is looked up per whole meter */
export const SKY_REACH = OFF_SURFACE + DISTANCES.at(-1)! + 1;

/** straight up, and two rings of directions around it */
const DIRECTIONS: readonly (readonly [number, number, number])[] = [
  [0, 1, 0],
  ...[0.9, 0.45].flatMap((rise, ring) =>
    Array.from({ length: 6 }, (_, i) => {
      const angle = ((i + ring / 2) / 6) * Math.PI * 2;
      const flat = Math.sqrt(1 - rise * rise);
      return [Math.cos(angle) * flat, rise, Math.sin(angle) * flat] as const;
    }),
  ),
];

/**
 * How much of the sky a point of a surface sees, from 0 (deep in a cave) to 1 (in the open).
 * Only directions away from the surface count, so an open wall is not darker than open ground.
 */
export function skyView(
  x: number, y: number, z: number, nx: number, ny: number, nz: number,
  isRock: (x: number, y: number, z: number) => boolean,
  /** turns the up of flat ground into that of the place */
  turn?: Quaternion,
): number {
  const px = x + nx * OFF_SURFACE, py = y + ny * OFF_SURFACE, pz = z + nz * OFF_SURFACE;
  let free = 0, total = 0;
  for (const way of DIRECTIONS) {
    const [dx, dy, dz] = turn ? direction.set(...way).applyQuaternion(turn).toArray() : way;
    const weight = dx * nx + dy * ny + dz * nz + 0.15;
    if (weight <= 0) continue;
    total += weight;
    if (!DISTANCES.some((d) => isRock(px + dx * d, py + dy * d, pz + dz * d))) free += weight;
  }
  // a ceiling faces no sky direction at all
  return total === 0 ? 0 : free / total;
}
