import { mix } from '../shared/math';

/** cells of the gradient noise across one tile: it repeats after so many of its shapes */
export const NOISE_CELLS = 32;
/** texels per cell: enough that linear filtering between them shows no steps */
const TEXELS_PER_CELL = 4;
export const NOISE_TEXELS = NOISE_CELLS * TEXELS_PER_CELL;

/** the twelve edges of a cube and four of them again, the gradients of MaterialX's noise */
const GRADIENTS = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1], [1, 1, 0], [-1, 1, 0], [0, -1, 1], [0, -1, -1],
] as const;
/** brings the noise to the strength of `mx_noise_float` */
const STRENGTH = 0.982;

/** fixed random gradient of a corner of the grid, repeating with the tile */
function gradient(x: number, y: number, z: number): (typeof GRADIENTS)[number] {
  const wrap = NOISE_CELLS - 1;
  let h = Math.imul(x & wrap, 374761393) ^ Math.imul((y & wrap) + 1, 668265263) ^ Math.imul((z & wrap) + 2, 1442695041);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return GRADIENTS[(h ^ (h >>> 16)) & 15]!;
}

const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Smooth noise in three directions that repeats without a seam, one byte per texel (128 is zero). Read from a
 * texture it costs the graphics card far less than working it out for every pixel.
 */
export function buildTileNoise(): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(NOISE_TEXELS ** 3);
  const corners = new Array<(typeof GRADIENTS)[number]>(8);
  for (let cz = 0; cz < NOISE_CELLS; cz++) {
    for (let cy = 0; cy < NOISE_CELLS; cy++) {
      for (let cx = 0; cx < NOISE_CELLS; cx++) {
        for (let i = 0; i < 8; i++) corners[i] = gradient(cx + (i & 1), cy + ((i >> 1) & 1), cz + (i >> 2));
        for (let tz = 0; tz < TEXELS_PER_CELL; tz++) {
          for (let ty = 0; ty < TEXELS_PER_CELL; ty++) {
            for (let tx = 0; tx < TEXELS_PER_CELL; tx++) {
              // texels are read at their middles
              const x = (tx + 0.5) / TEXELS_PER_CELL, y = (ty + 0.5) / TEXELS_PER_CELL, z = (tz + 0.5) / TEXELS_PER_CELL;
              const u = fade(x), v = fade(y), w = fade(z);
              const at = (i: number): number => {
                const [gx, gy, gz] = corners[i]!;
                return gx * (x - (i & 1)) + gy * (y - ((i >> 1) & 1)) + gz * (z - (i >> 2));
              };
              const value = mix(
                mix(mix(at(0), at(1), u), mix(at(2), at(3), u), v),
                mix(mix(at(4), at(5), u), mix(at(6), at(7), u), v),
                w,
              ) * STRENGTH;
              const index = ((cz * TEXELS_PER_CELL + tz) * NOISE_TEXELS + cy * TEXELS_PER_CELL + ty) * NOISE_TEXELS
                + cx * TEXELS_PER_CELL + tx;
              data[index] = Math.round(Math.max(0, Math.min(1, value * 0.5 + 0.5)) * 255);
            }
          }
        }
      }
    }
  }
  return data;
}
