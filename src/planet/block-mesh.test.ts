import { describe, expect, it } from 'vitest';
import { blastedDensity } from './blasted-density';
import { meshBlock } from './block-mesh';
import { PLANET_RADIUS } from './density';
import { sampleBlock } from './sample-block';

describe('meshBlock', () => {
  it('closes a ball across the seams of neighbouring blocks', () => {
    const ball = (x: number, y: number, z: number): number => 6.3 - Math.hypot(x, y, z);
    const edges = new Map<string, number>();
    for (const x of [-8, 0]) for (const y of [-8, 0]) for (const z of [-8, 0]) {
      const { positions, indices } = meshBlock([x, y, z], 8, ball);
      const key = (v: number): string => [x, y, z].map((low, a) => (positions[v * 3 + a]! + low).toFixed(3)).join();
      for (let t = 0; t < indices.length; t += 3) {
        for (let e = 0; e < 3; e++) {
          const from = key(indices[t + e]!), to = key(indices[t + ((e + 1) % 3)]!);
          edges.set(`${from}>${to}`, (edges.get(`${from}>${to}`) ?? 0) + 1);
        }
      }
    }
    expect(edges.size).toBeGreaterThan(0);
    // every edge has exactly one partner running the other way
    for (const [edge, count] of edges) {
      const [from, to] = edge.split('>');
      expect([count, edges.get(`${to}>${from}`)]).toEqual([1, 1]);
    }
  });

  it('points the normals out of the rock', () => {
    const { positions, normals } = meshBlock([0, 0, 0], 8, (x, y, z) => 5 - Math.hypot(x, y, z));
    expect(positions[0]! * normals[0]! + positions[1]! * normals[1]! + positions[2]! * normals[2]!).toBeGreaterThan(0);
  });

  it('cuts craters out of the smoothed ground, so smoothing fills none up', () => {
    const origin = [-8, PLANET_RADIUS - 8, -8] as const, width = 16;
    const small = { kind: 'crater' as const, x: 0, y: PLANET_RADIUS - 2, z: 0, radius: 1.1 };
    const holed = blastedDensity(1, [small]);
    const plain = sampleBlock(origin, width, 0, blastedDensity(1, []), 1);
    const expected = plain.map((value, at) => holed.blast!.carve(
      value, origin[0] + (at % width), origin[1] + (Math.floor(at / width) % width), origin[2] + Math.floor(at / width ** 2),
    ));
    expect(sampleBlock(origin, width, 0, holed, 1)).toEqual(expected);
    expect(expected).not.toEqual(plain);
  });

  it('meshes blasted ground the same from kept samples', () => {
    const origin = [-32, PLANET_RADIUS - 32, -32] as const;
    const crater = (x: number) => ({ kind: 'crater' as const, x, y: PLANET_RADIUS, z: 0, radius: 3 });
    const craters = [crater(-9), crater(4), crater(7)];
    const kept = { craters: 0 };
    const mesh = (count: number) => {
      const some = craters.slice(0, count);
      return meshBlock(origin, 64, blastedDensity(1, some), 1, true, kept, some);
    };
    mesh(0);
    mesh(1);
    const again = mesh(3);
    const fresh = meshBlock(origin, 64, blastedDensity(1, craters), 1, true);
    expect(again.indices).toEqual(fresh.indices);
    const apart = again.positions.reduce((most, value, at) => Math.max(most, Math.abs(value - fresh.positions[at]!)), 0);
    expect(apart).toBeLessThan(0.01);
  }, 60000);
});
