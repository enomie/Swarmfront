import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE } from '../shared/config';
import { meshChunk } from './surface-nets';

const sphere = (x: number, y: number, z: number): number => 6 - Math.hypot(x - 16, y - 8, z - 16);

describe('meshChunk', () => {
  it('winds triangles and normals towards the air', () => {
    const { positions, normals, indices } = meshChunk(0, 0, sphere);
    expect(indices.length).toBeGreaterThan(0);
    const at = (i: number): number[] => [positions[i * 3]! - 16, positions[i * 3 + 1]! - 8, positions[i * 3 + 2]! - 16];
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [at(indices[t]!), at(indices[t + 1]!), at(indices[t + 2]!)];
      const u = [0, 1, 2].map((n) => b[n]! - a[n]!);
      const v = [0, 1, 2].map((n) => c[n]! - a[n]!);
      const face = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
      expect(face[0]! * a[0]! + face[1]! * a[1]! + face[2]! * a[2]!).toBeGreaterThan(0);
    }
    for (let i = 0; i < positions.length / 3; i++) {
      const p = at(i);
      expect(normals[i * 3]! * p[0]! + normals[i * 3 + 1]! * p[1]! + normals[i * 3 + 2]! * p[2]!).toBeGreaterThan(0);
    }
  });

  it('leaves no hole at the seam between neighbouring chunks', () => {
    const uses = new Map<string, number>();
    for (const chunkX of [0, 1]) {
      const { positions, indices } = meshChunk(chunkX, 0);
      const key = (i: number): string =>
        [positions[i * 3]! + chunkX * CHUNK_SIZE, positions[i * 3 + 1]!, positions[i * 3 + 2]!]
          .map((v) => v.toFixed(3))
          .join(' ');
      for (let t = 0; t < indices.length; t += 3) {
        for (let e = 0; e < 3; e++) {
          const edge = [key(indices[t + e]!), key(indices[t + ((e + 1) % 3)]!)].sort().join('|');
          uses.set(edge, (uses.get(edge) ?? 0) + 1);
        }
      }
    }
    // edges around the shared border, away from the outer rim
    const seam = [...uses].filter(([edge]) =>
      edge.split('|').every((point) => {
        const [x, , z] = point.split(' ').map(Number) as [number, number, number];
        return Math.abs(x - CHUNK_SIZE) < 2 && z > 2 && z < CHUNK_SIZE - 2;
      }),
    );
    expect(seam.length).toBeGreaterThan(0);
    expect(seam.filter(([, count]) => count % 2 !== 0)).toEqual([]);
  });

  it('splits every quad along its shorter diagonal', () => {
    const { positions, indices } = meshChunk(0, 0);
    const length = (a: number, b: number): number =>
      Math.hypot(...[0, 1, 2].map((n) => positions[a * 3 + n]! - positions[b * 3 + n]!));
    for (let q = 0; q < indices.length; q += 6) {
      const first = [...indices.slice(q, q + 3)], second = [...indices.slice(q + 3, q + 6)];
      const [a, b] = first.filter((i) => second.includes(i)) as [number, number];
      const [c, d] = [...first, ...second].filter((i) => i !== a && i !== b) as [number, number];
      expect(length(a, b)).toBeLessThanOrEqual(length(c, d) + 1e-4);
    }
  });

  it('smooths away spikes of the size of one cell', () => {
    const spikes = (x: number, y: number, z: number): number => 8.5 + (x % 8 === 0 && z % 8 === 0 ? 2 : 0) - y;
    const { positions } = meshChunk(0, 0, spikes);
    const heights = positions.filter((_, i) => i % 3 === 1);
    expect(Math.max(...heights) - 8.5).toBeLessThan(1.5);
  });

  it('shades along the faces around a vertex, the same on both sides of a seam', () => {
    const seen = new Map<string, number[]>();
    let agreement = 0, count = 0, seamError = 0;
    for (const chunkX of [0, 1]) {
      const { positions, normals, indices } = meshChunk(chunkX, -1);
      const faces = new Float32Array(positions.length);
      for (let t = 0; t < indices.length; t += 3) {
        const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
        const u = [0, 1, 2].map((n) => positions[b * 3 + n]! - positions[a * 3 + n]!);
        const v = [0, 1, 2].map((n) => positions[c * 3 + n]! - positions[a * 3 + n]!);
        const face = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
        for (const i of [a, b, c]) for (let n = 0; n < 3; n++) faces[i * 3 + n]! += face[n]!;
      }
      for (let i = 0; i < positions.length / 3; i++) {
        const x = positions[i * 3]!, z = positions[i * 3 + 2]!;
        const normal = [0, 1, 2].map((n) => normals[i * 3 + n]!);
        const key = [x + chunkX * CHUNK_SIZE, positions[i * 3 + 1]!, z].map((value) => value.toFixed(3)).join(' ');
        const other = seen.get(key);
        if (other) seamError = Math.max(seamError, ...normal.map((value, n) => Math.abs(value - other[n]!)));
        seen.set(key, normal);
        // the outermost vertices miss the faces of the neighbour chunk
        if (x < 1 || x > CHUNK_SIZE - 2 || z < 1 || z > CHUNK_SIZE - 2) continue;
        const length = Math.hypot(faces[i * 3]!, faces[i * 3 + 1]!, faces[i * 3 + 2]!) || 1;
        agreement += normal.reduce((sum, value, n) => sum + (value * faces[i * 3 + n]!) / length, 0);
        count++;
      }
    }
    expect(seamError).toBeLessThan(1e-3);
    expect(agreement / count).toBeGreaterThan(0.998);
  });
});
