import { Matrix3, Matrix4, Vector3 } from 'three';
import { SUN } from '../shared/config';
import { smoothstep } from '../shared/math';
import { PLANET_RADIUS } from './density';
import { Y_AXIS } from '../shared/up';

const START = new Vector3(...SUN.direction).normalize();
/** the sun circles through the zenith of the north pole */
const AXIS = Y_AXIS.clone().cross(START).normalize();

/** towards the sun at a time of day, given as a share of a day from 0 to 1 */
export const sunDirection = (timeOfDay: number, out: Vector3): Vector3 =>
  out.copy(START).applyAxisAngle(AXIS, timeOfDay * Math.PI * 2);

const eastward = new Vector3();

/** how much it is morning where up is `up`: 1 while the sun climbs there, 0 while it sinks */
export const morningShare = (up: Vector3, sun: Vector3): number =>
  smoothstep(-0.2, 0.2, up.dot(eastward.crossVectors(AXIS, sun)));

const turning = new Matrix4();

/** turns world directions into those of the stars, which circle the planet along with the sun */
export const starTurn = (timeOfDay: number, out: Matrix3): Matrix3 =>
  out.setFromMatrix4(turning.makeRotationAxis(AXIS, -timeOfDay * Math.PI * 2));

/** how much of the day is left where up is `up`, from 0 (night) to 1 */
export const daylight = (up: Vector3, sun: Vector3): number => smoothstep(-0.12, 0.3, up.dot(sun));

/** how far under the horizon the sun has to be, so that no rim of it or of a low place lets it show */
const UNDER = 0.05;

/** whether the planet itself hides the sun from a viewer, given from the centre of the planet */
export function isSunSet(viewer: Vector3, sun: Vector3): boolean {
  const distance = viewer.length();
  const level = Math.min(1, PLANET_RADIUS / distance);
  return viewer.dot(sun) / distance < -Math.sqrt(1 - level * level) - UNDER;
}

export const advanceTime = (timeOfDay: number, seconds: number, daySeconds: number): number =>
  (timeOfDay + seconds / daySeconds) % 1;
