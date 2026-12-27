import { SEED } from '../shared/config';
import { smoothstep } from '../shared/math';
import { noise3, random } from '../terrain/noise';

export const BOULDER_KINDS = ['block', 'slab', 'pillar', 'rubble'] as const;
export type BoulderKind = (typeof BOULDER_KINDS)[number];

interface Look {
  /** half extents of the shape at scale 1 */
  extent: readonly [number, number, number];
  /** random flat faces that are cut off the ball */
  cuts: number;
  /** higher gives sharper edges between the faces */
  sharpness: number;
}

export const LOOKS: Record<BoulderKind, Look> = {
  block: { extent: [1.1, 0.85, 0.95], cuts: 11, sharpness: 34 },
  slab: { extent: [1.6, 0.42, 1.15], cuts: 8, sharpness: 38 },
  pillar: { extent: [0.75, 2.1, 0.7], cuts: 9, sharpness: 30 },
  rubble: { extent: [1, 0.7, 0.85], cuts: 7, sharpness: 45 },
};

/**
 * Moves a direction of the unit ball onto the surface of a shape: flat faces with rounded edges,
 * weathered by noise. Every level of detail of a kind gets the same shape from it.
 */
export function boulderSurface(kind: BoulderKind): (x: number, y: number, z: number) => [number, number, number] {
  const { extent, cuts, sharpness } = LOOKS[kind];
  const seed = SEED + 40 + BOULDER_KINDS.indexOf(kind);
  // the six sides bound the shape, the cuts make it irregular
  const planes: [number, number, number, number][] = [
    [1, 0, 0, 1], [-1, 0, 0, 1], [0, 1, 0, 1], [0, -1, 0, 1], [0, 0, 1, 1], [0, 0, -1, 1],
  ];
  for (let i = 0; i < cuts; i++) {
    const height = random(i, 0, 0, seed) * 2 - 1, turn = random(i, 1, 0, seed) * Math.PI * 2;
    const flat = Math.sqrt(1 - height * height);
    planes.push([flat * Math.cos(turn), height, flat * Math.sin(turn), 0.66 + random(i, 2, 0, seed) * 0.34]);
  }

  return (x, y, z) => {
    let sum = 0;
    for (const [nx, ny, nz, distance] of planes) {
      const facing = x * nx + y * ny + z * nz;
      if (facing > 0.05) sum += Math.exp((-sharpness * distance) / facing);
    }
    let radius = -Math.log(sum) / sharpness;
    radius *= 1 + noise3(x * 2.3, y * 2.3, z * 2.3, seed) * 0.09 + noise3(x * 5.5, y * 5.5, z * 5.5, seed) * 0.03;
    // ledges of harder and softer layers, like the walls have them
    let width = radius * (1 + noise3(0.5, y * radius * 4, 0.5, seed + 9) * 0.1);
    // a standing rock: narrower towards the top, with weathered notches
    if (kind === 'pillar') width *= 1 - 0.3 * smoothstep(-0.4, 1, y) + noise3(0.5, y * 4.5, 0.5, seed) * 0.16;
    return [x * width * extent[0], y * radius * extent[1], z * width * extent[2]];
  };
}
