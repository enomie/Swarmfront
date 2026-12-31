/**
 * The anchor: the point of the planet that drawing and physics are computed from, as their numbers are too coarse far
 * from zero. The simulation keeps planet coordinates. It stays at the centre until it is moved.
 */
import { Vector3 } from 'three';

type Point = { x: number; y: number; z: number };

export const anchor = new Vector3();

/** the anchor is moved once the soldier is this far from it, in meters */
const ANCHOR_REACH = 500;
const listeners: ((delta: Vector3) => void)[] = [];

/** told how far the anchor has moved: for all that was placed relative to it and is not written anew anyway */
export const onAnchorShift = (listener: (delta: Vector3) => void): void => void listeners.push(listener);

/** brings the anchor to `viewer` if they have gone too far from it */
export function followAnchor(viewer: Vector3): void {
  if (viewer.distanceTo(anchor) <= ANCHOR_REACH) return;
  // whole meters, so shifting back and forth adds no error
  const next = viewer.clone().round();
  const delta = next.clone().sub(anchor);
  anchor.copy(next);
  for (const listener of listeners) listener(delta);
}

/** where a place of the planet lies for the physics */
export const fromAnchor = (at: Point, out = new Vector3()): Vector3 => out.set(at.x - anchor.x, at.y - anchor.y, at.z - anchor.z);

/** and the place of the planet that lies there */
export const toPlanet = (at: Point, out = new Vector3()): Vector3 => out.set(at.x + anchor.x, at.y + anchor.y, at.z + anchor.z);
