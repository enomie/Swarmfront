import {
  BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicNodeMaterial, Vector3, type Camera, type Object3D,
} from 'three/webgpu';
import { distanceTo, type Block } from './blocks';
import { concatGeometries } from './concat-geometries';
import type { Position } from './density';
import { createLookAgain } from './look-again';

/** the layer of what only casts shadows */
const SHADOW_LAYER = 1;
/**
 * What can throw a shadow into the sun's shadow map lies in a tube around the line from the viewer to the sun: this
 * wide, and this far towards the sun and away from it, in meters. With a margin for what changes before the next build.
 */
const WIDE = 125, TOWARDS = 200, AWAY = 130;
/** how far off the viewer blocks are looked at */
const REACH = 240;
/** how far the viewer goes before the blocks are gathered again */
const LOOK_AGAIN = 16;
/** and how far the sun turns, as the cosine of the angle */
const TURN_AGAIN = Math.cos(Math.PI / 90);
/** more new blocks than this are not cast on their own but joined with all others */
const FRESH_LIMIT = 32;

/** where the indices of a block lie in the joined ones */
type Stretch = [start: number, count: number];

/** one geometry of those triangles of the members that lie in the tube, and where those of each member lie */
function join(members: readonly Mesh[], viewer: Position, sun: Vector3): { geometry: BufferGeometry; stretches: Map<Mesh, Stretch> } {
  const { positions, indices } = concatGeometries(members.map((mesh) => mesh.geometry));
  const [vx, vy, vz] = viewer;
  const isInTube = (at: number): boolean => {
    const x = positions[at * 3]! - vx, y = positions[at * 3 + 1]! - vy, z = positions[at * 3 + 2]! - vz;
    const along = x * sun.x + y * sun.y + z * sun.z;
    return along <= TOWARDS && along >= -AWAY && x * x + y * y + z * z - along * along <= WIDE * WIDE;
  };
  const stretches = new Map<Mesh, Stretch>();
  // the triangles in the tube move to the front
  let kept = 0, read = 0;
  for (const mesh of members) {
    const start = kept;
    for (const end = read + mesh.geometry.index!.count; read < end; read += 3) {
      // one corner speaks for the triangle, the tube is wide enough for that
      if (!isInTube(indices[read]!)) continue;
      indices.copyWithin(kept, read, read + 3);
      kept += 3;
    }
    stretches.set(mesh, [start, kept - start]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(new BufferAttribute(indices.slice(0, kept), 1));
  return { geometry, stretches };
}

/**
 * The shadow of the ground: meshes of all blocks near the viewer that only the sun's shadow map draws, so the ground
 * casts with few draw calls. The blocks themselves cast none. Shot holes and prints are too shallow to be missed in it.
 * All are joined into one mesh. A block that is replaced, as by a crater, is only taken out of it and cast by a second,
 * small one, so a blast does not join all ground anew.
 */
export function createGroundShadow(terrain: Object3D) {
  const material = new MeshBasicNodeMaterial();
  const createCaster = (): Mesh => {
    const caster = new Mesh(new BufferGeometry(), material);
    caster.layers.set(SHADOW_LAYER);
    caster.castShadow = true;
    caster.frustumCulled = false;
    caster.visible = false;
    return caster;
  };
  const base = createCaster(), fresh = createCaster();
  let joined = new Map<Mesh, Stretch>();

  const moved = createLookAgain(null, LOOK_AGAIN);
  const changed = createLookAgain(terrain, Infinity);
  const lookedAt = new Vector3();

  const show = (caster: Mesh, members: readonly Mesh[], viewer: Position): Map<Mesh, Stretch> => {
    const { geometry, stretches } = join(members, viewer, lookedAt);
    caster.geometry.dispose();
    caster.geometry = geometry;
    caster.visible = members.length > 0;
    return stretches;
  };

  /** takes the blocks that are gone out of the joined mesh, by leaving their triangles without area */
  const takeOut = (present: ReadonlySet<Mesh>): void => {
    for (const [mesh, [start, count]] of joined) {
      if (present.has(mesh)) continue;
      joined.delete(mesh);
      if (count === 0) continue;
      const index = base.geometry.index!;
      (index.array as Uint32Array).fill(0, start, start + count);
      index.addUpdateRange(start, count);
      index.needsUpdate = true;
    }
  };

  return {
    root: new Group().add(base, fresh),
    /** lets the camera of a shadow map see the shadow casters */
    seenBy(camera: Camera): void {
      camera.layers.enable(SHADOW_LAYER);
    },
    update(viewer: Position, towardsSun: Vector3): void {
      const isFar = moved.isDue(viewer, lookedAt.dot(towardsSun) < TURN_AGAIN);
      if (!changed.isDue(viewer) && !isFar) return;
      const near = (terrain.children as Mesh[]).filter((mesh) => distanceTo(mesh.userData.block as Block, viewer) <= REACH);
      if (!isFar) {
        takeOut(new Set(near));
        const added = near.filter((mesh) => !joined.has(mesh));
        if (added.length <= FRESH_LIMIT) {
          show(fresh, added, viewer);
          return;
        }
      }
      lookedAt.copy(towardsSun);
      joined = show(base, near, viewer);
      fresh.visible = false;
    },
  };
}
