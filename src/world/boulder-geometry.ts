import { BufferAttribute, IcosahedronGeometry, type BufferGeometry } from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { boulderSurface, type BoulderKind } from './boulder-shapes';

/** the mesh of a boulder shape at scale 1; `detail` is that of the ball it is made from */
export function createBoulderGeometry(kind: BoulderKind, detail: number): BufferGeometry {
  const ball = new IcosahedronGeometry(1, detail);
  ball.deleteAttribute('normal');
  ball.deleteAttribute('uv');
  const geometry = mergeVertices(ball);
  const surface = boulderSurface(kind);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, ...surface(position.getX(i), position.getY(i), position.getZ(i)));
  }
  geometry.computeVertexNormals();
  // the terrain material asks how much sky a point sees; boulders stand in the open
  geometry.setAttribute('sky', new BufferAttribute(new Float32Array(position.count).fill(1), 1));
  return geometry;
}
