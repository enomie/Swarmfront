import type { Position } from './density';

/**
 * Values that change slowly, computed only at the points of a grid and interpolated in between. The grid is
 * fixed in the world, so every thread and every block gets the same result.
 */
export function createLattice(spacing: number, channels: number, compute: (x: number, y: number, z: number, out: Float64Array) => void) {
  /** grid points of either sign per axis; the key of three of them is still an exact number */
  const OFFSET = 65536, SPAN = 131072;
  /** enough for all the blocks a thread works on at once; older points are computed again */
  const LIMIT = 400000;
  const points = new Map<number, Float64Array>();
  const corners: Float64Array[] = new Array(8);
  let cellKey = NaN;

  const point = (i: number, j: number, k: number): Float64Array => {
    const key = i + OFFSET + SPAN * (j + OFFSET + SPAN * (k + OFFSET));
    let values = points.get(key);
    if (!values) {
      if (points.size >= LIMIT) points.clear();
      points.set(key, (values = new Float64Array(channels)));
      compute(i * spacing, j * spacing, k * spacing, values);
    }
    return values;
  };

  /** writes all channels at a place into `out` */
  const read = (x: number, y: number, z: number, out: Float64Array): void => {
    const gx = x / spacing, gy = y / spacing, gz = z / spacing;
    const i = Math.floor(gx), j = Math.floor(gy), k = Math.floor(gz);
    const key = i + OFFSET + SPAN * (j + OFFSET + SPAN * (k + OFFSET));
    // neighbouring samples mostly share their cell
    if (key !== cellKey) {
      for (let c = 0; c < 8; c++) corners[c] = point(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2));
      cellKey = key;
    }
    const u = gx - i, v = gy - j, w = gz - k;
    const [a, b, c, d, e, f, g, h] = corners as [Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array];
    for (let n = 0; n < channels; n++) {
      const near = a[n]! + (b[n]! - a[n]!) * u, far = c[n]! + (d[n]! - c[n]!) * u;
      const low = near + (far - near) * v;
      const nearUp = e[n]! + (f[n]! - e[n]!) * u, farUp = g[n]! + (h[n]! - g[n]!) * u;
      out[n] = low + (nearUp + (farUp - nearUp) * v - low) * w;
    }
  };

  /** the largest value of a channel anywhere in a box: interpolation never exceeds the grid points */
  const largest = (low: Position, high: Position, channel: number): number => {
    let found = -Infinity;
    const from = low.map((v) => Math.floor(v / spacing)), to = high.map((v) => Math.ceil(v / spacing));
    for (let i = from[0]!; i <= to[0]!; i++) {
      for (let j = from[1]!; j <= to[1]!; j++) {
        for (let k = from[2]!; k <= to[2]!; k++) found = Math.max(found, point(i, j, k)[channel]!);
      }
    }
    return found;
  };

  return { read, largest };
}
