import type { Position } from './density';

/** samples from the top to the bottom of a thin slab after thickening, as in the game */
const MIN_THICKNESS = 3;
/** how many samples around it a thickened sample depends on */
export const THICKEN_MARGIN = 4;

/**
 * Extends thin slabs and lips of rock towards the centre of the planet, so their top stays where it is.
 * `values` is a cube with `width` samples along each edge, its first sample at `origin`, one meter apart.
 * Only samples at least `THICKEN_MARGIN` inside the cube are changed.
 */
export function thicken(values: Float32Array, width: number, [ox, oy, oz]: Position): Float32Array {
  const layer = width * width;
  /** steps in the sample index that lead -2 … 3 meters away from the centre; reused for every sample */
  const up = new Int32Array(6);
  const findUp = (i: number, j: number, k: number): void => {
    const x = ox + i, y = oy + j, z = oz + k;
    const scale = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    for (let n = -2; n <= 3; n++) {
      up[n + 2] = Math.round(x * scale * n) + width * Math.round(y * scale * n) + layer * Math.round(z * scale * n);
    }
  };
  // is there rock at `top` with air above and air close below?
  const isTop = (top: number, above: number, below: number, deeper: number): boolean =>
    values[top]! > 0 && values[above]! <= 0 && (values[below]! <= 0 || values[deeper]! <= 0);

  /** samples of a thin slab and those it grows into */
  const isThin = new Uint8Array(values.length);
  for (let k = THICKEN_MARGIN - 1; k <= width - THICKEN_MARGIN; k++) {
    for (let j = THICKEN_MARGIN - 1; j <= width - THICKEN_MARGIN; j++) {
      for (let i = THICKEN_MARGIN - 1; i <= width - THICKEN_MARGIN; i++) {
        const at = i + width * j + layer * k;
        findUp(i, j, k);
        const down2 = up[0]!, down1 = up[1]!, up1 = up[3]!, up2 = up[4]!, up3 = up[5]!;
        // is this sample, or one of the two above it, the top of a slab?
        if (
          isTop(at, at + up1, at + down1, at + down2) ||
          isTop(at + up1, at + up2, at, at + down1) ||
          isTop(at + up2, at + up3, at + up1, at)
        ) isThin[at] = 1;
      }
    }
  }

  const thickened = values.slice();
  for (let k = THICKEN_MARGIN; k < width - THICKEN_MARGIN; k++) {
    for (let j = THICKEN_MARGIN; j < width - THICKEN_MARGIN; j++) {
      for (let i = THICKEN_MARGIN; i < width - THICKEN_MARGIN; i++) {
        const at = i + width * j + layer * k;
        let thin = 0;
        for (let c = -layer; c <= layer; c += layer) {
          for (let b = -width; b <= width; b += width) thin += isThin[at + c + b - 1]! + isThin[at + c + b]! + isThin[at + c + b + 1]!;
        }
        if (thin === 0) continue;
        findUp(i, j, k);
        let deepest = values[at]!;
        for (let n = 1; n < MIN_THICKNESS; n++) deepest = Math.max(deepest, values[at + up[n + 2]!]!);
        // averaged with the neighbours, or single thin spots would hang down like icicles
        thickened[at] = values[at]! + Math.min(1, thin / 9) * (deepest - values[at]!);
      }
    }
  }
  return thickened;
}
