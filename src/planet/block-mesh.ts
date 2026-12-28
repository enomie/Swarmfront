import type { Density, Position } from './density';
import { removeFloating } from './remove-floating';
import { sampleBlock, sampleCube } from './sample-block';

/** one entry per smoothing pass, as in the game */
const SMOOTHING = [0.6, 0.6];
/** extra samples around a block, which smoothing needs */
const PAD = SMOOTHING.length + 2;

export interface BlockMesh {
  positions: Float32Array;
  /** pointing into the air */
  normals: Float32Array;
  indices: Uint32Array;
  /** share of the sky each vertex sees */
  sky?: Float32Array;
}

/**
 * Surface nets on a cube of `size` cells of `step` meters, starting at `origin`. The game's mesher is bound
 * to its flat chunks, so the planet demo has this small one.
 */
export function meshBlock(origin: Position, size: number, density: Density, step = 1, isSettled = false): BlockMesh {
  // extra samples on both sides, so neighbouring blocks share their border vertices
  const width = size + PAD * 2;
  const stride = [1, width, width * width] as const;
  const [ox, oy, oz] = origin;
  const samples = sampleBlock(origin, width, PAD, density, step);
  // coarse blocks have the plain ground, where nothing floats
  if (isSettled && step === 1) removeFloating(sampleCube(samples, width, [ox - PAD, oy - PAD, oz - PAD], density));
  let solid = 0;
  for (const value of samples) if (value > 0) solid++;

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  if (solid === 0 || solid === samples.length) return toMesh(positions, normals, indices);

  const vertexOfCell = new Int32Array(width ** 3).fill(-1);
  /**
   * Vertex of every cell after each number of smoothing passes, in sample coordinates; `isKnown` tells
   * which are computed. Flat arrays, because objects per cell cost more than the arithmetic.
   */
  const points = Array.from({ length: SMOOTHING.length + 1 }, () => new Float32Array(width ** 3 * 3));
  const isKnown = Array.from({ length: SMOOTHING.length + 1 }, () => new Uint8Array(width ** 3));

  /** where the surface crosses the cell */
  const crossing = (cell: number, out: Float32Array): void => {
    let x = 0, y = 0, z = 0, count = 0;
    for (let c = 0; c < 8; c++) {
      for (let bit = 1; bit <= 4; bit <<= 1) {
        if (c & bit) continue;
        const from = cell + (c & 1) + ((c >> 1) & 1) * width + ((c >> 2) & 1) * width * width;
        const a = samples[from]!, b = samples[from + stride[bit >> 1]!]!;
        if (a > 0 === b > 0) continue;
        const t = a / (a - b);
        x += (c & 1) + (bit === 1 ? t : 0);
        y += ((c >> 1) & 1) + (bit === 2 ? t : 0);
        z += ((c >> 2) & 1) + (bit === 4 ? t : 0);
        count++;
      }
    }
    out[cell * 3] = (cell % width) + x / count;
    out[cell * 3 + 1] = (Math.floor(cell / width) % width) + y / count;
    out[cell * 3 + 2] = Math.floor(cell / (width * width)) + z / count;
  };

  /** whether the surface also crosses the face between a cell and its neighbour along `axis` */
  const isLinked = (cell: number, axis: number, side: number): boolean => {
    const face = cell + side * stride[axis]!, u = stride[(axis + 1) % 3]!, v = stride[(axis + 2) % 3]!;
    const inside = +(samples[face]! > 0) + +(samples[face + u]! > 0) + +(samples[face + v]! > 0) + +(samples[face + u + v]! > 0);
    return inside > 0 && inside < 4;
  };

  /** the smoothing of the game: each pass moves a vertex towards the middle of its neighbours */
  const smooth = (cell: number, level: number): void => {
    if (isKnown[level]![cell]) return;
    isKnown[level]![cell] = 1;
    const out = points[level]!;
    if (level === 0) return crossing(cell, out);
    smooth(cell, level - 1);
    const before = points[level - 1]!;
    let x = 0, y = 0, z = 0, count = 0;
    for (let axis = 0; axis < 3; axis++) {
      for (let side = 0; side < 2; side++) {
        if (!isLinked(cell, axis, side)) continue;
        const next = cell + (side * 2 - 1) * stride[axis]!;
        smooth(next, level - 1);
        x += before[next * 3]!; y += before[next * 3 + 1]!; z += before[next * 3 + 2]!;
        count++;
      }
    }
    const at = cell * 3, weight = SMOOTHING[level - 1]!;
    const ownX = before[at]!, ownY = before[at + 1]!, ownZ = before[at + 2]!;
    out[at] = count === 0 ? ownX : ownX + (x / count - ownX) * weight;
    out[at + 1] = count === 0 ? ownY : ownY + (y / count - ownY) * weight;
    out[at + 2] = count === 0 ? ownZ : ownZ + (z / count - ownZ) * weight;
  };
  const last = points[SMOOTHING.length]!;

  /** the four cells around an edge, counter clockwise seen from its axis, as steps back from its sample */
  const around = [0, 1, 2].map((axis) => {
    const u = stride[(axis + 1) % 3]!, v = stride[(axis + 2) % 3]!;
    return [-u - v, -v, 0, -u] as const;
  });

  /**
   * Normal of the smoothed faces around a cell's vertex, as in the game. It includes faces of the
   * neighbour block, so both sides of a seam are shaded alike.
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
        const back = around[axis]!;
        const p = start + back[0], q = start + back[1], r = start + back[2], t = start + back[3];
        smooth(p, SMOOTHING.length);
        smooth(q, SMOOTHING.length);
        smooth(r, SMOOTHING.length);
        smooth(t, SMOOTHING.length);
        // cross product of the diagonals: twice the area of the face, so large faces count more
        const ux = last[r * 3]! - last[p * 3]!, uy = last[r * 3 + 1]! - last[p * 3 + 1]!, uz = last[r * 3 + 2]! - last[p * 3 + 2]!;
        const vx = last[t * 3]! - last[q * 3]!, vy = last[t * 3 + 1]! - last[q * 3 + 1]!, vz = last[t * 3 + 2]! - last[q * 3 + 2]!;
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
    const x = last[cell * 3]!, y = last[cell * 3 + 1]!, z = last[cell * 3 + 2]!;
    const px = ox + (x - PAD) * step;
    const py = oy + (y - PAD) * step;
    const pz = oz + (z - PAD) * step;
    positions.push(px, py, pz);
    addNormal(cell);
    return (vertexOfCell[cell] = positions.length / 3 - 1);
  };

  /** squared distance between two vertices */
  const span = (a: number, b: number): number =>
    (positions[a * 3]! - positions[b * 3]!) ** 2 +
    (positions[a * 3 + 1]! - positions[b * 3 + 1]!) ** 2 +
    (positions[a * 3 + 2]! - positions[b * 3 + 2]!) ** 2;

  for (let k = PAD; k < PAD + size; k++) {
    for (let j = PAD; j < PAD + size; j++) {
      for (let i = PAD; i < PAD + size; i++) {
        const start = i + width * (j + width * k);
        const a = samples[start]!;
        for (let axis = 0; axis < 3; axis++) {
          if (a > 0 === samples[start + stride[axis]!]! > 0) continue;
          const u = stride[(axis + 1) % 3]!, v = stride[(axis + 2) % 3]!;
          let p = vertex(start - u - v), q = vertex(start - v), r = vertex(start), s = vertex(start - u);
          if (a <= 0) [p, q, r, s] = [s, r, q, p];
          // splitting along the shorter diagonal avoids saw teeth
          if (span(p, r) <= span(q, s)) indices.push(p, q, r, p, r, s);
          else indices.push(q, r, s, q, s, p);
        }
      }
    }
  }
  return toMesh(positions, normals, indices);
}

export const toMesh = (positions: number[], normals: number[], indices: number[]): BlockMesh => ({
  positions: new Float32Array(positions),
  normals: new Float32Array(normals),
  indices: new Uint32Array(indices),
});
