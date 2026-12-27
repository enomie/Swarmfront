import { MIN_Y } from '../shared/config';
import { column, type Column } from './density';

/** how many samples around it a smoothed sample depends on */
const MARGIN = 4;

export type Field = (x: number, y: number, z: number, at: Column) => number;

/**
 * Smallest or largest value of each sample and its neighbours, one axis after the other; up and down only
 * if `isUpright`.
 */
function spread(values: Float32Array, width: number, height: number, isLargest: boolean, isUpright = true): Float32Array {
  let from = values;
  const axes = [[1, width], [width, width], [width * width, height]] as const;
  for (const [stride, count] of isUpright ? axes : axes.slice(0, 2)) {
    const to = from.slice();
    for (let at = 0; at < from.length; at++) {
      const place = Math.floor(at / stride) % count;
      let value = from[at]!;
      if (place > 0) {
        const before = from[at - stride]!;
        if (isLargest ? before > value : before < value) value = before;
      }
      if (place < count - 1) {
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
 * Takes away thin upright skins of rock (shrink, then grow) and fills pinholes and narrow tears (grow,
 * then shrink). Flat ground, thick walls and flat slabs stay; slabs are thickened by settle instead.
 * Indices as in `smoothedSamples`.
 */
export function smoothWalls(values: Float32Array, width: number, height: number): Float32Array {
  const opened = spread(spread(values, width, height, false, false), width, height, true, false);
  return spread(spread(opened, width, height, true), width, height, false);
}

/**
 * The smoothed field of a square of columns, indexed `i + width * (k + width * j)`. It also reads the
 * field around the square, so squares that overlap agree and chunks meet without a gap.
 */
export function smoothedSamples(field: Field, x0: number, z0: number, width: number, height: number): Float32Array {
  const wide = width + MARGIN * 2;
  const raw = new Float32Array(wide * wide * height);
  for (let k = 0; k < wide; k++) {
    for (let i = 0; i < wide; i++) {
      const x = x0 + i - MARGIN, z = z0 + k - MARGIN;
      const at = column(x, z);
      for (let j = 0; j < height; j++) raw[i + wide * (k + wide * j)] = field(x, j + MIN_Y, z, at);
    }
  }
  const smooth = smoothWalls(raw, wide, height);
  const samples = new Float32Array(width * width * height);
  for (let j = 0; j < height; j++) {
    for (let k = 0; k < width; k++) {
      const row = MARGIN + wide * (k + MARGIN + wide * j);
      samples.set(smooth.subarray(row, row + width), width * (k + width * j));
    }
  }
  return samples;
}
