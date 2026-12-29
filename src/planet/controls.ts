import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PerspectiveCamera, type Vector3 } from 'three/webgpu';
import { PLANET_RADIUS } from './density';

/** The view from above: turning and zooming the whole planet. */
export function createViewAbove(canvas: HTMLCanvasElement, below: Vector3) {
  const camera = new PerspectiveCamera(45, 1, 1, PLANET_RADIUS * 20);
  const controls = new OrbitControls(camera, canvas);
  controls.enabled = false;
  controls.enablePan = false;
  controls.minDistance = PLANET_RADIUS * 1.2;
  controls.maxDistance = PLANET_RADIUS * 8;

  return {
    camera,
    get isOn(): boolean {
      return controls.enabled;
    },
    /** to the view from above and back */
    toggle(): void {
      controls.enabled = !controls.enabled;
      if (!controls.enabled) return;
      document.exitPointerLock();
      camera.position.copy(below).setLength(PLANET_RADIUS * 3.4);
    },
    update: (): void => void controls.update(),
  };
}
