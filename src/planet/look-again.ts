import type { Object3D } from 'three';
import type { Position } from './density';

/**
 * Tells when what is near the viewer, such as the drawn blocks of `terrain`, has to be looked through again: the first time, after the terrain has gained or lost
 * a block, after `markStale`, and after the viewer has gone `distance` meters.
 */
export function createLookAgain(terrain: Object3D | null, distance: number) {
  let isStale = true;
  let from: Position = [0, 0, 0];
  const markStale = (): void => {
    isStale = true;
  };
  terrain?.addEventListener('childadded', markStale);
  terrain?.addEventListener('childremoved', markStale);

  return {
    markStale,
    get isStale(): boolean {
      return isStale;
    },
    /** `hasChanged`: something else is new. A yes counts as having looked from here. */
    isDue(viewer: Position, hasChanged = false): boolean {
      if (!isStale && !hasChanged && Math.hypot(...viewer.map((at, a) => at - from[a]!)) < distance) return false;
      isStale = false;
      from = [...viewer];
      return true;
    },
  };
}
