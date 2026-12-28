export type Field = (x: number, y: number, z: number) => number;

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
  // one extra sample on both sides, so neighbouring blocks share their border vertices
  const width = size + 2;
  const stride = [1, width, width * width] as const;
  const [ox, oy, oz] = origin;
  const samples = new Float32Array(width ** 3);
  let solid = 0;
  for (let k = 0, at = 0; k < width; k++) {
    for (let j = 0; j < width; j++) {
      for (let i = 0; i < width; i++, at++) {
        samples[at] = field(ox + (i - 1) * step, oy + (j - 1) * step, oz + (k - 1) * step);
        if (samples[at]! > 0) solid++;
      }
    }
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  if (solid === 0 || solid === samples.length) return toMesh(positions, normals, indices);

  const vertexOfCell = new Int32Array(width ** 3).fill(-1);
  const vertex = (cell: number): number => {
    if (vertexOfCell[cell]! >= 0) return vertexOfCell[cell]!;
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
    const px = ox + ((cell % width) - 1 + x / count) * step;
    const py = oy + ((Math.floor(cell / width) % width) - 1 + y / count) * step;
    const pz = oz + (Math.floor(cell / (width * width)) - 1 + z / count) * step;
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

  for (let k = 1; k <= size; k++) {
    for (let j = 1; j <= size; j++) {
      for (let i = 1; i <= size; i++) {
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
