import { CHUNK_SIZE, MAX_Y, MIN_Y } from '../shared/config';
import { column, density, type Column } from './density';

export interface ChunkMesh {
  /** relative to the chunk corner, y is world height */
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  /** how much sky each vertex sees, see sky-view */
  sky?: Float32Array;
}

/** extra samples around the chunk, so neighbours share vertices and normals */
const PAD = 2;
const NX = CHUNK_SIZE + PAD * 2 + 1;
const NY = MAX_Y - MIN_Y + 1;

/** Surface nets: one vertex per cell the surface crosses, one quad per grid edge with a sign change. */
export function meshChunk(
  chunkX: number,
  chunkZ: number,
  field: (x: number, y: number, z: number, at: Column) => number = density,
): ChunkMesh {
  const ox = chunkX * CHUNK_SIZE, oz = chunkZ * CHUNK_SIZE;
  const samples = new Float32Array(NX * NY * NX);
  const index = (i: number, j: number, k: number): number => i + NX * (k + NX * j);
  for (let k = 0; k < NX; k++) {
    for (let i = 0; i < NX; i++) {
      const x = ox + i - PAD, z = oz + k - PAD;
      const at = column(x, z);
      for (let j = 0; j < NY; j++) samples[index(i, j, k)] = field(x, j + MIN_Y, z, at);
    }
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const vertexOfCell = new Int32Array(NX * NY * NX).fill(-1);
  const corner = new Float32Array(8);

  const vertex = (i: number, j: number, k: number): number => {
    const cell = index(i, j, k);
    if (vertexOfCell[cell]! >= 0) return vertexOfCell[cell]!;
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
    x /= count; y /= count; z /= count;
    // normal = negative gradient of the trilinear cell, pointing into the air
    let gx = 0, gy = 0, gz = 0;
    for (let c = 0; c < 8; c++) {
      const wx = c & 1 ? x : 1 - x, wy = c & 2 ? y : 1 - y, wz = c & 4 ? z : 1 - z;
      const v = corner[c]!;
      gx += v * (c & 1 ? 1 : -1) * wy * wz;
      gy += v * (c & 2 ? 1 : -1) * wx * wz;
      gz += v * (c & 4 ? 1 : -1) * wx * wy;
    }
    const length = Math.hypot(gx, gy, gz) || 1;
    positions.push(i - PAD + x, j + MIN_Y + y, k - PAD + z);
    normals.push(-gx / length, -gy / length, -gz / length);
    return (vertexOfCell[cell] = positions.length / 3 - 1);
  };

  /** quad around the edge that starts at sample (i, j, k) and runs along `axis` */
  const quad = (i: number, j: number, k: number, axis: 0 | 1 | 2): void => {
    const a = samples[index(i, j, k)]!;
    const b = samples[index(i + (axis === 0 ? 1 : 0), j + (axis === 1 ? 1 : 0), k + (axis === 2 ? 1 : 0))]!;
    if (a > 0 === b > 0) return;
    // the four cells around the edge, counter clockwise seen from +axis
    const cells = ([[1, 1], [0, 1], [0, 0], [1, 0]] as const).map(([u, v]) =>
      axis === 0 ? vertex(i, j - u, k - v) : axis === 1 ? vertex(i - v, j, k - u) : vertex(i - u, j - v, k),
    );
    const [p, q, r, s] = (a > 0 ? cells : cells.reverse()) as [number, number, number, number];
    indices.push(p, q, r, p, r, s);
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
