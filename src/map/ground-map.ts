import { MAP } from '../shared/config';
import { clamp, smoothstep } from '../shared/math';
import { noise3 } from '../terrain/noise';
import { ground, PLANET_RADIUS } from '../planet/density';

/** The six sides of the cube the globe is laid on, each as normal, right and up; no side has a pole. */
export const CUBE_SIDES = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
] as const;

/** the direction from the centre through the point of a side at `u`, `v` in 0..1 */
export function sideDirection(side: number, u: number, v: number): [number, number, number] {
  const [normal, right, up] = CUBE_SIDES[side]!;
  const point = normal.map((n, a) => n + right[a]! * (2 * u - 1) + up[a]! * (2 * v - 1));
  const length = Math.hypot(...point);
  return [point[0]! / length, point[1]! / length, point[2]! / length];
}

const channels = (hex: number): number[] => [hex >> 16, (hex >> 8) & 255, hex & 255];
const DARK_SAND = channels(MAP.sand[0]), LIGHT_SAND = channels(MAP.sand[1]);
const DARK_ROCK = channels(MAP.rock[0]), LIGHT_ROCK = channels(MAP.rock[1]);
const mix = (a: number, b: number, share: number): number => a + (b - a) * share;

/** The colours of the ground on one side of the globe, as the pixels of an sRGB picture. */
export function paintSide(side: number, size: number): Uint8Array<ArrayBuffer> {
  const pixels = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const [dx, dy, dz] = sideDirection(side, column / (size - 1), row / (size - 1));
      const x = dx * PLANET_RADIUS, y = dy * PLANET_RADIUS, z = dz * PLANET_RADIUS;
      const { height, rock } = ground(x, y, z);
      const tone = clamp(noise3(x / MAP.toneSize, y / MAP.toneSize, z / MAP.toneSize, 0) + 0.5, 0, 1);
      // mesas stand out light, canyons lie in shadow
      const shade = clamp(1 + height * MAP.relief, 0.6, 1.25) * mix(0.8, 1, smoothstep(-12, -4, height));
      const at = (row * size + column) * 4;
      for (let c = 0; c < 3; c++) {
        const sand = mix(DARK_SAND[c]!, LIGHT_SAND[c]!, tone), stone = mix(DARK_ROCK[c]!, LIGHT_ROCK[c]!, tone);
        pixels[at + c] = Math.min(255, mix(sand, stone, rock) * shade);
      }
      pixels[at + 3] = 255;
    }
  }
  return pixels;
}
