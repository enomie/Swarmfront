import { Quaternion, Vector3 } from 'three';
import { frameAt, upAt } from '../shared/up';
import type { Dent } from './blasts';
import { shoeProfile } from './shoe';

type Point = { x: number; y: number; z: number };

const offset = new Vector3(), frame = new Quaternion();
const axes = { right: new Vector3(), ahead: new Vector3(), up: new Vector3() };

/** the directions of a boot print on the ground of its place */
export function shoeAxes(dent: Dent, yaw: number): typeof axes {
  frameAt(dent, frame);
  axes.right.set(Math.cos(yaw), 0, -Math.sin(yaw)).applyQuaternion(frame);
  axes.ahead.set(-Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(frame);
  upAt(dent, axes.up);
  return axes;
}

/** how far a point lies from the middle of a dent, 0 in the middle and 1 on the rim or beyond */
export function rim(dent: Dent, x: number, y: number, z: number): number {
  const dx = x - dent.x, dy = y - dent.y, dz = z - dent.z;
  const along = dx * dent.nx + dy * dent.ny + dz * dent.nz;
  if (Math.abs(along) >= dent.radius) return 1;
  return Math.min(1, Math.hypot(dx - along * dent.nx, dy - along * dent.ny, dz - along * dent.nz) / dent.radius);
}

/** how far a dent moves a point against its normal */
export function sinking(dent: Dent, x: number, y: number, z: number): number {
  if (dent.isGone) return 0;
  if (!dent.shoe) {
    const u = rim(dent, x, y, z);
    return dent.depth * (1 - u * u) ** 2;
  }
  const { right, ahead, up } = shoeAxes(dent, dent.shoe.yaw);
  offset.set(x - dent.x, y - dent.y, z - dent.z);
  if (Math.abs(offset.dot(up)) >= dent.radius) return 0;
  const across = offset.dot(right), along = offset.dot(ahead);
  return dent.depth * shoeProfile(across / dent.shoe.halfWidth, along / dent.radius);
}

/** moves a point on the undented surface down into the dents */
export function sinkIntoDents(point: Point, dents: readonly Dent[]): void {
  for (const dent of dents) {
    const depth = sinking(dent, point.x, point.y, point.z);
    if (depth === 0) continue;
    point.x -= dent.nx * depth;
    point.y -= dent.ny * depth;
    point.z -= dent.nz * depth;
  }
}
