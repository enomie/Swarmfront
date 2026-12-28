import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { LOOK_SPEED } from '../shared/config';
import { PLANET_RADIUS } from './density';
import type { Walk, Wish } from './walker';

/** Keys and mouse of the demo: walking and looking on the ground, turning the planet in the view from above. */
export function createControls(canvas: HTMLCanvasElement, walk: Walk, startPitch: number) {
  const pressed = new Set<string>();
  let pitch = startPitch;

  // the view from above, switched to with M
  const orbit = new PerspectiveCamera(45, 1, 1, PLANET_RADIUS * 20);
  const controls = new OrbitControls(orbit, canvas);
  controls.enabled = false;
  controls.enablePan = false;
  controls.minDistance = PLANET_RADIUS * 1.2;
  controls.maxDistance = PLANET_RADIUS * 8;
  let isAbove = false;

  window.addEventListener('keydown', (event) => {
    pressed.add(event.code);
    if (event.code === 'Space') event.preventDefault();
    if (event.code !== 'KeyM') return;
    isAbove = !isAbove;
    controls.enabled = isAbove;
    if (isAbove) {
      document.exitPointerLock();
      orbit.position.copy(walk.position).setLength(PLANET_RADIUS * 3.4);
    }
  });
  window.addEventListener('keyup', (event) => pressed.delete(event.code));
  window.addEventListener('blur', () => pressed.clear());
  canvas.addEventListener('click', () => {
    // refused inside embedded viewers, where looking works by dragging
    if (!isAbove) void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
  });
  const up = new Vector3();
  window.addEventListener('mousemove', (event) => {
    // looking also works by dragging, where the pointer cannot be locked
    if (isAbove || (document.pointerLockElement !== canvas && event.buttons !== 1)) return;
    up.copy(walk.position).normalize();
    walk.forward.applyAxisAngle(up, -event.movementX * LOOK_SPEED);
    pitch = Math.min(1.5, Math.max(-1.5, pitch - event.movementY * LOOK_SPEED));
  });

  const axis = (plus: string, minus: string): number => Number(pressed.has(plus)) - Number(pressed.has(minus));

  return {
    orbit,
    get pitch(): number {
      return pitch;
    },
    get isAbove(): boolean {
      return isAbove;
    },
    wish: (): Wish => ({
      ahead: axis('KeyW', 'KeyS'),
      side: axis('KeyD', 'KeyA'),
      isRunning: pressed.has('ShiftLeft') || pressed.has('ShiftRight'),
      isJumping: pressed.has('Space'),
    }),
    update: (): void => void controls.update(),
  };
}
