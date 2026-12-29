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
    const isEmpty = (object.isInstancedMesh || object.isSprite) && count === 0;
    if (isEmpty) object.count = 1;
    undo.push(() => {
      object.visible = visible;
      object.frustumCulled = frustumCulled;
      if (isEmpty) object.count = count;
    });
  });
  return () => undo.forEach((one) => one());
}
