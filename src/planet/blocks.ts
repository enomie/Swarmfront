import { LOD_GRADINGS, VIEW_DISTANCE, type LodGrading } from '../shared/config';
import { MAX_DEPTH, MAX_HEIGHT, PLANET_RADIUS, type Position } from './density';

/** cells along the edge of a block, whatever their size */
export const BLOCK_CELLS = 64;
/** smallest and largest cell size in meters; each size is half of the next */
const FINEST_STEP = 1;
const COARSEST_STEP = 2048;

export interface Block {
  origin: [number, number, number];
  /** cell size in meters */
  step: number;
}

export const blockKey = ({ origin, step }: Block): string => `${origin.join()},${step}`;

/** how far the viewer sees at this height above the sand level */
export const viewLimit = (height: number): number => VIEW_DISTANCE + Math.max(0, height - 40) * 22;

/** distance from a point to the nearest point of a block */
export const distanceTo = ({ origin, step }: Block, eye: Position): number =>
  Math.hypot(...origin.map((low, a) => Math.max(low - eye[a]!, eye[a]! - low - BLOCK_CELLS * step, 0)));

/**
 * How long a block may wait; lower is built earlier. Near blocks first, and what lies behind the viewer
 * counts as farther than what is ahead.
 */
export function urgency(block: Block, eye: Position, ahead: Position): number {
  const half = (BLOCK_CELLS * block.step) / 2;
  const facing = block.origin.reduce((sum, low, a) => sum + (low + half - eye[a]!) * ahead[a]!, 0);
  const distance = distanceTo(block, eye);
  // a block that reaches round the viewer is never behind
  return facing < -half ? distance * 3 + half : distance;
}

/** the corners of the eight cubes of edge `edge` that make up the cube of twice that edge at `origin` */
const halves = (origin: Block['origin'], edge: number): Block['origin'][] =>
  Array.from({ length: 8 }, (_, child) => origin.map((low, a) => low + ((child >> a) & 1) * edge) as Block['origin']);

/** the blocks that show the whole planet to a viewer at `eye`: fine near by, coarse far away */
export function planetBlocks(eye: Position, grading: LodGrading = 'coarse'): Block[] {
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
    if (step === FINEST_STEP || away > size * LOD_GRADINGS[grading]) {
      blocks.push({ origin, step });
      return;
    }
    halves(origin, size / 2).forEach((child) => visit(child, step / 2));
  };
  const root = BLOCK_CELLS * COARSEST_STEP;
  halves([-root, -root, -root], root).forEach((origin) => visit(origin, COARSEST_STEP));
  return blocks;
}
