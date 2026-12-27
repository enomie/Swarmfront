import { describe, expect, it } from 'vitest';
import { BEDROCK_HEIGHT, CHUNK_SIZE, MIN_Y } from '../shared/config';
import { settleRock } from './settle';
import { meshChunk } from './surface-nets';

/** positive inside a box given by its two corners */
const box = (p: number[], from: number[], to: number[]): number =>
  Math.min(...p.map((v, n) => Math.min(v - from[n]!, to[n]! - v)));
/** ground up to height 0.5, resting on the bedrock */
const ground = (y: number): number => (y <= MIN_Y + BEDROCK_HEIGHT ? 1 : 0.5 - y);

const heights = (chunkX: number, field: (x: number, y: number, z: number) => number): number[] => {
  const { positions } = meshChunk(chunkX, 0, field, undefined, settleRock);
  return [...positions.filter((_, i) => i % 3 === 1)];
};

describe('settleRock', () => {
  it('removes rock that hangs in the air', () => {
    const field = (x: number, y: number, z: number): number => Math.max(ground(y), box([x, y, z], [10.5, 10.5, 10.5], [20.5, 14.5, 20.5]));
    expect(Math.max(...heights(0, field))).toBeLessThan(2);
  });

  it('removes a floating piece that is far wider than a chunk', () => {
    const field = (x: number, y: number, z: number): number =>
      Math.max(ground(y), box([x, y, z], [-20.5, 10.5, 10.5], [CHUNK_SIZE * 2 + 20.5, 14.5, 14.5]));
    for (const chunkX of [0, 1]) expect(Math.max(...heights(chunkX, field))).toBeLessThan(2);
  });

  it('keeps a bridge whose only pillar stands far outside the chunk', () => {
    const field = (x: number, y: number, z: number): number =>
      Math.max(ground(y), box([x, y, z], [-0.5, 10.5, 10.5], [90.5, 14.5, 14.5]), box([x, y, z], [85.5, -1, 10.5], [90.5, 14.5, 14.5]));
    expect(Math.max(...heights(0, field))).toBeGreaterThan(14);
  });

  it('gives a thin slab a minimum thickness and keeps its top', () => {
    const field = (x: number, y: number, z: number): number =>
      Math.max(ground(y), box([x, y, z], [-0.5, 9.5, 10.5], [40.5, 10.5, 20.5]), box([x, y, z], [-0.5, -1, 10.5], [3.5, 10.5, 20.5]));
    const { positions } = meshChunk(0, 0, field, undefined, settleRock);
    const slab: number[] = [];
    for (let i = 0; i < positions.length; i += 3) {
      if (Math.abs(positions[i]! - 20) < 2 && Math.abs(positions[i + 2]! - 15) < 2 && positions[i + 1]! > 4) slab.push(positions[i + 1]!);
    }
    expect(Math.max(...slab)).toBeLessThan(11);
    expect(Math.max(...slab) - Math.min(...slab)).toBeGreaterThan(2);
  });
});
