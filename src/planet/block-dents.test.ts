import { Group, Mesh, PlaneGeometry, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeWorldRound } from '../shared/up';
import { createBlastLog } from '../terrain/blasts';
import { createFootprintLog } from '../world/footprint-log';
import { createBlockDents } from './block-dents';

/** level ground on the side of the planet, where up is +x */
function setUp() {
  makeWorldRound();
  const mesh = new Mesh(new PlaneGeometry(4, 4, 4, 4).rotateY(Math.PI / 2).translate(1900, 0, 0));
  mesh.userData.block = { origin: [1870, -32, -32], step: 1 };
  const blasts = createBlastLog(), footprints = createFootprintLog();
  const dents = createBlockDents(new Group().add(mesh), blasts, footprints);
  const depth = (): number => {
    const position = mesh.geometry.getAttribute('position');
    let lowest = 1900;
    for (let i = 0; i < position.count; i++) lowest = Math.min(lowest, position.getX(i));
    return 1900 - lowest;
  };
  return { blasts, footprints, dents, depth, mesh };
}

describe('block dents', () => {
  afterEach(() => makeWorldRound(false));

  it('presses the hole of a shot into the ground', () => {
    const { blasts, dents, depth } = setUp();
    blasts.add({ kind: 'dent', x: 1900, y: 0, z: 0, nx: 1, ny: 0, nz: 0, radius: 0.25, depth: 0.15 });
    dents.update(new Vector3(1901, 0, 0));
    expect(depth()).toBeCloseTo(0.15, 2);
  });

  it('presses a near footprint, whatever way up is', () => {
    const { footprints, dents, depth } = setUp();
    footprints.add({ x: 1900, y: 0, z: 0, nx: 1, ny: 0, nz: 0, yaw: 0.4, scale: 1, isSoft: true, sky: 1 });
    dents.update(new Vector3(1901, 0, 0));
    expect(depth()).toBeGreaterThan(0.01);
  });

  it('looks for work only when there is something new', () => {
    const { blasts, footprints, dents, depth } = setUp();
    const searches = vi.spyOn(footprints, 'within');
    const viewer = new Vector3(1901, 0, 0);
    dents.update(viewer);
    dents.update(viewer);
    expect(searches).toHaveBeenCalledTimes(1);
    blasts.add({ kind: 'dent', x: 1900, y: 0, z: 0, nx: 1, ny: 0, nz: 0, radius: 0.25, depth: 0.15 });
    dents.update(viewer);
    expect(searches).toHaveBeenCalledTimes(2);
    expect(depth()).toBeCloseTo(0.15, 2);
  });
});
