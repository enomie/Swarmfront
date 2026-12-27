import RAPIER from '@dimforge/rapier3d-simd-compat';
import { InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three/webgpu';
import { beforeAll, describe, expect, it } from 'vitest';
import { column } from '../terrain/density';
import { createProps } from './props';

/** flat ground of one chunk, at the height the columns report */
function flatChunk() {
  const positions: number[] = [];
  for (let x = 0; x <= 32; x++) {
    for (let z = 0; z <= 32; z++) positions.push(x, column(x, z + 32).height, z);
  }
  const normals = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array() };
}

beforeAll(() => RAPIER.init());

describe('solid boulders', () => {
  it('are hit where they are seen', () => {
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    const props = createProps(RAPIER, world, new MeshBasicMaterial());
    props.set('0,1', 0, 1, flatChunk(), []);
    props.setSolid('0,1', true);
    props.update(0, 1);
    world.step();

    let rays = 0, worst = 0;
    for (const pool of props.root.children as InstancedMesh[]) {
      if (pool.count === 0) continue;
      const matrix = new Matrix4();
      pool.getMatrixAt(0, matrix);
      const seen = new Mesh(pool.geometry, new MeshBasicMaterial());
      seen.applyMatrix4(matrix);
      seen.updateMatrixWorld();
      const middle = new Vector3().setFromMatrixPosition(matrix);
      let solid: RAPIER.Collider | undefined;
      world.forEachCollider((collider) => {
        if (middle.distanceTo(new Vector3().copy(collider.translation())) < 0.01) solid = collider;
      });
      for (let n = 0; n < 24; n++) {
        const out = new Vector3(Math.cos(n * 2.4), 0.2 + (n % 5) * 0.2, Math.sin(n * 2.4)).normalize();
        const from = middle.clone().addScaledVector(out, 20);
        const inwards = out.clone().negate();
        const drawn = new Raycaster(from, inwards).intersectObject(seen)[0];
        const hit = solid!.castRay(new RAPIER.Ray(from, inwards), 40, true);
        if (!drawn) continue;
        rays++;
        worst = Math.max(worst, Math.abs(drawn.distance - hit));
      }
    }
    expect(rays).toBeGreaterThan(20);
    expect(worst).toBeLessThan(0.02);
  });

  it('lets a soldier walk through rubble, which shots still hit', () => {
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    const props = createProps(RAPIER, world, new MeshBasicMaterial());
    props.set('0,1', 0, 1, flatChunk(), []);
    props.setSolid('0,1', true);
    let sensors = 0, solids = 0;
    world.forEachCollider((collider) => {
      expect(props.isBoulder(collider)).toBe(true);
      if (collider.isSensor()) sensors++;
      else solids++;
    });
    expect(sensors).toBeGreaterThan(0);
    expect(solids).toBeGreaterThan(0);
  });
});
