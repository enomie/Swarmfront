import { fromAnchor } from '../shared/anchor';
import type RAPIER from '@dimforge/rapier3d-simd-compat';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import { GROUND_PART_TRIANGLES, SOLID_REACH } from '../shared/config';
import { distanceTo, type Block } from './blocks';
import type { Position } from './density';
import { createLookAgain } from './look-again';

/** kept a little longer, so walking to and fro on a border does not rebuild a collider */
const KEEP = SOLID_REACH.ground + 16;
/** how far the viewer goes before the blocks are looked through again */
const STEP = 1;
/** ground this near the viewer cannot wait for one part after the other, in meters */
const AT_ONCE = 4;

/** the colliders of one block, built part by part */
interface Solid {
  /** as it was at the first part */
  geometry: BufferGeometry;
  colliders: RAPIER.Collider[];
  isComplete: boolean;
}

/** corners and triangles of one part of a geometry, with only the corners its triangles use */
function partOf(geometry: BufferGeometry, part: number): { corners: Float32Array; indices: Uint32Array } {
  const positions = geometry.getAttribute('position').array as Float32Array;
  const all = geometry.index!.array;
  if (all.length <= GROUND_PART_TRIANGLES * 3) return { corners: positions, indices: new Uint32Array(all) };
  const from = part * GROUND_PART_TRIANGLES * 3;
  const indices = new Uint32Array(Math.min(GROUND_PART_TRIANGLES * 3, all.length - from));
  const moved = new Int32Array(positions.length / 3).fill(-1);
  const corners: number[] = [];
  for (let i = 0; i < indices.length; i++) {
    const corner = all[from + i]!;
    if (moved[corner]! < 0) {
      moved[corner] = corners.length / 3;
      corners.push(positions[corner * 3]!, positions[corner * 3 + 1]!, positions[corner * 3 + 2]!);
    }
    indices[i] = moved[corner]!;
  }
  return { corners: new Float32Array(corners), indices };
}

/**
 * Makes the drawn ground around the viewer solid for the physics. At most one part of a block is built per call, so
 * walking does not stall; only the ground right at the viewer is built whole. A block is switched on once all its parts
 * are there. Ground that is about to replace drawn ground is prepared the same way, and switched on once drawn.
 */
export function createGroundColliders(rapier: typeof RAPIER, world: RAPIER.World, terrain: Object3D) {
  const solids = new Map<Mesh, Solid>();

  const look = createLookAgain(terrain, STEP);
  /** built for blocks that are not drawn yet, and switched off until they are */
  const prepared = new Set<Mesh>();
  const awayFrom = (mesh: Mesh, viewer: Position): number => distanceTo(mesh.userData.block as Block, viewer);
  const remove = (mesh: Mesh): void => {
    for (const collider of solids.get(mesh)?.colliders ?? []) world.removeCollider(collider, false);
    solids.delete(mesh);
    prepared.delete(mesh);
  };

  return {
    /** builds at most one part of what the `next` blocks need; true once nothing is missing */
    prepare(viewer: Position, next: readonly Mesh[]): boolean {
      for (const mesh of prepared) if (!next.includes(mesh)) remove(mesh);
      const missing = next.find((mesh) => !solids.get(mesh)?.isComplete && awayFrom(mesh, viewer) <= SOLID_REACH.ground);
      if (!missing) return true;
      prepared.add(missing);
      buildPart(missing);
      return false;
    },
    update(viewer: Position): void {
      if (!look.isDue(viewer)) return;
      const drawn = new Set(terrain.children as Mesh[]);
      const away = (mesh: Mesh): number => awayFrom(mesh, viewer);
      for (const mesh of prepared) {
        if (!drawn.has(mesh)) continue;
        prepared.delete(mesh);
        const solid = solids.get(mesh);
        if (solid?.isComplete) switchOn(solid);
      }
      for (const mesh of solids.keys()) {
        if (prepared.has(mesh) || (drawn.has(mesh) && away(mesh) <= KEEP)) continue;
        remove(mesh);
      }
      let next: Mesh | undefined, nearest = SOLID_REACH.ground;
      for (const mesh of drawn) {
        if (solids.get(mesh)?.isComplete || away(mesh) > nearest) continue;
        next = mesh;
        nearest = away(mesh);
      }
      if (!next) return;
      do buildPart(next);
      while (nearest <= AT_ONCE && !solids.get(next)!.isComplete);
      // only so much is built per call: there may be more waiting
      look.markStale();
    },
  };

  function switchOn(solid: Solid): void {
    for (const collider of solid.colliders) collider.setEnabled(true);
  }

  /** builds the next part, switched off until the block is whole and drawn */
  function buildPart(mesh: Mesh): void {
    let solid = solids.get(mesh);
    if (!solid) solids.set(mesh, (solid = { geometry: mesh.geometry, colliders: [], isComplete: false }));
    // the vertices are seen from the corner of the block, where its mesh stands
    const { corners, indices } = partOf(solid.geometry, solid.colliders.length);
    const at = fromAnchor(mesh.position);
    const collider = world.createCollider(rapier.ColliderDesc.trimesh(corners, indices).setTranslation(at.x, at.y, at.z));
    collider.setEnabled(false);
    solid.colliders.push(collider);
    solid.isComplete = solid.colliders.length * GROUND_PART_TRIANGLES * 3 >= solid.geometry.index!.count;
    if (solid.isComplete && !prepared.has(mesh)) switchOn(solid);
  }
}
