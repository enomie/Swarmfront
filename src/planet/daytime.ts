import { Matrix3, Matrix4, Vector3 } from 'three';
import { SUN } from '../shared/config';
import { smoothstep } from '../shared/math';

const START = new Vector3(...SUN.direction).normalize();
/** the sun circles through the zenith of the north pole */
const AXIS = new Vector3(0, 1, 0).cross(START).normalize();

/** towards the sun at a time of day, given as a share of a day from 0 to 1 */
export const sunDirection = (timeOfDay: number, out: Vector3): Vector3 =>
  out.copy(START).applyAxisAngle(AXIS, timeOfDay * Math.PI * 2);

const turning = new Matrix4();

/** turns world directions into those of the stars, which circle the planet along with the sun */
export const starTurn = (timeOfDay: number, out: Matrix3): Matrix3 =>
  out.setFromMatrix4(turning.makeRotationAxis(AXIS, -timeOfDay * Math.PI * 2));

/** how much of the day is left where up is `up`, from 0 (night) to 1 */
export const daylight = (up: Vector3, sun: Vector3): number => smoothstep(-0.12, 0.3, up.dot(sun));

export const advanceTime = (timeOfDay: number, seconds: number, daySeconds: number): number =>
  (timeOfDay + seconds / daySeconds) % 1;
