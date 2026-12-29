import { describe, expect, it } from 'vitest';
import type { Dent } from './blasts';
import { createDenter, sinkIntoDents } from './dents';

const print: Dent = { kind: 'dent', x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, radius: 0.2, depth: 0.06, shoe: { yaw: 0, halfWidth: 0.1 } };
const depthAt = (x: number, z: number, dent = print): number => {
  const point = { x, y: 0, z };
  sinkIntoDents(point, [dent]);
  return -point.y;
};

describe('footprint dent', () => {
  it('is as long as a boot and narrow', () => {
    expect(depthAt(0, -0.12)).toBeCloseTo(0.06);
    expect(depthAt(0.12, 0)).toBeCloseTo(0);
  });

  it('turns with the view direction', () => {
    const turned: Dent = { ...print, shoe: { yaw: Math.PI / 2, halfWidth: 0.1 } };
    expect(depthAt(-0.12, 0, turned)).toBeCloseTo(0.06);
    expect(depthAt(0, -0.12, turned)).toBeCloseTo(0);
  });
});

describe('dent inside a large triangle', () => {
  it('is pressed although no edge passes near it', () => {
    const flat = {
      positions: new Float32Array([0, 0, 0, 0, 0, 1.5, 1.5, 0, 0]),
      normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]),
      indices: new Uint32Array([0, 1, 2]),
    };
    const small: Dent = { ...print, x: 0.43, z: 0.43 };
    const { positions } = createDenter(flat)([small]);
    expect(Math.min(...positions.filter((_, i) => i % 3 === 1))).toBeCloseTo(-0.06, 2);
  });
});
