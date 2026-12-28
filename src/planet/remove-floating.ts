/** a piece with more samples than this is taken as resting on something, as in the game */
const SEARCH_LIMIT = 30000;

const STEPS = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]] as const;

type Position = readonly [number, number, number];

/** the samples of a block, one meter apart; `sample` also answers outside of it, in the same indices */
export interface SampleCube {
  values: Float32Array;
  width: number;
  /** where the first sample lies, seen from the centre of the planet */
  origin: Position;
  sample: (i: number, j: number, k: number) => number;
  /** rock this close to the centre is the solid core */
  core: number;
}

/**
 * Follows the rock from a sample, nearest to the centre first, also beyond the block. So all blocks that
 * share a piece come to the same answer.
 */
function isFloating({ origin, sample, core }: SampleCube, start: Position): boolean {
  const distance = ([i, j, k]: Position): number => Math.hypot(origin[0] + i, origin[1] + j, origin[2] + k);
  const seen = new Set<string>([start.join()]);
  /** one stack per meter of distance */
  const open: Position[][] = [];
  let lowest = Math.floor(distance(start));
  let count = 1;
  open[lowest] = [start];
  while (seen.size < SEARCH_LIMIT) {
    if (count === 0) return true;
    while (!open[lowest]?.length) lowest++;
    const at = open[lowest]!.pop()!;
    count--;
    if (distance(at) <= core) return false;
    for (const [di, dj, dk] of STEPS) {
      const next: Position = [at[0] + di, at[1] + dj, at[2] + dk];
      const key = next.join();
      if (seen.has(key) || sample(...next) <= 0) continue;
      seen.add(key);
      const level = Math.floor(distance(next));
      (open[level] ??= []).push(next);
      count++;
      lowest = Math.min(lowest, level);
    }
  }
  return false;
}

/** Turns rock that hangs in the air into air. */
export function removeFloating(cube: SampleCube): void {
  const { values, width } = cube;
  const layer = width * width;
  const isSeen = new Uint8Array(values.length);
  for (let first = 0; first < values.length; first++) {
    if (isSeen[first] || values[first]! <= 0) continue;
    isSeen[first] = 1;
    const piece = [first];
    for (let n = 0; n < piece.length; n++) {
      const at = piece[n]!;
      const i = at % width, j = Math.floor(at / width) % width, k = Math.floor(at / layer);
      for (const [di, dj, dk] of STEPS) {
        const x = i + di, y = j + dj, z = k + dk;
        if (x < 0 || x >= width || y < 0 || y >= width || z < 0 || z >= width) continue;
        const next = x + width * y + layer * z;
        if (isSeen[next] || values[next]! <= 0) continue;
        isSeen[next] = 1;
        piece.push(next);
      }
    }
    const start: Position = [first % width, Math.floor(first / width) % width, Math.floor(first / layer)];
    if (isFloating(cube, start)) for (const at of piece) values[at] = -values[at]!;
  }
}
