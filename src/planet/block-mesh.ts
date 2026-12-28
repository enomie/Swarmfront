import type { Density, Kept, Position } from './density';
import { removeFloating } from './remove-floating';
import { sampleBlock, sampleCube } from './sample-block';
import { netSurface, PAD } from '../terrain/surface-nets';

export interface BlockMesh {
  positions: Float32Array;
  /** pointing into the air */
  normals: Float32Array;
  indices: Uint32Array;
  /** share of the sky each vertex sees */
  sky?: Float32Array;
  /** the unchanged ground, if it was asked to be kept */
  plain?: Float32Array;
}

/** The mesh of a cube of `size` cells of `step` meters, starting at `origin`. */
export function meshBlock(origin: Position, size: number, density: Density, step = 1, isSettled = false, kept?: Kept): BlockMesh {
  // extra samples on both sides, so neighbouring blocks share their border vertices
  const width = size + PAD * 2;
  const [ox, oy, oz] = origin;
  const samples = sampleBlock(origin, width, PAD, density, step, kept);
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
