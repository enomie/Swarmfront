import type { Crater } from '../terrain/blasts';
import type { Density, Position } from './density';
import { removeFloating } from './remove-floating';
import { resample, sampleBlock, sampleCube } from './sample-block';
import { netSurface, PAD } from '../terrain/surface-nets';

export interface BlockMesh {
  positions: Float32Array;
  /** pointing into the air */
  normals: Float32Array;
  indices: Uint32Array;
  /** share of the sky each vertex sees */
  sky?: Float32Array;
}

/** what is kept of a block, so that blasting it does not compute all of it again */
export interface Kept {
  /** the density at its samples, with its first `craters` craters */
  samples?: Float32Array;
  craters: number;
  /** its vertices and the sky each of them sees */
  positions?: Float32Array;
  sky?: Float32Array;
}

/** The mesh of a cube of `size` cells of `step` meters, starting at `origin`. */
export function meshBlock(
  origin: Position, size: number, density: Density, step = 1, isSettled = false,
  /** read if filled, and filled for the next time */
  kept?: Kept,
  /** all craters of the block, needed with `kept` */
  craters: readonly Crater[] = [],
): BlockMesh {
  // extra samples on both sides, so neighbouring blocks share their border vertices
  const width = size + PAD * 2;
  const [ox, oy, oz] = origin;
  let samples = kept?.samples;
  if (samples) resample(samples, origin, width, PAD, density, step, craters.slice(kept!.craters));
  else samples = sampleBlock(origin, width, PAD, density, step);
  if (kept) {
    kept.samples = samples;
    kept.craters = craters.length;
    // what floats is taken out of a copy, as a later crater can cut loose more
    samples = samples.slice();
  }
  // coarse blocks have the plain ground, where nothing floats
  if (isSettled && step === 1) removeFloating(sampleCube(samples, width, [ox - PAD, oy - PAD, oz - PAD], density));
  let solid = 0;
  for (const value of samples) if (value > 0) solid++;

  if (solid === 0 || solid === samples.length) return toMesh([], [], []);

  const { positions, normals, indices } = netSurface({
    samples, size: [width, width, width], stride: [1, width, width * width],
    origin: [ox - PAD * step, oy - PAD * step, oz - PAD * step], step,
    from: [PAD, PAD, PAD], to: [PAD + size, PAD + size, PAD + size],
  });
  return toMesh(positions, normals, indices);
}

export const toMesh = (positions: number[], normals: number[], indices: number[]): BlockMesh => ({
  positions: new Float32Array(positions),
  normals: new Float32Array(normals),
  indices: new Uint32Array(indices),
});
