import { MAX_DEPTH, MAX_HEIGHT, PLANET_RADIUS } from './field';

export const BLOCK_SIZE = 32;

export type Origin = [number, number, number];

/** corners of all blocks that the surface or a cave can cross */
export function planetBlocks(): Origin[] {
  const outer = PLANET_RADIUS + MAX_HEIGHT;
  const inner = PLANET_RADIUS - MAX_DEPTH;
  const reach = Math.ceil((outer + 1) / BLOCK_SIZE);
  const blocks: Origin[] = [];
  for (let x = -reach; x < reach; x++) {
    for (let y = -reach; y < reach; y++) {
      for (let z = -reach; z < reach; z++) {
        const origin: Origin = [x * BLOCK_SIZE, y * BLOCK_SIZE, z * BLOCK_SIZE];
        const near = Math.hypot(...origin.map((low) => Math.max(low, -(low + BLOCK_SIZE), 0)));
        const far = Math.hypot(...origin.map((low) => Math.max(Math.abs(low), Math.abs(low + BLOCK_SIZE))));
        if (near < outer && far > inner) blocks.push(origin);
      }
    }
  }
  return blocks;
}
