/** Surface nets on a sampled field, for any box of samples: the game's blocks and the demo's chunks. */

/** one entry per smoothing pass: how far a vertex moves towards the middle of its neighbours */
const SMOOTHING = [0.6, 0.6];
/** extra samples needed around the meshed cells, so neighbours share vertices and normals */
export const PAD = SMOOTHING.length + 2;

type Triple = readonly [number, number, number];

export interface SampledField {
  /** positive is solid */
  samples: Float32Array;
  /** samples along x, y and z */
  size: Triple;
  /** steps in `samples` along x, y and z */
  stride: Triple;
  /** where the first sample lies, and the distance between two samples */
  origin: Triple;
  step: number;
  /** the edges that start at these samples are meshed, `to` not included */
  from: Triple;
  to: Triple;
}

export interface SurfaceMesh {
  positions: number[];
  /** pointing into the air */
  normals: number[];
  indices: number[];
}

/**
 * Vertex of every cell after each number of passes, in sample coordinates. Kept between calls, because
 * fresh objects for each cell cost more than the arithmetic; `stamps` tells which entries are of this call.
 */
let points: Float64Array[] = [], stamps: Uint32Array[] = [];
let stamp = 0;

function reserve(cells: number): void {
  if ((stamps[0]?.length ?? 0) >= cells) return;
  points = Array.from({ length: SMOOTHING.length + 1 }, () => new Float64Array(cells * 3));
  stamps = Array.from({ length: SMOOTHING.length + 1 }, () => new Uint32Array(cells));
}

