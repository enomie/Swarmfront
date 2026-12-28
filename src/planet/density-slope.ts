import type { Position } from './density';

export interface Density {
  (x: number, y: number, z: number): number;
  /** may prove that a box holds no rock, which saves sampling it */
  isAllAir?: (low: Position, high: Position) => boolean;
}

/** how fast the density falls towards the air, per meter along each axis, measured `reach` to both sides */
export function densitySlope(density: Density, x: number, y: number, z: number, reach: number): [number, number, number] {
  const across = reach * 2;
  return [
    (density(x - reach, y, z) - density(x + reach, y, z)) / across,
    (density(x, y - reach, z) - density(x, y + reach, z)) / across,
    (density(x, y, z - reach) - density(x, y, z + reach)) / across,
  ];
}
