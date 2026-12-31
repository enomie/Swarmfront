import type { Crater } from '../terrain/blasts';
import type { Density, Position } from './density';
import { toMesh, type BlockMesh } from '../terrain/block-mesh-data';
import { removeFloating } from './remove-floating';
import { resample, sampleBlock, sampleCube } from './sample-block';
import { netSurface, PAD } from '../terrain/surface-nets';

/** what is kept of a block, so that blasting it does not compute all of it again */
export interface Kept {
  /** the density at its samples, with its first `craters` craters */
  samples?: Float32Array;
  craters: number;
  /** its vertices and the sky each of them sees */
  positions?: Float32Array;
  sky?: Float32Array;
}

/** the memory of what is kept, to be handed over between threads instead of copied */
export const buffersOf = (kept: Kept | undefined): ArrayBufferLike[] =>
  [kept?.samples, kept?.positions, kept?.sky].flatMap((part) => (part ? [part.buffer] : []));

/** The mesh of a cube of `size` cells of `step` meters, starting at `origin`, its vertices seen from there. */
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
    // the vertices count from `origin`, so they stay exact however far that is
    origin: [-PAD * step, -PAD * step, -PAD * step], step,
    from: [PAD, PAD, PAD], to: [PAD + size, PAD + size, PAD + size],
  });
  return toMesh(positions, normals, indices);
}
