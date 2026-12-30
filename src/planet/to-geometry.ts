import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import type { BlockMesh } from '../terrain/block-mesh-data';

/** what is drawn of a block mesh */
export function toGeometry({ positions, normals, indices, sky }: BlockMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  if (sky) geometry.setAttribute('sky', new BufferAttribute(sky, 1));
  geometry.setIndex(new BufferAttribute(indices, 1));
  return geometry;
}
