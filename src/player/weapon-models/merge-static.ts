import { type BufferGeometry, type Material, Mesh, type Object3D } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Replaces the still meshes of every group below `root` by one mesh per material, which saves draw calls. A mesh stays
 * as it is when it is marked `userData.isLive` (changed while playing), carries children or is hidden.
 */
export function mergeStatic(root: Object3D): void {
  const alike = new Map<Material, Mesh[]>();
  for (const child of [...root.children]) {
    if (child instanceof Mesh && !child.userData.isLive && child.visible && child.children.length === 0) {
      const material = child.material as Material;
      alike.set(material, [...(alike.get(material) ?? []), child]);
    } else mergeStatic(child);
  }
  for (const [material, meshes] of alike) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((mesh) => {
      mesh.updateMatrix();
      const geometry = mesh.geometry as BufferGeometry;
      return (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(mesh.matrix);
    });
    root.add(new Mesh(mergeGeometries(parts)!, material));
    for (const mesh of meshes) {
      root.remove(mesh);
      mesh.geometry.dispose();
    }
    for (const part of parts) part.dispose();
  }
}
