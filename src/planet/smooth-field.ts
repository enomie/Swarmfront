/** how many samples around it a smoothed sample depends on */
export const MARGIN = 4;

/** smallest or largest value of each sample and its neighbours, one of the `axes` after the other */
function spread(values: Float32Array, width: number, isLargest: boolean, axes: readonly number[]): Float32Array {
  let from = values;
  for (const stride of axes.map((axis) => width ** axis)) {
    const to = from.slice();
    for (let at = 0; at < from.length; at++) {
      const place = Math.floor(at / stride) % width;
      let value = from[at]!;
      if (place > 0) {
        const before = from[at - stride]!;
        if (isLargest ? before > value : before < value) value = before;
      }
      if (place < width - 1) {
        const after = from[at + stride]!;
        if (isLargest ? after > value : after < value) value = after;
      }
      to[at] = value;
    }
    from = to;
  }
  return from;
}

/** the two axes that run along the ground, for each axis that is closest to up */
const ALONG_GROUND = [[1, 2], [0, 2], [0, 1]] as const;

/**
 * As in the game: takes away thin upright skins of rock (shrink, then grow, along the ground only, so flat
 * ground and slabs stay) and fills pinholes and narrow tears (grow, then shrink). `values` is a cube with
 * `width` samples along each edge, its first sample at `origin`, `step` meters apart.
 */
export function smoothCube(
  values: Float32Array, width: number, [ox, oy, oz]: readonly [number, number, number], step: number,
): Float32Array {
  const opened = ALONG_GROUND.map((axes) => spread(spread(values, width, false, axes), width, true, axes));
  const upright = new Float32Array(values.length);
  for (let k = 0, at = 0; k < width; k++) {
    for (let j = 0; j < width; j++) {
      for (let i = 0; i < width; i++, at++) {
        const x = Math.abs(ox + i * step), y = Math.abs(oy + j * step), z = Math.abs(oz + k * step);
        upright[at] = opened[x >= y && x >= z ? 0 : y >= z ? 1 : 2]![at]!;
      }
    }
  }
  return spread(spread(upright, width, true, [0, 1, 2]), width, false, [0, 1, 2]);
}
