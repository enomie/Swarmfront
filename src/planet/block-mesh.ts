import { MARGIN, smoothCube } from './smooth-field';

export type Field = (x: number, y: number, z: number) => number;

/** one entry per smoothing pass, as in the game */
const SMOOTHING = [0.6, 0.6];
/** extra samples around a block, which smoothing needs */
const PAD = SMOOTHING.length + 1;

export interface BlockMesh {
  positions: Float32Array;
  /** pointing into the air, taken from the field so blocks are shaded alike at their seams */
  normals: Float32Array;
  indices: Uint32Array;
}

/**
 * Surface nets on a cube of `size` cells of `step` meters, starting at `origin`. The game's mesher is bound
 * to its flat chunks, so the planet demo has this small one.
 */
export function meshBlock(origin: readonly [number, number, number], size: number, field: Field, step = 1): BlockMesh {
  // extra samples on both sides, so neighbouring blocks share their border vertices
  const width = size + PAD * 2;
  const stride = [1, width, width * width] as const;
  const [ox, oy, oz] = origin;
  /** thin walls and tears are only fine enough to see with small cells */
  const margin = step <= 4 ? MARGIN : 0;
  const wide = width + margin * 2;
  const raw = new Float32Array(wide ** 3);
  for (let k = 0, at = 0; k < wide; k++) {
    for (let j = 0; j < wide; j++) {
      for (let i = 0; i < wide; i++, at++) {
        const shift = PAD + margin;
        raw[at] = field(ox + (i - shift) * step, oy + (j - shift) * step, oz + (k - shift) * step);
      }
    }
  }
  let samples = raw;
  if (margin > 0) {
    const smoothed = smoothCube(raw, wide);
    samples = new Float32Array(width ** 3);
    for (let k = 0; k < width; k++) {
      for (let j = 0; j < width; j++) {
        const row = margin + wide * (j + margin + wide * (k + margin));
        samples.set(smoothed.subarray(row, row + width), width * (j + width * k));
      }
    }
  }
  let solid = 0;
  for (const value of samples) if (value > 0) solid++;

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  if (solid === 0 || solid === samples.length) return toMesh(positions, normals, indices);

  const vertexOfCell = new Int32Array(width ** 3).fill(-1);
  /** vertex of every cell after each number of smoothing passes, in sample coordinates */
  const points = Array.from({ length: SMOOTHING.length + 1 }, () => new Map<number, [number, number, number]>());

  /** where the surface crosses the cell */
  const crossing = (cell: number): [number, number, number] => {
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
    return [(cell % width) + x / count, (Math.floor(cell / width) % width) + y / count, Math.floor(cell / (width * width)) + z / count];
  };

  /** whether the surface also crosses the face between a cell and its neighbour along `axis` */
  const isLinked = (cell: number, axis: number, side: number): boolean => {
    const face = cell + side * stride[axis]!, u = stride[(axis + 1) % 3]!, v = stride[(axis + 2) % 3]!;
    const inside = +(samples[face]! > 0) + +(samples[face + u]! > 0) + +(samples[face + v]! > 0) + +(samples[face + u + v]! > 0);
    return inside > 0 && inside < 4;
  };

  /** the smoothing of the game: each pass moves a vertex towards the middle of its neighbours */
  const smooth = (cell: number, pass: number): [number, number, number] => {
    const known = points[pass]!.get(cell);
    if (known) return known;
    let point: [number, number, number];
    if (pass === 0) point = crossing(cell);
    else {
      point = smooth(cell, pass - 1);
      const sum = [0, 0, 0];
      let count = 0;
      for (let axis = 0; axis < 3; axis++) {
        for (let side = 0; side < 2; side++) {
          if (!isLinked(cell, axis, side)) continue;
          smooth(cell + (side * 2 - 1) * stride[axis]!, pass - 1).forEach((value, i) => (sum[i]! += value));
          count++;
        }
      }
      if (count > 0) point = point.map((value, i) => value + (sum[i]! / count - value) * SMOOTHING[pass - 1]!) as typeof point;
    }
    points[pass]!.set(cell, point);
    return point;
  };

  const vertex = (cell: number): number => {
    if (vertexOfCell[cell]! >= 0) return vertexOfCell[cell]!;
    const [x, y, z] = smooth(cell, SMOOTHING.length);
    const px = ox + (x - PAD) * step;
    const py = oy + (y - PAD) * step;
    const pz = oz + (z - PAD) * step;
    positions.push(px, py, pz);
    const nx = field(px - step / 2, py, pz) - field(px + step / 2, py, pz);
    const ny = field(px, py - step / 2, pz) - field(px, py + step / 2, pz);
    const nz = field(px, py, pz - step / 2) - field(px, py, pz + step / 2);
    const length = Math.hypot(nx, ny, nz) || 1;
    normals.push(nx / length, ny / length, nz / length);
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

const toMesh = (positions: number[], normals: number[], indices: number[]): BlockMesh => ({
  positions: new Float32Array(positions),
  normals: new Float32Array(normals),
  indices: new Uint32Array(indices),
});

/**
 * Hangs a strip below every open rim, which hides the gaps between blocks of different cell sizes.
 * `depth` is how far it reaches against the normal.
 */
export function addSkirt({ positions, normals, indices }: BlockMesh, depth: number): BlockMesh {
  const edges = new Set<string>();
  const corners = (t: number): [number, number][] => [0, 1, 2].map((e) => [indices[t + e]!, indices[t + ((e + 1) % 3)]!]);
  for (let t = 0; t < indices.length; t += 3) for (const [a, b] of corners(t)) edges.add(`${a},${b}`);

  const allPositions = Array.from(positions), allNormals = Array.from(normals), allIndices = Array.from(indices);
  const lowered = new Map<number, number>();
  const lower = (v: number): number => {
    let below = lowered.get(v);
    if (below === undefined) {
      below = allPositions.length / 3;
      for (let a = 0; a < 3; a++) {
        allPositions.push(positions[v * 3 + a]! - normals[v * 3 + a]! * depth);
        allNormals.push(normals[v * 3 + a]!);
      }
      lowered.set(v, below);
    }
    return below;
  };
  for (let t = 0; t < indices.length; t += 3) {
    for (const [a, b] of corners(t)) {
      if (edges.has(`${b},${a}`)) continue;
      const belowA = lower(a), belowB = lower(b);
      allIndices.push(b, a, belowA, b, belowA, belowB);
    }
  }
  return toMesh(allPositions, allNormals, allIndices);
}
