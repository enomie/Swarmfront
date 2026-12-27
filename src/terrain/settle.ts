import { BEDROCK_HEIGHT } from '../shared/config';

/** samples from the top to the bottom of a thin slab of rock after thickening */
const MIN_THICKNESS = 3;
/** a piece with more samples than this is taken as resting on something */
const SEARCH_LIMIT = 30000;

/** the samples of a chunk; `sample` also answers outside of it, in the same indices */
export interface SampleGrid {
  values: Float32Array;
  /** samples along x and z, and along y */
  width: number;
  height: number;
  sample: (i: number, j: number, k: number) => number;
}

const STEPS = [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]] as const;

/** Removes rock that hangs in the air, then thickens thin slabs. Meant for the world as generated, before blasts. */
export function settleRock(grid: SampleGrid): void {
  removeFloating(grid);
  thicken(grid);
}

/**
 * Follows the rock from a sample, lowest first, also beyond the chunk. So all chunks that share a piece
 * come to the same answer.
 */
function isFloating(grid: SampleGrid, start: readonly [number, number, number]): boolean {
  const ground = BEDROCK_HEIGHT;
  const seen = new Set<string>([start.join()]);
  /** one stack per height */
  const open: (readonly [number, number, number])[][] = Array.from({ length: grid.height }, () => []);
  open[start[1]]!.push(start);
  let lowest = start[1];
  while (seen.size < SEARCH_LIMIT) {
    while (lowest < grid.height && open[lowest]!.length === 0) lowest++;
    if (lowest === grid.height) return true;
    const [i, j, k] = open[lowest]!.pop()!;
    if (j <= ground) return false;
    for (const [di, dj, dk] of STEPS) {
      const next = [i + di, j + dj, k + dk] as const;
      const key = next.join();
      if (next[1] < 0 || next[1] >= grid.height || seen.has(key)) continue;
      if (grid.sample(...next) <= 0) continue;
      seen.add(key);
      open[next[1]]!.push(next);
      lowest = Math.min(lowest, next[1]);
    }
  }
  return false;
}

function removeFloating(grid: SampleGrid): void {
  const { values, width, height } = grid;
  const layer = width * width;
  const isSeen = new Uint8Array(values.length);
  const stack: number[] = [];

  /** marks all rock of the chunk that hangs together with the samples on the stack */
  const flood = (piece?: number[]): void => {
    while (stack.length > 0) {
      const at = stack.pop()!;
      piece?.push(at);
      const i = at % width, k = Math.floor(at / width) % width, j = Math.floor(at / layer);
      for (const [di, dj, dk] of STEPS) {
        const x = i + di, y = j + dj, z = k + dk;
        if (x < 0 || x >= width || y < 0 || y >= height || z < 0 || z >= width) continue;
        const next = x + width * (z + width * y);
        if (isSeen[next] || values[next]! <= 0) continue;
        isSeen[next] = 1;
        stack.push(next);
      }
    }
  };
  const visit = (at: number, piece?: number[]): void => {
    isSeen[at] = 1;
    stack.push(at);
    flood(piece);
  };

  // everything that reaches the bedrock within the chunk needs no further look
  for (let at = 0; at < layer * (BEDROCK_HEIGHT + 1); at++) if (!isSeen[at] && values[at]! > 0) visit(at);

  for (let at = 0; at < values.length; at++) {
    if (isSeen[at] || values[at]! <= 0) continue;
    const piece: number[] = [];
    visit(at, piece);
    const start = [at % width, Math.floor(at / layer), Math.floor(at / width) % width] as const;
    if (isFloating(grid, start)) for (const sample of piece) values[sample] = -values[sample]!;
  }
}

/**
 * Extends thin slabs downwards, so their top stays where it is. How much is averaged with the neighbour
 * columns, or single thin spots would hang down like icicles.
 */
function thicken({ values, width, height }: SampleGrid): void {
  const layer = width * width;
  /** samples of a thin slab and those it grows into */
  const isThin = new Uint8Array(values.length);
  for (let column = 0; column < layer; column++) {
    let top = -1;
    for (let j = height - 1; j >= 0; j--) {
      const isRock = values[column + layer * j]! > 0;
      if (isRock && top < 0) top = j;
      if (isRock || top < 0) continue;
      // air below a run of rock
      if (top - j < MIN_THICKNESS) {
        for (let at = top; at >= 0 && top - at < MIN_THICKNESS; at--) isThin[column + layer * at] = 1;
      }
      top = -1;
    }
  }

  const original = values.slice();
  for (let j = 0; j < height; j++) {
    for (let k = 1; k < width - 1; k++) {
      for (let i = 1; i < width - 1; i++) {
        const at = i + width * (k + width * j);
        let thin = 0;
        for (let dk = -width; dk <= width; dk += width) {
          for (let di = -1; di <= 1; di++) thin += isThin[at + dk + di]!;
        }
        if (thin === 0) continue;
        let deepest = original[at]!;
        for (let up = 1; up < MIN_THICKNESS && j + up < height; up++) deepest = Math.max(deepest, original[at + layer * up]!);
        values[at] = original[at]! + Math.min(1, thin / 5) * (deepest - original[at]!);
      }
    }
  }
}
