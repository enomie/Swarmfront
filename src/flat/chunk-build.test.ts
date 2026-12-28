import { describe, expect, it } from 'vitest';
import { buildChunk, type SampleCache } from './chunk-build';
import { bakeSky } from './sky-bake';

const crater = { kind: 'crater' as const, x: 10, y: 3, z: -54, radius: 3 };
const blasts = { craters: [crater], dents: [] };

// builds whole chunks, which takes long while the other tests run beside it
describe('buildChunk after a crater', { timeout: 30_000 }, () => {
  const plain = buildChunk(0, -2, { craters: [], dents: [] });

  it('keeps the samples and builds the same from them', () => {
    const cache: SampleCache = new Map();
    const fresh = buildChunk(0, -2, blasts, plain.base);
    buildChunk(0, -2, blasts, plain.base, cache);
    expect(cache.size).toBe(1);
    expect(buildChunk(0, -2, blasts, plain.base, cache).solid).toEqual(fresh.solid);
  });

  it('reuses the sky of untouched places without changing the result', () => {
    const { solid } = buildChunk(0, -2, blasts, plain.base);
    expect(solid.sky).toEqual(bakeSky(solid, 0, -64, blasts.craters));
  });
});
