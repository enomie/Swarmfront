import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { upAt, Y_AXIS } from '../../shared/up';

type Point = { x: number; y: number; z: number };

/**
 * Plants grow, break and fall with +y as up, in plant space. It is laid against the ground around the viewer and
 * laid anew after a long way.
 */
export function createPlantSpace() {
  const space = new Matrix4(), inverse = new Matrix4();
  /** the turn from plant space into the world, and back */
  const turn = new Quaternion(), back = new Quaternion();
  return {
    turn,
    back,
    toWorld: (point: Point, out = new Vector3()): Vector3 => out.copy(point).applyMatrix4(space),
    toLocal: (point: Point, out = new Vector3()): Vector3 => out.copy(point).applyMatrix4(inverse),
    /** lays it against the ground at `at`; returns how what was in it has to move to keep its place in the world */
    layAt(at: Vector3): { move: Vector3; about: Quaternion } {
      turn.setFromUnitVectors(Y_AXIS, upAt(at, new Vector3()));
      back.copy(turn).invert();
      const next = new Matrix4().compose(at, turn, new Vector3(1, 1, 1));
      const move = new Vector3(), about = new Quaternion();
      new Matrix4().copy(next).invert().multiply(space).decompose(move, about, new Vector3());
      space.copy(next);
      inverse.copy(next).invert();
      return { move, about };
    },
  };
}
