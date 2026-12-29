import type { Object3D } from 'three/webgpu';

/** For tests: counts how often the block of a mesh is looked at. */
export function countReads(mesh: Object3D) {
  const place: unknown = mesh.userData.block;
  let count = 0;
  Object.defineProperty(mesh.userData, 'block', { get: () => (count++, place) });
  return {
    get count(): number {
      return count;
    },
    reset(): void {
      count = 0;
    },
  };
}
