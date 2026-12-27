import type { Vector3 } from 'three/webgpu';

/** Moves a projectile on by `seconds`: writes the way it covers into `step` and lets gravity pull on `velocity`. */
export function advance(step: Vector3, velocity: Vector3, gravity: number, seconds: number): Vector3 {
  step.copy(velocity).multiplyScalar(seconds);
  step.y -= 0.5 * gravity * seconds * seconds;
  velocity.y -= gravity * seconds;
  return step;
}
