import { CHUNK_SIZE, VIEW_RADIUS } from '../shared/config';
import { MAX_DEPTH, MAX_HEIGHT, PLANET_RADIUS } from './field';

/** cells along the edge of a block, whatever their size */
export const BLOCK_CELLS = 64;
/** smallest and largest cell size in meters; each size is half of the next */
const FINEST_STEP = 1;
const COARSEST_STEP = 32;
/** a block is split while the viewer is nearer than this many of its edges */
const DETAIL = 1.8;

export interface Block {
  origin: [number, number, number];
  /** cell size in meters */
  step: number;
}

export const blockKey = ({ origin, step }: Block): string => `${origin.join()},${step}`;

/** how far the viewer sees at this height above the sand level; the haze of the sky ends there */
export const viewLimit = (height: number): number => CHUNK_SIZE * VIEW_RADIUS + Math.max(0, height - 40) * 22;

/** distance from a point to the nearest point of a block */
export const distanceTo = ({ origin, step }: Block, eye: readonly [number, number, number]): number =>
  Math.hypot(...origin.map((low, a) => Math.max(low - eye[a]!, eye[a]! - low - BLOCK_CELLS * step, 0)));

/**
 * How long a block may wait; lower is built earlier. Near blocks first, and what lies behind the viewer
 * counts as farther than what is ahead.
 */
export function urgency(block: Block, eye: readonly [number, number, number], ahead: readonly [number, number, number]): number {
  const half = (BLOCK_CELLS * block.step) / 2;
  const facing = block.origin.reduce((sum, low, a) => sum + (low + half - eye[a]!) * ahead[a]!, 0);
  const distance = distanceTo(block, eye);
  // a block that reaches round the viewer is never behind
  return facing < -half ? distance * 3 + half : distance;
}

/** the blocks that show the whole planet to a viewer at `eye`: fine near by, coarse far away */
export function planetBlocks(eye: readonly [number, number, number]): Block[] {
  const outer = PLANET_RADIUS + MAX_HEIGHT;
  const inner = PLANET_RADIUS - MAX_DEPTH;
  const blocks: Block[] = [];
  const limit = viewLimit(Math.hypot(...eye) - PLANET_RADIUS);
  const visit = (origin: Block['origin'], step: number): void => {
    const size = BLOCK_CELLS * step;
    const near = Math.hypot(...origin.map((low) => Math.max(low, -(low + size), 0)));
    const far = Math.hypot(...origin.map((low) => Math.max(Math.abs(low), Math.abs(low + size))));
    if (near >= outer || far <= inner) return;
    const away = distanceTo({ origin, step }, eye);
    if (away > limit) return;
    if (step === FINEST_STEP || away > size * DETAIL) {
      blocks.push({ origin, step });
      return;
    }
    for (let child = 0; child < 8; child++) {
      visit(origin.map((low, a) => low + ((child >> a) & 1) * (size / 2)) as Block['origin'], step / 2);
    }
  };
  const root = BLOCK_CELLS * COARSEST_STEP;
  for (let child = 0; child < 8; child++) {
    visit([0, 1, 2].map((a) => (((child >> a) & 1) - 1) * root) as Block['origin'], COARSEST_STEP);
  }
  return blocks;
}
