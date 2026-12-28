import { BufferAttribute, BufferGeometry, Group, Mesh, type Material } from 'three/webgpu';
import { CHUNK_SIZE, REGION_SIZE } from '../shared/config';

interface Region {
  x: number;
  z: number;
  mesh: Mesh;
  /** geometry of each member chunk, in chunk space; they are not drawn themselves */
  chunks: Map<string, { x: number; z: number; geometry: BufferGeometry }>;
}

/** all terrain geometries in one, each moved `eastward` and `southward` of where its vertices say */
export function joinGeometries(members: { geometry: BufferGeometry; eastward?: number; southward?: number }[]): BufferGeometry {
  const count = (read: (geometry: BufferGeometry) => number): number =>
    members.reduce((sum, { geometry }) => sum + read(geometry), 0);
  const vertices = count((geometry) => geometry.getAttribute('position').count);
  const positions = new Float32Array(vertices * 3), normals = new Float32Array(vertices * 3);
  const sky = new Float32Array(vertices);
  const indices = new Uint32Array(count((geometry) => geometry.getIndex()!.count));
  let vertex = 0, index = 0;
  for (const { geometry, eastward = 0, southward = 0 } of members) {
    const at = geometry.getAttribute('position').array;
    positions.set(at, vertex * 3);
    if (eastward !== 0 || southward !== 0) {
      for (let i = vertex * 3; i < vertex * 3 + at.length; i += 3) {
        positions[i]! += eastward;
        positions[i + 2]! += southward;
      }
    }
    normals.set(geometry.getAttribute('normal').array, vertex * 3);
    sky.set(geometry.getAttribute('sky').array, vertex);
    for (const corner of geometry.getIndex()!.array) indices[index++] = corner + vertex;
    vertex += at.length / 3;
  }
  const joined = new BufferGeometry();
  joined.setAttribute('position', new BufferAttribute(positions, 3));
  joined.setAttribute('normal', new BufferAttribute(normals, 3));
  joined.setAttribute('sky', new BufferAttribute(sky, 1));
  joined.setIndex(new BufferAttribute(indices, 1));
  joined.computeBoundingSphere();
  return joined;
}

/** the chunks of a region, each moved to its place within it */
const join = (region: Region): BufferGeometry => joinGeometries([...region.chunks.values()].map(({ x, z, geometry }) => ({
  geometry,
  eastward: (x - region.x * REGION_SIZE) * CHUNK_SIZE,
  southward: (z - region.z * REGION_SIZE) * CHUNK_SIZE,
})));

/**
 * Draws the terrain: a square of chunks shares one mesh, so the ground costs few draw calls. A changed chunk rebuilds
 * the mesh of its region at the next `flush`.
 */
export function createChunkRegions(material: Material) {
  const root = new Group();
  const regions = new Map<string, Region>();
  const changed = new Set<Region>();
  const regionAt = (x: number, z: number): [string, number, number] => {
    const regionX = Math.floor(x / REGION_SIZE), regionZ = Math.floor(z / REGION_SIZE);
    return [`${regionX},${regionZ}`, regionX, regionZ];
  };

  return {
    root,
    /** adds the chunk at (x, z) or takes over its new shape */
    set(x: number, z: number, geometry: BufferGeometry): void {
      const [key, regionX, regionZ] = regionAt(x, z);
      let region = regions.get(key);
      if (!region) {
        const mesh = new Mesh(new BufferGeometry(), material);
        mesh.position.set(regionX * REGION_SIZE * CHUNK_SIZE, 0, regionZ * REGION_SIZE * CHUNK_SIZE);
        mesh.castShadow = mesh.receiveShadow = true;
        regions.set(key, (region = { x: regionX, z: regionZ, mesh, chunks: new Map() }));
      }
      region.chunks.set(`${x},${z}`, { x, z, geometry });
      changed.add(region);
    },
    remove(x: number, z: number): void {
      const region = regions.get(regionAt(x, z)[0]);
      if (region?.chunks.delete(`${x},${z}`)) changed.add(region);
    },
    flush(): void {
      for (const region of changed) {
        region.mesh.geometry.dispose();
        if (region.chunks.size === 0) {
          root.remove(region.mesh);
          regions.delete(`${region.x},${region.z}`);
          continue;
        }
        region.mesh.geometry = join(region);
        if (!region.mesh.parent) root.add(region.mesh);
      }
      changed.clear();
    },
  };
}
