export type Field = (x: number, y: number, z: number) => number;

export interface BlockMesh {
  positions: Float32Array;
  /** pointing into the air, taken from the field so blocks are shaded alike at their seams */
  normals: Float32Array;
  indices: Uint32Array;
}

/**
 * Surface nets on a cube of `size` cells of one meter, starting at `origin`. The game's mesher is bound
 * to its flat chunks, so the planet demo has this small one.
 */
export function meshBlock(origin: readonly [number, number, number], size: number, field: Field): BlockMesh {
  // one extra sample on both sides, so neighbouring blocks share their border vertices
  const width = size + 2;
  const stride = [1, width, width * width] as const;
  const [ox, oy, oz] = origin;
  const samples = new Float32Array(width ** 3);
  let solid = 0;
  for (let k = 0, at = 0; k < width; k++) {
    for (let j = 0; j < width; j++) {
      for (let i = 0; i < width; i++, at++) {
        samples[at] = field(ox + i - 1, oy + j - 1, oz + k - 1);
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
    const px = ox - 1 + (cell % width) + x / count;
    const py = oy - 1 + (Math.floor(cell / width) % width) + y / count;
    const pz = oz - 1 + Math.floor(cell / (width * width)) + z / count;
    positions.push(px, py, pz);
    const nx = field(px - 0.5, py, pz) - field(px + 0.5, py, pz);
    const ny = field(px, py - 0.5, pz) - field(px, py + 0.5, pz);
    const nz = field(px, py, pz - 0.5) - field(px, py, pz + 0.5);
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
