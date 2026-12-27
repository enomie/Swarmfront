import { CHUNK_SIZE, MAX_Y, MIN_Y } from '../shared/config';
import { column, density, type Column } from './density';
import type { SampleGrid } from './settle';

export interface ChunkMesh {
  /** relative to the chunk corner, y is world height */
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  /** how much sky each vertex sees, see sky-view */
  sky?: Float32Array;
}

/** one entry per smoothing pass: how far a vertex moves towards the middle of its neighbours */
const SMOOTHING = [0.6, 0.6];
/** extra samples around the chunk, so neighbours share vertices and normals */
const PAD = SMOOTHING.length + 2;
const NX = CHUNK_SIZE + PAD * 2 + 1;
const NY = MAX_Y - MIN_Y + 1;

const index = (i: number, j: number, k: number): number => i + NX * (k + NX * j);

/**
 * The field at every sample of a chunk, corrected by `settle`. This is the expensive half of meshing and
 * stays the same however the world is changed later.
 */
export function sampleChunk(
  chunkX: number,
  chunkZ: number,
  field: (x: number, y: number, z: number, at: Column) => number = density,
  /** corrects the generated rock before any change, see settle */
  settle?: (grid: SampleGrid) => void,
): Float32Array {
  const ox = chunkX * CHUNK_SIZE, oz = chunkZ * CHUNK_SIZE;
  const samples = new Float32Array(NX * NY * NX);
  for (let k = 0; k < NX; k++) {
    for (let i = 0; i < NX; i++) {
      const x = ox + i - PAD, z = oz + k - PAD;
      const at = column(x, z);
      for (let j = 0; j < NY; j++) samples[index(i, j, k)] = field(x, j + MIN_Y, z, at);
    }
  }
  if (settle) {
    const columns = new Map<string, Column>();
    const sample = (i: number, j: number, k: number): number => {
      if (i >= 0 && i < NX && k >= 0 && k < NX) return samples[index(i, j, k)]!;
      const x = ox + i - PAD, z = oz + k - PAD;
      const key = `${x},${z}`;
      let at = columns.get(key);
      if (!at) columns.set(key, (at = column(x, z)));
      return field(x, j + MIN_Y, z, at);
    };
    settle({ values: samples, width: NX, height: NY, sample });
  }
  return samples;
}

/** Surface nets: one vertex per cell the surface crosses, one quad per grid edge with a sign change. */
export function meshChunk(
  chunkX: number,
  chunkZ: number,
  field: (x: number, y: number, z: number, at: Column) => number = density,
  /** what happened to the world since it was generated */
  change?: (value: number, x: number, y: number, z: number) => number,
  settle?: (grid: SampleGrid) => void,
): ChunkMesh {
  return meshSamples(chunkX, chunkZ, sampleChunk(chunkX, chunkZ, field, settle), change);
}

