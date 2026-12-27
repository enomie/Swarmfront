/** cells of the grain noise across one tile; every cell is a grain */
export const GRAIN_SIZE = 256;

/** Fixed random value per cell, repeating with the tile. */
function cell(x: number, y: number): number {
  let h = Math.imul(x & (GRAIN_SIZE - 1), 374761393) ^ Math.imul((y & (GRAIN_SIZE - 1)) + 1, 668265263);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Tiling grain: red is the shade, green and blue the slope in x and y (0.5 is level). */
export function buildGrain(): Uint8Array {
  const data = new Uint8Array(GRAIN_SIZE * GRAIN_SIZE * 4);
  for (let y = 0; y < GRAIN_SIZE; y++) {
    for (let x = 0; x < GRAIN_SIZE; x++) {
      const slopeX = (cell(x + 1, y) - cell(x - 1, y)) / 2;
      const slopeY = (cell(x, y + 1) - cell(x, y - 1)) / 2;
      data.set([cell(x, y) * 255, (slopeX + 0.5) * 255, (slopeY + 0.5) * 255, 255], (y * GRAIN_SIZE + x) * 4);
    }
  }
  return data;
}
