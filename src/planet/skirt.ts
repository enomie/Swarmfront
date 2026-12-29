import type { BlockMesh } from '../terrain/block-mesh-data';
import { toMesh } from './block-mesh';

/**
 * Hangs a strip below every open rim, which hides the gaps between blocks of different cell sizes.
 * `depth` is how far it reaches against the normal.
 */
export function addSkirt({ positions, normals, indices, sky }: BlockMesh, depth: number): BlockMesh {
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
  const mesh = toMesh(allPositions, allNormals, allIndices);
  if (sky) {
    // the strip sees what its rim sees
    mesh.sky = new Float32Array(allPositions.length / 3);
    mesh.sky.set(sky);
    for (const [rim, below] of lowered) mesh.sky[below] = sky[rim]!;
  }
  return mesh;
}
