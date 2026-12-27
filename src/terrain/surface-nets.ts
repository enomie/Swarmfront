import { CHUNK_SIZE, MAX_Y, MIN_Y } from '../shared/config';
import { column, density, type Column } from './density';
import type { SampleGrid } from './settle';
import { smoothedSamples } from './smooth-walls';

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
/** edge of the squares sampled beyond a chunk */
const BLOCK = 8;

const index = (i: number, j: number, k: number): number => i + NX * (k + NX * j);

const CELLS = NX * NY * NX;
/** steps in the sample index along x, y and z */
const STRIDE = [1, NX * NX, NX] as const;
/**
 * Vertex of every cell after each number of passes, in sample coordinates. Kept between calls, because
 * fresh objects for each cell cost more than the arithmetic; `stamps` tells which entries are of this call.
 */
const points = Array.from({ length: SMOOTHING.length + 1 }, () => new Float64Array(CELLS * 3));
const stamps = Array.from({ length: SMOOTHING.length + 1 }, () => new Uint32Array(CELLS));
let stamp = 0;
/** the four cells around an edge, counter clockwise seen from its axis, as steps back from its sample */
const AROUND = [0, 1, 2].map((axis) => {
  const u = STRIDE[(axis + 1) % 3]!, v = STRIDE[(axis + 2) % 3]!;
  return [-u - v, -v, 0, -u];
});

/**
 * The field at every sample of a chunk, corrected by `settle`. This is the expensive half of meshing and
 * stays the same however the world is changed later. With `settle` thin walls are smoothed first.
 */
export function sampleChunk(
  chunkX: number,
  chunkZ: number,
  field: (x: number, y: number, z: number, at: Column) => number = density,
  /** corrects the generated rock before any change, see settle */
  settle?: (grid: SampleGrid) => void,
): Float32Array {
  const ox = chunkX * CHUNK_SIZE, oz = chunkZ * CHUNK_SIZE;
  if (!settle) {
    const samples = new Float32Array(NX * NY * NX);
    for (let k = 0; k < NX; k++) {
      for (let i = 0; i < NX; i++) {
        const x = ox + i - PAD, z = oz + k - PAD;
        const at = column(x, z);
        for (let j = 0; j < NY; j++) samples[index(i, j, k)] = field(x, j + MIN_Y, z, at);
      }
    }
    return samples;
  }
  const samples = smoothedSamples(field, ox - PAD, oz - PAD, NX, NY);
  /** squares beyond the chunk, only needed to follow a piece of rock that may be floating */
  const beyond = new Map<string, Float32Array>();
  const sample = (i: number, j: number, k: number): number => {
    if (i >= 0 && i < NX && k >= 0 && k < NX) return samples[index(i, j, k)]!;
    const x = ox + i - PAD, z = oz + k - PAD;
    const bx = Math.floor(x / BLOCK), bz = Math.floor(z / BLOCK);
    const key = `${bx},${bz}`;
    let block = beyond.get(key);
    if (!block) beyond.set(key, (block = smoothedSamples(field, bx * BLOCK, bz * BLOCK, BLOCK, NY)));
    return block[x - bx * BLOCK + BLOCK * (z - bz * BLOCK + BLOCK * j)]!;
  };
  settle({ values: samples, width: NX, height: NY, sample });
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

  stamp++;
  /** where the surface crosses the cell, before smoothing */
  const crossing = (cell: number, out: Float64Array): void => {
    for (let c = 0; c < 8; c++) corner[c] = samples[cell + (c & 1) + ((c >> 1) & 1) * STRIDE[1] + ((c >> 2) & 1) * STRIDE[2]]!;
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
    out[cell * 3] = (cell % NX) + x / count;
    out[cell * 3 + 1] = Math.floor(cell / STRIDE[1]) + y / count;
    out[cell * 3 + 2] = (Math.floor(cell / NX) % NX) + z / count;
  };

  /** whether the surface also crosses the face between a cell and its neighbour along `axis` */
  const isLinked = (cell: number, axis: number, side: number): boolean => {
    const face = cell + side * STRIDE[axis]!, u = STRIDE[(axis + 1) % 3]!, v = STRIDE[(axis + 2) % 3]!;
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
        const next = cell + (side * 2 - 1) * STRIDE[axis]!;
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
      const across = STRIDE[axis === 0 ? 1 : 0]!, over = STRIDE[axis === 2 ? 1 : 2]!;
      // the four edges of the cell that run along `axis`
      for (let e = 0; e < 4; e++) {
        const start = cell + (e & 1) * across + (e >> 1) * over;
        const a = samples[start]!;
        if (a > 0 === samples[start + STRIDE[axis]!]! > 0) continue;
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
    positions.push(last[cell * 3]! - PAD, last[cell * 3 + 1]! + MIN_Y, last[cell * 3 + 2]! - PAD);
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
    if (a > 0 === samples[start + STRIDE[axis]!]! > 0) return;
    const around = AROUND[axis]!;
    let p = vertex(start + around[0]!), q = vertex(start + around[1]!), r = vertex(start + around[2]!), s = vertex(start + around[3]!);
    // the other way round, so the face still looks into the air
    if (a <= 0) [p, q, r, s] = [s, r, q, p];
    // splitting along the shorter diagonal avoids saw teeth
    if (span(p, r) <= span(q, s)) indices.push(p, q, r, p, r, s);
    else indices.push(q, r, s, q, s, p);
  };

  for (let j = 1; j < NY - 1; j++) {
    for (let k = PAD; k < PAD + CHUNK_SIZE; k++) {
      for (let i = PAD; i < PAD + CHUNK_SIZE; i++) {
        const start = index(i, j, k);
        quad(start, 0);
        quad(start, 1);
        quad(start, 2);
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
  };
}
