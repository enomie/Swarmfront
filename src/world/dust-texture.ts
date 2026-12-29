import { DataTexture, LinearFilter, RepeatWrapping } from 'three/webgpu';
import { noise2 } from '../terrain/noise';
import { clamp } from '../shared/math';

const SIZE = 64;
/** noise cells across the texture */
const CELLS = 8;

/** Small tiling noise (red) and a round puff shape (alpha), computed once. */
function build(): DataTexture {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE, v = y / SIZE;
      // blending the four shifted copies makes the noise tile
      const sample = (dx: number, dy: number): number =>
        noise2((u - dx) * CELLS, (v - dy) * CELLS, 7) + noise2((u - dx) * CELLS * 2, (v - dy) * CELLS * 2, 8) * 0.5;
      const n = sample(0, 0) * (1 - u) * (1 - v) + sample(1, 0) * u * (1 - v) + sample(0, 1) * (1 - u) * v + sample(1, 1) * u * v;
      const noise = clamp(0.5 + n * 0.7, 0, 1);
      const round = Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2);
      data.set([noise * 255, noise * 255, noise * 255, Math.min(1, round * (0.6 + noise)) * 255], (y * SIZE + x) * 4);
    }
  }
  const texture = new DataTexture(data, SIZE, SIZE);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const dustTexture = build();
