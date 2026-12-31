/**
 * The anchor: the point of the planet that drawing and physics are computed from, as their numbers are too coarse far
 * from zero. The simulation keeps planet coordinates. It stays at the centre until it is moved.
 */
import { Vector3 } from 'three';

type Point = { x: number; y: number; z: number };

export const anchor = new Vector3();

/** where a place of the planet lies for the physics */
export const fromAnchor = (at: Point, out = new Vector3()): Vector3 => out.set(at.x - anchor.x, at.y - anchor.y, at.z - anchor.z);

/** and the place of the planet that lies there */
export const toPlanet = (at: Point, out = new Vector3()): Vector3 => out.set(at.x + anchor.x, at.y + anchor.y, at.z + anchor.z);