/** One vertex per cell the surface crosses, one quad per grid edge with a sign change. */
export function netSurface({ samples, size, stride, origin, step, from, to }: SampledField): SurfaceMesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const vertexOfCell = new Int32Array(samples.length).fill(-1);
  const corner = new Float32Array(8);

  reserve(samples.length);
  stamp++;
  const [sx, sy, sz] = stride;
  /** the four cells around an edge, counter clockwise seen from its axis, as steps back from its sample */
  const AROUND = [0, 1, 2].map((axis) => {
    const u = stride[(axis + 1) % 3]!, v = stride[(axis + 2) % 3]!;
    return [-u - v, -v, 0, -u];
  });
  /** where the surface crosses the cell, before smoothing */
  const crossing = (cell: number, out: Float64Array): void => {
    for (let c = 0; c < 8; c++) corner[c] = samples[cell + (c & 1) * sx + ((c >> 1) & 1) * sy + ((c >> 2) & 1) * sz]!;
    let x = 0, y = 0, z = 0, count = 0;
    for (let c = 0; c < 8; c++) {
      for (let bit = 1; bit <= 4; bit <<= 1) {
        if (c & bit) continue;
        const a = corner[c]!, b = corner[c | bit]!;
        if (a > 0 === b > 0) continue;
        const t = a / (a - b);
        x += (c & 1) + (bit === 1 ? t : 0);
        y += ((c >> 1) & 1) + (bit === 2 ? t : 0);
        z += ((c >> 2) & 1) + (bit === 4 ? t : 0);
        count++;
      }
    }
    out[cell * 3] = (Math.floor(cell / sx) % size[0]) + x / count;
    out[cell * 3 + 1] = (Math.floor(cell / sy) % size[1]) + y / count;
    out[cell * 3 + 2] = (Math.floor(cell / sz) % size[2]) + z / count;
  };

  /** whether the surface also crosses the face between a cell and its neighbour along `axis` */
  const isLinked = (cell: number, axis: number, side: number): boolean => {
    const face = cell + side * stride[axis]!, u = stride[(axis + 1) % 3]!, v = stride[(axis + 2) % 3]!;
    const inside = +(samples[face]! > 0) + +(samples[face + u]! > 0) + +(samples[face + v]! > 0) + +(samples[face + u + v]! > 0);
    return inside > 0 && inside < 4;
  };

  /** makes sure the vertex of a cell after `pass` passes is in `points[pass]` */
  const smooth = (cell: number, pass: number): void => {
    if (stamps[pass]![cell] === stamp) return;
    stamps[pass]![cell] = stamp;
    const out = points[pass]!;
    if (pass === 0) return crossing(cell, out);
    smooth(cell, pass - 1);
    const before = points[pass - 1]!;
    let x = 0, y = 0, z = 0, count = 0;
    for (let axis = 0; axis < 3; axis++) {
      for (let side = 0; side < 2; side++) {
        if (!isLinked(cell, axis, side)) continue;
        const next = cell + (side * 2 - 1) * stride[axis]!;
        smooth(next, pass - 1);
        x += before[next * 3]!; y += before[next * 3 + 1]!; z += before[next * 3 + 2]!;
        count++;
      }
    }
    const at = cell * 3, weight = SMOOTHING[pass - 1]!;
    const ownX = before[at]!, ownY = before[at + 1]!, ownZ = before[at + 2]!;
    out[at] = count === 0 ? ownX : ownX + (x / count - ownX) * weight;
    out[at + 1] = count === 0 ? ownY : ownY + (y / count - ownY) * weight;
    out[at + 2] = count === 0 ? ownZ : ownZ + (z / count - ownZ) * weight;
  };
  const last = points[SMOOTHING.length]!;

  /**
   * Normal of the faces around a cell's vertex, pointing into the air. It includes faces of the
   * neighbour chunk, so both sides of a seam are shaded alike.
   */
  const addNormal = (cell: number): void => {
    let x = 0, y = 0, z = 0;
    for (let axis = 0; axis < 3; axis++) {
      const across = stride[axis === 0 ? 1 : 0]!, over = stride[axis === 2 ? 1 : 2]!;
      // the four edges of the cell that run along `axis`
      for (let e = 0; e < 4; e++) {
        const start = cell + (e & 1) * across + (e >> 1) * over;
        const a = samples[start]!;
        if (a > 0 === samples[start + stride[axis]!]! > 0) continue;
        const around = AROUND[axis]!;
        const p = start + around[0]!, q = start + around[1]!, r = start + around[2]!, s = start + around[3]!;
        smooth(p, SMOOTHING.length);
        smooth(q, SMOOTHING.length);
        smooth(r, SMOOTHING.length);
        smooth(s, SMOOTHING.length);
        // cross product of the diagonals: twice the area of the face, so large faces count more
        const ux = last[r * 3]! - last[p * 3]!, uy = last[r * 3 + 1]! - last[p * 3 + 1]!, uz = last[r * 3 + 2]! - last[p * 3 + 2]!;
        const vx = last[s * 3]! - last[q * 3]!, vy = last[s * 3 + 1]! - last[q * 3 + 1]!, vz = last[s * 3 + 2]! - last[q * 3 + 2]!;
        const sign = a > 0 ? 1 : -1;
        x += sign * (uy * vz - uz * vy);
        y += sign * (uz * vx - ux * vz);
        z += sign * (ux * vy - uy * vx);
      }
    }
    const length = Math.hypot(x, y, z) || 1;
    normals.push(x / length, y / length, z / length);
  };

  const vertex = (cell: number): number => {
    if (vertexOfCell[cell]! >= 0) return vertexOfCell[cell]!;
    smooth(cell, SMOOTHING.length);
    positions.push(
      origin[0] + last[cell * 3]! * step,
      origin[1] + last[cell * 3 + 1]! * step,
      origin[2] + last[cell * 3 + 2]! * step,
    );
    addNormal(cell);
    return (vertexOfCell[cell] = positions.length / 3 - 1);
  };

  /** squared distance between two vertices */
  const span = (a: number, b: number): number =>
    (positions[a * 3]! - positions[b * 3]!) ** 2 +
    (positions[a * 3 + 1]! - positions[b * 3 + 1]!) ** 2 +
    (positions[a * 3 + 2]! - positions[b * 3 + 2]!) ** 2;

  /** quad around the edge that starts at this sample and runs along `axis` */
  const quad = (start: number, axis: number): void => {
    const a = samples[start]!;
    if (a > 0 === samples[start + stride[axis]!]! > 0) return;
    const around = AROUND[axis]!;
    let p = vertex(start + around[0]!), q = vertex(start + around[1]!), r = vertex(start + around[2]!), s = vertex(start + around[3]!);
    // the other way round, so the face still looks into the air
    if (a <= 0) [p, q, r, s] = [s, r, q, p];
    // splitting along the shorter diagonal avoids saw teeth
    if (span(p, r) <= span(q, s)) indices.push(p, q, r, p, r, s);
    else indices.push(q, r, s, q, s, p);
  };

  // the axis with the longest stride outermost, so the samples are read in order
  const [outer, middle, inner] = [0, 1, 2].sort((a, b) => stride[b]! - stride[a]!) as [number, number, number];
  for (let k = from[outer]!; k < to[outer]!; k++) {
    for (let j = from[middle]!; j < to[middle]!; j++) {
      for (let i = from[inner]!; i < to[inner]!; i++) {
        const start = k * stride[outer]! + j * stride[middle]! + i * stride[inner]!;
        quad(start, 0);
        quad(start, 1);
        quad(start, 2);
      }
    }
  }
  return { positions, normals, indices };
}
