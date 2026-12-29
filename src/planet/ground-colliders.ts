import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Vector3, type BufferGeometry, type Mesh, type Object3D } from 'three';
import { WEAPONS } from '../shared/config';
import { distanceTo, type Block } from './blocks';
import type { Obstacle } from './boulders';
import type { Position } from './density';

/** ground is solid this far, so shots and rockets hit it; boulders only near, in meters */
const REACH: number = WEAPONS.rifle.range;
const ROCK_REACH = 96;
/** kept a little longer, so walking to and fro on a border does not rebuild a collider */
const KEEP = REACH + 16;
/** how far the viewer goes before the boulders are looked through again */
const LOOK_AGAIN = 4;
/** and before the blocks are */
const STEP = 1;

const NONE: readonly Obstacle[] = [];

/**
 * Makes the drawn ground and the boulders around the viewer solid for the physics. At most
 * one collider is built per call, so walking does not stall.
 */
export function createGroundColliders(rapier: typeof RAPIER, world: RAPIER.World, terrain: Object3D) {
  const colliders = new Map<Mesh, RAPIER.Collider>();

  const rocks = new Map<Obstacle, RAPIER.Collider>();

  /** what the boulders were last looked through with: they only grow in one list, or come as a new one */
  let seen: readonly Obstacle[] | undefined, seenCount = 0, lookedFrom: Position = [0, 0, 0];

  const solidify = (viewer: Position, obstacles: readonly Obstacle[]): void => {
    const isKnown = obstacles === seen && obstacles.length === seenCount;
    if (isKnown && Math.hypot(...viewer.map((at, a) => at - lookedFrom[a]!)) < LOOK_AGAIN) return;
    seen = obstacles;
    seenCount = obstacles.length;
    lookedFrom = [...viewer];
    const isNear = ({ center }: Obstacle): boolean => Math.hypot(center.x - viewer[0], center.y - viewer[1], center.z - viewer[2]) <= ROCK_REACH;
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

  let isStale = true;
  const markStale = (): void => {
    isStale = true;
  };
  terrain.addEventListener('childadded', markStale);
  terrain.addEventListener('childremoved', markStale);
  const builtFrom = new Vector3();

  return {
    isBoulder: (collider: RAPIER.Collider): boolean => [...rocks.values()].includes(collider),
    update(viewer: Position, obstacles: readonly Obstacle[] = NONE): void {
      solidify(viewer, obstacles);
      if (!isStale && Math.hypot(viewer[0] - builtFrom.x, viewer[1] - builtFrom.y, viewer[2] - builtFrom.z) < STEP) return;
      builtFrom.set(...viewer);
      const drawn = new Set(terrain.children as Mesh[]);
      const away = (mesh: Mesh): number => distanceTo(mesh.userData.block as Block, viewer);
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
      // blasted ground replaces ground that was solid: all of it at once, so nothing falls through
      for (const mesh of drawn) if (mesh.userData.isBlasted && !colliders.has(mesh) && away(mesh) <= REACH) solid(mesh);
      if (next && !colliders.has(next)) solid(next);
      // only one is built per call: there may be more waiting
      isStale = next !== undefined;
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
