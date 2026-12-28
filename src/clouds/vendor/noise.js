// CPU side of the clouds: seeded random values, blurred round, and the eddies of the weather.

export function createRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export function randomVolume(size, seed) {
  const random = createRandom(seed);
  return Uint8Array.from({ length: size ** 3 }, () => random() * 256);
}

// Blurred round in all directions (wrapping), so that one look gives round shapes, no cells.
export function soften(bytes, size) {
  let a = Float32Array.from(bytes), b = new Float32Array(a.length);
  const [k0, k1, k2, k3, k4, k5, k6] = [-3, -2, -1, 0, 1, 2, 3].map((k) => Math.exp((-k * k) / (2 * 1.1 * 1.1)));
  const mask = size - 1;
  for (const step of [1, size, size * size]) {
    for (let block = 0; block < a.length; block += step * size) {
      for (let line = block; line < block + step; line++) {
        for (let at = 0; at < size; at++) {
          const v = (k) => a[line + ((at + k) & mask) * step];
          b[line + at * step] = v(-3) * k0 + v(-2) * k1 + v(-1) * k2 + v(0) * k3 + v(1) * k4 + v(2) * k5 + v(3) * k6;
        }
      }
    }
    [a, b] = [b, a];
  }
  let mean = 0, spread = 0;
  for (const v of a) mean += v;
  mean /= a.length;
  for (const v of a) spread += (v - mean) ** 2;
  const gain = (0.2 * 255) / Math.sqrt(spread / a.length);
  return Uint8Array.from(a, (v) => Math.max(0, Math.min(255, Math.round((v - mean) * gain + 127.5))));
}

// (centre on the unit sphere, radius in radians), (turn) per eddy
export function createEddies(count, seed) {
  const random = createRandom(seed);
  return Array.from({ length: count }, () => {
    const latitude = Math.asin(random() * 1.9 - 0.95), longitude = random() * 2 * Math.PI;
    const radius = 0.019 + 0.06 * random() ** 2;
    const turn = Math.sign(latitude) * (random() < 0.8 ? 1 : -1) * (1.2 + 2.4 * random());
    return {
      centre: [Math.cos(latitude) * Math.sin(longitude), Math.sin(latitude), Math.cos(latitude) * Math.cos(longitude)],
      radius,
      turn: turn * 0.02,
    };
  });
}
