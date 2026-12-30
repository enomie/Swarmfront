import type RAPIER from '@dimforge/rapier3d-simd-compat';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import { SOLID_REACH } from '../shared/config';
import { distanceTo, type Block } from './blocks';
import type { Position } from './density';
import { createLookAgain } from './look-again';

/** kept a little longer, so walking to and fro on a border does not rebuild a collider */
const KEEP = SOLID_REACH.ground + 16;
/** how far the viewer goes before the blocks are looked through again */
const STEP = 1;

/**
 * Makes the drawn ground around the viewer solid for the physics. At most one collider is built per call, so walking
 * does not stall. Ground that is about to replace drawn ground is prepared the same way, and switched on once drawn.
 */
export function createGroundColliders(rapier: typeof RAPIER, world: RAPIER.World, terrain: Object3D) {
  const colliders = new Map<Mesh, RAPIER.Collider>();

  const look = createLookAgain(terrain, STEP);
  /** built for blocks that are not drawn yet, and switched off until they are */
  const prepared = new Set<Mesh>();
  const awayFrom = (mesh: Mesh, viewer: Position): number => distanceTo(mesh.userData.block as Block, viewer);
  const remove = (mesh: Mesh): void => {
    world.removeCollider(colliders.get(mesh)!, false);
    colliders.delete(mesh);
    prepared.delete(mesh);
  };

  return {
    /** builds at most one collider of those the `next` blocks need; true once none is missing */
    prepare(viewer: Position, next: readonly Mesh[]): boolean {
      for (const mesh of prepared) if (!next.includes(mesh)) remove(mesh);
      const missing = next.find((mesh) => !colliders.has(mesh) && awayFrom(mesh, viewer) <= SOLID_REACH.ground);
      if (!missing) return true;
      solid(missing);
      colliders.get(missing)!.setEnabled(false);
      prepared.add(missing);
      return false;
    },
    update(viewer: Position): void {
      if (!look.isDue(viewer)) return;
      const drawn = new Set(terrain.children as Mesh[]);
      const away = (mesh: Mesh): number => awayFrom(mesh, viewer);
      for (const mesh of prepared) {
        if (!drawn.has(mesh)) continue;
        colliders.get(mesh)!.setEnabled(true);
        prepared.delete(mesh);
      }
      for (const mesh of colliders.keys()) {
        if (prepared.has(mesh) || (drawn.has(mesh) && away(mesh) <= KEEP)) continue;
        remove(mesh);
      }
      let next: Mesh | undefined, nearest = SOLID_REACH.ground;
      for (const mesh of drawn) {
        if (colliders.has(mesh) || away(mesh) > nearest) continue;
        next = mesh;
        nearest = away(mesh);
      }
      if (next) solid(next);
      // only one is built per call: there may be more waiting
      if (next !== undefined) look.markStale();
    },
  };

  function solid(mesh: Mesh): void {
    const geometry: BufferGeometry = mesh.geometry;
    // the vertices are already seen from the centre of the planet
    const desc = rapier.ColliderDesc.trimesh(
      geometry.getAttribute('position').array as Float32Array,
      new Uint32Array(geometry.index!.array),
    );
    colliders.set(mesh, world.createCollider(desc));
  }
}
