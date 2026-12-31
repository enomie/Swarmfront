import { anchor } from '../shared/anchor';
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, type BufferGeometry, type Material, type Object3D } from 'three/webgpu';

/** A batch of copies of one mesh, filled anew each frame and drawn in one draw call. */
export function createInstanceBatch<Name extends string = never>(
  geometry: BufferGeometry, material: Material, capacity: number,
  /** further values of each copy, by name and size; the material reads them */
  extras = {} as Record<Name, number>,
) {
  const own = Object.keys(extras).length > 0 ? geometry.clone() : geometry;
  const values = {} as Record<Name, InstancedBufferAttribute>;
  for (const [name, size] of Object.entries(extras) as [Name, number][]) {
    values[name] = new InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    own.setAttribute(name, values[name]);
  }
  const mesh = new InstancedMesh(own, material, capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  // the copies are all over the place
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  let count = 0;

  return {
    mesh,
    values,
    /** adds a copy and returns its slot in the further values */
    add(body: Object3D): number {
      body.updateMatrix();
      const at = body.matrix.elements;
      at[12]! -= anchor.x;
      at[13]! -= anchor.y;
      at[14]! -= anchor.z;
      mesh.position.copy(anchor);
      mesh.setMatrixAt(count, body.matrix);
      return count++;
    },
    /** call once all copies of the frame are added */
    show(): void {
      mesh.count = count;
      mesh.visible = count > 0;
      if (count > 0) {
        mesh.instanceMatrix.needsUpdate = true;
        for (const value of Object.values<InstancedBufferAttribute>(values)) value.needsUpdate = true;
      }
      count = 0;
    },
  };
}
