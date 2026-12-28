import { Quaternion, Vector3 } from 'three/webgpu';

const wanted = new Vector3(), heading = new Vector3();
const turn = new Quaternion(), none = new Quaternion();
const Y = new Vector3(0, 1, 0);

/** Turns `velocity` of a projectile at `position` towards `target`, by at most `turnRate` radians per second. */
export function steer(velocity: Vector3, position: Vector3, target: Vector3, turnRate: number, seconds: number): void {
  wanted.subVectors(target, position).normalize();
  heading.copy(velocity).normalize();
  const angle = heading.angleTo(wanted);
  if (angle < 1e-6) return;
  turn.setFromUnitVectors(heading, wanted);
  velocity.applyQuaternion(none.identity().slerp(turn, Math.min(1, (turnRate * seconds) / angle)));
}

/** Moves a projectile on by `seconds`: writes the way it covers into `step` and lets gravity pull on `velocity`. */
export function advance(step: Vector3, velocity: Vector3, gravity: number, seconds: number, up: Vector3 = Y): Vector3 {
  step.copy(velocity).multiplyScalar(seconds).addScaledVector(up, -0.5 * gravity * seconds * seconds);
  velocity.addScaledVector(up, -gravity * seconds);
  return step;
}
