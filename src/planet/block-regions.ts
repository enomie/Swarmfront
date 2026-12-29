import { BufferAttribute, BufferGeometry, Group, Mesh, type Material, type Object3D } from 'three/webgpu';
import { BLOCK_CELLS, distanceTo, type Block } from './blocks';
import type { Position } from './density';
import { createLookAgain } from './look-again';

/** blocks this near stay on their own, as shots and steps keep pressing into them, in meters */
const NEAR = 24;
/** how far the viewer goes before the blocks are looked through again, in meters */
const LOOK_AGAIN = 4;

/** all terrain geometries in one; the vertices of all are already where they belong */
function joinGeometries(members: readonly BufferGeometry[]): BufferGeometry {
  const count = (read: (geometry: BufferGeometry) => number): number => members.reduce((sum, one) => sum + read(one), 0);
  const vertices = count((geometry) => geometry.getAttribute('position').count);
  const positions = new Float32Array(vertices * 3), normals = new Float32Array(vertices * 3);
  const sky = new Float32Array(vertices);
  const indices = new Uint32Array(count((geometry) => geometry.getIndex()!.count));
  let vertex = 0, index = 0;
  for (const geometry of members) {
    const at = geometry.getAttribute('position').array;
    positions.set(at, vertex * 3);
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

interface Region {
  mesh: Mesh;
  /** the geometries it was joined from */
  signature: string;
}

/** blocks of one size that share a cube of twice their edge */
const regionKey = ({ origin, step }: Block): string =>
  `${origin.map((low) => Math.floor(low / (BLOCK_CELLS * step * 2))).join()},${step}`;

/**
 * Draws the blocks away from the viewer joined to their neighbours, so the ground costs few draw calls. The blocks
 * stay what the physics and the searches see; only their own drawing is switched off. At most one region is joined
 * per call, and until then its blocks are drawn themselves. The blocks are only looked through after the viewer has
 * moved, or the terrain has gained or lost a block, or a joined geometry has been disposed of.
 */
export function createBlockRegions(material: Material, terrain: Object3D) {
  const root = new Group();
  const regions = new Map<string, Region>();

  const look = createLookAgain(terrain, LOOK_AGAIN);

  const drop = (key: string): void => {
    const region = regions.get(key);
    if (!region) return;
    root.remove(region.mesh);
    region.mesh.geometry.dispose();
    regions.delete(key);
  };

  return {
    root,
    /** nothing waits to be joined */
    get isComplete(): boolean {
      return !look.isStale;
    },
    update(viewer: Position): void {
      if (!look.isDue(viewer)) return;
      const groups = new Map<string, Mesh[]>();
      for (const mesh of terrain.children as Mesh[]) {
        const key = regionKey(mesh.userData.block as Block);
        const group = groups.get(key);
        if (group) group.push(mesh);
        else groups.set(key, [mesh]);
      }
      for (const key of regions.keys()) if (!groups.has(key)) drop(key);

      let isJoined = false;
      for (const [key, members] of groups) {
        const isApart = members.length < 2 || members.some((mesh) => distanceTo(mesh.userData.block as Block, viewer) < NEAR);
        const signature = isApart ? '' : members.map((mesh) => mesh.geometry.uuid).join();
        if (regions.get(key)?.signature !== signature) {
          drop(key);
          // one that has to wait is joined on a later call
          if (!isApart && isJoined) look.markStale();
          if (!isApart && !isJoined) {
            isJoined = true;
            for (const { geometry } of members) geometry.addEventListener('dispose', look.markStale);
            const mesh = new Mesh(joinGeometries(members.map(({ geometry }) => geometry)), material);
            mesh.receiveShadow = true;
            root.add(mesh);
            regions.set(key, { mesh, signature });
          }
        }
        for (const mesh of members) mesh.visible = !regions.has(key);
      }
    },
  };
}
