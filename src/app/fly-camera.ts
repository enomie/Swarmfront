import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { FLY_BOOST, FLY_SPEED } from '../shared/config';

/** Drag to look, WASD to fly, Space/C up and down, Shift faster. L toggles the head lamp. */
export function createFlyCamera(camera: PerspectiveCamera, canvas: HTMLElement, onLamp: () => void) {
  const keys = new Set<string>();
  const move = new Vector3();
  let yaw = 0, pitch = -0.2, isDragging = false;
  camera.rotation.order = 'YXZ';

  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    if (event.code === 'KeyL' && !event.repeat) onLamp();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (event) => {
    isDragging = true;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', () => (isDragging = false));
  canvas.addEventListener('pointermove', (event) => {
    if (!isDragging) return;
    yaw -= event.movementX * 0.003;
    pitch = Math.max(-1.5, Math.min(1.5, pitch - event.movementY * 0.003));
  });

  const axis = (positive: string, negative: string): number => Number(keys.has(positive)) - Number(keys.has(negative));

  return {
    update(seconds: number): void {
      camera.rotation.set(pitch, yaw, 0);
      const boost = keys.has('ShiftLeft') || keys.has('ShiftRight') ? FLY_BOOST : 1;
      move.set(axis('KeyD', 'KeyA'), 0, axis('KeyS', 'KeyW')).applyQuaternion(camera.quaternion);
      move.y += axis('Space', 'KeyC');
      camera.position.addScaledVector(move.normalize(), FLY_SPEED * boost * seconds);
    },
    look(newYaw: number, newPitch: number): void {
      yaw = newYaw;
      pitch = newPitch;
    },
  };
}
