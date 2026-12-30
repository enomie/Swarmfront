import type { Object3D } from 'three/webgpu';

interface Drawable extends Object3D {
  isLight?: boolean;
  isInstancedMesh?: boolean;
  isSprite?: boolean;
  count?: number;
  geometry?: { getAttribute: (name: string) => unknown };
}

/**
 * Shows all that is hidden or empty, so that one drawing builds every shader and buffer of it; returns what puts it
 * back. Lights stay as they are: another number of them would mean other shaders.
 */
export function revealAll(root: Object3D): () => void {
  const undo: (() => void)[] = [];
  root.traverse((object: Drawable) => {
    if (object.isLight || (object.geometry && !object.geometry.getAttribute('position'))) return;
    const { visible, frustumCulled, count } = object;
    object.visible = true;
    object.frustumCulled = false;
    // three builds a sprite of several puffs apart from a single one, so it has to be warmed as several
    const isFew = object.isSprite ? (count ?? 0) < 2 : object.isInstancedMesh && count === 0;
    if (isFew) object.count = object.isSprite ? 2 : 1;
    undo.push(() => {
      object.visible = visible;
      object.frustumCulled = frustumCulled;
      if (isFew) object.count = count;
    });
  });
  return () => undo.forEach((one) => one());
}
