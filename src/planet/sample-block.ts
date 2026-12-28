import { BLAST } from '../shared/config';
import type { Crater } from '../terrain/blasts';
import { MAX_DEPTH, PLANET_RADIUS, type Position, type Density } from './density';
import type { SampleCube } from './remove-floating';
import { SMOOTH_MARGIN, smoothCube } from './smooth-density';
import { thicken, THICKEN_MARGIN } from './thicken';

/**
 * The density at every sample of a block, `width` along each edge and starting `pad` cells before `origin`,
 * with thin walls and tears smoothed and thin lips thickened.
 */
export function sampleBlock(
  [ox, oy, oz]: Position, width: number, pad: number, density: Density, step: number,
): Float32Array {
  /** thin walls and tears are only fine enough to see with small cells, thin lips only with the finest */
  const smoothing = step <= 4 ? SMOOTH_MARGIN : 0;
  const thickening = step === 1 ? THICKEN_MARGIN : 0;
  const margin = smoothing + thickening;
  const wide = width + margin * 2;
  const shift = pad + margin;
  // most blocks above the ground are provably empty, without a single sample
  const low = [ox - shift * step, oy - shift * step, oz - shift * step] as const;
  const span = (wide - 1) * step;
  if (density.isAllAir?.(low, [low[0] + span, low[1] + span, low[2] + span])) return new Float32Array(width ** 3).fill(-1);
  let values: Float32Array = new Float32Array(wide ** 3);
  for (let k = 0, at = 0; k < wide; k++) {
    for (let j = 0; j < wide; j++) {
      for (let i = 0; i < wide; i++, at++) {
        values[at] = density(ox + (i - shift) * step, oy + (j - shift) * step, oz + (k - shift) * step);
      }
    }
  }
  // filters leave a cube of one kind as it is
  if (margin > 0 && isUniform(values)) return new Float32Array(width ** 3).fill(values[0]!);
  if (smoothing > 0) values = smoothCube(values, wide, [ox - shift * step, oy - shift * step, oz - shift * step], step);
  if (thickening > 0) values = thicken(values, wide, [ox - shift, oy - shift, oz - shift]);
  if (margin === 0) return values;

  const samples = new Float32Array(width ** 3);
  for (let k = 0; k < width; k++) {
    for (let j = 0; j < width; j++) {
      const row = margin + wide * (j + margin + wide * (k + margin));
      samples.set(values.subarray(row, row + width), width * (j + width * k));
    }
  }
  return samples;
}

/** how far beyond a crater its change of the density still moves the surface, in cells */
const BLEND = 4;

/**
 * Samples anew only where new craters can have changed something; `samples` are those of the block before them, and
 * `density` has all craters in it.
 */
export function resample(
  samples: Float32Array, origin: Position, width: number, pad: number, density: Density, step: number,
  craters: readonly Crater[],
): void {
  for (const crater of craters) {
    // the filters carry a change as far as their margins
    const half = (crater.radius + BLAST.craterRoughness) / step + BLEND + SMOOTH_MARGIN + THICKEN_MARGIN;
    const spans = [crater.x, crater.y, crater.z].map((at, axis) => {
      const middle = (at - origin[axis]!) / step + pad;
      return [Math.max(0, Math.floor(middle - half)), Math.min(width - 1, Math.ceil(middle + half))] as const;
    });
    if (spans.some(([from, to]) => from > to)) continue;
    // sampling takes cubes: the longest span, moved inside the block
    const edge = Math.max(...spans.map(([from, to]) => to - from + 1));
    const [x, y, z] = spans.map(([from]) => Math.min(from, width - edge)) as [number, number, number];
    const corner = [origin[0] + (x - pad) * step, origin[1] + (y - pad) * step, origin[2] + (z - pad) * step] as const;
    const cube = sampleBlock(corner, edge, 0, density, step);
    for (let k = 0; k < edge; k++) {
      for (let j = 0; j < edge; j++) {
        const row = edge * (j + edge * k);
        samples.set(cube.subarray(row, row + edge), x + width * (y + j + width * (z + k)));
      }
    }
  }
}

const isUniform = (values: Float32Array): boolean => {
  const isRock = values[0]! > 0;
  for (let at = 1; at < values.length; at++) if (values[at]! > 0 !== isRock) return false;
  return true;
};

/** edge of the cubes sampled beyond a block */
const BESIDE = 8;

/** The samples of a fine block for `removeFloating`, which also asks for samples around it. */
export function sampleCube(values: Float32Array, width: number, origin: Position, density: Density): SampleCube {
  const beyond = new Map<string, Float32Array>();
  const sample = (i: number, j: number, k: number): number => {
    if (i >= 0 && i < width && j >= 0 && j < width && k >= 0 && k < width) return values[i + width * (j + width * k)]!;
    const place = [origin[0] + i, origin[1] + j, origin[2] + k] as const;
    const corner = place.map((v) => Math.floor(v / BESIDE) * BESIDE) as [number, number, number];
    const key = corner.join();
    let cube = beyond.get(key);
    if (!cube) beyond.set(key, (cube = sampleBlock(corner, BESIDE, 0, density, 1)));
    return cube[place[0] - corner[0] + BESIDE * (place[1] - corner[1] + BESIDE * (place[2] - corner[2]))]!;
  };
  return { values, width, origin, sample, core: PLANET_RADIUS - MAX_DEPTH };
}
