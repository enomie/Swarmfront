import type { BufferGeometry, Vector3 } from 'three/webgpu';

/**
 * The corners and triangles of several indexed geometries, one after the other in shared buffers. `offsets` is where
 * each of them stands, seen from where the result will.
 */
export function concatGeometries(
  members: readonly BufferGeometry[], offsets: readonly Vector3[],
): { positions: Float32Array; indices: Uint32Array } {
  const count = (size: (geometry: BufferGeometry) => number): number => members.reduce((sum, one) => sum + size(one), 0);
  const positions = new Float32Array(count((geometry) => geometry.getAttribute('position').array.length));
  const indices = new Uint32Array(count((geometry) => geometry.getIndex()!.count));
  let vertex = 0, index = 0;
  for (const [member, geometry] of members.entries()) {
    const corners = geometry.getAttribute('position').array;
    const offset = offsets[member]!;
    for (let at = 0; at < corners.length; at++) positions[vertex * 3 + at] = corners[at]! + offset.getComponent(at % 3);
    for (const corner of geometry.getIndex()!.array) indices[index++] = corner + vertex;
    vertex += corners.length / 3;
  }
  return { positions, indices };
}
