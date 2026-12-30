import type { BufferGeometry } from 'three/webgpu';

/** The corners and triangles of several indexed geometries, one after the other in shared buffers. */
export function concatGeometries(members: readonly BufferGeometry[]): { positions: Float32Array; indices: Uint32Array } {
  const count = (size: (geometry: BufferGeometry) => number): number => members.reduce((sum, one) => sum + size(one), 0);
  const positions = new Float32Array(count((geometry) => geometry.getAttribute('position').array.length));
  const indices = new Uint32Array(count((geometry) => geometry.getIndex()!.count));
  let vertex = 0, index = 0;
  for (const geometry of members) {
    const corners = geometry.getAttribute('position').array;
    positions.set(corners, vertex * 3);
    for (const corner of geometry.getIndex()!.array) indices[index++] = corner + vertex;
    vertex += corners.length / 3;
  }
  return { positions, indices };
}
