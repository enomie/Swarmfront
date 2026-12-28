import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { InstancedMesh, Matrix4, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { createFootprintLog, type LoggedPrint } from './footprint-log';
import { createFootprints, footPlacements } from './footprints';

describe('footPlacements', () => {
  it('puts a step on the side of its foot, seen along the view direction', () => {
    const [left] = footPlacements(0, 0, 0, 'step', true);
    const [right] = footPlacements(0, 0, 0, 'step', false);
    expect(left!.x).toBeLessThan(0);
    expect(right!.x).toBeGreaterThan(0);
  });

  it('turns the side with the view direction', () => {
    const [right] = footPlacements(0, 0, Math.PI / 2, 'step', false);
    expect(right!.x).toBeCloseTo(0);
    expect(right!.z).toBeLessThan(0);
  });

  it('lands with both feet, pressed larger than a step', () => {
    const feet = footPlacements(0, 0, 0, 'land', true);
    expect(feet.map((foot) => foot.isLeft).sort()).toEqual([false, true]);
    expect(feet[0]!.scale).toBeGreaterThan(footPlacements(0, 0, 0, 'step', true)[0]!.scale);
  });
});

describe('footprints', () => {
  it('works out the place of a print only once, however often it is drawn', () => {
    const log = createFootprintLog();
    const footprints = createFootprints({ Ray: class {} } as unknown as typeof RAPIER, {} as RAPIER.World, log, () => false, () => 1);
    const add = (x: number): void => log.add({ x, y: 0, z: 0, nx: 0, ny: 1, nz: 0, yaw: 0, scale: 1, isSoft: true, sky: 1 });
    const viewer = new Vector3();
    add(1);
    footprints.update(viewer);
    const [first] = log.within(viewer, 2) as [LoggedPrint];
    let reads = 0;
    Object.defineProperty(first, 'nx', { get: () => (reads++, 0) });
    add(3);
    footprints.update(viewer);
    expect(reads).toBe(0);
    const flat = footprints.root.children[1] as InstancedMesh;
    expect(flat.count).toBe(2);
    const matrix = new Matrix4();
    flat.getMatrixAt(0, matrix);
    expect(new Vector3().setFromMatrixPosition(matrix).x).toBeCloseTo(1);
  });
});
