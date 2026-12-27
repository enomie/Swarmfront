/** Seeded value noise; all results are in -1..1. */
function hash(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1442695041) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

const fade = (t: number): number => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** deterministic value in 0..1 for a grid point */
export const random = hash;

export function noise3(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const u = fade(x - ix), v = fade(y - iy), w = fade(z - iz);
  const near = mix(
    mix(hash(ix, iy, iz, seed), hash(ix + 1, iy, iz, seed), u),
    mix(hash(ix, iy + 1, iz, seed), hash(ix + 1, iy + 1, iz, seed), u),
    v,
  );
  const far = mix(
    mix(hash(ix, iy, iz + 1, seed), hash(ix + 1, iy, iz + 1, seed), u),
    mix(hash(ix, iy + 1, iz + 1, seed), hash(ix + 1, iy + 1, iz + 1, seed), u),
    v,
  );
  return mix(near, far, w) * 2 - 1;
}

export const noise2 = (x: number, z: number, seed: number): number => noise3(x, z, 0.5, seed);
