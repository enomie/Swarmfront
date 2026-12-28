import { Color } from 'three';
import { smoothstep } from '../shared/math';
import { noise3 } from '../terrain/noise';
import { PLANET_RADIUS } from './field';

const SAND = new Color(0xd6aa74);
const ROCK_DARK = new Color(0x6e4a32);
const ROCK_LIGHT = new Color(0xb9895a);
const scratch = new Color();

/** vertex colors: sand where the ground is level as seen from the centre, layered rock elsewhere, caves darker */
export function planetColors(positions: Float32Array, normals: Float32Array): Float32Array {
  const colors = new Float32Array(positions.length);
  for (let at = 0; at < positions.length; at += 3) {
    const x = positions[at]!, y = positions[at + 1]!, z = positions[at + 2]!;
    const distance = Math.hypot(x, y, z);
    const up = (x * normals[at]! + y * normals[at + 1]! + z * normals[at + 2]!) / distance;
    const layer = noise3(distance / 1.8, 0.5, 0.5, 31) * 0.5 + 0.5;
    scratch.lerpColors(ROCK_DARK, ROCK_LIGHT, layer).lerp(SAND, smoothstep(0.72, 0.9, up));
    scratch.multiplyScalar(0.45 + 0.55 * smoothstep(-26, -4, distance - PLANET_RADIUS));
    scratch.toArray(colors, at);
  }
  return colors;
}
