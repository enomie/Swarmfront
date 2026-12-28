import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { FLY_BOOST, FLY_SPEED } from '../shared/config';
import type { Input } from '../app/input';

/** WASD to fly, Space/C up and down, Shift faster. */
export function createFlyCamera(camera: PerspectiveCamera, input: Input) {
  const move = new Vector3();
  return {
    update(seconds: number): void {
      move.set(input.axis('KeyD', 'KeyA'), 0, input.axis('KeyS', 'KeyW')).applyQuaternion(camera.quaternion);
      move.y += input.axis('Space', 'KeyC');
      camera.position.addScaledVector(move.normalize(), FLY_SPEED * (input.isShift() ? FLY_BOOST : 1) * seconds);
    },
  };
}