/** The mesh of sampled terrain; `generated` is left as it is, so it can be meshed again. */
export function meshSamples(
  chunkX: number,
  chunkZ: number,
  generated: Float32Array,
  change?: (value: number, x: number, y: number, z: number) => number,
): ChunkMesh {
  const ox = chunkX * CHUNK_SIZE, oz = chunkZ * CHUNK_SIZE;
  const samples = change ? generated.slice() : generated;
  if (change) {
    for (let k = 0; k < NX; k++) {
      for (let i = 0; i < NX; i++) {
        for (let j = 0; j < NY; j++) {
          const at = index(i, j, k);
          samples[at] = change(samples[at]!, ox + i - PAD, j + MIN_Y, oz + k - PAD);
        }
      }
    }
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const vertexOfCell = new Int32Array(NX * NY * NX).fill(-1);
  const corner = new Float32Array(8);

  type Point = readonly [number, number, number];
  /** vertex of every cell after each number of passes, in sample coordinates */
  const passes = Array.from({ length: SMOOTHING.length + 1 }, () => new Map<number, Point>());
  /** where the surface crosses the cell, before smoothing */
  const crossing = (i: number, j: number, k: number): Point => {
    for (let c = 0; c < 8; c++) corner[c] = samples[index(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]!;
    let x = 0, y = 0, z = 0, count = 0;
    for (let c = 0; c < 8; c++) {
      for (const bit of [1, 2, 4]) {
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
    return [i + x / count, j + y / count, k + z / count];
  };

  /** whether the surface also crosses the face between a cell and its neighbour along `axis` */
  const isLinked = (i: number, j: number, k: number, axis: number, side: number): boolean => {
    let inside = 0;
    for (let c = 0; c < 4; c++) {
      const u = c & 1, v = c >> 1;
      const at =
        axis === 0 ? index(i + side, j + u, k + v) : axis === 1 ? index(i + u, j + side, k + v) : index(i + u, j + v, k + side);
      if (samples[at]! > 0) inside++;
    }
    return inside > 0 && inside < 4;
  };

  const smoothed = (i: number, j: number, k: number, pass: number): Point => {
    const cell = index(i, j, k);
    let point = passes[pass]!.get(cell);
    if (point) return point;
    if (pass === 0) point = crossing(i, j, k);
    else {
      const own = smoothed(i, j, k, pass - 1);
      let x = 0, y = 0, z = 0, count = 0;
      for (let axis = 0; axis < 3; axis++) {
        for (let side = 0; side < 2; side++) {
          if (!isLinked(i, j, k, axis, side)) continue;
          const step = side * 2 - 1;
          const next = smoothed(i + (axis === 0 ? step : 0), j + (axis === 1 ? step : 0), k + (axis === 2 ? step : 0), pass - 1);
          x += next[0]; y += next[1]; z += next[2];
          count++;
        }
      }
      const weight = SMOOTHING[pass - 1]!;
      point = count === 0 ? own : [
        own[0] + (x / count - own[0]) * weight,
        own[1] + (y / count - own[1]) * weight,
        own[2] + (z / count - own[2]) * weight,
      ];
    }
    passes[pass]!.set(cell, point);
    return point;
  };

  type Cell = readonly [number, number, number];
  /** the four cells around the edge that starts at sample (i, j, k), counter clockwise seen from +axis */
  const cellsAround = (i: number, j: number, k: number, axis: number): Cell[] =>
    ([[1, 1], [0, 1], [0, 0], [1, 0]] as const).map(([u, v]): Cell =>
      axis === 0 ? [i, j - u, k - v] : axis === 1 ? [i - v, j, k - u] : [i - u, j - v, k],
    );

  /**
   * Normal of the faces around a cell's vertex, pointing into the air. It includes faces of the
   * neighbour chunk, so both sides of a seam are shaded alike.
   */
  const normalAt = (i: number, j: number, k: number): Point => {
    let x = 0, y = 0, z = 0;
    for (let axis = 0; axis < 3; axis++) {
      // the four edges of the cell that run along `axis`
      for (let e = 0; e < 4; e++) {
        const u = e & 1, v = e >> 1;
        const [si, sj, sk] = axis === 0 ? [i, j + u, k + v] : axis === 1 ? [i + u, j, k + v] : [i + u, j + v, k];
        const a = samples[index(si, sj, sk)]!;
        const b = samples[index(si + (axis === 0 ? 1 : 0), sj + (axis === 1 ? 1 : 0), sk + (axis === 2 ? 1 : 0))]!;
        if (a > 0 === b > 0) continue;
        const [p, q, r, s] = cellsAround(si, sj, sk, axis).map((cell) => smoothed(...cell, SMOOTHING.length)) as [Point, Point, Point, Point];
        // cross product of the diagonals: twice the area of the face, so large faces count more
        const ux = r[0] - p[0], uy = r[1] - p[1], uz = r[2] - p[2];
        const vx = s[0] - q[0], vy = s[1] - q[1], vz = s[2] - q[2];
        const sign = a > 0 ? 1 : -1;
        x += sign * (uy * vz - uz * vy);
        y += sign * (uz * vx - ux * vz);
        z += sign * (ux * vy - uy * vx);
      }
    }
    const length = Math.hypot(x, y, z) || 1;
    return [x / length, y / length, z / length];
  };

  const vertex = (i: number, j: number, k: number): number => {
    const cell = index(i, j, k);
    if (vertexOfCell[cell]! >= 0) return vertexOfCell[cell]!;
    const [px, py, pz] = smoothed(i, j, k, SMOOTHING.length);
    positions.push(px - PAD, py + MIN_Y, pz - PAD);
    normals.push(...normalAt(i, j, k));
    return (vertexOfCell[cell] = positions.length / 3 - 1);
  };

  /** squared distance between two vertices */
  const span = (a: number, b: number): number =>
    (positions[a * 3]! - positions[b * 3]!) ** 2 +
    (positions[a * 3 + 1]! - positions[b * 3 + 1]!) ** 2 +
    (positions[a * 3 + 2]! - positions[b * 3 + 2]!) ** 2;

  /** quad around the edge that starts at sample (i, j, k) and runs along `axis` */
  const quad = (i: number, j: number, k: number, axis: 0 | 1 | 2): void => {
    const a = samples[index(i, j, k)]!;
    const b = samples[index(i + (axis === 0 ? 1 : 0), j + (axis === 1 ? 1 : 0), k + (axis === 2 ? 1 : 0))]!;
    if (a > 0 === b > 0) return;
    const cells = cellsAround(i, j, k, axis).map((cell) => vertex(...cell));
    const [p, q, r, s] = (a > 0 ? cells : cells.reverse()) as [number, number, number, number];
    // splitting along the shorter diagonal avoids saw teeth
    if (span(p, r) <= span(q, s)) indices.push(p, q, r, p, r, s);
    else indices.push(q, r, s, q, s, p);
  };

  for (let j = 1; j < NY - 1; j++) {
    for (let k = PAD; k < PAD + CHUNK_SIZE; k++) {
      for (let i = PAD; i < PAD + CHUNK_SIZE; i++) {
        quad(i, j, k, 0);
        quad(i, j, k, 1);
        quad(i, j, k, 2);
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
  };
}
