/** how many samples around it a smoothed sample depends on */
export const MARGIN = 4;

/** smallest or largest value of each sample and its neighbours, one axis after the other */
function spread(values: Float32Array, width: number, isLargest: boolean): Float32Array {
  let from = values;
  for (const stride of [1, width, width * width]) {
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

/**
 * Takes away thin skins of rock (shrink, then grow) and fills pinholes and narrow tears (grow, then
 * shrink), like the game. It works alike along all axes, because up differs from place to place here.
 * `values` is a cube with `width` samples along each edge.
 */
export function smoothCube(values: Float32Array, width: number): Float32Array {
  const opened = spread(spread(values, width, false), width, true);
  return spread(spread(opened, width, true), width, false);
}
