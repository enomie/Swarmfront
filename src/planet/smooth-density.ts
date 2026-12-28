import type { Position } from './density';

/** how many samples around it a smoothed sample depends on */
export const SMOOTH_MARGIN = 4;

/** scratch space per cube size, so no pass allocates */
const spares: Float32Array[] = [];

/** smallest or largest value of each sample and its neighbours along one axis */
function pass(from: Float32Array, to: Float32Array, width: number, stride: number, isLargest: boolean): void {
  const block = stride * width, last = block - stride;
  for (let base = 0; base < from.length; base += block) {
    // the two ends have one neighbour only
    for (let lane = base; lane < base + stride; lane++) {
      const a = from[lane]!, b = from[lane + stride]!, c = from[lane + last]!, d = from[lane + last - stride]!;
      to[lane] = isLargest === b > a ? b : a;
      to[lane + last] = isLargest === d > c ? d : c;
    }
    // separate loops, so the inner one has no branch on the kind
    if (isLargest) {
      for (let at = base + stride; at < base + last; at++) {
        let value = from[at]!;
        const before = from[at - stride]!, after = from[at + stride]!;
        if (before > value) value = before;
        to[at] = after > value ? after : value;
      }
    } else {
      for (let at = base + stride; at < base + last; at++) {
        let value = from[at]!;
        const before = from[at - stride]!, after = from[at + stride]!;
        if (before < value) value = before;
        to[at] = after < value ? after : value;
      }
    }
  }
}

/** the passes of `axes` one after the other; the result is a new array */
function spread(values: Float32Array, width: number, isLargest: boolean, axes: readonly number[]): Float32Array {
  let spare = spares[0];
  if (spare?.length !== values.length) spare = spares[0] = new Float32Array(values.length);
  const result = new Float32Array(values.length);
  let from = values;
  axes.forEach((axis, n) => {
    // alternating, so that the last pass ends in the result
    const to = (axes.length - n) % 2 === 1 ? result : spare;
    pass(from, to, width, width ** axis, isLargest);
    from = to;
  });
  return result;
}

/** the two axes that run along the ground, for each axis that is closest to up */
const ALONG_GROUND = [[1, 2], [0, 2], [0, 1]] as const;

/**
 * As in the game: takes away thin upright skins of rock (shrink, then grow, along the ground only, so flat
 * ground and slabs stay) and fills pinholes and narrow tears (grow, then shrink). `values` is a cube with
 * `width` samples along each edge, its first sample at `origin`, `step` meters apart.
 */
export function smoothCube(
  values: Float32Array, width: number, [ox, oy, oz]: Position, step: number,
): Float32Array {
  /** opened along two axes, only computed for the directions of up that occur in the cube */
  const opened: (Float32Array | undefined)[] = [];
  const variant = (up: number): Float32Array =>
    (opened[up] ??= spread(spread(values, width, false, ALONG_GROUND[up]!), width, true, ALONG_GROUND[up]!));
  const upright = new Float32Array(values.length);
  for (let k = 0, at = 0; k < width; k++) {
    for (let j = 0; j < width; j++) {
      for (let i = 0; i < width; i++, at++) {
        const x = Math.abs(ox + i * step), y = Math.abs(oy + j * step), z = Math.abs(oz + k * step);
        upright[at] = variant(x >= y && x >= z ? 0 : y >= z ? 1 : 2)[at]!;
      }
    }
  }
  return spread(spread(upright, width, true, [0, 1, 2]), width, false, [0, 1, 2]);
}
