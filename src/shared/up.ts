import { Quaternion, Vector3 } from 'three';

/** Which way is up: away from the centre of the planet. */

interface Point {
  x: number;
  y: number;
  z: number;
}

const Y = new Vector3(0, 1, 0), here = new Vector3();

export const upAt = <V extends Vector3>(at: Point, out: V): V => out.set(at.x, at.y, at.z).normalize() as V;

/** turns a soldier's own directions (y up) into those at this place */
export const frameAt = (at: Point, out: Quaternion): Quaternion => out.setFromUnitVectors(Y, upAt(at, here));
