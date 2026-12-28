import { Quaternion, Vector3 } from 'three';

/**
 * Which way is up. On flat ground it is +y everywhere; on a planet it points away from the centre. Each
 * page is one world, so this is set once when it starts.
 */
let isRound = false;

export const makeWorldRound = (value = true): void => void (isRound = value);

export const isWorldRound = (): boolean => isRound;

interface Point {
  x: number;
  y: number;
  z: number;
}

const Y = new Vector3(0, 1, 0), here = new Vector3();

export const upAt = <V extends Vector3>(at: Point, out: V): V => (isRound ? out.set(at.x, at.y, at.z).normalize() : out.set(0, 1, 0)) as V;

/** turns directions of flat ground (y up) into those at this place */
export const frameAt = (at: Point, out: Quaternion): Quaternion => out.setFromUnitVectors(Y, upAt(at, here));
