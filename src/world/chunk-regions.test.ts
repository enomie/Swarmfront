import { BufferAttribute, BufferGeometry, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE, REGION_SIZE } from '../shared/config';
import { createChunkRegions } from './chunk-regions';

/** one triangle at the corner of a chunk */
const triangle = (height = 0): BufferGeometry => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, height, 0, 1, height, 0, 0, height, 1]), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  geometry.setAttribute('sky', new BufferAttribute(new Float32Array([1, 1, 1]), 1));
  geometry.setIndex(new BufferAttribute(new Uint32Array([0, 1, 2]), 1));
  return geometry;
};

/** where the corners of all drawn triangles are */
const corners = (meshes: Mesh[]): number[][] =>
  meshes.flatMap(({ geometry, position }) =>
    Array.from(geometry.getIndex()!.array, (i) => {
      const at = geometry.getAttribute('position');
      return [at.getX(i) + position.x, at.getY(i) + position.y, at.getZ(i) + position.z];
    }));

describe('drawing chunks as regions', () => {
  const create = () => {
    const regions = createChunkRegions(new MeshStandardNodeMaterial());
    return { regions, meshes: () => regions.root.children as Mesh[] };
  };

  it('draws the chunks of one region as one mesh, each at its place', () => {
    const { regions, meshes } = create();
    regions.set(0, 0, triangle());
    regions.set(1, 0, triangle(2));
    regions.flush();

    expect(meshes()).toHaveLength(1);
    expect(corners(meshes())).toContainEqual([CHUNK_SIZE + 1, 2, 0]);
    expect(corners(meshes())).toHaveLength(6);
  });

  it('keeps other regions apart, also on the negative side', () => {
    const { regions, meshes } = create();
    regions.set(0, 0, triangle());
    regions.set(REGION_SIZE, 0, triangle());
    regions.set(-1, 0, triangle());
    regions.flush();

    expect(meshes()).toHaveLength(3);
    expect(corners(meshes())).toContainEqual([-CHUNK_SIZE, 0, 0]);
  });

  it('follows a chunk that changes or goes, and drops an empty region', () => {
    const { regions, meshes } = create();
    regions.set(0, 0, triangle());
    regions.flush();
    regions.set(0, 0, triangle(5));
    regions.flush();
    expect(corners(meshes())).toContainEqual([0, 5, 0]);
    expect(corners(meshes())).toHaveLength(3);

    regions.remove(0, 0);
    regions.flush();
    expect(meshes()).toHaveLength(0);
  });
});
