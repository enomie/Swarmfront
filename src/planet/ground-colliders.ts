import type RAPIER from '@dimforge/rapier3d-simd-compat';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import { distanceTo, type Block } from './blocks';
import type { Obstacle } from './boulders';
import type { Position } from './density';

/** ground is solid this far around the viewer, in meters */
const REACH = 32;
/** kept a little longer, so walking to and fro on a border does not rebuild a collider */
const KEEP = REACH + 16;

/**
 * Makes the drawn ground and the boulders around the viewer solid for the physics. Only the finest blocks count, and at
 * most one collider is built per call, so walking does not stall.
 */
export function createGroundColliders(rapier: typeof RAPIER, world: RAPIER.World, terrain: Object3D) {
  const colliders = new Map<Mesh, RAPIER.Collider>();

  const rocks = new Map<Obstacle, RAPIER.Collider>();

  const solidify = (viewer: Position, obstacles: readonly Obstacle[]): void => {
    const isNear = ({ center }: Obstacle): boolean => Math.hypot(center.x - viewer[0], center.y - viewer[1], center.z - viewer[2]) <= REACH;
    const wanted = new Set(obstacles.filter(isNear));
    for (const [obstacle, collider] of rocks) {
      if (wanted.has(obstacle)) continue;
      world.removeCollider(collider, false);
      rocks.delete(obstacle);
    }
    for (const obstacle of wanted) {
      if (rocks.has(obstacle)) continue;
      const desc = rapier.ColliderDesc.convexHull(obstacle.points);
      if (desc) rocks.set(obstacle, world.createCollider(desc));
    }
  };

  return {
    update(viewer: Position, obstacles: readonly Obstacle[] = []): void {
      solidify(viewer, obstacles);
      const drawn = new Set(terrain.children as Mesh[]);
      /** metres from the viewer; endless for blocks that are too coarse to stand on */
      const away = (mesh: Mesh): number => {
        const block = mesh.userData.block as Block;
        return block.step === 1 ? distanceTo(block, viewer) : Infinity;
      };
      for (const [mesh, collider] of colliders) {
        if (drawn.has(mesh) && away(mesh) <= KEEP) continue;
        world.removeCollider(collider, false);
        colliders.delete(mesh);
      }
      let next: Mesh | undefined, nearest = REACH;
      for (const mesh of drawn) {
        if (colliders.has(mesh) || away(mesh) > nearest) continue;
        next = mesh;
        nearest = away(mesh);
      }
      if (!next) return;
      const geometry: BufferGeometry = next.geometry;
      // the vertices are already seen from the centre of the planet
      const desc = rapier.ColliderDesc.trimesh(
        geometry.getAttribute('position').array as Float32Array,
        new Uint32Array(geometry.index!.array),
      );
      colliders.set(next, world.createCollider(desc));
    },
  };
}
