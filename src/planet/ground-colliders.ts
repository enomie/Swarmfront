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
 * does not stall; only blasted ground is built all at once.
 */
export function createGroundColliders(rapier: typeof RAPIER, world: RAPIER.World, terrain: Object3D) {
  const colliders = new Map<Mesh, RAPIER.Collider>();

  const look = createLookAgain(terrain, STEP);

  return {
    update(viewer: Position): void {
      if (!look.isDue(viewer)) return;
      const drawn = new Set(terrain.children as Mesh[]);
      const away = (mesh: Mesh): number => distanceTo(mesh.userData.block as Block, viewer);
      for (const [mesh, collider] of colliders) {
        if (drawn.has(mesh) && away(mesh) <= KEEP) continue;
        world.removeCollider(collider, false);
        colliders.delete(mesh);
      }
      let next: Mesh | undefined, nearest = SOLID_REACH.ground;
      for (const mesh of drawn) {
        if (colliders.has(mesh) || away(mesh) > nearest) continue;
        next = mesh;
        nearest = away(mesh);
      }
      // blasted ground replaces ground that was solid: all of it at once, so nothing falls through
      for (const mesh of drawn) if (mesh.userData.isBlasted && !colliders.has(mesh) && away(mesh) <= SOLID_REACH.ground) solid(mesh);
      if (next && !colliders.has(next)) solid(next);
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
